/*
*	Der Moderator — Kampfleiter auf dem Automaten (STW-Design) — de.faehub.moderator
*
*	Laeuft NUR beim Fuehrenden: dem Admin, dessen Startschuss der Kampf
*	war (kampf:start mit ID_From == mein Tag). start() uebernimmt den
*	Raum, stop() ist der Abpfiff — dazwischen dreht er Runden.
*
*	EINE Runde = das MODERATION_SCRIPT (Automat-Skript, ueberarbeitbar,
*	per start({script}) austauschbar):
*	  warte_karten — die FREIGABE: alle Kaempfer melden >= N Karten.
*	                 Kaempfer = wer sich per bereit gemeldet hat UND
*	                 sichtbar am Ort steht (bereit = Teilnahme, STW-
*	                 Entscheid 15.07. — so kaempfen auch ungeclaimte
*	                 NPCs); der Admin-Geist steht nie in der Raumliste.
*	                 Kartenlage kommt per bereit-Kommando (Einreihen
*	                 + nach jedem Takt nachgemeldet); es braucht
*	                 args.kaempfer Teilnehmer (default 2), sonst zoege
*	                 der erste Melder allein los. PASSIVE (bereit mit
*	                 passiv:true — der AdminPanel-Knopf) sind ANGEMELDET,
*	                 aber nicht befreit: kein Kampf, bis ALLE Karten
*	                 stehen (STW-Entscheid 18.07. — jede Karte ist
*	                 zugleich die Verteidigung, ein kartenloser Kaempfer
*	                 kennt keine; der Erstschlag kam sonst zu frueh).
*	                 Die Karten legt die Puppen-Fuehrung nach → Aufstieg.
*	                 NUR Passive geben nie frei — mindestens ein Karten-
*	                 kaempfer muss handeln koennen (DAU-Fund 15.07.).
*	  kalkulation  — Platzhalter: hier zieht spaeter die Initiative ein
*	                 (wer schlaegt zuerst). Meldet sich sichtbar.
*	  schlag       — sendet kampf:takt an den Raum; zwei pro Runde:
*	                 Erstschlag und Hauptschlag (args.name = Etikett)
*	  auswertung   — Setzzeit: Angriff -> Verteidiger -> effect reisen
*	                 ueber den Poller, Animationen spielen (args.ms)
*	  runde        — sendet kampf:runde: das Rundenende, an dem die
*	                 Clients ihre Buchhaltung fahren (steps/kahn/hooks)
*
*	Toleranz mit Stimme wie ueberall: kein Kaempfer / kein Poller /
*	Doppelstart → console.warn, nie still. Suchwort "Moderator:".
*/

(function (root) {
	"use strict";

	const A = (typeof module !== "undefined" && module.exports)
		? require("./automat.js")
		: (root.de && root.de.faehub && root.de.faehub.automat);
	if (!A) { console.warn("Moderator: Automat fehlt (automat.js zuerst laden) — kein Kampfleiter"); return; }

	const state = {
		running: false,
		room:    "",
		myTag:   "",
		game:    null,
		owner:   null,
		script:  null,    // Override; null = MODERATION_SCRIPT
		pause:   1000,    // Grundtakt: Mindestabstand zwischen zwei Runden (ms)
		ready:   {},      // name -> zuletzt gemeldete Kartenzahl (bereit-Kommandos)
		passiv:  new Set(),   // Teilnehmer ohne Kartenpflicht (bereit passiv:true — ungefuehrte NPCs)
		gewarnt: new Set(),   // bereit(0)-Namen, vor denen schon gewarnt wurde (Boot-Replay flutete sonst — Log 15.07.)
		laufNr:  0,       // Generation: jeder start() zaehlt hoch, alte Laeufe erkennen sich als ueberholt
		runde:   0        // aktuelle Runde des lebenden Laufs (0 = kein Kampf) — der Rundenzaehler
	};

	const MODERATION_SCRIPT = [
		{ do: "warte_karten", args: { mindestens: 2, kaempfer: 2 } },
		{ do: "kalkulation" },
		{ do: "schlag",       args: { name: "Erstschlag" } },
		{ do: "auswertung",   args: { ms: 6000 } },
		{ do: "schlag",       args: { name: "Hauptschlag" } },
		{ do: "auswertung",   args: { ms: 6000 } },
		{ do: "runde" }
	];

	function schlafe(ms) { return new Promise((r) => setTimeout(r, ms)); }

	function sendeKampf(param)
	{
		const poller = root.de && root.de.faehub && root.de.faehub.poller;
		if (!poller) { console.warn("Moderator: kein Poller — '" + param + "' nicht gesendet"); return Promise.resolve(); }
		return poller.sendMessage({ ID_Name: state.room, ID_From: state.myTag, command: "kampf", param })
			.catch((err) => console.warn("Moderator: kampf:" + param + " fehlgeschlagen —", err.message));
	}

	/* Wer kaempft: wer sich per bereit eingereiht hat (steht in state.ready)
	   UND in der Raumliste steht (Geister stehen da nie drin). bereit =
	   Teilnahme (STW 15.07.): Claims entscheiden nicht mehr — so kaempfen
	   auch NPCs. Wer den Ort verlaesst (Flucht), blockt nicht mehr. */
	function kaempfer()
	{
		const alle = (state.game && state.game.managers && state.game.managers.logic
			&& state.game.managers.logic.vars.roomCharacters) || [];
		return alle.filter((c) => c && (Object.hasOwn(state.ready, c.name) || state.passiv.has(c.name)));
	}

	/* ------------------------------------------------ Ops (Automat-Registry) */

	A.register("warte_karten", async function (character, args, env) {
		const min        = (args && args.mindestens) || 2;
		const mannschaft = (args && args.kaempfer)   || 2;   // weniger Bereite = kein Kampf, nur Wartende
		/* Lebenszeichen kommt vom Lauf (env.stop kennt die Generation) —
		   NICHT von state.running: das flippte bei start→ende→start-Bursts
		   (Boot-Replay) zurueck auf true und weckte alte Schleifen wieder.
		   Log-Fund 15.07.: 8x "uebernimmt", 0x "abgepfiffen" = 8 unsterb-
		   liche Warteschleifen im 500ms-Chor. */
		const lebt = () => (env && typeof env.stop === "function") ? !env.stop() : state.running;
		let laut = 0, letzteFehlmeldung = "";
		while (lebt()) {
			const k = kaempfer();
			/* [alle-karten] KEINE Passiv-Ausnahme mehr (STW 18.07.): jede Karte
			   ist zugleich die Verteidigung — der Kampf beginnt erst, wenn
			   JEDER in der Mannschaft seine Karten hat. Passiv = angemeldet,
			   Karten kommen per Puppen-Fuehrung nach (Aufstieg in noteReady). */
			const fehlen = k.filter((c) => (state.ready[c.name] || 0) < min);

			/* [aktions-log] Fehlliste ins Admin-Feld (STW-Wunsch 18.07.: "wer
			   braucht noch Karten") — nur bei AENDERUNG der Lage, nicht im
			   500ms-Takt; laeuft nur beim Fuehrenden, da wohnt der GM. */
			const log = root.de && root.de.faehub && root.de.faehub.stn_e
				&& root.de.faehub.stn_e.library && root.de.faehub.stn_e.library.aktionsLog;
			if (log && fehlen.length > 0) {
				const meldung = "es fehlen: " + fehlen.map((c) =>
					log.kurz(c.name) + " (" + (state.ready[c.name] || 0) + "/" + min + ")").join(", ");
				if (meldung !== letzteFehlmeldung) {
					letzteFehlmeldung = meldung;
					log.push("warte", meldung, state.room);
				}
			}
			/* Mindestens EIN Kartenkaempfer: nur Passive koennen nicht handeln —
			   DAU-Fund 15.07.: zwei Passive eingereiht, der Moderator drehte
			   7 Runden Lichtshow, in der niemand etwas tat. */
			const handelnde = k.filter((c) => !state.passiv.has(c.name));
			if (k.length >= mannschaft && handelnde.length > 0 && fehlen.length === 0)
				return "Freigabe: " + k.map((c) => c.name
					+ (state.passiv.has(c.name) ? " (passiv)" : " (" + state.ready[c.name] + ")")).join(", ");
			if (++laut % 20 === 1)   // ~alle 10s, nicht jede halbe Sekunde
				console.info("Moderator: Runde " + state.runde + " wartet auf Karten —", lage(min, mannschaft));
			await schlafe(500);
		}
		return "Warten abgepfiffen";
	});

	/* Die ganze Wahrheit in einer Zeile: wer steht am Ort, wer hat was
	   gemeldet, wer zaehlt als Kaempfer (bereit + am Ort). Die Nacht vom
	   14./15. (Meldungen kamen an, aber niemand war geclaimt) kann so
	   nicht wiederkommen — Claims entscheiden nicht mehr. */
	function lage(min, mannschaft)
	{
		const alle = (state.game && state.game.managers && state.game.managers.logic
			&& state.game.managers.logic.vars.roomCharacters) || [];
		const k = kaempfer();
		const ort = alle.length === 0 ? "niemand am Ort"
			: "am Ort: " + alle.map((c) => c.name + (c.user_tag ? " [" + c.user_tag + "]" : "")).join(", ");
		const gemeldet = Object.keys(state.ready).length === 0 ? "keine Kartenmeldungen"
			: "gemeldet: " + Object.entries(state.ready).map(([n, z]) => n + " (" + z + "/" + min + ")").join(", ");
		const zaehlen = k.length === 0 ? "es zaehlt NIEMAND (Kaempfer = bereit gemeldet + am Ort)"
			: "es zaehlen (" + k.length + "/" + (mannschaft || 2) + "): "
				+ k.map((c) => c.name + (state.passiv.has(c.name) ? " [passiv]" : "")).join(", ");
		const nurPassive = k.length > 0 && k.every((c) => state.passiv.has(c.name))
			? " · NUR Passive — ohne mindestens einen Kartenkaempfer keine Freigabe" : "";
		return ort + " · " + gemeldet + " · " + zaehlen + nurPassive;
	}

	A.register("kalkulation", function () {
		console.info("Moderator: Kalkulation — Initiative kommt als eigener Prozess, noch entscheidet die Reihenfolge nichts");
		return "Kalkulation (Platzhalter)";
	});

	A.register("schlag", async function (character, args) {
		const name = (args && args.name) || "Schlag";
		await sendeKampf("takt");
		return name + " gesendet (kampf:takt an " + state.room + ")";
	});

	A.register("auswertung", async function (character, args) {
		const ms = (args && args.ms) ?? 6000;
		await schlafe(ms);
		return "Auswertung: " + ms + "ms Setzzeit vorbei";
	});

	A.register("runde", async function () {
		await sendeKampf("runde");
		return "Rundenende gesendet (kampf:runde — Clients fahren Buchhaltung)";
	});

	/* ------------------------------------------------ Lebenslauf */

	async function lauf()
	{
		/* Generation: dieser Lauf lebt nur, solange er der NEUESTE ist UND
		   running steht. Ein spaeterer start() ueberholt ihn (laufNr wandert
		   weiter) — er stirbt beim naechsten Blick, statt als Zombie im
		   Chor mitzuwarten (Boot-Replay stapelte sonst Laeufe). */
		const gen = ++state.laufNr;
		const lebt = () => state.running && gen === state.laufNr;
		console.info("Moderator: Lauf " + gen + " uebernimmt den Raum", state.room);
		let nr = 0;
		while (lebt()) {
			nr++;
			state.runde = nr;   // der Rundenzaehler — AdminPanel & Co. lesen api.runde
			console.info("Moderator: Runde " + nr + " beginnt (Lauf " + gen + ")");
			const prot = await A.tick(state.owner, state.script ?? MODERATION_SCRIPT, {
				game:   state.game,
				stop:   () => !lebt(),
				lookup: (n) => (state.owner && state.owner.attributeValue) ? state.owner.attributeValue(n) : 0
			});
			prot.forEach((z) => console.info("Moderator: Runde " + nr + " —", z));

			/* Grundtakt: liegt die Kartenlage weiter bei >= 2, wuerde die
			   naechste Runde SOFORT anlaufen — ein leergeraeumtes Skript
			   (keine auswertung) drehte dann im Kreis (Fund: 423.523 Runden
			   in 4s im Scratch-Test). Mindestabstand haelt den Takt spielbar. */
			if (lebt()) await schlafe(state.pause);
		}
		if (gen === state.laufNr) state.runde = 0;   // nur der letzte Lauf raeumt den Zaehler
		console.info("Moderator: Abpfiff — Lauf " + gen + " endet, Raum " + state.room + " ist wieder Handbetrieb");
	}

	function start(opts)
	{
		if (state.running) { console.warn("Moderator: laeuft schon (Raum " + state.room + ") — Doppelstart ignoriert"); return; }
		if (!opts || !opts.room) { console.warn("Moderator: start ohne Raum — ignoriert"); return; }
		state.running = true;
		state.room    = opts.room;
		state.myTag   = opts.myTag ?? "admin";
		state.game    = opts.game ?? null;
		state.owner   = opts.owner ?? null;
		state.script  = opts.script ?? null;
		state.pause   = opts.pause ?? 1000;
		state.ready   = {};
		state.passiv.clear();
		lauf();   // laeuft frei — stop() holt ihn ein
	}

	function stop() { state.running = false; }

	/* bereit-Kommando eingetroffen: Kartenlage eines Kaempfers merken.
	   Auch ausserhalb eines Laufs harmlos — die Karte liegt ja wirklich.
	   bereit = Teilnahme, darum reiht n=0 NICHT neu ein: nach jedem Takt
	   melden ALLE Clients im Raum nach (stn_e), auch Zuschauer mit leerer
	   Queue — die sollen nicht zu Kaempfern werden. Wer schon drin ist,
	   darf auf 0 fallen (Karten verbraucht) und blockt, bis er nachlegt.
	   passiv=true (AdminPanel-Knopf) reiht als Anmeldung ein — die
	   Kartenpflicht gilt trotzdem (alle-karten-Regel in warte_karten);
	   die spaetere Kartenmeldung befoerdert zum Kartenkaempfer. */
	function noteReady(name, n, passiv)
	{
		if (typeof name !== "string" || name === "") { console.warn("Moderator: bereit ohne Namen — ignoriert"); return; }
		if (passiv === true) { state.passiv.add(name); return; }
		const zahl = Number(n) || 0;
		/* [aufstieg] Kartenmeldung schlaegt passiv: erst per Knopf eingereiht,
		   dann per Puppe Karten gelegt → Kartenkaempfer. Ohne die Befoerderung
		   hielt die Lichtshow-Sperre einen voll bestueckten Kampf fuer NUR
		   Passive (Log-Fund 18.07.: drei [passiv], alle 2/2 gemeldet, nie
		   Freigabe). Ab jetzt gilt fuer ihn die Kartenpflicht — gewollt. */
		if (zahl > 0) state.passiv.delete(name);
		if (zahl <= 0 && !Object.hasOwn(state.ready, name)) {
			/* einmal pro Name warnen — das Boot-Replay spielt historische
			   Nachmeldungen zu hunderten ein, identische Zeilen sind Nebel */
			if (!state.gewarnt.has(name)) {
				state.gewarnt.add(name);
				console.warn("Moderator: bereit(" + zahl + ") von '" + name + "' ohne Teilnahme — nicht eingereiht (Zuschauer-Nachmeldung; weitere dieses Namens still)");
			}
			return;
		}
		state.ready[name] = zahl;
	}

	/* Austritt (bereit mit austritt:true — der AdminPanel-Knopf als Gegenteil
	   von kaempft): raus aus der Mannschaft — zaehlt nicht mehr, blockt die
	   Freigabe nicht mehr. Wiedereintritt jederzeit per bereit/passiv; darum
	   faellt auch die gewarnt-Sperre, damit eine spaetere Zuschauer-Meldung
	   wieder EINMAL sichtbar wird. */
	function noteAustritt(name)
	{
		if (typeof name !== "string" || name === "") { console.warn("Moderator: austritt ohne Namen — ignoriert"); return; }
		delete state.ready[name];
		state.passiv.delete(name);
		state.gewarnt.delete(name);
		console.info("Moderator: Austritt —", name, "verlaesst die Mannschaft");
	}

	/* ------------------------------------------------ Export */

	const api = { start, stop, noteReady, noteAustritt, MODERATION_SCRIPT,
		get running() { return state.running; },
		get runde()   { return state.runde; } };

	if (typeof module !== "undefined" && module.exports) module.exports = api;   // node (Tests)
	if (root) {
		root.de = root.de || {};
		root.de.faehub = root.de.faehub || {};
		root.de.faehub.moderator = api;
	}
})(typeof window !== "undefined" ? window : globalThis);

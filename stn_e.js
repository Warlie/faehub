// Die RenJS Character-Klasse
de.faehub.library.RenJSCharacter = class {
    constructor(game, keyName, config, hasPortrait) {
        this.game = game;
        this.keyName = keyName;
        // Default-Konfiguration
        this.config = {
            displayName: '',
            color: '#FFFFFF',
            voice: 'none',
            nameBox: 'default',
            messageBox: 'default'
        };
        // Übergebe Einstellungen
        Object.assign(this.config, config);

        this.preload(this.config);
        
        this.currentLook = null;
        this.usePortraits = (hasPortrait !== undefined);
        this.voice = null;

        if (this.config.voice !== 'none') {
            this.voice = this.game.add.audio(this.config.voice);
            // Initialisiere Audio (wie Original)
            this.voice.play();
            this.voice.stop();
        }
    }

    preload(config) {
    	const game = this.game;
    	const keyName = this.keyName;

	// Normalfall bei Laufzeit-Registrierung: Texturen kamen schon beim Boot
	// (extra.image mit Keys "<keyName>_<look>"), config braucht keine looks
	if (!config.looks) return;

	let queued = 0;
	Object.keys(config.looks).forEach(function(key,index) {
			if (game.cache.checkImageKey(keyName + '_' + key)) return; // schon im Cache
			game.load.image(keyName + '_' + key, config.looks[key]);
			queued++;
	});

	// Phaser queued nach dem Boot nur — ohne start() laedt nichts
	// ("Nachladen ging nicht"). Best effort, Loader-Tuecken bleiben moeglich.
	if (queued > 0 && game.load && !game.load.isLoading)
		game.load.start();
    }
    
    createPortrait(portrait, parent) {
        if (this.usePortraits && parent.config.portrait) {
            const imgKey = this.keyName + '_portrait_' + portrait;
            const position = parent.config.portrait;
            const sprite = this.game.add.sprite(position.x, position.y, imgKey);
            sprite.anchor.set(0.5, 1);
            parent.addChild(sprite);
            parent.portrait = sprite;
        }
    }

    createLook(props = {}) {
        let data;
        if (this.currentLook) {
            data = this.getLookData();
        } else {
            data = {
                look: 'normal',
                position: this.game.storyConfig.positions.DEFAULT,
                flipped: false
            };
        }
        Object.assign(data, props);
        const imgKey = this.keyName + '_' + data.look;

        const look = this.game.managers.story.characterSprites.create(
            data.position.x, data.position.y, imgKey
        );
        look.name = data.look;

        if (props.flipped === 'flip') {
            if (this.currentLook) {
                data.flipped = !(this.currentLook.scale.x === -1);
            } else {
                data.flipped = true;
            }
        }
        look.scale.x = data.flipped ? -1 : 1;
        // character looks have anchor point at their feet
        look.anchor.set(0.5, 1);
        look.updateTransform();
        look.alpha = 0;
        this.currentLook = look;
        return look;
    }

    resetLook() {
        if (this.currentLook) {
            this.currentLook.destroy();
            this.currentLook = null;
        }
    }

    getLookData() {
        if (!this.currentLook) return null;
        return {
            look: this.currentLook.name,
            position: { x: this.currentLook.x, y: this.currentLook.y },
            flipped: (this.currentLook.scale.x === -1)
        };
    }
}
/* ---------------------------------------------------------------------
*	Lib for stn_e
*
*
* ----------------------------------------------------------------------
*/
if(!de.faehub.stn_e)de.faehub.stn_e = {};
if(!de.faehub.stn_e.library)de.faehub.stn_e.library = {

	/*
	*	creates dings
	*/
	valuesToActiveElement(obj, context, script, clone = true)
	{
		
	    let cloneMe = false;
	    if(context != null && typeof context === 'object' && 'unique' in context)
	    	cloneMe = !context.unique;
	    else
	    	cloneMe = clone;
	    
		
		const cloneElement = (cloneMe ? obj.clone() : obj);
		
		cloneElement.isClone = cloneMe;
				
		if(context)
			if (typeof context === 'string') {
       		try{
       			cloneElement.settings = JSON.parse(context);
       	   	} catch (e) {
       	   		console.error(e, context); // error in the above string (in this case, yes)!
        	}
        	}
        	else
        		cloneElement.settings = context;
	
        return cloneElement;

	},

	/*
	*	Registriert einen Charakter zur Laufzeit in der RenJS-Registry.
	*	Idempotent: existierende Eintraege bleiben unangetastet — das
	*	`in`-Pruefen IST der Einmal-Schalter, Neuzugaenge sind Registry-Misses.
	*/
	registerCharacter(game, keyName, config, hasPortrait)
	{
		if (!game || !game.managers || !game.managers.character) return null;

		const chars = game.managers.character.characters;
		if (keyName in chars) return chars[keyName];

		chars[keyName] = new de.faehub.library.RenJSCharacter(game, keyName, config, hasPortrait);
		console.info("registerCharacter:", keyName, "neu in der Registry", config);
		return chars[keyName];
	},

	/*
	*	Ein Poll-Durchlauf: alle STN-Charaktere gegen die RenJS-Registry.
	*	Mit active_element (appearance im Inventar): registriert unter
	*	appearance.characterID. Ohne: registriert unter char.name mit den
	*	anonymous-Texturen aus dem Setup ([ANON-BODY]) — sichtbar ist die
	*	Regel, unsichtbar nur das invisible-Flag (Admin/Geist).
	*/
	syncRenJSCharacters(game, handle)
	{
		let neu = 0, ohne = 0, bekannt = 0;

		handle.givesComponents(StoryElement, {"used_schema": "Character"}).forEach((char) => {

			if (char.invisible) { ohne++; return; } /* Geister registrieren sich nicht */

			char.completeInstance();
			const appearance = char.appearance;
			if (!appearance || !appearance.characterID) {
				/* [ANON-BODY] Ohne Ausstattung nicht mehr unsichtbar: eigene
				   Registry-Identitaet unter char.name, Texturen geliehen vom
				   anonymous-Charakter aus dem Setup (preload laedt sie unter
				   "<name>_<look>" nach; portait() faellt eh auf anonymous).
				   Unsichtbar bleibt nur, wer invisible traegt (Admin/Geist). */
				const anon = game.setup && game.setup.characters && game.setup.characters.anonymous;
				if (!anon || !anon.looks) {
					console.warn("syncRenJS: kein anonymous-Template im Setup —", char.name, "bleibt koerperlos");
					ohne++; return;
				}
				const kannte = char.name in game.managers.character.characters;
				de.faehub.stn_e.library.registerCharacter(game, char.name, {
					"displayName": ((char.forename || "") + " " + (char.surname || "")).trim() || char.name,
					"color": "#FFFFFF",
					"looks": anon.looks
				});
				kannte ? bekannt++ : neu++;
				return;
			}

			const vorher = appearance.characterID in game.managers.character.characters;

			de.faehub.stn_e.library.registerCharacter(game, appearance.characterID, {
				"displayName": appearance.displayName || appearance.characterID,
				"color": appearance.color || appearance.speechColor || '#FFFFFF'
			});

			vorher ? bekannt++ : neu++;
		});

		console.info("syncRenJS:", neu, "neu,", bekannt, "bekannt,", ohne, "unsichtbar (Geist / kein anonymous-Template)");
	},

	/*
	*	Spawnkarten: globaler Lauscher — neue Elemente (Monster, Spieler) werden
	*	per {command:"spawn", param:"<elementName>"} angekuendigt und gezielt
	*	nachgeladen (element_single-Endpunkt). Kein Namensfilter: der Neue hat
	*	ja noch keinen eigenen Lauscher. Einmal pro Seite anmelden.
	*/
	initSpawnListener(handle)
	{
		if (!de.faehub.poller || de.faehub.stn_e.library._spawnListenerOn) return;
		de.faehub.stn_e.library._spawnListenerOn = true;

		/* Wasserlinie: der Min-Cursor des Pollers stellt alte Zeilen erneut zu
		   (at-least-once) — ein schon verarbeiteter spawn darf nicht nochmal
		   nachladen, sonst fuettert der reload seine eigene Wiederholung */
		let seen = 0;
		de.faehub.poller.addEventListener('newCommands', (e) => {
			e.detail.filter((x) => x.command == "spawn" && x.ID > seen).forEach((x) => {
				seen = Math.max(seen, x.ID);
				console.info("spawn:", x.param, "von", x.ID_From, "— lade nach");
				handle.reload(x.param);
			});
		});

		/* despawn (Admin-Feld): Opfer sofort vom Ort nehmen — die DB-Zeile
		   hat route_despawn schon geloescht, nach dem naechsten Boot ist es
		   ganz verschwunden. Eigene Wasserlinie (Replay!). Suchwort "despawn:" */
		let seenWeg = 0;
		de.faehub.poller.addEventListener('newCommands', (e) => {
			e.detail.filter((x) => x.command == "despawn" && x.ID > seenWeg).forEach((x) => {
				seenWeg = Math.max(seenWeg, x.ID);
				const opfer = handle.givesComponents(StoryElement, {"used_schema": "Character", "name": x.param}).pop();
				if (opfer && opfer.currentPlace) opfer.currentPlace.removeFromPosition(opfer);
				console.info("despawn:", x.param, opfer ? "— vom Ort entfernt" : "— hier unbekannt");
			});
		});
	},

	/*
	*	[aktions-log] Zentrales Kampf-Protokoll fuers Admin-Feld: die Lauscher
	*	(kampf/bereit/attack/effect) schreiben Zeilen hinein, das AdminPanel
	*	malt sie (drawLogRows). Ringpuffer in-memory — Boot-Replay fuellt ihn
	*	seit der letzten Wasserlinie wieder auf (Feature: der GM sieht die
	*	Vorgeschichte des laufenden Kampfs). onChange gehoert dem Panel
	*	(Live-Auffrischung, gebuendelt). raum = Ort der Zeile: der Puffer
	*	bleibt global (ein Strom, alle Kaempfe), GESIEBT wird beim Lesen —
	*	vier Admins auf vier Brettern sehen je ihren Kampf (drawLogRows
	*	filtert auf owner.position). Zeile ohne Raum erscheint ueberall:
	*	sichtbar schlaegt weggefiltert. Suchwort "aktions-log".
	*/
	aktionsLog: {
		entries: [],
		max: 80,
		onChange: null,
		/* Namen kuerzen fuers schmale Panel: Anfang…Ende, weil generierte
		   Charaktere (name_N) sich erst am ENDE unterscheiden (STW 17.07.).
		   Volle Namen stehen weiter in der Konsole. Kuerzt nur, wenn es
		   sich lohnt (Ergebnis waere sonst laenger als das Original). */
		kurz(name, n = 6) {
			name = String(name ?? "");
			return name.length > n + 4 ? name.slice(0, n) + "…" + name.slice(-3) : name;
		},
		push(kind, text, raum = "") {
			this.entries.push({ "zeit": new Date().toLocaleTimeString("de-DE"), kind, text, raum });
			if (this.entries.length > this.max) this.entries.splice(0, this.entries.length - this.max);
			try { this.onChange?.(); }
			catch (err) { console.warn("Aktions-Log: onChange-Konsument warf —", err.message); }
		}
	},

	/*
	*	Kampf-Empfaenger (Raum): der Admin/GM schickt command=="kampf" (param
	*	start|takt|ende) an eine Position (AdminPanel.doKampf). Erster Schritt:
	*	nur ein Alert fuer NICHT-Admins — der GM sendet, die Spieler sehen den
	*	Empfang. Eigene Wasserlinie (at-least-once → nicht doppelt). Suchwort "kampf:".
	*/
	initCombatListener(handle, game)
	{
		if (!de.faehub.poller || de.faehub.stn_e.library._combatListenerOn) return;
		de.faehub.stn_e.library._combatListenerOn = true;

		/* [automat] Die drei Buchhaltungs-Ops (Registry = Koennen; die
		   Reihenfolge steht im Skript): steps = Countdown/Ablauf, kahn =
		   Formeln rechnen, hooks = Wenn→Dann urteilen. Anwenden → rechnen
		   → urteilen, wie im Effekt-Pfad. Hier registriert, weil erst
		   jetzt Charakter-Klasse und kahn.js sicher da sind. Damit sind
		   die drei "unbekannte Op"-Warnungen Geschichte. */
		if (de.faehub.automat) {
			de.faehub.automat.register("steps", (c) => (c && c.stepAttributes)
				? c.stepAttributes()
				: console.warn("Automat: steps ohne Charakter — uebersprungen"));
			de.faehub.automat.register("kahn", (c) => (de.faehub.kahn && c)
				? de.faehub.kahn.compute(c)
				: console.warn("Automat: kahn fehlt (kahn.js geladen?) — uebersprungen"));
			de.faehub.automat.register("hooks", (c) => (c && c.runAttributeHooks)
				? c.runAttributeHooks()
				: console.warn("Automat: hooks ohne Charakter — uebersprungen"));

			/* fx — Animationen im Takt (AttackEffect-Muster: screenEffects.
			   FLASHIMAGE), aber bewusst OHNE resolveAction: der Automat
			   schmueckt, die Story bleibt unangetastet. Skriptzeile:
			   {"do":"fx","args":{"image":"chainattack1","sfx":"lashSFX",
			   "shakeScreen":true}} — args gehen durchgereicht an FLASHIMAGE.
			   tick() awaited die Op → der Ablauf wartet, bis der Blitz
			   durch ist (Setzzeit gratis). */
			de.faehub.automat.register("fx", async (c, args, env) => {
				const eff = env && env.game && env.game.screenEffects && env.game.screenEffects.effects;
				if (!eff || typeof eff.FLASHIMAGE !== "function") {
					console.warn("Automat: fx — screenEffects fehlen (env.game?), uebersprungen");
					return;
				}
				const conf = Object.assign({}, args);
				if (!conf.image) { console.warn("Automat: fx ohne image — uebersprungen"); return; }
				await eff.FLASHIMAGE.bind(eff)(conf);
				return "fx: " + conf.image;
			});
		}
		else console.warn("Automat: nicht geladen — Buchhaltungs-Ops nicht registriert");

		let seen = 0, seenBereit = 0;
		/* [puppen-stein] Beteiligten-Ledger: wer in DIESEM Kampf Karten
		   gemeldet hat ODER von einem Effekt getroffen wurde (traegt der
		   Effekt-Pfad ein — reine Opfer spielen nie eine Karte), den
		   verewigt der Fuehrende am ende. Wohnt an der library, weil der
		   Effekt-Pfad in einer anderen Closure mitschreibt. Fuellt sich
		   aus dem Poller-Strom, braucht also KEINEN Moderator: der
		   Handbetrieb zaehlt genauso mit. */
		const kampfBeteiligte = de.faehub.stn_e.library.kampfBeteiligte = new Set();
		/* [austritt] Wer per AdminPanel-Knopf aus der Mannschaft genommen wurde
		   (bereit austritt:true). BEWUSST eigenes Set neben dem Beteiligten-
		   Ledger: der Stein am ende speichert Ausgetretene WEITER (wer im
		   Kampf Treffer kassiert hat und dann flieht, verloere sonst seine
		   Wunden beim Reload) — nur Mannschaft/Anzeige lassen ihn los. */
		const kampfAusgetreten = de.faehub.stn_e.library.kampfAusgetreten = new Set();
		/* Tag-Ermittlung wie AdminPanel.myTag — der Fuehrende erkennt seinen
		   eigenen Startschuss daran (ID_From == mein Tag) */
		const myTag = () => de.faehub.userTag
			?? new URLSearchParams(window.location.search).get('als') ?? "admin";

		de.faehub.poller.addEventListener('newCommands', (e) => {

			/* [moderator] bereit-Kommandos: Kaempfer melden ihre Kartenlage an
			   den Raum — Ledger fuer den Puppen-Stein, Kartenlage fuer den
			   Moderator (nur der Fuehrende verwertet die). n=0 reiht nicht
			   ein: das ist die Zuschauer-Nachmeldung nach jedem Takt. */
			e.detail.filter((x) => x.command == "bereit" && x.ID > seenBereit).forEach((x) => {
				seenBereit = Math.max(seenBereit, x.ID);
				try {
					const m = JSON.parse(x.param);
					/* [austritt] Gegenteil von kaempft: raus aus Mannschaft und
					   Anzeige — der Beteiligten-Stein behaelt ihn (s.o.) */
					if (m.austritt === true) {
						kampfAusgetreten.add(m.name);
						if (de.faehub.moderator) de.faehub.moderator.noteAustritt(m.name);
						de.faehub.stn_e.library.aktionsLog.push("bereit",
							de.faehub.stn_e.library.aktionsLog.kurz(m.name) + " tritt aus", x.ID_Name);
						return;
					}
					/* Karten gemeldet ODER passiv eingereiht (AdminPanel-Knopf
					   fuer ungefuehrte NPCs) = beteiligt, wird am ende gespeichert.
					   Wiedereintritt loescht einen frueheren Austritt. */
					if (typeof m.name === "string" && m.name !== "" && (Number(m.n) > 0 || m.passiv === true)) {
						kampfBeteiligte.add(m.name);
						kampfAusgetreten.delete(m.name);
					}
					if (de.faehub.moderator) de.faehub.moderator.noteReady(m.name, m.n, m.passiv);
					/* [aktions-log] Kartenlage sichtbar: auch die Nachmeldungen
					   nach jedem Takt — der GM sieht, wer noch Karten hat */
					de.faehub.stn_e.library.aktionsLog.push("bereit",
						de.faehub.stn_e.library.aktionsLog.kurz(m.name)
						+ (m.passiv === true ? " kaempft passiv mit" : ": " + Number(m.n) + " Karten"), x.ID_Name);
				}
				catch (err) { console.warn("bereit: param unlesbar —", x.param, err.message); }
			});

			e.detail.filter((x) => x.command == "kampf" && x.ID > seen).forEach((x) => {
				seen = Math.max(seen, x.ID);
				console.info("kampf:", x.param, "@", x.ID_Name, "(von", x.ID_From + ")");
				de.faehub.stn_e.library.aktionsLog.push("kampf",
					x.param + " (von " + de.faehub.stn_e.library.aktionsLog.kurz(x.ID_From) + ")", x.ID_Name);

				/* [raum-sieb] Kampf ist Raum-Zustand: UI-Wirkung (Kartenpflicht,
				   Rundenzaehler, Panel) nur, wenn ICH in diesem Raum stehe.
				   Replayte Startschuesse fremder Orte oeffneten sonst das
				   Kartenpanel im Laden und setzten global Kartenpflicht
				   (STW-Fund 15.07., "Wasserlinie oeffnet Kampf im Laden"). */
				const eigner  = game && game.pluginsRJS && game.pluginsRJS.INVENTORY && game.pluginsRJS.INVENTORY.owner;
				const meinOrt = !!(eigner && eigner.position === x.ID_Name);

				/* [puppen-stein] Startschuss leert das Beteiligten-Ledger —
				   Replay spielt start→bereit/effect→ende in Reihenfolge nach
				   und fuellt es fuer jeden Kampf wieder korrekt. Nur MEIN Raum:
				   ein fremder Startschuss darf ein lebendes Ledger nicht wischen. */
				if (x.param === "start" && meinOrt) { kampfBeteiligte.clear(); kampfAusgetreten.clear(); }

				/* Kartenpflicht an ComboCards ueber eigenes Feld: Kampf laeuft = 2 Karten,
				   ende/Stop = zurueck auf 0. ComboCards liest vars.requiredCards. Suchwort "requiredCards" */
				const required = (x.param === "ende") ? 0 : 2;
				if (meinOrt && game && game.managers && game.managers.logic) {
					game.managers.logic.vars.requiredCards = required;

					/* [rundenzaehler] Jeder Client zaehlt selbst mit: start = Runde 1,
					   jedes kampf:runde beendet eine und beginnt die naechste, ende
					   raeumt. Replay spielt start→runde→ende in Reihenfolge nach und
					   kommt auf dieselben Zahlen. ComboCards zeigt ihn im Kopfband. */
					const vars = game.managers.logic.vars;
					if (x.param === "start")      vars.kampfRunde = 1;
					else if (x.param === "runde") vars.kampfRunde = (vars.kampfRunde || 0) + 1;
					else if (x.param === "ende")  vars.kampfRunde = 0;
				}

				/* Kampfbeginn: Kartenpanel oeffnet sich selbst (frische Group liegt
				   in Phaser zuoberst = Vordergrund gratis) — die Aufforderung soll
				   niemand suchen. Offenes Panel: nur Aufgaben-Zeile auffrischen. */
				const cc = game && game.pluginsRJS && game.pluginsRJS.COMBOCARDS;
				if (meinOrt && cc && cc.view) {
					if (x.param === "start" && !cc.view.visible) cc.view.show();
					else if (cc.view.visible) cc.view.updateCombatHint();
				}

				// (Kampf-Empfang-Alert entfernt — stackte durch Redelivery; console.info oben reicht)

				/* [combat-queue] takt loest EINEN Schritt der Arbeitsbank; ende leert
				   die Queue. Speichern am ende: eigener Block unten (ende-Speicher-
				   stein), haengt bewusst NICHT am owner. */
				const owner = game && game.pluginsRJS && game.pluginsRJS.INVENTORY && game.pluginsRJS.INVENTORY.owner;

				/* [multi-tick] Nicht nur die aktuelle Sicht schlaegt: JEDE lokale
				   Figur mit Arbeit (hasCombatWork) tickt im Takt-Raum. Die Queue
				   fuellt sich nur auf dem Client, der die Puppe fuehrt — darum
				   tickt jede Figur im Netz genau einmal, ein Doppel-Tick kann
				   nicht entstehen. Vorher froren die Puppen-Geschwister der
				   Sicht ein und ihre ready-Zahlen beim Moderator alterten nicht
				   (OFFEN-Punkt 18.07.). Die Sicht (owner) tickt wie bisher IMMER
				   mit, auch ohne Arbeit — ihre Nachmeldung haelt die Kartenlage
				   des Fuehrenden frisch (noteReady lebt davon). */
				if (x.param === "takt") {
					const tickende = handle.givesComponents(StoryElement, { "used_schema": "Character" })
						.filter((c) => c.combatTick && c.position === x.ID_Name && c.hasCombatWork);
					if (owner && owner.combatTick && !tickende.includes(owner)) tickende.push(owner);
					if (tickende.length === 0)
						console.warn("Takt: keine Figur tickt in", x.ID_Name, "— niemand mit Arbeit, keine Sicht");
					tickende.forEach((c) => {
						c.combatTick(x.ID_Name);
						/* [moderator] Kartenlage nachmelden: der Takt hat ggf. einen
						   Schritt/eine Karte verbraucht — der Fuehrende rechnet mit
						   frischen Zahlen. Je getickter Figur, nur mein Raum. */
						if (c.position === x.ID_Name)
							de.faehub.poller.sendMessage({ "ID_Name": x.ID_Name, "ID_From": myTag(),
								"command": "bereit",
								"param": JSON.stringify({ name: c.name, n: c.combatQueue.length }) })
								.catch((err) => console.warn("bereit: Nachmeldung fehlgeschlagen —", err.message));
					});
				}

				/* [multi-tick] Abpfiff raeumt auch die Puppen-Baenke im Raum —
				   sonst spielte eine liegengebliebene Queue im NAECHSTEN Kampf
				   die alten Karten weiter. Die Sicht raeumt unten wie bisher
				   (raum-unabhaengig, unveraendert). */
				if (x.param === "ende")
					handle.givesComponents(StoryElement, { "used_schema": "Character" })
						.filter((c) => c !== owner && c.clearCombatQueue && c.position === x.ID_Name && c.hasCombatWork)
						.forEach((c) => { c.clearCombatQueue(); console.info("Queue:", c.name, "geleert (kampf:ende)"); });

				if (owner) {
					if (x.param === "ende" && owner.clearCombatQueue) owner.clearCombatQueue();

					/* [automat] Buchhaltung am RUNDENENDE (kampf:runde), nicht an
					   jedem Schlag — eine Runde = zwei Schlaege (Erstschlag +
					   Hauptschlag), steps/kahn/hooks altern EINMAL pro Runde.
					   Ops kommen stufenweise — unbekannte melden sich als warn,
					   die Liste brennt beim Ausbau ab. Nur MEIN Raum. env.lookup
					   speist die on-Bedingungen, env.game traegt kuenftige
					   fx-Ops. Suchwort "Automat:". */
					if (x.param === "runde" && de.faehub.automat && owner.position === x.ID_Name) {
						de.faehub.automat.tick(owner, null,
							{ lookup: (name) => owner.attributeValue(name), game })
							.then((prot) => {
								prot.forEach((z) => console.info("Automat:", owner.name, "—", z));
								/* Buchhaltung sichtbar machen — aber nur fuer die
								   eigene Figur (jeder Client fuehrt seine eigene) */
								if (prot.length > 0 && owner.isActive && de.faehub.toast)
									de.faehub.toast(prot.join("  ·  "));
							});
					}
				}

				/* [ende-Speicherstein] Replay-Schutz: der Abpfiff setzt die
				   Wasserlinie der EIGENEN (aktiven) Figur auf die ende-Zeile,
				   synct und speichert — der naechste Boot pollt erst DAHINTER,
				   der ganze Kampf (kampf/attack/bereit/effect) spielt nicht
				   erneut ein. EINMAL pro Kampf, nicht je Takt (Batch-Skip-
				   Gefahr fuer Charakter-Kommandos). Nur der Aktive speichert
				   (STW-Regel, wie der Effekt-Pfad). Haengt nicht am owner:
				   auch wer per Puppe fuehrt, speichert seine eigene Figur.
				   PUPPEN verewigt zusaetzlich der Fuehrende (unten) — sonst
				   koennten NPCs weder sterben noch angeschlagen bleiben.
				   Suchwort "Speicherstein". */
				if (x.param === "ende") {
					const figuren = handle.givesComponents(StoryElement, { "used_schema": "Character" });
					const aktive = figuren.filter((c) => c.isActive);
					/* Nur speichern, wenn die Wasserlinie wirklich STEIGT — ein
					   replaytes ende (x.ID unter dem gespeicherten Stand) loeste
					   sonst bei jedem Boot einen Save aus (Log 15.07.: 9 Steine
					   pro Boot, alle "538"). Gepueft wird gegen savedID (zuletzt
					   PERSISTIERT) — lastID rennt in-memory jedem Poll-Batch
					   hinterher und verwarf am 15.07. abends einen LIVE-Abpfiff
					   als Replay (Log: "ende-Replay (ID 876)"). */
					const meine = aktive.filter((c) => Number(x.ID) > c.savedID);
					/* [puppen-stein] NUR der Fuehrende (sein Abpfiff — Idiom wie
					   beim Moderator) speichert die HERRENLOSEN Beteiligten:
					   geclaimte Figuren speichert deren eigener Spieler-Client,
					   ein zweiter Save waere Konfliktfutter. Gleiche Wasser-
					   linien-Bremse wie oben. */
					const puppen = (de.faehub.stn_e.library.isAdmin() && x.ID_From === myTag())
						? figuren.filter((c) => !c.isActive && !c.user_tag
							&& kampfBeteiligte.has(c.name) && Number(x.ID) > c.savedID)
						: [];
					const alle = meine.concat(puppen);
					alle.forEach((c) => {
						c.lastID = Math.max(c.lastID, Number(x.ID));
						c.sync();
						console.info("Speicherstein:", c.name, (puppen.includes(c) ? "(Puppe) " : "") + "— Wasserlinie", c.lastID, "gespeichert (kampf:ende)");
					});
					if (alle.length > 0) alle[0].handle.save_all();
					else if (aktive.length === 0) console.warn("Speicherstein: kampf:ende ohne aktive Figur — nichts zu speichern");
					else console.debug("Speicherstein: ende-Replay (ID", x.ID, ") — Wasserlinie schon dahinter, kein Save");
				}

				/* [moderator] Der Fuehrende = der Admin, dessen Startschuss das
				   war: start uebernimmt den Raum, ende ist der Abpfiff. Replay
				   spielt start→ende in Reihenfolge nach und hinterlaesst den
				   Moderator korrekt AUS; ein Reload MITTEN im Kampf laesst ihn
				   wieder anlaufen (letztes start ohne ende). */
				if (de.faehub.moderator && de.faehub.stn_e.library.isAdmin() && x.ID_From === myTag()) {
					/* Anlauf nur im eigenen Raum (raum-sieb): replayte Start-
					   schuesse fremder Orte weckten sonst Geister-Moderatoren
					   (Log 15.07. abends: Lauf 5-8, warteten auf niemanden).
					   stop bleibt ungesiebt — Abpfeifen ist immer ungefaehrlich. */
					if (x.param === "start" && meinOrt)
						de.faehub.moderator.start({ room: x.ID_Name, myTag: myTag(), game, owner });
					if (x.param === "ende") de.faehub.moderator.stop();
				}

				/* [abpfiff-frei] ende raeumt die Teilnahme: Ledger + Austritte —
				   die Panel-Zeilen zeigen wieder "frei", ohne dass der GM jede
				   Figur per Hand austraegt (STW 18.07.). Steht bewusst NACH dem
				   Speicherstein: der liest das Ledger fuer die Puppen-Saves.
				   Nur mein Raum (wie der start-Wisch). Claims bleiben unberuehrt
				   — es endet die Kampf-Teilnahme, nicht der Besitz. */
				if (x.param === "ende" && meinOrt) {
					kampfBeteiligte.clear();
					kampfAusgetreten.clear();
					const ap = game && game.pluginsRJS && game.pluginsRJS.ADMINPANEL;
					if (ap && ap.view && ap.view.visible) ap.view.show();
				}
			});
		});
	},

	/*
	*	Angriff-Empfaenger: der Angreifer sendet in combatTick
	*	command=="attack" an den Verteidiger (ID_Name), param = JSON der
	*	Aktion {type,name,pos,diced,chance,damage,defence}. Die Verteidiger-
	*	Instanz loest via actionResolver auf (compareAction -> effect/onFail
	*	-> sendEffects an beide Seiten; Anwendung: applyResolved im
	*	effect-Listener, Kampf-Folgen verewigen sich als Attribute).
	*	Eigene Wasserlinie (at-least-once → nicht doppelt). Suchwort "attack:".
	*/
	initAttackListener(handle, game)
	{
		if (!de.faehub.poller || de.faehub.stn_e.library._attackListenerOn) return;
		de.faehub.stn_e.library._attackListenerOn = true;

		let seenAtk = 0;
		de.faehub.poller.addEventListener('newCommands', (e) => {
			e.detail.filter((x) => x.command == "attack" && x.ID > seenAtk).forEach((x) => {
				seenAtk = Math.max(seenAtk, x.ID);

				let action = null;
				try { action = JSON.parse(x.param); }
				catch (err) { console.warn("attack: param nicht parsebar von", x.ID_From, "—", err); return; }

				console.info("attack:", action, "@", x.ID_Name, "(von", x.ID_From + ")");
				/* Verteidiger ueber den gespeicherten Namen aus dem handle holen —
				   NICHT ueber owner/Puppe: es muss die echte angegriffene Person
				   getroffen werden, auch wenn zeitweise ein Stellvertreter fuehrt.
				   (gleicher Idiom wie kampf-/despawn-Listener) */
				const opfer = handle.givesComponents(StoryElement, {"used_schema": "Character", "name": x.ID_Name}).pop();

				/* [aktions-log] diced traegt schon den Technik-Aufschlag (wurf−atk),
				   chance ist der Zielwert (roll-under) — so wie compareAction rechnet.
				   Raum = Standort des Verteidigers (attack selbst traegt keinen Ort);
				   unbekannter Verteidiger → ohne Raum, die Zeile erscheint ueberall. */
				const kurz = (n, len) => de.faehub.stn_e.library.aktionsLog.kurz(n, len);
				de.faehub.stn_e.library.aktionsLog.push("angriff",
					kurz(x.ID_From) + " → " + kurz(x.ID_Name) + ": „" + kurz(action.name || action.type || "?", 12) + "“"
					+ " (Wurf " + action.diced + " / Ziel " + action.chance + ", dmg " + action.damage + ")",
					opfer ? opfer.position : "");

				if (!opfer) { console.warn("attack:", x.ID_Name, "— hier unbekannt, kein Verteidiger"); return; }
					opfer.actionResolver(action, x.ID_From);
			});
		});
	},

	/*
	*	Admin-Schalter: bis die Session das Flag setzt (securitylevel-Block in
	*	der startpage, Rechte-Runde vor dem Zeltlager), dient ?admin in der URL
	*	als Dev-Werkzeug — gleiche Grammatik wie ?als= bei der Bindung.
	*/
	isAdmin()
	{
		return de.faehub.isAdmin ?? new URLSearchParams(window.location.search).has('admin');
	},

	/*
	*	[karten-sicht] Kartenliste JE FIGUR (STW 18.07.): der Admin-Geist
	*	(Admin-Browser + invisible-Koerper) sieht NUR Admin-Karten — er
	*	spielt nicht selbst, er leitet. Jede echte Figur (auch gefuehrte
	*	Puppe) sieht nur ihre eigenen: keine Admin-Karten, und canUseCard
	*	siebt nach Attributen. Ein Filter an einer Stelle; Konsumenten:
	*	onStart (Boot) und switchPuppet (jeder Sichtwechsel).
	*/
	cardsFor(character, handle)
	{
		if (!handle) { console.warn("cardsFor: kein Handle — leere Kartenliste"); return []; }
		const geist = de.faehub.stn_e.library.isAdmin() && !!(character && character.invisible);
		return handle.givesComponents(StoryElement, {"used_schema": "Combo_Cards"})
			.map((card) => card.displayModel)
			.filter((card) => geist
				? card.category === "Admin"
				: (card.category !== "Admin" && (!character || character.canUseCard(card))));
	},

	/*
	*	su ohne Neuladen — die SICHTEN wechseln den Charakter: Inventar
	*	(owner-Setter haengt Listener sauber um), Kartenprozess (liest owner
	*	zur Spielzeit), HUD-Ortszeile und Story-Vars (health). Die Story
	*	selbst bleibt beim geboundenen Charakter — "man kann halt nur nicht
	*	laufen" (STW). Rueckweg: nochmal mit dem alten Charakter aufrufen.
	*/
	switchPuppet(game, character)
	{
		if (!character) return;
		/* Heimatfigur beim ERSTEN Wechsel merken — fuer den Zurueck-Knopf */
		if (!this._heim && "INVENTORY" in game.pluginsRJS)
			this._heim = game.pluginsRJS.INVENTORY.owner;
		if ("INVENTORY" in game.pluginsRJS) game.pluginsRJS.INVENTORY.owner = character;
		if ("GameHUD" in game.pluginsRJS) game.pluginsRJS.GameHUD.setLocation(character.locationName);
		character.gameVars = game.managers.logic.vars;
		/* [karten-sicht] die Kartenliste gehoert zur Sicht: je Figur neu
		   rechnen (Admin-Geist nur Admin-Karten, Puppe nur ihre) und ein
		   offenes Kartenpanel sofort neu malen — sonst spielte die Puppe
		   aus dem alten Blatt */
		if ("COMBOCARDS" in game.pluginsRJS) {
			game.managers.logic.vars.comboCards = this.cardsFor(character, character.handle);
			const cc = game.pluginsRJS.COMBOCARDS;
			if (cc.view && cc.view.visible) cc.view.show();
		}
		console.info("Puppe:", character.name, "— Sichten umgehaengt, Story bleibt");
	},

	/* die beim Boot gebundene Figur (gesetzt beim ersten switchPuppet) */
	_heim: null,

	/*
	*	Admin: unbespielt und unbesetzt = claimbar (kein isActive, kein user-tag).
	*/
	listUnclaimedCharacters(handle)
	{
		return handle.givesComponents(StoryElement, {"used_schema": "Character"})
			.filter((c) => !c.isActive && !c.user_tag)
			.map((c) => ({ "name": c.name, "vorname": c.forename, "nachname": c.surname }));
	},

	/*
	*	Identitaetswechsel (Admin): claim → Reload bindet neu (?als=<userTag>).
	*	Server prueft atomar: nur freie oder eigene Charaktere sind claimbar.
	*/
	claimCharacter(name, userTag)
	{
		return de.faehub.poller.sendMessage({"ID_Name": name, "ID_From": userTag, "command": "claim", "param": userTag});
	},

	/*
	*	"...und dann wieder er sein" — nur der Besitzer kann freigeben.
	*/
	releaseCharacter(name, userTag)
	{
		return de.faehub.poller.sendMessage({"ID_Name": name, "ID_From": userTag, "command": "release", "param": userTag});
	}

}

    /**
    *	Entrance_Tag
    *
    *	Ein Tag für bla
    */

	class Entrance_Tag extends StoryElement  {
		
		#storyElements = [];
		
		#save_json_object = (function (value) {

				//if(value.hasOwnProperty("isActive")&& typeof value["isActive"] == 'boolean' )
				//	this.#isActive = value["isActive"];
		
		});
		
		 constructor (json, handle, state = ELEMENT.FILLEDDATA)
       	   	{
       	   		super(json, handle, state);
       	   		
       	   		if(json.hasOwnProperty("element_model") )
       	   		{
       	   			this.#save_json_object(this.element_model);
       	   		
       	   		let myEntrance = this; 
       	   		handle.addEventListener('ready', (me) =>{
       	   				
       	   			myEntrance.jsonToList(myEntrance.element_model.Path).forEach( (item) => 
       	   				{ 
       	   					myEntrance.add(...item);
       	   	   	   	   
       	   	   	   	    });
       	   			
       	   		});
       	   		}
       	   		//#storyElements
       	   		
       	   	}
       	   	
		action(scene, sArray)
       	   	{
       	   		
       	   	
       	   	}
       	   	
       	   	giveStory(character)
       	   	{
       	   		for (const element of this.#storyElements) {
       	   			if( character.checkConstrains(element))return element.way;
    			}   	   		
       	   		
       	   	}
       	   	
       	   // brings JSON arrays with objects into lists with ids in it
       	   jsonToList(json_lists)
       	   {
       	   	   
       	   	   let res = [];

       	   	   if(json_lists)
       	   	   json_lists.forEach( (item) => 
       	   	   	   { 
       	   	   	   	   let line = [];
       	   	   	   	   if(item.hasOwnProperty("constraints"))  line.push(item.constraints); //throw
       	   	   	   	   if(item.hasOwnProperty("id"))  line.push(item.id); //throw
       	   	   	   	   res.push(line);
       	   	   	   	   
       	   	   	   });
       	   	   return res;
       	   }
       	   
       	   add(constrains, element)
       	   {
       	   	  

       	   	   let me = this;

       	   	   	   if(typeof element == 'string')
       	   	   	   	   this.#storyElements.push( {"constrains" : constrains, "way": this.handle.givesClassByID(element)});
       	   	   	   if(typeof element == 'object')
       	   	   	   	   this.#storyElements.push( {"constrains" : constrains, "way": element});


       	   	}
	}

    StoryElement.push('Entrance_Tag', Entrance_Tag);

    /**
    *	ActiveElement
    *
    *	DAs sind alle Elemente, die man einsammeln oder benutzen kann
    */

    
    
   	class ActiveElement extends StoryElement  {
		
   		#id = "";
   		#type = "";
   		#category = "";
   		#clone = false;
   		
   		#plugIn;
   		#settings = {};
   		#phaserBtn;
   		#typeBasedData;
   		#chest = [];
   		
         	 // saves the isActive value
	#save_json_object = (function (value) {

			//console.info(de.faehub.library.extractIds(this.element_model,'category'));
			
			this.#type = de.faehub.library.extractIds(this.element_model,'type').pop();
			
			let ownObject = this;
			let isClone = this.#clone;
			
			if(this.#type == "container")
				this.#typeBasedData = {
				"parent" : ownObject,
				"unique" : true,
				"id" : this.id,
				"name" : de.faehub.library.extractIds(this.element_model,'name').pop(),
				"description" : "wuppwupp",
				"displayName": de.faehub.library.extractIds(this.element_model,'displayName').pop(),
				"color":  de.faehub.library.extractIds(this.element_model,'color').pop(), //de.faehub.stn_e.library.valuesToActiveElement(obj, context,
				"inventory_settings":  de.faehub.library.extractIds(this.element_model,'inventory').pop(),
				"inventory": [],
				"slots":  de.faehub.library.extractIds(this.element_model,'slots').pop(),
				"show": false
				};


			if(this.#type == "character")
				this.#typeBasedData = {
				"name" : de.faehub.library.extractIds(this.element_model,'displayName').pop(),
				"sprite": de.faehub.library.extractIds(this.element_model,'sprite').pop(),
				"category":  de.faehub.library.extractIds(this.element_model,'category').pop(), //de.faehub.stn_e.library.valuesToActiveElement(obj, context,
				"slots":  0,
				"show": false
				};
				
			if(this.#type == "clothing")
				this.#typeBasedData = false;
			
			if(this.#type == "equipment")
				this.#typeBasedData = false;
			
			if(this.#type == "item")
				this.#typeBasedData = {
				"name" : STN_game_environment.SelectLanguage(
				 de.faehub.library.extractIds(this.element_model,'name').pop()
				 ),
				"sprite": de.faehub.library.extractIds(this.element_model,'sprite').pop(),
				"description" : STN_game_environment.SelectLanguage(
				 de.faehub.library.extractIds(this.element_model,'description').pop()
				 ),
				"category":  de.faehub.library.extractIds(this.element_model,'category').pop(), //de.faehub.stn_e.library.valuesToActiveElement(obj, context,
				"slots":  de.faehub.library.extractIds(this.element_model,'slots').pop(),
				"show": true,
				"unique" : false,
				"price": de.faehub.library.extractIds(this.element_model,'price').pop() ?? null
				};
		
	});
   		
		 constructor (json, handle, state = ELEMENT.FILLEDDATA)
       	   	{
       	   		super(json, handle, state);
       	   		
           	   	if(json.hasOwnProperty("element_model") )
       	   		{
       	   			this.#save_json_object(this.element_model);
       	   		}
       	   		
       	   		let my = this;
       	   		
       	   		handle.addEventListener('ready', (me) =>
       	   			{
       	   				my.ready(handle);
       	   			});

       	   		console.debug(this.element_model, this.#type, this.#clone, "active");
       	   		
       	   		// TODO Prepare 
       	   		this.#id = this.DocumentID;
    
       	   		
       	   	}
       	   	

       	   	
		action(scene, sArray)
       	   	{
       	   		if(this.#type == "container")
       	   			this.#phaserBtn = this.#plugIn.plugIn.createObject(this.#settings, this); // creates a sprite
       	   	}
       	   	
       ready(handle)
       {
       	   const thisObject = this;
       	   //console.debug(element, "inventory");
       	   if(this.#type == "container")
       	   {
       	   		let inventory = this.#typeBasedData.inventory;
       	   		console.debug(this.#typeBasedData, "inventory");
       	   		
       	   		if("inventory_settings" in this.#typeBasedData && this.#typeBasedData.inventory_settings !== undefined)
				this.#typeBasedData
					.inventory_settings
					.forEach((element, index) => {
							//element.context.id = thisObject.id + "_" + index;
											console.debug(element, "inventory");
							inventory.push(
						de.faehub.stn_e.library.valuesToActiveElement(this.handle.givesClassByID(element.element), element.context) 
					);}
					);
			}	
       	   
       	   this.#plugIn = handle.givesComponents( de.faehub.engine, {})[0];
       }
       	   	
       onClick(element, game)
       {
       	    if(!("INVENTORY" in game.pluginsRJS)){ console.error("no inventory found!"); return; }
       	    
       	    if(this.#type == "container")
       	    {
       	    	let inventory = this.#chest;
       	    	inventory.length = 0;
       	    	this.#typeBasedData.inventory.forEach((element, index) => { inventory.push( element.jsonID ); });
       	    	console.debug("container", inventory);
       	    	game.pluginsRJS.INVENTORY.chestToInventory(this, inventory); //JSON.parse('[{"id":"key", "name":"Schlüssel", "icon":"phone1", "desc":"wuppwupp"}]')
       	    	console.debug("container", "closed");
       	    }
       	    
       	    
       }

       onEndChestToInventory()
       {
       	   console.info("chest closed");
       }
       
       hide()
       {
       	   this.#plugIn.plugIn.removeComponent(this.#phaserBtn);
       }

       /* [HOOKS] Effekt-Zeile aus dem Element-JSON (unter description, s.
          blueprints/active_element.json): dieselben Wenn→Dann-Elemente wie
          im 'on'-Slot der Attribute — EINE Grammatik, mehrere Absender.
          Anwendung (Nehmen/Ablegen, gebunden/permanent) kommt mit der
          Item-Runde; hier wird nur gelesen. Kein Feld → []. */
       get effects()
       {
       	   const res = de.faehub.library.extractIds(this.element_model, 'effects').pop();
       	   if(res === undefined) return [];
       	   if(!Array.isArray(res)){ console.warn("ActiveElement.effects: kein Array —", res); return []; }
       	   return res;
       }

       set settings(settings)
       {
       	   if(settings)
       	   	   this.#settings = settings ;
       	   else
       	   	   this.#settings = {};
       	   /*
       	   if("unique" in this.#settings)
       	   {
       	   	   if("unique" in this.#typeBasedData)
       	   	   	   this.#typeBasedData.unique = this.#settings.unique;
       	   	   this.#clone = this.#settings.unique;
       	   }
       	   */
       	   if(!("many" in this.#settings))
       	   	   this.#settings.many = 1;

       	   console.debug("settings", settings);
       }
       
       set isClone(bool){this.#clone = bool;}
       
       get isClone(){return this.#clone;}	   	
       get settings(){return this.#settings;}
       get settings_stringified(){return JSON.stringify(this.settings);}
       get id(){return this.#id;}
       get type(){return this.#type;}
       get jsonID(){
       	let res = { ...this.#settings };
       	res.obj = this;
       	res.name = this.#typeBasedData.name;
       	res.icon = this.#typeBasedData.sprite;
       	res.desc = this.#typeBasedData.description;
       	res.show = this.#typeBasedData.show;
       	res.many = this.#settings.many;
       	res.price = this.#typeBasedData.price ?? null;
       	return res;
       }
       get allowShowing()
       {
       	   if("show" in this.#typeBasedData)
       	   	   return this.#typeBasedData.show;
       	   else
       	   	   return false;
       }

       get price() { return this.#typeBasedData ? (this.#typeBasedData.price ?? null) : null; }

       set price(value)
       {
       	   if(this.#typeBasedData) this.#typeBasedData.price = value;
       }

       	   	//.givesComponents( de.faehub.engine, {})
       	   	
       	/*   	
       	refreshModel(newObject){
    	this.element_model = newObject.element_model;
    	
    			this._element_state = ELEMENT.FILLEDDATA;
    	
    			//console.log("Update gespeichertes");
    			//console.debug(newObject.element_model);
    			
    	       	this.#inventory.length = 0;
       	   	   	this.#relations.clear();
       	   	   	this.#quests.clear();
       	   	   	this.#knownPlaces.clear();
       	   	   	this.#marks.clear();
       	   	   	this.#attributes.clear();
       	   	   	 this.#abilities.clear();
    	
    	      	   	this.add(
       	   			this.jsonToList(this.element_model.inventory).concat(
       	   				this.jsonToList(this.element_model.relations),
       	   				this.jsonToList(this.element_model.quests),
       	   				this.jsonToList(this.element_model.knowPlaces),
       	   				this.jsonToList(this.element_model.marks),
       	   				this.jsonToList(this.element_model.attributes),
       	   				this.jsonToList(this.element_model.abilities)
       	   			));
    	
    	}
    	
    	       	   sync(){
       	   	   
       	   	   
       	   	   this.element_model.positionInGame =  this.#positionMarker;
       	   	   //if("toDoCounter" in this.element_model)
       	   	   this.element_model.toDoCounter = this.#todoCounter;       

       	   	   this.element_model.inventory = [... this.#inventory].map(obj =>{ return { 'id' : obj.DocumentID, 'context': obj.settings_stringified, 'forSell': obj.price }; });
       	   	   this.element_model.relations = [...this.#relations].map(obj => {return { 'id': obj.DocumentID};});
       	   	   this.element_model.quests = [...this.#quests].map(obj => {return { 'id': obj.DocumentID};});
       	   	   this.element_model.knowPlaces = [...this.#knownPlaces].map(obj => {return { "id": obj.DocumentID};});
       	   	   this.element_model.marks = [...this.#marks].map(obj => {return { 'id': obj.DocumentID};});
       	   	   this.element_model.attributes = [...this.#attributes].map(obj => {return { 'id':obj.DocumentID};});
       	   	   this.element_model.abilities = [...this.#abilities].map(obj => {return { 'id': obj.DocumentID};});

       	   	   this._element_state =  ELEMENT.ALTERED;
       	   }
    	*/
    	
	}

    StoryElement.push('active_element', ActiveElement);

    
   	class Combo_Cards extends StoryElement  {

		 constructor (json, handle, state = ELEMENT.FILLEDDATA)
       	   	{
       	   		super(json, handle, state);

       	   	}

       	   	// element_model kann bei leeren Karten fehlen
       	   	get #model(){ return this.element_model ?? {}; }

       	   	// Einzel-Getter — auch Suchparameter für givesComponents-Statements
       	   	get category()         { return this.#model.category ?? ""; }
       	   	get subcategory()      { return this.#model.subcategory ?? ""; }
       	   	get style()            { return this.#model.style ?? ""; }
       	   	get mode()             { return this.#model.mode ?? ""; }
       	   	get skillRequirement() { return this.#model.skillRequirement ?? []; }
       	   	get baseStamina()      { return this.#model.stamina ?? 0; }
       	   	get sequence()         { return this.#model.sequence ?? []; }
       	   	get stepCount()        { return this.sequence.length; }
       	   	get totalStamina()     { return this.baseStamina + this.sequence.reduce((sum, st) => sum + (st.stamina ?? 0), 0); }
       	   	// alle actionTypes der Schritte, ohne Dubletten (z.B. ["utility","attack"])
       	   	get actionTypes()      { return [...new Set(this.sequence.map(st => st.actionType).filter(Boolean))]; }

       	   	// Zusammengefasst: das Objekt, das die Anzeige (ComboCardsView) konsumiert.
       	   	// _locked kommt später aus dem Abgleich skillRequirement <-> Character-Abilities.
       	   	get displayModel()
       	   	{
       	   		return {
       	   			/* [CARD-ID] eindeutige Rueckverfolgung zur Handle-Instanz:
       	   			   Anzeigename und Element-Name duerfen abweichen (Zweibeinige
       	   			   Ueberlegenheit vs Comb#...), Namens-Lookup findet dann nichts */
       	   			"id":               this.DocumentID,
       	   			"name":             this.#model.name ?? this.name,
       	   			"description":      this.#model.description ?? "",
       	   			"category":         this.category,
       	   			"subcategory":      this.subcategory,
       	   			"style":            this.style,
       	   			"mode":             this.mode,
       	   			"skillRequirement": this.skillRequirement,
       	   			"stamina":          this.baseStamina,
       	   			"sequence":         this.sequence
       	   		};
       	   	}

		action(scene, sArray)
       	   	{}

	}

    StoryElement.push('Combo_Cards', Combo_Cards);
    
    
   	class Attribute extends StoryElement  {

		/* ÜBERHOLT (Attribut-Runde): Nutzdaten wohnen jetzt am CHARACTER
		   (element_model.attributes → {id, data}), das Katalog-Attribut bleibt
		   Einzelstück ohne per-Charakter-Zustand. #data bleibt vorerst als
		   Durchreicher stehen, bis der letzte Aufrufer umgezogen ist. */
		#data = "";

		/* Feld-Grammatik: die per-Charakter-Nutzdaten sind ein ;-getrennter
		   String mit fester Slot-Reihenfolge. Nur das Attribut versteht das
		   Format (Grammatik hier, Text am Charakter) — deshalb wohnt der
		   Tokenizer hier, obwohl die Daten es nicht tun. Erweiterung: neue
		   Slots hinten anhängen, alte Strings bleiben gültig. Formeln wohnen
		   NICHT im Feld, sondern in rules (Blueprint); im Slot steht nur das
		   ausgerechnete Ergebnis. Slot 'on': einmalig eingebettete
		   Wenn→Dann-Elemente als JSON-Array (STW-Design, s. hooksRead). */
		static FIELD_SLOTS = ['value', 'min', 'max', 'steps', 'on'];

		 constructor (json, handle, state = ELEMENT.FILLEDDATA)
       	   	{
       	   		super(json, handle, state);

       	   	}

		action(scene, sArray)
       	   	{}

		get data(){ return this.#data; }
		set data(value){ this.#data = value ?? ""; }

		/* Tokenizer, schreibend: wendet "max:60" (auch "physical.max:60" —
		   Prefix ist nur Routing und fällt ab) auf ein Feld an und liefert
		   das neue Feld: ("", "max:60") → ";;60;". Reine Funktion, kein
		   Instanzzustand — der Charakter reicht sein Feld herein und
		   speichert, was zurückkommt. */
		fieldWrite(field, instruction)
		{
			const raw = String(instruction ?? "");
			const cut = raw.indexOf(":");
			if(cut < 0){ console.warn("Attribute.fieldWrite: keine Anweisung der Form name:wert —", raw); return field ?? ""; }
			const slot  = raw.slice(0, cut).split(".").pop().trim();
			const value = raw.slice(cut + 1).trim();
			const idx   = Attribute.FIELD_SLOTS.indexOf(slot);
			if(idx < 0){ console.warn("Attribute.fieldWrite: unbekannter Slot '" + slot + "' — kenne:", Attribute.FIELD_SLOTS.join(";")); return field ?? ""; }
			if(value.includes(";")){ console.warn("Attribute.fieldWrite: ';' im Wert nicht erlaubt —", value); return field ?? ""; }
			const slots = String(field ?? "").split(";");
			while(slots.length < Attribute.FIELD_SLOTS.length) slots.push("");
			slots[idx] = value;
			return slots.join(";");
		}

		/* Tokenizer, lesend: (";;60;", "max") → "60". Leerer Slot oder zu
		   kurzes Feld → "" (= nicht gesetzt). */
		fieldRead(field, slotName)
		{
			const slot = String(slotName ?? "").split(".").pop().trim();
			const idx  = Attribute.FIELD_SLOTS.indexOf(slot);
			if(idx < 0){ console.warn("Attribute.fieldRead: unbekannter Slot '" + slot + "' — kenne:", Attribute.FIELD_SLOTS.join(";")); return ""; }
			return String(field ?? "").split(";")[idx] ?? "";
		}

		/* [HOOKS] Slot 'on': einmalig eingebettete Wenn→Dann-Elemente
		   (STW-Design): ;[{"on":"gespuer >= 2","todo":"+","element":"mark.x"}];
		   Der Dann-Teil ist eine Element-ID — Character.add/remove sortiert
		   sie selbst in die richtige Liste (Mark, Attribut, ...). Grammatik
		   wohnt hier wie beim Tokenizer, der Text am Charakter. Unlesbares
		   liefert [] und meldet sich. */
		hooksRead(field)
		{
			const raw = this.fieldRead(field, 'on');
			if(raw === "") return [];
			try {
				const arr = JSON.parse(raw);
				if(Array.isArray(arr)) return arr;
				console.warn("Attribute.hooksRead: 'on'-Slot ist kein Array —", raw);
			}
			catch(e){ console.warn("Attribute.hooksRead: 'on'-Slot unlesbar —", raw, e.message); }
			return [];
		}

		/* Gegenstueck: Hook-Liste zurueck in den 'on'-Slot. Leere Liste
		   raeumt den Slot (verbrauchte Hooks verschwinden — einmalig). */
		hooksWrite(field, hooks)
		{
			const json = (hooks && hooks.length > 0) ? JSON.stringify(hooks) : "";
			return this.fieldWrite(field, "on:" + json);
		}

		/* Bedingung "name op zahl" ("gespuer >= 2") gegen lookup(name)
		   pruefen. Ops: >= <= > < = == !=. LEER = immer wahr (Item-Effekte
		   ohne Bedingung, s. blueprints/active_element.json). Unlesbar →
		   warnen, false — der Hook feuert nie, bleibt aber sichtbar stehen. */
		hookDue(hook, lookup)
		{
			const cond = String((hook && hook.on) ?? "").trim();
			if(cond === "") return true;
			const m = cond.match(/^([A-Za-z_][\w.-]*)\s*(>=|<=|==|!=|=|>|<)\s*(-?\d+(?:\.\d+)?)$/);
			if(!m){ console.warn("Attribute.hookDue: Bedingung unlesbar —", cond); return false; }
			const left  = lookup ? Number(lookup(m[1])) : 0;
			const right = parseFloat(m[3]);
			switch(m[2]){
			case ">=": return left >= right;
			case "<=": return left <= right;
			case ">":  return left >  right;
			case "<":  return left <  right;
			case "!=": return left != right;
			default:   return left == right;   // "=" und "=="
			}
		}

		/* Karten-Filter WOHNT hier: passt eine skillRequirement zu MIR? id-Match
		   jetzt — letztes Segment nach dem Punkt, tolerant ob "Attribute."-Prefix
		   dransteht ("Attribute.physical" und "physical" → "physical"). Das Band
		   (requirement.value gegen den data-Wert) kommt, sobald data lädt. */
		matches(requirement)
		{
			if(!requirement || !requirement.id) return false;
			const reqName = String(requirement.id).split(".").pop();
			const myName  = String(this.name ?? this.DocumentID ?? "").split(".").pop();
			return reqName === myName;
		}

		/* Typ des Attributs aus dem JSON ziehen (Vorbild: ActiveElement.#save_json_object).
		   z.B. "PlayerType" — Basis fuer "gleicher Typ, aber kein Match → filtern". */
		get type(){ return de.faehub.library.extractIds(this.element_model, 'type').pop() ?? ""; }

	}

    StoryElement.push('attribute', Attribute);
    /* Elemente tragen used_schema "Attribute" (GROSS, = for_schema/Blueprint), die
       Subklassen-Registry löst case-sensitiv auf (guided_edit.js:1135). Ohne diese
       Zeile wird ein Attribut beim Laden NICHT als Attribute-Instanz erkannt → landet
       nicht in #attributes → sync schreibt attributes:[] zurück (wischt Editor-Eingabe). */
    StoryElement.push('Attribute', Attribute);

   	class Mark extends StoryElement  {
		
		 constructor (json, handle, state = ELEMENT.FILLEDDATA)
       	   	{
       	   		super(json, handle, state);
       	   		
       	   	}
       	   	
		action(scene, sArray)
       	   	{}
       	   	
	}

    StoryElement.push('mark', Mark);
    
    
   	class Quest extends StoryElement  {
		
		 constructor (json, handle, state = ELEMENT.FILLEDDATA)
       	   	{
       	   		super(json, handle, state);
       	   		
       	   	}
       	   	
		action(scene, sArray)
       	   	{}
       	   	
	}

    StoryElement.push('quest', Quest);
    
    /**
    *	Monster
    *
    *	Mal sehen, was ich damit mache
    */
    
     class Monster extends StoryElement  {
       
       	   	constructor (json, handle, state = ELEMENT.FILLEDDATA)
       	   	{
       	   		super(json, handle, state);
       	   		
       	   	}
       	   
       };
    
    StoryElement.push('Monster',Monster);
    
    /**
    *	Ability
    *
    *	Alle Aktionen, die man so machen kann.
    */    
    
     class Ability extends StoryElement  {
       
     	 #order = 0;
     	 #state = 0;
     	 #abilityFunction = "";
     	 #argList = [];
     	 
       	   	constructor (json, handle, state = ELEMENT.FILLEDDATA)
       	   	{
       	   		super(json, handle, state);
       	   		
       	   		let toFunction = ['position', 'command'];
       	   		let argList =  this.#argList = [];
       	   		if("params" in this.element_model)
       	   		{

       	   				this.element_model.params.forEach((element) =>  
         			 	 {
         			 	 	 toFunction.push(element.name);
         			 	 	 argList.push({"name":element.name, "value":element.value } );
         			 	 });
       	   			
       	   		}
       	   		
       	   		if("callFunction" in this.element_model)
       	   		{
       	   			//const stripped = this.element_model.callFunction;  //(/\/|\./g, '');
       	   			//console.debug(stripDoubleBackslashes(stripped.concat(" // hier mache ich einen Umbruch \n // und bin hier \\n hier habe ich doppelescaped")));
       	   			toFunction.push(this.element_model.callFunction);
       	   		}
       	   		else
       	   		{
       	   			let body = "console.log(\"no commands!\")";
       	   			toFunction.push(body);
       	   		}
       	   		
       	   		//console.debug(toFunction);
       	   		this.#abilityFunction = new Function(... toFunction);
       	   		
       	   		this.#state = this.element_model.state;
       	   		this.#order = this.element_model.order;
       	   		
       	   		
       	   		
       	   	}
       	   		
       	   	get executiveFunction(){return this.#abilityFunction;}
       	   	get executiveFunctionArgList(){return [{"name":"position" }, {"name":"command"}] .concat(this.#argList);}
       	   	get order(){return this.#order; }
       	   	
       	   	action(scene, sArray)
       	   	{
       	   		let myID = this.DocumentID;
       	   		let functionCall = { "call FaeHub": null, "position": scene ,"command":myID};
       	   		
       	   		this.#argList.forEach((element) =>  {functionCall[element.name] = element.value;});
       	   		
       	   		sArray.push(functionCall);
       	   	}
       };
    
    StoryElement.push('ability',Ability);
    
    
    /*
    *	Story_path provides movement trough a decission tree.
    */
    class Story_path extends StoryElement  {
       
    	static SAVESPATH = true; // 'place', 'story' 
    	
         #currentBG = "";
         #index = [];	 
         #edges = [];
         #listOfTriplets;
         #additiveList = [];
         #ListOfActors = new Set();
         #arrayOfActiveElements = [];
         #lastID = ""; // Last ID for a return to a building
         #returnID = false;
         
         get attributes(){return {"bg": this.#currentBG}; }
         get savePath(){return (this.used_schema == 'Buildings_places');}

         // All directed edges of this tree + cross-tree additions.
         // Each entry: { "first-element-id", "third-element-id", "third-element-node" }
         // third-element-node carries the destination node object (use .weight for Dijkstra cost).
         get triplets(){ return this.#listOfTriplets.concat(this.#additiveList); }
         set attributes(attributes)
         {
         	 if("bg" in attributes)this.#currentBG = attributes.bg;
         }
         set returnID(id){
         //console.debug("found", "übergabe", id);
         this.#returnID = id;}
         
         addArrayFromRemoteElement(remote)
         {
         	 //console.debug(remote, "add");
         	 this.#additiveList.push(...remote);
         }
         
         addToPosition(obj)
         {
         	 this.#ListOfActors.add(obj);
         	 console.debug("position", this.#ListOfActors);
         }
         
         removeFromPosition(obj)
         {
         	 this.#ListOfActors.delete(obj);
         }
         
         giveCharactersAtPosition(position) {
         	 // [ADMIN-VISIBILITY] Admin-gesteuerte Figuren (user_tag "admin") sind fuer
         	 // normale Spieler unsichtbar — nur Admins sehen Admins. Wirkt auf Gesichts-
         	 // leiste (onTick) UND Kartenzielwahl (runCardProcess). Suchwort: ADMIN-VISIBILITY
         	 // (Konvention: Admin-Tag == "admin"; auf explizites hidden-Feld umstellbar.)
         	 const viewerIsAdmin = de.faehub.stn_e.library.isAdmin();
         	 const res = [];
         	 for (const actor of this.#ListOfActors) {
         	 	 if (actor.position !== position) continue;
         	 	 if (!viewerIsAdmin && actor.user_tag === "admin") continue;   // ADMIN-VISIBILITY
         	 	 res.push(actor);
         	 }
         	 // Nach name alphabetisch sortieren
         	 res.sort((a, b) => a.name.localeCompare(b.name));
         	 return res;
    		}
         
         #countSequence(str, sequence){return str.split(sequence).length - 1;}
         
         

         
         // Helpfunction
/*
*	Every line will be transformed from the stn_e stye into the RenjS Style 
*/
	#parseKeyValueString = function(str){
		const regexWithColon = /\[(.*?)\s*:\s*(.*?)\]/;
		const regexWithoutColon = /^\[(.*?)\]\s*(.*)$/;
		let arg = false;
		let res ={};
	 	if (null !== (arg = str.match(regexWithColon)))
	 	{
	 		//console.debug(arg , str);
	 		res[arg[1].trim()] = arg[2].trim();
	 		return res;
	 	}
	 	
	 	if (null !== (arg = str.match(regexWithoutColon)))
	 	{
	 		//console.debug(str);
	 		if(arg[2]) 
	 		{ //console.debug(arg);
	 			res[arg[1].trim() + " says"] = arg[2].trim();
	 		}
	 		else
	 			res[arg[1].trim()] = null;
	 		
	 		return res;
	 		
	 	}
	 	
	 	if(str.charAt(0) == '<')
	 	{
	 		let say = str.substr(1).split('>');
	 		res[say[0].trim() + " says"] = say[1];
	 	}
	 	else
	 		res['text'] = str;
	 	
	 	return res;
	 	
	
	}
	
	#selectLanguage(obj, lang){
		if(Array.isArray(obj))
			{
				let found = obj.find((element) => element.language == lang)  ?? obj[0];

				return  found.text ;
			}
			else
			return obj;
	}
	/*
    #transformIntoScript(str) {
        const regEx = /[^\.!\?\]]+[\.!\?\]]+/g;
        const parseKey = this.#parseKeyValueString; // Direkter Zugriff innerhalb der Klasse
        let res = [];
        
       (str.match(regEx) || []).forEach((element) => res.push(parseKey(element.trim())));

        return res;
    }
*/
#transformIntoScript(str) {
  // findet alles zwischen <--  und -->
  const jsonBlockRegex = /<--\s*(\{[\s\S]*?\})\s*-->/g;
  // dein alter Satz-Splitter
  const sentenceRegex  = /[^\.!\?\]]+[\.!\?\]]+/g;
  const parseKey       = this.#parseKeyValueString.bind(this);

  let res       = [];
  let lastIndex = 0;
  let match;

  while ((match = jsonBlockRegex.exec(str)) !== null) {
    // 1) Alles vor dem JSON-Block als Sätze behandeln
    const prefix = str.slice(lastIndex, match.index).trim();
    if (prefix) {
      (prefix.match(sentenceRegex) || [])
        .forEach(s => res.push(parseKey(s.trim())));
    }

    // 2) JSON-Block parse’n
    const jsonText = match[1];
    try {
      res.push(JSON.parse(jsonText));
    } catch (e) {
      console.error('Ungültiges JSON in <--…-->:', jsonText, e);
    }

    lastIndex = match.index + match[0].length;
  }

  // 3) Rest nach dem letzten Block
  const suffix = str.slice(lastIndex).trim();
  if (suffix) {
    (suffix.match(sentenceRegex) || [])
      .forEach(s => res.push(parseKey(s.trim())));
  }

  return res;
}

       	   	constructor (json, handle, state = ELEMENT.FILLEDDATA)
       	   	{
       	   		
       	   		super(json, handle, state);
       	   		
       	   		let listOfIDs = de.faehub.library.extractIds(this.element_model,'id', true);
       	   		
       	   		let place = this;
       	   		let arrayOfAE = this.#arrayOfActiveElements;
       	   		
       	   		handle.addEventListener('ready', (me) =>
       	   			{
       	   				listOfIDs.forEach((edge) => {
       	   						
       	   						arrayOfAE[edge.id] = [];
       	   						
       	   						if("Functions" in edge.ref 
       	   							&& "activeElements" in edge.ref.Functions
       	   							&& edge.ref.Functions.activeElements.length)
       	   						{
       	   							let listActiveElements = edge.ref.Functions.activeElements;
       	   							
       	   							// every entry
       	   							listActiveElements.forEach((element, index) =>
       	   								{
       	   									//console.debug(element.element, this.handle.givesClassByID(element.element),  "inventory");
       	   									//element.context.parent = place;
       	   									//element.context.position = index;
       	   									
       	   									arrayOfAE[edge.id].push(
       	   										de.faehub.stn_e.library.valuesToActiveElement(this.handle.givesClassByID(element.element), element.context, false)
       	   										);


       	   									//arrayOfAE[edge.id].push( cloneElement );
       	   								
       	   								});
       	   							
       	   						}
       	   				});
       	   				

       	   			});
       	   		//settings(settings)
       	   	}
       	   
       	   	action(scene, sArray)
       	   	{
       	   		
       	   		const posInTree = this.goTo(scene,1);
       	   		const regEx = /[^\.!\?\]]+[\.!\?\]]+/g;
       	   		let node = null;
       	   		//console.debug(posInTree);
       	   		
       	   		if(!posInTree)return;
       	   		
       	   		this.#lastID = scene;
       	   		
       	   		//console.error("backg", this.#currentBG, posInTree.background, posInTree);
       	   		
       	   		if( scene in this.#arrayOfActiveElements)
       	   			{

       	   				this.#arrayOfActiveElements[scene].forEach((ae) => {
       	   						if("action" in ae)
       	   						{
       	   						ae.action(scene, sArray);
       	   						} else
       	   						console.error("Alles doof");
       	   				});
       	   				
       	   			}
       	   			
       	   		
       	   			 if("background" in posInTree && (node = posInTree.background) !== "" )
       	   			{
       	   				//if(node!=this.#currentBG)
       	   				//{ 
       	   					this.#currentBG = node;
       	   					let res = {};

       	   					res['show ' + node] = "WITH FADE CONTINUE";
       	   					sArray.push(res);
       	   				//}

       	   			}
       	   		
       	   		//let test = {};
       	   		//test['show wardrobe_cyberpunk_apartement'] = "WITH FADE AT 548,302";

       	   		//sArray.push(test);
       	   		//sArray.push({ "call FaeHub": null, "position": "blub" ,"command":"connect", "asset":"albern"});
       	   			
       	   			if("narration" in posInTree && (node = posInTree.narration) !== "")
       	   			{
       	   				//console.debug(STN_game_environment.LANGUAGE);
       	   				sArray.push(... this.#transformIntoScript(
       	   					STN_game_environment.SelectLanguage( posInTree.narration)));
       	   				//node.forEach((element) =>  sArray.push(this.#parseKeyValueString( element.trim())));

       	   			}

 
       	   	}
       	   	createFullDecissionList()
       	   	{	
       	   		let org = this;
       	   		let bg = this.#currentBG;
       	   		
       	   		let copyThis = function(toCopy, type = false)
       	   		{
       	   			let cpt = {
       	   							"first-element-id": toCopy["first-element-id"], 
       	   							"first-element-node": toCopy["first-element-node"], 
       	   							"first-element-type": toCopy["first-element-type"],
       	   							"second-element-id": toCopy["second-element-id"], 
       	   							"second-element-node": toCopy["second-element-node"],
       	   							"second-element-type": toCopy["second-element-type"], 
       	   							"third-element-id": toCopy["third-element-id"], 
       	   							"third-element-node": toCopy["third-element-node"], 
       	   							"third-element-type": toCopy["third-element-type"]
       	   			};
       	   			
       	   			if(type)cpt["second-element-type"] = type;
       	   			return cpt;
       	   		}
       	   		
       	   		let swapThis = function(toSwap)
       	   		{
       	   			const id 	= toSwap["first-element-id"];
       	   			const node 	= toSwap["first-element-node"];
       	   			const type	= toSwap["first-element-type"];
       	   			toSwap["first-element-id"]	= toSwap["third-element-id"];
       	   			toSwap["first-element-node"]= toSwap["third-element-node"];
       	   			toSwap["first-element-type"]= toSwap["third-element-type"];
       	   			toSwap["third-element-id"]	= id;
       	   			toSwap["third-element-node"]= node;
       	   			toSwap["third-element-type"]= type;
       	   			
       	   			return toSwap;
       	   			
       	   		}
       	   		
       	   		// catches the next object and expect a 1:1 ratio
       	   		let followLine = function(startObject)
       	   		{
       	   			if("nextPlaces" in startObject && startObject.nextPlaces.length > 0)
       	   				return startObject.nextPlaces[0];
       	   			else
       	   				if("traverse" in startObject && startObject.traverse !== "")
       	   					try {
       	   						return org.goTo(startObject.traverse, 1);
       	   					} catch (error) {
       	   						/* Ziel-Dokument beim parallelen Boot-Load noch nicht da: zurueckfallen
       	   						   wie "misses a destination" statt onInit zu toeten (Boot-Race) */
       	   						console.warn(`Sprung zu ${startObject.traverse} fehlgeschlagen (Ziel noch nicht geladen?). Ueberspringe.`, error);
       	   						return startObject;
       	   					}
       	   			
       	   				console.error(startObject.id + " misses a destination");
       	   			return startObject;
       	   				
       	   		}
       	   		

       	   		
       	   		let listofPairs = [];
       	   		// complete list of IDs and specific objects
       	   		let listOfIDsWithLink = de.faehub.library.extractIds(this.element_model,'id', true);

       	   		/*
       	   		* create a list of triplets
       	   		*/
       	   		
       	   		listOfIDsWithLink.forEach(myElement => {
       	   				const element = myElement.ref;
       	   				if("nextPlaces" in element && element.nextPlaces.length > 0)
       	   				{
       	   					element.nextPlaces.forEach(element2 => {
       	   							
       	   						let nodeType1 = ( "nodeType" in element ? element.nodeType : "node" );
       	   						let nodeType2 = ( "nodeType" in element2 ? element2.nodeType : "node" );
       	   						
       	   						listofPairs.push(
       	   							{
       	   							"first-element-id": element.id, 
       	   							"first-element-node" : element, 
       	   							"first-element-type" : nodeType1,
       	   							"second-element-id" : element2.id,
       	   							"second-element-node" : element2,
       	   							"second-element-type" : nodeType2,
       	   							"third-element-id" : "",
       	   							"third-element-node" : null,
       	   							"third-element-type" : "node"}
       	   							);
       	   					});
       	   				}
       	   				else
       	   				{
       	   					if("traverse" in element && element.traverse !== "")
       	   					{
       	   						try {
       	   						const foundObj = org.goTo(element.traverse,1);
       	   						let nodeType1 = ( "nodeType" in element ? element.nodeType : "node" );
       	   						let nodeType2 = ( "nodeType" in foundObj ? foundObj.nodeType : "node" );
       	   						
       	   						listofPairs.push(
       	   							{
       	   							"first-element-id": element.id, 
       	   							"first-element-node" : element, 
       	   							"first-element-type" : nodeType1,
       	   							"second-element-id" : foundObj.id,
       	   							"second-element-node" : foundObj,
       	   							"second-element-type" : nodeType2,
       	   							"third-element-id" : "",
       	   							"third-element-node" : null,
       	   							"third-element-type" : "node"}
       	   							);
       	   						
       	   						} catch (error) {
                // Hier fangen wir den Fehler ab.
                console.warn(`Sprung zu ${element.traverse} fehlgeschlagen. Überspringe Element.`, error);
                // Durch das catch wird die Exception "geschluckt" und forEach macht einfach weiter.
            }
       	   					}
       	   						
       	   				}

       	   		});
       	   		

       	   		
       	   		listofPairs = listofPairs.filter( element => element["first-element-type"] == "node" && element["second-element-type"] !== "none" )

       	   		listofPairs.forEach((edge, index, whole) => {
       	   				switch (edge["second-element-type"]) {
       	   					case "node":
       	   						edge["second-element-type"] = "edge-forwards";
       	   						//edge["second-element-type"] = "edge-backwards";
       	   						edge["third-element-id"] = edge["second-element-id"];
       	   						edge["third-element-node"] = edge["second-element-node"];
       	   						edge["third-element-type"] = "node";
       	   						//whole.push(copyThis(edge,"edge-forwards"));
       	   						//swapThis(edge);
       	   						break;
       	   					case "edge-bidirectional":

       	   						edge["second-element-type"] = "edge-backwards";
       	   						edge["third-element-node"] = followLine(edge["second-element-node"]);
       	   						edge["third-element-id"] = edge["third-element-node"].id;
       	   						edge["third-element-type"] = "node";
       	   						whole.push(copyThis(edge,"edge-forwards"));
       	   						swapThis(edge);
       	   						break;
                			case "edge-forwards":
       	   						edge["second-element-type"] = "edge-forwards";
       	   						edge["third-element-node"] = followLine(edge["second-element-node"]);
       	   						edge["third-element-id"] = edge["third-element-node"].id;
       	   						edge["third-element-type"] = "node";
       	   						
                				break;
                			case "edge-backwards":
       	   						edge["second-element-type"] = "edge-backwards";
       	   						edge["third-element-node"] = followLine(edge["second-element-node"]);
       	   						edge["third-element-id"] = edge["third-element-node"].id;
       	   						edge["third-element-type"] = "node";
                				swapThis(edge);
                				
                				break;
                			case "none":
                    // Keine Kante hinzufügen, einfach überspringen
                    			break;
                default:
                    console.warn(`Unbekannte 'direction' gefunden: ${direction} für Kante von ${sourceNode} zu ${targetNode}`);
            }
          
            	});

       	   		
       	   		this.#listOfTriplets = [...listofPairs ];
       	   		//console.debug("triplets", this.#listOfTriplets);
       	   		
       	   	}


       	   	/*
       	   	*	Reminder, those additive locations are working fine. Check direktions, and restrictions!
       	   	* this.#returnID
       	   	*/
       	   	decissionTree(id){
       	   		
       	   		const fullList = this.#listOfTriplets.concat(this.#additiveList);
       	   		const myReturn = this.#returnID;
       	   		//console.debug("found", fullList, "REturn", myReturn );
       	   		const found = fullList.filter((element) => element["first-element-id"] == id);
       	   		//console.debug("found", found);
       	   		let tree = {"forward":[], "backward":false, "pac":false, "return": myReturn};
       	   		
       	   		tree.forward.push(... this.#transformTo(found));
       	   		console.debug("found", id, this.#additiveList, tree);
       	   		
       	   		if(tree.forward.length > 0)
       	   			tree.pac = (tree.forward[0].next.charAt(0) == '[');

       	   	return tree;
       	   	//return this.internalDecissionTree(id);
       	   	}
       	   	
       	   	
       	 #transformTo = function(list, altEnter = false)
         {
         	 let mylist = [];
         	const org = this;
         	const handle = this.handle;
         	const cbg = this.#currentBG;
         	 let intoScript = this.#transformIntoScript.bind(this);
         	
         	//collects restrictions
         	let collectConstrains = function(place)
         	{
         		let res = [];
         		if( "Functions" in place && "restrictions" in place.Functions)
         			 place.Functions.restrictions.forEach((element) =>  
         			 	 { 
         			 	 	 let jsonEl = {"todo":"+", "element":"", "context":"", "script":""};
         			 	 	 if("todo" in element)jsonEl.todo = element.todo;
         			 	 	 if("element" in element)jsonEl.element = element.element;
         			 	 	 if("context" in element)jsonEl.context = element.context;
         			 	 	 if("script" in element)jsonEl.script = element.script;
         			 	 	 res.push(jsonEl);

         			 	 
         			 	 });


         		return res;
         	}
         	

         	 /* 
         	 * collects data from a single place
         	 * used in #transformTo
         	 */
         	 let collectFromPlace = function(type, wayTo, place)
         	 {
         	 	 //console.debug("find", type, wayTo, place);
         	 	 
         	 	 let resObj  = {"ref": "", "next": "", "obj": null, "text" : [], "traverse":false, "direction":"node", "newBG" : false , "constrains" : collectConstrains(wayTo), "saveStep": true };
         	 	     if("background" in place )
       	   			{
       	   				if( place.background == "" )
       	   					place.background = cbg;
       	   				else
       	   					{
       	   						if(place.background != cbg)
       	   							resObj.newBG = true;
       	   					}

       	   			}

         	 	 let res = [];

         	 		 
         	 	 
         	 		resObj.ref = place.id;
         	 		resObj.instance = handle.givesClassByID(place.id);
         	 		resObj.obj = place;

         	 		resObj.saveStep = resObj.instance.savePath;
         	 		 
         	 		 if( "enter" in wayTo && (wayTo.enter) !== "")resObj.next = STN_game_environment.SelectLanguage(wayTo.enter);
         	 		 if( "narration" in place)resObj.text = intoScript( STN_game_environment.SelectLanguage(place.narration) );


         	 		 // selects direction
         	 		 if (resObj.next.includes("|")) {
         	 	  	  const [before, after] = resObj.next.split("|");
         	 	  	  if(type == "edge-backwards")
         	 	  	  	  resObj.next = after;
         	 	  	  if(type == "edge-forwards")
         	 	  	  	  resObj.next = before;
         	 		 }
         	 		 
         	 		 return [resObj];
         	 }

         	 if(Array.isArray(list))
         	 	 list.forEach((element) =>  { mylist.push( ... collectFromPlace(element["second-element-type"], element["second-element-node"], element["third-element-node"]));});
         	 
         	 return mylist;
         	 
         }
       	   	
       	   	

       	   	
       	   	/*
       	   	*	used to get an object with agin and revoke elements
       	   	*/
       	   	gainPermissionSetting(position)
       	   	{
       	   		const posInTree = this.goTo(position,1); //
       	   		const gain = [];
       	   		const revoke = [];
       	   		//console.log("posInTree");
       	   		//console.debug(posInTree);
       	   		let gainsArray = posInTree.Functions.gains;
       	   		gainsArray.forEach((element) => {
       	   				switch(element.todo) {
       	   				case "+":
       	   					gain.push(element);
    					break;
    					case "-":
    						revoke.push(element);
    					break;
    					default:
    					}
       	   		});
       	   		return {"gain":gain, "revoke":revoke};
       	   	}
       	   	
       	   	/*
       	   	*	internalDecissionTree(id)
       	   	*	has links to #collectDecissions
       	   	*	@see stn_e_old_functions.txt
       	   	*/
       	   	
       	   	/*
       	   	* collectAllIDs()
       	   	* process of thinking, now realized in createFullDecissionList
       	   	* contains helpful processes and transoformations into adjaszence matrices
       	   	*	@see stn_e_old_functions.txt
       	   	*/

       	   	hide()
       	   	{
       	   		if(this.#lastID && this.#lastID in this.#arrayOfActiveElements)
       	   			this.#arrayOfActiveElements[this.#lastID].forEach((ae) => {
       	   						ae.hide();
       	   			});
       	   	}
       	   	
       	   	init(handle)
       	   	{
       	   		this.createFullDecissionList();
       	   		let listOfTriplets = this.#listOfTriplets;
       	   		let listOfIDs = de.faehub.library.extractIds(this.element_model,'id');
       	   		let traverse = de.faehub.library.extractIds(this.element_model,'traverse');
       	   		let outside = [...new Set( traverse.filter(item => !listOfIDs.includes(item)))];
       	   		console.info(outside);
       	   		outside.forEach(id => { 
       	   			let clazz = handle.givesClassByID(id);
       	   			let reducedList = listOfTriplets.filter(item => item["first-element-id"] == id);
       	   			try {
       	   				clazz.addArrayFromRemoteElement(reducedList); 
       	   			} catch (e) {
       	   				console.error("Fehler beim Initialisieren des Elements:", e.message, ", id " + id + " is invalid!");
       	   			}
       	   			      	   			
       	   			});
       	   		
       	   		
       	   	}
       	   	
       	   	ready(handle)
       	   	{
       	   		
       	   		//console.debug(this.#listOfTriplets);
       	   		//console.warn("ready klappt");
       	   	}
       	   	
       };
    
    StoryElement.push('Story_path',Story_path);
    
    StoryElement.push('Buildings_places',Story_path);
    
    
    /**
    *	Character
    *
    *	A character is a ....
    */
	class Character extends StoryElement  {
       //-------------------------- characterURL hinzufügen ----------------------------
	  static INVENTORY = 0;
	  static RELATIONS = 1;
	  static QUESTS = 2;
	  static KNOWNPLACES = 3;
	  static MARKS = 4;
	  static ATTRIBUTES = 5;
	  static ABILITIES = 6;

	  /* Namen, deren Instanz schon am Poller lauscht (Einmal-Bindung, s. Konstruktor) */
	  static #pollerBound = new Set();
	  /* Namen, deren ready-Init schon lief (Doppel-Anmeldung in Ortslisten verhindern) */
	  static #readyBound = new Set();
		
	  #appearance = null;
		
     	 #isActive = false;
     	 #storyElement;
     	 #inventory = [];
     	 #jsonInventory = [];
     	 #relations = new Set();
     	 #quests = new Set();
     	 #knownPlaces = new Set();
     	 #marks = new Set();
     	 #attributes = new Set();
     	 #abilities = new Set();
     	 
     	 onInventoryChanged = null;

     	 tickMs   = 1000;
     	 _tickId  = null;
     	 #plugin = null;
     	 
     	 #language = 'en';
     	 #currentPlace;  //"positionInGame"
     	 #positionMarker;
     	 #combatQueue = [];   // [combat-queue] Kampf-Queue: [{card, step}] — Tick loest je einen Schritt
     	 #bench = null;       // [combat-queue] Arbeitsbank: laufende Karte {card, step, target, w, schwelle}
     	 #curAction = null;
     	 #todoCounter = 0;
     	 #savedID = 0;    // Wasserlinie, wie sie zuletzt PERSISTIERT wurde — lastID rennt
     	                  // in-memory jedem Poll hinterher (:2505) und taugt nicht als Replay-Test
     	 #characterSheet = "";
     	 #priorPage = [];
     	 
     	 /* live */
     	 #gameVars = null;
     	 #characterForname = "forename";
     	 #characterSurname = "surname";
     	 #characterHP = 0;
     	 #characterMoney = 0;
     	 
     	 
     	 get forename(){return this.#characterForname;}
     	 get surname(){return this.#characterSurname;}
     	 /* Besitzer-Markierung (leer = unbespielt, claimbar) — Feld heisst im Modell "user-tag" */
     	 get user_tag(){ return (this.element_model && this.element_model["user-tag"]) || ""; }
     	 /* Geist-Standard fuer Admin-Vehikel (und verborgene NPCs): bewegt sich,
     	    hat Abilities, erscheint aber nie in Ortslisten oder der RenJS-Registry */
     	 get invisible(){ return !!(this.element_model && this.element_model.invisible); }
     	 get skrilla(){return this.#characterMoney;}
     	 set skrilla(value){this.#characterMoney = value;}

     	 /* claim/release lokal nachziehen — die Server-Route hat die DB schon
     	    atomar geaendert, hier folgt nur die lokale Kopie (Modell + privater
     	    #isActive-Spiegel, den der Getter liest). Leerer Tag = release. */
     	 applyClaim(tag)
     	 {
     	 	this.element_model["user-tag"] = tag;
     	 	this.element_model.isActive = tag !== "";
     	 	this.#isActive = tag !== "";
     	 }

     	 get characterSheet(){return this.#characterSheet;}

     	 get position(){return this.#positionMarker;}

     	 /* [combat-queue] Kampf-Queue an der Figur (jeder Kaempfer traegt seine eigene).
     	    Eintrag = { card, step }; step = naechster Schritt, den der Takt aufloest.
     	    enqueue beim Kartenspiel im Kampf, clear bei kampf:ende. Suchwort "combatQueue". */
     	 enqueueCard(card){ this.#combatQueue.push({ card, step: 0 }); console.info("Queue:", this.name, "reiht ein —", this.#combatQueue.length); return this.#combatQueue.length; }
     	 clearCombatQueue(){ this.#combatQueue.length = 0; this.#bench = null; }
     	 get combatQueue(){ return this.#combatQueue; }
     	 /* [multi-tick] hat die Figur im Takt etwas zu tun? Queue gefuellt ODER
     	    Bank belegt — nur auf die Queue zu schauen liesse eine Figur mitten
     	    in der laufenden Karte einfrieren (Bank traegt den Rest der Sequenz). */
     	 get hasCombatWork(){ return this.#combatQueue.length > 0 || this.#bench !== null; }

     	 /* Former implementation. Kept for reference
     	 	[combat-queue] Ein Schritt aufloesen — GETEILT von Sofort-Pfad (runCardProcess)
     	    und Takt (combatTick). Wuerfelt (env.roll wenn gesetzt, sonst auto), prueft
     	    Erfolg, loest Effekte und schickt sie ans Ziel = Angriffs-to-do-log an den
     	    Verteidiger (bzw. self an sich). this = Angreifer. Suchwort "resolveStep". */
     	 resolveStep(step, target, env)
     	 {
     	 	 const fx = de.faehub.effects;
     	 	 if (!fx) return { erfolg: false, o: 0, roll: 0, protokoll: [] };
     	 	 const notation = (step.roll && step.roll.trim() !== "") ? step.roll : "d20";
     	 	 const w = (env && env.w) || 0;
     	 	 let roll = (env && env.roll !== undefined && !isNaN(env.roll))
     	 	 	 ? env.roll
     	 	 	 : fx.rollValue(fx.parseRoll(notation), { w, o: 0, rand: Math.random });
     	 	 const schwelle = (env && env.schwelle) || 0;
     	 	 const { erfolg, o } = ComboCardsView.checkSuccess(step, roll, schwelle);
     	 	 const ctx = { w, o, rand: Math.random };
     	 	 const { wirkungen, protokoll } = fx.resolveEntries(erfolg ? (step.effect || []) : (step.onFail || []), ctx);
     	 	 const anZiel   = wirkungen.filter((x) => x.scope !== "self");
     	 	 const anSelbst = wirkungen.filter((x) => x.scope === "self");
     	 	 if (anZiel.length && target) fx.sendEffects(target.name, anZiel, this.name);
     	 	 if (anSelbst.length)         fx.sendEffects(this.name, anSelbst, this.name);
     	 	 return { erfolg, o, roll, protokoll };
     	 }

     	 /* [combat-queue] Takt: EINEN Schritt der Arbeitsbank ausfuehren. Bank leer →
     	    naechste Karte aus der Queue shiften (aktive Karte = hat Angriffs-Schritt →
     	    fragt Ziel). Karte fertig (Sequenz zu Ende ODER Fehlschlag+abortOnFailure)
     	    → Bank leert, naechster Takt shiftet. roomPos = Ort des Takts. */
     	 combatTick(roomPos)
     	 {
     	 	 /* [combat-debug] Bedingungslos + ganz am Anfang: feuert IMMER (auch Admin),
     	 	    zeigt ob combatTick gerufen wird, Raum-Match, Queue/Bank und wen ich am Ort sehe. */
     	 	 const hier = (this.#currentPlace ? this.#currentPlace.giveCharactersAtPosition(this.#positionMarker) : []).filter((c) => c !== this);
     	 	 /*
     	 	 alert("combatTick " + this.name
     	 	 	 + "\nTakt-Raum: " + roomPos
     	 	 	 + "\nmein Ort:  " + this.#positionMarker
     	 	 	 + "\nmatch: " + (this.#positionMarker === roomPos) + "  Queue: " + this.#combatQueue.length + "  Bank: " + (this.#bench ? "belegt" : "leer")
     	 	 	 + "\nandere hier: " + (hier.map((c) => c.name).join(", ") || "NIEMAND"));
     	 	 	 */
     	 	 if (roomPos && this.#positionMarker !== roomPos) return;   // nur mein Raum
     	 	 if (!this.#bench) //fills bench
     	 	 {

     	 	 	 this.#bench = this.nextBench();
     	 	 }
     	 	 else if (this.#bench.warte)
     	 	 	 {
     	 	 	 	 /* [reichweite] Schritt blieb liegen (Ziel war nicht erreichbar) —
     	 	 	 	    NICHT weiterschalten, derselbe Schritt versucht es erneut */
     	 	 	 	 this.#bench.warte = false;
     	 	 	 }
     	 	 else
     	 	 	 {

     	 	 	 	 this.#bench.step++;
     	 	 	 	 if (this.#bench.step >= (this.#bench.card.sequence || []).length)  // || (!erfolg && step.abortOnFailure))
     	 	 	 	 	 this.#bench = this.nextBench();   // Karte fertig — naechster Takt shiftet

     	 	 	 }
     	 	 	 
     	 	 if (!this.#bench || !this.#bench.card.sequence[this.#bench.step])
     	 	 	 {   // [combat-guard] Bank leer (Queue erschoepft) ODER Schritt ueber Sequenzende hinaus → Takt endet sichtbar statt zu werfen
     	 	 	     console.warn("combatTick:", this.name, "— keine offene Bank / kein Schritt, Takt endet");
     	 	 	     this.#bench = null;
     	 	 	     return;
     	 	 	 }
     	 	 const seq = this.#bench.card.sequence[this.#bench.step];
     	 	 if(seq.actionType === "attack")
     	 	 {	console.debug("card", this.#bench.card);
     	 	 	 /* STW-Abfolge: "ist Angriff" -> "gegen Wen" -> "mit welchem Wurf"
     	 	 	    -> Auswertung beim Angegriffenen. Ziel wird erst am attack-
     	 	 	    Schritt gefragt (einmal pro Karte, Bank merkt es sich). */
     	 	 	 if (!this.#bench.target) this.#bench.target = this.chooseTarget(this.#bench.card.name);
     	 	 	 if (!this.#bench.target)
     	 	 	 {   // kein Gegner am Ort: sichtbar aussetzen statt Selbstgespraech (target=this war die Falle)
     	 	 	 	 console.warn("Takt:", this.name, "— kein Ziel am Ort, Angriff faellt aus („" + this.#bench.card.name + "“)");
     	 	 	 	 this.#curAction = this.transformToAction(this.#bench);   // Karte bleibt trotzdem meine Verteidigung
     	 	 	 }
     	 	 	 else
     	 	 	 {
     	 	 	 	 /* [reichweite] Tabletop-Frage VOR dem Wurf (STW-Punkt 15.07.):
     	 	 	 	    das Spielfeld entscheidet, ob das Ziel ueberhaupt erreichbar
     	 	 	 	    ist — der Mensch am Brett beantwortet das (heute der Admin,
     	 	 	 	    der die Figur fuehrt). Nein → Schritt bleibt auf der Bank
     	 	 	 	    liegen und fragt beim naechsten Takt erneut: erst ranlaufen,
     	 	 	 	    dann schlagen. Gleiches prompt/confirm-Idiom wie der Wurf. */
     	 	 	 	 if (!confirm("Reichweite: erreicht " + this.name + " das Ziel " + this.#bench.target.name + "?\n\n(„" + this.#bench.card.name + "“ Schritt " + seq.step + ": " + (seq.action || "") + ")"))
     	 	 	 	 {
     	 	 	 	 	 console.warn("Takt:", this.name, "— Ziel", this.#bench.target.name, "ausser Reichweite, Schritt wartet („" + this.#bench.card.name + "“)");
     	 	 	 	 	 this.#bench.warte = true;
     	 	 	 	 	 return;
     	 	 	 	 }
     	 	 	 	 const wurf = parseInt(prompt("„" + this.#bench.card.name + "“ Schritt " + seq.step + ": " + (seq.action || "") + "\n\nBitte 1d20 wuerfeln:", "10")) || 0;
     	 	 	 	 this.#curAction = this.transformToAction(this.#bench, wurf);
     	 	 	 	 de.faehub.poller.sendMessage({"ID_Name": this.#bench.target.name , "ID_From": this.name, "command": "attack", "param": JSON.stringify(this.#curAction)});
     	 	 	 }
     	 	 }
     	 	 else
     	 	 	 this.#curAction = this.transformToAction(this.#bench);
     	 	 
     	 	 
     	 	 	 console.debug("action", this.#curAction);
     	 	 	 /*
     	 	 const b = this.#bench;
     	 	 const step = (b.card.sequence || [])[b.step];
     	 	 if (!step) { this.#bench = null; return; } */
     	 	 /* here comes the resolver */
     	 	 /*
     	 	 const { erfolg } = this.resolveStep(step, b.target, { w: b.w, schwelle: b.schwelle });
     	 	 console.info("Takt:", this.name, "Schritt", step.step, erfolg ? "Erfolg" : "misslingt", "→", b.target.name);
     	 	 */
     	 	 
     	 }
     	 
     	 /* Zieht nur die naechste Karte auf die Bank — KEINE Zielwahl mehr hier:
     	    die gehoert an den attack-Schritt (combatTick), sonst fragt eine
     	    Karte mit utility-Anfang schon beim Ziehen nach dem Gegner. */
     	 nextBench()
     	 {
     	 	     const next = this.#combatQueue.shift();
     	 	 	 if (!next) { console.info("Takt:", this.name, "— Queue leer"); return; }
     	 	 	 /* [ausruesten] Waffe aus der Hand statt Konstanten: chance/damage
     	 	 	    kommen aus dem body des ausgeruesteten Items (STW-Punkt 15.07.,
     	 	 	    die auskommentierten Prompts hier warteten schon darauf).
     	 	 	    Unbewaffnet bleiben die Faeuste — die bisherigen 10/2. */
     	 	 	 const waffe = this.equippedItem("hand");
     	 	 	 const body  = (waffe && waffe.element_model && waffe.element_model.body) || null;
     	 	 	 const wc = (body && typeof body.chance === "number") ? body.chance : 10;
     	 	 	 const wd = (body && typeof body.damage === "number") ? body.damage : 2;
     	 	 	 console.info("Takt:", this.name, body
     	 	 	 	 ? "— Waffe in der Hand: " + (waffe.jsonID.name || waffe.id) + " (" + wc + "/" + wd + ")"
     	 	 	 	 : "— unbewaffnet, Faeuste (10/2)");
     	 	 	 return { card: next.card, step: 0, target: null, chance: wc , damage: wd};
     	 }

     	 /* [ausruesten] das im SLOT ausgeruestete Inventar-Stueck. Der Zustand
     	    wohnt im Item-Context (settings.equipped = Slot-Name) und verewigt
     	    sich mit dem Charakter-Save. Slots kommen aus dem body des Items
     	    ("hand" fuer Waffen; "back"/Rucksack u.a. folgen). Kein Treffer →
     	    null: Faeuste und leerer Ruecken sind kein Fehler. */
     	 equippedItem(slot)
     	 {
     	 	 return [...this.#inventory].find((it) => it && it.settings && it.settings.equipped === slot) ?? null;
     	 }

     	 /* [traeger] Traglast — "nur ein Eintrag, wie jeder andere auch" (STW
     	    19.07.): der Charakter traegt einen festen Grundwert, gross genug,
     	    dass die Ausruestung hineinpasst; alles Weitere sagen die Elemente
     	    selbst ueber ihren slots-Eintrag (extractIds findet ihn, egal ob er
     	    im body oder flach im Modell wohnt). container (Rucksack) GEBEN
     	    ihre slots dazu und belegen selbst 1; alles andere BELEGT seine
     	    slots (ohne Eintrag: 1). Auch ein Attribut darf einen slots-Eintrag
     	    tragen — der Typ-Modifikator des Wesens (Vierbeiner tragen weniger). */
     	 static BASE_SLOTS = 6;

     	 get slotCapacity()
     	 {
     	 	 let cap = Character.BASE_SLOTS;
     	 	 this.#attributes.forEach((a) => {
     	 	 	 const s = Number(de.faehub.library.extractIds(a.element_model, 'slots').pop());
     	 	 	 if (!isNaN(s)) cap += s;
     	 	 });
     	 	 [...this.#inventory].filter((it) => it && it.type === "container").forEach((it) => {
     	 	 	 const s = Number(de.faehub.library.extractIds(it.element_model, 'slots').pop());
     	 	 	 if (!isNaN(s)) cap += s;
     	 	 });
     	 	 return cap;
     	 }

     	 get slotsUsed()
     	 {
     	 	 return [...this.#inventory].reduce((sum, it) => {
     	 	 	 if (!it) return sum;
     	 	 	 if (it.type === "container") return sum + 1;
     	 	 	 const s = Number(de.faehub.library.extractIds(it.element_model, 'slots').pop());
     	 	 	 return sum + (isNaN(s) ? 1 : s);
     	 	 }, 0);
     	 }
     	 
     	 /* "gegen Wen" — Kandidaten am eigenen Ort, ohne mich. Genau einer ->
     	    automatisch; mehrere -> Auswahlliste; keiner -> null (Aufrufer warnt,
     	    kein Angriff auf sich selbst mehr). */
     	 chooseTarget(cardName)
     	 {
     	 	 if (!this.#currentPlace) return null;
     	 	 /* per NAME filtern und dedupen, NICHT Objekt-Identitaet: Puppen-/
     	 	    Reload-Doppelgaenger desselben Charakters sind eigene Objekte —
     	 	    "ich" darf nie Kandidat sein (Autoaim schoss auf sich selbst),
     	 	    und ein Gegner steht nie doppelt in der Auswahlliste. */
     	 	 const amOrt = this.#currentPlace.giveCharactersAtPosition(this.#positionMarker).filter((c) => c.name !== this.name);
     	 	 const kand = [...new Map(amOrt.map((c) => [c.name, c])).values()];
     	 	 if (kand.length === 0) return null;
     	 	 if (kand.length === 1) return kand[0];
     	 	 const liste = kand.map((c, i) => (i + 1) + ": " + c.forename + " " + c.surname + " (" + c.name + ")").join("\n");
     	 	 return kand[parseInt(prompt("Ziel fuer \u201e" + cardName + "\u201c:\n" + liste, "1"), 10) - 1] || kand[0];
     	 }
     	 
     	 transformToAction(benchSeq, diced = 0)
     	 {
     	 	 const name = benchSeq.card.name;
     	 	 const seq = benchSeq.card.sequence[benchSeq.step];
     	 	 const chance = benchSeq.chance;
     	 	 const damage = benchSeq.damage
     	 	 const def = seq.def;

     	 	 /* [CARD-ID] id reist mit: der Verteidiger loest die Karte damit
     	 	    eindeutig auf — der Anzeigename matcht die Handle-Instanzen nicht,
     	 	    wenn er vom Element-Namen abweicht ("Zweibeinige Ueberlegenheit"
     	 	    vs "Comb#..." → wasn't found → Folgen blieben leer). Bench-Karten
     	 	    sind displayModels (.id), Instanzen haetten .DocumentID. */
     	 	 return {type: seq.actionType, name: name, id: benchSeq.card.id ?? benchSeq.card.DocumentID ?? "", pos: benchSeq.step, diced: diced - seq.atk, chance: chance, damage: damage, defence: def };
     	 }
     	 
     	 actionResolver(action, from) //effect
     	 {
     	 	 if(!this.#curAction)
     	 	 	 // STUMM mit Absicht: newCommands ist ein Broadcast an JEDE Instanz →
     	 	 	 // actionResolver laeuft ueberall, aber nur die Verteidiger-Instanz hat
     	 	 	 // ein vorbereitetes #curAction. Fehlen ist hier der Normalfall (nicht ich),
     	 	 	 // ein warn waere Laerm auf jedem Nicht-Beteiligten. Nicht laut machen.
     	 	 	 return;
     	 	 	 
     	 	 /* [CARD-ID] erst per id (reist seit transformToAction in der action
     	 	    mit; Instanzen heissen nach dem ELEMENT-Namen, der Anzeigename
     	 	    matcht bei "Zweibeinige Ueberlegenheit"/"Comb#..." nicht). Name
     	 	    bleibt Rueckfall fuer alte to_do_log-Zeilen (Nierentritt & Co,
     	 	    Element- = Anzeigename); dort Instanz MIT dem Schritt bevorzugen. */
     	 	 let card = action.id ? this.handle.givesClassByID(action.id) : null;
     	 	 if (!card || !card.sequence || !card.sequence[action.pos])
     	 	 {
     	 	 	 const kand = this.handle.givesComponents(StoryElement, {"used_schema": "Combo_Cards", "name": action.name});
     	 	 	 card = kand.find((k) => k.sequence && k.sequence[action.pos]) ?? kand.pop();
     	 	 	 if (card) console.warn("actionResolver: Karte ueber Namen aufgeloest (id '" + (action.id ?? "") + "' fehlte/leer) — \"" + action.name + "\"");
     	 	 }
     	 	 if (!card || !card.sequence || !card.sequence[action.pos])
     	 	 {   // Karte/Schritt nicht auffindbar → sonst wirft card.sequence[pos].effect. Verteidiger-Instanz, echter Fehler → laut.
     	 	 	 console.warn("actionResolver: Karte/Schritt nicht gefunden — \"" + action.name + "\" pos " + action.pos);
     	 	 	 return;
     	 	 }
     	 	 const result_attacker = {result: "won", consequences: null};
     	 	 const result_defender = {result: "won", consequences: null};
     	 	 const fight = this.compareAction(action, this.#curAction);
     	 	 
     	 	 if(fight > 0)
     	 	 {
     	 	 	 console.warn(this.name + " lost the fight against " + from);
     	 	 	 /*
     	 	 	 consequences
     	 	 	 */
     	 	 	 
     	 	 	 result_attacker.consequences = this.extractSequence(card.sequence[action.pos].effect
     	 	 	 	 , action.damage
     	 	 	 	 , fight);
     	 	 	 
     	 	 	 result_defender.result = "lost";
     	 	 	 result_defender.consequences = this.extractSequence(card.sequence[action.pos].effect
     	 	 	 	 , action.damage
     	 	 	 	 , fight, false);
     	 	 	 
     	 	 }
     	 	 else
     	 	 {
     	 	 	 console.warn(this.name + " won the fight against " + from);
     	 	 	 
     	 	 	 result_attacker.result = "lost";
     	 	 	 result_attacker.consequences = this.extractSequence(card.sequence[action.pos].onFail
     	 	 	 	 , action.damage
     	 	 	 	 , fight);
     	 	 	 
     	 	 	 result_defender.consequences = this.extractSequence(card.sequence[action.pos].onFail
     	 	 	 	 , action.damage
     	 	 	 	 , fight, false);

     	 	 }

     	 	 /* [combat-queue] geprueft (self/target sortiert, Werte stimmen) → mitloggen bleibt */
     	 	 console.debug("Folgen Angreifer (" + from + "):", result_attacker.consequences);
     	 	 console.debug("Folgen Verteidiger (" + this.name + "):", result_defender.consequences);

     	 	 /* [combat-queue] VERSAND: nur DIESE (Verteidiger-)Instanz loest auf (siehe
     	 	    #curAction-Guard) und verteilt einmal. self.-Folgen → Angreifer (from),
     	 	    target-Folgen → Verteidiger (this). Jeder Client wendet die fuer ihn
     	 	    adressierten via applyResolved an (:2079). */
     	 	 const fx = de.faehub.effects;
     	 	 if (fx)
     	 	 {
     	 	 	 fx.sendEffects(from,      result_attacker.consequences, this.name);   // self.-Folgen → Angreifer
     	 	 	 fx.sendEffects(this.name, result_defender.consequences, from);        // target-Folgen → Verteidiger
     	 	 }
     	 }
     	 
     	 
     	 compareAction(attacker, defender)
     	 {
     	 	 return attacker.chance - (attacker.diced + defender.defence);
     	 }
     	 
     	 extractSequence(effects, w_damage, o_damage, attacker = true)
     	 {
     	 	 const list = effects || [];   // Karte kann keinen effect/onFail-Block tragen
     	 	 /* Scope pro Eintrag GENAU wie im Effekt-Parser (effect_parser.js:79-81):
     	 	    "self." → self, "target." → target, KEIN Praefix → target. */
     	 	 const scopeOf = (e) =>
     	 	 {
     	 	 	 const ziel = (typeof e === "string" ? e : (e && e.raw) || "").trimStart();
     	 	 	 return ziel.startsWith("self.") ? "self" : "target";
     	 	 };
     	 	 /* attacker=true → Folgen fuer den Angreifer = nur die self.-Eintraege;
     	 	    attacker=false → Folgen fuer den Verteidiger = target. UND ohne Praefix. */
     	 	 const gewollt = attacker ? "self" : "target";
     	 	 const gefiltert = list.filter((e) => scopeOf(e) === gewollt);

     	 	 /* [combat-queue] Roh → KONKRET ueber den Effekt-Parser: Praefix ab,
     	 	    am Doppelpunkt zerlegt, w/o eingesetzt, Summen verrechnet, Floats
     	 	    (0.5) bleiben Floats, Woerter bleiben Woerter (kind:"arg"). EIN
     	 	    Parser fuer die Grammatik → deterministisch (Verteidiger loest EINMAL
     	 	    auf, broadcastet die konkreten wirkungen). */
     	 	 const fx = de.faehub.effects;
     	 	 if (!fx) { console.warn("extractSequence: kein Effekt-Parser (de.faehub.effects) — nichts aufgeloest"); return []; }
     	 	 const { wirkungen, protokoll } = fx.resolveEntries(gefiltert, { w: w_damage, o: o_damage });
     	 	 console.debug("extractSequence", attacker ? "self" : "target", protokoll);
     	 	 return wirkungen;
     	 }
     	 
     	 get lastID(){return this.#todoCounter;}

     	 /* zuletzt persistierte Wasserlinie — der Speicherstein prueft hiergegen,
     	    ob ein kampf:ende neu ist (Log-Fund 15.07. abends: der Guard gegen
     	    lastID verwarf einen LIVE-Abpfiff als Replay, weil der Charakter-
     	    Listener lastID schon ans Batch-Ende geschoben hatte) */
     	 get savedID(){return this.#savedID;}
     	 
     	 set gameVars(vars){this.#gameVars = vars;
     	 
     	       this.#gameVars.health = this.#characterHP;
       	   	   console.debug("vars", this.#gameVars);
     	 }
     	 set lastID(counter){this.#todoCounter = counter;}
     	 
     	 set plugin(myplug){this.#plugin = myplug;}
     	 
     	 portait(look = "normal")
     	 {
     	 	 let portait = "anonymous_portrait_normal";
     	 	 
     	 	 if(this.#appearance)
     	 	 	 portait = this.#appearance.characterID + '_portrait_' + look;

     	 return portait;
     	 }
     	 
     	 /* body des active_element-Aussehens (nach completeInstance), sonst null */
     	 get appearance(){ return this.#appearance; }

     	 getCharacterLook(look)
     	 {
     	 	 let character = {"name":"anonymous", "look": look};
     	 	 
     	 	 if(this.#appearance)
     	 	 	 {
     	 	 	 	 character.name = this.#appearance.characterID;
     	 	 	 	 character.look = look;
     	 	 	 }
     	 	 	 
     	 	 return character;
     	 }
     	 
     	 setLanguage(lang){this.#language = lang;}
     	 
     	 addToCollections(element, collection)
     	 {
     	 	 /*
     	 	 let argArg = null;
     	 	 let argStr = "";
     	 	 if (typeof element === 'string') {
     	 	 	 argArg 
     	 	 	 */
     	 }
     	 
     	 completeInstance()
     	 {
     	 	 
     	 	 let appear = this.#inventory.find((el) => { console.debug("inventory", el.type); return el.type === "character"});//.element_model;
     	 	 //console.debug("inventory", this.#inventory , appear);
     	 	 if(appear)
     	 	 {
     	 	 	 this.#appearance = appear.element_model.body;
     	 	 }
     	 }
     	 
	#save_json_object = (function (value) {

         /* isActive wird BEWUSST NICHT aus dem Modell uebernommen: aktiv ist
            reiner Sitzungszustand pro Geraet (renjs_structure.js 'Active' setzt
            eh alle false, 'Create new' aktiviert den uniqueID-Charakter).
            Das DB-Feld ist damit Liebhaberei — jeder konstruiert als false. */

         if(value.hasOwnProperty("positionInGame"))
         this.#positionMarker = value["positionInGame"];
     
     	if(value.hasOwnProperty("toDoCounter"))
     	{
     		this.#todoCounter = value["toDoCounter"];
     		this.#savedID = value["toDoCounter"];   // Boot: persistierter Stand = gespeicherter Stand
     	}

     	if(value.hasOwnProperty("characterSheet"))
     		this.#characterSheet = value["characterSheet"];

     	if(value.hasOwnProperty("name"))
     	{
         this.#characterForname = value.name.forename;
         this.#characterSurname = value.name.surname;
        }
     	
     	if(value.hasOwnProperty("stats"))
     	{
         this.#characterHP = value.stats.health;
         this.#characterMoney = value.stats.skrilla;
        }
     
     console.info("health", this.#characterHP);
     	
	});
     	 

	
       	   	constructor (json, handle, state = ELEMENT.FILLEDDATA)
       	   	{
       	   		super(json, handle, state);
       	   		

       	   		
       	   		if(json.hasOwnProperty("element_model") )
       	   		{
       	   			//,,if(!this.element_model)
       	   			console.debug(this.element_model, json, "Character");
       	   			this.#save_json_object(this.element_model);
       	   		
       	   		let myCharacter = this;
       	   		/* Einmal-Init pro Name: sticky-ready feuert sonst auch fuer die
       	   		   Wegwerf-Instanz eines reload() — die meldete sich via appear
       	   		   ZUSAETZLICH in der Ortsliste an (Set haelt Objekt-Identitaeten
       	   		   → jeder Charakter doppelt in der Zielwahl). Gleiche Kur wie
       	   		   beim Poller-Block. ⚠ Bei echtem Loeschen+Neuanlegen eines
       	   		   Namens muessen #readyBound/#pollerBound geleert werden. */
       	   		if(!Character.#readyBound.has(this.name))
       	   		{
       	   		Character.#readyBound.add(this.name);
       	   		handle.addEventListener('ready', (me) =>{

       	   			myCharacter.add(
       	   			myCharacter.jsonToList(myCharacter.element_model.inventory).concat(
       	   				myCharacter.jsonToList(myCharacter.element_model.relations),
       	   				myCharacter.jsonToList(myCharacter.element_model.quests),
       	   				myCharacter.jsonToList(myCharacter.element_model.knowPlaces),
       	   				myCharacter.jsonToList(myCharacter.element_model.marks),
       	   				myCharacter.jsonToList(myCharacter.element_model.attributes),
       	   				myCharacter.jsonToList(myCharacter.element_model.abilities)
       	   			));
       	   			
       	   			myCharacter.completeInstance();

       	   			/* Lebenszyklus-Hook (STW-Idee): Abilities feuern sonst nur auf
       	   			   Kommandos (Bewegungsmuster) — "ability.appear" ist der Moment
       	   			   des Erscheinens. Der Code der Faehigkeit liegt in der DB;
       	   			   Monster draengen sich damit selbst in die Ortsliste. */
       	   			if ((myCharacter.element_model.abilities || []).some(a => a.id == "ability.appear"))
       	   				myCharacter.process(myCharacter.position, "ability.appear",
       	   					{"position": myCharacter.position, "command": "ability.appear"});
       	   		});
       	   		}


       	   		/* Einmal-Bindung pro Name: reload() konstruiert eine Wegwerf-Instanz
       	   		   (der story_element-Setter dedupet und behaelt die alte) — die darf
       	   		   weder einen ZWEITEN Listener stapeln noch den globalen Poll-Cursor
       	   		   auf ihren DB-alten toDoCounter zuruecksetzen. Sonst: spawn → reload
       	   		   → Cursor-Reset → spawn erneut → Endlosschleife. Suchwort "Bindung:" */
       	   		if(de.faehub.poller && !Character.#pollerBound.has(this.name))
       	   		{
       	   			Character.#pollerBound.add(this.name);

       	   			/* Init poller for updates for this Instance */
       	   			de.faehub.poller.addEventListener('newCommands', e => {

       	   					const newRows = e.detail;
       	   					const specificRows = e.detail.filter(x => (x.ID_Name == myCharacter.name && x.ID > myCharacter.lastID));
       	   					let biggestNumber = newRows[newRows.length - 1].ID;
       	   					
       	   					
       	   					// save announcement
       	   					// only the nonactive puppets have to refresh
       	   					const saveAnnoncement = specificRows.filter(x => (x.command == "altered"));
       	   					
       	   					if(saveAnnoncement.length > 0)
       	   					{
       	   						biggestNumber = saveAnnoncement.pop().ID;
       	   						console.info("number", biggestNumber);
       	   						//handle.reload(myCharacter.name);
       	   					}
       	   					
       	   					const moveTo = specificRows.filter(x => (x.command == "moveTo"));
       	   					
       	   					if(moveTo.length > 0)
       	   					{
       	   						const lastpos = moveTo.pop();
       	   						biggestNumber = Math.max(biggestNumber, lastpos.ID);
       	   						this.moveActorsPosition(lastpos.param, false);

       	   						//handle.reload(myCharacter.name);
       	   					}
       	   					
       	   					const adjustInventory = specificRows.filter(x => (x.command == "inventory"));
       	   					//console.debug("inventory", adjustInventory, specificRows); // pro Poll pro Charakter — flutete das Log
       	   					if(adjustInventory.length > 0)
       	   					{
       	   						let lastNumber = 0;
       	   						let lastEntry = adjustInventory.pop();
       	   						let inv = JSON.parse(lastEntry.param);
       	   						this.#inventory.length = 0;
       	   						let bigInv = this.#inventory;
       	   						let me = this;
       	   						
       	   						console.debug("inventory", inv.bag);

       	   								me.add(this.jsonToList(inv.bag));
       	   								this.skrilla += inv.cashflow ?? 0;
       	   								this.onInventoryChanged?.(this.shareInventory());
       	   						biggestNumber = Math.max(biggestNumber, lastEntry.ID);
       	   					}

       	   					/* claim/release: DB hat die Route geaendert — lokale Kopie
       	   					   nachziehen, damit Admin-Feld & Bindungslogik ohne Reload
       	   					   die Wahrheit sehen (bei ALLEN Clients) */
       	   					specificRows.filter(x => (x.command == "claim")).forEach((row) => {
       	   						myCharacter.applyClaim(row.param);
       	   						console.info("claim:", myCharacter.name, "gehoert jetzt", row.param);
       	   						biggestNumber = Math.max(biggestNumber, row.ID);
       	   					});
       	   					specificRows.filter(x => (x.command == "release")).forEach((row) => {
       	   						myCharacter.applyClaim("");
       	   						console.info("release:", myCharacter.name, "ist wieder frei");
       	   						biggestNumber = Math.max(biggestNumber, row.ID);
       	   					});

       	   					/* Karteneffekte: global verteilt, jeder wendet auf seine
       	   					   lokale Kopie an — SPEICHERN darf nur der Aktive (STW-Regel;
       	   					   Sicherheit in dieser Version bewusst kleingeschrieben) */
       	   					const effectRows = specificRows.filter(x => (x.command == "effect"));
       	   					if(effectRows.length > 0 && de.faehub.effects)
       	   					{
       	   						/* [puppen-stein] Effekt-Empfang = Kampfbeteiligung: auch wer
       	   						   nie eine Karte spielt (reines Opfer), gehoert am ende in
       	   						   den Stein — STW-Einwurf 15.07., ohne neues Kommando geloest:
       	   						   der Fuehrende sieht die Effekte ohnehin vorbeilaufen. */
       	   						de.faehub.stn_e?.library?.kampfBeteiligte?.add(myCharacter.name);
       	   						effectRows.forEach((row) => {
       	   							try {
       	   								const wirkungen = JSON.parse(row.param);
       	   								const prot = de.faehub.effects.applyResolved(myCharacter, wirkungen, {});
       	   								prot.forEach(z => console.info("Effekt:", myCharacter.name, "—", z, "(von", row.ID_From + ")"));
       	   								/* [aktions-log] jeder Client sieht alle Effekte aller Figuren
       	   								   vorbeilaufen — genau die Zeile, der der GM folgen will */
       	   								if (prot.length > 0)
       	   									de.faehub.stn_e?.library?.aktionsLog?.push("effekt",
       	   										de.faehub.stn_e.library.aktionsLog.kurz(myCharacter.name)
       	   										+ ": " + prot.join(" · ")
       	   										+ " (von " + de.faehub.stn_e.library.aktionsLog.kurz(row.ID_From) + ")",
       	   										myCharacter.position);
       	   								/* Treffer sichtbar machen: Toast statt nur Konsole — aber nur fuer
       	   								   die EIGENE Figur (jeder Client empfaengt alle Effekte aller Figuren) */
       	   								if (myCharacter.isActive && de.faehub.toast)
       	   									de.faehub.toast(prot.join("  ·  ") + "   (von " + row.ID_From + ")");
       	   							}
       	   							catch(err) { console.warn("Effekt: unlesbares param —", row.param, err); }
       	   							biggestNumber = Math.max(biggestNumber, row.ID);
       	   						});
       	   						/* [KAHN] erst anwenden, dann rechnen, dann urteilen:
       	   						   Formeln aus den rules neu berechnen, damit die
       	   						   Hook-Bedingungen frische Werte sehen */
       	   						if(de.faehub.kahn)
       	   							de.faehub.kahn.compute(myCharacter).forEach(z => console.info("Kahn:", myCharacter.name, "—", z));
       	   						/* [HOOKS] nach den Effekten die Wenn→Dann-Einbettungen
       	   						   pruefen — Gefeuertes landet vor dem sync in den Sets,
       	   						   verbrauchte Hooks im selben Speichervorgang */
       	   						const hookProt = myCharacter.runAttributeHooks();
       	   						hookProt.forEach(z => console.info("Effekt:", myCharacter.name, "—", z));
       	   						/* [aktions-log] gefeuerte Wenn→Dann-Folgen (z.B. kampfunfaehig) */
       	   						if (hookProt.length > 0)
       	   							de.faehub.stn_e?.library?.aktionsLog?.push("folge",
       	   								de.faehub.stn_e.library.aktionsLog.kurz(myCharacter.name)
       	   								+ ": " + hookProt.join(" · "), myCharacter.position);
       	   						if(myCharacter.isActive && hookProt.length > 0 && de.faehub.toast)
       	   							de.faehub.toast(hookProt.join("  ·  "));
       	   						if(myCharacter.isActive)
       	   						{
       	   							myCharacter.sync();
       	   							myCharacter.handle.save_all();
       	   						}
       	   					}

       	   					/* alles, was keine bekannte Route hat, sichtbar machen —
       	   					   Kontrollnachrichten und Tippfehler waeren sonst stumm */
       	   					/* "spawn" behandelt der globale Lauscher — hier kein Alarm */
       	   					specificRows.filter(x => !["altered","moveTo","inventory","spawn","despawn","effect","claim","release"].includes(x.command))
       	   						.forEach(x => console.info("unbekanntes Kommando:", x.command, "an", myCharacter.name, "von", x.ID_From, "—", x.param));

       	   					myCharacter.lastID = biggestNumber;
       	   					e.target.lastID = biggestNumber;

       	   			});
       	   			de.faehub.poller.lastID = myCharacter.lastID;
       	   		}
       	   			else
       	   				console.info("no poll");
		//gotToDoNotification
       	   		
       	   		}
       	   		else
       	   			console.error("model is missing in " + this.name);
       	   		


       	   	}

       	   	/*
       	   	refreshModel(newObject){
       	   		this.#element = newObject.element_model;
       	   	}
       	   	*/
       	   	updateLists()
       	   	{
       	   				
       	   			this.add(
       	   			this.jsonToList(this.element_model.inventory).concat(
       	   				this.jsonToList(this.element_model.relations),
       	   				this.jsonToList(this.element_model.quests),
       	   				this.jsonToList(this.element_model.knowPlaces),
       	   				this.jsonToList(this.element_model.marks),
       	   				this.jsonToList(this.element_model.attributes),
       	   				this.jsonToList(this.element_model.abilities)
       	   			));
       	   			
       	   			this.completeInstance();
       	   		}
       	   	
       	   	init(handle)
       	   	{
       	   		
       	   	}
       	   	
       	   	onTick() 
       	   	{
       	   		if(this.#currentPlace)
       	   		{
       	   			//console.debug("List of Actors", this.#currentPlace.giveCharactersAtPosition(this.#positionMarker));
       	   		
       	   		const actors = this.#currentPlace.giveCharactersAtPosition(this.#positionMarker);
       	   		const faces = actors.map((char, i) => ({
       	   				asset:    char.portait(),
       	   				x:        32 + i*64,
       	   				y:        60,
       	   				ref:	  char.characterSheet,
       	   				name:	  char.name,
       	   				forename: char.forename,
       	   				surname:  char.surname,
       	   				onClick:  () => console.log('Clicked', char.name)
       	   		}));
       	   		     this.#plugin.updateFaces(faces);
       	   		/* [ADMIN-ROOM-LIST] raumbezogene Charakterliste fuers Admin-Feld —
       	   		   gleiche Quelle wie die Gesichter, als schlanke (serialisierbare)
       	   		   RenJS-Var statt Engine-Objekte. Konsument: AdminPanel.drawCharacterRows */
       	   		this.#plugin.game.managers.logic.vars.roomCharacters = actors.map((c) => ({
       	   			name: c.name, forename: c.forename, surname: c.surname,
       	   			isActive: c.isActive, user_tag: c.user_tag
       	   		}));
       	   		}
       	   		

       	   		// wird alle tickMs Millisekunden aufgerufen
       	   		//console.log(`⏱️ ${this.name} tick at`, new Date().toISOString());
       	   		// hier deine Tick‑Logik
       	   	}
       	   	
       	refreshModel(newObject){
    	this.element_model = newObject.element_model;
    	
    			this._element_state = ELEMENT.FILLEDDATA;
    	
    			//console.log("Update gespeichertes");
    			//console.debug(newObject.element_model);
    			
    	       	this.#inventory.length = 0;
       	   	   	this.#relations.clear();
       	   	   	this.#quests.clear();
       	   	   	this.#knownPlaces.clear();
       	   	   	this.#marks.clear();
       	   	   	this.#attributes.clear();
       	   	   	 this.#abilities.clear();
    	
    	      	   	this.add(
       	   			this.jsonToList(this.element_model.inventory).concat(
       	   				this.jsonToList(this.element_model.relations),
       	   				this.jsonToList(this.element_model.quests),
       	   				this.jsonToList(this.element_model.knowPlaces),
       	   				this.jsonToList(this.element_model.marks),
       	   				this.jsonToList(this.element_model.attributes),
       	   				this.jsonToList(this.element_model.abilities)
       	   			));
    	
    	}
       	   	
    	
    	
    	
       	   set storyElement(obj){this.#storyElement = obj;}
       	   	
       	   set isActive(value){this.#isActive = value;}
       	   
       	   get isActive(){return this.#isActive;}

       	   
       	   #loadedIDs = [];
       	   #loadedDocumentIDs = [];
       	   
       	   /*
       	   *	gives workflow
       	   *	important:
       	   *	loadSurroundings fills the scene's arrangement.
       	   *	Every scene is still created so placing arangements via plugin calls 
       	   */
       	   loadSurroundings(start)
       	   {
       	   	   let place = null;

       	   	   /* Kein Ort uebergeben (toter #positionMarker → givesClassByID gab
       	   	      undefined): ueberspringen statt werfen. Sonst stirbt der ganze
       	   	      Boot an einer einzigen toten Position (siehe moveActorsPosition) */
       	   	   if(!start){ console.warn(this.name + ": loadSurroundings ohne Ort — uebersprungen"); return; }

       	   	   // needs the complete object but the model
       	   	   if(typeof start == "string")
       	   	   	   place = this.givesClassByID(start); // guided_edit function
       	   	   else
       	   	   	if(("id" in start))
       	   	   		place = this.givesClassByID(start.id);
       	   	   	else
       	   	   		if(!("extractIDs" in start))throw new Error(place);
       	   	   			else
       	   	   				place = start;
       	   	   

       	   	   /* Ort nicht geladen (anderer Chunk, umbenannt, geloescht): abbrechen
       	   	      statt gleich place.extractIDs() auf null zu werfen */
       	   	   if(!place){ console.warn(this.name + ": Ort '" + (start.id || start) + "' nicht aufloesbar — Surroundings uebersprungen"); return; }
       	   	   			
       	   	   let listOfAllIDs = place.extractIDs(); // finds all IDs
       	   	   let docuID = place.DocumentID; // guided_edit function, gives back ID consists of schema and name
       	   	   
       	   	   if( this.#loadedDocumentIDs.includes(docuID) )
       	   	   	   return listOfAllIDs[0]; //???
       	   	   	   
       	   	    this.#loadedDocumentIDs.push(docuID);
       	   	    this.#loadedIDs.push(...listOfAllIDs);
       	   	   
       	   	          	   	 //  console.debug(place.extractIDs('traverse'));
       	   	   
       	   	   //const set1 = new Set(array1);
       	   	   //const set2 = new Set(array2);

       	   	   //const array1OhneSchnittmenge = [...array1].filter(x => !set2.has(x));
       	   	   
       	   	   //console.debug(listOfAllIDs, docuID);
       	   	   //DocumentID
       	   	   //this.#storyElement
       	   	   listOfAllIDs.forEach((element) => 
			{
       	   	   	let storyArray = [];
				storyArray.push({ "call FaeHub": null, "position": element ,"command":"arrangement"});
				//storyArray.push({ "wait":300});
				
				//storyArray.push({"text": "I am back from oblivion"});
				//storyArray.push({"text": "I am back from oblivion"});

				this.#storyElement.story[element] = storyArray;
			});
				//console.debug(this.#storyElement.story, "story");
			   return listOfAllIDs[0];
       	   }
       	   
       	   action(scene, sArray)
       	   {
       	   	          	   		


       	   			
       	   }
       	   
       	   
       	   /*
       	   *	Here the real magic starts
       	   *	surroundings will be loaded depending of the character.
       	   */
       	   run()
       	   {


       	   	   this.#storyElement.story['start'].push({"call GameHUD":  "{health}"}) ;
       	   	   
       	   	   if(this.#characterSheet)
       	   	   	   this.loadSurroundings(this.#characterSheet);
       	   	   
     	 	 //this.#appearance.manageAsset(this.name, this.#storyElement);
       	   	   if(this.#positionMarker)
       	   	   {
       	   	   	   //console.info("Marker exists " + this.#positionMarker);
       	   	   	   this.loadSurroundings(this.#currentPlace = this.handle.givesClassByID(this.#positionMarker));
       	   	   	   
       	   	   	   //this.#storyElement.story['start'] = [{"scene":  this.#positionMarker}] ;
       	   	   	   this.#storyElement.story['start'].push({"scene":  this.#positionMarker}) ;
       	   	   	   console.debug("start", this.#storyElement.story['start']);
       	   	   }
       	   	   else
       	   	   {
       	   	   	   //console.info("No Marker exists");
       	   	   	   
       	   	   //console.debug(this.#knownPlaces.values());
       	   	   let [start] = this.#knownPlaces.values();
       	   	   
       	   	   //console.debug(start, "start");
       	   	   
       	   	   let place = this.#currentPlace = start.giveStory(this);
       	   	   
       	   	   // Set inventory
       	   	   //this.#storyElement
       	   	   //console.debug("inventory",this.#inventory);
       	   	   

       	   	   // {id:'key', name:'Schlüssel', icon:'keyIcon'}
       	   	   
       	   	   
       	   	   this.#storyElement.story['start'].push({"scene":  (this.#positionMarker = this.loadSurroundings(place))}) ;
       	   	   //this.#storyElement.story['start'] = [{"scene":  (this.#positionMarker = this.loadSurroundings(place))}] ;
       	   	   }
       	   	   
       	   	   
       	   	   //this.#currentPlace.addToPosition(this);
       	   	    //Ticktack
       	   		this._tickId = setInterval(() => this.onTick(), this.tickMs);

       	   }
       	   
       	   shareInventory()
       	   {
       	   	   this.#jsonInventory.length = 0;
       	   	    let inventory = this.#jsonInventory; 
       	    	this.#inventory.forEach((element, index) => { inventory.push( element.jsonID ); });
       	   	   //let res = this.#inventory;
       	   	   return inventory;
       	   }
       	   
       	   // brings JSON arrays with objects into lists with ids in it
       	   jsonToList(json_lists)
       	   {
       	   	   let res = [];
       	   	   json_lists.forEach( (item) => 
       	   	   	   { 
       	   	   	   	   
       	   	   	   	   if("id" in item)
       	   	   	   	   {
       	   	   	   	   	   
       	   	   	   	   	   
       	   	   	   	   	   if("context" in item)
       	   	   	   	   	   {
       	   	   	   	   	   	   const el = de.faehub.stn_e.library.valuesToActiveElement(
       	   	   	   	   	   	   	   this.handle.givesClassByID(item.id),
       	   	   	   	   	   	   	   item.context,
       	   	   	   	   	   	   	   undefined, //script
       	   	   	   	   	   	   	   true); //clone
       	   	   	   	   	   	   if("forSell" in item) el.price = item.forSell;
       	   	   	   	   	   	   res.push(el);
       	   	   	   	   	   }
       	   	   	   	   	   	   else
       	   	   	   	   	   	   	res.push(item.id);
       	   	   	   	   }
       	   	   	   	
       	   	   	   
       	   	   	   });
       	   	   //console.debug("add", res);
       	   	   return res;
       	   }
       	   
       	 /*
       	   add elements into the specific lists
       */
       	   add(element)
       	   {
       	   	   //console.error("add", element, this.name);
       	   	   let me = this;
       	   	   if(Array.isArray(element))
       	   	   	   element.forEach( (item) => {me.add( item);}); // this case calls the add method for every item
       	   	   else
       	   	   {
       	   	   	   if(typeof element == 'string')
       	   	   	   	   this.add(this.handle.givesClassByID(element)); // this case finds every object by it's ID
       	   	   	   
       	   	   	   if(typeof element == 'object') // here it distributes every object to its maps
       	   	   	   {
       	   	   	   	    if( element instanceof  ActiveElement)
       	   	   	   	    {
       	   	   	   	    	this.#inventory.push(element);
       	   	   	   	    	/* [traeger] tolerant mit Stimme: add() ist AUCH der Lade-Pfad
       	   	   	   	    	   (Boot spielt gespeichertes Inventar hier ein) — Ueberlast
       	   	   	   	    	   darf nie Bestand fressen, nur rufen. Abweisen gehoert an
       	   	   	   	    	   die Aufnahme-Stelle (Pickup/Handel), wenn es sie gibt. */
       	   	   	   	    	if (this.slotsUsed > this.slotCapacity)
       	   	   	   	    		console.warn("Traeger:", this.name, "ueberladen —", this.slotsUsed + "/" + this.slotCapacity, "Plaetze (zuletzt: " + (element.jsonID && element.jsonID.name || element.id) + ")");
       	   	   	   	    }
       	   	   	   	    if( element instanceof  Character)this.#relations.add(element);
       	   	   	   	    if( element instanceof  Quest)this.#quests.add(element);
       	   	   	   	    if( element instanceof  Entrance_Tag)this.#knownPlaces.add(element);
       	   	   	   	    if( element instanceof  Mark)this.#marks.add(element);
       	   	   	   	    if( element instanceof  Attribute)this.#attributes.add(element);
       	   	   	   	    if( element instanceof  Ability)this.#abilities.add(element);
       	   	   	   }

     	 
     	 
     	 
       	   	   }

       	   }
       	   
       	   remove(element)
       	   {

       	   	   let me = this;
       	   	   if(Array.isArray(element))element.forEach( (item) => {me.remove( item);});
       	   	   else
       	   	   {
       	   	   	   if(typeof element == 'string')this.remove(this.handle.givesClassByID(element));
       	   	   	   if(typeof element == 'object')
       	   	   	   {
       	   	   	   	    if( element instanceof  ActiveElement){ const _i = this.#inventory.indexOf(element); if(_i > -1) this.#inventory.splice(_i, 1); }
       	   	   	   	    if( element instanceof  Character)this.#relations.delete(element);
       	   	   	   	    if( element instanceof  Quest)this.#quests.delete(element);
       	   	   	   	    if( element instanceof  Entrance_Tag)this.#knownPlaces.delete(element);
       	   	   	   	    if( element instanceof  Mark)this.#marks.delete(element);
       	   	   	   	    if( element instanceof  Attribute)this.#attributes.delete(element);
       	   	   	   	    if( element instanceof  Ability)this.#abilities.delete(element);
       	   	   	   }

     	 
     	 
     	 
       	   	   }

       	   }
       	   
       	    has(element)
       	   {

       	   	   let me = this;
       	   	   let all = true;
       	   	   if(Array.isArray(element))element.forEach( (item) => {all = all && me.has( item);});
       	   	   else
       	   	   {
       	   	   	   if(typeof element == 'string')return this.has(this.handle.givesClassByID(element));
       	   	   	   if(typeof element == 'object')
       	   	   	   {
       	   	   	   	    if( element instanceof  ActiveElement)return this.#inventory.includes(element);
       	   	   	   	    if( element instanceof  Character)return this.#relations.has(element);
       	   	   	   	    if( element instanceof  Quest)return this.#quests.has(element);
       	   	   	   	    if( element instanceof  Entrance_Tag)return this.#knownPlaces.has(element);
       	   	   	   	    if( element instanceof  Mark)return this.#marks.has(element);
       	   	   	   	    if( element instanceof  Attribute)return this.#attributes.has(element);
       	   	   	   	    if( element instanceof  Ability)return this.#abilities.has(element);
       	   	   	   	    console.log("nichts gefunden");
       	   	   	   }

     	 
       	   	   	   return false;
     	 
       	   	   }
       	   	   return all;
       	   }
       	 
       	   
       	   sync(){

       	   	   console.debug(this);
       	   	   this.element_model.positionInGame =  this.#positionMarker;
       	   	   //if("toDoCounter" in this.element_model)
       	   	   this.element_model.toDoCounter = this.#todoCounter;
       	   	   this.#savedID = this.#todoCounter;   // sync steht unmittelbar vor save_all — ab hier gilt der Stand als persistiert

       	   	   this.element_model.inventory = [... this.#inventory].map(obj =>{ return { 'id' : obj.DocumentID, 'context': obj.settings_stringified, 'forSell': obj.price }; });
       	   	   this.element_model.relations = [...this.#relations].map(obj => {return { 'id': obj.DocumentID};});
       	   	   this.element_model.quests = [...this.#quests].map(obj => {return { 'id': obj.DocumentID};});
       	   	   this.element_model.knowPlaces = [...this.#knownPlaces].map(obj => {return { "id": obj.DocumentID};});
       	   	   this.element_model.marks = [...this.#marks].map(obj => {return { 'id': obj.DocumentID};});
       	   	   /* Feld-String (value;min;max;steps;on) am Eintrag ueberlebt den sync:
       	   	      element_model IST der Speicherort — #attributes kennt nur die
       	   	      geteilten Katalog-Objekte, die tragen keinen Charakter-Zustand.
       	   	      [INIT] Einmalige Einbettung (STW): hat ein Attribut noch KEINEN
       	   	      data-Eintrag (frisch verewigt, oder alter id-only-Eintrag), wird
       	   	      die Erst-Bestueckung aus dem Katalog kopiert (element_model.init,
       	   	      z.B. "1;;;3;[{Wenn->Dann}]") — genau einmal, danach traegt der
       	   	      Charakter den Text selbst. */
       	   	   const attrData = new Map((this.element_model.attributes ?? []).map(e => [e && e.id, e && e.data]));
       	   	   this.element_model.attributes = [...this.#attributes].map(obj => {return { 'id':obj.DocumentID, 'data': attrData.get(obj.DocumentID) ?? String((obj.element_model && obj.element_model.init) ?? "")};});
       	   	   this.element_model.abilities = [...this.#abilities].map(obj => {return { 'id': obj.DocumentID};});

       	   	   this._element_state =  ELEMENT.ALTERED;
       	   }

       	   /* [combat-queue] Karten-Hand nach PlayerType filtern (STW-Regel): eine Karte
       	      faellt raus, wenn eine ihrer skillRequirement DENSELBEN Attribut-Typ wie der
       	      Charakter hat, aber NICHT matcht (blackHound-Karte beim Menschen). Kein
       	      Requirement, oder ein Typ, den der Charakter gar nicht hat → Karte bleibt.
       	      Die Match-Regel selbst wohnt am Attribut (Attribute.matches / .type). */
       	   canUseCard(card)
       	   {
       	   	   const reqs = (card && card.skillRequirement) || [];
       	   	   if(!reqs.length) return true;
       	   	   const myAttrs = [...this.#attributes];
       	   	   return reqs.every(req => {
       	   	   	   const reqName = String(req.id ?? "").split(".").pop();
       	   	   	   const reqAttr = this.handle.givesComponents(StoryElement, {"used_schema":"Attribute","name":reqName}).pop();
       	   	   	   const reqType = reqAttr ? (de.faehub.library.extractIds(reqAttr.element_model, 'type').pop() ?? "") : "";
       	   	   	   if(!reqType) return true;                          // Typ unbekannt → nicht filtern
       	   	   	   const sameType = myAttrs.filter(a => a.type === reqType);
       	   	   	   if(!sameType.length) return true;                 // diesen Typ hat der Charakter nicht → nicht filtern
       	   	   	   return sameType.some(a => a.matches(req));         // gleicher Typ da → muss matchen, sonst raus
       	   	   });
       	   }

       	   /* Attribut-Liste (fuers Attribute-Panel u.a.) — Kopie, das Set bleibt privat.
       	      Heute id-getragene Katalog-Elemente; Werte/Formeln kommen mit der Attribut-Runde. */
       	   get attributes(){ return [...this.#attributes]; }

       	   /* Feld-String (value;min;max;steps) EINES Attributs aus dem eigenen
       	      Modell. Rollen: der Charakter traegt den Text, das Attribut die
       	      Grammatik (fieldRead/fieldWrite) — hier wird nur nachgeschlagen,
       	      nicht interpretiert. Kein Eintrag oder leer → "". */
       	   attributeField(attr)
       	   {
       	   	   const id = attr ? attr.DocumentID : "";
       	   	   const entry = (this.element_model.attributes ?? []).find(e => e && e.id === id);
       	   	   return (entry && entry.data) ? String(entry.data) : "";
       	   }

       	   /* Wert (Slot 'value') eines Attributs nach NAME — Nachschlagen fuer
       	      Hook-Bedingungen (und spaeter die Formeln). Name-Match wie ueberall:
       	      letztes Punkt-Segment. Kein Attribut → stats-Fallback (Hooks duerfen
       	      stamina/health beobachten; gleiche Rangfolge wie die Kahn-Wertliste:
       	      Attribut gewinnt). Ganz unbekannt oder leer → 0 (wie evalTerms:
       	      zaehlt 0, meldet sich). */
       	   attributeValue(name)
       	   {
       	   	   const want = String(name ?? "").split(".").pop();
       	   	   const attr = this.attributes.find(a => String(a.name ?? a.DocumentID ?? "").split(".").pop() === want);
       	   	   if(!attr){
       	   	   	   const stats = (this.element_model && this.element_model.stats) || {};
       	   	   	   if(typeof stats[want] === "number") return stats[want];
       	   	   	   /* Default 0 ist FEATURE (STW 15.07.): Formeln duerfen kuenftige
       	   	   	      Attribute nennen. Einmal melden pro Figur+Name, nicht jede
       	   	   	      Runde. Bewusst KEIN Klassen-Static/Privatfeld: der Hooks-
       	   	   	      Test schneidet diese Methode in einen Stub (slice+eval). */
       	   	   	   if(!this._gemeldeteWerte) this._gemeldeteWerte = new Set();
       	   	   	   if(!this._gemeldeteWerte.has(want)){
       	   	   	   	   this._gemeldeteWerte.add(want);
       	   	   	   	   console.info("attributeValue:", this.name, "— '" + want + "' weder Attribut noch stat — Default 0 (einmalige Meldung)");
       	   	   	   }
       	   	   	   return 0;
       	   	   }
       	   	   const v = parseFloat(attr.fieldRead(this.attributeField(attr), 'value'));
       	   	   return Number.isNaN(v) ? 0 : v;
       	   }

       	   /* [HOOKS] Wenn→Dann aus dem 'on'-Slot aller Attribut-Feld-Strings
       	      pruefen (STW-Design): Bedingung gegen attributeValue, Dann-Teil
       	      ({"todo":"+","element":"mark.x"}, todo default "+") geht durch
       	      add/remove — der Charakter sortiert die Objekte eh. Gefeuerte
       	      Hooks werden VERBRAUCHT (einmalige Einbettung), nicht Faellige
       	      und Unlesbare bleiben stehen. Speichern ist Sache des Aufrufers
       	      (nur der Aktive, STW-Regel). Rueckgabe: Protokoll fuers Toast. */
       	   runAttributeHooks()
       	   {
       	   	   const protokoll = [];
       	   	   const me = this;
       	   	   (this.element_model.attributes ?? []).forEach((entry) => {
       	   	   	   if(!entry || !entry.data) return;
       	   	   	   const attr = me.handle.givesClassByID(entry.id);
       	   	   	   if(!attr || typeof attr.hooksRead !== "function"){ console.warn("runAttributeHooks: '" + (entry && entry.id) + "' ist kein Attribut — uebersprungen"); return; }
       	   	   	   const hooks = attr.hooksRead(entry.data);
       	   	   	   if(hooks.length === 0) return;
       	   	   	   const keep = [];
       	   	   	   hooks.forEach((hook) => {
       	   	   	   	   if(!attr.hookDue(hook, (name) => me.attributeValue(name))){ keep.push(hook); return; }
       	   	   	   	   if(!hook.element){ console.warn("runAttributeHooks: Hook ohne element —", hook); keep.push(hook); return; }
       	   	   	   	   const todo = hook.todo ?? "+";
       	   	   	   	   if(todo === "-") me.remove(hook.element); else me.add(hook.element);
       	   	   	   	   protokoll.push("Hook: " + (hook.on ?? "") + " → " + todo + " " + hook.element);
       	   	   	   });
       	   	   	   if(keep.length !== hooks.length)
       	   	   	   	   entry.data = attr.hooksWrite(entry.data, keep);
       	   	   });
       	   	   return protokoll;
       	   }

       	   /* [AUTOMAT] Countdown-Slot 'steps': die Runden-Buchhaltung zaehlt
       	      jedes befristete Attribut um eins herunter; bei 0 ist es
       	      abgelaufen und verschwindet (remove sortiert selbst, sync raeumt
       	      den element_model-Eintrag beim naechsten Speichern). Leerer Slot
       	      = Dauer-Attribut (kein Countdown), Unlesbares -> warn + bleibt
       	      unangetastet. Speichern ist Sache des Aufrufers (ende-
       	      Speicherstein, nur der Aktive). Rueckgabe: Protokoll fuers Toast. */
       	   stepAttributes()
       	   {
       	   	   const protokoll = [];
       	   	   const me = this;
       	   	   const abgelaufen = [];
       	   	   (this.element_model.attributes ?? []).forEach((entry) => {
       	   	   	   if(!entry || !entry.data) return;
       	   	   	   const attr = me.handle.givesClassByID(entry.id);
       	   	   	   if(!attr || typeof attr.fieldRead !== "function"){ console.warn("stepAttributes: '" + (entry && entry.id) + "' ist kein Attribut — uebersprungen"); return; }
       	   	   	   const raw = attr.fieldRead(entry.data, 'steps');
       	   	   	   if(raw === "") return;
       	   	   	   const rest = parseInt(raw, 10);
       	   	   	   if(Number.isNaN(rest)){ console.warn("stepAttributes: steps-Slot unlesbar — '" + raw + "' an " + entry.id); return; }
       	   	   	   if(rest > 1){
       	   	   	   	   entry.data = attr.fieldWrite(entry.data, "steps:" + (rest - 1));
       	   	   	   	   protokoll.push("Countdown: " + entry.id + " noch " + (rest - 1));
       	   	   	   } else {
       	   	   	   	   abgelaufen.push(entry.id);
       	   	   	   	   protokoll.push("Abgelaufen: " + entry.id + " — entfernt");
       	   	   	   }
       	   	   });
       	   	   abgelaufen.forEach((id) => me.remove(id));
       	   	   return protokoll;
       	   }

       	   get currentPlace(){return this.#currentPlace;}

       	   get locationName() {
       	   	   if (!this.#currentPlace || !this.#positionMarker) return '';
       	   	   try {
       	   	   	   const pos = this.#currentPlace.goTo(this.#positionMarker, 1);
       	   	   	   return pos?.name || this.#currentPlace.name || '';
       	   	   } catch(e) { return this.#currentPlace.name || ''; }
       	   }

       	   /*
       	   Helpfunction
        */


       	   	   /*

       	   	   let tree = this.currentPlace.decissionTree(position);
       	   	   console.debug(tree);
       	   	   */
       	   	   
       	   	   /**
       	   	   *	
       	   	   *	@param tree : object
       	   	   *	
       	   	   */
pointAndClick(tree)
           {

           	   
           	const stringToJson  = function(com, str, ref) 
           	{
           		let work = str;
           	        work = work.replace(/^\[|\]$/g, '');

           	        const regex = /name:(\w+)\s+x:(\d+)\s+y:(\d+)/;
           	        const match = work.match(regex);


           	        if (match) {
           	        	const name = match[1];
           	        	const x = parseInt(match[2], 10);
           	        	const y = parseInt(match[3], 10);

           	        return [{ "call PointAndClick": com, "name": name,"x": x,"y": y , "scene": ref}];
           	        }
           	        else
           	        	return [];

           	}
           	   
                const resFunc = [];
                const story = this.#storyElement.story;
                const currentStory = this.#storyElement.currentScene;
                const removeIt = [];
                //let surroundings
                
                /*
                loading new document into game
         	 	*/
         	 	let me = this;
         	 	tree.forward.forEach((element) => { me.loadSurroundings(element.obj); } );
                
                 tree.forward.forEach((element, index) => {
                 		 if("ability.pointAndClick" + index in story) 
                 			story["ability.pointAndClick" + index ].length = 0;
                 		else
                 			story["ability.pointAndClick" + index] = [];
                 } );
                

                 story["ability.pointAndClick-start"] = [];                 
                 
                 
                let buildFunc = function(element, index)
                {
                     let res = [];
                     let ref = "";
                     let work = element.next;
                     let stmt = {};
                    
                     

                     if(element.traverse)

                          ref = element.traverse;

                     else

                          ref = element.ref;
                      
                      /* important for next  */
                      //console.debug("jump", element);
                      if(element.saveStep)
                      	  this.story["ability.pointAndClick" + index].push({ "call FaeHub": null, "position": ref ,"command":"newPosition"} );
                      
                      this.story["ability.pointAndClick" + index].push({"scene":  ref});

                      
                      let addMe = this.stringToJson("add", element.next, "ability.pointAndClick" + index );
                      this.resFunc.push(... this.stringToJson("add", element.next, "ability.pointAndClick" + index ));
                      this.removeIt.push(... this.stringToJson("remove " + addMe[0].name , element.next, "ability.pointAndClick" + index ));

                      
                      
            }

            if(tree.forward.length == 0)
            {
            	resFunc.push( { "call FaeHub": null, "position": this.#positionMarker ,"command":"newPosition"} );
            	resFunc.push({"scene":  this.#positionMarker });
            	return resFunc;
            }
              
           tree.forward.forEach((element) => { if("traverse" in element && element.traverse) me.loadSurroundings(element.traverse);} );


             tree.forward.forEach(buildFunc.bind({resFunc, story, removeIt, stringToJson})); //, extraObject: extraObject

             tree.forward.forEach((element, index) => { 
                 		
                 			story["ability.pointAndClick" + index ].unshift(... removeIt);

                 } );
             
            
             
            //currentStory.length = 0;
             //console.debug(this.#storyElement.managers.story.currentScene);
            resFunc.push({ "call PointAndClick": "activate" });
             resFunc.push({"scene":  "ability.pointAndClick-start"});
            //console.debug(this.#storyElement.managers.story.currentScene);
            
            //console.debug("point", resFunc);
            //console.debug("point", story);


                return resFunc;

           }
       	   	   
       	   	   
       	   moveThoughPlace(tree)
          {
          	  //console.info("-------------------moveThoughPlace----------------------");
          	  //console.warn(tree, this.#positionMarker);
          	   let funcRes = [];
       	   	   let options = [];
       	   	   let buildFunc = function(element)
       	   	   {
       	   	   	  //console.debug(element);
       	   	   	   let res = [];
       	   	   	   let stmt = {};
       	   	   	   if(element.newBG)
       	   	   	   	   res.push( {"hide ALL": "WITH FADE"} );
       	   	   	   		
       	   	   	   //anouncement of jump spots
       	   	   	    
       	   	   	   	   res.push( { "call FaeHub": null, "position": element.ref ,"command":"newPosition"} );
       	   	   	   	   res.push({"scene":  element.ref});

       	   	   	   
       	   	   	   stmt[element.next] =  res;
       	   	   	   
       	   	   	   this.options.push(stmt);

       	   	   }
         	 console.debug("tree", tree, this.#positionMarker);
            if(tree.forward.length == 0)
            {
            	funcRes.push( { "call FaeHub": null, "position": this.#positionMarker ,"command":"newPosition"} );
            	funcRes.push({"scene":  this.#positionMarker });
            	return funcRes;
            }
       	   	   
         	 /*
         	 loading new document into game
         	 */
         	 let me = this;
         	 tree.forward.forEach((element) => { me.loadSurroundings(element.obj); } );

         	 if(tree.forward.length == 1 && !tree.forward[0].next)
         	 {
         	 	 
         	 	 if(tree.forward[0].saveStep)
         	 	 	{
         	 	 		console.debug("tree", tree.forward[0].ref);
         	 	 	 funcRes.push( {"hide ALL": "WITH FADE"} );
         	 	 	 funcRes.push( { "call FaeHub": null, "position": tree.forward[0].ref ,"command":"newPosition"} );
         	 	 	}
         	 	 
       	   	   	 funcRes.push({"scene":  tree.forward[0].ref});
       	   	   	 return  funcRes;
         	 }
         	 
         	  tree.forward.forEach(buildFunc.bind({options}));
         	  if(tree.backward)tree.backward.forEach(buildFunc.bind({options}));

         	  if(options.length > 0)
         	  	  funcRes.push({'choice':options });
         	  
         	  
         	  //console.warn(funcRes);
         	  return  funcRes;
          }
       	   
          
          onlyInput(tree)
          {
          	  let funcRes = [];
          	  let options = [];
          	  funcRes.push( { "call TextInput": "var selectme"} );
          	  
          	    let buildFunc = function(element)
       	   	   {

       	   	   	   let res = [];
       	   	   	   let stmt = {};
       	   	   	   if(element.newBG)
       	   	   	   	   res.push( {"hide ALL": "WITH FADE"} );
       	   	   	   		       	   	   	   
       	   	   	   
       	   	   	   if(element.traverse)
       	   	   	   {
       	   	   	   	   if(element.saveStep)
       	   	   	   	   	   res.push( { "call FaeHub": null, "position": element.traverse ,"command":"newPosition"} );
       	   	   	   	   res.push({"scene":  element.traverse});
       	   	   	   }
       	   	   	   else
       	   	   	   {
       	   	   	   	   if(element.saveStep)
       	   	   	   	   	   res.push( { "call FaeHub": null, "position": element.ref ,"command":"newPosition"} );
       	   	   	   	   res.push({"scene":  element.ref});
       	   	   	   }
       	   	   	   
       	   	   	   stmt["if ({selectme} == \"" + element.next.slice(1) + "\")"] =  res;
       	   	   	   
       	   	   	   this.funcRes.push(stmt);

       	   	   }
         	 
         	 /*
         	 loading new document into game
         	 */
         	 let me = this;
         	 
            if(tree.forward.length == 0)
            {
            	funcRes.push( { "call FaeHub": null, "position": this.#positionMarker ,"command":"newPosition"} );
            	funcRes.push({"scene":  this.#positionMarker });
            	return funcRes;
            }
         	 
         	 tree.forward.forEach((element) => { if("traverse" in element && element.traverse) me.loadSurroundings(element.traverse);} );

         	 
         	  tree.forward.forEach(buildFunc.bind({options, funcRes})); //vorwärts
         	  

         	 // if(options.length > 0)
         	  //	  funcRes.push({'choice':options });

          	 // funcRes.push({"text": "I am back from oblivion {selectme}"});
          	  return  funcRes;
          }
          
          checkConstrains(constrains){
          	  
          	  let found = true;
          	  let some = false;
          	  let types = "all";

          	  constrains.constrains.forEach(item =>{
          	  
          	  switch (item.todo) {
          	  case "+":
          	  	  found = found && this.has(item.element);
          	  	  break;
          	  case "-":
          	  	  found = found && !this.has(item.element);
          	  	  break;
         	  case "o":
         	  	  types = "mixed";
          	  	  some = some ||  this.has(item.element);
          	  	  break;
          	  };
          	  
          	  
          	  
          	  } );

          	  if(types == "all")
          	  	  return found;
      		else
      			return found && some;
          }
          
          applyGain(position){

          	  
          	  const gains = this.#currentPlace.gainPermissionSetting(position);
          	  const me = this;
          	  //console.log("gain---------");
          	  //console.debug(gains);
          	  gains.gain.forEach((element) => { me.add( element.element ); } );
          	  gains.revoke.forEach((element) => { me.remove( element.element ); } );
          	  // TODO was habe ich hier gemacht
          	  return [... this.#abilities];
          }
          
          /*
          moves thougth places
          */
          /* announce=false: Bewegung kam aus dem to_do_log (Replay) — nicht
             erneut senden, sonst gebiert jeder Boot ein Echo der Historie */
          moveActorsPosition(position, announce = true)
          {
          	  

          	           	/* prevent moving to the same place — ABER: gleiche Position
          	           	   ohne #currentPlace heisst "ich stehe hier, bin aber nirgends
          	           	   angemeldet" (frisch geladen/gespawnt) → durchlassen, sonst
          	           	   kommt ability.appear nie in die Ortsliste */
          	  			if(this.#positionMarker == position && this.#currentPlace)return;
          	  			if(!this.isActive)this.#positionMarker = position;
console.info(this.name, " moved position");
          	  			//console.debug("postion", this.#currentPlace, position, this.#positionMarker);
          	  
          	         	let formerPlace = this.#currentPlace;
       	   	   	   		
       	   	   	   		//delete old clickables
       	   	   	   		if(this.isActive && formerPlace)formerPlace.hide();


       	   	   	   		let tmpPlace = this.handle.givesClassByID(position);

       	   	   	   		/* Ort hier nicht geladen (anderer Chunk, umbenannt, geloescht):
       	   	   	   		   Bewegung ignorieren statt werfen — ein Wurf bricht sonst den
       	   	   	   		   ganzen Poll-Batch ab und die Inventar-Updates gehen mit verloren */
       	   	   	   		if(!tmpPlace)
       	   	   	   		{
       	   	   	   			console.warn(this.name + ": Ort '" + position + "' nicht aufloesbar — moveTo ignoriert");
       	   	   	   			return;
       	   	   	   		}

       	   	   	   		//console.debug("found", "puff", this.#positionMarker,  position);
       	   	   	   		
       	   	   	   		//tmpPlace.returnID = this.#positionMarker;
       	   	   	   		
     	   	   	   		
       	   	   	   		
       	   	   	   		

       	   	   	   		if(!this.isActive)
       	   	   	   		{
       	   	   	   			console.debug("postion", this.#currentPlace, position, this.#positionMarker);
       	   	   	   			console.info("ich bin inaktiv " + this.name);
       	   	   	   		if(this.#currentPlace)
       	   	   	   			this.#currentPlace.removeFromPosition(this);
       	   	   	        this.#currentPlace =  tmpPlace;
       	   	   	        /* Geister (invisible) tauchen in keiner Ortsliste auf */
       	   	   	        if(!this.invisible)
       	   	   	        	this.#currentPlace.addToPosition(this);
       	   	   	        }
       	   	   	        else
       	   	   	        	console.info("ich bin aktiv " + this.name);
       	   	   	        
       	   	   	        /*
       	   	   	        *	Important
       	   	   	        *	Only active Characters can move and stories have no trace
       	   	   	        */
       	   	   	        if(!tmpPlace.savePath || !this.isActive)return;
       	   	   	        
       	   	   	        /*
       	   	   	        *	All copies have to move to a different place, too.
       	   	   	        */
       	   	   	        const cmd = {
       	   	   	        	ID_Name: this.name,
       	   	   	        	ID_From: this.name,
       	   	   	        	command: 'moveTo',
       	   	   	        	param:   position
       	   	   	        };

       	   	   	        // per Knopfdruck oder irgendwo im Code …
       	   	   	        if(announce && de.faehub.poller)
       	   	   	        	de.faehub.poller.sendMessage(cmd);
       	   	   	        //console.debug("poller", de.faehub.poller);
       	   	   	        /* checks for leaving an place inside of a chunk */
       	   	   	        //if(de.faehub.library.comparePaths(this.#positionMarker, position, 2))console.debug(this.#positionMarker);
       	   	   	        
       	   	   	        this.#positionMarker = position;
          }
          
       	   process(position, command, args)
       	   {
       	   	   //console.debug(arguments); 
       	   	   let funcRes = [];
       	   	   let mylist = [... this.#abilities];
       	   	   let ability = null;
       	   	   
       	   	   
       	   	   // first called
       	   	   if("arrangement" == command.trim())
       	   	   {
       	   	   	   
       	   	   	  //console.error( this.#currentPlace, position ,this.#positionMarker , "arrangement");
       	   	   	//console.log("hier ist ein Zyklus " + position);
       	   	   	//if(this.#currentPlace)
       	   	   	
       	   	   	if(!de.faehub.library.comparePaths(this.#positionMarker, position, 2))console.debug(this.#positionMarker, position , "arrangement");
       	   	   	
       	   	   	this.#currentPlace =  this.handle.givesClassByID(position);
       	   	//console.error( this.#currentPlace, position ,this.#positionMarker , "arrangement");
       	   	   	
       	   	   	let storyArray = [];
				this.#currentPlace.action(position, storyArray);
       	   	   	storyArray.push({ "call FaeHub": null, "position": position ,"command":"abilities"});
       	   	   	
       	   	   	return storyArray;
       	   	   }
       	   	   	   
       	   	   if("abilities" == command.trim())
       	   	   {
       	   	   	   
       	   	   	   //console.log("zwischenstopp " + position);
       	   	   	   	this.#currentPlace =  this.handle.givesClassByID(position);
       	   	   	   	mylist = this.applyGain(position);
       	   	   	  	
       	   	   	  	//console.debug(mylist);
       	   	   	  	let sorted = mylist.sort((a, b) =>  a.order  - b.order);
       	   	   	  	//console.debug(sorted);
       	   	   	  	sorted.forEach((ability)=> ability.action(position,funcRes) );
       	   	   	  	return funcRes;
       	   	   }

       	   	   if("newPosition" == command.trim())
       	   	   {
       	   	   	   		/* gives attributes */
       	   	   	   		/*
       	   	   	   		let formerPlace = this.#currentPlace;
       	   	   	   		
       	   	   	   		//delete old clickables
       	   	   	   		formerPlace.hide();

       	   	   	   		
       	   	   	   		let tmpPlace = this.handle.givesClassByID(position);
       	   	   	   		
       	   	   	   		//console.debug("found", "puff", this.#positionMarker,  position);
       	   	   	   		
       	   	   	   		//tmpPlace.returnID = this.#positionMarker;
       	   	   	   		
       	   	   	   		if(!tmpPlace.savePath)return [];
       	   	   	   		
       	   	   	        this.#currentPlace =  tmpPlace;

       	   	   	        
       	   	   	        // checks for leaving an place inside of a chunk
       	   	   	        //if(de.faehub.library.comparePaths(this.#positionMarker, position, 2))console.debug(this.#positionMarker);
       	   	   	        
       	   	   	        this.#positionMarker = position;
       	   	   	        this.sync();
       	   	   	        this.handle.save_all();
       	   	   	   	//positionInGame
       	   	   	   	//console.log("new position " + position);
       	   	   	   	//console.error(this.#currentPlace, position);
       	   	   	   	//console.log("hier endet er");
       	   	   	   	*/
       	   	   	   	this.moveActorsPosition(position);
       	   	   	  	return [];
       	   	   }
       	   	   
       	   	   if("connect" == command.trim())
       	   	   {
       	   	   	   console.error("connect", this.game.managers.logic.parseVars(position));
       	   	   	   return [];
       	   	   }
       	   	   
       	   	   
       	   	   
       	   	   if("show" == command.trim())
       	   	   {
       	   	   	   
       	   	   	   let char = this.handle.givesComponents(StoryElement, {'name': this.game.managers.logic.parseVars(position) }).pop();
       	   	   	   
       	   	   	   
       	   	   	   
       	   	   	   char.completeInstance();

       	   	   	   let charObj = char.getCharacterLook(args.look);
       	   	   	   
       	   	   	   let characterID = charObj.name;
       	   	   	   let look = charObj.look;
       	   	   	   
       	   	   	   let command = {};
       	   	   	   command["show " + characterID] = look +" AT CENTER WITH FADE";
       	   	   	   command.position = { x: 400, y: 600 };
       	   	   	   command.look = look;
       	   	   	   
       	   	   	   return [command];
       	   	   }
       	   	   
       	   	   if("hide" == command.trim())
       	   	   {
       	   	   	   
       	   	   	   let char = this.handle.givesComponents(StoryElement, {'name': this.game.managers.logic.parseVars(position) }).pop();
       	   	   	   
       	   	   	   
       	   	   	   
       	   	   	   char.completeInstance();

       	   	   	   let charObj = char.getCharacterLook(args.look);
       	   	   	   
       	   	   	   let characterID = charObj.name;
       	   	   	   
       	   	   	   let command = {};
       	   	   	   command["hide " + characterID] = "WITH FADE";
       	   	   	   
       	   	   	   return [command];
       	   	   }
       	   	   
       	   	   if("trade" == command.trim())
       	   	   {
       	   	   	   let char = this.handle.givesComponents(StoryElement, {'name': this.game.managers.logic.parseVars(position) }).pop();
       	   	   	   
       	   	   	   console.debug("inventory", char.shareInventory());
       	   	   	   
       	   	   	   this.game.pluginsRJS.INVENTORY.chestToInventory(char, char.shareInventory());
       	   	   	   //let inventory = this.#chest;
       	   	   	   //inventory.length = 0;
       	   	   	   //this.#typeBasedData.inventory.forEach((element, index) => { inventory.push( element.jsonID ); });
       	   	   	   //console.debug("container", inventory);
       	   	   	   //game.pluginsRJS.INVENTORY.chestToInventory(this, inventory); //JSON.parse('[{"id":"key", "name":"Schlüssel", "icon":"phone1", "desc":"wuppwupp"}]')
       	   	   	   console.debug("container", "closed");
       	   	   	   return [];
       	   	   }
       	   	   
       	   	   

       	   	   if( ability = mylist.find(element => { console.debug(element.DocumentID, command); return element.DocumentID == command;}))
       	   	   	   {
       	   	   	   	   
       	   	   	   	   console.debug(ability.executiveFunctionArgList, args);
       	   	   	   	   let myArgs = [];
       	   	   	   	   ability.executiveFunctionArgList.forEach((myArgument)=>  myArgs.push( args[myArgument.name] ) );
       	   	   	   	   
       	   	   	   	   return ability.executiveFunction.bind(this)(...myArgs);
       	   	   	   }
       	   	   	   else
       	   	   	   	   console.log("nichts gefunden");
       	   	   

       	   	return  []; // this.moveThoughPlace(position, command);
       	   }
       	   	
       	   /* Inventory events */
       	   onCloseHUDInventory(obj)
       	   {
       	   	   let currentInventory = this.#inventory;
       	   	   currentInventory.length = 0;
       	   	   this.#jsonInventory.forEach(element => {
       	   	   		   if (element.obj != null) {
       	   	   		   	   currentInventory.push(element.obj);
       	   	   		   }
       	   	   });
       	   	   console.debug("Inventory", "onCloseHUDInventory");
       	   }

       onEndChestToInventory(chest, tradingPartner, cashflow)
       {
       	   let compare = [];
       	   let inventory = {};
       	   chest.forEach(element => {
       	   		   
       	   		   let obj = element.obj.settings;
       	   		   console.debug(element, obj);
       	   		   
       	   		   compare.push({"id": element.obj.DocumentID, "context":element});
       	   	   });
       	   
       	   inventory.bag = compare;
       	   inventory.cashflow = cashflow;
       	   
       	   
       	    const cmd = {
       	    	ID_Name:	this.name,
       	   	   	ID_From:	tradingPartner.name,
       	   	   	command:	'inventory',
       	   	   	param:		JSON.stringify(inventory)
       	   	 };

       	   	 console.info("chest closed", this.name, JSON.stringify(inventory));
       	   	 if(de.faehub.poller)
       	   	 	 de.faehub.poller.sendMessage(cmd);
       }
       	   
       onEndOwnerChestToInventory(chest, tradingPartner, cashflow)
       {
       	   let compare = [];
       	   let inventory = {};
       	   chest.forEach(element => {
       	   		   
       	   		   let obj = element.obj.settings;
       	   		   console.debug(element, obj);
       	   		   
       	   		   compare.push({"id": element.obj.DocumentID, "context":element});
       	   	   });
       	   
       	   inventory.bag = compare;
       	   inventory.cashflow = cashflow;
       	   

       	    const cmd = {
       	    	ID_Name:	this.name,
       	   	   	ID_From:	tradingPartner.name,
       	   	   	command:	'inventory',
       	   	   	param:		JSON.stringify(inventory)
       	   	 };
       	   console.info("inventory closed", this.name, JSON.stringify(inventory), cmd);

       	   	 if(de.faehub.poller)
       	   	 	 de.faehub.poller.sendMessage(cmd);
       }
       
       
       };
    
    StoryElement.push('Character', Character);
    
    //--------------------------------------------------------- All magic happens in Character ---------------------------------------------------
    
    /**
    *	STN_game_environment
    *
    *	Alle Aktionen, die man so machen kann.
    */ 
    
    class STN_game_environment extends RenJS.Plugin
    {
    	static LANGUAGE_SELECTION = ['de', 'en'];
    	 static LANGUAGE = 'en';
    	 static SelectLanguage(obj){
		if(Array.isArray(obj))
			{
				let found = obj.find((element) => element.language == STN_game_environment.LANGUAGE)  ?? obj[0];

				return  found.text ;
			}
			else
			return obj;
	}
    	#handle;
    	#story;
    	#character;
    	#lang = 'en'; // orga.constructor.URI_Call,
    	#faceGroup = null;
    	#facesPos = {"x": 20, "y" : 20};
    	
    	onLoad(slot,data){console.debug(slot,data);}
    	
    	onLoaded(){console.debug("test");}
    	
    	//createBackground(name: string)
    	
    	onInit(){
		// called after everything is loaded (unless lazyloading), before showing any menu
		
		

		
		
		let story = this.#story = this.#handle.storyElement;
		let game = this.game;

		/* Bindung: user-tag gewinnt (pro Benutzer, Admin-Identitaetswechsel),
		   isActive bleibt der Single-Player-Fallback wie bisher */
		let myTag = de.faehub.userTag ?? new URLSearchParams(window.location.search).get('als');
		let character = null;
		if(myTag)
			character = this.#handle.givesComponents( StoryElement, {"used_schema":"Character", "user_tag": myTag}).pop();
		if(!character)
		{
			/* Fallback ohne Tag: seit claim mehrere isActive erlaubt, NICHT
			   blind den letzten nehmen — bevorzugt den unbesetzten Aktiven
			   (Single-Player-Erbe: Milena traegt keinen user-tag). Sonst
			   bindet der Boot einen geclaimten Noob und der Story-Start wirft. */
			const aktive = this.#handle.givesComponents( StoryElement, {"used_schema":"Character", "isActive":true});
			character = aktive.find((c) => !c.user_tag) ?? aktive.pop();
		}
		if(myTag) console.info("Bindung:", character ? character.name : "KEIN CHARACTER", "als", myTag);
		this.#character = character;

		/* Spawnkarten-Lauscher: schlaeft, bis das erste {command:"spawn"} kommt */
		de.faehub.stn_e.library.initSpawnListener(this.#handle);
		/* Kampf-Empfaenger (Raum): Alert fuer Nicht-Admins bei command=="kampf" */
		de.faehub.stn_e.library.initCombatListener(this.#handle, this.game);
		/* Angriff-Empfaenger: command=="attack" -> Verteidiger loest auf, Effekte an beide */
		de.faehub.stn_e.library.initAttackListener(this.#handle, this.game);
		//this.constructor.LANGUAGE = 'en';
		this.#faceGroup = this.game.add.group();
		
		character.storyElement = game;
		character.plugin = this;
console.debug("game", this.game.story);

		character.add(story);
		character.run();
		//this.#story.action('', storyArray);
		
		//this.game.story['start'] = storyArray;


		
	}
	
	onStart()
	{
		let game = this.game;
		let inventory = this.#character.shareInventory();
		
		console.debug("game",game);
		       	//this.game.managers.logic.vars.inventory = 3; //
		       if("INVENTORY" in this.game.pluginsRJS)
		       {
		       	   console.debug("Inventory", this.#character);
		       	   this.game.pluginsRJS.INVENTORY.owner = this.#character;
		       }

		       /* [karten-sicht] Kartenliste der Boot-Figur — derselbe Filter
		          wie bei jedem Puppen-Wechsel (library.cardsFor): Admin-Geist
		          nur Admin-Karten, echte Figur nur ihre eigenen */
		       if("COMBOCARDS" in this.game.pluginsRJS)
		       	   this.game.managers.logic.vars.comboCards =
		       	   	   de.faehub.stn_e.library.cardsFor(this.#character, this.#handle);
		       
		       	
       	   	   this.#character.gameVars = this.game.managers.logic.vars;

console.debug("Inventory", this.game.managers.logic.vars["inventory"]);
       	   	   console.debug("mygame", this.game.managers.logic);
			//this.#character.shareInventory();
			
			console.group('Phaser Cache Übersicht');
// Alle Bild-Keys
console.log('Images:',         game.cache.getKeys(Phaser.Cache.IMAGE));
// Spritesheets
console.log('Sprite Sheets:',  game.cache.getKeys(Phaser.Cache.SPRITE_SHEET));
// Audio
console.log('Audio:',          game.cache.getKeys(Phaser.Cache.AUDIO));
// Tilemaps (CSV, Tiled JSON, …)
console.log('Tilemaps:',       game.cache.getKeys(Phaser.Cache.TILEMAP));
// Bitmap-Fonts
console.log('Bitmap Fonts:',   game.cache.getKeys(Phaser.Cache.BITMAP_FONT));
// JSON-Daten
console.log('JSON:',           game.cache.getKeys(Phaser.Cache.JSON));
// XML-Daten
console.log('XML:',            game.cache.getKeys(Phaser.Cache.XML));
// Shader
console.log('Shader:',         game.cache.getKeys(Phaser.Cache.SHADER));
// Roh-Binary
console.log('Binary:',         game.cache.getKeys(Phaser.Cache.BINARY));
// Video
console.log('Video:',          game.cache.getKeys(Phaser.Cache.VIDEO));
console.groupEnd();

			
	}
    	
		onCall(params) {

			//console.debug(params);
			//{ "call FaeHub": null, title: "Act IV", subtitle: "No More Rain nor Fights" }
			//console.log('Hello World Plugin');
			//console.log(params.position, params.comand);
			//console.debug(this.game.managers.story.currentScene);
			//let lastElement = this.game.managers.story.currentScene.pop();
			//console.log(this.game, "game");
			//const key = "show " + this.#character.name;
			//this.game.managers.story.currentScene.push({"deuzi says": "I am back from oblivion"});
			//this.game.managers.story.currentScene.push({key : null });
				//		console.log(this.game);
			//this.game.managers.story.currentScene.push({"deuzi says": "And this is super big as a Text"});
			// this.game.managers.story.currentScene.push(lastElement);
			
			//let me = function (arg1, arg2) {
			//	console.log(arg1, arg2);
			//}

			


			//console.debug(params);
			 this.game.managers.story.currentScene.unshift(...this.#character.process(params.position, params.command, params, ...[params])); //params.position, params.command, params, ...[params]
			//delete Employee.firstname;
			this.game.resolveAction();
		}
		//action
		set handle(handle){this.#handle = handle;}
		
	updateFaces(faces)
	{
		let shiftToRight = 0;
	    // 2) Alle alten Sprites entfernen & zerstören
	    this.#faceGroup.removeAll(true);

	    // 3) Neue Sprites anlegen
	    faces.forEach(face => {
	    		const btn = this.#faceGroup.create(
	    			face.x, 
	    			face.y, 
	    			face.asset);
	    		btn.anchor.set(0.5);
	    		// hier kommt das „ein Drittel so groß“:
	    		btn.scale.setTo(1/3, 1/3);
	    		btn.inputEnabled    = true;
	    		btn.input.useHandCursor = true;

    const sceneKey = face.ref;
    const identifier = face.name;
    const forename = face.forename;
    const surname = face.surname;


    // 4) Klick-Handler mit async
    btn.events.onInputDown.add(async () => {
      // optional: prüfen, ob schon im Story-Interpreter
      if (!this.game.managers.story.interpreting) {
      	  
       this.game.managers.logic.vars["partner_identifier"] = identifier;
       this.game.managers.logic.vars["partner_identifier_forename"] = forename;
       this.game.managers.logic.vars["partner_identifier_surname"] = surname;
       console.debug("vars", this.game.managers.logic);
      	  
        const entryPoint = sceneKey ? this.#character.loadSurroundings(sceneKey) : null;
        if (entryPoint) {
          await this.game.managers.story.startScene(entryPoint);
        } else {
          this.game.managers.story.currentScene.unshift({"anweisung says": forename + " " + surname + " hat gerade nichts zu sagen."});
        }
        this.game.resolveAction();
      }
    }, this);
  });

	    // Optional: ganz vorne in der World
	    this.game.world.bringToTop(this.#faceGroup);

	    if ('GameHUD' in this.game.pluginsRJS)
	    	this.game.pluginsRJS.GameHUD.setLocation(this.#character.locationName);
	}
		
	createObject(obj, callback){ //room,obj, transition
		
	// angenommen du bist in deinem Plugin, in createObject(...)
	const btn = this.game.add.sprite(obj.x, obj.y, obj.asset);

	// optional: zentrieren
	btn.anchor.set(0.5);
	
	this.game.world.sendToBack(btn);
	
	// Input anschalten und Hand-Cursor
	btn.inputEnabled    = true;
	btn.input.useHandCursor = true;
		
	// Klick-Event registrieren
	btn.events.onInputDown.add(async () => {
			// einmal Input sperren damit nicht ständig gesprungen wird
			callback.onClick(btn, this.game);

			// zu deinem RenJS-Label springen

			this.game.resolveAction();
			}, this);
		return btn;
    }
    
    removeComponent(element){
    if (element) {
      // 1) Alle Input-Events abräumen
      element.events.onInputDown.removeAll();
      // 2) Input deaktivieren (sicher ist sicher)
      element.inputEnabled = false;
      // 3) Aus der Gruppe (sofern einsortiert) entfernen
      if (element.parent && element.parent.removeChild) {
        element.parent.removeChild(element);
      }
      // 4) Phaser-Objekt zerstören
      element.destroy();
      // 5) Referenz nullen, damit nichts hängen bleibt
      element = null;
    }
  }
    
    }

class STN extends de.faehub.engine {
  static ADDPLUGIN = [];
	
	#gameClazz;
	#game;
	#plugIn;
	#domElement;
	#handle;
	#lang = 'en';
	
	  	  constructor (domElement)
	  	  { 
	  	  	  console.debug("It is build");
	  	  		const defi = "Dieses Maschine sehr einfach und bietet die Möglichkeit, Orte und Wegentscheidungen zu bauen."
  	  		+ " Gegenstände und  ";
  	  		super("stn_e",0.01, defi);
  	  		
  	  		this.#domElement = domElement;
  	  		
  	  	  }
	
  	  	  run()
  	  	  {

  	  	  	console.debug(this.#handle.storyElement);
	  	  	  console.debug("It is running");
  	  	  	  
  	  	  	  
  	  	  	  const RenJSConfig =  {
  'name': 'Quickstart',
  'w': 800,
  'h': 600,
  'renderer': Phaser.AUTO, // become renderer
  'scaleMode': Phaser.ScaleManager.SHOW_ALL,
  'parent':this.#domElement,
  'loadingScreen': {
    'background': 'assets/gui/loaderloaderbackground.png',
    'loadingBar': {
      'asset': 'assets/gui/loaderloading-bar.png',
      'position': {
        'x': 109,
        'y': 458
      },
      'size': {
        'w': 578,
        'h': 82
      }
    }
  },
  'fonts': 'assets/gui/fonts.css',
  'guiConfig': 'config_renjs/GUI.yaml',
  storyConfig: 'config_renjs/Config.yaml',
  storySetup: 'config_renjs/Setup.yaml',
  'storyText': [
    'config_renjs/Story.yaml'
  ],
  'logChoices': true/* ,
  i18n: {
    background: 'assets/gui/quickstartbg.png',
    langs: {
      "de":{
        'asset': 'assets/gui/i18n/de.png',
        'position': {
          'x': 450,
          'y': 458
        },
        'size': {
          'w': 163,
          'h': 83
        }
      },
      "en": {
        'asset': 'assets/gui/i18n/en.png',
        'position': {
          'x': 200,
          'y': 458
        },
        'size': {
          'w': 163,
          'h': 83
        }
      }
      } 
  } */
}

/*
,
  i18n: {
    background: 'assets/gui/quickstartbg.png',
    langs: {
      "de":{
        'asset': 'assets/gui/i18n/de.png',
        'position': {
          'x': 450,
          'y': 458
        },
        'size': {
          'w': 163,
          'h': 83
        }
      },
      "en": {
        'asset': 'assets/gui/i18n/en.png',
        'position': {
          'x': 200,
          'y': 458
        },
        'size': {
          'w': 163,
          'h': 83
        }
      }
      }
  }
*/
  	  	  	const plugins = this.constructor.ADDPLUGIN;
			const pluginName = 'FaeHub';
  	  	  	const RenJSGame = new RenJS.game(RenJSConfig)
  	  	  	  RenJSGame.addPlugin(pluginName,STN_game_environment);
  	  	  	  
  	  	  	  Object.entries(plugins).forEach(([key, value]) => RenJSGame.addPlugin(key,value));  	  	  	  
  	  	  	  
  	  	  	  
  	  	  	  
  	  	  	  RenJSGame.launch();
  	  	  	  RenJSGame.pluginsRJS[ pluginName ].handle = this.#handle;
  	  	  	  this.#plugIn = RenJSGame.pluginsRJS[ pluginName ];
  	  	  	  this.#game = RenJSGame
  	  	  	  
			  
  	  	  	  
  	  	  }
  	  	  
  	  	  set data_handle(handle){this.#handle = handle;}
  	  	  
  	  	  get game(){return this.#game;}
  	  	  get plugIn(){return this.#plugIn;}
  	  	  
}
    


//var game = new GameControl();

function test(){
	game.control_function();

    setTimeout(test, game.interval_seconds);
}




/*
*	Effekt-Parser fuer Kartenbefehle (Combo_Cards) — de.faehub.effects
*
*	Grammatik (destilliert aus den echten Karten in der DB):
*	  Eintrag      := [scope "."] ziel ":" ausdruck
*	  scope        := "self" | "target"            (Default: target — effect[] trifft den Gegner)
*	  ziel         := Name, darf '-' und '.' tragen (lost-eye, attr.kochen)
*	  ausdruck     := Zahlausdruck | String-Argument (spawn:startCharacter)
*	                  Die Weiche entscheidet das ZIEL: kind "action" -> String,
*	                  sonst Zahlausdruck (nackte Woerter = Konstanten aus ctx).
*	  Zahlausdruck := Term { ("+"|"-") Term }        z.B. "-2w+o", "stamina-30"
*	  Term         := [Koeffizient] [Symbol]         Symbol = Bezeichner [A-Za-z_][A-Za-z0-9_]*
*	                  w=Waffenschaden, o=Overkill; alles andere wird Token-genau
*	                  im ctx nachgeschlagen (Konstanten/Attribute), unbekannt = 0.
*	  roll         := "NdM" | "dM" | Zahlausdruck    z.B. "1d10", "d20", "w+o"
*
*	DETERMINISTISCH: saemtliche Zufalls- und Kontextwerte kommen von aussen
*	(ctx.w, ctx.o, ctx.rand) — der Absender wuerfelt genau einmal, verteilt
*	werden nur KONKRETE Ergebnisse. So rechnet jeder Client identisch, und
*	der Spielleiter liefert spaeter nur Entropie + Freigabe (resolve-Takt).
*
*	VERTEIL-REGEL (STW): Aenderungsbefehle gehen global ueber das to_do_log
*	(command "effect"), jeder Client wendet sie auf seine lokale Kopie an,
*	aber NUR der aktive Charakter speichert (sync + save_all). Sicherheit
*	ist in dieser Version bewusst kleingeschrieben.
*
*	AKTIONSLISTE: haendisch erweiterbar via register(name, def) — siehe
*	Registry am Dateiende. Unbekannte Ziele crashen nie: Zahl in (0,1]
*	wird als Chance interpretiert; ein Treffer verewigt sich als ATTRIBUT
*	(gleichnamiges Attribute-Element, bar->prefix-Bruecke), sonst als Mark.
*	Alles andere geloggt und uebersprungen. Suchwort "Effekt:".
*/

(function (root) {
	"use strict";

	/* ------------------------------------------------ Parsen */

	// zerlegt einen Zahlausdruck in Terme: "-2w+o" -> [{sign:-1,coef:2,sym:"w"},{sign:1,coef:1,sym:"o"}]
	// Symbole sind volle Bezeichner ("stamina-30" -> sym "stamina"), Token-genau:
	// "Erstes_Wort" ist EIN Symbol und matcht nie eine Konstante "Erstes".
	function parseTerms(src)
	{
		const raw = src.replace(/\s+/g, "");
		if (raw === "") return null;
		const parts = raw.match(/[+-]?[^+-]+/g);
		if (!parts) return null;

		const terms = [];
		for (const part of parts) {
			const m = part.match(/^([+-]?)(\d*\.?\d*)([A-Za-z_][A-Za-z0-9_]*)?$/);
			if (!m || (m[2] === "" && !m[3])) return null;   // kein Zahlausdruck
			terms.push({
				sign: m[1] === "-" ? -1 : 1,
				coef: m[2] === "" ? 1 : parseFloat(m[2]),
				sym:  m[3] || null
			});
		}
		return terms;
	}

	/* wertet Terme mit Kontext aus; unbekannte Symbole zaehlen 0 — das ist
	   FEATURE, nicht Fehler (STW 15.07.): Formeln duerfen Attribute nennen,
	   die es noch nicht gibt, und wachsen spaeter hinein. Gemeldet wird
	   einmal pro Symbol, nicht pro Auswertung (Kahn rechnet jede Runde). */
	const gemeldeteSymbole = new Set();
	function evalTerms(terms, ctx)
	{
		let sum = 0;
		for (const t of terms) {
			let factor = 1;
			if (t.sym !== null) {
				if (ctx && typeof ctx[t.sym] === "number") factor = ctx[t.sym];
				else {
					if (!gemeldeteSymbole.has(t.sym)) {
						gemeldeteSymbole.add(t.sym);
						console.info("Effekt: unbekanntes Symbol '" + t.sym + "' — Default 0 (einmalige Meldung)");
					}
					factor = 0;
				}
			}
			sum += t.sign * t.coef * factor;
		}
		return sum;
	}

	// "[scope.]ziel:ausdruck" -> {raw, scope, ziel, kind:"expr"|"arg", terms|arg}
	// Die expr/arg-Weiche entscheidet das ZIEL (Registry), nicht die Form der
	// rechten Seite: seit Symbole volle Bezeichner sind, parst jedes nackte
	// Wort als Ausdruck — Textanweisungen an action-Ziele blieben sonst nicht
	// Text, sondern wuerden zu 0 verrechnet.
	function parseEntry(raw)
	{
		const cut = raw.indexOf(":");
		if (cut < 1) return null;

		let ziel = raw.slice(0, cut).trim();
		const rhs = raw.slice(cut + 1).trim();

		let scope = "target";
		if (ziel.startsWith("self."))   { scope = "self";   ziel = ziel.slice(5); }
		if (ziel.startsWith("target.")) { scope = "target"; ziel = ziel.slice(7); }

		const def = lookup(ziel);
		if (def && def.kind === "action") return { raw, scope, ziel, kind: "arg", arg: rhs };

		const terms = parseTerms(rhs);
		if (terms) return { raw, scope, ziel, kind: "expr", terms };
		return { raw, scope, ziel, kind: "arg", arg: rhs };
	}

	// roll-Feld: "1d10" / "d20" -> Wuerfel, sonst Zahlausdruck ("w+o"), leer -> null
	function parseRoll(raw)
	{
		if (!raw || raw.trim() === "") return null;
		const m = raw.trim().match(/^(\d*)[dD](\d+)$/);
		if (m) return { kind: "dice", n: m[1] === "" ? 1 : parseInt(m[1], 10), sides: parseInt(m[2], 10) };
		const terms = parseTerms(raw);
		if (terms) return { kind: "expr", terms };
		console.info("Effekt: roll '" + raw + "' unlesbar");
		return null;
	}

	// wuerfelt einen geparsten roll aus (Entropie kommt aus ctx.rand)
	function rollValue(roll, ctx)
	{
		if (!roll) return 0;
		if (roll.kind === "expr") return evalTerms(roll.terms, ctx);
		let sum = 0;
		for (let i = 0; i < roll.n; i++) sum += 1 + Math.floor(ctx.rand() * roll.sides);
		return sum;
	}

	/* ------------------------------------------------ Aufloesen (wuerfeln -> konkret) */

	/*
	*	Aus Effekt-Strings werden KONKRETE, verteilbare Wirkungen.
	*	ctx: { w: Waffenschaden, o: Overkill, rand: () => [0,1) }
	*	Rueckgabe: { wirkungen: [{scope, ziel, kind, value|arg}], protokoll: [String] }
	*	Chancen sind hier bereits gewuerfelt — Fehlschlaege erscheinen nur im Protokoll.
	*/
	function resolveEntries(rawList, ctx)
	{
		ctx = Object.assign({ w: 0, o: 0, rand: Math.random }, ctx);
		const wirkungen = [], protokoll = [];

		for (const raw of (rawList || [])) {
			const entry = parseEntry(raw);
			if (!entry) { protokoll.push("unlesbar: " + raw); console.info("Effekt: unlesbar —", raw); continue; }

			const def = lookup(entry.ziel);

			if (entry.kind === "arg") {
				if (def && def.kind === "action") {
					wirkungen.push({ scope: entry.scope, ziel: entry.ziel, kind: "action", arg: entry.arg });
					protokoll.push(entry.ziel + " " + entry.arg);
				}
				else { protokoll.push("unbekannte Aktion: " + raw); console.info("Effekt: unbekannte Aktion —", raw); }
				continue;
			}

			const value = evalTerms(entry.terms, ctx);

			if (def && def.kind === "delta") {
				wirkungen.push({ scope: entry.scope, ziel: entry.ziel, kind: "delta", value });
				protokoll.push(entry.ziel + (value >= 0 ? " +" : " ") + value);
			}
			else if ((def && def.kind === "chance") || (!def && value > 0 && value <= 1)) {
				// Chance-Mark: Zahl in (0,1] auf unregistriertem Ziel gilt als Wahrscheinlichkeit
				const hit = ctx.rand() < value;
				protokoll.push(entry.ziel + " (" + Math.round(value * 100) + "%): " + (hit ? "TRIFFT" : "verfehlt"));
				if (hit) wirkungen.push({ scope: entry.scope, ziel: entry.ziel, kind: "mark" });
			}
			else { protokoll.push("unbekannter Effekt: " + raw); console.info("Effekt: unbekannt, uebersprungen —", raw); }
		}

		return { wirkungen, protokoll };
	}

	/* ------------------------------------------------ Anwenden (lokal, pro Client) */

	/*
	*	Wendet konkrete Wirkungen auf einen Charakter an (lokale Kopie!).
	*	Speichern ist Sache des Aufrufers — und zwar nur beim aktiven
	*	Charakter (STW-Regel). env: { handle } — Rueckgabe: Protokoll.
	*/
	function applyResolved(character, wirkungen, env)
	{
		const protokoll = [];
		for (const w of (wirkungen || [])) {
			const def = lookup(w.ziel);
			if (w.kind === "mark") {
				/* VEREWIGEN ALS ATTRIBUT (STW-Fahrplan): Kampf-Folgen wie
				   bleeding/confusion existieren als Attribute-Elemente mit
				   EXAKT dem Effekt-Namen — bar->prefix-Bruecke hier. Gibt es
				   kein solches Element, bleibt der alte Mark-Weg. */
				if (!applyAttribute(character, w.ziel, protokoll))
					applyMark(character, w.ziel, protokoll);
				continue;
			}
			if (!def || !def.apply) { protokoll.push("kein Anwender fuer: " + w.ziel); console.info("Effekt: kein Anwender —", w.ziel); continue; }
			try { def.apply(character, w, env, protokoll); }
			catch (err) { protokoll.push("Fehler bei " + w.ziel + ": " + err.message); console.warn("Effekt:", w.ziel, err); }
		}
		return protokoll;
	}

	/*
	*	Verewigt eine Kampf-Folge als Attribut am Charakter (id-only: sync
	*	persistiert {id}, Werte/data kommen mit der Attribut-Stufen-Runde).
	*	Existenz-Check MUSS ueber givesClassByID laufen: Character.add()
	*	verschluckt unaufloesbare IDs still (add(null) matcht kein instanceof).
	*	#attributes ist ein Set auf dem Katalog-Element -> doppeltes bleeding
	*	bleibt EIN Eintrag. false = kein Attribut-Element dieses Namens geladen.
	*/
	function applyAttribute(character, name, protokoll)
	{
		const id = "Attribute." + name;
		const attr = (character.handle && character.handle.givesClassByID)
			? character.handle.givesClassByID(id) : null;
		if (!attr) return false;
		character.add(attr);
		protokoll.push("Attribut: " + name);
		return true;
	}

	function applyMark(character, name, protokoll)
	{
		const eintrag = [{ "id": "mark." + name }];
		const list = character.jsonToList ? character.jsonToList(eintrag).filter(Boolean) : [];
		if (list.length > 0) { character.add(list); protokoll.push("Mark: " + name); }
		else {
			// Mark-Element (noch) nicht im Handle: nur ins Modell, sync haelt es
			const model = character.element_model;
			model.marks = model.marks || [];
			if (!model.marks.some((m) => m.id === "mark." + name)) model.marks.push({ "id": "mark." + name });
			protokoll.push("Mark (nur Modell): " + name);
		}
	}

	/* ------------------------------------------------ Verteilen (global via to_do_log) */

	/*
	*	Schickt konkrete Wirkungen an einen Ziel-Charakter — alle Clients
	*	wenden an, nur der aktive speichert (Empfaenger-Logik in stn_e.js).
	*/
	function sendEffects(targetName, wirkungen, von)
	{
		if (!root.de || !root.de.faehub || !root.de.faehub.poller) { console.warn("Effekt: kein Poller — nichts verteilt"); return null; }
		if (!wirkungen || wirkungen.length === 0) return null;
		return root.de.faehub.poller.sendMessage({
			"ID_Name": targetName, "ID_From": von || "system",
			"command": "effect", "param": JSON.stringify(wirkungen)
		});
	}

	/* ------------------------------------------------ Aktionsliste (haendisch erweitern!) */

	const actions = {};       // exakter Name -> def
	const patterns = [];      // {prefix, def} -> attr.* und Verwandte

	function register(name, def)
	{
		if (name.endsWith(".")) patterns.push({ prefix: name, def });
		else actions[name] = def;
	}

	function lookup(ziel)
	{
		if (actions[ziel]) return actions[ziel];
		const p = patterns.find((x) => ziel.startsWith(x.prefix));
		return p ? p.def : null;
	}

	/*
	*	Bekannte Ziele. kind: "delta" (Zahl mit w/o), "chance" (Wahrscheinlichkeit
	*	-> Mark), "action" (String-Argument). apply(character, wirkung, env, protokoll).
	*	Neue Effekte: einfach register()-Zeile ergaenzen — Karten mit noch
	*	unregistrierten Zielen laufen durch und loggen nur.
	*/

	register("hp", { kind: "delta", apply(c, w, env, prot) {
		const stats = c.element_model.stats = c.element_model.stats || {};
		stats.health = (stats.health || 0) + w.value;
		prot.push("hp " + (w.value >= 0 ? "+" : "") + w.value + " -> " + stats.health);
	}});

	register("stamina", { kind: "delta", apply(c, w, env, prot) {
		const stats = c.element_model.stats = c.element_model.stats || {};
		stats.stamina = (stats.stamina || 0) + w.value;
		prot.push("stamina " + (w.value >= 0 ? "+" : "") + w.value + " -> " + stats.stamina);
	}});

	register("skrilla", { kind: "delta", apply(c, w, env, prot) {
		c.skrilla += w.value;                                  // Runtime-Spiegel
		const stats = c.element_model.stats = c.element_model.stats || {};
		stats.skrilla = c.skrilla;
		prot.push("skrilla " + (w.value >= 0 ? "+" : "") + w.value + " -> " + c.skrilla);
	}});

	/* Stubs — ehrlich benannt, damit Karten schon geschrieben werden koennen */
	register("attr.", { kind: "delta", apply(c, w, env, prot) {
		prot.push(w.ziel + ": wartet auf die Attribut-Stufen-Runde (skill-by-use)");
	}});
	register("spawn", { kind: "action", apply(c, w, env, prot) {
		prot.push("spawn laeuft ueber die Admin-Karte (route_spawn), hier nur notiert: " + w.arg);
	}});

	/* ------------------------------------------------ Export */

	const api = { parseEntry, parseTerms, evalTerms, parseRoll, rollValue,
		resolveEntries, applyResolved, applyAttribute, sendEffects, register, lookup };

	if (typeof module !== "undefined" && module.exports) module.exports = api;   // node (Tests)
	if (root) {
		root.de = root.de || {};
		root.de.faehub = root.de.faehub || {};
		root.de.faehub.effects = api;
	}
})(typeof window !== "undefined" ? window : globalThis);

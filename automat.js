/*
*	Der Automat — Takt-Moderator, abstrakte Maschine (STW-Design) — de.faehub.automat
*
*	Fortschreibung des Tokenizer-Gesetzes: REGISTRY = KOENNEN, SKRIPT =
*	ABLAUF. Der Code registriert benannte Ops, ein JSON-Skript legt nur
*	fest, was in welcher Reihenfolge am Takt passiert — neuer Ablauf =
*	JSON umsortieren, kein Code.
*
*	Skript-Grammatik (JSON-Array, auch als String):
*	  [{ "do": "steps" }, { "do": "kahn", "on": "confusion >= 1" }]
*	  do   := Name einer registrierten Op (Pflicht)
*	  on   := Bedingung "name op zahl" — IDENTISCHE Grammatik wie
*	          Attribute.hookDue (ops >= <= > < = == !=, LEER = immer,
*	          Muell = warn + nie) — ein Bedingungs-Dialekt im System
*	  args := beliebiges JSON, wird der Op unveraendert gereicht
*
*	Op-Signatur: fn(character, args, env) -> Protokollzeile(n) oder nichts,
*	auch als Promise — tick() awaited jede Op, damit Ops WARTEN koennen
*	(Karten-Freigabe, Setzzeit). env ist die Naht zur Aussenwelt:
*	{ lookup, game, stop, ... } — lookup beantwortet die on-Bedingungen
*	(spaeter attributeValue), game traegt kuenftige fx-Ops (AttackEffect-
*	Muster: screenEffects.FLASHIMAGE), stop() wird zwischen den Schritten
*	gefragt und beendet das Skript vorzeitig (Abpfiff).
*
*	Toleranz mit Stimme: unbekannte Op / kaputter Schritt / werfende Op →
*	console.warn + weiter, ein Fehler toetet nie den Takt. Unlesbares
*	Skript → warnen + DEFAULT_SCRIPT fahren. Rueckgabe von tick():
*	Protokoll-Array wie bei kahn.compute — die Takt-Uebersicht als
*	Abfallprodukt (explain rechnet nichts, tabelliert nur).
*	Suchwort "Automat:".
*/

(function (root) {
	"use strict";

	/* ------------------------------------------------ Registry */

	const registry = {};

	/*
	*	Op anmelden. Ueberschreiben ist erlaubt (Entwicklung/Hot-Reload),
	*	aber nie still. Kaputte Anmeldung wird verworfen.
	*/
	function register(name, fn)
	{
		if (typeof name !== "string" || name.trim() === "" || typeof fn !== "function") {
			console.warn("Automat: register verworfen — brauche (name, funktion), bekam", name, typeof fn);
			return false;
		}
		if (registry[name]) console.warn("Automat: Op '" + name + "' wird ueberschrieben");
		registry[name] = fn;
		return true;
	}

	function has(name) { return typeof registry[name] === "function"; }

	/* ------------------------------------------------ Skript */

	/*
	*	Der vereinbarte Standard-Ablauf: erst ticken (abgelaufene
	*	Attribute verschwinden), dann rechnen, dann urteilen. Die Ops
	*	dazu werden nachgeruestet — bis dahin meldet tick() sie als
	*	unbekannt (sichtbar, nicht still).
	*/
	const DEFAULT_SCRIPT = [{ do: "steps" }, { do: "kahn" }, { do: "hooks" }];

	/*
	*	Skript einlesen: Array oder JSON-String. Kaputte Schritte fallen
	*	einzeln raus (warn), der Rest laeuft — ein Tippfehler in Zeile 3
	*	darf Zeile 1+2 nicht verhindern. Ganz Unlesbares → null.
	*/
	function parseScript(raw)
	{
		let arr = raw;
		if (typeof raw === "string") {
			try { arr = JSON.parse(raw); }
			catch (e) { console.warn("Automat: Skript unlesbar —", e.message); return null; }
		}
		if (!Array.isArray(arr)) {
			console.warn("Automat: Skript ist kein Array —", arr);
			return null;
		}
		const steps = [];
		arr.forEach((step, i) => {
			if (!step || typeof step !== "object" || typeof step.do !== "string" || step.do.trim() === "") {
				console.warn("Automat: Schritt " + i + " ohne 'do' — uebersprungen:", JSON.stringify(step));
				return;
			}
			steps.push(step);
		});
		return steps;
	}

	/*
	*	Bedingung "name op zahl" gegen lookup(name) — Grammatik identisch
	*	zu Attribute.hookDue (stn_e.js), bewusst als reine Funktion
	*	dupliziert, damit der Automat standalone (Node-testbar) bleibt.
	*/
	function due(cond, lookup)
	{
		const c = String(cond ?? "").trim();
		if (c === "") return true;
		const m = c.match(/^([A-Za-z_][\w.-]*)\s*(>=|<=|==|!=|=|>|<)\s*(-?\d+(?:\.\d+)?)$/);
		if (!m) { console.warn("Automat: Bedingung unlesbar —", c); return false; }
		const left  = lookup ? Number(lookup(m[1])) : 0;
		const right = parseFloat(m[3]);
		switch (m[2]) {
		case ">=": return left >= right;
		case "<=": return left <= right;
		case ">":  return left >  right;
		case "<":  return left <  right;
		case "!=": return left != right;
		default:   return left == right;   // "=" und "=="
		}
	}

	/* ------------------------------------------------ Laufen */

	/*
	*	EIN Takt: Skript der Reihe nach, jede Op bekommt (character,
	*	args, env) und wird awaited (Ops duerfen warten). Kein Skript →
	*	DEFAULT_SCRIPT, unlesbares Skript → warn + DEFAULT_SCRIPT.
	*	env.stop() zwischen den Schritten = vorzeitiges Ende (Abpfiff).
	*	Rueckgabe: Promise auf das Protokoll (nur was geschah).
	*/
	async function tick(character, script, env)
	{
		let steps = (script == null) ? DEFAULT_SCRIPT : parseScript(script);
		if (steps === null) {
			console.warn("Automat: fahre DEFAULT_SCRIPT");
			steps = DEFAULT_SCRIPT;
		}

		const protokoll = [];
		for (const step of steps) {
			if (env && typeof env.stop === "function" && env.stop()) {
				console.info("Automat: gestoppt — Skript endet vor '" + step.do + "'");
				break;
			}
			if (!has(step.do)) { console.warn("Automat: unbekannte Op '" + step.do + "' — uebersprungen"); continue; }
			if (!due(step.on, env && env.lookup)) continue;
			try {
				const out = await registry[step.do](character, step.args, env);
				if (Array.isArray(out)) protokoll.push(...out.map(String));
				else if (out !== undefined && out !== null) protokoll.push(String(out));
			}
			catch (e) { console.warn("Automat: Op '" + step.do + "' wirft — Takt laeuft weiter:", e.message); }
		}
		return protokoll;
	}

	/*
	*	Die Ablauf-Uebersicht: rechnet nichts, tabelliert nur.
	*	[{ reihenfolge, op, bedingung, registriert, args }]
	*/
	function explain(script)
	{
		const steps = (script == null) ? DEFAULT_SCRIPT : (parseScript(script) ?? DEFAULT_SCRIPT);
		return steps.map((step, i) => ({
			reihenfolge: i + 1,
			op:          step.do,
			bedingung:   String(step.on ?? "").trim(),
			registriert: has(step.do),
			args:        step.args ?? null
		}));
	}

	/* ------------------------------------------------ Haus-Ops */

	/* "log" — Spurstein fuer die Skript-Ueberarbeitung: sagt im Takt,
	   dass er dran war. {"do":"log","args":{"text":"..."}} */
	register("log", function (character, args) {
		const text = String((args && args.text) ?? "");
		console.info("Automat: log —", text);
		return "log: " + text;
	});

	/* ------------------------------------------------ Export */

	const api = { register, has, parseScript, due, tick, explain, DEFAULT_SCRIPT };

	if (typeof module !== "undefined" && module.exports) module.exports = api;   // node (Tests)
	if (root) {
		root.de = root.de || {};
		root.de.faehub = root.de.faehub || {};
		root.de.faehub.automat = api;
	}
})(typeof window !== "undefined" ? window : globalThis);

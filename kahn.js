/*
*	Der Kahn — Formel-Rechner fuer Attribut-rules (STW-Design) — de.faehub.kahn
*
*	Zwei Listen (STW): die WERTLISTE (Name -> Zahl, flach) und die
*	FORMELLISTE (aus den rules der getragenen Katalog-Attribute). Die
*	zweite wird von Kahn sortiert — dem Algorithmus, topologisch nach
*	Abhaengigkeiten — und in dieser Reihenfolge gerechnet.
*
*	rules-Grammatik (am Katalog-Attribut, ;-getrennt fuer mehrere):
*	  "max:10+0.5physical;min:0"
*	  ziel     := Slot (value|min|max) — behavior/steps/on gehoeren dem
*	              Automaten bzw. den Hooks und werden hier uebersprungen
*	  ausdruck := Zahlausdruck wie im effect_parser (parseTerms); nackter
*	              Name = value-Slot des Attributs, sonst stats, sonst 0
*
*	Die Wertliste IST das ctx von evalTerms — kein Adapter. Ergebnisse
*	gehen per fieldWrite in den Slot am Charakter-Eintrag (nur bei
*	Aenderung) und, bei value-Zielen, zurueck in die Wertliste, damit
*	Folgeformeln sie sehen. Zyklen werden namentlich gemeldet und
*	uebersprungen — nie still. Speichern ist Sache des Aufrufers
*	(nur der Aktive, STW-Regel). Suchwort "Kahn:".
*
*	explain(character) rechnet nichts, sondern tabelliert Wertliste und
*	sortierte Formelliste — die Formel-Uebersicht als Abfallprodukt.
*/

(function (root) {
	"use strict";

	const E = (typeof module !== "undefined" && module.exports)
		? require("./effect_parser.js")
		: (root.de && root.de.faehub && root.de.faehub.effects);
	if (!E) { console.warn("Kahn: effect_parser fehlt — kein Rechner"); return; }

	/* Ziele, die KEINE Formeln sind: behavior gehoert dem Automaten,
	   on den Hooks, steps dem Takt (eine steps-Formel wuerde den
	   Countdown bei jedem Rechnen zuruecksetzen). Kommentarlos. */
	const KEINE_FORMEL = ["behavior", "on", "steps"];
	const SLOTS = ["value", "min", "max"];

	/* ------------------------------------------------ Wertliste */

	/*
	*	Flaches Name->Zahl-Objekt: stats zuerst, Attribut-values darueber
	*	(Kollision: Attribut gewinnt, mit Warnung). Attribut-Name wie
	*	ueberall: letztes Punkt-Segment.
	*/
	function collectValues(character)
	{
		const values = {};
		const stats = (character.element_model && character.element_model.stats) || {};
		for (const key of Object.keys(stats))
			if (typeof stats[key] === "number") values[key] = stats[key];

		for (const attr of (character.attributes || [])) {
			const name = String(attr.name ?? attr.DocumentID ?? "").split(".").pop();
			if (!name) continue;
			if (name in values) console.warn("Kahn: '" + name + "' ist Attribut UND stat — Attribut gewinnt");
			const v = parseFloat(attr.fieldRead(character.attributeField(attr), "value"));
			values[name] = Number.isNaN(v) ? 0 : v;
		}
		return values;
	}

	/* ------------------------------------------------ Formelliste */

	/*
	*	Aus den rules aller getragenen Attribute:
	*	[{ name, slot, attr, raw, terms, deps }] — deps = Symbole der Terme.
	*/
	function collectFormulas(character)
	{
		const formulas = [];
		for (const attr of (character.attributes || [])) {
			const name = String(attr.name ?? attr.DocumentID ?? "").split(".").pop();
			const rules = String((attr.element_model && attr.element_model.rules) ?? "");
			for (const part of rules.split(";")) {
				const raw = part.trim();
				if (raw === "") continue;
				const cut = raw.indexOf(":");
				if (cut < 1) { console.warn("Kahn: rule ohne ziel:ausdruck —", name, raw); continue; }
				const slot = raw.slice(0, cut).trim();
				if (KEINE_FORMEL.includes(slot)) continue;
				if (!SLOTS.includes(slot)) { console.warn("Kahn: unbekanntes Formel-Ziel '" + slot + "' —", name, raw); continue; }
				const terms = E.parseTerms(raw.slice(cut + 1));
				if (!terms) { console.warn("Kahn: Ausdruck unlesbar —", name, raw); continue; }
				const deps = terms.filter((t) => t.sym !== null).map((t) => t.sym);
				formulas.push({ name, slot, attr, raw, terms, deps });
			}
		}
		return formulas;
	}

	/*
	*	Kahn (der Algorithmus): topologisch nach Abhaengigkeiten. Eine
	*	Kante existiert nur, wenn ein dep selbst Formel-Ziel ist (ein
	*	value, den eine andere Formel berechnet) — externe Symbole kommen
	*	fertig aus der Wertliste. Rueckgabe { sorted, cycle }; der Zyklus
	*	wird namentlich gemeldet und NICHT gerechnet.
	*/
	function sortFormulas(formulas)
	{
		const computesValueOf = new Set(formulas.filter((f) => f.slot === "value").map((f) => f.name));
		const indegree = new Map(), waitingOn = new Map();

		formulas.forEach((f, i) => { indegree.set(i, 0); });
		formulas.forEach((f, i) => {
			for (const dep of f.deps) {
				if (!computesValueOf.has(dep)) continue;
				formulas.forEach((g, j) => {
					if (g.slot === "value" && g.name === dep) {
						indegree.set(i, indegree.get(i) + 1);
						if (!waitingOn.has(j)) waitingOn.set(j, []);
						waitingOn.get(j).push(i);
					}
				});
			}
		});

		const queue = [...indegree.keys()].filter((i) => indegree.get(i) === 0);
		const sorted = [];
		while (queue.length > 0) {
			const i = queue.shift();
			sorted.push(formulas[i]);
			for (const j of (waitingOn.get(i) || [])) {
				indegree.set(j, indegree.get(j) - 1);
				if (indegree.get(j) === 0) queue.push(j);
			}
		}

		const cycle = formulas.filter((f, i) => indegree.get(i) > 0);
		if (cycle.length > 0)
			console.warn("Kahn: Formel-Zyklus, uebersprungen —", cycle.map((f) => f.name + " (" + f.raw + ")").join(" | "));
		return { sorted, cycle };
	}

	/* ------------------------------------------------ Rechnen */

	/*
	*	Rechnet alle Formeln in Kahn-Reihenfolge und schreibt Ergebnisse
	*	in die Slots am Charakter (element_model.attributes, fehlende
	*	Eintraege werden angelegt — sync haelt sie). Nur Aenderungen
	*	werden geschrieben und protokolliert. Rueckgabe: Protokoll.
	*/
	function compute(character)
	{
		const protokoll = [];
		const values = collectValues(character);
		const { sorted } = sortFormulas(collectFormulas(character));

		for (const f of sorted) {
			const val = E.evalTerms(f.terms, values);
			if (f.slot === "value") values[f.name] = val;   // Folgeformeln sehen es

			const model = character.element_model;
			model.attributes = model.attributes || [];
			let entry = model.attributes.find((e) => e && e.id === f.attr.DocumentID);
			if (!entry) { entry = { id: f.attr.DocumentID, data: "" }; model.attributes.push(entry); }

			const old = f.attr.fieldRead(entry.data, f.slot);
			if (old === String(val)) continue;
			entry.data = f.attr.fieldWrite(entry.data, f.slot + ":" + val);
			protokoll.push(f.name + "." + f.slot + " = " + val + "  (" + f.raw + ")");
		}
		return protokoll;
	}

	/*
	*	Die Formel-Uebersicht: rechnet nichts, tabelliert nur.
	*	{ werte: {name: zahl}, formeln: [{reihenfolge, name, slot, formel, deps, wert}] }
	*/
	function explain(character)
	{
		const werte = collectValues(character);
		const { sorted, cycle } = sortFormulas(collectFormulas(character));
		const ctx = Object.assign({}, werte);
		const formeln = sorted.map((f, i) => {
			const wert = E.evalTerms(f.terms, ctx);
			if (f.slot === "value") ctx[f.name] = wert;
			return { reihenfolge: i + 1, name: f.name, slot: f.slot, formel: f.raw, deps: f.deps, wert };
		});
		cycle.forEach((f) => formeln.push({ reihenfolge: null, name: f.name, slot: f.slot, formel: f.raw, deps: f.deps, wert: null }));
		return { werte, formeln };
	}

	/* ------------------------------------------------ Export */

	const api = { collectValues, collectFormulas, sortFormulas, compute, explain };

	if (typeof module !== "undefined" && module.exports) module.exports = api;   // node (Tests)
	if (root) {
		root.de = root.de || {};
		root.de.faehub = root.de.faehub || {};
		root.de.faehub.kahn = api;
	}
})(typeof window !== "undefined" ? window : globalThis);

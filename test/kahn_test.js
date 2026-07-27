/*
*	Scratch-Checks fuer den Kahn (kahn.js) — kahn.js ist echtes Modul,
*	Attribute-Klasse echt aus stn_e.js extrahiert (Muster hooks_check.js).
*	Laeuft standalone: node script/kahn_test.js
*/
"use strict";
const fs = require("fs");
const K = require("../kahn.js");
const SRC = fs.readFileSync(require("path").join(__dirname, "..", "stn_e.js"), "utf8");

let ok = 0, fail = 0;
function check(name, got, want) {
	const g = JSON.stringify(got), w = JSON.stringify(want);
	if (g === w) { ok++; }
	else { fail++; console.error("FEHLT: " + name + "\n  soll: " + w + "\n  ist:  " + g); }
}
function slice(from, to) {
	const a = SRC.indexOf(from); const b = SRC.indexOf(to, a);
	if (a < 0 || b < 0) { console.error("Anker fehlt:", from.slice(0, 40)); process.exit(1); }
	return SRC.slice(a, b);
}

/* ---------- echte Attribute-Klasse ---------- */
const ELEMENT = { FILLEDDATA: 2 };
class StoryElement { constructor(json) { this.name = json && json.name; this.DocumentID = json && json.id; } static push() {} }
const de = { faehub: { library: { extractIds: () => [] } } };
const Attribute = eval("(" + slice("class Attribute extends StoryElement", "StoryElement.push('attribute', Attribute);") + ")");

function machAttr(name, rules) {
	const a = new Attribute({ id: "Attribute." + name, name }, {}, ELEMENT.FILLEDDATA);
	a.element_model = { rules: rules ?? "" };
	return a;
}

/* Charakter-Stub: nur die oeffentliche Flaeche, die der Kahn anfasst */
function machChar(attrs, entries, stats) {
	return {
		attributes: attrs,
		element_model: { stats: stats ?? {}, attributes: entries ?? [] },
		attributeField(attr) {
			const e = (this.element_model.attributes ?? []).find((x) => x && x.id === attr.DocumentID);
			return (e && e.data) ? String(e.data) : "";
		}
	};
}

/* ---------- Wertliste ---------- */
const gespuer  = machAttr("gespuer", "max:10+0.5physical");
const physical = machAttr("physical", "");
let c = machChar([gespuer, physical],
	[{ id: "Attribute.gespuer", data: "7;0;20;" }, { id: "Attribute.physical", data: "4;;;" }],
	{ stamina: 70, health: 100 });

check("Wertliste: stats + values", K.collectValues(c), { stamina: 70, health: 100, gespuer: 7, physical: 4 });
check("Wertliste: leerer value = 0", K.collectValues(machChar([machAttr("leer", "")], [])), { leer: 0 });
const kollision = machChar([machAttr("stamina", "")], [{ id: "Attribute.stamina", data: "5;;;" }], { stamina: 70 });
check("Kollision: Attribut gewinnt (warnt)", K.collectValues(kollision), { stamina: 5 });

/* ---------- Formelliste ---------- */
let f = K.collectFormulas(c);
check("eine Formel gesammelt", f.length, 1);
check("Formel-Ziel", [f[0].name, f[0].slot], ["gespuer", "max"]);
check("deps aus Termen", f[0].deps, ["physical"]);
check("behavior ist keine Formel", K.collectFormulas(machChar([machAttr("confusion", "behavior:steps")], [])), []);
check("steps ist keine Formel", K.collectFormulas(machChar([machAttr("x", "steps:3")], [])), []);
check("Muell-rule warnt, faellt raus", K.collectFormulas(machChar([machAttr("x", "max:+;kaputt")], [])), []);
check("mehrere rules ;-getrennt", K.collectFormulas(machChar([machAttr("x", "max:10;min:0")], [])).length, 2);

/* ---------- Kahn sortiert ---------- */
/* Kette: c.value:10 -> b.value:2c -> a.max:1+b (Reihenfolge erzwungen) */
const aK = machAttr("a", "max:1+b"), bK = machAttr("b", "value:2c"), cK = machAttr("c", "value:10");
let sorted = K.sortFormulas(K.collectFormulas(machChar([aK, bK, cK], []))).sorted;
check("Kette in Kahn-Reihenfolge", sorted.map((x) => x.name), ["c", "b", "a"]);

/* Zyklus: x.value:y, y.value:x — beide raus, unabhaengige bleiben */
const xZ = machAttr("x", "value:y"), yZ = machAttr("y", "value:x"), frei = machAttr("frei", "max:5");
const res = K.sortFormulas(K.collectFormulas(machChar([xZ, yZ, frei], [])));
check("Zyklus erkannt (2 Formeln)", res.cycle.length, 2);
check("Unabhaengiges rechnet trotzdem", res.sorted.map((x) => x.name), ["frei"]);

/* ---------- compute ---------- */
c = machChar([gespuer, physical],
	[{ id: "Attribute.gespuer", data: "7;0;20;" }, { id: "Attribute.physical", data: "4;;;" }],
	{ stamina: 70 });
let prot = K.compute(c);
check("max berechnet: 10+0.5*4", prot, ["gespuer.max = 12  (max:10+0.5physical)"]);
check("Slot geschrieben", gespuer.fieldRead(c.element_model.attributes[0].data, "max"), "12");
check("value-Slot unberuehrt", gespuer.fieldRead(c.element_model.attributes[0].data, "value"), "7");
check("zweiter Lauf: keine Aenderung", K.compute(c), []);

/* fehlender element_model-Eintrag wird angelegt */
c = machChar([machAttr("neu", "max:3")], []);
K.compute(c);
check("fehlender Eintrag angelegt (5 Slots seit 'on')", c.element_model.attributes, [{ id: "Attribute.neu", data: ";;3;;" }]);

/* value-Kette: Folgeformel sieht frisches Ergebnis */
c = machChar([bK, cK], []);
K.compute(c);
const eB = c.element_model.attributes.find((e) => e.id === "Attribute.b");
check("Kette: b.value = 2*c(10) = 20", bK.fieldRead(eB.data, "value"), "20");

/* Mythos-Querverweis: max haengt von anderem Attribut ab */
const nerven = machAttr("nerven", "max:20-0.5gespuer");
c = machChar([nerven, gespuer], [{ id: "Attribute.gespuer", data: "8;0;20;" }]);
K.compute(c);
check("Doppelschneidig: nerven.max = 20-4", nerven.fieldRead(c.element_model.attributes.find((e) => e.id === "Attribute.nerven").data, "max"), "16");

/* Hooks-Slot uebersteht den Kahn */
c = machChar([gespuer, physical],
	[{ id: "Attribute.gespuer", data: '7;0;20;;[{"on":"physical >= 2","element":"mark.x"}]' }, { id: "Attribute.physical", data: "4;;;" }]);
K.compute(c);
check("on-Slot unberuehrt", gespuer.fieldRead(c.element_model.attributes[0].data, "on"), '[{"on":"physical >= 2","element":"mark.x"}]');

/* ---------- explain: die Formel-Uebersicht ---------- */
c = machChar([aK, bK, cK, xZ, yZ], []);
const ex = K.explain(c);
check("explain: Reihenfolge", ex.formeln.filter((r) => r.reihenfolge).map((r) => r.name), ["c", "b", "a"]);
check("explain: Werte gerechnet", ex.formeln.filter((r) => r.reihenfolge).map((r) => r.wert), [10, 20, 21]);
check("explain: Zyklus sichtbar, wert null", ex.formeln.filter((r) => !r.reihenfolge).map((r) => r.wert), [null, null]);
check("explain rechnet nicht (kein Eintrag entstanden)", c.element_model.attributes, []);

console.log("\n" + ok + " ok, " + fail + " fehlgeschlagen");
process.exit(fail === 0 ? 0 : 1);

/*
*	Scratch-Checks fuer die Wenn→Dann-Hooks (on-Slot) — echter Code aus
*	stn_e.js extrahiert (wie bei den Tokenizer-Checks vom 12.07.).
*	Laeuft standalone: node script/stn_e_hooks_test.js
*/
"use strict";
const fs = require("fs");
const path = require("path");

const SRC = fs.readFileSync(path.join(__dirname, "..", "stn_e.js"), "utf8");

let ok = 0, fail = 0;
function check(name, got, want) {
	const g = JSON.stringify(got), w = JSON.stringify(want);
	if (g === w) { ok++; }
	else { fail++; console.error("FEHLT: " + name + "\n  soll: " + w + "\n  ist:  " + g); }
}
function slice(from, to) {
	const a = SRC.indexOf(from);
	const b = SRC.indexOf(to, a);
	if (a < 0 || b < 0) { console.error("Anker nicht gefunden:", from.slice(0, 40), "/", to.slice(0, 40)); process.exit(1); }
	return SRC.slice(a, b);
}

/* ---------- Stubs (nur was der extrahierte Code anfasst) ---------- */
const ELEMENT = { FILLEDDATA: 2 };
class StoryElement {
	constructor(json) { this.name = json && json.name; this.DocumentID = json && json.id; }
	static push() {}
}
const de = { faehub: { library: { extractIds: () => [] } } };

/* ---------- Attribute: komplette Klasse, echter Code ---------- */
const attrSrc = slice("class Attribute extends StoryElement", "StoryElement.push('attribute', Attribute);");
const Attribute = eval("(" + attrSrc + ")");

const attr = new Attribute({ id: "Attribute.confusion", name: "confusion" }, {}, ELEMENT.FILLEDDATA);

/* Tokenizer-Regression: alter 4-Slot-String bleibt gueltig, on kommt hinten dran */
check("alter String lesbar", attr.fieldRead("2;;;3", "steps"), "3");
check("on-Slot an altem String leer", attr.fieldRead("2;;;3", "on"), "");
check("fieldWrite on-Slot", attr.fieldWrite("2;;;3", 'on:[{"on":"gespuer >= 2"}]'), '2;;;3;[{"on":"gespuer >= 2"}]');

/* hooksWrite / hooksRead Rundreise */
const hook1 = { on: "gespuer >= 2", todo: "+", element: "mark.blutspur" };
const feld1 = attr.hooksWrite("2;;;3", [hook1]);
check("hooksWrite bettet ein", feld1, '2;;;3;[{"on":"gespuer >= 2","todo":"+","element":"mark.blutspur"}]');
check("hooksRead Rundreise", attr.hooksRead(feld1), [hook1]);
check("hooksRead leeres Feld", attr.hooksRead(""), []);
check("hooksRead Muell warnt, liefert []", attr.hooksRead("1;2;3;4;kaputt{"), []);
check("hooksWrite leere Liste raeumt Slot", attr.hooksWrite(feld1, []), "2;;;3;");
check("value-Slot neben Hooks schreibbar", attr.fieldRead(attr.fieldWrite(feld1, "value:5"), "on"), '[{"on":"gespuer >= 2","todo":"+","element":"mark.blutspur"}]');

/* hookDue: Bedingungs-Grammatik */
const lk = (v) => (name) => (name === "gespuer" ? v : 0);
check("gespuer >= 2 bei 7", attr.hookDue(hook1, lk(7)), true);
check("gespuer >= 2 bei 1", attr.hookDue(hook1, lk(1)), false);
check("Grenze: >= 2 bei 2", attr.hookDue(hook1, lk(2)), true);
check("< Operator", attr.hookDue({ on: "gespuer < 3" }, lk(1)), true);
check("!= Operator", attr.hookDue({ on: "gespuer != 5" }, lk(5)), false);
check("= wie ==", attr.hookDue({ on: "gespuer = 5" }, lk(5)), true);
check("Dezimalzahl", attr.hookDue({ on: "gespuer >= 0.5" }, lk(1)), true);
check("leere Bedingung = immer", attr.hookDue({ element: "mark.x" }, lk(0)), true);
check("Muell-Bedingung = nie", attr.hookDue({ on: "2 kaputt >=" }, lk(9)), false);
check("Prefix-Name im lookup durchgereicht", attr.hookDue({ on: "physical.gespuer >= 2" }, (n) => (n === "physical.gespuer" ? 3 : 0)), true);

/* ---------- Character: attributeField/attributeValue/runAttributeHooks, echter Code ---------- */
const charSrc = slice("attributeField(attr)", "get currentPlace()");
const CharStub = eval("(class CharStub {\n" +
	"element_model = {};\nhandle = {};\nattributes = [];\n" +
	"added = []; removed = [];\n" +
	"add(el){ this.added.push(el); }\nremove(el){ this.removed.push(el); }\n" +
	charSrc + "\n})");

function machChar() {
	const gespuer   = new Attribute({ id: "Attribute.gespuer",   name: "gespuer" },   {}, ELEMENT.FILLEDDATA);
	const confusion = new Attribute({ id: "Attribute.confusion", name: "confusion" }, {}, ELEMENT.FILLEDDATA);
	const c = new CharStub();
	c.attributes = [gespuer, confusion];
	c.element_model = { attributes: [
		{ id: "Attribute.gespuer",   data: "7;0;20;" },
		{ id: "Attribute.confusion", data: confusion.hooksWrite("2;;;3", [{ on: "gespuer >= 2", todo: "+", element: "mark.blutspur" }]) }
	]};
	c.handle = { givesClassByID: (id) => (id === "Attribute.gespuer" ? gespuer : id === "Attribute.confusion" ? confusion : null) };
	return c;
}

/* attributeValue */
let c = machChar();
check("attributeValue liest value-Slot", c.attributeValue("gespuer"), 7);
check("attributeValue mit Prefix", c.attributeValue("Attribute.gespuer"), 7);
check("attributeValue unbekannt = 0", c.attributeValue("gibtsnicht"), 0);
check("attributeValue leerer Slot = 0", c.attributeValue("confusion"), 2);
c.element_model.stats = { stamina: 70, gespuer: 99 };
check("attributeValue stats-Fallback", c.attributeValue("stamina"), 70);
check("Attribut gewinnt ueber stat", c.attributeValue("gespuer"), 7);
delete c.element_model.stats;

/* runAttributeHooks: faellig → feuert + verbraucht */
let prot = c.runAttributeHooks();
check("Hook feuert (gespuer 7 >= 2)", c.added, ["mark.blutspur"]);
check("Protokoll", prot, ["Hook: gespuer >= 2 → + mark.blutspur"]);
check("Hook verbraucht (einmalig)", c.element_model.attributes[1].data, "2;;;3;");
check("zweiter Lauf feuert nichts", c.runAttributeHooks(), []);
check("zweiter Lauf fuegt nichts hinzu", c.added.length, 1);

/* nicht faellig → bleibt stehen */
c = machChar();
c.element_model.attributes[0].data = "1;0;20;";   // gespuer auf 1 → 1 >= 2 falsch
const vorher = c.element_model.attributes[1].data;
prot = c.runAttributeHooks();
check("nicht faellig: kein add", c.added, []);
check("nicht faellig: Hook bleibt", c.element_model.attributes[1].data, vorher);

/* todo "-" → remove */
c = machChar();
c.element_model.attributes[1].data = c.attributes[1].hooksWrite("2;;;3", [{ on: "gespuer >= 2", todo: "-", element: "mark.tarnung" }]);
c.runAttributeHooks();
check("todo - entfernt", c.removed, ["mark.tarnung"]);

/* Hook ohne element bleibt stehen (warnt) */
c = machChar();
c.element_model.attributes[1].data = c.attributes[1].hooksWrite("2;;;3", [{ on: "gespuer >= 2" }]);
prot = c.runAttributeHooks();
check("ohne element: kein add", c.added, []);
check("ohne element: bleibt eingebettet", c.attributes[1].hooksRead(c.element_model.attributes[1].data).length, 1);

/* fremde/tote id wird uebersprungen, nichts wirft */
c = machChar();
c.element_model.attributes.push({ id: "mark.kaputt", data: ";;;;[{}]" });
let geworfen = false;
try { c.runAttributeHooks(); } catch (e) { geworfen = true; }
check("tote id wirft nicht", geworfen, false);

/* leere Bedingung feuert sofort */
c = machChar();
c.element_model.attributes[1].data = c.attributes[1].hooksWrite("2;;;3", [{ element: "mark.sofort" }]);
c.runAttributeHooks();
check("leere Bedingung feuert sofort", c.added, ["mark.sofort"]);

/* ---------- stepAttributes: Countdown-Slot 'steps' (Automat-Op) ---------- */

/* Countdown zaehlt runter, Attribut bleibt */
c = machChar();
c.element_model.attributes[1].data = "2;;;3;";   // confusion mit steps=3
prot = c.stepAttributes();
check("Countdown 3 → 2", c.element_model.attributes[1].data, "2;;;2;");
check("Countdown-Protokoll", prot, ["Countdown: Attribute.confusion noch 2"]);
check("Countdown entfernt nichts", c.removed, []);

/* steps=1 → ablaufen + entfernen */
c = machChar();
c.element_model.attributes[1].data = "2;;;1;";
prot = c.stepAttributes();
check("steps=1 laeuft ab", c.removed, ["Attribute.confusion"]);
check("Ablauf-Protokoll", prot, ["Abgelaufen: Attribute.confusion — entfernt"]);

/* steps=0 (krummer Altbestand) laeuft ebenfalls ab */
c = machChar();
c.element_model.attributes[1].data = "2;;;0;";
c.stepAttributes();
check("steps=0 laeuft ab", c.removed, ["Attribute.confusion"]);

/* leerer Slot = Dauer-Attribut, unangetastet */
c = machChar();
c.element_model.attributes[0].data = "7;0;20;";   // gespuer ohne steps
prot = c.stepAttributes();
check("Dauer-Attribut unangetastet", c.element_model.attributes[0].data, "7;0;20;");
check("Dauer-Attribut nicht entfernt", c.removed, []);

/* unlesbarer Slot: warnt, bleibt stehen, wirft nicht */
c = machChar();
c.element_model.attributes[1].data = "2;;;bald;";
geworfen = false;
try { prot = c.stepAttributes(); } catch (e) { geworfen = true; }
check("Muell-steps wirft nicht", geworfen, false);
check("Muell-steps bleibt stehen", c.element_model.attributes[1].data, "2;;;bald;");
check("Muell-steps entfernt nichts", c.removed, []);

/* Hooks im on-Slot ueberleben den Countdown */
c = machChar();
c.element_model.attributes[1].data = c.attributes[1].hooksWrite("2;;;3", [{ on: "gespuer >= 2", todo: "+", element: "mark.blutspur" }]);
c.stepAttributes();
check("on-Slot ueberlebt Countdown", c.attributes[1].hooksRead(c.element_model.attributes[1].data).length, 1);
check("Countdown neben Hooks", c.attributes[1].fieldRead(c.element_model.attributes[1].data, "steps"), "2");

/* tote id wird uebersprungen */
c = machChar();
c.element_model.attributes.push({ id: "mark.kaputt", data: "1;;;5;" });
geworfen = false;
try { c.stepAttributes(); } catch (e) { geworfen = true; }
check("stepAttributes: tote id wirft nicht", geworfen, false);

/* ---------- Blueprint bleibt gueltiges JSON ----------
 * Der Blueprint liegt im Elternprojekt, nicht hier. Pfad ueber BLUEPRINT_DIR
 * setzbar, sonst wird qPortal-Project neben diesem Repo vermutet. Fehlt die
 * Datei, wird dieser eine Check uebersprungen statt den Lauf abzubrechen —
 * sichtbar, damit niemand ihn stillschweigend verliert.
 */
const bpDir = process.env.BLUEPRINT_DIR
           || path.join(__dirname, "..", "..", "qPortal-Project", "blueprints");
const bpPath = path.join(bpDir, "active_element.json");

if (fs.existsSync(bpPath)) {
    const bp = JSON.parse(fs.readFileSync(bpPath, "utf8"));
    check("Blueprint parst, effects unter description", Object.keys(bp.properties), ["Engine", "schemaName", "elementName", "id", "name", "description", "effects", "sequence"]);
} else {
    console.warn("UEBERSPRUNGEN: Blueprint nicht gefunden unter " + bpPath
               + " — mit BLUEPRINT_DIR=<pfad> setzen");
}

console.log("\n" + ok + " ok, " + fail + " fehlgeschlagen");
process.exit(fail === 0 ? 0 : 1);

/*
*	Selbsttest fuer effect_parser.js — laeuft standalone: node script/effect_parser_test.js
*	Testdaten = die echten Effekt-Strings aller Combo_Cards aus der DB (Stand 2026-07-07).
*/
"use strict";
const E = require("../effect_parser.js");

let ok = 0, fail = 0;
function check(name, got, want) {
	const g = JSON.stringify(got), w = JSON.stringify(want);
	if (g === w) { ok++; }
	else { fail++; console.error("FEHLT: " + name + "\n  soll: " + w + "\n  ist:  " + g); }
}

/* ---------- parseEntry: Struktur ---------- */
check("scope default target", E.parseEntry("hp:-2w+o").scope, "target");
check("self-Praefix (onFail real)", E.parseEntry("self.hp:2").scope, "self");
check("self-Praefix ziel", E.parseEntry("self.hp:2").ziel, "hp");
check("ziel mit Bindestrich", E.parseEntry("lost-eye:0.1").ziel, "lost-eye");
check("attr. bleibt ganz", E.parseEntry("attr.kochen:+1").ziel, "attr.kochen");
check("String-Argument", E.parseEntry("spawn:startCharacter").kind, "arg");
check("String-Argument Wert", E.parseEntry("spawn:startCharacter").arg, "startCharacter");
check("unlesbar ohne Doppelpunkt", E.parseEntry("kaputt"), null);

/* ---------- Terme & Auswertung (echte Strings) ---------- */
const ctx = { w: 3, o: 2, rand: () => 0.5 };
check("hp:-2w+o  (w=3,o=2)", E.evalTerms(E.parseEntry("hp:-2w+o").terms, ctx), -4);      // -2*3+2
check("hp:-1-0.5o", E.evalTerms(E.parseEntry("hp:-1-0.5o").terms, ctx), -2);             // -1-1
check("stamina:-3-o", E.evalTerms(E.parseEntry("stamina:-3-o").terms, ctx), -5);
check("hp:2w+2o", E.evalTerms(E.parseEntry("hp:2w+2o").terms, ctx), 10);
check("stamina:10 (nackte Zahl)", E.evalTerms(E.parseEntry("stamina:10").terms, ctx), 10);
check("nacktes o", E.evalTerms(E.parseTerms("o"), ctx), 2);
check("unbekanntes Symbol zaehlt 0", E.evalTerms(E.parseTerms("5x"), ctx), 0);

/* ---------- Mehrbuchstaben-Symbole (Konstanten/Attribute aus ctx) ---------- */
const fctx = { stamina: 70, Erstes: 1 };
check("Formel: stamina-30", E.evalTerms(E.parseTerms("stamina-30"), fctx), 40);
check("Koeffizient vor Bezeichner: 2stamina", E.evalTerms(E.parseTerms("2stamina"), fctx), 140);
check("Erstes_Wort ist EIN Token", E.parseTerms("Erstes_Wort").length, 1);
check("Erstes_Wort matcht NICHT Erstes", E.evalTerms(E.parseTerms("Erstes_Wort"), fctx), 0);
check("Grossschreibung: PlayerType", E.parseTerms("PlayerType")[0].sym, "PlayerType");
check("nacktes Vorzeichen ist kein Ausdruck", E.parseTerms("+"), null);
check("Formel-Eintrag: value:stamina-30", E.evalTerms(E.parseEntry("value:stamina-30").terms, fctx), 40);

/* ---------- Weiche: das ZIEL entscheidet expr/arg, nicht die Form ---------- */
check("action-Ziel: Text bleibt Text", E.parseEntry("spawn:startCharacter").kind, "arg");
check("action-Ziel: auch Zahl bleibt Text", E.parseEntry("spawn:2").kind, "arg");
check("action-Ziel: Zahl als arg-Wert", E.parseEntry("spawn:2").arg, "2");
check("delta-Ziel: Wort wird Ausdruck", E.parseEntry("hp:stamina").kind, "expr");

/* ---------- roll-Feld (echte Strings) ---------- */
check("1d10", E.parseRoll("1d10"), { kind: "dice", n: 1, sides: 10 });
check("d20", E.parseRoll("d20"), { kind: "dice", n: 1, sides: 20 });
check("w+o als roll", E.rollValue(E.parseRoll("w+o"), ctx), 5);
check("leerer roll", E.parseRoll(""), null);
check("rollValue d20 mit rand=0.5", E.rollValue(E.parseRoll("d20"), ctx), 11); // 1+floor(0.5*20)

/* ---------- resolveEntries: wuerfeln -> konkret ---------- */
const hit = { w: 3, o: 2, rand: () => 0.05 };   // trifft alle Chancen
const miss = { w: 3, o: 2, rand: () => 0.95 };  // verfehlt alle

let r = E.resolveEntries(["hp:-2w+o", "stamina:-1-o", "lost-eye:0.1"], hit); // Kuschelkurs Schritt 3
check("Kuschelkurs: 3 Wirkungen bei Treffer", r.wirkungen.length, 3);
check("Kuschelkurs: hp-Delta", r.wirkungen[0], { scope: "target", ziel: "hp", kind: "delta", value: -4 });
check("Kuschelkurs: Chance-Mark", r.wirkungen[2], { scope: "target", ziel: "lost-eye", kind: "mark" });

r = E.resolveEntries(["lost-eye:0.1"], miss);
check("Chance verfehlt: keine Wirkung", r.wirkungen.length, 0);
check("Chance verfehlt: aber Protokoll", r.protokoll.length, 1);

r = E.resolveEntries(["self.hp:2"], hit);  // FeldReparatur onFail
check("onFail self.hp", r.wirkungen[0], { scope: "self", ziel: "hp", kind: "delta", value: 2 });

r = E.resolveEntries(["spawn:startCharacter"], hit);
check("spawn als action", r.wirkungen[0], { scope: "target", ziel: "spawn", kind: "action", arg: "startCharacter" });

r = E.resolveEntries(["zukunftseffekt:kaputt+3d"], hit);
check("Unbekanntes crasht nicht", r.wirkungen.length, 0);

/* ---------- Registry: erweiterbar ---------- */
E.register("test-ziel", { kind: "delta", apply(c, w, env, prot) { c._testWert = (c._testWert || 0) + w.value; prot.push("test"); } });
r = E.resolveEntries(["test-ziel:2w"], hit);
const dummy = { element_model: { stats: {} } };
const prot = E.applyResolved(dummy, r.wirkungen, {});
check("register + apply", dummy._testWert, 6);
check("apply-Protokoll", prot, ["test"]);

/* ---------- applyResolved auf Modell (hp/skrilla-Pfad) ---------- */
const char = {
	element_model: { stats: { health: 100, skrilla: 10 } },
	skrilla: 10,
	jsonToList() { return []; }   // Mark-Element fehlt -> Modell-Fallback
};
E.applyResolved(char, E.resolveEntries(["hp:-2w+o", "bleeding:0.7"], hit).wirkungen, {});
check("hp angewendet", char.element_model.stats.health, 96);
check("Mark im Modell-Fallback", char.element_model.marks, [{ id: "mark.bleeding" }]);

/* ---------- Verewigen als Attribut (bar->prefix-Bruecke) ---------- */
const attrObj = { DocumentID: "Attribute.bleeding" };
const charA = {
	element_model: { stats: {} },
	_added: [],
	handle: { givesClassByID(id) { return id === "Attribute.bleeding" ? attrObj : null; } },
	add(el) { this._added.push(el); }
};
E.applyResolved(charA, E.resolveEntries(["bleeding:0.7"], hit).wirkungen, {});
check("Chance-Treffer verewigt als Attribut", charA._added, [attrObj]);
check("kein Mark-Fallback wenn Attribut da", charA.element_model.marks, undefined);
E.applyResolved(charA, E.resolveEntries(["confusion:0.9"], hit).wirkungen, {});
check("unbekanntes Attribut -> Mark-Fallback", charA.element_model.marks, [{ id: "mark.confusion" }]);
check("applyAttribute meldet Fehlschlag", E.applyAttribute({ handle: { givesClassByID: () => null } }, "gibtsnicht", []), false);

/* ---------- alle Karten-Strings aus der DB: nichts wirft ---------- */
const alleEchten = ["spawn:startCharacter", "repaired:0.8", "self.hp:2", "hp:-1-0.5o", "stamina:-3-o",
	"hp:-2w+o", "stamina:-1-o", "lost-eye:0.1", "stamina:1", "stamina:5", "confusion:0.6", "hp:1",
	"stamina:10", "frightened:0.8", "wracked:0.8", "hp:2w+o", "bleeding:0.7", "hp:2w+2o", "stamina:2", "bleeding:0.9"];
let geworfen = false;
try { E.resolveEntries(alleEchten, hit); } catch (e) { geworfen = true; }
check("DB-Gesamtdurchlauf wirft nicht", geworfen, false);

console.log("\n" + ok + " ok, " + fail + " fehlgeschlagen");
process.exit(fail === 0 ? 0 : 1);

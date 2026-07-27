/*
*	Scratch-Checks fuer den Automaten (automat.js) — abstrakte Maschine:
*	Registry, Skript-Parsing, Bedingungen (hookDue-Grammatik), tick
*	(async, Ops duerfen warten, env.stop bricht ab), explain.
*	Laeuft standalone: node script/automat_test.js
*/
"use strict";
const A = require("../automat.js");

let ok = 0, fail = 0;
function check(name, got, want) {
	const g = JSON.stringify(got), w = JSON.stringify(want);
	if (g === w) { ok++; }
	else { fail++; console.error("FEHLT: " + name + "\n  soll: " + w + "\n  ist:  " + g); }
}

/* ---------- Registry ---------- */
check("register: gute Op", A.register("t_gut", () => {}), true);
check("register: ohne Funktion verworfen (warnt)", A.register("t_kaputt", "keine Funktion"), false);
check("register: leerer Name verworfen (warnt)", A.register("  ", () => {}), false);
check("has: registriert", A.has("t_gut"), true);
check("has: nie gesehen", A.has("t_nie"), false);
A.register("t_gut", () => {});   // Ueberschreiben: erlaubt, warnt (Sichtkontrolle in der Konsole)

/* ---------- Skript-Parsing ---------- */
check("parse: Array durchgereicht", A.parseScript([{ do: "a" }, { do: "b" }]).map((s) => s.do), ["a", "b"]);
check("parse: JSON-String", A.parseScript('[{"do":"a","on":"x >= 1"}]').map((s) => s.do), ["a"]);
check("parse: Muell-String → null (warnt)", A.parseScript("{kaputt"), null);
check("parse: kein Array → null (warnt)", A.parseScript({ do: "a" }), null);
check("parse: Schritt ohne do faellt raus, Rest bleibt (warnt)",
	A.parseScript([{ do: "a" }, { nix: 1 }, { do: "c" }]).map((s) => s.do), ["a", "c"]);

/* ---------- Bedingungen (hookDue-Grammatik) ---------- */
const lookup = (name) => ({ confusion: 2, gespuer: 7 })[name] ?? 0;
check("due: leer = immer", A.due("", lookup), true);
check("due: undefined = immer", A.due(undefined, lookup), true);
check("due: >= trifft", A.due("confusion >= 2", lookup), true);
check("due: > trifft nicht", A.due("confusion > 2", lookup), false);
check("due: != trifft", A.due("gespuer != 0", lookup), true);
check("due: = einfach", A.due("confusion = 2", lookup), true);
check("due: unbekannter Name = 0", A.due("nixda == 0", lookup), true);
check("due: Muell → nie (warnt)", A.due("confusion >>> 2", lookup), false);
check("due: ohne lookup links 0", A.due("confusion >= 2", null), false);

/* ---------- tick (async) ---------- */
(async () => {

	const spur = [];
	A.register("t_eins", (ch, args) => { spur.push("eins:" + ch.name); return "eins lief"; });
	A.register("t_zwei", (ch, args) => { spur.push("zwei:" + (args && args.x)); return ["zwei a", "zwei b"]; });
	A.register("t_still", () => { spur.push("still"); });
	A.register("t_wirft", () => { throw new Error("absichtlich"); });
	A.register("t_wartet", async () => {
		await new Promise((r) => setTimeout(r, 20));
		spur.push("gewartet");
		return "wartete 20ms";
	});

	const held = { name: "168b" };
	const env = { lookup };

	let prot = await A.tick(held, [{ do: "t_eins" }, { do: "t_zwei", args: { x: 5 } }, { do: "t_still" }], env);
	check("tick: Reihenfolge", spur, ["eins:168b", "zwei:5", "still"]);
	check("tick: Protokoll sammelt String + Array, still bleibt still", prot, ["eins lief", "zwei a", "zwei b"]);

	spur.length = 0;
	prot = await A.tick(held, [
		{ do: "t_eins", on: "confusion >= 5" },
		{ do: "t_zwei", on: "confusion >= 1", args: { x: 9 } }
	], env);
	check("tick: Bedingung gated (nur zwei lief)", spur, ["zwei:9"]);

	spur.length = 0;
	prot = await A.tick(held, [{ do: "t_nie" }, { do: "t_wirft" }, { do: "t_eins" }], env);
	check("tick: unbekannt + werfend toeten den Takt nicht (warnen)", spur, ["eins:168b"]);
	check("tick: Protokoll nur vom Gelaufenen", prot, ["eins lief"]);

	/* async Op: tick wartet, Reihenfolge bleibt */
	spur.length = 0;
	prot = await A.tick(held, [{ do: "t_wartet" }, { do: "t_eins" }], env);
	check("tick: awaited async Op VOR der naechsten", spur, ["gewartet", "eins:168b"]);
	check("tick: Promise-Zeile im Protokoll", prot, ["wartete 20ms", "eins lief"]);

	/* env.stop: bricht zwischen Schritten ab */
	spur.length = 0;
	let zaehler = 0;
	prot = await A.tick(held, [{ do: "t_eins" }, { do: "t_eins" }, { do: "t_eins" }],
		{ lookup, stop: () => ++zaehler > 1 });   // nach dem ersten Schritt: stop
	check("tick: stop bricht ab (1 von 3 lief)", spur, ["eins:168b"]);

	spur.length = 0;
	prot = await A.tick(held, '[{"do":"t_eins"}]', env);
	check("tick: nimmt JSON-String", spur, ["eins:168b"]);

	prot = await A.tick(held, "{kaputt", env);
	check("tick: Muell-Skript → DEFAULT_SCRIPT (warnt, Ops noch unbekannt → leer)", prot, []);
	check("DEFAULT_SCRIPT: steps → kahn → hooks", A.DEFAULT_SCRIPT.map((s) => s.do), ["steps", "kahn", "hooks"]);

	/* ---------- Haus-Op log ---------- */
	prot = await A.tick(held, [{ do: "log", args: { text: "Takt 3" } }], env);
	check("log: protokolliert Text", prot, ["log: Takt 3"]);

	/* ---------- explain ---------- */
	const ex = A.explain([{ do: "t_eins", on: "confusion >= 1" }, { do: "t_nie", args: { a: 1 } }]);
	check("explain: tabelliert ohne zu laufen",
		ex.map((e) => [e.reihenfolge, e.op, e.bedingung, e.registriert]),
		[[1, "t_eins", "confusion >= 1", true], [2, "t_nie", "", false]]);
	check("explain: args durchgereicht", ex[1].args, { a: 1 });
	check("explain: ohne Skript DEFAULT", A.explain().map((e) => e.op), ["steps", "kahn", "hooks"]);

	console.log("\nAutomat-Checks: " + ok + " ok, " + fail + " fehlgeschlagen");
	process.exit(fail > 0 ? 1 : 0);
})();

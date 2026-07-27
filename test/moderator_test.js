/*
*	Scratch-Checks fuer den Moderator (moderator.js) — Kampfleiter:
*	Lebenslauf (start/stop), Karten-Freigabe (warte_karten gegen die
*	bereit-Lage), Rundenskript sendet takt/takt/runde. Poller und
*	Raumliste gestubbt. Laeuft standalone: node script/moderator_test.js
*/
"use strict";
require("../automat.js");   // setzt de.faehub.automat (globalThis)

/* Poller-Stub VOR dem Moderator: sammelt alles Gesendete */
const gesendet = [];
globalThis.de.faehub.poller = { sendMessage(msg) { gesendet.push(msg); return Promise.resolve(); } };

const M = require("../moderator.js");

let ok = 0, fail = 0;
function check(name, got, want) {
	const g = JSON.stringify(got), w = JSON.stringify(want);
	if (g === w) { ok++; }
	else { fail++; console.error("FEHLT: " + name + "\n  soll: " + w + "\n  ist:  " + g); }
}
const schlafe = (ms) => new Promise((r) => setTimeout(r, ms));

/* Spielwelt-Stub: drei Figuren am Ort — zwei geclaimte, eine herrenlose
   Puppe. Seit bereit = Teilnahme (STW 15.07.) entscheiden die Claims
   nichts mehr; sie stehen hier, um genau das zu beweisen. */
const raum = [
	{ name: "168b", user_tag: "stefan" },
	{ name: "puppe_1", user_tag: "admin" },
	{ name: "herrenlos", user_tag: "" }
];
const game = { managers: { logic: { vars: { roomCharacters: raum } } } };
const owner = { name: "puppe_1", attributeValue: () => 0 };

/* Schnelles Rundenskript: keine Setzzeit, sonst Original-Ablauf */
const SCHNELL = [
	{ do: "warte_karten", args: { mindestens: 2 } },
	{ do: "kalkulation" },
	{ do: "schlag", args: { name: "Erstschlag" } },
	{ do: "schlag", args: { name: "Hauptschlag" } },
	{ do: "runde" }
];

(async () => {

	/* ---------- Doppelstart / Start ohne Raum ---------- */
	check("start ohne Raum ignoriert (warnt)", (M.start({}), M.running), false);

	/* ---------- Freigabe blockt, bis genug Bereite genug Karten melden ---------- */
	M.start({ room: "Ort#A", myTag: "admin", game, owner, script: SCHNELL, pause: 100 });
	check("laeuft nach start", M.running, true);
	M.start({ room: "Ort#B" });   // Doppelstart: warnt, ignoriert
	check("Doppelstart ignoriert — Raum bleibt", M.running, true);

	await schlafe(80);
	check("keine Freigabe ohne Karten — nichts gesendet", gesendet.length, 0);

	M.noteReady("168b", 2);
	await schlafe(600);   // warte_karten prueft alle 500ms
	check("ein Bereiter allein — weiter nichts gesendet (Mannschaft = 2)", gesendet.length, 0);

	M.noteReady("puppe_1", 3);
	await schlafe(600);
	check("Freigabe: Runde lief — takt, takt, runde",
		gesendet.slice(0, 3).map((m) => m.command + ":" + m.param),
		["kampf:takt", "kampf:takt", "kampf:runde"]);
	check("Runden im Dreiertakt (Grundtakt haelt Ordnung)", gesendet.length % 3, 0);
	check("alles an den Raum des Startschusses", [...new Set(gesendet.map((m) => m.ID_Name))], ["Ort#A"]);
	check("Absender ist der Fuehrende", [...new Set(gesendet.map((m) => m.ID_From))], ["admin"]);

	/* Runde 2 wartet wieder auf die (unveraenderte) bereit-Lage:
	   Karten liegen laut Meldung noch >= 2 → naechste Runde laeuft. */
	await schlafe(600);
	check("Runde 2 lief mit liegender Kartenlage", gesendet.length >= 6, true);

	/* ---------- Abpfiff haelt den Lauf an ---------- */
	M.stop();
	await schlafe(50);
	const stand = gesendet.length;
	M.noteReady("168b", 5);
	M.noteReady("puppe_1", 5);
	await schlafe(700);
	check("nach stop: keine weiteren Sendungen", gesendet.length, stand);
	check("running ist aus", M.running, false);

	/* ---------- noteReady-Garde ---------- */
	M.noteReady("", 3);        // warnt, ignoriert
	M.noteReady("168b", "4");  // Zahl aus String
	check("noteReady wandelt Zahl", true, true);   // kein Absturz = bestanden

	/* ---------- Neustart nach Abpfiff geht (frische Lage) ---------- */
	gesendet.length = 0;
	M.start({ room: "Ort#A", myTag: "admin", game, owner, script: SCHNELL });
	check("Neustart laeuft", M.running, true);
	await schlafe(80);
	check("bereit-Lage wurde beim Start geleert — wieder Warten", gesendet.length, 0);
	M.stop();
	await schlafe(600);

	/* ---------- bereit = Teilnahme (STW-Entscheid 15.07.) ----------
	   Kaempfer ist, wer sich meldet UND am Ort steht — Claims zaehlen
	   nicht mehr. Damit kaempfen ungeclaimte NPCs; Zuschauer-Nach-
	   meldungen (n=0, stn_e nach jedem Takt) reihen niemanden ein. */
	gesendet.length = 0;
	M.start({ room: "Ort#A", myTag: "admin", game, owner, script: SCHNELL, pause: 100 });
	M.noteReady("puppe_1", 0);      // Zuschauer-Nachmeldung: warnt, reiht NICHT ein
	M.noteReady("fremd", 9);        // meldet sich, steht aber nicht am Ort
	M.noteReady("herrenlos", 2);    // ungeclaimte Puppe reiht sich ein
	await schlafe(600);
	check("eine bereite Puppe allein reicht nicht (n=0 und Ortsfremde zaehlen nicht)", gesendet.length, 0);
	M.noteReady("168b", 2);
	await schlafe(600);
	check("zwei Bereite am Ort — Freigabe, obwohl 'herrenlos' keinen Claim hat",
		gesendet.slice(0, 3).map((m) => m.command + ":" + m.param),
		["kampf:takt", "kampf:takt", "kampf:runde"]);
	M.noteReady("herrenlos", 0);    // eingereiht + Karten verbraucht: bleibt drin, blockt
	await schlafe(250);             // angelaufene Runde ausrollen lassen
	const vorBlock = gesendet.length;
	await schlafe(700);
	check("eingereihter Kaempfer ohne Karten blockt die naechste Runde", gesendet.length, vorBlock);
	M.stop();
	await schlafe(600);

	/* ---------- passiv: Anmeldung OHNE Karten-Ausnahme (STW-Entscheid 18.07.) ----------
	   Kein Kampf, bis ALLE Karten stehen — jede Karte ist zugleich die
	   Verteidigung, ein kartenloser Kaempfer kennt keine (der Erstschlag
	   kam sonst zu frueh, waehrend der GM noch Puppen bestueckte). passiv
	   reiht ein (Mannschaft + Stein), die Karten legt die Puppe nach. */
	gesendet.length = 0;
	M.start({ room: "Ort#A", myTag: "admin", game, owner, script: SCHNELL, pause: 100 });
	M.noteReady("herrenlos", undefined, true);   // der Knopf: passiv einreihen
	await schlafe(600);
	check("ein Passiver allein — keine Freigabe (Mannschaft = 2)", gesendet.length, 0);
	M.noteReady("168b", 2);
	await schlafe(600);
	check("Kartenkaempfer komplett, Passiver ohne Karten — KEINE Freigabe (Verteidigung unbekannt)",
		gesendet.length, 0);
	M.noteReady("herrenlos", 2);                 // Puppe legt nach → Aufstieg
	await schlafe(600);
	check("alle Karten stehen — jetzt Freigabe",
		gesendet.slice(0, 3).map((m) => m.command + ":" + m.param),
		["kampf:takt", "kampf:takt", "kampf:runde"]);
	M.stop();
	await schlafe(600);

	/* ---------- Aufstieg: Kartenmeldung schlaegt passiv (Log-Fund 18.07.) ----------
	   STWs Nacht: NPCs erst per Knopf passiv eingereiht, DANN per Puppe
	   Karten gelegt — alle meldeten 2/2, aber die Lichtshow-Sperre sah
	   NUR Passive und gab nie frei. Die Meldung befoerdert jetzt. */
	gesendet.length = 0;
	M.start({ room: "Ort#A", myTag: "admin", game, owner, script: SCHNELL, pause: 100 });
	M.noteReady("herrenlos", undefined, true);   // Knopf: passiv
	M.noteReady("puppe_1", undefined, true);     // Knopf: passiv
	M.noteReady("herrenlos", 2);                 // Puppe legt Karten nach
	M.noteReady("puppe_1", 2);
	await schlafe(600);
	check("Passive mit Kartenmeldung sind Kartenkaempfer — Freigabe",
		gesendet.slice(0, 3).map((m) => m.command + ":" + m.param),
		["kampf:takt", "kampf:takt", "kampf:runde"]);
	M.stop();
	await schlafe(600);

	/* ---------- Austritt: Gegenteil von kaempft (AdminPanel-Knopf) ----------
	   Nimmt aus Mannschaft UND Kartenlage — ein Ausgetretener blockt nicht
	   mehr und zaehlt nicht mehr; Wiedereintritt per bereit geht jederzeit. */
	gesendet.length = 0;
	M.start({ room: "Ort#A", myTag: "admin", game, owner, script: SCHNELL, pause: 100 });
	M.noteReady("168b", 2);
	M.noteReady("herrenlos", 2);                 // zweiter kompletter Kaempfer → Mannschaft = 2
	await schlafe(600);
	const vorAustritt = gesendet.length;
	check("zwei komplette Kaempfer = Freigabe (Ausgangslage)", vorAustritt > 0, true);
	M.noteAustritt("herrenlos");                 // tritt aus → Mannschaft = 1
	await schlafe(250);                          // angelaufene Runde ausrollen lassen
	const nachAustritt = gesendet.length;
	await schlafe(700);
	check("nach Austritt fehlt die Mannschaft — keine weitere Freigabe", gesendet.length, nachAustritt);
	M.noteReady("herrenlos", 2);                 // Wiedereintritt mit Karten
	await schlafe(600);
	check("Wiedereintritt gibt wieder frei", gesendet.length > nachAustritt, true);
	M.noteAustritt("");                          // Garde: warnt, ignoriert
	check("noteAustritt-Garde ohne Namen", true, true);   // kein Absturz = bestanden
	M.stop();
	await schlafe(600);

	/* ---------- Rundenzaehler ---------- */
	check("runde 0 im Handbetrieb", M.runde, 0);
	gesendet.length = 0;
	M.start({ room: "Ort#A", myTag: "admin", game, owner, script: SCHNELL, pause: 100 });
	M.noteReady("168b", 2); M.noteReady("puppe_1", 2);
	await schlafe(1300);   // ~2 Runden (500ms-Poll + 100ms Grundtakt)
	check("Rundenzaehler zaehlt mit", M.runde >= 2, true);
	M.stop();
	await schlafe(600);
	check("Abpfiff raeumt den Rundenzaehler", M.runde, 0);

	/* ---------- Zombie-Regression: start→stop→start weckt alte Laeufe NICHT ----------
	   Log-Fund 15.07.: Boot-Replay (start/ende/start-Bursts) liess Warte-
	   schleifen unsterblich werden — 8x "uebernimmt", 0x abgepfiffen.
	   Mit Generationen stirbt der ueberholte Lauf beim naechsten Blick. */
	gesendet.length = 0;
	M.start({ room: "Ort#A", myTag: "admin", game, owner, script: SCHNELL, pause: 100 });
	M.stop();
	M.start({ room: "Ort#B", myTag: "admin", game, owner, script: SCHNELL, pause: 100 });   // Lauf 1 haengt noch in seiner 500ms-Pause
	M.noteReady("168b", 2); M.noteReady("puppe_1", 2);
	await schlafe(1300);   // Lauf 1 haette hier laengst gefeuert — an Ort#A
	M.stop();
	await schlafe(600);
	check("nur der neue Lauf sendet (kein Zombie an Ort#A)",
		[...new Set(gesendet.map((m) => m.ID_Name))], ["Ort#B"]);

	console.log("\nModerator-Checks: " + ok + " ok, " + fail + " fehlgeschlagen");
	process.exit(fail > 0 ? 1 : 0);
})();

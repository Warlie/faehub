/*
*	Admin-Feld (>_) — kleine Schwester des Kartenpanels, nur fuer Admins
*	(de.faehub.stn_e.library.isAdmin(); bis zur Rechte-Runde: ?admin in der URL).
*
*	Oeffnen:  Taste F8  oder  HUD-binding "showAdminPanel" (GUI.yaml).
*
*	Drei Dienste:
*	  su    — Identitaetswechsel: unbesetzte Charaktere claimen, eigene
*	          freigeben (claim/release-Routen + Lib-Funktionen von 2026-07-06;
*	          die Bindung selbst passiert beim Neuladen via ?als=)
*	  X     — gespawnte Familien-Kopien (name_N) despawnen: route_despawn
*	          loescht die DB-Zeile, die Log-Zeile nimmt sie bei allen Clients
*	          vom Ort (vollstaendig weg nach dem naechsten Boot)
*	  Raum  — Startschuss / Takt / Abpfiff als kampf-Kommandos an den
*	          aktuellen Ort. Sender-Haelfte des Takt-Designs; die
*	          Konsumenten (Queue, Initiative) kommen mit der Takt-Runde.
*
*	Sicherheit bewusst kleingeschrieben — Rechte-Runde vor dem Zeltlager.
*	UI-Bausteine geteilt mit ComboCardsView (panel, addCloseButton, Farben).
*/

class AdminPanelView {

	constructor(game) {
		this.game = game;
		this.group = null;
		this.visible = false;
		/* [aktions-log] zweite Panel-Seite: false = Charaktere, true = Protokoll */
		this.logMode = false;
		this._logTimer = null;
	}

	get owner() { return this.game.pluginsRJS?.INVENTORY?.owner; }

	get myTag() {
		return de.faehub.userTag
			?? new URLSearchParams(window.location.search).get('als') ?? "admin";
	}

	/* ------------------------------------------------ Sichtbarkeit */

	show() {
		this.hide();
		const C = ComboCardsView.COLORS;
		const g = this.group = this.game.add.group();

		ComboCardsView.panel(this.game, g, 60, 60, 680, 480, ComboCardsView.CATEGORIES["Admin"].color);
		ComboCardsView.addCloseButton(this.game, g, () => this.hide(), 716, 84);

		// Kopf: Piktogramm-Zitat + wer bin ich (Tag, aktuelle Bindung, kuenftige)
		this.game.add.text(80, 74, ">_  Admin", { font: "bold 20px Courier New", fill: C.soft }, g);
		const sicht = this.owner ? this.owner.name : "niemand";
		const meine = (this.owner && this.owner.handle)
			? this.owner.handle.givesComponents(StoryElement, { "used_schema": "Character" })
				.filter((c) => c.user_tag === this.myTag && c.name !== sicht).map((c) => c.name)
			: [];
		const kopf = this.game.add.text(80, 100,
			"als: " + this.myTag + "   ·   Sicht auf: " + sicht
			+ (meine.length ? "   ·   geclaimt: " + meine.join(", ") : ""),
			{ font: "12px Arial", fill: C.dim }, g);

		/* Heim-Knopf direkt neben dem Namen: ein Griff zurueck zur Boot-Figur */
		const heim = de.faehub.stn_e.library._heim;
		if (heim && heim !== this.owner)
			this.chip(g, 80 + kopf.width + 12, 98, " zurueck zu " + heim.name + " ", "#f5c842",
				() => this.doSwitch(heim));

		/* [aktions-log] Blaettern Charaktere ⇄ Protokoll — gleiche Flaeche,
		   zwei Seiten; der Chip sagt, wohin er fuehrt (nicht wo man ist) */
		this.chip(g, 590, 76, this.logMode ? " Charaktere " : " Protokoll ", "#9aa0ad",
			() => { this.logMode = !this.logMode; this.show(); });

		if (this.logMode) this.drawLogRows(g, 80, 130);
		else this.drawCharacterRows(g, 80, 130);
		this.drawRoomSection(g, 80, 460);

		this.visible = true;
	}

	hide() {
		if (this.group) { this.group.destroy(true); this.group = null; }
		this.visible = false;
	}

	toggle() { this.visible ? this.hide() : this.show(); }

	/* ------------------------------------------------ Charaktere (su / X) */

	drawCharacterRows(g, x, y) {
		const C = ComboCardsView.COLORS;
		const owner = this.owner;
		if (!owner || !owner.handle) {
			this.game.add.text(x, y, "kein Spielkontext", { font: "12px Arial", fill: C.dim }, g);
			return;
		}

		// [ADMIN-ROOM-LIST] raumbezogen: nur wer HIER steht — von onTick aus derselben
		// Quelle wie die Gesichter (giveCharactersAtPosition) in die RenJS-Var gelegt.
		const chars = (this.game.managers.logic.vars.roomCharacters || []).slice();

		// Der Admin (aktuelle Sicht) hat im Panel eigene Bedeutung (frei/Heim/Status) —
		// explizit anhaengen, falls er als Geist/gefiltert nicht in der Raumliste steht.
		if (owner && !chars.some((c) => c.name === owner.name))
			chars.push({ name: owner.name, forename: owner.forename, surname: owner.surname,
				isActive: owner.isActive, user_tag: owner.user_tag });

		const ort = owner.locationName ? " (" + owner.locationName + ")" : "";
		this.game.add.text(x, y, "Charaktere hier" + ort, { font: "bold 14px Arial", fill: C.text }, g);
		y += 24;

		if (!chars.length) {
			this.game.add.text(x, y, "niemand in diesem Raum", { font: "italic 12px Arial", fill: C.dim }, g);
			return;
		}

		chars.forEach((c) => {
			/* [austritt] in der Mannschaft = im Beteiligten-Ledger und nicht
			   ausgetreten — der Schriftzug macht die Teilnahme sichtbar
			   (STW 17.07.: "kaempft" gedrueckt, nichts aenderte sich) */
			const dabei = (de.faehub.stn_e.library.kampfBeteiligte?.has(c.name) ?? false)
				&& !(de.faehub.stn_e.library.kampfAusgetreten?.has(c.name) ?? false);
			const status = (c.isActive
				? "aktiv" + (c.user_tag ? " @" + c.user_tag : "")
				: (c.user_tag ? "@" + c.user_tag : "frei"))
				+ (dabei ? " · kaempft" : "");
			const istKopie = /_\d+$/.test(c.name);
			const istSicht = c.name === owner.name;
			const zeile = (c.forename || "?") + " " + (c.surname || "") + "  (" + c.name + ")";

			this.game.add.text(x, y, zeile, { font: "12px Arial", fill: C.text }, g);
			this.game.add.text(x + 330, y, status, { font: "italic 11px Arial", fill: dabei ? C.soft : C.dim }, g);

			let bx = x + 420;
			if (!c.isActive && !c.user_tag) {
				bx = this.chip(g, bx, y - 2, " su ", "#4fc9a8", () => this.doClaim(c.name));
				/* [passiv] ungefuehrte NPCs in den laufenden Kampf einreihen:
				   zaehlt zur Mannschaft + wird am ende gespeichert, aber ohne
				   Kartenpflicht (niemand koennte fuer sie nachlegen). NACH dem
				   Startschuss druecken — der leert das Beteiligten-Ledger.
				   Drin? Dann zeigt der Knopf das Gegenteil: Austritt. */
				bx = dabei
					? this.chip(g, bx, y - 2, " Austritt ", "#c94f4f", () => this.doAustritt(c.name))
					: this.chip(g, bx, y - 2, " kaempft ", "#e0e0e8", () => this.doBereit(c.name));
			}
			if (c.user_tag === this.myTag)
				bx = this.chip(g, bx, y - 2, " frei ", "#f5c842", () => this.doRelease(c.name));
			if (!istSicht)
				bx = this.chip(g, bx, y - 2, " zeigen ", "#9aa0ad", () => {
					const ch = this.findChar(c.name);
					if (ch) this.doSwitch(ch);
					else { console.warn("Admin-Feld: zeigen —", c.name, "nicht im Handle gefunden"); this.toast("zeigen: " + c.name + " hier nicht auffindbar"); }
				});
			if (istKopie)
				bx = this.chip(g, bx, y - 2, " X ", "#c94f4f", () => this.doDespawn(c.name));

			y += 24;
		});
	}

	/* ------------------------------------------------ Aktions-Protokoll */

	/* [aktions-log] Lesehaelfte: die Kampf-Lauscher (stn_e.js, Suchwort
	   "aktions-log") schreiben in library.aktionsLog, hier stehen die
	   letzten Zeilen — neueste unten, wie eine Konsole. Die Art steht als
	   [wort] vorm Text: Form traegt die Unterscheidung, nicht Farbe.
	   RAUM-SIEB beim Lesen: vier Admins auf vier Brettern sehen je ihren
	   Kampf (owner.position). Zeile ohne Raum erscheint ueberall, Admin
	   ohne Standort sieht alles — sichtbar schlaegt weggefiltert. */
	drawLogRows(g, x, y) {
		const C = ComboCardsView.COLORS;
		const ort = this.owner?.position ?? "";
		this.game.add.text(x, y, "Aktions-Protokoll"
			+ (ort && this.owner.locationName ? " — " + this.owner.locationName : ""),
			{ font: "bold 14px Arial", fill: C.text }, g);
		y += 24;

		const log = de.faehub.stn_e?.library?.aktionsLog;
		if (!log) {
			console.warn("Admin-Feld: aktionsLog fehlt (stn_e.js alt?)");
			this.game.add.text(x, y, "Protokoll nicht verfuegbar", { font: "italic 12px Arial", fill: C.dim }, g);
			return;
		}

		const zeilen = log.entries.filter((z) => !z.raum || !ort || z.raum === ort);
		if (!ort) {
			this.game.add.text(x, y, "(kein Standort — zeige alle Raeume)", { font: "italic 11px Arial", fill: C.dim }, g);
			y += 18;
		}
		if (!zeilen.length) {
			this.game.add.text(x, y, "noch keine Aktionen" + (ort ? " in diesem Raum" : ""),
				{ font: "italic 12px Arial", fill: C.dim }, g);
			return;
		}

		zeilen.slice(-14).forEach((z) => {
			const text = z.text.length > 88 ? z.text.slice(0, 87) + "…" : z.text;
			this.game.add.text(x, y, z.zeit, { font: "10px Courier New", fill: C.dim }, g);
			this.game.add.text(x + 64, y, "[" + z.kind + "] " + text, { font: "11px Arial", fill: C.text }, g);
			y += 21;
		});
	}

	/* Nach Server-Ok die lokale Kopie optimistisch nachziehen (applyClaim),
	   damit das Panel sofort die Wahrheit malt — die anderen Clients holt
	   der Poll ein (claim/release-Zweig im Charakter-Listener). */

	findChar(name) {
		return this.owner?.handle
			?.givesComponents(StoryElement, { "used_schema": "Character", "name": name }).pop();
	}

	doClaim(name) {
		de.faehub.stn_e.library.claimCharacter(name, this.myTag)
			.then(() => {
				this.findChar(name)?.applyClaim(this.myTag);
				this.toast("su: " + name + " gehoert jetzt " + this.myTag + " — Neuladen bindet (?als=)");
				this.show();
			})
			.catch((err) => this.toast("su fehlgeschlagen: " + err.message));
	}

	doRelease(name) {
		de.faehub.stn_e.library.releaseCharacter(name, this.myTag)
			.then(() => {
				this.findChar(name)?.applyClaim("");
				this.toast(name + " ist wieder frei");
				this.show();
			})
			.catch((err) => this.toast("Freigeben fehlgeschlagen: " + err.message));
	}

	/* Sichten (Inventar, Karten, HUD) auf diesen Charakter umhaengen —
	   die Story laeuft beim geboundenen weiter ("nur nicht laufen") */
	doSwitch(c) {
		de.faehub.stn_e.library.switchPuppet(this.game, c);
		this.toast("Sicht auf " + c.name + " — die Beine bleiben bei der Story");
		this.show();
	}

	/* bereit passiv:true — Teilnahme ohne Kartenpflicht (Konsumenten:
	   Moderator-Freigabe + Puppen-Stein-Ledger). Nach Server-Ok das Ledger
	   optimistisch nachziehen + neu malen (gleiches Idiom wie doClaim) —
	   der Poll bestaetigt es bei allen anderen Clients. Suchwort "passiv". */
	doBereit(name) {
		const owner = this.owner;
		if (!owner || !owner.position) { this.toast("Du stehst nirgends"); return; }
		de.faehub.poller.sendMessage(
			{ "ID_Name": owner.position, "ID_From": this.myTag, "command": "bereit",
			  "param": JSON.stringify({ "name": name, "passiv": true }) })
			.then(() => {
				de.faehub.stn_e.library.kampfBeteiligte?.add(name);
				de.faehub.stn_e.library.kampfAusgetreten?.delete(name);
				this.toast(name + " kaempft mit — passiv: zaehlt zur Mannschaft, blockt nie");
				this.show();
			})
			.catch((err) => this.toast("bereit fehlgeschlagen: " + err.message));
	}

	/* [austritt] Gegenteil von kaempft: raus aus Mannschaft und Anzeige.
	   Der Beteiligten-Stein behaelt die Figur — kassierte Treffer werden
	   am ende trotzdem gespeichert (Flucht loescht keine Wunden). */
	doAustritt(name) {
		const owner = this.owner;
		if (!owner || !owner.position) { this.toast("Du stehst nirgends"); return; }
		de.faehub.poller.sendMessage(
			{ "ID_Name": owner.position, "ID_From": this.myTag, "command": "bereit",
			  "param": JSON.stringify({ "name": name, "austritt": true }) })
			.then(() => {
				de.faehub.stn_e.library.kampfAusgetreten?.add(name);
				this.toast(name + " tritt aus dem Kampf aus");
				this.show();
			})
			.catch((err) => this.toast("Austritt fehlgeschlagen: " + err.message));
	}

	doDespawn(name) {
		if (!confirm("Wirklich despawnen: " + name + "?")) return;
		de.faehub.poller.sendMessage(
			{ "ID_Name": name, "ID_From": this.myTag, "command": "despawn", "param": name })
			.then(() => this.toast(name + " despawnt — verschwindet mit dem naechsten Poll"))
			.catch((err) => this.toast("Despawn fehlgeschlagen: " + err.message));
	}

	/* ------------------------------------------------ Raum (Takt-Trias) */

	drawRoomSection(g, x, y) {
		const C = ComboCardsView.COLORS;
		const owner = this.owner;
		const ort = owner ? owner.locationName : "";

		this.game.add.text(x, y, "Raum" + (ort ? ": " + ort : ""), { font: "bold 14px Arial", fill: C.text }, g);

		let bx = x;
		[["Startschuss", "start"], ["Takt", "takt"], ["Runde", "runde"], ["Abpfiff", "ende"]].forEach(([label, param]) => {
			bx = this.chip(g, bx, y + 22, " " + label + " ", "#9aa0ad", () => this.doKampf(param)) + 8;
		});
		const lage = de.faehub.moderator && de.faehub.moderator.running
			? "Moderator FUEHRT (Runde " + de.faehub.moderator.runde + ")" : "Handbetrieb";
		this.game.add.text(x, y + 50,
			lage + " — Startschuss uebergibt an den Moderator, Takt/Runde bleiben Handgriffe, Abpfiff beendet",
			{ font: "italic 10px Arial", fill: C.dim }, g);
	}

	doKampf(param) {
		const owner = this.owner;
		if (!owner || !owner.position) { this.toast("Du stehst nirgends"); return; }
		de.faehub.poller.sendMessage(
			{ "ID_Name": owner.position, "ID_From": this.myTag, "command": "kampf", "param": param })
			.then(() => this.toast("kampf:" + param + " an den Raum gesendet"))
			.catch((err) => this.toast("kampf:" + param + " fehlgeschlagen: " + err.message));
	}

	/* ------------------------------------------------ Kleinkram */

	// Chip-Knopf im Kartenpanel-Stil; liefert die x-Position hinter sich
	chip(g, x, y, label, bg, onClick) {
		const t = this.game.add.text(x, y, label,
			{ font: "bold 11px Arial", fill: "#1c1c22", backgroundColor: bg }, g);
		t.inputEnabled = true;
		t.input.useHandCursor = true;
		t.events.onInputUp.add(onClick, this);
		return x + t.width + 6;
	}

	toast(msg) {
		const t = this.game.add.text(this.game.world.centerX, this.game.height - 46, msg,
			{ font: "bold 15px Arial", fill: ComboCardsView.COLORS.soft,
			  backgroundColor: "rgba(0,0,0,0.8)" });
		t.anchor.set(0.5);
		this.game.add.tween(t).to({ alpha: 0 }, 600, Phaser.Easing.Linear.None, true, 1600)
			.onComplete.add(() => t.destroy());
	}
}

/*
*	RenJS-Plugin-Huelle — greift nur im echten Spiel.
*	Story-Aufruf:  call ADMINPANEL: {"action": "show"}
*/
if (typeof RenJS !== "undefined" && typeof STN !== "undefined") {

	class ADMINPANEL extends RenJS.Plugin {

		onInit() {
			this.view = new AdminPanelView(this.game);

			/* [aktions-log] Live-Auffrischung des offenen Protokolls — gebuendelt
			   (ein Poll-Batch = viele push(), ein Neuzeichnen reicht) */
			const log = de.faehub.stn_e?.library?.aktionsLog;
			if (log) {
				const v = this.view;
				log.onChange = () => {
					if (!v.visible || !v.logMode) return;
					clearTimeout(v._logTimer);
					v._logTimer = setTimeout(() => { if (v.visible && v.logMode) v.show(); }, 250);
				};
			}
			else console.warn("Admin-Feld: aktionsLog fehlt (stn_e.js alt?) — Protokoll bleibt statisch");

			const oeffnen = () => {
				if (!de.faehub.stn_e.library.isAdmin()) {
					console.info("Admin-Feld: kein Admin (Dev-Schalter: ?admin in der URL)");
					return;
				}
				this.view.toggle();
			};

			this.game.gui.bindingActions["showAdminPanel"] = oeffnen;

			const code = (typeof Phaser.KeyCode !== "undefined" && Phaser.KeyCode.F8)
				|| (Phaser.Keyboard && Phaser.Keyboard.F8) || 119;
			this.game.input.keyboard.addKey(code).onDown.add(oeffnen);
		}

		onCall(params) {
			switch (params.action) {
				case "show": this.view.show(); break;
				case "hide": this.view.hide(); break;
			}
			if (!params.async) this.game.resolveAction();
		}
	}

	STN.ADDPLUGIN["ADMINPANEL"] = ADMINPANEL;
}

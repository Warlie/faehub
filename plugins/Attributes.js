/*
*	Attribute-Panel — viertes Mitglied der Fensterfamilie (Inventar,
*	Karten, Admin). Zeigt die Attribute des eigenen Charakters:
*	links die Liste (Name, Typ, ggf. Formel), rechts das Blatt zum
*	angeklickten Attribut (Beschreibung + Regeln aus dem Katalog).
*
*	Oeffnen:  Taste F9  oder  HUD-binding "showAttributes" (GUI.yaml).
*	Grammatik der Familie: Klick = Info. (Doppelklick-Handlungen kommen
*	mit der Formel-/skill-by-use-Runde — heute ist das Panel ein Fenster,
*	kein Werkzeug.)
*
*	Datenlage v2 (Attribut-Runde): pro Attribut liegt am CHARAKTER ein
*	Feld-String (value;min;max;steps, via Character.attributeField);
*	das Katalog-Attribut liefert nur die Grammatik (fieldRead). Anzeige:
*	"Wert (Max)", dazu Countdown wenn steps aktiv (leer/-1 = aus).
*	Formeln wohnen in rules (Katalog). UI-Bausteine geteilt mit ComboCardsView.
*/

class AttributesView {

	constructor(game) {
		this.game = game;
		this.group = null;
		this.visible = false;
		this.selected = null;
		this.listStart = 0;   // erster sichtbarer Listeneintrag (Blaettern)
	}

	get owner() { return this.game.pluginsRJS?.INVENTORY?.owner; }

	/* LanguageArray (Katalog: name/description) oder nackter String */
	langText(v) {
		if (Array.isArray(v)) {
			const lang = (typeof STN_game_environment !== "undefined" && STN_game_environment.LANGUAGE) || "de";
			const hit = v.find((e) => e && e.language === lang) || v[0];
			return hit ? hit.text : "";
		}
		return v || "";
	}

	/* Feld-String (value;min;max;steps) des Charakters zu diesem Attribut —
	   "" wenn Spielkontext, Eintrag oder Grammatik fehlen. Fehlende
	   Grammatik waere ein Bauzustand, den wir sehen wollen. */
	fieldOf(a) {
		const owner = this.owner;
		if (!owner || typeof owner.attributeField !== "function") return "";
		const field = owner.attributeField(a);
		if (field && typeof a.fieldRead !== "function") {
			console.warn("AttributesView: Attribut ohne fieldRead-Grammatik —", a && a.DocumentID);
			return "";
		}
		return field;
	}

	/* ------------------------------------------------ Sichtbarkeit */

	show() {
		this.hide();
		const C = ComboCardsView.COLORS;
		const g = this.group = this.game.add.group();

		ComboCardsView.panel(this.game, g, 60, 60, 680, 480, 0x4fc9a8);
		ComboCardsView.addCloseButton(this.game, g, () => this.hide(), 716, 84);

		const owner = this.owner;
		this.game.add.text(80, 74, "Attribute", { font: "bold 20px Arial", fill: C.soft }, g);
		this.game.add.text(80, 100,
			owner ? ((owner.forename || "?") + " " + (owner.surname || "") + "  (" + owner.name + ")") : "kein Spielkontext",
			{ font: "12px Arial", fill: C.dim }, g);

		this.drawList(g, 80, 132);
		this.drawSheet(g, 400, 132);

		this.visible = true;
	}

	hide() {
		if (this.group) { this.group.destroy(true); this.group = null; }
		this.visible = false;
	}

	toggle() { this.visible ? this.hide() : this.show(); }

	/* ------------------------------------------------ Liste (links) */

	drawList(g, x, y) {
		const C = ComboCardsView.COLORS;
		const attrs = (this.owner && this.owner.attributes) || [];

		if (!attrs.length) {
			this.game.add.text(x, y, "Keine Attribute — noch ein unbeschriebenes Blatt",
				{ font: "italic 12px Arial", fill: C.dim }, g);
			return;
		}

		if (!this.selected) this.selected = attrs[0];
		if (this.listStart >= attrs.length) this.listStart = 0;

		/* Zeilenweise malen, bis die Panel-Unterkante droht — der Rest
		   wandert hinters Blaettern (Pfeile hoch/runter, Familien-Grammatik) */
		const maxY = 505;
		let overflow = false;

		for (let i = this.listStart; i < attrs.length; i++) {
			const a = attrs[i];
			const field = this.fieldOf(a);
			const rowH = field ? 40 : 24;
			if (y + rowH > maxY) { overflow = true; break; }

			const isSel = (a === this.selected);
			const name = this.langText(a.element_model && a.element_model.name) || a.name || "?";
			const typ = a.type || "";

			const t = this.game.add.text(x, y, (isSel ? "▸ " : "   ") + name,
				{ font: (isSel ? "bold " : "") + "13px Arial", fill: isSel ? C.text : C.soft }, g);
			t.inputEnabled = true;
			t.input.useHandCursor = true;
			t.events.onInputUp.add(((attr) => () => { this.selected = attr; this.show(); })(a), this);

			if (typ) this.game.add.text(x + 210, y + 1, typ,
				{ font: "italic 11px Arial", fill: C.dim }, g);

			/* Wertezeile aus dem Feld des Charakters: "12 (60)", dazu der
			   Countdown, wenn steps aktiv ist (leer oder <0 = aus) */
			if (field) {
				const val = a.fieldRead(field, "value");
				const max = a.fieldRead(field, "max");
				const steps = a.fieldRead(field, "steps");
				let line = (val || "—") + (max ? " (" + max + ")" : "");
				if (steps !== "" && Number(steps) >= 0) line += "  · noch " + steps + " Takte";
				this.game.add.text(x + 12, y + 16, line,
					{ font: "11px Courier New", fill: "#4fc9a8" }, g);
			}

			y += rowH;
		}

		if (this.listStart > 0 || overflow) {
			this.drawVArrow(g, 352, 142, -1, this.listStart > 0);
			this.drawVArrow(g, 352, 498, 1, overflow);
		}
	}

	/* Hoch/Runter-Pfeil — dieselbe Zeichensprache wie die Blaetter-Pfeile
	   der Kartenreihe (gold = geht, gedimmt = Ende der Liste) */
	drawVArrow(g, x, y, dir, enabled) {
		const C = ComboCardsView.COLORS;
		const w = 46, h = 22;
		let tri = this.game.add.graphics(x, y, g);
		tri.beginFill(enabled ? C.gold : C.neutral, enabled ? 1 : 0.35);
		tri.drawPolygon([-w / 2, dir * -h / 2,  w / 2, dir * -h / 2,  0, dir * h / 2]);
		tri.endFill();
		if (!enabled) return;
		tri.inputEnabled = true;
		tri.hitArea = new Phaser.Rectangle(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16);
		tri.input.useHandCursor = true;
		tri.events.onInputUp.add(() => { this.listStart += dir; this.show(); }, this);
	}

	/* ------------------------------------------------ Blatt (rechts) */

	drawSheet(g, x, y) {
		const C = ComboCardsView.COLORS;
		const a = this.selected;
		if (!a) return;

		const m = a.element_model || {};
		const w = 310;

		// Trennlinie zur Liste
		let line = this.game.add.graphics(x - 20, y, g);
		line.lineStyle(1, 0x4fc9a8, 0.4);
		line.moveTo(0, 0); line.lineTo(0, 380);

		this.game.add.text(x, y, this.langText(m.name) || a.name || "?",
			{ font: "bold 16px Arial", fill: C.text, wordWrap: true, wordWrapWidth: w }, g);
		if (a.type) this.game.add.text(x, y + 24, "Typ: " + a.type,
			{ font: "italic 12px Arial", fill: C.dim }, g);

		let yy = y + 50;
		const desc = this.langText(m.description);
		if (desc) {
			this.game.add.text(x, yy, desc,
				{ font: "12px Arial", fill: C.soft, wordWrap: true, wordWrapWidth: w }, g);
			yy += 20 + Math.ceil(desc.length / 45) * 16;
		}

		if (m.rules) {
			this.game.add.text(x, yy, "Regeln", { font: "bold 12px Arial", fill: C.text }, g);
			this.game.add.text(x, yy + 18, m.rules,
				{ font: "11px Arial", fill: C.dim, wordWrap: true, wordWrapWidth: w }, g);
			yy += 40 + Math.ceil(m.rules.length / 50) * 14;
		}

		/* Werte-Block aus dem Feld des Charakters — nur belegte Slots zeigen */
		const field = this.fieldOf(a);
		if (field) {
			const val = a.fieldRead(field, "value");
			const min = a.fieldRead(field, "min");
			const max = a.fieldRead(field, "max");
			const steps = a.fieldRead(field, "steps");
			const rows = [];
			if (val) rows.push("Wert: " + val + (max ? "  (Max " + max + ")" : ""));
			else if (max) rows.push("Max: " + max);
			if (min) rows.push("Min: " + min);
			if (steps !== "" && Number(steps) >= 0) rows.push("Countdown: noch " + steps + " Kampftakte");
			this.game.add.text(x, yy, "Werte", { font: "bold 12px Arial", fill: C.text }, g);
			this.game.add.text(x, yy + 18, rows.join("\n") || field,
				{ font: "12px Courier New", fill: "#4fc9a8", wordWrap: true, wordWrapWidth: w }, g);
		}
	}
}

/*
*	RenJS-Plugin-Huelle — greift nur im echten Spiel.
*	Story-Aufruf:  call ATTRIBUTES: {"action": "show"}
*/
if (typeof RenJS !== "undefined" && typeof STN !== "undefined") {

	class ATTRIBUTES extends RenJS.Plugin {

		onInit() {
			this.view = new AttributesView(this.game);

			this.game.gui.bindingActions["showAttributes"] = () => this.view.toggle();

			const code = (typeof Phaser.KeyCode !== "undefined" && Phaser.KeyCode.F9)
				|| (Phaser.Keyboard && Phaser.Keyboard.F9) || 120;
			this.game.input.keyboard.addKey(code).onDown.add(() => this.view.toggle());
		}

		onCall(params) {
			switch (params.action) {
				case "show": this.view.show(); break;
				case "hide": this.view.hide(); break;
			}
			if (!params.async) this.game.resolveAction();
		}
	}

	STN.ADDPLUGIN["ATTRIBUTES"] = ATTRIBUTES;
}

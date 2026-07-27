/*
 *	ComboCards — Anzeige der verfügbaren Combo-Karten (Grafik-Mockup)
 *
 *	Datenfluss wie beim Inventar über die RenJS-var-Mechanik:
 *	    game.managers.logic.vars.comboCards = [ <element_model>, ... ]
 *	Die View bekommt nur einen Getter auf die Kartenliste — so ist sie
 *	auch für andere Ideen (Rezepte, Manöver, ...) wiederverwendbar.
 *
 *	Aufbau: Kartenreihe oben (mit Blätter-Pfeilen links/rechts),
 *	darunter eine feste Detailzone — Klick auf eine Karte wählt sie aus,
 *	die Schritte liegen dort horizontal wie eine Combo-Zeitleiste.
 *
 *	Standalone testbar über test_combo_cards.html (ohne RenJS-Boot).
 */

class ComboCardsView {

	// Farbwelt — angelehnt an Inventory.js (0x222222 / #fffdc1 / #f5c842)
	static COLORS = {
		overlay:   0x000000,
		panel:     0x1c1c22,
		card:      0x25252d,
		attack:    0xc94f4f,
		utility:   0x4fc9a8,
		neutral:   0x8a8a96,
		gold:      0xf5c842,
		text:      "#ffffff",
		soft:      "#fffdc1",
		dim:       "#9a9aa4",
		mono:      "#f5c842"
	};

	// Kategorien: Farbe fürs Kopfband/Rahmen, Piktogramm wird gezeichnet.
	// actionType (rot/türkis) bleibt den Schritten vorbehalten — außen sagt
	// die Karte WAS sie ist, innen WIE sich die Schritte verhalten.
	// Farben mit deutlichen HELLIGKEITS-Unterschieden gestaffelt (STW ist
	// farbenblind — Blau/Violett gleicher Helligkeit sind ununterscheidbar);
	// das Piktogramm ist der Primärschlüssel, Farbe nur Unterstützung.
	static CATEGORIES = {
		"Kampf":        { color: 0xd97b4a },   // Rost, mittel-dunkel
		"Hacking":      { color: 0xe86ad4 },   // Neon-Magenta, hell
		"Picken":       { color: 0x7dae4f },   // Moos-Grün, mittel
		"Wissenschaft": { color: 0x4f8ad9 },   // Stahl-Blau, mittel
		"Medizin":      { color: 0xe9e7e0 },   // Knochenweiß, am hellsten
		"Herstellung":  { color: 0xb5893c },   // Messing, dunkler als Badge-Gold
		"Admin":        { color: 0x9aa0ad }    // Systemsilber — Meta-Ebene, kein Spielinhalt
	};

	// Aufteilung für 800x600
	static LAYOUT = {
		headerH: 50,
		strip:  { y: 66, cardW: 150, cardH: 186, gap: 16, visible: 4, left: 56, raise: 8 },
		detail: { x: 20, y: 272, w: 760, h: 292 }
	};

	// Mockup-Daten für die Grafikphase: echte Kuschelkurs-Karte aus
	// strangerpunk.odysseey_elements + erfundene Karten für alle Zustände.
	// Fliegt raus, sobald die Karten aus der DB kommen.
	static DEMO = [
		{
			"name": "Kuschelkurs",
			"description": "Der Angreifer steht nahe seines Gegners und hält Deckung um dann eine Kombination aus Ellenbogen und Waffe/Faust zu schlagen.\n(Gegen stehende Zweibeiner)",
			"category": "Kampf", "subcategory": "gegen Zweibeiner",
			"style": "", "mode": "", "skillRequirement": [], "stamina": 0,
			"sequence": [
				{ "step": 1, "action": "Eindringen in die Verteidigungsposition des Gegners. (ATK -2, DEF +0) ", "atk": -2, "def": 0, "stamina": 1, "roll": "", "abortOnFailure": false, "effect": [] },
				{ "step": 2, "action": "Aus halb geöffneter Deckung Ellenbogenschlag aufwärts (ATK+3,DEF+1)", "atk": 3, "def": 1, "stamina": 2, "roll": "", "abortOnFailure": false, "effect": ["hp:-1-0.5o", "stamina:-3-o"] },
				{ "step": 3, "action": "Der Folgeschlag zieht die Waffe/Faust durch das Gesicht des Angegriffenen. ", "atk": 4, "def": 2, "stamina": 2, "roll": "", "abortOnFailure": false, "effect": ["hp:-2w+o", "stamina:-1-o", "lost-eye:0.1"] }
			]
		},
		{
			"name": [{ "text": "Fintenstoß", "language": "de" }, { "text": "Feint Thrust", "language": "en" }],
			"description": [{ "text": "Eine angetäuschte Blöße lockt den Gegner aus der Deckung, der Konter folgt sofort.", "language": "de" }],
			"category": "Kampf", "subcategory": "gegen Zweibeiner",
			"style": "Klinge", "mode": "Duell", "stamina": 1,
			"sequence": [
				{ "step": 1, "actionType": "utility", "action": "Blöße antäuschen, Gegner zieht nach.", "atk": 0, "def": -1, "stamina": 1, "roll": "", "abortOnFailure": true, "effect": [], "onFail": ["hp:-1", "stamina:-1"] },
				{ "step": 2, "actionType": "attack", "action": "Konterstoß in die offene Seite.", "atk": 4, "def": 0, "stamina": 2, "roll": "", "abortOnFailure": false, "effect": ["hp:-2w+o", "bleed:0.25"] }
			]
		},
		{
			"name": "Deckung aufbrechen",
			"description": "Mit der Schulter in den Schildarm, dann Übergriff über die gesunkene Deckung.",
			"category": "Kampf", "subcategory": "gegen gepanzerte Einheiten",
			"style": "Nahkampf", "mode": "", "stamina": 0,
			"sequence": [
				{ "step": 1, "actionType": "utility", "action": "Schulterdruck gegen den Schildarm.", "atk": -1, "def": 1, "stamina": 2, "roll": "", "abortOnFailure": false, "effect": ["stamina:-2"] },
				{ "step": 2, "actionType": "utility", "action": "Deckung nach unten hebeln.", "atk": 0, "def": 0, "stamina": 1, "roll": "", "abortOnFailure": true, "effect": [] },
				{ "step": 3, "actionType": "attack", "action": "Übergriff auf Kopf/Schulter.", "atk": 3, "def": -1, "stamina": 2, "roll": "", "abortOnFailure": false, "effect": ["hp:-1w+o", "stagger:0.3"] }
			]
		},
		{
			"name": "Schulterwurf",
			"description": "Griff, Drehung, Wurf — braucht die Ability „Ringen II“.",
			"category": "Kampf", "subcategory": "gegen Zweibeiner",
			"style": "Wurf", "mode": "", "stamina": 1, "_locked": true,
			"sequence": [
				{ "step": 1, "actionType": "utility", "action": "Griff am Arm sichern.", "atk": 0, "def": 0, "stamina": 1, "roll": "", "abortOnFailure": true, "effect": [] },
				{ "step": 2, "actionType": "attack", "action": "Eindrehen und Wurf über die Schulter.", "atk": 2, "def": -2, "stamina": 3, "roll": "", "abortOnFailure": false, "effect": ["hp:-1-o", "prone:1"] }
			]
		},
		{
			"name": "Hieb von oben",
			"description": "Einfacher, gerader Hieb — bewusst OHNE Kategorie, zeigt den Fallback-Zustand.",
			"style": "Klinge", "mode": "", "stamina": 0,
			"sequence": [
				{ "step": 1, "actionType": "attack", "action": "Hieb aus der hohen Auslage.", "atk": 2, "def": 0, "stamina": 1, "roll": "", "abortOnFailure": false, "effect": ["hp:-1w"] }
			]
		},
		{
			"name": "Brute-Force-Spike",
			"description": "Roher Passwort-Sturm gegen ein müdes Terminal. Laut, schnell, hinterlässt Spuren.",
			"category": "Hacking", "subcategory": "Terminals",
			"style": "ICE", "mode": "", "stamina": 0,
			"sequence": [
				{ "step": 1, "actionType": "utility", "action": "Port scannen, Dienst wählen.", "atk": 0, "def": 0, "stamina": 1, "roll": "", "abortOnFailure": true, "effect": [] },
				{ "step": 2, "actionType": "attack", "action": "Wörterbuch-Sturm auf den Login.", "atk": 3, "def": -2, "stamina": 2, "roll": "", "abortOnFailure": false, "effect": ["lock:0", "alarm:0.3"] }
			]
		},
		{
			"name": "Zylinder flüstern",
			"description": "Spannung halten, Stifte einzeln setzen — Geduld statt Gewalt.",
			"category": "Picken", "subcategory": "Zylinderschlösser",
			"style": "", "mode": "leise", "stamina": 0,
			"sequence": [
				{ "step": 1, "actionType": "utility", "action": "Spanner setzen, Kernspannung aufbauen.", "atk": 0, "def": 0, "stamina": 1, "roll": "", "abortOnFailure": true, "effect": [] },
				{ "step": 2, "actionType": "utility", "action": "Stifte der Reihe nach über die Scherlinie heben.", "atk": 0, "def": 0, "stamina": 1, "roll": "", "abortOnFailure": false, "effect": ["lock:0"] }
			]
		},
		{
			"name": "Feldanalyse",
			"description": "Probe nehmen, Reagenz dazu, aus der Färbung lesen, womit man es zu tun hat.",
			"category": "Wissenschaft", "subcategory": "Chemie",
			"style": "", "mode": "", "stamina": 0,
			"sequence": [
				{ "step": 1, "actionType": "utility", "action": "Probe sichern und vorbereiten.", "atk": 0, "def": 0, "stamina": 1, "roll": "", "abortOnFailure": false, "effect": [] },
				{ "step": 2, "actionType": "utility", "action": "Reagenz zugeben, Reaktion deuten.", "atk": 0, "def": 0, "stamina": 1, "roll": "", "abortOnFailure": false, "effect": ["insight:1"] }
			]
		},
		{
			"name": "Druckverband",
			"description": "Wunde komprimieren, fixieren, weiterkämpfen — schön ist anders, aber es hält.",
			"category": "Medizin", "subcategory": "Erste Hilfe",
			"style": "", "mode": "", "stamina": 0,
			"sequence": [
				{ "step": 1, "actionType": "utility", "action": "Wunde freilegen und komprimieren.", "atk": 0, "def": -1, "stamina": 1, "roll": "", "abortOnFailure": true, "effect": ["bleed:0"] },
				{ "step": 2, "actionType": "utility", "action": "Verband anlegen und fixieren.", "atk": 0, "def": 0, "stamina": 1, "roll": "", "abortOnFailure": false, "effect": ["hp:+2"] }
			]
		},
		{
			"name": "Feldreparatur",
			"description": "Zahnräder, Draht und Flüche — die Ausrüstung hält eine Szene länger.",
			"category": "Herstellung", "subcategory": "Ausrüstung",
			"style": "", "mode": "", "stamina": 0,
			"sequence": [
				{ "step": 1, "actionType": "utility", "action": "Schaden begutachten, Teile richten.", "atk": 0, "def": 0, "stamina": 2, "roll": "", "abortOnFailure": false, "effect": ["armor:+1"] }
			]
		}
	];

	/* --------- geteilte UI-Bausteine (nutzt auch Inventory.js) --------- */

	// Abgerundetes Panel im gemeinsamen Stil
	static panel(game, group, x, y, w, h, borderColor, borderAlpha = 0.8) {
		const C = ComboCardsView.COLORS;
		let p = game.add.graphics(x, y, group || undefined); // null → World
		p.lineStyle(2, borderColor ?? C.neutral, borderAlpha);
		p.beginFill(C.panel, 0.95);
		p.drawRoundedRect(0, 0, w, h, 12);
		p.endFill();
		return p;
	}

	// Gezeichnetes Exit-Kreuz — kein Font/Emoji, sieht überall gleich aus
	static addCloseButton(game, parent, onClick, x, y) {
		const C = ComboCardsView.COLORS;
		const btn = game.add.group(parent);
		btn.x = x ?? game.width - 30;
		btn.y = y ?? 28;
		let g = game.add.graphics(0, 0, btn);
		g.lineStyle(2, C.attack, 1);
		g.beginFill(C.panel, 0.92);
		g.drawCircle(0, 0, 36);
		g.endFill();
		g.lineStyle(3, 0xff6666, 1);
		g.moveTo(-7, -7); g.lineTo(7, 7);
		g.moveTo(7, -7);  g.lineTo(-7, 7);
		g.inputEnabled = true;
		g.hitArea = new Phaser.Circle(0, 0, 44);
		g.input.useHandCursor = true;
		g.events.onInputUp.add(onClick);
		g.events.onInputOver.add(() => btn.scale.set(1.15));
		g.events.onInputOut.add(() => btn.scale.set(1));
		return btn;
	}

	constructor(game, cardsGetter, lang = "de") {
		this.game = game;
		this.cardsGetter = cardsGetter;   // () => [ element_model, ... ]
		this.lang = lang;
		this.visible = false;
		this.group = null;        // Rahmen + Titelleiste
		this.stripGroup = null;   // Kartenreihe + Pfeile
		this.detailGroup = null;  // Detailzone unter den Karten
		this.pageStart = 0;       // erster sichtbarer Karten-Index
		this.selected = null;     // aktuell gewählte Karte
	}

	/* ------------------------------------------------ Daten-Helfer */

	// LanguageArray: string ODER [{text, language}] → string
	langText(value) {
		if (value == null) return "";
		if (typeof value === "string") return value;
		if (Array.isArray(value)) {
			const hit = value.find(e => e.language === this.lang) || value[0];
			return hit ? hit.text : "";
		}
		return String(value);
	}

	typeColor(actionType) {
		const C = ComboCardsView.COLORS;
		if (actionType === "attack") return C.attack;
		if (actionType === "utility") return C.utility;
		return C.neutral;
	}

	categoryColor(category) {
		return ComboCardsView.CATEGORIES[category]?.color ?? ComboCardsView.COLORS.neutral;
	}

	// Gezeichnete Piktogramme (16px-Box um x/y) — bewusst keine Emojis
	drawCategoryIcon(category, x, y, stroke, g) {
		let ic = this.game.add.graphics(x, y, g);
		ic.lineStyle(2, stroke, 1);
		switch (category) {
			case "Kampf":        // Schwert (Klinge, Parierstange, Knauf) — bewusst kein ✕
				ic.moveTo(-2, 2); ic.lineTo(6, -6);      // Klinge
				ic.moveTo(-5, -1); ic.lineTo(1, 5);      // Parierstange
				ic.moveTo(-2, 2); ic.lineTo(-5, 5);      // Griff
				ic.lineStyle(0);
				ic.beginFill(stroke, 1);
				ic.drawCircle(-5, 5, 4);                 // Knauf
				ic.endFill();
				break;
			case "Hacking":      // </>
				ic.moveTo(-3, -5); ic.lineTo(-7, 0); ic.lineTo(-3, 5);
				ic.moveTo(3, -5);  ic.lineTo(7, 0);  ic.lineTo(3, 5);
				ic.moveTo(1, -6);  ic.lineTo(-1, 6);
				break;
			case "Picken":       // Schlüsselloch
				ic.drawCircle(0, -2, 8);
				ic.lineStyle(0);
				ic.beginFill(stroke, 1);
				ic.drawPolygon([-2, 0, 2, 0, 4, 7, -4, 7]);
				ic.endFill();
				break;
			case "Wissenschaft": // Erlenmeyerkolben
				ic.moveTo(-3, -7); ic.lineTo(3, -7);
				ic.moveTo(-2, -7); ic.lineTo(-2, -2); ic.lineTo(-6, 6);
				ic.moveTo(2, -7);  ic.lineTo(2, -2);  ic.lineTo(6, 6);
				ic.moveTo(-6, 6);  ic.lineTo(6, 6);
				break;
			case "Medizin":      // Kreuz
				ic.lineStyle(0);
				ic.beginFill(stroke, 1);
				ic.drawRect(-2, -7, 4, 14);
				ic.drawRect(-7, -2, 14, 4);
				ic.endFill();
				break;
			case "Admin":        // Terminal-Prompt >_
				ic.moveTo(-7, -5); ic.lineTo(-2, 0); ic.lineTo(-7, 5);
				ic.moveTo(1, 5);   ic.lineTo(7, 5);
				break;
			case "Herstellung":  // Zahnrad
				ic.drawCircle(0, 0, 10);
				for (let a = 0; a < 8; a++) {
					const w = a * Math.PI / 4;
					ic.moveTo(Math.cos(w) * 5, Math.sin(w) * 5);
					ic.lineTo(Math.cos(w) * 8, Math.sin(w) * 8);
				}
				ic.lineStyle(0);
				ic.beginFill(stroke, 1);
				ic.drawCircle(0, 0, 4);
				ic.endFill();
				break;
			default:             // unbekannt: schlichter Punkt
				ic.beginFill(stroke, 1);
				ic.drawCircle(0, 0, 6);
				ic.endFill();
		}
		return ic;
	}

	// Gesamt-Stamina: Kartenkosten + Summe der Schrittkosten
	totalStamina(card) {
		const steps = card.sequence || [];
		return (card.stamina || 0) + steps.reduce((s, st) => s + (st.stamina || 0), 0);
	}

	sumField(card, field) {
		return (card.sequence || []).reduce((s, st) => s + (st[field] || 0), 0);
	}

	fmtMod(n) { return (n >= 0 ? "+" : "") + n; }

	/* ------------------------------------------------ Sichtbarkeit */

	show() {
		this.hide();
		this.group = this.game.add.group();
		this.drawFrame();
		this.pageStart = 0;
		const cards = this.cardsGetter() || [];
		this.selected = cards[0] || null;
		this.redrawStrip();
		this.renderDetail(this.selected);
		this.visible = true;
	}

	hide() {
		if (this.group)       { this.group.destroy(true);       this.group = null; }
		if (this.stripGroup)  { this.stripGroup.destroy(true);  this.stripGroup = null; }
		if (this.detailGroup) { this.detailGroup.destroy(true); this.detailGroup = null; }
		this.combatHintText = null;   // mit der group zerstoert
		this.visible = false;
	}

	select(card) {
		this.selected = card;
		this.redrawStrip();
		this.renderDetail(card);
	}

	page(dir) {
		const cards = this.cardsGetter() || [];
		const maxStart = Math.max(0, cards.length - ComboCardsView.LAYOUT.strip.visible);
		const next = Math.min(maxStart, Math.max(0, this.pageStart + dir));
		if (next === this.pageStart) return;
		this.pageStart = next;
		this.redrawStrip();
	}

	/* ------------------------------------------------ Rahmen */

	drawFrame() {
		const C = ComboCardsView.COLORS;
		const L = ComboCardsView.LAYOUT;
		const g = this.group;

		// Abdunkeln der Szene
		let dim = this.game.add.graphics(0, 0, g);
		dim.beginFill(C.overlay, 0.72);
		dim.drawRect(0, 0, this.game.width, this.game.height);
		dim.endFill();

		// Titelleiste
		let head = this.game.add.graphics(0, 0, g);
		head.beginFill(C.panel, 0.95);
		head.drawRect(0, 0, this.game.width, L.headerH);
		head.endFill();
		this.game.add.text(L.detail.x, 12, "Combo-Karten",
			{ font: "bold 22px Arial", fill: C.soft }, g);

		// Schließen oben rechts — gezeichnetes Kreuz, geteilt mit dem Inventar
		ComboCardsView.addCloseButton(this.game, g, () => this.hide(), this.game.width - 28, 25);

		// Bedienhinweis (nur Mockup)
		this.game.add.text(this.game.world.centerX, this.game.height - 22,
			"Klick: auswählen   ·   Doppelklick: Karte vorbereiten",
			{ font: "12px Arial", fill: C.dim }, g).anchor.set(0.5, 0);

		// [combat-queue] Kampf-Aufforderung oben ins Kopfband
		this.updateCombatHint();
	}

	/* [combat-queue] Zeigt im Kopfband, dass bzw. wie viele Karten im Kampf zu
	   waehlen sind (vars.requiredCards vs. eingereihte owner.combatQueue). Live
	   aktualisiert beim Einreihen (onCardDoubleClick) und beim Oeffnen. */
	updateCombatHint() {
		if (this.combatHintText)  { this.combatHintText.destroy();  this.combatHintText = null; }
		if (this.combatStatsText) { this.combatStatsText.destroy(); this.combatStatsText = null; }
		if (!this.group) return;
		const required = this.game.managers.logic.vars.requiredCards || 0;
		if (required <= 0) return;
		const owner = this.game.pluginsRJS?.INVENTORY?.owner;
		const n = owner?.combatQueue?.length || 0;
		const genug = n >= required;
		/* [rundenzaehler] Der Client zaehlt in vars.kampfRunde selbst mit
		   (stn_e-Kampflauscher) — hier wird er nur sichtbar. */
		const runde = this.game.managers.logic.vars.kampfRunde || 0;
		const kopf = runde > 0 ? "Kampf · Runde " + runde : "Kampf";
		/* Aufgaben-Zeile: sagt, was ALS NAECHSTES zu tun ist — Vorläufer der
		   Moderations-Automat-Anzeige. Türkis/Bernstein, Text trägt die Bedeutung. */
		let text;
		if (n === 0)          text = kopf + " — Du hast noch keine Karten gesetzt (Doppelklick wählt, " + required + " nötig)";
		else if (!genug)      text = kopf + " — " + n + " von " + required + " gesetzt, wähle weiter";
		else                  text = kopf + " — genug gewählt (" + n + "/" + required + "), warte auf den Takt";
		this.combatHintText = this.game.add.text(this.game.world.centerX, 15, text,
			{ font: "bold 15px Arial", fill: genug ? "#4fc9a8" : "#f5c842" }, this.group);
		this.combatHintText.anchor.set(0.5, 0);

		/* [werte-leiste] hp/stamina/Kampf-Folgen des eigenen Kaempfers direkt
		   im Kopfband: das Panel ueberlagert das HUD (gewollt), aber die
		   Zahlen sind kampfentscheidend (STW-Punkt 15.07.). Folgen = Attribute
		   OHNE type (bleeding, confusion, ...) samt value aus dem Feld-String;
		   Grundattribute (fight/mind/PlayerType) gehoeren nicht in die Zeile.
		   Aufgefrischt mit jedem kampf-Kommando + beim Einreihen. */
		if (owner && owner.attributeValue) {
			const hp = owner.attributeValue("health");
			const st = owner.attributeValue("stamina");
			const folgen = (owner.attributes || [])
				.filter((a) => !(a.element_model && a.element_model.type))
				.map((a) => {
					const kurz = String(a.DocumentID || "?").split(".").pop();
					const wert = (a.fieldRead && owner.attributeField)
						? a.fieldRead(owner.attributeField(a), "value") : "";
					return wert !== "" ? kurz + " " + wert : kurz;
				});
			const zeile = "HP " + hp + "   ·   Stamina " + st
				+ (folgen.length ? "   ·   " + folgen.join(", ") : "");
			this.combatStatsText = this.game.add.text(this.game.world.centerX, 36, zeile,
				{ font: "bold 13px Arial", fill: "#e8e8ee" }, this.group);
			this.combatStatsText.anchor.set(0.5, 0);
		}
	}

	/* [combat-queue] 1-basierte Position der Karte in der Queue des Spielers,
	   0 = nicht eingereiht. Match per NAME (Queue hält {card, step}-Einträge,
	   displayModel-Identität ist nicht garantiert). */
	queuePos(card) {
		const q = this.game.pluginsRJS?.INVENTORY?.owner?.combatQueue || [];
		const i = q.findIndex((e) => ((e.card && e.card.name) || e.name) === card.name);
		return i < 0 ? 0 : i + 1;
	}

	/* ------------------------------------------------ Kartenreihe */

	redrawStrip() {
		const C = ComboCardsView.COLORS;
		const S = ComboCardsView.LAYOUT.strip;
		if (this.stripGroup) this.stripGroup.destroy(true);
		const g = this.stripGroup = this.game.add.group();

		const cards = this.cardsGetter() || [];

		if (!cards.length) {
			this.game.add.text(this.game.world.centerX, S.y + 80, "Keine Karten verfügbar",
				{ font: "16px Arial", fill: C.dim }, g).anchor.set(0.5, 0);
			return;
		}

		// Blätter-Pfeile links/rechts der Reihe
		const cy = S.y + S.cardH / 2;
		this.drawArrow(18, cy, -1, this.pageStart > 0, g);
		this.drawArrow(this.game.width - 18, cy, 1,
			this.pageStart + S.visible < cards.length, g);

		// sichtbarer Ausschnitt
		cards.slice(this.pageStart, this.pageStart + S.visible).forEach((card, i) => {
			const x = S.left + i * (S.cardW + S.gap);
			this.drawMiniCard(card, x, S.y, g);
		});

		// Positionsanzeige in der Titelleiste (nur wenn geblättert werden kann)
		if (cards.length > S.visible)
			this.game.add.text(this.game.width - 56, 20,
				(this.pageStart + 1) + "–" + Math.min(this.pageStart + S.visible, cards.length) +
				" von " + cards.length,
				{ font: "12px Arial", fill: C.dim }, g).anchor.set(1, 0);
	}

	// Dreieckiger Blätter-Pfeil — passend zu den gezeichneten Flächen
	drawArrow(x, y, dir, enabled, g) {
		const C = ComboCardsView.COLORS;
		const w = 22, h = 46;
		let tri = this.game.add.graphics(x, y, g);
		tri.beginFill(enabled ? C.gold : C.neutral, enabled ? 1 : 0.35);
		tri.drawPolygon([dir * -w / 2, -h / 2,  dir * -w / 2, h / 2,  dir * w / 2, 0]);
		tri.endFill();
		if (!enabled) return;
		tri.inputEnabled = true;
		tri.hitArea = new Phaser.Rectangle(-w, -h / 2 - 8, w * 2, h + 16);
		tri.input.useHandCursor = true;
		tri.events.onInputUp.add(() => this.page(dir), this);
	}

	drawMiniCard(card, x, y, g) {
		const C = ComboCardsView.COLORS;
		const S = ComboCardsView.LAYOUT.strip;
		const steps = card.sequence || [];
		const locked = !!card._locked;   // später: skillRequirement gegen Character-Abilities
		const isSel = (card === this.selected);
		if (isSel) y -= S.raise;         // gewählte Karte hebt sich aus der Reihe

		// Kartenkörper — Rahmen in Kategoriefarbe (Auswahl: gold)
		const catColor = this.categoryColor(card.category);
		let body = this.game.add.graphics(x, y, g);
		body.lineStyle(isSel ? 3 : 2,
			isSel ? C.gold : (locked ? C.neutral : catColor), 1);
		body.beginFill(C.card, isSel ? 1 : 0.92);
		body.drawRoundedRect(0, 0, S.cardW, S.cardH, 10);
		body.endFill();

		// Kopfband in Kategoriefarbe mit Piktogramm
		if (card.category) {
			let band = this.game.add.graphics(x, y, g);
			band.beginFill(catColor, locked ? 0.5 : 1);
			band.drawRoundedRect(1, 1, S.cardW - 2, 24, 9);
			band.drawRect(1, 13, S.cardW - 2, 12);
			band.endFill();
			this.drawCategoryIcon(card.category, x + 14, y + 13, 0x1c1c22, g);
			this.game.add.text(x + 27, y + 6, card.category,
				{ font: "bold 11px Arial", fill: "#1c1c22" }, g);
		}

		// Name (unter dem Band)
		const nameY = card.category ? y + 30 : y + 8;
		this.game.add.text(x + 10, nameY, this.langText(card.name),
			{ font: "bold 14px Arial", fill: locked ? C.dim : C.text,
			  wordWrap: true, wordWrapWidth: S.cardW - 44 }, g);

		// [combat-queue] Reihenfolge-Badge: eingereihte Karten tragen ihre
		// Queue-Position (1, 2, …) oben rechts — so erinnert man die Abfolge.
		const qPos = this.queuePos(card);
		if (qPos > 0) {
			let qb = this.game.add.graphics(x + S.cardW - 16, y + 13, g);
			qb.beginFill(0x4fc9a8, 1);
			qb.drawCircle(0, 0, 24);
			qb.endFill();
			this.game.add.text(x + S.cardW - 16, y + 13, String(qPos),
				{ font: "bold 13px Arial", fill: "#1c1c22" }, g).anchor.set(0.5);
		}

		// Stamina-Badge rechts, unterm Band
		let badge = this.game.add.graphics(x + S.cardW - 21, y + 44, g);
		badge.beginFill(locked ? C.neutral : C.gold, 1);
		badge.drawCircle(0, 0, 28);
		badge.endFill();
		this.game.add.text(x + S.cardW - 21, y + 44, String(this.totalStamina(card)),
			{ font: "bold 13px Arial", fill: "#1c1c22" }, g).anchor.set(0.5);

		// Schritt-Streifen: ein Block pro Schritt, gefärbt nach actionType
		const bw = 22, bh = 26, bx = x + 10, by = y + 88;
		steps.forEach((st, i) => {
			let block = this.game.add.graphics(bx + i * (bw + 5), by, g);
			block.beginFill(locked ? C.neutral : this.typeColor(st.actionType), 0.9);
			block.drawRoundedRect(0, 0, bw, bh, 4);
			block.endFill();
			this.game.add.text(bx + i * (bw + 5) + bw / 2, by + bh / 2, String(st.step ?? i + 1),
				{ font: "bold 12px Arial", fill: "#1c1c22" }, g).anchor.set(0.5);
		});

		// Summen ATK/DEF
		this.game.add.text(bx, y + 126,
			"ATK Σ" + this.fmtMod(this.sumField(card, "atk")) +
			"  DEF Σ" + this.fmtMod(this.sumField(card, "def")),
			{ font: "12px Arial", fill: locked ? C.dim : C.soft }, g);

		// Fußzeile: Unterkategorie (Details zeigen den Rest)
		const meta = card.subcategory || [card.style, card.mode].filter(v => v).join(" · ");
		if (meta) this.game.add.text(bx, y + S.cardH - 24, meta,
			{ font: "10px Arial", fill: C.dim,
			  wordWrap: true, wordWrapWidth: S.cardW - 20 }, g);

		// Sperre (Skill-Anforderung nicht erfüllt)
		if (locked) {
			let shade = this.game.add.graphics(x, y, g);
			shade.beginFill(0x000000, 0.45);
			shade.drawRoundedRect(0, 0, S.cardW, S.cardH, 10);
			shade.endFill();
			this.game.add.text(x + S.cardW / 2, y + S.cardH / 2, "🔒",
				{ font: "26px Arial" }, g).anchor.set(0.5);
		}

		// Klick wählt aus, Doppelklick bereitet vor — Muster aus Inventory.js
		body.inputEnabled = true;
		body.hitArea = new Phaser.Rectangle(0, 0, S.cardW, S.cardH);
		body.input.useHandCursor = true;
		body._lastClickTime = 0;
		const DOUBLE_CLICK_DELAY = 300;
		body.events.onInputUp.add((gfx) => {
			const now = this.game.time.now;
			if (now - gfx._lastClickTime < DOUBLE_CLICK_DELAY) {
				this.onCardDoubleClick(card);
				gfx._lastClickTime = 0;
			} else {
				this.select(card);
				gfx._lastClickTime = now;
			}
		}, this);
	}

	onCardDoubleClick(card) {
		if (card._locked) { this.toast("Anforderung nicht erfüllt"); return; }
		if (card.category === "Admin") { this.playAdminCard(card); return; }

		// [combat-queue] Im Kampf (requiredCards>0) wird eingereiht statt sofort
		// aufgeloest — der Takt loest die Queue spaeter schrittweise. Sonst wie bisher.
		const required = this.game.managers.logic.vars.requiredCards || 0;
		const owner = this.game.pluginsRJS?.INVENTORY?.owner;
		if (required > 0 && owner && owner.enqueueCard) {
			const n = owner.enqueueCard(card);
			this.toast("„" + this.langText(card.name) + "“ eingereiht (" + n + "/" + required + ")");
			this.updateCombatHint(); // shows text on the top of the pannel
			this.redrawStrip();      // Reihenfolge-Badge sofort sichtbar

			/* [moderator] Kartenlage an den Raum melden — der Fuehrende gibt den
			   Schlag erst frei, wenn alle Kaempfer genug Karten liegen haben.
			   Suchwort "bereit". */
			if (de.faehub.poller && owner.position) {
				const tag = de.faehub.userTag
					?? new URLSearchParams(window.location.search).get('als') ?? "admin";
				de.faehub.poller.sendMessage({ "ID_Name": owner.position, "ID_From": tag,
					"command": "bereit", "param": JSON.stringify({ name: owner.name, n }) })
					.catch((err) => console.warn("bereit: Meldung fehlgeschlagen —", err.message));
			}
			return;
		}
		this.runCardProcess(card);
	}

	/*
	*	DIE Stellschraube: Erfolgsregel eines Schritts. Bewusst eine einzige
	*	pure Funktion — Regelaenderungen passieren HIER und nirgendwo sonst.
	*	v1: Erfolg wenn Wurf + atk >= Verteidigungsschwelle des Ziels;
	*	Overkill o = Ueberschuss. Positionsregel v1: gleicher Ort = Nahkampf
	*	(die Zielwahl bietet nur an, wer in der Ortsliste steht).
	*/
	static checkSuccess(step, roll, schwelle) {
		const summe = roll + (step.atk || 0);
		return { erfolg: summe >= schwelle, o: Math.max(0, summe - schwelle) };
	}

	/*
	*	Kartenprozess (Zeltlager-Modus): Wuerfelergebnis und Position
	*	zueinander. Eingaben v1 per prompt (Preis-aendern-Muster) — der
	*	Spielleiter kennt Waffe und Verteidigung; w/def kommen spaeter aus
	*	den Equipment-Slots, ohne dass sich der Prozess aendert.
	*	Verteilung der Wirkungen: target-> Ziel, self-> Spieler, via
	*	sendEffects (global, speichern nur der Aktive). Suchwort "Prozess:".
	*/
	runCardProcess(card) {
		const fx = de.faehub?.effects;
		const owner = this.game.pluginsRJS?.INVENTORY?.owner;
		if (!fx || !owner) { this.toast("\u201e" + this.langText(card.name) + "\u201c vorbereitet (Demo — kein Spielkontext)"); return; }
		if (!owner.currentPlace) { this.toast("Du stehst nirgends — kein Ziel in Reichweite"); return; }

		/* Zielwahl: wer mit mir am Ort steht (Position zueinander, v1: Nahkampf) */
		const kandidaten = owner.currentPlace.giveCharactersAtPosition(owner.position)
			.filter((c) => c !== owner);
		let target = owner;                                   // niemand da -> Selbstuebung
		if (kandidaten.length === 1) target = kandidaten[0];
		else if (kandidaten.length > 1) {
			const liste = kandidaten.map((c, i) => (i + 1) + ": " + c.forename + " " + c.surname + " (" + c.name + ")").join("\n");
			const wahl = parseInt(prompt("Ziel waehlen:\n" + liste, "1"), 10);
			if (!wahl || !kandidaten[wahl - 1]) { this.toast("Kein Ziel — abgebrochen"); return; }
			target = kandidaten[wahl - 1];
		}

		const w = parseFloat(prompt("Waffenschaden w (kommt spaeter aus dem Hand-Slot):", "0")) || 0;
		const schwelle = parseFloat(prompt("Verteidigung des Ziels (Schwelle):", "10"));
		if (isNaN(schwelle)) { this.toast("Keine Schwelle — abgebrochen"); return; }

		console.info("Prozess:", this.langText(card.name), "von", owner.name, "auf", target.name, "(w=" + w + ", Schwelle=" + schwelle + ")");

		for (const step of (card.sequence || [])) {
			/* Wuerfel: Spielleiter sagt die Zahl an; leer = selbst wuerfeln */
			const notation = step.roll && step.roll.trim() !== "" ? step.roll : "d20";
			const eingabe = prompt("Schritt " + step.step + " — " + this.langText(step.action)
				+ "\nWurf (" + notation + "), leer = selbst wuerfeln:", "");
			let roll = parseFloat(eingabe);
			if (isNaN(roll)) roll = fx.rollValue(fx.parseRoll(notation), { w, o: 0, rand: Math.random });

			const { erfolg, o } = ComboCardsView.checkSuccess(step, roll, schwelle);
			const ctx = { w, o, rand: Math.random };
			const entries = erfolg ? (step.effect || []) : (step.onFail || []);
			const { wirkungen, protokoll } = fx.resolveEntries(entries, ctx);

			console.info("Prozess: Schritt", step.step, erfolg ? "ERFOLG" : "misslingt",
				"(Wurf " + roll + " + atk " + (step.atk || 0) + " vs " + schwelle + ", o=" + o + ")");
			protokoll.forEach((z) => console.info("Prozess:  ", z));
			this.toast("Schritt " + step.step + ": " + (erfolg ? "Erfolg" : "misslingt")
				+ (protokoll.length ? " — " + protokoll[0] : ""));

			/* Wirkungen nach Scope trennen und verteilen */
			const anZiel = wirkungen.filter((x) => x.scope !== "self");
			const anSelbst = wirkungen.filter((x) => x.scope === "self");
			if (anZiel.length) fx.sendEffects(target.name, anZiel, owner.name);
			if (anSelbst.length) fx.sendEffects(owner.name, anSelbst, owner.name);

			/* Schritt-Kosten (step.stamina): bewusst noch NICHT automatisch
			   verrechnet — Vorzeichen-Konvention klaert die Takt-Runde */

			if (!erfolg && step.abortOnFailure) {
				this.toast("Combo abgebrochen (Schritt " + step.step + ")");
				console.info("Prozess: abortOnFailure — Kette endet");
				break;
			}
		}
	}

	/* Admin-Karten wirken sofort statt "vorbereitet" zu werden: jeder
	   spawn-Schritt schickt seine Effekte (spawn:<templateName>) als
	   {command:"spawn"} ins to_do_log. Der Server (route_spawn) KOPIERT
	   die Vorlage (template_1, template_2, ...), setzt sie an die Position
	   des Kartenspielers und kuendigt die Kopie an — ALLE Clients laden
	   sie beim naechsten Poll nach (initSpawnListener in stn_e.js). */
	playAdminCard(card) {
		if (!de.faehub.poller) { this.toast("Kein Poller — Karte wirkungslos"); return; }
		const von = de.faehub.userTag
			?? new URLSearchParams(window.location.search).get('als') ?? "admin";
		/* der Neue erscheint dort, wo der Beschwoerer gerade steht */
		const hier = this.game.pluginsRJS?.INVENTORY?.owner?.position ?? "";
		let gesendet = 0;
		(card.sequence || []).filter((st) => st.actionType === "spawn")
			.forEach((st) => (st.effect || []).forEach((eff) => {
				const trenner = eff.indexOf(":");           // Elementnamen tragen '#', nie ':'
				const ziel = eff.slice(0, trenner), name = eff.slice(trenner + 1);
				if (ziel !== "spawn" || !name) return;
				console.info("spawn:", name, "wird instanziiert (von", von + ", bei", hier + ")");
				de.faehub.poller.sendMessage(
					{ "ID_Name": name, "ID_From": von, "command": "spawn",
					  "param": JSON.stringify({ "template": name, "position": hier }) });
				gesendet++;
			}));
		this.toast(gesendet
			? "„" + this.langText(card.name) + "“ gespielt — " + gesendet + "× spawn"
			: "Admin-Karte ohne spawn-Effekt");
	}

	/* ------------------------------------------------ Detailzone */

	renderDetail(card) {
		const C = ComboCardsView.COLORS;
		const D = ComboCardsView.LAYOUT.detail;
		if (this.detailGroup) this.detailGroup.destroy(true);
		const g = this.detailGroup = this.game.add.group();
		if (!card) return;

		const steps = card.sequence || [];
		const locked = !!card._locked;
		const catColor = this.categoryColor(card.category);

		// Zonenhintergrund — Rahmen in Kategoriefarbe
		let bg = this.game.add.graphics(D.x, D.y, g);
		bg.lineStyle(2, catColor, 0.8);
		bg.beginFill(C.panel, 0.96);
		bg.drawRoundedRect(0, 0, D.w, D.h, 12);
		bg.endFill();

		// Kopf: Piktogramm + Name + Meta links, Stamina-Badge rechts
		let nameX = D.x + 18;
		if (card.category) {
			this.drawCategoryIcon(card.category, D.x + 28, D.y + 24, catColor, g);
			nameX = D.x + 44;
		}
		this.game.add.text(nameX, D.y + 12, this.langText(card.name),
			{ font: "bold 20px Arial", fill: C.soft }, g);
		const meta = [card.category, card.subcategory, card.style, card.mode,
			steps.length + (steps.length === 1 ? " Schritt" : " Schritte")]
			.filter(v => v).join("   ·   ");
		this.game.add.text(D.x + 18, D.y + 38, meta,
			{ font: "12px Arial", fill: C.dim }, g);

		let badge = this.game.add.graphics(D.x + D.w - 40, D.y + 30, g);
		badge.beginFill(C.gold, 1);
		badge.drawCircle(0, 0, 40);
		badge.endFill();
		this.game.add.text(D.x + D.w - 40, D.y + 30, String(this.totalStamina(card)),
			{ font: "bold 18px Arial", fill: "#1c1c22" }, g).anchor.set(0.5);
		this.game.add.text(D.x + D.w - 40, D.y + 54, "Stamina",
			{ font: "10px Arial", fill: C.dim }, g).anchor.set(0.5, 0);

		// Beschreibung
		this.game.add.text(D.x + 18, D.y + 58, this.langText(card.description),
			{ font: "italic 12px Arial", fill: C.dim,
			  wordWrap: true, wordWrapWidth: D.w - 130 }, g);

		// Schritte als horizontale Combo-Zeitleiste
		const n = Math.max(steps.length, 1);
		const gap = 12, innerX = D.x + 16, innerW = D.w - 32;
		const pw = Math.min(240, (innerW - (n - 1) * gap) / n);
		const ph = 138, py = D.y + D.h - ph - 44;
		steps.forEach((st, i) => {
			this.drawStepPanel(st, i, innerX + i * (pw + gap), py, pw, ph, g);
			// Verbindungspfeil zwischen den Schritten
			if (i < steps.length - 1) {
				let link = this.game.add.graphics(innerX + i * (pw + gap) + pw + gap / 2, py + ph / 2, g);
				link.beginFill(C.neutral, 0.9);
				link.drawPolygon([-4, -6, -4, 6, 5, 0]);
				link.endFill();
			}
		});

		// Vorbereiten-Knopf unten rechts in der Zone
		let act = this.game.add.text(D.x + D.w - 18, D.y + D.h - 26,
			locked ? " gesperrt " : " ▶ vorbereiten ",
			{ font: "bold 13px Arial", fill: locked ? C.dim : "#1c1c22",
			  backgroundColor: locked ? "rgba(90,90,100,0.35)" : "#f5c842" }, g);
		act.anchor.set(1, 1);
		if (!locked) {
			act.inputEnabled = true;
			act.input.useHandCursor = true;
			act.events.onInputUp.add(() => this.onCardDoubleClick(card), this);
		}
	}

	drawStepPanel(st, i, x, y, w, h, g) {
		const C = ComboCardsView.COLORS;

		let panel = this.game.add.graphics(x, y, g);
		panel.beginFill(C.card, 0.95);
		panel.drawRoundedRect(0, 0, w, h, 8);
		panel.endFill();

		// abortOnFailure → rote Abbruchkante oben
		if (st.abortOnFailure) {
			let edge = this.game.add.graphics(x, y, g);
			edge.beginFill(C.attack, 1);
			edge.drawRoundedRect(0, 0, w, 5, 2);
			edge.endFill();
		}

		// Schrittkreis, gefärbt nach actionType
		let dot = this.game.add.graphics(x + 20, y + 22, g);
		dot.beginFill(this.typeColor(st.actionType), 1);
		dot.drawCircle(0, 0, 26);
		dot.endFill();
		this.game.add.text(x + 20, y + 22, String(st.step ?? i + 1),
			{ font: "bold 13px Arial", fill: "#1c1c22" }, g).anchor.set(0.5);

		// Werte-Chips rechts oben: ATK / DEF / ST
		const chips = [
			{ label: "ATK " + this.fmtMod(st.atk || 0), color: C.attack },
			{ label: "DEF " + this.fmtMod(st.def || 0), color: C.utility },
			{ label: "ST " + (st.stamina || 0),          color: C.gold }
		];
		chips.forEach((chip, ci) => {
			const cy = y + 8 + ci * 19;
			let cbg = this.game.add.graphics(x + w - 66, cy, g);
			cbg.beginFill(chip.color, 0.25);
			cbg.drawRoundedRect(0, 0, 58, 15, 7);
			cbg.endFill();
			this.game.add.text(x + w - 37, cy + 8, chip.label,
				{ font: "bold 9px Arial", fill: C.soft }, g).anchor.set(0.5);
		});

		// Aktionstext — schmaler, damit er nicht unter die Chips läuft
		const action = this.game.add.text(x + 10, y + 42, this.langText(st.action),
			{ font: "11px Arial", fill: C.text,
			  wordWrap: true, wordWrapWidth: w - 80 }, g);

		// Effekte (rohe Grammatik-Strings — Parser kommt später):
		// ▸ gold = bei Erfolg, ✗ rot = Strafe bei Fehlschlag (onFail)
		let ey = y + 46 + action.height;
		if (st.effect && st.effect.length) {
			const fx = this.game.add.text(x + 10, ey, "▸ " + st.effect.join("\n▸ "),
				{ font: "10px Courier New", fill: C.mono,
				  wordWrap: true, wordWrapWidth: w - 20 }, g);
			ey += fx.height + 2;
		}
		if (st.onFail && st.onFail.length)
			this.game.add.text(x + 10, ey, "✗ " + st.onFail.join("\n✗ "),
				{ font: "10px Courier New", fill: "#e08a8a",
				  wordWrap: true, wordWrapWidth: w - 20 }, g);
	}

	/* ------------------------------------------------ Kleinkram */

	toast(msg) {
		const t = this.game.add.text(this.game.world.centerX, this.game.height - 46, msg,
			{ font: "bold 15px Arial", fill: ComboCardsView.COLORS.soft,
			  backgroundColor: "rgba(0,0,0,0.8)" });
		t.anchor.set(0.5);
		this.game.add.tween(t).to({ alpha: 0 }, 600, Phaser.Easing.Linear.None, true, 1200)
			.onComplete.add(() => t.destroy());
	}
}

/*
 *	RenJS-Plugin-Hülle — greift nur im echten Spiel (renjs.html / gamepage).
 *	Aufruf aus der Story:   call COMBOCARDS: {"action": "show"}
 *	HUD-Button:             binding: showComboCards  (GUI.yaml)
 */
if (typeof RenJS !== "undefined" && typeof STN !== "undefined") {

	class COMBOCARDS extends RenJS.Plugin {

		// Binding wie beim Inventar schon in onInit registrieren,
		// damit der HUD-Button es beim Aufbau findet.
		onInit() {
			// Karten kommen über die var-Mechanik — wiederverwendbar für andere Listen.
			// Solange niemand vars.comboCards setzt, zeigt das Mockup die Demo-Karten.
			this.view = new ComboCardsView(this.game, () => {
				const cards = this.game.managers.logic.vars.comboCards;
				if (cards) return cards;
				console.warn("COMBOCARDS: vars.comboCards nicht gesetzt — zeige Demo-Karten");
				return ComboCardsView.DEMO;
			});

			this.game.gui.bindingActions["showComboCards"] = () => {
				this.view.visible ? this.view.hide() : this.view.show();
			};

			/* Geteilter Toast-Kanal: Effekt-Empfaenger & Co. (stn_e.js) melden
			   Treffer, ohne das Plugin kennen zu muessen. */
			if (typeof de !== "undefined" && de.faehub)
				de.faehub.toast = (msg) => this.view.toast(msg);
		}

		onCall(params) {
			switch (params.action) {
				case "show": this.view.show(); break;
				case "hide": this.view.hide(); break;
			}
			if (!params.async) this.game.resolveAction();
		}
	}

	STN.ADDPLUGIN["COMBOCARDS"] = COMBOCARDS;
}

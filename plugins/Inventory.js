class INVENTORY extends RenJS.Plugin {

    
	onInit(){
		// called after everything is loaded (unless lazyloading), before showing any menu
		// base plugin does nothing

		
		this.tooltip = null; // Im Konstruktor oder onInit()
		this.tooltipTrans = null; // Im Konstruktor oder onInit()
        this.inventory = [];
        this._owner = null;
        this.inventoryGroup = null; // Für visuelle Darstellung
        this.infoGroup = null; // Für visuelle Darstellung        
        this.transferGroup = null;
        this.overlayGroup = null;
        this.visible = false;
        this.listener = [];
        this.chest = [];
        this.sender = null;
        this._expanded = null; // Item, dessen Info-Rahmen aufgeklappt ist
        this._cashflow = 0;
        this._boughtItems = new Set();
        this._snapshotChest = [];
        this._snapshotInventory = [];
        this._exitBtn = null;
        this._confirmBtn = null;
        this._cancelBtn = null;
        this._skrillaLabel = null;
        
//console.debug("Konstruktor:", game);
				console.debug(this.game);
		/*
this.game.input.keyboard.addKey(Phaser.Keyboard.I).onDown.add(() => {
		
		console.debug("i pressed");
		console.debug(this.game.pluginsRJS);
    //let inventoryPlugin = this.game.pluginsRJS.find(p => p instanceof INVENTORY);
    let inventoryPlugin = this.game.pluginsRJS.INVENTORY;
    
    if (inventoryPlugin) {
    	console.debug("plugin");
    	
        if (inventoryPlugin.visible) {
        	console.debug("invisible");
            inventoryPlugin.hideInventory();
        } else {
        	console.debug("visible");
            inventoryPlugin.showInventory();
        }
    }
    
});
        */
	this.game.gui.bindingActions['showInventory'] = ()=>{
    let inventoryPlugin = this.game.pluginsRJS.INVENTORY;
    
    if (inventoryPlugin) {
    	console.debug("plugin");
    	
        if (inventoryPlugin.visible) {
        	console.debug("invisible");
            inventoryPlugin.hideInventory();
        } else {
        	console.debug("visible");
            inventoryPlugin.showInventory();
        }
    }
        }

	}
	
	get owner() { return this._owner; }

set owner(character) {
    if (this._owner) {
        this._owner.onInventoryChanged = null;
        this.removeToListener('onCloseHUDInventory', this._owner);
    }
    this._owner = character;
    if (character) {
        this.inventory = character.shareInventory();
        character.onInventoryChanged = (newInventory) => {
            this.inventory = newInventory;
            if (this.visible) this.updateInventoryDisplay();
        };
        this.addToListener('onCloseHUDInventory', character);
    }
}

addToListener(event, listener)
	{
		
		
		this.listener.push({'event':event, 'listener': listener});
	}

removeToListener(event, listener) {
  this.listener = this.listener.filter(e =>
    // behalte alles, was NICHT (gleiches Event UND gleicher Listener) ist
    e.event !== event || e.listener !== listener
  );
}
	
/*
*	onCloseHUDChest(obj, blub: )
*	onCloseHUDInventory(obj, blub: )
*/

	dispatcher(event, obj, args)
	{
		this.listener.forEach(e => {
				if (
					event === e.event &&                          // gleiches Event
				typeof e.listener[event] === 'function'       // Listener hat die Methode
				) {
				e.listener[event](obj, ...args);               // aufrufen
				}
		});

	}
	
	onStart()
	{
		       	
       	   	   //this.game.managers.logic.vars.set("bar", "foo"); //["@me"] = JSON.parse('{"id":"key", "name":"Schlüssel", "icon":"keyIcon"}');
       	   	   
       	   	   // Inventory is recived by the game logic manager.
       	   	   // No direct contact needet
       	   	   //this.inventory = this.game.managers.logic.vars.inventory;
       	   	   
       	   	   this.createInventoryDisplay();
       	   	   this.createTransferDisplay();
       	   	   
			//this.#character.shareInventory();
	}
    
    // Wird aufgerufen, wenn das Plugin per RenJS aufgerufen wird
    async onCall(params) {
        // z.B. { action: "add", item: { id: "key", name: "Schlüssel", icon: "keyIcon" } }
        console.debug(params);
        
        switch (params.action) {
            case "add":
                this.addItem(params.item);
                break;
            case "remove":
                this.removeItem(params.itemId);
                break;
            case "show":
                this.showInventory();
                break;
            case "hide":
                this.hideInventory();
                break;
        }

        // Signalisiert das Ende der Aktion an RenJS (falls keine Animation)
        if (!params.async) this.game.resolveAction();
    }

/**
 * Wird aufgerufen, wenn ein Item einmal angetippt/geclickt wurde.
 * Klappt den Info-Rahmen unter dem Item auf/zu (Klick = Info,
 * Doppelklick = Handlung — gleiche Grammatik wie bei den Combo-Karten).
 * @param {Object} item  Das Item-Objekt aus inventory[]
 */
onItemClick(pos, item) {
  console.log("Single-Click auf", item, "--", pos);
  this._expanded = (this._expanded === item) ? null : item;
  this.updateInventoryDisplay();
  if (this.transferGroup && this.transferGroup.visible)
      this.updateTransferDisplay(this.chest);
}


/**
 * Wird aufgerufen, wenn ein Item doppelt angetippt/geclickt wurde.
 * @param {Object} item  Das Item-Objekt aus inventory[]
 */
onItemDoubleClick(pos, item) {
  console.log("Double-Click auf", item.name, "-", pos, " item:", item);
  
  if("inventory" == pos && this.sender)
  {
  	  if(this._boughtItems.has(item))
  	  {
  	  	  this._cashflow -= item.price ?? 0;
  	  	  this._boughtItems.delete(item);
  	  }
  	  this.removeItem(item);
  	  this.chest.push(item);
  }
  if("trans" == pos && this.sender)
  {
  	    if(item.price == null) return; // unverkäuflich
  	    if(this.owner && this.owner.skrilla < (item.price ?? 0)) return; // kein Skrilla
  	    this._cashflow += item.price ?? 0;
  	    this._boughtItems.add(item);
  	    this.addItem(item);
  	    const idx = this.chest.indexOf(item);
  	    if (idx > -1) this.chest.splice(idx, 1);
  }
  	  this.updateInventoryDisplay();
  	  this.updateTransferDisplay(this.chest);
  	  this._updateSkrillaLabel();

}
    
    addItem(item) {
    	console.debug(item);
        // Kein doppeltes Item
        //if (!this.inventory.find(i => i.id === item.id)) {
            this.inventory.push(item);
        //}
        // (Optional: Inventory aktualisieren)
        if (this.visible) this.updateInventoryDisplay();
    }

    removeItem(itemId) {
        this.inventory = this.inventory.filter(i => i.obj !== itemId.obj);
        if (this.visible) this.updateInventoryDisplay();
    }

    showInventory() {
        //if (!this.inventoryGroup) {
            //this.createInventoryDisplay();
        //}
        this.inventoryGroup.visible = true;
        this.overlayGroup.visible = true;
        this.visible = true;
        this.updateInventoryDisplay();
    }

    hideInventory() {
        if (this.inventoryGroup) {
            this.inventoryGroup.visible = false;
            this.overlayGroup.visible = false;
            
        }
        if (this.transferGroup) {
            this.transferGroup.visible = false;
            
            console.debug("Inventory", this.inventory, this.chest);

        }
        

        
        this._expanded = null;

        const hadSender = !!this.sender;
        this.sender = null;
        this._cashflow = 0;
        this._boughtItems.clear();
        this.visible = false;

        if(!hadSender)
            this.dispatcher("onCloseHUDInventory", this, []);
    }

    _buildBag(items) {
        return items.map(item => ({
            id:      item.obj.DocumentID,
            context: item.obj.settings_stringified,
            forSell: item.price ?? null
        }));
    }
    
    showTransfer(listOfItems){
    	
        this.transferGroup.visible = true;
        this.inventoryGroup.visible = true;
        this.overlayGroup.visible = true;
        this.visible = true;
        this.updateTransferDisplay(listOfItems);
        this.updateInventoryDisplay();
    }
    
    hideTransfer(){
    	this.hideInventory();
    	
    }

    // Erstellt den Grafik-Container fürs Inventar
    createInventoryDisplay() {
    	//Exit button — gezeichnetes Kreuz, gleicher Stil wie Combo-Karten (ComboCards.js)
    	this.overlayGroup = this.game.add.group();
    	this._exitBtn = ComboCardsView.addCloseButton(this.game, this.overlayGroup,
    		() => { this.hideInventory(); });

    	// Bestätigen-Button (nur im Trade-Modus sichtbar) — Chip-Stil wie „vorbereiten“
    	this._confirmBtn = this.game.add.text(60, 520, " ✓ Bestätigen ",
    		{ font: "bold 14px Arial", fill: "#1c1c22", backgroundColor: "#4fc9a8" },
    		this.overlayGroup);
    	this._confirmBtn.inputEnabled = true;
    	this._confirmBtn.input.useHandCursor = true;
    	this._confirmBtn.events.onInputUp.add(() => this.confirmTrade(), this);
    	this._confirmBtn.visible = false;

    	// Ablehnen-Button (nur im Trade-Modus sichtbar)
    	this._cancelBtn = this.game.add.text(200, 520, " ✗ Ablehnen ",
    		{ font: "bold 14px Arial", fill: "#ffffff", backgroundColor: "rgba(201,79,79,0.9)" },
    		this.overlayGroup);
    	this._cancelBtn.inputEnabled = true;
    	this._cancelBtn.input.useHandCursor = true;
    	this._cancelBtn.events.onInputUp.add(() => this.cancelTrade(), this);
    	this._cancelBtn.visible = false;

    	// Skrilla-Anzeige (laufender Kontostand während Trade) — unterhalb der Panels,
    	// sonst verschwindet sie hinter dem fast deckenden Panel-Hintergrund
    	this._skrillaLabel = this.game.add.text(60, 548, "",
    		{ font: "bold 13px Arial", fill: "#f5c842", backgroundColor: "rgba(0,0,0,0.6)" },
    		this.overlayGroup);
    	this._skrillaLabel.visible = false;
        // Gruppe (Container) für Items, z.B. oben rechts
        this.inventoryGroup = this.game.add.group();
        this.inventoryGroup.x = this.game.width - 300; // Beispiel-Position
        this.inventoryGroup.y = 50;
        // Hintergrundfeld — Panel-Stil wie Combo-Karten
        ComboCardsView.panel(this.game, this.inventoryGroup, 0, 0, 280, 460, 0xf5c842);
        this.game.add.text(16, 10, "Inventar",
        	{ font: "bold 18px Arial", fill: "#fffdc1" }, this.inventoryGroup);
        this.inventoryGroup.visible = false;
        
          // Tooltip-Textfeld initialisieren (zuerst unsichtbar)
    this.tooltip = this.game.add.text(
        20, // x: links im Inventar
        5,  // y: ganz oben
        "", // Starttext leer
        {
            font: "16px Arial",
            fill: "#fffdc1",  // sanftes Gelb oder wie du möchtest
            wordWrap: true,
            wordWrapWidth: 240,
            backgroundColor: "rgba(0,0,0,0.7)"
        },
        this.inventoryGroup
    );
    this.tooltip.visible = false; // Erst anzeigen, wenn nötig
        
    }
    
    /**
     * Aufklappbarer Info-Rahmen unter einem Item (ersetzt das alte
     * mittige Detail-Panel): Beschreibung + Preiszeile mit [ändern].
     * Gibt die y-Position zurück, an der die nächste Zeile beginnt.
     */
    drawItemInfo(group, item, y) {
    	const desc = this.game.add.text(26, y + 8, item.desc || "Keine Beschreibung",
    		{ font: "italic 12px Arial", fill: "#9a9aa4",
    		  wordWrap: true, wordWrapWidth: 228 }, group);

    	const py = y + 12 + desc.height;
    	const price = this.game.add.text(26, py,
    		"Preis: " + (item.price == null ? "Unverkäuflich" : item.price + " Sk") + "  [ändern]",
    		{ font: "bold 12px Arial", fill: "#f5c842" }, group);
    	price.inputEnabled = true;
    	price.input.useHandCursor = true;
    	price.events.onInputUp.add(() => {
    		const input = window.prompt("Preis in Sk (leer = Unverkäuflich):", item.price ?? "");
    		if(input === null) return; // Abbruch
    		const parsed = input.trim() === "" ? null : parseInt(input, 10);
    		if(parsed !== null && isNaN(parsed)) return; // ungültige Eingabe
    		if(item.obj) item.obj.price = parsed;
    		item.price = parsed;
    		this.updateInventoryDisplay();
    		if (this.transferGroup && this.transferGroup.visible)
    			this.updateTransferDisplay(this.chest);
    	}, this);

    	/* [ausruesten] Items mit equip-Deklaration im body ("hand" fuer Waffen,
    	   spaeter "back" fuer den Rucksack) bekommen die Taste (STW-Punkt
    	   15.07.). Der Zustand wohnt im Item-Context (settings.equipped) und
    	   speichert mit dem Charakter. Ein Slot, ein Stueck: Gleichbelegtes
    	   wird beim Ausruesten abgelegt. Muster wie die Preis-Zeile darueber. */
    	const slot = item.obj?.element_model?.body?.equip;
    	let equipLine = null;
    	if (slot) {
    		const an = item.obj.settings?.equipped === slot;
    		equipLine = this.game.add.text(26, py + 18,
    			an ? "Ausgerüstet: " + slot + "  [ablegen]" : "[ausrüsten: " + slot + "]",
    			{ font: "bold 12px Arial", fill: an ? "#4fc9a8" : "#f5c842" }, group);
    		equipLine.inputEnabled = true;
    		equipLine.input.useHandCursor = true;
    		equipLine.events.onInputUp.add(() => {
    			this.inventory.forEach((i) => {
    				if (i.obj && i.obj.settings && i.obj.settings.equipped === slot)
    					delete i.obj.settings.equipped;
    			});
    			if (!an) item.obj.settings.equipped = slot;
    			/* Aktive speichern sich selbst (STW-Regel); Puppen verewigt
    			   der naechste Speicherstein — sichtbar, nicht still. */
    			const owner = this.game.pluginsRJS?.INVENTORY?.owner;
    			if (owner && owner.isActive && owner.sync) { owner.sync(); owner.handle.save_all(); }
    			else console.info("Ausruestung: Figur nicht aktiv — speichert mit dem naechsten Speicherstein");
    			this.updateInventoryDisplay();
    		}, this);
    	}

    	// Rahmen hinter die Texte legen
    	const h = desc.height + 34 + (slot ? 18 : 0);
    	let frame = this.game.add.graphics(14, y, group);
    	frame.lineStyle(1, 0x8a8a96, 0.5);
    	frame.beginFill(0x25252d, 0.9);
    	frame.drawRoundedRect(0, 0, 252, h, 6);
    	frame.endFill();
    	group.bringToTop(desc);
    	group.bringToTop(price);
    	if (equipLine) group.bringToTop(equipLine);

    	return y + h + 8;
    }
    
    
    // Erstellt den Grafik-Container fürs Inventar
    createTransferDisplay() {
        // Gruppe (Container) für Items, z.B. oben rechts
        this.transferGroup = this.game.add.group();
        this.transferGroup.x = 50; // Beispiel-Position this.game.width - 500
        this.transferGroup.y = 50;
        // Hintergrundfeld — Panel-Stil wie Combo-Karten
        ComboCardsView.panel(this.game, this.transferGroup, 0, 0, 280, 460, 0x4fc9a8);
        this.game.add.text(16, 10, "Angebot",
        	{ font: "bold 18px Arial", fill: "#fffdc1" }, this.transferGroup);
        this.transferGroup.visible = false;
        this.overlayGroup.visible = false;
        /*
          // Tooltip-Textfeld initialisieren (zuerst unsichtbar)
    this.tooltipTrans = this.game.add.text(
        20, // x: links im Inventar
        5,  // y: ganz oben
        "", // Starttext leer
        {
            font: "16px Arial",
            fill: "#fffdc1",  // sanftes Gelb oder wie du möchtest
            wordWrap: true,
            wordWrapWidth: 240,
            backgroundColor: "rgba(0,0,0,0.7)"
        },
        this.inventoryGroup
    );
    this.tooltipTrans.visible = false; // Erst anzeigen, wenn nötig
        */
    }    

updateInventoryDisplay() {
    if (!this.inventoryGroup) return;
    this.inventoryGroup.removeAll(true);

    ComboCardsView.panel(this.game, this.inventoryGroup, 0, 0, 280, 460, 0xf5c842);
    this.game.add.text(16, 10, "Inventar",
    	{ font: "bold 18px Arial", fill: "#fffdc1" }, this.inventoryGroup);

    /* [traeger] Traglast neben dem Titel: belegt/Kapazitaet aus den
       Charakter-Gettern (slots-Eintraege der Elemente, stn_e.js).
       Ueberlast sagt es mit WORT + fett — Farbe traegt nie allein. */
    const traeger = this.owner;
    if (traeger && typeof traeger.slotsUsed === "number") {
    	const voll = traeger.slotsUsed > traeger.slotCapacity;
    	const lastText = this.game.add.text(264, 14,
    		traeger.slotsUsed + "/" + traeger.slotCapacity + (voll ? " überladen!" : ""),
    		{ font: (voll ? "bold " : "") + "13px Arial", fill: voll ? "#ffb0a0" : "#fffdc1" },
    		this.inventoryGroup);
    	lastText.anchor.setTo(1, 0);
    } else if (!traeger)
    	console.debug("Inventar: kein Traeger (owner) — Traglast-Zeile entfaellt");

    // Tooltip-Textfeld
    this.tooltip = this.game.add.text(
        20, 5, "",
        {
            font: "16px Arial",
            fill: "#fffdc1",
            wordWrap: true,
            wordWrapWidth: 240,
            backgroundColor: "rgba(0,0,0,0.7)"
        },
        this.inventoryGroup
    );
    this.tooltip.visible = false;
    let rowY = 48;

    this.inventory.forEach((item, idx) => {

    	if(!item.show)return;

        let icon = this.game.add.sprite(20, rowY, item.icon, null, this.inventoryGroup);
        icon.width = 48;
        icon.height = 48;
        let label = this.game.add.text(80, rowY + 5, item.name, {font: "16px Arial", fill: "#fff"}, this.inventoryGroup);

        icon.inputEnabled = true;
        icon.input.useHandCursor = true;
        
    icon._lastClickTime = 0;
    const DOUBLE_CLICK_DELAY = 300; // ms
        
    icon.events.onInputUp.add((sprite, pointer) => {
      const now = this.game.time.now;
      if (now - sprite._lastClickTime < DOUBLE_CLICK_DELAY) {
        // Doppelklick
        this.onItemDoubleClick("inventory", item);
        // Reset, damit ggf. ein drittes Tippen nicht sofort wieder als Double gilt
        sprite._lastClickTime = 0;
      } else {
        // Einfacher Klick
        this.onItemClick("inventory", item);
        sprite._lastClickTime = now;
      }
    }, this);

    
    /*
        icon.events.onInputOver.add(() => {
            this.tooltip.text = item.desc || "Keine Beschreibung";
            this.tooltip.visible = true;
        }, this);

        icon.events.onInputOut.add(() => {
            this.tooltip.visible = false;
        }, this);
        */

        rowY += 60;
        if (this._expanded === item)
            rowY = this.drawItemInfo(this.inventoryGroup, item, rowY - 4);
    });
}

updateTransferDisplay(listOfItems) {
    if (!this.transferGroup) return;
    this.transferGroup.removeAll(true);

    ComboCardsView.panel(this.game, this.transferGroup, 0, 0, 280, 460, 0x4fc9a8);
    this.game.add.text(16, 10, "Angebot",
    	{ font: "bold 18px Arial", fill: "#fffdc1" }, this.transferGroup);

    // Tooltip-Textfeld
    this.tooltipTrans = this.game.add.text(
        20, 5, "",
        {
            font: "16px Arial",
            fill: "#fffdc1",
            wordWrap: true,
            wordWrapWidth: 240,
            backgroundColor: "rgba(0,0,0,0.7)"
        },
        this.inventoryGroup
    );
    this.tooltipTrans.visible = false;

    let rowY = 48;

    listOfItems.forEach((item, idx) => {

    	if(!item.show)return;

        let icon = this.game.add.sprite(20, rowY, item.icon, null, this.transferGroup);
        icon.width = 48;
        icon.height = 48;
        const priceText = item.price == null ? "Unverkäuflich" : item.price + " Sk";
        const priceColor = item.price == null ? "#f66" : "#f5c842";
        let label = this.game.add.text(80, rowY, item.name, {font: "16px Arial", fill: "#fff"}, this.transferGroup);
        this.game.add.text(80, rowY + 20, priceText, {font: "12px Arial", fill: priceColor}, this.transferGroup);

        icon.inputEnabled = true;
        icon.input.useHandCursor = true;
        
    icon._lastClickTime = 0;
    const DOUBLE_CLICK_DELAY = 300; // ms
        
    icon.events.onInputUp.add((sprite, pointer) => {
      const now = this.game.time.now;
      if (now - sprite._lastClickTime < DOUBLE_CLICK_DELAY) {
        // Doppelklick
        this.onItemDoubleClick("trans", item);
        // Reset, damit ggf. ein drittes Tippen nicht sofort wieder als Double gilt
        sprite._lastClickTime = 0;
      } else {
        // Einfacher Klick
        this.onItemClick("trans", item);
        sprite._lastClickTime = now;
      }
    }, this);
        /*
        icon.events.onInputOver.add(() => {
            this.tooltipTrans.text = item.desc || "Keine Beschreibung";
            this.tooltipTrans.visible = true;
        }, this);

        icon.events.onInputOut.add(() => {
            this.tooltipTrans.visible = false;
        }, this);
        */

        rowY += 60;
        if (this._expanded === item)
            rowY = this.drawItemInfo(this.transferGroup, item, rowY - 4);
    });
}

_showTradeButtons() {
	if(this._exitBtn)    this._exitBtn.visible    = false;
	if(this._confirmBtn) this._confirmBtn.visible = true;
	if(this._cancelBtn)  this._cancelBtn.visible  = true;
	if(this._skrillaLabel) this._skrillaLabel.visible = true;
	this._updateSkrillaLabel();
}

_resetTradeButtons() {
	if(this._exitBtn)    this._exitBtn.visible    = true;
	if(this._confirmBtn) this._confirmBtn.visible = false;
	if(this._cancelBtn)  this._cancelBtn.visible  = false;
	if(this._skrillaLabel) this._skrillaLabel.visible = false;
}

_updateSkrillaLabel() {
	if(!this._skrillaLabel) return;
	const available = this.owner ? this.owner.skrilla : '?';
	this._skrillaLabel.text = `Kosten: ${this._cashflow} Sk  |  Verfügbar: ${available} Sk`;
}

confirmTrade() {
	this._resetTradeButtons();

	if(this.sender && de.faehub.poller) {
		// Buyer (owner) receives bought items, pays cashflow
		de.faehub.poller.sendMessage({
			ID_Name: this.owner.name,
			ID_From: this.sender.name,
			command:  'inventory',
			param:    JSON.stringify({
				bag:      this._buildBag(this.inventory),
				cashflow: -this._cashflow
			})
		});
		// Seller (sender) keeps remaining chest, receives cashflow
		de.faehub.poller.sendMessage({
			ID_Name: this.sender.name,
			ID_From: this.owner.name,
			command:  'inventory',
			param:    JSON.stringify({
				bag:      this._buildBag(this.chest),
				cashflow: this._cashflow
			})
		});
	}

	this.hideInventory();
}

cancelTrade() {
	// Inventar und Kiste aus Snapshots wiederherstellen
	this.inventory.length = 0;
	this._snapshotInventory.forEach(i => this.inventory.push(i));
	this.chest.length = 0;
	this._snapshotChest.forEach(i => this.chest.push(i));

	this._cashflow = 0;
	this._boughtItems.clear();
	this.sender = null;
	this._resetTradeButtons();

	if(this.inventoryGroup) this.inventoryGroup.visible = false;
	if(this.transferGroup)  this.transferGroup.visible  = false;
	if(this.overlayGroup)   this.overlayGroup.visible   = false;
	this._expanded = null;
	this.visible = false;
}

chestToInventory(sender, items)
{
	console.info("chest", items);
	this.chest = items;
	this.sender = sender;
	this._cashflow = 0;
	this._boughtItems.clear();
	this._snapshotChest = [...items];
	this._snapshotInventory = [...this.inventory];
	this._showTradeButtons();
	this.showTransfer(items);
}

}

STN.ADDPLUGIN['INVENTORY'] = INVENTORY;
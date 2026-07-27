class ToDoPoller extends EventTarget {
  /**
   * @param {string} url        Der Endpoint, z.B. '/api/to_do_log.php'
   * @param {number} intervalMs Abfrage-Intervall in Millisekunden
   */
  constructor(url, intervalMs = 5000, debug = false) {
    super();
    this.url = url;
    this.intervalMs = intervalMs;
    this.debug = debug;
    this._timerId = null;
    this._lastId = Number.MAX_SAFE_INTEGER;        // ID des zuletzt gesehenen Eintrags
  }

  /**
   * Startet den Polling-Loop.
   */
  start() {
  	  console.info("poller started");
    if (this._timerId !== null) return;
    // sofort einmal abfragen, dann im Intervall
    this._pollOnce();
    this._timerId = setInterval(() => this._pollOnce(), this.intervalMs);
  }

  /**
   * Stoppt das Polling.
   */
  stop() {
    if (this._timerId !== null) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
  }
    /**
    *	Set last ID
    */
    set lastID(id)
    {
    	if (this.debug) console.debug("poller", Math.min(id, this._lastId));
    	this._lastId = Math.min(id, this._lastId);
    }
  

  /**
   * Eine einzelne Abfrage an den Server.
   * Feuert bei neuen Daten das Event 'newCommands' mit detail = Array der neuen Zeilen.
   */
  async _pollOnce() {
  	  //console.debug("poller", this._lastId);
    try {
      const resp = await fetch(`${this.url}?id=${this._lastId}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      if (json.status !== 'ok') throw new Error(json.message || 'Server-Error');

      const rows = json.data;
      if (rows.length > 0) {
        // Update lastId
        if (this.debug) console.debug("poller", this._lastId, rows);
        this._lastId = rows[rows.length - 1].ID;
        // Event feuern
        this.dispatchEvent(new CustomEvent('newCommands', { detail: rows }));
      }
    } catch (err) {
      // Fehler-Event
      this.dispatchEvent(new CustomEvent('pollError', { detail: err }));
    }
    // max after every cycle
    
  }

  /**
   * Erlaubt, das Intervall zur Laufzeit zu ändern.
   * Start/Stopp wird intern für dich gehandhabt.
   */
  setIntervalMs(ms) {
    const wasRunning = this._timerId !== null;
    this.stop();
    this.intervalMs = ms;
    if (wasRunning) this.start();
  }
  
  
  /**
   * Schickt eine neue Nachricht (Befehl) an den Server via POST.
   * @param {Object} payload  Muss die Felder ID_Name, ID_From, command, param enthalten.
   * @returns {Promise<number>}  Die neu erzeugte ID auf dem Server.
   */
  async sendMessage(payload) {
  	  if (this.debug) console.debug("payload", payload);
    try {
      const resp = await fetch(this.url, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload)
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      if (json.status !== 'ok') throw new Error(json.message||'Server-Error');

      // wir feuern ein Event, dass die Nachricht erfolgreich gesendet wurde
      this.dispatchEvent(new CustomEvent('messageSent', {
        detail: { insertedId: json.inserted_id, payload }
      }));
      return json.inserted_id;

    } catch (err) {
      // und falls etwas schiefgeht, ein Error-Event
      this.dispatchEvent(new CustomEvent('sendError', { detail: err }));
      throw err;
    }
  }

  
}
if(!de)var de = {};
if(!de.faehub)de.faehub = {};
if(!de.faehub.poller)de.faehub.poller = new ToDoPoller('/api/to_do_log.php', 10000);

de.faehub.poller.addEventListener('pollError', e => {
  console.error('Polling-Fehler:', e.detail);
});
/*
de.faehub.poller.addEventListener('newCommands', e => {
  const newRows = e.detail;
  console.log('Neue Befehle:', newRows);
  // hier kannst Du z.B. jeden Eintrag verarbeiten...
});
*/

de.faehub.poller.start();
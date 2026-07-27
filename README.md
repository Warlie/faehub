# faehub

Clientseitige Plattform im Namensraum `de.faehub` — RenJS-Erweiterung mit eigenem
Editor. Gewachsen im Umfeld von qPortal, aber nicht Teil davon: die Grenze läuft
entlang der Laufzeit. qPortal ist serverseitiges PHP, dies hier ist Browser-JS.
Verbunden sind beide über REST und das ToDoLog.

STN ist die erste Struktur hier, nicht die einzige.

## Aufbau

| Datei | Rolle |
|---|---|
| `guided_edit.js` | Datenverwalter. Legt `de.faehub.library` an — muss vor allem anderen geladen sein |
| `ToDoPoller.js` | Schnelle Kommunikation zwischen Browserfenstern, spricht `api/to_do_log.php` |
| `stn_e.js` | STN-Kern: RenJS-Character, Hooks, Kahn-Kette |
| `moderator.js` `kahn.js` `automat.js` `effect_parser.js` | STN-Laufzeit |
| `renjs_structure.js` | Struktur RenJS — `FH_Editor` |
| `json-edit_structure.js` `json-edit_template.js` | Struktur JSON-Edit |
| `plugins/` | RenJS-Plugins: Inventar, Kampf, AdminPanel, HUD … |
| `api/to_do_log.php` | Serverseitige Gegenstelle des Pollers |

Die Ladereihenfolge steht in `sub_scripts/faehub.xml` — hier, nicht im
Elternprojekt. Das Elternprojekt holt sie mit einer Zeile:

```xml
<sub src="%ROOT_DIR%/faehub/sub_scripts/faehub.xml" />
```

Kommt eine Datei dazu, genügt eine Zeile im Manifest; alle Installationen
bekommen sie mit. Die Pfade darin sind Browserpfade und setzen voraus, dass
faehub unter `./faehub/` hängt — so legt es `.gitmodules` im Elternprojekt fest.

## Konfiguration

`api/to_do_log.php` holt seinen Datenbankzugang aus der Config des Elternprojekts
(`config/config.ini`, Fallback `config/default.ini`) und sucht den Ordner vom
eigenen Verzeichnis aufwärts. Welches Profil gilt, steht dort:

```ini
[todolog]
; leer = Abschnitt [database] selbst, sonst dessen ext.<profile>.*-Zeilen
profile = "strangerpunk"
```

Zugangsdaten stehen bewusst nicht in diesem Repository.

## Tests

Fünf Selbsttests, ohne Testframework, laufen unter node:

```sh
for t in test/*_test.js; do node "$t" || break; done
```

189 Checks. Der Hooks-Test liest zusätzlich einen Blueprint aus dem Elternprojekt;
liegt es nicht daneben, per `BLUEPRINT_DIR=<pfad>` setzen — sonst wird dieser eine
Check sichtbar übersprungen.

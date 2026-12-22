# CvA_CharacterSheet_Roll20

Roll20-Charakterbogen für "Chroniken von Arvenis", gebaut mit dem
[K-Scaffold](https://kurohyou-studios.github.io/k-scaffold/) (Pug + SCSS + Sheetworker-JS).

Der Bogen hat einen Schalter **Spieler / NSC** (im Kopf bei AP/CP): Der NSC-Modus zeigt einen verschlankten Bogen
mit Stufe, Merkmalen, Angriffen und Trefferzonen; Umschalten ändert keine Daten.

## Entwickler-Anleitung

1. Node.js 22.22 oder neuer (bzw. 24.15+) installieren (Vorgabe von jsdom 31 / vitest 5, siehe `engines` in `package.json`; Node 23 und 25 werden nicht unterstützt).
2. Abhängigkeiten installieren: `npm ci`
3. Bogen bauen: `npm run build` (schreibt nach `build/`)
4. Beim Entwickeln automatisch neu bauen: `npm run watch`
5. Tests ausführen: `npm test` (die Build-Tests lesen `build/`, vorher also bauen)

Quellen liegen in `source/` (`cva.pug`, `cva.scss`, Partials in `pug/`, `scss/`, `js/`).
`build/` wird mit eingecheckt.

## Upload zu Roll20

Ohne Node nötig: In den Spiel-Einstellungen unter "Charakterbogen" den Typ "Custom"
wählen und den Inhalt von `build/cva.html` (HTML-Layout) sowie `build/cva.css`
(CSS-Styling) einfügen, bzw. `build/translation.json` als Übersetzung.

**Bilder (Icons, Logo):** Sie werden nicht hochgeladen, sondern aus `build/images/` per https von GitHub geladen
(Adresse `BILD_BASIS` in `scripts/bilder.mjs`, derzeit der Branch `claude-test` dieses öffentlichen Repos). Der
`postbuild` (bzw. `prewatch` vor `npm run watch`) erzeugt die Dateien aus `source/assets/` über
`scripts/bilder-schreiben.mjs`; neue oder geänderte SVGs übernimmt `watch` erst nach einem Neustart. Geänderte Icons erscheinen in Roll20 erst nach dem Push. Nach dem
Merge bzw. beim Umzug ins Roll20-Repo nur `BILD_BASIS` anpassen und neu bauen. Eingebettete `data:`-Bilder im CSS sind
tabu: Roll20 verwirft sonst das gesamte Roll-Template-CSS (der Chat zeigt nur noch Klartext).

**Legacy-Bereinigung:** Der Bogen ist für die aktuelle Roll20-Bereinigung gebaut (CSS-Klassen ohne `sheet-`-Präfix). In der
Sheet Sandbox steuert `"legacy": false` in `sheet.json` (sheet.json-Editor) die Bereinigung; das ist in `build/sheet.json`
gesetzt, mehr ist nicht zu tun. Wer den Bogen später als Custom Sheet in einem normalen Spiel einträgt und dort ein Kästchen
"Legacy Sanitization" sieht, lässt es **ausgeschaltet**; mit eingeschalteter Legacy-Option fehlen Layout und Sichtbarkeitsregeln.

# CvA_CharacterSheet_Roll20

Roll20-Charakterbogen für "Chroniken von Arvenis", gebaut mit dem
[K-Scaffold](https://kurohyou-studios.github.io/k-scaffold/) (Pug + SCSS + Sheetworker-JS).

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

**Wichtig:** In den Einstellungen des Custom-Bogens die Option **"Legacy Sanitization"
ausschalten**. Der Bogen ist für die aktuelle Roll20-Bereinigung gebaut (`build/sheet.json`:
`"legacy": false`, CSS-Klassen ohne `sheet-`-Präfix); mit eingeschalteter Legacy-Option
fehlen Layout und Sichtbarkeitsregeln.

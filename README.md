# CvA_CharacterSheet_Roll20

Roll20-Charakterbogen für "Chroniken von Arvenis", gebaut mit dem
[K-Scaffold](https://kurohyou-studios.github.io/k-scaffold/) (Pug + SCSS + Sheetworker-JS).

## Entwickler-Anleitung

1. Node.js (Version 20 oder neuer) installieren.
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

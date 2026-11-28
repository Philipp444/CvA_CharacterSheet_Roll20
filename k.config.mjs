// K-Scaffold-Konfiguration. Alle Werte hier werden an den Build durchgereicht.
// pugOptions: Objekte darin stehen in Pug als lokale Variablen zur Verfuegung.
import { createRequire } from 'node:module';
import { bildUrl, ikonen } from './scripts/bilder.mjs';

const require = createRequire(import.meta.url);
const daten = require('./source/js/daten.cjs');
const regeln = require('./source/js/regeln.cjs');

// Bilder (Feedback-Runde 2): keine data:-URIs, Roll20 verwirft sonst das ganze Roll-Template-CSS. Icons und Logo
// liegen als Dateien in build/images/ (erzeugt von scripts/bilder.mjs im postbuild) und kommen per https-Adresse
// (BILD_BASIS in scripts/bilder.mjs) ins CSS. Der Sass-Import 'cva-ikonen' liefert
// $ikonen: (name: ("hell": "<url>", "gold": "<url>", "b": <breite>, "h": <hoehe>)), 'cva-bilder' liefert $logo: "<url>".
// Schluessel in Anfuehrungszeichen: unquotiert waere `gold` in Sass eine Farbe, map.get(..., 'gold') faende nichts.
// Im HTML stehen nur leere Spans (span.ikon.ikon-<name>); scss/_ikonen.scss setzt die Bilder.
const ikonenScss = () => `$ikonen: (\n${ikonen().map((i) =>
  `  "${i.name}": ("hell": "${i.hell}", "gold": "${i.gold}", "b": ${i.b}px, "h": ${i.h}px)`).join(',\n')}\n);\n`;
const bilderScss = () => `$logo: "${bildUrl('logo.png')}";\n`;
const ikonenImporter = {
  canonicalize: (url) => (url === 'cva-ikonen' || url === 'cva-bilder' ? new URL(`cva:${url.slice(4)}`) : null),
  load: (url) => ({ contents: url.pathname === 'bilder' ? bilderScss() : ikonenScss(), syntax: 'scss' }),
};

export default {
  source: './source',
  destination: './build',
  templates: './source', // translation.json, sheet.json, readme.md als Vorlagen
  pugOptions: { suppressStack: true, daten, regeln }, // daten/regeln als Pug-Locals
  scssOptions: { importers: [ikonenImporter] },
};

// K-Scaffold-Konfiguration. Alle Werte hier werden an den Build durchgereicht.
// pugOptions: Objekte darin stehen in Pug als lokale Variablen zur Verfuegung.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const daten = require('./source/js/daten.cjs');
const regeln = require('./source/js/regeln.cjs');

// Ruling R4: Roll20 kann keine Repo-Dateien laden, Bilder werden als data-URI eingebettet.
const alsDataUri = (pfad, mime) =>
  `data:${mime};base64,${readFileSync(new URL(pfad, import.meta.url)).toString('base64')}`;
const assets = { logo: alsDataUri('./source/assets/logo.png', 'image/png') };

export default {
  source: './source',
  destination: './build',
  templates: './source', // translation.json, sheet.json, readme.md als Vorlagen
  pugOptions: { suppressStack: true, daten, regeln, assets }, // daten/regeln/assets als Pug-Locals
};

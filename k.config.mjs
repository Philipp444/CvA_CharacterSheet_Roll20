// K-Scaffold-Konfiguration. Alle Werte hier werden an den Build durchgereicht.
// pugOptions: Objekte darin stehen in Pug als lokale Variablen zur Verfuegung.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const daten = require('./source/js/daten.cjs');

export default {
  source: './source',
  destination: './build',
  templates: './source', // translation.json, sheet.json, readme.md als Vorlagen
  pugOptions: { suppressStack: true, daten }, // daten als Pug-Local (Fertigkeitsliste)
};

// Nach k-build: K-Scaffold traegt in build/sheet.json immer "preview": "cva.jpg" ein (Vorlage leer -> html-Name
// mit .jpg). Dieses Bild gibt es nicht; ein Verweis auf eine fehlende Datei wird hier entfernt.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const BUILD = new URL('../build/', import.meta.url);
const datei = new URL('sheet.json', BUILD);
const sheet = JSON.parse(readFileSync(datei, 'utf8'));
if (sheet.preview && !existsSync(new URL(sheet.preview, BUILD))) {
  delete sheet.preview;
  writeFileSync(datei, JSON.stringify(sheet, null, 2));
}

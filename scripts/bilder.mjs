// Bilder des Bogens (Icons, Logo) als Dateien statt data:-URIs (Feedback-Runde 2).
// Grund: Sobald das Bogen-CSS irgendwo eine data:-URI enthaelt, verwirft Roll20 das gesamte Roll-Template-CSS
// (im Sandbox-Test eingegrenzt: SVG- und PNG-Daten, mit und ohne Semikolon). Inline-<svg> filtert Roll20 aus dem HTML.
// Deshalb: build/images/ enthaelt je Icon eine helle und eine goldene SVG-Datei plus logo.png, das CSS laedt sie
// per https von BILD_BASIS. Nach dem Umzug (main, spaeter Roll20-Repo) nur BILD_BASIS aendern und neu bauen.
//
// Verwendung: k.config.mjs (Sass-Import 'cva-ikonen'/'cva-bilder') und tests/build.test.mjs importieren die Werte;
// `node scripts/bilder.mjs` (postbuild) schreibt die Dateien nach build/images/.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const BILD_BASIS = 'https://raw.githubusercontent.com/Philipp444/CvA_CharacterSheet_Roll20/claude-test/build/images/';

const ASSETS = new URL('../source/assets/', import.meta.url);
const ZIEL = new URL('../build/images/', import.meta.url);

// Farben aus scss/_variablen.scss (einzige Quelle): hell = $surface, gold = $secondary
const variablen = readFileSync(new URL('../source/scss/_variablen.scss', import.meta.url), 'utf8');
const farbe = (name) => {
  const m = variablen.match(new RegExp(`\\$${name}:\\s*(#[0-9A-Fa-f]{6});`));
  if (!m) throw new Error(`Farbe $${name} fehlt in _variablen.scss`);
  return m[1];
};
export const FARBEN = { hell: farbe('surface'), gold: farbe('secondary') };

const version = (inhalt) => createHash('sha1').update(inhalt).digest('hex').slice(0, 8);

// Alle Bilddateien mit Inhalt: { datei: Buffer|string }
export const bilder = () => {
  const dateien = {};
  for (const name of readdirSync(ASSETS).filter((d) => d.endsWith('.svg')).sort()) {
    const svg = readFileSync(new URL(name, ASSETS), 'utf8');
    for (const [art, wert] of Object.entries(FARBEN)) {
      dateien[name.replace(/\.svg$/, `-${art}.svg`)] = svg.replace(/currentColor/g, wert);
    }
  }
  dateien['logo.png'] = readFileSync(new URL('logo.png', ASSETS));
  return dateien;
};

// Adresse einer Bilddatei mit Inhalts-Version (gegen veraltete Caches bei GitHub und Roll20)
export const bildUrl = (datei) => {
  const inhalt = bilder()[datei];
  if (inhalt === undefined) throw new Error(`Bild ${datei} gibt es nicht`);
  return `${BILD_BASIS}${datei}?v=${version(inhalt)}`;
};

// Icons fuer Sass: Name, Masse aus dem SVG, Adressen hell/gold
export const ikonen = () => readdirSync(ASSETS).filter((d) => d.endsWith('.svg')).sort().map((datei) => {
  const svg = readFileSync(new URL(datei, ASSETS), 'utf8');
  const mass = (a) => parseFloat((svg.match(new RegExp(`<svg[^>]*\\s${a}="([\\d.]+)"`)) || [])[1]) || 16;
  const name = datei.replace(/\.svg$/, '');
  return { name, b: mass('width'), h: mass('height'), hell: bildUrl(`${name}-hell.svg`), gold: bildUrl(`${name}-gold.svg`) };
});

export const bilderSchreiben = () => {
  mkdirSync(ZIEL, { recursive: true });
  for (const [datei, inhalt] of Object.entries(bilder())) writeFileSync(new URL(datei, ZIEL), inhalt);
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) bilderSchreiben();

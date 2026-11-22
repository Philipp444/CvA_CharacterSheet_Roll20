// K-Scaffold-Konfiguration. Alle Werte hier werden an den Build durchgereicht.
// pugOptions: Objekte darin stehen in Pug als lokale Variablen zur Verfuegung.
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
const daten = require('./source/js/daten.cjs');
const regeln = require('./source/js/regeln.cjs');

// Ruling R4: Roll20 kann keine Repo-Dateien laden, Bilder werden als data-URI eingebettet.
// Roll20 filtert data:-URIs in <img src> (Feedback 10), in CSS funktionieren sie: Das Logo kommt deshalb wie die Icons
// ueber den Sass-Import 'cva-bilder' ($logo) als background-image ins CSS.
const alsDataUri = (pfad, mime) =>
  `data:${mime};base64,${readFileSync(new URL(pfad, import.meta.url)).toString('base64')}`;

// Icons: source/assets/*.svg bleiben die einzige Quelle. Der Sass-Import 'cva-ikonen' liefert daraus beim Build
// eine Map $ikonen: (name: (uri: "data:image/svg+xml;utf8,…", b: <breite>, h: <hoehe>)). scss/_ikonen.scss
// definiert jedes Icon einmal als CSS-Maske; im HTML stehen nur leere Spans (span.ikon.ikon-<name>).
const ASSET_DIR = new URL('./source/assets/', import.meta.url);
const svgDataUri = (svg) => `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())
  .replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29')}`;
const ikonenScss = () => {
  const eintraege = readdirSync(ASSET_DIR).filter((d) => d.endsWith('.svg')).sort().map((datei) => {
    const svg = readFileSync(new URL(datei, ASSET_DIR), 'utf8');
    const mass = (a) => parseFloat((svg.match(new RegExp(`<svg[^>]*\\s${a}="([\\d.]+)"`)) || [])[1]) || 16;
    return `  "${datei.replace(/\.svg$/, '')}": (uri: "${svgDataUri(svg)}", b: ${mass('width')}px, h: ${mass('height')}px)`;
  });
  return `$ikonen: (\n${eintraege.join(',\n')}\n);\n`;
};
const bilderScss = () => `$logo: "${alsDataUri('./source/assets/logo.png', 'image/png')}";
`;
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

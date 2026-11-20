import { describe, test, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const BUILD = new URL('../build/', import.meta.url);
const lies = (datei) => readFileSync(new URL(datei, BUILD), 'utf8');

// Attributnamen, die laut Ruling R1 mehrfach vorkommen duerfen (Roll20 erlaubt
// dasselbe Attribut in mehreren Inputs). Leer, solange der Build keine
// mehrfachen Namen erzeugt. Eintraege nur mit Begruendung ergaenzen.
const ERLAUBTE_DOPPELTE = [];

describe('Build', () => {
  test('Build erzeugt Bogen-Dateien', () => {
    for (const datei of ['cva.html', 'cva.css', 'sheet.json']) {
      expect(existsSync(new URL(datei, BUILD)), datei).toBe(true);
    }
  });

  test('alle sechs Tabs vorhanden', () => {
    const { document } = new JSDOM(lies('cva.html')).window;
    const beschriftungen = [...document.querySelectorAll('.tabs__button')].map((b) => b.textContent.trim());
    expect(beschriftungen).toEqual(['Fertigkeiten', 'Kampf', 'Ausrüstung', 'Gaben', 'Talente', 'Bio']);
  });

  test('Spieldaten und Regelfunktionen sind im Bogen eingebunden', () => {
    const html = lies('cva.html');
    expect(html).toContain('const daten');
    expect(html).toContain('const regeln');
    expect(html.indexOf('const daten')).toBeLessThan(html.indexOf('const regeln'));
  });

  test('Schrift Inter wird per Google Fonts geladen', () => {
    const css = lies('cva.css');
    expect(css).toContain('fonts.googleapis.com');
    expect(css).toContain('Inter');
    expect(css.trimStart().startsWith('@import')).toBe(true);
  });

  test('keine doppelten Attributnamen außerhalb von Repeating Sections', () => {
    const { document } = new JSDOM(lies('cva.html')).window;
    const zaehler = new Map();
    for (const el of document.querySelectorAll('[name^="attr_"]')) {
      if (el.closest('fieldset')) continue;
      if (el.type === 'radio') continue; // Radio-Gruppen teilen sich den Namen
      const name = el.getAttribute('name');
      zaehler.set(name, (zaehler.get(name) ?? 0) + 1);
    }
    const doppelte = [...zaehler]
      .filter(([name, anzahl]) => anzahl > 1 && !ERLAUBTE_DOPPELTE.includes(name))
      .map(([name]) => name);
    expect(doppelte).toEqual([]);
  });
});

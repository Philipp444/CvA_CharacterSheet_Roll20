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

  test('Kopfbereich hat alle Ressourcen', () => {
    const { document } = new JSDOM(lies('cva.html')).window;
    const namen = new Set([...document.querySelectorAll('[name^="attr_"]')].map((e) => e.getAttribute('name')));
    const erwartet = ['stamina', 'fokus', 'lebenspunkte', 'mana', 'mystik']
      .flatMap((r) => [`attr_${r}`, `attr_${r}_max`]);
    erwartet.push('attr_verletzungen', 'attr_vw', 'attr_rast_wert', 'attr_initiative',
      'attr_spezies', 'attr_beruf', 'attr_kultur', 'attr_kapitel', 'attr_ep', 'attr_ep_gesamt',
      'attr_kopf_beine_sr', 'attr_kopf_arme_sr', 'attr_kopf_torso_sr', 'attr_kopf_kopf_sr',
      'attr_kopf_krit', 'attr_kopf_notiz');
    for (let i = 1; i <= 5; i++) erwartet.push(`attr_ap_${i}`);
    for (let i = 1; i <= 12; i++) erwartet.push(`attr_cp_${i}`);
    for (const n of erwartet) expect(namen.has(n), n).toBe(true);
    expect(document.querySelector('[name="attr_rast_wert"]').getAttribute('value')).toBe('3');
    expect(document.querySelector('[name="attr_vw"]').getAttribute('value')).toBe('1');
  });

  test('Rast-Knopf hat zugängliche Beschriftung', () => {
    const { document } = new JSDOM(lies('cva.html')).window;
    const knopf = document.querySelector('button[name="act_rast"]');
    expect(knopf).not.toBeNull();
    expect(knopf.getAttribute('type')).toBe('action');
    expect(knopf.getAttribute('aria-label') || knopf.getAttribute('title')).toBe('Rast: Ressourcen auffüllen');
  });

  test('alle Eingabefelder im Kopf haben title oder aria-label', () => {
    const { document } = new JSDOM(lies('cva.html')).window;
    const ohne = [...document.querySelectorAll('#kopf input, #kopf button')]
      .filter((e) => e.type !== 'hidden' && !e.getAttribute('aria-label') && !e.getAttribute('title'))
      .map((e) => e.getAttribute('name'));
    expect(ohne).toEqual([]);
  });

  test('Logo ist eingebettet (data-URI)', () => {
    const { document } = new JSDOM(lies('cva.html')).window;
    const img = document.querySelector('#kopf img');
    expect(img.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    expect(img.getAttribute('alt')).toBe('Chroniken von Arvenis');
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

import { describe, test, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';

const daten = createRequire(import.meta.url)('../source/js/daten.cjs');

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

  describe('Fertigkeiten-Tab', () => {
    const doc = () => new JSDOM(lies('cva.html')).window.document;

    test('alle 36 Fertigkeiten haben FW (Zahl), GW (readonly) und Notiz', () => {
      const d = doc();
      expect(daten.FERTIGKEITEN).toHaveLength(36);
      for (const f of daten.FERTIGKEITEN) {
        const fw = d.querySelector(`[name="attr_${f.key}_fw"]`);
        const gw = d.querySelector(`[name="attr_${f.key}_gw"]`);
        expect(fw, `${f.key}_fw`).not.toBeNull();
        expect(fw.getAttribute('type')).toBe('number');
        expect(gw, `${f.key}_gw`).not.toBeNull();
        expect(gw.hasAttribute('readonly'), `${f.key}_gw readonly`).toBe(true);
        expect(d.querySelector(`[name="attr_${f.key}_notiz"]`), `${f.key}_notiz`).not.toBeNull();
      }
    });

    test('Schalter sind Checkboxen mit Titel', () => {
      const d = doc();
      for (const f of daten.FERTIGKEITEN) {
        for (const [s, t] of [['sterbewert', 'Sterbewert'], ['ausbildung', 'Ausbildung'], ['praegung', 'Prägung']]) {
          const el = d.querySelector(`[name="attr_${f.key}_${s}"]`);
          expect(el, `${f.key}_${s}`).not.toBeNull();
          expect(el.getAttribute('type')).toBe('checkbox');
          expect(el.getAttribute('title')).toBe(`${t} ${f.name}`);
          expect(el.getAttribute('aria-label')).toBe(`${t} ${f.name}`);
        }
      }
    });

    test('zwei Würfelknöpfe je Fertigkeit mit Titel', () => {
      const d = doc();
      for (const f of daten.FERTIGKEITEN) {
        const w = d.querySelector(`button[name="act_fertigkeit-${f.key.replace(/_/g, '-')}-wuerfeln"]`);
        const p = d.querySelector(`button[name="act_fertigkeit-${f.key.replace(/_/g, '-')}-panel"]`);
        expect(w, `${f.key} wuerfeln`).not.toBeNull();
        expect(p, `${f.key} panel`).not.toBeNull();
        expect(w.getAttribute('type')).toBe('action');
        expect(w.getAttribute('title')).toBe(`${f.name} würfeln`);
        expect(w.getAttribute('aria-label')).toBe(`${f.name} würfeln`);
        expect(p.getAttribute('title')).toBe(`${f.name} mit Modifikatoren würfeln`);
        expect(p.getAttribute('aria-label')).toBe(`${f.name} mit Modifikatoren würfeln`);
      }
    });

    test('Attributwerte und Anmerkungen-Schalter je Block', () => {
      const d = doc();
      for (const a of daten.ATTRIBUTE) {
        const el = d.querySelector(`[name="attr_${a.key}"]`);
        expect(el, a.key).not.toBeNull();
        expect(el.getAttribute('type')).toBe('number');
        const an = d.querySelector(`[name="attr_${a.key}_anmerkungen"]`);
        expect(an, `${a.key}_anmerkungen`).not.toBeNull();
        expect(an.getAttribute('type')).toBe('checkbox');
        expect(an.getAttribute('title')).toBe(`Anmerkungen ${a.name} anzeigen`);
      }
    });

    test('Initiative und Traglast sind berechnet', () => {
      expect(doc().querySelector('[name="attr_traglast"]')).not.toBeNull();
      const html = lies('cva.html');
      expect(html).toContain('berechneGw');
      expect(html).toContain('berechneInitiative');
      expect(html).toContain('berechneTraglast');
    });

    test('Trigger-Verdrahtung (Cascade) nutzt Attributnamen, nicht Titel', () => {
      const html = lies('cva.html');
    const casc = (n) => JSON.parse(html.match(new RegExp(`"attr_${n}":(\{[^}]*\})`))[1]);
      expect(casc('athletik_fw').affects).toEqual(['athletik_gw']);
      expect(casc('staerke').affects).toContain('athletik_gw');
      expect(casc('athletik_gw').calculation).toBe('berechneGw');
      expect(casc('athletik_gw').affects).toEqual(['traglast', 'repeating_waffen_$x_w', 'repeating_magisch_$x_w']);
      expect(casc('zaehigkeit_gw').affects).toEqual(['traglast', 'repeating_waffen_$x_w', 'repeating_magisch_$x_w']);
      expect(casc('reflexe_gw').affects).toEqual(['initiative', 'repeating_waffen_$x_w', 'repeating_magisch_$x_w']);
      expect(casc('wahrnehmung_gw').affects).toEqual(['initiative', 'repeating_waffen_$x_w', 'repeating_magisch_$x_w']);
      expect(casc('initiative').calculation).toBe('berechneInitiative');
      expect(casc('traglast').calculation).toBe('berechneTraglast');
    });

    test('alle Eingaben und Knöpfe im Tab haben Titel oder aria-label', () => {
      const tab = doc().querySelector('.cva-fertigkeiten');
      expect(tab).not.toBeNull();
      const ohne = [...tab.querySelectorAll('input, button')]
        .filter((e) => e.type !== 'hidden' && !e.getAttribute('aria-label') && !e.getAttribute('title'))
        .map((e) => e.getAttribute('name'));
      expect(ohne).toEqual([]);
    });

    test('Icons sind inline-SVG', () => {
      const tab = doc().querySelector('.cva-fertigkeiten');
      expect(tab).not.toBeNull();
      expect(tab.querySelectorAll('svg').length).toBeGreaterThan(36 * 3);
      expect(tab.querySelector('img')).toBeNull();
    });
  });
});

describe('Roll-Template', () => {
  const doc = () => new JSDOM(lies('cva.html')).window.document;
  test('rolltemplate cva ist vorhanden mit allen Feldern', () => {
    const rt = doc().querySelector('rolltemplate.sheet-rolltemplate-cva');
    expect(rt).not.toBeNull();
    const html = lies('cva.html');
    for (const f of ['name', 'fertigkeit', 'erfolge',
      'sg', 'schaden', 'mods', 'kosten', 'warnung', 'beschreibung', 'info']) {
      expect(html, f).toContain(`{{${f}}}`);
    }
    for (const f of ['fehlschlag', 'erfolg', 'ausgezeichnet', 'kritfehlschlag']) {
      expect(html, f).toContain(`{{#rollGreater() ${f} 0}}`);
    }
    for (const l of ['Erfolg', 'Fehlschlag', 'Ausgezeichneter Erfolg', 'Kritischer Fehlschlag']) {
      expect(rt.textContent, l).toContain(l);
    }
  });
  test('CSS für das Template, Wurf-Funktionen im Bogen', () => {
    expect(lies('cva.css')).toContain('.sheet-rolltemplate-cva');
    expect(lies('cva.html')).toContain('wurfAusfuehren');
  });
});

describe('Ausrüstung-Tab und Picker (Task 7)', () => {
  const doc = () => new JSDOM(lies('cva.html')).window.document;
  const namen = (d) => new Set([...d.querySelectorAll('[name]')].map((e) => e.getAttribute('name')));

  test('feste Attribute vorhanden', () => {
    const n = namen(doc());
    const erwartet = ['ruestung_krit', 'ruestung_notiz', 'anderes', 'ruki', 'dalsin', 'tolvar', 'traglast',
      'picker_offen', 'picker_ziel', 'picker_alle'];
    for (const z of ['kopf', 'torso', 'arme', 'beine']) {
      for (const f of ['name', 'sr', 'gk', 'kategorie', 'beschreibung', 'offen']) erwartet.push(`ruestung_${z}_${f}`);
    }
    for (const e of erwartet) expect(n.has(`attr_${e}`), e).toBe(true);
  });

  test('Sections vorhanden mit Feldern', () => {
    const d = doc();
    const feld = (sec, f) => d.querySelector(`fieldset.repeating_${sec} [name="attr_${f}"]`);
    for (const f of ['name', 'favorit', 'ap', 'pa', 'gs', 'rw', 'gk', 'kx', 'modifikatoren', 'fertigkeit', 'erprobt', 'w']) {
      expect(feld('waffen', f), `waffen ${f}`).not.toBeNull();
    }
    for (const f of ['name', 'typ', 'favorit', 'beschreibung', 'kosten', 'kosten_ressource', 'kosten_abziehen', 'ap', 'gs', 'rw',
      'schadensart', 'fertigkeit', 'w', 'buff_art', 'buff_wert', 'buff_text', 'fertigkeiten', 'fertigkeiten_anzeige',
      'verwendungen_text', 'verwendungen', 'verwendungen_max', 'ladekosten', 'ladezeitpunkt']) {
      expect(feld('magisch', f), `magisch ${f}`).not.toBeNull();
    }
    for (const f of ['name', 'anzahl', 'beschreibung', 'offen', 'favorit']) expect(feld('verbrauch', f), `verbrauch ${f}`).not.toBeNull();
  });

  test('Typ-Select hat genau 4 Werte; Kategorie 3; Buff-Art 4; Ressource 5', () => {
    const d = doc();
    const werte = (sel) => [...d.querySelectorAll(`${sel} option`)].map((o) => o.getAttribute('value'));
    expect(werte('fieldset.repeating_magisch select[name="attr_typ"]')).toEqual(['talisman', 'glyphe', 'artefakt', 'relikt']);
    expect(werte('fieldset.repeating_magisch select[name="attr_buff_art"]')).toEqual(['wuerfel', 'erfolg', 'schaden', 'sonstiges']);
    expect(werte('select[name="attr_ruestung_kopf_kategorie"]')).toEqual(['leicht', 'mittel', 'schwer']);
    expect(werte('fieldset.repeating_magisch select[name="attr_kosten_ressource"]')).toEqual(['st', 'fo', 'ma', 'my', 'rp']);
  });

  test('Picker: 37 Checkboxen, alle 36 Keys, Knöpfe', () => {
    const d = doc();
    const boxen = [...d.querySelectorAll('.cva-picker input[type="checkbox"]')].map((e) => e.getAttribute('name'));
    expect(boxen).toHaveLength(37);
    for (const f of daten.FERTIGKEITEN) expect(boxen, f.key).toContain(`attr_picker_${f.key}`);
    expect(d.querySelector('button[name="act_picker-uebernehmen"]')).not.toBeNull();
    expect(d.querySelector('button[name="act_picker-abbrechen"]')).not.toBeNull();
    expect(d.querySelector('fieldset.repeating_magisch button[name="act_picker-oeffnen"]')).not.toBeNull();
  });

  test('Geld-Beschriftungen und Tolvar', () => {
    const text = doc().querySelector('.cva-ausruestung').textContent;
    for (const t of ['Ruki (Bronze)', 'Dalsin (Silber)', 'Tolvar (Gold)', 'Traglast']) expect(text).toContain(t);
    expect(text).not.toContain('Tovar');
  });

  test('Würfelknöpfe in Waffen und Magie, Artefakt-Knopf', () => {
    const d = doc();
    expect(d.querySelector('fieldset.repeating_waffen button[name="act_waffe-wuerfeln"]')).not.toBeNull();
    expect(d.querySelector('fieldset.repeating_waffen button[name="act_waffe-panel"]')).not.toBeNull();
    expect(d.querySelector('fieldset.repeating_magisch button[name="act_talisman-wuerfeln"]')).not.toBeNull();
    expect(d.querySelector('fieldset.repeating_magisch button[name="act_artefakt-benutzen"]')).not.toBeNull();
  });

  test('alle Eingaben und Knöpfe im Tab und Picker haben Titel oder aria-label', () => {
    const d = doc();
    const ohne = [...d.querySelectorAll('.cva-ausruestung :is(input, button, select, textarea), .cva-picker :is(input, button)')]
      .filter((e) => e.type !== 'hidden' && !e.getAttribute('aria-label') && !e.getAttribute('title'))
      .map((e) => e.getAttribute('name'));
    expect(ohne).toEqual([]);
  });

  test('W-Verdrahtung: jeder GW und die Fertigkeits-Auswahl lösen W aus', () => {
    const html = lies('cva.html');
    const casc = (n) => JSON.parse(html.match(new RegExp(`"attr_${n.replaceAll('$', '\\$')}":(\\{[^}]*\\})`))[1]);
    expect(casc('musik_gw').affects).toEqual(['repeating_waffen_$x_w', 'repeating_magisch_$x_w']);
    expect(casc('repeating_waffen_$x_fertigkeit').affects).toEqual(['repeating_waffen_$x_w']);
    expect(casc('repeating_magisch_$x_fertigkeit').affects).toEqual(['repeating_magisch_$x_w']);
    expect(casc('repeating_waffen_$x_w').calculation).toBe('berechneW');
    expect(casc('kopf_torso_sr').calculation).toBe('spiegelRuestung');
    expect(casc('ruestung_torso_sr').affects).toEqual(['kopf_torso_sr']);
  });

  test('Standard: Kosten automatisch abziehen ist angehakt', () => {
    const el = doc().querySelector('fieldset.repeating_magisch input[name="attr_kosten_abziehen"]');
    expect(el.hasAttribute('checked')).toBe(true);
  });
});

describe('Gaben-Tab (Task 8)', () => {
  const doc = () => new JSDOM(lies('cva.html')).window.document;
  const namen = (d) => new Set([...d.querySelectorAll('[name]')].map((e) => e.getAttribute('name')));

  test('feste Attribute vorhanden', () => {
    const n = namen(doc());
    const erwartet = ['verbilligte_gaben', 'sprachen', 'schriften', 'volksmerkmal_name', 'volksmerkmal_beschreibung', 'volksmerkmal_favorit',
      'kulturmerkmal_name', 'kulturmerkmal_favorit', 'kulturmerkmal_beschreibung', 'kulturmerkmal_buff_art', 'kulturmerkmal_buff_wert',
      'kulturmerkmal_buff_text', 'kulturmerkmal_fertigkeiten', 'kulturmerkmal_fertigkeiten_anzeige'];
    for (const e of erwartet) expect(n.has(`attr_${e}`), e).toBe(true);
  });

  test('repeating_gaben: Felder und Typ-Select passiv|text', () => {
    const d = doc();
    const feld = (f) => d.querySelector(`fieldset.repeating_gaben [name="attr_${f}"]`);
    for (const f of ['name', 'typ', 'favorit', 'beschreibung', 'buff_art', 'buff_wert', 'buff_text', 'fertigkeiten', 'fertigkeiten_anzeige']) {
      expect(feld(f), f).not.toBeNull();
    }
    const werte = [...d.querySelectorAll('fieldset.repeating_gaben select[name="attr_typ"] option')].map((o) => o.getAttribute('value'));
    expect(werte).toEqual(['passiv', 'text']);
    expect(d.querySelector('fieldset.repeating_gaben input.typ-wert[name="attr_typ"]')).not.toBeNull();
  });

  test('Knöpfe: Picker für Gaben und Kulturmerkmal, In den Chat für Gabe und Volksmerkmal', () => {
    const d = doc();
    expect(d.querySelector('fieldset.repeating_gaben button[name="act_picker-oeffnen"]')).not.toBeNull();
    expect(d.querySelector('button[name="act_kulturmerkmal-picker-oeffnen"]')).not.toBeNull();
    expect(d.querySelector('fieldset.repeating_gaben button[name="act_text-senden"]')).not.toBeNull();
    expect(d.querySelector('button[name="act_volksmerkmal-text-senden"]')).not.toBeNull();
    expect(d.querySelector('button[name="act_kulturmerkmal-text-senden"]')).not.toBeNull();
  });

  test('alle Eingaben und Knöpfe im Tab haben Titel oder aria-label', () => {
    const ohne = [...doc().querySelectorAll('.cva-gaben :is(input, button, select, textarea)')]
      .filter((e) => e.type !== 'hidden' && !e.getAttribute('aria-label') && !e.getAttribute('title'))
      .map((e) => e.getAttribute('name'));
    expect(ohne).toEqual([]);
  });

  test('Nachbesserung: Waffen-Optionen ohne :has, Kopf-Rüstungsfelder mit Titel', () => {
    const d = doc();
    expect(lies('cva.css')).not.toContain(':has(');
    const zeile = d.querySelector('fieldset.repeating_waffen .wz-zeile');
    // Checkbox ist direktes Kind der Zeile und steht vor .wz-optionen (Geschwister-Selektor ~)
    const box = zeile.querySelector(':scope > input[name="attr_optionen"]');
    expect(box).not.toBeNull();
    expect(box.compareDocumentPosition(zeile.querySelector(':scope > .wz-optionen')) & 4).toBeTruthy();
    for (const n of ['kopf_kopf_sr', 'kopf_krit', 'kopf_notiz']) {
      expect(d.querySelector(`[name="attr_${n}"]`).getAttribute('title'), n).toMatch(/\S/);
    }
  });
});

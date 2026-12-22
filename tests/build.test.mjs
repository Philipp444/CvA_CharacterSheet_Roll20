import { describe, test, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';

import { BILD_BASIS, FARBEN, bildUrl } from '../scripts/bilder.mjs';

const daten = createRequire(import.meta.url)('../source/js/daten.cjs');

const BUILD = new URL('../build/', import.meta.url);
const lies = (datei) => readFileSync(new URL(datei, BUILD), 'utf8');

// Bogen wie in Roll20 aufbauen, damit JSDOM die echten CSS-Regeln (Praefix .ui-dialog .tab-content .charsheet) anwendet:
// Roll20 blendet jedes <fieldset class="repeating_x"> aus und rendert dahinter .repcontainer > .repitem (erstes Kind
// .itemcontrol mit Loesch-/Verschiebeknopf) plus .repcontrol (Modify/Add). Im Modify-Modus traegt .repcontainer
// die Klasse editmode. Liefert { window, document }.
const roll20Dom = ({ editmode = false } = {}) => {
  const dom = new JSDOM(`<!doctype html><html><head><style>${lies('cva.css')}</style></head><body>
    <div class="ui-dialog"><div class="tab-content"><div class="charsheet">${lies('cva.html')}</div></div></div></body></html>`);
  const d = dom.window.document;
  for (const fs of d.querySelectorAll('fieldset[class^="repeating_"]')) {
    const section = fs.className.split(' ')[0];
    const container = d.createElement('div');
    container.className = editmode ? 'repcontainer editmode' : 'repcontainer';
    container.dataset.groupname = section;
    const zeile = d.createElement('div');
    zeile.className = 'repitem';
    zeile.innerHTML = `<div class="itemcontrol"><button class="btn btn-danger pictos repcontrol_del">#</button>`
      + `<a class="btn repcontrol_move">≡</a></div>${fs.innerHTML}`;
    container.append(zeile);
    const steuerung = d.createElement('div');
    steuerung.className = 'repcontrol';
    steuerung.dataset.groupname = section;
    steuerung.innerHTML = '<button class="btn repcontrol_edit">Modify</button><button class="btn repcontrol_add">+Add</button>';
    fs.after(container, steuerung);
  }
  return { window: dom.window, document: d };
};

// Attributnamen, die laut Ruling R1 mehrfach vorkommen duerfen (Roll20 erlaubt dasselbe Attribut in mehreren Inputs).
// Eintraege stehen hier nur mit Begruendung:
// ap_max/cp_max (Feedback 6): Zahlenfeld + versteckter Spiegel desselben Attributs als CSS-Hook fuer die Kaestchen.
// initiative_optionen: wie optionen, versteckter Spiegel vorne im Initiative-Kasten (CSS-Hook) + Zahnrad-Checkbox
// hinter dem Initiative-Feld.
// optionen (Feedback-Runde 2, Punkt 2): Waffen/Standardzauber/Grundzauber haben vorne einen versteckten Spiegel als
// CSS-Hook (`[value='1'] ~ ...`), die fokussierbare Checkbox sitzt hinter dem goldenen Wuerfel (Tab-Reihenfolge).
// ruestung_<zone>_offen (Feedback-Runde 3): wie optionen, globale Attribute der vier Ruestungszonen: versteckter
// Spiegel vorne (CSS-Hook), fokussierbare Pfeil-Checkbox am Zeilenende (Tab-Reihenfolge: Pfeil nach Kategorie).
// bogen_typ (NSC-Bogen): versteckter Spiegel ganz vorne in div.cva (CSS-Hook fuer .spieler-nur/.nsc-nur) + die beiden
// Radio-Inputs des Schalters Spieler/NSC im Kopf.
// vw (NSC-Bogen): Feld in der Ruestungstabelle des Kopfes (nur Spieler) + eigener VW-Kasten im NSC-Kopf, weil die
// Ruestungstabelle dort entfaellt; beide zeigen dasselbe Attribut.
// nsc_stufe (NSC-Bogen): Eingabe im NSC-Kopf + reine Anzeige (span) in der Stufe-Zeile des Tabs Aktionen.
// nsc_zonen_anzahl (NSC-Bogen): Zahlenfeld "Anzahl" + versteckter Spiegel vor den Trefferzonen-Zeilen (CSS-Hook,
// blendet Zeilen ueber der Anzahl aus, wie ap_max).
// zustaende (NSC-Bogen): derselbe Baustein _zustaende.pug im Kampf-Tab (Spieler) und im Tab Aktionen (NSC).
const ERLAUBTE_DOPPELTE = ['attr_ap_max', 'attr_cp_max', 'attr_optionen', 'attr_initiative_optionen',
  'attr_ruestung_kopf_offen', 'attr_ruestung_torso_offen', 'attr_ruestung_arme_offen', 'attr_ruestung_beine_offen',
  'attr_bogen_typ', 'attr_vw', 'attr_nsc_stufe', 'attr_nsc_zonen_anzahl', 'attr_zustaende'];

// Die 18 Talent-Slots eines Baums
const SLOTS = [];
for (let g = 1; g <= 4; g++) for (let n = 1; n <= 4; n++) SLOTS.push(`g${g}_t${n}`);
SLOTS.push('g5_t1', 'g5_t2');


describe('Build', () => {
  test('Build erzeugt Bogen-Dateien', () => {
    for (const datei of ['cva.html', 'cva.css', 'sheet.json']) {
      expect(existsSync(new URL(datei, BUILD)), datei).toBe(true);
    }
  });

  test('alle sechs Tabs vorhanden', () => {
    const { document } = new JSDOM(lies('cva.html')).window;
    const beschriftungen = [...document.querySelectorAll('.tabs--cva-tabs .tabs__button')].map((b) => b.textContent.trim());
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
      'attr_kopf_beine_sr', 'attr_kopf_arme_sr', 'attr_kopf_torso_sr', 'attr_kopf_kopf_sr', 'attr_ap_max', 'attr_cp_max');
    for (const z of ['beine', 'arme', 'torso', 'kopf']) erwartet.push(`attr_kopf_${z}_krit`, `attr_kopf_${z}_notiz`);
    for (let i = 1; i <= 10; i++) erwartet.push(`attr_ap_${i}`);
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

  // Feedback 10: Roll20 filtert data:-URIs in <img src>. Feedback-Runde 2: data:-URIs im CSS lassen Roll20 das ganze
  // Template-CSS verwerfen. Das Logo kommt deshalb als Hintergrundbild von BILD_BASIS (scripts/bilder.mjs).
  test('Logo als CSS-Hintergrund von BILD_BASIS (kein <img>, keine data:-URI)', () => {
    const html = lies('cva.html');
    expect(html).not.toMatch(/<img[^>]*src="data:/);
    const { document } = new JSDOM(html).window;
    const logo = document.querySelector('#kopf .kopf-logo');
    expect(logo).not.toBeNull();
    expect(logo.tagName).not.toBe('IMG');
    expect(logo.getAttribute('role')).toBe('img');
    expect(logo.getAttribute('aria-label')).toBe('Chroniken von Arvenis');
    const css = lies('cva.css');
    const regel = css.match(/\.kopf-logo\s*\{[^}]*\}/);
    expect(regel, '.kopf-logo-Regel').not.toBeNull();
    expect(regel[0]).toContain(`url("${bildUrl('logo.png')}")`);
    expect(readFileSync(new URL('images/logo.png', BUILD))).toEqual(readFileSync(new URL('../source/assets/logo.png', import.meta.url)));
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
      expect(casc('athletik_fw').affects).toEqual(['athletik_gw', 'repeating_talentbaeume_$x_leitfertigkeit_fw']);
      expect(casc('staerke').triggeredFuncs).toEqual(['attributGwBerechnen']);
      expect(casc('athletik_gw').calculation).toBe('berechneGw');
      // Feedback 9: W-Felder nicht mehr per Cascade (Stack-Tiefe), sondern triggeredFuncs wNachGw
      expect(casc('athletik_gw').triggeredFuncs).toEqual(['wNachGw']);
      expect(casc('athletik_gw').affects).toEqual(['traglast']);
      expect(casc('zaehigkeit_gw').affects).toEqual(['traglast']);
      expect(casc('reflexe_gw').affects).toEqual(['initiative']);
      expect(casc('wahrnehmung_gw').affects).toEqual(['initiative']);
      expect(casc('musik_gw').affects).toEqual([]);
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

    test('Icons sind leere Spans mit Hintergrundbild (kein Inline-SVG, kein img)', () => {
      const tab = doc().querySelector('.cva-fertigkeiten');
      expect(tab).not.toBeNull();
      expect(tab.querySelectorAll('span.ikon[aria-hidden="true"]').length).toBeGreaterThan(36 * 3);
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
    for (const f of ['name', 'fertigkeit', 'sg', 'mods', 'kosten', 'warnung', 'beschreibung', 'info']) {
      expect(html, f).toContain(`{{${f}}}`);
    }
    for (const f of ['fehlschlag', 'erfolg', 'ausgezeichnet', 'kritfehlschlag']) {
      expect(html, f).toContain(`{{#rollGreater() computed::${f} 0}}`);
    }
    for (const l of ['Erfolg', 'Fehlschlag', 'Ausgezeichneter Erfolg', 'Kritischer Fehlschlag']) {
      expect(rt.textContent, l).toContain(l);
    }
  });
  // Roll20 CRP: Werte aus finishRoll(rollId, computed) erscheinen nur ueber computed::<feld>
  // (Anzeige {{computed::x}}, Helfer rollGreater() computed::x 0). Ohne Praefix liest Roll20 den Rohwurf.
  test('alle an finishRoll übergebenen Werte werden im Template über computed:: gelesen', () => {
    const html = lies('cva.html');
    const rt = html.match(/<rolltemplate class="sheet-rolltemplate-cva">([\s\S]*?)<\/rolltemplate>/)[1];
    const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
    const kern = worker.slice(worker.indexOf('const wurfAusfuehren'));
    const start = kern.match(/const ergebnis = \{([^}]*)\}/);
    expect(start, 'ergebnis-Objekt in wurfAusfuehren').not.toBeNull();
    const keys = new Set([...start[1].matchAll(/(\w+)\s*:/g)].map((m) => m[1]));
    for (const m of kern.slice(0, kern.indexOf('finishRoll(rollId')).matchAll(/ergebnis\.(\w+)\s*=/g)) keys.add(m[1]);
    const platz = (f) => /^[wk]\d+$/.test(f);
    expect([...keys].filter((k) => !platz(k)).sort()).toEqual(['ausgezeichnet', 'erfolg', 'erfolge', 'fehlschlag',
      'kritfehlschlag', 'schaden', 'w_rest']);
    for (const k of keys) {
      expect(rt, `computed::${k}`).toContain(`computed::${k}`);
      // keine Rohwert-Anzeige und kein Helfer auf dem Rohwert
      expect(rt, `{{${k}}}`).not.toContain(`{{${k}}}`);
      expect(rt, `Helfer auf ${k}`).not.toMatch(new RegExp(`\\{\\{[#^/]*\\^?\\w+\\(\\) ${k}\\b`));
    }
    expect(rt).toContain('{{computed::erfolge}}');
    expect(rt).toContain('{{computed::schaden}}');
    expect(rt).toContain('{{#rollBetween() computed::erfolge 1 1}}');
    expect(rt).toContain('{{#^rollBetween() computed::erfolge 1 1}}');
    // Jeder geöffnete Helfer wird mit identischem Ausdruck geschlossen
    for (const [, inv, ausdruck] of rt.matchAll(/\{\{#(\^?)(\w+\(\) [^}]+)\}\}/g)) {
      expect(rt, ausdruck).toContain(`{{/${inv}${ausdruck}}}`);
    }
  });
  test('Schaden: genau ein Kasten neben dem Erfolge-Kasten, nur bei Schaden > 0, keine Zeile "Schaden:" mehr', () => {
    const rt = doc().querySelector('rolltemplate.sheet-rolltemplate-cva').innerHTML;
    const block = rt.match(/\{\{#rollGreater\(\) computed::schaden 0\}\}([\s\S]*?)\{\{\/rollGreater\(\) computed::schaden 0\}\}/);
    expect(block).not.toBeNull();
    expect(block[1]).toContain('cva-roll__schaden-box');
    expect(block[1]).toContain('<span class="cva-roll__schaden">{{computed::schaden}}</span>');
    expect(block[1]).toContain('Schaden');
    // eingebettet in {{#schaden}} und im Traeger .cva-roll__reihe (gemeinsam mit dem Erfolge-Kasten)
    expect(rt).toMatch(/\{\{#schaden\}\}[\s\S]*\{\{#rollGreater\(\) computed::schaden 0\}\}/);
    expect(rt.split('computed::schaden}}').length - 1).toBe(1);
    expect(rt).not.toContain('Schaden:');
    const reihe = doc().querySelector('rolltemplate.sheet-rolltemplate-cva .cva-roll__reihe');
    expect(reihe).not.toBeNull();
    expect(reihe.querySelector('.cva-roll__erfolge')).not.toBeNull();
    expect(reihe.querySelectorAll('.cva-roll__schaden-box').length).toBe(1);
  });
  test('Reihe: nur innerhalb von {{#erfolge}} (keine leere Zeile bei Nachrichten ohne Wurf)', () => {
    const rt = doc().querySelector('rolltemplate.sheet-rolltemplate-cva').innerHTML;
    // chatDom entfernt {{...}} und kann das nicht zeigen, daher am rohen Template
    expect(rt.split('{{#erfolge}}').length - 1).toBe(1);
    expect(rt.split('{{/erfolge}}').length - 1).toBe(1);
    const aussen = rt.replace(/\{\{#erfolge\}\}[\s\S]*?\{\{\/erfolge\}\}/g, '');
    expect(aussen).not.toContain('cva-roll__reihe');
    const innen = rt.match(/\{\{#erfolge\}\}([\s\S]*?)\{\{\/erfolge\}\}/)[1];
    expect(innen).toContain('cva-roll__reihe');
  });
  test('KX heißt "Komplexität (KX)" (Ausrüstung und Kampf-Spiegel)', () => {
    const kx = [...doc().querySelectorAll('[name="attr_kx"]')];
    expect(kx.length).toBe(2);
    for (const e of kx) {
      expect(e.getAttribute('title')).toBe('Komplexität (KX)');
      expect(e.getAttribute('aria-label')).toBe('Komplexität (KX)');
    }
    expect(lies('cva.html')).not.toContain('Kritischer Wert');
  });
  test('sheet.json verweist auf kein fehlendes Vorschaubild', () => {
    const sheet = JSON.parse(lies('sheet.json'));
    expect(sheet.legacy).toBe(false);
    if ('preview' in sheet) expect(existsSync(new URL(sheet.preview, BUILD)), sheet.preview).toBe(true);
  });
  test('CSS für das Template, Wurf-Funktionen im Bogen', () => {
    expect(lies('cva.css')).toContain('.sheet-rolltemplate-cva');
    expect(lies('cva.html')).toContain('wurfAusfuehren');
  });

  // Feedback 4 (Task 3): Roll20 behandelt Roll-Templates immer nach den Legacy-Regeln, auch bei "legacy": false
  // (HTML und CSS): Regeln muessen mit .sheet-rolltemplate-cva beginnen; Klassen im Chat bekommen (je nach Roll20-
  // Verhalten) das Praefix sheet- oder nicht. Das Template schreibt sie ohne Praefix, das CSS deckt beide Formen ab
  // (Controller-Entscheid Fix-Runde 1: kein doppeltes sheet-sheet- moeglich).
  const ROLL20_KLASSEN = ['inlinerollresult', 'fullcrit', 'fullfail', 'importantroll'];
  const templateRegeln = () => {
    const { document } = new JSDOM(`<!doctype html><style>${lies('cva.css')}</style>`).window;
    const alle = [];
    const sammle = (regeln, oben) => {
      for (const r of regeln) {
        if (r.selectorText !== undefined) alle.push({ r, oben });
        else if (r.cssRules) sammle(r.cssRules, false);
      }
    };
    sammle(document.styleSheets[0].cssRules, true);
    return alle.filter(({ r }) => /rolltemplate|cva-roll/.test(r.selectorText));
  };
  const templateKlassen = () => [...doc().querySelector('rolltemplate.sheet-rolltemplate-cva').querySelectorAll('[class]')]
    .flatMap((e) => [...e.classList]);
  test('keine Template-Klasse trägt sheet-, und jede gestylte Klasse hat CSS in beiden Formen', () => {
    const klassen = templateKlassen();
    expect(klassen.length).toBeGreaterThan(10);
    expect(klassen.filter((k) => k.startsWith('sheet-'))).toEqual([]);
    const teile = new Set(templateRegeln().flatMap(({ r }) => r.selectorText.split(',').map((x) => x.trim())));
    const ohne = [...teile].filter((t) => /\.cva-roll/.test(t));
    expect(ohne.length).toBeGreaterThan(10);
    for (const t of ohne) expect(teile.has(t.replace(/\.cva-roll/g, '.sheet-cva-roll')), `Zwilling von ${t}`).toBe(true);
    for (const t of teile) {
      if (/\.sheet-cva-roll/.test(t)) expect(teile.has(t.replace(/\.sheet-cva-roll/g, '.cva-roll')), `Zwilling von ${t}`).toBe(true);
    }
    // Klassen, die das Design tragen, haben CSS
    for (const k of ['cva-roll', 'cva-roll__box', 'cva-roll__erfolge', 'cva-roll__zahl', 'cva-roll__w', 'cva-roll__w--erfolg', 'cva-roll__w--eins', 'cva-roll__w--zone']) {
      expect(klassen, k).toContain(k);
      expect(ohne.some((t) => new RegExp(`\\.${k}(?![\\w-])`).test(t)), `CSS fuer .${k}`).toBe(true);
    }
  });
  test('Template-CSS: nur Top-Level-Regeln ab .sheet-rolltemplate-cva, nur Template-/Roll20-Klassen, literale Farben', () => {
    const regeln = templateRegeln();
    expect(regeln.length).toBeGreaterThan(10);
    const klassen = new Set(templateKlassen());
    for (const { r, oben } of regeln) {
      expect(oben, `${r.selectorText} nicht in @media o. ä.`).toBe(true);
      for (const teil of r.selectorText.split(',').map((x) => x.trim())) {
        expect(teil, teil).toMatch(/^\.sheet-rolltemplate-cva(?=[\s.:>]|$)/);
        for (const [, k] of teil.matchAll(/\.([\w-]+)/g)) {
          if (ROLL20_KLASSEN.includes(k) || k === 'sheet-rolltemplate-cva') continue;
          expect(klassen.has(k.replace(/^sheet-/, '')), `${teil}: Klasse ${k} kommt im Template vor`).toBe(true);
        }
      }
      expect(r.style.cssText, r.selectorText).not.toContain('var(');
    }
  });
  test('CSS enthält nichts, wofür Roll20 das Template-CSS verwirft (data:, eval, Sternchen, Nicht-ASCII, @charset, overscroll-behavior)', () => {
    const css = lies('cva.css');
    // Feedback-Runde 2, im Sandbox-Test eingegrenzt: jede data:-URI (SVG oder PNG) verwirft das ganze Template-CSS
    expect(css).not.toMatch(/data:/i);
    expect(css).not.toMatch(/eval/i);
    const zeile = css.split('\n').findIndex((z) => /[^\x00-\x7F]/.test(z));
    expect(zeile, `Nicht-ASCII in cva.css Zeile ${zeile + 1}`).toBe(-1);
    expect(css).not.toMatch(/\*\*/);
    expect(css).not.toMatch(/@charset/i);
    expect(css).not.toMatch(/overscroll-behavior/i);
    expect(css).not.toMatch(/\\2713|\\27[0-9a-f]{2}/i); // auch kein Escape eines hohen Zeichens
    for (const [kommentar] of css.matchAll(/\/\*[\s\S]*?\*\//g)) expect(kommentar).not.toMatch(/^\/\*\*|\*\*\//);
  });
  // Roll20-artige Grundregeln fuer Inline-Rolls (gelbe Box, farbige Raender, auch hoeher spezifisch unter .message).
  // Sie stehen NACH dem Bogen-CSS: unsere Regeln muessen ueber die Spezifitaet gewinnen, nicht ueber die Reihenfolge.
  const ROLL20_CSS = ['', '.message ', '.textchatcontainer .message ', '.textchatcontainer .message.rollresult ']
    .map((p) => `${p}.inlinerollresult{background-color:#FEF68E;border:2px solid #8FA4D4;padding:0 3px;font-weight:bold;font-size:1.1em;color:#000}`
      + `${p}.inlinerollresult.fullcrit{border:2px solid #3FB315}${p}.inlinerollresult.fullfail{border:2px solid #B31515}`
      + `${p}.inlinerollresult.importantroll{border:2px solid #4A57ED}`).join('');
  // Chat nachbauen: computed::-Werte erscheinen als span.inlinerollresult (mit Roll20-Zusatzklassen);
  // praefix: true = Roll20 setzt vor jede Template-Klasse sheet- (Legacy), false = Klassen bleiben unveraendert.
  // Roll20-Zusatzklasse je Feld (Wuerfelzeichen koennen fullcrit/fullfail/importantroll tragen: hier fullfail, der haerteste Fall)
  const ZUSATZ = (f) => (f === 'erfolge' ? 'fullcrit' : /^w/.test(f) ? 'fullfail' : '');
  const chatDom = (werte, { praefix }) => {
    // Roll20-Auswertung nachgebaut: {{#feld}}-Bloecke bleiben nur, wenn das Feld in werte steht ({{#erfolge}} nicht:
    // die Reihe ist hier immer da, der Test dazu prueft das rohe Template); Helfer {{#rollTotal() computed::kX N}} nur,
    // wenn werte.kX gleich N ist; sonstige {{...}} fallen weg
    let roh = doc().querySelector('rolltemplate.sheet-rolltemplate-cva').innerHTML
      .replace(/\{\{#rollTotal\(\) computed::(\w+) (\d+)\}\}([\s\S]*?)\{\{\/rollTotal\(\) computed::\1 \2\}\}/g,
        (m, f, n, inhalt) => (werte[f] === Number(n) ? inhalt : ''));
    for (const f of ['schaden', 'w_rest', ...Array.from({ length: 30 }, (_, i) => `w${i + 1}`)]) {
      roh = roh.replace(new RegExp(`[{][{]#${f}[}][}]([^]*?)[{][{]/${f}[}][}]`, 'g'), (m, inhalt) => (f in werte ? inhalt : ''));
    }
    roh = roh
      .replace(/\{\{computed::(\w+)\}\}/g, (_, f) => `<span class="inlinerollresult showtip ${ZUSATZ(f)}">${werte[f] ?? '1'}</span>`)
      .replace(/\{\{[^}]*\}\}/g, '');
    const dom = new JSDOM(`<!doctype html><html><head><style>${lies('cva.css')}</style><style>${ROLL20_CSS}</style></head><body>
      <div class="textchatcontainer"><div class="message rollresult"><div class="sheet-rolltemplate-cva">${roh}</div></div></div>
      </body></html>`);
    const d = dom.window.document;
    if (praefix) {
      for (const e of d.querySelectorAll('.sheet-rolltemplate-cva [class]')) {
        e.className = [...e.classList].map((k) => (ROLL20_KLASSEN.includes(k) || k === 'showtip' ? k : `sheet-${k}`)).join(' ');
      }
    }
    const k = (name) => `.${praefix ? 'sheet-' : ''}${name}`;
    return { d, k, stil: (e) => dom.window.getComputedStyle(e) };
  };
  const GOLD = 'rgb(214, 154, 24)';
  const HELL = 'rgb(253, 250, 241)';
  const DUNKEL = 'rgb(7, 28, 44)';
  const ROT = 'rgb(229, 72, 77)';
  // Trefferzonen-Wuerfel (Team, Dezember): ohne Flaeche, Zeichen rosa, bei Erfolg lila (auch eine Eins im Krit bleibt rosa)
  const ROSA = 'rgb(255, 138, 200)';
  const LILA = 'rgb(167, 123, 255)';
  const OHNE_BOX = (stil, e, name) => {
    expect(stil(e).backgroundColor, `${name}: Hintergrund`).toMatch(/transparent|rgba\(0, 0, 0, 0\)/);
    expect(stil(e).borderTopStyle, `${name}: Rand`).toBe('none');
    expect(stil(e).fontWeight, `${name}: Schriftstaerke`).not.toBe('bold');
  };
  for (const praefix of [true, false]) {
    const mit = `Chat (${praefix ? 'mit' : 'ohne'} sheet--Präfix)`;
    test(`${mit}: dunkler Kasten, umrandete Kästen, Würfel in Wurfreihenfolge, Trefferzone bei Erfolg lila`, () => {
      const { d, k, stil } = chatDom({ w1: '⚅', k1: 1, w2: '⚀', k2: 0, w3: '⚂', k3: 0, schaden: 5 }, { praefix });
      if (praefix) expect(d.querySelector('.cva-roll')).toBeNull();
      const kasten = d.querySelector(k('cva-roll'));
      expect(kasten).not.toBeNull();
      expect(stil(kasten).backgroundColor).toBe(DUNKEL);
      const erfolge = d.querySelector(k('cva-roll__erfolge'));
      expect(stil(erfolge).borderTopStyle).toBe('solid');
      expect(stil(erfolge).borderTopColor).toBe(HELL);
      const plaetze = [...d.querySelectorAll(`${k('cva-roll__wuerfel')} ${k('cva-roll__w')}`)];
      expect(plaetze.map((e) => e.textContent)).toEqual(['⚅', '⚀', '⚂']);
      const [p1, p2, p3] = plaetze.map((e) => e.querySelector('.inlinerollresult'));
      expect(plaetze[0].classList.contains(`${praefix ? 'sheet-' : ''}cva-roll__w--zone`)).toBe(true);
      expect(plaetze[1].classList.contains(`${praefix ? 'sheet-' : ''}cva-roll__w--zone`)).toBe(false);
      // Platz 1 (Trefferzone) mit Erfolg: Zeichen lila, keine Flaeche (Team: keine farbige Hinterlegung)
      expect(stil(p1).color).toBe(LILA);
      OHNE_BOX(stil, p1, 'Trefferzone');
      // jeder Wuerfel ist inline-block: Reihe bricht zwischen den Wuerfeln um (kein Leerraum dazwischen)
      for (const p of plaetze) expect(stil(p).display).toBe('inline-block');
      // Platz 2/3: Zeichen hell, ohne Flaeche; Roll20s Inline-Roll-Box neutralisiert
      for (const [name, e] of Object.entries({ p2, p3 })) {
        expect(stil(e).color, name).toBe(HELL);
        OHNE_BOX(stil, e, name);
      }
      const zahl = d.querySelector(`${k('cva-roll__zahl')} .inlinerollresult`);
      const schaden = d.querySelector(`${k('cva-roll__schaden')} .inlinerollresult`);
      for (const [name, e] of Object.entries({ zahl, schaden })) {
        expect(e, name).not.toBeNull();
        OHNE_BOX(stil, e, name);
      }
      expect(stil(zahl).color).toBe(HELL);
      // Platzhalter-Tooltip der Symbole ist aus, die Erfolgszahl behaelt ihren Tooltip
      for (const e of [p1, p2, p3]) expect(stil(e).pointerEvents).toBe('none');
      expect(stil(zahl).pointerEvents).not.toBe('none');
    });
    test(`${mit}: Erfolge gold, Einsen nur bei kritischem Fehlschlag rot, Trefferzone rosa, bei Erfolg lila, ohne Fläche`, () => {
      const rot = chatDom({ w1: '⚀', k1: 2, w2: '⚀', k2: 2, w3: '⚃', k3: 1 }, { praefix });
      const r = [...rot.d.querySelectorAll(`${rot.k('cva-roll__w')} .inlinerollresult`)];
      expect(r.length).toBe(3);
      // Trefferzone als Eins im kritischen Fehlschlag: bleibt rosa (Team: "als waere er nichts")
      expect(rot.stil(r[0]).color).toBe(ROSA);
      OHNE_BOX(rot.stil, r[0], 'Trefferzone Eins im Krit');
      expect(rot.stil(r[1]).color).toBe(ROT);
      OHNE_BOX(rot.stil, r[1], 'rote Eins');
      expect(rot.stil(r[2]).color).toBe(GOLD);
      OHNE_BOX(rot.stil, r[2], 'goldener Erfolg');
      const hell = chatDom({ w1: '⚂', k1: 0 }, { praefix });
      const h = hell.d.querySelector(`${hell.k('cva-roll__w')} .inlinerollresult`);
      expect(hell.stil(h).color).toBe(ROSA);
      OHNE_BOX(hell.stil, h, 'Trefferzone rosa');
    });
    test(`${mit}: Rest ab Würfel 31 als weißer Text, ohne Würfel kein Würfelkasten`, () => {
      const rest = chatDom({ w1: '⚀', k1: 0, w_rest: '⚁ ⚂' }, { praefix });
      const plaetze = [...rest.d.querySelectorAll(`${rest.k('cva-roll__wuerfel')} ${rest.k('cva-roll__w')}`)];
      expect(plaetze.map((e) => e.textContent)).toEqual(['⚀', '⚁ ⚂']);
      const w = plaetze[1].querySelector('.inlinerollresult');
      expect(rest.stil(w).color).toBe(HELL);
      expect(rest.stil(w).backgroundColor).toMatch(/transparent|rgba\(0, 0, 0, 0\)/);
      OHNE_BOX(rest.stil, w, 'Rest');
      const leer = chatDom({}, { praefix });
      expect(leer.d.querySelector(leer.k('cva-roll__wuerfel'))).toBeNull();
      expect(leer.d.querySelector(leer.k('cva-roll__w'))).toBeNull();
    });
  }
  for (const praefix of [true, false]) {
    test(`Chat (${praefix ? 'mit' : 'ohne'} sheet--Präfix): Schaden-Kasten neben dem Erfolge-Kasten, beide zentriert im selben Träger`, () => {
      const { d, k, stil } = chatDom({ schaden: 7 }, { praefix });
      const box = d.querySelector(k('cva-roll__schaden-box'));
      expect(box).not.toBeNull();
      expect(box.textContent).toContain('Schaden');
      expect(box.querySelector(k('cva-roll__wort')).textContent.trim()).toBe('Schaden');
      expect(box.querySelector(k('cva-roll__zahl')).textContent.trim()).toBe('7');
      const erfolge = d.querySelector(k('cva-roll__erfolge'));
      expect(erfolge.parentElement).toBe(box.parentElement);
      const reihe = box.parentElement;
      expect(reihe.classList.contains(`${praefix ? 'sheet-' : ''}cva-roll__reihe`)).toBe(true);
      expect(stil(reihe).display).toBe('flex');
      expect(stil(reihe).justifyContent).toBe('center');
      expect(stil(box).borderTopStyle).toBe('solid');
      expect(stil(box).borderTopColor).toBe('rgb(253, 250, 241)');
      const roll = box.querySelector('.inlinerollresult');
      expect(stil(roll).backgroundColor).toMatch(/transparent|rgba\(0, 0, 0, 0\)/);
      expect(stil(roll).borderTopStyle).toBe('none');
      expect(stil(roll).fontWeight).not.toBe('bold');
      expect(stil(roll).color).toBe('rgb(253, 250, 241)');
    });
    test(`Chat (${praefix ? 'mit' : 'ohne'} sheet--Präfix): ohne Schaden steht der Erfolge-Kasten allein im Träger`, () => {
      const { d, k, stil } = chatDom({}, { praefix });
      expect(d.querySelector(k('cva-roll__schaden-box'))).toBeNull();
      const erfolge = d.querySelector(k('cva-roll__erfolge'));
      const reihe = erfolge.parentElement;
      expect(reihe.classList.contains(`${praefix ? 'sheet-' : ''}cva-roll__reihe`)).toBe(true);
      expect(reihe.children.length).toBe(1);
      expect(stil(reihe).justifyContent).toBe('center');
    });
  }
  test('Würfelplätze: genau 30, Kasten nur mit w1, je Platz drei Zweige über computed::k<i>, Platz 1 als Zone', () => {
    const rt = doc().querySelector('rolltemplate.sheet-rolltemplate-cva').innerHTML;
    expect(rt).not.toContain('wuerfel_erfolg');
    expect(rt).not.toContain('wuerfel_rest');
    expect(rt.match(/\{\{#w\d+\}\}/g).length).toBe(30);
    for (let i = 1; i <= 30; i++) expect(rt.split(`{{#w${i}}}`).length - 1, `w${i}`).toBe(1);
    expect(rt).not.toContain('{{#w31}}');
    expect(rt.split('{{#w_rest}}').length - 1).toBe(1);
    expect(rt).toContain('{{computed::w_rest}}');
    // Kasten und Platzhalter nur innerhalb von {{#w1}}
    const kasten = rt.match(/\{\{#w1\}\}\s*<div class="cva-roll__box cva-roll__wuerfel">([\s\S]*?)<\/div>\{\{\/w1\}\}/);
    expect(kasten).not.toBeNull();
    expect(rt.replace(/\{\{#w1\}\}[\s\S]*?\{\{\/w1\}\}/, '')).not.toContain('cva-roll__wuerfel');
    // Inhalt zwischen {{#tag}} und {{/tag}} (ohne Regex, die Helfer enthalten Klammern)
    const block = (text, tag) => {
      const von = text.indexOf(`{{#${tag}}}`);
      const bis = text.indexOf(`{{/${tag}}}`);
      return von < 0 || bis < von ? null : text.slice(von + tag.length + 5, bis);
    };
    for (let i = 1; i <= 30; i++) {
      // Platz 1 liegt im Rahmen {{#w1}} des Kastens, Platz 2..30 haben einen eigenen Rahmen
      const rahmen = i === 1 ? kasten[1] : block(kasten[1], `w${i}`);
      expect(rahmen, `Rahmen Platz ${i}`).not.toBeNull();
      for (const [art, klasse] of [[1, 'cva-roll__w cva-roll__w--erfolg'], [2, 'cva-roll__w cva-roll__w--eins'], [0, 'cva-roll__w']]) {
        const inhalt = block(rahmen, `rollTotal() computed::k${i} ${art}`);
        expect(inhalt, `Platz ${i} Art ${art}`).not.toBeNull();
        expect(inhalt).toContain(`{{computed::w${i}}}`);
        expect(inhalt).toContain(`class="${klasse}${i === 1 ? ' cva-roll__w--zone' : ''}"`);
      }
    }
    expect(rt).not.toMatch(/\{\{[#^/]*\w+\(\) k\d+/); // Helfer nie auf dem Rohwert
    const zahl = doc().querySelector('.cva-roll__erfolge .cva-roll__zahl');
    expect(zahl.textContent).toContain('{{computed::erfolge}}');
  });
});

describe('Ausrüstung-Tab und Picker (Task 7)', () => {
  const doc = () => new JSDOM(lies('cva.html')).window.document;
  const namen = (d) => new Set([...d.querySelectorAll('[name]')].map((e) => e.getAttribute('name')));

  test('feste Attribute vorhanden', () => {
    const n = namen(doc());
    const erwartet = ['anderes', 'ruki', 'dalsin', 'tolvar', 'traglast',
      'picker_offen', 'picker_ziel', 'picker_alle'];
    for (const z of ['kopf', 'torso', 'arme', 'beine']) {
      for (const f of ['name', 'sr', 'gk', 'kategorie', 'beschreibung', 'offen', 'krit', 'notiz']) erwartet.push(`ruestung_${z}_${f}`);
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

  test('W-Verdrahtung: jeder GW (triggeredFuncs wNachGw) und die Fertigkeits-Auswahl lösen W aus', () => {
    const html = lies('cva.html');
    const casc = (n) => JSON.parse(html.match(new RegExp(`"attr_${n.replaceAll('$', '\\$')}":(\\{[^}]*\\})`))[1]);
    expect(casc('musik_gw').triggeredFuncs).toEqual(['wNachGw']);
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
    for (const n of ['kopf_kopf_sr', 'kopf_torso_krit', 'kopf_torso_notiz']) {
      expect(d.querySelector(`[name="attr_${n}"]`).getAttribute('title'), n).toMatch(/\S/);
    }
  });
});

describe('Talente-Tab (Task 9)', () => {
  const doc = () => new JSDOM(lies('cva.html')).window.document;
  const casc = (n) => JSON.parse(lies('cva.html').match(new RegExp(`"attr_${n.replaceAll('$', '\\$')}":(\\{[^}]*\\})`))[1]);
  const optionen = (d, sel) => [...d.querySelectorAll(`${sel} option`)].map((o) => o.getAttribute('value'));

  test('Grundzauber-Section mit Feldern und Knöpfen', () => {
    const d = doc();
    const feld = (f) => d.querySelector(`fieldset.repeating_grundzauber [name="attr_${f}"]`);
    for (const f of ['name', 'dauer', 'talentbaum', 'fertigkeit', 'w', 'beschreibung', 'favorit', 'kosten', 'kosten_ressource',
      'kosten_abziehen', 'optionen']) {
      expect(feld(f), f).not.toBeNull();
    }
    expect(feld('w').hasAttribute('readonly')).toBe(true);
    expect(optionen(d, 'fieldset.repeating_grundzauber select[name="attr_fertigkeit"]')).toHaveLength(37);
    expect(d.querySelector('fieldset.repeating_grundzauber button[name="act_grundzauber-wuerfeln"]')).not.toBeNull();
    expect(d.querySelector('fieldset.repeating_grundzauber button[name="act_grundzauber-panel"]')).not.toBeNull();
    const add = d.querySelector('button[name="act_grundzauber-hinzufuegen"]');
    expect(add).not.toBeNull();
    expect(add.closest('fieldset')).toBeNull();
    expect(add.textContent.trim()).toBe('Grundzauber hinzufügen');
  });

  test('Talentbaum-Zeile: Kopf, Unter-Tab-Steuerung, Grade', () => {
    const d = doc();
    const feld = (f) => d.querySelector(`fieldset.repeating_talentbaeume [name="attr_${f}"]`);
    for (const f of ['name', 'freigeschaltet', 'leitfertigkeit', 'leitfertigkeit_fw', 'ist_aktiv', 'optionen', 'loeschen_bestaetigt',
      'grad1_offen', 'grad2_offen', 'grad3_offen', 'grad4_offen', 'grad5_offen']) {
      expect(feld(f), f).not.toBeNull();
    }
    expect(feld('ist_aktiv').getAttribute('type')).toBe('hidden');
    expect(feld('leitfertigkeit_fw').hasAttribute('readonly')).toBe(true);
    expect(feld('freigeschaltet').getAttribute('type')).toBe('checkbox');
    expect(feld('grad1_offen').hasAttribute('checked')).toBe(true);
    expect(feld('grad2_offen').hasAttribute('checked')).toBe(false);
    const leit = optionen(d, 'fieldset.repeating_talentbaeume select[name="attr_leitfertigkeit"]');
    expect(leit).toEqual(['', ...daten.FERTIGKEITEN.map((f) => f.key)]);
    for (const a of ['talentbaum-waehlen', 'talentbaum-loeschen']) {
      expect(d.querySelector(`fieldset.repeating_talentbaeume button[name="act_${a}"]`), a).not.toBeNull();
    }
    const aktiv = d.querySelector('input[name="attr_talente_aktiv"]');
    expect(aktiv.getAttribute('type')).toBe('hidden');
    expect(aktiv.getAttribute('value')).toBe('grundzauber');
  });

  test('Unter-Tab-Leiste: Grundzauber, Baum-Zeilen, + in dieser Reihenfolge', () => {
    const d = doc();
    const leiste = d.querySelector('.cva-talente .tl-leiste');
    expect(leiste).not.toBeNull();
    const gz = leiste.querySelector(':scope > button[name="act_grundzauber-waehlen"]');
    const fs = leiste.querySelector(':scope > fieldset.repeating_talentbaeume');
    const plus = leiste.querySelector(':scope > button[name="act_talentbaum-hinzufuegen"]');
    expect(gz && fs && plus).toBeTruthy();
    expect(gz.textContent.trim()).toBe('Grundzauber');
    expect(gz.compareDocumentPosition(fs) & 4).toBeTruthy();
    expect(fs.compareDocumentPosition(plus) & 4).toBeTruthy();
    // Reiter-Knopf je Zeile zeigt den Baumnamen
    expect(fs.querySelector('button[name="act_talentbaum-waehlen"] span[name="attr_name"]')).not.toBeNull();
  });

  test('genau 18 Slot-Präfixe, Grad 3 nur leer/passiv', () => {
    const d = doc();
    const typSelects = [...d.querySelectorAll('fieldset.repeating_talentbaeume select')]
      .map((s) => s.getAttribute('name').match(/^attr_(g\d_t\d)_typ$/)).filter(Boolean).map((m) => m[1]);
    expect(typSelects).toEqual(SLOTS);
    const praefixe = new Set([...d.querySelectorAll('fieldset.repeating_talentbaeume [name^="attr_g"]')]
      .map((e) => e.getAttribute('name').match(/^attr_(g\d_t\d)_|^attr_(grad\d)_/)).map((m) => m[1]).filter(Boolean));
    expect([...praefixe]).toEqual(SLOTS);
    for (const s of SLOTS) {
      const w = optionen(d, `fieldset.repeating_talentbaeume select[name="attr_${s}_typ"]`);
      expect(w, s).toEqual(s.startsWith('g3') ? ['leer', 'passiv'] : ['leer', 'boni', 'text', 'zauber']);
    }
  });

  test('jeder Slot hat alle Felder und Knöpfe', () => {
    const d = doc();
    for (const s of SLOTS) {
      for (const f of ['typ', 'name', 'erlernt', 'favorit', 'ap', 'gs', 'rw', 'schadensart', 'fertigkeit', 'w', 'beschreibung',
        'kosten', 'kosten_ressource', 'kosten_abziehen', 'buff_art', 'buff_wert', 'buff_text', 'fertigkeiten', 'fertigkeiten_anzeige']) {
        expect(d.querySelector(`fieldset.repeating_talentbaeume [name="attr_${s}_${f}"]`), `${s}_${f}`).not.toBeNull();
      }
      const b = s.replace('_', '-');
      for (const a of ['wuerfeln', 'panel', 'picker-oeffnen']) {
        expect(d.querySelector(`fieldset.repeating_talentbaeume button[name="act_${b}-${a}"]`), `${b}-${a}`).not.toBeNull();
      }
      // Erlernt: Checkbox + versteckter Spiegel fuer die CSS-Ausgrauung; Typ: Select + Spiegel
      expect(d.querySelector(`fieldset.repeating_talentbaeume input[type="checkbox"][name="attr_${s}_erlernt"]`)).not.toBeNull();
      expect(d.querySelector(`fieldset.repeating_talentbaeume input.erlernt-wert[type="hidden"][name="attr_${s}_erlernt"]`)).not.toBeNull();
      expect(d.querySelector(`fieldset.repeating_talentbaeume input.typ-wert[type="hidden"][name="attr_${s}_typ"]`)).not.toBeNull();
    }
  });

  test('Cascade: W der Slots und Grundzauber, Leitfertigkeits-FW', () => {
    expect(casc('repeating_talentbaeume_$x_g1_t1_fertigkeit').affects).toEqual(['repeating_talentbaeume_$x_g1_t1_w']);
    expect(casc('repeating_talentbaeume_$x_g5_t2_w').calculation).toBe('berechneW');
    expect(casc('repeating_grundzauber_$x_fertigkeit').affects).toEqual(['repeating_grundzauber_$x_w']);
    expect(casc('repeating_grundzauber_$x_w').calculation).toBe('berechneW');
    expect(casc('repeating_talentbaeume_$x_leitfertigkeit').affects).toEqual(['repeating_talentbaeume_$x_leitfertigkeit_fw']);
    expect(casc('repeating_talentbaeume_$x_leitfertigkeit_fw').calculation).toBe('berechneLeitFw');
    expect(casc('seefahrt_fischen_fw').affects).toEqual(['seefahrt_fischen_gw', 'repeating_talentbaeume_$x_leitfertigkeit_fw']);
  });

  test('alle Eingaben und Knöpfe im Tab haben Titel oder aria-label', () => {
    const tab = doc().querySelector('.cva-talente');
    expect(tab).not.toBeNull();
    const ohne = [...tab.querySelectorAll('input, button, select, textarea')]
      .filter((e) => e.type !== 'hidden' && !e.getAttribute('aria-label') && !e.getAttribute('title'))
      .map((e) => e.getAttribute('name'));
    expect(ohne).toEqual([]);
  });

  test('CSS: Unter-Tabs über display: contents, kein :has', () => {
    const css = lies('cva.css');
    expect(css).toContain('display: contents');
    expect(css).toMatch(/\.tl-aktiv\[value=["']?1["']?\]/);
    expect(css).not.toContain(':has(');
  });
});

describe('Select-Beschriftungen (Nachbesserung Task 9)', () => {
  // K-Scaffolds +option rendert seinen Block verzoegert: in Schleifen sah jede Option den letzten Wert.
  const doc = () => new JSDOM(lies('cva.html')).window.document;
  const texte = (sel) => [...sel.querySelectorAll('option')].map((o) => o.textContent.trim());
  test('Fertigkeits-Auswahlen zeigen die Fertigkeitsnamen', () => {
    const d = doc();
    const erwartet = ['Keine', ...daten.FERTIGKEITEN.map((f) => f.name)];
    for (const sel of d.querySelectorAll('select[name="attr_fertigkeit"], select[name$="_fertigkeit"], select[name="attr_leitfertigkeit"]')) {
      expect(texte(sel), sel.getAttribute('name')).toEqual(erwartet);
    }
  });
  test('Talent-Typen beschriftet', () => {
    const d = doc();
    expect(texte(d.querySelector('select[name="attr_g1_t1_typ"]'))).toEqual(['Leer', 'Boni', 'Text', 'Zauber']);
    expect(texte(d.querySelector('select[name="attr_g3_t4_typ"]'))).toEqual(['Leer', 'Passiv']);
  });
});

describe('Icons als Bilddateien (Fix-Runde Task 9, Feedback-Runde 2)', () => {
  const ICONS = ['arrow', 'book', 'dice', 'gear', 'hammer', 'plus', 'skull', 'star-empty', 'star'];
  test('kein Inline-SVG im Bogen, Icons als leere aria-hidden-Spans', () => {
    const html = lies('cva.html');
    expect(html).not.toMatch(/<svg/i);
    const d = new JSDOM(html).window.document;
    const ikonen = [...d.querySelectorAll('span.ikon')];
    expect(ikonen.length).toBeGreaterThan(100);
    for (const i of ikonen) {
      expect(i.getAttribute('aria-hidden')).toBe('true');
      expect(i.innerHTML).toBe('');
      expect([...i.classList].some((k) => ICONS.includes(k.replace(/^ikon-/, '')))).toBe(true);
    }
    // Wuerfelknoepfe behalten ihre Beschriftung
    const knopf = d.querySelector('button[name="act_fertigkeit-athletik-wuerfeln"]');
    expect(knopf.querySelector('span.ikon.ikon-dice')).not.toBeNull();
    expect(knopf.getAttribute('aria-label')).toBe('Athletik würfeln');
    // Stern: leer + gefuellt
    const stern = d.querySelector('fieldset.repeating_waffen .favorit-stern');
    expect(stern.querySelector('.ikon-star-empty')).not.toBeNull();
    expect(stern.querySelector('.ikon-star')).not.toBeNull();
  });
  // Feedback-Runde 2: keine Masken mit data:-URI mehr, sondern Bilddateien je Farbe (hell/gold) von BILD_BASIS.
  // Adressen stehen direkt in background-image, nicht in CSS-Variablen (url() in Custom Properties ist in Roll20 ungeprueft).
  test('cva.css definiert jedes Icon mit heller und goldener Bilddatei, direkt in background-image', () => {
    const css = lies('cva.css');
    const regeln = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), body }));
    for (const n of ICONS) {
      const hell = regeln.find((r) => r.sel.endsWith(`.ikon-${n}`) && !r.sel.includes(','));
      expect(hell, n).toBeDefined();
      expect(hell.body, n).toContain(`background-image: url("${bildUrl(`${n}-hell.svg`)}")`);
      const gold = regeln.find((r) => r.sel.split(',').some((t) => t.trim().endsWith(`.wuerfel-gold .ikon-${n}`)));
      expect(gold, `${n} gold`).toBeDefined();
      expect(gold.body, `${n} gold`).toContain(`background-image: url("${bildUrl(`${n}-gold.svg`)}")`);
    }
    expect(css).toMatch(/\.ikon\s*\{[^}]*background-size:\s*contain/);
    expect(css).not.toMatch(/mask-image/);
    expect(css).not.toMatch(/--ikon-/);
  });

  test('Bilddateien: je Icon hell und gold in build/images, ohne currentColor, in der Bogenfarbe', () => {
    for (const n of ICONS) {
      for (const [farbe, wert] of [['hell', FARBEN.hell], ['gold', FARBEN.gold]]) {
        const svg = readFileSync(new URL(`images/${n}-${farbe}.svg`, BUILD), 'utf8');
        expect(svg, `${n}-${farbe}`).not.toMatch(/currentColor/i);
        expect(svg, `${n}-${farbe}`).toContain(wert);
      }
    }
  });

  test('jede Bildadresse im CSS zeigt auf BILD_BASIS und eine vorhandene Datei', () => {
    const css = lies('cva.css').replace(/@import url\([^)]*\);/, '');
    const urls = [...css.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
    expect(urls.length).toBeGreaterThan(18);
    for (const u of urls) {
      expect(u.startsWith(BILD_BASIS), u).toBe(true);
      const datei = u.slice(BILD_BASIS.length).replace(/\?.*$/, '');
      expect(existsSync(new URL(`images/${datei}`, BUILD)), u).toBe(true);
      expect(u, 'Versionsparameter gegen veraltete Caches').toMatch(/\?v=[0-9a-f]{8}$/);
    }
  });

  test('jedes Icon nutzt die Datei seiner Textfarbe (gold nur, wo die Farbe gold ist)', () => {
    const { window, document } = roll20Dom();
    // goldene Zustaende einschalten: Favorit, Grundzauber-Zahnrad, Talentbaum-Zahnrad
    for (const s of ['.favorit-stern input', '.gz-opt-box', '.tl-opt-box']) document.querySelector(s).checked = true;
    const farbe = (v) => String(v).replace(/\s/g, '');
    let gold = 0;
    for (const i of document.querySelectorAll('span.ikon')) {
      const cs = window.getComputedStyle(i);
      const istGold = farbe(cs.color) === 'rgb(214,154,24)';
      if (istGold) gold++;
      // geprueft wird der Dateiname der geladenen Bilddatei
      expect(cs.backgroundImage, `${i.className} in ${i.parentElement.className} (Farbe ${cs.color})`)
        .toMatch(istGold ? /-gold\.svg\?v=/ : /-hell\.svg\?v=/);
    }
    expect(gold).toBeGreaterThan(30); // goldene Wuerfel, Picker-Zahnraeder, angehakte Zustaende
  });
});

describe('Baum-Reiter Barrierefreiheit (Fix-Runde Task 9)', () => {
  test('Reiter-Knopf: sichtbarer Baumname ist der Name, kein überschreibendes aria-label', () => {
    const d = new JSDOM(lies('cva.html')).window.document;
    const k = d.querySelector('fieldset.repeating_talentbaeume button[name="act_talentbaum-waehlen"]');
    expect(k.hasAttribute('aria-label')).toBe(false);
    expect(k.getAttribute('title')).toBe('Talentbaum anzeigen');
  });
});

describe('Bio-Tab (Task 10)', () => {
  const doc = () => new JSDOM(lies('cva.html')).window.document;
  const bio = (d) => d.querySelector('.cva-bio');

  test('feste Attribute vorhanden', () => {
    const d = doc();
    const n = new Set([...d.querySelectorAll('[name]')].map((e) => e.getAttribute('name')));
    for (const e of ['heldenchronik', 'persoenlichkeit_1', 'persoenlichkeit_2', 'geschlecht', 'groesse', 'alter',
      'aussehen', 'backstory', 'notizen']) expect(n.has(`attr_${e}`), e).toBe(true);
  });

  test('Heldenchronik: 6 Spalten mit Namen und Bereichen, Hidden-Input vor der Tabelle', () => {
    const d = doc();
    const spalten = [...bio(d).querySelectorAll('.hc-stufe')];
    expect(spalten.map((s) => s.querySelector('.hc-name').textContent.trim()))
      .toEqual(daten.HELDENCHRONIK.map((s) => s.name));
    expect(spalten.map((s) => s.querySelector('.hc-bereich').textContent.trim()))
      .toEqual(['0-69', '70-139', '140-209', '210-279', '280-349', '350+']);
    expect(spalten.map((s) => s.getAttribute('data-stufe'))).toEqual(daten.HELDENCHRONIK.map((s) => s.key));
    const hidden = bio(d).querySelector('input[name="attr_heldenchronik"]');
    expect(hidden.getAttribute('type')).toBe('hidden');
    expect(hidden.compareDocumentPosition(bio(d).querySelector('.hc-tabelle')) & 4).toBeTruthy();
  });

  test('ep_gesamt stoesst heldenchronik an; CSS hebt die Stufe hervor', () => {
    const html = lies('cva.html');
    expect(html).toMatch(/heldenchronik/);
    expect(html).toContain('berechneHeldenchronik');
    const css = lies('cva.css');
    for (const s of daten.HELDENCHRONIK) expect(css.replace(/"/g, '')).toContain(`.hc-wert[value=${s.key}] ~ .bio-chronik .hc-stufe[data-stufe=${s.key}]`);
  });

  test('alle Eingaben im Bio-Tab haben Titel oder aria-label; Textfelder sind textarea', () => {
    const d = doc();
    for (const e of bio(d).querySelectorAll('input:not([type=hidden]), textarea, select, button')) {
      expect(e.getAttribute('title') || e.getAttribute('aria-label'), e.outerHTML).toBeTruthy();
    }
    for (const f of ['aussehen', 'backstory', 'notizen']) {
      expect(bio(d).querySelector(`textarea[name="attr_${f}"]`), f).not.toBeNull();
    }
  });
});

describe('Kampf-Tab (Task 12)', () => {
  const regeln = createRequire(import.meta.url)('../source/js/regeln.cjs');
  const doc = () => new JSDOM(lies('cva.html')).window.document;
  const json = (schluessel) => {
    const m = lies('cva.html').match(new RegExp(`"${schluessel.replaceAll('$', '\\$')}":(\\{[^}]*\\})`));
    return m ? JSON.parse(m[1]) : null;
  };
  const casc = (n) => json(`attr_${n}`);
  const SPIEGEL = ['repeating_favwaffen', 'repeating_favtalente', 'repeating_favverbrauch', 'repeating_favmagisch'];

  test('Zustände: Textarea oben im Tab über die volle Breite, beschriftet', () => {
    const tab = doc().querySelector('.cva-kampf');
    expect(tab).not.toBeNull();
    const zust = tab.querySelector('.kt-zustaende');
    expect(zust).not.toBeNull();
    expect(tab.firstElementChild).toBe(zust);
    expect(zust.querySelector('textarea[name="attr_zustaende"]')).not.toBeNull();
    expect(zust.textContent).toContain('Zustände');
  });

  test('Überschriften wie im Design', () => {
    const text = doc().querySelector('.cva-kampf').textContent;
    for (const t of ['Waffen:', 'Favoriten Gaben/Talente:', 'Standardzauber:', 'Ausrüstung:', 'Magische Gegenstände:']) expect(text).toContain(t);
  });

  test('alle vier Spiegel-Sections existieren mit quelle und Anzeige-Feldern (Feldliste aus regeln.SPIEGEL_FELDER)', () => {
    const d = doc();
    expect(Object.keys(regeln.SPIEGEL_FELDER)).toEqual(SPIEGEL);
    for (const s of SPIEGEL) {
      const fs = d.querySelector(`.cva-kampf fieldset.${s}`);
      expect(fs, s).not.toBeNull();
      expect(fs.querySelector('input[type="hidden"][name="attr_quelle"]'), `${s} quelle`).not.toBeNull();
      for (const f of regeln.SPIEGEL_FELDER[s]) expect(fs.querySelector(`[name="attr_${f}"]`), `${s} ${f}`).not.toBeNull();
      // Spiegel lassen sich nicht selbst favorisieren
      expect(fs.querySelector('[name="attr_favorit"]'), `${s} favorit`).toBeNull();
    }
  });

  test('K-Scaffold lädt jedes Spiegel-Feld und jedes vom Abgleich gelesene Quellfeld (sonst nicht idempotent)', () => {
    const html = lies('cva.html');
    const felder = (s) => {
      const m = html.match(new RegExp(String.raw`\{"section":"${s}","fields":(\[[^\]]*\])\}`));
      return m ? JSON.parse(m[1]) : [];
    };
    for (const s of SPIEGEL) for (const f of ['quelle', ...regeln.SPIEGEL_FELDER[s]]) expect(felder(s), `${s} ${f}`).toContain(f);
    const quellen = {
      repeating_waffen: ['favorit', 'name', 'ap', 'pa', 'gs', 'rw', 'gk', 'kx', 'modifikatoren', 'fertigkeit'],
      repeating_verbrauch: ['favorit', 'name', 'anzahl', 'beschreibung'],
      repeating_magisch: ['favorit', 'typ', 'name', 'kosten', 'kosten_ressource', 'ap', 'gs', 'rw', 'schadensart', 'fertigkeit', 'beschreibung',
        'verwendungen', 'verwendungen_max', 'verwendungen_text', 'buff_art', 'buff_wert', 'buff_text', 'fertigkeiten', 'ladekosten', 'ladezeitpunkt'],
      repeating_gaben: ['favorit', 'typ', 'name', 'beschreibung'],
      repeating_grundzauber: ['favorit', 'name', 'kosten', 'kosten_ressource', 'fertigkeit', 'beschreibung'],
      repeating_talentbaeume: ['g1_t1_favorit', 'g1_t1_typ', 'g1_t1_erlernt', 'g1_t1_name', 'g1_t1_kosten', 'g1_t1_kosten_ressource', 'g1_t1_ap',
        'g1_t1_gs', 'g1_t1_rw', 'g1_t1_schadensart', 'g1_t1_fertigkeit', 'g1_t1_beschreibung', 'g3_t4_typ', 'g5_t2_favorit'],
    };
    for (const [s, fs] of Object.entries(quellen)) for (const f of fs) expect(felder(s), `${s} ${f}`).toContain(f);
  });

  test('Spiegelfelder sind readonly (einzige Ausnahme: Aufklapp-Schalter im Ausrüstungs-Spiegel)', () => {
    const d = doc();
    for (const s of SPIEGEL) {
      const offen = [...d.querySelectorAll(`fieldset.${s} :is(input, textarea, select)`)]
        .filter((e) => e.type !== 'hidden' && !e.hasAttribute('readonly'))
        .map((e) => e.getAttribute('name'));
      expect(offen, s).toEqual(s === 'repeating_favverbrauch' ? ['attr_offen'] : []);
      expect(d.querySelectorAll(`fieldset.${s} select`).length, `${s} select`).toBe(0);
    }
  });

  test('Spiegel-Knöpfe: Stern entfernt Favorit, Würfel, In den Chat, Benutzen', () => {
    const d = doc();
    for (const s of SPIEGEL) {
      const stern = d.querySelector(`fieldset.${s} button[name="act_fav-entfernen"]`);
      expect(stern, s).not.toBeNull();
      expect(stern.getAttribute('aria-label')).toBe('Favorit entfernen');
      expect(json(`act_${s}_$x_fav-entfernen`)?.triggeredFuncs, s).toEqual(['favoritEntfernen']);
    }
    for (const s of ['repeating_favwaffen', 'repeating_favtalente', 'repeating_favmagisch']) {
      expect(d.querySelector(`fieldset.${s} button[name="act_fav-wuerfeln"]`), s).not.toBeNull();
      expect(d.querySelector(`fieldset.${s} button[name="act_fav-panel"]`), s).not.toBeNull();
    }
    expect(d.querySelector('fieldset.repeating_favtalente button[name="act_text-senden"]')).not.toBeNull();
    expect(d.querySelector('fieldset.repeating_favmagisch button[name="act_artefakt-benutzen"]')).not.toBeNull();
    expect(d.querySelector('fieldset.repeating_favverbrauch button[name="act_fav-wuerfeln"]')).toBeNull();
  });

  test('Standardzauber: Felder, Fertigkeit-Auswahl, W berechnet, Würfel', () => {
    const d = doc();
    const fs = d.querySelector('.cva-kampf fieldset.repeating_standardzauber');
    expect(fs).not.toBeNull();
    for (const f of ['name', 'ap', 'gs', 'rw', 'schadensart', 'fertigkeit', 'w', 'beschreibung']) {
      expect(fs.querySelector(`[name="attr_${f}"]`), f).not.toBeNull();
    }
    const opts = [...fs.querySelectorAll('select[name="attr_fertigkeit"] option')].map((o) => o.textContent.trim());
    expect(opts).toEqual(['Keine', ...daten.FERTIGKEITEN.map((f) => f.name)]);
    expect(fs.querySelector('input[name="attr_w"]').hasAttribute('readonly')).toBe(true);
    expect(fs.querySelector('button[name="act_standardzauber-wuerfeln"]')).not.toBeNull();
    expect(fs.querySelector('button[name="act_standardzauber-panel"]')).not.toBeNull();
    expect(casc('repeating_standardzauber_$x_fertigkeit').affects).toEqual(['repeating_standardzauber_$x_w']);
    expect(casc('repeating_standardzauber_$x_w').calculation).toBe('berechneW');
    // W des Standardzaubers folgt dem GW ueber wNachGw/regeln.wFelderSoll (Sheetworker-Test "Attribut -> GW")
  });

  test('Favoriten-Sterne aller Quellen lösen favoritUmschalten aus; Löschen von Quellzeilen favoritenAbgleichen', () => {
    for (const n of ['repeating_waffen_$x_favorit', 'repeating_verbrauch_$x_favorit', 'repeating_magisch_$x_favorit',
      'repeating_gaben_$x_favorit', 'repeating_grundzauber_$x_favorit', 'repeating_talentbaeume_$x_g1_t1_favorit',
      'repeating_talentbaeume_$x_g5_t2_favorit', 'kulturmerkmal_favorit', 'volksmerkmal_favorit']) {
      expect(casc(n)?.triggeredFuncs, n).toEqual(['favoritUmschalten']);
    }
    for (const s of ['waffen', 'verbrauch', 'magisch', 'gaben', 'grundzauber', 'talentbaeume']) {
      const f = json(`fieldset_repeating_${s}`);
      expect(f, s).not.toBeNull();
      expect(f.triggeredFuncs, s).toEqual(['favoritenAbgleichen']);
      expect(f.listener, s).toBe(`remove:repeating_${s}`);
    }
  });

  test('alle Eingaben und Knöpfe im Tab haben Titel oder aria-label', () => {
    const tab = doc().querySelector('.cva-kampf');
    const ohne = [...tab.querySelectorAll('input, button, select, textarea')]
      .filter((e) => e.type !== 'hidden' && !e.getAttribute('aria-label') && !e.getAttribute('title'))
      .map((e) => e.getAttribute('name'));
    expect(ohne).toEqual([]);
  });

  test('CSS: Hinzufügen/Ändern der Spiegel ausgeblendet, Knöpfe je aktion, kein :has', () => {
    const css = lies('cva.css');
    for (const s of SPIEGEL) expect(css).toMatch(new RegExp(`\\.repcontrol\\[data-groupname=["']?${s}["']?\\]`));
    expect(css).toMatch(/\.aktion-wert\[value=["']?wurf["']?\]/);
    expect(css).not.toContain(':has(');
  });
});

describe('Wurf-Panel (Task 13)', () => {
  const doc = () => new JSDOM(lies('cva.html')).window.document;
  const json = (schluessel) => {
    const m = lies('cva.html').match(new RegExp(`"${schluessel.replaceAll('$', '\\$')}":(\\{[^}]*\\})`));
    return m ? JSON.parse(m[1]) : null;
  };

  test('Panel-Attribute vorhanden, panel_sg Standard 1, Extras Standard 0', () => {
    const d = doc();
    const panel = d.querySelector('.cva .cva-panel');
    expect(panel).not.toBeNull();
    for (const n of ['panel_offen', 'panel_quelle', 'panel_fertigkeit', 'panel_rp_noetig', 'panel_mods_anzahl']) {
      expect(d.querySelector(`input[type="hidden"][name="attr_${n}"]`), n).not.toBeNull();
    }
    for (const n of ['panel_titel', 'panel_basis', 'panel_extra_wuerfel', 'panel_extra_erfolge', 'panel_extra_schaden', 'panel_sg',
      'panel_rp_ressource', 'panel_vorschau']) {
      expect(panel.querySelector(`[name="attr_${n}"]`), n).not.toBeNull();
    }
    expect(d.querySelector('input[name="attr_panel_sg"]').getAttribute('value')).toBe('1');
    for (const n of ['panel_extra_wuerfel', 'panel_extra_erfolge', 'panel_extra_schaden', 'panel_offen']) {
      expect(d.querySelector(`input[name="attr_${n}"]`).getAttribute('value'), n).toBe('0');
    }
    expect(d.querySelector('input[name="attr_panel_vorschau"]').hasAttribute('readonly')).toBe(true);
    expect(d.querySelector('input[name="attr_panel_basis"]').hasAttribute('readonly')).toBe(true);
    // Overlay-Geschwister: panel_offen steht vor dem Panel
    expect(d.querySelector('input[name="attr_panel_offen"] ~ .cva-panel')).not.toBeNull();
  });

  test('repeating_panelmods mit allen Feldern; aktiv-Checkbox nicht vorausgewählt', () => {
    const fs = doc().querySelector('.cva-panel fieldset.repeating_panelmods');
    expect(fs).not.toBeNull();
    for (const f of ['quelle', 'name', 'anzeige', 'art', 'wert', 'aktiv', 'kosten', 'kosten_ressource', 'kosten_abziehen', 'kosten_text']) {
      expect(fs.querySelector(`[name="attr_${f}"]`), f).not.toBeNull();
    }
    const aktiv = fs.querySelector('input[type="checkbox"][name="attr_aktiv"]');
    expect(aktiv.hasAttribute('checked')).toBe(false);
    const html = lies('cva.html');
    const m = html.match(/\{"section":"repeating_panelmods","fields":(\[[^\]]*\])\}/);
    expect(m).not.toBeNull();
    for (const f of ['quelle', 'name', 'anzeige', 'art', 'wert', 'aktiv', 'kosten', 'kosten_ressource', 'kosten_abziehen', 'kosten_text']) {
      expect(JSON.parse(m[1]), f).toContain(f);
    }
  });

  test('Vorschau-Trigger: aktiv und zusätzliche Würfel', () => {
    expect(json('attr_repeating_panelmods_$x_aktiv')?.triggeredFuncs).toEqual(['panelVorschauAktualisieren']);
    expect(json('attr_panel_extra_wuerfel')?.triggeredFuncs).toEqual(['panelVorschauAktualisieren']);
  });

  test('Knöpfe Würfeln/Abbrechen und deutsche Beschriftungen; RP-Auswahl mit Ressourcen', () => {
    const d = doc();
    const panel = d.querySelector('.cva-panel');
    expect(panel.querySelector('button[name="act_panel-wuerfeln"]').textContent.trim()).toBe('Würfeln');
    expect(panel.querySelector('button[name="act_panel-abbrechen"]').textContent.trim()).toBe('Abbrechen');
    expect(json('act_panel-wuerfeln')?.triggeredFuncs).toEqual(['panelWuerfeln']);
    expect(json('act_panel-abbrechen')?.triggeredFuncs).toEqual(['panelAbbrechen']);
    for (const t of ['Zusätzliche Würfel', 'Bonus-Erfolge', 'Schadensbonus', 'Schwierigkeit (SG)', 'Ressource für RP-Kosten']) {
      expect(panel.textContent, t).toContain(t);
    }
    const opts = [...panel.querySelectorAll('select[name="attr_panel_rp_ressource"] option')].map((o) => o.getAttribute('value'));
    expect(opts).toEqual(['', 'st', 'fo', 'ma', 'my']);
  });

  test('alle Eingaben und Knöpfe im Panel haben Titel oder aria-label', () => {
    const ohne = [...doc().querySelectorAll('.cva-panel :is(input, button, select, textarea)')]
      .filter((e) => e.type !== 'hidden' && !e.getAttribute('aria-label') && !e.getAttribute('title'))
      .map((e) => e.getAttribute('name'));
    expect(ohne).toEqual([]);
  });

  test('CSS: Overlay nur bei panel_offen=1, RP-Auswahl nur bei Bedarf, kein Hinzufügen, kein :has', () => {
    const css = lies('cva.css');
    expect(css).toMatch(/\.panel-offen\[value=["']?1["']?\]\s*~\s*\.cva-panel/);
    expect(css).toMatch(/\.panel-rp-noetig\[value=["']?1["']?\]\s*~\s*\.panel-rp/);
    expect(css).toMatch(/\.repcontrol\[data-groupname=["']?repeating_panelmods["']?\]/);
    expect(css).not.toContain(':has(');
  });
});

describe('Barrierefreiheit', () => {
  test('jedes Eingabefeld und jeder Knopf ist beschriftet', () => {
    const { document } = new JSDOM(lies('cva.html')).window;
    const ohne = [...document.querySelectorAll('input, select, textarea, button')]
      .filter((e) => e.type !== 'hidden' && !e.hasAttribute('hidden'))
      // sichtbarer Knopftext ist ein zugaenglicher Name
      .filter((e) => !(e.tagName === 'BUTTON' && e.textContent.trim()))
      .filter((e) => !e.getAttribute('aria-label') && !e.getAttribute('title') && !e.closest('label'))
      .map((e) => `${e.tagName.toLowerCase()}:${e.getAttribute('name')}`);
    expect(ohne).toEqual([]);
  });
});

describe('Barrierefreiheit: Titel', () => {
  test('kein Feld behält den K-Scaffold-Standardtitel @{...}', () => {
    const { document } = new JSDOM(lies('cva.html')).window;
    const standard = [...document.querySelectorAll('input, select, textarea, button')]
      .filter((e) => e.type !== 'hidden' && !e.hasAttribute('hidden') && !e.getAttribute('aria-label'))
      .filter((e) => (e.getAttribute('title') || '').includes('@{'))
      .map((e) => e.getAttribute('name'));
    expect(standard).toEqual([]);
  });
});

describe('Stärke/Geschick/Geist/Seele-Verdrahtung (T3, Feedback 9)', () => {
  test('jedes Attribut setzt die GWs seiner Fertigkeiten direkt (triggeredFuncs statt Cascade über alle W-Felder)', () => {
    const html = lies('cva.html');
    const casc = (n) => JSON.parse(html.match(new RegExp(`"attr_${n}":(\{[^}]*\})`))[1]);
    for (const a of daten.ATTRIBUTE) {
      expect(casc(a.key).triggeredFuncs, a.key).toEqual(['attributGwBerechnen']);
      expect(casc(a.key).affects, a.key).toEqual([]);
      expect(casc(a.key).listener, a.key).toBe(`change:${a.key}`);
    }
    // registriert, der Opener rechnet bestehende Charaktere neu
    expect(html).toContain('k.registerFuncs({ attributGwBerechnen, wNachGw });');
    expect(html).toMatch(/werteNeuBerechnen[^\n]*\}, \{ type: \['opener'\] \}\)/);
    expect(daten.FERTIGKEITEN.filter((f) => f.attribut === 'staerke')).toHaveLength(9);
  });
});

describe('Buff-Anzeige (V5)', () => {
  test('jeder Buff hat eine schreibgeschützte Kurzanzeige und ein Zahnrad für die Bearbeitungsfelder', () => {
    const { document } = new JSDOM(lies('cva.html')).window;
    const anzeigen = [...document.querySelectorAll('[name$="buff_anzeige"]')];
    expect(anzeigen.length).toBeGreaterThanOrEqual(4);
    for (const a of anzeigen) {
      expect(a.hasAttribute('readonly'), a.name).toBe(true);
      const zelle = a.closest('.buff-z');
      expect(zelle, a.name).not.toBeNull();
      const edit = zelle.querySelector('.buff-edit');
      expect(edit.getAttribute('type')).toBe('checkbox');
      // Bearbeitungsfelder liegen im Container hinter der Checkbox
      expect(zelle.querySelector('.buff-bearbeiten [name$="buff_art"]')).not.toBeNull();
      expect(zelle.querySelector('.buff-bearbeiten [name$="buff_wert"]')).not.toBeNull();
    }
  });
});

// Feedback 14 / Jannick: Im Roll20-Modus "Modify" (.repcontainer.editmode) lagen eigene, absolut positionierte
// Checkboxen (Waffen-/Grundzauber-Zahnrad, Sterne, Buff-Zahnrad) ueber dem Loeschknopf (.itemcontrol .repcontrol_del):
// Klick auf Loeschen schaltete das Zahnrad.
describe('Roll20-Modify-Modus: Löschknopf frei (Feedback 14)', () => {
  test('im editmode reagiert kein eigenes Element einer Zeile auf die Maus, der Löschknopf schon', () => {
    const { window, document } = roll20Dom({ editmode: true });
    const zeilen = [...document.querySelectorAll('.repcontainer.editmode > .repitem')];
    expect(zeilen.length).toBeGreaterThanOrEqual(10);
    const blockiert = [];
    for (const zeile of zeilen) {
      const steuerung = zeile.querySelector(':scope > .itemcontrol');
      for (const el of zeile.querySelectorAll('*')) {
        if (steuerung.contains(el)) continue;
        if (window.getComputedStyle(el).pointerEvents !== 'none') {
          blockiert.push(`${zeile.parentElement.dataset.groupname}: ${el.tagName.toLowerCase()}.${el.className} ${el.getAttribute('name') || ''}`);
        }
      }
      for (const knopf of steuerung.querySelectorAll('.repcontrol_del, .repcontrol_move')) {
        expect(window.getComputedStyle(knopf).pointerEvents).not.toBe('none');
      }
    }
    expect(blockiert.slice(0, 10)).toEqual([]);
  });

  test('Roll20s Zeilensteuerung liegt im editmode über allen eigenen Ebenen', () => {
    const { window, document } = roll20Dom({ editmode: true });
    const steuerung = document.querySelector('.repcontainer.editmode > .repitem > .itemcontrol');
    expect(Number(window.getComputedStyle(steuerung).zIndex)).toBeGreaterThanOrEqual(1000);
  });

  test('außerhalb des editmode bleiben Zahnräder und Sterne klickbar', () => {
    const { window, document } = roll20Dom();
    for (const sel of ['.wz-opt-box', '.gz-opt-box', '.favorit-stern input', '.buff-edit']) {
      const el = document.querySelector(`.repitem ${sel}`);
      expect(el, sel).not.toBeNull();
      expect(window.getComputedStyle(el).pointerEvents, sel).not.toBe('none');
    }
  });
});

// Feedback 3 / Jannick: Buff-Zahnrad bei Gaben und Kulturmerkmal reagierte nicht. Ursache: `.cva-gaben
// input[type=checkbox] { width: auto }` schlug `.buff-z > .buff-edit { width: 14px }`; K-Scaffold setzt fuer Checkboxen
// appearance:none und min-width: var(--checkboxWidth) (nicht definiert) -> die unsichtbare Checkbox war 0 px breit.
describe('Buff-Zahnrad und Picker bei Gaben/Kulturmerkmal (Feedback 3)', () => {
  const BUFF_ORTE = {
    Gabe: '.gb-gaben .repitem .buff-z',
    Kulturmerkmal: '.gb-kultur .buff-z',
    'Magischer Gegenstand': '.magisch .repitem .buff-z',
    Talent: '.repeating_talentbaeume + .repcontainer .buff-z, .tl-baum .repitem .buff-z',
  };

  test('Buff-Zahnrad-Checkbox hat überall eine feste Klickfläche (deckt das Zahnrad, mind. 14 px)', () => {
    const { window, document } = roll20Dom();
    for (const [ort, sel] of Object.entries(BUFF_ORTE)) {
      const zelle = document.querySelector(sel);
      expect(zelle, ort).not.toBeNull();
      const cs = window.getComputedStyle(zelle.querySelector(':scope > .buff-edit'));
      const zahn = window.getComputedStyle(zelle.querySelector(':scope > .buff-zahn'));
      expect(cs.position, ort).toBe('absolute');
      // Klickflaeche deckt das Zahnrad mindestens ab (Talente: 16 px aus .cva-talente input[type=checkbox])
      expect(parseFloat(cs.width), ort).toBeGreaterThanOrEqual(parseFloat(zahn.width));
      expect(parseFloat(cs.height), ort).toBeGreaterThanOrEqual(parseFloat(zahn.height));
      expect(parseFloat(cs.width), ort).toBeGreaterThanOrEqual(14);
    }
  });

  test('jede unsichtbare Overlay-Checkbox hat Breite und Höhe (keine 0-px-Klickfläche)', () => {
    const { window, document } = roll20Dom();
    const fehler = [];
    for (const cb of document.querySelectorAll('input[type="checkbox"]')) {
      if (cb.closest('fieldset')) continue; // Vorlagen, Roll20 rendert die Kopien in .repcontainer
      const cs = window.getComputedStyle(cb);
      if (cs.position !== 'absolute' || cs.opacity !== '0') continue;
      if (cs.width === 'auto' || cs.height === 'auto') fehler.push(`${cb.getAttribute('name')}: ${cs.width} x ${cs.height}`);
    }
    expect(fehler).toEqual([]);
  });

  test('Buff-Zahnrad toggelt die Bearbeitungsfelder (Checkbox steht vor ihren Geschwistern)', () => {
    const { window, document } = roll20Dom();
    for (const [ort, sel] of Object.entries(BUFF_ORTE)) {
      const zelle = document.querySelector(sel);
      const cb = zelle.querySelector(':scope > .buff-edit');
      const felder = zelle.querySelector(':scope > .buff-bearbeiten');
      expect(felder, ort).not.toBeNull();
      expect(cb.compareDocumentPosition(felder) & window.Node.DOCUMENT_POSITION_FOLLOWING, ort).toBeTruthy();
      expect(window.getComputedStyle(felder).display, `${ort} zu`).toBe('none');
      cb.checked = true;
      expect(window.getComputedStyle(felder).display, `${ort} offen`).toBe('block');
    }
  });

  test('Picker: angehakte Fertigkeiten sind sichtbar hervorgehoben', () => {
    const { window, document } = roll20Dom();
    const [an, aus] = document.querySelectorAll('.picker-eintrag input[type="checkbox"]');
    an.checked = true;
    const farbe = (el) => window.getComputedStyle(el).backgroundColor;
    expect(farbe(an)).not.toBe(farbe(aus));
    expect(farbe(an)).not.toMatch(/^(|transparent|rgba\(0, 0, 0, 0\))$/);
  });
});

// Gestaltung und Bedienbarkeit (Feedback-Runde 1, Task 2)
describe('Gestaltung: Checkboxen, Kontrast, Felder, Titel, Fokus', () => {
  const css = () => lies('cva.css');
  const html = () => lies('cva.html');
  const farbe = (v) => String(v).replace(/\s/g, '').toLowerCase();

  test('K-Scaffold-Checkbox-Variablen sind definiert (angehakt = gold mit Haken, Rand Surface)', () => {
    const c = css();
    for (const v of ['--checkboxBorderColor', '--checkedBackColor', '--checkColor', '--checkSize'])
      expect(c, v).toMatch(new RegExp(`${v}:[ ]*[^ ]`));
    // Haken ist per CSS gezeichnet (Roll20 verwirft das Template-CSS bei Nicht-ASCII): kein Textzeichen
    expect(c).toMatch(/--checkContent:\s*(''|"")/);
    expect(c).toMatch(/--checkedBackColor:\s*var\(--cva-secondary\)/);
    expect(c).toMatch(/--checkboxBorderColor:\s*var\(--cva-surface\)/);
    // Breite/Hoehe bleiben undefiniert, sonst wuerde min-width die Overlay-Checkboxen verbreitern
    expect(c).not.toMatch(/--checkboxWidth:/);
  });

  test('angehakte sichtbare Checkboxen haben einen nicht transparenten Hintergrund (AP/CP, Picker, Panel, Erprobt, ...)', () => {
    const { window, document } = roll20Dom();
    const sel = ['.kopf-kaestchen input[type="checkbox"]', '.picker-eintrag input[type="checkbox"]', '.panel-mod input[type="checkbox"]',
      '.wz-opt input[type="checkbox"]', '.kosten-felder input[type="checkbox"]', '.tl-loeschen-box'];
    for (const s of sel) {
      const cb = document.querySelector(s);
      expect(cb, s).not.toBeNull();
      cb.checked = true;
      const bg = window.getComputedStyle(cb).backgroundColor;
      expect(farbe(bg), s).not.toMatch(/^(|transparent|rgba\(0,0,0,0\))$/);
    }
  });

  test('Select, Option, Label und Tabellenzellen erben helle Schrift (kein Schwarz auf Dunkel)', () => {
    const { window, document } = roll20Dom();
    const hell = ['rgb(253, 250, 241)', 'rgb(187, 191, 194)', 'rgb(214, 154, 24)'].map(farbe);
    const pruefe = (s, el) => {
      expect(el, s).not.toBeNull();
      const c = farbe(window.getComputedStyle(el).color);
      expect(c, `${s}: ${c}`).not.toMatch(/^(rgb\(0,0,0\)|black|)$/);
      expect(hell, `${s}: ${c}`).toContain(c);
    };
    for (const s of ['.gb-zeile', '.gb-zeile span', '.picker-eintrag', '.panel-mod', '.panel-mod-name', '.wz-opt', '.wz-opt span',
      '.kopf-ruestung th', 'select', 'select option'])
      pruefe(s, document.querySelector(s));
    const o = window.getComputedStyle(document.querySelector('select option'));
    expect(farbe(o.backgroundColor)).toBe('rgb(7,28,44)');
  });

  test('editierbare Felder haben Unterlinie, schreibgeschützte nicht', () => {
    const { window, document } = roll20Dom();
    const frei = document.querySelector('.kopf-name input');
    // Kapitel ist schreibgeschuetzt: gestrichelte Unterlinie statt Inset-Linie (Feedback-Runde 2, Punkt 8)
    const kapitel = window.getComputedStyle(document.querySelector('[name="attr_kapitel"]'));
    expect(kapitel.boxShadow).not.toMatch(/inset/);
    expect(kapitel.borderBottomStyle).toBe('dashed');
    expect(kapitel.borderBottomWidth).toBe('1px');
    const nur = document.querySelector('.kopf-ruestung input[readonly]');
    expect(window.getComputedStyle(frei).boxShadow).toMatch(/inset/);
    expect(window.getComputedStyle(nur).boxShadow).not.toMatch(/inset/);
    expect(window.getComputedStyle(nur).borderBottomWidth).not.toMatch(/^[1-9]/);
    const gaben = document.querySelector('.gb-volk textarea');
    expect(window.getComputedStyle(gaben).boxShadow).toMatch(/inset/);
  });

  test('Charaktername groß und linksbündig (Feedback-Runde 2, Punkt 3)', () => {
    const { window, document } = roll20Dom();
    const name = window.getComputedStyle(document.querySelector('.kopf-name input'));
    expect(name.fontSize).toBe('40px');
    expect(name.textAlign).toBe('left');
  });

  test('Tabellentitel (.kt-titel) in Ausrüstung und Gaben', () => {
    const { document } = roll20Dom();
    const titel = (tab) => [...document.querySelectorAll(`.${tab} .kt-titel`)].map((e) => e.textContent.trim());
    expect(titel('cva-ausruestung')).toEqual(['Waffen:', 'Rüstung:', 'Magische Gegenstände:', 'Verbrauchsgegenstände:', 'Anderes:', 'Geld:']);
    expect(titel('cva-gaben')).toEqual(['Volksmerkmal:', 'Gaben:', 'Kulturmerkmal:']);
    // jeder Titel steht direkt vor seinem Block
    for (const g of document.querySelectorAll('.ar-gruppe'))
      expect(g.firstElementChild.className).toBe('kt-titel');
  });

  test('Abstand zwischen Charaktername und der Zeile darunter', () => {
    const { window, document } = roll20Dom();
    const m = parseFloat(window.getComputedStyle(document.querySelector('.kopf-name')).marginBottom);
    expect(m).toBeGreaterThanOrEqual(12);
  });

  // Jeder Icon-Schalter: Checkbox ist fokussierbar und eine :focus-visible-Regel setzt einen goldenen Rahmen
  test('keine Checkbox ist unsichtbar (opacity 0) und jede ist fokussierbar', () => {
    const { window, document } = roll20Dom();
    // AP/CP-Kaestchen ueber dem Maximum sind absichtlich weg (Feedback 6): fuer diesen Test alle einblenden
    document.querySelector('input[type="hidden"][name="attr_ap_max"]').setAttribute('value', '10');
    document.querySelector('input[type="hidden"][name="attr_cp_max"]').setAttribute('value', '12');
    let anzahl = 0;
    for (const cb of document.querySelectorAll('input[type="checkbox"]')) {
      const cs = window.getComputedStyle(cb);
      const name = cb.getAttribute('name') || cb.className;
      expect(cs.display, name).not.toBe('none');
      expect(cs.visibility, name).not.toBe('hidden');
      expect(cs.opacity, name).not.toBe('0');
      anzahl++;
    }
    expect(anzahl).toBeGreaterThan(20);
    // jede Checkbox bekommt den goldenen Ring aus _basis.scss
    expect(css()).toMatch(/input\[type=checkbox\]:focus-visible \{[^}]*outline: 2px solid var\(--cva-secondary\)/);
  });

  test('Icon-Schalter sind durchsichtig, auch angehakt', () => {
    const { window, document } = roll20Dom();
    const waehler = ['.favorit-stern input', '.ikon-schalter input', '.fz-notiz-box', '.fb-anm', '.wz-opt-box',
      '.sz-opt-box', '.gz-opt-box', '.tl-opt-box', '.buff-edit', '.rz-offen', '.vz-offen', '.tl-grad-offen'];
    for (const w of waehler) {
      const cb = document.querySelector(w);
      expect(cb, w).not.toBeNull();
      cb.checked = true;
      const cs = window.getComputedStyle(cb);
      expect(['transparent', 'rgba(0, 0, 0, 0)'], w + ' Grund').toContain(cs.backgroundColor);
      expect(cs.borderTopWidth === '0px' || cs.borderTopStyle === 'none', w + ' Rand').toBe(true);
      const haken = window.getComputedStyle(cb, '::before');
      expect(['none', 'normal', ''].includes(haken.content) || haken.display === 'none', w + ' Haken').toBe(true);
    }
  });

  test('kein Fokusrahmen auf Icons (Rahmen gehoert an die Klickflaeche)', () => {
    const c = css();
    const regeln = [...c.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    let geprueft = 0;
    for (const [, sel, body] of regeln) {
      const m = body.match(/outline:\s*([^;]+);/);
      if (!m || /^(none|0)\b/.test(m[1].trim())) continue;
      geprueft++;
      for (const teil of sel.split(',')) {
        expect(teil.trim(), 'Fokusrahmen auf Icon statt auf der Klickflaeche').not.toMatch(/\.ikon[\w-]*$/);
      }
    }
    expect(geprueft).toBeGreaterThan(3);
  });

  test('Add und Modify haben einen Fokusrahmen', () => {
    const c = css();
    const regel = [...c.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(
      ([, sel]) => /\.repcontrol_add:focus-visible/.test(sel) && /\.repcontrol_edit:focus-visible/.test(sel)
    );
    expect(regel).toBeTruthy();
    expect(regel[2]).toMatch(/outline: 2px solid var\(--cva-secondary\)/);
  });

  test('Standardzauber-Zahnrad ist per Tab erreichbar', () => {
    const { window, document } = roll20Dom();
    const cb = document.querySelector('.sz-opt-box');
    expect(cb).not.toBeNull();
    const cs = window.getComputedStyle(cb);
    expect(cs.display).not.toBe('none');
    expect(cs.visibility).not.toBe('hidden');
    expect(cb.hasAttribute('disabled')).toBe(false);
    expect(cb.getAttribute('tabindex')).not.toBe('-1');
    expect(parseFloat(cs.width)).toBeGreaterThanOrEqual(14);
    expect(parseFloat(cs.height)).toBeGreaterThanOrEqual(14);
  });
});

describe('Zahnrad nach goldenem Würfel (Feedback-Runde 2, Punkt 2)', () => {
  const ZEILEN = [
    ['.wz-zeile', 'wz', '.wz-optionen'],
    ['.sz-zeile', 'sz', '.sz-optionen'],
    ['.gz', 'gz', '.gz-optionen'],
  ];

  for (const [zeilenSel, x, optSel] of ZEILEN) {
    test(`${x}: Zahnrad kommt in der Tab-Reihenfolge direkt nach dem goldenen Würfel`, () => {
      const { document } = roll20Dom();
      const zeile = document.querySelector(`.repitem ${zeilenSel}`);
      expect(zeile).not.toBeNull();
      const fokus = [...zeile.querySelectorAll('input:not([type=hidden]), select, textarea, button')];
      const gold = fokus.indexOf(zeile.querySelector('.wuerfel-gold'));
      const zahn = fokus.indexOf(zeile.querySelector(`.${x}-opt-box`));
      expect(gold).toBeGreaterThanOrEqual(0);
      expect(zahn).toBe(gold + 1);
    });

    test(`${x}: versteckter Spiegel steuert die Optionen`, () => {
      const { window, document } = roll20Dom();
      const zeile = document.querySelector(`.repitem ${zeilenSel}`);
      const spiegel = zeile.querySelector(`.${x}-opt-wert`);
      expect(spiegel).not.toBeNull();
      expect(spiegel.matches('input[type="hidden"][name="attr_optionen"]')).toBe(true);
      expect(spiegel.getAttribute('value')).toBe('0');
      const opt = zeile.querySelector(optSel);
      expect(window.getComputedStyle(opt).display).toBe('none');
      spiegel.setAttribute('value', '1');
      expect(window.getComputedStyle(opt).display).not.toBe('none');
    });

    test(`${x}: Zahnrad-Checkbox überdeckt nur ihr Icon`, () => {
      const { window, document } = roll20Dom();
      const zeile = document.querySelector(`.repitem ${zeilenSel}`);
      const cb = zeile.querySelector(`.${x}-opt-box`);
      expect(cb.parentElement.classList.contains(`${x}-zahnrad`)).toBe(true);
      expect(window.getComputedStyle(cb).position).toBe('absolute');
      expect(window.getComputedStyle(cb.parentElement).position).toBe('relative');
    });
  }

  test('angehakt färbt die Checkbox das Icon (nicht mehr über Geschwister der Zeile)', () => {
    const c = lies('cva.css');
    for (const x of ['wz', 'sz', 'gz']) {
      expect(c, x).toMatch(new RegExp(String.raw`\.${x}-opt-box:checked \+ \.ikon`));
      expect(c, x).toMatch(new RegExp(String.raw`\.${x}-opt-wert\[value=['"]?1['"]?\] ~`));
      expect(c, x).not.toMatch(new RegExp(String.raw`\.${x}-opt-box:checked ~`));
    }
  });
});

describe('Rüstungs-Pfeil zuletzt (Feedback-Runde 3)', () => {
  for (const z of ['kopf', 'torso', 'arme', 'beine']) {
    const zeile = (document) => [...document.querySelectorAll('.rz-zeile')]
      .find((r) => r.querySelector('[name="attr_ruestung_' + z + '_offen"]'));

    test(z + ': Pfeil kommt in der Tab-Reihenfolge zuletzt', () => {
      const { document } = roll20Dom();
      const r = zeile(document);
      expect(r).toBeTruthy();
      // Tabellenzeile (.rz): ohne den Beschreibungsbereich, der danach folgt
      const fokus = [...r.querySelector('.rz').querySelectorAll('input:not([type=hidden]), select, textarea, button')];
      expect(fokus.at(-1).classList.contains('rz-offen')).toBe(true);
      expect(fokus.at(-2).tagName).toBe('SELECT');
      const alle = [...r.querySelectorAll('input:not([type=hidden]), select, textarea, button')];
      expect(alle.indexOf(r.querySelector('.rz-offen'))).toBeGreaterThan(alle.indexOf(r.querySelector('select')));
    });

    test(z + ': Spiegel steuert die Beschreibung', () => {
      const { window, document } = roll20Dom();
      const r = zeile(document);
      const spiegel = r.querySelector('.rz-offen-wert');
      expect(spiegel).not.toBeNull();
      expect(spiegel.matches('input[type="hidden"][name="attr_ruestung_' + z + '_offen"]')).toBe(true);
      expect(spiegel.getAttribute('value')).toBe('0');
      const beschr = r.querySelector('.rz-beschr');
      expect(window.getComputedStyle(beschr).display).toBe('none');
      spiegel.setAttribute('value', '1');
      expect(window.getComputedStyle(beschr).display).not.toBe('none');
    });

    test(z + ': Checkbox überlagert nur den Pfeil', () => {
      const { window, document } = roll20Dom();
      const r = zeile(document);
      const cb = r.querySelector('.rz-offen');
      expect(cb.parentElement).toBe(r.querySelector('.ikon-arrow').parentElement);
      expect(window.getComputedStyle(cb.parentElement).position).toBe('relative');
      expect(window.getComputedStyle(cb).position).toBe('absolute');
    });
  }

  test('Pfeil-Zustand hängt an der Checkbox, Beschreibung am Spiegel; Verbrauchsgegenstände unverändert', () => {
    const c = lies('cva.css');
    expect(c).toMatch(/\.rz-offen:checked \+ \.ikon/);
    expect(c).toMatch(/\.rz-offen-wert\[value=['"]?1['"]?\] ~ \.rz-beschr/);
    expect(c).not.toMatch(/\.rz-zeile > input:checked/);
    expect(c).toMatch(/\.vz-zeile > input:checked ~ \.vz-beschr/);
  });
});

// ---- Feedback-Runde 1, Task 4: Regeln und Datenfelder ----
describe('Regeln und Datenfelder (Feedback 2, 5, 6, 7, 8, 11, 12)', () => {
  const doc = () => new JSDOM(lies('cva.html')).window.document;
  const regeln = createRequire(import.meta.url)('../source/js/regeln.cjs');
  const skript = () => lies('cva.html').match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
  const cascades = () => JSON.parse(skript().match(/const cascades = (\{.*\});\s*\n/)[1]);
  const wert = (d, n) => d.querySelector(`[name="attr_${n}"]`)?.getAttribute('value');

  test('Startwerte (2): Ressourcen, FW, EP, Attribute; abhängige Werte konsistent', () => {
    const d = doc();
    for (const r of ['stamina', 'fokus', 'mana', 'mystik']) {
      expect(wert(d, r), r).toBe('5');
      expect(wert(d, `${r}_max`), `${r}_max`).toBe('5');
    }
    expect(wert(d, 'lebenspunkte')).toBe('15');
    expect(wert(d, 'lebenspunkte_max')).toBe('15');
    expect(wert(d, 'ep')).toBe('25');
    expect(wert(d, 'ep_gesamt')).toBe('25');
    for (const a of daten.ATTRIBUTE) expect(wert(d, a.key), a.key).toBe('1');
    for (const f of daten.FERTIGKEITEN) {
      expect(wert(d, `${f.key}_fw`), `${f.key}_fw`).toBe('1');
      // GW-Standard = FW-Standard + Attribut-Standard
      expect(wert(d, `${f.key}_gw`), `${f.key}_gw`).toBe(String(regeln.gesamtwert(wert(d, `${f.key}_fw`), wert(d, f.attribut))));
    }
    expect(wert(d, 'athletik_gw')).toBe('2');
    expect(wert(d, 'initiative')).toBe(String(regeln.initiative(wert(d, 'reflexe_gw'), wert(d, 'wahrnehmung_gw'))));
    expect(wert(d, 'initiative')).toBe('4');
    expect(wert(d, 'traglast')).toBe(String(regeln.traglast(wert(d, 'athletik_gw'), wert(d, 'zaehigkeit_gw'))));
    expect(wert(d, 'traglast')).toBe('8');
    expect(wert(d, 'heldenchronik')).toBe(regeln.heldenchronikStufe(wert(d, 'ep_gesamt')));
    expect(wert(d, 'kapitel')).toBe('Gerücht');
    // Cascade-Standardwerte (Proxy liest sie für nie gespeicherte Zahlenfelder) stimmen mit dem Markup überein
    const c = cascades();
    expect(String(c.attr_staerke.defaultValue)).toBe('1');
    expect(String(c.attr_athletik_fw.defaultValue)).toBe('1');
    expect(String(c.attr_athletik_gw.defaultValue)).toBe('2');
  });

  test('Kapitel (5): schreibgeschützt, berechnet aus ep_gesamt', () => {
    const d = doc();
    const k = d.querySelector('[name="attr_kapitel"]');
    expect(k.hasAttribute('readonly')).toBe(true);
    const c = cascades();
    expect(c.attr_ep_gesamt.affects).toEqual(expect.arrayContaining(['heldenchronik', 'kapitel']));
    expect(c.attr_kapitel.calculation).toBe('berechneKapitel');
  });

  test('AP/CP (6): Maximum-Felder, 10 bzw. 12 Kästchen, versteckte Spiegel vor den Kästchen', () => {
    const d = doc();
    for (const [n, max, std, text] of [['ap', 10, '5', 'Aktionspunkte'], ['cp', 12, '1', 'Chronikpunkte']]) {
      const feld = d.querySelector(`.kopf-punkte input[type="number"][name="attr_${n}_max"]`);
      expect(feld, `${n}_max`).not.toBeNull();
      expect(feld.getAttribute('value')).toBe(std);
      expect(feld.getAttribute('min')).toBe('0');
      expect(feld.getAttribute('aria-label')).toBe(`${text} Maximum`);
      const spiegel = d.querySelector(`.kopf-punkte input[type="hidden"][name="attr_${n}_max"]`);
      expect(spiegel, `${n}_max hidden`).not.toBeNull();
      expect(spiegel.getAttribute('value')).toBe(std);
      const kaestchen = spiegel.parentElement.querySelector(':scope > .kopf-kaestchen');
      expect(spiegel.compareDocumentPosition(kaestchen) & 4).toBeTruthy();
      const boxen = [...kaestchen.querySelectorAll('input[type="checkbox"]')].map((e) => e.getAttribute('name'));
      expect(boxen).toEqual(Array.from({ length: max }, (_, i) => `attr_${n}_${i + 1}`));
    }
  });

  test('AP/CP (6): CSS blendet Kästchen über dem Maximum aus', () => {
    const { window, document } = roll20Dom();
    const sichtbar = (n) => window.getComputedStyle(document.querySelector(`[name="attr_${n}"]`)).display !== 'none';
    // Standard: AP 5, CP 1
    expect(sichtbar('ap_5')).toBe(true);
    expect(sichtbar('ap_6')).toBe(false);
    expect(sichtbar('ap_10')).toBe(false);
    expect(sichtbar('cp_1')).toBe(true);
    expect(sichtbar('cp_2')).toBe(false);
    // Roll20 aktualisiert das value-Attribut versteckter Inputs
    document.querySelector('input[type="hidden"][name="attr_ap_max"]').setAttribute('value', '8');
    document.querySelector('input[type="hidden"][name="attr_cp_max"]').setAttribute('value', '12');
    expect(sichtbar('ap_8')).toBe(true);
    expect(sichtbar('ap_9')).toBe(false);
    expect(sichtbar('cp_12')).toBe(true);
    document.querySelector('input[type="hidden"][name="attr_ap_max"]').setAttribute('value', '0');
    expect(sichtbar('ap_1')).toBe(false);
  });

  test('PA (7): Waffen-PA ohne Untergrenze', () => {
    const pa = doc().querySelector('fieldset.repeating_waffen [name="attr_pa"]');
    expect(pa).not.toBeNull();
    expect(pa.hasAttribute('min')).toBe(false);
  });

  test('Rüstung (8): Krit/Notiz je Zone im Aufklappbereich, Kopf-Tabelle je Zone, alte globale Felder nur versteckt', () => {
    const d = doc();
    const c = cascades();
    for (const z of ['kopf', 'torso', 'arme', 'beine']) {
      for (const f of ['krit', 'notiz']) {
        const feld = d.querySelector(`.rz-beschr [name="attr_ruestung_${z}_${f}"]`);
        expect(feld, `ruestung_${z}_${f}`).not.toBeNull();
        expect(feld.getAttribute('aria-label')).toMatch(/\S/);
        const kopf = d.querySelector(`.kopf-ruestung [name="attr_kopf_${z}_${f}"]`);
        expect(kopf, `kopf_${z}_${f}`).not.toBeNull();
        expect(kopf.hasAttribute('readonly')).toBe(true);
        expect(kopf.getAttribute('aria-label')).toMatch(/\S/);
        expect(c[`attr_ruestung_${z}_${f}`].affects).toEqual([`kopf_${z}_${f}`]);
        expect(c[`attr_kopf_${z}_${f}`].calculation).toBe('spiegelRuestung');
      }
    }
    expect(d.querySelector('[name="attr_kopf_krit"]')).toBeNull();
    expect(d.querySelector('[name="attr_kopf_notiz"]')).toBeNull();
    // Alte Felder: nur versteckt (Migration liest und leert sie beim Öffnen)
    for (const n of ['ruestung_krit', 'ruestung_notiz']) {
      const alle = [...d.querySelectorAll(`[name="attr_${n}"]`)];
      expect(alle.map((e) => e.getAttribute('type')), n).toEqual(['hidden']);
    }
    expect(skript()).toMatch(/ruestungMigrieren[^\n]*\}, \{ type: \['opener'\] \}\)/);
    // Text im Aufklappbereich linksbündig (nicht die zentrierte Tabellenzelle)
    const { window, document } = roll20Dom();
    for (const n of ['ruestung_torso_krit', 'ruestung_torso_notiz', 'ruestung_torso_beschreibung']) {
      expect(window.getComputedStyle(document.querySelector(`[name="attr_${n}"]`)).textAlign, n).toBe('left');
    }
  });

  test('Charakterbild (11) entfernt', () => {
    const d = doc();
    expect(d.querySelector('[name="attr_bild_url"]')).toBeNull();
    expect(d.querySelector('.bio-bild, .bio-bild-platzhalter')).toBeNull();
    expect(d.querySelector('.cva-bio').textContent).not.toContain('Bild-URL');
    expect(lies('cva.css')).not.toMatch(/bio-bild/);
  });

  test('Ausgezeichnet ab (12): Chat-Template zeigt die Schwelle bedingt', () => {
    const html = lies('cva.html');
    expect(html).toContain('{{ausgezeichnet_ab}}');
    expect(html).toContain('Ausgezeichnet ab {{ausgezeichnet_ab}} Erfolgen');
  });

  test('Ausgezeichnet ab (12): Panel-Feld mit Standard 4, Minimum 1, Beschriftung', () => {
    const d = doc();
    const feld = d.querySelector('.cva-panel input[type="number"][name="attr_panel_ausgezeichnet_ab"]');
    expect(feld).not.toBeNull();
    expect(feld.getAttribute('value')).toBe('4');
    expect(feld.getAttribute('min')).toBe('1');
    expect(feld.closest('label').textContent).toContain('Ausgezeichnet ab (Erfolge)');
  });

  // Carry-over Task 1: jedes berechnete W-Feld muss vom direkten GW->W-Update (regeln.wFelderSoll) erfasst sein.
  test('jedes W-Feld (calculation berechneW) außerhalb der Spiegel hat eine Fertigkeit, die W_QUELLE_RX erkennt', () => {
    const c = cascades();
    const wFelder = Object.entries(c).filter(([, v]) => v && v.calculation === 'berechneW').map(([k]) => k.replace(/^attr_/, ''))
      .filter((n) => !/^repeating_fav/.test(n));
    expect(wFelder.length).toBeGreaterThanOrEqual(5);
    for (const n of wFelder) {
      const quelle = n.replace(/\$x/g, '-MbeispielId').replace(/w$/, 'fertigkeit');
      expect(regeln.W_QUELLE_RX.test(quelle), quelle).toBe(true);
    }
  });
});

// ---- Feedback-Runde 1, Task 5: Barrierefreiheit, Layout ----
describe('Barrierefreiheit, Layout, Doku (Feedback 15-21)', () => {
  const doc = () => new JSDOM(lies('cva.html')).window.document;

  test('Anmerkung je Fertigkeit (19): Pfeil-Checkbox vor dem Namen, klappt nur diese Zeile auf', () => {
    const d = doc();
    for (const f of daten.FERTIGKEITEN) {
      const cb = d.querySelector(`[name="attr_${f.key}_notiz_offen"]`);
      expect(cb, f.key).not.toBeNull();
      expect(cb.getAttribute('type')).toBe('checkbox');
      expect(cb.getAttribute('aria-label')).toBe(`Anmerkung ${f.name} aufklappen`);
      expect(cb.getAttribute('title') || '').toBe('');
      expect(cb.nextElementSibling.className).toMatch(/fz-name/);
      expect(cb.nextElementSibling.firstElementChild.className).toMatch(/ikon-arrow/);
      // Klickflaeche = Zelle von Pfeil + Name: Checkbox liegt VOR .fz-name und NACH dem Schalter-Bereich nichts
      expect(cb.nextElementSibling.nextElementSibling.className).toBe('fz-schalter');
      expect(cb.parentElement.classList.contains('fz')).toBe(true);
      // Checkbox steht vor der Notiz und vor dem Namen (CSS ~)
      const notiz = cb.parentElement.querySelector(':scope > .fz-notiz');
      expect(cb.compareDocumentPosition(notiz) & 4).toBeTruthy();
    }
  });

  test('Anmerkung je Fertigkeit (19): CSS zeigt nur die Zeile mit gesetztem Pfeil, Zahnrad zeigt alle', () => {
    const { window, document } = roll20Dom();
    const anzeige = (k) => window.getComputedStyle(document.querySelector(`[name="attr_${k}_notiz"]`).closest('.fz-notiz')).display;
    expect(anzeige('athletik')).toBe('none');
    document.querySelector('[name="attr_athletik_notiz_offen"]').checked = true;
    expect(anzeige('athletik')).toBe('block');
    expect(anzeige('zaehigkeit')).toBe('none');
    // Block-Zahnrad: alle Zeilen des Blocks
    document.querySelector('[name="attr_staerke_anmerkungen"]').checked = true;
    expect(anzeige('zaehigkeit')).toBe('block');
    expect(anzeige('reflexe')).toBe('none');
    const cs = window.getComputedStyle(document.querySelector('[name="attr_athletik_notiz_offen"]'));
    expect(cs.display).not.toBe('none');
    expect(cs.visibility).not.toBe('hidden');
    expect(window.getComputedStyle(document.querySelector('.fz-notiz-box')).opacity).not.toBe('0'); // Ring: generische Regel in _basis.scss
    // Klickflaeche ohne Pixelrechnung: Checkbox und Name teilen sich dieselbe Grid-Zelle, Schalter liegen in anderen Spalten
    const gs = (s) => window.getComputedStyle(document.querySelector(s));
    const cb2 = gs('.fz > .fz-notiz-box');
    expect(cb2.width).toBe('100%');
    expect(cb2.height).toBe('100%');
    expect(cb2.gridColumnStart || cb2.gridColumn).toBe(gs('.fz > .fz-name').gridColumnStart || gs('.fz > .fz-name').gridColumn);
    expect(lies('cva.css')).not.toMatch(/fz-notiz-box[^}]*calc\(/);
    expect(gs('.fz').display).toBe('grid');
  });

  test('Panel/Picker per Tastatur (21): offen -> übriger Bogen visibility:hidden, Overlay sichtbar', () => {
    const { window, document } = roll20Dom();
    const vis = (s) => window.getComputedStyle(document.querySelector(s)).visibility;
    for (const [feld, overlay] of [['panel_offen', '.cva-panel'], ['picker_offen', '.cva-picker']]) {
      expect(vis('.cva-kopf input[name="attr_stamina"]')).not.toBe('hidden');
      expect(vis('.tabs__button')).not.toBe('hidden');
      const hidden = document.querySelector(`input[type="hidden"][name="attr_${feld}"]`);
      hidden.setAttribute('value', '1');
      // nur bedienbare Elemente unsichtbar; Text, Tabellen, Rahmen bleiben sichtbar
      expect(vis('.cva-kopf'), feld).not.toBe('hidden');
      expect(vis('.kopf-titel'), feld).not.toBe('hidden');
      expect(vis('.kopf-ruestung th'), feld).not.toBe('hidden');
      expect(vis('.fb-titel'), feld).not.toBe('hidden');
      expect(vis('.cva-kopf input[name="attr_stamina"]'), feld).toBe('hidden');
      expect(vis('.tabs__button'), feld).toBe('hidden');
      expect(vis('.cva-fertigkeiten input[name="attr_athletik_fw"]'), feld).toBe('hidden');
      expect(vis('.cva-fertigkeiten button'), feld).toBe('hidden');
      expect(vis('.cva-fertigkeiten input[type="checkbox"]'), feld).toBe('hidden');
      expect(window.getComputedStyle(document.querySelector(overlay)).display).toBe('flex');
      expect(vis(`${overlay} .cva-knopf`), feld).not.toBe('hidden');
      expect(vis(`${overlay} input[type="checkbox"], ${overlay} input[type="number"]`), feld).not.toBe('hidden');
      hidden.setAttribute('value', '0');
      expect(vis('.cva-kopf input[name="attr_stamina"]')).not.toBe('hidden');
      expect(vis('.tabs__button')).not.toBe('hidden');
    }
  });

  test('Overlays stehen nach dem Bogeninhalt, ihre Schalter davor (Feedback-Runde 2, Punkt 6)', () => {
    const { window, document } = roll20Dom();
    const cva = document.querySelector('div.cva');
    const haupt = cva.querySelector('.cva-haupt');
    const panel = cva.querySelector('.cva-panel');
    const picker = cva.querySelector('.cva-picker');
    const NACH = window.Node.DOCUMENT_POSITION_FOLLOWING;
    expect(panel.parentNode).toBe(haupt.parentNode);
    expect(picker.parentNode).toBe(haupt.parentNode);
    expect(haupt.compareDocumentPosition(panel) & NACH).toBeTruthy();
    expect(haupt.compareDocumentPosition(picker) & NACH).toBeTruthy();
    for (const n of ['panel_offen', 'picker_offen']) {
      const schalter = cva.querySelector(`input[name="attr_${n}"]`);
      expect(schalter.compareDocumentPosition(haupt) & NACH, n).toBeTruthy();
      expect(schalter.parentNode, n).toBe(haupt.parentNode);
    }
    // Tab-Folge: erstes fokussierbares, nicht unsichtbares Element nach dem fokussierten Element liegt im Overlay
    const fokussierbar = 'input:not([type="hidden"]), button, select, textarea, a[href]';
    const naechstes = (start) => [...cva.querySelectorAll(fokussierbar)]
      .filter((e) => (start.compareDocumentPosition(e) & NACH) && !e.disabled
        && window.getComputedStyle(e).visibility !== 'hidden'
        // geschlossenes Overlay (display:none) ist nicht fokussierbar
        && !(e.closest('.cva-panel, .cva-picker') && window.getComputedStyle(e.closest('.cva-panel, .cva-picker')).display === 'none')
      )[0];
    for (const [feld, overlay, startSel] of [
      ['panel_offen', panel, 'button[name="act_fertigkeit-athletik-panel"]'],
      ['picker_offen', picker, 'button[name="act_picker-oeffnen"]'],
    ]) {
      const start = cva.querySelector(startSel);
      expect(start, startSel).not.toBeNull();
      cva.querySelector(`input[name="attr_${feld}"]`).setAttribute('value', '1');
      const ziel = naechstes(start);
      expect(ziel, feld).toBeDefined();
      expect(overlay.contains(ziel), feld).toBe(true);
      cva.querySelector(`input[name="attr_${feld}"]`).setAttribute('value', '0');
    }
  });

  test('Ressourcen (18): genau eine sprechende Beschriftung, kein doppelter title', () => {
    const d = doc();
    const erwartet = {};
    for (const [k, n] of [['stamina', 'Stamina'], ['fokus', 'Fokus'], ['lebenspunkte', 'Lebenspunkte'], ['mana', 'Mana'], ['mystik', 'Mystik']]) {
      erwartet[k] = `${n} aktuell`;
      erwartet[`${k}_max`] = `${n} Maximum`;
    }
    Object.assign(erwartet, { verletzungen: 'Verletzungen', vw: 'Verteidigungswert (VW)', rast_wert: 'Rastwert', initiative: 'Initiative' });
    for (const [name, label] of Object.entries(erwartet)) {
      const el = d.querySelector(`input[name="attr_${name}"]`);
      expect(el, name).not.toBeNull();
      expect(el.getAttribute('aria-label'), name).toBe(label);
      expect(el.getAttribute('title') || '', name).toBe('');
      expect(el.closest('label'), name).toBeNull();
    }
  });

  test('AP/CP-Maximum (e): je genau ein Zahlenfeld und ein versteckter Spiegel', () => {
    const d = doc();
    for (const n of ['ap_max', 'cp_max']) {
      expect(d.querySelectorAll(`input[type="number"][name="attr_${n}"]`)).toHaveLength(1);
      expect(d.querySelectorAll(`input[type="hidden"][name="attr_${n}"]`)).toHaveLength(1);
      expect(d.querySelectorAll(`[name="attr_${n}"]`)).toHaveLength(2);
    }
  });

  test('Tabellentitel (a): alle .kt-titel sind Überschriften Ebene 3', () => {
    const d = doc();
    const alle = [...d.querySelectorAll('.kt-titel')];
    expect(alle.length).toBeGreaterThanOrEqual(15);
    for (const t of alle) {
      expect(t.getAttribute('role'), t.textContent).toBe('heading');
      expect(t.getAttribute('aria-level'), t.textContent).toBe('3');
    }
  });

  test('Gaben (b): Kulturmerkmal-Titel nicht doppelt; Ausrüstung (c): Anderes als .kt-titel', () => {
    const d = doc();
    expect([...d.querySelectorAll('.gb-kultur .mg-l')].map((e) => e.textContent.trim())).not.toContain('Kulturmerkmal');
    expect(d.querySelector('.anderes-titel')).toBeNull();
    const t = [...d.querySelectorAll('.cva-ausruestung .kt-titel')].find((e) => e.textContent.trim() === 'Anderes:');
    expect(t).toBeTruthy();
    expect(t.parentElement.classList.contains('ar-gruppe')).toBe(true);
  });

  test('Fluides Layout (16): keine festen Breiten von 466/300/100 px im Kopf, Kopf umbricht', () => {
    const { window, document } = roll20Dom();
    const rechts = window.getComputedStyle(document.querySelector('.kopf-rechts'));
    expect(rechts.flexBasis).not.toBe('466px');
    expect(parseFloat(rechts.flexGrow)).toBeGreaterThan(0);
    expect(window.getComputedStyle(document.querySelector('.cva-kopf')).flexWrap).toBe('wrap');
    expect(window.getComputedStyle(document.querySelector('.kopf-leiste')).flexWrap).toBe('wrap');
    // Regression (Controller-Messung): Rast/Initiative und Ruestung duerfen nie wachsen, sonst bricht die Leiste um
    const rast = window.getComputedStyle(document.querySelector('.kopf-rast-init'));
    expect(rast.flexGrow).toBe('0');
    expect(rast.flexShrink).toBe('0');
    expect(rast.flexBasis).toBe('100px');
    const rue = window.getComputedStyle(document.querySelector('.kopf-ruestung'));
    expect(rue.flexGrow).toBe('0');
    expect(parseFloat(rue.maxWidth)).toBeLessThanOrEqual(360);
    expect(parseFloat(rue.maxWidth)).toBeGreaterThanOrEqual(300);
    // Die Leiste muss in die Basisbreite der linken Spalte passen: Ressourcen 294 px (3 x 94 + 2 x 6 Luecke) + Ruestung-Basis + Rast/Initiative 100 px + 2 x 16 px Luecke
    const links = window.getComputedStyle(document.querySelector('.kopf-links'));
    const summe = 294 + parseFloat(rue.flexBasis) + 100 + 32;
    expect(summe).toBeLessThanOrEqual(parseFloat(links.flexBasis));
  });

  test('Umbruch nach Bogenbreite (16): Fertigkeitsblöcke, Tabs-Layouts ohne Fenster-@media', () => {
    const css = lies('cva.css');
    const { window, document } = roll20Dom();
    const grid = window.getComputedStyle(document.querySelector('.cva-fertigkeiten')).gridTemplateColumns;
    expect(grid).toMatch(/auto-fit/);
    expect(grid).toMatch(/284px/);
    expect(window.getComputedStyle(document.querySelector('.cva-ausruestung')).flexWrap).toBe('wrap');
    for (const s of ['.cva-bio', '.cva-gaben', '.cva-kampf'])
      expect(window.getComputedStyle(document.querySelector(s)).gridTemplateColumns, s).toMatch(/auto-fit/);
    // kein Viewport-@media fuer die Layouts der Tabs (nur Overlay-Raster darf eines behalten)
    const medien = [...css.matchAll(/@media[^{]*\{((?:[^{}]*\{[^}]*\})*)\s*\}/g)];
    for (const m of medien) {
      expect(m[0], m[0].slice(0, 120)).not.toMatch(/cva-fertigkeiten|cva-ausruestung|cva-bio|cva-gaben|cva-kampf|tl-gz|tl-grad-inhalt|kopf-leiste/);
    }
  });

  test('Doku (15, 17): README und Checkliste nennen die Legacy-Einstellung in sheet.json', () => {
    const lesen = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
    for (const p of ['README.md', 'docs/roll20-testcheckliste.md']) {
      const t = lesen(p);
      expect(t, p).toMatch(/Legacy Sanitization/);
      expect(t, p).toMatch(/"legacy": false/);
    }
    const check = lesen('docs/roll20-testcheckliste.md');
    expect(check).not.toMatch(/Quelle löschen, während das Panel offen ist/);
    expect(check).toMatch(/Maus verfolgen/);
  });
});

describe('Feedback-Runde 3: kleine Bogenänderungen', () => {
  test('Rast-Knopf mittig: Flex mit Zentrierung in beiden Achsen', () => {
    const { window, document } = roll20Dom();
    const knopf = document.querySelector('.kopf-rast-knopf');
    expect(knopf).not.toBeNull();
    const cs = window.getComputedStyle(knopf);
    expect(cs.textAlign).toBe('center');
    expect(cs.display).toBe('flex');
    expect(cs.alignItems).toBe('center');
    expect(cs.justifyContent).toBe('center');
    // Knopf passt exakt in sein Feld (kein Ueberstand durch Padding)
    expect(cs.boxSizing).toBe('border-box');
    expect(cs.width).toBe('100%');
    expect(cs.marginLeft).toBe('0px');
    expect(cs.marginRight).toBe('0px');
  });

  test('Standardzauber-Kopf ohne Zahnrad, Zellenzahl unverändert', () => {
    const { document } = roll20Dom();
    const kopf = document.querySelector('.sz-kopf');
    expect(kopf.querySelector('.ikon-gear')).toBeNull();
    expect(kopf.querySelectorAll(':scope > .sz-z').length).toBe(7);
  });

  test('Waffen: Spalte heißt Merkmale (Ausrüstung und Kampf-Spiegel)', () => {
    const { document } = roll20Dom();
    for (const wurzel of ['.cva-ausruestung', '.cva-kampf']) {
      const w = document.querySelector(wurzel);
      const koepfe = [...w.querySelectorAll('.wz-z.wz-mod')].map((e) => e.textContent.trim());
      expect(koepfe).toContain('Merkmale');
      expect(koepfe).not.toContain('Modifikatoren');
      const feld = w.querySelector('input[name="attr_modifikatoren"]');
      expect(feld.getAttribute('title')).toBe('Merkmale');
      expect(feld.getAttribute('aria-label')).toBe('Merkmale');
    }
    const feld = document.querySelector('fieldset.repeating_waffen input[name="attr_modifikatoren"]');
    expect(feld.getAttribute('title')).toBe('Merkmale');
  });

  test('Waffen standardmäßig erprobt', () => {
    const { document } = roll20Dom();
    const box = document.querySelector('fieldset.repeating_waffen input[name="attr_erprobt"]');
    expect(box.hasAttribute('checked')).toBe(true);
  });
});

describe('Initiative-Modifikator hinter Zahnrad (Spieler)', () => {
  const teile = () => {
    const { window, document } = roll20Dom();
    const kasten = document.querySelector('.kopf-initiative');
    return {
      window, kasten,
      mod: kasten.querySelector('input[name="attr_initiative_mod"]'),
      spiegel: kasten.firstElementChild,
      box: kasten.querySelector('input.init-opt-box'),
      feld: kasten.querySelector('input[name="attr_initiative"]'),
    };
  };

  test('Mod-Feld: Standard 0, beschriftet, Initiative bleibt schreibgeschützt', () => {
    const { mod, feld } = teile();
    expect(mod).not.toBeNull();
    expect(mod.getAttribute('value')).toBe('0');
    expect(mod.getAttribute('aria-label')).toBe('Initiative-Modifikator');
    expect(feld.hasAttribute('readonly')).toBe(true);
  });

  test('Mod-Feld nur sichtbar, wenn der Spiegel init-opt-wert = 1 ist', () => {
    const { window, spiegel, mod } = teile();
    expect(spiegel.matches('input[type="hidden"].init-opt-wert[name="attr_initiative_optionen"]')).toBe(true);
    const traeger = mod.closest('.init-mod');
    expect(spiegel.getAttribute('value')).toBe('0');
    expect(window.getComputedStyle(traeger).display).toBe('none');
    spiegel.setAttribute('value', '1');
    expect(window.getComputedStyle(traeger).display).not.toBe('none');
  });

  test('Zahnrad-Checkbox folgt auf das Initiative-Feld und bleibt klickbar über dem Icon', () => {
    const { window, box, feld } = teile();
    expect(box).not.toBeNull();
    expect(box.getAttribute('name')).toBe('attr_initiative_optionen');
    expect(box.getAttribute('aria-label')).toMatch(/\S/);
    expect(feld.compareDocumentPosition(box) & 4).toBeTruthy();
    expect(box.parentElement.querySelector(':scope > .ikon.ikon-gear')).not.toBeNull();
    expect(window.getComputedStyle(box).position).toBe('absolute');
  });
});

// ---- NSC-Bogen, Task 2: Schalter Spieler/NSC, verschlankter Kopf, Tabs Aktionen/Beschreibung, Fluester-Haken ----
describe('NSC-Modus: Schalter, Kopf, Tabs (Task 2)', () => {
  // Bogen mit echtem CSS; wert setzt den Spiegel .bogen-typ-wert (undefined = HTML-Standard)
  const modus = (wert) => {
    const { window, document } = roll20Dom();
    const spiegel = document.querySelector('div.cva > input.bogen-typ-wert');
    if (wert !== undefined) spiegel.setAttribute('value', wert);
    const versteckt = (el) => {
      for (let e = el; e; e = e.parentElement) if (window.getComputedStyle(e).display === 'none') return true;
      return false;
    };
    const q = (s) => {
      const el = document.querySelector(s);
      expect(el, s).not.toBeNull();
      return el;
    };
    return { window, document, spiegel, versteckt, q };
  };
  const skript = () => lies('cva.html').match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
  const cascades = () => JSON.parse(skript().match(/const cascades = (\{.*\});\s*\n/)[1]);

  const SPIELER_TEILE = ['#kopf [name="attr_stamina"]', '#kopf [name="attr_fokus"]', '#kopf [name="attr_mana"]',
    '#kopf [name="attr_mystik"]', '#kopf [name="attr_verletzungen"]', '#kopf button[name="act_rast"]',
    '#kopf [name="attr_rast_wert"]', '#kopf .kopf-initiative', '#kopf .kopf-punkte-cp', '#kopf [name="attr_kapitel"]',
    '#kopf [name="attr_ep"]', '#kopf [name="attr_ep_gesamt"]', '#kopf [name="attr_spezies"]', '#kopf [name="attr_beruf"]',
    '#kopf [name="attr_kultur"]', '#kopf table.kopf-ruestung', '.tabs--cva-tabs'];
  const NSC_TEILE = ['#kopf .kopf-nsc-vw', '#kopf [name="attr_nsc_initiative"]', '#kopf [name="attr_nsc_groesse"]',
    '#kopf [name="attr_nsc_art"]', '#kopf [name="attr_nsc_stufe"]', '#kopf [name="attr_nsc_fluestern"]', '.tabs--nsc-tabs'];
  const IMMER = ['#kopf .kopf-logo', '#kopf [name="attr_character_name"]', '#kopf [name="attr_lebenspunkte"]',
    '#kopf [name="attr_lebenspunkte_max"]', '#kopf .kopf-punkte-ap', '#kopf input[type="radio"][value="spieler"]',
    '#kopf input[type="radio"][value="nsc"]'];

  test('Spiegel bogen_typ ist erstes Kind von div.cva (vor den Overlay-Schaltern), Standard spieler', () => {
    const { document, spiegel } = modus();
    const cva = document.querySelector('div.cva');
    expect(cva.firstElementChild).toBe(spiegel);
    expect(spiegel.matches('input[type="hidden"][name="attr_bogen_typ"]')).toBe(true);
    expect(spiegel.getAttribute('value')).toBe('spieler');
    expect(spiegel.compareDocumentPosition(cva.querySelector('input[name="attr_picker_offen"]')) & 4).toBeTruthy();
  });

  test('Schalter: zwei Radios Spieler (Standard) / NSC neben der AP-Zeile, per Tastatur erreichbar', () => {
    const { window, document } = modus();
    const radios = [...document.querySelectorAll('#kopf input[type="radio"][name="attr_bogen_typ"]')];
    expect(radios.map((r) => r.getAttribute('value'))).toEqual(['spieler', 'nsc']);
    expect(radios[0].hasAttribute('checked')).toBe(true);
    expect(radios[1].hasAttribute('checked')).toBe(false);
    expect(radios.map((r) => r.closest('label').textContent.trim())).toEqual(['Spieler', 'NSC']);
    for (const r of radios) {
      expect(r.disabled).toBe(false);
      expect(r.hasAttribute('tabindex')).toBe(false);
      expect(window.getComputedStyle(r).display).not.toBe('none');
      expect(window.getComputedStyle(r).visibility).not.toBe('hidden');
    }
    // auf der Hoehe von AP/CP: das Elternelement des Schalters enthaelt die AP-Zeile
    const schalter = radios[0].closest('.kopf-modus');
    expect(schalter).not.toBeNull();
    expect(schalter.parentElement.querySelector('.kopf-punkte-ap')).not.toBeNull();
    // Fokusrahmen und sichtbarer Auswahlzustand
    const css = lies('cva.css');
    expect(css).toMatch(/kopf-modus[^{}]*input\[type=.?radio.?\]:focus-visible[^{}]*\{[^}]*outline:\s*2px solid/);
    const farbe = (r) => window.getComputedStyle(r.nextElementSibling).color;
    expect(farbe(radios[0])).not.toBe(farbe(radios[1]));
    // K-Scaffold setzt `all: initial` (appearance none): die Radios zeichnen Rahmen und Auswahl selbst
    for (const r of radios) {
      expect(window.getComputedStyle(r).borderTopStyle).toBe('solid');
      expect(window.getComputedStyle(r).borderTopWidth).toBe('1px');
    }
    const grund = (r) => window.getComputedStyle(r).backgroundColor;
    expect(grund(radios[0])).not.toBe(grund(radios[1]));
  });

  test('AP-/CP-Zeilen: Flex-Basis ist die echte Zeilenbreite (Schalter weicht aus, Kaestchen brechen nicht um)', () => {
    const { window, document } = roll20Dom();
    const cs = window.getComputedStyle(document.querySelector('#kopf .kopf-punkte-liste'));
    expect(cs.flexBasis).toBe('auto');
  });

  test('Fluester-Haken: Checkbox nsc_fluestern beim Schalter, Standard aus, beschriftet', () => {
    const { q } = modus();
    const haken = q('#kopf input[type="checkbox"][name="attr_nsc_fluestern"]');
    expect(haken.hasAttribute('checked')).toBe(false);
    expect(haken.getAttribute('value')).toBe('1');
    expect(haken.closest('label').textContent.trim()).toBe('Würfe an die Spielleitung flüstern');
    expect(haken.closest('.kopf-modus')).not.toBeNull();
  });

  test('NSC-Kopffelder: Initiative (Text, 4, maxlength 10), Größe, Art, Stufe (1), VW-Kasten mit attr_vw', () => {
    const { q, document } = modus();
    const ini = q('#kopf [name="attr_nsc_initiative"]');
    expect(ini.getAttribute('type')).toBe('text');
    expect(ini.getAttribute('value')).toBe('4');
    expect(ini.getAttribute('maxlength')).toBe('10');
    expect(ini.getAttribute('aria-label')).toBe('Initiative');
    for (const [n, label] of [['nsc_groesse', 'Größe'], ['nsc_art', 'Art']]) {
      const el = q(`#kopf [name="attr_${n}"]`);
      expect(el.getAttribute('type'), n).toBe('text');
      expect(el.getAttribute('aria-label'), n).toBe(label);
    }
    const stufe = q('#kopf [name="attr_nsc_stufe"]');
    expect(stufe.getAttribute('type')).toBe('number');
    expect(stufe.getAttribute('value')).toBe('1');
    expect(stufe.getAttribute('aria-label')).toBe('Stufe');
    const vw = q('#kopf .kopf-nsc-vw input[type="number"][name="attr_vw"]');
    expect(vw.getAttribute('value')).toBe('1');
    expect(vw.getAttribute('aria-label')).toBe('Verteidigungswert (VW)');
    expect(document.querySelectorAll('[name="attr_vw"]')).toHaveLength(2);
    // Cascade-Standardwerte stimmen mit dem Markup
    const c = cascades();
    expect(String(c.attr_nsc_stufe.defaultValue)).toBe('1');
    expect(String(c.attr_nsc_initiative.defaultValue)).toBe('4');
    expect(String(c.attr_bogen_typ.defaultValue)).toBe('spieler');
  });

  for (const [titel, wert] of [['Spiegel spieler', 'spieler'], ['Spiegel leer (bestehender Charakter)', ''], ['HTML-Standard', undefined]]) {
    test(`Spieler-Modus (${titel}): Spieler-Teile sichtbar, NSC-Teile ausgeblendet`, () => {
      const { q, versteckt } = modus(wert);
      for (const s of SPIELER_TEILE) expect(versteckt(q(s)), s).toBe(false);
      for (const s of IMMER) expect(versteckt(q(s)), s).toBe(false);
      for (const s of NSC_TEILE) expect(versteckt(q(s)), s).toBe(true);
    });
  }

  test('NSC-Modus: Spieler-Teile ausgeblendet; Name, LP, AP, VW, Initiative, Größe/Art/Stufe, Haken, NSC-Tabs sichtbar', () => {
    const { q, versteckt } = modus('nsc');
    for (const s of SPIELER_TEILE) expect(versteckt(q(s)), s).toBe(true);
    for (const s of IMMER) expect(versteckt(q(s)), s).toBe(false);
    for (const s of NSC_TEILE) expect(versteckt(q(s)), s).toBe(false);
  });

  test('NSC-Tabs: eigene K-Scaffold-Gruppe mit genau Aktionen und Beschreibung, Standard Aktionen', () => {
    const { document, q } = modus('nsc');
    const gruppe = q('.cva-haupt .tabs--nsc-tabs');
    const knoepfe = [...gruppe.querySelectorAll('.tabs__button')];
    expect(knoepfe.map((b) => b.textContent.trim())).toEqual(['Aktionen', 'Beschreibung']);
    expect(knoepfe.map((b) => b.getAttribute('name'))).toEqual(['act_nav-tabs-nsc-tabs--aktionen', 'act_nav-tabs-nsc-tabs--beschreibung']);
    expect(q('input[type="hidden"][name="attr_nsc_tabs_tab"]').getAttribute('value')).toBe('nav-tabs-nsc-tabs--aktionen');
    expect(gruppe.querySelector('.tabs--nsc-tabs__body [data-tab="aktionen"]')).not.toBeNull();
    const beschr = gruppe.querySelector('.tabs--nsc-tabs__body [data-tab="beschreibung"] textarea[name="attr_nsc_beschreibung"]');
    expect(beschr).not.toBeNull();
    expect(beschr.getAttribute('aria-label')).toBe('Beschreibung');
    expect(beschr.getAttribute('title')).toBe('Beschreibung');
    // unabhaengig von der Spieler-Gruppe: eigener persistenter Tab-Zustand, eigener Umschalter
    expect(skript()).toMatch(/persistentTabs\s*=\s*\[[^\]]*"nsc_tabs_tab"/);
    expect(cascades()['act_nav-tabs-nsc-tabs--beschreibung'].triggeredFuncs).toEqual(['kSwitchTab']);
    expect(document.querySelectorAll('.tabs--cva-tabs .tabs__button')).toHaveLength(6);
  });

  test('Kein Sheetworker hängt an bogen_typ (Umschalten schreibt keine Daten)', () => {
    const c = cascades();
    expect(c.attr_bogen_typ).toBeDefined();
    expect(c.attr_bogen_typ.triggeredFuncs || []).toEqual([]);
    expect(c.attr_bogen_typ.affects || []).toEqual([]);
    expect(c.attr_bogen_typ.calculation).toBeFalsy();
    for (const [name, obj] of Object.entries(c)) {
      expect(obj.affects || [], name).not.toContain('bogen_typ');
    }
  });
});

// ---- NSC-Bogen, Task 3: Tab Aktionen (Stufe, Merkmale, Andere-Merkmale, Angriffe, Trefferzonen, Zustaende) ----
describe('NSC-Aktionen (Task 3)', () => {
  const skript = () => lies('cva.html').match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
  const cascades = () => JSON.parse(skript().match(/const cascades = (\{.*\});\s*\n/)[1]);
  const nscDom = () => {
    const { window, document } = roll20Dom();
    document.querySelector('div.cva > input.bogen-typ-wert').setAttribute('value', 'nsc');
    const aktionen = document.querySelector('.tabs--nsc-tabs__body [data-tab="aktionen"]');
    expect(aktionen).not.toBeNull();
    return { window, document, aktionen };
  };
  const nach = (a, b) => Boolean(a.compareDocumentPosition(b) & 4);
  // fokussierbare Elemente in Dokument-Reihenfolge (ohne versteckte Inputs)
  const fokusFolge = (wurzel) => [...wurzel.querySelectorAll('input, select, textarea, button')]
    .filter((e) => e.type !== 'hidden')
    .map((e) => e.getAttribute('name'));

  test('Abschnitte in der Reihenfolge Stufe, Merkmale, Andere-Merkmale, Angriffe, Trefferzonen, Zustände', () => {
    const { aktionen } = nscDom();
    const titel = [...aktionen.querySelectorAll('.kt-titel')];
    expect(titel.map((t) => t.textContent.trim())).toEqual(['Merkmale:', 'Andere-Merkmale:', 'Angriffe:', 'Trefferzonen:', 'Zustände:']);
    for (const t of titel) {
      expect(t.getAttribute('role'), t.textContent).toBe('heading');
      expect(t.getAttribute('aria-level'), t.textContent).toBe('3');
    }
    const teile = [
      aktionen.querySelector('button[name="act_nsc-stufe-wuerfeln"]'),
      aktionen.querySelector('fieldset.repeating_nscmerkmale'),
      aktionen.querySelector('fieldset.repeating_nsctexte'),
      aktionen.querySelector('fieldset.repeating_nscangriffe'),
      aktionen.querySelector('input[name="attr_nsc_zonen_anzahl"]'),
      aktionen.querySelector('textarea[name="attr_zustaende"]'),
    ];
    teile.forEach((t, i) => expect(t, `Teil ${i}`).not.toBeNull());
    for (let i = 1; i < teile.length; i++) expect(nach(teile[i - 1], teile[i]), `Teil ${i - 1} vor ${i}`).toBe(true);
    // jeder Abschnitt steht nach seinem Titel und vor dem naechsten
    for (let i = 0; i < titel.length; i++) {
      expect(nach(titel[i], teile[i + 1]), titel[i].textContent).toBe(true);
      if (i + 2 < teile.length) expect(nach(teile[i + 1], titel[i + 1]), titel[i + 1].textContent).toBe(true);
    }
    // Stufe-Zeile vor dem ersten Titel
    expect(nach(teile[0], titel[0])).toBe(true);
  });

  test('Stufe-Zeile: Beschriftung, Anzeige der Stufe, weißer und goldener Würfel', () => {
    const { aktionen } = nscDom();
    const weiss = aktionen.querySelector('button[name="act_nsc-stufe-wuerfeln"]');
    const gold = aktionen.querySelector('button[name="act_nsc-stufe-panel"]');
    expect(weiss.getAttribute('aria-label')).toBe('Stufe würfeln');
    expect(gold.getAttribute('aria-label')).toBe('Stufe mit Modifikatoren würfeln');
    const zeile = weiss.closest('.nsc-stufe');
    expect(zeile).not.toBeNull();
    expect(zeile.contains(gold)).toBe(true);
    expect(zeile.textContent).toContain('Stufe');
    const anzeige = zeile.querySelector('[name="attr_nsc_stufe"]');
    expect(anzeige).not.toBeNull();
    // reine Anzeige (span) oder schreibgeschuetzter Spiegel: hier keine zweite Eingabe der Stufe
    expect(anzeige.tagName === 'SPAN' || anzeige.hasAttribute('readonly')).toBe(true);
    const c = cascades();
    expect(c['act_nsc-stufe-wuerfeln'].triggeredFuncs).toEqual(['wuerfelnDirekt']);
    expect(c['act_nsc-stufe-panel'].triggeredFuncs).toEqual(['panelOeffnen']);
  });

  test('Merkmal-Zeile: Name, Würfel (ohne Standardwert, min 0), Würfelknöpfe; keine Prägung/Ausbildung/Sterbewert', () => {
    const { aktionen } = nscDom();
    const fs = aktionen.querySelector('fieldset.repeating_nscmerkmale');
    const name = fs.querySelector('input[name="attr_name"]');
    expect(name.getAttribute('type')).toBe('text');
    expect(name.getAttribute('aria-label')).toMatch(/\S/);
    const w = fs.querySelector('input[name="attr_wuerfel"]');
    expect(w.getAttribute('type')).toBe('number');
    expect(w.getAttribute('value') ?? '').toBe('');
    expect(w.getAttribute('min')).toBe('0');
    expect(w.getAttribute('aria-label')).toMatch(/\S/);
    expect(fs.querySelector('button[name="act_merkmal-wuerfeln"]').getAttribute('aria-label')).toBe('Merkmal würfeln');
    expect(fs.querySelector('button[name="act_merkmal-panel"]').getAttribute('aria-label')).toBe('Merkmal mit Modifikatoren würfeln');
    expect(fs.querySelectorAll('input[type="checkbox"]')).toHaveLength(0);
    expect(fs.querySelector('[name*="praegung"], [name*="ausbildung"], [name*="sterbewert"]')).toBeNull();
    expect(fs.querySelector('.ikon-skull, .ikon-hammer, .ikon-book')).toBeNull();
    // Ohne Standardwert, auch in der Cascade: K-Scaffold setzt fuer Zahlen ohne `value` 0 ein, und der attributes-Proxy
    // liefert fuer ein leeres Zahlenfeld diesen Standard. nscStartwert (Task 4) muss aber leer von 0 unterscheiden.
    for (const s of ['nscmerkmale', 'nscangriffe'])
      expect(cascades()[`attr_repeating_${s}_$x_wuerfel`].defaultValue, s).toBe('');
  });

  test('Tab-Reihenfolge je Merkmal-Zeile: Name, Würfel, weißer, goldener Würfel', () => {
    const { aktionen } = nscDom();
    expect(fokusFolge(aktionen.querySelector('fieldset.repeating_nscmerkmale')))
      .toEqual(['attr_name', 'attr_wuerfel', 'act_merkmal-wuerfeln', 'act_merkmal-panel']);
  });

  // Team (Dezember): Abschnitt heisst "Andere-Merkmale", Spalte "Beschreibung"; Attribut bleibt `text` (gespeicherte Werte)
  test('Andere-Merkmale-Zeile: Name und einzeilige Beschreibung, kein Wurf', () => {
    const { aktionen } = nscDom();
    const fs = aktionen.querySelector('fieldset.repeating_nsctexte');
    expect(fokusFolge(fs)).toEqual(['attr_name', 'attr_text']);
    expect(fs.querySelector('[name="attr_text"]').getAttribute('type')).toBe('text');
    const block = fs.closest('section');
    expect([...block.querySelectorAll('.nx-kopf .nx-z')].map((e) => e.textContent.trim())).toEqual(['Name', 'Beschreibung']);
    expect(fs.querySelector('[name="attr_name"]').getAttribute('aria-label')).toBe('Name des anderen Merkmals');
    expect(fs.querySelector('[name="attr_text"]').getAttribute('aria-label')).toBe('Beschreibung des anderen Merkmals');
    expect(fs.querySelector('[name="attr_text"]').getAttribute('title')).toBe('Beschreibung des anderen Merkmals');
    for (const e of fs.querySelectorAll('input')) expect(e.getAttribute('aria-label'), e.getAttribute('name')).toMatch(/\S/);
  });

  test('Angriff-Karte wie Zauber-Talent: Felder, Knöpfe, ohne Kosten/Fertigkeit/Favorit/Typ/Erlernt', () => {
    const { aktionen } = nscDom();
    const fs = aktionen.querySelector('fieldset.repeating_nscangriffe');
    const karte = fs.querySelector('.mg.tal-karte');
    expect(karte).not.toBeNull();
    expect(karte.querySelector('.mg-reihe .mg-z .mg-l')).not.toBeNull();
    expect(fokusFolge(fs)).toEqual(['attr_name', 'attr_ap', 'attr_gs', 'attr_rw', 'attr_schadensart', 'attr_wuerfel',
      'act_angriff-wuerfeln', 'act_angriff-panel', 'attr_beschreibung']);
    expect(karte.querySelector('.mg-beschreibung [name="attr_beschreibung"]')).not.toBeNull();
    const w = fs.querySelector('input[name="attr_wuerfel"]');
    expect(w.getAttribute('type')).toBe('number');
    expect(w.getAttribute('value') ?? '').toBe('');
    expect(w.getAttribute('min')).toBe('0');
    expect(fs.querySelector('button[name="act_angriff-wuerfeln"]').getAttribute('aria-label')).toBe('Angriff würfeln');
    expect(fs.querySelector('button[name="act_angriff-panel"]').getAttribute('aria-label')).toBe('Angriff mit Modifikatoren würfeln');
    for (const n of ['kosten', 'kosten_ressource', 'kosten_abziehen', 'fertigkeit', 'w', 'favorit', 'typ', 'erlernt'])
      expect(fs.querySelector(`[name="attr_${n}"]`), n).toBeNull();
    for (const e of fs.querySelectorAll('input')) expect(e.getAttribute('aria-label'), e.getAttribute('name')).toMatch(/\S/);
  });

  test('Trigger nscStartwert an allen Feldern außer wuerfel (Merkmale, Angriffe), nicht an Andere-Merkmalen', () => {
    const c = cascades();
    const felder = (section) => Object.keys(c)
      .filter((k) => k.startsWith(`attr_repeating_${section}_$x_`))
      .map((k) => k.slice(`attr_repeating_${section}_$x_`.length))
      .sort();
    expect(felder('nscmerkmale')).toEqual(['name', 'wuerfel']);
    expect(felder('nscangriffe')).toEqual(['ap', 'beschreibung', 'gs', 'name', 'rw', 'schadensart', 'wuerfel']);
    for (const s of ['nscmerkmale', 'nscangriffe']) {
      for (const f of felder(s)) {
        const erwartet = f === 'wuerfel' ? [] : ['nscStartwert'];
        expect(c[`attr_repeating_${s}_$x_${f}`].triggeredFuncs, `${s}.${f}`).toEqual(erwartet);
      }
    }
    for (const f of ['name', 'text']) expect(c[`attr_repeating_nsctexte_$x_${f}`].triggeredFuncs, f).toEqual([]);
  });

  test('Trefferzonen: Anzahl (1-6, Standard 4) mit verstecktem Spiegel, Kopfzeile, Standardwerte', () => {
    const { aktionen } = nscDom();
    const anzahl = aktionen.querySelector('input[type="number"][name="attr_nsc_zonen_anzahl"]');
    expect(anzahl.getAttribute('value')).toBe('4');
    expect(anzahl.getAttribute('min')).toBe('1');
    expect(anzahl.getAttribute('max')).toBe('6');
    expect(anzahl.getAttribute('aria-label')).toMatch(/\S/);
    const spiegel = aktionen.querySelector('input[type="hidden"].nsc-zonen-wert');
    expect(spiegel.getAttribute('name')).toBe('attr_nsc_zonen_anzahl');
    expect(spiegel.getAttribute('value')).toBe('4');
    const kopf = aktionen.querySelector('.nsc-zonen-kopf');
    expect([...kopf.children].map((z) => z.textContent.trim())).toEqual(['Wurf', 'Zone', 'SR', 'Krit-Effekt']);
    const standard = [['1', 'Beine'], ['2-3', 'Arme'], ['4-5', 'Torso'], ['6', 'Kopf'], ['', ''], ['', '']];
    const c = cascades();
    for (let i = 1; i <= 6; i++) {
      const feld = (f) => aktionen.querySelector(`[name="attr_nsc_zone${i}_${f}"]`);
      for (const f of ['wurf', 'name', 'sr', 'krit']) {
        expect(feld(f), `${i}_${f}`).not.toBeNull();
        expect(feld(f).getAttribute('aria-label'), `${i}_${f}`).toMatch(/\S/);
      }
      expect(feld('wurf').getAttribute('type')).toBe('text');
      expect(feld('name').getAttribute('type')).toBe('text');
      expect(feld('sr').getAttribute('type')).toBe('number');
      expect(feld('krit').getAttribute('type')).toBe('text');
      expect(feld('wurf').getAttribute('value') ?? '', `Wurf ${i}`).toBe(standard[i - 1][0]);
      expect(feld('name').getAttribute('value') ?? '', `Zone ${i}`).toBe(standard[i - 1][1]);
      expect(feld('sr').getAttribute('value'), `SR ${i}`).toBe('0');
      expect(String(c[`attr_nsc_zone${i}_wurf`].defaultValue ?? ''), `Cascade Wurf ${i}`).toBe(standard[i - 1][0]);
      expect(String(c[`attr_nsc_zone${i}_name`].defaultValue ?? ''), `Cascade Zone ${i}`).toBe(standard[i - 1][1]);
      // Tab-Reihenfolge je Zeile: Wurf, Zone, SR, Krit-Effekt
      expect(fokusFolge(feld('wurf').closest('.nsc-zone'))).toEqual(['wurf', 'name', 'sr', 'krit'].map((f) => `attr_nsc_zone${i}_${f}`));
    }
    // Spiegel steht vor den Zeilen (CSS-Geschwister-Selektor)
    expect(nach(spiegel, aktionen.querySelector('[name="attr_nsc_zone1_wurf"]'))).toBe(true);
  });

  for (const [wert, sichtbar] of [['4', 4], ['1', 1], ['2', 2], ['3', 3], ['5', 5], ['6', 6], ['', 4], ['0', 4], ['9', 4], ['abc', 4]]) {
    test(`Trefferzonen: Anzahl "${wert}" zeigt ${sichtbar} Zeile(n)`, () => {
      const { window, aktionen } = nscDom();
      aktionen.querySelector('input.nsc-zonen-wert').setAttribute('value', wert);
      for (let i = 1; i <= 6; i++) {
        const zeile = aktionen.querySelector(`[name="attr_nsc_zone${i}_wurf"]`).closest('.nsc-zone');
        const display = window.getComputedStyle(zeile).display;
        if (i <= sichtbar) expect(display, `Zeile ${i}`).not.toBe('none');
        else expect(display, `Zeile ${i}`).toBe('none');
      }
    });
  }

  test('Zustände: dasselbe Feld wie im Kampf-Tab (Attribut zustaende) am Ende des Tabs', () => {
    const { document, aktionen } = nscDom();
    const z = aktionen.querySelector('textarea[name="attr_zustaende"]');
    expect(z.getAttribute('aria-label')).toBe('Zustände');
    expect(document.querySelectorAll('textarea[name="attr_zustaende"]')).toHaveLength(2);
    expect(document.querySelector('.cva-kampf textarea[name="attr_zustaende"]')).not.toBeNull();
  });

  test('NSC-Aktionen nur im NSC-Modus sichtbar', () => {
    const { window, document } = roll20Dom();
    const versteckt = (el) => {
      for (let e = el; e; e = e.parentElement) if (window.getComputedStyle(e).display === 'none') return true;
      return false;
    };
    // K-Scaffold setzt die Klasse k-active-tab per Sheetworker; hier von Hand fuer den Standard-Tab Aktionen
    document.querySelector('.tabs--nsc-tabs__container--aktionen').classList.add('k-active-tab');
    const fs = document.querySelector('fieldset.repeating_nscmerkmale');
    expect(versteckt(fs.nextElementSibling)).toBe(true);
    document.querySelector('div.cva > input.bogen-typ-wert').setAttribute('value', 'nsc');
    expect(versteckt(fs.nextElementSibling)).toBe(false);
  });
});

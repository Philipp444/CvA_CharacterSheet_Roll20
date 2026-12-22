// Rauchtest des echten Sheetworker-Skripts aus build/cva.html in einer vm mit Roll20-Attrappen.
// Faengt Fehler wie nicht existierende Roll20-Funktionen (z. B. getAttrsAsync) ab.
import { describe, test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const { LEER_ZEICHEN } = require('../source/js/regeln.cjs');
const html = readFileSync(new URL('../build/cva.html', import.meta.url), 'utf8');
const skript = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
// K-Scaffold-Cascade aus dem Bogen (enthaelt die Standardwerte der Inputs aus dem HTML)
const CASCADES = JSON.parse(skript.match(/const cascades = (\{.*\});\s*\n/)[1]);
// HTML-Standardwert eines Attributs (Repeating-Namen ueber $x, ohne Gross-/Kleinschreibung); undefined = kein Input
const standardwert = (name) => {
  const c = CASCADES[`attr_${name.replace(/^(repeating_[^_]+_)[^_]+/, '$1$x')}`.toLowerCase()];
  return c && c.defaultValue !== undefined && c.defaultValue !== null ? String(c.defaultValue) : undefined;
};

// standardwerte: Roll20s getAttrs liefert fuer nie gespeicherte Attribute den Standardwert aus dem HTML (value=...).
const bogenLaden = ({ attrs = {}, wuerfel = [6, 5, 1], standardwerte = true } = {}) => {
  const werte = { ...attrs };
  const handler = {};
  const log = { startRoll: [], finishRoll: [], setAttrs: [], setAttrsOptionen: [], fehler: [], reihenfolge: [], entfernt: [] };
  const roll20 = {
    _: require('underscore'),
    console: { log() {}, warn() {}, info() {}, error: (...a) => log.fehler.push(a.join(' ')) },
    setTimeout,
    on: (ereignis, fn) => { handler[ereignis] = fn; },
    getAttrs: (namen, cb) => {
      const r = {};
      for (const n of namen) {
        if (n in werte) r[n] = werte[n];
        else if (standardwerte && standardwert(n) !== undefined) r[n] = standardwert(n);
      }
      cb(r);
    },
    setAttrs: (obj, opt, cb) => {
      // Aufruftiefe beim Schreiben: K-Scaffold arbeitet die Cascade-Warteschlange rekursiv ab (set -> processChange -> set).
      const grenze = Error.stackTraceLimit;
      Error.stackTraceLimit = Infinity;
      log.tiefe = Math.max(log.tiefe || 0, new Error().stack.split('\n').length);
      Error.stackTraceLimit = grenze;
      log.setAttrs.push(obj);
      log.setAttrsOptionen.push(typeof opt === 'object' && opt ? opt : {});
      log.reihenfolge.push('setAttrs');
      Object.assign(werte, obj);
      const c = typeof opt === 'function' ? opt : cb;
      if (c) c();
    },
    getSectionIDs: (s, cb) => {
      const ids = new Set();
      for (const n of Object.keys(werte)) {
        const m = n.match(new RegExp('^' + s + '_(-[^_]+)_'));
        if (m) ids.add(m[1]);
      }
      cb([...ids]);
    },
    // Erste ID '-Ntest' (bestehende Tests), danach fortlaufend (Favoriten-Abgleich legt mehrere Zeilen an)
    generateRowID: () => (log.ids = (log.ids || 0) + 1) === 1 ? '-Ntest' : `-Ntest${log.ids}`,
    removeRepeatingRow: (zeile) => {
      log.entfernt.push(zeile);
      for (const n of Object.keys(werte)) if (n.toLowerCase().startsWith(`${zeile.toLowerCase()}_`)) delete werte[n];
    },
    setSectionOrder() {},
    getTranslationByKey: () => '',
    getTranslationLanguage: () => 'de',
    startRoll: (text, cb) => {
      log.startRoll.push(text);
      log.reihenfolge.push('startRoll');
      const r = { rollId: 'r1', results: { erfolge: { dice: wuerfel, result: wuerfel.length } } };
      return cb ? (cb(r), undefined) : Promise.resolve(r);
    },
    finishRoll: (id, computed) => { log.finishRoll.push({ id, computed }); },
    $20: () => ({ addClass() { return this; }, removeClass() { return this; } }),
  };
  const ctx = vm.createContext(roll20);
  vm.runInContext(skript, ctx);
  // Lesen im Test wie die Anzeige in Roll20: nie gespeichertes Attribut zeigt den HTML-Standardwert.
  const anzeige = standardwerte
    ? new Proxy(werte, { get: (o, n) => (typeof n === 'string' && !(n in o) ? standardwert(n) : o[n]) })
    : werte;
  return { handler, log, werte: anzeige, ctx };
};

// Ereignisobjekte wie Roll20 (Wiki "Sheet Worker Scripts", eventInfo): sourceAttribute ist komplett kleingeschrieben,
// triggerName behaelt die Schreibweise (K-Scaffold sucht damit die Cascade), sourceType 'player' bei Spieleraktionen,
// previousValue/newValue bei change-Ereignissen.
// Roll20-Eventname fuer Knoepfe in Repeating Sections: clicked:repeating_<section>:<knopf>,
// triggerName des Events: clicked:repeating_<section>_<rowId>_<knopf> (so wertet K-Scaffold es aus).
const klick = async (bogen, name) => {
  const rep = name.match(/^(repeating_[^_]+)_([^_]+)_(.+)$/);
  const ereignis = rep ? `clicked:${rep[1]}:${rep[3]}` : `clicked:${name}`;
  const fn = bogen.handler[ereignis];
  expect(fn, `Handler ${ereignis}`).toBeTypeOf('function');
  fn({ triggerName: `clicked:${name}`, sourceAttribute: name.toLowerCase(), sourceType: 'player' });
  await new Promise((r) => setTimeout(r, 20));
};

// Attributaenderung durch den Spieler: Roll20-Event change:<name> bzw. change:repeating_<section>:<feld>.
const aendern = async (bogen, name, wert) => {
  const rep = name.match(/^(repeating_[^_]+)_([^_]+)_(.+)$/);
  const ereignis = rep ? `change:${rep[1]}:${rep[3]}` : `change:${name}`;
  const fn = bogen.handler[ereignis];
  expect(fn, `Handler ${ereignis}`).toBeTypeOf('function');
  const vorher = bogen.werte[name];
  bogen.werte[name] = wert;
  fn({ sourceAttribute: name.toLowerCase(), triggerName: name, sourceType: 'player', newValue: wert, previousValue: vorher });
  await new Promise((r) => setTimeout(r, 20));
};

// Zeile loeschen wie Roll20: Attribute weg, dann Event remove:repeating_<section>.
const zeileLoeschen = async (bogen, zeile) => {
  const section = zeile.match(/^(repeating_[^_]+)_/)[1];
  for (const n of Object.keys(bogen.werte)) if (n.toLowerCase().startsWith(`${zeile.toLowerCase()}_`)) delete bogen.werte[n];
  const fn = bogen.handler[`remove:${section}`];
  expect(fn, `Handler remove:${section}`).toBeTypeOf('function');
  fn({ sourceAttribute: zeile.toLowerCase(), triggerName: `remove:${section}`, sourceType: 'player', removedInfo: {} });
  await new Promise((r) => setTimeout(r, 20));
};

// Bogen oeffnen (sheet:opened -> K-Scaffold-Opener). Roll20 liefert fuer den Tab-Zustand den HTML-Standardwert.
const oeffnen = async (bogen) => {
  if (!('cva_tabs_tab' in bogen.werte)) bogen.werte.cva_tabs_tab = 'nav-tabs-cva-tabs--fertigkeiten';
  bogen.handler['sheet:opened']();
  await new Promise((r) => setTimeout(r, 20));
};

// Row-IDs einer Section aus den Werten
const zeilen = (bogen, section) => [...new Set(Object.keys(bogen.werte)
  .filter((n) => n.startsWith(`${section}_`)).map((n) => n.slice(section.length + 1).split('_')[0]))];

describe('Sheetworker-Rauchtest', () => {
  test('Athletik würfeln: 3W6, Prägung zählt 5, Flags nach R7', async () => {
    const b = bogenLaden({ attrs: { athletik_fw: '2', staerke: '1', athletik_praegung: '1' } });
    await new Promise((r) => setTimeout(r, 10)); // registerEventHandlers (setTimeout 0)
    await klick(b, 'fertigkeit-athletik-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toHaveLength(1);
    expect(b.log.startRoll[0]).toContain('&{template:cva}');
    expect(b.log.startRoll[0]).toContain('[[3d6]]');
    expect(b.log.finishRoll).toHaveLength(1);
    // [6,5,1] mit Prägung: 2 Erfolge, 1 von 3 Einsen -> kein Krit, gelungen
    // Wuerfelplaetze in Wurfreihenfolge: w<i> = Zeichen, k<i> = Art (1 = Erfolg, 2 = Eins bei krit. Fehlschlag)
    expect(b.log.finishRoll[0].computed).toEqual({
      erfolge: 2, fehlschlag: 0, erfolg: 1, ausgezeichnet: 0, kritfehlschlag: 0,
      w1: '⚅', k1: 1, w2: '⚄', k2: 1, w3: '⚀', k3: 0,
    });
    expect(b.log.startRoll[0]).toContain('{{w1=[[0]]}} {{k1=[[0]]}}');
    expect(b.log.startRoll[0]).toContain('{{w3=[[0]]}} {{k3=[[0]]}}');
    // Feedback 13: Fertigkeitswurf zeigt den Namen nur einmal
    expect(b.log.startRoll[0]).toContain('{{name=Athletik}}');
    expect(b.log.startRoll[0]).not.toContain('{{fertigkeit=');
  });

  test('Würfelplätze: Reihenfolge bleibt, Erfolg Art 1, keine roten Einsen ohne kritischen Fehlschlag', async () => {
    const b = bogenLaden({ attrs: { athletik_fw: '2', staerke: '1' }, wuerfel: [2, 6, 1] });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'fertigkeit-athletik-wuerfeln');
    expect(LEER_ZEICHEN).toBe('\u200b');
    expect(b.log.finishRoll[0].computed).toMatchObject({ w1: '⚁', k1: 0, w2: '⚅', k2: 1, w3: '⚀', k3: 0 });
    expect(b.log.finishRoll[0].computed).not.toHaveProperty('w_rest');
  });

  test('Würfelplätze: kritischer Fehlschlag färbt die Einsen (Art 2)', async () => {
    const b = bogenLaden({ attrs: { athletik_fw: '2', staerke: '1' }, wuerfel: [1, 1, 3] });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'fertigkeit-athletik-wuerfeln');
    expect(b.log.finishRoll[0].computed).toMatchObject({ kritfehlschlag: 1, k1: 2, k2: 2, k3: 0 });
  });

  test('Würfelplätze: Auswertung scheitert (kaputte Würfelliste) -> finishRoll trotzdem mit vorbelegten Feldern', async () => {
    const b = bogenLaden({ attrs: { athletik_fw: '2', staerke: '1' }, wuerfel: 'kaputt' });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'fertigkeit-athletik-wuerfeln');
    expect(b.log.fehler.join(' ')).toContain('wurfAusfuehren');
    expect(b.log.finishRoll).toHaveLength(1);
    expect(b.log.finishRoll[0].computed).toMatchObject({ w1: LEER_ZEICHEN, k1: 3 });
  });

  test('ohne Prägung zählt die 5 nicht', async () => {
    const b = bogenLaden({ attrs: { athletik_fw: '2', staerke: '1' }, wuerfel: [6, 5, 1] });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'fertigkeit-athletik-wuerfeln');
    expect(b.log.finishRoll[0].computed.erfolge).toBe(1);
  });

  test('GW 0: 0 Würfel, finishRoll trotzdem, kein Absturz', async () => {
    const b = bogenLaden({ attrs: { charme_fw: '0', seele: '0' }, wuerfel: [] });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'fertigkeit-charme-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll[0]).toContain('{{warnung=Keine Würfel}}');
    expect(b.log.finishRoll[0].computed.fehlschlag).toBe(1);
    // ohne Wuerfel keine Platzhalter und keine Platzwerte
    expect(b.log.startRoll[0]).not.toContain('{{w1=');
    expect(Object.keys(b.log.finishRoll[0].computed).filter((k) => /^(w|k)(\d+|_rest)$/.test(k))).toEqual([]);
  });

  test('Waffe aus Repeating-Zeile, nicht erprobt: 4 Sechser sind kein ausgezeichneter Erfolg', async () => {
    const b = bogenLaden({
      attrs: {
        athletik_fw: '2', staerke: '1',
        'repeating_waffen_-Nw1_name': 'Großschwert', 'repeating_waffen_-Nw1_fertigkeit': 'athletik',
        'repeating_waffen_-Nw1_gs': '3', 'repeating_waffen_-Nw1_erprobt': '0',
      },
      wuerfel: [6, 6, 6, 6],
    });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'repeating_waffen_-Nw1_waffe-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll[0]).toContain('{{name=Großschwert}}');
    expect(b.log.startRoll[0]).toContain('[[3d6]]');
    expect(b.log.finishRoll[0].computed).toMatchObject({ erfolge: 4, ausgezeichnet: 0, erfolg: 1 });
    expect(b.log.finishRoll[0].computed.schaden).toBe(7);
  });

  test('Waffe ohne gespeichertes erprobt: gilt als erprobt (HTML-Standard), 4 Sechser sind ausgezeichnet', async () => {
    const b = bogenLaden({
      attrs: {
        athletik_fw: '2', staerke: '1',
        'repeating_waffen_-Nw1_name': 'Großschwert', 'repeating_waffen_-Nw1_fertigkeit': 'athletik',
        'repeating_waffen_-Nw1_gs': '3',
      },
      wuerfel: [6, 6, 6, 6],
    });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'repeating_waffen_-Nw1_waffe-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.finishRoll[0].computed).toMatchObject({ erfolge: 4, ausgezeichnet: 1 });
  });

  test('Talisman: Kosten werden vor dem Wurf abgebucht', async () => {
    const b = bogenLaden({
      attrs: {
        athletik_fw: '2', staerke: '1', mana: '5',
        'repeating_magisch_-Nt1_typ': 'talisman', 'repeating_magisch_-Nt1_name': 'Geschoss',
        'repeating_magisch_-Nt1_fertigkeit': 'athletik', 'repeating_magisch_-Nt1_kosten': '2',
        'repeating_magisch_-Nt1_kosten_ressource': 'ma', 'repeating_magisch_-Nt1_kosten_abziehen': '1',
        'repeating_magisch_-Nt1_gs': '2',
      },
    });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'repeating_magisch_-Nt1_talisman-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.mana).toBe(3);
    expect(b.log.reihenfolge.indexOf('setAttrs')).toBeLessThan(b.log.reihenfolge.indexOf('startRoll'));
    expect(b.log.startRoll[0]).toContain('{{kosten=2 MA}}');
  });

  test('Picker (gemischtgeschriebene Row-ID ohne _reporder): öffnen lädt, übernehmen schreibt Liste und Anzeige', async () => {
    const b = bogenLaden({
      attrs: { 'repeating_magisch_-MbQ1xAbC_fertigkeiten': 'athletik,zaehigkeit', 'repeating_magisch_-MbQ1xAbC_name': 'X' },
    });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'repeating_magisch_-MbQ1xAbC_picker-oeffnen');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.picker_ziel).toBe('repeating_magisch_-MbQ1xAbC_fertigkeiten');
    expect(b.werte.picker_offen).toBe(1);
    expect(b.werte.picker_athletik).toBe(1);
    expect(b.werte.picker_zaehigkeit).toBe(1);
    expect(Number(b.werte.picker_musik)).toBe(0); // Standardwert (nicht geaendert) bleibt ungespeichert
    b.werte.picker_musik = '1';
    await klick(b, 'picker-uebernehmen');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte['repeating_magisch_-MbQ1xAbC_fertigkeiten']).toBe('athletik,zaehigkeit,musik');
    expect(b.werte['repeating_magisch_-MbQ1xAbC_fertigkeiten_anzeige']).toBe('Athletik, Zähigkeit, Musik');
    expect(b.werte.picker_offen).toBe(0);
  });

  test('Picker abbrechen ändert die Zeile nicht', async () => {
    const b = bogenLaden({ attrs: { 'repeating_magisch_-MbQ1xAbC_fertigkeiten': 'athletik', picker_offen: '1', picker_ziel: 'repeating_magisch_-MbQ1xAbC_fertigkeiten', picker_musik: '1' } });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'picker-abbrechen');
    expect(b.werte['repeating_magisch_-MbQ1xAbC_fertigkeiten']).toBe('athletik');
    expect(b.werte.picker_offen).toBe(0);
  });

  test('Artefakt benutzen: -1 Verwendung, bei 0 Warnung', async () => {
    const b = bogenLaden({
      attrs: {
        'repeating_magisch_-Na1_typ': 'artefakt', 'repeating_magisch_-Na1_name': 'Stab',
        'repeating_magisch_-Na1_verwendungen': '1', 'repeating_magisch_-Na1_verwendungen_max': '1',
        'repeating_magisch_-Na1_beschreibung': 'Boom',
      },
    });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'repeating_magisch_-Na1_artefakt-benutzen');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte['repeating_magisch_-Na1_verwendungen']).toBe(0);
    expect(b.log.startRoll[0]).toContain('{{info=Verwendungen: 0/1}}');
    expect(b.log.startRoll[0]).toContain('{{beschreibung=Boom}}');
    await klick(b, 'repeating_magisch_-Na1_artefakt-benutzen');
    expect(b.werte['repeating_magisch_-Na1_verwendungen']).toBe(0);
    expect(b.log.startRoll[1]).toContain('Keine Verwendungen übrig');
  });

  test('Picker auf Kulturmerkmal (festes Ziel): Roundtrip', async () => {
    const b = bogenLaden({ attrs: { kulturmerkmal_fertigkeiten: 'seefahrt_fischen', kulturmerkmal_name: 'Heiße Flammen' } });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'kulturmerkmal-picker-oeffnen');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.picker_ziel).toBe('kulturmerkmal_fertigkeiten');
    expect(b.werte.picker_seefahrt_fischen).toBe(1);
    b.werte.picker_wuchtwaffen = '1';
    await klick(b, 'picker-uebernehmen');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.kulturmerkmal_fertigkeiten).toBe('seefahrt_fischen,wuchtwaffen');
    expect(b.werte.kulturmerkmal_fertigkeiten_anzeige).toBe('Seefahrt & Fischen, Wuchtwaffen');
    expect(b.werte.picker_offen).toBe(0);
  });

  test('Picker übernehmen: gelöschte Zeile wird nicht neu angelegt (Geisterzeile)', async () => {
    const b = bogenLaden({ attrs: { picker_offen: '1', picker_ziel: 'repeating_magisch_-Ngone_fertigkeiten', picker_musik: '1' } });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'picker-uebernehmen');
    expect(b.log.fehler).toEqual([]);
    expect(Object.keys(b.werte).filter((n) => n.includes('-Ngone'))).toEqual([]);
    expect(b.werte.picker_offen).toBe(0);
  });

  test('Text-Gabe in den Chat: Name und Beschreibung escaped, kein Wurf', async () => {
    const b = bogenLaden({
      attrs: { 'repeating_gaben_-Ng1_typ': 'text', 'repeating_gaben_-Ng1_name': 'Gabe }} [[1]]', 'repeating_gaben_-Ng1_beschreibung': 'Zeile 1\nZeile 2 @{x}' },
    });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'repeating_gaben_-Ng1_text-senden');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toHaveLength(1);
    const t = b.log.startRoll[0];
    expect(t).toContain('{{name=Gabe } } &#91;&#91;1&#93;&#93;}}');
    expect(t).toContain('{{beschreibung=Zeile 1%NEWLINE%Zeile 2 &#64;{x} }}');
    expect(t).not.toContain('erfolge');
    expect(b.log.finishRoll).toHaveLength(1);
  });

  test('Volksmerkmal in den Chat', async () => {
    const b = bogenLaden({ attrs: { volksmerkmal_name: 'Infravision', volksmerkmal_beschreibung: 'Wärme sehen' } });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'volksmerkmal-text-senden');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll[0]).toBe('&{template:cva} {{name=Infravision}} {{info=Volksmerkmal}} {{beschreibung=Wärme sehen}}');
  });

  test('Kulturmerkmal in den Chat', async () => {
    const b = bogenLaden({ attrs: { kulturmerkmal_name: 'Heiße Flammen', kulturmerkmal_beschreibung: '+1 Schaden' } });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'kulturmerkmal-text-senden');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll[0]).toBe('&{template:cva} {{name=Heiße Flammen}} {{info=Kulturmerkmal}} {{beschreibung=+1 Schaden}}');
  });

  test('Talisman: leeres kosten_abziehen zählt als an', async () => {
    const b = bogenLaden({
      attrs: {
        athletik_fw: '2', staerke: '1', mana: '5',
        'repeating_magisch_-Nt2_typ': 'talisman', 'repeating_magisch_-Nt2_name': 'G', 'repeating_magisch_-Nt2_fertigkeit': 'athletik',
        'repeating_magisch_-Nt2_kosten': '2', 'repeating_magisch_-Nt2_kosten_ressource': 'ma', 'repeating_magisch_-Nt2_kosten_abziehen': '',
      },
    });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'repeating_magisch_-Nt2_talisman-wuerfeln');
    expect(b.werte.mana).toBe(3);
  });

  test('Artefakt: leeres kosten_abziehen zählt als an', async () => {
    const b = bogenLaden({
      attrs: {
        mana: '5', 'repeating_magisch_-Na2_typ': 'artefakt', 'repeating_magisch_-Na2_name': 'S', 'repeating_magisch_-Na2_verwendungen': '1',
        'repeating_magisch_-Na2_kosten': '2', 'repeating_magisch_-Na2_kosten_ressource': 'ma', 'repeating_magisch_-Na2_kosten_abziehen': '',
      },
    });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'repeating_magisch_-Na2_artefakt-benutzen');
    expect(b.werte.mana).toBe(3);
  });
});

describe('Kosten (Task 11)', () => {
  test('Talisman mit 2 RP (weißer Knopf): kein Abzug, Text nicht abgezogen', async () => {
    const b = bogenLaden({
      attrs: {
        athletik_fw: '2', staerke: '1', mana: '5', stamina: '5', fokus: '5', mystik: '5',
        'repeating_magisch_-Nr1_typ': 'talisman', 'repeating_magisch_-Nr1_name': 'G', 'repeating_magisch_-Nr1_fertigkeit': 'athletik',
        'repeating_magisch_-Nr1_kosten': '2', 'repeating_magisch_-Nr1_kosten_ressource': 'rp', 'repeating_magisch_-Nr1_kosten_abziehen': '1',
      },
    });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'repeating_magisch_-Nr1_talisman-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    for (const k of ['mana', 'stamina', 'fokus', 'mystik']) expect(b.werte[k]).toBe('5');
    expect(b.log.startRoll[0]).toContain('2 RP (nicht abgezogen)');
  });

  test('wurfAusfuehren: Zusatzkosten summieren, alles vor startRoll', async () => {
    const b = bogenLaden({});
    await new Promise((r) => setTimeout(r, 10));
    const attrs = { mana: '5', stamina: '5', fokus: '5', set() { b.log.reihenfolge.push('set'); } };
    const wurfAusfuehren = vm.runInContext('wurfAusfuehren', b.ctx);
    await wurfAusfuehren(
      { name: 'Z', fertigkeitKey: 'athletik', basisWuerfel: 2, kosten: { wert: 1, ressource: 'ma', abziehen: true } },
      { rpRessource: 'fo', zusatzKosten: [{ wert: 2, ressource: 'st' }] }, attrs,
    );
    expect(b.log.fehler).toEqual([]);
    expect(attrs.mana).toBe(4);
    expect(attrs.stamina).toBe(3);
    expect(attrs.fokus).toBe('5');
    expect(b.log.reihenfolge.indexOf('set')).toBeLessThan(b.log.reihenfolge.indexOf('startRoll'));
    expect(b.log.startRoll[0]).toContain('{{kosten=1 MA, 2 ST}}');
  });
});

describe('Talente (Task 9)', () => {
  const B1 = 'repeating_talentbaeume_-MbQ1xAbC_';
  const B2 = 'repeating_talentbaeume_-Zz9Qq_';
  const zwei = () => ({
    [`${B1}name`]: 'Schwerter', [`${B1}ist_aktiv`]: '1',
    [`${B2}name`]: 'Nekromantie', [`${B2}ist_aktiv`]: '0',
    talente_aktiv: '-MbQ1xAbC',
  });

  test('Baum hinzufügen wird aktiv; wählen schaltet ist_aktiv über alle Zeilen (gemischtgeschriebene IDs)', async () => {
    const b = bogenLaden({ attrs: zwei() });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'talentbaum-hinzufuegen');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.talente_aktiv).toBe('-Ntest');
    expect(Number(b.werte['repeating_talentbaeume_-Ntest_ist_aktiv'])).toBe(1);
    expect(b.werte['repeating_talentbaeume_-Ntest_name']).toBe('Talentbaum 1');
    expect(Number(b.werte[`${B1}ist_aktiv`])).toBe(0);
    expect(Number(b.werte[`${B2}ist_aktiv`])).toBe(0);

    await klick(b, `${B2}talentbaum-waehlen`);
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.talente_aktiv).toBe('-Zz9Qq');
    expect(Number(b.werte[`${B2}ist_aktiv`])).toBe(1);
    expect(Number(b.werte[`${B1}ist_aktiv`])).toBe(0);
    expect(Number(b.werte['repeating_talentbaeume_-Ntest_ist_aktiv'])).toBe(0);

    await klick(b, 'grundzauber-waehlen');
    expect(b.werte.talente_aktiv).toBe('grundzauber');
    for (const p of [B1, B2, 'repeating_talentbaeume_-Ntest_']) expect(Number(b.werte[`${p}ist_aktiv`]), p).toBe(0);
  });

  test('Baum löschen nur mit Bestätigung; aktiver Baum -> Grundzauber', async () => {
    const b = bogenLaden({ attrs: zwei() });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, `${B1}talentbaum-loeschen`);
    expect(b.log.entfernt).toEqual([]);
    expect(b.werte[`${B1}name`]).toBe('Schwerter');
    b.werte[`${B1}loeschen_bestaetigt`] = '1';
    await klick(b, `${B1}talentbaum-loeschen`);
    expect(b.log.fehler).toEqual([]);
    expect(b.log.entfernt).toEqual(['repeating_talentbaeume_-MbQ1xAbC']);
    expect(b.werte.talente_aktiv).toBe('grundzauber');
    // keine Geisterzeile durch spaete Schreibzugriffe
    expect(Object.keys(b.werte).filter((n) => n.startsWith(B1))).toEqual([]);
    expect(Number(b.werte[`${B2}ist_aktiv`])).toBe(0);
  });

  test('Zauber-Talent (erlernt): [[GW d6]], Mana vor startRoll abgezogen', async () => {
    const b = bogenLaden({
      attrs: {
        athletik_fw: '2', staerke: '1', mana: '5',
        [`${B1}g1_t2_typ`]: 'zauber', [`${B1}g1_t2_name`]: 'Arkanes Geschoss', [`${B1}g1_t2_erlernt`]: '1',
        [`${B1}g1_t2_fertigkeit`]: 'athletik', [`${B1}g1_t2_kosten`]: '1', [`${B1}g1_t2_kosten_ressource`]: 'ma',
        [`${B1}g1_t2_gs`]: '2',
      },
      wuerfel: [6, 2, 3],
    });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, `${B1}g1-t2-wuerfeln`);
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toHaveLength(1);
    const t = b.log.startRoll[0];
    expect(t).toContain('{{name=Arkanes Geschoss}}');
    expect(t).toContain('{{fertigkeit=Athletik}}');
    expect(t).toContain('[[3d6]]');
    expect(t).toContain('{{kosten=1 MA}}');
    expect(b.werte.mana).toBe(4);
    expect(b.log.reihenfolge.indexOf('setAttrs')).toBeLessThan(b.log.reihenfolge.indexOf('startRoll'));
    expect(b.log.finishRoll[0].computed).toMatchObject({ erfolge: 1, erfolg: 1, schaden: 3 });
  });

  test('Text-Talent: Probe mit escapter Beschreibung im Template', async () => {
    const b = bogenLaden({
      attrs: {
        athletik_fw: '2', staerke: '1',
        [`${B1}g5_t2_typ`]: 'text', [`${B1}g5_t2_name`]: 'Zurückdrängen', [`${B1}g5_t2_erlernt`]: '1',
        [`${B1}g5_t2_fertigkeit`]: 'athletik', [`${B1}g5_t2_beschreibung`]: 'Drängt }} zurück\n[[1]] @{x}',
      },
    });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, `${B1}g5-t2-wuerfeln`);
    expect(b.log.fehler).toEqual([]);
    const t = b.log.startRoll[0];
    expect(t).toContain('[[3d6]]');
    expect(t).toContain('{{name=Zurückdrängen}}');
    expect(t).toContain('{{beschreibung=Drängt } } zurück%NEWLINE%&#91;&#91;1&#93;&#93; &#64;{x} }}');
    expect(b.log.finishRoll).toHaveLength(1);
  });

  test('nicht erlerntes Talent und Boni-Talent: kein Wurf, keine Kosten', async () => {
    const b = bogenLaden({
      attrs: {
        athletik_fw: '2', staerke: '1', mana: '5',
        [`${B1}g1_t1_typ`]: 'zauber', [`${B1}g1_t1_name`]: 'Z', [`${B1}g1_t1_erlernt`]: '0',
        [`${B1}g1_t1_fertigkeit`]: 'athletik', [`${B1}g1_t1_kosten`]: '1', [`${B1}g1_t1_kosten_ressource`]: 'ma',
        [`${B1}g2_t1_typ`]: 'boni', [`${B1}g2_t1_erlernt`]: '1', [`${B1}g2_t1_kosten`]: '1', [`${B1}g2_t1_kosten_ressource`]: 'ma',
        [`${B1}g3_t1_typ`]: 'passiv', [`${B1}g3_t1_erlernt`]: '1',
      },
    });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, `${B1}g1-t1-wuerfeln`);
    await klick(b, `${B1}g2-t1-wuerfeln`);
    await klick(b, `${B1}g3-t1-wuerfeln`);
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toEqual([]);
    expect(b.werte.mana).toBe('5');
  });

  test('Grundzauber: hinzufügen legt Zeile an, würfeln nutzt W und Kosten', async () => {
    const b = bogenLaden({
      attrs: {
        geist: '1', zauberei_fw: '1', fokus: '3',
        'repeating_grundzauber_-Gz1_name': 'Leselicht', 'repeating_grundzauber_-Gz1_fertigkeit': 'zauberei',
        'repeating_grundzauber_-Gz1_kosten': '1', 'repeating_grundzauber_-Gz1_kosten_ressource': 'fo',
      },
    });
    await new Promise((r) => setTimeout(r, 10));
    await klick(b, 'repeating_grundzauber_-Gz1_grundzauber-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll[0]).toContain('{{name=Leselicht}}');
    expect(b.log.startRoll[0]).toContain('[[2d6]]');
    expect(b.log.startRoll[0]).not.toContain('schaden');
    expect(b.werte.fokus).toBe(2);
    await klick(b, 'grundzauber-hinzufuegen');
    expect(b.log.fehler).toEqual([]);
    expect(Object.keys(b.werte).some((n) => n.startsWith('repeating_grundzauber_-Ntest_'))).toBe(true);
  });

  test('Leitfertigkeits-FW folgt Auswahl und FW der Fertigkeit; Slot-W folgt Fertigkeit', async () => {
    const b = bogenLaden({
      attrs: {
        seefahrt_fischen_fw: '3', staerke: '1', athletik_fw: '2',
        [`${B1}name`]: 'Schwerter', [`${B1}leitfertigkeit`]: 'seefahrt_fischen', [`${B1}leitfertigkeit_fw`]: '3',
        [`${B2}name`]: 'Nekromantie', [`${B2}leitfertigkeit`]: 'athletik',
      },
    });
    await new Promise((r) => setTimeout(r, 10));
    await aendern(b, 'seefahrt_fischen_fw', '8');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte[`${B1}leitfertigkeit_fw`]).toBe(8);
    expect(b.werte[`${B2}leitfertigkeit_fw`]).toBe(2);
    await aendern(b, `${B1}leitfertigkeit`, 'athletik');
    expect(b.werte[`${B1}leitfertigkeit_fw`]).toBe(2);
    await aendern(b, `${B1}g2_t3_fertigkeit`, 'athletik');
    expect(b.werte[`${B1}g2_t3_w`]).toBe(3);
  });

  test('Heldenchronik folgt ep_gesamt', async () => {
    const b = bogenLaden({ attrs: { ep_gesamt: '0' } });
    await new Promise((r) => setTimeout(r, 10));
    await aendern(b, 'ep_gesamt', '150');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.heldenchronik).toBe('saga');
    await aendern(b, 'ep_gesamt', '');
    expect(b.werte.heldenchronik).toBe('geruecht');
    await aendern(b, 'ep_gesamt', '350');
    expect(b.werte.heldenchronik).toBe('mythos');
  });
});

describe('Kampf-Tab und Favoriten (Task 12)', () => {
  const W = 'repeating_waffen_-MwAbC1_';
  const FW = 'repeating_favwaffen';
  const FT = 'repeating_favtalente';
  const FM = 'repeating_favmagisch';
  const B1 = 'repeating_talentbaeume_-MbQ1xAbC_';
  const start = async (attrs, wuerfel) => {
    const b = bogenLaden({ attrs, wuerfel });
    await new Promise((r) => setTimeout(r, 10));
    return b;
  };
  const spiegel = (b, section) => zeilen(b, section).map((id) => ({
    id, quelle: b.werte[`${section}_${id}_quelle`], name: b.werte[`${section}_${id}_name`],
    typ_text: b.werte[`${section}_${id}_typ_text`], w: b.werte[`${section}_${id}_w`], aktion: b.werte[`${section}_${id}_aktion`],
  }));

  test('(1) Waffe favorisieren -> Spiegelzeile; Name/W ziehen nach; Waffe löschen -> Spiegel weg', async () => {
    const b = await start({ athletik_fw: '2', staerke: '1', [`${W}name`]: 'Großschwert', [`${W}fertigkeit`]: 'athletik', [`${W}gs`]: '8' });
    await aendern(b, `${W}favorit`, '1');
    expect(b.log.fehler).toEqual([]);
    let s = spiegel(b, FW);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ quelle: 'repeating_waffen:-MwAbC1', name: 'Großschwert', typ_text: 'Waffe', w: 3, aktion: 'wurf' });
    expect(b.werte[`${FW}_${s[0].id}_gs`]).toBe('8');

    await aendern(b, `${W}name`, 'Zweihänder');
    expect(spiegel(b, FW)[0].name).toBe('Zweihänder');
    await aendern(b, 'athletik_fw', '4');
    expect(b.log.fehler).toEqual([]);
    expect(spiegel(b, FW)[0].w).toBe(5);
    expect(zeilen(b, FW)).toHaveLength(1); // idempotent: keine zweite Zeile

    await zeileLoeschen(b, 'repeating_waffen_-MwAbC1');
    expect(b.log.fehler).toEqual([]);
    expect(spiegel(b, FW)).toEqual([]);
    expect(b.log.entfernt).toContain(`${FW}_${s[0].id}`);
  });

  test('(1b) Sheet öffnen baut die Spiegel auf und ist idempotent', async () => {
    const b = await start({
      [`${W}name`]: 'Schwert', [`${W}favorit`]: '1', 'repeating_waffen_-Mzz_name': 'Dolch', 'repeating_waffen_-Mzz_favorit': '1',
      'repeating_verbrauch_-Vx_name': 'Staminatrank', 'repeating_verbrauch_-Vx_favorit': '1',
      'repeating_magisch_-MgX_typ': 'artefakt', 'repeating_magisch_-MgX_favorit': '1',
      [`${B1}g1_t1_typ`]: 'zauber', [`${B1}g1_t1_erlernt`]: '0', [`${B1}g1_t1_favorit`]: '1', kulturmerkmal_favorit: '1',
    });
    await oeffnen(b);
    expect(b.log.fehler).toEqual([]);
    expect(spiegel(b, FW).map((z) => z.name).sort()).toEqual(['Dolch', 'Schwert']);
    expect(spiegel(b, 'repeating_favverbrauch').map((z) => z.name)).toEqual(['Staminatrank']);
    expect(spiegel(b, FT).map((z) => z.typ_text)).toEqual(['Zauber', 'Kulturmerkmal']);
    expect(spiegel(b, FM).map((z) => z.aktion)).toEqual(['artefakt']);
    const vorher = { ...b.werte };
    const schreibvorgaenge = b.log.setAttrs.length;
    await oeffnen(b);
    expect(b.log.entfernt).toEqual([]);
    expect(b.werte).toEqual(vorher);
    // zweites Oeffnen schreibt hoechstens den leeren Rest-Satz (keine Spiegelfelder)
    for (const obj of b.log.setAttrs.slice(schreibvorgaenge)) expect(Object.keys(obj).filter((n) => n.includes('_fav'))).toEqual([]);
  });

  test('(2) Stern im Spiegel entfernt den Favoriten an der Quelle und die Spiegelzeile', async () => {
    const b = await start({ [`${W}name`]: 'Schwert', [`${W}favorit`]: '1' });
    await oeffnen(b);
    const [z] = spiegel(b, FW);
    await klick(b, `${FW}_${z.id}_fav-entfernen`);
    expect(b.log.fehler).toEqual([]);
    expect(Number(b.werte[`${W}favorit`])).toBe(0);
    expect(spiegel(b, FW)).toEqual([]);
    expect(b.werte[`${W}name`]).toBe('Schwert');
  });

  test('(3) Würfel im Spiegel eines Talismans: Quelldaten, 1 MA abgezogen', async () => {
    const M = 'repeating_magisch_-MtAl1_';
    const b = await start({
      athletik_fw: '2', staerke: '1', mana: '5',
      [`${M}typ`]: 'talisman', [`${M}name`]: 'Zauberstab', [`${M}favorit`]: '1', [`${M}fertigkeit`]: 'athletik',
      [`${M}kosten`]: '1', [`${M}kosten_ressource`]: 'ma', [`${M}gs`]: '2',
    });
    await oeffnen(b);
    const [z] = spiegel(b, FM);
    expect(z).toMatchObject({ quelle: 'repeating_magisch:-MtAl1', name: 'Zauberstab', typ_text: 'Talisman', aktion: 'wurf' });
    await klick(b, `${FM}_${z.id}_fav-wuerfeln`);
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toHaveLength(1);
    expect(b.log.startRoll[0]).toContain('{{name=Zauberstab}}');
    expect(b.log.startRoll[0]).toContain('[[3d6]]');
    expect(b.log.startRoll[0]).toContain('{{kosten=1 MA}}');
    expect(b.werte.mana).toBe(4);
    expect(b.log.finishRoll).toHaveLength(1);
  });

  test('(4) verwaiste Spiegelzeile: Warnung ohne Würfel, Zeile wird entfernt', async () => {
    const b = await start({ mana: '5', [`${FW}_-Mstale_quelle`]: 'repeating_waffen:-Mweg', [`${FW}_-Mstale_name`]: 'Altes Schwert' });
    await klick(b, `${FW}_-Mstale_fav-wuerfeln`);
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toEqual(['&{template:cva} {{name=Altes Schwert}} {{warnung=Eintrag nicht mehr vorhanden}}']);
    expect(b.log.startRoll[0]).not.toContain('[[');
    expect(b.log.finishRoll).toHaveLength(1);
    expect(b.werte.mana).toBe('5');
    expect(b.log.entfernt).toEqual([`${FW}_-Mstale`]);
    expect(zeilen(b, FW)).toEqual([]);
  });

  test('(4a) geleerter Talent-Slot (Typ leer) zählt als verschwunden', async () => {
    const b = await start({
      [`${FT}_-Mst2_quelle`]: 'repeating_talentbaeume:-MbQ1xAbC:g1_t1', [`${FT}_-Mst2_name`]: 'Leerer Slot', [`${B1}g1_t1_typ`]: 'leer',
    });
    await klick(b, `${FT}_-Mst2_fav-panel`);
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toEqual(['&{template:cva} {{name=Leerer Slot}} {{warnung=Eintrag nicht mehr vorhanden}}']);
    expect(b.log.entfernt).toEqual([`${FT}_-Mst2`]);
  });

  test('(4b) verwaister Text-/Artefakt-Spiegel: Warnung; Stern: nur Aufräumen; keine Geisterzeile', async () => {
    const faelle = [
      [FT, '-Mt1', 'repeating_gaben:-Mweg', 'text-senden', true],
      [FM, '-Ma1', 'repeating_magisch:-Mweg', 'artefakt-benutzen', true],
      [FW, '-Mw1', 'repeating_waffen:-Mweg', 'fav-entfernen', false],
    ];
    for (const [sec, id, quelle, knopf, warnt] of faelle) {
      const b = await start({ [`${sec}_${id}_quelle`]: quelle, [`${sec}_${id}_name`]: 'Weg' });
      await klick(b, `${sec}_${id}_${knopf}`);
      expect(b.log.fehler, knopf).toEqual([]);
      expect(b.log.startRoll, knopf).toEqual(warnt ? ['&{template:cva} {{name=Weg}} {{warnung=Eintrag nicht mehr vorhanden}}'] : []);
      expect(zeilen(b, sec), knopf).toEqual([]);
      expect(Object.keys(b.werte).filter((n) => n.includes('-Mweg')), knopf).toEqual([]);
    }
  });

  test('(5) Talent-Slot (Zauber, erlernt) und Kulturmerkmal erscheinen in den Gaben/Talente-Favoriten', async () => {
    const b = await start({
      [`${B1}name`]: 'Arkan', [`${B1}g1_t2_typ`]: 'zauber', [`${B1}g1_t2_erlernt`]: '1', [`${B1}g1_t2_name`]: 'Arkanes Geschoss',
      kulturmerkmal_name: 'Heiße Flammen', kulturmerkmal_beschreibung: '+1 Schaden',
    });
    await aendern(b, `${B1}g1_t2_favorit`, '1');
    await aendern(b, 'kulturmerkmal_favorit', '1');
    expect(b.log.fehler).toEqual([]);
    const s = spiegel(b, FT);
    expect(s.map((z) => [z.quelle, z.name, z.typ_text, z.aktion])).toEqual([
      ['repeating_talentbaeume:-MbQ1xAbC:g1_t2', 'Arkanes Geschoss', 'Zauber', 'wurf'],
      ['kulturmerkmal', 'Heiße Flammen', 'Kulturmerkmal', 'text'],
    ]);
    // Kulturmerkmal aus dem Spiegel in den Chat
    await klick(b, `${FT}_${s[1].id}_text-senden`);
    expect(b.log.startRoll[0]).toBe('&{template:cva} {{name=Heiße Flammen}} {{info=Kulturmerkmal}} {{beschreibung=+1 Schaden}}');
    // Slot geleert -> Spiegel verschwindet
    await aendern(b, `${B1}g1_t2_typ`, 'leer');
    expect(spiegel(b, FT).map((z) => z.quelle)).toEqual(['kulturmerkmal']);
  });

  test('(5b) Baum löschen entfernt die Talent-Favoriten des Baums', async () => {
    const b = await start({
      [`${B1}name`]: 'Arkan', [`${B1}g1_t2_typ`]: 'zauber', [`${B1}g1_t2_erlernt`]: '1', [`${B1}g1_t2_favorit`]: '1',
      [`${B1}loeschen_bestaetigt`]: '1', talente_aktiv: '-MbQ1xAbC',
    });
    await oeffnen(b);
    expect(zeilen(b, FT)).toHaveLength(1);
    await klick(b, `${B1}talentbaum-loeschen`);
    expect(b.log.fehler).toEqual([]);
    expect(zeilen(b, FT)).toEqual([]);
    expect(Object.keys(b.werte).filter((n) => n.startsWith(B1))).toEqual([]);
  });

  test('nicht erlerntes Text-/Zauber-Talent: gespiegelt, aber weder Wurf noch Chat', async () => {
    const b = await start({
      mana: '5', athletik_fw: '2',
      [`${B1}g2_t1_typ`]: 'text', [`${B1}g2_t1_erlernt`]: '0', [`${B1}g2_t1_favorit`]: '1', [`${B1}g2_t1_name`]: 'Drängen',
      [`${B1}g2_t1_fertigkeit`]: 'athletik', [`${B1}g2_t1_kosten`]: '1', [`${B1}g2_t1_kosten_ressource`]: 'ma',
    });
    await oeffnen(b);
    const [z] = spiegel(b, FT);
    expect(z).toMatchObject({ name: 'Drängen', aktion: 'keine' });
    await klick(b, `${FT}_${z.id}_fav-wuerfeln`);
    await klick(b, `${FT}_${z.id}_text-senden`);
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toEqual([]);
    expect(b.werte.mana).toBe('5');
    const textDatenLaden = vm.runInContext('textDatenLaden', b.ctx);
    expect(textDatenLaden('repeating_talentbaeume:-MbQ1xAbC:g2_t1', { [`${B1}g2_t1_typ`]: 'text', [`${B1}g2_t1_erlernt`]: 0 })).toBeNull();
    expect(textDatenLaden('repeating_talentbaeume:-MbQ1xAbC:g2_t1', { [`${B1}g2_t1_typ`]: 'text', [`${B1}g2_t1_erlernt`]: 1, [`${B1}g2_t1_name`]: 'D' }))
      .toEqual({ name: 'D', beschreibung: '', typText: 'Text' });
  });

  test('Artefakt aus dem Spiegel benutzen: Verwendung an der Quelle, Spiegel-Info zieht nach', async () => {
    const M = 'repeating_magisch_-MaRt1_';
    const b = await start({
      [`${M}typ`]: 'artefakt', [`${M}name`]: 'Ring', [`${M}favorit`]: '1', [`${M}verwendungen`]: '2', [`${M}verwendungen_max`]: '3',
    });
    await oeffnen(b);
    const [z] = spiegel(b, FM);
    expect(z.aktion).toBe('artefakt');
    await klick(b, `${FM}_${z.id}_artefakt-benutzen`);
    expect(b.log.fehler).toEqual([]);
    expect(b.werte[`${M}verwendungen`]).toBe(1);
    expect(b.log.startRoll[0]).toContain('{{info=Verwendungen: 1/3}}');
    expect(b.werte[`${FM}_${z.id}_info`]).toBe('Verwendungen: 1/3');
  });

  test('Gabe (Text) aus dem Spiegel in den Chat', async () => {
    const b = await start({ 'repeating_gaben_-MgAb_typ': 'text', 'repeating_gaben_-MgAb_name': 'Mut', 'repeating_gaben_-MgAb_favorit': '1' });
    await oeffnen(b);
    const [z] = spiegel(b, FT);
    await klick(b, `${FT}_${z.id}_text-senden`);
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll[0]).toBe('&{template:cva} {{name=Mut}} {{info=Gabe}}');
  });

  test('(6) Standardzauber: W aus Athletik, Wurf mit GS, keine Kosten', async () => {
    const S = 'repeating_standardzauber_-MsZ1_';
    const b = await start({ athletik_fw: '2', staerke: '1', mana: '5', [`${S}name`]: 'Kleines magisches Geschoss', [`${S}gs`]: '0' }, [6, 6, 2]);
    await aendern(b, `${S}fertigkeit`, 'athletik');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte[`${S}w`]).toBe(3);
    await aendern(b, 'athletik_fw', '3');
    expect(b.werte[`${S}w`]).toBe(4);
    await klick(b, `${S}standardzauber-wuerfeln`);
    expect(b.log.fehler).toEqual([]);
    const t = b.log.startRoll[0];
    expect(t).toContain('{{name=Kleines magisches Geschoss}}');
    expect(t).toContain('{{fertigkeit=Athletik}}');
    expect(t).toContain('[[4d6]]');
    expect(t).not.toContain('kosten');
    expect(b.werte.mana).toBe('5');
    expect(b.log.finishRoll[0].computed).toMatchObject({ erfolge: 2, schaden: 2 });
  });
});

describe('Wurf-Panel (Task 13)', () => {
  const PM = 'repeating_panelmods';
  const B1 = 'repeating_talentbaeume_-MbQ1xAbC_';
  const start = async (attrs, wuerfel) => {
    const b = bogenLaden({ attrs, wuerfel });
    await new Promise((r) => setTimeout(r, 10));
    return b;
  };
  const mods = (b) => zeilen(b, PM).map((id) => ({
    id, quelle: b.werte[`${PM}_${id}_quelle`], name: b.werte[`${PM}_${id}_name`], anzeige: b.werte[`${PM}_${id}_anzeige`],
    art: b.werte[`${PM}_${id}_art`], wert: b.werte[`${PM}_${id}_wert`], aktiv: b.werte[`${PM}_${id}_aktiv`],
    kosten: b.werte[`${PM}_${id}_kosten`], kosten_text: b.werte[`${PM}_${id}_kosten_text`],
  }));
  // Athletik GW 3; Baum freigeschaltet: erlerntes Passiv +2 Würfel (Athletik), nicht erlerntes, eines für Charme
  const athletikBaum = {
    athletik_fw: '2', staerke: '1', [`${B1}name`]: 'Kraft', [`${B1}freigeschaltet`]: '1',
    [`${B1}g3_t1_typ`]: 'passiv', [`${B1}g3_t1_erlernt`]: '1', [`${B1}g3_t1_name`]: 'Kraftakt',
    [`${B1}g3_t1_buff_art`]: 'wuerfel', [`${B1}g3_t1_buff_wert`]: '2', [`${B1}g3_t1_fertigkeiten`]: 'athletik',
    [`${B1}g3_t2_typ`]: 'passiv', [`${B1}g3_t2_erlernt`]: '0', [`${B1}g3_t2_name`]: 'Ungelernt',
    [`${B1}g3_t2_buff_art`]: 'wuerfel', [`${B1}g3_t2_buff_wert`]: '1', [`${B1}g3_t2_fertigkeiten`]: 'athletik',
    [`${B1}g3_t3_typ`]: 'passiv', [`${B1}g3_t3_erlernt`]: '1', [`${B1}g3_t3_name`]: 'Charmant',
    [`${B1}g3_t3_buff_art`]: 'wuerfel', [`${B1}g3_t3_buff_wert`]: '1', [`${B1}g3_t3_fertigkeiten`]: 'charme',
  };

  test('(1) Athletik: Panel mit genau einem Mod (aktiv 0), Vorschau GW; anhaken +2; Würfeln mit [[5d6]], Panel zu, Mods leer', async () => {
    const b = await start(athletikBaum);
    await klick(b, 'fertigkeit-athletik-panel');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toEqual([]);
    expect(Number(b.werte.panel_offen)).toBe(1);
    expect(b.werte.panel_quelle).toBe('fertigkeit:athletik');
    expect(b.werte.panel_titel).toBe('Athletik');
    expect(Number(b.werte.panel_basis)).toBe(3);
    expect(Number(b.werte.panel_sg)).toBe(1);
    expect(Number(b.werte.panel_vorschau)).toBe(3);
    const [m, ...rest] = mods(b);
    expect(rest).toEqual([]);
    expect(m).toMatchObject({ quelle: 'repeating_talentbaeume:-MbQ1xAbC:g3_t1', name: 'Kraftakt', anzeige: '+2 Würfel', art: 'wuerfel' });
    expect(Number(m.wert)).toBe(2);
    expect(Number(m.aktiv)).toBe(0);
    // Erneut öffnen: alte Zeilen werden ersetzt, nicht verdoppelt
    await klick(b, 'fertigkeit-athletik-panel');
    expect(mods(b)).toHaveLength(1);
    const [m2] = mods(b);
    await aendern(b, `${PM}_${m2.id}_aktiv`, '1');
    expect(b.log.fehler).toEqual([]);
    expect(Number(b.werte.panel_vorschau)).toBe(5);
    await aendern(b, 'panel_extra_wuerfel', '1');
    expect(Number(b.werte.panel_vorschau)).toBe(6);
    await aendern(b, 'panel_extra_wuerfel', '0');
    expect(Number(b.werte.panel_vorschau)).toBe(5);
    await klick(b, 'panel-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toHaveLength(1);
    expect(b.log.startRoll[0]).toContain('[[5d6]]');
    expect(b.log.startRoll[0]).toContain('{{mods=Kraftakt +2 Würfel}}');
    expect(b.log.finishRoll).toHaveLength(1);
    expect(Number(b.werte.panel_offen)).toBe(0);
    expect(zeilen(b, PM)).toEqual([]);
  });

  const boniBaum = {
    athletik_fw: '2', staerke: '1', stamina: '5', [`${B1}freigeschaltet`]: '1',
    [`${B1}g1_t1_typ`]: 'boni', [`${B1}g1_t1_erlernt`]: '1', [`${B1}g1_t1_name`]: 'Anlauf', [`${B1}g1_t1_kosten`]: '2',
    [`${B1}g1_t1_kosten_ressource`]: 'st', [`${B1}g1_t1_kosten_abziehen`]: '1',
    [`${B1}g1_t1_buff_art`]: 'erfolg', [`${B1}g1_t1_buff_wert`]: '1', [`${B1}g1_t1_fertigkeiten`]: 'athletik',
  };

  test('(2) Boni-Talent mit 2 ST: angehakt -> ST -2 vor startRoll; nicht angehakt -> keine Kosten', async () => {
    const b = await start(boniBaum, [6, 6, 2]);
    await klick(b, 'fertigkeit-athletik-panel');
    const [m] = mods(b);
    expect(m).toMatchObject({ name: 'Anlauf', anzeige: '+1 Erfolg', kosten_text: '2 ST' });
    await aendern(b, `${PM}_${m.id}_aktiv`, '1');
    expect(Number(b.werte.panel_vorschau)).toBe(3);
    b.log.reihenfolge.length = 0;
    await klick(b, 'panel-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.stamina).toBe(3);
    const vorRoll = b.log.reihenfolge.indexOf('startRoll');
    const stSatz = b.log.setAttrs.findIndex((s) => 'stamina' in s);
    expect(stSatz).toBeGreaterThanOrEqual(0);
    expect(b.log.reihenfolge.slice(0, vorRoll).filter((x) => x === 'setAttrs').length).toBeGreaterThan(0);
    expect(b.log.startRoll[0]).toContain('{{kosten=2 ST}}');
    // 2 gewürfelte Erfolge (SG 1 erreicht) + 1 Bonus-Erfolg
    expect(b.log.finishRoll[0].computed.erfolge).toBe(3);

    const c = await start(boniBaum, [6, 6, 2]);
    await klick(c, 'fertigkeit-athletik-panel');
    await klick(c, 'panel-wuerfeln');
    expect(c.log.fehler).toEqual([]);
    expect(c.werte.stamina).toBe('5');
    expect(c.log.startRoll[0]).not.toContain('kosten');
    expect(c.log.finishRoll[0].computed.erfolge).toBe(2);
  });

  test('(3) SG 2 im Template; Bonus-Erfolg bei misslungener Probe zählt nicht', async () => {
    const b = await start({ athletik_fw: '2', staerke: '1' }, [6, 3, 2]);
    await klick(b, 'fertigkeit-athletik-panel');
    b.werte.panel_sg = '2';
    b.werte.panel_extra_erfolge = '1';
    await klick(b, 'panel-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll[0]).toContain('{{sg=2}}');
    expect(b.log.finishRoll[0].computed).toMatchObject({ erfolge: 1, fehlschlag: 1, erfolg: 0 });
    // Gegenprobe: gelungen (SG 1) -> Bonus-Erfolg zählt
    const c = await start({ athletik_fw: '2', staerke: '1' }, [6, 3, 2]);
    await klick(c, 'fertigkeit-athletik-panel');
    c.werte.panel_extra_erfolge = '1';
    await klick(c, 'panel-wuerfeln');
    expect(c.log.startRoll[0]).not.toContain('{{sg=');
    expect(c.log.finishRoll[0].computed.erfolge).toBe(2);
  });

  test('(4) Abbrechen: kein Wurf, keine Kosten, Panel zu, Mods leer', async () => {
    const b = await start(boniBaum);
    await klick(b, 'fertigkeit-athletik-panel');
    const [m] = mods(b);
    await aendern(b, `${PM}_${m.id}_aktiv`, '1');
    await klick(b, 'panel-abbrechen');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toEqual([]);
    expect(b.werte.stamina).toBe('5');
    expect(Number(b.werte.panel_offen)).toBe(0);
    expect(zeilen(b, PM)).toEqual([]);
  });

  test('(5) goldener Würfel im Waffen-Spiegel (Kampf-Tab) öffnet das Panel der Quellwaffe', async () => {
    const W = 'repeating_waffen_-MwAbC1_';
    const FW = 'repeating_favwaffen';
    const b = await start({
      athletik_fw: '2', staerke: '1', [`${W}name`]: 'Schwert', [`${W}favorit`]: '1', [`${W}fertigkeit`]: 'athletik', [`${W}gs`]: '2',
      kulturmerkmal_name: 'Stark', kulturmerkmal_buff_art: 'schaden', kulturmerkmal_buff_wert: '1', kulturmerkmal_fertigkeiten: 'alle',
    }, [6, 2, 2]);
    await oeffnen(b);
    const [z] = zeilen(b, FW);
    await klick(b, `${FW}_${z}_fav-panel`);
    expect(b.log.fehler).toEqual([]);
    expect(Number(b.werte.panel_offen)).toBe(1);
    expect(b.werte.panel_quelle).toBe('repeating_waffen:-MwAbC1');
    expect(b.werte.panel_titel).toBe('Schwert – Athletik');
    const [m] = mods(b);
    expect(m).toMatchObject({ quelle: 'kulturmerkmal', name: 'Stark', anzeige: '+1 Schaden' });
    await aendern(b, `${PM}_${m.id}_aktiv`, '1');
    await klick(b, 'panel-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll[0]).toContain('{{name=Schwert}}');
    expect(b.log.startRoll[0]).toContain('[[3d6]]');
    // Schaden = GS 2 + 1 Erfolg + 1 Schadensbonus
    expect(b.log.finishRoll[0].computed).toMatchObject({ erfolge: 1, schaden: 4 });
  });

  test('(6) RP-Talisman: Ressource im Panel FO wählen -> FO abgezogen', async () => {
    const M = 'repeating_magisch_-Nr1_';
    const b = await start({
      athletik_fw: '2', staerke: '1', fokus: '5', mana: '5',
      [`${M}typ`]: 'talisman', [`${M}name`]: 'Amulett', [`${M}fertigkeit`]: 'athletik', [`${M}kosten`]: '2', [`${M}kosten_ressource`]: 'rp',
    });
    await klick(b, `${M}talisman-panel`);
    expect(b.log.fehler).toEqual([]);
    expect(Number(b.werte.panel_offen)).toBe(1);
    expect(Number(b.werte.panel_rp_noetig)).toBe(1);
    expect(b.werte.panel_rp_ressource).toBe('');
    b.werte.panel_rp_ressource = 'fo';
    await klick(b, 'panel-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.fokus).toBe(3);
    expect(b.werte.mana).toBe('5');
    expect(b.log.startRoll[0]).toContain('{{kosten=2 RP (FO)}}');
  });

  test('ohne RP-Kosten bleibt die RP-Auswahl verborgen', async () => {
    const b = await start({ athletik_fw: '2', staerke: '1' });
    await klick(b, 'fertigkeit-athletik-panel');
    expect(Number(b.werte.panel_rp_noetig)).toBe(0);
  });

  test('nicht würfelbar (nicht erlerntes Text-Talent): Hinweis im Chat, Panel bleibt zu', async () => {
    const b = await start({
      athletik_fw: '2', [`${B1}g1_t1_typ`]: 'text', [`${B1}g1_t1_erlernt`]: '0', [`${B1}g1_t1_name`]: 'Drängen', [`${B1}g1_t1_fertigkeit`]: 'athletik',
    });
    await klick(b, `${B1}g1-t1-panel`);
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toEqual(['&{template:cva} {{name=Drängen}} {{warnung=Nicht würfelbar}}']);
    expect(Number(b.werte.panel_offen || 0)).toBe(0);
    expect(zeilen(b, PM)).toEqual([]);
  });
});

describe('Nachbesserungen aus Reviews (Task 14)', () => {
  const start = async (attrs, wuerfel) => {
    const b = bogenLaden({ attrs, wuerfel });
    await new Promise((r) => setTimeout(r, 10));
    return b;
  };

  test('T1: FW-Änderung aktualisiert das W der Waffe zur Laufzeit (gemischtgeschriebene Row-ID)', async () => {
    const W = 'repeating_waffen_-MwAbC1_';
    const b = await start({ athletik_fw: '2', staerke: '1', [`${W}name`]: 'Schwert', [`${W}fertigkeit`]: 'athletik', [`${W}w`]: '3' });
    await aendern(b, 'athletik_fw', '5');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte[`${W}w`]).toBe(6);
  });

  test('T1b: Änderung des Attributs aktualisiert das W der Waffe', async () => {
    const W = 'repeating_waffen_-MwAbC1_';
    const b = await start({ athletik_fw: '2', staerke: '1', [`${W}fertigkeit`]: 'athletik', [`${W}w`]: '3' });
    await aendern(b, 'staerke', '4');
    expect(b.werte[`${W}w`]).toBe(6);
  });

  test("T2: weißer Wurf mit kosten_abziehen '0' zieht nichts ab und zeigt keine Kosten-Zeile", async () => {
    const M = 'repeating_magisch_-Nk0_';
    const b = await start({
      athletik_fw: '2', staerke: '1', mana: '5',
      [`${M}typ`]: 'talisman', [`${M}name`]: 'Geschoss', [`${M}fertigkeit`]: 'athletik',
      [`${M}kosten`]: '2', [`${M}kosten_ressource`]: 'ma', [`${M}kosten_abziehen`]: '0',
    });
    await klick(b, `${M}talisman-wuerfeln`);
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toHaveLength(1);
    expect(b.werte.mana).toBe('5');
    expect(b.log.startRoll[0]).not.toContain('{{kosten=');
  });

  test('C4: Artefakt-benutzen auf einer Spiegelzeile mit fremder Quelle (keine magische Zeile) tut nichts', async () => {
    const b = await start({
      'repeating_waffen_-Nw9_name': 'Schwert', 'repeating_waffen_-Nw9_verwendungen': '2',
      'repeating_favmagisch_-NF1_quelle': 'repeating_waffen:-Nw9', 'repeating_favmagisch_-NF1_name': 'Schwert',
    });
    await klick(b, 'repeating_favmagisch_-NF1_artefakt-benutzen');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte['repeating_waffen_-Nw9_verwendungen']).toBe('2');
    expect(b.log.startRoll).toEqual([]);
  });

  test('C8: Heldenchronik wird beim Öffnen des Bogens aus ep_gesamt neu berechnet', async () => {
    const b = await start({ ep_gesamt: '150', heldenchronik: 'geruecht' });
    await oeffnen(b);
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.heldenchronik).toBe('saga');
  });
});

describe('Buff-Kurzanzeige (V5)', () => {
  test('buff_wert/-art/-text aktualisieren buff_anzeige (Zeile und Kulturmerkmal)', async () => {
    const G = 'repeating_gaben_-NgAb1_';
    const b = bogenLaden({ attrs: { [`${G}name`]: 'X', [`${G}buff_art`]: 'wuerfel', [`${G}buff_wert`]: '0', kulturmerkmal_buff_art: 'wuerfel' } });
    await new Promise((r) => setTimeout(r, 10));
    await aendern(b, `${G}buff_wert`, '1');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte[`${G}buff_anzeige`]).toBe('+1 Würfel');
    await aendern(b, `${G}buff_art`, 'schaden');
    expect(b.werte[`${G}buff_anzeige`]).toBe('+1 Schaden');
    await aendern(b, `${G}buff_art`, 'sonstiges');
    await aendern(b, `${G}buff_text`, 'Doppelt');
    expect(b.werte[`${G}buff_anzeige`]).toBe('Doppelt');
    await aendern(b, 'kulturmerkmal_buff_wert', '2');
    expect(b.werte.kulturmerkmal_buff_anzeige).toBe('+2 Würfel');
  });
});

describe('Fix-Runde 1 (Task 14)', () => {
  const B1 = 'repeating_talentbaeume_-MbQ1xAbC_';
  const start = async (attrs) => {
    const b = bogenLaden({ attrs });
    await new Promise((r) => setTimeout(r, 10));
    return b;
  };

  test("C5: Boni-Talent mit 2 RP: kosten_abziehen '0' -> keine RP-Auswahl, '1' -> RP-Auswahl", async () => {
    const baum = (abziehen) => ({
      athletik_fw: '2', staerke: '1', [`${B1}name`]: 'Kraft', [`${B1}freigeschaltet`]: '1',
      [`${B1}g1_t1_typ`]: 'boni', [`${B1}g1_t1_erlernt`]: '1', [`${B1}g1_t1_name`]: 'Rausch',
      [`${B1}g1_t1_buff_art`]: 'wuerfel', [`${B1}g1_t1_buff_wert`]: '1', [`${B1}g1_t1_fertigkeiten`]: 'athletik',
      [`${B1}g1_t1_kosten`]: '2', [`${B1}g1_t1_kosten_ressource`]: 'rp', [`${B1}g1_t1_kosten_abziehen`]: abziehen,
    });
    const aus = await start(baum('0'));
    await klick(aus, 'fertigkeit-athletik-panel');
    expect(aus.log.fehler).toEqual([]);
    expect(Number(aus.werte.panel_offen)).toBe(1);
    expect(Number(aus.werte.panel_mods_anzahl)).toBe(1);
    expect(Number(aus.werte.panel_rp_noetig)).toBe(0);
    const an = await start(baum('1'));
    await klick(an, 'fertigkeit-athletik-panel');
    expect(Number(an.werte.panel_rp_noetig)).toBe(1);
  });

  test('V5: Öffnen setzt buff_anzeige für vorhandene Zeilen (Magisch, Talent-Slot, Kulturmerkmal); zweites Öffnen schreibt nichts', async () => {
    const M = 'repeating_magisch_-NmBu1_';
    const G = 'repeating_gaben_-NgBu1_';
    const b = await start({
      [`${M}typ`]: 'relikt', [`${M}buff_art`]: 'schaden', [`${M}buff_wert`]: '1',
      [`${B1}g3_t1_typ`]: 'passiv', [`${B1}g3_t1_buff_art`]: 'wuerfel', [`${B1}g3_t1_buff_wert`]: '2',
      [`${G}buff_art`]: 'sonstiges', [`${G}buff_text`]: 'Doppelt',
      kulturmerkmal_buff_art: 'erfolg', kulturmerkmal_buff_wert: '1',
      [`${B1}g1_t1_typ`]: 'text',
    });
    await oeffnen(b);
    expect(b.log.fehler).toEqual([]);
    expect(b.werte[`${M}buff_anzeige`]).toBe('+1 Schaden');
    expect(b.werte[`${B1}g3_t1_buff_anzeige`]).toBe('+2 Würfel');
    expect(b.werte[`${G}buff_anzeige`]).toBe('Doppelt');
    expect(b.werte.kulturmerkmal_buff_anzeige).toBe('+1 Erfolg');
    // Slots ohne Buff-Daten bekommen kein Geisterattribut
    expect(`${B1}g1_t1_buff_anzeige` in b.werte).toBe(false);
    b.log.setAttrs.length = 0;
    await oeffnen(b);
    expect(b.log.fehler).toEqual([]);
    const geschrieben = b.log.setAttrs.flatMap((o) => Object.keys(o)).filter((n) => n.endsWith('buff_anzeige'));
    expect(geschrieben).toEqual([]);
  });
});

describe('Finale Fix-Runde', () => {
  const B1 = 'repeating_talentbaeume_-MbQ1xAbC_';
  const PM = 'repeating_panelmods';
  const start = async (attrs, wuerfel) => {
    const b = bogenLaden({ attrs, wuerfel });
    await new Promise((r) => setTimeout(r, 10));
    return b;
  };
  const modIds = (b) => zeilen(b, PM);

  // Ruling R12: negative Erfolg-Mods gelten immer, auch im Panel (angehakter Buff und freies Feld)
  test('Panel: angehakter -1-Erfolg-Buff reduziert die Erfolge (gelungen bzw. misslungen)', async () => {
    const baum = {
      athletik_fw: '2', staerke: '1', [`${B1}freigeschaltet`]: '1',
      [`${B1}g3_t1_typ`]: 'passiv', [`${B1}g3_t1_erlernt`]: '1', [`${B1}g3_t1_name`]: 'Zögern',
      [`${B1}g3_t1_buff_art`]: 'erfolg', [`${B1}g3_t1_buff_wert`]: '-1', [`${B1}g3_t1_fertigkeiten`]: 'athletik',
    };
    const b = await start(baum, [6, 6, 2]);
    await klick(b, 'fertigkeit-athletik-panel');
    const [id] = modIds(b);
    expect(b.werte[`${PM}_${id}_anzeige`]).toBe('-1 Erfolg');
    await aendern(b, `${PM}_${id}_aktiv`, '1');
    await klick(b, 'panel-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll[0]).toContain('{{mods=Zögern -1 Erfolg}}');
    expect(b.log.finishRoll[0].computed).toMatchObject({ erfolge: 1, erfolg: 1, fehlschlag: 0 });

    const c = await start(baum, [6, 2, 2]);
    await klick(c, 'fertigkeit-athletik-panel');
    await aendern(c, `${PM}_${modIds(c)[0]}_aktiv`, '1');
    await klick(c, 'panel-wuerfeln');
    expect(c.log.fehler).toEqual([]);
    expect(c.log.finishRoll[0].computed).toMatchObject({ erfolge: 0, erfolg: 0, fehlschlag: 1 });
  });

  test('Panel: freies Feld Bonus-Erfolge -1 gilt auch bei misslungener Probe; +2 und -1 nicht erst summiert', async () => {
    const b = await start({ athletik_fw: '2', staerke: '1' }, [6, 6, 2]);
    await klick(b, 'fertigkeit-athletik-panel');
    b.werte.panel_extra_erfolge = '-1';
    await klick(b, 'panel-wuerfeln');
    expect(b.log.finishRoll[0].computed).toMatchObject({ erfolge: 1, erfolg: 1 });
    // gewürfelt 1 < SG 2: angehakter +2-Buff zählt nicht, Feld -1 schon -> 0
    const baum = {
      athletik_fw: '2', staerke: '1', [`${B1}freigeschaltet`]: '1',
      [`${B1}g3_t1_typ`]: 'passiv', [`${B1}g3_t1_erlernt`]: '1', [`${B1}g3_t1_name`]: 'Wucht',
      [`${B1}g3_t1_buff_art`]: 'erfolg', [`${B1}g3_t1_buff_wert`]: '2', [`${B1}g3_t1_fertigkeiten`]: 'athletik',
    };
    const c = await start(baum, [6, 2, 2]);
    await klick(c, 'fertigkeit-athletik-panel');
    await aendern(c, `${PM}_${modIds(c)[0]}_aktiv`, '1');
    c.werte.panel_sg = '2';
    c.werte.panel_extra_erfolge = '-1';
    await klick(c, 'panel-wuerfeln');
    expect(c.log.fehler).toEqual([]);
    expect(c.log.finishRoll[0].computed).toMatchObject({ erfolge: 0, fehlschlag: 1 });
  });

  // MINOR 8: Rast über den K-Scaffold-Proxy (stille Schreibvorgänge, kein zusätzliches getAttrs)
  test('Rast: füllt gedeckelt auf, schreibt still über den Proxy, Meldung im Chat', async () => {
    const b = await start({
      character_name: 'Ada', rast_wert: '3', stamina: '38', stamina_max: '40', fokus: '1', fokus_max: '10',
      lebenspunkte: '12', lebenspunkte_max: '10', mana: '', mana_max: '5', mystik: '2', mystik_max: '',
    });
    b.log.setAttrs.length = 0;
    b.log.setAttrsOptionen.length = 0;
    await klick(b, 'rast');
    expect(b.log.fehler).toEqual([]);
    expect(Number(b.werte.stamina)).toBe(40);
    expect(Number(b.werte.fokus)).toBe(4);
    expect(Number(b.werte.lebenspunkte)).toBe(12);
    // Leere Zahlenfelder lesen den HTML-Standardwert (Feedback 2: MA/MY 5): mana '' = 5 = Maximum -> bleibt 5;
    // mystik_max '' = 5 -> mystik 2 + 3 = 5.
    expect(Number(b.werte.mana)).toBe(5);
    expect(Number(b.werte.mystik)).toBe(5);
    expect(b.log.setAttrs.length).toBeGreaterThan(0);
    for (const o of b.log.setAttrsOptionen) expect(o.silent).toBe(true);
    expect(b.log.startRoll).toEqual(['&{template:cva} {{name=Ada rastet}} {{info=+3 auf ST, FO, LP, MA, MY}}']);
    expect(b.log.finishRoll).toHaveLength(1);
  });

  // MINOR 12: Talent-Slots nur aus regeln.talentSlots() (Grad 5 hat nur t1, t2)
  test('nicht existierender Talent-Slot g5_t3 ist nicht würfelbar und liefert keinen Chat-Text', async () => {
    const b = await start({});
    const attrs = {
      [`${B1}g5_t3_typ`]: 'zauber', [`${B1}g5_t3_erlernt`]: '1', [`${B1}g5_t3_name`]: 'Geist', [`${B1}g5_t3_fertigkeit`]: 'athletik',
      [`${B1}g5_t4_typ`]: 'text', [`${B1}g5_t4_erlernt`]: '1',
      [`${B1}g5_t2_typ`]: 'zauber', [`${B1}g5_t2_erlernt`]: '1', [`${B1}g5_t2_fertigkeit`]: 'athletik',
    };
    b.ctx.__attrs = attrs;
    const laden = (slot) => vm.runInContext(`wurfDatenLaden('repeating_talentbaeume:-MbQ1xAbC:${slot}', __attrs)`, b.ctx);
    expect(laden('g5_t3').nichtWuerfelbar).toBe(true);
    expect(laden('g5_t4').nichtWuerfelbar).toBe(true);
    expect(laden('g5_t2').nichtWuerfelbar).toBeUndefined();
    expect(vm.runInContext("textDatenLaden('repeating_talentbaeume:-MbQ1xAbC:g5_t4', __attrs)", b.ctx)).toBeNull();
  });
});

// Feedback 3 / Jannick: Buff-Zahnrad und Fertigkeiten-Picker bei Gaben und Kulturmerkmal.
describe('Gaben und Kulturmerkmal: Buff-Zahnrad und Picker (Feedback 3)', () => {
  const start = async (attrs) => {
    const b = bogenLaden({ attrs });
    await new Promise((r) => setTimeout(r, 10));
    return b;
  };

  test('Picker einer Gabe (gemischtgeschriebene Row-ID): öffnet vorangehakt, übernimmt Liste und Anzeige', async () => {
    const G = 'repeating_gaben_-MgAbC1xYz_';
    const b = await start({ [`${G}name`]: 'Kraftprotz', [`${G}typ`]: 'passiv', [`${G}fertigkeiten`]: 'athletik,musik' });
    await klick(b, `${G}picker-oeffnen`);
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.picker_ziel).toBe(`${G}fertigkeiten`);
    expect(Number(b.werte.picker_offen)).toBe(1);
    expect(Number(b.werte.picker_athletik)).toBe(1);
    expect(Number(b.werte.picker_musik)).toBe(1);
    expect(Number(b.werte.picker_raufen_ringen)).toBe(0);
    b.werte.picker_musik = '0';
    b.werte.picker_raufen_ringen = '1';
    await klick(b, 'picker-uebernehmen');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte[`${G}fertigkeiten`]).toBe('athletik,raufen_ringen');
    expect(b.werte[`${G}fertigkeiten_anzeige`]).toBe('Athletik, Raufen & Ringen');
    expect(Number(b.werte.picker_offen)).toBe(0);
  });

  test('Picker des Kulturmerkmals: öffnet vorangehakt', async () => {
    const b = await start({ kulturmerkmal_name: 'Seefahrer', kulturmerkmal_fertigkeiten: 'alle' });
    await klick(b, 'kulturmerkmal-picker-oeffnen');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.picker_ziel).toBe('kulturmerkmal_fertigkeiten');
    expect(Number(b.werte.picker_alle)).toBe(1);
  });

  test('Buff-Zahnrad (reine CSS-Checkbox) umschalten: kein Fehler, keine Nebenwirkung', async () => {
    const G = 'repeating_gaben_-MgAbC1xYz_';
    const b = await start({ [`${G}name`]: 'Kraftprotz', [`${G}buff_wert`]: '1', kulturmerkmal_name: 'K' });
    await aendern(b, `${G}buff_bearbeiten`, '1');
    await aendern(b, 'kulturmerkmal_buff_bearbeiten', '1');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte[`${G}buff_wert`]).toBe('1');
    expect(b.werte[`${G}buff_bearbeiten`]).toBe('1');
    expect(b.werte.kulturmerkmal_buff_bearbeiten).toBe('1');
  });
});

// Feedback 9 (Philipp, Jannick): GW wurden nach Attribut-Aenderung in Roll20 nicht neu berechnet. Ursache: Jeder GW hing
// per Cascade an den W-Feldern ALLER Eintraege; K-Scaffold arbeitet die Warteschlange rekursiv ab. Eine Attribut-Aenderung
// (9 GW) erzeugte so je nach Zeilenzahl > 3500 Stack-Frames -> "Maximum call stack size exceeded" im Sheetworker,
// nichts wurde gespeichert. Jetzt: Attribut-triggeredFuncs setzt GW und W direkt, GW-Cascade nur noch Initiative/Traglast.
describe('Attribut -> GW (Feedback 9)', () => {
  const ID = (p, i) => `-M${p}AbC${i}xY`;
  const grosserCharakter = (extra = {}) => {
    const attrs = { athletik_fw: '2', zaehigkeit_fw: '1', reflexe_fw: '1', wahrnehmung_fw: '1', ...extra };
    for (let i = 0; i < 10; i++) Object.assign(attrs, { [`repeating_waffen_${ID('w', i)}_name`]: `W${i}`, [`repeating_waffen_${ID('w', i)}_fertigkeit`]: 'athletik' });
    for (let i = 0; i < 5; i++) Object.assign(attrs, { [`repeating_magisch_${ID('m', i)}_name`]: `M${i}`, [`repeating_magisch_${ID('m', i)}_fertigkeit`]: 'wuchtwaffen' });
    for (let i = 0; i < 10; i++) Object.assign(attrs, { [`repeating_talentbaeume_${ID('t', i)}_name`]: `T${i}`, [`repeating_talentbaeume_${ID('t', i)}_g1_t1_fertigkeit`]: 'athletik' });
    for (let i = 0; i < 3; i++) Object.assign(attrs, { [`repeating_grundzauber_${ID('g', i)}_name`]: `G${i}`, [`repeating_grundzauber_${ID('g', i)}_fertigkeit`]: 'zaehigkeit' });
    Object.assign(attrs, { [`repeating_standardzauber_${ID('s', 0)}_name`]: 'S', [`repeating_standardzauber_${ID('s', 0)}_fertigkeit`]: 'athletik' });
    return attrs;
  };
  const start = async (attrs) => {
    const b = bogenLaden({ attrs });
    await new Promise((r) => setTimeout(r, 10));
    return b;
  };

  test('Stärke ändern (Roll20-Ereignis): alle 9 GW, Traglast und W aller betroffenen Einträge', async () => {
    const b = await start(grosserCharakter());
    await aendern(b, 'staerke', '4');
    expect(b.log.fehler).toEqual([]);
    for (const f of [/* 9 Staerke-Fertigkeiten */ 'athletik', 'einschuechtern', 'handwerk', 'raufen_ringen', 'reiten_fahren',
      'seefahrt_fischen', 'wuchtwaffen', 'wurfwaffen', 'zaehigkeit']) {
      const fw = Number(b.werte[`${f}_fw`]) || 0;
      expect(Number(b.werte[`${f}_gw`]), f).toBe(fw + 4);
    }
    expect(Number(b.werte.traglast)).toBe(6 + 5 + 4);
    expect(Number(b.werte[`repeating_waffen_${ID('w', 3)}_w`])).toBe(6);
    expect(Number(b.werte[`repeating_magisch_${ID('m', 1)}_w`])).toBe(5); // Wuchtwaffen: FW 1 (Standard) + 4
    expect(Number(b.werte[`repeating_talentbaeume_${ID('t', 9)}_g1_t1_w`])).toBe(6);
    expect(Number(b.werte[`repeating_grundzauber_${ID('g', 2)}_w`])).toBe(5);
    expect(Number(b.werte[`repeating_standardzauber_${ID('s', 0)}_w`])).toBe(6);
    // Geschick-Block bleibt unberuehrt (nie gespeichert -> HTML-Standardwert 2)
    expect(b.werte.reflexe_gw).toBe('2');
    expect(Object.keys(Object.assign({}, ...b.log.setAttrs))).not.toContain('reflexe_gw');
  });

  test('Geschick ändern: Initiative zieht nach', async () => {
    const b = await start(grosserCharakter());
    await aendern(b, 'geschick', '3');
    expect(Number(b.werte.reflexe_gw)).toBe(4);
    expect(Number(b.werte.initiative)).toBe(4 + Number(b.werte.wahrnehmung_gw));
  });

  test('Initiative-Modifikator ändern: Initiative = GW Reflexe + GW Wahrnehmung + Mod', async () => {
    const b = bogenLaden();
    await new Promise((r) => setTimeout(r, 10));
    await aendern(b, 'initiative_mod', '2');
    expect(Number(b.werte.initiative)).toBe(2 + 2 + 2);
  });

  test('Öffnen rechnet den Initiative-Modifikator mit ein', async () => {
    const b = bogenLaden({ attrs: { initiative_mod: '-1', initiative: '4' } });
    await new Promise((r) => setTimeout(r, 10));
    await oeffnen(b);
    expect(Number(b.werte.initiative)).toBe(2 + 2 - 1);
  });

  test('Aufruftiefe bleibt bei vielen Einträgen klein (Attribut und FW)', async () => {
    const b = await start(grosserCharakter());
    b.log.tiefe = 0;
    await aendern(b, 'staerke', '4');
    const tiefeAttribut = b.log.tiefe;
    b.log.tiefe = 0;
    await aendern(b, 'athletik_fw', '5');
    const tiefeFw = b.log.tiefe;
    expect(b.log.fehler).toEqual([]);
    expect(Number(b.werte[`repeating_waffen_${ID('w', 0)}_w`])).toBe(9);
    expect(tiefeAttribut, 'Attribut').toBeLessThan(300);
    expect(tiefeFw, 'FW').toBeLessThan(300);
  });

  test('FW ändern: GW, W aller Einträge mit der Fertigkeit und Leitfertigkeits-FW', async () => {
    const b = await start(grosserCharakter({ [`repeating_talentbaeume_${ID('t', 0)}_leitfertigkeit`]: 'athletik' }));
    await oeffnen(b); // Bogen ist offen, bevor der Spieler tippt (Opener gleicht GW/Traglast an)
    await aendern(b, 'athletik_fw', '3');
    // Staerke 1 (Standard)
    expect(Number(b.werte.athletik_gw)).toBe(4);
    expect(Number(b.werte.traglast)).toBe(4 + 2 + 4);
    expect(Number(b.werte[`repeating_waffen_${ID('w', 7)}_w`])).toBe(4);
    expect(Number(b.werte[`repeating_talentbaeume_${ID('t', 4)}_g1_t1_w`])).toBe(4);
    expect(Number(b.werte[`repeating_talentbaeume_${ID('t', 0)}_leitfertigkeit_fw`])).toBe(3);
    expect(Number(b.werte[`repeating_magisch_${ID('m', 0)}_w`])).toBe(2); // wuchtwaffen unveraendert (FW 1 + Staerke 1, Standard)
  });

  test('Öffnen berechnet veraltete GW, W, Initiative und Traglast neu (bestehende Charaktere)', async () => {
    const W = `repeating_waffen_${ID('w', 0)}_`;
    const b = await start({
      athletik_fw: '2', staerke: '3', athletik_gw: '1', zaehigkeit_gw: '1', traglast: '0',
      reflexe_fw: '1', geschick: '2', reflexe_gw: '1', initiative: '0',
      [`${W}name`]: 'Axt', [`${W}fertigkeit`]: 'athletik', [`${W}w`]: '1',
    });
    await oeffnen(b);
    expect(b.log.fehler).toEqual([]);
    expect(Number(b.werte.athletik_gw)).toBe(5);
    expect(Number(b.werte.zaehigkeit_gw)).toBe(4); // FW 1 (Standard) + Staerke 3
    expect(Number(b.werte.traglast)).toBe(5 + 4 + 4);
    expect(Number(b.werte.reflexe_gw)).toBe(3);
    expect(Number(b.werte.initiative)).toBe(3 + 2); // Wahrnehmung: FW 1 + Geist 1 (Standard)
    expect(Number(b.werte[`${W}w`])).toBe(5);
  });

  test('Öffnen schreibt nichts, wenn alle Werte stimmen (keine Geisterattribute)', async () => {
    const b = await start({});
    await oeffnen(b);
    const geschrieben = Object.assign({}, ...b.log.setAttrs);
    expect(Object.keys(geschrieben).filter((n) => /_gw$|^initiative$|^traglast$|_w$/.test(n))).toEqual([]);
  });
});

// ---- Feedback-Runde 1, Task 4: Regeln und Datenfelder ----
describe('Regeln und Datenfelder (Feedback 5, 7, 8, 12)', () => {
  const PM = 'repeating_panelmods';
  const WA = 'repeating_waffen_-MwPaRaDe_';
  const start = async (attrs, wuerfel) => {
    const b = bogenLaden({ attrs, wuerfel });
    await new Promise((r) => setTimeout(r, 10));
    return b;
  };
  const geschrieben = (b) => Object.assign({}, ...b.log.setAttrs);

  test('Kapitel folgt ep_gesamt (Name der Heldenchronik-Stufe)', async () => {
    const b = await start({ ep_gesamt: '25' });
    await aendern(b, 'ep_gesamt', '150');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.kapitel).toBe('Saga');
    await aendern(b, 'ep_gesamt', '20');
    expect(b.werte.kapitel).toBe('Gerücht');
  });

  test('Öffnen setzt Kapitel aus ep_gesamt (bestehender Freitext wird ersetzt); stimmt es, wird nichts geschrieben', async () => {
    const b = await start({ ep_gesamt: '75', heldenchronik: 'geruecht', kapitel: 'Kapitel 3' });
    await oeffnen(b);
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.heldenchronik).toBe('geschichte');
    expect(b.werte.kapitel).toBe('Geschichte');
    const neu = await start({});
    await oeffnen(neu);
    expect(Object.keys(geschrieben(neu)).filter((n) => /^(kapitel|heldenchronik)$/.test(n))).toEqual([]);
  });

  test('Öffnen rettet Kapitel-Freitext einmalig in die Notizen', async () => {
    const b = await start({ ep_gesamt: '75', kapitel: 'Kapitel 3', notizen: 'Hallo' });
    await oeffnen(b);
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.notizen).toBe('Hallo\nKapitel (alt): Kapitel 3');
    expect(b.werte.kapitel).toBe('Geschichte');
    await oeffnen(b);
    expect(b.werte.notizen).toBe('Hallo\nKapitel (alt): Kapitel 3');
  });

  test('Rüstung: Krit/Notiz je Zone spiegeln in den Kopf', async () => {
    const b = await start({});
    await aendern(b, 'ruestung_arme_krit', 'Armschiene 5');
    await aendern(b, 'ruestung_kopf_notiz', 'Helm verbeult');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.kopf_arme_krit).toBe('Armschiene 5');
    expect(b.werte.kopf_kopf_notiz).toBe('Helm verbeult');
  });

  test('Migration: alte globale Krit/Notiz landen beim Öffnen im Torso (inkl. Kopf), alte Felder leer; zweites Öffnen schreibt nichts', async () => {
    const b = await start({ ruestung_krit: 'Brustplatte 6', ruestung_notiz: 'rostig' });
    await oeffnen(b);
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.ruestung_torso_krit).toBe('Brustplatte 6');
    expect(b.werte.ruestung_torso_notiz).toBe('rostig');
    expect(b.werte.kopf_torso_krit).toBe('Brustplatte 6');
    expect(b.werte.kopf_torso_notiz).toBe('rostig');
    expect(b.werte.ruestung_krit).toBe('');
    expect(b.werte.ruestung_notiz).toBe('');
    b.log.setAttrs.length = 0;
    await oeffnen(b);
    expect(Object.keys(geschrieben(b)).filter((n) => /ruestung|^kopf_/.test(n))).toEqual([]);
  });

  test('Migration: nichts zu migrieren -> keine Rüstungs-Attribute geschrieben (keine Geisterattribute)', async () => {
    const b = await start({ ruestung_torso_krit: 'neu' });
    await oeffnen(b);
    expect(Object.keys(geschrieben(b)).filter((n) => /ruestung|^kopf_/.test(n))).toEqual([]);
    expect(b.werte.ruestung_torso_krit).toBe('neu');
  });

  test('Panel: Waffe mit PA -1 auf Athletik -> Modifikator "Parade Schild" (nicht angehakt)', async () => {
    const b = await start({ [`${WA}name`]: 'Schild', [`${WA}pa`]: '-1', [`${WA}fertigkeit`]: 'athletik' });
    await klick(b, 'fertigkeit-athletik-panel');
    expect(b.log.fehler).toEqual([]);
    const ids = zeilen(b, PM);
    expect(ids).toHaveLength(1);
    const p = `${PM}_${ids[0]}_`;
    expect(b.werte[`${p}name`]).toBe('Parade Schild');
    expect(b.werte[`${p}anzeige`]).toBe('-1 Würfel');
    expect(b.werte[`${p}art`]).toBe('wuerfel');
    expect(Number(b.werte[`${p}wert`])).toBe(-1);
    expect(Number(b.werte[`${p}aktiv`])).toBe(0);
    expect(Number(b.werte.panel_mods_anzahl)).toBe(1);
  });

  test('Panel: Ausgezeichnet ab 3 -> drei Sechser sind ausgezeichnet; Öffnen setzt die Schwelle auf 4 zurück', async () => {
    const b = await start({ athletik_fw: '1', staerke: '2' }, [6, 6, 6]);
    await klick(b, 'fertigkeit-athletik-panel');
    expect(Number(b.werte.panel_ausgezeichnet_ab)).toBe(4);
    await aendern(b, 'panel_ausgezeichnet_ab', '3');
    await klick(b, 'panel-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.finishRoll[0].computed.ausgezeichnet).toBe(1);
    await klick(b, 'fertigkeit-athletik-panel');
    expect(Number(b.werte.panel_ausgezeichnet_ab)).toBe(4);
  });

  test('weißer Würfel: Schwelle immer 4 (drei Sechser nicht ausgezeichnet, auch wenn das Panel-Feld 3 zeigt)', async () => {
    const b = await start({ athletik_fw: '1', staerke: '2', panel_ausgezeichnet_ab: '3' }, [6, 6, 6]);
    await klick(b, 'fertigkeit-athletik-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.finishRoll[0].computed.ausgezeichnet).toBe(0);
    expect(b.log.finishRoll[0].computed.erfolg).toBe(1);
  });
});

describe('NSC-Würfe, Startwerte, Flüstern (NSC-Bogen Task 4)', () => {
  const NM = 'repeating_nscmerkmale_-Nm1_';
  const NA = 'repeating_nscangriffe_-Na1_';
  const B1 = 'repeating_talentbaeume_-MbQ1xAbC_';
  const start = async (attrs, wuerfel) => {
    const b = bogenLaden({ attrs, wuerfel });
    await new Promise((r) => setTimeout(r, 10));
    return b;
  };
  // Werte so lesen, wie ein Sheetworker sie ueber den K-Scaffold-attributes-Proxy sieht
  const proxyLesen = (b, namen) => new Promise((r) => {
    vm.runInContext('k', b.ctx).getAllAttrs({ callback: (a) => r(namen.map((n) => a[n])) });
  });

  test('Proxy: unberührtes wuerfel einer Merkmal-/Angriffszeile ist "" (nicht 0), eingetragene 0 bleibt 0', async () => {
    const b = await start({ [`${NM}name`]: 'Klettern', [`${NA}name`]: 'Biss', 'repeating_nscmerkmale_-Nm2_wuerfel': '0' });
    expect(await proxyLesen(b, [`${NM}wuerfel`, `${NA}wuerfel`, 'repeating_nscmerkmale_-Nm2_wuerfel'])).toEqual(['', '', 0]);
  });

  test('Stufe 3: [[3d6]], Name "Stufe 3", 5 zählt nie (keine Fertigkeit, keine Warnung)', async () => {
    const b = await start({ bogen_typ: 'nsc', nsc_stufe: '3' }, [5, 5, 5]);
    await klick(b, 'nsc-stufe-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toHaveLength(1);
    expect(b.log.startRoll[0]).toMatch(/^&\{template:cva\} \{\{name=Stufe 3\}\}/);
    expect(b.log.startRoll[0]).toContain('{{erfolge=[[3d6]]}}');
    expect(b.log.startRoll[0]).not.toContain('{{warnung');
    expect(b.log.finishRoll[0].computed).toMatchObject({ erfolge: 0, fehlschlag: 1 });
  });

  test('Stufe leer/0/negativ: Stufe-Wurf mit Stufe 1', async () => {
    for (const stufe of ['', '0', '-2']) {
      const b = await start({ bogen_typ: 'nsc', nsc_stufe: stufe }, [6]);
      await klick(b, 'nsc-stufe-wuerfeln');
      expect(b.log.startRoll[0], stufe).toContain('{{name=Stufe 1}}');
      expect(b.log.startRoll[0], stufe).toContain('{{erfolge=[[1d6]]}}');
    }
  });

  test('Merkmal: ohne wuerfel Startwert aus der Stufe (2 -> [[5d6]]), mit wuerfel 7 -> [[7d6]], leerer Name -> "Merkmal"', async () => {
    const b = await start({ bogen_typ: 'nsc', nsc_stufe: '2', [`${NM}name`]: 'Klettern' }, [6, 2, 2, 2, 2]);
    await klick(b, `${NM}merkmal-wuerfeln`);
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll[0]).toContain('{{name=Klettern}}');
    expect(b.log.startRoll[0]).toContain('{{erfolge=[[5d6]]}}');
    expect(b.log.startRoll[0]).not.toContain('{{warnung');
    const c = await start({ bogen_typ: 'nsc', nsc_stufe: '2', [`${NM}wuerfel`]: '7' });
    await klick(c, `${NM}merkmal-wuerfeln`);
    expect(c.log.startRoll[0]).toContain('{{name=Merkmal}}');
    expect(c.log.startRoll[0]).toContain('{{erfolge=[[7d6]]}}');
  });

  test('Angriff: ohne wuerfel bei Stufe 1 [[5d6]], GS 3 -> Schaden bei Gelingen, erprobt (4 Sechser ausgezeichnet)', async () => {
    const b = await start({
      bogen_typ: 'nsc', nsc_stufe: '1', [`${NA}name`]: 'Biss', [`${NA}gs`]: '3', [`${NA}beschreibung`]: 'Reißt Wunden',
    }, [6, 6, 6, 6, 1]);
    await klick(b, `${NA}angriff-wuerfeln`);
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll[0]).toContain('{{name=Biss}}');
    expect(b.log.startRoll[0]).toContain('{{erfolge=[[5d6]]}}');
    expect(b.log.startRoll[0]).toContain('{{schaden=[[0]]}}');
    expect(b.log.startRoll[0]).toContain('{{beschreibung=Reißt Wunden}}');
    const e = b.log.finishRoll[0].computed;
    expect(e.ausgezeichnet).toBe(1);
    expect(e.schaden).toBe(3 + e.erfolge);
  });

  test('nscStartwert: erstes Feld einer neuen Zeile setzt wuerfel (Merkmal Stufe 4 -> 7, Angriff Stufe 1 -> 5); gesetzte Werte bleiben', async () => {
    const b = await start({ bogen_typ: 'nsc', nsc_stufe: '4', [`${NM}name`]: '' });
    await aendern(b, `${NM}name`, 'Klettern');
    expect(b.log.fehler).toEqual([]);
    expect(Number(b.werte[`${NM}wuerfel`])).toBe(7);
    // Spaetere Stufenaenderung aendert den gesetzten Startwert nicht
    await aendern(b, 'nsc_stufe', '6');
    await aendern(b, `${NM}name`, 'Schwimmen');
    expect(Number(b.werte[`${NM}wuerfel`])).toBe(7);

    const c = await start({ bogen_typ: 'nsc', nsc_stufe: '4', [`${NM}wuerfel`]: '2' });
    await aendern(c, `${NM}name`, 'Klettern');
    expect(c.werte[`${NM}wuerfel`]).toBe('2');
    const z = await start({ bogen_typ: 'nsc', nsc_stufe: '4', [`${NM}wuerfel`]: '0' });
    await aendern(z, `${NM}name`, 'Klettern');
    expect(z.werte[`${NM}wuerfel`]).toBe('0');

    const d = await start({ bogen_typ: 'nsc', nsc_stufe: '1' });
    await aendern(d, `${NA}gs`, '2');
    expect(Number(d.werte[`${NA}wuerfel`])).toBe(5);
  });

  test('Panel auf Angriff: keine Modifikator-Kandidaten (trotz passendem Spieler-Talent), Vorschau = Startwert + Zusatzwürfel, Titel = Name', async () => {
    const b = await start({
      bogen_typ: 'nsc', nsc_stufe: '1', [`${NA}name`]: 'Biss', athletik_fw: '2', staerke: '1',
      [`${B1}freigeschaltet`]: '1', [`${B1}g3_t1_typ`]: 'passiv', [`${B1}g3_t1_erlernt`]: '1', [`${B1}g3_t1_name`]: 'Kraftakt',
      [`${B1}g3_t1_buff_art`]: 'wuerfel', [`${B1}g3_t1_buff_wert`]: '2', [`${B1}g3_t1_fertigkeiten`]: 'athletik',
    }, [6, 6, 2, 2, 2, 2, 2]);
    await klick(b, `${NA}angriff-panel`);
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toEqual([]);
    expect(Number(b.werte.panel_offen)).toBe(1);
    expect(Number(b.werte.panel_mods_anzahl)).toBe(0);
    expect(zeilen(b, 'repeating_panelmods')).toEqual([]);
    expect(b.werte.panel_titel).toBe('Biss');
    expect(Number(b.werte.panel_wuerfel_fest)).toBe(1);
    expect(Number(b.werte.panel_basis)).toBe(5);
    expect(Number(b.werte.panel_vorschau)).toBe(5);
    await aendern(b, 'panel_extra_wuerfel', '2');
    expect(Number(b.werte.panel_vorschau)).toBe(7);
    await klick(b, 'panel-wuerfeln');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll[0]).toContain('{{erfolge=[[7d6]]}}');
    expect(b.log.startRoll[0]).not.toContain('{{warnung');
    // Danach eine Spieler-Probe im Panel: wieder mit Fertigkeit, Mods, panel_wuerfel_fest 0
    await klick(b, 'fertigkeit-athletik-panel');
    expect(Number(b.werte.panel_wuerfel_fest)).toBe(0);
    expect(Number(b.werte.panel_mods_anzahl)).toBe(1);
    expect(b.werte.panel_titel).toBe('Athletik');
  });

  test('Panel auf Stufe: Titel "Stufe 2", Vorschau 2', async () => {
    const b = await start({ bogen_typ: 'nsc', nsc_stufe: '2' });
    await klick(b, 'nsc-stufe-panel');
    expect(b.log.fehler).toEqual([]);
    expect(b.werte.panel_titel).toBe('Stufe 2');
    expect(Number(b.werte.panel_vorschau)).toBe(2);
  });

  test('Flüstern: NSC-Modus mit Haken -> jeder Wurf und Hinweis beginnt mit "/w gm "', async () => {
    const nsc = {
      bogen_typ: 'nsc', nsc_fluestern: '1', nsc_stufe: '2', [`${NM}name`]: 'Klettern', [`${NA}name`]: 'Biss', [`${NA}gs`]: '1',
      [`${B1}g1_t1_typ`]: 'text', [`${B1}g1_t1_erlernt`]: '0', [`${B1}g1_t1_name`]: 'Drängen', volksmerkmal_name: 'Zäh',
    };
    const b = await start(nsc);
    await klick(b, 'nsc-stufe-wuerfeln');
    await klick(b, `${NM}merkmal-wuerfeln`);
    await klick(b, `${NA}angriff-wuerfeln`);
    await klick(b, `${NA}angriff-panel`);
    await klick(b, 'panel-wuerfeln');
    await klick(b, `${B1}g1-t1-panel`);
    await klick(b, 'volksmerkmal-text-senden');
    expect(b.log.fehler).toEqual([]);
    expect(b.log.startRoll).toHaveLength(6);
    for (const s of b.log.startRoll) expect(s.startsWith('/w gm &{template:cva} '), s).toBe(true);
    expect(b.log.startRoll[4]).toBe('/w gm &{template:cva} {{name=Drängen}} {{warnung=Nicht würfelbar}}');
  });

  test('Flüstern: Haken im Spieler-Modus wirkt nicht; NSC-Modus ohne Haken öffentlich', async () => {
    const b = await start({ bogen_typ: 'spieler', nsc_fluestern: '1', athletik_fw: '2', staerke: '1' });
    await klick(b, 'fertigkeit-athletik-wuerfeln');
    expect(b.log.startRoll[0].startsWith('&{template:cva} ')).toBe(true);
    const c = await start({ bogen_typ: 'nsc', nsc_stufe: '2' });
    await klick(c, 'nsc-stufe-wuerfeln');
    expect(c.log.startRoll[0].startsWith('&{template:cva} ')).toBe(true);
  });
});

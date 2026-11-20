// Rauchtest des echten Sheetworker-Skripts aus build/cva.html in einer vm mit Roll20-Attrappen.
// Faengt Fehler wie nicht existierende Roll20-Funktionen (z. B. getAttrsAsync) ab.
import { describe, test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const html = readFileSync(new URL('../build/cva.html', import.meta.url), 'utf8');
const skript = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];

const bogenLaden = ({ attrs = {}, wuerfel = [6, 5, 1] } = {}) => {
  const werte = { ...attrs };
  const handler = {};
  const log = { startRoll: [], finishRoll: [], setAttrs: [], fehler: [], reihenfolge: [], entfernt: [] };
  const roll20 = {
    _: require('underscore'),
    console: { log() {}, warn() {}, info() {}, error: (...a) => log.fehler.push(a.join(' ')) },
    setTimeout,
    on: (ereignis, fn) => { handler[ereignis] = fn; },
    getAttrs: (namen, cb) => {
      const r = {};
      for (const n of namen) if (n in werte) r[n] = werte[n];
      cb(r);
    },
    setAttrs: (obj, opt, cb) => {
      log.setAttrs.push(obj);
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
    generateRowID: () => '-Ntest',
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
  return { handler, log, werte, ctx };
};

// Roll20-Eventname fuer Knoepfe in Repeating Sections: clicked:repeating_<section>:<knopf>,
// triggerName des Events: clicked:repeating_<section>_<rowId>_<knopf> (so wertet K-Scaffold es aus).
const klick = async (bogen, name) => {
  const rep = name.match(/^(repeating_[^_]+)_([^_]+)_(.+)$/);
  const ereignis = rep ? `clicked:${rep[1]}:${rep[3]}` : `clicked:${name}`;
  const fn = bogen.handler[ereignis];
  expect(fn, `Handler ${ereignis}`).toBeTypeOf('function');
  fn({ triggerName: `clicked:${name}`, sourceAttribute: `clicked:${name}` });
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
  fn({ sourceAttribute: name, triggerName: name, sourceType: 'player', newValue: wert, previousValue: vorher });
  await new Promise((r) => setTimeout(r, 20));
};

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
    expect(b.log.finishRoll[0].computed).toEqual({
      erfolge: 2, fehlschlag: 0, erfolg: 1, ausgezeichnet: 0, kritfehlschlag: 0,
    });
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
    expect(b.werte.picker_musik).toBe(0);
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

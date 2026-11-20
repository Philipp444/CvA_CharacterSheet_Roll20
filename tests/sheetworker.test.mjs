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
  const log = { startRoll: [], finishRoll: [], setAttrs: [], fehler: [] };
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
      Object.assign(werte, obj);
      const c = typeof opt === 'function' ? opt : cb;
      if (c) c();
    },
    getSectionIDs: (_s, cb) => cb([]),
    generateRowID: () => '-Ntest',
    removeRepeatingRow() {},
    setSectionOrder() {},
    getTranslationByKey: () => '',
    getTranslationLanguage: () => 'de',
    startRoll: (text, cb) => {
      log.startRoll.push(text);
      const r = { rollId: 'r1', results: { erfolge: { dice: wuerfel, result: wuerfel.length } } };
      return cb ? (cb(r), undefined) : Promise.resolve(r);
    },
    finishRoll: (id, computed) => { log.finishRoll.push({ id, computed }); },
    $20: () => ({ addClass() { return this; }, removeClass() { return this; } }),
  };
  const ctx = vm.createContext(roll20);
  vm.runInContext(skript, ctx);
  return { handler, log, werte };
};

const klick = async (bogen, name) => {
  const fn = bogen.handler[`clicked:${name}`];
  expect(fn, `Handler clicked:${name}`).toBeTypeOf('function');
  fn({ triggerName: `clicked:${name}`, sourceAttribute: `clicked:${name}` });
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
});

import { describe, test, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const daten = require('../source/js/daten.cjs');
const regeln = require('../source/js/regeln.cjs');
const {
  zahl, gesamtwert, initiative, traglast, fuenfZaehlt, wuerfelAnzahl, modSumme,
  auswerten, schaden, rast, kostenAbziehen, heldenchronikStufe, buffGilt,
  fertigkeitenAnzeige, quelleParsen, templateText,
} = regeln;

describe('Spieldaten', () => {
  test('36 Fertigkeiten mit eindeutigen Keys', () => {
    expect(daten.FERTIGKEITEN.length).toBe(36);
    const keys = daten.FERTIGKEITEN.map((f) => f.key);
    expect(new Set(keys).size).toBe(36);
  });
  test('Reihenfolge und Attribute der Fertigkeiten', () => {
    const keys = daten.FERTIGKEITEN.map((f) => f.key);
    expect(keys.slice(0, 3)).toEqual(['athletik', 'einschuechtern', 'handwerk']);
    expect(keys[35]).toBe('willenskraft');
    expect(daten.FERTIGKEITEN.find((f) => f.key === 'reflexe').attribut).toBe('geschick');
    expect(daten.FERTIGKEITEN.find((f) => f.key === 'raufen_ringen').name).toBe('Raufen & Ringen');
    expect(daten.FERTIGKEITEN.find((f) => f.key === 'tierfuehrung').name).toBe('Tierführung');
  });
  test('Attribute, Ressourcen und Heldenchronik', () => {
    expect(daten.ATTRIBUTE.map((a) => a.key)).toEqual(['staerke', 'geschick', 'geist', 'seele']);
    expect(daten.RESSOURCEN).toEqual({ st: 'stamina', fo: 'fokus', lp: 'lebenspunkte', ma: 'mana', my: 'mystik' });
    expect(daten.HELDENCHRONIK.map((h) => h.ab)).toEqual([0, 70, 140, 210, 280, 350]);
  });
});

describe('Zahlenhelfer', () => {
  test('zahl behandelt leer und Text als 0', () => {
    expect(zahl('')).toBe(0);
    expect(zahl('abc')).toBe(0);
    expect(zahl('3')).toBe(3);
    expect(zahl(undefined)).toBe(0);
    expect(zahl(null)).toBe(0);
  });
  test('abgeleitete Werte', () => {
    expect(gesamtwert('', 2)).toBe(2);
    expect(gesamtwert('3', '')).toBe(3);
    expect(traglast(3, 4)).toBe(11);
    expect(traglast('', '')).toBe(4);
    expect(initiative(2, 5)).toBe(7);
    expect(initiative('', undefined)).toBe(0);
  });
  test('Initiative mit Modifikator (leer = 0, auch negativ)', () => {
    expect(initiative(3, 4)).toBe(7);
    expect(initiative(3, 4, 2)).toBe(9);
    expect(initiative(3, 4, -1)).toBe(6);
    expect(initiative(3, 4, '')).toBe(7);
  });
});

describe('fuenfZaehlt', () => {
  test('Checkbox-Werte', () => {
    for (const v of ['1', 1, 'on', true]) expect(fuenfZaehlt({ sterbewert: v })).toBe(true);
    for (const v of ['0', 0, '', undefined, false]) expect(fuenfZaehlt({ sterbewert: v })).toBe(false);
  });
  test('irgendeiner der drei Schalter genügt', () => {
    expect(fuenfZaehlt({ sterbewert: '0', ausbildung: '1', praegung: '0' })).toBe(true);
    expect(fuenfZaehlt({ praegung: 'on' })).toBe(true);
    expect(fuenfZaehlt({})).toBe(false);
    expect(fuenfZaehlt()).toBe(false);
  });
});

describe('Würfelpool und Modifikatoren', () => {
  test('wuerfelAnzahl mindestens 0', () => {
    expect(wuerfelAnzahl(2, [{ art: 'wuerfel', wert: -5 }])).toBe(0);
    expect(wuerfelAnzahl(3, [{ art: 'wuerfel', wert: '2' }, { art: 'erfolg', wert: 9 }])).toBe(5);
    expect(wuerfelAnzahl('', undefined)).toBe(0);
  });
  test('modSumme', () => {
    expect(modSumme([
      { art: 'wuerfel', wert: 2 }, { art: 'wuerfel', wert: '1' },
      { art: 'erfolg', wert: 1 }, { art: 'schaden', wert: '3' }, { art: 'sonstiges', wert: 7 },
    ])).toEqual({ wuerfel: 3, erfolg: 1, schaden: 3 });
    expect(modSumme()).toEqual({ wuerfel: 0, erfolg: 0, schaden: 0 });
  });
});

describe('auswerten', () => {
  test('6er zählen', () => {
    const e = auswerten({ wuerfel: [6, 6, 3, 2], fuenfZaehlt: false });
    expect(e).toMatchObject({ gewuerfelteErfolge: 2, gelungen: true, stufe: 'erfolg', ausgezeichnet: false, kritFehlschlag: false });
  });
  test('5er zählen nur mit Schalter', () => {
    expect(auswerten({ wuerfel: [5, 5, 6, 2], fuenfZaehlt: true }).gewuerfelteErfolge).toBe(3);
    expect(auswerten({ wuerfel: [5, 5, 6, 2], fuenfZaehlt: false }).gewuerfelteErfolge).toBe(1);
  });
  test('Ausgezeichneter Erfolg und Erprobt', () => {
    expect(auswerten({ wuerfel: [6, 6, 6, 6, 2], fuenfZaehlt: false }).ausgezeichnet).toBe(true);
    const e = auswerten({ wuerfel: [6, 6, 6, 6, 2], fuenfZaehlt: false, erprobt: false });
    expect(e.ausgezeichnet).toBe(false);
    expect(e.gewuerfelteErfolge).toBe(4);
  });
  test('Bonus zählt nicht für Ausgezeichnet', () => {
    const e = auswerten({ wuerfel: [6, 6, 6, 2], fuenfZaehlt: false, bonusErfolge: 1 });
    expect(e.gesamtErfolge).toBe(4);
    expect(e.ausgezeichnet).toBe(false);
  });
  test('Bonus nur bei Gelingen', () => {
    const e = auswerten({ wuerfel: [2, 3], fuenfZaehlt: false, bonusErfolge: 2 });
    expect(e.gesamtErfolge).toBe(0);
    expect(e.gelungen).toBe(false);
  });
  test('Bonus wird bei gewürfeltem Gelingen addiert', () => {
    const e = auswerten({ wuerfel: [6, 2], fuenfZaehlt: false, bonusErfolge: 2 });
    expect(e.gesamtErfolge).toBe(3);
  });
  // Ruling R12: negative Erfolg-Mods gelten immer (Gesamt min 0, Gelingen auf dem reduzierten Gesamt),
  // positive nur, wenn die gewürfelten Erfolge den SG schon erreichen. Ausgezeichnet nur aus gewürfelten (R13).
  test('R12: negativer Bonus reduziert, Probe bleibt gelungen', () => {
    const e = auswerten({ wuerfel: [6, 6, 2], sg: 1, bonusErfolge: -1 });
    expect(e).toMatchObject({ gesamtErfolge: 1, gelungen: true, stufe: 'erfolg' });
  });
  test('R12: negativer Bonus lässt die Probe misslingen (Gesamt min 0)', () => {
    const e = auswerten({ wuerfel: [6, 2], sg: 1, bonusErfolge: -1 });
    expect(e).toMatchObject({ gesamtErfolge: 0, gelungen: false, stufe: 'fehlschlag' });
    expect(auswerten({ wuerfel: [6, 2], bonusErfolge: -3 }).gesamtErfolge).toBe(0);
    expect(auswerten({ wuerfel: [2, 3], bonusErfolge: -1 }).gesamtErfolge).toBe(0);
  });
  test('R12/R13: Ausgezeichnet bleibt trotz negativem Bonus', () => {
    const e = auswerten({ wuerfel: [6, 6, 6, 6], bonusErfolge: -2 });
    expect(e).toMatchObject({ ausgezeichnet: true, gesamtErfolge: 2, gelungen: true });
  });
  test('R12: gemischte Mods (Liste) werden je Vorzeichen behandelt', () => {
    // gewürfelt 2 >= SG 1: +1 und -1 heben sich auf
    expect(auswerten({ wuerfel: [6, 6, 2], bonusErfolge: [1, -1] }).gesamtErfolge).toBe(2);
    // gewürfelt 2 >= SG 2: +2 und -1 -> 3
    expect(auswerten({ wuerfel: [6, 6, 2], sg: 2, bonusErfolge: [2, -1] })).toMatchObject({ gesamtErfolge: 3, gelungen: true });
    // gewürfelt 1 < SG 2: +2 zählt nicht, -1 schon -> 0, misslungen (nicht erst summieren: +1 würde auch nicht zählen)
    expect(auswerten({ wuerfel: [6, 2, 2], sg: 2, bonusErfolge: [2, -1] })).toMatchObject({ gesamtErfolge: 0, gelungen: false });
    // Strings/leer wie zahl()
    expect(auswerten({ wuerfel: [6, 6], bonusErfolge: ['1', '', '-1', 'x'] }).gesamtErfolge).toBe(2);
    expect(auswerten({ wuerfel: [6, 6], bonusErfolge: [] }).gesamtErfolge).toBe(2);
  });
  test('SG', () => {
    const e = auswerten({ wuerfel: [6, 2], fuenfZaehlt: false, sg: 2 });
    expect(e.gelungen).toBe(false);
    expect(e.stufe).toBe('fehlschlag');
  });
  test('SG unter 1 zählt als 1', () => {
    expect(auswerten({ wuerfel: [2], fuenfZaehlt: false, sg: 0 }).gelungen).toBe(false);
    expect(auswerten({ wuerfel: [6], fuenfZaehlt: false, sg: '' }).gelungen).toBe(true);
  });
  test('Kritischer Fehlschlag bei mindestens der Hälfte Einsen', () => {
    const krit = (w) => auswerten({ wuerfel: w, fuenfZaehlt: false }).kritFehlschlag;
    expect(krit([1, 2])).toBe(true);
    expect(krit([1, 2, 3])).toBe(false);
    expect(krit([1, 1, 3])).toBe(true);
    expect(krit([1])).toBe(true);
  });
  test('Einsen werden gezählt', () => {
    expect(auswerten({ wuerfel: [1, 1, 4], fuenfZaehlt: false }).einsen).toBe(2);
  });
  test('Doppelfall Ausgezeichnet und Krit', () => {
    const e = auswerten({ wuerfel: [6, 6, 6, 6, 1, 1, 1, 1], fuenfZaehlt: false });
    expect(e.ausgezeichnet).toBe(true);
    expect(e.kritFehlschlag).toBe(true);
  });
  test('leerer Pool', () => {
    const e = auswerten({ wuerfel: [], fuenfZaehlt: false });
    expect(e).toMatchObject({ gewuerfelteErfolge: 0, gelungen: false, kritFehlschlag: false, stufe: 'fehlschlag' });
  });
});

describe('schaden', () => {
  const ok = auswerten({ wuerfel: [6, 6, 2], fuenfZaehlt: false });
  test('GS plus Erfolge plus Bonus', () => {
    expect(schaden(3, ok, 2)).toBe(7);
    expect(schaden('3', ok, '')).toBe(5);
  });
  test('null bei leerem GS oder Misserfolg', () => {
    expect(schaden('', ok, 0)).toBeNull();
    expect(schaden(undefined, ok, 0)).toBeNull();
    expect(schaden(3, auswerten({ wuerfel: [2], fuenfZaehlt: false }), 0)).toBeNull();
  });
});

describe('rast', () => {
  test('erhöht bis Maximum', () => {
    expect(rast({ st: { aktuell: 38, max: 40 } }, 3).st).toBe(40);
    expect(rast({ st: { aktuell: 10, max: 40 } }, 3).st).toBe(13);
  });
  test('über Maximum bleibt unverändert', () => {
    expect(rast({ st: { aktuell: 45, max: 40 } }, 3).st).toBe(45);
  });
  test('leeres Maximum zählt als 0', () => {
    expect(rast({ st: { aktuell: 5, max: '' } }, 3).st).toBe(5);
    expect(rast({ st: { aktuell: '', max: '' } }, 3).st).toBe(0);
  });
  test('liefert alle fünf Ressourcen', () => {
    const r = rast({ st: { aktuell: 1, max: 5 }, fo: { aktuell: 1, max: 5 }, lp: { aktuell: 1, max: 5 }, ma: { aktuell: 1, max: 5 }, my: { aktuell: 1, max: 5 } }, '3');
    expect(r).toEqual({ st: 4, fo: 4, lp: 4, ma: 4, my: 4 });
  });
});

describe('kostenAbziehen', () => {
  test('reicht nicht', () => {
    expect(kostenAbziehen(2, 3)).toEqual({ neu: 0, reicht: false });
  });
  test('reicht', () => {
    expect(kostenAbziehen(5, 3)).toEqual({ neu: 2, reicht: true });
    expect(kostenAbziehen('5', '')).toEqual({ neu: 5, reicht: true });
  });
});

describe('heldenchronikStufe', () => {
  test('Schwellen', () => {
    expect(heldenchronikStufe(0)).toBe('geruecht');
    expect(heldenchronikStufe(69)).toBe('geruecht');
    expect(heldenchronikStufe(70)).toBe('geschichte');
    expect(heldenchronikStufe(140)).toBe('saga');
    expect(heldenchronikStufe(350)).toBe('mythos');
    expect(heldenchronikStufe(9999)).toBe('mythos');
  });
  test('negativ und leer', () => {
    expect(heldenchronikStufe(-5)).toBe('geruecht');
    expect(heldenchronikStufe('')).toBe('geruecht');
  });
});

describe('Buffs und Anzeige', () => {
  test('buffGilt', () => {
    expect(buffGilt('athletik,zaehigkeit', 'zaehigkeit')).toBe(true);
    expect(buffGilt('athletik, zaehigkeit', 'zaehigkeit')).toBe(true);
    expect(buffGilt('athletik', 'zaehigkeit')).toBe(false);
    expect(buffGilt('alle', 'musik')).toBe(true);
    expect(buffGilt('', 'musik')).toBe(false);
    expect(buffGilt(undefined, 'musik')).toBe(false);
  });
  test('fertigkeitenAnzeige', () => {
    expect(fertigkeitenAnzeige('alle')).toBe('alle Fertigkeiten');
    expect(fertigkeitenAnzeige('')).toBe('');
    expect(fertigkeitenAnzeige('zaehigkeit,athletik')).toBe('Athletik, Zähigkeit');
    expect(fertigkeitenAnzeige('athletik,unbekannt')).toBe('Athletik');
    expect(fertigkeitenAnzeige('raufen_ringen')).toBe('Raufen & Ringen');
  });
});

describe('quelleParsen', () => {
  test('Fertigkeit', () => {
    expect(quelleParsen('fertigkeit:athletik')).toEqual({ art: 'fertigkeit', key: 'athletik' });
  });
  test('Repeating', () => {
    expect(quelleParsen('repeating_waffen:-Nabc')).toEqual({ art: 'repeating', section: 'repeating_waffen', rowId: '-Nabc' });
  });
  test('Talent', () => {
    expect(quelleParsen('repeating_talentbaeume:-Nx:g3_t2')).toEqual({ art: 'talent', section: 'repeating_talentbaeume', rowId: '-Nx', slot: 'g3_t2' });
  });
  test('feste Einträge', () => {
    expect(quelleParsen('kulturmerkmal')).toEqual({ art: 'fest', key: 'kulturmerkmal' });
    expect(quelleParsen('volksmerkmal')).toEqual({ art: 'fest', key: 'volksmerkmal' });
  });
  test('Unbekanntes ergibt null', () => {
    expect(quelleParsen('')).toBeNull();
    expect(quelleParsen(undefined)).toBeNull();
    expect(quelleParsen('quatsch')).toBeNull();
    expect(quelleParsen('fertigkeit:')).toBeNull();
    expect(quelleParsen('repeating_waffen:')).toBeNull();
  });
});

describe('templateText', () => {
  test('entschärft Roll20-Sonderzeichen', () => {
    const t = templateText('a }} b ]] c');
    expect(t).not.toContain('}}');
    expect(t).not.toContain(']]');
    expect(t).toBe('a } } b &#93;&#93; c');
  });
  test('Zeilenumbrüche', () => {
    expect(templateText('a\nb\r\nc')).toBe('a%NEWLINE%b%NEWLINE%c');
  });
  test('null und undefined ergeben leeren Text', () => {
    expect(templateText(null)).toBe('');
    expect(templateText(undefined)).toBe('');
  });
  test('Mehrfache Klammern', () => {
    expect(templateText('}}}')).not.toContain('}}');
    expect(templateText(']]]')).not.toContain(']]');
  });
  test('Roll20-Makrosyntax im Nutzertext wird neutralisiert', () => {
    const t = templateText('[[1d20]] @{selected|x} %{a|b} &{template:x} ?{q|1} 50%');
    for (const roh of ['[[', '@{', '%{', '&{', '?{']) expect(t).not.toContain(roh);
    expect(t).not.toMatch(/[\[\]@]/);
    expect(t).toContain('&#91;&#91;1d20&#93;&#93;');
    expect(t).toContain('&#64;');
    expect(t).toContain('&#37;');
  });
});

describe('fertigkeitWerte', () => {
  const { fertigkeitWerte } = regeln;
  test('Athletik FW 2 + Stärke 1 ergibt GW 3', () => {
    const r = fertigkeitWerte('athletik', { athletik_fw: '2', staerke: '1' });
    expect(r).toEqual({ gw: 3, fuenfZaehlt: false, name: 'Athletik' });
  });
  test('Prägung/Ausbildung aktivieren die 5', () => {
    expect(fertigkeitWerte('athletik', { athletik_praegung: '1' }).fuenfZaehlt).toBe(true);
    expect(fertigkeitWerte('athletik', { athletik_ausbildung: 'on' }).fuenfZaehlt).toBe(true);
    expect(fertigkeitWerte('athletik', { athletik_sterbewert: '0' }).fuenfZaehlt).toBe(false);
  });
  test('leere Felder ergeben GW 0, nie NaN', () => {
    expect(fertigkeitWerte('charme', {}).gw).toBe(0);
    expect(fertigkeitWerte('charme', { charme_fw: '', seele: '' }).gw).toBe(0);
  });
  test('nutzt das Attribut der Fertigkeit', () => {
    expect(fertigkeitWerte('charme', { charme_fw: 1, seele: 2, staerke: 9 }).gw).toBe(3);
  });
  test('unbekannter Key ergibt null', () => {
    expect(fertigkeitWerte('gibtsnicht', {})).toBeNull();
  });
});

describe('quelleAusKnopf', () => {
  const { quelleAusKnopf } = regeln;
  test('alle 36 Fertigkeiten Round-Trip (wuerfeln und panel)', () => {
    expect(daten.FERTIGKEITEN).toHaveLength(36);
    for (const f of daten.FERTIGKEITEN) {
      const basis = `act_fertigkeit-${f.key.replace(/_/g, '-')}`;
      expect(quelleAusKnopf(`${basis}-wuerfeln`)).toBe(`fertigkeit:${f.key}`);
      expect(quelleAusKnopf(`${basis}-panel`)).toBe(`fertigkeit:${f.key}`);
    }
  });
  test('akzeptiert Trigger-/Event-Objekte', () => {
    expect(quelleAusKnopf({ trigger: { name: 'act_fertigkeit-athletik-wuerfeln' } })).toBe('fertigkeit:athletik');
    expect(quelleAusKnopf({ name: 'fertigkeit-athletik-panel' })).toBe('fertigkeit:athletik');
  });
  test('unbekannte Namen ergeben null', () => {
    for (const n of ['act_fertigkeit-gibtsnicht-wuerfeln', 'act_rast', '', undefined, null, {}]) {
      expect(quelleAusKnopf(n)).toBeNull();
    }
  });
});

describe('wurfTemplate', () => {
  const { wurfTemplate } = regeln;
  const basis = { name: 'Schlag', fertigkeitKey: 'athletik', fertigkeitName: 'Athletik', gs: null,
    kosten: { wert: 0, ressource: 'st', abziehen: true }, beschreibung: '' };
  test('Grundaufbau mit Würfelwurf und Flags', () => {
    const s = wurfTemplate(basis, { sg: 1 }, 3);
    expect(s).toContain('&{template:cva}');
    expect(s).toContain('{{erfolge=[[3d6]]}}');
    for (const f of ['fehlschlag', 'erfolg', 'ausgezeichnet', 'kritfehlschlag']) expect(s).toContain(`{{${f}=[[0]]}}`);
    expect(s).not.toContain('{{schaden');
    expect(s).not.toContain('{{sg=');
    expect(s).not.toContain('{{warnung');
  });
  test('Sonderzeichen im Namen erzeugen kein rohes }}', () => {
    const s = wurfTemplate({ ...basis, name: 'A}}B' }, {}, 2);
    const name = s.match(/\{\{name=(.*?)\}\} \{\{/)[1];
    expect(name).not.toContain('}}');
    expect(name).toContain('A');
    expect(wurfTemplate({ ...basis, name: 'X}' }, {}, 2)).not.toContain('}}}');
  });
  test('alle Nutzertexte werden bereinigt', () => {
    const s = wurfTemplate({ ...basis, fertigkeitName: 'F]]x', beschreibung: 'a\nb }} c' },
      { mods: [{ art: 'wuerfel', wert: 1, name: 'M}}' }] }, 1);
    expect(s).not.toMatch(/\]\]x/);
    expect(s).toContain('%NEWLINE%');
    expect(s).toContain('{{mods=');
  });
  test('Anzahl 0 und fehlende Fertigkeit', () => {
    const s0 = wurfTemplate(basis, {}, 0);
    expect(s0).toContain('{{erfolge=[[0]]}}');
    expect(s0).toContain('{{warnung=Keine Würfel}}');
    const sk = wurfTemplate({ ...basis, fertigkeitKey: '', fertigkeitName: '' }, {}, 0);
    expect(sk).toContain('{{warnung=Keine Fertigkeit gewählt}}');
    expect(sk).toContain('{{erfolge=[[0]]}}');
  });
  test('SG nur wenn ungleich 1, Schaden nur mit GS, Kosten', () => {
    const s = wurfTemplate({ ...basis, gs: '3' }, { sg: 2, kostenText: '2 ST' }, 2);
    expect(s).toContain('{{sg=2}}');
    expect(s).toContain('{{schaden=[[0]]}}');
    expect(s).toContain('{{kosten=2 ST}}');
  });
});

describe('ergebnisFlags (Ruling R7)', () => {
  const { ergebnisFlags } = regeln;
  const f = (e) => ergebnisFlags(e);
  const flags = (fehlschlag, erfolg, ausgezeichnet, kritfehlschlag) => ({ fehlschlag, erfolg, ausgezeichnet, kritfehlschlag });
  test('einfacher Erfolg', () => expect(f({ gelungen: true })).toEqual(flags(0, 1, 0, 0)));
  test('einfacher Fehlschlag', () => expect(f({ gelungen: false })).toEqual(flags(1, 0, 0, 0)));
  test('Ausgezeichneter Erfolg nur ein Kasten', () =>
    expect(f({ gelungen: true, ausgezeichnet: true })).toEqual(flags(0, 0, 1, 0)));
  test('Kritischer Fehlschlag nur ein Kasten', () =>
    expect(f({ gelungen: false, kritFehlschlag: true })).toEqual(flags(0, 0, 0, 1)));
  test('gelungen + krit: Erfolg und Kritischer Fehlschlag', () =>
    expect(f({ gelungen: true, kritFehlschlag: true })).toEqual(flags(0, 1, 0, 1)));
  test('Doppelfall: Ausgezeichnet und Kritisch', () =>
    expect(f({ gelungen: true, ausgezeichnet: true, kritFehlschlag: true })).toEqual(flags(0, 0, 1, 1)));
  test('echte Auswertung [6,1]', () =>
    expect(f(auswerten({ wuerfel: [6, 1] }))).toEqual(flags(0, 1, 0, 1)));
});

describe('wurfTemplate Nachbesserungen', () => {
  const { wurfTemplate } = regeln;
  const basis = { name: 'x', fertigkeitKey: 'athletik', fertigkeitName: 'Athletik', gs: null,
    kosten: { wert: 2, ressource: 'st', abziehen: true }, beschreibung: '' };
  test('Kosten und Warnung kommen vorberechnet aus optionen', () => {
    expect(wurfTemplate(basis, {}, 1)).not.toContain('{{kosten');
    expect(wurfTemplate(basis, { kostenText: '2 RP (nicht abgezogen)' }, 1)).toContain('{{kosten=2 RP (nicht abgezogen)}}');
    expect(wurfTemplate(basis, { warnung: 'Ressource reicht nicht (MA)' }, 1)).toContain('{{warnung=Ressource reicht nicht (MA)}}');
  });
  test('SG unter 1 wird nie als sg=0 ausgegeben', () => {
    expect(wurfTemplate(basis, { sg: 0 }, 1)).not.toContain('{{sg=');
    expect(wurfTemplate(basis, { sg: -3 }, 1)).not.toContain('{{sg=');
  });
});

describe('quelleAusKnopf: Repeating-Zeilen (Task 7)', () => {
  const q = (n) => regeln.quelleAusKnopf(n);
  test('Trigger-Name einer Waffenzeile (K-Scaffold: ohne act_/clicked:)', () => {
    expect(q('repeating_waffen_-Nabc123_waffe-wuerfeln')).toBe('repeating_waffen:-Nabc123');
    expect(q({ name: 'repeating_waffen_-Nabc123_waffe-panel' })).toBe('repeating_waffen:-Nabc123');
  });
  test('Event-Form clicked: und Trigger-Objekt', () => {
    expect(q('clicked:repeating_magisch_-Nx-9_talisman-wuerfeln')).toBe('repeating_magisch:-Nx-9');
    expect(q({ trigger: { name: 'repeating_magisch_-Nx_talisman-wuerfeln' } })).toBe('repeating_magisch:-Nx');
  });
  test('andere Knöpfe der Zeile und Fertigkeiten', () => {
    expect(q('repeating_magisch_-Nx_fertigkeiten-waehlen')).toBeNull();
    expect(q('repeating_magisch_-Nx_artefakt-benutzen')).toBeNull();
    expect(q('fertigkeit-athletik-wuerfeln')).toBe('fertigkeit:athletik');
  });
});

describe('Picker-Helfer', () => {
  test('Liste -> Checkbox-Map', () => {
    const m = regeln.pickerAusListe('athletik, zaehigkeit');
    expect(m.picker_athletik).toBe(1);
    expect(m.picker_zaehigkeit).toBe(1);
    expect(m.picker_musik).toBe(0);
    expect(m.picker_alle).toBe(0);
    expect(Object.keys(m)).toHaveLength(37);
  });
  test('alle -> picker_alle an', () => {
    const m = regeln.pickerAusListe('alle');
    expect(m.picker_alle).toBe(1);
    expect(m.picker_athletik).toBe(0);
  });
  test('Checkbox-Map -> Liste in Anzeige-Reihenfolge', () => {
    expect(regeln.pickerZuListe({ picker_musik: '1', picker_athletik: 1, picker_charme: '0' })).toBe('athletik,musik');
    expect(regeln.pickerZuListe({ picker_alle: 1, picker_musik: 1 })).toBe('alle');
    expect(regeln.pickerZuListe({})).toBe('');
  });
  test('Roundtrip', () => {
    expect(regeln.pickerZuListe(regeln.pickerAusListe('musik,athletik'))).toBe('athletik,musik');
  });
});

describe('fertigkeitW', () => {
  test('GW der Fertigkeit, 0 ohne Fertigkeit, leere Felder = 0', () => {
    expect(regeln.fertigkeitW('athletik', { athletik_fw: '2', staerke: '1' })).toBe(3);
    expect(regeln.fertigkeitW('', {})).toBe(0);
    expect(regeln.fertigkeitW('quatsch', {})).toBe(0);
    expect(regeln.fertigkeitW('athletik', { athletik_fw: '', staerke: '' })).toBe(0);
  });
});

describe('pickerZielAusKnopf', () => {
  const z = regeln.pickerZielAusKnopf;
  test('Repeating-Zeile', () => {
    expect(z('repeating_magisch_-Np1_picker-oeffnen')).toBe('repeating_magisch_-Np1_fertigkeiten');
    expect(z({ trigger: { name: 'repeating_gaben_-Ng-2_picker-oeffnen' } })).toBe('repeating_gaben_-Ng-2_fertigkeiten');
    expect(z('repeating_talentbaeume_-Nx_g1-t3-picker-oeffnen')).toBe('repeating_talentbaeume_-Nx_g1_t3_fertigkeiten');
  });
  test('feste Felder mit Prefix', () => {
    expect(z('kultur-picker-oeffnen')).toBe('kultur_fertigkeiten');
    expect(z('picker-oeffnen')).toBe('fertigkeiten');
    expect(z('fertigkeit-athletik-wuerfeln')).toBeNull();
  });
});

describe('textTemplate (Task 8)', () => {
  test('Name und Beschreibung im Template cva', () => {
    expect(regeln.textTemplate('Heiße Flammen', 'Deine Feuerzauber richten +1 Schaden an.'))
      .toBe('&{template:cva} {{name=Heiße Flammen}} {{beschreibung=Deine Feuerzauber richten +1 Schaden an.}}');
  });
  test('Typtext als info, leere Beschreibung entfällt', () => {
    expect(regeln.textTemplate('X', '', 'Gabe')).toBe('&{template:cva} {{name=X}} {{info=Gabe}}');
  });
  test('Sonderzeichen werden entschärft', () => {
    const t = regeln.textTemplate('A}} [[1d6]]', 'x ]] @{a} %{b} &{template:x}\nzwei }');
    expect(t).not.toMatch(/\[\[|\]\]|@\{|%\{/);
    expect(t).toContain('%NEWLINE%');
    expect(t).not.toContain('}}}');
    expect(t.match(/\{\{[a-z]+=/g)).toEqual(['{{name=', '{{beschreibung=']);
    expect(t.endsWith('} }}')).toBe(true);
  });
  test('leere Eingaben ergeben keinen Absturz', () => {
    expect(regeln.textTemplate(undefined, null)).toBe('&{template:cva} {{name=}}');
  });
});

describe('kostenAbziehenAn (Task 8)', () => {
  test('Standard an, nur explizit aus ist aus', () => {
    for (const v of ['', undefined, null, '1', 1, 'on', true]) expect(regeln.kostenAbziehenAn(v), String(v)).toBe(true);
    for (const v of ['0', 0, false, 'off']) expect(regeln.kostenAbziehenAn(v), String(v)).toBe(false);
  });
});

describe('quelleAusKnopf text-senden (Task 8)', () => {
  test('Gabe, Volks- und Kulturmerkmal', () => {
    expect(regeln.quelleAusKnopf('repeating_gaben_-Ng1_text-senden')).toBe('repeating_gaben:-Ng1');
    expect(regeln.quelleAusKnopf({ trigger: { name: 'clicked:volksmerkmal-text-senden' } })).toBe('volksmerkmal');
    expect(regeln.quelleAusKnopf('kulturmerkmal-text-senden')).toBe('kulturmerkmal');
  });
});

describe('Talente (Task 9)', () => {
  test('talentSlots: 18 Slots in fester Reihenfolge, Grad 3 nur leer/passiv', () => {
    const s = regeln.talentSlots();
    expect(s).toHaveLength(18);
    const erwartet = [];
    for (let g = 1; g <= 4; g++) for (let n = 1; n <= 4; n++) erwartet.push(`g${g}_t${n}`);
    erwartet.push('g5_t1', 'g5_t2');
    expect(s.map((x) => x.slot)).toEqual(erwartet);
    expect(s[0]).toEqual({ grad: 1, nr: 1, slot: 'g1_t1', prefix: 'g1_t1_', typen: ['leer', 'boni', 'text', 'zauber'] });
    for (const x of s) {
      expect(x.typen, x.slot).toEqual(x.grad === 3 ? ['leer', 'passiv'] : ['leer', 'boni', 'text', 'zauber']);
    }
  });

  test('quelleAusKnopf: Slot-Knöpfe im Talentbaum', () => {
    const q = regeln.quelleAusKnopf;
    expect(q('repeating_talentbaeume_-Nabc_g1-t3-wuerfeln')).toBe('repeating_talentbaeume:-Nabc:g1_t3');
    expect(q('clicked:repeating_talentbaeume_-MbQ1xAbC_g5-t2-panel')).toBe('repeating_talentbaeume:-MbQ1xAbC:g5_t2');
    expect(q({ trigger: { name: 'repeating_talentbaeume_-Nx-9_g4-t1-text-senden' } })).toBe('repeating_talentbaeume:-Nx-9:g4_t1');
    expect(q('repeating_talentbaeume_-Nabc_talentbaum-waehlen')).toBeNull();
    expect(q('repeating_talentbaeume_-Nabc_talentbaum-loeschen')).toBeNull();
    expect(q('repeating_talentbaeume_-Nabc_g1-t3-picker-oeffnen')).toBeNull();
    // Grundzauber bleibt eine normale Zeilen-Quelle
    expect(q('repeating_grundzauber_-Ng1_grundzauber-wuerfeln')).toBe('repeating_grundzauber:-Ng1');
  });

  test('zeilenIds: Row-IDs aus Attributnamen, Groß-/Kleinschreibung erhalten, ohne Duplikate', () => {
    const keys = ['talente_aktiv', 'repeating_talentbaeume_-MbQ1xAbC_name', 'repeating_talentbaeume_-MbQ1xAbC_ist_aktiv',
      'repeating_grundzauber_-Zz_name', 'repeating_talentbaeume_-Xy2_g1_t1_name', 'repeating_talentbaeume_-mbq1xabc_name'];
    expect(regeln.zeilenIds(keys, 'repeating_talentbaeume')).toEqual(['-MbQ1xAbC', '-Xy2']);
    expect(regeln.zeilenIds([], 'repeating_talentbaeume')).toEqual([]);
  });

  test('talentTabZustand: genau ein aktiver Baum, sonst Grundzauber', () => {
    const ids = ['-MbQ1xAbC', '-Xy2'];
    expect(regeln.talentTabZustand('-mbq1xabc', ids)).toEqual({ aktiv: '-MbQ1xAbC', ist: { '-MbQ1xAbC': 1, '-Xy2': 0 } });
    expect(regeln.talentTabZustand('grundzauber', ids)).toEqual({ aktiv: 'grundzauber', ist: { '-MbQ1xAbC': 0, '-Xy2': 0 } });
    expect(regeln.talentTabZustand('-weg', ids)).toEqual({ aktiv: 'grundzauber', ist: { '-MbQ1xAbC': 0, '-Xy2': 0 } });
    expect(regeln.talentTabZustand(undefined, [])).toEqual({ aktiv: 'grundzauber', ist: {} });
  });
});

describe('neuerTalentbaumName (Fix-Runde Task 9)', () => {
  const n = (x) => regeln.neuerTalentbaumName(x);
  test('höchste Nummer + 1, keine Duplikate nach Löschen', () => {
    expect(n([])).toBe('Talentbaum 1');
    expect(n(['Schwerter', 'Nekromantie'])).toBe('Talentbaum 1');
    expect(n(['Talentbaum 1', 'Talentbaum 3'])).toBe('Talentbaum 4');
    expect(n([' talentbaum 2 ', undefined, null, 5])).toBe('Talentbaum 3');
    expect(n(['Talentbaum 2b', 'Mein Talentbaum 7'])).toBe('Talentbaum 1');
  });
});

describe('kostenPlan (Task 11)', () => {
  const { kostenPlan } = regeln;
  const res = { st: 5, fo: 5, ma: 0, my: 2 };
  test('zu wenig: Warnung, auf 0', () => {
    const r = kostenPlan([{ wert: 1, ressource: 'ma' }], '', res);
    expect(r.warnung).toBe('Ressource reicht nicht (MA)');
    expect(r.neu.ma).toBe(0);
  });
  test('RP ohne Wahl wird nicht abgezogen', () => {
    const r = kostenPlan([{ wert: 2, ressource: 'rp' }], '', res);
    expect(r.neu).toEqual({});
    expect(r.text).toBe('2 RP (nicht abgezogen)');
    expect(r.warnung).toBe('');
  });
  test('RP mit Wahl zieht von der Ressource ab', () => {
    const r = kostenPlan([{ wert: 2, ressource: 'rp' }], 'fo', res);
    expect(r.neu.fo).toBe(3);
    expect(r.warnung).toBe('');
  });
  test('Mehrere Eintraege summieren sich', () => {
    const r = kostenPlan([{ wert: 1, ressource: 'my' }, { wert: 2, ressource: 'st' }, { wert: 1, ressource: 'my' }], '', res);
    expect(r.neu).toEqual({ my: 0, st: 3 });
    expect(r.text).toBe('2 MY, 2 ST');
  });
  test('gemischt: einer reicht, einer nicht', () => {
    const r = kostenPlan([{ wert: 2, ressource: 'st' }, { wert: 3, ressource: 'my' }], '', res);
    expect(r.neu).toEqual({ st: 3, my: 0 });
    expect(r.warnung).toBe('Ressource reicht nicht (MY)');
  });
  test('abziehen aus und Nullkosten werden ignoriert', () => {
    const r = kostenPlan([{ wert: 2, ressource: 'st', abziehen: false }, { wert: 0, ressource: 'fo' }, { wert: '', ressource: 'ma' }], '', res);
    expect(r).toEqual({ neu: {}, text: '', warnung: '' });
  });
});

describe('Favoriten-Spiegel (Task 12)', () => {
  const { spiegelDiff, favoritenSoll, quelleAufloesen, favoritAttribut, favoritAusloeser, zeilenReihenfolge, warnTemplate, SPIEGEL_FELDER } = regeln;
  const WA = 'repeating_favwaffen';
  const TA = 'repeating_favtalente';
  const VB = 'repeating_favverbrauch';
  const MG = 'repeating_favmagisch';

  describe('spiegelDiff', () => {
    test('Brief-Beispiel: soll [a,b], ist [{r1,a},{r2,c}]', () => {
      expect(spiegelDiff([{ quelle: 'a' }, { quelle: 'b' }], [{ rowId: 'r1', quelle: 'a' }, { rowId: 'r2', quelle: 'c' }])).toEqual({
        entfernen: ['r2'], hinzufuegen: ['b'], aktualisieren: [{ rowId: 'r1', quelle: 'a' }],
      });
    });
    test('leer -> leer', () => {
      expect(spiegelDiff([], [])).toEqual({ entfernen: [], hinzufuegen: [], aktualisieren: [] });
    });
    test('alle Favoriten weg -> alle Zeilen entfernen', () => {
      expect(spiegelDiff([], [{ rowId: 'r1', quelle: 'a' }]).entfernen).toEqual(['r1']);
    });
    test('doppelte Spiegelzeilen und Zeilen ohne Quelle werden entfernt', () => {
      const d = spiegelDiff([{ quelle: 'a' }], [{ rowId: 'r1', quelle: 'a' }, { rowId: 'r2', quelle: 'a' }, { rowId: 'r3', quelle: '' }, { rowId: 'r4' }]);
      expect(d).toEqual({ entfernen: ['r2', 'r3', 'r4'], hinzufuegen: [], aktualisieren: [{ rowId: 'r1', quelle: 'a' }] });
    });
    test('Quelle ohne Gross-/Kleinschreibung verglichen, Schreibweise aus soll übernommen', () => {
      const d = spiegelDiff([{ quelle: 'repeating_waffen:-MbQ1' }], [{ rowId: 'r1', quelle: 'repeating_waffen:-mbq1' }]);
      expect(d).toEqual({ entfernen: [], hinzufuegen: [], aktualisieren: [{ rowId: 'r1', quelle: 'repeating_waffen:-MbQ1' }] });
    });
  });

  test('zeilenReihenfolge: _reporder (String oder Array, beliebige Schreibweise) zuerst, Rest in Ladereihenfolge', () => {
    expect(zeilenReihenfolge(['-Ab', '-Cd', '-Ef'], '-ef,-ab')).toEqual(['-Ef', '-Ab', '-Cd']);
    expect(zeilenReihenfolge(['-Ab', '-Cd'], ['-cd', '-weg'])).toEqual(['-Cd', '-Ab']);
    expect(zeilenReihenfolge(['-Ab', '-Cd'], undefined)).toEqual(['-Ab', '-Cd']);
  });

  test('SPIEGEL_FELDER: vier Spiegel-Sections ohne Unterstrich im Section-Namen', () => {
    expect(Object.keys(SPIEGEL_FELDER)).toEqual([WA, TA, VB, MG]);
    for (const s of Object.keys(SPIEGEL_FELDER)) {
      expect(s.replace(/^repeating_/, '')).not.toContain('_');
      expect(SPIEGEL_FELDER[s]).toContain('name');
      expect(SPIEGEL_FELDER[s]).toContain('typ_text');
      expect(SPIEGEL_FELDER[s]).not.toContain('quelle');
    }
  });

  describe('favoritenSoll', () => {
    test('keine Favoriten -> vier leere Listen', () => {
      expect(favoritenSoll({ 'repeating_waffen_-A_name': 'X', 'repeating_waffen_-A_favorit': '0', kulturmerkmal_name: 'K' }))
        .toEqual({ [WA]: [], [TA]: [], [VB]: [], [MG]: [] });
      expect(favoritenSoll({})).toEqual({ [WA]: [], [TA]: [], [VB]: [], [MG]: [] });
    });

    test('Waffe: Anzeige-Felder, W aus Fertigkeit (leere Felder 0), Reihenfolge nach _reporder', () => {
      const s = favoritenSoll({
        athletik_fw: '2', staerke: '1',
        'repeating_waffen_-MbB_name': 'Dolch', 'repeating_waffen_-MbB_favorit': '1',
        'repeating_waffen_-MaA_name': 'Großschwert', 'repeating_waffen_-MaA_favorit': 1, 'repeating_waffen_-MaA_ap': '3',
        'repeating_waffen_-MaA_pa': '-2', 'repeating_waffen_-MaA_gs': '8', 'repeating_waffen_-MaA_rw': '-', 'repeating_waffen_-MaA_gk': '3',
        'repeating_waffen_-MaA_kx': '2', 'repeating_waffen_-MaA_modifikatoren': 'Zweihändig', 'repeating_waffen_-MaA_fertigkeit': 'athletik',
        _reporder_repeating_waffen: ['-maa', '-mbb'],
      })[WA];
      expect(s.map((e) => e.quelle)).toEqual(['repeating_waffen:-MaA', 'repeating_waffen:-MbB']);
      expect(s[0]).toEqual({
        quelle: 'repeating_waffen:-MaA', name: 'Großschwert', ap: '3', pa: '-2', gs: '8', rw: '-', gk: '3', kx: '2',
        modifikatoren: 'Zweihändig', w: 3, typ_text: 'Waffe', aktion: 'wurf',
      });
      expect(s[1]).toMatchObject({ name: 'Dolch', ap: '', w: 0 });
      for (const e of s) expect(Object.keys(e).sort()).toEqual(['quelle', ...SPIEGEL_FELDER[WA]].sort());
    });

    test('Talent-Slot (Zauber, erlernt) mit Kosten-Text; nicht erlernter Zauber bleibt gespiegelt, aber nicht würfelbar', () => {
      const B = 'repeating_talentbaeume_-MbQ1xAbC_';
      const s = favoritenSoll({
        geist: '1', zauberei_fw: '1',
        [`${B}name`]: 'Arkan',
        [`${B}g1_t2_typ`]: 'zauber', [`${B}g1_t2_erlernt`]: '1', [`${B}g1_t2_favorit`]: '1', [`${B}g1_t2_name`]: 'Arkanes Geschoss',
        [`${B}g1_t2_kosten`]: '1', [`${B}g1_t2_kosten_ressource`]: 'ma', [`${B}g1_t2_ap`]: '1', [`${B}g1_t2_gs`]: '2',
        [`${B}g1_t2_rw`]: '30', [`${B}g1_t2_schadensart`]: 'Magieschaden', [`${B}g1_t2_fertigkeit`]: 'zauberei',
        [`${B}g1_t2_beschreibung`]: 'Du schießt.',
        [`${B}g1_t1_typ`]: 'zauber', [`${B}g1_t1_erlernt`]: '0', [`${B}g1_t1_favorit`]: '1', [`${B}g1_t1_name`]: 'Feuerball',
        [`${B}g2_t1_typ`]: 'leer', [`${B}g2_t1_favorit`]: '1',
        [`${B}g3_t1_typ`]: 'passiv', [`${B}g3_t1_erlernt`]: '1', [`${B}g3_t1_favorit`]: '1', [`${B}g3_t1_name`]: 'Zäh',
      })[TA];
      expect(s.map((e) => e.quelle)).toEqual([
        'repeating_talentbaeume:-MbQ1xAbC:g1_t1', 'repeating_talentbaeume:-MbQ1xAbC:g1_t2', 'repeating_talentbaeume:-MbQ1xAbC:g3_t1',
      ]);
      expect(s[1]).toEqual({
        quelle: 'repeating_talentbaeume:-MbQ1xAbC:g1_t2', name: 'Arkanes Geschoss', kosten_text: '1 MA', ap: '1', gs: '2', rw: '30',
        schadensart: 'Magieschaden', w: 2, beschreibung: 'Du schießt.', typ_text: 'Zauber', erlernt: 1, aktion: 'wurf',
      });
      expect(s[0]).toMatchObject({ name: 'Feuerball', typ_text: 'Zauber', erlernt: 0, aktion: 'keine' });
      expect(s[2]).toMatchObject({ name: 'Zäh', typ_text: 'Passiv', aktion: 'keine', w: '', kosten_text: '' });
    });

    test('Reihenfolge Gaben/Talente: Talente, Gaben, Kulturmerkmal, Volksmerkmal, Grundzauber', () => {
      const s = favoritenSoll({
        'repeating_grundzauber_-G1_favorit': '1', 'repeating_grundzauber_-G1_name': 'Licht', 'repeating_grundzauber_-G1_kosten': '1',
        'repeating_grundzauber_-G1_kosten_ressource': 'fo',
        volksmerkmal_favorit: '1', volksmerkmal_name: 'Infravision', volksmerkmal_beschreibung: 'Wärme',
        kulturmerkmal_favorit: '1', kulturmerkmal_name: 'Heiße Flammen',
        'repeating_gaben_-Ga_favorit': '1', 'repeating_gaben_-Ga_name': 'Text-Gabe', 'repeating_gaben_-Ga_typ': 'text',
        'repeating_gaben_-Gb_favorit': '1', 'repeating_gaben_-Gb_name': 'Passiv-Gabe',
        'repeating_talentbaeume_-T1_g5_t2_typ': 'text', 'repeating_talentbaeume_-T1_g5_t2_erlernt': '1', 'repeating_talentbaeume_-T1_g5_t2_favorit': '1',
      })[TA];
      expect(s.map((e) => [e.quelle, e.typ_text, e.aktion])).toEqual([
        ['repeating_talentbaeume:-T1:g5_t2', 'Text', 'wurf'],
        ['repeating_gaben:-Ga', 'Gabe', 'text'],
        ['repeating_gaben:-Gb', 'Gabe', 'keine'],
        ['kulturmerkmal', 'Kulturmerkmal', 'text'],
        ['volksmerkmal', 'Volksmerkmal', 'text'],
        ['repeating_grundzauber:-G1', 'Grundzauber', 'wurf'],
      ]);
      expect(s[4]).toMatchObject({ name: 'Infravision', beschreibung: 'Wärme' });
      expect(s[5]).toMatchObject({ name: 'Licht', kosten_text: '1 FO', w: 0 });
      expect(s[0].name).toBe('Talent');
    });

    test('Verbrauch und magische Gegenstände je Typ', () => {
      const s = favoritenSoll({
        athletik_fw: '1', staerke: '1',
        'repeating_verbrauch_-V1_favorit': '1', 'repeating_verbrauch_-V1_name': 'Staminatrank', 'repeating_verbrauch_-V1_anzahl': '2',
        'repeating_verbrauch_-V1_beschreibung': 'Heilt',
        'repeating_magisch_-M1_favorit': '1', 'repeating_magisch_-M1_name': 'Stab', 'repeating_magisch_-M1_kosten': '2',
        'repeating_magisch_-M1_kosten_ressource': 'rp', 'repeating_magisch_-M1_fertigkeit': 'athletik', 'repeating_magisch_-M1_gs': '2',
        'repeating_magisch_-M2_favorit': '1', 'repeating_magisch_-M2_typ': 'artefakt', 'repeating_magisch_-M2_name': 'Ring',
        'repeating_magisch_-M2_verwendungen': '1', 'repeating_magisch_-M2_verwendungen_max': '3', 'repeating_magisch_-M2_verwendungen_text': '1x pro Tag',
        'repeating_magisch_-M3_favorit': '1', 'repeating_magisch_-M3_typ': 'relikt', 'repeating_magisch_-M3_buff_art': 'wuerfel',
        'repeating_magisch_-M3_buff_wert': '1', 'repeating_magisch_-M3_fertigkeiten': 'athletik',
      });
      expect(s[VB]).toEqual([{ quelle: 'repeating_verbrauch:-V1', name: 'Staminatrank', anzahl: '2', beschreibung: 'Heilt', typ_text: 'Verbrauchsgegenstand', aktion: 'keine' }]);
      const [m1, m2, m3] = s[MG];
      expect(m1).toMatchObject({ typ: 'talisman', typ_text: 'Talisman', kosten_text: '2 RP', gs: '2', w: 2, aktion: 'wurf' });
      expect(m2).toMatchObject({ typ: 'artefakt', typ_text: 'Artefakt', aktion: 'artefakt', info: 'Verwendungen: 1/3 (1x pro Tag)', w: '' });
      expect(m3).toMatchObject({ typ: 'relikt', typ_text: 'Relikt', aktion: 'keine', name: 'Gegenstand', info: '+1 Würfel (Athletik)' });
    });
  });

  test('quelleAufloesen: vorhandene Quelle in geladener Schreibweise, sonst null', () => {
    const w = {
      'repeating_waffen_-MbQ1_name': 'X',
      'repeating_talentbaeume_-T1_g1_t1_typ': 'zauber', 'repeating_talentbaeume_-T1_g1_t2_typ': 'leer',
    };
    expect(quelleAufloesen('repeating_waffen:-mbq1', w)).toBe('repeating_waffen:-MbQ1');
    expect(quelleAufloesen('repeating_waffen:-weg', w)).toBeNull();
    expect(quelleAufloesen('repeating_talentbaeume:-t1:g1_t1', w)).toBe('repeating_talentbaeume:-T1:g1_t1');
    expect(quelleAufloesen('repeating_talentbaeume:-T1:g1_t2', w)).toBeNull();
    expect(quelleAufloesen('repeating_talentbaeume:-T1:g1_t3', w)).toBeNull();
    expect(quelleAufloesen('repeating_talentbaeume:-Weg:g1_t1', w)).toBeNull();
    expect(quelleAufloesen('kulturmerkmal', {})).toBe('kulturmerkmal');
    expect(quelleAufloesen('', w)).toBeNull();
    expect(quelleAufloesen(undefined, w)).toBeNull();
  });

  test('favoritAttribut: Stern der Quelle', () => {
    expect(favoritAttribut('repeating_waffen:-A')).toBe('repeating_waffen_-A_favorit');
    expect(favoritAttribut('repeating_talentbaeume:-T:g2_t3')).toBe('repeating_talentbaeume_-T_g2_t3_favorit');
    expect(favoritAttribut('volksmerkmal')).toBe('volksmerkmal_favorit');
    expect(favoritAttribut('fertigkeit:athletik')).toBeNull();
    expect(favoritAttribut('')).toBeNull();
  });

  test('favoritAusloeser: Anzeige-Felder der Quellen, FW und Attribute; nicht Stern, Spiegel oder Fremdes', () => {
    for (const n of ['repeating_waffen_-A_name', 'repeating_waffen_-A_fertigkeit', 'repeating_magisch_-A_typ', 'repeating_verbrauch_-A_anzahl',
      'repeating_talentbaeume_-T_g1_t1_erlernt', 'repeating_talentbaeume_-T_g4_t2_typ', 'repeating_gaben_-G_beschreibung',
      'repeating_grundzauber_-G_kosten', 'kulturmerkmal_name', 'volksmerkmal_beschreibung', 'athletik_fw', 'staerke', 'seele']) {
      expect(favoritAusloeser(n), n).toBe(true);
    }
    for (const n of ['repeating_waffen_-A_favorit', 'repeating_talentbaeume_-T_g1_t1_favorit', 'kulturmerkmal_favorit',
      'repeating_favwaffen_-A_name', 'repeating_talentbaeume_-T_ist_aktiv', 'repeating_waffen_-A_optionen', 'athletik_gw',
      'mana', 'zustaende', '', undefined]) {
      expect(favoritAusloeser(n), String(n)).toBe(false);
    }
  });

  test('warnTemplate: Name und Warnung escaped, keine Würfel', () => {
    expect(warnTemplate('Schwert }}', 'Eintrag nicht mehr vorhanden'))
      .toBe('&{template:cva} {{name=Schwert } } }} {{warnung=Eintrag nicht mehr vorhanden}}');
  });

  test('quelleAusKnopf: Spiegelzeilen (Würfel, Text, Stern-Aktion liefert nichts)', () => {
    expect(regeln.quelleAusKnopf('repeating_favwaffen_-Ab1_fav-wuerfeln')).toBe('repeating_favwaffen:-Ab1');
    expect(regeln.quelleAusKnopf('clicked:repeating_favtalente_-Ab1_text-senden')).toBe('repeating_favtalente:-Ab1');
    expect(regeln.quelleAusKnopf('repeating_favwaffen_-Ab1_fav-entfernen')).toBeNull();
  });
});

describe('Wurf-Panel (Task 13)', () => {
  const { modKandidaten, panelVorschau, panelTitel, wurfTemplate } = regeln;
  const B = 'repeating_talentbaeume_-MbQ1xAbC_';
  const B2 = 'repeating_talentbaeume_-Zz9Qq_';
  const M = 'repeating_magisch_-MgLy1_';
  const G = 'repeating_gaben_-MgAb1_';
  const talent = (p, slot, felder) => Object.fromEntries(Object.entries(felder).map(([k, v]) => [`${p}${slot}_${k}`, v]));
  const passivAthletik = { typ: 'passiv', erlernt: '1', name: 'Kraftakt', buff_art: 'wuerfel', buff_wert: '2', fertigkeiten: 'athletik' };

  describe('modKandidaten(werte, fertigkeitKey)', () => {
    test('erlerntes Passiv-Talent im freigeschalteten Baum -> enthalten, aktiv false, Anzeige +2 Würfel', () => {
      const werte = { [`${B}freigeschaltet`]: '1', ...talent(B, 'g3_t1', passivAthletik) };
      expect(modKandidaten(werte, 'athletik')).toEqual([{
        quelle: 'repeating_talentbaeume:-MbQ1xAbC:g3_t1', name: 'Kraftakt', anzeige: '+2 Würfel', art: 'wuerfel', wert: 2,
        kosten: 0, kosten_ressource: '', kosten_abziehen: false, kosten_text: '', aktiv: false,
      }]);
    });
    test('nicht erlerntes Passiv-Talent -> nicht enthalten', () => {
      const werte = { [`${B}freigeschaltet`]: '1', ...talent(B, 'g3_t1', { ...passivAthletik, erlernt: '0' }) };
      expect(modKandidaten(werte, 'athletik')).toEqual([]);
    });
    test('erlerntes Talent in nicht freigeschaltetem Baum -> nicht enthalten', () => {
      const werte = { [`${B}freigeschaltet`]: '0', ...talent(B, 'g3_t1', passivAthletik), ...talent(B2, 'g3_t1', passivAthletik) };
      expect(modKandidaten(werte, 'athletik')).toEqual([]);
    });
    test('Talent für eine andere Fertigkeit -> nicht enthalten', () => {
      const werte = { [`${B}freigeschaltet`]: '1', ...talent(B, 'g3_t1', { ...passivAthletik, fertigkeiten: 'reiten_fahren,zaehigkeit' }) };
      expect(modKandidaten(werte, 'athletik')).toEqual([]);
      expect(modKandidaten(werte, 'zaehigkeit')).toHaveLength(1);
    });
    test('Boni-Talent mit Kosten erscheint mit Kosten (kosten_abziehen Standard an)', () => {
      const werte = {
        [`${B}freigeschaltet`]: '1',
        ...talent(B, 'g1_t2', { typ: 'boni', erlernt: '1', name: 'Wucht', buff_art: 'schaden', buff_wert: '1', fertigkeiten: 'athletik', kosten: '2', kosten_ressource: 'st' }),
      };
      expect(modKandidaten(werte, 'athletik')).toEqual([expect.objectContaining({
        quelle: 'repeating_talentbaeume:-MbQ1xAbC:g1_t2', name: 'Wucht', anzeige: '+1 Schaden', art: 'schaden', wert: 1,
        kosten: 2, kosten_ressource: 'st', kosten_abziehen: true, kosten_text: '2 ST', aktiv: false,
      })]);
    });
    test('Boni-Talent: kosten_abziehen aus -> false; RP-Kosten', () => {
      const werte = {
        [`${B}freigeschaltet`]: '1',
        ...talent(B, 'g1_t1', { typ: 'boni', erlernt: '1', buff_wert: '1', fertigkeiten: 'alle', kosten: '1', kosten_ressource: 'rp', kosten_abziehen: '0' }),
      };
      expect(modKandidaten(werte, 'musik')[0]).toMatchObject({ name: 'Talent', kosten: 1, kosten_ressource: 'rp', kosten_abziehen: false, kosten_text: '1 RP' });
    });
    test('Zauber-/Text-Talente und unzulässige Slot-Typen (Boni in Grad 3, Passiv in Grad 1) -> nie', () => {
      const werte = {
        [`${B}freigeschaltet`]: '1',
        ...talent(B, 'g1_t1', { ...passivAthletik, typ: 'zauber', fertigkeit: 'athletik' }),
        ...talent(B, 'g1_t2', { ...passivAthletik, typ: 'text', fertigkeit: 'athletik' }),
        ...talent(B, 'g3_t2', { ...passivAthletik, typ: 'boni' }),
        ...talent(B, 'g1_t3', { ...passivAthletik, typ: 'passiv' }),
      };
      expect(modKandidaten(werte, 'athletik')).toEqual([]);
    });
    test('Gabe passiv mit alle -> enthalten; Gabe ohne Typ zählt als passiv; Gabe Text -> nie', () => {
      const werte = {
        [`${G}typ`]: 'passiv', [`${G}name`]: 'Glück', [`${G}buff_art`]: 'erfolg', [`${G}buff_wert`]: '1', [`${G}fertigkeiten`]: 'alle',
        'repeating_gaben_-MgAb2_name': 'Zäh', 'repeating_gaben_-MgAb2_buff_wert': '-1', 'repeating_gaben_-MgAb2_fertigkeiten': 'charme',
        'repeating_gaben_-MgAb3_typ': 'text', 'repeating_gaben_-MgAb3_fertigkeiten': 'alle',
      };
      expect(modKandidaten(werte, 'charme').map((m) => [m.quelle, m.name, m.anzeige, m.art, m.wert, m.aktiv])).toEqual([
        ['repeating_gaben:-MgAb1', 'Glück', '+1 Erfolg', 'erfolg', 1, false],
        ['repeating_gaben:-MgAb2', 'Zäh', '-1 Würfel', 'wuerfel', -1, false],
      ]);
    });
    test('Kulturmerkmal, Glyphe mit alle, Relikt; Talisman/Artefakt -> nie', () => {
      const werte = {
        kulturmerkmal_name: 'Seefahrervolk', kulturmerkmal_buff_art: 'wuerfel', kulturmerkmal_buff_wert: '1', kulturmerkmal_fertigkeiten: 'seefahrt_fischen',
        [`${M}typ`]: 'glyphe', [`${M}name`]: 'Rune', [`${M}buff_art`]: 'erfolg', [`${M}buff_wert`]: '2', [`${M}fertigkeiten`]: 'alle',
        'repeating_magisch_-MrEl_typ': 'relikt', 'repeating_magisch_-MrEl_buff_art': 'sonstiges', 'repeating_magisch_-MrEl_buff_text': 'Vorteil bei Nacht',
        'repeating_magisch_-MrEl_fertigkeiten': 'seefahrt_fischen',
        'repeating_magisch_-MtAl_typ': 'talisman', 'repeating_magisch_-MtAl_fertigkeiten': 'alle', 'repeating_magisch_-MtAl_fertigkeit': 'seefahrt_fischen',
        'repeating_magisch_-MaRt_typ': 'artefakt', 'repeating_magisch_-MaRt_fertigkeiten': 'alle',
      };
      expect(modKandidaten(werte, 'seefahrt_fischen').map((m) => [m.quelle, m.name, m.anzeige, m.art, m.wert])).toEqual([
        ['kulturmerkmal', 'Seefahrervolk', '+1 Würfel', 'wuerfel', 1],
        ['repeating_magisch:-MgLy1', 'Rune', '+2 Erfolge', 'erfolg', 2],
        ['repeating_magisch:-MrEl', 'Relikt', 'Vorteil bei Nacht', 'sonstiges', 0],
      ]);
      expect(modKandidaten(werte, 'athletik').map((m) => m.name)).toEqual(['Rune']);
    });
    test('alle Kandidaten aktiv === false; leere oder unbekannte Fertigkeit -> []', () => {
      const werte = {
        [`${B}freigeschaltet`]: '1', ...talent(B, 'g3_t1', { ...passivAthletik, fertigkeiten: 'alle' }),
        [`${G}fertigkeiten`]: 'alle', kulturmerkmal_fertigkeiten: 'alle', [`${M}typ`]: 'relikt', [`${M}fertigkeiten`]: 'alle',
      };
      const k = modKandidaten(werte, 'musik');
      expect(k).toHaveLength(4);
      expect(k.every((m) => m.aktiv === false)).toBe(true);
      expect(modKandidaten(werte, '')).toEqual([]);
      expect(modKandidaten(werte, 'gibtsnicht')).toEqual([]);
      expect(modKandidaten({}, 'musik')).toEqual([]);
    });
  });

  describe('panelVorschau(basis, zeilen, extraWuerfel)', () => {
    const zeilen = [
      { art: 'wuerfel', wert: 2, aktiv: 1 }, { art: 'wuerfel', wert: 5, aktiv: 0 },
      { art: 'erfolg', wert: 3, aktiv: '1' }, { art: 'sonstiges', wert: 0, aktiv: 1 },
    ];
    test('nur angehakte Würfel-Mods und zusätzliche Würfel zählen', () => {
      expect(panelVorschau(3, zeilen, 0)).toBe(5);
      expect(panelVorschau(3, zeilen, '1')).toBe(6);
      expect(panelVorschau('', [], '')).toBe(0);
    });
    test('Minimum 0 (auch mit negativen Extras)', () => {
      expect(panelVorschau(2, [{ art: 'wuerfel', wert: -3, aktiv: 1 }], 1)).toBe(0);
      expect(panelVorschau(2, [], -5)).toBe(0);
    });
  });

  test('panelOptionen: nur angehakte Mods; Kosten nur mit kosten_abziehen; Extras/SG/RP normalisiert', () => {
    const { panelOptionen } = regeln;
    const zeilen = [
      { name: 'Kraftakt', art: 'wuerfel', wert: '2', anzeige: '+2 Würfel', aktiv: 1, kosten: 0, kosten_abziehen: 0 },
      { name: 'Anlauf', art: 'erfolg', wert: 1, anzeige: '+1 Erfolg', aktiv: '1', kosten: '2', kosten_ressource: 'st', kosten_abziehen: 1 },
      { name: 'Frei', art: 'schaden', wert: 1, anzeige: '+1 Schaden', aktiv: 1, kosten: '3', kosten_ressource: 'ma', kosten_abziehen: 0 },
      { name: 'Ruhm', art: 'sonstiges', wert: 5, anzeige: 'Vorteil', aktiv: 1 },
      { name: 'Aus', art: 'wuerfel', wert: 4, anzeige: '+4 Würfel', aktiv: 0, kosten: 1, kosten_ressource: 'fo', kosten_abziehen: 1 },
    ];
    expect(panelOptionen(zeilen, { extraWuerfel: '1', extraErfolge: '', extraSchaden: '2', sg: '', rpRessource: 'xx' })).toEqual({
      mods: [
        { name: 'Kraftakt', art: 'wuerfel', wert: 2, anzeige: '+2 Würfel' },
        { name: 'Anlauf', art: 'erfolg', wert: 1, anzeige: '+1 Erfolg' },
        { name: 'Frei', art: 'schaden', wert: 1, anzeige: '+1 Schaden' },
        { name: 'Ruhm', art: 'sonstiges', wert: 0, anzeige: 'Vorteil' },
      ],
      extraWuerfel: 1, extraErfolge: 0, extraSchaden: 2, sg: 1, ausgezeichnetAb: 4, rpRessource: '',
      zusatzKosten: [{ wert: 2, ressource: 'st', abziehen: true }],
    });
    expect(panelOptionen([], { sg: '3', rpRessource: 'fo' })).toMatchObject({ mods: [], sg: 3, rpRessource: 'fo', zusatzKosten: [] });
  });

  test('panelTitel: "Name – Fertigkeit", Fertigkeit allein ohne Doppelung', () => {
    expect(panelTitel({ name: 'Schwert', fertigkeitName: 'Geschickwaffen' })).toBe('Schwert – Geschickwaffen');
    expect(panelTitel({ name: 'Athletik', fertigkeitName: 'Athletik' })).toBe('Athletik');
    expect(panelTitel({ name: 'Stab', fertigkeitName: '' })).toBe('Stab – Keine Fertigkeit');
  });

  test('wurfTemplate: Mods mit Anzeige (Sonstiges ohne Zahl)', () => {
    const s = wurfTemplate({ name: 'A', fertigkeitKey: 'athletik', fertigkeitName: 'Athletik' },
      { mods: [{ name: 'Kraftakt', art: 'wuerfel', wert: 2, anzeige: '+2 Würfel' }, { name: 'Relikt', art: 'sonstiges', wert: 0, anzeige: 'Vorteil' }] }, 3);
    expect(s).toContain('{{mods=Kraftakt +2 Würfel, Relikt Vorteil}}');
    // Sonstiges ohne Text: nur der Name, keine "0"; ohne Anzeige: Vorzeichen-Wert wie bisher
    expect(wurfTemplate({ name: 'A', fertigkeitKey: 'athletik' }, { mods: [{ name: 'Relikt', art: 'sonstiges', wert: 0, anzeige: '' }] }, 1))
      .toContain('{{mods=Relikt}}');
    expect(wurfTemplate({ name: 'A', fertigkeitKey: 'athletik' }, { mods: [{ name: 'M', art: 'wuerfel', wert: -1 }] }, 1)).toContain('{{mods=M -1}}');
  });
});

describe('Nachbesserungen aus Reviews (Task 14)', () => {
  const { favoritenSoll, favoritAusloeser, quelleAufloesen } = regeln;

  // C2: Jedes Feld, das favoritenSoll liest (ausser dem Stern), muss favoritAusloeser ausloesen.
  // Vorgehen: voller Datensatz, jedes Attribut einzeln veraendern; aendert sich der Soll-Spiegel, muss der Ausloeser greifen.
  test('C2: jedes von favoritenSoll gelesene Feld (ausser favorit) löst favoritAusloeser aus', () => {
    const T = 'repeating_talentbaeume_-Nt1_';
    const werte = { athletik_fw: '2', staerke: '1', zauberei_fw: '1', geist: '1' };
    const zeile = (p, felder) => { for (const [k, v] of Object.entries(felder)) werte[`${p}${k}`] = v; };
    zeile('repeating_waffen_-Nw1_', {
      favorit: '1', name: 'Schwert', ap: '1', pa: '2', gs: '3', rw: '4', gk: '5', kx: '6', modifikatoren: 'M', fertigkeit: 'athletik',
    });
    zeile('repeating_verbrauch_-Nv1_', { favorit: '1', name: 'Trank', anzahl: '2', beschreibung: 'B' });
    zeile('repeating_magisch_-Nm1_', {
      favorit: '1', typ: 'talisman', name: 'T', kosten: '1', kosten_ressource: 'ma', ap: '1', gs: '2', rw: '3',
      schadensart: 'Feuer', fertigkeit: 'athletik', beschreibung: 'B',
    });
    zeile('repeating_magisch_-Nm2_', {
      favorit: '1', typ: 'artefakt', name: 'A', kosten: '1', kosten_ressource: 'fo', ap: '1', verwendungen: '1',
      verwendungen_max: '3', verwendungen_text: 'pro Tag', beschreibung: 'B',
    });
    zeile('repeating_magisch_-Nm3_', {
      favorit: '1', typ: 'glyphe', name: 'G', buff_art: 'wuerfel', buff_wert: '1', buff_text: 'T', fertigkeiten: 'athletik',
      ladekosten: '2', ladezeitpunkt: 'Rast', beschreibung: 'B',
    });
    zeile('repeating_gaben_-Ng1_', { favorit: '1', typ: 'text', name: 'Gabe', beschreibung: 'B' });
    zeile('repeating_grundzauber_-Nz1_', {
      favorit: '1', name: 'Z', kosten: '1', kosten_ressource: 'ma', fertigkeit: 'zauberei', beschreibung: 'B',
    });
    zeile(`${T}g1_t1_`, {
      favorit: '1', typ: 'zauber', erlernt: '1', name: 'Zt', kosten: '1', kosten_ressource: 'ma', ap: '1', gs: '2', rw: '3',
      schadensart: 'S', fertigkeit: 'athletik', beschreibung: 'B',
    });
    zeile(`${T}g1_t2_`, { favorit: '1', typ: 'boni', erlernt: '1', name: 'Bt', kosten: '1', kosten_ressource: 'st', ap: '1', beschreibung: 'B' });
    zeile(`${T}g3_t1_`, { favorit: '1', typ: 'passiv', erlernt: '1', name: 'Pt', beschreibung: 'B' });
    for (const k of ['kulturmerkmal', 'volksmerkmal']) zeile(`${k}_`, { favorit: '1', name: k, beschreibung: 'B' });

    const alternativ = (name, alt) => {
      const feld = name.match(/(?:g[1-5]_t[1-4]_)?([a-z_]+)$/)[1];
      if (feld === 'typ') return alt === 'talisman' ? 'artefakt' : alt === 'zauber' ? 'text' : alt === 'boni' ? 'text' : alt === 'passiv' ? 'leer' : 'text';
      if (feld === 'buff_art') return 'schaden';
      if (feld === 'fertigkeit') return alt === 'athletik' ? 'zauberei' : 'athletik';
      if (feld === 'fertigkeiten') return 'alle';
      if (feld === 'kosten_ressource') return alt === 'ma' ? 'fo' : 'ma';
      if (feld === 'erlernt') return '0';
      if (/^-?\d+$/.test(alt)) return String(Number(alt) + 3);
      return `${alt}X`;
    };
    const basis = JSON.stringify(favoritenSoll(werte));
    let geaendert = 0;
    const verfehlt = [];
    for (const name of Object.keys(werte)) {
      if (/(^|_)favorit$/.test(name)) continue;
      const kopie = { ...werte, [name]: alternativ(name, werte[name]) };
      if (JSON.stringify(favoritenSoll(kopie)) === basis) continue;
      geaendert++;
      if (!favoritAusloeser(name)) verfehlt.push(name);
    }
    expect(geaendert).toBeGreaterThan(40);
    expect(verfehlt).toEqual([]);
    // W haengt von FW und Attributen ab
    expect(favoritAusloeser('athletik_fw')).toBe(true);
    expect(favoritAusloeser('staerke')).toBe(true);
  });

  test('C3: quelleAufloesen wendet die Typ-Regel von favoritenSoll an (Slot-Typ nicht erlaubt -> verschwunden)', () => {
    const T = 'repeating_talentbaeume_-Nt1_';
    // Grad 3 erlaubt nur leer/passiv: Zauber ist dort nicht erlaubt (und von favoritenSoll nicht gespiegelt)
    const werte = { [`${T}g3_t1_typ`]: 'zauber', [`${T}g3_t1_favorit`]: '1', [`${T}g3_t1_erlernt`]: '1', [`${T}g3_t1_name`]: 'X' };
    expect(favoritenSoll(werte).repeating_favtalente).toEqual([]);
    expect(quelleAufloesen('repeating_talentbaeume:-Nt1:g3_t1', werte)).toBeNull();
    // erlaubter Typ bleibt aufloesbar
    expect(quelleAufloesen('repeating_talentbaeume:-Nt1:g3_t1', { ...werte, [`${T}g3_t1_typ`]: 'passiv' })).toBe('repeating_talentbaeume:-Nt1:g3_t1');
    expect(quelleAufloesen('repeating_talentbaeume:-Nt1:g1_t1', { [`${T}g1_t1_typ`]: 'zauber' })).toBe('repeating_talentbaeume:-Nt1:g1_t1');
  });
});

describe('slotTypErlaubt (Fix-Runde 1)', () => {
  const { slotTypErlaubt, talentSlots } = regeln;
  const slots = talentSlots();
  const slot = (key) => slots.find((s) => s.slot === key);
  test('leer ist nie erlaubt, auch nicht mit leerem/fehlendem Typ', () => {
    expect(slotTypErlaubt(slot('g1_t1'), 'leer')).toBe(false);
    expect(slotTypErlaubt(slot('g3_t1'), 'leer')).toBe(false);
    expect(slotTypErlaubt(slot('g1_t1'), '')).toBe(false);
    expect(slotTypErlaubt(slot('g1_t1'), undefined)).toBe(false);
  });
  test('erlaubte Typen (Slot-Objekt und Slot-Key)', () => {
    for (const t of ['boni', 'text', 'zauber']) expect(slotTypErlaubt(slot('g1_t1'), t)).toBe(true);
    expect(slotTypErlaubt(slot('g5_t2'), 'zauber')).toBe(true);
    expect(slotTypErlaubt(slot('g3_t4'), 'passiv')).toBe(true);
    expect(slotTypErlaubt('g3_t1', 'passiv')).toBe(true);
  });
  test('nicht erlaubte Typen: passiv in Grad 1, zauber/boni/text in Grad 3, Unsinn', () => {
    expect(slotTypErlaubt(slot('g1_t1'), 'passiv')).toBe(false);
    expect(slotTypErlaubt(slot('g3_t1'), 'zauber')).toBe(false);
    expect(slotTypErlaubt('g3_t1', 'boni')).toBe(false);
    expect(slotTypErlaubt(slot('g1_t1'), 'quatsch')).toBe(false);
  });
  test('unbekannter Slot -> false', () => {
    expect(slotTypErlaubt('g9_t9', 'zauber')).toBe(false);
    expect(slotTypErlaubt(undefined, 'zauber')).toBe(false);
  });
  test('buffKurz / buffAnzeigenSoll', () => {
    expect(regeln.buffKurz('', '2', '')).toBe('+2 Würfel');
    expect(regeln.buffKurz('schaden', '0', '')).toBe('');
    expect(regeln.buffKurz('sonstiges', '', 'Text')).toBe('Text');
    const s = regeln.buffAnzeigenSoll({ 'repeating_gaben_-Ab_buff_wert': '1', kulturmerkmal_buff_art: 'erfolg', kulturmerkmal_buff_wert: '2' });
    expect(s['repeating_gaben_-Ab_buff_anzeige']).toBe('+1 Würfel');
    expect(s.kulturmerkmal_buff_anzeige).toBe('+2 Erfolge');
  });
});

// Feedback 9: GW/W direkt berechnen (Attribut-Aenderung, Opener) statt ueber die K-Scaffold-Cascade je W-Feld.
describe('gwSoll / wFelderSoll (Feedback 9)', () => {
  const { gwSoll, wFelderSoll } = regeln;

  test('gwSoll: GW = FW + Attribut für die angefragten Fertigkeiten', () => {
    const werte = { athletik_fw: '2', staerke: '3', zaehigkeit_fw: '', musik_fw: '4', seele: '1' };
    expect(gwSoll(werte, ['athletik', 'zaehigkeit'])).toEqual({ athletik_gw: 5, zaehigkeit_gw: 3 });
    const alle = gwSoll(werte);
    expect(Object.keys(alle)).toHaveLength(daten.FERTIGKEITEN.length);
    expect(alle.musik_gw).toBe(5);
    expect(gwSoll(werte, ['gibtsnicht'])).toEqual({});
  });

  test('wFelderSoll: W aller Einträge, deren Fertigkeit betroffen ist (Zeilen aus Attributnamen, Schreibweise bleibt)', () => {
    const werte = {
      athletik_fw: '2', staerke: '3', musik_fw: '1', seele: '1',
      'repeating_waffen_-MwAbC1_fertigkeit': 'athletik', 'repeating_waffen_-MwAbC1_w': '0',
      'repeating_waffen_-MwAbC2_fertigkeit': 'musik',
      'repeating_magisch_-MmX_fertigkeit': 'athletik',
      'repeating_grundzauber_-MgX_fertigkeit': 'athletik',
      'repeating_standardzauber_-MsX_fertigkeit': 'athletik',
      'repeating_talentbaeume_-MtX_g3_t1_fertigkeit': 'athletik',
      'repeating_talentbaeume_-MtX_leitfertigkeit': 'athletik', // kein W-Feld
      'repeating_gaben_-MgabeX_fertigkeiten': 'athletik', // Liste, kein W
      'repeating_favwaffen_-MfX_fertigkeit': 'athletik', // Spiegel: eigener Abgleich
      'repeating_waffen_-MwLeer_fertigkeit': '',
    };
    expect(wFelderSoll(werte, ['athletik'])).toEqual({
      'repeating_waffen_-MwAbC1_w': 5,
      'repeating_magisch_-MmX_w': 5,
      'repeating_grundzauber_-MgX_w': 5,
      'repeating_standardzauber_-MsX_w': 5,
      'repeating_talentbaeume_-MtX_g3_t1_w': 5,
    });
    expect(wFelderSoll(werte)).toEqual({
      'repeating_waffen_-MwAbC1_w': 5, 'repeating_waffen_-MwAbC2_w': 2,
      'repeating_magisch_-MmX_w': 5, 'repeating_grundzauber_-MgX_w': 5,
      'repeating_standardzauber_-MsX_w': 5, 'repeating_talentbaeume_-MtX_g3_t1_w': 5,
      'repeating_waffen_-MwLeer_w': 0,
    });
  });
});

// Feedback 4 und 13 (Task 3): Wuerfelsymbole im Chat, Fertigkeitsname nur einmal
describe('wuerfelPlaetze', () => {
  const { wuerfelPlaetze } = regeln;
  const zeichen = (r) => r.plaetze.map((p) => p.zeichen);
  const arten = (r) => r.plaetze.map((p) => p.art);
  test('LEER_ZEICHEN ist ein Null-Breite-Leerzeichen (Platzhalter für leere Felder)', () => {
    expect(regeln.LEER_ZEICHEN).toBe('\u200b');
  });
  test('WUERFEL_PLAETZE ist 30', () => {
    expect(regeln.WUERFEL_PLAETZE).toBe(30);
  });
  test('Wurfreihenfolge bleibt, nur Erfolge (6) haben Art 1', () => {
    const r = wuerfelPlaetze([3, 6, 1, 5, 2], false, false);
    expect(zeichen(r)).toEqual(['⚂', '⚅', '⚀', '⚄', '⚁']);
    expect(arten(r)).toEqual([0, 1, 0, 0, 0]);
    expect(r.rest).toBe('');
  });
  test('Prägung: 5 zählt als Erfolg; Einsen bei kritischem Fehlschlag Art 2', () => {
    expect(arten(wuerfelPlaetze([5, 1, 1], true, true))).toEqual([1, 2, 2]);
  });
  test('ohne kritischen Fehlschlag nie rot', () => {
    expect(arten(wuerfelPlaetze([1, 1, 6], false, false))).toEqual([0, 0, 1]);
  });
  test('ungültige Werte fallen weg', () => {
    const r = wuerfelPlaetze([0, 7, 'x', 2.5, 4], false, false);
    expect(zeichen(r)).toEqual(['⚃']);
  });
  test('leer und undefined', () => {
    expect(wuerfelPlaetze([], false, false)).toEqual({ plaetze: [], rest: '' });
    expect(wuerfelPlaetze(undefined)).toEqual({ plaetze: [], rest: '' });
  });
  test('über 30 Würfel: Rest als Text', () => {
    const r = wuerfelPlaetze(Array(33).fill(6), false, false);
    expect(r.plaetze).toHaveLength(30);
    expect(r.rest).toBe('⚅ ⚅ ⚅');
  });
});

describe('wurfTemplate: Würfelplätze', () => {
  const { wurfTemplate } = regeln;
  const basis = { name: 'Großschwert', fertigkeitKey: 'athletik', fertigkeitName: 'Athletik', gs: null };
  test('je Würfel ein Platz w<i>/k<i>', () => {
    const s = wurfTemplate(basis, {}, 2);
    expect(s).toContain('{{w1=[[0]]}} {{k1=[[0]]}}');
    expect(s).toContain('{{w2=[[0]]}} {{k2=[[0]]}}');
    expect(s).not.toContain('{{w3=');
    expect(s).not.toContain('w_rest');
    expect(s).not.toContain('wuerfel_erfolg');
  });
  test('ohne Würfel keine Plätze', () => {
    expect(wurfTemplate(basis, {}, 0)).not.toContain('{{w1=');
  });
  test('31 Würfel: 30 Plätze plus w_rest', () => {
    const s = wurfTemplate(basis, {}, 31);
    expect(s).toContain('{{k30=[[0]]}}');
    expect(s).not.toContain('w31');
    expect(s).toContain('{{w_rest=[[0]]}}');
  });
  test('Fertigkeitswurf: keine Fertigkeitszeile (Name = Fertigkeit)', () => {
    const s = wurfTemplate({ ...basis, quelle: 'fertigkeit:athletik', name: 'Athletik' }, {}, 2);
    expect(s).toContain('{{name=Athletik}}');
    expect(s).not.toContain('{{fertigkeit=');
    // auch ohne quelle, wenn der Name gleich der Fertigkeit ist
    expect(wurfTemplate({ ...basis, name: 'Athletik' }, {}, 2)).not.toContain('{{fertigkeit=');
    // Fertigkeit als quelle zeigt nie eine Zeile
    expect(wurfTemplate({ ...basis, quelle: 'fertigkeit:athletik' }, {}, 2)).not.toContain('{{fertigkeit=');
  });
  test('Eintrag mit eigener Fertigkeit behält die Fertigkeitszeile', () => {
    expect(wurfTemplate({ ...basis, quelle: 'repeating_waffen_-a' }, {}, 2)).toContain('{{fertigkeit=Athletik}}');
  });
});

// ---- Feedback-Runde 1, Task 4: Regeln und Datenfelder ----
describe('auswerten: Ausgezeichnet ab (Feedback 12)', () => {
  test('Standard 4: 3 gewürfelte Erfolge sind nicht ausgezeichnet, 4 schon', () => {
    expect(auswerten({ wuerfel: [6, 6, 6, 2] }).ausgezeichnet).toBe(false);
    expect(auswerten({ wuerfel: [6, 6, 6, 6] }).ausgezeichnet).toBe(true);
  });
  test('Schwelle 3: 3 gewürfelte Erfolge -> ausgezeichnet; 2 nicht', () => {
    expect(auswerten({ wuerfel: [6, 6, 6, 2], ausgezeichnetAb: 3 }).ausgezeichnet).toBe(true);
    expect(auswerten({ wuerfel: [6, 6, 2, 2], ausgezeichnetAb: '3' }).ausgezeichnet).toBe(false);
  });
  test('erprobt false blockiert weiterhin (R13), Bonus-Erfolge zählen nicht', () => {
    expect(auswerten({ wuerfel: [6, 6, 6], ausgezeichnetAb: 3, erprobt: false }).ausgezeichnet).toBe(false);
    expect(auswerten({ wuerfel: [6, 6, 2], ausgezeichnetAb: 3, bonusErfolge: 2 }).ausgezeichnet).toBe(false);
  });
  test('leer/ungültig/≤ 0 -> 4', () => {
    expect(auswerten({ wuerfel: [6, 6, 6], ausgezeichnetAb: '' }).ausgezeichnet).toBe(false);
    expect(auswerten({ wuerfel: [6, 6, 6, 6], ausgezeichnetAb: 'x' }).ausgezeichnet).toBe(true);
    expect(auswerten({ wuerfel: [6, 2], ausgezeichnetAb: 0 }).ausgezeichnet).toBe(false);
    expect(auswerten({ wuerfel: [6, 6, 6, 6], ausgezeichnetAb: -3 }).ausgezeichnet).toBe(true);
    expect(auswerten({ wuerfel: [6, 6, 6], ausgezeichnetAb: -3 }).ausgezeichnet).toBe(false);
  });
  test('panelOptionen übernimmt ausgezeichnetAb (Standard 4, ≤ 0 -> 4)', () => {
    const { panelOptionen } = regeln;
    expect(panelOptionen([], {}).ausgezeichnetAb).toBe(4);
    expect(panelOptionen([], { ausgezeichnetAb: '3' }).ausgezeichnetAb).toBe(3);
    expect(panelOptionen([], { ausgezeichnetAb: '' }).ausgezeichnetAb).toBe(4);
    expect(panelOptionen([], { ausgezeichnetAb: '0' }).ausgezeichnetAb).toBe(4);
  });
  test('wurfTemplate zeigt die Schwelle nur, wenn sie von 4 abweicht', () => {
    const { wurfTemplate } = regeln;
    const d = { name: 'X', fertigkeitKey: 'athletik', fertigkeitName: 'Athletik' };
    expect(wurfTemplate(d, { ausgezeichnetAb: 3 }, 2)).toContain('{{ausgezeichnet_ab=3}}');
    expect(wurfTemplate(d, { ausgezeichnetAb: 4 }, 2)).not.toContain('ausgezeichnet_ab');
    expect(wurfTemplate(d, { ausgezeichnetAb: 0 }, 2)).not.toContain('ausgezeichnet_ab');
    expect(wurfTemplate(d, {}, 2)).not.toContain('ausgezeichnet_ab');
  });
  test('kapitelRettung: Freitext nur anhängen, wenn kein Stufenname', () => {
    const { kapitelRettung } = regeln;
    expect(kapitelRettung('Kapitel 3', '')).toBe('Kapitel (alt): Kapitel 3');
    expect(kapitelRettung('Kapitel 3', 'Hallo')).toBe('Hallo\nKapitel (alt): Kapitel 3');
    expect(kapitelRettung('Saga', 'Hallo')).toBeNull();
    expect(kapitelRettung('  ', 'Hallo')).toBeNull();
    expect(kapitelRettung(undefined, 'Hallo')).toBeNull();
  });
});

describe('modKandidaten: Parade (Feedback 7)', () => {
  const { modKandidaten } = regeln;
  const W1 = 'repeating_waffen_-MwAbC1_';
  const W2 = 'repeating_waffen_-MwAbC2_';
  const W3 = 'repeating_waffen_-MwAbC3_';
  test('Waffe mit PA ≠ 0 und gleicher Fertigkeit -> "Parade <Waffe>", Würfel, nicht vorausgewählt', () => {
    const werte = {
      [`${W1}name`]: 'Schild', [`${W1}pa`]: '-1', [`${W1}fertigkeit`]: 'geschickwaffen',
      [`${W2}name`]: 'Degen', [`${W2}pa`]: '+2', [`${W2}fertigkeit`]: 'geschickwaffen',
      [`${W3}name`]: 'Keule', [`${W3}pa`]: '0', [`${W3}fertigkeit`]: 'geschickwaffen',
      'repeating_waffen_-MwAbC4_name': 'Axt', 'repeating_waffen_-MwAbC4_pa': '3', 'repeating_waffen_-MwAbC4_fertigkeit': 'wuchtwaffen',
    };
    expect(modKandidaten(werte, 'geschickwaffen')).toEqual([
      {
        quelle: 'repeating_waffen:-MwAbC1', name: 'Parade Schild', anzeige: '-1 Würfel', art: 'wuerfel', wert: -1,
        kosten: 0, kosten_ressource: '', kosten_abziehen: false, kosten_text: '', aktiv: false,
      },
      {
        quelle: 'repeating_waffen:-MwAbC2', name: 'Parade Degen', anzeige: '+2 Würfel', art: 'wuerfel', wert: 2,
        kosten: 0, kosten_ressource: '', kosten_abziehen: false, kosten_text: '', aktiv: false,
      },
    ]);
    expect(modKandidaten(werte, 'wuchtwaffen').map((m) => m.name)).toEqual(['Parade Axt']);
    expect(modKandidaten(werte, 'athletik')).toEqual([]);
  });
  test('leere/ungültige PA, Waffe ohne Name, nach den übrigen Kandidaten', () => {
    const werte = {
      kulturmerkmal_name: 'Wehrhaft', kulturmerkmal_buff_wert: '1', kulturmerkmal_fertigkeiten: 'alle',
      [`${W1}pa`]: '', [`${W1}fertigkeit`]: 'raufen_ringen',
      [`${W2}pa`]: '-', [`${W2}fertigkeit`]: 'raufen_ringen',
      [`${W3}pa`]: '1', [`${W3}fertigkeit`]: 'raufen_ringen',
    };
    expect(modKandidaten(werte, 'raufen_ringen').map((m) => [m.quelle, m.name, m.wert])).toEqual([
      ['kulturmerkmal', 'Wehrhaft', 1],
      ['repeating_waffen:-MwAbC3', 'Parade Waffe', 1],
    ]);
  });
});

describe('Kapitel = Heldenchronik (Feedback 5)', () => {
  test('heldenchronikName: Name der erreichten Stufe', () => {
    const { heldenchronikName } = regeln;
    expect(heldenchronikName(25)).toBe('Gerücht');
    expect(heldenchronikName('')).toBe('Gerücht');
    expect(heldenchronikName(70)).toBe('Geschichte');
    expect(heldenchronikName('150')).toBe('Saga');
    expect(heldenchronikName(400)).toBe('Mythos');
  });
});

describe('Rüstung je Zone: Migration (Feedback 8)', () => {
  const { ruestungMigration } = regeln;
  test('alte Krit/Notiz -> Torso, alte Felder geleert', () => {
    expect(ruestungMigration({ ruestung_krit: 'Brustplatte: 6', ruestung_notiz: 'verbeult' })).toEqual({
      ruestung_torso_krit: 'Brustplatte: 6', ruestung_krit: '',
      ruestung_torso_notiz: 'verbeult', ruestung_notiz: '',
    });
  });
  test('nichts zu tun: alte Felder leer/fehlend -> {} (keine Geisterattribute)', () => {
    expect(ruestungMigration({})).toEqual({});
    expect(ruestungMigration({ ruestung_krit: '', ruestung_notiz: '   ', ruestung_torso_krit: 'x' })).toEqual({});
  });
  test('Torso schon belegt -> nicht überschreiben, alter Wert bleibt erhalten', () => {
    expect(ruestungMigration({ ruestung_krit: 'alt', ruestung_torso_krit: 'neu', ruestung_notiz: 'n' }))
      .toEqual({ ruestung_torso_notiz: 'n', ruestung_notiz: '' });
  });
  test('idempotent: zweiter Lauf auf dem Ergebnis ändert nichts', () => {
    const werte = { ruestung_krit: 'k', ruestung_notiz: 'n' };
    const nach = { ...werte, ...ruestungMigration(werte) };
    expect(ruestungMigration(nach)).toEqual({});
  });
});

describe('W_QUELLE_RX exportiert (Carry-over Task 1)', () => {
  test('passt auf W-Quellen, nicht auf Spiegel/Leitfertigkeit', () => {
    const { W_QUELLE_RX } = regeln;
    expect(W_QUELLE_RX).toBeInstanceOf(RegExp);
    expect(W_QUELLE_RX.test('repeating_waffen_-Mx_fertigkeit')).toBe(true);
    expect(W_QUELLE_RX.test('repeating_talentbaeume_-Mx_g5_t2_fertigkeit')).toBe(true);
    expect(W_QUELLE_RX.test('repeating_favwaffen_-Mx_fertigkeit')).toBe(false);
    expect(W_QUELLE_RX.test('repeating_talentbaeume_-Mx_leitfertigkeit')).toBe(false);
  });
});

describe('NSC-Würfe (NSC-Bogen Task 4)', () => {
  test('nscStartwuerfel: Merkmal Stufe + 3, Angriff Stufe + 3 außer Stufe 1 (5); Stufe leer/0/negativ = 1', () => {
    const { nscStartwuerfel } = regeln;
    expect(nscStartwuerfel(1, 'merkmal')).toBe(4);
    expect(nscStartwuerfel(1, 'angriff')).toBe(5);
    expect(nscStartwuerfel(2, 'angriff')).toBe(5);
    expect(nscStartwuerfel(4, 'angriff')).toBe(7);
    expect(nscStartwuerfel(0, 'merkmal')).toBe(4);
    expect(nscStartwuerfel('', 'angriff')).toBe(5);
    expect(nscStartwuerfel(-3, 'merkmal')).toBe(4);
  });
  test('nscWuerfel: gesetzter Feldwert gilt (auch 0), leer -> Startwert', () => {
    const { nscWuerfel } = regeln;
    expect(nscWuerfel('', 3, 'merkmal')).toBe(6);
    expect(nscWuerfel(undefined, 3, 'merkmal')).toBe(6);
    expect(nscWuerfel(null, 1, 'angriff')).toBe(5);
    expect(nscWuerfel(2, 3, 'merkmal')).toBe(2);
    expect(nscWuerfel('0', 3, 'merkmal')).toBe(0);
  });
  test('istNsc und chatPraefix: /w gm nur im NSC-Modus mit Haken', () => {
    const { istNsc, chatPraefix } = regeln;
    expect(istNsc({ bogen_typ: 'nsc' })).toBe(true);
    expect(istNsc({ bogen_typ: 'spieler' })).toBe(false);
    expect(istNsc({})).toBe(false);
    expect(chatPraefix({ bogen_typ: 'nsc', nsc_fluestern: '1' })).toBe('/w gm ');
    expect(chatPraefix({ bogen_typ: 'nsc', nsc_fluestern: 1 })).toBe('/w gm ');
    expect(chatPraefix({ bogen_typ: 'spieler', nsc_fluestern: '1' })).toBe('');
    expect(chatPraefix({ bogen_typ: 'nsc' })).toBe('');
    expect(chatPraefix({ bogen_typ: 'nsc', nsc_fluestern: '0' })).toBe('');
    expect(chatPraefix({})).toBe('');
  });
  test('Quelle nsc:stufe: parsen, auflösen, aus Knopf', () => {
    expect(regeln.quelleParsen('nsc:stufe')).toEqual({ art: 'nsc', key: 'stufe' });
    expect(regeln.quelleParsen('nsc:')).toBeNull();
    expect(regeln.quelleAufloesen('nsc:stufe', {})).toBe('nsc:stufe');
    expect(regeln.quelleAusKnopf('nsc-stufe-wuerfeln')).toBe('nsc:stufe');
    expect(regeln.quelleAusKnopf('nsc-stufe-panel')).toBe('nsc:stufe');
    expect(regeln.quelleAusKnopf({ trigger: { name: 'clicked:nsc-stufe-wuerfeln' } })).toBe('nsc:stufe');
    // Repeating-Knoepfe der NSC-Zeilen deckt die bestehende Regel ab
    expect(regeln.quelleAusKnopf('repeating_nscmerkmale_-Nm1_merkmal-wuerfeln')).toBe('repeating_nscmerkmale:-Nm1');
    expect(regeln.quelleAusKnopf('repeating_nscangriffe_-Na1_angriff-panel')).toBe('repeating_nscangriffe:-Na1');
  });
  test('wurfTemplate: wuerfelFest ohne Fertigkeit -> Würfel, keine Warnung "Keine Fertigkeit gewählt"', () => {
    const s = regeln.wurfTemplate({ name: 'Biss', fertigkeitKey: '', fertigkeitName: '', wuerfelFest: true }, {}, 5);
    expect(s).toContain('{{erfolge=[[5d6]]}}');
    expect(s).not.toContain('Keine Fertigkeit gewählt');
    expect(s).not.toContain('{{warnung');
    // 0 feste Wuerfel: "Keine Würfel" wie beim Spieler
    expect(regeln.wurfTemplate({ name: 'Biss', wuerfelFest: true }, {}, 0)).toContain('{{warnung=Keine Würfel}}');
    // Spieler-Fall unveraendert
    expect(regeln.wurfTemplate({ name: 'Schlag', fertigkeitKey: '' }, {}, 0)).toContain('Keine Fertigkeit gewählt');
  });
  test('panelTitel: wuerfelFest -> nur der Name', () => {
    expect(regeln.panelTitel({ name: 'Biss', wuerfelFest: true })).toBe('Biss');
    expect(regeln.panelTitel({ name: 'Stufe 3', wuerfelFest: true })).toBe('Stufe 3');
    expect(regeln.panelTitel({ name: 'Schlag', fertigkeitName: '' })).toBe('Schlag – Keine Fertigkeit');
  });
});

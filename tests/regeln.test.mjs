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

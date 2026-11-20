/* Reine Regelfunktionen. Klartext-Skript (kein import/export):
   im Bogen als globale Konstante `regeln` (daten steht davor), in Node per require. */
const regeln = (() => {
  // Im Bogen ist `daten` global (vorher eingebunden), in Node wird es geladen.
  const D = typeof daten !== 'undefined' ? daten : require('./daten.cjs');

  const zahl = (wert) => {
    const n = parseInt(wert, 10);
    return Number.isNaN(n) ? 0 : n;
  };

  const gesamtwert = (fw, attribut) => zahl(fw) + zahl(attribut);
  const initiative = (gwReflexe, gwWahrnehmung) => zahl(gwReflexe) + zahl(gwWahrnehmung);
  const traglast = (gwAthletik, gwZaehigkeit) => zahl(gwAthletik) + zahl(gwZaehigkeit) + 4;

  // Roll20-Checkbox-Werte: '1', 1, 'on', true -> an
  const istAn = (v) => v === '1' || v === 1 || v === 'on' || v === true;
  const fuenfZaehlt = ({ sterbewert, ausbildung, praegung } = {}) =>
    istAn(sterbewert) || istAn(ausbildung) || istAn(praegung);

  // Gesamtwert und Eigenschaften einer Fertigkeit aus einem flachen Werte-Objekt
  // ({athletik_fw, staerke, athletik_sterbewert, ...}); unbekannter Key -> null.
  const fertigkeitWerte = (key, werte = {}) => {
    const f = D.FERTIGKEITEN.find((x) => x.key === key);
    if (!f) return null;
    return {
      gw: gesamtwert(werte[`${key}_fw`], werte[f.attribut]),
      fuenfZaehlt: fuenfZaehlt({
        sterbewert: werte[`${key}_sterbewert`],
        ausbildung: werte[`${key}_ausbildung`],
        praegung: werte[`${key}_praegung`],
      }),
      name: f.name,
    };
  };

  const summeArt = (mods, art) =>
    (mods || []).filter((m) => m && m.art === art).reduce((s, m) => s + zahl(m.wert), 0);

  const wuerfelAnzahl = (basis, mods) => Math.max(0, zahl(basis) + summeArt(mods, 'wuerfel'));

  const modSumme = (mods) => ({
    wuerfel: summeArt(mods, 'wuerfel'),
    erfolg: summeArt(mods, 'erfolg'),
    schaden: summeArt(mods, 'schaden'),
  });

  const auswerten = ({ wuerfel = [], fuenfZaehlt: fuenf = false, sg = 1, bonusErfolge = 0, erprobt = true } = {}) => {
    const sgWert = Math.max(1, zahl(sg));
    const gewuerfelteErfolge = wuerfel.filter((w) => w === 6 || (fuenf && w === 5)).length;
    const einsen = wuerfel.filter((w) => w === 1).length;
    const kritFehlschlag = wuerfel.length > 0 && einsen * 2 >= wuerfel.length;
    const ausgezeichnet = !!erprobt && gewuerfelteErfolge >= 4;
    const bonus = gewuerfelteErfolge >= sgWert ? Math.max(0, zahl(bonusErfolge)) : 0;
    const gesamtErfolge = gewuerfelteErfolge + bonus;
    const gelungen = gesamtErfolge >= sgWert;
    return {
      gewuerfelteErfolge,
      einsen,
      gesamtErfolge,
      gelungen,
      ausgezeichnet,
      kritFehlschlag,
      stufe: gelungen ? 'erfolg' : 'fehlschlag',
    };
  };

  const schaden = (gs, ergebnis, schadensBonus) => {
    const leer = gs === undefined || gs === null || String(gs).trim() === '';
    if (leer || !ergebnis || !ergebnis.gelungen) return null;
    return zahl(gs) + ergebnis.gesamtErfolge + zahl(schadensBonus);
  };

  const rast = (werte = {}, betrag) => {
    const neu = {};
    for (const kuerzel of Object.keys(D.RESSOURCEN)) {
      const aktuell = zahl((werte[kuerzel] || {}).aktuell);
      const max = zahl((werte[kuerzel] || {}).max);
      neu[kuerzel] = aktuell >= max ? aktuell : Math.min(max, aktuell + zahl(betrag));
    }
    return neu;
  };

  const kostenAbziehen = (aktuell, kosten) => {
    const a = zahl(aktuell);
    const k = zahl(kosten);
    return { neu: Math.max(0, a - k), reicht: a >= k };
  };

  // Reine Kostenlogik (Spec 5.4): kostenListe [{wert, ressource, abziehen?}], rpRessource (st/fo/ma/my oder ''),
  // ressourcen {st,fo,ma,my} (aktuelle Werte) -> {neu:{...nur betroffene}, text, warnung}.
  // Eintraege mit abziehen === false zaehlen nicht; RP ohne Wahl wird nicht abgezogen.
  const kostenPlan = (kostenListe, rpRessource, ressourcen = {}) => {
    const KEYS = ['st', 'fo', 'ma', 'my'];
    const summe = {};
    const direkt = {};
    let rpOffen = 0;
    const teile = [];
    const rpTeile = [];
    for (const c of kostenListe || []) {
      if (!c || c.abziehen === false) continue;
      const w = zahl(c.wert);
      if (w <= 0) continue;
      if (KEYS.includes(c.ressource)) {
        if (!(c.ressource in direkt)) teile.push(c.ressource);
        summe[c.ressource] = (summe[c.ressource] || 0) + w;
        direkt[c.ressource] = (direkt[c.ressource] || 0) + w;
      } else if (c.ressource === 'rp') {
        if (KEYS.includes(rpRessource)) {
          summe[rpRessource] = (summe[rpRessource] || 0) + w;
          rpTeile.push(`${w} RP (${String(rpRessource).toUpperCase()})`);
        } else rpOffen += w;
      }
    }
    const neu = {};
    const warnungen = [];
    for (const k of Object.keys(summe)) {
      const r = kostenAbziehen((ressourcen || {})[k], summe[k]);
      neu[k] = r.neu;
      if (!r.reicht) warnungen.push(`Ressource reicht nicht (${k.toUpperCase()})`);
    }
    const text = [
      ...teile.map((k) => `${direkt[k]} ${k.toUpperCase()}`),
      ...rpTeile,
      ...(rpOffen > 0 ? [`${rpOffen} RP (nicht abgezogen)`] : []),
    ].join(', ');
    return { neu, text, warnung: warnungen.join(', ') };
  };

  const heldenchronikStufe = (epGesamt) => {
    const ep = zahl(epGesamt);
    let stufe = D.HELDENCHRONIK[0].key;
    for (const s of D.HELDENCHRONIK) if (ep >= s.ab) stufe = s.key;
    return stufe;
  };

  const keysAusListe = (liste) =>
    String(liste === undefined || liste === null ? '' : liste)
      .split(',').map((s) => s.trim()).filter(Boolean);

  const buffGilt = (fertigkeitenListe, key) => {
    const keys = keysAusListe(fertigkeitenListe);
    return keys.includes('alle') || keys.includes(key);
  };

  const fertigkeitenAnzeige = (liste) => {
    const keys = keysAusListe(liste);
    if (keys.includes('alle')) return 'alle Fertigkeiten';
    return D.FERTIGKEITEN.filter((f) => keys.includes(f.key)).map((f) => f.name).join(', ');
  };

  const quelleParsen = (quelle) => {
    if (typeof quelle !== 'string' || quelle === '') return null;
    if (quelle === 'kulturmerkmal' || quelle === 'volksmerkmal') return { art: 'fest', key: quelle };
    const teile = quelle.split(':');
    if (teile[0] === 'fertigkeit' && teile.length === 2 && teile[1]) return { art: 'fertigkeit', key: teile[1] };
    if (teile[0].startsWith('repeating_') && teile[1]) {
      if (teile.length === 2) return { art: 'repeating', section: teile[0], rowId: teile[1] };
      if (teile.length === 3 && teile[2]) return { art: 'talent', section: teile[0], rowId: teile[1], slot: teile[2] };
    }
    return null;
  };

  // Roll20-Roll-Templates brechen bei }} und ]]; ausserdem werden Inline-Rolls ([[ ]]), Attributaufrufe (@{}),
  // Makros (%{}), Abfragen (?{}) und Chat-Befehle (&{}) aus Nutzertext per HTML-Entity unschaedlich gemacht.
  // Zeilenumbrueche werden zu %NEWLINE%.
  const templateText = (text) =>
    String(text === undefined || text === null ? '' : text)
      .replace(/\}(?=\})/g, '} ')
      .replace(/\[/g, '&#91;')
      .replace(/\]/g, '&#93;')
      .replace(/@/g, '&#64;')
      .replace(/%/g, '&#37;')
      .replace(/&(?=\{)/g, '&#38;')
      .replace(/\?(?=\{)/g, '&#63;')
      .replace(/\r\n|\n/g, '%NEWLINE%');

  // K-Scaffold macht aus Aktionsnamen Bindestriche (act_fertigkeit-raufen-ringen-wuerfeln).
  // Akzeptiert Knopfname oder Trigger-/Event-Objekt ({trigger:{name}} oder {name});
  // liefert die Quelle ('fertigkeit:raufen_ringen') oder null. Spaeter fuer Repeating-Zeilen erweiterbar.
  const quelleAusKnopf = (knopf) => {
    const roh = knopf && typeof knopf === 'object' ? ((knopf.trigger && knopf.trigger.name) || knopf.name) : knopf;
    const name = String(roh || '').replace(/^clicked:/, '').replace(/^act_/, '');
    // Talent-Slot im Baum: repeating_talentbaeume_<rowId>_g1-t3-wuerfeln -> repeating_talentbaeume:<rowId>:g1_t3
    const s = name.match(/^(repeating_[^_]+)_([^_]+)_g(\d)-t(\d)-(?:wuerfeln|panel|text-senden)$/);
    if (s) return `${s[1]}:${s[2]}:g${s[3]}_t${s[4]}`;
    // Knopf in einer Repeating-Zeile: K-Scaffold liefert trigger.name = repeating_<section>_<rowId>_<aktion>
    // (Aktionsname mit Bindestrichen, z. B. repeating_waffen_-Nabc_waffe-wuerfeln).
    const r = name.match(/^(repeating_[^_]+)_([^_]+)_.+-(?:wuerfeln|panel)$/);
    if (r) return `${r[1]}:${r[2]}`;
    // Text-Knopf (In den Chat): Gabe/Talent-Zeile bzw. festes Volks-/Kulturmerkmal
    const t = name.match(/^(repeating_[^_]+)_([^_]+)_text-senden$/);
    if (t) return `${t[1]}:${t[2]}`;
    const fest = name.match(/^(volksmerkmal|kulturmerkmal)-text-senden$/);
    if (fest) return fest[1];
    const m = name.match(/^fertigkeit-(.+)-(?:wuerfeln|panel)$/);
    if (!m) return null;
    const f = D.FERTIGKEITEN.find((x) => x.key.replace(/_/g, '-') === m[1]);
    return f ? `fertigkeit:${f.key}` : null;
  };

  // Zielattribut des Pickers aus dem Knopfnamen: repeating_<sec>_<id>_picker-oeffnen -> repeating_<sec>_<id>_fertigkeiten;
  // <prefix>-picker-oeffnen (feste Felder, Prefix mit _ statt -) -> <prefix>_fertigkeiten.
  const pickerZielAusKnopf = (knopf) => {
    const roh = knopf && typeof knopf === 'object' ? ((knopf.trigger && knopf.trigger.name) || knopf.name) : knopf;
    const name = String(roh || '').replace(/^clicked:/, '').replace(/^act_/, '');
    const r = name.match(/^(repeating_[^_]+_[^_]+_)(.*)picker-oeffnen$/);
    if (r) return `${r[1]}${r[2].replace(/-/g, '_')}fertigkeiten`;
    const f = name.match(/^(.*?)-?picker-oeffnen$/);
    return f ? `${f[1] ? `${f[1].replace(/-/g, '_')}_` : ''}fertigkeiten` : null;
  };

  // W eines wuerfelbaren Eintrags = GW der gewaehlten Fertigkeit (0 ohne Fertigkeit); werte = flaches Attribut-Objekt.
  const fertigkeitW = (key, werte = {}) => {
    const w = fertigkeitWerte(key, werte);
    return w ? w.gw : 0;
  };

  // Picker: Komma-Liste <-> Checkbox-Map {picker_<key>: 0|1, picker_alle: 0|1}
  const pickerAusListe = (liste) => {
    const keys = keysAusListe(liste);
    const alle = keys.includes('alle');
    const m = { picker_alle: alle ? 1 : 0 };
    for (const f of D.FERTIGKEITEN) m[`picker_${f.key}`] = !alle && keys.includes(f.key) ? 1 : 0;
    return m;
  };
  const pickerZuListe = (map = {}) => {
    if (istAn(map.picker_alle)) return 'alle';
    return D.FERTIGKEITEN.filter((f) => istAn(map[`picker_${f.key}`])).map((f) => f.key).join(',');
  };

  const RUESTUNG_ZONEN = ['kopf', 'torso', 'arme', 'beine'];

  // Template-sicherer Feldtext: kein }} / ]], kein haengendes } oder ] vor dem Feldende.
  const feldText = (text) => {
    const t = templateText(text);
    return t.endsWith('}') || t.endsWith(']') ? `${t} ` : t;
  };

  // Kosten automatisch abziehen: Standard AN (leer/undefiniert), nur ausdruecklich aus ('0', 0, false, 'off') ist aus.
  const kostenAbziehenAn = (wert) => {
    if (wert === undefined || wert === null || wert === '') return true;
    return istAn(wert);
  };

  // Chat-String fuer reine Text-Eintraege (Gabe Typ Text, Volksmerkmal, Text-Talente): Name, optional Typ, Beschreibung. Kein Wurf.
  const textTemplate = (name, beschreibung, typText) => {
    const t = ['&{template:cva}', `{{name=${feldText(name)}}}`];
    if (typText) t.push(`{{info=${feldText(typText)}}}`);
    if (beschreibung !== undefined && beschreibung !== null && String(beschreibung) !== '') {
      t.push(`{{beschreibung=${feldText(beschreibung)}}}`);
    }
    return t.join(' ');
  };

  // ---- Talente (Task 9) ----

  // Die 18 Slots eines Talentbaums in Anzeige-Reihenfolge: {grad, nr, slot:'g1_t1', prefix:'g1_t1_', typen}.
  const talentSlots = () => D.TALENT_GRADE.flatMap(({ grad, anzahl, typen }) =>
    Array.from({ length: anzahl }, (_, i) => ({
      grad, nr: i + 1, slot: `g${grad}_t${i + 1}`, prefix: `g${grad}_t${i + 1}_`, typen: [...typen],
    })));

  // Row-IDs einer Section aus Attributnamen (repeating_<sec>_<id>_<feld>), Schreibweise wie geladen,
  // ohne Duplikate (Vergleich ohne Gross-/Kleinschreibung). Ersatz fuer K-Scaffolds `sections` (Ruling R9).
  const zeilenIds = (namen, section) => {
    const praefix = `${section}_`.toLowerCase();
    const ids = [];
    const gesehen = new Set();
    for (const n of namen || []) {
      if (!String(n).toLowerCase().startsWith(praefix)) continue;
      const id = String(n).slice(praefix.length).split('_')[0];
      if (!id || gesehen.has(id.toLowerCase())) continue;
      gesehen.add(id.toLowerCase());
      ids.push(id);
    }
    return ids;
  };

  // Unter-Tab-Zustand: aktiv = 'grundzauber' oder eine vorhandene Row-ID (Schreibweise aus ids);
  // ist = {id: 0|1} fuer jede Zeile. Unbekannte/geloeschte IDs fallen auf Grundzauber zurueck.
  const talentTabZustand = (aktiv, ids) => {
    const gesucht = String(aktiv === undefined || aktiv === null ? '' : aktiv).toLowerCase();
    const treffer = (ids || []).find((id) => id.toLowerCase() === gesucht);
    const ist = {};
    for (const id of ids || []) ist[id] = id === treffer ? 1 : 0;
    return { aktiv: treffer || 'grundzauber', ist };
  };

  // Name fuer einen neuen Baum: hoechste vorhandene Nummer "Talentbaum N" + 1 (nach Loeschen keine Duplikate).
  const neuerTalentbaumName = (namen) => {
    let max = 0;
    for (const n of namen || []) {
      const m = String(n === undefined || n === null ? '' : n).trim().match(/^talentbaum\s+(\d+)$/i);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    return `Talentbaum ${max + 1}`;
  };

  const gsGesetzt = (gs) => gs !== undefined && gs !== null && String(gs).trim() !== '';

  // Welche Ergebnis-Kaesten das Template zeigt (Spec 5.1.8, Ruling R7), jeweils 0/1.
  const ergebnisFlags = (e = {}) => {
    const krit = !!e.kritFehlschlag;
    const gelungen = !!e.gelungen;
    const ausgezeichnet = !!e.ausgezeichnet;
    return {
      kritfehlschlag: krit ? 1 : 0,
      ausgezeichnet: ausgezeichnet ? 1 : 0,
      fehlschlag: !gelungen && !krit ? 1 : 0,
      erfolg: gelungen && !ausgezeichnet ? 1 : 0,
    };
  };

  const vorzeichen = (w) => (zahl(w) > 0 ? `+${zahl(w)}` : `${zahl(w)}`);

  // Baut den Chat-String fuer das Roll-Template cva (rein; die Wuerfelzahl wird uebergeben).
  const wurfTemplate = (daten = {}, optionen = {}, anzahl = 0) => {
    const n = Math.max(0, zahl(anzahl));
    const t = ['&{template:cva}', `{{name=${feldText(daten.name)}}}`];
    if (daten.fertigkeitName) t.push(`{{fertigkeit=${feldText(daten.fertigkeitName)}}}`);
    t.push(n > 0 ? `{{erfolge=[[${n}d6]]}}` : '{{erfolge=[[0]]}}');
    t.push('{{fehlschlag=[[0]]}} {{erfolg=[[0]]}} {{ausgezeichnet=[[0]]}} {{kritfehlschlag=[[0]]}}');
    if (gsGesetzt(daten.gs)) t.push('{{schaden=[[0]]}}');
    const warnungen = [];
    if (!daten.fertigkeitKey) warnungen.push('Keine Fertigkeit gewählt');
    else if (n === 0) warnungen.push('Keine Würfel');
    if (optionen.warnung) warnungen.push(optionen.warnung);
    if (warnungen.length) t.push(`{{warnung=${feldText(warnungen.join(', '))}}}`);
    const sg = Math.max(1, zahl(optionen.sg));
    if (sg !== 1) t.push(`{{sg=${sg}}}`);
    const mods = (optionen.mods || []).filter(Boolean)
      .map((m) => `${m.name ? `${m.name} ` : ''}${vorzeichen(m.wert)}`);
    if (mods.length) t.push(`{{mods=${feldText(mods.join(', '))}}}`);
    // Kostentext kommt vorberechnet aus kostenPlan (optionen.kostenText).
    if (optionen.kostenText) t.push(`{{kosten=${feldText(optionen.kostenText)}}}`);
    if (daten.beschreibung) t.push(`{{beschreibung=${feldText(daten.beschreibung)}}}`);
    return t.join(' ');
  };

  return {
    zahl, gesamtwert, initiative, traglast, fuenfZaehlt, wuerfelAnzahl, modSumme,
    auswerten, schaden, rast, kostenAbziehen, kostenPlan, heldenchronikStufe, buffGilt,
    fertigkeitenAnzeige, quelleParsen, templateText, fertigkeitWerte,
    quelleAusKnopf, wurfTemplate, ergebnisFlags, gsGesetzt, istAn,
    fertigkeitW, pickerZielAusKnopf, feldText, textTemplate, kostenAbziehenAn, pickerAusListe, pickerZuListe, RUESTUNG_ZONEN,
    talentSlots, zeilenIds, talentTabZustand, neuerTalentbaumName,
  };
})();

if (typeof module !== 'undefined') module.exports = regeln;

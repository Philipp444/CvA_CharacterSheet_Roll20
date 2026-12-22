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
  const initiative = (gwReflexe, gwWahrnehmung, mod = 0) => zahl(gwReflexe) + zahl(gwWahrnehmung) + zahl(mod);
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

  // Schwelle "Ausgezeichnet ab" (Feedback 12): leer/ungueltig/<= 0 -> 4.
  const AUSGEZEICHNET_AB = 4;
  const ausgezeichnetSchwelle = (wert) => {
    const n = parseInt(wert, 10);
    return Number.isNaN(n) || n <= 0 ? AUSGEZEICHNET_AB : n;
  };

  // bonusErfolge: Zahl oder Liste einzelner Erfolg-Modifikatoren (Buffs, freies Feld). Ruling R12: negative Werte
  // gelten immer, positive nur, wenn die gewuerfelten Erfolge den SG schon erreichen (Spec 5.1.7); Gesamt min 0,
  // Gelingen auf dem reduzierten Gesamt. Ausgezeichnet nur aus gewuerfelten Erfolgen, unabhaengig vom SG (R13).
  // ausgezeichnetAb (Feedback 12): Schwelle fuer den ausgezeichneten Erfolg, Standard 4 (weisser Wuerfel immer 4).
  const auswerten = ({
    wuerfel = [], fuenfZaehlt: fuenf = false, sg = 1, bonusErfolge = 0, erprobt = true, ausgezeichnetAb = AUSGEZEICHNET_AB,
  } = {}) => {
    const sgWert = Math.max(1, zahl(sg));
    const gewuerfelteErfolge = wuerfel.filter((w) => w === 6 || (fuenf && w === 5)).length;
    const einsen = wuerfel.filter((w) => w === 1).length;
    const kritFehlschlag = wuerfel.length > 0 && einsen * 2 >= wuerfel.length;
    const ausgezeichnet = !!erprobt && gewuerfelteErfolge >= ausgezeichnetSchwelle(ausgezeichnetAb);
    const boni = (Array.isArray(bonusErfolge) ? bonusErfolge : [bonusErfolge]).map(zahl);
    const plus = boni.filter((b) => b > 0).reduce((s, b) => s + b, 0);
    const minus = boni.filter((b) => b < 0).reduce((s, b) => s + b, 0);
    const bonus = (gewuerfelteErfolge >= sgWert ? plus : 0) + minus;
    const gesamtErfolge = Math.max(0, gewuerfelteErfolge + bonus);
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

  // Kapitel = Name der erreichten Heldenchronik-Stufe (Feedback 5)
  const heldenchronikName = (epGesamt) => {
    const key = heldenchronikStufe(epGesamt);
    return D.HELDENCHRONIK.find((s) => s.key === key).name;
  };

  // Kapitel-Freitext retten: Steht in `kapitel` etwas, das kein Stufenname ist, wird es vor dem Ueberschreiben
  // als "Kapitel (alt): <Text>" an die Notizen gehaengt. Liefert den neuen Notizen-Text oder null (nichts zu tun).
  const kapitelRettung = (kapitel, notizen) => {
    const k = txt(kapitel).trim();
    if (!k || D.HELDENCHRONIK.some((s) => s.name === k)) return null;
    const zeile = `Kapitel (alt): ${k}`;
    const n = txt(notizen);
    return n.trim() ? `${n}\n${zeile}` : zeile;
  };

  // Ruestung je Zone (Feedback 8): alte globale ruestung_krit/ruestung_notiz einmalig in die Zone Torso uebernehmen,
  // wenn dort noch nichts steht; die alten Felder werden dann geleert. Nichts zu tun -> {} (keine Geisterattribute).
  const ruestungMigration = (werte = {}) => {
    const t = (v) => (v === undefined || v === null ? '' : String(v));
    const neu = {};
    for (const f of ['krit', 'notiz']) {
      const alt = t(werte[`ruestung_${f}`]);
      if (!alt.trim() || t(werte[`ruestung_torso_${f}`]).trim()) continue;
      neu[`ruestung_torso_${f}`] = alt;
      neu[`ruestung_${f}`] = '';
    }
    return neu;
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
    // NSC-Stufe-Wurf (NSC-Bogen): feste Quelle ohne Zeile
    if (quelle === 'nsc:stufe') return { art: 'nsc', key: 'stufe' };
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
    // NSC-Stufe-Wurf (+wuerfelKnoepfe({name:'nsc_stufe'}) -> nsc-stufe-wuerfeln / nsc-stufe-panel)
    if (/^nsc-stufe-(?:wuerfeln|panel)$/.test(name)) return 'nsc:stufe';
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

  // ---- GW und W direkt berechnen (Feedback 9) ----
  // Statt je W-Feld einen Cascade-Eintrag abzuarbeiten (K-Scaffold rekursiv -> Stack-Ueberlauf bei Attribut-Aenderungen),
  // rechnen Sheetworker die Soll-Werte hier aus und schreiben nur Abweichungen.

  // {<key>_gw: FW + Attribut} fuer die Fertigkeiten `keys` (Standard: alle 36); unbekannte Keys fallen weg.
  const gwSoll = (werte = {}, keys) => {
    const soll = {};
    for (const f of D.FERTIGKEITEN) {
      if (!keys || keys.includes(f.key)) soll[`${f.key}_gw`] = fertigkeitW(f.key, werte);
    }
    return soll;
  };

  // W-Felder wuerfelbarer Eintraege: <prefix>w = GW der in <prefix>fertigkeit gewaehlten Fertigkeit.
  // Zeilen kommen aus den Attributnamen (Ruling R9), die Schreibweise der Row-ID bleibt erhalten.
  // Spiegelzeilen (fav*) gleicht der Favoriten-Abgleich selbst ab.
  const W_QUELLE_RX = /^((?:repeating_(?:waffen|magisch|grundzauber|standardzauber)_[^_]+_)|(?:repeating_talentbaeume_[^_]+_g[1-5]_t[1-4]_))fertigkeit$/i;
  // keys: nur Eintraege mit diesen Fertigkeiten (Standard: alle Eintraege, auch ohne Fertigkeit -> W 0).
  const wFelderSoll = (werte = {}, keys) => {
    const soll = {};
    for (const name of Object.keys(werte)) {
      const m = name.match(W_QUELLE_RX);
      if (!m) continue;
      const key = txt(werte[name]).trim().toLowerCase();
      if (keys && !keys.includes(key)) continue;
      soll[`${m[1]}w`] = fertigkeitW(key, werte);
    }
    return soll;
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

  // Gemeinsame Typ-Regel der Talent-Slots: ein Slot (Objekt aus talentSlots() oder Slot-Key wie 'g1_t1') zaehlt nur mit
  // einem im Grad erlaubten, nicht leeren Typ (Grad 3: nur passiv; sonst boni/text/zauber). Unbekannter Slot -> false.
  const slotTypErlaubt = (slot, typ) => {
    const s = typeof slot === 'string' ? talentSlots().find((x) => x.slot === slot) : slot;
    const t = txt(typ);
    return !!s && !!t && t !== 'leer' && s.typen.includes(t);
  };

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

  // Unsichtbarer Platzhalter fuer leere Wuerfelgruppen im Chat: Roll20 zeigte bei '' sonst womoeglich den Platzhalterwert 0.
  const LEER_ZEICHEN = '\u200b';

  // Wuerfel als Unicode-Wuerfelzeichen fuer den Chat, je Wuerfel ein Platz in Wurfreihenfolge (keine Sortierung).
  // Warum Plaetze: Roll20 kann im Roll-Template nur einen ganzen computed-Wert faerben, nicht Teile eines Textes.
  // Darum bekommt jeder Wuerfel ein eigenes Zeichen-Feld w<i> und ein Art-Feld k<i> (0 normal, 1 Erfolg,
  // 2 Eins bei kritischem Fehlschlag); das Template waehlt je Platz die Klasse. Die erste Stelle ist die
  // Trefferzone (Regel des Teams) und wird vom Template hervorgehoben, daher ist die Reihenfolge wichtig.
  // Ungueltige Werte (nicht ganzzahlig 1..6) fallen weg. Ab dem 31. Wuerfel: Zeichen als Text in `rest`.
  const WUERFEL_ZEICHEN = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const WUERFEL_PLAETZE = 30;
  const wuerfelPlaetze = (wuerfel = [], fuenfZaehlt = false, kritFehlschlag = false) => {
    const gueltig = (Array.isArray(wuerfel) ? wuerfel : []).map(Number)
      .filter((w) => Number.isInteger(w) && w >= 1 && w <= 6);
    const art = (w) => (w === 6 || (!!fuenfZaehlt && w === 5) ? 1 : (w === 1 && !!kritFehlschlag ? 2 : 0));
    return {
      plaetze: gueltig.slice(0, WUERFEL_PLAETZE).map((w) => ({ zeichen: WUERFEL_ZEICHEN[w], art: art(w) })),
      rest: gueltig.slice(WUERFEL_PLAETZE).map((w) => WUERFEL_ZEICHEN[w]).join(' '),
    };
  };

  // Fertigkeitszeile nur, wenn sie etwas anderes sagt als der Name (Feedback 13): nicht bei Fertigkeitswuerfen.
  const fertigkeitZeigen = (daten = {}) => !!daten.fertigkeitName
    && !String(daten.quelle || '').startsWith('fertigkeit:') && daten.fertigkeitName !== daten.name;

  const vorzeichen = (w) => (zahl(w) > 0 ? `+${zahl(w)}` : `${zahl(w)}`);

  // Baut den Chat-String fuer das Roll-Template cva (rein; die Wuerfelzahl wird uebergeben).
  const wurfTemplate = (daten = {}, optionen = {}, anzahl = 0) => {
    const n = Math.max(0, zahl(anzahl));
    const t = ['&{template:cva}', `{{name=${feldText(daten.name)}}}`];
    if (fertigkeitZeigen(daten)) t.push(`{{fertigkeit=${feldText(daten.fertigkeitName)}}}`);
    t.push(n > 0 ? `{{erfolge=[[${n}d6]]}}` : '{{erfolge=[[0]]}}');
    // Platzhalter je Wuerfelplatz (Werte aus finishRoll: computed::w<i> Zeichen, computed::k<i> Art), Rest ab Platz 31
    for (let i = 1; i <= Math.min(n, WUERFEL_PLAETZE); i++) t.push(`{{w${i}=[[0]]}} {{k${i}=[[0]]}}`);
    if (n > WUERFEL_PLAETZE) t.push('{{w_rest=[[0]]}}');
    t.push('{{fehlschlag=[[0]]}} {{erfolg=[[0]]}} {{ausgezeichnet=[[0]]}} {{kritfehlschlag=[[0]]}}');
    if (gsGesetzt(daten.gs)) t.push('{{schaden=[[0]]}}');
    const warnungen = [];
    // NSC-Wuerfe (wuerfelFest) tragen ihre Wuerfelzahl selbst und haben keine Fertigkeit
    if (!daten.fertigkeitKey && !daten.wuerfelFest) warnungen.push('Keine Fertigkeit gewählt');
    else if (n === 0) warnungen.push('Keine Würfel');
    if (optionen.warnung) warnungen.push(optionen.warnung);
    if (warnungen.length) t.push(`{{warnung=${feldText(warnungen.join(', '))}}}`);
    const sg = Math.max(1, zahl(optionen.sg));
    if (sg !== 1) t.push(`{{sg=${sg}}}`);
    // Schwelle "Ausgezeichnet ab" nur zeigen, wenn sie vom Standard 4 abweicht
    const ab = ausgezeichnetSchwelle(optionen.ausgezeichnetAb);
    if (ab !== AUSGEZEICHNET_AB) t.push(`{{ausgezeichnet_ab=${ab}}}`);
    // Panel-Mods bringen ihre Anzeige mit ("+2 Würfel", Sonstiges: nur Text); sonst Vorzeichen-Wert.
    const mods = (optionen.mods || []).filter(Boolean)
      .map((m) => [m.name, m.anzeige !== undefined && m.anzeige !== null ? String(m.anzeige) : vorzeichen(m.wert)].filter(Boolean).join(' '));
    if (mods.length) t.push(`{{mods=${feldText(mods.join(', '))}}}`);
    // Kostentext kommt vorberechnet aus kostenPlan (optionen.kostenText).
    if (optionen.kostenText) t.push(`{{kosten=${feldText(optionen.kostenText)}}}`);
    if (daten.beschreibung) t.push(`{{beschreibung=${feldText(daten.beschreibung)}}}`);
    return t.join(' ');
  };

  // ---- Favoriten-Spiegel im Kampf-Tab (Task 12, Spec 6.3) ----
  // Spiegel-Sections und ihre Anzeige-Felder (ohne `quelle`, die jede Zeile zusaetzlich traegt).
  // Section-Namen ohne Unterstrich: Roll20 zerlegt repeating_<section>_<id>_<feld> am Unterstrich
  // (und K-Scaffold per /repeating_[^_]+/), "repeating_fav_waffen" waere dort Section "fav".
  // `aktion` (wurf|text|artefakt|keine) steuert per CSS, welche Knoepfe die Spiegelzeile zeigt.
  const SPIEGEL_FELDER = {
    repeating_favwaffen: ['name', 'ap', 'pa', 'gs', 'rw', 'gk', 'kx', 'modifikatoren', 'w', 'typ_text', 'aktion'],
    repeating_favtalente: ['name', 'kosten_text', 'ap', 'gs', 'rw', 'schadensart', 'w', 'beschreibung', 'typ_text', 'erlernt', 'aktion'],
    repeating_favverbrauch: ['name', 'anzahl', 'beschreibung', 'typ_text', 'aktion'],
    repeating_favmagisch: ['typ', 'name', 'kosten_text', 'ap', 'gs', 'rw', 'schadensart', 'w', 'info', 'beschreibung', 'typ_text', 'aktion'],
  };
  // Quellen mit Favoriten-Stern (Repeating Sections) und feste Eintraege
  const FAVORIT_SECTIONS = ['repeating_waffen', 'repeating_verbrauch', 'repeating_magisch', 'repeating_gaben', 'repeating_grundzauber', 'repeating_talentbaeume'];
  const FAVORIT_FEST = ['kulturmerkmal', 'volksmerkmal'];
  const MAGISCH_TYPEN = { talisman: 'Talisman', glyphe: 'Glyphe', artefakt: 'Artefakt', relikt: 'Relikt' };

  const txt = (v) => (v === undefined || v === null ? '' : String(v));

  // Row-IDs in Anzeige-Reihenfolge: zuerst laut _reporder (Komma-String oder Array, beliebige Schreibweise;
  // fehlende IDs ignoriert), danach die uebrigen in Ladereihenfolge. Schreibweise kommt aus ids.
  const zeilenReihenfolge = (ids, reporder) => {
    const liste = Array.isArray(reporder) ? reporder : txt(reporder).split(',');
    const rest = [...(ids || [])];
    const sortiert = [];
    for (const r of liste) {
      const i = rest.findIndex((id) => id.toLowerCase() === txt(r).trim().toLowerCase());
      if (i >= 0) sortiert.push(...rest.splice(i, 1));
    }
    return [...sortiert, ...rest];
  };

  // Abgleich Soll (gewuenschte Spiegel-Eintraege) gegen Ist (vorhandene Spiegelzeilen), Quelle ohne
  // Gross-/Kleinschreibung verglichen. Doppelte Ist-Zeilen und Zeilen ohne/unbekannte Quelle werden entfernt;
  // aktualisieren traegt die Quelle in Soll-Schreibweise.
  const spiegelDiff = (soll = [], ist = []) => {
    const norm = (q) => txt(q).toLowerCase();
    const gewuenscht = new Set((soll || []).map((s) => norm(s.quelle)));
    const frei = new Map();
    const entfernen = [];
    for (const z of ist || []) {
      const n = norm(z.quelle);
      if (!n || !gewuenscht.has(n) || frei.has(n)) entfernen.push(z.rowId);
      else frei.set(n, z.rowId);
    }
    const hinzufuegen = [];
    const aktualisieren = [];
    const erledigt = new Set();
    for (const s of soll || []) {
      const n = norm(s.quelle);
      if (erledigt.has(n)) continue;
      erledigt.add(n);
      if (frei.has(n)) aktualisieren.push({ rowId: frei.get(n), quelle: s.quelle });
      else hinzufuegen.push(s.quelle);
    }
    return { entfernen, hinzufuegen, aktualisieren };
  };

  // Lesezugriff ohne Gross-/Kleinschreibung auf ein flaches Werte-Objekt
  const leser = (werte = {}) => {
    const klein = {};
    for (const k of Object.keys(werte || {})) klein[k.toLowerCase()] = werte[k];
    return (name) => klein[String(name).toLowerCase()];
  };

  const kostenText = (kosten, ressource) =>
    (zahl(kosten) > 0 ? `${zahl(kosten)} ${(txt(ressource) || 'st').toUpperCase()}` : '');

  // Kurztext eines Buffs: "+1 Würfel (Athletik)", "Sonstiges-Text (alle Fertigkeiten)"
  const buffInfo = (g, p) => {
    const art = txt(g(`${p}buff_art`)) || 'wuerfel';
    const einheit = { wuerfel: 'Würfel', erfolg: 'Erfolg', schaden: 'Schaden' }[art];
    const wert = zahl(g(`${p}buff_wert`));
    const kern = einheit ? (wert ? `${vorzeichen(wert)} ${einheit}` : '') : txt(g(`${p}buff_text`));
    const fert = fertigkeitenAnzeige(g(`${p}fertigkeiten`));
    return [kern, fert ? `(${fert})` : ''].filter(Boolean).join(' ');
  };

  // Row-IDs einer Section in Anzeige-Reihenfolge aus einem flachen Werte-Objekt (g = leser(werte)).
  const zeilenAus = (werte, g) => (section) => zeilenReihenfolge(zeilenIds(Object.keys(werte || {}), section), g(`_reporder_${section}`));

  // Gewuenschte Spiegelzeilen aus einem flachen Attribut-Objekt (rein): je Spiegel-Section eine Liste
  // {quelle, ...Anzeige-Felder} in Quell-Reihenfolge. W wird aus FW + Attribut berechnet (wie berechneW),
  // damit der Spiegel nie einen veralteten berechneten Wert kopiert.
  const favoritenSoll = (werte = {}) => {
    const g = leser(werte);
    const zeilen = zeilenAus(werte, g);
    const wVon = (key) => fertigkeitW(txt(key), Object.fromEntries(
      D.FERTIGKEITEN.filter((f) => f.key === key).flatMap((f) => [[`${f.key}_fw`, g(`${f.key}_fw`)], [f.attribut, g(f.attribut)]]),
    ));
    const eintrag = (section, quelle, felder) => {
      const e = { quelle };
      for (const f of SPIEGEL_FELDER[section]) e[f] = felder[f] === undefined || felder[f] === null ? '' : felder[f];
      return e;
    };
    const soll = {};
    for (const s of Object.keys(SPIEGEL_FELDER)) soll[s] = [];

    for (const id of zeilen('repeating_waffen')) {
      const p = `repeating_waffen_${id}_`;
      if (!istAn(g(`${p}favorit`))) continue;
      const f = {};
      for (const k of ['ap', 'pa', 'gs', 'rw', 'gk', 'kx', 'modifikatoren']) f[k] = txt(g(p + k));
      soll.repeating_favwaffen.push(eintrag('repeating_favwaffen', `repeating_waffen:${id}`, {
        ...f, name: txt(g(`${p}name`)) || 'Waffe', w: wVon(g(`${p}fertigkeit`)), typ_text: 'Waffe', aktion: 'wurf',
      }));
    }

    for (const id of zeilen('repeating_verbrauch')) {
      const p = `repeating_verbrauch_${id}_`;
      if (!istAn(g(`${p}favorit`))) continue;
      const anzahl = g(`${p}anzahl`);
      soll.repeating_favverbrauch.push(eintrag('repeating_favverbrauch', `repeating_verbrauch:${id}`, {
        name: txt(g(`${p}name`)) || 'Verbrauchsgegenstand', anzahl: anzahl === undefined ? '1' : txt(anzahl),
        beschreibung: txt(g(`${p}beschreibung`)), typ_text: 'Verbrauchsgegenstand', aktion: 'keine',
      }));
    }

    for (const id of zeilen('repeating_magisch')) {
      const p = `repeating_magisch_${id}_`;
      if (!istAn(g(`${p}favorit`))) continue;
      const typ = MAGISCH_TYPEN[txt(g(`${p}typ`))] ? txt(g(`${p}typ`)) : 'talisman';
      const f = {
        typ, name: txt(g(`${p}name`)) || 'Gegenstand', beschreibung: txt(g(`${p}beschreibung`)), typ_text: MAGISCH_TYPEN[typ], aktion: 'keine',
      };
      if (typ === 'talisman' || typ === 'artefakt') {
        f.kosten_text = kostenText(g(`${p}kosten`), g(`${p}kosten_ressource`));
        f.ap = txt(g(`${p}ap`));
      }
      if (typ === 'talisman') {
        for (const k of ['gs', 'rw', 'schadensart']) f[k] = txt(g(p + k));
        f.w = wVon(g(`${p}fertigkeit`));
        f.aktion = 'wurf';
      } else if (typ === 'artefakt') {
        const text = txt(g(`${p}verwendungen_text`));
        f.info = `Verwendungen: ${zahl(g(`${p}verwendungen`))}/${zahl(g(`${p}verwendungen_max`))}${text ? ` (${text})` : ''}`;
        f.aktion = 'artefakt';
      } else {
        const lade = typ === 'glyphe'
          ? [txt(g(`${p}ladekosten`)) && `Ladekosten: ${txt(g(`${p}ladekosten`))}`, txt(g(`${p}ladezeitpunkt`)) && `Ladezeitpunkt: ${txt(g(`${p}ladezeitpunkt`))}`]
          : [];
        f.info = [buffInfo(g, p), ...lade].filter(Boolean).join(' · ');
      }
      soll.repeating_favmagisch.push(eintrag('repeating_favmagisch', `repeating_magisch:${id}`, f));
    }

    // Gaben/Talente: Talente aller Baeume (Baum-, dann Slot-Reihenfolge), Gaben, Kulturmerkmal, Volksmerkmal, Grundzauber.
    const TA = 'repeating_favtalente';
    for (const id of zeilen('repeating_talentbaeume')) {
      for (const s of talentSlots()) {
        const p = `repeating_talentbaeume_${id}_${s.prefix}`;
        const typ = txt(g(`${p}typ`)) || 'leer';
        if (!istAn(g(`${p}favorit`)) || !slotTypErlaubt(s, typ)) continue;
        const erlernt = istAn(g(`${p}erlernt`));
        const f = {
          name: txt(g(`${p}name`)) || 'Talent', beschreibung: txt(g(`${p}beschreibung`)), typ_text: D.TALENT_TYPEN[typ],
          erlernt: erlernt ? 1 : 0, aktion: erlernt && (typ === 'zauber' || typ === 'text') ? 'wurf' : 'keine',
        };
        if (typ !== 'passiv') {
          f.kosten_text = kostenText(g(`${p}kosten`), g(`${p}kosten_ressource`));
          f.ap = txt(g(`${p}ap`));
        }
        if (typ === 'zauber') for (const k of ['gs', 'rw', 'schadensart']) f[k] = txt(g(p + k));
        if (typ === 'zauber' || typ === 'text') f.w = wVon(g(`${p}fertigkeit`));
        soll[TA].push(eintrag(TA, `repeating_talentbaeume:${id}:${s.slot}`, f));
      }
    }
    for (const id of zeilen('repeating_gaben')) {
      const p = `repeating_gaben_${id}_`;
      if (!istAn(g(`${p}favorit`))) continue;
      soll[TA].push(eintrag(TA, `repeating_gaben:${id}`, {
        name: txt(g(`${p}name`)) || 'Gabe', beschreibung: txt(g(`${p}beschreibung`)), typ_text: 'Gabe', erlernt: 1,
        aktion: txt(g(`${p}typ`)) === 'text' ? 'text' : 'keine',
      }));
    }
    for (const key of FAVORIT_FEST) {
      if (!istAn(g(`${key}_favorit`))) continue;
      const typText = key === 'kulturmerkmal' ? 'Kulturmerkmal' : 'Volksmerkmal';
      soll[TA].push(eintrag(TA, key, {
        name: txt(g(`${key}_name`)) || typText, beschreibung: txt(g(`${key}_beschreibung`)), typ_text: typText, erlernt: 1, aktion: 'text',
      }));
    }
    for (const id of zeilen('repeating_grundzauber')) {
      const p = `repeating_grundzauber_${id}_`;
      if (!istAn(g(`${p}favorit`))) continue;
      soll[TA].push(eintrag(TA, `repeating_grundzauber:${id}`, {
        name: txt(g(`${p}name`)) || 'Grundzauber', kosten_text: kostenText(g(`${p}kosten`), g(`${p}kosten_ressource`)),
        w: wVon(g(`${p}fertigkeit`)), beschreibung: txt(g(`${p}beschreibung`)), typ_text: 'Grundzauber', erlernt: 1, aktion: 'wurf',
      }));
    }
    return soll;
  };

  // Loest die Quelle einer Spiegelzeile gegen die geladenen Attribute auf: vorhandener Eintrag -> Quelle in
  // geladener Schreibweise der Row-ID; geloeschte Zeile, geleerter Talent-Slot (Typ leer oder im Slot nicht erlaubt, wie favoritenSoll) oder Unsinn -> null.
  const quelleAufloesen = (quelle, werte = {}) => {
    const q = quelleParsen(quelle);
    if (!q) return null;
    if (q.art === 'fest' || q.art === 'fertigkeit' || q.art === 'nsc') return quelle;
    const id = zeilenIds(Object.keys(werte || {}), q.section).find((x) => x.toLowerCase() === q.rowId.toLowerCase());
    if (!id) return null;
    if (q.art === 'repeating') return `${q.section}:${id}`;
    const slot = talentSlots().find((s) => s.slot === q.slot);
    const typ = txt(leser(werte)(`${q.section}_${id}_${q.slot}_typ`)) || 'leer';
    if (q.section !== 'repeating_talentbaeume' || !slotTypErlaubt(slot, typ)) return null;
    return `${q.section}:${id}:${q.slot}`;
  };

  // Attributname des Favoriten-Sterns an der Quelle (fuer den Stern im Spiegel)
  const favoritAttribut = (quelle) => {
    const q = quelleParsen(quelle);
    if (!q) return null;
    if (q.art === 'fest') return `${q.key}_favorit`;
    if (q.art === 'repeating') return `${q.section}_${q.rowId}_favorit`;
    if (q.art === 'talent') return `${q.section}_${q.rowId}_${q.slot}_favorit`;
    return null;
  };

  // Loest eine Aenderung dieses Attributs einen Favoriten-Abgleich aus? Anzeige-relevante Felder der Quellen
  // und FW/Attribute (W). Der Stern selbst laeuft ueber favoritUmschalten (eigener Trigger), Spiegel nie.
  const AUSLOESER_FELDER = new Set(['name', 'ap', 'pa', 'gs', 'rw', 'gk', 'kx', 'modifikatoren', 'fertigkeit', 'kosten',
    'kosten_ressource', 'schadensart', 'beschreibung', 'typ', 'erlernt', 'anzahl', 'verwendungen', 'verwendungen_max',
    'verwendungen_text', 'buff_art', 'buff_wert', 'buff_text', 'fertigkeiten', 'ladekosten', 'ladezeitpunkt']);
  const favoritAusloeser = (name) => {
    const n = txt(name).toLowerCase();
    if (!n) return false;
    const r = n.match(/^(repeating_[^_]+)_[^_]+_(?:g[1-5]_t[1-4]_)?(.+)$/);
    if (r) return FAVORIT_SECTIONS.includes(r[1]) && AUSLOESER_FELDER.has(r[2]);
    const f = n.match(/^(kulturmerkmal|volksmerkmal)_(.+)$/);
    if (f) return AUSLOESER_FELDER.has(f[2]);
    return D.FERTIGKEITEN.some((x) => n === `${x.key}_fw`) || D.ATTRIBUTE.some((a) => n === a.key);
  };

  // ---- Goldenes Wurf-Panel (Task 13, Spec 8.2) ----

  const BUFF_ARTEN = ['wuerfel', 'erfolg', 'schaden', 'sonstiges'];

  // Kurzanzeige eines Buffs aus den Rohfeldern (Calculation und Opener): "+1 Würfel"; Wert 0 (ausser Sonstiges) -> leer.
  const buffKurz = (art, wert, text) => {
    const a = txt(art) || 'wuerfel';
    if (a !== 'sonstiges' && !zahl(wert)) return '';
    return buffAnzeige(a, wert, text);
  };

  // Soll-Werte aller buff_anzeige-Felder aus einem flachen Werte-Objekt (Zeilen aus Attributnamen, R9):
  // gaben, magisch, jeder Talent-Slot jedes Baums, kulturmerkmal -> {attributname: kurzanzeige}.
  const buffAnzeigenSoll = (werte = {}) => {
    const g = leser(werte);
    const zeilen = zeilenAus(werte, g);
    const soll = {};
    const setze = (p) => { soll[`${p}buff_anzeige`] = buffKurz(g(`${p}buff_art`), g(`${p}buff_wert`), g(`${p}buff_text`)); };
    for (const section of ['repeating_gaben', 'repeating_magisch']) for (const id of zeilen(section)) setze(`${section}_${id}_`);
    for (const id of zeilen('repeating_talentbaeume')) for (const s of talentSlots()) setze(`repeating_talentbaeume_${id}_${s.prefix}`);
    setze('kulturmerkmal_');
    return soll;
  };

  // Anzeige eines Buffs im Panel: "+2 Würfel", "+1 Erfolg", "+2 Erfolge", "+1 Schaden"; Sonstiges: nur der Text.
  const buffAnzeige = (art, wert, text) => {
    const w = zahl(wert);
    if (art === 'erfolg') return `${vorzeichen(w)} ${Math.abs(w) === 1 ? 'Erfolg' : 'Erfolge'}`;
    if (art === 'schaden') return `${vorzeichen(w)} Schaden`;
    if (art === 'sonstiges') return txt(text);
    return `${vorzeichen(w)} Würfel`;
  };

  // Modifikator-Kandidaten fuer eine Probe auf fertigkeitKey aus einem flachen Attribut-Objekt (rein, wie favoritenSoll):
  // Talente Boni/Passiv (erlernt, Typ im Slot zulaessig) in freigeschalteten Baeumen, Gaben Typ Passiv (leer = Passiv),
  // Kulturmerkmal, magische Gegenstaende Glyphe/Relikt -- jeweils nur, wenn buffGilt(fertigkeiten, key).
  // Reihenfolge: Talente (Baum-, Slot-Reihenfolge), Gaben, Kulturmerkmal, Magisch. Nichts ist vorausgewaehlt (aktiv false).
  // Kosten tragen nur Boni-Talente (kostenFelder); kosten_abziehen leer = an (kostenAbziehenAn).
  // -> [{quelle, name, anzeige, art, wert, kosten, kosten_ressource, kosten_abziehen, kosten_text, aktiv:false}]
  const modKandidaten = (werte = {}, fertigkeitKey = '') => {
    const key = txt(fertigkeitKey);
    if (!D.FERTIGKEITEN.some((f) => f.key === key)) return [];
    const g = leser(werte);
    const zeilen = zeilenAus(werte, g);
    const liste = [];
    const mod = (quelle, p, name, kosten) => {
      if (!buffGilt(g(`${p}fertigkeiten`), key)) return;
      const artRoh = txt(g(`${p}buff_art`)) || 'wuerfel';
      const art = BUFF_ARTEN.includes(artRoh) ? artRoh : 'wuerfel';
      const wert = art === 'sonstiges' ? 0 : zahl(g(`${p}buff_wert`));
      const k = kosten && zahl(kosten.wert) > 0
        ? { kosten: zahl(kosten.wert), kosten_ressource: kosten.ressource, kosten_abziehen: kostenAbziehenAn(kosten.abziehen) }
        : { kosten: 0, kosten_ressource: '', kosten_abziehen: false };
      liste.push({
        quelle, name, anzeige: buffAnzeige(art, wert, g(`${p}buff_text`)), art, wert,
        ...k, kosten_text: k.kosten ? kostenText(k.kosten, k.kosten_ressource) : '', aktiv: false,
      });
    };
    for (const id of zeilen('repeating_talentbaeume')) {
      if (!istAn(g(`repeating_talentbaeume_${id}_freigeschaltet`))) continue;
      for (const s of talentSlots()) {
        const p = `repeating_talentbaeume_${id}_${s.prefix}`;
        const typ = txt(g(`${p}typ`)) || 'leer';
        if ((typ !== 'boni' && typ !== 'passiv') || !slotTypErlaubt(s, typ) || !istAn(g(`${p}erlernt`))) continue;
        const kosten = typ === 'boni'
          ? { wert: g(`${p}kosten`), ressource: txt(g(`${p}kosten_ressource`)) || 'st', abziehen: g(`${p}kosten_abziehen`) }
          : null;
        mod(`repeating_talentbaeume:${id}:${s.slot}`, p, txt(g(`${p}name`)) || 'Talent', kosten);
      }
    }
    for (const id of zeilen('repeating_gaben')) {
      const p = `repeating_gaben_${id}_`;
      if ((txt(g(`${p}typ`)) || 'passiv') !== 'passiv') continue;
      mod(`repeating_gaben:${id}`, p, txt(g(`${p}name`)) || 'Gabe', null);
    }
    mod('kulturmerkmal', 'kulturmerkmal_', txt(g('kulturmerkmal_name')) || 'Kulturmerkmal', null);
    for (const id of zeilen('repeating_magisch')) {
      const p = `repeating_magisch_${id}_`;
      const typ = txt(g(`${p}typ`)) || 'talisman';
      if (typ !== 'glyphe' && typ !== 'relikt') continue;
      mod(`repeating_magisch:${id}`, p, txt(g(`${p}name`)) || MAGISCH_TYPEN[typ], null);
    }
    // Parade (Feedback 7): Waffen mit PA != 0, deren Fertigkeit die Probe ist -> "Parade <Waffe>" mit PA Wuerfeln.
    for (const id of zeilen('repeating_waffen')) {
      const p = `repeating_waffen_${id}_`;
      const pa = zahl(g(`${p}pa`));
      if (!pa || txt(g(`${p}fertigkeit`)) !== key) continue;
      liste.push({
        quelle: `repeating_waffen:${id}`, name: `Parade ${txt(g(`${p}name`)) || 'Waffe'}`, anzeige: buffAnzeige('wuerfel', pa),
        art: 'wuerfel', wert: pa, kosten: 0, kosten_ressource: '', kosten_abziehen: false, kosten_text: '', aktiv: false,
      });
    }
    return liste;
  };

  // Resultierende Wuerfelanzahl im Panel: Basis + angehakte Wuerfel-Mods (zeilen mit aktiv) + zusaetzliche Wuerfel, min 0.
  const panelVorschau = (basis, zeilen, extraWuerfel) => wuerfelAnzahl(basis, [
    ...(zeilen || []).filter((z) => z && istAn(z.aktiv)),
    { art: 'wuerfel', wert: zahl(extraWuerfel) },
  ]);

  // Panel-Titel "<Name> – <Fertigkeit>" (Fertigkeitsprobe und NSC-Wurf mit fester Wuerfelzahl: nur der Name)
  const panelTitel = (d = {}) => {
    const name = txt(d.name);
    if (d.wuerfelFest) return name || 'Wurf';
    const fert = txt(d.fertigkeitName);
    if (!fert) return `${name || 'Wurf'} – Keine Fertigkeit`;
    return !name || name === fert ? fert : `${name} – ${fert}`;
  };

  // Wurf-Optionen aus den Panel-Zeilen und freien Feldern (fuer wurfAusfuehren). Alle angehakten Mods gehen in `mods`
  // (Wuerfel zaehlt wuerfelAnzahl, Erfolg/Schaden summiert wurfAusfuehren per modSumme; extraErfolge/-Schaden sind
  // nur die freien Felder, sonst wuerde doppelt gezaehlt). Kosten nur angehakter Mods mit kosten_abziehen.
  const panelOptionen = (zeilen, felder = {}) => {
    const aktive = (zeilen || []).filter((z) => z && istAn(z.aktiv));
    const rp = txt(felder.rpRessource);
    return {
      mods: aktive.map((z) => ({ name: txt(z.name), art: txt(z.art), wert: z.art === 'sonstiges' ? 0 : zahl(z.wert), anzeige: txt(z.anzeige) })),
      extraWuerfel: zahl(felder.extraWuerfel),
      extraErfolge: zahl(felder.extraErfolge),
      extraSchaden: zahl(felder.extraSchaden),
      sg: Math.max(1, zahl(felder.sg)),
      ausgezeichnetAb: ausgezeichnetSchwelle(felder.ausgezeichnetAb),
      rpRessource: ['st', 'fo', 'ma', 'my'].includes(rp) ? rp : '',
      zusatzKosten: aktive.filter((z) => istAn(z.kosten_abziehen) && zahl(z.kosten) > 0)
        .map((z) => ({ wert: zahl(z.kosten), ressource: txt(z.kosten_ressource), abziehen: true })),
    };
  };

  // Chat-Hinweis ohne Wurf (z. B. verwaiste Spiegelzeile): Name + Warnung
  const warnTemplate = (name, warnung) => `&{template:cva} {{name=${feldText(name)}}} {{warnung=${feldText(warnung)}}}`;

  // ---- NSC-Bogen (Task 4) ----
  // Startwert der Wuerfelzahl einer Merkmal-/Angriffszeile (Spec, Option B): Stufe leer/0/negativ gilt als 1;
  // Merkmal Stufe + 3, Angriff Stufe + 3, bei Stufe 1 aber 5.
  const nscStartwuerfel = (stufe, art) => {
    const s = Math.max(1, zahl(stufe));
    return art === 'angriff' && s === 1 ? 5 : s + 3;
  };
  // Gesetzter Feldwert (auch 0) gilt; leer/undefined/null -> Startwert aus der aktuellen Stufe.
  const nscWuerfel = (feldwert, stufe, art) => (feldwert === undefined || feldwert === null || String(feldwert).trim() === ''
    ? nscStartwuerfel(stufe, art)
    : zahl(feldwert));
  const istNsc = (werte = {}) => (werte || {}).bogen_typ === 'nsc';
  // Chat-Praefix aller Ausgaben des Bogens: Fluestern an die Spielleitung nur im NSC-Modus mit Haken (Spec Ziel 16).
  const chatPraefix = (werte = {}) => (istNsc(werte) && istAn((werte || {}).nsc_fluestern) ? '/w gm ' : '');

  return {
    SPIEGEL_FELDER, FAVORIT_SECTIONS, spiegelDiff, zeilenReihenfolge, favoritenSoll, quelleAufloesen, favoritAttribut,
    favoritAusloeser, warnTemplate, kostenText,
    modKandidaten, buffAnzeige, buffKurz, buffAnzeigenSoll, slotTypErlaubt, panelVorschau, panelTitel, panelOptionen,
    zahl, gesamtwert, initiative, traglast, fuenfZaehlt, wuerfelAnzahl, modSumme,
    auswerten, schaden, rast, kostenAbziehen, kostenPlan, heldenchronikStufe, heldenchronikName, kapitelRettung, ruestungMigration, buffGilt,
    fertigkeitenAnzeige, quelleParsen, templateText, fertigkeitWerte,
    quelleAusKnopf, wurfTemplate, wuerfelPlaetze, WUERFEL_PLAETZE, LEER_ZEICHEN, ergebnisFlags, gsGesetzt, istAn,
    fertigkeitW, gwSoll, wFelderSoll, W_QUELLE_RX, pickerZielAusKnopf, feldText, textTemplate, kostenAbziehenAn, pickerAusListe, pickerZuListe,
    talentSlots, zeilenIds, talentTabZustand, neuerTalentbaumName,
    nscStartwuerfel, nscWuerfel, istNsc, chatPraefix,
  };
})();

if (typeof module !== 'undefined') module.exports = regeln;

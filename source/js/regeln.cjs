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

  // Roll20-Roll-Templates brechen bei }} und ]]; Zeilenumbrueche als %NEWLINE%.
  const templateText = (text) =>
    String(text === undefined || text === null ? '' : text)
      .replace(/\}(?=\})/g, '} ')
      .replace(/\](?=\])/g, '] ')
      .replace(/\r\n|\n/g, '%NEWLINE%');

  return {
    zahl, gesamtwert, initiative, traglast, fuenfZaehlt, wuerfelAnzahl, modSumme,
    auswerten, schaden, rast, kostenAbziehen, heldenchronikStufe, buffGilt,
    fertigkeitenAnzeige, quelleParsen, templateText, fertigkeitWerte,
  };
})();

if (typeof module !== 'undefined') module.exports = regeln;

/* Wuerfeln (Spec 5.1, 8.3). Direkter Wurf ohne Panel; wurfAusfuehren ist der gemeinsame Kern
   fuer alle spaeteren wuerfelbaren Eintraege (Waffen, Zauber, Talente, Panel).

   WurfDaten = { quelle, name, fertigkeitKey, fertigkeitName, basisWuerfel, fuenfZaehlt, gs|null,
                 erprobt, kosten:{wert, ressource, abziehen}, beschreibung, typText }
   Optionen  = { mods:[{art,wert,name}], extraWuerfel, extraErfolge, extraSchaden, sg,
                 rpRessource, zusatzKosten:[{wert,ressource}] }  */

// Dünner Alias: die Logik steht rein und getestet in regeln.cjs (akzeptiert Knopfname oder Trigger/Event).
const quelleAusKnopf = (knopf) => regeln.quelleAusKnopf(knopf);

const KOSTEN_RESSOURCEN = ['st', 'fo', 'ma', 'my'];

const leereWurfDaten = (quelle) => ({
  quelle, name: '', fertigkeitKey: '', fertigkeitName: '', basisWuerfel: 0, fuenfZaehlt: false,
  gs: null, erprobt: true, kosten: { wert: 0, ressource: '', abziehen: true }, beschreibung: '', typText: '',
});

// Laedt alles, was fuer einen Wurf der Quelle noetig ist. Spaetere Tasks ergaenzen weitere Zweige.
const wurfDatenLaden = async (quelle) => {
  const q = regeln.quelleParsen(quelle);
  const daten_ = leereWurfDaten(quelle);
  if (!q) return daten_;
  switch (q.art) {
    case 'fertigkeit': {
      const f = daten.FERTIGKEITEN.find((x) => x.key === q.key);
      if (!f) return daten_;
      const felder = [`${q.key}_fw`, `${q.key}_sterbewert`, `${q.key}_ausbildung`, `${q.key}_praegung`, f.attribut];
      const attrs = await getAttrsAsync(felder);
      const w = fertigkeitWerte(q.key, attrs);
      return {
        ...daten_, name: f.name, fertigkeitKey: q.key, fertigkeitName: f.name,
        basisWuerfel: w.gw, fuenfZaehlt: w.fuenfZaehlt, typText: 'Fertigkeit',
      };
    }
    default:
      return daten_;
  }
};

// Zieht Kosten von st/fo/ma/my ab (RP und weitere Logik: Task 11). Liefert Warntext oder ''.
const kostenAbbuchen = async (daten_, optionen) => {
  const liste = [];
  const k = daten_.kosten;
  if (k && k.abziehen) liste.push(k);
  for (const z of optionen.zusatzKosten || []) liste.push(z);
  const summe = {};
  for (const c of liste) {
    if (c && KOSTEN_RESSOURCEN.includes(c.ressource)) summe[c.ressource] = (summe[c.ressource] || 0) + regeln.zahl(c.wert);
  }
  const kuerzel = Object.keys(summe).filter((kz) => summe[kz] > 0);
  if (!kuerzel.length) return '';
  const attrs = await getAttrsAsync(kuerzel.map((kz) => daten.RESSOURCEN[kz]));
  const setzen = {};
  const fehlt = [];
  for (const kz of kuerzel) {
    const attr = daten.RESSOURCEN[kz];
    const r = regeln.kostenAbziehen(attrs[attr], summe[kz]);
    setzen[attr] = r.neu;
    if (!r.reicht) fehlt.push(kz.toUpperCase());
  }
  await setAttrsAsync(setzen);
  return fehlt.length ? `Ressource reicht nicht: ${fehlt.join(', ')}` : '';
};

const wurfAusfuehren = async (daten_, optionen = {}) => {
  const opt = { mods: [], extraWuerfel: 0, extraErfolge: 0, extraSchaden: 0, sg: 1, zusatzKosten: [], ...optionen };
  const mods = regeln.modSumme(opt.mods);
  const anzahl = daten_.fertigkeitKey
    ? Math.max(0, regeln.wuerfelAnzahl(daten_.basisWuerfel, opt.mods) + regeln.zahl(opt.extraWuerfel))
    : 0;
  const warnung = await kostenAbbuchen(daten_, opt);
  const template = regeln.wurfTemplate(daten_, { ...opt, warnung }, anzahl);
  const roll = await new Promise((fertig) => startRoll(template, fertig));
  const ergebnis = { erfolge: 0, fehlschlag: 0, erfolg: 0, ausgezeichnet: 0, kritfehlschlag: 0, schaden: 0 };
  try {
    const wuerfel = (((roll.results || {}).erfolge || {}).dice) || [];
    const e = regeln.auswerten({
      wuerfel, fuenfZaehlt: !!daten_.fuenfZaehlt, sg: opt.sg,
      bonusErfolge: mods.erfolg + regeln.zahl(opt.extraErfolge), erprobt: daten_.erprobt !== false,
    });
    const schaden = regeln.schaden(daten_.gs, e, mods.schaden + regeln.zahl(opt.extraSchaden));
    Object.assign(ergebnis, {
      erfolge: e.gesamtErfolge,
      fehlschlag: e.gelungen ? 0 : 1,
      erfolg: e.gelungen ? 1 : 0,
      ausgezeichnet: e.ausgezeichnet ? 1 : 0,
      kritfehlschlag: e.kritFehlschlag ? 1 : 0,
      schaden: schaden === null ? 0 : schaden,
    });
  } catch (fehler) {
    console.error('wurfAusfuehren', fehler);
  } finally {
    finishRoll(roll.rollId, ergebnis);
  }
};

const wuerfelnDirekt = async ({ trigger }) => {
  const quelle = quelleAusKnopf(trigger);
  if (!quelle) return;
  const wurf = await wurfDatenLaden(quelle);
  await wurfAusfuehren(wurf, { mods: [], extraWuerfel: 0, extraErfolge: 0, extraSchaden: 0, sg: 1, zusatzKosten: [] });
};

// Task 13 ersetzt den Rumpf (Wurf-Panel).
const panelOeffnen = ({ trigger }) => {
  console.log('panelOeffnen', trigger && trigger.name, quelleAusKnopf(trigger));
};

k.registerFuncs({ wuerfelnDirekt, panelOeffnen });

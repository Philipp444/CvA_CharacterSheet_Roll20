/* Wuerfeln (Spec 5.1, 8.3). Direkter Wurf ohne Panel; wurfAusfuehren ist der gemeinsame Kern
   fuer alle spaeteren wuerfelbaren Eintraege (Waffen, Zauber, Talente, Panel).

   WICHTIG: Alles vor startRoll laeuft synchron ueber den K-Scaffold-`attributes`-Proxy
   (kein getAttrsAsync/setAttrsAsync: das gibt es in Roll20 nicht). Der Proxy-Satz erfolgt per attributes.set().

   WurfDaten = { quelle, name, fertigkeitKey, fertigkeitName, basisWuerfel, fuenfZaehlt, gs|null,
                 erprobt, kosten:{wert, ressource, abziehen}, beschreibung, typText }
   Optionen  = { mods:[{art,wert,name}], extraWuerfel, extraErfolge, extraSchaden, sg,
                 rpRessource, zusatzKosten:[{wert,ressource}] }  */

// Duenner Alias: die Logik steht rein und getestet in regeln.cjs (akzeptiert Knopfname oder Trigger/Event).
const quelleAusKnopf = (knopf) => regeln.quelleAusKnopf(knopf);

const KOSTEN_RESSOURCEN = ['st', 'fo', 'ma', 'my'];

const leereWurfDaten = (quelle) => ({
  quelle, name: '', fertigkeitKey: '', fertigkeitName: '', basisWuerfel: 0, fuenfZaehlt: false,
  gs: null, erprobt: true, kosten: { wert: 0, ressource: '', abziehen: true }, beschreibung: '', typText: '',
});

// Synchron: wurfDatenLaden(quelle: string, attributes: K-Scaffold-Proxy) -> WurfDaten.
// Spaetere Tasks ergaenzen weitere Zweige (Repeating-Zeilen lesen ueber attributes.repeating_*).
const wurfDatenLaden = (quelle, attributes) => {
  const q = regeln.quelleParsen(quelle);
  const daten_ = leereWurfDaten(quelle);
  if (!q) return daten_;
  switch (q.art) {
    case 'fertigkeit': {
      const f = daten.FERTIGKEITEN.find((x) => x.key === q.key);
      if (!f) return daten_;
      const w = fertigkeitWerte(q.key, attributes);
      return {
        ...daten_, name: f.name, fertigkeitKey: q.key, fertigkeitName: f.name,
        basisWuerfel: w.gw, fuenfZaehlt: w.fuenfZaehlt, typText: 'Fertigkeit',
      };
    }
    default:
      return daten_;
  }
};

// Zieht Kosten von st/fo/ma/my ab (RP und weitere Logik: Task 11), synchron ueber den Proxy.
// Liefert Warntext oder ''. Der Aufrufer muss danach attributes.set() aufrufen.
const kostenAbbuchen = (daten_, optionen, attributes) => {
  const liste = [];
  const k = daten_.kosten;
  if (k && k.abziehen) liste.push(k);
  for (const z of optionen.zusatzKosten || []) liste.push(z);
  const summe = {};
  for (const c of liste) {
    if (c && KOSTEN_RESSOURCEN.includes(c.ressource)) summe[c.ressource] = (summe[c.ressource] || 0) + regeln.zahl(c.wert);
  }
  const fehlt = [];
  let geaendert = false;
  for (const kz of Object.keys(summe)) {
    if (summe[kz] <= 0) continue;
    const attr = daten.RESSOURCEN[kz];
    const r = regeln.kostenAbziehen(attributes[attr], summe[kz]);
    attributes[attr] = r.neu;
    geaendert = true;
    if (!r.reicht) fehlt.push(kz.toUpperCase());
  }
  if (geaendert) attributes.set();
  return fehlt.length ? `Ressource reicht nicht: ${fehlt.join(', ')}` : '';
};

// wurfAusfuehren(daten, optionen, attributes) -> Promise<void>. Alles bis startRoll ist synchron.
const wurfAusfuehren = async (daten_, optionen, attributes) => {
  const opt = { mods: [], extraWuerfel: 0, extraErfolge: 0, extraSchaden: 0, sg: 1, zusatzKosten: [], ...optionen };
  const mods = regeln.modSumme(opt.mods);
  const anzahl = daten_.fertigkeitKey
    ? Math.max(0, regeln.wuerfelAnzahl(daten_.basisWuerfel, opt.mods) + regeln.zahl(opt.extraWuerfel))
    : 0;
  const warnung = kostenAbbuchen(daten_, opt, attributes);
  const template = regeln.wurfTemplate(daten_, { ...opt, warnung }, anzahl);
  const { rollId, results } = await startRoll(template);
  const ergebnis = { erfolge: 0, fehlschlag: 0, erfolg: 0, ausgezeichnet: 0, kritfehlschlag: 0 };
  if (regeln.gsGesetzt(daten_.gs)) ergebnis.schaden = 0;
  try {
    const wuerfel = (((results || {}).erfolge || {}).dice) || [];
    const e = regeln.auswerten({
      wuerfel, fuenfZaehlt: !!daten_.fuenfZaehlt, sg: opt.sg,
      bonusErfolge: mods.erfolg + regeln.zahl(opt.extraErfolge), erprobt: daten_.erprobt !== false,
    });
    Object.assign(ergebnis, regeln.ergebnisFlags(e), { erfolge: e.gesamtErfolge });
    if ('schaden' in ergebnis) {
      const schaden = regeln.schaden(daten_.gs, e, mods.schaden + regeln.zahl(opt.extraSchaden));
      ergebnis.schaden = schaden === null ? 0 : schaden;
    }
  } catch (fehler) {
    console.error('wurfAusfuehren', fehler);
  } finally {
    if (rollId) finishRoll(rollId, ergebnis);
  }
};

const wuerfelnDirekt = ({ trigger, attributes }) => {
  const quelle = quelleAusKnopf(trigger);
  if (!quelle) return;
  const wurf = wurfDatenLaden(quelle, attributes);
  return wurfAusfuehren(wurf, { mods: [], extraWuerfel: 0, extraErfolge: 0, extraSchaden: 0, sg: 1, zusatzKosten: [] }, attributes);
};

// Task 13 ersetzt den Rumpf (Wurf-Panel).
const panelOeffnen = ({ trigger }) => {
  console.log('panelOeffnen', trigger && trigger.name, quelleAusKnopf(trigger));
};

k.registerFuncs({ wuerfelnDirekt, panelOeffnen });

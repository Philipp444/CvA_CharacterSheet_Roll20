/* Wuerfeln (Spec 5.1, 8.3). Direkter Wurf ohne Panel; wurfAusfuehren ist der gemeinsame Kern
   fuer alle spaeteren wuerfelbaren Eintraege (Waffen, Zauber, Talente, Panel).

   WICHTIG: Alles vor startRoll laeuft synchron ueber den K-Scaffold-`attributes`-Proxy
   (kein getAttrsAsync/setAttrsAsync: das gibt es in Roll20 nicht). Der Proxy-Satz erfolgt per attributes.set().

   WurfDaten = { quelle, name, fertigkeitKey, fertigkeitName, basisWuerfel, fuenfZaehlt, gs|null,
                 erprobt, kosten:{wert, ressource, abziehen}, beschreibung, typText,
                 nichtWuerfelbar? (Talente: nicht erlernt bzw. Typ Boni/Passiv/leer -> kein Wurf) }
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
    case 'repeating':
      return repeatingWurfDaten(q, daten_, attributes);
    case 'talent':
      return talentWurfDaten(q, daten_, attributes);
    default:
      return daten_;
  }
};

// GS/RW sind Textfelder: "-" oder leer = kein Schaden
const gsWert = (v) => (/^-?\d+$/.test(String(v === undefined || v === null ? '' : v).trim()) ? v : null);

// Teil-WurfDaten der gewaehlten Fertigkeit eines Eintrags (leer/unbekannt -> 0 Wuerfel).
const fertigkeitTeil = (key, attributes) => {
  const w = key ? fertigkeitWerte(key, attributes) : null;
  return w
    ? { fertigkeitKey: key, fertigkeitName: w.name, basisWuerfel: w.gw, fuenfZaehlt: w.fuenfZaehlt }
    : { fertigkeitKey: '', fertigkeitName: '', basisWuerfel: 0, fuenfZaehlt: false };
};

// Kosten aus +kostenFelder (kosten, kosten_ressource, kosten_abziehen; leeres abziehen = an).
const kostenTeil = (g) => ({
  wert: g('kosten'), ressource: g('kosten_ressource') || 'st', abziehen: regeln.kostenAbziehenAn(g('kosten_abziehen')),
});

// Zeile einer Repeating Section (Waffe, magischer Gegenstand, Grundzauber) -> WurfDaten.
const repeatingWurfDaten = (q, daten_, attributes) => {
  const p = `${q.section}_${q.rowId}_`;
  const g = (feld) => attributes[p + feld];
  if (q.section === 'repeating_waffen') {
    // Erprobt gilt nur fuer Waffen (Spec 5.1.4); Waffen haben keine Kosten.
    return {
      ...daten_, ...fertigkeitTeil(g('fertigkeit'), attributes), name: g('name') || 'Waffe', gs: gsWert(g('gs')),
      erprobt: regeln.istAn(g('erprobt')), typText: 'Waffe',
    };
  }
  if (q.section === 'repeating_magisch') {
    const typ = g('typ') || 'talisman';
    const basis = { ...daten_, name: g('name') || 'Gegenstand', beschreibung: g('beschreibung') || '' };
    if (typ !== 'talisman') return { ...basis, typText: typ.charAt(0).toUpperCase() + typ.slice(1) };
    return {
      ...basis, ...fertigkeitTeil(g('fertigkeit'), attributes), gs: gsWert(g('gs')), typText: 'Talisman', kosten: kostenTeil(g),
    };
  }
  if (q.section === 'repeating_grundzauber') {
    // Grundzauber (Spec 6.6): Fertigkeit -> W, optionale Kosten, kein GS.
    return {
      ...daten_, ...fertigkeitTeil(g('fertigkeit'), attributes), name: g('name') || 'Grundzauber', typText: 'Grundzauber',
      kosten: kostenTeil(g),
    };
  }
  return daten_;
};

// Talent-Slot im Baum (repeating_talentbaeume:<id>:g<grad>_t<nr>) -> WurfDaten (Spec 6.6, 7).
// Wuerfelbar sind nur erlernte Talente vom Typ Zauber oder Text; alles andere liefert
// nichtWuerfelbar: true (Abwehr, falls die Aktion trotz ausgeblendetem Knopf ausgeloest wird).
const talentWurfDaten = (q, daten_, attributes) => {
  if (q.section !== 'repeating_talentbaeume' || !/^g[1-5]_t[1-4]$/.test(q.slot)) return { ...daten_, nichtWuerfelbar: true };
  const p = `${q.section}_${q.rowId}_${q.slot}_`;
  const g = (feld) => attributes[p + feld];
  const typ = String(g('typ') || 'leer');
  const basis = { ...daten_, name: g('name') || 'Talent', typText: daten.TALENT_TYPEN[typ] || '' };
  if (!regeln.istAn(g('erlernt')) || (typ !== 'zauber' && typ !== 'text')) return { ...basis, nichtWuerfelbar: true };
  const wurf = { ...basis, ...fertigkeitTeil(g('fertigkeit'), attributes), kosten: kostenTeil(g) };
  // Zauber: Schaden ueber GS; Text: Probe + Beschreibung im Chat (Spec 7, 8.3)
  return typ === 'zauber' ? { ...wurf, gs: gsWert(g('gs')) } : { ...wurf, beschreibung: g('beschreibung') || '' };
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
  // Nicht erlernte Talente und Boni/Passiv sind nicht wuerfelbar (Spec 6.6) -> kein Wurf, keine Kosten.
  if (wurf.nichtWuerfelbar) return;
  return wurfAusfuehren(wurf, { mods: [], extraWuerfel: 0, extraErfolge: 0, extraSchaden: 0, sg: 1, zusatzKosten: [] }, attributes);
};

// Task 13 ersetzt den Rumpf (Wurf-Panel).
const panelOeffnen = ({ trigger }) => {
  console.log('panelOeffnen', trigger && trigger.name, quelleAusKnopf(trigger));
};

// Artefakt benutzen (Spec 7): -1 Verwendung (nicht unter 0), Beschreibung in den Chat, Kosten nach 5.4.
const artefaktBenutzen = ({ trigger, attributes }) => {
  const p = String(trigger.name).replace(/^clicked:/, '').replace(/artefakt-benutzen$/, '');
  const g = (feld) => attributes[p + feld];
  const uebrig = regeln.zahl(g('verwendungen'));
  const max = regeln.zahl(g('verwendungen_max'));
  const felder = [`{{name=${regeln.feldText(g('name') || 'Artefakt')}}}`];
  if (uebrig <= 0) {
    felder.push(`{{info=${regeln.feldText(`Verwendungen: 0/${max}`)}}}`, '{{warnung=Keine Verwendungen übrig}}');
  } else {
    const kosten = { wert: g('kosten'), ressource: g('kosten_ressource') || 'st', abziehen: regeln.kostenAbziehenAn(g('kosten_abziehen')) };
    const warnung = kostenAbbuchen({ kosten }, {}, attributes);
    attributes[`${p}verwendungen`] = uebrig - 1;
    attributes.set();
    felder.push(`{{info=${regeln.feldText(`Verwendungen: ${uebrig - 1}/${max}`)}}}`);
    if (regeln.zahl(kosten.wert) > 0 && kosten.abziehen && ['st', 'fo', 'ma', 'my'].includes(kosten.ressource)) {
      felder.push(`{{kosten=${regeln.zahl(kosten.wert)} ${kosten.ressource.toUpperCase()}}}`);
    }
    if (warnung) felder.push(`{{warnung=${regeln.feldText(warnung)}}}`);
  }
  if (g('beschreibung')) felder.push(`{{beschreibung=${regeln.feldText(g('beschreibung'))}}}`);
  startRoll(`&{template:cva} ${felder.join(' ')}`, (roll) => finishRoll(roll.rollId));
};

// Text-Daten eines Eintrags (Gabe, Volks-/Kulturmerkmal) -> {name, beschreibung, typText} oder null.
// Text-Talente (art 'talent', Typ text) liefern Name + Beschreibung (fuer spaetere Chat-Knoepfe).
const textDatenLaden = (quelle, attributes) => {
  const q = regeln.quelleParsen(quelle);
  if (!q) return null;
  if (q.art === 'fest') {
    const typ = q.key === 'volksmerkmal' ? 'Volksmerkmal' : 'Kulturmerkmal';
    return { name: attributes[`${q.key}_name`] || typ, beschreibung: attributes[`${q.key}_beschreibung`] || '', typText: typ };
  }
  if (q.art === 'repeating' && q.section === 'repeating_gaben') {
    const p = `${q.section}_${q.rowId}_`;
    return { name: attributes[`${p}name`] || 'Gabe', beschreibung: attributes[`${p}beschreibung`] || '', typText: 'Gabe' };
  }
  if (q.art === 'talent' && q.section === 'repeating_talentbaeume') {
    const p = `${q.section}_${q.rowId}_${q.slot}_`;
    if (String(attributes[`${p}typ`]) !== 'text') return null;
    return { name: attributes[`${p}name`] || 'Talent', beschreibung: attributes[`${p}beschreibung`] || '', typText: 'Text' };
  }
  return null;
};

// Aktion textSenden: schickt Name + Beschreibung ohne Wuerfel in den Chat (Template cva).
// Die Quelle kommt aus dem Knopfnamen (regeln.quelleAusKnopf: text-senden).
const textSenden = ({ trigger, attributes }) => {
  const quelle = quelleAusKnopf(trigger);
  const t = quelle && textDatenLaden(quelle, attributes);
  if (!t) return;
  startRoll(regeln.textTemplate(t.name, t.beschreibung, t.typText), (roll) => finishRoll(roll.rollId));
};

k.registerFuncs({ wuerfelnDirekt, panelOeffnen, artefaktBenutzen, textSenden });

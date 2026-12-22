/* Wuerfeln (Spec 5.1, 8.3). Direkter Wurf ohne Panel; wurfAusfuehren ist der gemeinsame Kern
   fuer alle spaeteren wuerfelbaren Eintraege (Waffen, Zauber, Talente, Panel).

   WICHTIG: Alles vor startRoll laeuft synchron ueber den K-Scaffold-`attributes`-Proxy
   (kein getAttrsAsync/setAttrsAsync: das gibt es in Roll20 nicht). Der Proxy-Satz erfolgt per attributes.set().

   WurfDaten = { quelle, name, fertigkeitKey, fertigkeitName, basisWuerfel, fuenfZaehlt, gs|null,
                 erprobt, kosten:{wert, ressource, abziehen}, beschreibung, typText,
                 nichtWuerfelbar? (Talente: nicht erlernt bzw. Typ Boni/Passiv/leer -> kein Wurf),
                 wuerfelFest (NSC: Wuerfelzahl = basisWuerfel ohne Fertigkeit, keine Panel-Mods) }
   Optionen  = { mods:[{art,wert,name}], extraWuerfel, extraErfolge, extraSchaden, sg, ausgezeichnetAb? (Standard 4),
                 rpRessource, zusatzKosten:[{wert,ressource}] }  */

// Duenner Alias: die Logik steht rein und getestet in regeln.cjs (akzeptiert Knopfname oder Trigger/Event).
const quelleAusKnopf = (knopf) => regeln.quelleAusKnopf(knopf);

const KOSTEN_RESSOURCEN = ['st', 'fo', 'ma', 'my'];

const leereWurfDaten = (quelle) => ({
  quelle, name: '', fertigkeitKey: '', fertigkeitName: '', basisWuerfel: 0, fuenfZaehlt: false,
  gs: null, erprobt: true, kosten: { wert: 0, ressource: '', abziehen: true }, beschreibung: '', typText: '',
  wuerfelFest: false,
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
    case 'nsc': {
      // NSC-Stufe-Wurf: Wuerfelzahl = Stufe (leer/0/negativ -> 1); 5 zaehlt nie (keine Praegung/Ausbildung/Sterbewert)
      const s = Math.max(1, regeln.zahl(attributes.nsc_stufe));
      return { ...daten_, name: `Stufe ${s}`, basisWuerfel: s, wuerfelFest: true, typText: 'Stufe' };
    }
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
  if (q.section === 'repeating_standardzauber') {
    // Standardzauber (Kampf-Tab, Spec 6.3): Fertigkeit -> W, Schaden ueber GS, keine Kosten.
    return {
      ...daten_, ...fertigkeitTeil(g('fertigkeit'), attributes), name: g('name') || 'Standardzauber', gs: gsWert(g('gs')),
      typText: 'Standardzauber',
    };
  }
  if (q.section === 'repeating_grundzauber') {
    // Grundzauber (Spec 6.6): Fertigkeit -> W, optionale Kosten, kein GS.
    return {
      ...daten_, ...fertigkeitTeil(g('fertigkeit'), attributes), name: g('name') || 'Grundzauber', typText: 'Grundzauber',
      kosten: kostenTeil(g),
    };
  }
  // NSC-Zeilen (Spec Ziel 11-15): feste Wuerfelzahl, leeres `wuerfel` -> Startwert aus der aktuellen Stufe.
  if (q.section === 'repeating_nscmerkmale') {
    return {
      ...daten_, name: g('name') || 'Merkmal', basisWuerfel: regeln.nscWuerfel(g('wuerfel'), attributes.nsc_stufe, 'merkmal'),
      wuerfelFest: true, typText: 'Merkmal',
    };
  }
  if (q.section === 'repeating_nscangriffe') {
    // Angriffe gelten als erprobt (ausgezeichneter Erfolg moeglich); Schaden ueber GS wie Waffen/Zauber.
    return {
      ...daten_, name: g('name') || 'Angriff', basisWuerfel: regeln.nscWuerfel(g('wuerfel'), attributes.nsc_stufe, 'angriff'),
      gs: gsWert(g('gs')), erprobt: true, beschreibung: g('beschreibung') || '', wuerfelFest: true, typText: 'Angriff',
    };
  }
  return daten_;
};

// Nur Slots aus regeln.talentSlots() (Grad 5 hat nur t1/t2), nicht jeder Name der Form g<1-5>_t<1-4>.
const talentSlotGueltig = (q) => q.section === 'repeating_talentbaeume' && regeln.talentSlots().some((s) => s.slot === q.slot);

// Talent-Slot im Baum (repeating_talentbaeume:<id>:g<grad>_t<nr>) -> WurfDaten (Spec 6.6, 7).
// Wuerfelbar sind nur erlernte Talente vom Typ Zauber oder Text in einem Slot, dessen Grad den Typ erlaubt
// (regeln.slotTypErlaubt); alles andere liefert nichtWuerfelbar: true (Abwehr, falls die Aktion trotz
// ausgeblendetem Knopf ausgeloest wird).
const talentWurfDaten = (q, daten_, attributes) => {
  if (!talentSlotGueltig(q)) return { ...daten_, nichtWuerfelbar: true };
  const p = `${q.section}_${q.rowId}_${q.slot}_`;
  const g = (feld) => attributes[p + feld];
  const typ = String(g('typ') || 'leer');
  const basis = { ...daten_, name: g('name') || 'Talent', typText: daten.TALENT_TYPEN[typ] || '' };
  if (!regeln.istAn(g('erlernt')) || (typ !== 'zauber' && typ !== 'text') || !regeln.slotTypErlaubt(q.slot, typ)) {
    return { ...basis, nichtWuerfelbar: true };
  }
  const wurf = { ...basis, ...fertigkeitTeil(g('fertigkeit'), attributes), kosten: kostenTeil(g) };
  // Zauber: Schaden ueber GS; Text: Probe + Beschreibung im Chat (Spec 7, 8.3)
  return typ === 'zauber' ? { ...wurf, gs: gsWert(g('gs')) } : { ...wurf, beschreibung: g('beschreibung') || '' };
};

// Wendet Kosten synchron ueber den Proxy an (Logik: regeln.kostenPlan) und schreibt Ressourcen
// per attributes.set(). Liefert {text, warnung}.
const kostenAnwenden = (kostenListe, rpRessource, attributes) => {
  const ressourcen = {};
  for (const k of KOSTEN_RESSOURCEN) ressourcen[k] = attributes[daten.RESSOURCEN[k]];
  const plan = regeln.kostenPlan(kostenListe, rpRessource, ressourcen);
  const keys = Object.keys(plan.neu);
  for (const k of keys) attributes[daten.RESSOURCEN[k]] = plan.neu[k];
  if (keys.length) attributes.set();
  return { text: plan.text, warnung: plan.warnung };
};

// wurfAusfuehren(daten, optionen, attributes) -> Promise<void>. Alles bis startRoll ist synchron.
const wurfAusfuehren = async (daten_, optionen, attributes) => {
  const opt = { mods: [], extraWuerfel: 0, extraErfolge: 0, extraSchaden: 0, sg: 1, zusatzKosten: [], ...optionen };
  const mods = regeln.modSumme(opt.mods);
  // Zusaetzliche Wuerfel zaehlen wie ein Wuerfel-Mod (Minimum 0 auf die Summe, wie die Panel-Vorschau).
  // Ohne Fertigkeit 0 Wuerfel, ausser die Quelle traegt ihre Wuerfelzahl selbst (NSC: wuerfelFest).
  const anzahl = daten_.fertigkeitKey || daten_.wuerfelFest
    ? regeln.wuerfelAnzahl(daten_.basisWuerfel, [...(opt.mods || []), { art: 'wuerfel', wert: regeln.zahl(opt.extraWuerfel) }])
    : 0;
  const { text: kostenText, warnung } = kostenAnwenden([daten_.kosten, ...opt.zusatzKosten], opt.rpRessource, attributes);
  const template = regeln.wurfTemplate(daten_, { ...opt, kostenText, warnung }, anzahl);
  const { rollId, results } = await startRoll(chatPraefix(attributes) + template);
  const ergebnis = { erfolge: 0, fehlschlag: 0, erfolg: 0, ausgezeichnet: 0, kritfehlschlag: 0 };
  if (regeln.gsGesetzt(daten_.gs)) ergebnis.schaden = 0;
  // Wuerfelplaetze nur, wenn das Template Platzhalter hat (mindestens ein Wuerfel, regeln.wurfTemplate): je Platz
  // w<i> (Zeichen) und k<i> (Art), ab 31 Wuerfeln w_rest. Roll20 faerbt nur ganze computed-Werte, darum ein Feld je Wuerfel.
  // Vorbelegung vor dem try: scheitert die Auswertung, zeigt der Wuerfelkasten nichts statt der Platzhalter "0".
  // k<i> = 3 trifft keinen der drei Zweige (0 normal, 1 Erfolg, 2 Eins): ein nicht ausgewerteter Platz bleibt leer
  // (mit 0 zeigte der Art-0-Zweig den leeren Platz an).
  const plaetzeAnzahl = Math.min(anzahl, regeln.WUERFEL_PLAETZE);
  if (anzahl > 0) {
    for (let i = 1; i <= plaetzeAnzahl; i++) Object.assign(ergebnis, { [`w${i}`]: regeln.LEER_ZEICHEN, [`k${i}`]: 3 });
    if (anzahl > regeln.WUERFEL_PLAETZE) ergebnis.w_rest = regeln.LEER_ZEICHEN;
  }
  try {
    const wuerfel = (((results || {}).erfolge || {}).dice) || [];
    // Erfolg-Mods einzeln uebergeben: negative gelten immer, positive nur bei gewuerfeltem Gelingen (Ruling R12)
    const erfolgMods = (opt.mods || []).filter((m) => m && m.art === 'erfolg').map((m) => m.wert);
    const e = regeln.auswerten({
      wuerfel, fuenfZaehlt: !!daten_.fuenfZaehlt, sg: opt.sg,
      bonusErfolge: [...erfolgMods, opt.extraErfolge], erprobt: daten_.erprobt !== false,
      // Panel: Feld "Ausgezeichnet ab"; weisser Wuerfel: undefined -> Standard 4 (Feedback 12)
      ausgezeichnetAb: opt.ausgezeichnetAb,
    });
    Object.assign(ergebnis, regeln.ergebnisFlags(e), { erfolge: e.gesamtErfolge });
    // Der erste Wuerfel ist die Trefferzone (Regel des Teams); Einsen nur bei kritischem Fehlschlag rot (Art 2).
    // Nicht belegte Plaetze behalten die Vorbelegung (LEER_ZEICHEN, 3), damit Roll20 nicht "0" zeigt.
    if (anzahl > 0) {
      const w = regeln.wuerfelPlaetze(wuerfel, !!daten_.fuenfZaehlt, !!e.kritFehlschlag);
      w.plaetze.slice(0, plaetzeAnzahl).forEach((p, i) => {
        ergebnis[`w${i + 1}`] = p.zeichen;
        ergebnis[`k${i + 1}`] = p.art;
      });
      if (anzahl > regeln.WUERFEL_PLAETZE) ergebnis.w_rest = w.rest || regeln.LEER_ZEICHEN;
    }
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

// Spiegelzeilen im Kampf-Tab wuerfeln ueber ihre `quelle` (klickQuelle, js/_favoriten.js);
// verwaiste Spiegel melden "Eintrag nicht mehr vorhanden" ohne Wuerfel.
const wuerfelnDirekt = ({ trigger, attributes }) => {
  const { quelle, verwaist } = klickQuelle(trigger, attributes);
  if (verwaist) return verwaistMelden(verwaist, attributes);
  if (!quelle) return;
  const wurf = wurfDatenLaden(quelle, attributes);
  // Nicht erlernte Talente und Boni/Passiv sind nicht wuerfelbar (Spec 6.6) -> kein Wurf, keine Kosten.
  if (wurf.nichtWuerfelbar) return;
  return wurfAusfuehren(wurf, { mods: [], extraWuerfel: 0, extraErfolge: 0, extraSchaden: 0, sg: 1, zusatzKosten: [] }, attributes);
};

// Goldener Wuerfel (Wurf-Panel): js/_panel.js (panelOeffnen, panelWuerfeln, panelAbbrechen).

// Artefakt benutzen (Spec 7): -1 Verwendung (nicht unter 0), Beschreibung in den Chat, Kosten nach 5.4.
// Aus dem Kampf-Tab (Spiegelzeile) wird die Quellzeile ueber `quelle` aufgeloest.
const artefaktBenutzen = ({ trigger, attributes }) => {
  const spiegel = spiegelKlick(trigger, attributes);
  if (spiegel && !spiegel.quelle) return verwaistMelden(spiegel, attributes);
  // Nur Artefakte (repeating_magisch-Zeilen) haben Verwendungen: fremde Quelle -> nichts tun, nichts schreiben
  if (spiegel && (regeln.quelleParsen(spiegel.quelle) || {}).section !== 'repeating_magisch') return;
  const p = spiegel
    ? `${spiegel.quelle.replace(':', '_')}_`
    : String(trigger.name).replace(/^clicked:/, '').replace(/artefakt-benutzen$/, '');
  const g = (feld) => attributes[p + feld];
  const uebrig = regeln.zahl(g('verwendungen'));
  const max = regeln.zahl(g('verwendungen_max'));
  const felder = [`{{name=${regeln.feldText(g('name') || 'Artefakt')}}}`];
  if (uebrig <= 0) {
    felder.push(`{{info=${regeln.feldText(`Verwendungen: 0/${max}`)}}}`, '{{warnung=Keine Verwendungen übrig}}');
  } else {
    const { text: kostenText, warnung } = kostenAnwenden([kostenTeil(g)], '', attributes);
    attributes[`${p}verwendungen`] = uebrig - 1;
    // Verwendungen stehen im Spiegel (Info) -> stille Aenderung selbst abgleichen
    favoritenAbgleichen({ attributes });
    attributes.set();
    felder.push(`{{info=${regeln.feldText(`Verwendungen: ${uebrig - 1}/${max}`)}}}`);
    if (kostenText) felder.push(`{{kosten=${regeln.feldText(kostenText)}}}`);
    if (warnung) felder.push(`{{warnung=${regeln.feldText(warnung)}}}`);
  }
  if (g('beschreibung')) felder.push(`{{beschreibung=${regeln.feldText(g('beschreibung'))}}}`);
  startRoll(`${chatPraefix(attributes)}&{template:cva} ${felder.join(' ')}`, (roll) => finishRoll(roll.rollId));
};

// Text-Daten eines Eintrags (Gabe, Volks-/Kulturmerkmal) -> {name, beschreibung, typText} oder null.
// Text-Talente (art 'talent', Typ text, erlernt) liefern Name + Beschreibung (Chat-Knoepfe, z. B. im Kampf-Tab).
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
  if (q.art === 'talent' && talentSlotGueltig(q)) {
    const p = `${q.section}_${q.rowId}_${q.slot}_`;
    // Wie wurfDatenLaden: nur erlernte Text-Talente in Slots, die Text erlauben (nicht erlernt -> kein Chat)
    if (String(attributes[`${p}typ`]) !== 'text' || !regeln.slotTypErlaubt(q.slot, 'text') || !regeln.istAn(attributes[`${p}erlernt`])) return null;
    return { name: attributes[`${p}name`] || 'Talent', beschreibung: attributes[`${p}beschreibung`] || '', typText: 'Text' };
  }
  return null;
};

// Aktion textSenden: schickt Name + Beschreibung ohne Wuerfel in den Chat (Template cva).
// Die Quelle kommt aus dem Knopfnamen (regeln.quelleAusKnopf: text-senden).
const textSenden = ({ trigger, attributes }) => {
  const { quelle, verwaist } = klickQuelle(trigger, attributes);
  if (verwaist) return verwaistMelden(verwaist, attributes);
  const t = quelle && textDatenLaden(quelle, attributes);
  if (!t) return;
  startRoll(chatPraefix(attributes) + regeln.textTemplate(t.name, t.beschreibung, t.typText), (roll) => finishRoll(roll.rollId));
};

k.registerFuncs({ wuerfelnDirekt, artefaktBenutzen, textSenden });

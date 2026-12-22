/* Favoriten-Spiegel im Kampf-Tab (Spec 6.3, §2: keine Daten an zwei Stellen gepflegt).
   Quellen mit Stern: repeating_waffen/verbrauch/magisch/gaben/grundzauber, Talent-Slots aller Baeume,
   kulturmerkmal, volksmerkmal. Spiegel: regeln.SPIEGEL_FELDER (repeating_favwaffen|favtalente|favverbrauch|favmagisch).
   Jede Spiegelzeile traegt `quelle` (verborgen) und schreibgeschuetzte Kopien der Anzeige-Felder; Wuerfeln,
   In den Chat, Benutzen und der Stern loesen ueber `quelle` die Quelle auf und arbeiten dort.

   Abgleich (favoritenAbgleichen): Soll = regeln.favoritenSoll(alle geladenen Werte), Ist = vorhandene Spiegelzeilen,
   Unterschied = regeln.spiegelDiff -> Zeilen entfernen (removeRepeatingRow), anlegen (generateRowID), Felder
   schreiben (der Proxy schreibt nur geaenderte Werte), Reihenfolge = Quell-Reihenfolge. Idempotent.
   Ausloeser:
   - Stern jeder Quelle: Trigger favoritUmschalten (+favoritStern)
   - Anzeige-Felder der Quellen und FW/Attribute (W): K-Scaffold-'all'-Handler favoritenBeobachten
     (regeln.favoritAusloeser entscheidet; laeuft vor den Berechnungen, daher rechnet favoritenSoll W selbst)
   - Loeschen einer Quellzeile: Fieldset-Trigger (remove:repeating_<section>) -> favoritenAbgleichen
   - Bogen oeffnen: Opener favoritenAbgleichen
   - stille Aenderungen durch Sheetworker (Picker, Artefakt, Baum loeschen) rufen favoritenAbgleichen direkt.
   Zeilen werden NICHT ueber K-Scaffolds `sections` gelesen (Ruling R9), sondern aus den geladenen Attributnamen.
   favoritenAbgleichen ruft attributes.set() NICHT selbst: K-Scaffold setzt am Ende jedes Events; asynchrone
   Aufrufer setzen selbst. */

const VERWAIST = 'Eintrag nicht mehr vorhanden';

// Alle geladenen und ausstehenden Werte als flaches Objekt (Schreibweise der Namen bleibt erhalten).
const attributWerte = (attributes) => {
  const werte = {};
  for (const n of [...Object.keys(attributes.attributes || {}), ...Object.keys(attributes.updates || {})]) werte[n] = attributes[n];
  return werte;
};

// Zeile entfernen und ihre geladenen/ausstehenden Werte vergessen (sonst entstuende beim set() eine Geisterzeile
// bzw. ein spaeterer Abgleich im selben Event saehe die Zeile noch).
const zeileVergessen = (attributes, zeile) => {
  const praefix = `${zeile}_`.toLowerCase();
  for (const quelle of [attributes.updates || {}, attributes.attributes || {}]) {
    for (const n of Object.keys(quelle)) if (n.toLowerCase().startsWith(praefix)) delete quelle[n];
  }
};

// `sections` (K-Scaffold, optional): geloeschte Zeile austragen. Nur Schreibseite, Lesen bleibt ueber Attributnamen (R9).
const spiegelZeileEntfernen = (attributes, zeile, sections) => {
  removeRepeatingRow(zeile);
  zeileVergessen(attributes, zeile);
  const m = zeile.match(/^(repeating_[^_]+)_(.+)$/);
  if (sections && m && sections[m[1]]) sections[m[1]] = sections[m[1]].filter((id) => String(id).toLowerCase() !== m[2].toLowerCase());
};

const favoritenAbgleichen = ({ attributes, sections }) => {
  const werte = attributWerte(attributes);
  const namen = Object.keys(werte);
  const soll = regeln.favoritenSoll(werte);
  for (const section of Object.keys(regeln.SPIEGEL_FELDER)) {
    const eintraege = soll[section];
    const vorhanden = regeln.zeilenIds(namen, section);
    const ist = vorhanden.map((rowId) => ({ rowId, quelle: werte[`${section}_${rowId}_quelle`] }));
    const diff = regeln.spiegelDiff(eintraege, ist);
    for (const rowId of diff.entfernen) spiegelZeileEntfernen(attributes, `${section}_${rowId}`, sections);
    const zeilen = [...diff.aktualisieren, ...diff.hinzufuegen.map((quelle) => ({ rowId: generateRowID(), quelle, neu: true }))];
    // Neue Row-IDs vor dem Schreiben in `sections` eintragen: K-Scaffold expandiert die Cascade dann einmal statt je Feld.
    const neue = zeilen.filter((z) => z.neu).map((z) => z.rowId);
    if (sections && neue.length) sections[section] = [...(sections[section] || []), ...neue];
    const nachQuelle = new Map(zeilen.map((z) => [z.quelle.toLowerCase(), z]));
    for (const e of eintraege) {
      const { rowId } = nachQuelle.get(e.quelle.toLowerCase());
      attributes[`${section}_${rowId}_quelle`] = e.quelle;
      for (const f of regeln.SPIEGEL_FELDER[section]) attributes[`${section}_${rowId}_${f}`] = e[f];
    }
    // Reihenfolge der Quellen: nur setzen, wenn die Anzeige abweicht (neue Zeilen haengt Roll20 hinten an).
    const sollIds = eintraege.map((e) => nachQuelle.get(e.quelle.toLowerCase()).rowId);
    const bleibt = vorhanden.filter((id) => !diff.entfernen.includes(id));
    const istIds = [...regeln.zeilenReihenfolge(bleibt, werte[`_reporder_${section}`]), ...zeilen.filter((z) => z.neu).map((z) => z.rowId)];
    if (sollIds.join(',').toLowerCase() !== istIds.join(',').toLowerCase()) attributes[`_reporder_${section}`] = sollIds;
  }
};

// Stern einer Quelle umgeschaltet (Trigger aus +favoritStern)
const favoritUmschalten = ({ attributes, sections }) => favoritenAbgleichen({ attributes, sections });

// K-Scaffold-'all'-Handler: laeuft bei jedem Event; nur Anzeige-relevante Aenderungen gleichen ab.
const favoritenBeobachten = ({ trigger, attributes, sections }) => {
  if (trigger && trigger.type !== 'fieldset' && regeln.favoritAusloeser(trigger.name)) favoritenAbgleichen({ attributes, sections });
};

const SPIEGEL_RX = new RegExp(`^(${Object.keys(regeln.SPIEGEL_FELDER).join('|')})_([^_]+)_`, 'i');

// Klick in einer Zeile: Spiegelzeile -> {spiegel, zeile, quelle|null (verwaist), name}; sonst null.
const spiegelKlick = (trigger, attributes) => {
  const m = String((trigger && trigger.name) || '').replace(/^clicked:/, '').match(SPIEGEL_RX);
  if (!m) return null;
  const zeile = `${m[1]}_${m[2]}`;
  const quelle = regeln.quelleAufloesen(String(attributes[`${zeile}_quelle`] || ''), attributWerte(attributes));
  return { zeile, quelle, name: attributes[`${zeile}_name`] || '' };
};

// Verwaiste Spiegelzeile: Hinweis im Chat (ohne Wuerfel), dann aufraeumen.
const verwaistMelden = (klick, attributes) => {
  favoritenAbgleichen({ attributes });
  attributes.set();
  startRoll(chatPraefix(attributes) + regeln.warnTemplate(klick.name || 'Favorit', VERWAIST), (roll) => finishRoll(roll.rollId));
};

// Quelle fuer Wuerfel-/Text-Knoepfe: normale Zeilen direkt, Spiegelzeilen ueber `quelle`.
// Liefert {quelle} oder {verwaist: klick}.
const klickQuelle = (trigger, attributes) => {
  const spiegel = spiegelKlick(trigger, attributes);
  if (!spiegel) return { quelle: quelleAusKnopf(trigger) };
  return spiegel.quelle ? { quelle: spiegel.quelle } : { verwaist: spiegel };
};

// Stern im Spiegel: Favorit an der Quelle loeschen (nur wenn sie noch existiert -> keine Geisterzeile), dann abgleichen.
const favoritEntfernen = ({ trigger, attributes, sections }) => {
  const spiegel = spiegelKlick(trigger, attributes);
  if (!spiegel) return;
  const attr = spiegel.quelle && regeln.favoritAttribut(spiegel.quelle);
  if (attr) attributes[attr] = 0;
  favoritenAbgleichen({ attributes, sections });
};

k.registerFuncs({ favoritUmschalten, favoritEntfernen });
k.registerFuncs({ favoritenAbgleichen }, { type: ['opener'] });
k.registerFuncs({ favoritenBeobachten }, { type: ['all'] });

/* Berechnete Werte (Spec 5.2). Alle Rechnungen laufen ueber regeln.* (leere Felder = 0).
   Verdrahtung in Pug per K-Scaffold-Trigger:
   - <key>_fw -> affects: <key>_gw (calculation: 'berechneGw'; triggeredFuncs 'wNachGw' setzt W aller Eintraege)
   - Attribut (staerke, ...) -> triggeredFuncs 'attributGwBerechnen': setzt die 9 GW des Blocks und deren W direkt
   - reflexe_gw / wahrnehmung_gw / initiative_mod -> affects: initiative (calculation: 'berechneInitiative')
   - athletik_gw / zaehigkeit_gw -> affects: traglast (calculation: 'berechneTraglast')
   - Fertigkeits-Select eines Eintrags -> affects: eigenes W (berechneW)
   - Opener 'werteNeuBerechnen': alle GW, W, Initiative, Traglast (bestehende Charaktere)
   W-Felder haengen NICHT mehr per Cascade am GW (Feedback 9): K-Scaffold arbeitet die Warteschlange rekursiv ab
   (set -> processChange -> set); 9 GW x alle W-Felder ergaben tausende Stack-Frames und im Roll20-Worker
   "Maximum call stack size exceeded" -> die Attribut-Aenderung wurde nie gespeichert.
   - ruestung_<zone>_sr/krit/notiz -> affects: kopf_<zone>_* (spiegelRuestung); Opener 'ruestungMigrieren' (alte globale Krit/Notiz)
   - ep_gesamt -> affects: heldenchronik (berechneHeldenchronik), kapitel (berechneKapitel)
   - <key>_fw und Baum-Select leitfertigkeit -> affects: repeating_talentbaeume_$x_leitfertigkeit_fw (berechneLeitFw) */

// Flaches Werte-Objekt (FW, Sterbewert, Ausbildung, Praegung, Attribut) einer Fertigkeit aus K-Scaffold-`attributes`.
const fertigkeitFlach = (key, attributes) => {
  const f = daten.FERTIGKEITEN.find((x) => x.key === key);
  const werte = {};
  if (!f) return werte;
  for (const name of [`${key}_fw`, `${key}_sterbewert`, `${key}_ausbildung`, `${key}_praegung`, f.attribut]) {
    werte[name] = attributes[name];
  }
  return werte;
};

// Werte einer Fertigkeit fuer Wuerfe: {gw, fuenfZaehlt, name} | null (regeln.fertigkeitWerte).
const fertigkeitWerte = (key, attributes) => {
  if (!daten.FERTIGKEITEN.some((x) => x.key === key)) return null;
  return regeln.fertigkeitWerte(key, fertigkeitFlach(key, attributes));
};

// GW bzw. W (GW der gewaehlten Fertigkeit): regeln.fertigkeitW, dieselbe Funktion wie im Favoriten-Spiegel; leer/unbekannt -> 0.
const fertigkeitGw = (key, attributes) => regeln.fertigkeitW(key, fertigkeitFlach(key, attributes));

// Soll-Werte schreiben, nur bei Abweichung (der Proxy liefert fuer nie gespeicherte Zahlenfelder den HTML-Standardwert).
// Jede Zuweisung reiht die affects des Ziels ein (GW -> Initiative/Traglast); W-Felder haben keine affects.
const sollSchreiben = (attributes, soll) => {
  for (const [name, wert] of Object.entries(soll)) {
    if (String(attributes[name]) !== String(wert)) attributes[name] = wert;
  }
};

// GW der Fertigkeiten `keys` (undefined = alle) und W aller Eintraege mit diesen Fertigkeiten direkt setzen
// (Zeilen aus Attributnamen, R9). attributWerte steht in js/_favoriten.js (alle geladenen und ausstehenden Werte).
const gwUndWSetzen = (keys, attributes) => {
  const werte = attributWerte(attributes);
  sollSchreiben(attributes, { ...regeln.gwSoll(werte, keys), ...regeln.wFelderSoll(werte, keys) });
};

// triggeredFuncs des Attributs (staerke, geschick, geist, seele): die 9 GW des Blocks + deren W.
const attributGwBerechnen = ({ trigger, attributes }) => {
  const attribut = String(trigger.name || '').replace(/^attr_/, '').toLowerCase();
  const keys = daten.FERTIGKEITEN.filter((f) => f.attribut === attribut).map((f) => f.key);
  if (keys.length) gwUndWSetzen(keys, attributes);
};

// triggeredFuncs des GW (laeuft, wenn eine FW-Aenderung den GW ueber die Cascade neu berechnet): W aller Eintraege
// mit dieser Fertigkeit. Rechnet aus FW + Attribut, unabhaengig davon, ob der GW schon geschrieben ist.
const wNachGw = ({ trigger, attributes }) => {
  const key = String(trigger.name || '').replace(/^attr_/, '').replace(/_gw$/, '');
  sollSchreiben(attributes, regeln.wFelderSoll(attributWerte(attributes), [key]));
};

// Opener: bestehende Charaktere (vor diesem Fix oder nie ausgeloeste Cascade) zeigen sonst veraltete GW/W.
const werteNeuBerechnen = ({ attributes }) => {
  gwUndWSetzen(undefined, attributes);
  sollSchreiben(attributes, {
    initiative: regeln.initiative(attributes.reflexe_gw, attributes.wahrnehmung_gw, attributes.initiative_mod),
    traglast: regeln.traglast(attributes.athletik_gw, attributes.zaehigkeit_gw),
  });
};

// calculation-Funktionen: Rueckgabewert wird als Wert des ausloesenden Attributs gesetzt.
const berechneGw = ({ trigger, attributes }) => {
  const key = trigger.name.replace(/^attr_/, '').replace(/_gw$/, '');
  return fertigkeitGw(key, attributes);
};

const berechneInitiative = ({ attributes }) =>
  regeln.initiative(attributes.reflexe_gw, attributes.wahrnehmung_gw, attributes.initiative_mod);

const berechneTraglast = ({ attributes }) =>
  regeln.traglast(attributes.athletik_gw, attributes.zaehigkeit_gw);

// W = GW der gewaehlten Fertigkeit des Eintrags (Zeilenprefix aus dem Attributnamen, z. B. repeating_waffen_<id>_).
const berechneW = ({ trigger, attributes }) => {
  const prefix = trigger.name.replace(/^attr_/, '').replace(/w$/, '');
  return fertigkeitGw(attributes[`${prefix}fertigkeit`], attributes);
};

// Leitfertigkeits-FW eines Talentbaums = FW der gewaehlten Fertigkeit (Spec 6.6, "Leitfertigkeit: X FW: n").
// Ausloeser: Auswahl leitfertigkeit der Zeile und jeder <key>_fw (affects ueber alle Baumzeilen).
const berechneLeitFw = ({ trigger, attributes }) => {
  const prefix = trigger.name.replace(/^attr_/, '').replace(/leitfertigkeit_fw$/, '');
  const key = attributes[`${prefix}leitfertigkeit`];
  return daten.FERTIGKEITEN.some((f) => f.key === key) ? regeln.zahl(attributes[`${key}_fw`]) : 0;
};

// Lesbare Buff-Kurzanzeige (Spec 7): "+1 Würfel", "+1 Schaden", bei Sonstiges der Text; Wert 0 -> leer.
// Zeilenprefix aus dem Attributnamen (<prefix>buff_anzeige); Ausloeser: buff_art, buff_wert, buff_text.
const berechneBuffAnzeige = ({ trigger, attributes }) => {
  const prefix = trigger.name.replace(/^attr_/, '').replace(/buff_anzeige$/, '');
  return regeln.buffKurz(attributes[`${prefix}buff_art`], attributes[`${prefix}buff_wert`], attributes[`${prefix}buff_text`]);
};

// Beim Oeffnen: buff_anzeige aller Eintraege setzen (Zeilen aus den geladenen Attributnamen, R9), damit vor dem Update
// angelegte Zeilen die Kurzanzeige zeigen. Schreibt nur bei Abweichung (idempotent, keine Geisterattribute).
const buffAnzeigenAktualisieren = ({ attributes }) => {
  const werte = {};
  for (const n of [...Object.keys(attributes.attributes || {}), ...Object.keys(attributes.updates || {})]) werte[n] = attributes[n];
  const soll = regeln.buffAnzeigenSoll(werte);
  const klein = {};
  for (const n of Object.keys(werte)) klein[n.toLowerCase()] = werte[n];
  for (const [name, text] of Object.entries(soll)) {
    const aktuell = klein[name.toLowerCase()];
    if (String(aktuell === undefined || aktuell === null ? '' : aktuell) !== text) attributes[name] = text;
  }
};

// Kopf-Rüstungsanzeige spiegelt die Ruestung im Ausruestungs-Tab (kopf_torso_sr <- ruestung_torso_sr).
const spiegelRuestung = ({ trigger, attributes }) => {
  const quelle = attributes[trigger.name.replace(/^attr_/, '').replace(/^kopf_/, 'ruestung_')];
  return quelle === undefined || quelle === null ? '' : quelle;
};

// Heldenchronik-Stufe (Key) aus ep_gesamt; leer = 0 = geruecht. Ausloeser: ep_gesamt (affects heldenchronik).
const berechneHeldenchronik = ({ attributes }) => regeln.heldenchronikStufe(attributes.ep_gesamt);

// Kapitel (Kopf, schreibgeschuetzt) = Name der Heldenchronik-Stufe (Feedback 5). Ausloeser: ep_gesamt (affects kapitel).
const berechneKapitel = ({ attributes }) => regeln.heldenchronikName(attributes.ep_gesamt);

// Beim Oeffnen neu berechnen, damit bestehende Charaktere die richtige Stufe und das Kapitel zeigen (Calculations laufen
// nur bei Aenderungen). Schreibt nur bei Abweichung (Proxy vergleicht mit dem geladenen Wert): keine Geisterattribute.
const heldenchronikAktualisieren = ({ attributes }) => {
  // Freitext aus dem frueher beschreibbaren Kapitel-Feld nicht verlieren: einmalig in die Notizen
  const notizen = regeln.kapitelRettung(attributes.kapitel, attributes.notizen);
  if (notizen !== null) attributes.notizen = notizen;
  sollSchreiben(attributes, {
    heldenchronik: regeln.heldenchronikStufe(attributes.ep_gesamt),
    kapitel: regeln.heldenchronikName(attributes.ep_gesamt),
  });
};

// Opener (Feedback 8): alte globale Ruestungs-Krit/-Notiz einmalig in die Zone Torso uebernehmen (regeln.ruestungMigration).
// Die Zuweisung an ruestung_torso_* reiht deren affects ein -> der Kopf-Spiegel (kopf_torso_*) zieht nach.
const ruestungMigrieren = ({ attributes }) => {
  const neu = regeln.ruestungMigration({
    ruestung_krit: attributes.ruestung_krit, ruestung_notiz: attributes.ruestung_notiz,
    ruestung_torso_krit: attributes.ruestung_torso_krit, ruestung_torso_notiz: attributes.ruestung_torso_notiz,
  });
  for (const [name, wert] of Object.entries(neu)) attributes[name] = wert;
};

k.registerFuncs({ heldenchronikAktualisieren, buffAnzeigenAktualisieren, werteNeuBerechnen, ruestungMigrieren }, { type: ['opener'] });
k.registerFuncs({ attributGwBerechnen, wNachGw });
k.registerFuncs({
  berechneBuffAnzeige, berechneHeldenchronik, berechneKapitel, berechneGw, berechneInitiative, berechneTraglast, berechneW,
  berechneLeitFw, spiegelRuestung,
});

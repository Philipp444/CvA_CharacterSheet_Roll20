/* Berechnete Werte (Spec 5.2). Alle Rechnungen laufen ueber regeln.* (leere Felder = 0).
   Verdrahtung in Pug per K-Scaffold-Trigger:
   - <key>_fw und Attribut (staerke, ...) -> affects: <key>_gw
   - <key>_gw hat calculation: 'berechneGw'
   - reflexe_gw / wahrnehmung_gw -> affects: initiative (calculation: 'berechneInitiative')
   - athletik_gw / zaehigkeit_gw -> affects: traglast (calculation: 'berechneTraglast')
   - jeder <key>_gw -> affects: W-Felder aller Eintraege (berechneW); Fertigkeits-Select -> eigenes W
   - ruestung_<zone>_sr/krit/notiz -> affects: kopf_* (spiegelRuestung)
   - ep_gesamt -> affects: heldenchronik (berechneHeldenchronik)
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

// calculation-Funktionen: Rueckgabewert wird als Wert des ausloesenden Attributs gesetzt.
const berechneGw = ({ trigger, attributes }) => {
  const key = trigger.name.replace(/^attr_/, '').replace(/_gw$/, '');
  return fertigkeitGw(key, attributes);
};

const berechneInitiative = ({ attributes }) =>
  regeln.initiative(attributes.reflexe_gw, attributes.wahrnehmung_gw);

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

// Beim Oeffnen neu berechnen, damit bestehende Charaktere die richtige Stufe zeigen (Calculations laufen nur bei Aenderungen).
const heldenchronikAktualisieren = ({ attributes }) => {
  attributes.heldenchronik = regeln.heldenchronikStufe(attributes.ep_gesamt);
};

k.registerFuncs({ heldenchronikAktualisieren, buffAnzeigenAktualisieren }, { type: ['opener'] });
k.registerFuncs({ berechneBuffAnzeige, berechneHeldenchronik, berechneGw, berechneInitiative, berechneTraglast, berechneW, berechneLeitFw, spiegelRuestung });

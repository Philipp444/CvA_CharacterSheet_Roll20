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

// Werte einer Fertigkeit aus K-Scaffold-`attributes` (oder einem Objekt) lesen: {gw, fuenfZaehlt, name} | null.
// Task 6 nutzt dies fuer Wuerfe.
const fertigkeitWerte = (key, attributes) => {
  const f = daten.FERTIGKEITEN.find((x) => x.key === key);
  if (!f) return null;
  const werte = {};
  for (const name of [`${key}_fw`, `${key}_sterbewert`, `${key}_ausbildung`, `${key}_praegung`, f.attribut]) {
    werte[name] = attributes[name];
  }
  return regeln.fertigkeitWerte(key, werte);
};

// calculation-Funktionen: Rueckgabewert wird als Wert des ausloesenden Attributs gesetzt.
const berechneGw = ({ trigger, attributes }) => {
  const key = trigger.name.replace(/^attr_/, '').replace(/_gw$/, '');
  const w = fertigkeitWerte(key, attributes);
  return w ? w.gw : 0;
};

const berechneInitiative = ({ attributes }) =>
  regeln.initiative(attributes.reflexe_gw, attributes.wahrnehmung_gw);

const berechneTraglast = ({ attributes }) =>
  regeln.traglast(attributes.athletik_gw, attributes.zaehigkeit_gw);

// W = GW der gewaehlten Fertigkeit des Eintrags (Zeilenprefix aus dem Attributnamen, z. B. repeating_waffen_<id>_).
const berechneW = ({ trigger, attributes }) => {
  const prefix = trigger.name.replace(/^attr_/, '').replace(/w$/, '');
  const w = fertigkeitWerte(attributes[`${prefix}fertigkeit`], attributes);
  return w ? w.gw : 0;
};

// Leitfertigkeits-FW eines Talentbaums = FW der gewaehlten Fertigkeit (Spec 6.6, "Leitfertigkeit: X FW: n").
// Ausloeser: Auswahl leitfertigkeit der Zeile und jeder <key>_fw (affects ueber alle Baumzeilen).
const berechneLeitFw = ({ trigger, attributes }) => {
  const prefix = trigger.name.replace(/^attr_/, '').replace(/leitfertigkeit_fw$/, '');
  const key = attributes[`${prefix}leitfertigkeit`];
  return daten.FERTIGKEITEN.some((f) => f.key === key) ? regeln.zahl(attributes[`${key}_fw`]) : 0;
};

// Kopf-Rüstungsanzeige spiegelt die Ruestung im Ausruestungs-Tab (kopf_torso_sr <- ruestung_torso_sr).
const spiegelRuestung = ({ trigger, attributes }) => {
  const quelle = attributes[trigger.name.replace(/^attr_/, '').replace(/^kopf_/, 'ruestung_')];
  return quelle === undefined || quelle === null ? '' : quelle;
};

// Heldenchronik-Stufe (Key) aus ep_gesamt; leer = 0 = geruecht. Ausloeser: ep_gesamt (affects heldenchronik).
const berechneHeldenchronik = ({ attributes }) => regeln.heldenchronikStufe(attributes.ep_gesamt);

k.registerFuncs({ berechneHeldenchronik, berechneGw, berechneInitiative, berechneTraglast, berechneW, berechneLeitFw, spiegelRuestung });

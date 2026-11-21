/* Talente-Tab (Spec 6.6): Unter-Tabs Grundzauber + je Talentbaum eine Zeile von repeating_talentbaeume.
   Zustand: global talente_aktiv ('grundzauber' oder Row-ID), je Zeile ist_aktiv (0/1, steuert per CSS
   Reiterfarbe und sichtbaren Inhalt). Alles synchron ueber den K-Scaffold-`attributes`-Proxy (Ruling R8).

   Ruling R9: Die Baumzeilen werden NICHT allein aus K-Scaffolds `sections` gelesen (orderSection verwirft
   gemischtgeschriebene Row-IDs ausserhalb von _reporder), sondern aus den geladenen Attributnamen
   (repeating_talentbaeume_<id>_..., Schreibweise bleibt erhalten) plus `sections` als Ergaenzung. */

const TALENT_SECTION = 'repeating_talentbaeume';

const talentbaumIds = (attributes, sections) => regeln.zeilenIds([
  ...Object.keys(attributes.attributes || {}),
  ...Object.keys(attributes.updates || {}),
  ...((sections && sections[TALENT_SECTION]) || []).map((id) => `${TALENT_SECTION}_${id}_`),
], TALENT_SECTION);

// Row-ID aus dem Knopfnamen einer Zeile (repeating_talentbaeume_<id>_talentbaum-waehlen)
const talentRowId = (trigger) => {
  const m = String((trigger && trigger.name) || '').replace(/^clicked:/, '').match(/^repeating_[^_]+_([^_]+)_/);
  return m ? m[1] : null;
};

// Setzt talente_aktiv und ist_aktiv aller Zeilen konsistent (genau ein Baum oder Grundzauber aktiv).
const talentTabSetzen = (attributes, aktiv, ids) => {
  const z = regeln.talentTabZustand(aktiv, ids);
  attributes.talente_aktiv = z.aktiv;
  for (const id of Object.keys(z.ist)) attributes[`${TALENT_SECTION}_${id}_ist_aktiv`] = z.ist[id];
  attributes.set();
};

const grundzauberWaehlen = ({ attributes, sections }) =>
  talentTabSetzen(attributes, 'grundzauber', talentbaumIds(attributes, sections));

const talentbaumWaehlen = ({ trigger, attributes, sections }) => {
  const id = talentRowId(trigger);
  if (!id) return;
  talentTabSetzen(attributes, id, talentbaumIds(attributes, sections));
};

// "+": neue Zeile (Row-ID ueber Roll20 generateRowID), wird sofort aktiv.
const talentbaumHinzufuegen = ({ attributes, sections }) => {
  const ids = talentbaumIds(attributes, sections);
  const id = generateRowID();
  attributes[`${TALENT_SECTION}_${id}_name`] = regeln.neuerTalentbaumName(ids.map((x) => attributes[`${TALENT_SECTION}_${x}_name`]));
  talentTabSetzen(attributes, id, [...ids, id]);
};

// Loeschen nur mit gesetzter Bestaetigung im Zahnrad-Menue. War der Baum aktiv, wird Grundzauber aktiv.
const talentbaumLoeschen = ({ trigger, attributes, sections }) => {
  const id = talentRowId(trigger);
  if (!id || !regeln.istAn(attributes[`${TALENT_SECTION}_${id}_loeschen_bestaetigt`])) return;
  const rest = talentbaumIds(attributes, sections).filter((x) => x.toLowerCase() !== id.toLowerCase());
  removeRepeatingRow(`${TALENT_SECTION}_${id}`);
  // Ausstehende Schreibzugriffe und geladene Werte der geloeschten Zeile verwerfen (sonst entstuende eine
  // Geisterzeile); danach Talent-Favoriten des Baums aus dem Kampf-Tab entfernen (js/_favoriten.js).
  zeileVergessen(attributes, `${TALENT_SECTION}_${id}`);
  favoritenAbgleichen({ attributes, sections });
  talentTabSetzen(attributes, String(attributes.talente_aktiv), rest);
};

// Beim Oeffnen: verwaiste talente_aktiv (Baum geloescht) auf Grundzauber zuruecksetzen, ist_aktiv angleichen.
const talenteAbgleichen = ({ attributes, sections }) =>
  talentTabSetzen(attributes, String(attributes.talente_aktiv), talentbaumIds(attributes, sections));

// "Grundzauber hinzufuegen": neue Zeile in repeating_grundzauber.
const grundzauberHinzufuegen = ({ attributes }) => {
  const id = generateRowID();
  attributes[`repeating_grundzauber_${id}_name`] = '';
  attributes[`repeating_grundzauber_${id}_kosten_abziehen`] = 1;
  attributes.set();
};

k.registerFuncs({ grundzauberWaehlen, talentbaumWaehlen, talentbaumHinzufuegen, talentbaumLoeschen, grundzauberHinzufuegen });
k.registerFuncs({ talenteAbgleichen }, { type: ['opener'] });

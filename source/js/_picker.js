/* Fertigkeiten-Picker (Spec 7): globales Overlay. Zielattribut steht in picker_ziel
   (z. B. repeating_magisch_-Nx_fertigkeiten); Liste <-> Checkboxen ueber regeln.pickerAusListe/pickerZuListe.
   Alles laeuft ueber den K-Scaffold-`attributes`-Proxy (Ruling R8). */

const pickerOeffnen = ({ trigger, attributes }) => {
  const ziel = regeln.pickerZielAusKnopf(trigger);
  if (!ziel) return;
  const karte = regeln.pickerAusListe(attributes[ziel]);
  for (const name of Object.keys(karte)) attributes[name] = karte[name];
  attributes.picker_ziel = ziel;
  attributes.picker_offen = 1;
  attributes.set();
};

const pickerUebernehmen = ({ attributes }) => {
  const ziel = attributes.picker_ziel;
  // Zeile waehrend des offenen Overlays geloescht? Dann nichts schreiben (sonst entsteht eine Geisterzeile).
  // Existenz ueber die geladenen Attribute der Zeile (Praefix repeating_<sec>_<id>_, ohne Gross-/Kleinschreibung),
  // NICHT ueber `sections`: K-Scaffolds orderSection verwirft gemischtgeschriebene Row-IDs ausserhalb von _reporder.
  const zeile = ziel && String(ziel).match(/^(repeating_[^_]+_[^_]+_)/);
  const praefix = zeile && zeile[1].toLowerCase();
  const zeileDa = !zeile || Object.keys(attributes.attributes || {}).some((n) => n.toLowerCase().startsWith(praefix));
  if (ziel && zeileDa) {
    const werte = {};
    for (const name of Object.keys(regeln.pickerAusListe(''))) werte[name] = attributes[name];
    const liste = regeln.pickerZuListe(werte);
    attributes[ziel] = liste;
    attributes[`${ziel}_anzeige`] = regeln.fertigkeitenAnzeige(liste);
    // Fertigkeiten eines Buffs stehen im Spiegel (Info) -> stille Aenderung selbst abgleichen
    favoritenAbgleichen({ attributes });
  }
  attributes.picker_offen = 0;
  attributes.set();
};

const pickerAbbrechen = ({ attributes }) => {
  attributes.picker_offen = 0;
  attributes.set();
};

k.registerFuncs({ pickerOeffnen, pickerUebernehmen, pickerAbbrechen });

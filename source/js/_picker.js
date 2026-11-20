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

const pickerUebernehmen = ({ attributes, sections }) => {
  const ziel = attributes.picker_ziel;
  // Zeile waehrend des offenen Overlays geloescht? Dann nichts schreiben (sonst entsteht eine Geisterzeile).
  // (Roll20-Zeilen-IDs sind kleingeschrieben; K-Scaffold liefert in sections nur existierende Zeilen.)
  const zeile = ziel && String(ziel).match(/^(repeating_[^_]+)_([^_]+)_/);
  const zeileDa = !zeile || ((sections && sections[zeile[1]]) || []).some((id) => String(id).toLowerCase() === zeile[2].toLowerCase());
  if (ziel && zeileDa) {
    const werte = {};
    for (const name of Object.keys(regeln.pickerAusListe(''))) werte[name] = attributes[name];
    const liste = regeln.pickerZuListe(werte);
    attributes[ziel] = liste;
    attributes[`${ziel}_anzeige`] = regeln.fertigkeitenAnzeige(liste);
  }
  attributes.picker_offen = 0;
  attributes.set();
};

const pickerAbbrechen = ({ attributes }) => {
  attributes.picker_offen = 0;
  attributes.set();
};

k.registerFuncs({ pickerOeffnen, pickerUebernehmen, pickerAbbrechen });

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
  if (ziel) {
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

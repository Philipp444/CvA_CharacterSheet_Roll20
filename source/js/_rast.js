/* Rast (Spec 5.3): fuellt ST, FO, LP, MA, MY um rast_wert auf, gedeckelt auf das Maximum. */

// Chatausgabe der Rast. Task 6 ersetzt diese Funktion durch das Roll-Template.
const rastMeldung = (name, betrag) => {
  const text = `/em ${name} rastet (+${betrag} auf ST, FO, LP, MA, MY)`;
  startRoll(text, (roll) => finishRoll(roll.rollId));
};

const rastHalten = () => {
  const kuerzel = Object.keys(daten.RESSOURCEN);
  const felder = [];
  for (const kz of kuerzel) felder.push(daten.RESSOURCEN[kz], `${daten.RESSOURCEN[kz]}_max`);
  getAttrs([...felder, 'rast_wert', 'character_name'], (v) => {
    const betrag = regeln.zahl(v.rast_wert);
    const werte = {};
    for (const kz of kuerzel) {
      const attr = daten.RESSOURCEN[kz];
      werte[kz] = { aktuell: v[attr], max: v[`${attr}_max`] };
    }
    const neu = regeln.rast(werte, betrag);
    const setzen = {};
    for (const kz of kuerzel) setzen[daten.RESSOURCEN[kz]] = neu[kz];
    setAttrs(setzen);
    rastMeldung(v.character_name || 'Charakter', betrag);
  });
};

k.registerFuncs({ rastHalten });

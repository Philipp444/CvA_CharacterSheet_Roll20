/* Rast (Spec 5.3): fuellt ST, FO, LP, MA, MY um rast_wert auf, gedeckelt auf das Maximum. */

// Chatausgabe der Rast ueber das Roll-Template cva (Felder name + info). praefix: chatPraefix (Spieler-Modus '').
const rastMeldung = (name, betrag, praefix = '') => {
  const text = `${praefix}&{template:cva} {{name=${regeln.templateText(`${name} rastet`)}}} `
    + `{{info=${regeln.templateText(`+${betrag} auf ST, FO, LP, MA, MY`)}}}`;
  startRoll(text, (roll) => finishRoll(roll.rollId));
};

// Synchron ueber den K-Scaffold-`attributes`-Proxy (Ruling R8): stille Schreibvorgaenge, kein eigenes getAttrs.
const rastHalten = ({ attributes }) => {
  const betrag = regeln.zahl(attributes.rast_wert);
  const kuerzel = Object.keys(daten.RESSOURCEN);
  const werte = {};
  for (const kz of kuerzel) {
    const attr = daten.RESSOURCEN[kz];
    werte[kz] = { aktuell: attributes[attr], max: attributes[`${attr}_max`] };
  }
  const neu = regeln.rast(werte, betrag);
  for (const kz of kuerzel) attributes[daten.RESSOURCEN[kz]] = neu[kz];
  attributes.set();
  rastMeldung(attributes.character_name || 'Charakter', betrag, chatPraefix(attributes));
};

k.registerFuncs({ rastHalten });

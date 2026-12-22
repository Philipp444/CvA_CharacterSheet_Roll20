/* NSC-Bogen (Spec 2026-12-23, Ziele 11-17, "Startwerte (Option B)").

   chatPraefix(attributes): Praefix fuer jeden startRoll des Bogens (Wurf, Hinweise, Text-Senden, Rast). '/w gm ' nur im
     NSC-Modus mit angehaktem nsc_fluestern, sonst '' (Spieler-Modus bleibt unveraendert). Logik: regeln.chatPraefix.
   nscStartwert (triggeredFuncs an allen Feldern ausser `wuerfel` in Merkmal- und Angriffszeilen, pug/_nsc.pug):
     Roll20 meldet das Anlegen einer Zeile nicht; beim ersten geaenderten Feld einer Zeile mit leerem `wuerfel` wird der
     Startwert aus der aktuellen Stufe gesetzt (regeln.nscStartwuerfel). Gesetzte Werte (auch 0) bleiben unangetastet;
     spaetere Stufenaenderungen aendern sie nicht.

   Alles synchron ueber den K-Scaffold-`attributes`-Proxy (Ruling R8). K-Scaffold setzt am Ende des Events selbst. */

const chatPraefix = (attributes) => regeln.chatPraefix(attributWerte(attributes));

const NSC_START_ART = { repeating_nscmerkmale: 'merkmal', repeating_nscangriffe: 'angriff' };

const nscStartwert = ({ trigger, attributes }) => {
  const m = String((trigger && trigger.name) || '').replace(/^attr_/, '').match(/^(repeating_[^_]+)_([^_]+)_/i);
  const art = m && NSC_START_ART[m[1].toLowerCase()];
  if (!art) return;
  const feld = `${m[1]}_${m[2]}_wuerfel`;
  const wert = attributes[feld];
  // Der Proxy liefert fuer das leere Zahlenfeld den Cascade-Standard '' (HTML value=''), nicht 0.
  if (wert !== undefined && wert !== null && String(wert).trim() !== '') return;
  attributes[feld] = regeln.nscStartwuerfel(attributes.nsc_stufe, art);
};

k.registerFuncs({ nscStartwert });

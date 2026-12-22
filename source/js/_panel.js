/* Goldenes Wurf-Panel (Spec 8.2, 5.1, 5.4). Overlay ueber dem Bogen (pug/_panel.pug), Sichtbarkeit ueber panel_offen.

   panelOeffnen (goldener Wuerfel jedes Eintrags, auch Spiegelzeilen im Kampf-Tab ueber klickQuelle):
     Quelle -> wurfDatenLaden; verwaist -> Hinweis (verwaistMelden), nicht wuerfelbar -> Hinweis "Nicht würfelbar",
     Panel bleibt zu. Sonst: Titel, Basis (W), Extras 0, SG 1, Ausgezeichnet ab 4, RP-Ressource leer, repeating_panelmods neu aus
     regeln.modKandidaten (nichts angehakt), Vorschau.
   panelVorschauAktualisieren (aktiv-Checkbox einer Mod-Zeile, Zusaetzliche Wuerfel): panel_vorschau = regeln.panelVorschau.
   panelWuerfeln: Optionen aus angehakten Mods + freien Feldern (regeln.panelOptionen), Panel schliessen und leeren,
     wurfAusfuehren (Kosten des Eintrags + angehakter Boni-Talente mit kosten_abziehen, RP ueber panel_rp_ressource).
   panelAbbrechen: schliessen und leeren, kein Wurf, keine Kosten.

   Alles bis startRoll synchron ueber den K-Scaffold-`attributes`-Proxy (Ruling R8). Mod-Zeilen werden aus den geladenen
   Attributnamen gelesen (Ruling R9); neue Row-IDs werden vor dem Schreiben in `sections` eingetragen, damit K-Scaffold
   die Cascade nur einmal (beim ersten Feld) statt fuer jedes Feld neu expandiert (nur Schreibseite). */

const PANEL_MODS = 'repeating_panelmods';
const PANEL_MOD_FELDER = ['quelle', 'name', 'anzeige', 'art', 'wert', 'aktiv', 'kosten', 'kosten_ressource', 'kosten_abziehen', 'kosten_text'];
const NICHT_WUERFELBAR = 'Nicht würfelbar';

// Vorhandene Mod-Zeilen in Anzeige-Reihenfolge als {id, ...Felder}
const panelModZeilen = (attributes) => {
  const werte = attributWerte(attributes);
  const ids = regeln.zeilenReihenfolge(regeln.zeilenIds(Object.keys(werte), PANEL_MODS), werte[`_reporder_${PANEL_MODS}`]);
  return ids.map((id) => {
    const z = { id };
    for (const f of PANEL_MOD_FELDER) z[f] = attributes[`${PANEL_MODS}_${id}_${f}`];
    return z;
  });
};

// Alle Mod-Zeilen entfernen (Roll20 + geladene/ausstehende Werte + K-Scaffold-sections)
const panelModsLeeren = (attributes, sections) => {
  const ids = panelModZeilen(attributes).map((z) => z.id);
  for (const id of ids) {
    removeRepeatingRow(`${PANEL_MODS}_${id}`);
    zeileVergessen(attributes, `${PANEL_MODS}_${id}`);
  }
  if (sections && sections[PANEL_MODS]) {
    const weg = new Set(ids.map((id) => id.toLowerCase()));
    sections[PANEL_MODS] = sections[PANEL_MODS].filter((id) => !weg.has(String(id).toLowerCase()));
  }
};

// Kandidaten als neue Zeilen anlegen (aktiv 0). IDs zuerst in sections registrieren (eine Cascade-Expansion).
const panelModsAnlegen = (attributes, sections, kandidaten) => {
  const ids = kandidaten.map(() => generateRowID());
  if (sections) sections[PANEL_MODS] = [...(sections[PANEL_MODS] || []), ...ids];
  kandidaten.forEach((m, i) => {
    const p = `${PANEL_MODS}_${ids[i]}_`;
    attributes[`${p}quelle`] = m.quelle;
    attributes[`${p}name`] = m.name;
    attributes[`${p}anzeige`] = m.anzeige;
    attributes[`${p}art`] = m.art;
    attributes[`${p}wert`] = m.wert;
    attributes[`${p}aktiv`] = 0;
    attributes[`${p}kosten`] = m.kosten;
    attributes[`${p}kosten_ressource`] = m.kosten_ressource;
    attributes[`${p}kosten_abziehen`] = m.kosten_abziehen ? 1 : 0;
    attributes[`${p}kosten_text`] = m.kosten_text;
  });
};

// Vorschau nur mit Fertigkeit, ausser die Quelle traegt ihre Wuerfelzahl selbst (NSC: panel_wuerfel_fest)
const vorschauBerechnen = (attributes) => (attributes.panel_fertigkeit || regeln.istAn(attributes.panel_wuerfel_fest)
  ? regeln.panelVorschau(attributes.panel_basis, panelModZeilen(attributes), attributes.panel_extra_wuerfel)
  : 0);

// RP-Auswahl noetig, wenn der Eintrag selbst oder ein Kandidat RP-Kosten hat, die abgezogen werden (kosten_abziehen)
const rpNoetig = (wurf, kandidaten) =>
  (wurf.kosten.ressource === 'rp' && wurf.kosten.abziehen !== false && regeln.zahl(wurf.kosten.wert) > 0)
  || kandidaten.some((m) => m.kosten_ressource === 'rp' && m.kosten > 0 && m.kosten_abziehen);

const panelOeffnen = ({ trigger, attributes, sections }) => {
  const { quelle, verwaist } = klickQuelle(trigger, attributes);
  if (verwaist) return verwaistMelden(verwaist, attributes);
  if (!quelle) return;
  const wurf = wurfDatenLaden(quelle, attributes);
  if (wurf.nichtWuerfelbar) {
    startRoll(chatPraefix(attributes) + regeln.warnTemplate(wurf.name || 'Eintrag', NICHT_WUERFELBAR), (roll) => finishRoll(roll.rollId));
    return;
  }
  // NSC-Wuerfe (wuerfelFest): keine Modifikator-Kandidaten aus Spieler-Daten (Spec Ziel 14), nur freie Felder
  const kandidaten = wurf.wuerfelFest ? [] : regeln.modKandidaten(attributWerte(attributes), wurf.fertigkeitKey);
  panelModsLeeren(attributes, sections);
  panelModsAnlegen(attributes, sections, kandidaten);
  attributes.panel_quelle = quelle;
  attributes.panel_fertigkeit = wurf.fertigkeitKey;
  attributes.panel_wuerfel_fest = wurf.wuerfelFest ? 1 : 0;
  attributes.panel_titel = regeln.panelTitel(wurf);
  attributes.panel_basis = regeln.zahl(wurf.basisWuerfel);
  attributes.panel_extra_wuerfel = 0;
  attributes.panel_extra_erfolge = 0;
  attributes.panel_extra_schaden = 0;
  attributes.panel_sg = 1;
  attributes.panel_ausgezeichnet_ab = 4;
  attributes.panel_rp_ressource = '';
  attributes.panel_rp_noetig = rpNoetig(wurf, kandidaten) ? 1 : 0;
  attributes.panel_mods_anzahl = kandidaten.length;
  attributes.panel_vorschau = vorschauBerechnen(attributes);
  attributes.panel_offen = 1;
  attributes.set();
};

const panelVorschauAktualisieren = ({ attributes }) => {
  attributes.panel_vorschau = vorschauBerechnen(attributes);
  attributes.set();
};

const panelSchliessen = (attributes, sections) => {
  panelModsLeeren(attributes, sections);
  attributes.panel_mods_anzahl = 0;
  attributes.panel_offen = 0;
};

const panelWuerfeln = ({ attributes, sections }) => {
  const optionen = regeln.panelOptionen(panelModZeilen(attributes), {
    extraWuerfel: attributes.panel_extra_wuerfel,
    extraErfolge: attributes.panel_extra_erfolge,
    extraSchaden: attributes.panel_extra_schaden,
    sg: attributes.panel_sg,
    ausgezeichnetAb: attributes.panel_ausgezeichnet_ab,
    rpRessource: attributes.panel_rp_ressource,
  });
  // Quelle waehrend des offenen Panels geloescht? Dann Hinweis statt Wurf (keine Geisterzeile, keine Kosten).
  const quelle = regeln.quelleAufloesen(String(attributes.panel_quelle || ''), attributWerte(attributes));
  panelSchliessen(attributes, sections);
  attributes.set();
  if (!quelle) {
    startRoll(chatPraefix(attributes) + regeln.warnTemplate('Wurf', VERWAIST), (roll) => finishRoll(roll.rollId));
    return;
  }
  const wurf = wurfDatenLaden(quelle, attributes);
  if (wurf.nichtWuerfelbar) {
    startRoll(chatPraefix(attributes) + regeln.warnTemplate(wurf.name || 'Eintrag', NICHT_WUERFELBAR), (roll) => finishRoll(roll.rollId));
    return;
  }
  return wurfAusfuehren(wurf, optionen, attributes);
};

const panelAbbrechen = ({ attributes, sections }) => {
  panelSchliessen(attributes, sections);
  attributes.set();
};

k.registerFuncs({ panelOeffnen, panelVorschauAktualisieren, panelWuerfeln, panelAbbrechen });

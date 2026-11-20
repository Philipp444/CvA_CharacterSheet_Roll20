/* Wuerfel-Aktionen. Platzhalter: Task 6 (Wurf) und Task 13 (Panel) ersetzen die Rumpf-Funktionen.
   Der ausloesende Knopf heisst z. B. act_fertigkeit-athletik-wuerfeln -> Quelle 'fertigkeit:athletik'. */
// K-Scaffold macht aus Aktionsnamen Bindestriche (act_fertigkeit-raufen-ringen-wuerfeln).
// Liefert die Quelle ('fertigkeit:raufen_ringen') zum Knopfnamen oder null.
const quelleAusKnopf = (knopfName) => {
  const m = String(knopfName || '').replace(/^act_/, '').match(/^fertigkeit-(.+)-(?:wuerfeln|panel)$/);
  if (!m) return null;
  const f = daten.FERTIGKEITEN.find((x) => x.key.replace(/_/g, '-') === m[1]);
  return f ? `fertigkeit:${f.key}` : null;
};

const wuerfelnDirekt = ({ trigger }) => {
  console.log('wuerfelnDirekt', trigger && trigger.name, quelleAusKnopf(trigger && trigger.name));
};

const panelOeffnen = ({ trigger }) => {
  console.log('panelOeffnen', trigger && trigger.name, quelleAusKnopf(trigger && trigger.name));
};

k.registerFuncs({ wuerfelnDirekt, panelOeffnen });

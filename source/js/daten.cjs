/* Spieldaten "Chroniken von Arvenis". Klartext-Skript (kein import/export):
   im Bogen als globale Konstante `daten`, in Node per require. */
const daten = {
  ATTRIBUTE: [
    { key: 'staerke', name: 'Stärke' },
    { key: 'geschick', name: 'Geschick' },
    { key: 'geist', name: 'Geist' },
    { key: 'seele', name: 'Seele' },
  ],
  // Reihenfolge = Anzeige (Spalte fuer Spalte laut Spec 6.2)
  FERTIGKEITEN: [
    { key: 'athletik', name: 'Athletik', attribut: 'staerke' },
    { key: 'einschuechtern', name: 'Einschüchtern', attribut: 'staerke' },
    { key: 'handwerk', name: 'Handwerk', attribut: 'staerke' },
    { key: 'raufen_ringen', name: 'Raufen & Ringen', attribut: 'staerke' },
    { key: 'reiten_fahren', name: 'Reiten & Fahren', attribut: 'staerke' },
    { key: 'seefahrt_fischen', name: 'Seefahrt & Fischen', attribut: 'staerke' },
    { key: 'wuchtwaffen', name: 'Wuchtwaffen', attribut: 'staerke' },
    { key: 'wurfwaffen', name: 'Wurfwaffen', attribut: 'staerke' },
    { key: 'zaehigkeit', name: 'Zähigkeit', attribut: 'staerke' },

    { key: 'akrobatik', name: 'Akrobatik', attribut: 'geschick' },
    { key: 'fingerfertigkeit', name: 'Fingerfertigkeit', attribut: 'geschick' },
    { key: 'geschickwaffen', name: 'Geschickwaffen', attribut: 'geschick' },
    { key: 'heimlichkeit', name: 'Heimlichkeit', attribut: 'geschick' },
    { key: 'kochen_brauen', name: 'Kochen & Brauen', attribut: 'geschick' },
    { key: 'kunsthandwerk', name: 'Kunsthandwerk', attribut: 'geschick' },
    { key: 'reflexe', name: 'Reflexe', attribut: 'geschick' },
    { key: 'schusswaffen', name: 'Schusswaffen', attribut: 'geschick' },
    { key: 'spiel_spektakel', name: 'Spiel & Spektakel', attribut: 'geschick' },

    { key: 'arkanes_wissen', name: 'Arkanes Wissen', attribut: 'geist' },
    { key: 'beschwoerung', name: 'Beschwörung', attribut: 'geist' },
    { key: 'chronik_kultur', name: 'Chronik & Kultur', attribut: 'geist' },
    { key: 'laenderkunde', name: 'Länderkunde', attribut: 'geist' },
    { key: 'logik_kodex', name: 'Logik & Kodex', attribut: 'geist' },
    { key: 'medizin', name: 'Medizin', attribut: 'geist' },
    { key: 'naturkunde', name: 'Naturkunde', attribut: 'geist' },
    { key: 'religion', name: 'Religion', attribut: 'geist' },
    { key: 'zauberei', name: 'Zauberei', attribut: 'geist' },

    { key: 'charme', name: 'Charme', attribut: 'seele' },
    { key: 'gebet', name: 'Gebet', attribut: 'seele' },
    { key: 'intuition', name: 'Intuition', attribut: 'seele' },
    { key: 'musik', name: 'Musik', attribut: 'seele' },
    { key: 'ritus', name: 'Ritus', attribut: 'seele' },
    { key: 'tierfuehrung', name: 'Tierführung', attribut: 'seele' },
    { key: 'wahrnehmung', name: 'Wahrnehmung', attribut: 'seele' },
    { key: 'wildniserfahrung', name: 'Wildniserfahrung', attribut: 'seele' },
    { key: 'willenskraft', name: 'Willenskraft', attribut: 'seele' },
  ],
  // Kuerzel -> Attributname der Ressource
  RESSOURCEN: { st: 'stamina', fo: 'fokus', lp: 'lebenspunkte', ma: 'mana', my: 'mystik' },
  // Stufe gilt ab dieser Gesamt-EP-Zahl
  HELDENCHRONIK: [
    { key: 'geruecht', name: 'Gerücht', ab: 0 },
    { key: 'geschichte', name: 'Geschichte', ab: 70 },
    { key: 'saga', name: 'Saga', ab: 140 },
    { key: 'legende', name: 'Legende', ab: 210 },
    { key: 'epos', name: 'Epos', ab: 280 },
    { key: 'mythos', name: 'Mythos', ab: 350 },
  ],
  // Feste Struktur eines Talentbaums (Spec 6.6): Grad, Anzahl Talente, erlaubte Typen (leer = noch nicht belegt)
  TALENT_GRADE: [
    { grad: 1, anzahl: 4, typen: ['leer', 'boni', 'text', 'zauber'] },
    { grad: 2, anzahl: 4, typen: ['leer', 'boni', 'text', 'zauber'] },
    { grad: 3, anzahl: 4, typen: ['leer', 'passiv'] },
    { grad: 4, anzahl: 4, typen: ['leer', 'boni', 'text', 'zauber'] },
    { grad: 5, anzahl: 2, typen: ['leer', 'boni', 'text', 'zauber'] },
  ],
  TALENT_TYPEN: { leer: 'Leer', boni: 'Boni', text: 'Text', zauber: 'Zauber', passiv: 'Passiv' },
};

if (typeof module !== 'undefined') module.exports = daten;

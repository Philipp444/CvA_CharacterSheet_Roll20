# Feedback-Runde 2 – Kurzdesign

Stand: 2026-11-24 · Branch `claude-test` · vom Team freigegeben („Passt so!“)

Quelle: Team-Feedback in `docs/HANDOFF.md`, Abschnitt 8, plus Rückmeldungen im Gespräch (Chat-HTML, Screenshot, Wiki-Seite „Roll Templates“).

## Absicht

Die acht Punkte aus der Team-Prüfung in Roll20 beheben, vor allem: Das Chat-Template bekommt sein Design, der Bogen wird per Tastatur sauber bedienbar, der Kopf sieht aus wie im Figma.

## Befunde

- **Chat-Design (5):** Laut Roll20-Wiki (Roll Templates → Restrictions) entfernt *ein Zeichen mit hohem Unicode-Wert irgendwo im Bogen-CSS* das gesamte Template-Styling. In `build/cva.css` gibt es genau eins: `--checkContent: '✓'` aus `source/scss/_basis.scss` (Runde 1). Das Chat-HTML des Teams zeigt, dass Roll20 Template-Klassen mit `sheet-` präfixt (`sheet-cva-roll`). Die vorhandenen Zwillingsregeln decken das ab. Weitere Wiki-Verbote: `**`, `@charset`, `overscroll-behavior`.
- **Namensfeld (3):** `.cva-kopf input[type=text]` (Spezifität 0,5,1, `font-size: inherit`, zentriert) schlägt `.kopf-name input` (0,4,1). Folge: 16 px, zentriert, flach statt 40 px linksbündig.
- **Pop-out (1):** Der Knopf fehlt in der Titelleiste des Charakterfensters (Sheet Sandbox). Das CSS des Bogens ist auf `.ui-dialog .tab-content .charsheet` und `.sheet-rolltemplate-cva` begrenzt und erreicht die Titelleiste nicht. Vermutlich eine Grenze der Sandbox.

## Ziele

1. **(5)** Häkchen ohne Sonderzeichen darstellen, z. B. als CSS-Maske wie die Icons oder per CSS gezeichnet. Test: `cva.css` enthält nur ASCII, kein `**`, kein `@charset`, kein `overscroll-behavior`.
2. **(3)** Charaktername: Regel spezifischer machen, 40 px, linksbündig, Höhe passend zur Schrift (Figma `Entwurf.png`).
3. **(2a)** Goldener Fokusrahmen für Favoritstern, Roll20-Knöpfe „Add“/„Modify“ (`.repcontrol_add`/`.repcontrol_edit`) und Notiz-Pfeil der Fertigkeiten. Die Ursache des fehlenden Rahmens beim Pfeil (Regel existiert) in der lokalen Vorschau klären.
4. **(2b)** Tab-Reihenfolge: In jeder Zeile bzw. jedem Block mit goldenem Würfel kommt das Zahnrad direkt **nach** dem goldenen Würfel.
5. **(6)** Panel und Picker stehen im DOM **nach** `.cva-haupt`, damit Tab vom goldenen Würfel ins Overlay führt.
6. **(4)** README und Checkliste: Die Fundstelle „Legacy Sanitization“ ist der Schalter `"legacy": false` im sheet.json-Editor der Sandbox, und der ist bereits gesetzt. Die alte Beschreibung (Game Settings) wird entfernt.
7. **(7)** Screenreader-Punkte in der Checkliste als „später“ markieren, nicht entfernen.
8. **(8)** Kapitel-Feld: gestrichelte Unterlinie in Text-light-Farbe, editierbare Felder bleiben durchgezogen. Checkliste anpassen (bisher „ohne Unterlinie“).
9. **(1)** Kein Code. Checklistenpunkt: Pop-out mit einem Standardbogen im selben Sandbox-Spiel gegenprüfen. Fehlt der Knopf dort auch, ist es eine Sandbox-Grenze. Sonst den Fall in einem normalen Spiel mit Custom Sheet prüfen.

## Nicht-Ziele

- Keine Änderung am Template-Markup oder an der Würfellogik.
- Keine neuen Funktionen, kein Redesign.

## Anti-Ziele

- Kein `tabindex` als Lösung der Tab-Reihenfolge.
- Kein neues Nicht-ASCII-Zeichen im CSS (auch nicht als `\2713`-Escape).

## Ansätze für die Tab-Reihenfolge (2b)

Heute steht der Zahnrad-Schalter (Checkbox) im HTML **vor** dem Zeileninhalt, weil das CSS über `~` Optionen ein- und ausblendet.

- **A – Unsichtbarer Spiegel (gewählt):** Vorne bleibt ein `type=hidden`-Input mit demselben Attributnamen, das CSS liest dessen `value`. Der echte, fokussierbare Schalter steht hinter dem goldenen Würfel. Dieselbe Technik wie bei den AP/CP-Kästchen, die laut Team in Roll20 funktioniert.
- **B – `:has()`:** Schlanker, kein Doppel-Input. Ungeprüft, ob Roll20s CSS-Filter `:has()` durchlässt; das Risiko ist ein stiller Layoutbruch.

Ansatz A wurde gewählt, weil er auf einer in Roll20 bestätigten Technik beruht.

## Für die Umsetzung offen

- Wie genau das Häkchen gezeichnet wird (Maske mit ASCII-SVG-Data-URI oder Rahmen-Trick).
- Welche Zahnräder genau betroffen sind (alle Zeilen/Blöcke mit goldenem Würfel; bei Blöcken ohne goldenen Würfel bleibt die Reihenfolge).
- Ob die unpräfixierten Zwillingsregeln im Template-CSS bleiben (Empfehlung: bleiben, sie schaden nicht).
- Roll20-Prüfpunkte in `docs/roll20-testcheckliste.md` je Ziel.

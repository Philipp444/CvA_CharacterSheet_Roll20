# Trefferzonen-Würfel und Würfelfarben im Chat – Kurzdesign

Stand: 2026-12-22 · Branch `claude-test` · vom Team freigegeben („sonst passt das“)

## Absicht

Neue Regel: Bei Angriffen bestimmt der **erste gewürfelte W6** die Trefferzone. Er zählt trotzdem normal zu Erfolgen, Einsen usw. Der Bogen weiß nicht, ob ein Wurf ein Angriff ist, deshalb wird dieser Würfel **bei jedem Wurf** markiert. Die Trefferzone selbst wird **nicht** ausgewertet: nicht jeder Wurf braucht sie, und Gegner haben andere Trefferzonen.

## Ziele

1. **Reihenfolge:** Der Würfelkasten im Chat zeigt die Würfel in der gewürfelten Reihenfolge (Roll20 liefert sie so, also zufällig). Die Sortierung entfällt. Der erste Würfel ist der Trefferzonen-Würfel.
2. **Trefferzonen-Würfel:** Der erste Würfel steht vorne und ist **ausgefüllt**: farbige Fläche, Würfelzeichen dunkel (`#071C2C`). Die Flächenfarbe folgt seiner Art: gold bei Erfolg, rot bei einer Eins im kritischen Fehlschlag, sonst weiß.
3. **Farben der übrigen Würfel** (Umriss-Zeichen wie bisher):
   - Erfolg (6, mit Prägung/Ausbildung/Sterbewert auch 5): gold (`#D69A18`).
   - Eins: rot, **nur** wenn das Ergebnis ein kritischer Fehlschlag ist. Sonst weiß.
   - alle anderen: weiß (`#FDFAF1`).
4. **Keine Trefferzonen-Auswertung:** kein Text wie „Trefferzone: Arme“.
5. Erfolge, Ergebnisstufen, Schaden usw. bleiben unverändert.

## Nicht-Ziele

- Keine Zuordnung Würfel → Körperzone, keine Anzeige im Bogen.
- Keine Änderung an der Würfelauswertung (`regeln.auswerten`).

## Ansatz

Roll20 kann im Template nur einen ganzen berechneten Wert (`computed::`) einfärben, nicht einzelne Zeichen darin. Für eine eigene Farbe je Würfel in der Wurfreihenfolge bekommt deshalb jeder Würfel einen eigenen **Platz** im Template: Platz *i* besteht aus einem Zeichen-Feld (Text) und einem Art-Feld (Zahl). Das Template wählt die Farbe über einen Vergleich auf dem Art-Feld (Roll20-Helfer wie `rollBetween`/`rollTotal` auf `computed::`, wie schon bei „Erfolg/Erfolge“).

Die Zahl der Plätze ist fest: **30**. Würfe mit mehr Würfeln zeigen die Würfel ab Nummer 31 gemeinsam in einem letzten Feld, weiß. Das ist die Entscheidung des Controllers; das Team würfelt laut Rückmeldung nicht so viele.

Andere Wege scheiden aus: Unicode kennt keine gefüllten Würfelzeichen. Die Farbe muss deshalb aus dem CSS kommen. Eine Kodierung von Augenzahl und Art in einem einzigen Zahlenfeld bräuchte 18 Template-Zweige je Platz statt 3.

## Randbedingungen

Wie bisher für das Roll-Template: `{{computed::…}}` auch in Helfern, jede CSS-Regel über Mixin `regel` (Roll20 präfixt Template-Klassen mit `sheet-`), nur Literalfarben, CSS nur ASCII, kein `data:`. Ein leerer Würfelkasten erscheint nicht (Wurf mit 0 Würfeln).

## Für die Umsetzung offen

- Exakter Rotton: lesbar auf `#071C2C`, Vorschlag `#E5484D`, im Browser prüfen.
- Form der Fläche (Abstand, Rundung), im Browser prüfen.

## Änderung nach der Roll20-Prüfung (Team, Dezember)

Die Farbfläche hinter dem ersten Würfel gefiel nicht. Ziel 2 lautet jetzt: Der Trefferzonen-Würfel ist ein Umriss-Zeichen ohne Fläche, **rosa** (`#FF8AC8`), bei Erfolg **lila** (`#A77BFF`). Ist er eine 1 im kritischen Fehlschlag, bleibt er rosa („als wäre er nichts“). Alles andere bleibt.

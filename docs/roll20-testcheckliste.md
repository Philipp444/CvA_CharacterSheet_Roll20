# Roll20-Testcheckliste

Manuelle Prüfung im Roll20-Sandbox (Bogen aus `build/` hochladen, Chat öffnen).

## Würfeln und Roll-Template (Task 6)

- [ ] Athletik: FW 2 und Stärke 1 eintragen, weißen Würfelknopf klicken: Chat zeigt Template "cva" mit Name "Athletik" und 3 Würfeln (Hover auf der Erfolgszahl zeigt 3 Einzelwürfel).
- [ ] Prägung (oder Ausbildung/Sterbewert) bei Athletik aktivieren: Würfel mit 5 zählen als Erfolg, 6 weiterhin.
- [ ] Ergebnisstufen: mehrfach würfeln und prüfen, dass jeweils der passende Kasten erscheint: "Erfolg" (mind. 1 Erfolg), "Fehlschlag" (0 Erfolge), "Ausgezeichneter Erfolg" (mind. 4 Erfolge), "Kritischer Fehlschlag" (mind. halb so viele Einsen wie Würfel).
- [ ] Doppelfall: Ausgezeichneter Erfolg und Kritischer Fehlschlag gleichzeitig (viele Würfel) zeigt beide Kästen.
- [ ] Erfolge-Kasten: "1 Erfolg" bei einem Erfolg, sonst "n Erfolge" (auch "0 Erfolge").
- [ ] FW und Attribut leer: Wurf mit 0 Würfeln, Template zeigt "Keine Würfel", kein Absturz, Ergebnis Fehlschlag.
- [ ] Rast-Knopf: Chat zeigt Template mit "<Charaktername> rastet" und "+3 auf ST, FO, LP, MA, MY".
- [ ] Sonderzeichen: Charaktername mit `}}`, `]]`, `&` und `"` ergibt eine intakte Rast-Meldung (Template bricht nicht).
- [ ] Browser-Konsole (Sheet Sandbox) zeigt beim Würfeln keine Fehlermeldung.

## Talente-Tab (Task 9)

- [ ] Unter-Tab-Leiste: "Grundzauber" ist beim ersten Öffnen aktiv (gold), rechts daneben "+". Leiste und Inhalt rendern sauber (keine leeren Lücken, keine Roll20-Knöpfe "Add/Modify" in der Leiste).
- [ ] "+" klicken: neuer Reiter "Talentbaum 1" erscheint vor "+", wird aktiv (gold) und zeigt Grad 1 (aufgeklappt) bis Grad 5 (eingeklappt).
- [ ] Zweiten Baum anlegen, zwischen den Reitern und "Grundzauber" wechseln: immer genau ein Reiter gold, nur dessen Inhalt sichtbar. Nach Neuladen des Bogens bleibt der zuletzt gewählte Reiter aktiv.
- [ ] Umbenennen: Zahnrad im Baumkopf, Feld "Name" ändern: Reitertext ändert sich sofort.
- [ ] Löschen: Zahnrad, "Talentbaum löschen" ist ohne Haken bei "Löschen bestätigen" ausgegraut; mit Haken löschen: Reiter verschwindet, "Grundzauber" wird aktiv.
- [ ] Leitfertigkeit wählen (z. B. Seefahrt & Fischen): FW wird angezeigt; FW der Fertigkeit im Fertigkeiten-Tab ändern: FW im Baumkopf zieht nach.
- [ ] Grad 1/2 per Klick auf "Grad n ▶/▼" auf- und zuklappen.
- [ ] Talentfeld: Typ wählen (Grad 1: Leer/Boni/Text/Zauber, Grad 3: Leer/Passiv), Spalten wechseln je Typ; leeres Feld ist kompakt (gestrichelt, "Leeres Talentfeld").
- [ ] Zauber-Talent würfeln: Typ Zauber, Fertigkeit Athletik, Kosten 1 MA, Erlernt angehakt: weißer Würfel zeigt W-Würfel im Chat, MA sinkt um 1, Schaden bei GS.
- [ ] Text-Talent würfeln: Probe plus Beschreibung im Chat.
- [ ] Erlernt aus: Talent ausgegraut, keine Würfelknöpfe; Stern lässt sich trotzdem setzen.
- [ ] Grundzauber: "Grundzauber hinzufügen" legt eine Karte an (zwei Spalten); Zahnrad blendet Kosten ein; Würfeln nutzt W der Fertigkeit. Löschen über Roll20 "Modify".
- [ ] Bei vielen Bäumen (> 6) brechen die Reiter sauber in eine zweite Zeile um.
- [ ] Icons (Würfel, Sterne, Totenkopf/Hammer/Buch, Zahnrad) werden angezeigt (CSS mask-image mit data:-URI)

## Kampf-Tab (Task 12)

- [ ] Oben "Zustände:" als Textfeld über die volle Breite; darunter links Waffen und Favoriten Gaben/Talente, rechts Standardzauber, Ausrüstung, Magische Gegenstände.
- [ ] Waffe im Ausrüstungs-Tab favorisieren: erscheint im Kampf-Tab unter "Waffen:" mit allen Werten und W. Name ändern: zieht nach. FW der Fertigkeit ändern: W zieht nach.
- [ ] Waffe im Ausrüstungs-Tab löschen (Modify): Spiegelzeile im Kampf-Tab verschwindet.
- [ ] Gefüllter Stern im Kampf-Tab: Favorit an der Quelle ist danach aus, Zeile verschwindet.
- [ ] Spiegelzeilen sind nicht editierbar; unter den Spiegel-Listen gibt es keine Roll20-Knöpfe "Add/Modify".
- [ ] Würfel in einer Spiegelzeile (Waffe, Talisman mit 1 MA, Zauber-Talent, Grundzauber): Wurf wie an der Quelle, Kosten werden abgezogen.
- [ ] Talent, Gabe, Kultur-/Volksmerkmal favorisieren: erscheinen unter "Favoriten Gaben/Talente:" mit Typ rechts (Zauber, Text, Gabe, ...). Text-Gabe und Merkmale: "In den Chat". Nicht erlerntes Talent: ausgegraut, ohne Würfel.
- [ ] Talent-Slot auf "Leer" stellen oder Baum löschen: Favorit verschwindet aus dem Kampf-Tab.
- [ ] Artefakt favorisieren: "Benutzen" im Kampf-Tab senkt die Verwendungen an der Quelle; Anzeige "Verwendungen: x/y" zieht nach.
- [ ] Reihenfolge der Spiegel = Reihenfolge der Quellen (nach Umsortieren an der Quelle und erneutem Öffnen des Bogens).
- [ ] Standardzauber: "+" legt eine Zeile an; Zahnrad zeigt Fertigkeit und Beschreibung; W folgt der Fertigkeit; Würfeln ohne Kosten, Schaden bei GS.

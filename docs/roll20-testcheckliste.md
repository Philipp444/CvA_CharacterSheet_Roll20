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

# NSC-Bogen – Design

Stand: 2026-12-22 · Branch `claude-test` · Anforderungen vom Team (Nachricht „NSC-Option“), Rückfrage beantwortet: Würfelzahlen sind nur Startwerte (Option B).

## Absicht

Spielleitungen sollen Nichtspielercharaktere (NSC) mit demselben Roll20-Bogen führen. Ein NSC braucht nur einen Bruchteil des Spieler-Bogens: eine Stufe statt 36 Fertigkeiten, frei benannte Merkmale, Angriffe mit fest eingetragenen Würfeln, eine eigene Trefferzonen-Tabelle. Derselbe Bogen bekommt deshalb einen Schalter **Spieler / NSC**. Nebenbei bekommt der Spieler-Bogen einen Modifikator für die Initiative.

## Ziele

### Schalter
1. Schalter **Spieler / NSC** im Kopf auf der Höhe von AP/CP. Standard: Spieler. Umschalten blendet nur um; die Daten beider Modi bleiben gespeichert.

### Kopf im NSC-Modus
2. Es entfallen: die Ressourcen ST, FO, MA, MY; Verletzungen; Rast-Knopf (mit Rastwert); Chronikpunkte (CP); Kapitel; EP; Spezies, Beruf, Kultur; die Rüstungstabelle des Kopfes (Wurf/SR/Krit/Notiz je fester Zone, weil NSC eigene Zonen haben).
3. Es bleiben: Logo/Titel, Name, LP (aktuell/max), AP (Maximum + Kästchen), VW (eigener Kasten, da die Rüstungstabelle mit dem VW-Feld entfällt; dasselbe Attribut `vw`).
4. Neu: **Größe** (Text), **Art** (Text), **Stufe** (Zahl, Standard 1) an der Stelle von Spezies/Beruf/Kultur.
5. **Initiative** (NSC): frei eintragbares Textfeld, Standard „4“, Platz für bis zu drei höchstens zweistellige Zahlen mit Kommas („12, 34, 56“: höchstens 10 Zeichen). Keine Berechnung.

### Spieler-Bogen
6. **Initiative-Modifikator:** Initiative = GW Reflexe + GW Wahrnehmung + Modifikator (Zahl, Standard 0). Das Feld ist hinter einem **Zahnrad** am Initiative-Kasten versteckt (Team): Zahnrad anklicken blendet es ein, Technik wie die Zahnräder der Waffen (versteckter Spiegel, Schalter per Tastatur erreichbar, Fokusrahmen).

### Tabs im NSC-Modus
7. Statt der sechs Spieler-Tabs gibt es zwei: **Aktionen** und **Beschreibung**.
8. **Beschreibung:** ein großes Textfeld.
9. **Aktionen** enthält, in dieser Reihenfolge:
   - **Stufe-Wurf:** Zeile „Stufe <n>“ mit weißem und goldenem Würfel; Würfelzahl = Stufe.
   - **Merkmale** (Fertigkeiten): Tabelle mit hinzufügbaren Zeilen: Name (frei), Würfel (Zahl), weißer/goldener Würfel. Startwert der Würfel = Stufe + 3.
   - **Text-Merkmale:** Tabelle mit hinzufügbaren Zeilen: Name, Text (z. B. Schadensresistenzen). Kein Wurf.
   - **Angriffe:** hinzufügbare Karten, aufgebaut wie ein **Zauber-Talent** beim Spieler (Talent-Slot vom Typ Zauber, `source/pug/_talente.pug`, Mixin `talentSlot`): Kopfzeile Name, AP, GS, RW, Schadensart, **Würfel** (Zahl, an der Stelle von Fertigkeit und W), weißer/goldener Würfel; darunter die Beschreibungszeile. Weggelassen gegenüber dem Zauber-Talent: Kosten, Fertigkeitsauswahl, W, Favoritstern, Typ-Auswahl, „Erlernt“. Startwert der Würfel = Stufe + 3, bei Stufe 1 aber 5.
   - **Trefferzonen:** Feld „Anzahl“ (1–6, Standard 4) und so viele Zeilen: Wurf (Text, z. B. „2-3“), Zone (Text), SR (Zahl), Krit-Effekt (Text). Kein Name, keine GK, keine Kategorie.
   - **Zustände:** dasselbe Feld wie im Kampf-Tab des Spielers (Attribut `zustaende`).
10. Kein Ausrüstungs-, Gaben-, Talent- oder Bio-Inhalt im NSC-Modus.

### Würfeln (NSC)
11. Würfe laufen über denselben Ablauf wie beim Spieler: Chat-Template inkl. Trefferzonen-Würfel, goldener Würfel öffnet das Panel.
12. NSC haben weder Prägung noch Ausbildung noch Sterbewert: die 5 zählt nie als Erfolg.
13. Angriffe mit GS zeigen bei Gelingen den Schaden-Kasten (wie Waffen/Zauber). Ein Angriff gilt als **erprobt** (ausgezeichneter Erfolg möglich).
14. Das Panel bietet beim NSC **keine** Modifikator-Kandidaten aus Talenten, Gaben, Kulturmerkmal oder magischen Gegenständen an (diese Daten gehören zum Spieler-Modus); die freien Felder (Zusatzwürfel, Bonus-Erfolge, Schadensbonus, SG, Ausgezeichnet ab) bleiben.
15. Chat-Name: Stufe-Wurf „Stufe <n>“, Merkmal und Angriff mit ihrem Namen (leer: „Merkmal“ bzw. „Angriff“).
16. **Flüstern (Team):** Haken „Würfe an die Spielleitung flüstern“, Standard **aus**, sichtbar im NSC-Modus beim Schalter. Angehakt gehen alle Würfe und Hinweise (z. B. „Nicht würfelbar“) aus diesem Bogen im NSC-Modus per `/w gm` nur an die Spielleitung; aus: öffentlich wie beim Spieler. Im Spieler-Modus wirkt der Haken nicht (Spieler-Bogen bleibt unverändert).
17. Technisch: Der Wurfablauf und die Panel-Vorschau liefern heute 0 Würfel, wenn keine Fertigkeit gesetzt ist (`source/js/_wuerfeln.js`, `source/js/_panel.js`); NSC-Würfe tragen ihre Würfelzahl selbst und brauchen diese Bedingung angepasst (ohne den Spieler-Fall „Keine Fertigkeit gewählt“ zu ändern).

## Startwerte (Option B)

Die Würfelzahl einer neuen Merkmal- oder Angriffszeile ist ein **Startwert**, kein laufend berechneter Wert. Roll20 meldet das Anlegen einer Zeile nicht; der Startwert wird deshalb gesetzt, sobald in der Zeile zum ersten Mal ein Feld geändert wird und die Würfelzahl noch leer ist. Wird gewürfelt, bevor sie gesetzt ist, gilt der Startwert aus der aktuellen Stufe. Spätere Stufenänderungen ändern gesetzte Würfelzahlen nicht.

## Nicht-Ziele

- Keine Berechnung der NSC-Initiative, keine Anbindung an den Roll20-Initiative-Tracker.
- Keine Auswahl der Merkmal-Namen aus der Fertigkeitsliste.
- Keine Favoriten/Spiegelzeilen im NSC-Modus.
- Keine Trefferzonen-Auswertung (wie bisher).

## Anti-Ziele

- Umschalten darf keine Daten löschen oder verändern.
- Der Spieler-Bogen darf sich außer durch den Initiative-Modifikator nicht verändern.

## Ansätze

**Gewählt: ein Bogen, Umschalten per CSS.** Ein Attribut `bogen_typ` (spieler/nsc) mit verstecktem Spiegel vorne im DOM steuert per Geschwister-Selektor, welche Teile sichtbar sind (Technik wie Talent-Typen und AP/CP, in Roll20 bestätigt). Spieler-Teile und NSC-Teile stehen beide im HTML; die Tab-Leisten sind zwei getrennte K-Scaffold-Tab-Gruppen.

Verworfen:
- **Zwei getrennte Bögen** (eigenes `sheet.json`): Roll20 erlaubt pro Spiel nur einen Bogen; das Team will umschalten.
- **Sheetworker blendet um** (Klassen per JS setzen): Roll20-Sheetworker können das DOM nicht ändern; nur Attribute.

## Randbedingungen

Wie im gesamten Projekt (`docs/HANDOFF.md` Abschnitt 4): Sheetworker über den K-Scaffold-`attributes`-Proxy, Zeilenlisten aus Attributnamen (R9), Repeating-Section-Namen ohne weitere Unterstriche, kein `tabindex`, kein `:has()`, kein `data:` im CSS, CSS nur ASCII, Layout containergetrieben, Barrierefreiheit (`title`/`aria-label` als Pug-Attribute, Fokusrahmen, Tab-Reihenfolge wie bisher).

## Für die Umsetzung offen (Entscheidungen des Controllers, korrigierbar)

- Attribut- und Sectionnamen (Vorschlag: `bogen_typ`, `initiative_mod`, `nsc_groesse`, `nsc_art`, `nsc_stufe`, `nsc_initiative`, `nsc_beschreibung`, `repeating_nscmerkmale`, `repeating_nsctexte`, `repeating_nscangriffe`, `nsc_zonen_anzahl`, `nsc_zone<i>_wurf/_name/_sr/_krit`).
- Form des Schalters (zwei Optionen „Spieler“/„NSC“ als Radio-Gruppe oder Select), solange per Tastatur bedienbar.
- Genaue Anordnung im Kopf, solange die Liste in Ziel 2–5 stimmt und nichts überlappt (900/1280/1700 px).

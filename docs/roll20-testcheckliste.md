# Roll20-Testcheckliste

Manuelle Prüfung im Roll20-Sandbox (Bogen aus `build/` hochladen, Chat öffnen).

## Würfeln und Roll-Template (Task 6)

- [x] **Zuerst prüfen: Roll-Template zeigt Erfolge-Anzahl und Ergebnis-Kasten (computed::).** Athletik mit 3 Würfeln würfeln: Der Erfolge-Kasten zeigt die Anzahl der Erfolge (nicht die Augensumme, z. B. "1 Erfolg" bei 6-3-2), genau ein passender Ergebnis-Kasten erscheint (Erfolg/Fehlschlag/...), bei einer Waffe mit GS steht bei Gelingen "Schaden: GS + Erfolge" (nicht 0). Fehlt der Kasten oder steht die Augensumme da, liest das Template die Werte aus `finishRoll` nicht über `computed::`.
- [x] Athletik: FW 2 und Stärke 1 eintragen, weißen Würfelknopf klicken: Chat zeigt Template "cva" mit Name "Athletik" und 3 Würfeln (Hover auf der Erfolgszahl zeigt 3 Einzelwürfel).
- [x] Prägung (oder Ausbildung/Sterbewert) bei Athletik aktivieren: Würfel mit 5 zählen als Erfolg, 6 weiterhin.
- [x] Ergebnisstufen: mehrfach würfeln und prüfen, dass jeweils der passende Kasten erscheint: "Erfolg" (mind. 1 Erfolg), "Fehlschlag" (0 Erfolge), "Ausgezeichneter Erfolg" (mind. 4 Erfolge), "Kritischer Fehlschlag" (mind. halb so viele Einsen wie Würfel).
- [x] Doppelfall: Ausgezeichneter Erfolg und Kritischer Fehlschlag gleichzeitig (viele Würfel) zeigt beide Kästen.
- [x] Erfolge-Kasten: "1 Erfolg" bei einem Erfolg, sonst "n Erfolge" (auch "0 Erfolge").
- [x] FW und Attribut leer: Wurf mit 0 Würfeln, Template zeigt "Keine Würfel", kein Absturz, Ergebnis Fehlschlag.
- [x] Rast-Knopf: Chat zeigt Template mit "<Charaktername> rastet" und "+3 auf ST, FO, LP, MA, MY".
- [x] Sonderzeichen: Charaktername mit `}}`, `]]`, `&` und `"` ergibt eine intakte Rast-Meldung (Template bricht nicht).
- [x] Browser-Konsole (Sheet Sandbox) zeigt beim Würfeln keine Fehlermeldung.

## Talente-Tab (Task 9)

- [x] Unter-Tab-Leiste: "Grundzauber" ist beim ersten Öffnen aktiv (gold), rechts daneben "+". Leiste und Inhalt rendern sauber (keine leeren Lücken, keine Roll20-Knöpfe "Add/Modify" in der Leiste).
- [x] "+" klicken: neuer Reiter "Talentbaum 1" erscheint vor "+", wird aktiv (gold) und zeigt Grad 1 (aufgeklappt) bis Grad 5 (eingeklappt).
- [x] Zweiten Baum anlegen, zwischen den Reitern und "Grundzauber" wechseln: immer genau ein Reiter gold, nur dessen Inhalt sichtbar. Nach Neuladen des Bogens bleibt der zuletzt gewählte Reiter aktiv.
- [x] Umbenennen: Zahnrad im Baumkopf, Feld "Name" ändern: Reitertext ändert sich sofort.
- [x] Löschen: Zahnrad, "Talentbaum löschen" ist ohne Haken bei "Löschen bestätigen" ausgegraut; mit Haken löschen: Reiter verschwindet, "Grundzauber" wird aktiv.
- [x] Leitfertigkeit wählen (z. B. Seefahrt & Fischen): FW wird angezeigt; FW der Fertigkeit im Fertigkeiten-Tab ändern: FW im Baumkopf zieht nach.
- [x] Grad 1/2 per Klick auf "Grad n ▶/▼" auf- und zuklappen.
- [x] Talentfeld: Typ wählen (Grad 1: Leer/Boni/Text/Zauber, Grad 3: Leer/Passiv), Spalten wechseln je Typ; leeres Feld ist kompakt (gestrichelt, "Leeres Talentfeld").
- [x] Zauber-Talent würfeln: Typ Zauber, Fertigkeit Athletik, Kosten 1 MA, Erlernt angehakt: weißer Würfel zeigt W-Würfel im Chat, MA sinkt um 1, Schaden bei GS.
- [x] Text-Talent würfeln: Probe plus Beschreibung im Chat.
- [x] Erlernt aus: Talent ausgegraut, keine Würfelknöpfe; Stern lässt sich trotzdem setzen.
- [x] Grundzauber: "Grundzauber hinzufügen" legt eine Karte an (zwei Spalten); Zahnrad blendet Kosten ein; Würfeln nutzt W der Fertigkeit. Löschen über Roll20 "Modify".
- [x] Bei vielen Bäumen (> 6) brechen die Reiter sauber in eine zweite Zeile um.
- [x] Icons (Würfel, Sterne, Totenkopf/Hammer/Buch, Zahnrad) werden angezeigt (seit Runde 2 als Bilddateien von GitHub, siehe Roll20-Laufzeitrisiken)

## Kampf-Tab (Task 12)

- [x] Oben "Zustände:" als Textfeld über die volle Breite; darunter links Waffen und Favoriten Gaben/Talente, rechts Standardzauber, Ausrüstung, Magische Gegenstände.
- [x] Waffe im Ausrüstungs-Tab favorisieren: erscheint im Kampf-Tab unter "Waffen:" mit allen Werten und W. Name ändern: zieht nach. FW der Fertigkeit ändern: W zieht nach.
- [x] Waffe im Ausrüstungs-Tab löschen (Modify): Spiegelzeile im Kampf-Tab verschwindet.
- [x] Gefüllter Stern im Kampf-Tab: Favorit an der Quelle ist danach aus, Zeile verschwindet.
- [x] Spiegelzeilen sind nicht editierbar; unter den Spiegel-Listen gibt es keine Roll20-Knöpfe "Add/Modify".
- [x] Würfel in einer Spiegelzeile (Waffe, Talisman mit 1 MA, Zauber-Talent, Grundzauber): Wurf wie an der Quelle, Kosten werden abgezogen.
- [x] Talent, Gabe, Kultur-/Volksmerkmal favorisieren: erscheinen unter "Favoriten Gaben/Talente:" mit Typ rechts (Zauber, Text, Gabe, ...). Text-Gabe und Merkmale: "In den Chat". Nicht erlerntes Talent: ausgegraut, ohne Würfel.
- [x] Talent-Slot auf "Leer" stellen oder Baum löschen: Favorit verschwindet aus dem Kampf-Tab.
- [x] Artefakt favorisieren: "Benutzen" im Kampf-Tab senkt die Verwendungen an der Quelle; Anzeige "Verwendungen: x/y" zieht nach.
- [x] Reihenfolge der Spiegel = Reihenfolge der Quellen (nach Umsortieren an der Quelle und erneutem Öffnen des Bogens).
- [x] Standardzauber: "+" legt eine Zeile an; Zahnrad zeigt Fertigkeit und Beschreibung; W folgt der Fertigkeit; Würfeln ohne Kosten, Schaden bei GS.

## Feedback-Runde 1: Roll20-Laufzeitfehler (Task 1)

Diese Punkte sind in den Tests nachgestellt, aber nur in Roll20 endgültig prüfbar.

- [x] **ERNEUT PRÜFEN (in der Team-Checkliste nicht bestanden bzw. offen):** **Logo (10):** oben links neben "Chroniken von Arvenis" erscheint das Logo (kein leerer Platz, kein Bildsymbol).
- [x] **ERNEUT PRÜFEN (in der Team-Checkliste nicht bestanden bzw. offen):** **Löschen über "Modify" (14):** In Waffen, Grundzauber, Gaben, Verbrauchsgegenstände, Magische Gegenstände und Standardzauber "Modify" klicken, dann den roten Löschknopf einer Zeile: Die Zeile wird gelöscht; kein Zahnrad, Stern oder Buff-Zahnrad schaltet dabei um. Verschieben (≡) funktioniert. Nach "Done" sind Zahnräder und Sterne wieder klickbar.
- [x] **Attribut → GW (9):** Bei einem großen Charakter (mindestens 5 Talentbäume, 10 Waffen) Stärke ändern: alle 9 GW des Blocks, Traglast und das W aller Waffen/Talente/Zauber mit diesen Fertigkeiten ziehen sofort nach; Geschick ändern: Initiative zieht nach. Browser-Konsole (Sheet Sandbox) zeigt kein "Maximum call stack size exceeded".
- [x] **Bestehender Charakter (9):** Einen vor diesem Update angelegten Charakter öffnen: GW, W, Initiative und Traglast stimmen (der Bogen rechnet sie beim Öffnen neu).
- [x] **ERNEUT PRÜFEN (in der Team-Checkliste nicht bestanden bzw. offen):** **Buff-Zahnrad (3):** Bei einer Gabe (Typ Passiv) und beim Kulturmerkmal öffnet ein Klick auf das Zahnrad im Buff-Feld die Felder Art/Wert/Text; zweiter Klick schließt sie.
- [x] **ERNEUT PRÜFEN (in der Team-Checkliste nicht bestanden bzw. offen):** **Picker bei Gaben (3, Jannick):** Zahnrad "Fertigkeiten auswählen" einer Gabe öffnet den Picker; bereits gewählte Fertigkeiten sind gold gefüllt; "Übernehmen" schreibt die Auswahl in die Gabe.

## Feedback-Runde 1: Gestaltung und Bedienbarkeit (Task 2)

- [x] Alle sichtbaren Checkboxen zeigen angehakt einen goldenen Grund mit dunklem Haken (AP/CP, Fertigkeits-Picker, Panel-Modifikatoren, Erprobt, Kosten abziehen, Löschen bestätigen, Freigeschaltet, Erlernt). Der Haken ist gezeichnet (kein Sonderzeichen, siehe "Haken ohne Sonderzeichen" in den Roll20-Laufzeitrisiken bzw. Runde 2).
- [x] Modify-Modus: Löschknopf jeder Zeile bleibt erreichbar (Rahmen/Haken-Stil verdeckt ihn nicht).
- [x] Keine schwarze Schrift mehr: Sprachen, Schriften, Fertigkeitsnamen im Picker, Modifikatornamen im Panel, Select-Optionen (Dropdown-Liste hat dunklen Grund, helle Schrift), Platzhaltertexte.
- [x] Editierbare Textfelder zeigen eine dezente Unterlinie und leicht helleren Grund; schreibgeschützte Felder (W, GW, Kurzanzeigen) nicht.
- [x] Titel "Waffen:", "Rüstung:", "Magische Gegenstände:", "Verbrauchsgegenstände:", "Geld:" im Ausrüstungs-Tab sowie "Volksmerkmal:", "Gaben:", "Kulturmerkmal:" im Gaben-Tab sehen aus wie im Kampf-Tab.
- [x] Abstand zwischen Charaktername und der Zeile Spezies/Beruf/Kultur ist größer; Gaben-Liste hat oben Abstand zum Rand, der obere Rand ist geschlossen (Jannick). Falls die Stelle falsch geraten ist, melden.
- [x] Mit Tab durch den Bogen: jeder Icon-Schalter (Stern, Totenkopf/Hammer/Buch, Zahnräder, Pfeile, Add, Modify) zeigt ein goldenes Rechteck um seine Klickfläche; angehakte Icons zeigen kein Kästchen und keinen Haken. (Ursache der Runde-2-Rückmeldung: Der Rahmen saß auf dem Icon, und die Icon-Maske schnitt ihn ab; die Checkboxen sind jetzt durchsichtig statt unsichtbar.) Das Zahnrad der Standardzauber (Kampf-Tab) ist per Tab erreichbar, Leertaste klappt Fertigkeit/Beschreibung auf.
- [x] **Zahnrad nach dem goldenen Würfel (Waffen, Standardzauber, Grundzauber):** Per Tab kommt nach dem goldenen Würfel das Zahnrad (goldener Fokusrahmen); Leertaste klappt die Optionen auf und zu; nach Neuladen bleibt der Zustand. Grundzauber: Das Zahnrad steht jetzt rechts vom Würfel. Das Zahnrad im Kopf jedes Fertigkeiten-Blocks (Anmerkungen anzeigen) bleibt das erste Tab-Ziel des Blocks, weil der Blockkopf keinen goldenen Würfel hat; falls das Team genau dieses Zahnrad meinte, bitte melden.

## Feedback-Runde 1: Regeln und Datenfelder (Task 4)

- [x] **Startwerte (2):** Neuen Charakter anlegen: ST/FO/MA/MY 5/5, LP 15/15, alle FW 1, Stärke/Geschick/Geist/Seele 1, alle GW 2, Initiative 4, Traglast 8, EP 25/25, Heldenchronik und Kapitel "Gerücht", AP-Maximum 5, CP-Maximum 1.
- [x] **Bestehender Charakter (2):** Felder, die schon einmal gespeichert wurden, behalten ihren Wert. Hinweis (Ruling R15): Felder, die bei einem alten Charakter nie gespeichert wurden (z. B. ein nie angefasster FW), zeigt Roll20 mit dem neuen Startwert an (FW 1 statt 0); GW/Initiative/Traglast rechnen beim Öffnen entsprechend neu.
- [x] **Kapitel (5):** EP gesamt auf 75 setzen: Kapitel zeigt sofort "Geschichte" (Bio-Tab: Stufe Geschichte hervorgehoben); auf 20: "Gerücht". Kapitel lässt sich nicht bearbeiten. Ein alter Charakter mit Freitext im Kapitel zeigt nach dem Öffnen den Namen der Heldenchronik-Stufe.
- [x] **AP/CP (6):** "max." neben AP auf 10 setzen: 10 AP-Kästchen sichtbar; auf 3: 3 sichtbar (bereits angehakte Kästchen darüber verschwinden nur aus der Anzeige). CP-Maximum 12: alle 12 CP-Kästchen. Feld leeren: AP 5 bzw. CP 1 Kästchen. Risiko: Roll20 muss das `value`-Attribut des versteckten Spiegel-Inputs (`attr_ap_max`) aktualisieren, sonst bleibt die Anzahl beim Startwert.
- [x] **Parade (7):** Waffe mit PA -1 und Fertigkeit Geschickwaffen anlegen (PA-Feld nimmt negative Zahlen an). Goldener Würfel auf Geschickwaffen (Fertigkeit oder Waffe): Modifikator "Parade <Waffe> -1 Würfel" ist gelistet, nicht angehakt; anhaken senkt "Würfel gesamt" um 1. Waffe mit PA 0 oder anderer Fertigkeit erscheint nicht.
- [x] **Rüstung je Zone (8):** Pfeil einer Zone aufklappen: Beschreibung, Krit und Notiz der Zone; Eingaben erscheinen im Kopf in der Spalte der Zone.
- [x] **Rüstungs-Migration (8):** Einen vor diesem Update angelegten Charakter mit globalem Rüstungs-Krit/-Notiz öffnen: die Texte stehen danach bei Torso (Ausrüstung und Kopf); nach erneutem Öffnen bleibt alles gleich.
- [x] **Charakterbild (11):** Im Bio-Tab gibt es kein Bildfeld und keinen Platzhalter mehr; "Aussehen" nutzt die volle Breite.
- [x] **Ausgezeichnet ab (12):** Panel zeigt "Ausgezeichnet ab (Erfolge)" mit 4. Auf 3 setzen und würfeln: 3 gewürfelte Erfolge ergeben "Ausgezeichneter Erfolg". Beim nächsten Öffnen steht wieder 4. Weißer Würfel: immer ab 4. Bei Schwelle ≠ 4 zeigt der Chat die Zeile "Ausgezeichnet ab 3 Erfolgen" (bei 4 keine). Werte ≤ 0 oder leer zählen als 4. Kapitel-Freitext aus früheren Versionen steht nach dem Öffnen einmalig als "Kapitel (alt): …" in den Notizen. Nicht erprobte Waffe: nie ausgezeichnet.

## Feedback-Runde 1: Barrierefreiheit und Layout (Task 5)

- [x] **Anmerkung je Fertigkeit (19):** Pfeil vor dem Fertigkeitsnamen klappt nur die Anmerkung dieser Zeile auf; Klick auf den Namen tut dasselbe; zweiter Klick schließt. Das Zahnrad im Blockkopf zeigt weiterhin alle Anmerkungen des Blocks. Mit Tab erreichbar: goldener Fokusrahmen am Pfeil, Leertaste klappt auf. Zahlenfelder und Würfelknöpfe der Zeile bleiben klickbar (der Klickbereich des Pfeils überdeckt sie nicht).
- [ ] **Overlay per Tastatur (21):** Fertigkeit per Tab zum goldenen Würfel, Enter: der nächste Tab-Druck landet im Panel, nicht im Bogen dahinter; Tab läuft durch Panel-Felder, "Würfeln" und "Abbrechen". Nach dem Schließen (Panel oder Picker) führt Shift+Tab zurück in den Bogen, und zwar auf den letzten goldenen Würfel des aktiven Tabs (z. B. Willenskraft), nicht auf den Ausgangswürfel; Tab verlässt den Bogen. Das ist eine bewusste Folge davon, dass Panel/Picker am Bogenende stehen (Sheetworker können den Fokus nicht setzen, `tabindex` ist ausgeschlossen), kein neuer Fehler. Runde 3: Die Rückkehr zum Ausgangswürfel ist bekannte Grenze und bleibt laut Team so ("lassen wir erstmal so"). Dasselbe mit dem Fertigkeiten-Picker (Zahnrad einer Gabe). Panel und Picker stehen jetzt nach dem Bogeninhalt im HTML (nur die versteckten Schalter davor). Risiko: bitte prüfen, dass sie weiter mittig über dem Bogen erscheinen (nicht unten angehängt).
- [ ] **SPÄTER (Screenreader-Test verschoben):** **Screenreader Ressourcen (18):** NVDA: Tab auf ST, FO, LP, MA, MY (aktuell und Maximum), Verletzungen, VW, Rastwert, Initiative: Name und Wert werden je einmal vorgelesen (z. B. "Stamina aktuell, 5"), nicht doppelt. Hinweis: Vorlesen beim **Mausüberfahren** hängt von der Einstellung des Screenreaders ab (NVDA: "Maus verfolgen" bzw. "Mouse tracking" einschalten); die Felder lesen ihren Wert beim Fokussieren vor und haben bewusst keinen Tooltip (title) mehr.
- [ ] **SPÄTER (Screenreader-Test verschoben):** **Tabellentitel:** "Waffen:", "Rüstung:" usw. werden vom Screenreader als Überschrift Ebene 3 gelesen (NVDA: Taste H). Im Gaben-Tab gibt es keinen doppelten Titel "Kulturmerkmal" mehr (die Beschriftung im Block heißt "Name"); "Anderes:" im Ausrüstungs-Tab sieht aus wie die anderen Titel.
- [x] **Flüssiges Layout (16):** Bogen-Fenster in Roll20 maximieren bzw. aufziehen: der Bogen wächst mit. Bei ca. 900 px Breite bleibt alles benutzbar; der Kopf bricht um (Charakterdaten unter Titel und Ressourcen), nichts überlappt (auch nicht die Bio-Spalte). Prüfen bei 900, 1280 und 1700 px. Hinweis: Umbrüche richten sich nach der Breite des Bogen-Dialogs, nicht des Browserfensters; zum Prüfen den Roll20-Bogen-Dialog in der Größe ändern (ca. 900 px: Fertigkeitsblöcke 2×2, Bio unter dem Kopf; ca. 1100 px: 3+1; ab 1280 px: eine Reihe).
- [x] **Kapitel (Feedback-Runde 2):** Das schreibgeschützte Feld Kapitel hat eine gestrichelte, helle Unterlinie (editierbare Felder: durchgezogen) und keinen helleren Grund.

## Allgemein (vor allem anderen)

- [x] `build/cva.html`, `build/cva.css`, `build/translation.json` als Bogen in einem Roll20-Spiel hochladen (Pro-Konto, Spieleinstellungen, Charakterbogen "Benutzerdefiniert"). Bogen öffnet ohne Fehler; Browser-Konsole (Sheet Sandbox) zeigt keine Fehlermeldung.
- [x] **Legacy-Bereinigung ausgeschaltet (15):** In der Sheet Sandbox steht im sheet.json-Editor `"legacy": false` (so auch in `build/sheet.json`). Runde 2: im sheet.json-Editor bestätigt. Mehr ist nicht zu tun. Sieht man den Bogen später als Custom Sheet in einem normalen Spiel ein und findet dort ein Kästchen "Legacy Sanitization", bleibt es ausgeschaltet.
- [x] **Pop-out (Feedback 1):** Fehlt der Pop-out-Knopf in der Titelleiste des Charakterfensters? Gegenprobe mit einem Standardbogen (z. B. Roll20-Vorlage) im selben Sandbox-Spiel; fehlt er dort auch, ist es eine Grenze der Sandbox und erst in einem normalen Spiel prüfbar. Der Bogen selbst kann die Titelleiste nicht beeinflussen (CSS nur innerhalb des Bogens und im Chat-Template). Runde 3 (Team): Pop-out funktioniert in der Sheet Sandbox nicht; Sandbox-Grenze, kein Bogenfehler.
- [x] Neuen Charakter anlegen, Bogen schließen und wieder öffnen: alle Werte bleiben erhalten, zuletzt gewählter Tab bleibt aktiv.
- [x] Bestehenden Charakter (mit EP, Favoriten, Talentbäumen) öffnen: Heldenchronik-Stufe stimmt zu den EP, Favoriten-Spiegel im Kampf-Tab stimmt, Unter-Tab im Talente-Tab ist gültig.
- [x] Schrift Inter ist geladen (kein Serifen-Ersatz). Risiko: Der Bogen lädt Inter über `@import` von fonts.googleapis.com; ist Roll20 offline oder blockiert das, erscheint die Ersatzschrift (sans-serif). Layout bricht dabei nicht um.
- [x] **Haken ohne Sonderzeichen:** AP/CP-Kästchen (Kopfbereich) zeigen beim Anhaken weiterhin einen dunklen Haken auf Gold.

## Kopfbereich

- [x] **Charaktername (Feedback-Runde 2):** Der Charaktername steht groß (wie im Figma `Entwurf.png`) und linksbündig, das Feld ist so hoch wie die Schrift.
- [x] Alle fünf Ressourcen (ST, FO, LP, MA, MY) als "aktuell / Maximum" eintragbar; "Lebenspunkte (LP)" steht einzeilig in seiner Box, der Kopf überlappt nichts (Fenster 900, 1280 und maximiert prüfen).
- [x] Verletzungen, VW (Standard 1), Rastwert (Standard 3), Initiative (berechnet, schreibgeschützt) sind sichtbar.
- [x] Initiative = GW Reflexe + GW Wahrnehmung; ändert sich mit FW und Attribut.
- [x] Rüstungstabelle im Kopf zeigt SR, Krit und Notiz **je Zone** (Beine, Arme, Torso, Kopf) aus dem Ausrüstungs-Tab (nicht editierbar); Änderung im Ausrüstungs-Tab zieht sofort nach. (Neu prüfen: Feedback 8.)
- [x] Rast-Knopf: ST/FO/LP/MA/MY steigen um den Rastwert, gedeckelt auf das Maximum; Chat zeigt die Meldung.
- [x] Name, Spezies, Beruf, Kultur, EP (aktuell/gesamt) eintragbar; Kapitel ist schreibgeschützt und zeigt die Heldenchronik-Stufe (Feedback 5). AP- und CP-Kästchen (Anzahl = "max."-Feld) lassen sich abhaken und bleiben gespeichert. (Neu prüfen: Feedback 5 und 6.)
- [x] **ERNEUT PRÜFEN (in der Team-Checkliste nicht bestanden bzw. offen):** Logo wird oben links angezeigt (jetzt als CSS-Hintergrund statt `<img>`, Feedback 10).
- [x] Haupt-Tab-Leiste: sechs gleich breite Reiter, Beschriftungen zentriert, aktiver Reiter gold; nur der Inhalt des aktiven Tabs sichtbar. Reiter lassen sich per Tastatur (Tab/Enter) bedienen.

## Fertigkeiten-Tab

- [x] Vier Blöcke (Stärke, Geschick, Geist, Seele) mit je 9 Zeilen; Blockkopf "Geschick" und alle Namen (auch "Seefahrt & Fischen", "Wildniserfahrung") stehen bei 1280 px einzeilig.
- [x] GW = FW + Attributwert des Blocks; Änderung des Attributs (Blockkopf) oder des FW aktualisiert sofort den GW (schreibgeschützt). (Neu prüfen: Attribut-Verdrahtung geändert, siehe Feedback-Runde 1.)
- [x] Schalter Sterbewert (Totenkopf), Ausbildung (Hammer), Prägung (Buch): Klick schaltet an/aus (Icon wird hell), per Tastatur bedienbar.
- [x] Weißer Würfel: würfelt GW ohne Modifikatoren, Chat zeigt das Template. Goldener Würfel: öffnet das Wurf-Panel (siehe dort).
- [x] Zahnrad im Blockkopf blendet die Anmerkungsfelder aller Zeilen des Blocks ein/aus; Anmerkungen bleiben gespeichert. Pfeil vor dem Namen: siehe "Barrierefreiheit und Layout (Task 5)".
- [x] Athletik/Zähigkeit ändern: Traglast (Ausrüstung) zieht nach. Reflexe/Wahrnehmung ändern: Initiative zieht nach.

## Ausrüstung-Tab

- [x] Waffen: "+" (Roll20 Add) legt eine Zeile an; alle Felder (Name, AP, PA, GS, RW, GK, KX, Modifikatoren) speicherbar; W zeigt den GW der gewählten Fertigkeit.
- [x] Waffen-Zahnrad: blendet Fertigkeit und Erprobt ein; die Klickfläche liegt auch bei höheren Zeilen über dem Symbol. Fertigkeit wählen: W ändert sich; GW der Fertigkeit ändern: W aller Waffen zieht nach (auch bei Row-IDs mit Groß-/Kleinbuchstaben).
- [x] Rüstung (Kopf, Torso, Arme, Beine): Name, SR, GK, Kategorie; der Pfeil klappt Beschreibung, Krit und Notiz der Zone auf; SR/Krit/Notiz erscheinen im Kopf in der Spalte der Zone. (Neu prüfen: Feedback 8.)
- [x] Magische Gegenstände: Typ wählen (Talisman, Glyphe, Artefakt, Relikt) blendet die passenden Spalten ein/aus. Talisman bleibt bei 1280 px in einer Kopfzeile (Name, Kosten, AP, GS, RW, Schadensart, Fertigkeit, W, Würfel).
- [x] Talisman: weißer Würfel würfelt W, Kosten werden abgezogen (Kosten-Haken an); mit Haken aus: keine Abbuchung, keine Kostenzeile im Chat.
- [x] Glyphe/Relikt: Buff-Anzeige zeigt "+1 Würfel" usw.; das Zahnrad im Buff-Feld öffnet Art/Wert/Text; das Fertigkeiten-Zahnrad öffnet den Picker.
- [x] Artefakt: Verwendungen (Text, aktuell/max); "Benutzen" senkt um 1 (nie unter 0), Beschreibung im Chat; bei 0 Warnung "Keine Verwendungen übrig".
- [x] Verbrauchsgegenstände: Name, Anzahl, Beschreibung (Pfeil), Stern. Das Feld "Anderes" speichert.
- [x] Geld (Ruki, Dalsin, Tolvar) eintragbar; Traglast ist berechnet (GW Athletik + GW Zähigkeit + 4) und schreibgeschützt.

## Gaben-Tab

- [x] Volksmerkmal und Kulturmerkmal (Name, Beschreibung, Stern; Kulturmerkmal zusätzlich Buff und Fertigkeit/en) speicherbar.
- [x] Gaben-Liste: "+" legt eine Zeile an; Typ Passiv zeigt Buff und Fertigkeit/en, Typ Text zeigt "In den Chat" (Name + Beschreibung im Chat, kein Würfel).
- [x] Sprachen-Feld und weitere Textfelder speichern.
- [x] Buff-Anzeige und Buff-Zahnrad wie bei magischen Gegenständen.

## Bio-Tab

- [x] Heldenchronik: Stufe passend zu den gesamten EP hervorgehoben (Grenzen 0, 69, 70, 139, 140, 210, 280, 350 prüfen); EP-Feld leeren: "Gerücht". Bestehender Charakter: Stufe stimmt nach dem Öffnen des Bogens.
- [x] Persönlichkeitsmerkmale (zwei Felder), Geschlecht, Größe, Alter, Aussehen, Backstory, Notizen speichern.

## Talente-Tab (Ergänzung)

Siehe Abschnitt "Talente-Tab (Task 9)" oben. Zusätzlich:

- [x] Buff-Anzeige und Zahnrad bei Boni/Passiv-Talenten; Fertigkeiten-Picker für Boni/Passiv.

## Fertigkeiten-Picker (Overlay)

- [x] Zahnrad "Fertigkeiten auswählen" (Gabe, Glyphe, Relikt, Boni/Passiv-Talent, Kulturmerkmal) öffnet das Overlay mit 36 Fertigkeiten, gegliedert nach Attribut, plus "alle".
- [x] **ERNEUT PRÜFEN (in der Team-Checkliste nicht bestanden bzw. offen):** Bereits gewählte Fertigkeiten sind vorangehakt (goldene Füllung). "Übernehmen" schreibt die Liste in die Zeile (Anzeige "Seefahrt & Fischen, Wuchtwaffen" bzw. "alle Fertigkeiten"); "Abbrechen" ändert nichts.
- [x] Zeile löschen, während der Picker offen ist, dann "Übernehmen": keine Geisterzeile.
- [x] Overlay deckt den Bogen ab, Schrift ist Inter.

## Wurf-Panel (goldener Würfel)

- [x] Goldener Würfel an Fertigkeit, Waffe, Zauber-/Text-Talent, Talisman, Grundzauber, Standardzauber: Panel öffnet mit Titel "<Eintrag> – <Fertigkeit>" und Basiswürfel (W).
- [x] Nur passende Modifikatoren sind gelistet (erlernte Boni/Passiv-Talente in freigeschalteten Bäumen, Passiv-Gaben, Kulturmerkmal, Glyphen, Relikte, deren Fertigkeit zur Probe passt); nichts ist vorausgewählt; ohne passende Mods erscheint "Keine passenden Modifikatoren."
- Hinweis (Runde 3): Talent-Boni erscheinen im Panel nur aus freigeschalteten Talentbäumen (Kästchen "Freigeschaltet"); der Fall aus Runde 3 war ein nicht freigeschalteter Baum, kein Fehler.
- [x] Mod anhaken: "Würfel gesamt" aktualisiert sich live; "Zusätzliche Würfel" (auch negativ, Minimum 0) wirkt ebenso.
- [x] Bonus-Erfolge, Schadensbonus, SG: im Chat sichtbar (SG nur wenn ungleich 1); positive Bonus-Erfolge zählen nur bei gelungener Probe, negative (z. B. ein angehakter "-1 Erfolg"-Buff oder -1 im Feld) ziehen immer ab und können die Probe misslingen lassen (Gesamt mindestens 0).
- [x] Boni-Talent mit Kosten: nur angehakt werden Kosten abgezogen. RP-Kosten: Ressourcenauswahl erscheint nur, wenn RP tatsächlich abgezogen würden; Auswahl "Nicht abziehen" lässt Ressourcen unverändert (Template: "n RP (nicht abgezogen)").
- [x] "Abbrechen": kein Wurf, keine Kosten, Panel zu, beim nächsten Öffnen sind die Mods wieder leer.
- [x] Panel auf einer Spiegelzeile im Kampf-Tab: öffnet das Panel der Quelle. (Das Löschen der Quelle bei offenem Panel ist nicht prüfbar: das Panel deckt den Bogen bewusst ab, Feedback 17.)
- [x] Nicht würfelbare Einträge (nicht erlerntes Talent): Hinweis "Nicht würfelbar" im Chat, Panel bleibt zu.
- [x] Schrift im Panel ist Inter (keine Serifen in den kleinen Beschriftungen).

## Favoriten (Ergänzung zum Kampf-Tab)

Siehe Abschnitt "Kampf-Tab (Task 12)" oben. Zusätzlich:

- [x] Umbenennen einer favorisierten Quelle: der Spiegel zieht nach (Sync über den "all"-Handler); Konsole bleibt ohne Fehler.
- [x] Viele Favoriten (mehr als 10) und schnelles Umschalten: keine doppelten Spiegelzeilen, keine Fehlermeldung.
- [x] Einen Eintrag favorisieren, der in der Quellliste **vor** einem bereits gespiegelten Eintrag steht (z. B. zweite Waffe favorisiert, dann die erste): Im Kampf-Tab erscheint keine doppelte oder falsch einsortierte Spiegelzeile. Falls doch: Bogen neu laden und prüfen, ob die Reihenfolge danach stimmt (bekanntes Anzeigeproblem von `setSectionOrder`), und melden.

## Roll-Template (Chat)

- [x] **ERNEUT PRÜFEN (in der Team-Checkliste nicht bestanden bzw. offen):** **Design kommt an (Feedback 4):** Ursache (im Sandbox-Test eingegrenzt, Varianten A–J): Sobald das Bogen-CSS irgendwo eine eingebettete `data:`-URI enthält (Icons, Logo), übernimmt Roll20 nur den Schrift-Import in den Chat und verwirft alle Template-Regeln. Icons und Logo kommen jetzt als Dateien von GitHub, das CSS enthält kein `data:` mehr (außerdem rein ASCII, Haken per CSS gezeichnet). Prüfen: In der Console liefert `[...document.querySelectorAll('style')].some(s => s.textContent.includes('rolltemplate-cva'))` den Wert `true`. Jeder Wurf erscheint im Chat als dunkelblauer Kasten mit abgerundeten Ecken: Name groß und weiß, darunter (nur bei Einträgen mit eigener Fertigkeit) die Fertigkeit, Erfolge-Kasten mit weißem Rand (große Zahl, darunter "Erfolg"/"Erfolge"), Ergebnis-Kasten mit weißem Rand. Keine gelbe Inline-Roll-Box um die Erfolgszahl. Kommt nur Klartext an: im Chat per Rechtsklick "Untersuchen" prüfen, wie die Klassen heißen (`cva-roll…` oder `sheet-cva-roll…`, beide sind abgedeckt; `sheet-sheet-…` wäre ein Fehler) und ob in den Entwicklertools Regeln `.sheet-rolltemplate-cva .cva-roll` bzw. `.sheet-cva-roll` greifen, und melden.
- [x] Je Ergebnis erscheint der passende Kasten: Erfolg, Fehlschlag, Ausgezeichneter Erfolg, Kritischer Fehlschlag (Doppelfall: beide). Optik gleicht den Figma-Frames `Roll-Template-*`.
- [x] **Würfelsymbole (Feedback 4, Dezember geändert):** Unter dem Erfolge-Kasten stehen in einem umrandeten Kasten alle Würfel als Würfelzeichen (⚀–⚅) in der Reihenfolge, wie gewürfelt wurde (nicht sortiert). Der erste Würfel (Trefferzone) ist rosa, bei Erfolg lila, auch als 1 im kritischen Fehlschlag rosa; alle Würfel sind Umriss-Zeichen ohne Fläche. Erfolge sind gold (mit Prägung/Ausbildung/Sterbewert zählt die 5 als Erfolg); Einsen sind nur bei einem kritischen Fehlschlag rot, sonst weiß. Es gibt keine Trefferzonen-Auswertung. Wurf mit 0 Würfeln: kein Würfelkasten. Die Zeichen sind gut lesbar groß (bei fehlender Systemschrift erscheinen Kästchen: bitte melden, mit Browser/Betriebssystem).
- [x] **Name nur einmal (Feedback 13):** Fertigkeitswurf (weißer oder goldener Würfel bei Athletik) zeigt "Athletik" nur als Namen, ohne zweite Zeile "Athletik". Waffe/Zauber zeigen weiterhin Name und darunter die Fertigkeit.
- [x] Hover auf der Erfolgszahl zeigt die Einzelwürfel (Inline-Roll-Tooltip). Auf den Würfelsymbolen erscheint kein Tooltip.
- [x] Optionale Zeilen: SG (ungleich 1), Schaden (bei GS und nur bei gelungener Probe; misslungen: keine Schadenszeile), Modifikatoren ("Name +1 Würfel"), Beschreibung, Kosten, Warnung "Ressource reicht nicht (MA)".
- [x] **ERNEUT PRÜFEN (Entity-Escaping):** Sonderzeichen in Namen und Beschreibungen (`}}`, `]]`, `&`, `"`, `<`, `>`, Zeilenumbruch) zerstören das Template nicht (Entity-Escaping im Chat).
- [x] Hinweis-Templates ("Eintrag nicht mehr vorhanden", "Nicht würfelbar", "Keine Verwendungen übrig") erscheinen ohne Würfel.

## Trefferzonen-Würfel (Dezember)

Regel im Team: Der erste W6 eines Angriffs bestimmt die Trefferzone und zählt ganz normal mit. Der Bogen zeigt ihn nur hervorgehoben (rosa, bei Erfolg lila), wertet die Zone aber nicht aus.

- [x] Die Würfel stehen in der Reihenfolge des Wurfs, nicht nach Erfolg sortiert (mehrere Würfe vergleichen: Erfolge und Nicht-Erfolge sind gemischt).
- [x] **Überholt (siehe nächster Punkt):** Der erste Würfel ist ausgefüllt (Fläche statt Umriss, dunkles Zeichen) und hat die passende Farbe: gold bei Erfolg, rot bei einer 1 im kritischen Fehlschlag, sonst weiß. Alle übrigen Würfel sind Umriss-Zeichen.
- [x] **Geändert (Team, Dezember):** Der erste Würfel hat keine Farbfläche mehr. Er ist ein Umriss-Zeichen wie die anderen, aber rosa; bei Erfolg lila; ist er eine 1 im kritischen Fehlschlag, bleibt er rosa (nicht rot).
- [x] Rote Einsen erscheinen nur bei einem kritischen Fehlschlag (mindestens die Hälfte Einsen); ohne kritischen Fehlschlag sind Einsen weiß.
- [x] Weiße (normale) Würfel erscheinen überhaupt, auch bei einem Wurf ohne Erfolg (erster Einsatz von rollTotal auf computed:: mit Vergleich 0; falls sie fehlen, melden).
- [x] 12 oder mehr Würfel im Chat in Standardbreite brechen innerhalb des Kastens um, kein seitlicher Überlauf.
- [x] Ein Wurf mit mehr als 30 Würfeln (im goldenen Panel "Zusätzliche Würfel" auf 30 setzen, zusammen mit GW also über 30) zeigt die Würfel 31 und folgende als weißen Text am Ende der Reihe; die ersten 30 sind normal gefärbt.

## Barrierefreiheit

- [x] **ERNEUT PRÜFEN (in der Team-Checkliste nicht bestanden bzw. offen):** Tabulator durch den Bogen: alle Felder, Schalter, Sterne, Zahnräder und Würfelknöpfe sind fokussierbar; der goldene Fokusrahmen ist sichtbar, bei Icons (Stern, Totenkopf/Hammer/Buch, Zahnräder, Pfeile, Add, Modify) als Rechteck um die Klickfläche.
- [x] **SPÄTER (Screenreader-Test verschoben):** Mit Screenreader (z. B. NVDA): Eingabefelder und Knöpfe werden mit Beschriftung vorgelesen ("Athletik würfeln", "Prägung Athletik", "Fertigkeiten auswählen").
- [x] **ERNEUT PRÜFEN (in der Team-Checkliste nicht bestanden bzw. offen):** Kontrast: Text auf dunklem Grund gut lesbar.

## Roll20-Laufzeitrisiken (bitte gezielt prüfen)

Diese Punkte lassen sich nur im echten Roll20 klären; bei Abweichung bitte melden.

- [x] **Zahnrad-Optionen über versteckten Spiegel `attr_optionen`**: Die Optionen von Waffen, Standardzaubern und Grundzaubern hängen davon ab, dass Roll20 den Checkbox-Wert in den versteckten Spiegel `attr_optionen` derselben Zeile übernimmt (gleiche Technik wie AP/CP). Prüfen: Zahnrad anklicken, Optionen klappen auf; nach Neuladen bleibt der Zustand.

- [x] **Typ-Umschaltung über versteckte Inputs**: Der Spiegel `input[type=hidden].typ-wert` (Talente, Magische Gegenstände, Gaben) muss den Wert des Typ-Selects übernehmen, auch beim ersten Anlegen einer Zeile und nach dem Neuladen. Prüfen: Typ wechseln, Bogen neu laden, richtige Spalten sichtbar.
- [x] **Unter-Tab-Leiste mit `display: contents`**: Roll20 rendert Repeating-Zeilen in `.repcontainer > .repitem`; die Reiter der Talentbäume müssen in einer Reihe stehen, ohne Lücken und ohne die Roll20-Knöpfe "Add/Modify" in der Leiste.
- [x] **Icons und Logo als Bilddateien von GitHub (Runde 2)**: Alle Icons (Würfel, Totenkopf, Hammer, Buch, Zahnrad, Sterne, Pfeil, Plus) und das Logo erscheinen; goldene Zustände (goldener Würfel, angehakter Favorit, Stern im Kampf-Tab, Picker-Zahnrad, angehakte Zahnräder bei Grundzauber/Talentbaum) sind gold. Die Bilder liegen in `build/images/` und werden von `raw.githubusercontent.com` geladen (Adresse `BILD_BASIS` in `scripts/bilder.mjs`); das Repo muss öffentlich und der Branch gepusht sein. Fehlen sie, in der Console (Reiter Network, Filter `images`) nachsehen, ob die Dateien geladen werden, und melden.
- [x] **Fremdschrift per `@import`**: siehe Abschnitt "Allgemein".
- [x] **Row-IDs mit gemischter Groß-/Kleinschreibung**: Roll20 vergibt IDs wie `-MbQ1xAbC`; Cascade/W-Neuberechnung nach GW-Änderung, Favoriten-Spiegel und Panel müssen damit arbeiten (Waffe, Magisch, Talentbaum je einmal anlegen und FW ändern).
- [x] **W-Neuberechnung nach GW-Änderung**: bei vielen Zeilen (mehr als 20 Waffen/Talente) bleibt der Bogen bedienbar.
- [x] **"all"-Handler und Spiegel**: Umbenennen einer favorisierten Quelle (Waffe, Talent, Gabe) aktualisiert den Spiegel; Konsole ohne Fehler.
- [x] **Neue Spiegelzeilen und Panel-Zeilen**: Beim Öffnen mit vielen Favoriten kein spürbarer Ruckler und keine Fehler in der Browser-Konsole beim Öffnen mit vielen Favoriten.
- [x] **ERNEUT PRÜFEN (in der Team-Checkliste nicht bestanden bzw. offen):** **Buff-Anzeige bei bestehenden Zeilen**: Nach dem Öffnen des Bogens zeigen auch ältere Zeilen (Gaben, Magisch, Talent-Slots, Kulturmerkmal) die Kurzanzeige ("+1 Würfel").
- [x] **ERNEUT PRÜFEN (in der Team-Checkliste nicht bestanden bzw. offen):** **Entity-Escaping im Chat**: siehe Roll-Template.

## Bewusste Abweichungen vom Figma

Diese Punkte weichen absichtlich vom Entwurf ab (Spec bzw. technische Gründe); nicht als Fehler melden.

- **Zustände (Kampf-Tab)**: Im Figma nicht vorhanden; als Textfeld über die volle Breite oben im Kampf-Tab ergänzt.
- **Traglast (Ausrüstung)**: Im Figma ein Zahlfeld mit Pfeilen; im Bogen berechnet (GW Athletik + GW Zähigkeit + 4) und schreibgeschützt, ohne Pfeile.
- **Erprobt (Waffen)**: Im Figma nicht vorhanden; Checkbox im Waffen-Zahnrad (steuert, ob die Waffe überhaupt einen "Ausgezeichneten Erfolg" erzielen kann; Schwelle 4 bzw. "Ausgezeichnet ab" im Panel).
- **Kulturmerkmal-Chatknopf**: "In den Chat" bei Kulturmerkmal/Volksmerkmal/Text-Gaben ist zusätzlich zum Figma.
- **Wurf-Panel**: Das goldene Panel (Overlay) ist im Figma nicht gezeichnet; Gestaltung angelehnt an den Bogen-Stil.
- **Buff-Anzeige**: Zusätzlich zur Kurzanzeige wie im Figma ("+1 Würfel") gibt es ein Zahnrad, das die Bearbeitungsfelder (Art, Wert, Text) einblendet.
- **Charakterbild**: entfernt (Feedback 11): Roll20 erlaubt keine Bildquelle aus einem Attribut. Eine früher eingetragene Bild-URL bleibt als Attribut gespeichert, wird aber nicht mehr angezeigt.
- **Würfelreihe im Chat**: Die Einzelwürfel stehen immer sichtbar als Würfelzeichen unter dem Erfolge-Kasten (Frame `Roll-Template-Details`), nicht aufklappbar über das Dreieck: Roll20-Chatnachrichten können nichts auf- und zuklappen. Alle Kästen und Texte sind wie in den Frames weiß; Gold tragen nur die Erfolgswürfel.
- **Fertigkeiten-Namensspalte**: Namen sind etwas kleiner (13 px), damit alle 36 bei 1280 px einzeilig bleiben.
- **Icons**: als Hintergrundbilder (SVG aus Figma, je hell und gold, von GitHub geladen), nicht als Bildelemente.

## Feedback-Runde 3

- [x] **Rast-Knopf:** Der Knopf sitzt mittig und exakt in seinem Feld (kein Überstand).
- [x] **Rüstungs-Pfeil:** In einer Rüstungszeile steht der Pfeil am Zeilenende, ist per Tab das Element direkt nach "Kategorie" (vor den Beschreibungsfeldern); Leertaste klappt auf und zu; der Zustand bleibt nach Neuladen. Verbrauchsgegenstände sind unverändert.
- [x] **Standardzauber-Kopf:** Die Kopfzeile zeigt kein Zahnrad mehr.
- [x] **Waffen-Spalte "Merkmale":** In Ausrüstung und Kampf-Tab heißt die Spalte "Merkmale" (vorher "Modifikatoren"); bereits gespeicherte Einträge bleiben erhalten.
- [x] **Neue Waffe ist erprobt:** "Erprobt" ist bei neuer Waffe angehakt (auch bei nie gespeicherten bestehenden Waffen); bewusst abgehakte bleiben abgehakt.
- [x] **Chat: Schaden-Kasten:** Bei gelungener Waffenprobe mit GS steht ein Kasten "Schaden" rechts neben dem Erfolge-Kasten (gleicher Stil), die Zeile "Schaden: X" entfällt; ohne GS oder bei Misserfolg erscheint nur der Erfolge-Kasten.

## NSC-Bogen

Schalter **Spieler / NSC** im Kopf bei AP/CP. Am besten mit einem bestehenden Charakter und einem neuen NSC prüfen.

- [x] **Bestehender Charakter:** Öffnet im Spieler-Modus, alle Werte und Tabs wie vorher.
- [x] **Umschalten:** Spieler → NSC → Spieler, auch nach Schließen und erneutem Öffnen: Der gewählte Modus bleibt, alle Werte beider Modi bleiben erhalten. Der Schalter ist per Tastatur bedienbar.
- [x] **NSC-Kopf:** Sichtbar sind Name, LP, AP, VW, Initiative, Größe, Art, Stufe (Standard 1) und der Flüster-Haken. Nicht sichtbar sind ST/FO/MA/MY, Verletzungen, Rüstungstabelle, Rast, CP, Kapitel, EP, Spezies, Beruf, Kultur. Nichts überlappt (Bogenbreite 900, 1280 und 1700 px).
- [x] **NSC-Initiative:** Freies Textfeld, Standard "4"; "12, 34, 56" passt vollständig und bleibt gespeichert.
- [x] **Tabs:** Nur "Aktionen" (beim ersten Öffnen aktiv) und "Beschreibung" (ein großes Textfeld); der Text bleibt gespeichert.
- [x] **Stufe-Wurf:** Die Zeile "Stufe <n>" folgt dem Feld im Kopf; weißer und goldener Würfel würfeln so viele Würfel wie die Stufe (leer, 0 oder negativ: 1 Würfel).
- [x] **Merkmale, Startwert:** Neue Zeile, Name eintragen: Würfel werden auf Stufe + 3 gesetzt. Würfeln vor dem ersten Eintrag nimmt ebenfalls Stufe + 3. Chat zeigt den Namen (leer: "Merkmal").
- [x] **Angriffe, Startwert:** Neue Karte: Würfel = Stufe + 3, bei Stufe 1 aber 5. Mit GS zeigt ein gelungener Angriff den Schaden-Kasten; "Ausgezeichneter Erfolg" ist möglich.
- [x] **Startwerte bleiben:** Spätere Änderung der Stufe ändert gesetzte Würfelzahlen nicht; selbst eingetragene Werte (auch 0) bleiben.
- [x] **Text-Merkmale:** Zeilen mit Name und Text (z. B. Schadensresistenzen) anlegen und löschen; kein Würfelknopf.
- [ ] **Andere-Merkmale (Dezember umbenannt):** Der Abschnitt heißt "Andere-Merkmale:", die Spalten "Name" und "Beschreibung"; früher als Text-Merkmale eingetragene Zeilen sind noch da.
- [x] **Trefferzonen:** "Anzahl" 1 bis 6 zeigt genau so viele Zeilen (Standard 4, ungültige Werte wie 0 oder 9 zeigen 4); Zeilen 1–4 sind mit Beine 1, Arme 2-3, Torso 4-5, Kopf 6 vorbelegt. Ausgeblendete Zeilen behalten ihren Inhalt.
- [x] **Zustände:** Unten im Tab "Aktionen"; derselbe Text steht im Spieler-Modus im Kampf-Tab.
- [x] **5 zählt nie:** Bei NSC-Würfen sind nur Sechsen Erfolge; der erste Würfel ist wie beim Spieler rosa bzw. lila.
- [x] **Panel (goldener Würfel):** Keine Boni aus Talenten, Gaben, Kulturmerkmal oder magischen Gegenständen; die freien Felder (Zusatzwürfel, Bonus-Erfolge, Schadensbonus, SG, Ausgezeichnet ab) wirken.
- [x] **Flüstern:** Standard aus (Würfe öffentlich). Angehakt gehen alle Würfe und Hinweise im NSC-Modus nur an die Spielleitung (auch aus Sicht eines Spieler-Kontos prüfen), samt Würfelfarben und Kästen. Zurück im Spieler-Modus ist wieder alles öffentlich, obwohl der Haken gesetzt bleibt.
- [x] **Spieler: Initiative-Modifikator:** Das Zahnrad am Initiative-Kasten blendet das Feld "Mod" ein und aus (auch per Tastatur); Initiative = GW Reflexe + GW Wahrnehmung + Mod, auch mit negativem Mod; der Wert bleibt gespeichert.
- [x] **Spieler: AP-/CP-Zeilen:** AP auf 10 und CP auf 12 setzen: im Spielermodus stehen die Kästchen bei allen Fensterbreiten wie vor dem NSC-Umbau (keine neue zweite Zeile durch den Schalter).

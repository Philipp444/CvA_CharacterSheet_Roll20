# CvA-Charakterbogen – Feedback-Runde 1 Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Das Team-Feedback aus `Planung/Feedback_Claude1.txt` (21 Punkte + Jannicks Testliste) umsetzen.

**Architecture:** Unverändert (K-Scaffold, `source/` → `build/`, reine Regeln in `source/js/regeln.cjs`, Sheetworker-Smoke-Tests in `tests/sheetworker.test.mjs`).

**Spec:** `docs/superpowers/specs/2026-11-20-cva-charakterbogen-design.md` (gilt weiter) + Entscheidungen unten. Vorheriger Plan: `docs/superpowers/plans/2026-11-20-cva-charakterbogen.md`.

## Entscheidungen aus der Rückfrage (Nutzer)

- **Punkt 2 Standardwerte = nur Startwerte** (keine Eingabegrenzen): ST/FO/MA/MY aktuell und Max 5, LP aktuell und Max 15, alle FW 1, EP aktuell und gesamt 25, Attribute (Stärke/Geschick/Geist/Seele) bleiben bei 1 (Maximum 2 ist nur technisch, keine Grenze; Nutzerentscheidung 2026-11-23). Abhängige Standardwerte (GW, Initiative, Traglast, Heldenchronik) passend setzen. Bestehende Charaktere bleiben unverändert.
- **Punkt 4 Chat:** Beides fehlt in Roll20 – das Template-Design (Kasten, Ränder, Gold) kommt nicht an, und die Einzelwürfel sollen sichtbar als Würfelsymbole erscheinen (gold = Erfolg, weiß = sonst) wie im Figma-Frame `Roll-Template-Details`.
- **Punkt 12 „Ausgezeichnet ab“** = Feld pro Wurf im goldenen Panel (Standard 4); der weiße Würfel nutzt immer 4.
- **Punkt 7 Parade:** Waffen-PA darf negativ sein; beim goldenen Würfel auf die Fertigkeit einer Waffe erscheint „Parade <Waffe> ±n Würfel“ als auswählbarer (nicht vorausgewählter) Modifikator, wenn PA ≠ 0.

## Entscheidungen des Controllers (korrigierbar)

- **Punkt 6 AP/CP:** neue Felder `ap_max` (Standard 5) und `cp_max` (Standard 1); es werden bis zu 10 AP- bzw. 12 CP-Kästchen erzeugt und alle über dem Maximum per CSS ausgeblendet.
- **Punkt 8 Rüstung:** Aufklappen einer Trefferzone zeigt Beschreibung **plus** eigene Felder Krit und Notiz je Zone (`ruestung_<zone>_krit`, `ruestung_<zone>_notiz`). Die bisherigen globalen `ruestung_krit`/`ruestung_notiz` entfallen; die Kopf-Tabelle zeigt Krit und Notiz je Zone in den vier Spalten.
- **Punkt 5 Kapitel:** Das Kopffeld „Kapitel“ wird schreibgeschützt und zeigt den Namen der erreichten Heldenchronik-Stufe (Gerücht … Mythos).
- **Punkt 11:** Charakterbild (Bild-URL-Feld, Platzhalter) wird entfernt.
- **Punkt 13:** Bei Fertigkeitswürfen zeigt das Template den Namen nur einmal (keine Fertigkeitszeile, wenn sie gleich dem Namen ist).
- **Punkt 16 Vollbild:** Der Bogen wird flüssig (wächst mit dem Roll20-Fenster mit, kein festes 1280-px-Layout; Untergrenze wie bisher ~900 px).
- **Punkt 17:** Test entfällt (Panel deckt den Bogen bewusst ab) – aus der Checkliste streichen.
- **Punkt 18 Screenreader:** Ressourcen-Felder bekommen eine eindeutige Beschriftung ohne doppelten `title`; Werte werden beim Fokussieren vorgelesen. Vorlesen beim Maus-Hover hängt von der Screenreader-Einstellung ab (in der Checkliste vermerken).
- **Punkt 19:** Anmerkung je Fertigkeit einzeln über Pfeil vor dem Namen aufklappbar; das Zahnrad im Blockkopf bleibt als „alle anzeigen“.
- **Punkt 21 Panel-Tastatur:** Solange das Panel (bzw. der Picker) offen ist, wird der übrige Bogen per `visibility:hidden` aus der Tab-Reihenfolge genommen; Tab springt dadurch ins Panel.
- **„Abstand Name zu Reihe darunter“:** im Kopf zwischen Charaktername und der Zeile Spezies/Beruf/Kultur mehr Abstand (bei anderer Stelle bitte melden).
- **Konsolenfehler (Typekit `p.css`)** stammen von Roll20 selbst, nicht vom Bogen – keine Aktion.

## Global Constraints

- Alle Regeln aus `docs/superpowers/plans/2026-11-20-cva-charakterbogen.md` (Global Constraints) gelten weiter, insbesondere: R8 (attributes-Proxy synchron bis `startRoll`), R9 (Zeilenlisten aus Attributnamen, nicht aus K-Scaffold `sections`), R11 (Abschnittsnamen ohne weitere Unterstriche), nie `title` in den +input-Optionen, `+fertigkeitOptionen` statt `each`+`+option`, Icons als `span.ikon.ikon-<name>` (CSS-Masken).
- Roll20 filtert `data:`-URIs in `<img src>`; in CSS (`mask-image`, `background-image`) funktionieren sie (Icons erscheinen).
- Roll20 „Modify“-Modus: Die Löschknöpfe (`.repcontrol`/`.itemcontrol`) dürfen von keinem eigenen Element verdeckt werden.
- Jede Änderung mit Test (Build-, Regel- oder Sheetworker-Test); Checkliste `docs/roll20-testcheckliste.md` für alles pflegen, was nur in Roll20 prüfbar ist.

## Review Focus

1. Standardwerte-Änderung darf bestehende gespeicherte Werte nie überschreiben (nur Defaults im Markup).
2. Rüstung je Zone: alte globale Krit/Notiz-Werte bestehender Charaktere – beim Öffnen einmalig in die Zone „Torso“ übernehmen statt verlieren.
3. Bogen bleibt per Tastatur vollständig bedienbar (Fokusrahmen auf allen Icon-Schaltern).
4. Roll-Template-Design muss unter Roll20-CSE (Legacy Sanitization aus) greifen.
5. Kein eigenes Element überdeckt Roll20s Löschknopf.

---

### Task 1: Roll20-Laufzeitfehler (Logo, Löschen, GW, Buff/Picker bei Gaben)

**Feedback:** 3, 9, 10, 14, Jannick (Grundzauber löschen, Buff in Gaben, Highlighting im Picker bei Gaben, Attribut → GW).

- [ ] **Logo (10):** `<img src="data:…">` durch ein Element mit CSS-`background-image` (data-URI aus `source/assets/logo.png`, wie die Icons über den Build erzeugt) ersetzen, `role="img"` + `aria-label="Chroniken von Arvenis"`. Build-Test: kein `<img` mit `data:` im HTML, CSS enthält das Logo.
- [ ] **Löschen (14):** In Roll20 trägt der Fieldset-Container im Modify-Modus die Klasse `editmode` (prüfen in K-Scaffold/Roll20-Doku). Im Edit-Modus alle eigenen absolut positionierten Checkboxen/Overlays (Zahnräder, Optionen, Buff-Zahnrad) ausblenden oder `pointer-events:none`, Roll20-`itemcontrol` mit höherem `z-index`. Build-/CSS-Test auf die Regel.
- [ ] **Attribut → GW (9):** Ursache finden. Im vm-Harness ist die Kaskade korrekt; deshalb das echte Roll20-Ereignisformat prüfen (z. B. `change:staerke` mit `sourceType`, Number-Inputs, ob K-Scaffold bei `affects` von einem nicht-repeating Attribut auf 9 Felder den `calculation`-Aufruf ausführt, wenn der GW-Wert vorher leer ist; Opener, der alle GW einmal berechnet). Robust machen: zusätzlich `triggeredFuncs` am Attribut, die alle 9 GW des Blocks direkt per `regeln.fertigkeitW` setzt; dazu Opener „alle GW/Initiative/Traglast neu berechnen“. Sheetworker-Test, der das Roll20-Ereignis exakt wie Roll20 liefert.
- [ ] **Buff/Picker bei Gaben und Kulturmerkmal (3, Jannick):** Ursache finden (z. B. Checkbox `buff_bearbeiten` liegt nicht als Geschwister vor `.buff-bearbeiten`, falsche Präfixe bei nicht-repeating `kulturmerkmal_`, Picker-Ziel/Vorhaken bei `repeating_gaben`). Fix + Sheetworker-Test (Buff-Zahnrad toggelt; Picker öffnet mit vorangehakten Fertigkeiten für eine Gabe und für das Kulturmerkmal) + Build-Test (DOM-Reihenfolge Checkbox → Geschwister in Gaben/Kulturmerkmal).
- [ ] Commit `Roll20-Fehler: Logo, Löschen, GW-Aktualisierung, Buff bei Gaben`.

### Task 2: Gestaltung und Bedienbarkeit

**Feedback:** 1 (alle Unterpunkte), 20, Jannick (Häkchen beim Löschen, Fokusrahmen Icons, Abstand Gaben-Border).

- [ ] **Checkboxen sichtbar (1a):** Gemeinsamer Stil für alle sichtbaren Checkboxen (AP/CP, Picker, Panel-Mods, Erprobt, Kosten-abziehen, Löschen bestätigen, Freigeschaltet, Erlernt): 1-px-Rand Surface, angehakt = gefüllt (gold) mit Häkchen; per Tastatur Fokusrahmen.
- [ ] **Kontrast (1b):** Keine schwarze Schrift auf dunklem Grund: alle Texte/Labels/Selects/Optionen (Sprachen, Schriften, Picker-Namen, Panel-Mod-Namen, Select-Optionen) in Surface/Text-light. Build-Test: CSS setzt `color` für `select`, `option`, `label`, Picker- und Panel-Einträge.
- [ ] **Textfelder erkennbar (1d):** editierbare Felder mit dezenter Unterlinie oder leicht hellerem Hintergrund; schreibgeschützte Felder ohne.
- [ ] **Abstände (1c, Jannick):** Kopf: Abstand Charaktername → Zeile darunter; Gaben-Liste: oberer Rand/Abstand korrekt.
- [ ] **Tabellentitel (1e):** Überschriften wie im Kampf-Tab („Waffen:“) für Ausrüstung (Waffen, Rüstung, Magische Gegenstände, Verbrauchsgegenstände, Geld), Gaben (Gaben, Merkmale) und weitere Listen ohne Titel.
- [ ] **Fokus (Jannick, 20):** Jeder Icon-Schalter (Sterne, Totenkopf/Hammer/Buch, Zahnräder, Pfeile) zeigt bei Tastaturfokus einen goldenen Rahmen; Standardzauber-Zahnrad ist per Tab erreichbar (kein `display:none`/`visibility:hidden` auf der Checkbox).
- [ ] A11y-Build-Test erweitern: jede Checkbox mit Icon hat eine `:focus-visible`-Regel; keine fokussierbare Checkbox mit `display:none`.
- [ ] Commit `Gestaltung: Checkboxen, Kontrast, Felder, Titel, Fokus`.

### Task 3: Roll-Template-Design in Roll20 und Würfelsymbole

**Feedback:** 4, 13.

- [ ] **Recherche (web):** Roll20-Doku/Forum zu Roll-Templates mit Custom Sheet Sandbox und CSE (Legacy Sanitization aus): Welche Selektoren/Klassen greifen im Chat (z. B. `.sheet-rolltemplate-cva`, Präfixe innerer Klassen, verbotene CSS-Eigenschaften, Schachtelung)? Ergebnis im Bericht mit Quellen.
- [ ] Template-CSS entsprechend anpassen, sodass Kasten, Ränder, Gold wie in `docs/design/Roll-Template-*.png` erscheinen. Build-Test auf die gefundenen Selektorregeln.
- [ ] **Würfelsymbole (4):** Nach dem Wurf die Würfel als zwei Gruppen anzeigen – Erfolgswürfel gold, übrige weiß – z. B. über zwei computed-Textfelder (`computed::wuerfel_erfolg`, `computed::wuerfel_rest`) mit Unicode-Würfelzeichen (⚀–⚅) oder eine vergleichbare Lösung; prüfen, ob `finishRoll` Text-Werte erlaubt (Doku). Reine Hilfsfunktion in `regeln.cjs` mit Tests; Sheetworker-Test auf die computed-Werte.
- [ ] **Doppelter Name (13):** Fertigkeitswurf ohne Fertigkeitszeile (Name = Fertigkeit). Regeltest.
- [ ] Checkliste: Abschnitt Roll-Template aktualisieren.
- [ ] Commit `Roll-Template: Design im Chat und Würfelsymbole`.

### Task 4: Regeln und Datenfelder

**Feedback:** 2, 5, 6, 7, 8, 11, 12.

- [ ] **Startwerte (2):** siehe Entscheidungen. Build-Test auf die `value`-Defaults; GW/Initiative/Traglast-Defaults konsistent (GW 2, Initiative 4, Traglast 8).
- [ ] **Kapitel = Heldenchronik (5):** `kapitel` schreibgeschützt, berechnet aus `heldenchronik` (Name der Stufe); auch per Opener. Tests.
- [ ] **AP/CP variabel (6):** `ap_max` (5), `cp_max` (1), Kästchen `ap_1..ap_10`, `cp_1..cp_12`, CSS blendet über Maximum aus (versteckte Inputs mit Wert als CSS-Hook). Build-Test.
- [ ] **PA (7):** Waffen-PA ohne Untergrenze (negativ erlaubt). `regeln.modKandidaten` liefert zusätzlich „Parade <Waffe>“ (art `wuerfel`, wert = PA) für Waffen mit PA ≠ 0, deren Fertigkeit gleich der Probe ist; nicht vorausgewählt. Regel- und Panel-Smoke-Test.
- [ ] **Rüstung je Zone (8):** `ruestung_<zone>_krit`, `ruestung_<zone>_notiz` im aufgeklappten Bereich; Kopf-Tabelle zeigt sie je Zone (`kopf_<zone>_krit`, `kopf_<zone>_notiz`). Migration per Opener: alte `ruestung_krit`/`ruestung_notiz` (falls vorhanden und Zonenfelder leer) nach Torso übernehmen, alte Felder leeren. Tests.
- [ ] **Charakterbild entfernen (11):** `bild_url` + Platzhalter + Hinweis raus; Tests anpassen.
- [ ] **Ausgezeichnet ab (12):** `panel_ausgezeichnet_ab` (Standard 4) im Panel; `regeln.auswerten` erhält Parameter `ausgezeichnetAb` (Standard 4); weißer Würfel 4. Regeltests (3 Erfolge mit Schwelle 3 → ausgezeichnet), Panel-Smoke-Test.
- [ ] Commit(s) `Regeln: Startwerte, Kapitel, AP/CP, Parade, Rüstungszonen, Ausgezeichnet-Schwelle`.

### Task 5: Barrierefreiheit, Layout, Doku

**Feedback:** 15, 16, 17, 18, 19, 21.

- [ ] **Anmerkungen je Fertigkeit (19):** Pfeil vor dem Namen (Checkbox `<key>_notiz_offen`, Icon `arrow`) klappt die Anmerkung dieser Zeile auf; Klick auf den Namen ebenfalls (Label für die Checkbox). Block-Zahnrad zeigt weiterhin alle. Build-Test.
- [ ] **Panel/Picker per Tastatur (21):** Bei `panel_offen`/`picker_offen` = 1 wird der restliche Bogen `visibility:hidden` (Overlay bleibt sichtbar); Build-/CSS-Test.
- [ ] **Screenreader Ressourcen (18):** siehe Entscheidungen; Build-Test, dass Ressourcen-Inputs genau eine sprechende Beschriftung haben.
- [ ] **Flüssiges Layout (16):** feste Breiten (1280-px-Bezug) durch fließende ersetzen, sodass der Bogen in einem maximierten Roll20-Fenster mitwächst; bei ~900 px weiterhin benutzbar. Controller prüft optisch.
- [ ] **Legacy Sanitization (15):** README und Checkliste: genaue Stelle in Roll20 (recherchieren: Spieleinstellungen → Charakterbogen-Vorlage „Custom“ → Option im Sheet-Editor) + Hinweis, dass neue Custom-Sheets standardmäßig ohne Legacy Sanitization laufen, falls zutreffend (mit Quelle).
- [ ] **Checkliste (17):** Panel-Spiegel-Löschtest entfernen; alle Punkte dieser Runde ergänzen; die in der letzten Runde offenen Punkte (Logo, Löschen, Gaben-Buff, Picker-Vorhaken, Template-Optik, Tabulator, Kontrast, Buff-Anzeige älterer Zeilen, Escaping) zum erneuten Prüfen markieren.
- [ ] Commit `Barrierefreiheit, flüssiges Layout, Doku`.

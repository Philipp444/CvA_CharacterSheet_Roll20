# Chroniken von Arvenis – Roll20-Charakterbogen (Design)

Stand: 2026-11-20 · Branch: `claude-test` · **Status: vom Team freigegeben (2026-11-20)**
Quellen: Figma-Datei `CVA_Main` (Frames *Entwurf*, *FertigkeitenTab*, *KampfTab*, *AusrüstungTab*, *GabenTab*, *TalenteTab – Grundzauber*, *TalenteTab – Talentbaum*, *BackstoryTab*, *Roll-Template-\**, *Designdokument*, drei *Notizen*-Frames), `Planung/NotizenBesprechung.txt`, Begriffs-Glossar (Word), Absprachen im Chat.

Markierungen: **[Entscheidung Nutzer]** = vom Team so festgelegt. **[Annahme]** = von Claude gesetzt, korrigierbar.

---

## 1. Zweck

Die Gruppe spielt *Chroniken von Arvenis* (CvA, eigenes w6-Pool-System) auf Roll20 und braucht einen eigenen Charakterbogen, der

- das Figma-Design umsetzt (dunkelblau/gold, Kopfbereich + 6 Tabs),
- die Probenmechanik vollständig automatisiert (Erfolge zählen, 5-en-Regel, Krits, Modifikatoren aus Talenten),
- abgeleitete Werte selbst berechnet (GW, Initiative, Traglast, Würfelanzahl verknüpfter Einträge),
- im Kampf alles Nötige auf einem Tab bündelt (Favoriten).

## 2. Ziele, Nicht-Ziele, Anti-Ziele

**Ziele**
- Spieler-Charakterbogen (SC) mit allen Tabs aus Figma.
- Zwei Würfelknöpfe pro würfelbarem Eintrag: weiß = sofort würfeln, gold = Wurf-Panel mit Modifikatoren.
- Eigenes Roll-Template im Chat nach Figma.
- Talentbäume als frei hinzufügbare Unter-Tabs.
- Typ-Auswahl bei Einträgen mit mehreren Varianten (Talente, Gaben, magische Gegenstände).
- Barrierefreiheit: Bedienbar mit Screenreader (beschriftete Felder und Knöpfe).

**Nicht-Ziele (diese Phase)**
- NSC-Bogen (laut Notizen „simpel halten“ → eigene spätere Phase).
- Optik „wie eine Buchseite“ (laut Figma-Notiz „erstmal unwichtig“).
- Automatische Verwaltung von AP im Kampf, Haltbarkeit (HA), aktuellem Traggewicht, Herstellungsregeln.
- Automatische Mali: Verletzungen, Rüstungskategorie, GK, HA usw. sind reine Anzeigewerte; Mali trägt man im goldenen Panel von Hand ein **[Entscheidung Nutzer]**.
- Mehrsprachigkeit (nur Deutsch).
- Zustände als Auswahlliste mit automatischen Effekten (kommt später; jetzt nur Textfeld).
- Roll20-API-Scripts (Pro-Mod-Scripts); alles läuft als Sheetworker im Bogen.

**Anti-Ziele (wäre ein Fehlschlag, auch wenn es „funktioniert“)**
- Falsch gezählte Erfolge oder falsche Krit-Erkennung – die Würfellogik muss exakt den Regeln unten folgen.
- Daten, die an zwei Stellen gepflegt werden müssen (z. B. Favorit im Kampf-Tab separat editieren).
- Ein Bogen, den das Team selbst nicht mehr weiterentwickeln kann.

## 3. Rahmenbedingungen

- **Roll20 Pro** ist nötig, um eigene Bögen zu nutzen. Getestet wird im Roll20 *Character Sheet Sandbox*.
- **Framework: K-Scaffold** (`@kurohyou/k-scaffold`, aktuell 2.7.2 – Version bei Installation prüfen und pinnen). Pug für Markup, SCSS für Styles, JS-Sheetworker mit K-Scaffold-Helfern, Build mit `k-build`.
- **Node.js** (LTS) muss auf jedem Entwicklungsrechner installiert werden – aktuell ist auf dem Rechner weder Node noch Python vorhanden.
- Roll20-Einschränkungen, die das Design prägen:
  - Keine verschachtelten Repeating Sections.
  - Kein freies JS im DOM – nur Sheetworker (Attribute lesen/schreiben, `startRoll`/`finishRoll` für Custom Roll Parsing).
  - Sichtbarkeit wird über versteckte Inputs + CSS-Selektoren gesteuert (CSS kann nur gegen feste Werte vergleichen).
  - Roll-Templates im Chat sind statisches HTML/CSS – nichts aufklappbar, kein JS.
- Bestehender Code: `test-dev` enthält ein erstes HTML/CSS-Gerüst (Farben, Grid-Idee). Es dient nur als Referenz; der Bogen wird in K-Scaffold neu aufgebaut.

## 4. Ansätze

| Ansatz | Vorteile | Nachteile |
|---|---|---|
| 1. Reines HTML/CSS/JS ohne Build | keine Werkzeuge, direkt editierbar | viel ausgeschriebene Wiederholung, Logik schwer testbar |
| 2. Eigenes kleines Node-Build-Script | weniger Wiederholung, testbar | Eigenbau, Node nötig |
| **3. K-Scaffold** | ausgereifte Mixins für Roll20-Probleme (Repeating Sections, Tabs, Roll-Buttons), Attribut-Verknüpfung zu Sheetworkern, vitest-Testanbindung, Watch-Modus | Team muss Pug + SCSS + npm-Werkzeugkette lernen; Node nötig |

**Gewählt: 3 – K-Scaffold [Entscheidung Nutzer].** Claude hatte Ansatz 1 empfohlen (keine Werkzeuge nötig); das Team bevorzugt das mächtigere Framework.

Unabhängig vom Ansatz fest: Würfeln über **Custom Roll Parsing** (CRP), weil die Roll20-Würfelsyntax „Hälfte oder mehr Einsen“ nicht auswerten kann.

## 5. Spielregeln, die der Bogen umsetzt

Begriffe laut Glossar:
- **FW** Fertigkeitswert (steigerbar, manuell).
- **GW** Gesamtwert = FW + Attribut → Anzahl W6 einer Probe. (In der ersten Beschreibung „GS“ genannt; im Bogen heißt es **GW**.)
- **GS** Grundschaden (Waffe/Zauber). Schaden = GS + Erfolge (+ Schadens-Boni).
- **SG** Schwierigkeit = benötigte Erfolge, Standard 1.
- **VW** Verteidigungswert: fester Wert, manuell eingetragen, kein Maximum, kann temporär erhöht werden (man trägt einfach den aktuellen Wert ein).
- **RP** Ressourcenpunkte = frei wählbare Ressource (ST/FO/MA/MY).
- **AP, RW, GK, KX, PA**: Aktionspunkte, Reichweite, Gewichtsklasse, Komplexität, Parade – reine Anzeigewerte.

### 5.1 Probe

1. Würfelpool = W des Eintrags (= GW der verknüpften Fertigkeit) + Würfel-Modifikatoren (±xW). Minimum 0 Würfel; bei 0 Würfeln wird nicht gewürfelt, sondern „0 Würfel – misslungen“ ausgegeben. **[Annahme]**
2. **Erfolg**: jede 6. Hat die Fertigkeit **Prägung, Ausbildung oder Sterbewert** (mind. einer der drei Schalter aktiv), zählt auch jede 5. Mehrere aktive Schalter verbessern nicht weiter. **[Annahme]**
3. **Gewürfelte Erfolge** = Anzahl Erfolgs-Würfel.
4. **Ausgezeichneter Erfolg**: gewürfelte Erfolge ≥ 4. Bonus-Erfolge zählen nicht mit (Glossar: „Das gilt nur bei gewürfelten Erfolgen“). Bei Waffenangriffen nur, wenn die Waffe als **Erprobt** markiert ist **[Entscheidung Nutzer]**; sonst wird kein Ausgezeichneter Erfolg angezeigt (die Erfolge zählen normal).
5. **Kritischer Fehlschlag**: Anzahl gewürfelter Einsen ≥ Würfelanzahl / 2 (also bei 1 Würfel: eine 1; bei 3 Würfeln: zwei Einsen; bei 4 Würfeln: zwei Einsen).
6. Treffen 4. und 5. gleichzeitig zu, werden **beide** Ergebnisse angezeigt **[Entscheidung Nutzer]**.
7. **Bonus-Erfolge** („+1 Erfolg“) werden nur addiert, wenn die Probe ohne sie schon gelungen ist (gewürfelte Erfolge ≥ SG). Negative Erfolg-Modifikatoren („−1 Erfolg“, angehakte Buffs und das Feld Bonus-Erfolge) gelten dagegen immer und senken die Gesamterfolge (mindestens 0); ob die Probe gelingt, entscheidet das reduzierte Gesamt. Der Ausgezeichnete Erfolg (Regel 4) bleibt davon unberührt. **[Entscheidung, Ruling R12]**
8. **Gelungen** wenn Gesamterfolge ≥ SG, sonst **misslungen**. Ergebnisstufen im Template:
   - *Kritischer Fehlschlag* (Regel 5)
   - *Fehlschlag* (misslungen, kein Krit)
   - *Erfolg* (gelungen)
   - *Ausgezeichneter Erfolg* (Regel 4)
9. Hat der Eintrag einen GS (Waffe, Zauber, Talisman), zeigt das Template bei gelungener Probe **Schaden = GS + Gesamterfolge + Schadens-Boni**.

Die gesamte Auswertung ist eine reine Funktion (Würfelergebnisse + Parameter → Ergebnis) und wird mit vitest getestet, inklusive der Grenzfälle oben.

### 5.2 Abgeleitete Werte (automatisch, schreibgeschützt)

- GW jeder Fertigkeit = FW + Attributwert des Blocks.
- **Initiative** = GW Reflexe + GW Wahrnehmung.
- **Traglast** = GW Athletik + GW Zähigkeit + 4.
- **W** jedes würfelbaren Eintrags = GW der verknüpften Fertigkeit **[Entscheidung Nutzer]**.
- Leitfertigkeit eines Talentbaums zeigt den FW der gewählten Fertigkeit.
- Kopf-Rüstungstabelle: SR, Krit und Notiz kommen aus der Rüstung im Ausrüstungs-Tab (eine Quelle, oben nur Anzeige).
- Heldenchronik: hebt die Stufe hervor, in der die **gesamten EP** liegen (Gerücht 0–69, Geschichte 70–139, Saga 140–209, Legende 210–279, Epos 280–349, Mythos 350+). **[Annahme]**

### 5.3 Rast

Knopf „Rast“ mit Zahlenfeld (Standard **3**). Klick erhöht ST, FO, MA, MY und LP jeweils um diesen Wert, gedeckelt auf das jeweilige Maximum **[Entscheidung Nutzer]**. Ausgabe einer kurzen Chatmeldung „X rastet (+3)“. **[Annahme]**

### 5.4 Ressourcenkosten

Talente, Grundzauber und magische Gegenstände haben Kosten (Zahl + Ressource ST/FO/MA/MY/RP). Pro Eintrag gibt es einen Schalter „Kosten automatisch abziehen“ (Notiz: „Ressourcen verlinkt, ein- und ausschaltbar“), Standard: an. **[Annahme]**
- Bei ST/FO/MA/MY wird beim Würfeln (oder beim Aktivieren eines Boni-Talents im Panel) abgezogen. Reicht die Ressource nicht, wird trotzdem gewürfelt und im Template ein Hinweis „Ressource reicht nicht“ angezeigt. **[Annahme]**
- Bei RP wählt man im goldenen Panel die Ressource; beim weißen Knopf werden RP-Kosten nicht abgezogen. **[Annahme]**

## 6. Aufbau des Bogens

Gesamtbreite laut Figma 1280 px. Der Bogen soll bis ca. 900 px Breite benutzbar bleiben (Blöcke brechen um). **[Annahme]**

### 6.1 Kopfbereich (immer sichtbar)

Links nach rechts, wie im Frame *Entwurf*:
- Logo „CvA“ + Titel „Chroniken von Arvenis“ (gold).
- Ressourcen als *aktuell / max*: **Stamina (ST)**, **Fokus (FO)**, **Lebenspunkte (LP)**, **Mana (MA)**, **Mystik (MY)**. Max-Werte manuell.
- **Verletzungen** (Zahl mit Hoch/Runter).
- Rüstungstabelle: **VW** (manuell, editierbar), Spalten Beine (Wurf 1), Arme (2-3), Torso (4-5), Kopf (6) mit SR je Zone; Zeilen Krit, Notiz.
- **Rast** (Zahl + Knopf), **Initiative** (berechnet).
- Rechts: Charaktername, Spezies, Beruf, Kultur, Kapitel, Erfahrungspunkte (*aktuell / gesamt*), **Aktionspunkte** (5 Kästchen), **Chronikpunkte** (12 Kästchen).

Darunter Tab-Leiste: **Fertigkeiten · Kampf · Ausrüstung · Gaben · Talente · Bio**.

### 6.2 Fertigkeiten

Vier Blöcke nebeneinander: Stärke, Geschick, Geist, Seele. Kopfzeile: Attributname + Attributwert (editierbar), Spalten FW, GW, Zahnrad.

| Stärke | Geschick | Geist | Seele |
|---|---|---|---|
| Athletik | Akrobatik | Arkanes Wissen | Charme |
| Einschüchtern | Fingerfertigkeit | Beschwörung | Gebet |
| Handwerk | Geschickwaffen | Chronik & Kultur | Intuition |
| Raufen & Ringen | Heimlichkeit | Länderkunde | Musik |
| Reiten & Fahren | Kochen & Brauen | Logik & Kodex | Ritus |
| Seefahrt & Fischen | Kunsthandwerk | Medizin | Tierführung |
| Wuchtwaffen | Reflexe | Naturkunde | Wahrnehmung |
| Wurfwaffen | Schusswaffen | Religion | Wildniserfahrung |
| Zähigkeit | Spiel & Spektakel | Zauberei | Willenskraft |

Jede Zeile: Name · drei Schalter-Icons **Sterbewert** (Totenkopf), **Ausbildung** (Hammer), **Prägung** (Buch) – aktiv = hervorgehoben · FW (Eingabe) · GW (berechnet) · weißer + goldener Würfel.
Zahnrad des Blocks blendet pro Zeile ein **Anmerkungsfeld** ein/aus (Notiz: „Fertigkeiten – Anmerkungsfeld“). **[Annahme]**

### 6.3 Kampf

Zeigt **nur Favoriten** aus anderen Tabs, plus eine eigene Liste *Standardzauber* und das Feld *Zustände*.
- **Zustände** (freies Textfeld, z. B. „vergiftet, liegend“) **[Entscheidung Nutzer]**, oben im Kampf-Tab über die volle Breite **[Annahme zur Position]**. Später voraussichtlich ersetzt/ergänzt durch eine Auswahlliste von Zuständen mit Effekten – das Feld wird deshalb als eigener, klar abgegrenzter Baustein angelegt.
- **Waffen** (Favoriten aus Ausrüstung): Name, AP, PA, GS, RW, GK, KX, Modifikatoren, W, Würfel.
- **Favoriten Gaben/Talente**: Name, Kosten, AP, GS, RW, Schadensart, W, Würfel; zweite Zeile Beschreibung + Typ (z. B. „Zauber“). Spalten je nach Typ.
- **Standardzauber** (eigene Liste dieses Tabs, mit „+“): Name, AP, GS, RW, Schadensart, Fertigkeit, W, Würfel. **[Annahme: Standardzauber werden nur hier gepflegt]**
- **Ausrüstung** (favorisierte Verbrauchsgegenstände): Name, Anzahl, aufklappbare Beschreibung.
- **Magische Gegenstände** (Favoriten): je nach Typ wie im Ausrüstungs-Tab.

Umsetzung: Favoriten werden per Sheetworker in Spiegel-Listen kopiert (mit Verweis auf die Quelle). Im Kampf-Tab sind sie nur lesbar, würfelbar und entfavorisierbar; geändert wird im Ursprungs-Tab, Änderungen werden automatisch nachgezogen. Würfe aus dem Kampf-Tab verwenden die Daten der Quelle.

### 6.4 Ausrüstung

- **Waffen** (Liste, „+“): Name, Favorit ★, AP, PA, GS, RW, GK, KX, Modifikatoren (Text), W, Würfel. Über das Zahnrad: **Fertigkeit** (Auswahl der 36 Fertigkeiten) und **Erprobt** (Checkbox).
- **Rüstung** (fest, 4 Zonen): je Zone Wurf (fest: Kopf 6, Torso 4-5, Arme 2-3, Beine 1), Name, SR, GK, Kategorie (Leicht/Mittel/Schwer), aufklappbar (▶) für Beschreibung. Darunter Krit, Notiz. Daraus speist sich die Kopf-Tabelle.
- **Magische Gegenstände** (Liste, „+“, Typ wählbar, siehe 7).
- **Verbrauchsgegenstände** (Liste): Name, Anzahl, Favorit ★, aufklappbare Beschreibung.
- **Anderes**: freies Textfeld.
- **Geld**: Ruki (Bronze), Dalsin (Silber), **Tolvar** (Gold) – Glossar-Schreibweise statt „Tovar“ aus Figma. Kein automatischer Umtausch.
- **Traglast** (berechnet) – im Figma noch ohne Platz; neben Geld. **[Annahme]**

### 6.5 Gaben

- **Verbilligte Gaben** (Text).
- **Sprachen**, **Schriften** (je Text).
- **Volksmerkmal** (Name, Favorit ★, Beschreibung).
- **Kulturmerkmal** (Name, Favorit ★, Buff, Fertigkeit/en, Beschreibung).
- **Gaben** (Liste, „+“, Typ wählbar: *Passiv* oder *Text*, siehe 7).

### 6.6 Talente

Unter-Tab-Leiste: fester Tab **Grundzauber**, danach je ein Tab pro Talentbaum, am Ende **„+“** für einen neuen Baum.

**Grundzauber** (Liste, Knopf „Grundzauber hinzufügen“, zweispaltige Karten): Name, Dauer, Talentbaum (Text), Fertigkeit, W, Würfel, Zahnrad, Beschreibung. Über das Zahnrad zusätzlich optional **Kosten** (Zahl + Ressource); kein GS. **[Annahme]**

**Talentbaum** (je Unter-Tab):
- Kopf: Name des Baums (= Tab-Titel), **Freigeschaltet** (Checkbox), **Leitfertigkeit** (Auswahl, zeigt „Leitfertigkeit: X FW: n“), Zahnrad (Name ändern, Baum löschen).
- **Feste Struktur** [Entscheidung Nutzer]: 5 Grade, einklappbar.

  | Grad | Talente | erlaubte Typen |
  |---|---|---|
  | 1 | 4 | Boni, Text, Zauber |
  | 2 | 4 | Boni, Text, Zauber |
  | 3 | 4 | nur Passiv |
  | 4 | 4 | Boni, Text, Zauber |
  | 5 | 2 | Boni, Text, Zauber |

- Jedes Talentfeld ist anfangs leer; man wählt den Typ und füllt es aus. Leere Felder werden kompakt dargestellt.
- Jedes Talent hat eine Checkbox **Erlernt** **[Entscheidung Nutzer]**. So kann man Bäume vorab komplett ausfüllen; nicht erlernte Talente werden ausgegraut und tauchen weder im Wurf-Panel noch als würfelbar auf. Favorisieren ist trotzdem möglich. **[Annahme]**
- Anzahl der Bäume: möglichst unbegrenzt (Bäume als Listeneinträge). Falls sich das mit Roll20 nicht sauber umsetzen lässt, ist eine feste Obergrenze von mindestens 10 Bäumen akzeptabel. **[Annahme]**

### 6.7 Bio

Nach Frame *BackstoryTab*:
- Links: **Heldenchronik**-Tabelle (Gerücht 0–69 · Geschichte 70–139 · Saga 140–209 · Legende 210–279 · Epos 280–349 · Mythos 350+), aktuelle Stufe hervorgehoben (siehe 5.2).
- Darunter: **Persönlichkeitsmerkmale** (zwei Textfelder, „X – Y“), **Geschlecht**, **Größe**, **Alter**, Textfeld **Aussehen**.
- Daneben: **Charakterbild** (Bild-URL-Feld; Anzeige, soweit Roll20 das im Bogen erlaubt, sonst Hinweis auf den Roll20-Avatar). **[Annahme]**
- Rechts: große Textfelder **Backstory** und **Notizen**.

## 7. Einträge mit Typ-Auswahl

Ein Auswahlfeld „Typ“ blendet die passenden Spalten ein. Alle haben Name, Favorit ★, Beschreibung (zweite Zeile, rechts der Typname).

**Talente**
| Typ | Felder | würfelbar |
|---|---|---|
| Boni | Kosten, Buff, AP, Fertigkeit/en | nein (wirkt im Panel als Modifikator) |
| Text | Kosten, AP, Fertigkeit | ja – Probe + Beschreibung im Chat |
| Zauber | Kosten, AP, GS, RW, Schadensart, Fertigkeit, W | ja |
| Passiv | Buff, Fertigkeit/en | nein (wirkt im Panel als Modifikator) |

**Gaben**: *Passiv* (Buff, Fertigkeit/en) · *Text* (nur Beschreibung, Knopf schickt sie in den Chat).

**Magische Gegenstände** (Kategorien laut Figma-Notiz):
| Typ | Felder | würfelbar |
|---|---|---|
| Talisman | Kosten (RP), AP, GS, RW, Schadensart, Fertigkeit, W | ja |
| Glyphe | Buff, Fertigkeit/en, Ladekosten, Ladezeitpunkt | nein (Modifikator, nur per Auswahl im Panel) |
| Artefakt | Kosten, AP, Verwendungen (Text, z. B. „1x pro Tag“, plus aktuell/max) | nein – Knopf „Benutzen“ zieht 1 Verwendung ab und schickt die Beschreibung in den Chat **[Annahme]** |
| Relikt | Buff, Fertigkeit/en | nein (Modifikator) |

**Buff-Struktur** (damit das Panel rechnen kann) **[Annahme]**: Art (*Würfel*, *Erfolg*, *Schaden*, *Sonstiges*) + Wert (Zahl, kann negativ sein). Angezeigt wird z. B. „+2 Würfel“, „+1 Schaden“. Bei *Sonstiges* nur Text, keine Rechnung.
**Fertigkeit/en**: **ohne Begrenzung** **[Entscheidung Nutzer]** – bei Gaben, Kulturmerkmal, Passiv-/Boni-Talenten, Glyphen und Relikten. Umsetzung **[Annahme]**: Über das Zahnrad des Eintrags öffnet sich ein Auswahlraster mit allen 36 Fertigkeiten als Checkboxen (gegliedert nach Stärke/Geschick/Geist/Seele, plus „alle“). In der Zeile wird die Auswahl als kommagetrennte Liste angezeigt (z. B. „Seefahrt & Fischen, Wuchtwaffen“). Ein Buff gilt für Proben auf jede angehakte Fertigkeit. (Freitext scheidet aus, weil das Panel zuverlässig vergleichen muss; verschachtelte Listen erlaubt Roll20 nicht.)
Würfelbare Einträge (Waffen, Zauber, Text-Talente, Talismane, Grundzauber) haben dagegen genau **eine** Fertigkeit, aus der W kommt.

## 8. Würfeln

### 8.1 Weißer Würfel – sofort

Würfelt genau W des Eintrags, **ohne jegliche Modifikatoren**, SG 1. Kosten des Eintrags werden nach 5.4 abgezogen. Buffs wirken nie automatisch – nur durch Auswahl im goldenen Panel **[Entscheidung Nutzer]**.

### 8.2 Goldener Würfel – Wurf-Panel im Bogen [Entscheidung Nutzer]

Ein Panel öffnet sich über dem Bogen (Overlay, per Attribut ein-/ausgeblendet) mit:
- Titel: Eintrag + Fertigkeit, Basiswürfel (W).
- Liste aller passenden Modifikatoren mit Checkbox und Buff-Anzeige, **nichts vorausgewählt** **[Entscheidung Nutzer]**. Aufgenommen werden Einträge, deren Fertigkeit zur Probe passt:
  - Talente vom Typ Boni/Passiv, die **erlernt** sind und in einem **freigeschalteten** Baum stehen (Freigeschaltet als Bedingung: **[Annahme]**),
  - Gaben vom Typ Passiv, Kulturmerkmal,
  - Glyphen und Relikte.
- Boni-Talente mit Kosten ziehen ihre Kosten nur ab, wenn sie angehakt sind.
- Freie Felder: zusätzliche Würfel (±), Bonus-Erfolge, Schadensbonus, **SG** (Standard 1).
- Bei RP-Kosten: Auswahl der Ressource.
- Knöpfe **Würfeln** und **Abbrechen**.

Das Panel zeigt live die resultierende Würfelanzahl.

### 8.3 Roll-Template (Chat)

Nach Figma (*Roll-Template-\**), im Bogen-Stil:
- Name des Eintrags, darunter Fertigkeit.
- Kasten mit Anzahl **Erfolge** (Gesamterfolge).
- Ergebnis-Kasten(s): *Kritischer Fehlschlag* / *Fehlschlag* / *Erfolg* / *Ausgezeichneter Erfolg* (bei Doppelfall beide).
- Optional: SG (wenn ≠ 1), Schaden (bei GS), angewendete Modifikatoren (kurz), Beschreibung (bei Text-Talenten/Gaben), Hinweis „Ressource reicht nicht“, abgezogene Kosten.
- Einzelne Würfel: Figma zeigt sie aufklappbar; im Roll20-Chat ist Aufklappen nicht möglich. Notiz: „nicht alle Würfel anzeigen“. → Die Würfel werden **nicht** als Reihe dargestellt, sondern per Hover-Tooltip auf der Erfolgszahl (Roll20-Inline-Roll). **[Annahme]**

## 9. Gestaltung

- Farben (Figma *Designdokument*): Primary `#071C2C` (Hintergrund Bogen), Secondary `#D69A18` (Gold: Titel, aktiver Tab, goldener Würfel, aktive Favoriten), Background `#E8E2D2`, Surface `#FDFAF1` (Text/Linien), Text-light `#BBBFC2` (Beschriftungen).
- Schrift **Inter** (Google Fonts, Regular/Bold; Größen laut Figma meist 12/16 px, Titel 40 px).
- Icons aus Figma (Iconify-Sätze): Totenkopf (fa6-solid:skull), Hammer (at-icons:hammer), Buch (bi:book-half), Würfel (bi:dice-6-fill, weiß/gold), Zahnrad (bi:gear-fill), Plus (akar-icons:plus), Pfeil (eva:arrow-down-fill), Stern leer/voll (codicon:star-empty, bxs:star). SVGs werden aus der Figma-Datei exportiert und eingebettet.
- Logo „CvA“ als Bild aus Figma exportiert.
- **Zugriff auf das Design**: Claude hat Lesezugriff auf die Figma-Datei (eingebauter Browser, Plugin-API). Zu Beginn der Umsetzung werden Icons/Logo als SVG/PNG nach `source/assets/` und alle Frames als PNG-Referenz nach `docs/design/` exportiert, damit jeder Umsetzende (auch Sub-Agents) gegen die Frames abgleichen kann.
- Tabellen mit 1-px-Linien in Surface-Farbe wie im Figma.

## 10. Barrierefreiheit

- Jedes Eingabefeld hat eine sichtbare oder `aria-label`/`title`-Beschriftung.
- Icon-Knöpfe (Würfel, Sterne, Schalter, Zahnräder) haben sprechende Beschriftungen („Athletik würfeln“, „Athletik mit Modifikatoren würfeln“, „Prägung Athletik“).
- Schalter-Icons sind echte Checkboxen (per Tastatur bedienbar), nur optisch als Icon.
- Ausreichender Kontrast (Surface auf Primary erfüllt das).

## 11. Projektstruktur [Annahme]

```
package.json            # @kurohyou/k-scaffold (gepinnt), vitest
k.config.mjs            # source: ./source, destination: ./build
source/
  cva.pug               # Einstieg
  cva.scss              # Einstieg
  pug/_*.pug            # Kopf, Tabs, Panel, Rolltemplate
  scss/_*.scss
  js/_*.js              # Sheetworker: Berechnungen, Würfeln, Favoriten, Rast
  translation.json, sheet.json, readme.md (Vorlagen)
  assets/               # exportierte SVGs/Logo
build/                  # Ergebnis für Roll20: cva.html, cva.css, translation.json, sheet.json
tests/                  # vitest: Würfelauswertung, Berechnungen
```
Die leeren Dateien `cva.html`, `cva.css`, `translation.json` im Repo-Wurzelverzeichnis werden durch `build/` ersetzt. `build/` wird eingecheckt, damit man ohne Node hochladen kann.

## 12. Test und Abnahme

- **Automatisch (vitest)**: Würfelauswertung (alle Regeln aus 5.1 inkl. Grenzfälle: 1 Würfel, ungerade Würfelzahl, 0 Würfel, Doppelfall, Bonus-Erfolge, Erprobt), GW/Initiative/Traglast, Rast-Deckelung, Kostenabzug.
- **Manuell im Roll20-Sandbox** (durch das Team, Pro-Konto): Checkliste je Tab – Felder speichern, Berechnungen, beide Würfelknöpfe, Panel, Favoriten erscheinen/verschwinden im Kampf-Tab, Talentbaum anlegen/löschen, Typ-Wechsel, Rast.
- Optisch: Abgleich gegen die Figma-Frames.

## 13. Dem Umsetzenden überlassen

- Konkrete Attributnamen (Konvention: deutsch, klein, ohne Umlaute, `_` als Trenner, z. B. `seefahrt_und_fischen_fw`).
- Technik der Favoriten-Spiegelung und der dynamischen Talentbaum-Tabs (innerhalb der Vorgaben aus 6.3/6.6).
- Aufteilung in Pug-/SCSS-/JS-Dateien, Einsatz von K-Scaffold-Mixins.
- Reihenfolge der Umsetzung (Vorschlag: Gerüst + Kopf → Fertigkeiten + Würfellogik + Template → Ausrüstung → Gaben → Talente → Kampf-Favoriten → Panel → Bio → Feinschliff).

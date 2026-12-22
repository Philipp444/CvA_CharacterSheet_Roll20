# Handoff: CvA Roll20-Charakterbogen

Stand: 2026-12-22 (NSC-Bogen und Initiative-Modifikator umgesetzt, Roll20-Prüfung offen) · Branch `claude-test` (gepusht; Repo öffentlich: Bilder werden von dort geladen) · 457 automatische Tests grün

Dieses Dokument ist der Einstieg für den nächsten Agenten. Es beschreibt Auftrag, Arbeitsweise, Projektstand, Stolperfallen und das Team-Feedback (Runde 2, umgesetzt) am Ende.

---

## 1. Auftrag und Arbeitsweise (verbindlich)

- **Nächste Aufgabe:** Das Team prüft den Abschnitt "NSC-Bogen" der Checkliste in Roll20 (inkl. Initiative-Modifikator beim Spieler; offen ist außerdem der Punkt "Würfelsymbole" unter "Roll-Template"); danach kommt neues Feedback (Runde 2 ist umgesetzt, Abschnitt 8 dient nur als Nachweis). Weiter offen sind außerdem "Overlay per Tastatur (21)" (Feedback-Runde 1, Task 5) und die verschobenen Screenreader-Tests.
- **Nutze das superpowers-Plugin** und arbeite mit **Subagents**:
  1. `superpowers:brainstorming` – Feedback verstehen, bei Unklarheiten **das Team fragen** (eine Frage nach der anderen bzw. gebündelt per Auswahlfragen), Annahmen ausdrücklich nennen.
  2. `superpowers:writing-plans` – Plan nach `docs/superpowers/plans/YYYY-MM-DD-feedback-runde-2.md`.
  3. `superpowers:subagent-driven-development` – je Task ein Implementierer-Subagent, danach ein Review-Subagent (Spec + Qualität), Fix-Runden, am Ende ein Gesamt-Review des Branches.
  4. `superpowers:verification-before-completion` vor jeder Erfolgsmeldung; `superpowers:finishing-a-development-branch` am Schluss.
- **TDD:** erst fehlschlagender Test, dann Umsetzung (`npm run build && npm test`).
- **Sprache:** Mit dem Team Deutsch. Commit-Nachrichten Deutsch.
- **Git:** auf `claude-test` arbeiten. Nicht pushen, nicht nach `main` mergen, ohne dass das Team es sagt.
- **Optik prüfen:** Subagents haben keinen Browser. Der Controller prüft Layout selbst in einer lokalen Vorschau (Abschnitt 5) und misst Elementpositionen per JavaScript.
- **Was nur in Roll20 prüfbar ist**, kommt in `docs/roll20-testcheckliste.md`; das Team testet und hakt ab.

---

## 2. Das Spiel und der Bogen in Kürze

*Chroniken von Arvenis* (CvA) ist ein w6-Pool-System:

- Würfelanzahl = **GW** (Gesamtwert) = **FW** (Fertigkeitswert) + Attribut.
- **6** = Erfolg; mit **Prägung**, **Ausbildung** oder **Sterbewert** der Fertigkeit zählt auch die **5**.
- **Trefferzone (Teamregel):** Der erste W6 eines Angriffs bestimmt die Trefferzone und zählt normal mit. Der Bogen hebt ihn im Chat nur hervor (rosa, bei Erfolg lila) und **wertet die Zone nicht aus** (nicht jeder Wurf braucht sie, Gegner haben andere Zonen).
- **Ausgezeichneter Erfolg:** ab 4 *gewürfelten* Erfolgen (im Panel pro Wurf einstellbar, Standard 4); bei Waffen nur, wenn **Erprobt**.
- **Kritischer Fehlschlag:** mindestens die Hälfte der Würfel zeigt eine 1. Treffen beide zu, werden beide Ergebnisse angezeigt.
- **SG** = benötigte Erfolge (Standard 1). Positive Bonus-Erfolge zählen nur bei Gelingen, negative immer (Minimum 0).
- **Initiative** = GW Reflexe + GW Wahrnehmung + Modifikator (`initiative_mod`, Standard 0; das Feld liegt hinter einem Zahnrad im Initiative-Kasten). **Traglast** = GW Athletik + GW Zähigkeit + 4.
- Begriffe (GS = Grundschaden, VW, RP, AP, CP …): Glossar-Zusammenfassung in der Spec, Abschnitt 5.

**Bogen:** Kopfbereich (Ressourcen ST/FO/LP/MA/MY, Verletzungen, Rüstungstabelle, Rast, Initiative, Bio-Daten, AP/CP mit einstellbarem Maximum) + Tabs **Fertigkeiten, Kampf, Ausrüstung, Gaben, Talente, Bio**.

- **Weißer Würfel:** würfelt direkt (Custom Roll Parsing).
- **Goldener Würfel:** öffnet ein Panel (Overlay im Bogen) mit passenden Modifikatoren (Talente, Gaben, Glyphen, Relikte, Parade), Zusatzwürfeln, Bonus-Erfolgen, Schadensbonus, SG, „Ausgezeichnet ab“ und RP-Ressource.
- **Kampf-Tab:** zeigt nur Favoriten (★) anderer Tabs als automatisch synchronisierte Spiegelzeilen, dazu Zustände und Standardzauber.
- **Talente:** frei hinzufügbare Talentbäume als Unter-Tabs, je 5 Grade mit fester Slotzahl (4/4/4/4/2, Grad 3 nur Passiv).
- **Ressourcenkosten** (ST/FO/MA/MY) werden automatisch abgezogen, RP nur über das Panel.

**NSC-Modus** (Spec `2026-12-23-nsc-bogen-design.md`): Derselbe Bogen hat im Kopf bei AP/CP den Schalter **Spieler / NSC** (Standard Spieler, auch für nie gesetztes `bogen_typ`). Umschalten blendet nur um, die Daten beider Modi bleiben.

- **Kopf:** Name, LP, AP, VW (eigener Kasten, dasselbe Attribut `vw`), Initiative als freies Textfeld (Standard "4", höchstens 10 Zeichen, z. B. "12, 34, 56"), Größe, Art, Stufe (Standard 1) und der Haken "Würfe an die Spielleitung flüstern" (Standard aus). Ausgeblendet: ST/FO/MA/MY, Verletzungen, Rüstungstabelle, Rast, CP, Kapitel, EP, Spezies/Beruf/Kultur, die sechs Spieler-Tabs.
- **Tab Aktionen:** links Stufe-Wurf, Merkmale (Name, Würfel), Andere-Merkmale (Name, Beschreibung, kein Wurf; Attribut `text` in `repeating_nsctexte`); rechts Angriffe (Karten: Name, AP, GS, RW, Schadensart, Würfel, Beschreibung) und Trefferzonen (Anzahl 1–6, Standard 4; Wurf, Zone, SR, Krit-Effekt; Zeilen 1–4 vorbelegt mit Beine 1, Arme 2-3, Torso 4-5, Kopf 6); darunter Zustände (dasselbe Feld wie im Kampf-Tab).
- **Tab Beschreibung:** ein Textfeld.
- **Startwerte** (nur Startwerte, keine laufende Berechnung): Merkmal Stufe + 3, Angriff Stufe + 3, bei Stufe 1 aber 5. Spätere Stufenänderungen ändern gesetzte Würfelzahlen nicht. Stufe leer/0/negativ gilt als 1.
- **Würfeln:** gleicher Ablauf inkl. Trefferzonen-Würfel; die 5 zählt nie; Angriffe gelten als erprobt und zeigen mit GS den Schaden-Kasten; das Panel bietet nur die freien Felder, keine Boni aus Talenten, Gaben, Kulturmerkmal oder Gegenständen.

---

## 3. Wo was im Repo liegt

| Pfad | Inhalt |
|---|---|
| `docs/superpowers/specs/2026-11-20-cva-charakterbogen-design.md` | Ursprüngliche Spec (Regeln, Aufbau aller Tabs, Barrierefreiheit). Bindende Grundlage. |
| `docs/superpowers/plans/2026-11-20-cva-charakterbogen.md` | Erster Umsetzungsplan (14 Tasks), Global Constraints, Bezeichner-Konventionen. |
| `docs/superpowers/plans/2026-11-22-feedback-runde-1.md` | Feedback-Runde 1: Team-Entscheidungen und Annahmen. |
| `docs/superpowers/specs/2026-12-23-nsc-bogen-design.md`, `docs/superpowers/plans/2026-12-23-nsc-bogen.md` | NSC-Bogen: Design (Team-Anforderungen) und Umsetzungsplan. |
| `docs/roll20-testcheckliste.md` | Manuelle Roll20-Checkliste, vom Team ausgefüllt (Stand Runde 2), inkl. „Bewusste Abweichungen vom Figma“. |
| `Planung/Feedback_Claude1.txt` | Rohes Feedback Runde 1. `Planung/NotizenBesprechung.txt`: frühe Besprechungsnotizen. |
| `docs/design/*.png` | Alle Figma-Frames als PNG (Entwurf, Tabs, Roll-Templates, Designdokument). |
| `README.md` | Entwickler-Anleitung (Node, `npm ci`, Build, Tests), Upload zu Roll20. |
| `source/cva.pug`, `source/cva.scss` | Einstiegsdateien (K-Scaffold). |
| `source/pug/_*.pug` | Partials je Bereich: `_kopf`, `_fertigkeiten`, `_kampf`, `_zustaende`, `_ausruestung`, `_gaben`, `_talente`, `_bio`, `_nsc` (Tabs des NSC-Modus), `_panel`, `_picker`, `_rolltemplate`, `_mixins` (eigene Mixins: Würfelknöpfe, Favoritstern, Buff-/Kostenfelder, Fertigkeitsauswahl …). |
| `source/scss/_*.scss` | Styles je Bereich; `_basis` (Grundstil, Checkbox-Variablen, Roll20-`editmode`-Regel), `_felder` (Textfeld-Unterlinie), `_ikonen` (Icons als Hintergrundbilder aus `build/images/`), `_nsc` (Umschalten Spieler/NSC und Layout des NSC-Tabs), `_rolltemplate` (Chat). |
| `source/js/regeln.cjs`, `daten.cjs` | **Reine, getestete Regel- und Datenfunktionen** (Würfelauswertung, Kosten, Favoriten-Soll, Modifikator-Kandidaten, Template-Bau …). Laufen im Sheetworker als Globals und in Node für Tests. |
| `source/js/_*.js` | Sheetworker: `_berechnungen` (GW/W/Initiative/Traglast/Kapitel, Opener), `_wuerfeln` (Wurfablauf), `_panel`, `_picker`, `_favoriten` (Spiegel-Sync), `_talente`, `_rast`, `_nsc` (Startwerte, Flüster-Präfix). |
| `source/assets/` | SVG-Icons und Logo (aus Figma exportiert), Quelle für `build/images/` (`scripts/bilder.mjs`). |
| `k.config.mjs` | K-Scaffold-Build: Pug-Locals (`daten`), Sass-Importer für die Bildadressen (`cva-ikonen`, `cva-bilder`) aus `scripts/bilder.mjs`. |
| `scripts/sheet-json-bereinigen.mjs` | Postbuild: entfernt `preview` aus `build/sheet.json`. |
| `build/` | **Eingecheckter Build** (`cva.html`, `cva.css`, `translation.json`, `sheet.json`) – das, was in Roll20 hochgeladen wird. |
| `tests/build.test.mjs` | JSDOM-Tests auf `build/cva.html` + CSS (Helfer `roll20Dom` mit echtem CSS, `chatDom` für das Roll-Template). |
| `tests/regeln.test.mjs` | Unit-Tests der reinen Regeln. |
| `tests/sheetworker.test.mjs` | Führt das gebaute Sheetworker-Script in einer Node-`vm` mit nachgebauten Roll20-Globals aus (`getAttrs` liefert HTML-Standardwerte, realistische Events, Messung der Aufruftiefe). |

---

## 4. Technik und Stolperfallen (aus zwei Runden gelernt)

**K-Scaffold / Roll20-Sheetworker**

- **R8:** Sheetworker nutzen den K-Scaffold-`attributes`-Proxy, den `triggeredFuncs` bekommen (`{trigger, attributes, sections, casc}`). Alles vor `await startRoll(...)` synchron; schreiben mit `attributes[x] = v; attributes.set()`. **Kein** `getAttrsAsync`/`setAttrsAsync` (gibt es nicht).
- **R9:** Zeilenlisten **nie** aus K-Scaffolds `sections` lesen (verliert Roll20-Row-IDs mit Großbuchstaben, die nicht in `_reporder` stehen). Zeilen aus Attributnamen ableiten, Vergleiche ohne Groß-/Kleinschreibung.
- **R11:** Repeating-Section-Namen ohne weitere Unterstriche (`repeating_favwaffen`, nicht `repeating_fav_waffen`).
- **R14:** Kein `affects` von einem Feld auf Felder **aller Zeilen** ganzer Sections, wenn viele solcher Felder gemeinsam feuern. K-Scaffold arbeitet die Warteschlange **rekursiv** ab, was zum Stack-Überlauf führt (das war der GW-Bug). Stattdessen `triggeredFuncs` mit direkter Berechnung. Testhelfer `b.log.tiefe` misst die Aufruftiefe.
- **Nie `title` in die Options von `+input/+number/+text/+checkbox`**: K-Scaffold macht daraus den Cascade-Namen, und Trigger brechen still. `title`/`aria-label` als Pug-Attribute: `+number({name:'x'})(title='…' aria-label='…')`.
- **Action-Namen:** K-Scaffold macht aus `_` ein `-` (`act_fertigkeit-raufen-ringen-wuerfeln`). Zuordnung Knopf → Quelle über `regeln.quelleAusKnopf`.
- **Kein `each` + `+option`** (Block rendert verspätet, alle Optionen gleich) → Mixin `+fertigkeitOptionen` bzw. `for (const …)`.
- **Proxy-Lesen:** Ein leeres Zahlenfeld liefert den HTML-Standardwert, nicht 0.
- **Proxy-Zuweisung** reiht die `affects` des Ziels ein, aber **nicht** dessen `triggeredFuncs`/`calculation`. `triggeredFuncs` laufen **vor** der eigenen `calculation`.
- **Checkbox-Grundstil von K-Scaffold** nutzt CSS-Variablen (`--checkedBackColor` …), die jetzt in `_basis.scss` definiert sind. `--checkboxWidth/Height` bewusst **nicht** definieren, sonst bekommen die unsichtbaren Overlay-Checkboxen über Icons eine falsche Größe.
- **Roll20 „Modify“-Modus:** `.repcontainer.editmode` – Regel in `_basis.scss` sorgt dafür, dass keine eigenen Elemente den Löschknopf verdecken.

**NSC-Modus**

- **Umschalten nur per CSS:** Der versteckte Spiegel `.bogen-typ-wert` (Attribut `bogen_typ`) steht als erstes Kind in `div.cva`; `.spieler-nur` / `.nsc-nur` werden per Geschwister-Selektor ausgeblendet (`scss/_nsc.scss`). Kein Sheetworker reagiert auf den Schalter. Nur der Wert `nsc` schaltet um. `vw` und `zustaende` kommen bewusst doppelt im Markup vor.
- **`wuerfelFest` in den WurfDaten:** NSC-Würfe (Stufe `nsc:stufe`, Merkmal, Angriff) tragen ihre Würfelzahl selbst. Ohne dieses Kennzeichen liefern Wurfablauf und Panel-Vorschau ohne Fertigkeit 0 Würfel; das Panel merkt es sich in `panel_wuerfel_fest`.
- **Startwert-Trigger:** Roll20 meldet das Anlegen einer Zeile nicht. `nscStartwert` (`js/_nsc.js`, `triggeredFuncs` an allen Feldern der Merkmal- und Angriffszeilen außer `wuerfel`) setzt den Startwert beim ersten geänderten Feld, solange `wuerfel` leer ist; wird vorher gewürfelt, gilt der Startwert der aktuellen Stufe (`regeln.nscWuerfel`). Eine eingetragene 0 bleibt 0 Würfel. Die `wuerfel`-Felder haben `value:''`, sonst wäre leer nicht von 0 zu unterscheiden.
- **Flüster-Präfix:** `regeln.chatPraefix` liefert `/w gm ` nur im NSC-Modus mit Haken. Es steht vor jedem `startRoll` des Bogens (auch Hinweise wie "Nicht würfelbar"); neue `startRoll`-Aufrufe müssen es ebenfalls voranstellen. Im Spieler-Modus wirkt der Haken nicht.

**Bilder und CSS**

- **Keine `data:`-URIs, nirgends.** In `<img src>` filtert Roll20 sie heraus. Im CSS funktionieren sie zwar im Bogen, aber Roll20 verwirft dann das **gesamte Roll-Template-CSS** (Runde 2, im Sandbox-Test eingegrenzt; per Test abgesichert). Inline-`<svg>` entfernt Roll20 aus dem HTML.
- Icons und Logo liegen als Dateien in `build/images/` (erzeugt von `scripts/bilder.mjs` im `postbuild`, je Icon `<name>-hell.svg` und `<name>-gold.svg`) und werden per https von `BILD_BASIS` (in `scripts/bilder.mjs`) geladen, derzeit `raw.githubusercontent.com/…/claude-test/build/images/`. Nach dem Merge bzw. Umzug ins Roll20-Repo nur `BILD_BASIS` ändern und neu bauen. Neue oder geänderte Icons erscheinen in Roll20 erst nach dem Push.
- Icons sind `span.ikon.ikon-<name>` mit Hintergrundbild (Adresse direkt in `background-image`, keine CSS-Variablen). Wird ein Icon per `color` gold, muss seine Stelle in `$gold-stellen` in `_ikonen.scss` (Test „jedes Icon nutzt die Datei seiner Textfarbe“).
- Layout ist **containergetrieben** (`auto-fit`-Grids, `flex-wrap`), keine Viewport-`@media` für Tab-Layouts. Der Roll20-Dialog ist oft schmaler als das Fenster.

**Roll-Template (Chat)**

- Custom Roll Parsing: Template-String über `regeln.wurfTemplate`, `startRoll`, Auswertung mit `regeln.auswerten`, `finishRoll(rollId, computed)`.
- Das Template **muss** berechnete Werte als `{{computed::feld}}` lesen, auch in Helfern: `rollGreater({values:'computed::erfolg 0'})`.
- **R16:** Template-Klassen stehen ohne `sheet-` im Markup. Das CSS deckt `cva-X` **und** `sheet-cva-X` ab (Mixin `regel` in `_rolltemplate.scss`), weil unklar ist, ob Roll20 bei Templates präfixt.
- **Würfel in Wurfreihenfolge (Platz-Technik):** Jeder Würfel hat einen Platz im Template: berechnetes Textfeld `w<i>` (Zeichen ⚀–⚅) und Zahlenfeld `k<i>` (0 normal, 1 Erfolg, 2 Eins bei kritischem Fehlschlag), beide per `finishRoll` gesetzt. Es gibt genau 30 Plätze (`regeln.WUERFEL_PLAETZE`, `regeln.wuerfelPlaetze`, befüllt in `_wuerfeln.js`, Pug-Schleife in `_rolltemplate.pug`, CSS in `_rolltemplate.scss`); Würfel 31 und folgende stehen als weißer Text in `w_rest`. Grund: Roll20 kann nur einen ganzen berechneten Wert einfärben, nicht einzelne Zeichen darin; darum ein Feld je Würfel. Der erste Würfel (Trefferzone, Klasse `--zone`) ist ein Umriss-Zeichen ohne Fläche in Rosa (`#FF8AC8`), bei Erfolg Lila (`#A77BFF`); auch als 1 im kritischen Fehlschlag bleibt er rosa (Team, Dezember: die Farbfläche gefiel nicht). Die anderen sind Umrisse: Erfolg gold, Einsen nur bei kritischem Fehlschlag rot, sonst weiß. Jeder Würfel ist `inline-block`, damit die Reihe umbricht. Bei fehlgeschlagener Auswertung sind die Felder mit `LEER_ZEICHEN` und `k<i> = 3` vorbelegt: 3 trifft keinen der drei Zweige (0/1/2), ein nicht ausgewerteter Platz zeigt also nichts (und Roll20 nicht „0“).
- Keine Zeichenfolge „eval“ und keine `/** … **/`-Kommentare in `cva.css` (Roll20 verwirft sonst Template-CSS) – per Test abgesichert.

**Weitere getroffene Entscheidungen**

- **R7:** Ergebnis-Kästen: Krit-Fehlschlag, Ausgezeichnet, Fehlschlag (nur ohne Krit), Erfolg (nur ohne Ausgezeichnet) – Doppelfälle zeigen zwei Kästen.
- **R12/R13:** siehe Spiel-Abschnitt; Ausgezeichnet unabhängig von SG.
- **R17:** Bei offenem Panel/Picker werden im Bogen nur Bedienelemente per `visibility:hidden` versteckt (damit Tab im Overlay landet).
- Startwerte: ST/FO/MA/MY 5/5, LP 15/15, FW 1, **Attribute 1**, EP 25/25 (GW 2, Initiative 4, Traglast 8). Sie gelten auch für nie gespeicherte Felder bestehender Charaktere; vom Team akzeptiert, da es nur Testcharaktere gibt.

---

## 5. Entwicklungs-Workflow

- **Voraussetzungen:** Node 22.22+ (oder 24.15+). Unter Windows liegt Node evtl. nicht im PATH der Shell: `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Befehle:** `npm ci`, `npm run build` (danach läuft automatisch `postbuild`), `npm test`. `build/` immer mit committen.
- **Lokale Vorschau** (nicht im Repo, bei Bedarf neu anlegen): Eine HTML-Hülle braucht die Roll20-Wrapper-Klassen, sonst greift kein Bogen-CSS:
  ```html
  <link rel="stylesheet" href="/build/cva.css">
  <div class="ui-dialog"><div class="tab-content"><div class="charsheet">…Inhalt von build/cva.html…</div></div></div>
  ```
  - `<script type="text/worker">` dabei in `text/plain` umbenennen.
  - Über einen kleinen lokalen Static-Server ausliefern und im eingebauten Browser öffnen.
  - Repeating-Zeilen sind im statischen HTML nur Vorlagen (`fieldset`): zum Ansehen per JS den Inhalt in ein `div.repcontainer > div.repitem` klonen.
  - Breiten testen, indem man `.charsheet` per JS auf 900/1280/1700 px setzt und Elementpositionen misst.
- **Figma:** Datei `CVA_Main` (Link beim Team erfragen). Im eingebauten Browser nach Login ist die Plugin-API `figma` in der Konsole nutzbar (`figma.getNodeByIdAsync`, `exportAsync`). Alle Frames liegen aber schon in `docs/design/`.

---

## 6. Aktueller Stand

- **Erstumsetzung** (14 Tasks), **Feedback-Runde 1** (21 Punkte) und eine Korrektur (Attribut-Startwert 1) sind fertig, jeweils mit Task- und Gesamt-Reviews. Siehe `git log` (69 Commits seit `main`).
- **In Roll20 bestätigt** (Team-Checkliste): u. a. Würfelauswertung, 5er-Regel, Ergebnisstufen, Rast, Talentbäume und Unter-Tabs, Favoriten-Sync, Panel-Modifikatoren, Kosten, Picker, Icons, Inter-Schrift.
- **Feedback-Runde 2** (Plan: `docs/superpowers/plans/2026-11-24-feedback-runde-2.md`) ist umgesetzt: Chat-Template-Ursache behoben, Fokusrahmen sichtbar, Zahnrad nach dem goldenen Würfel, Panel/Picker nach `.cva-haupt`, Namensfeld 40 px, Kapitel mit gestrichelter Linie, Doku (Legacy, Screenreader später, Pop-out).
- **Feedback-Runde 3** (Plan: `docs/superpowers/plans/2026-11-28-feedback-runde-3.md`) ist umgesetzt: Rast-Knopf mittig (border-box), Rüstungs-Pfeil per Tab nach "Kategorie", Standardzauber-Kopf ohne Zahnrad, Waffen-Spalte "Merkmale" (Attribut `modifikatoren` unverändert), Erprobt standardmäßig an, Chat mit Schaden-Kasten neben dem Erfolge-Kasten. Team-Entscheidungen: Pop-out ist Sandbox-Grenze, Fokusrückkehr zum Ausgangswürfel bleibt, Talent-Boni im Panel nur aus freigeschalteten Bäumen.
- **Offen bzw. noch vom Team zu bestätigen:** Fokusrahmen und Tab-Reihenfolge, Panel per Tastatur, Abstände, Entity-Escaping im Chat. Screenreader-Prüfungen sind verschoben („SPÄTER“ in der Checkliste). Legacy ist erledigt (`"legacy": false`).
- **Belegt (aus einer Chat-Nachricht des Teams):** Roll20 präfixt Template-Klassen mit `sheet-` (`sheet-cva-roll`) und ergänzt `sheet-rolltemplate-darkmode` neben `sheet-rolltemplate-cva`; `finishRoll`-Textwerte (Würfelsymbole ⚀–⚅) kommen an.
- **Unbestätigte Roll20-Annahme (Zahnrad-Optionen):** Die Zahnrad-Optionen von Waffen, Standardzaubern und Grundzaubern hängen davon ab, dass Roll20 den Checkbox-Wert in den versteckten Spiegel `attr_optionen` derselben Zeile übernimmt (gleiche Technik wie AP/CP).
- **Bekannte Folge (Fokus nach Panel/Picker):** Nach dem Schließen von Panel oder Picker verlässt Tab den Bogen; Shift+Tab führt auf den letzten goldenen Würfel des aktiven Tabs zurück. Bewusst, weil Panel/Picker am Bogenende stehen (kein Fokus per Sheetworker, kein `tabindex`).
- **Unbestätigte Roll20-Annahme:** ob versteckte Inputs ihr `value`-Attribut aktualisieren (Typ-Umschaltung und AP/CP-Kästchen funktionieren laut Team; das spricht dafür).

---

## 7. Hinweise zu bekannten Ursachen (für das Feedback unten)

- **Chat-Template (Feedback 5): Ursache gefunden.** Laut Roll20-Wiki (Roll Templates, Restrictions) entfernt schon ein einziges hohes Unicode-Zeichen im Sheet-CSS das gesamte Template-Styling (ebenso `**`, `@charset`, `overscroll-behavior`); das betraf den Haken `✓` (behoben). Die eigentliche Ursache fand erst ein Sandbox-Test mit CSS-Varianten: **jede `data:`-URI im CSS** (Icon-Masken, Logo) lässt Roll20 nur den `@import` in den Chat übernehmen und alle Template-Regeln verwerfen. Behoben: Icons und Logo als Dateien von GitHub (siehe Abschnitt 4). Diagnose-Weg für später: im Chat-Fenster `[...document.querySelectorAll('style')].some(s => s.textContent.includes('rolltemplate-cva'))`. Noch vom Team in Roll20 zu bestätigen.
- **Tab zum Panel (Feedback 6): behoben** (Panel/Picker nach `.cva-haupt`). Ursache: In Runde 1 wurden Panel und Picker im DOM **vor** `.cva-haupt` verschoben. Wird der fokussierte goldene Würfel unsichtbar (R17), springt der nächste Tab zum nächsten fokussierbaren Element **nach** ihm in der DOM-Reihenfolge, findet keins und landet im Browser. Die Overlays stehen jetzt am Ende. Unsichtbare Fokusrahmen: Icons waren damals CSS-Masken und schnitten Outlines ab; Overlay-Kästchen sind jetzt durchsichtig statt `opacity: 0` (Mixin `durchsichtiger-schalter`).
- **Legacy Sanitization (Feedback 4): erledigt.** Das Team nutzt den **Sheet Sandbox / sheet.json-Editor**. Dort steuert `"legacy": false` in `sheet.json` die Bereinigung, das ist gesetzt; README und Checkliste sind korrigiert.

---

## 8. Team-Feedback (Runde 2) – umgesetzt, vom Team in Runde 3 bestätigt

Umsetzung: `docs/superpowers/plans/2026-11-24-feedback-runde-2.md`.

> Wir sind die Checkliste durchgegangen und haben uns den Bogen im Detail angesehen. Die Checkliste ist aktualisiert und hier ist unser Feedback:
>
> 1. Still can't Pop-out the sheet into a seperate window from roll20
>
> 2. Stern, Modify, Add und Pfeil bei Fertigkeiten zeigen keinen Fokusramen mit dem Tabulator, Das Zahnrad für einstellungen sollte nicht das erste ziel des tabulators in der Tabelle sein sondern nach dem goldenen Würfel kommen
>
> 3. Namens-Textfeld ist kleiner in der Höhe als die restlichen Felder
>
> 4. Legacy sanitization: ich finde die einstellungen die du beschrieben hast nicht, habe aber im sheet.json editor >"legacy:" false< stehen.
>
> 5. Im chat ist immernoch kein Template zu sehen. - https://wiki.roll20.net/Building_Character_Sheets/Roll_Templates
>
> 6. Per tab auf goldenen Würfel lande ich nicht im modifikator pop-up sondern im Browser header
>
> 7. Screenreader tests werden erst später wieder gemacht, der blinde hat gerade keine zeit
>
> 8. Kapitel Feld sollte eine Unterlinie haben um das design an die Textfelder drumherum anzupassen es aber immer noch zu unterscheiden

**Anmerkungen für die Umsetzung**

- **Punkt 1 (Pop-out):** Ursache unbekannt. Klären, wie das Team es versucht (Roll20-Pop-out-Symbol am Charakterdialog?). Prüfen, ob das Pop-out bei anderen Bögen im selben Spiel geht und ob der Browser Pop-ups blockiert. Prüfen, ob der Bogen selbst etwas tut, das im Pop-out-Fenster scheitert (z. B. feste Breiten, `@import`, Sheetworker-Fehler beim Öffnen in der Konsole).
- **Punkt 2:**
  - Fokusrahmen fehlen für den Favoritstern, die Roll20-Knöpfe „Add“ und „Modify“ (`.repcontrol_add`/`.repcontrol_edit`) und den Notiz-Pfeil bei Fertigkeiten.
  - Tab-Reihenfolge: Das Zahnrad je Tabelle/Zeile soll **nach** dem goldenen Würfel kommen. Dafür die DOM-Reihenfolge ändern; `tabindex` ist nur Notlösung, falls Roll20 ihn zulässt.
- **Punkt 3:** Charaktername-Feld im Kopf an die Höhe der anderen Felder angleichen.
- **Punkt 7:** Screenreader-Punkte in der Checkliste als „später“ markieren, nicht entfernen.
- **Punkt 8:** Das schreibgeschützte Kapitel-Feld bekommt eine Unterlinie, die sich von editierbaren Feldern unterscheidet (z. B. gestrichelt oder in Text-light-Farbe). Checkliste anpassen; dort steht bisher „schreibgeschützt ohne Unterlinie“.

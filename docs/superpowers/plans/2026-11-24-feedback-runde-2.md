# Feedback-Runde 2 – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die acht Punkte der Team-Prüfung (HANDOFF Abschnitt 8) beheben: Chat-Template-Design, Fokusrahmen, Tab-Reihenfolge, Overlay per Tastatur, Namensfeld, Kapitel-Unterlinie, Doku.

**Architecture:** Reine Pug/SCSS-Änderungen am K-Scaffold-Bogen plus Doku. Keine Sheetworker-Logik ändert sich. Jede Änderung wird per JSDOM-Test auf `build/cva.html` + `build/cva.css` abgesichert; was nur in Roll20 prüfbar ist, kommt in `docs/roll20-testcheckliste.md`.

**Tech Stack:** K-Scaffold (Pug, Sass), Vitest + JSDOM, Node 22.22+.

**Spec:** `docs/superpowers/specs/2026-11-24-feedback-runde-2-design.md` (Kurzdesign, freigegeben). Hintergrund: `docs/HANDOFF.md` (Abschnitte 4, 7, 8).

## Global Constraints

- Build und Tests: `export PATH="$PATH:/c/Program Files/nodejs"; npm run build && npm test`. `build/` immer mitcommitten.
- Commit-Nachrichten Deutsch, enden mit `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Branch `claude-test`, nicht pushen.
- `build/cva.css` enthält **nur ASCII**, kein `**`, kein `@charset`, kein `overscroll-behavior`, nirgends die Zeichenfolge `eval` (Roll20 verwirft sonst das Template-CSS). Kommentare in SCSS nur als `//` (landen nicht im CSS), keine `/* */`-Kommentare.
- Kein `tabindex`. Kein `:has()`.
- Nie `title` in die Options von `+input/+number/+text/+checkbox/+hidden`; `title`/`aria-label` als Pug-Attribute.
- Layout containergetrieben, keine neue Viewport-`@media`.
- Repeating-Section-Namen ohne weitere Unterstriche.
- Farben: `--cva-secondary` (#D69A18) für Fokusrahmen, `--cva-text-light` (#BBBFC2) für die Kapitel-Linie.

## Review Focus

1. **Neue Zeile ohne gespeicherten Wert:** Der versteckte Zahnrad-Spiegel (Task 4) hat Standardwert `0`, Optionen sind zu. Test in Task 4.
2. **Angehakte unsichtbare Schalter:** Ein angehakter Icon-Schalter (Stern, Zahnrad, Pfeil) darf kein goldenes Kästchen oder Häkchen zeigen, nur das Icon wechselt. Test in Task 3.
3. **Modify-Modus:** Verschobene Zahnrad-Checkboxen dürfen den Löschknopf nicht überdecken (bestehender Test „Roll20-Modify-Modus“ bleibt grün).
4. **Picker aus der Gaben-Zeile:** Tab vom Zahnrad „Fertigkeiten auswählen“ führt in den Picker, genau wie beim Panel. Test in Task 5.
5. **Schmale Bögen (900 px):** Grundzauber-Karte mit getauschter Zahnrad/Würfel-Reihenfolge bricht sauber um. Controller prüft in der Vorschau.

---

### Task 1: Template-CSS nur ASCII (Häkchen ohne Sonderzeichen)

**Files:**
- Modify: `source/scss/_basis.scss:15` (`--checkContent: '✓'`)
- Test: `tests/build.test.mjs:363` (Test „CSS enthält nichts, wofür Roll20 das Template-CSS verwirft“), `tests/build.test.mjs:1174` (Checkbox-Variablen)
- Modify: `docs/roll20-testcheckliste.md` (Abschnitt „Roll-Template (Chat)“)

**Interfaces:**
- Produces: sichtbare angehakte Checkboxen zeigen weiter einen dunklen Haken auf Gold, gezeichnet ohne Textzeichen.

- [ ] **Step 1: Test erweitern** – im bestehenden Test (Zeile 363) zusätzlich, mit Zeilennummer in der Fehlermeldung:
  ```js
  const zeile = css.split('\n').findIndex((z) => /[^\x00-\x7F]/.test(z));
  expect(zeile, `Nicht-ASCII in cva.css Zeile ${zeile + 1}`).toBe(-1);
  expect(css).not.toMatch(/\*\*/);
  expect(css).not.toMatch(/@charset/i);
  expect(css).not.toMatch(/overscroll-behavior/i);
  expect(css).not.toMatch(/\\2713|\\27[0-9a-f]{2}/i); // auch kein Escape eines hohen Zeichens
  ```
  Testname anpassen: „… (eval, Sternchen, Nicht-ASCII, @charset, overscroll-behavior)“.
- [ ] **Step 2:** `npm run build && npm test` → FAIL (Nicht-ASCII Zeile ~1085).
- [ ] **Step 3: Umsetzen** – `--checkContent: ''` setzen und den Haken in `_basis.scss` per CSS zeichnen: Regel `input[type='checkbox']:not(.collapse):not(.fill-left__radio):checked:before` (dieselbe, die schon `place-self: center` setzt) bekommt einen gedrehten Rahmen-Haken (`content: ''`, Breite ca. 4 px, Höhe ca. 8 px, `border: solid var(--cva-primary)`, `border-width: 0 2px 2px 0`, `transform: rotate(45deg)`). Der Test Zeile 1174 prüft `--checkContent` auf einen Wert: dort `--checkContent` aus der Liste nehmen und stattdessen prüfen, dass `--checkContent: ''` gesetzt ist.
- [ ] **Step 4:** `npm run build && npm test` → PASS.
- [ ] **Step 5: Checkliste** – In „Roll-Template (Chat)“ beim Punkt „Design kommt an“ die Ursache nennen (Häkchen `✓` im CSS, Roll20 verwirft dann das Template-Styling laut Wiki „Roll Templates → Restrictions“) und „ERNEUT PRÜFEN“ lassen. Neuer Punkt im Abschnitt „Allgemein“: AP/CP-Kästchen zeigen beim Anhaken weiterhin einen dunklen Haken auf Gold.
- [ ] **Step 6: Commit** – `Template-CSS ohne Nicht-ASCII: Haken per CSS gezeichnet (Feedback 5)`

---

### Task 2: Kopf – Charaktername groß, Kapitel mit gestrichelter Linie

**Files:**
- Modify: `source/scss/_kopf.scss:224-232` (`.kopf-name input`), Kapitel-Regel in `_kopf.scss` (Bereich `.kopf-zeile`/`input[readonly]`, ca. Zeile 245-260) oder `source/scss/_felder.scss`
- Test: `tests/build.test.mjs:1213` („editierbare Felder haben Unterlinie, schreibgeschützte nicht“), neuer Test im selben `describe`
- Modify: `docs/roll20-testcheckliste.md:89` (Kapitel ohne Unterlinie)

**Interfaces:** keine.

- [ ] **Step 1: Tests schreiben**
  - Neuer Test `Charaktername groß und linksbündig (Feedback-Runde 2, Punkt 3)`: `getComputedStyle(document.querySelector('.kopf-name input'))` → `fontSize` `'40px'`, `textAlign` `'left'`.
  - Test Zeile 1213 umbauen: Kapitel `borderBottomStyle` `'dashed'`, `borderBottomWidth` `'1px'`, `boxShadow` ohne `inset`; ein anderes readonly-Feld (`.kopf-ruestung input[readonly]`) hat weiter weder `inset` noch Rand unten.
- [ ] **Step 2:** `npm run build && npm test` → beide FAIL.
- [ ] **Step 3: Umsetzen** – Die Namensregel muss die Regel `.cva-kopf input[type='text']` (Spezifität 0,5,1, setzt `font-size: inherit` und `text-align: center`) schlagen, z. B. als `.cva-kopf .kopf-name input[type='text']`. Werte bleiben 40 px, linksbündig, `line-height: 1.1`. Kapitel: `border-bottom: 1px dashed var(--cva-text-light)` mit einem Selektor, der `.cva-kopf input[type='text']` (`border: 0`) und die readonly-Regel aus `_felder.scss` schlägt.
- [ ] **Step 4:** `npm run build && npm test` → PASS.
- [ ] **Step 5: Checkliste** – Zeile 89 ersetzen durch: Kapitel hat eine gestrichelte, helle Unterlinie (editierbare Felder: durchgezogen) und keinen helleren Grund. Neuer Punkt unter „Kopfbereich“: Charaktername steht groß (wie im Figma `Entwurf.png`) und linksbündig, das Feld ist so hoch wie die Schrift.
- [ ] **Step 6: Commit** – `Kopf: Charaktername gross, Kapitel mit gestrichelter Unterlinie (Feedback 3, 8)`

---

### Task 3: Fokusrahmen an allen Icon-Schaltern und an Add/Modify

**Ursache (vom Controller in der Vorschau gemessen):** Die `:focus-visible`-Regeln setzen den goldenen Rahmen auf das Icon (`span.ikon`). Icons sind CSS-Masken (`mask-image`), und die Maske schneidet den Rahmen weg. Die Checkbox selbst hat `opacity: 0`, ihr Rahmen aus `_basis.scss` (`input[type='checkbox']:focus-visible`) ist deshalb ebenfalls unsichtbar.

**Lösung:** Unsichtbare Overlay-Checkboxen werden **durchsichtig statt unsichtbar**: `opacity: 1`, `appearance: none`, kein Rand, transparenter Grund, auch angehakt, kein Haken (`:checked:before` ohne Inhalt bzw. `display: none`). Dann zeigt die vorhandene Basisregel den goldenen Rahmen direkt um die Klickfläche. Die toten Rahmenregeln auf `.ikon` und Elemente mit Icons entfallen.

**Files:**
- Modify: `source/scss/_basis.scss` (neuer Mixin, z. B. `@mixin durchsichtiger-schalter`, plus Add/Modify-Fokus)
- Modify: alle Stellen mit Overlay-Checkboxen `opacity: 0` und ihren `:focus-visible`-Regeln: `_tabellen.scss` (`.ikon-schalter`, `.fb-anm`, `.fz-notiz-box`), `_ausruestung.scss` (`.favorit-stern`, `.wz-opt-box`, `.rz-zeile`/`.vz-zeile`, `.buff-edit`), `_kampf.scss` (`.sz-opt-box` u. a.), `_talente.scss` (`.gz-opt-box`, `.tl-opt-box`, `.tl-grad-offen`), `_gaben.scss`, `_bio.scss`, `_kopf.scss`, `_panel.scss` – jeweils per `grep -n "opacity: 0" source/scss` und `grep -n "focus-visible" source/scss` finden.
- Test: `tests/build.test.mjs:1246` („jede Checkbox ist fokussierbar … :focus-visible-Regel“) ersetzen, neue Tests im selben `describe`.

**Interfaces:**
- Produces: `@mixin durchsichtiger-schalter` in `_basis.scss` (oder eine gemeinsame Regel), die Task 4 für die verschobenen Zahnrad-Checkboxen nutzt. Danach gilt: keine Checkbox im Bogen hat berechnet `opacity: 0`.

- [ ] **Step 1: Tests schreiben** (Test Zeile 1246 ersetzen; AP/CP-Kästchen vorher wie dort per Spiegelwert einblenden)
  - `keine Checkbox ist unsichtbar (opacity 0) und jede ist fokussierbar`: für jedes `input[type="checkbox"]` in `roll20Dom()`: `display` ≠ `none`, `visibility` ≠ `hidden`, `opacity` ≠ `'0'`.
  - `Icon-Schalter sind durchsichtig, auch angehakt`: für je ein Element von `.favorit-stern input`, `.ikon-schalter input`, `.fz-notiz-box`, `.fb-anm`, `.wz-opt-box`, `.sz-opt-box`, `.gz-opt-box`, `.tl-opt-box`, `.buff-edit`, `.rz-offen`, `.vz-offen`, `.tl-grad-offen`: `cb.checked = true`, dann `backgroundColor` transparent (`transparent` oder `rgba(0, 0, 0, 0)`), `borderTopWidth` `'0px'` oder Stil `none`.
  - `kein Fokusrahmen auf maskierten Icons`: CSS parsen (`/([^{}]+)\{([^{}]*)\}/g`), für jede Regel mit `outline:` ungleich `none`/`0`: kein Teilselektor endet auf ein Element mit `.ikon` (Regex auf das letzte Compound jedes kommagetrennten Selektors: `/\.ikon[\w-]*$/`).
  - `Add und Modify haben einen Fokusrahmen`: CSS enthält eine Regel mit `.repcontrol_add:focus-visible` und `.repcontrol_edit:focus-visible`, die `outline: 2px solid var(--cva-secondary)` setzt (Regex über den Regelblock).
- [ ] **Step 2:** `npm run build && npm test` → FAIL.
- [ ] **Step 3: Umsetzen** – Mixin anlegen und an jeder Overlay-Checkbox statt `opacity: 0` einbinden; die Rahmenregeln auf Icons/Icon-Elternspans löschen; Add/Modify: `.repcontrol .repcontrol_add:focus-visible, .repcontrol .repcontrol_edit:focus-visible { outline: 2px solid var(--cva-secondary); outline-offset: 2px; }`. Kommentar im Mixin: warum keine Rahmen auf `.ikon` (Maske schneidet sie ab).
- [ ] **Step 4:** `npm run build && npm test` → PASS (inkl. bestehender Tests „angehakte sichtbare Checkboxen haben einen nicht transparenten Hintergrund“, „Modify-Modus“, „Overlay-Checkbox hat Breite und Höhe“).
- [ ] **Step 5: Checkliste** – Punkt Zeile 68 und Punkt „Barrierefreiheit“ Zeile 189 neu formulieren: Fokusrahmen ist ein goldenes Rechteck um die Klickfläche (Stern, Totenkopf/Hammer/Buch, Zahnräder, Pfeile, Add, Modify), angehakte Icons zeigen kein Kästchen. Ursache der Runde-2-Rückmeldung kurz nennen.
- [ ] **Step 6: Commit** – `Fokusrahmen sichtbar: Overlay-Checkboxen durchsichtig statt unsichtbar, Add/Modify (Feedback 2)`

---

### Task 4: Zahnrad nach dem goldenen Würfel (Waffen, Standardzauber, Grundzauber)

**Betroffen:** genau die Zeilen mit Zahnrad-Schalter **und** goldenem Würfel: `repeating_waffen` (`.wz-opt-box`, `source/pug/_ausruestung.pug:23`), `repeating_standardzauber` (`.sz-opt-box`, `source/pug/_kampf.pug:134`), `repeating_grundzauber` (`.gz-opt-box`, `source/pug/_talente.pug:73`). Andere Zahnräder (Fertigkeiten-Block, Buff, Picker, Talentbaum) bleiben, wo sie sind.

**Lösung (Ansatz A aus der Spec):** An der alten Stelle (vor dem Zeileninhalt) steht nur noch ein versteckter Spiegel `+hidden({name:'optionen', value:0, class:'<x>-opt-wert'})`. Die fokussierbare Checkbox `+checkbox({name:'optionen', value:1, class:'<x>-opt-box'})` wandert in den Zahnrad-Span (`.wz-zahnrad`, `.sz-zahnrad`, `.gz-zahnrad`) direkt vor dessen Icon und überlagert nur dieses (wie `.ikon-schalter`, mit dem Mixin aus Task 3). CSS liest den Zustand für das Ein-/Ausblenden über `.<x>-opt-wert[value="1"] ~ …`; das goldene Icon im angehakten Zustand über `.<x>-opt-box:checked + .ikon`. Beim Grundzauber werden Würfelknöpfe und Zahnrad in `.mg-werk` getauscht, damit auch optisch das Zahnrad rechts vom Würfel steht (Entscheidung des Controllers: sichtbare und Tab-Reihenfolge gleich).

**Files:**
- Modify: `source/pug/_ausruestung.pug:21-56`, `source/pug/_kampf.pug:132-156`, `source/pug/_talente.pug:71-99`
- Modify: `source/scss/_ausruestung.scss:166-225`, `source/scss/_kampf.scss:330-372`, `source/scss/_talente.scss:220-270`
- Test: `tests/build.test.mjs` – `ERLAUBTE_DOPPELTE` (Zeile 41) um `attr_optionen` ergänzen, mit Begründung im Kommentar; neues `describe('Zahnrad nach goldenem Würfel (Feedback-Runde 2, Punkt 2)')`

**Interfaces:**
- Consumes: Mixin aus Task 3 für die durchsichtige Checkbox.
- Produces: Klassen `wz-opt-wert`, `sz-opt-wert`, `gz-opt-wert` (versteckte Spiegel); `wz-opt-box`, `sz-opt-box`, `gz-opt-box` bleiben die Checkbox-Klassen.

- [ ] **Step 1: Tests schreiben** (je Zeilentyp `['.wz-zeile','wz'], ['.sz-zeile','sz'], ['.gz','gz']`, im `roll20Dom()`)
  - `Zahnrad kommt in der Tab-Reihenfolge direkt nach dem goldenen Würfel`: in der Zeile alle fokussierbaren Elemente (`input:not([type=hidden]), select, textarea, button`) in DOM-Reihenfolge; Index der `.<x>-opt-box` ist genau Index von `.wuerfel-gold` + 1.
  - `versteckter Spiegel steuert die Optionen`: `.<x>-opt-wert` ist `input[type="hidden"][name="attr_optionen"]` mit `value="0"`; Optionsbereich (`.wz-optionen`, `.sz-optionen`, `.gz-optionen`) hat `display: none`; nach `setAttribute('value','1')` nicht mehr `none`.
  - `Zahnrad-Checkbox überdeckt nur ihr Icon`: `.<x>-opt-box` ist Kind von `.<x>-zahnrad`.
  - Bestehende Tests, die `.wz-opt-box` usw. als erstes Kind oder `:checked ~` erwarten, an die neue Struktur anpassen (nicht löschen).
- [ ] **Step 2:** `npm run build && npm test` → FAIL.
- [ ] **Step 3: Umsetzen** – Pug wie oben; SCSS: alle `.<x>-opt-box:checked ~ …`-Regeln für das Ein-/Ausblenden auf `.<x>-opt-wert[value='1'] ~ …` umstellen, Overlay-Positionierung der Checkbox auf den Zahnrad-Span begrenzen (Span `position: relative`, Checkbox `position: absolute; inset: 0`). Pug-Kommentare an den drei Stellen aktualisieren (Spiegel vorne, Checkbox hinter dem Würfel, Grund: Tab-Reihenfolge).
- [ ] **Step 4:** `npm run build && npm test` → PASS.
- [ ] **Step 5: Checkliste** – neuer Punkt: In Waffen, Standardzauber und Grundzauber kommt per Tab nach dem goldenen Würfel das Zahnrad; Leertaste klappt die Optionen auf und zu; nach Neuladen bleibt der Zustand. Grundzauber: Zahnrad steht jetzt rechts vom Würfel.
- [ ] **Step 6: Commit** – `Zahnrad nach dem goldenen Wuerfel: versteckter Spiegel vorne, Schalter hinter dem Wuerfel (Feedback 2)`

---

### Task 5: Panel und Picker hinter dem Bogeninhalt

**Files:**
- Modify: `source/cva.pug:6-14` (Reihenfolge), `source/pug/_panel.pug:7-9`, `source/pug/_picker.pug:3-4` (versteckte Schalter herauslösen)
- Create: `source/pug/_overlay-schalter.pug` – nur die versteckten Inputs, die per CSS-Geschwister wirken: `picker_offen` (Klasse `picker-offen`), `picker_ziel`, `panel_offen` (Klasse `panel-offen`), `panel_quelle`, `panel_fertigkeit`
- Test: `tests/build.test.mjs:954` (Geschwister-Test), `tests/build.test.mjs:1493` (Panel/Picker per Tastatur), neuer Test

**Interfaces:** keine neuen Namen; Attributnamen und Klassen bleiben gleich.

- [ ] **Step 1: Test schreiben** – `Overlays stehen nach dem Bogeninhalt, ihre Schalter davor (Feedback-Runde 2, Punkt 6)`: in `div.cva` gilt `compareDocumentPosition`: `.cva-haupt` vor `.cva-panel` und vor `.cva-picker`; `input[name="attr_panel_offen"]` und `input[name="attr_picker_offen"]` vor `.cva-haupt`; `.cva-panel` und `.cva-picker` sind Geschwister von `.cva-haupt` (gleicher Elternknoten). Tab-Folge: das erste fokussierbare, nicht `visibility:hidden` Element nach dem goldenen Würfel von Athletik ist bei `panel_offen=1` ein Element in `.cva-panel` (über DOM-Reihenfolge und `getComputedStyle(...).visibility` im `roll20Dom()`), bei `picker_offen=1` analog vom Zahnrad `picker_oeffnen` einer Gabe in `.cva-picker`.
- [ ] **Step 2:** `npm run build && npm test` → FAIL.
- [ ] **Step 3: Umsetzen** – `cva.pug`: `include pug/_overlay-schalter.pug`, dann `.cva-haupt`, dann `include pug/_picker.pug` und `include pug/_panel.pug`. Kommentar in `cva.pug` anpassen (Overlays am Ende, damit Tab vom fokussierten, dann unsichtbaren Würfel ins Overlay führt; Schalter vorne für CSS `~`).
- [ ] **Step 4:** `npm run build && npm test` → PASS (auch Test Zeile 1493 und alle Panel-/Picker-Tests).
- [ ] **Step 5: Checkliste** – Punkt Zeile 85 aktualisieren: Panel und Picker stehen jetzt **nach** dem Bogeninhalt; Risiko-Hinweis „stehen vor dem Bogeninhalt“ ersetzen durch: bitte prüfen, dass sie weiter mittig über dem Bogen erscheinen (nicht unten angehängt).
- [ ] **Step 6: Commit** – `Panel und Picker nach dem Bogeninhalt, Tab fuehrt ins Overlay (Feedback 6)`

---

### Task 6: Doku – Legacy, Screenreader später, Pop-out

**Files:**
- Modify: `README.md:23-30`, `docs/roll20-testcheckliste.md` (Zeile 94 Legacy, Zeilen 86-87 und 190 Screenreader, neuer Pop-out-Punkt), `docs/HANDOFF.md` (Abschnitt 6 „Aktueller Stand“ und 7 kurz aktualisieren: Ursache Chat gefunden, Template-Klassen bekommen nachweislich `sheet-`)

- [ ] **Step 1: README** – Legacy-Abschnitt ersetzen: In der Sheet Sandbox steuert `"legacy": false` in `sheet.json` (sheet.json-Editor) die Bereinigung; das ist gesetzt, mehr ist nicht zu tun. Die Beschreibung „Game Settings → Character Sheet Template → Kästchen Legacy Sanitization“ entfällt. Hinweis ergänzen: Wer den Bogen später als Custom Sheet in einem normalen Spiel einträgt und dort ein Kästchen „Legacy Sanitization“ sieht, lässt es aus.
- [ ] **Step 2: Checkliste** – Legacy-Punkt (Zeile 94) entsprechend umschreiben und abhaken lassen (das Team hat `"legacy": false` bestätigt, daher `[x]` mit Vermerk „Runde 2: im sheet.json-Editor bestätigt“). Screenreader-Punkte (86, 87, 190) mit Präfix **„SPÄTER (Screenreader-Test verschoben):“**, Haken unverändert. Neuer Punkt unter „Allgemein“: **Pop-out (Feedback 1):** Fehlt der Pop-out-Knopf in der Titelleiste des Charakterfensters? Gegenprobe mit einem Standardbogen (z. B. Roll20-Vorlage) im selben Sandbox-Spiel; fehlt er dort auch, ist es eine Grenze der Sandbox und erst in einem normalen Spiel prüfbar. Der Bogen selbst kann die Titelleiste nicht beeinflussen (CSS nur innerhalb des Bogens und im Chat-Template).
- [ ] **Step 3: Prüfen** – `npm test` → PASS (Doku-Tests, falls vorhanden, z. B. Test „Barrierefreiheit, Layout, Doku“).
- [ ] **Step 4: Commit** – `Doku: Legacy-Fundstelle, Screenreader spaeter, Pop-out-Pruefpunkt (Feedback 1, 4, 7)`

---

## Nach allen Tasks (Controller)

- Lokale Vorschau: Fokusrahmen sichtbar (Tab durch Fertigkeiten, Ausrüstung, Kampf, Talente), Namensfeld, Kapitel-Linie, Grundzauber-Karte bei 900/1280/1700 px, Panel per Tab erreichbar und mittig, angehakte Checkbox zeigt Haken.
- Gesamt-Review des Branches, dann `superpowers:finishing-a-development-branch` (nicht pushen).

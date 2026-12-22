# Trefferzonen-Würfel – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Würfel im Chat in Wurfreihenfolge, erster Würfel (Trefferzone) ausgefüllt, Erfolge gold, Einsen nur bei kritischem Fehlschlag rot.

**Architecture:** Statt zweier Textgruppen (`wuerfel_erfolg`/`wuerfel_rest`) bekommt jeder Würfel einen Platz im Roll-Template: Zeichen-Feld `w<i>` (Text) und Art-Feld `k<i>` (0/1/2), beide über `finishRoll` als `computed`-Werte gesetzt. Das Template wählt je Platz die Klasse über einen Roll20-Helfer auf `computed::k<i>`.

**Tech Stack:** K-Scaffold (Pug, Sass), Sheetworker (Custom Roll Parsing), Vitest + JSDOM.

**Spec:** `docs/superpowers/specs/2026-12-22-trefferzonen-wuerfel-design.md`. Hintergrund Roll-Template: `docs/HANDOFF.md` Abschnitt 4 („Roll-Template (Chat)“, „Bilder und CSS“).

## Global Constraints

- Build und Tests: `export PATH="$PATH:/c/Program Files/nodejs"; npm run build && npm test`. `build/` immer mitcommitten.
- Commit-Nachrichten Deutsch, enden mit `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Branch `claude-test`, nicht pushen.
- Roll-Template: Werte aus `finishRoll` nur als `{{computed::feld}}` lesen, auch in Helfern; jede CSS-Regel in `_rolltemplate.scss` über Mixin `regel`; nur Literalfarben; `build/cva.css` nur ASCII, kein `data:`, kein `**`, kein `eval`.
- Farben: hell `#FDFAF1`, gold `#D69A18`, dunkel `#071C2C`, rot Vorschlag `#E5484D` (Controller prüft im Browser).
- Plätze: genau 30 (`WUERFEL_PLAETZE = 30`).

## Review Focus

1. **Kein Würfel / 0 Würfel:** kein Würfelkasten, keine `w`/`k`-Felder im Template-String (Test Task 1 und 2).
2. **Mehr als 30 Würfel:** Würfel 31+ als Text in `w_rest`, weiß; Plätze 1–30 normal (Test Task 1 und 2).
3. **Auswertung scheitert** (Ausnahme in `try`): Felder vorbelegt mit `LEER_ZEICHEN`/`0`, damit Roll20 nicht die Platzhalter „0“ zeigt (Test Task 1).
4. **Rote Einsen ohne kritischen Fehlschlag:** nie rot (Test Task 1).
5. **Roll20-Inline-Roll-Box** um jedes Zeichen bleibt neutralisiert, Farben gewinnen über die Spezifität in beiden Präfix-Varianten (Test Task 2).

---

### Task 1: Logik – Würfelplätze statt Symbolgruppen

**Files:**
- Modify: `source/js/regeln.cjs` (`wuerfelSymbole` ca. Zeile 399–408 ersetzen; `wurfTemplate` ca. Zeile 419–425; Export-Liste)
- Modify: `source/js/_wuerfeln.js` (ca. Zeile 144–166)
- Test: `tests/regeln.test.mjs`, `tests/sheetworker.test.mjs` (bestehende Tests zu `wuerfelSymbole`, `wuerfel_erfolg`, `wuerfel_rest` umstellen, nicht ersatzlos löschen)

**Interfaces (Produces, Task 2 baut darauf):**
- `regeln.WUERFEL_PLAETZE = 30`
- `regeln.wuerfelPlaetze(wuerfel: number[], fuenfZaehlt: boolean, kritFehlschlag: boolean) -> { plaetze: Array<{ zeichen: string, art: 0|1|2 }>, rest: string }`
  - Reihenfolge wie `wuerfel` (keine Sortierung); ungültige Werte (nicht ganzzahlig 1..6) fallen weg.
  - `art`: 1 = Erfolg (6, mit `fuenfZaehlt` auch 5), 2 = Eins **und** `kritFehlschlag`, sonst 0.
  - `plaetze`: die ersten 30 gültigen Würfel; `rest`: Zeichen der übrigen, mit Leerzeichen getrennt (`''`, wenn keine).
  - `zeichen` aus `WUERFEL_ZEICHEN` (⚀–⚅).
- Template-String (`regeln.wurfTemplate`, bei `n > 0`): für `i = 1..min(n, 30)` die Felder `{{w<i>=[[0]]}} {{k<i>=[[0]]}}`, bei `n > 30` zusätzlich `{{w_rest=[[0]]}}`. Die Felder `wuerfel_erfolg`/`wuerfel_rest` entfallen.
- `finishRoll`-Werte (`_wuerfeln.js`): `w<i>` = Zeichen, `k<i>` = Art (Zahl), `w_rest` = Text. Vorbelegung vor dem `try` für alle Plätze des Templates: `w<i> = regeln.LEER_ZEICHEN`, `k<i> = 0`, `w_rest = regeln.LEER_ZEICHEN`.
- `wuerfelSymbole` entfällt (keine weiteren Nutzer; per Grep prüfen).

- [ ] **Step 1: Tests schreiben** (`tests/regeln.test.mjs`)
  - `wuerfelPlaetze([3,6,1,5,2], false, false)` → `plaetze` Zeichen `['⚂','⚅','⚀','⚄','⚁']`, Arten `[0,1,0,0,0]`, `rest` `''`.
  - `wuerfelPlaetze([5,1,1], true, true)` → Arten `[1,2,2]`.
  - `wuerfelPlaetze([1,1,6], false, false)` → Arten `[0,0,1]` (ohne kritischen Fehlschlag nie rot).
  - ungültige Werte: `wuerfelPlaetze([0,7,'x',2.5,4], false, false)` → ein Platz `⚃`.
  - 33 Würfel (`Array(33).fill(6)`): `plaetze.length === 30`, `rest === '⚅ ⚅ ⚅'`.
  - `wurfTemplate(daten, {}, 2)` enthält `{{w1=[[0]]}} {{k1=[[0]]}}` und `{{w2=[[0]]}} {{k2=[[0]]}}`, kein `w3`, kein `w_rest`, kein `wuerfel_erfolg`; `wurfTemplate(…, 0)` enthält kein `{{w1=`; `wurfTemplate(…, 31)` enthält `{{k30=[[0]]}}`, kein `w31`, aber `{{w_rest=[[0]]}}`.
- [ ] **Step 2: Tests schreiben** (`tests/sheetworker.test.mjs`, bestehende Würfelsymbol-Tests umstellen): Wurf mit Würfeln `[2,6,1]` ohne Prägung, kein kritischer Fehlschlag → `finishRoll`-Werte `w1 '⚁', k1 0, w2 '⚅', k2 1, w3 '⚀', k3 0`; Wurf `[1,1,3]` (kritischer Fehlschlag) → `k1 2, k2 2, k3 0`; Auswertung wirft → `w1` ist `LEER_ZEICHEN`, `k1` ist `0`.
- [ ] **Step 3:** `npm run build && npm test` → FAIL.
- [ ] **Step 4: Umsetzen** gemäß Interfaces. Kommentare an `wuerfelPlaetze` und in `_wuerfeln.js`: warum Plätze (Roll20 färbt nur ganze computed-Werte), warum erste Stelle (Trefferzone, Regel des Teams).
- [ ] **Step 5:** `npm run build && npm test` → PASS bis auf Build-Tests, die das alte Template prüfen (Task 2). Diese Tests in Task 1 **nicht** anfassen; im Report auflisten, welche wegen des Templates noch rot sind. Falls das Template schon im Build-Test rot wäre, weil `wurfTemplate` Felder schickt, die es nicht gibt: das ist erwartet.
- [ ] **Step 6: Commit** – `Wuerfel im Chat: Plaetze in Wurfreihenfolge statt sortierter Gruppen (Logik)`

---

### Task 2: Roll-Template und CSS

**Files:**
- Modify: `source/pug/_rolltemplate.pug` (Würfelkasten ca. Zeile 36–40, Kopfkommentar), `source/scss/_rolltemplate.scss` (Würfelregeln, `$traeger`, Farbregeln für `.inlinerollresult`)
- Test: `tests/build.test.mjs` (Roll-Template-Bereich und `chatDom`-Tests)

**Interfaces:** Consumes Task 1 (`w<i>`, `k<i>`, `w_rest`, 30 Plätze).

**Lösung:**
- Würfelkasten `.cva-roll__box.cva-roll__wuerfel` nur bei `{{#w1}}`.
- Je Platz `i = 1..30` (Pug-Schleife): `+templateConditionalDisplay('w' + i)`, darin drei Zweige über K-Scaffold-Helfer auf `computed::k<i>` (`+rollTotal({values:'computed::k' + i + ' 1'})` usw.; Signatur wie `rollGreater` in `node_modules/@kurohyou/k-scaffold/lib/rolltemplate/_rolltemplate.pug`): `span.cva-roll__w.cva-roll__w--erfolg`, `span.cva-roll__w.cva-roll__w--eins`, `span.cva-roll__w` (Art 0), jeweils mit `{{computed::w<i>}}`. Platz 1 trägt zusätzlich `cva-roll__w--zone`.
- `+templateConditionalDisplay('w_rest')` → `span.cva-roll__w {{computed::w_rest}}`.
- CSS: Grundfarbe hell, `--erfolg` gold, `--eins` rot; `--zone`: Fläche (Hintergrund) in der Farbe seiner Art (hell, gold oder rot), Zeichen dunkel `#071C2C`, kleine Rundung, etwas Innenabstand; Abstand zwischen den Zeichen wie bisher. Die Farben müssen auf dem `.inlinerollresult` im Span greifen (Roll20 setzt die computed-Werte dort hinein) und Roll20s Inline-Roll-Regeln über die Spezifität schlagen (siehe Kommentar zu `$traeger`); alte Klassen `cva-roll__wuerfel-erfolg`/`-rest` entfallen samt Regeln.

- [ ] **Step 1: Tests schreiben/anpassen**
  - Template-Quelltext: genau 30 Plätze (`{{#w1}}` … `{{#w30}}`), `{{#w_rest}}`, keine `wuerfel_erfolg`/`wuerfel_rest`; Platz 1 hat in allen drei Zweigen die Klasse `cva-roll__w--zone`, Platz 2 nicht; die Zweige nutzen `computed::k<i>`.
  - `chatDom` erweitern, damit es die Helfer-Zweige wie Roll20 auswertet: Blöcke `{{#rollTotal() computed::kX N}}…{{/rollTotal() computed::kX N}}` (und die genutzten Varianten) nur behalten, wenn `werte.kX` passt; Bedingungen `{{#feld}}` nur behalten, wenn das Feld in `werte` vorkommt (wie schon für `schaden`). Danach je Präfix (`cva-`, `sheet-cva-`):
    - `w1 '⚅', k1 1, w2 '⚀', k2 0, w3 '⚂', k3 0`: drei Würfel in dieser Reihenfolge; erster mit Zonen-Klasse, Fläche gold (`backgroundColor` `rgb(214, 154, 24)`), Zeichenfarbe dunkel; zweiter hell; Inline-Roll-Box ohne Rand und ohne Hintergrund (bei Platz 2/3).
    - `w1 '⚀', k1 2, w2 '⚀', k2 2`: erster Fläche rot, zweiter Zeichen rot.
    - `w1 '⚂', k1 0`: erster Fläche hell, Zeichen dunkel.
    - ohne `w1`: kein Würfelkasten.
- [ ] **Step 2:** `npm run build && npm test` → FAIL.
- [ ] **Step 3: Umsetzen.**
- [ ] **Step 4:** `npm run build && npm test` → alles PASS (auch die in Task 1 noch roten Build-Tests, inkl. Template-Schutztest ASCII/`data:`).
- [ ] **Step 5: Commit** – `Wuerfel im Chat: Trefferzonen-Wuerfel ausgefuellt, Erfolge gold, Einsen bei Krit rot (Template)`

---

### Task 3: Doku und Checkliste

**Files:** `docs/roll20-testcheckliste.md`, `docs/HANDOFF.md`

- [ ] **Step 1: Checkliste:** Punkt „Würfelsymbole (Feedback 4)“ im Abschnitt „Roll-Template (Chat)“ an die neue Regel anpassen (Reihenfolge wie gewürfelt; erster Würfel ausgefüllt in seiner Farbe; Erfolge gold; Einsen nur bei kritischem Fehlschlag rot; keine Trefferzonen-Auswertung). Neuer Abschnitt „Trefferzonen-Würfel (Dezember)“ mit ungehakten Prüfpunkten: Reihenfolge nicht sortiert; erster Würfel ausgefüllt und in Erfolgs-/Rot-/Weiß-Farbe; rote Einsen nur bei kritischem Fehlschlag; Wurf mit über 30 Würfeln zeigt die übrigen weiß am Ende.
- [ ] **Step 2: HANDOFF:** Abschnitt 2 (Spiel) um die Trefferzonen-Regel ergänzen (erster W6 = Trefferzone, wird nicht ausgewertet); Abschnitt 4 „Roll-Template“ um die Platz-Technik (`w<i>`/`k<i>`, 30 Plätze, warum); Stand-Zeile und Testzahl (echte Zahl aus `npm test`).
- [ ] **Step 3:** `npm test` → PASS.
- [ ] **Step 4: Commit** – `Doku: Trefferzonen-Wuerfel und Wuerfelfarben`

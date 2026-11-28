# Feedback-Runde 3 – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Feinschliff nach der Roll20-Prüfung: Rast-Knopf, Rüstungs-Pfeil in der Tab-Reihenfolge, Standardzauber-Kopf, Waffen „Merkmale“ und „Erprobt“ als Standard, Schaden-Kasten im Chat, Doku.

**Architecture:** Pug/SCSS-Änderungen am K-Scaffold-Bogen, jede per JSDOM-Test auf `build/cva.html` + `build/cva.css` abgesichert. Keine Sheetworker-Logik ändert sich.

**Tech Stack:** K-Scaffold (Pug, Sass), Vitest + JSDOM, Node 22.22+.

**Spec:** `docs/superpowers/specs/2026-11-28-feedback-runde-3-design.md`. Hintergrund: `docs/HANDOFF.md` (Abschnitte 3–4).

## Global Constraints

- Build und Tests: `export PATH="$PATH:/c/Program Files/nodejs"; npm run build && npm test`. `build/` immer mitcommitten (inkl. `build/images/`, falls verändert).
- Commit-Nachrichten Deutsch, enden mit `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Branch `claude-test`, nicht pushen.
- `build/cva.css`: nur ASCII, kein `data:`, kein `**`, kein `@charset`, kein `overscroll-behavior`, nirgends `eval`. SCSS-Kommentare nur `//`.
- Kein `tabindex`, kein `:has()`, keine neue Viewport-`@media`.
- Nie `title` in die Options von `+input/+number/+text/+checkbox/+hidden`; `title`/`aria-label` als Pug-Attribute.
- Template-CSS (`_rolltemplate.scss`): nur Literalfarben, jede Regel über Mixin `regel` (deckt `cva-X` und `sheet-cva-X` ab).

## Review Focus

1. **Rüstung, nie gespeicherter Zustand:** Spiegel hat Standardwert `0`, Beschreibung zu, Pfeil gedimmt (Test in Task 2).
2. **Erprobt bei bestehenden Waffen:** HTML-Standard `checked` wirkt auch für nie gespeicherte Felder; Sheetworker liest `erprobt` über den Proxy (HTML-Standard) — Sheetworker-Test in Task 1.
3. **Schaden 0 / Fehlschlag:** kein Schaden-Kasten, Erfolge-Kasten mittig allein (Test in Task 3).
4. **Inline-Roll-Box im Schaden-Kasten:** Roll20s gelbe Box um die Schadenszahl bleibt neutralisiert (Test in Task 3).

---

### Task 1: Kleine Bogenänderungen (Rast, Standardzauber-Kopf, Merkmale, Erprobt)

**Files:**
- Modify: `source/scss/_kopf.scss` (`.kopf-rast-knopf`, ca. Zeile 207), `source/pug/_kampf.pug` (Standardzauber-Kopf `.sz-kopf .sz-werk`, ca. Zeile 128; Spiegel-Kopf „Modifikatoren“ ca. Zeile 73 und `+spiegelFeld('modifikatoren', 'Modifikatoren')` ca. Zeile 95), `source/pug/_ausruestung.pug` (Kopf „Modifikatoren“ ca. Zeile 17, Feld ca. Zeile 43, `+checkbox({name:'erprobt', ...})` ca. Zeile 57)
- Test: `tests/build.test.mjs`, ggf. `tests/sheetworker.test.mjs`

- [ ] **Step 1: Tests schreiben** (neues `describe('Feedback-Runde 3: kleine Bogenänderungen')`)
  - `Rast-Knopf mittig`: computed style von `.kopf-rast-knopf` im `roll20Dom()`: `textAlign` `'center'`; und der Knopf zentriert vertikal (z. B. `display` `flex` mit `alignItems`/`justifyContent` `center`, oder gleichwertig — die gewählte Umsetzung im Test festhalten).
  - `Standardzauber-Kopf ohne Zahnrad`: `document.querySelector('.sz-kopf .ikon-gear')` ist `null`; die Kopfspalten zählen weiter so viele Zellen wie die Zeile (`.sz-kopf > .sz-z` Anzahl unverändert, damit das Raster stimmt).
  - `Waffen: Spalte heißt Merkmale`: in `.cva-ausruestung` und im Kampf-Spiegel (`.cva-kampf`) gibt es einen Kopf `.wz-z.wz-mod` mit Text `Merkmale` und keinen mit `Modifikatoren`; `input[name="attr_modifikatoren"]` in `fieldset.repeating_waffen` hat `title` und `aria-label` `Merkmale`; der Spiegel im Kampf-Tab ebenso (Attributnamen unverändert).
  - `Waffen standardmäßig erprobt`: `fieldset.repeating_waffen input[name="attr_erprobt"]` hat das Attribut `checked`.
  - Sheetworker (falls `tests/sheetworker.test.mjs` einen Waffenwurf ohne gesetztes `erprobt` abbilden kann): Wurf einer Waffe ohne gespeichertes `erprobt` mit ≥ 4 Erfolgen ist „ausgezeichnet“. Sonst diesen Punkt im Report als „nur über HTML-Standard abgesichert“ vermerken.
- [ ] **Step 2:** `npm run build && npm test` → neue Tests FAIL.
- [ ] **Step 3: Umsetzen.** Rast: Knopf als Flex mit beidseitiger Zentrierung (oder gleichwertig), in der Vorschau prüft der Controller. Standardzauber: Icon-Span aus dem Kopf entfernen, leere Zelle bleibt. Merkmale: Texte, `title`, `aria-label`. Erprobt: `+checkbox({name:'erprobt', value:1, checked:''})`.
- [ ] **Step 4:** `npm run build && npm test` → PASS.
- [ ] **Step 5: Commit** – `Runde 3: Rast-Knopf mittig, Standardzauber-Kopf ohne Zahnrad, Waffen-Merkmale, erprobt als Standard`

---

### Task 2: Rüstungs-Pfeil zuletzt in der Tab-Reihenfolge

**Files:**
- Modify: `source/pug/_ausruestung.pug` (Rüstungszeilen ca. Zeile 72–90), `source/scss/_ausruestung.scss` (`.rz-zeile`-Regeln ca. Zeile 350–400)
- Test: `tests/build.test.mjs` – `ERLAUBTE_DOPPELTE` um `attr_ruestung_kopf_offen`, `attr_ruestung_torso_offen`, `attr_ruestung_arme_offen`, `attr_ruestung_beine_offen` (mit Begründung) ergänzen; neues `describe('Rüstungs-Pfeil zuletzt (Feedback-Runde 3)')`; bestehende Tests zu `.rz-offen` an die neue Struktur anpassen, nicht löschen.

**Lösung:** wie Runde 2, Task 4 (siehe `.wz-opt-wert`/`.wz-opt-box` in `_ausruestung.pug`/`_ausruestung.scss`): vorne `+hidden({name:'ruestung_<zone>_offen', value:0, class:'rz-offen-wert'})`, CSS für Beschreibung und Pfeil-Zustand über `.rz-offen-wert[value='1'] ~ …`; die Checkbox `+checkbox({name:'ruestung_<zone>_offen', value:1, class:'rz-offen'})` (gleiche `title`/`aria-label` wie heute) steht zusammen mit dem Pfeil-Icon in einem Span am Zeilenende (Zelle des Pfeils), überlagert nur den Pfeil, nutzt `@include b.durchsichtiger-schalter` (aus `_basis.scss`). Optisch bleibt der Pfeil, wo er ist; Drehung/Helligkeit im angehakten Zustand wie heute.

- [ ] **Step 1: Tests schreiben** (je Zone im `roll20Dom()`)
  - `Pfeil kommt in der Tab-Reihenfolge zuletzt`: in `.rz-zeile` alle fokussierbaren Elemente (`input:not([type=hidden]), select, textarea, button`) in DOM-Reihenfolge; das letzte ist `.rz-offen`.
  - `Spiegel steuert die Beschreibung`: `.rz-offen-wert` ist `input[type="hidden"]` mit `value="0"`; `.rz-beschr` hat `display: none`; nach `setAttribute('value','1')` nicht mehr `none`.
  - `Checkbox überlagert nur den Pfeil`: `.rz-offen` und `.ikon-arrow` haben denselben Elternknoten; dieser hat `position: relative`, die Checkbox `position: absolute`.
- [ ] **Step 2:** `npm run build && npm test` → FAIL.
- [ ] **Step 3: Umsetzen** wie oben; Pug-Kommentar aktualisieren (Spiegel vorne, Schalter hinten, Grund: Tab-Reihenfolge).
- [ ] **Step 4:** `npm run build && npm test` → PASS.
- [ ] **Step 5: Commit** – `Runde 3: Ruestungs-Pfeil zuletzt in der Tab-Reihenfolge (versteckter Spiegel vorne)`

---

### Task 3: Chat-Template – Schaden-Kasten neben dem Erfolge-Kasten

**Files:**
- Modify: `source/pug/_rolltemplate.pug` (Erfolge-Kasten ca. Zeile 22–30, Schadenszeile ca. Zeile 44–46), `source/scss/_rolltemplate.scss`
- Test: `tests/build.test.mjs` – Test „Schaden erscheint nur bei Schaden > 0“ (ca. Zeile 290) und Chat-Tests mit `chatDom` (ca. Zeile 390–420) anpassen/ergänzen.

**Lösung:** Erfolge-Kasten und Schaden-Kasten stehen in einem Träger `.cva-roll__reihe` (Flex-Reihe, zentriert, Abstand ca. 10 px; Kästen behalten ihren Stil). Schaden-Kasten: `.cva-roll__box.cva-roll__schaden-box` mit `.cva-roll__zahl` (enthält `span.cva-roll__schaden {{computed::schaden}}`) und `.cva-roll__wort Schaden`; nur bei `{{#schaden}}` und `rollGreater computed::schaden 0` (wie die heutige Zeile). Die Zeile „Schaden: …“ entfällt. Die Neutralisierung der Inline-Roll-Box (`$traeger` in `_rolltemplate.scss`) muss den neuen Ort der Schadenszahl abdecken.

- [ ] **Step 1: Tests schreiben/anpassen**
  - Template-Quelltext: Schaden steht genau einmal, im Kasten `.cva-roll__schaden-box` innerhalb `.cva-roll__reihe`, eingebettet in `{{#schaden}}` und `{{#rollGreater() computed::schaden 0}}`; kein Text `Schaden:` mehr.
  - `chatDom` mit `schaden: 5`: Kasten `.cva-roll__schaden-box` vorhanden, Wort „Schaden“, Erfolge-Kasten und Schaden-Kasten haben denselben Eltern-Träger, Träger `display: flex`, `justify-content: center`; die Inline-Roll-Box der Schadenszahl hat keinen Rahmen/Hintergrund (wie der bestehende Test für die Erfolgszahl), für beide Präfix-Varianten (`cva-` und `sheet-cva-`).
  - `chatDom` ohne Schaden: kein `.cva-roll__schaden-box`, Erfolge-Kasten im Träger allein.
- [ ] **Step 2:** `npm run build && npm test` → FAIL.
- [ ] **Step 3: Umsetzen.**
- [ ] **Step 4:** `npm run build && npm test` → PASS (inkl. Template-Schutztest: kein `data:`, nur ASCII …).
- [ ] **Step 5: Commit** – `Runde 3: Schaden als Kasten neben den Erfolgen im Chat`

---

### Task 4: Doku und Checkliste

**Files:** `docs/roll20-testcheckliste.md`, `docs/HANDOFF.md`

- [ ] **Step 1: Checkliste**
  - Pop-out-Punkt: als Grenze der Sheet Sandbox vermerken (Team Runde 3), abhaken mit Vermerk „Sandbox-Grenze, kein Bogenfehler“.
  - Punkt „Overlay per Tastatur (21)“: ergänzen, dass die Rückkehr zum Ausgangswürfel bekannte Grenze ist und laut Team so bleibt.
  - Panel-Abschnitt: Hinweis, dass Talent-Boni nur aus freigeschalteten Talentbäumen erscheinen (Runde-3-Fall war ein nicht freigeschalteter Baum).
  - Neue ungehakte Punkte „Feedback-Runde 3“: Rast-Knopf mittig; Rüstungs-Pfeil per Tab zuletzt in der Zeile, Leertaste klappt auf, Zustand bleibt nach Neuladen; Standardzauber-Kopf ohne Zahnrad; Waffen-Spalte „Merkmale“ (auch Kampf-Tab), gespeicherte Einträge bleiben; neue Waffe ist erprobt; Chat: Schaden-Kasten rechts neben dem Erfolge-Kasten bei gelungener Waffenprobe mit GS, sonst nur Erfolge-Kasten.
- [ ] **Step 2: HANDOFF:** Stand-Zeile (Runde 3 umgesetzt, Datum 2026-11-28), Abschnitt 6 kurz ergänzen (Runde 3, Plan-Verweis `docs/superpowers/plans/2026-11-28-feedback-runde-3.md`), Abschnitt 1 „Nächste Aufgabe“: Team prüft Runde-3-Punkte.
- [ ] **Step 3:** `npm test` → PASS.
- [ ] **Step 4: Commit** – `Runde 3: Doku und Checkliste`

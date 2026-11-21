# CvA Roll20-Charakterbogen – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein Roll20-Charakterbogen für *Chroniken von Arvenis* nach dem Figma-Design `CVA_Main`, mit automatischer Würfelauswertung, Wurf-Panel, Favoriten-Kampf-Tab und Talentbäumen.

**Architecture:** K-Scaffold-Projekt (Pug + SCSS + Sheetworker-JS), gebaut mit `k-build` nach `build/`. Alle Spielregeln liegen als reine Funktionen in `source/js/regeln.cjs` (mit vitest getestet) und werden roh in den Sheetworker eingebunden. Würfe laufen über Roll20 Custom Roll Parsing (`startRoll`/`finishRoll`) mit dem Roll-Template `cva`.

**Tech Stack:** Node.js LTS, `@kurohyou/k-scaffold` (gepinnt, ≥ 2.7.2), Pug, SCSS, vitest, Roll20 Sheetworker-API.

**Spec:** `docs/superpowers/specs/2026-11-20-cva-charakterbogen-design.md` – jeder Task liest die dort genannten Abschnitte. Figma-Referenzbilder liegen nach Task 1 in `docs/design/`.

## Global Constraints

- Branch `claude-test`. Commits auf Deutsch, kurz, im Imperativ.
- K-Scaffold-Version exakt pinnen (`npm i -E`). Exakte Mixin-Signaturen stehen in `node_modules/@kurohyou/k-scaffold/` (Pug-Lib + `lib/`) und unter https://kurohyou-studios.github.io/k-scaffold/ – dort nachsehen statt raten.
- Alle sichtbaren Texte Deutsch, Schreibweisen exakt wie im Spec (z. B. „Tolvar“, „Ausgezeichneter Erfolg“, „Kritischer Fehlschlag“).
- Attributnamen: deutsch, klein, ohne Umlaute (ä→ae, ö→oe, ü→ue, ß→ss), `_` als Trenner. Die festen Namen in diesem Plan sind verbindlich.
- Farben: `--cva-primary:#071C2C; --cva-secondary:#D69A18; --cva-background:#E8E2D2; --cva-surface:#FDFAF1; --cva-text-light:#BBBFC2`. Schrift Inter (Google Fonts, 400/700).
- Roll20: keine verschachtelten Repeating Sections; Sichtbarkeit nur über versteckte Inputs + CSS; keine ES-Module im Sheetworker (`regeln.cjs`/`daten.cjs` sind Klartext-Skripte mit `if (typeof module !== 'undefined') module.exports = …` am Ende).
- Leere oder nicht-numerische Zahlenfelder werden überall als 0 behandelt (Helfer `zahl()` aus Task 3).
- `build/` wird mit eingecheckt (Upload ohne Node möglich).
- Jeder Icon-Knopf und jedes Eingabefeld bekommt `title` bzw. `aria-label` (Spec §10).

## Review Focus

1. **Leere Felder** (FW, Attribut, Max-Werte leer): GW/Initiative/Traglast/W nie `NaN`, sondern mit 0 gerechnet. → Tests in Task 3 (`zahl`, `gesamtwert`) und Task 5.
2. **Würfelbarer Eintrag ohne gewählte Fertigkeit**: Wurf darf nicht abstürzen; Chat zeigt „Keine Fertigkeit gewählt“ und 0 Würfel (= misslungen). → Test in Task 3 (`auswerten` mit `[]`), Prüfung in Task 6.
3. **Sonderzeichen in Namen/Beschreibungen** (`}}`, `]]`, `&`, `"`, Zeilenumbrüche) brechen Roll-Template-Strings. → `templateText()` in Task 3 mit Test, Pflicht für jeden Template-String ab Task 6.
4. **Quelle verschwindet**: gelöschte Waffe/Talentbaum/Gabe, während ihr Favorit im Kampf-Tab gespiegelt ist → Spiegelzeile wird entfernt, Würfeln aus einer verwaisten Spiegelzeile meldet „Eintrag nicht mehr vorhanden“. → Task 12.
5. **Rast/Ressourcen über Maximum**: `aktuell > max` (z. B. temporär erhöht) wird durch Rast nicht gesenkt; leeres Max = keine Deckelung nach oben ist **nicht** erlaubt → leeres Max zählt als 0, Rast ändert dann nichts. → Test in Task 3 (`rast`).

---

## Dateistruktur

```
package.json, package-lock.json, k.config.mjs, vitest.config.mjs, .gitignore
source/
  cva.pug                  # Einstieg: include k-scaffold, Kopf, Tabs, Panel, Picker, Rolltemplate, kscript
  cva.scss                 # Einstieg: @use der Partials
  pug/_kopf.pug  _fertigkeiten.pug  _kampf.pug  _ausruestung.pug  _gaben.pug
      _talente.pug  _bio.pug  _panel.pug  _picker.pug  _rolltemplate.pug
      _mixins.pug          # eigene Mixins: +wuerfelKnoepfe, +favoritStern, +buffFelder, +kostenFelder, +fertigkeitWahl
  scss/_variablen.scss _basis.scss _kopf.scss _tabellen.scss _tabs.scss _panel.scss _rolltemplate.scss
  js/daten.cjs             # FERTIGKEITEN, ATTRIBUTE, RESSOURCEN, HELDENCHRONIK
  js/regeln.cjs            # reine Regelfunktionen (getestet)
  js/_index.js             # Sheetworker: bindet daten/regeln ein, registriert Funktionen
  js/_berechnungen.js _wuerfeln.js _panel.js _picker.js _favoriten.js _talente.js _rast.js
  assets/                  # SVG-Icons, Logo
  translation.json sheet.json readme.md   # K-Scaffold-Vorlagen
tests/regeln.test.mjs  tests/build.test.mjs
build/                     # cva.html, cva.css, translation.json, sheet.json (eingecheckt)
docs/design/               # PNG-Referenzen der Figma-Frames
docs/roll20-testcheckliste.md
```

## Gemeinsame Bezeichner (für alle Tasks verbindlich)

- **Fertigkeits-Keys** (`daten.cjs`, Reihenfolge = Anzeige):
  - staerke: `athletik, einschuechtern, handwerk, raufen_ringen, reiten_fahren, seefahrt_fischen, wuchtwaffen, wurfwaffen, zaehigkeit`
  - geschick: `akrobatik, fingerfertigkeit, geschickwaffen, heimlichkeit, kochen_brauen, kunsthandwerk, reflexe, schusswaffen, spiel_spektakel`
  - geist: `arkanes_wissen, beschwoerung, chronik_kultur, laenderkunde, logik_kodex, medizin, naturkunde, religion, zauberei`
  - seele: `charme, gebet, intuition, musik, ritus, tierfuehrung, wahrnehmung, wildniserfahrung, willenskraft`
- **Fertigkeits-Attribute:** `<key>_fw`, `<key>_gw`, `<key>_sterbewert`, `<key>_ausbildung`, `<key>_praegung`, `<key>_notiz`; Attributwerte `staerke`, `geschick`, `geist`, `seele`; Anmerkungen-Schalter `<attribut>_anmerkungen`.
- **Ressourcen:** `stamina`/`stamina_max`, `fokus`/`fokus_max`, `lebenspunkte`/`lebenspunkte_max`, `mana`/`mana_max`, `mystik`/`mystik_max`. Kürzel→Attribut: `st→stamina, fo→fokus, lp→lebenspunkte, ma→mana, my→mystik`.
- **Repeating Sections:** `repeating_waffen`, `repeating_verbrauch`, `repeating_magisch`, `repeating_gaben`, `repeating_grundzauber`, `repeating_standardzauber`, `repeating_talentbaeume`, `repeating_panelmods`, Spiegel: `repeating_fav_waffen`, `repeating_fav_talente`, `repeating_fav_verbrauch`, `repeating_fav_magisch`. *(Hinweis, Ruling R11: Section-Namen ohne zusätzlichen Unterstrich, umgesetzt als `repeating_favwaffen`, `repeating_favtalente`, `repeating_favverbrauch`, `repeating_favmagisch`.)*
- **Quelle** (String, identifiziert einen würfelbaren/favorisierbaren Eintrag):
  - `fertigkeit:<key>`
  - `<section>:<rowId>` z. B. `repeating_waffen:-Nabc123`
  - Talent: `repeating_talentbaeume:<rowId>:g<grad>_t<nr>` z. B. `repeating_talentbaeume:-Nabc:g1_t3`
  - Feste Einträge: `kulturmerkmal`, `volksmerkmal`
- **Gemeinsame Feldnamen in Einträgen:** `name`, `beschreibung`, `favorit`, `fertigkeit` (Einzel-Key für würfelbare), `w` (berechnet), `kosten`, `kosten_ressource` (`st|fo|ma|my|rp`), `kosten_abziehen` (Standard `1`), `ap`, `gs`, `rw`, `schadensart`, `buff_art` (`wuerfel|erfolg|schaden|sonstiges`), `buff_wert`, `buff_text`, `fertigkeiten` (Komma-Liste von Keys oder `alle`), `fertigkeiten_anzeige` (Klartext). Talent-Slots im Baum tragen das Präfix `g<grad>_t<nr>_`.

---

### Task 1: Design-Referenzen aus Figma exportieren

*Nur in der Hauptsitzung ausführbar (braucht den angemeldeten eingebauten Browser mit der Figma-Datei).*

**Files:**
- Create: `source/assets/*.svg`, `source/assets/logo.png`, `docs/design/*.png`

- [ ] **Step 1:** Im Figma-Tab per Plugin-API (`figma.getNodeByIdAsync(id).exportAsync({format:'SVG_STRING'})`) die Icon-Komponenten exportieren und als Dateien speichern: `skull.svg` (fa6-solid:skull), `hammer.svg` (at-icons:hammer), `book.svg` (bi:book-half), `dice.svg` (bi:dice-6-fill), `gear.svg` (bi:gear-fill), `plus.svg` (akar-icons:plus), `arrow.svg` (eva:arrow-down-fill), `star-empty.svg` (codicon:star-empty), `star.svg` (bxs:star). Farben im SVG auf `currentColor` umstellen.
- [ ] **Step 2:** Logo aus Frame *Entwurf* (Knoten mit Bildfüllung oben links) als PNG @2x exportieren → `source/assets/logo.png`.
- [ ] **Step 3:** Alle Frames (IDs: Entwurf `1:2`, Fertigkeiten `11:2`, Kampf `11:36`, Ausrüstung `11:34`, Gaben `11:38`, Grundzauber `12:3`, Talentbaum `42:446`, Bio `1:79`, Roll-Templates `74:413 75:505 75:518 75:531 75:484`) als PNG @2x nach `docs/design/<framename>.png` – über den Figma-Export-Download (Nutzer bestätigt Downloads) oder, falls nicht möglich, Nutzer bitten, sie manuell zu exportieren.
- [ ] **Step 4:** Commit `Design-Referenzen aus Figma exportieren`.

### Task 2: K-Scaffold-Projektgerüst

**Files:**
- Create: `package.json`, `k.config.mjs`, `vitest.config.mjs`, `.gitignore`, `source/cva.pug`, `source/cva.scss`, `source/scss/_variablen.scss`, `source/scss/_basis.scss`, `source/scss/_tabs.scss`, `source/js/_index.js`, `source/translation.json`, `source/sheet.json`, `source/readme.md`, `tests/build.test.mjs`
- Modify: `README.md` (Entwickler-Anleitung: Node installieren, `npm ci`, `npm run build`, `npm test`, Upload aus `build/`)
- Delete: leere `cva.html`, `cva.css`, `translation.json` im Wurzelverzeichnis

**Interfaces:**
- Produces: npm-Skripte `build` (= `k-build`), `watch` (= `k-build --watch`), `test` (= `vitest run`); Hauptstruktur in `cva.pug` mit Tab-Leiste `fertigkeiten | kampf | ausruestung | gaben | talente | bio` (K-Scaffold `+tabs`/Navigation-Mixins), leerer Kopf-Container `#kopf`, leere Tab-Container, die spätere Tasks per `include` füllen.

- [ ] **Step 1:** `node --version` (≥ 20) prüfen. Falls nicht installiert → Nutzer melden, stoppen.
- [ ] **Step 2:** `npm init -y`, `npm i -E -D @kurohyou/k-scaffold vitest`; `"type":"module"` setzen. `k.config.mjs`: `source:'./source', destination:'./build'`.
- [ ] **Step 3:** Failing test `tests/build.test.mjs`:
  - `test('Build erzeugt Bogen-Dateien')`: `build/cva.html`, `build/cva.css`, `build/sheet.json` existieren.
  - `test('alle sechs Tabs vorhanden')`: HTML enthält die Tab-Beschriftungen `Fertigkeiten`, `Kampf`, `Ausrüstung`, `Gaben`, `Talente`, `Bio`.
  - `test('keine doppelten Attributnamen außerhalb von Repeating Sections')`: alle `name="attr_…"` außerhalb von `<fieldset>` sind eindeutig, ausgenommen Radio-Gruppen.
  - Die Tests lesen `build/` – vorher `npm run build`.
- [ ] **Step 4:** `npm test` → FAIL (keine Build-Dateien).
- [ ] **Step 5:** `cva.pug`/`cva.scss`/Partials anlegen; dunkler Hintergrund `--cva-primary`, Inter per `+googleFont` bzw. SCSS-Import, Tab-Leiste nach Figma *Entwurf* (6 gleich breite Reiter, 1-px-Linien in Surface, aktiver Reiter gold).
- [ ] **Step 6:** `npm run build && npm test` → PASS. `build/cva.html` im eingebauten Browser öffnen (Datei-URL) und grob mit `docs/design/Entwurf.png` vergleichen.
- [ ] **Step 7:** Commit `K-Scaffold-Gerüst mit Tab-Leiste`.

### Task 3: Spieldaten und Regelfunktionen

**Files:**
- Create: `source/js/daten.cjs`, `source/js/regeln.cjs`, `tests/regeln.test.mjs`
- Modify: `source/js/_index.js` (beide Dateien roh einbinden, z. B. Pug `include ../js/daten.cjs` im `+kscript`-Block), `k.config.mjs` (`daten.cjs` als Pug-Local `daten` übergeben, damit Pug die Fertigkeitsliste rendert)

**Interfaces (alle in `regeln.cjs`, exportiert als Objekt `regeln`; `daten.cjs` exportiert `daten`):**
- `daten.FERTIGKEITEN: Array<{key, name, attribut}>` (36 Einträge, Keys/Namen exakt wie oben, Namen mit „&“ wie im Spec §6.2), `daten.ATTRIBUTE: ['staerke','geschick','geist','seele']` mit Anzeigenamen, `daten.RESSOURCEN: {st:'stamina',fo:'fokus',lp:'lebenspunkte',ma:'mana',my:'mystik'}`, `daten.HELDENCHRONIK: [{key:'geruecht',name:'Gerücht',ab:0},{key:'geschichte',…,ab:70},{saga,140},{legende,210},{epos,280},{mythos,350}]`.
- `zahl(wert): number` – `parseInt`, sonst 0.
- `gesamtwert(fw, attribut): number`
- `initiative(gwReflexe, gwWahrnehmung): number`
- `traglast(gwAthletik, gwZaehigkeit): number` → `+4`
- `fuenfZaehlt({sterbewert, ausbildung, praegung}): boolean` – irgendeiner `'1'`/`1`/`'on'`.
- `wuerfelAnzahl(basis, mods: Array<{art, wert}>): number` – Basis + Summe `art==='wuerfel'`, min 0.
- `modSumme(mods): {wuerfel, erfolg, schaden}`
- `auswerten({wuerfel:number[], fuenfZaehlt:boolean, sg=1, bonusErfolge=0, erprobt=true}): {gewuerfelteErfolge, einsen, gesamtErfolge, gelungen, ausgezeichnet, kritFehlschlag, stufe}` mit `stufe ∈ 'fehlschlag'|'erfolg'` (die Flags `ausgezeichnet`/`kritFehlschlag` kommen zusätzlich).
- `schaden(gs, ergebnis, schadensBonus): number|null` – `null` wenn `gs` leer oder Probe misslungen, sonst `gs + gesamtErfolge + schadensBonus`.
- `rast(werte: {st:{aktuell,max},fo,lp,ma,my}, betrag): {st,fo,lp,ma,my}` (neue aktuelle Werte).
- `kostenAbziehen(aktuell, kosten): {neu, reicht}` – `neu = max(0, aktuell − kosten)`, `reicht = aktuell ≥ kosten` (Spec §5.4: es wird trotzdem gewürfelt).
- `heldenchronikStufe(epGesamt): string` (Key).
- `buffGilt(fertigkeitenListe: string, key): boolean` – `'alle'` oder Key in Komma-Liste.
- `fertigkeitenAnzeige(liste: string): string` – Namen in Anzeige-Reihenfolge, `„alle Fertigkeiten“` für `alle`, `''` für leer.
- `quelleParsen(quelle): {art:'fertigkeit'|'repeating'|'talent'|'fest', key?, section?, rowId?, slot?}`
- `templateText(text): string` – ersetzt `}}`→`} }`, `]]`→`] ]`, Zeilenumbruch→`<br>`-fähiges `%NEWLINE%` (Roll20-Konvention), entfernt nichts sonst.

- [ ] **Step 1:** Failing tests in `tests/regeln.test.mjs` (Import via `createRequire`), mindestens:
  - `auswerten` 6-en: `[6,6,3,2]`, fünf=false → `gewuerfelteErfolge 2, gelungen true, stufe 'erfolg', ausgezeichnet false, kritFehlschlag false`.
  - 5-en: `[5,5,6,2]`, fünf=true → 3 Erfolge; fünf=false → 1.
  - Ausgezeichnet: `[6,6,6,6,2]` → `ausgezeichnet true`; mit `erprobt:false` → `false`, Erfolge weiter 4.
  - Bonus zählt nicht für Ausgezeichnet: `[6,6,6,2]`, `bonusErfolge:1` → `gesamtErfolge 4, ausgezeichnet false`.
  - Bonus nur bei Gelingen: `[2,3]`, `bonusErfolge:2` → `gesamtErfolge 0, gelungen false`.
  - SG: `[6,2]`, `sg:2` → `gelungen false, stufe 'fehlschlag'`.
  - Krit-Fehlschlag Hälfte: `[1,2]` → true; `[1,2,3]` → false; `[1,1,3]` → true; `[1]` → true.
  - Doppelfall: `[6,6,6,6,1,1,1,1]` → `ausgezeichnet true` **und** `kritFehlschlag true`.
  - Leerer Pool `[]` → `gewuerfelteErfolge 0, gelungen false, kritFehlschlag false`.
  - `zahl('')→0`, `zahl('abc')→0`, `zahl('3')→3`; `gesamtwert('', 2)→2`; `traglast(3,4)→11`; `initiative(2,5)→7`.
  - `wuerfelAnzahl(2, [{art:'wuerfel',wert:-5}])→0`.
  - `rast`: `{st:{aktuell:38,max:40}}`, 3 → 40; `{aktuell:45,max:40}` → 45 (unverändert); `{aktuell:5,max:''}` → 5.
  - `kostenAbziehen(2, 3)` → `{neu:0, reicht:false}`; `(5,3)` → `{neu:2, reicht:true}`.
  - `heldenchronikStufe(0)→'geruecht'`, `69→'geruecht'`, `70→'geschichte'`, `350→'mythos'`.
  - `buffGilt('athletik,zaehigkeit','zaehigkeit')→true`, `buffGilt('alle','musik')→true`, `buffGilt('','musik')→false`.
  - `templateText('a }} b ]] c')` enthält weder `}}` noch `]]`.
  - `quelleParsen('repeating_talentbaeume:-Nx:g3_t2')` → `{art:'talent', section:'repeating_talentbaeume', rowId:'-Nx', slot:'g3_t2'}`.
  - `daten.FERTIGKEITEN.length === 36`, Keys eindeutig.
- [ ] **Step 2:** `npm test -- regeln` → FAIL.
- [ ] **Step 3:** `daten.cjs` und `regeln.cjs` implementieren (Klartext-Skript, kein `import`/`export`).
- [ ] **Step 4:** `npm test` → PASS; `npm run build` → Sheetworker-Script in `build/cva.html` enthält `function auswerten` bzw. das `regeln`-Objekt.
- [ ] **Step 5:** Commit `Spieldaten und Regelfunktionen mit Tests`.

### Task 4: Kopfbereich und Rast

**Files:**
- Create: `source/pug/_kopf.pug`, `source/pug/_mixins.pug` (erste Mixins), `source/scss/_kopf.scss`, `source/js/_rast.js`
- Modify: `source/cva.pug`, `tests/build.test.mjs`

**Interfaces:**
- Consumes: `regeln.rast`, `regeln.zahl`, `daten.RESSOURCEN`.
- Produces: Attribute `stamina…mystik(_max)`, `verletzungen`, `vw` (Standard 1), `rast_wert` (Standard 3), `initiative` (readonly, berechnet in Task 5), `spezies`, `beruf`, `kultur`, `kapitel`, `ep`, `ep_gesamt`, `ap_1…ap_5`, `cp_1…cp_12`; Anzeige-Felder `kopf_<zone>_sr`, `kopf_krit`, `kopf_notiz` (readonly, gespeist in Task 7). Sheetworker `rastHalten()`.

- [ ] **Step 1:** Build-Test ergänzen: `test('Kopfbereich hat alle Ressourcen')` – Attributnamen `attr_stamina`, `attr_stamina_max`, … `attr_mystik_max`, `attr_verletzungen`, `attr_vw`, `attr_rast_wert`, `attr_initiative`, 5× `attr_ap_`, 12× `attr_cp_` vorhanden; `rast_wert` hat `value="3"`.
- [ ] **Step 2:** `npm run build && npm test` → FAIL.
- [ ] **Step 3:** Kopf nach Figma *Entwurf* umsetzen (Layout §6.1). Action-Button „Rast“ → `rastHalten`: liest Ressourcen + Max + `rast_wert`, setzt `regeln.rast(...)`, sendet Chatzeile `&{template:cva} {{name=<Name> rastet}} {{info=+<wert> auf ST, FO, LP, MA, MY}}` (Template-Grundgerüst entsteht in Task 6 – bis dahin reicht `/em`-Ausgabe; in Task 6 umstellen).
- [ ] **Step 4:** Build + Tests → PASS. Im Roll20-Sandbox (oder per Nutzer) prüfen: Rast füllt +3 bis Max.
- [ ] **Step 5:** Commit `Kopfbereich mit Ressourcen und Rast`.

### Task 5: Fertigkeiten-Tab und Berechnungen

**Files:**
- Create: `source/pug/_fertigkeiten.pug`, `source/scss/_tabellen.scss`, `source/js/_berechnungen.js`
- Modify: `source/pug/_mixins.pug` (`+wuerfelKnoepfe(quelle, beschriftung)` – weißer + goldener Würfel als Action-Buttons, Aktionen `wuerfelnDirekt`/`panelOeffnen` mit Quelle), `tests/build.test.mjs`

**Interfaces:**
- Consumes: `daten.FERTIGKEITEN`, `regeln.gesamtwert/initiative/traglast/fuenfZaehlt`.
- Produces: alle Fertigkeits-Attribute (s. Gemeinsame Bezeichner), `initiative`, `traglast`; Funktion `fertigkeitWerte(key, attrs): {gw, fuenfZaehlt, name}` in `_berechnungen.js` für Würfeln/Panel; Mixin `+wuerfelKnoepfe`.

- [ ] **Step 1:** Build-Test: für jeden der 36 Keys existieren `attr_<key>_fw`, `attr_<key>_gw` (readonly), die drei Schalter als Checkboxen mit `title` „Sterbewert/Ausbildung/Prägung <Name>“, zwei Würfelknöpfe mit `title` „<Name> würfeln“ / „<Name> mit Modifikatoren würfeln“.
- [ ] **Step 2:** Build + Test → FAIL.
- [ ] **Step 3:** Tab per Pug-Schleife über `daten.FERTIGKEITEN` erzeugen (4 Blöcke, Layout §6.2, Icons aus `source/assets/`, aktiver Schalter = Surface-Farbe voll, inaktiv = gedimmt). GW per Trigger `calculation` aus `<key>_fw` und Block-Attribut; `reflexe_gw`/`wahrnehmung_gw` → `initiative`, `athletik_gw`/`zaehigkeit_gw` → `traglast`. Zahnrad = Checkbox `<attribut>_anmerkungen`, blendet je Zeile `<key>_notiz` ein.
- [ ] **Step 4:** Build + Tests → PASS; Sichtvergleich mit `docs/design/FertigkeitenTab.png`.
- [ ] **Step 5:** Commit `Fertigkeiten-Tab mit GW, Initiative und Traglast`.

### Task 6: Roll-Template und direktes Würfeln

**Files:**
- Create: `source/pug/_rolltemplate.pug`, `source/scss/_rolltemplate.scss`, `source/js/_wuerfeln.js`
- Modify: `source/js/_rast.js` (Ausgabe über Template), `tests/build.test.mjs`, `tests/regeln.test.mjs`

**Interfaces:**
- Consumes: `regeln.auswerten/schaden/templateText/quelleParsen/kostenAbziehen`, `fertigkeitWerte`.
- Produces:
  - `wurfDatenLaden(quelle): Promise<WurfDaten>` mit `WurfDaten = {quelle, name, fertigkeitKey, fertigkeitName, basisWuerfel, fuenfZaehlt, gs|null, erprobt, kosten:{wert, ressource, abziehen}, beschreibung, typText}` – in dieser Task nur für `fertigkeit:<key>`; spätere Tasks erweitern die `switch`-Zweige.
  - `wurfAusfuehren(daten: WurfDaten, optionen: {mods:Array<{art,wert,name}>, extraWuerfel, extraErfolge, extraSchaden, sg, rpRessource, zusatzKosten:Array<{wert,ressource}>}): Promise<void>` – baut Template-String, `startRoll`, wertet mit `regeln.auswerten` aus, zieht Kosten ab, `finishRoll`.
  - Sheetworker-Aktion `wuerfelnDirekt` (liest Quelle aus dem Button, ruft `wurfAusfuehren(daten, {mods:[], sg:1, …})`).
  - Roll-Template `cva` mit Feldern: `name`, `fertigkeit`, `erfolge` (Inline-Roll, computed = Gesamterfolge, Tooltip zeigt Würfel), `fehlschlag`, `erfolg`, `ausgezeichnet`, `kritfehlschlag` (je `[[0]]`, computed 0/1), `sg` (nur ≠1), `schaden` (nur bei GS), `mods` (Text), `kosten` (Text), `warnung` (Text), `beschreibung`, `info`.
- [ ] **Step 1:** Regeltest: `wurfTemplate(daten, optionen, anzahl)` (reine Hilfsfunktion in `regeln.cjs`) liefert einen String, der `&{template:cva}`, `{{erfolge=[[<anzahl>d6]]}}` und für `daten.name = 'A}}B'` kein rohes `}}` innerhalb des Namens enthält; bei `anzahl 0` `{{erfolge=[[0]]}}` und `{{warnung=Keine Würfel}}`; bei `fertigkeitKey ''` `{{warnung=Keine Fertigkeit gewählt}}`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** `wurfTemplate` + `_wuerfeln.js` + Template-Markup/Styles nach `docs/design/Roll-Template-*.png` (Name, Fertigkeit klein, Kasten „n Erfolge“, Ergebnis-Kasten; bei Doppelfall zwei Kästen). Einzelwürfel nur als Tooltip (Spec §8.3).
- [ ] **Step 4:** `npm test` → PASS, `npm run build`.
- [ ] **Step 5:** Manuell im Roll20-Sandbox (Nutzer): Athletik FW 2, Stärke 1 → 3 Würfel; mit Prägung zählen 5-en; Ergebnisstufen erscheinen. Ergebnis in `docs/roll20-testcheckliste.md` als erste Einträge festhalten.
- [ ] **Step 6:** Commit `Roll-Template und direktes Würfeln`.

### Task 7: Fertigkeiten-Auswahl, Buff- und Kosten-Bausteine, Ausrüstung-Tab

**Files:**
- Create: `source/pug/_picker.pug`, `source/js/_picker.js`, `source/pug/_ausruestung.pug`, `source/scss/_panel.scss` (Overlay-Grundstil, auch für Task 13)
- Modify: `source/pug/_mixins.pug` (`+favoritStern(prefix)`, `+buffFelder(prefix)`, `+kostenFelder(prefix)`, `+fertigkeitWahl(prefix)` = Select über 36 Fertigkeiten + leer), `source/js/_wuerfeln.js` (Zweige `repeating_waffen`, `repeating_magisch` Typ Talisman), `source/js/_berechnungen.js` (W = GW der gewählten Fertigkeit, auch neu berechnen wenn sich ein GW ändert), `tests/build.test.mjs`

**Interfaces:**
- Produces:
  - Globaler Picker: Attribute `picker_offen`, `picker_ziel` (Attributpfad, z. B. `repeating_gaben_-Nx_fertigkeiten`), 36 Checkboxen `picker_<key>` + `picker_alle`; Aktionen `pickerOeffnen(ziel)` (lädt Liste in Checkboxen), `pickerUebernehmen()` (schreibt `fertigkeiten` + `fertigkeiten_anzeige` via `regeln.fertigkeitenAnzeige`), `pickerAbbrechen()`.
  - `+buffFelder(prefix)` erzeugt `<prefix>buff_art`, `buff_wert`, `buff_text`, `fertigkeiten` (hidden), `fertigkeiten_anzeige` (readonly) + Zahnrad → `pickerOeffnen`.
  - `+kostenFelder(prefix)` erzeugt `kosten`, `kosten_ressource` (Select ST/FO/MA/MY/RP), `kosten_abziehen` (Checkbox, Standard an).
  - Ausrüstung: `repeating_waffen` (`name, favorit, ap, pa, gs, rw, gk, kx, modifikatoren, fertigkeit, erprobt, w`), Rüstungszonen `ruestung_<kopf|torso|arme|beine>_<name|sr|gk|kategorie|beschreibung|offen>`, `ruestung_krit`, `ruestung_notiz` (→ spiegeln in `kopf_*`), `repeating_magisch` (`typ` ∈ `talisman|glyphe|artefakt|relikt` + Felder laut Spec §7; Artefakt: `verwendungen_text`, `verwendungen`, `verwendungen_max`), `repeating_verbrauch` (`name, anzahl, beschreibung, offen, favorit`), `anderes`, `ruki`, `dalsin`, `tolvar`, Anzeige `traglast`. Aktion `artefaktBenutzen` (−1 Verwendung, Beschreibung in Chat, bei 0 Warnung).
- [ ] **Step 1:** Build-Tests: alle genannten Attribute/Sections vorhanden; Picker enthält 37 Checkboxen; Typ-Select in `repeating_magisch` mit genau den 4 Werten.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Umsetzen nach `docs/design/AusruestungTab.png`; Typ-Umschaltung per CSS auf verstecktem Typ-Input; Picker als Overlay.
- [ ] **Step 4:** Build + Tests PASS; Sichtvergleich.
- [ ] **Step 5:** Commit `Ausrüstung-Tab mit Fertigkeiten-Auswahl und Typen`.

### Task 8: Gaben-Tab

**Files:**
- Create: `source/pug/_gaben.pug`
- Modify: `source/js/_wuerfeln.js` (Gabe Typ *Text*: Knopf schickt Name + Beschreibung ohne Würfel), `tests/build.test.mjs`

**Interfaces:**
- Produces: `verbilligte_gaben`, `sprachen`, `schriften`, `volksmerkmal_name`, `volksmerkmal_beschreibung`, `volksmerkmal_favorit`, `kulturmerkmal_*` (Name, Favorit, Buff-Felder, Beschreibung), `repeating_gaben` (`typ` ∈ `passiv|text`, Name, Favorit, Buff-Felder, Beschreibung). Aktion `textSenden(quelle)` (gemeinsam mit Task 9).
- [ ] **Step 1:** Build-Test: Attribute vorhanden, `repeating_gaben` Typ-Select mit `passiv|text`.
- [ ] **Step 2:** FAIL → **Step 3:** umsetzen nach `docs/design/GabenTab.png` → **Step 4:** PASS → **Step 5:** Commit `Gaben-Tab`.

### Task 9: Talente-Tab mit Grundzaubern und dynamischen Talentbäumen

**Files:**
- Create: `source/pug/_talente.pug`, `source/js/_talente.js`, `source/scss/_talente.scss`
- Modify: `source/js/_wuerfeln.js` (Zweige Talent `zauber|text`, `repeating_grundzauber`), `source/js/_berechnungen.js` (W der Talente, Leitfertigkeits-FW), `tests/build.test.mjs`

**Interfaces:**
- Produces:
  - `repeating_grundzauber` (`name, dauer, talentbaum, fertigkeit, w, beschreibung, favorit` + `+kostenFelder`).
  - `repeating_talentbaeume` – je Zeile: `name`, `freigeschaltet`, `leitfertigkeit` (Select), `leitfertigkeit_fw` (readonly), `ist_aktiv` (hidden 0/1), `grad<1-5>_offen`, und 18 Slots `g<g>_t<n>_*` mit `typ` (`leer|boni|text|zauber` für Grad 1, 2, 4, 5; Grad 3 fest `passiv` bzw. `leer|passiv`), `name`, `erlernt`, `favorit`, `ap`, `gs`, `rw`, `schadensart`, `fertigkeit`, `w`, `beschreibung` + `+kostenFelder` + `+buffFelder`. Slots: Grad 1–4 je `t1–t4`, Grad 5 `t1–t2`.
  - Globale Attribute `talente_aktiv` (`grundzauber` oder rowId). Aktionen `talentbaumHinzufuegen` (neue Zeile, wird aktiv), `talentbaumWaehlen(rowId)`, `grundzauberWaehlen`, `talentbaumLoeschen(rowId)` (mit Bestätigungs-Checkbox im Zahnrad-Menü).
  - Unter-Tab-Leiste: Grundzauber + eine Schaltfläche pro Baum + „+“. **Technik-Vorgabe:** Bäume als Zeilen einer Repeating Section; Tab-Leiste über CSS-Grid mit `display: contents` auf den Zeilen, Inhalt nur bei `ist_aktiv=1` sichtbar. **Fallback**, falls das in Roll20 nicht sauber rendert: 10 feste Baum-Slots `baum<1-10>_*` mit `baum<n>_vorhanden` – vorher Nutzer informieren.
  - Nicht erlernte Talente: ausgegraut, keine Würfelknöpfe.
- [ ] **Step 1:** Build-Test: Grundzauber-Section vorhanden; in `repeating_talentbaeume` existieren genau 18 Slot-Präfixe (`g1_t1…g4_t4`, `g5_t1`, `g5_t2`), Grad-3-Typ-Select enthält nur `leer`/`passiv`.
- [ ] **Step 2:** FAIL → **Step 3:** umsetzen nach `docs/design/TalenteTab - Talentbaum.png` und `… Grunzauber.png` (Grade einklappbar ▼/▶, zwei Spalten) → **Step 4:** PASS.
- [ ] **Step 5:** Sandbox-Prüfung (Nutzer): Baum anlegen, umbenennen, wechseln, löschen; Talent-Zauber würfeln. In Checkliste ergänzen.
- [ ] **Step 6:** Commit `Talente-Tab mit Grundzaubern und Talentbäumen`.

### Task 10: Bio-Tab

**Files:**
- Create: `source/pug/_bio.pug`
- Modify: `source/js/_berechnungen.js` (`heldenchronik` = `regeln.heldenchronikStufe(ep_gesamt)`), `tests/build.test.mjs`

**Interfaces:**
- Produces: `heldenchronik` (hidden, Key), `persoenlichkeit_1`, `persoenlichkeit_2`, `geschlecht`, `groesse`, `alter`, `aussehen`, `bild_url`, `backstory`, `notizen`.
- [ ] **Step 1:** Build-Test Attribute → **Step 2:** FAIL → **Step 3:** umsetzen nach `docs/design/BackstoryTab.png`, Stufe per CSS auf `heldenchronik` hervorheben (gold); Bild per `+img` wenn K-Scaffold/Roll20 dynamische Bilder erlaubt, sonst nur URL-Feld + Hinweis → **Step 4:** PASS → **Step 5:** Commit `Bio-Tab mit Heldenchronik`.

### Task 11: Kosten, Ressourcen-Abzug und Text-Einträge für alle Eintragsarten

**Files:**
- Modify: `source/js/_wuerfeln.js`, `tests/regeln.test.mjs`

**Interfaces:**
- Consumes: `WurfDaten.kosten`, `regeln.kostenAbziehen`.
- Produces: `kostenAnwenden(kostenListe: Array<{wert, ressource}>, rpRessource): Promise<{text, warnung}>` – RP ohne `rpRessource` wird nicht abgezogen (Text „RP nicht abgezogen“).
- [ ] **Step 1:** Regeltest für reine Hilfe `kostenPlan(kostenListe, rpRessource, ressourcen)` → `{neu:{st:…}, text, warnung}`: `[{wert:1,ressource:'ma'}]`, MA 0 → `warnung 'Ressource reicht nicht (MA)'`, MA bleibt 0; `[{wert:2,ressource:'rp'}]` ohne Wahl → kein Abzug, Text „2 RP (nicht abgezogen)“; mit `rpRessource:'fo'` → FO −2.
- [ ] **Step 2:** FAIL → **Step 3:** implementieren und in `wurfAusfuehren` + `artefaktBenutzen` nutzen (nur wenn `kosten_abziehen` an) → **Step 4:** PASS → **Step 5:** Commit `Ressourcenkosten automatisch abziehen`.

### Task 12: Kampf-Tab mit Zuständen, Standardzaubern und Favoriten

**Files:**
- Create: `source/pug/_kampf.pug`, `source/js/_favoriten.js`
- Modify: `source/pug/_mixins.pug` (`+favoritStern` ruft `favoritUmschalten`), `source/js/_wuerfeln.js` (Spiegelzeilen würfeln über ihre `quelle`), `tests/regeln.test.mjs`, `tests/build.test.mjs`

**Interfaces:**
- Produces:
  - `zustaende` (Textarea, oben im Tab), `repeating_standardzauber` (`name, ap, gs, rw, schadensart, fertigkeit, w, beschreibung` + Würfel).
  - Spiegel-Sections `repeating_fav_waffen|fav_talente|fav_verbrauch|fav_magisch` (umgesetzt als `repeating_favwaffen` usw., Ruling R11), je Zeile `quelle` + die Anzeige-Felder der Quelle (readonly) + `typ_text`.
  - `favoritenAbgleichen(): Promise<void>` – baut alle Spiegel aus allen Quellen mit `favorit=1` neu auf (Reihenfolge = Reihenfolge der Quellen), entfernt verwaiste Zeilen. Wird ausgelöst bei Änderung jedes Favoriten-Sterns, jedes gespiegelten Feldes, beim Löschen von Zeilen und beim Öffnen des Bogens.
  - Reine Hilfe in `regeln.cjs`: `spiegelDiff(soll: Array<{quelle}>, ist: Array<{rowId, quelle}>): {entfernen: rowId[], hinzufuegen: quelle[], aktualisieren: Array<{rowId, quelle}>}`.
  - Gaben/Talente-Spiegel umfasst: Talente aller Bäume (favorisiert), Gaben, Kulturmerkmal, Volksmerkmal, Grundzauber.
- [ ] **Step 1:** Regeltest `spiegelDiff`: soll `[a,b]`, ist `[{r1,a},{r2,c}]` → entfernen `[r2]`, hinzufügen `[b]`, aktualisieren `[{r1,a}]`.
- [ ] **Step 2:** Build-Test: `attr_zustaende` und alle vier Spiegel-Sections existieren; Spiegelfelder sind `readonly`.
- [ ] **Step 3:** FAIL → **Step 4:** umsetzen nach `docs/design/KampfTab.png`; im Spiegel nur Würfelknöpfe und Stern aktiv.
- [ ] **Step 5:** PASS; Sandbox (Nutzer): Waffe favorisieren → erscheint im Kampf-Tab; Name ändern → zieht nach; Waffe löschen → verschwindet; Stern im Kampf-Tab entfernt Favorit an der Quelle.
- [ ] **Step 6:** Commit `Kampf-Tab mit Zuständen und Favoriten`.

### Task 13: Goldenes Wurf-Panel

**Files:**
- Create: `source/pug/_panel.pug`, `source/js/_panel.js`
- Modify: `source/scss/_panel.scss`, `tests/regeln.test.mjs`, `tests/build.test.mjs`

**Interfaces:**
- Consumes: `wurfDatenLaden`, `wurfAusfuehren`, `regeln.buffGilt`, `regeln.wuerfelAnzahl`.
- Produces:
  - Attribute `panel_offen`, `panel_quelle`, `panel_titel`, `panel_basis`, `panel_extra_wuerfel`, `panel_extra_erfolge`, `panel_extra_schaden`, `panel_sg` (Standard 1), `panel_rp_ressource`, `panel_vorschau` (readonly: resultierende Würfelanzahl), `repeating_panelmods` (`name, anzeige, art, wert, aktiv, kosten, kosten_ressource, kosten_abziehen`).
  - Aktionen `panelOeffnen(quelle)`, `panelWuerfeln()`, `panelAbbrechen()`; Vorschau aktualisiert sich bei jeder Änderung.
  - Reine Hilfe `modKandidaten(alleEintraege, fertigkeitKey): Array<Mod>` in `regeln.cjs` – nimmt nur: Talente `boni|passiv` mit `erlernt` in Bäumen mit `freigeschaltet`; Gaben `passiv`; Kulturmerkmal; Magisch `glyphe|relikt`; jeweils `buffGilt(fertigkeiten, key)`; alle `aktiv=false`.
- [ ] **Step 1:** Regeltests `modKandidaten`: nicht erlerntes Passiv-Talent → nicht enthalten; erlerntes in nicht freigeschaltetem Baum → nicht enthalten; Glyphe mit `fertigkeiten:'alle'` → enthalten; Talisman → nicht enthalten; alle Kandidaten `aktiv === false`.
- [ ] **Step 2:** Build-Test: Panel-Attribute vorhanden, `panel_sg` Standard `1`.
- [ ] **Step 3:** FAIL → **Step 4:** umsetzen (Overlay über dem Bogen, Gold-Akzent, Knöpfe „Würfeln“/„Abbrechen“; Boni-Kosten nur bei angehaktem Mod) → **Step 5:** PASS.
- [ ] **Step 6:** Sandbox (Nutzer): goldener Würfel bei Athletik → Panel; Talent anhaken → Vorschau +2; SG 2 → Template zeigt SG; Abbrechen schließt ohne Wurf.
- [ ] **Step 7:** Commit `Goldenes Wurf-Panel mit Modifikatoren`.

### Task 14: Barrierefreiheit, Sichtabgleich, Testcheckliste

**Files:**
- Modify: alle Pug-Partials nach Bedarf, `tests/build.test.mjs`
- Create/Modify: `docs/roll20-testcheckliste.md`

- [ ] **Step 1:** Build-Test `test('jedes Eingabefeld und jeder Knopf ist beschriftet')`: jedes `<input>` (außer `type=hidden`), `<select>`, `<textarea>`, `<button>` hat `title` oder `aria-label` oder ein umschließendes `<label>`.
- [ ] **Step 2:** FAIL → Beschriftungen ergänzen → PASS.
- [ ] **Step 3:** Jeden Tab im Browser gegen `docs/design/*.png` vergleichen; Abweichungen beheben oder in der Checkliste als bewusst notieren (z. B. Zustände, Traglast, Erprobt – nicht im Figma).
- [ ] **Step 4:** `docs/roll20-testcheckliste.md` vervollständigen: je Tab die manuellen Prüfungen aus Spec §12, mit Kästchen zum Abhaken durch das Team.
- [ ] **Step 5:** `npm run build && npm test` → alles PASS; Commit `Barrierefreiheit und Testcheckliste`.

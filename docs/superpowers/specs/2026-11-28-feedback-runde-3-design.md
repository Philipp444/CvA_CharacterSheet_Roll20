# Feedback-Runde 3 – Kurzdesign

Stand: 2026-11-28 · Branch `claude-test` · vom Team freigegeben („Passt so, leg los!“)

Quelle: Team-Feedback nach der Checkliste (Runde 2 bestätigt, Template funktioniert) und Rückfragen im Gespräch.

## Absicht

Kleine Feinschliffe nach der Roll20-Prüfung: Optik im Kopf und in den Tabellen, Begriffe bei Waffen, Schaden im Chat besser sichtbar.

## Ziele

1. **Rast-Knopf** sitzt horizontal und vertikal mittig in seinem Kasten.
2. **Rüstung:** Der Aufklapp-Pfeil bleibt optisch, wo er ist (Zeilenende). In der Tab-Reihenfolge kommt er zuletzt in der Zeile, nach „Kategorie“. Technik wie beim Waffen-Zahnrad (Runde 2, Ansatz A): vorne ein versteckter Spiegel `type=hidden` desselben Attributs als CSS-Haken, die fokussierbare Checkbox hinten am Pfeil. Verbrauchsgegenstände bleiben unverändert.
3. **Standardzauber:** Das Zahnrad-Icon in der Titelzeile (`.sz-kopf .sz-werk`) entfällt.
4. **Waffen „Merkmale“:** Spaltenkopf „Modifikatoren“ heißt „Merkmale“ (Ausrüstung und Kampf-Spiegel), ebenso `title`/`aria-label` des Felds. Attributname `modifikatoren` bleibt (gespeicherte Werte). Das Panel behält „Modifikatoren“.
5. **Waffen standardmäßig erprobt:** Checkbox `erprobt` ist im HTML vorausgewählt. Gilt auch für nie gespeicherte Felder bestehender Waffen (wie bei den Startwerten akzeptiert); bewusst abgehakte bleiben abgehakt.
6. **Template:** Bei gelungener Probe mit GS steht der Schaden als zweiter Kasten im Stil des Erfolge-Kastens (große Zahl, darunter „Schaden“) rechts neben dem Erfolge-Kasten. Ohne Schaden steht der Erfolge-Kasten allein und mittig. Die bisherige Zeile „Schaden: X“ entfällt.
7. **Doku/Checkliste:** Pop-out als Sandbox-Grenze, Fokus-Rückkehr nach dem Panel als bekannte Grenze (Team: „lassen wir erstmal so“), Hinweis: Talent-Boni erscheinen im Panel nur aus freigeschalteten Talentbäumen (Team-Fall war ein nicht freigeschalteter Baum, kein Fehler).

## Nicht-Ziele

- Keine Änderung an der Fokus-Rückkehr nach dem Panel (technisch nicht lösbar ohne Fokussteuerung).
- Keine Umbenennung des Attributs `modifikatoren`.
- Keine Änderung an Verbrauchsgegenständen.

## Ansätze

Für Ziel 2 gibt es nur einen sinnvollen Weg: der versteckte Spiegel, der in Roll20 für AP/CP und die Zahnräder bestätigt ist (`tabindex` und `:has()` sind ausgeschlossen). Für Ziel 6 genügt eine Flex-Reihe um die beiden Kästen im bestehenden Template-CSS. Alle anderen Ziele sind direkte Änderungen.

## Randbedingungen

Wie Runde 2: `build/cva.css` nur ASCII, kein `data:`, kein `**`, kein `@charset`, kein `overscroll-behavior`, kein `eval`; Template-Regeln nur mit Literalfarben; kein `tabindex`, kein `:has()`.

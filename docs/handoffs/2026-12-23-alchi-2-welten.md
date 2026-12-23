# Akkord-Alchemist: Handoff Alchi 2.0, sechs Klangwelten

Stand: 23.12.2026

Dieser Chat hat den Stand aus `docs/handoffs/2026-12-23-alchi-2-knacks.md` weitergebaut. **Nichts davon ist committed oder gepusht.** Der Knacks-Handoff und der ältere Klangphasen-Handoff sind überholt. `docs/HANDOFF.md` ist Stand 14.12. und veraltet.

Maßstab bleibt `docs/ALCHI-2.0.md`. Leitfrage: Würde ich freiwillig noch eine Variante ausprobieren?

## Ziel

Ohne Musiktheorie eine Idee hören, behalten und gezielt verändern. Die Belohnung ist der Klang. Deutsch in der Oberfläche, Englisch in Codekommentaren. Kein Backend, keine DAW.

## Umgesetzt in diesem Chat

### Rhythmus und Tonart

- Jede Welt hat sechs Figuren. `rollWorld` meidet die letzte Tonart und die letzte Anfangsfigur derselben Welt. Eine festgesetzte Tonart gewinnt weiter.
- „Überrasch mich“ bleibt bei einer anderen Welt als zuvor. „Noch eine Idee“ bleibt in der Welt.

### Knacks am Anschlag

- Die Verzögerung liest aus dem unveränderten Original und läuft von vorn nach hinten. Der Ausklang bleibt, der Einsatz wird kurz überblendet.
- Die Gitarrenabsenkung beginnt am Anstieg etwa 8 ms nach dem geschriebenen Einsatz.
- Nils danach: „ok passt so.“ Keine weiteren Hörtests.

### Drei neue Welten

- Nils wollte die Erweiterung und mindestens eine Welt mit Piano. Die Piano-Formung darf nachgezogen werden, falls der Anschlag stört.
- **Fernweh**, Weit & schwebend: Dur, E-Piano, Kontrabass, luftige Lage, langsam, wenige Anschläge.
- **Herzschmerz**, Intim & verletzlich: Moll, Piano, Kontrabass, kompakte Lage, gebrochene Anschläge.
- **Kinomoment**, Groß & dramatisch: Moll, E-Piano, E-Bass, weite Lage, filmischer Puls.
- Streicher und Pad bleiben draußen, weil diese Klänge noch nicht geformt sind.
- Start: „Überrasch mich“ über die volle Breite, darunter die sechs Welten. Unter 820 px zwei Spalten.
- Im isolierten Browser unter `http://[::1]:5173/` starten Fernweh, Herzschmerz und Kinomoment und spielen. Desktop und 390 px zeigen alle sechs Welten.

## Entscheidungen, die weiter gelten

- Herz speichert, Bearbeiten ist eine eigene Aktion.
- Änderungen sollen sofort hörbar sein. Bis zum Wechsel spielt der aktuelle Akkord weiter.
- ABC bleibt Quelle für Wiedergabe, Noten, MIDI und WAV. `chordsOff: true`, 4/4, höchstens zwei Akkorde je Takt.
- Harmonievarianten würfeln den Groove nicht neu. Nur Grooviger darf den Rhythmus ändern.
- Gespeicherte Originale bleiben unverändert.
- Klangregeln folgen dem Instrument, damit spätere Welten dieselben Klänge erben.
- Samples bleiben FluidR3. Wiedergabe und WAV laufen beide über `getAudio`.
- Dunkle Kupferoptik, Vite, Vanilla JS, abcjs, Vitest, IndexedDB.
- Isolierte Browserprüfung über `http://[::1]:5173/`, nicht über die localhost-Session von Nils.
- abcjs cached Noten nur nach Instrument und Tonhöhe, nicht nach Soundfont-URL. Eine zweite Font braucht eine eigene abcjs-Kopie.
- Nicht committen, pushen oder einen weiteren Handoff schreiben ohne ausdrückliches OK.
- Nils will keine weiteren Hörtests in diesem Stand.

## Dateien

Für diesen Chat besonders:

- `src/worlds.js`, `src/worlds.test.js`
- `src/ui.js`
- `src/sound.js`, `src/sound.test.js`
- `src/style.css`

Weiter uncommitted aus der Klangphase, unter anderem `src/audio.js`, `src/discovery.js`, `src/session.js`, `src/workbench.js`, `index.html`, `docs/ALCHI-2.0.md`.

Zuletzt geprüft: 22 Testdateien, 199 Tests grün. Produktionsbuild läuft.

## Offen

- Die Plan-Abnahme von Stufe 1, 20 Überraschungen und mindestens 16 zum Weiterhören, ist nicht durchgeführt. Nils hat die weiteren Hörtests beendet.
- Die drei neuen Welten sind gebaut und technisch gestartet. Eine Hörannahme durch Nils steht nicht aus, weil die Hörtests beendet sind.
- Piano-Spielweise ist im Code, in Herzschmerz jetzt im Hörweg, aber nicht eigens abgenommen. Falls der Anschlag stört, Formung nachziehen.
- Streicher und Pad sind kein Hörweg und noch nicht geformt.
- Stufe 2 im Plan wäre eine weitere Klang-Hörprobe. Die ist durch die Absage der Hörtests nicht der nächste Schritt.
- Als Nächstes im Plan: Stufe 3, durchgehender Flow. Die ist teilweise schon da, weil Gefühlsklicks den Loop weiterlaufen lassen.
- Phase 5 in der Planfassung mit fünf übernommenen Schritten wurde nicht gebaut. Nils will keinen weiteren Verlauf.
- Der Arbeitsstand ist uncommitted auf `main`, letzter Commit `c2e9c4b`.

## Nächster Schritt

Im neuen Chat mit diesem Handoff weitermachen. Ohne neue Hörtests klären, ob als Nächstes committed wird oder Stufe 3, der durchgehende Flow, drankommt.

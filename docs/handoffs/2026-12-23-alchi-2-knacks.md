# Akkord-Alchemist: Handoff Alchi 2.0, Rhythmus, Tonart und Knacks

Stand: 23.12.2026

Überholt durch `docs/handoffs/2026-12-23-alchi-2-welten.md`.

Dieser Chat hat den Stand aus `docs/handoffs/2026-12-23-alchi-2-klangphase.md` weitergebaut. **Nichts davon ist committed oder gepusht.** Der ältere Klangphasen-Handoff ist überholt. `docs/HANDOFF.md` ist Stand 14.12. und veraltet.

Maßstab bleibt `docs/ALCHI-2.0.md`. Leitfrage: Würde ich freiwillig noch eine Variante ausprobieren?

## Ziel

Ohne Musiktheorie eine Idee hören, behalten und gezielt verändern. Die Belohnung ist der Klang. Deutsch in der Oberfläche, Englisch in Codekommentaren. Kein Backend, keine DAW.

## Umgesetzt in diesem Chat

### Rhythmus und Tonart

- Nils: jede Welt hatte einen Rhythmus, der sich wiederholte, und die Ideen klangen ähnlich.
- Jede der drei Welten hat jetzt sechs Figuren statt drei.
- `rollWorld` meidet die letzte Tonart und die letzte Anfangsfigur derselben Welt. Eine festgesetzte Tonart gewinnt weiter.
- „Überrasch mich“ bleibt bei einer anderen Welt als zuvor. „Noch eine Idee“ bleibt in der Welt.
- `src/ui.js` übergibt die letzte Idee je Welt aus der aktuellen Entdeckung und den letzten Würfen.

### Knacks am Anschlag

- Nils hörte einen Mini-Plopp bei E-Piano und Gitarre. Der Ausklang sollte bleiben, Anschlag und Versatz weich werden.
- Die erste Überblendung hat den Sprung nicht beseitigt. Ursache war `delayKeepingTail`: die vorige Note hat die schon vorbereitete Überblendung der nächsten Note erneut verzögert. Am geschriebenen Einsatz entstand ein harter Sprung, bei Bass und E-Piano deutlich größer als im trockenen Sample.
- Die Verzögerung liest jetzt aus dem unveränderten Original und läuft von vorn nach hinten. Der Ausklang bleibt, der Einsatz wird kurz überblendet.
- Die Gitarre spricht etwa 8 ms nach dem geschriebenen Einsatz. Die Absenkung beginnt an diesem Anstieg, nicht am späteren steilsten Sprung, und lässt den vorherigen Ausklang stehen.
- Nils danach: „ok passt so.“ Keine weiteren Hörtests.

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

Weiter uncommitted aus der Klangphase, unter anderem `src/audio.js`, `src/discovery.js`, `src/session.js`, `src/workbench.js`, `index.html`, `src/style.css`, `docs/ALCHI-2.0.md`.

Zuletzt geprüft: 22 Testdateien, 193 Tests grün. Am Aufbruch-Mix lag der Sprung am Akkordeinsatz danach bei etwa 0,008 statt zuvor etwa 0,19.

## Offen

- Die Plan-Abnahme von Stufe 1, 20 Überraschungen und mindestens 16 zum Weiterhören, ist nicht durchgeführt. Nils hat die weiteren Hörtests beendet.
- Fernweh, Herzschmerz und Kinomoment sind noch nicht gebaut. Der Plan wollte sie erst nach überzeugender Unterscheidbarkeit der ersten drei Welten.
- Piano-Spielweise ist gebaut, aber nicht gehört. Streicher und Pad sind kein Hörweg und noch nicht geformt.
- Stufe 2 im Plan wäre eine weitere Klang-Hörprobe. Die ist durch die Absage der Hörtests nicht der nächste Schritt.
- Phase 5 in der Planfassung mit fünf übernommenen Schritten wurde nicht gebaut. Nils will keinen weiteren Verlauf.
- Der Arbeitsstand ist uncommitted auf `main`, letzter Commit `c2e9c4b`.

## Nächster Schritt

Im neuen Chat mit diesem Handoff weitermachen. Ohne neue Hörtests als Nächstes klären, ob Stufe 1 ohne die 20er-Abnahme als erledigt gilt oder ob zuerst committed werden soll.

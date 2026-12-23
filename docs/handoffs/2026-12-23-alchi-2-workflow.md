# Akkord-Alchemist: Handoff Alchi 2.0, aktueller Workflow

Stand: 23.12.2026

Dieser Chat hat den Stand aus `docs/handoffs/2026-12-23-alchi-2-welten.md` weitergebaut. Der Welten-Handoff und die älteren Alchi-2.0-Handoffs sind überholt. `docs/HANDOFF.md` ist Stand 14.12. und veraltet.

Maßstab bleibt `docs/ALCHI-2.0.md`. Leitfrage: Würde ich freiwillig noch eine Variante ausprobieren?

Der Arbeitsstand ist committed und gepusht: `9eeb4f1` auf `main`.

## Ziel

Ohne Musiktheorie eine Idee hören, behalten und gezielt verändern. Die Belohnung ist der Klang. Deutsch in der Oberfläche, Englisch in Codekommentaren. Kein Backend, keine DAW.

## Aktueller Workflow

1. Klangwelt wählen oder „Überrasch mich“.
2. Idee hören. Gefühle erscheinen nach der Weltidee.
3. Akkordgrid: nur manuell ändern, plus Gefühlsklicks. Varianten und Harmonie-Tab bleiben verborgen, weil sie den Weltklang zerstören.
4. Expert auf der Seite: nur Klang und Groove. Sofort hörbar, Loop läuft weiter, kein „Neuer Groove“.
5. Notenblatt sitzt direkt unter dem Grid. Playhead folgt der sichtbaren Partitur.
6. Weiterverwenden: WAV, MIDI, PDF, Simple Brief, Songidee. Briefe kommen aus der aktuellen Idee.

Playbar: Abspielen, Tempo, Speichern, Meine Ideen, Original/Bearbeitung. Kein zweiter Expert-Knopf.

„Eigene Akkordfolge“ im Header ist ausgegraut mit Badge „Coming Soon“. Der Composer bleibt im Code für später.

## Umgesetzt in diesem Chat

- Stufe 6 wurde nicht als volle Werkbank gebaut. Nils wollte Welt, Gefühle, Grid und Expert.
- Klang und Groove wirken sofort. Notenblatt aktualisiert sich automatisch. Tempo sitzt wieder in der Playbar.
- Playhead war nur auf der versteckten Vorschau. Timing hängt jetzt an `#paper`, wenn das Notenblatt offen ist.
- Notenblatt und Umschalter liegen unter dem Grid. Expert bleibt das Ausklappmenü auf der Seite.
- „Eigene Akkordfolge“ zerschoss den Workflow und ist vorerst Coming Soon.
- „Briefe neu“ verlangte Varianten. Live-Export der Discovery-Idee hatte keine Briefdaten. Beides ist an die aktuelle Idee gebunden.
- ABC-Export und die ABC-Ansicht sind raus. ABC bleibt interne Quelle für Wiedergabe, Noten, MIDI, WAV und PDF.

## Entscheidungen, die weiter gelten

- Herz speichert die gehörte Fassung. Original bleibt der erste Stand der Idee.
- Gefühlsklicks warten auf den nächsten Akkord. Klang, Groove und Tempo wechseln sofort.
- ABC bleibt Quelle. `chordsOff: true`, 4/4, höchstens zwei Akkorde je Takt.
- Harmonievarianten würfeln den Groove nicht neu. Nur Grooviger darf den Rhythmus ändern.
- Gespeicherte Originale bleiben unverändert.
- Dunkle Kupferoptik, Vite, Vanilla JS, abcjs, Vitest, IndexedDB.
- Isolierte Browserprüfung über `http://[::1]:5173/`, nicht über die localhost-Session von Nils.
- Nils will keine weiteren Hörtests in diesem Stand.
- Piano-Anschlag nur nachziehen, wenn Nils sagt, dass er stört.

## Dateien

Für diesen Stand besonders:

- `index.html`, `src/ui.js`, `src/style.css`, `src/discovery.js`
- `src/worlds.js`, `src/emotions.js`, `src/sound.js`, `src/audio.js`
- `src/playbar.test.js`, `src/brief.js`

Zuletzt geprüft: 23 Testdateien, 200 Tests grün. Produktionsbuild läuft. Desktop und Handy für Grid, Notenblatt, Playhead, Menü und Weiterverwenden.

## Offen

- „Eigene Akkordfolge“ später wieder einbinden, ohne den Welt-Workflow zu zerlegen.
- Piano-Formung nur, falls der Anschlag stört.
- Streicher und Pad sind kein Hörweg und noch nicht geformt.
- Plan-Abnahmen mit Hörproben sind durch die Absage der Hörtests nicht der nächste Schritt.
- `docs/ALCHI-2.0.md` beschreibt noch die ursprünglichen Etappen, nicht den späteren Grid-/Expert-Schnitt.

## Nächster Schritt

Im neuen Chat mit diesem Handoff weitermachen. Als Nächstes klären, ob die Oberfläche so bleibt oder „Eigene Akkordfolge“ wieder drankommt.

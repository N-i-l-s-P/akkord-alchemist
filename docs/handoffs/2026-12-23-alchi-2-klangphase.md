# Akkord-Alchemist: Handoff Alchi 2.0, hörbare Klangphase

Stand: 23.12.2026

Überholt durch `docs/handoffs/2026-12-23-alchi-2-knacks.md`.

Dieser Chat hat Alchi 2.0 weitergebaut. **Nichts davon ist committed oder gepusht.** `docs/HANDOFF.md` ist Stand 14.12. und veraltet. Die älteren Handoffs `docs/handoffs/2026-12-23-alchi-2-gefuehle.md`, `docs/handoffs/2026-12-23-alchi-2-stand.md` und `docs/handoffs/2026-12-23-alchi-2-klang.md` sind überholt. Der ChordForge-Handoff `docs/handoffs/2026-12-23-chordforge-ideen.md` ist nicht der aktuelle App-Stand.

Maßstab bleibt `docs/ALCHI-2.0.md`. Leitfrage: Würde ich freiwillig noch eine Variante ausprobieren?

## Ziel

Ohne Musiktheorie eine Idee hören, behalten und gezielt verändern. Die Belohnung ist der Klang. Deutsch in der Oberfläche, Englisch in Codekommentaren. Kein Backend, keine DAW.

## Umgesetzt

### Einstieg, Hören und Ideen

- Start: „Wie soll deine Musik klingen?“, Überrasch mich, drei Welten, Meine Ideen.
- Sessions, Backups, Einführung und eigene Akkordfolge liegen im Menü.
- Hören: Name, Visualisierung, Pause, Herz, Noch eine Idee, Vorige Idee, Bearbeiten. Keine BPM, keine Taktzahlen.
- Herz speichert genau die gehörte Idee und öffnet die Werkbank nicht. Namen sind eindeutig, z. B. Mitternacht 01 / 02.
- Meine Ideen zeigt zuerst Name, Anhören, Bearbeiten. A/B, Verschmelzen, Export, Umbenennen und Verlauf liegen unter Mehr.
- Meine Ideen öffnet sich auch aus der Playbar als eigenes Modal. Loop und Bearbeitung bleiben darunter. Schließen kehrt zurück.
- Sind die Klangwelten sichtbar und wählbar, bleibt „Klangwelt wechseln“ verborgen.
- Der Kernablauf wurde mehrfach durchgespielt und von Nils angenommen.
- Die Werkbank ist im jetzigen Stand nicht der Hörweg. Weltklänge sind E-Piano und Gitarre.

### Tempo

- Eine Idee, ein Tempo. Entdecken hat keinen Temporegler; die Welt bringt ihre BPM.
- In der Bearbeitung gibt es einen Regler von Langsamer bis Schneller mit BPM-Anzeige.
- Die Playbar zeigt das Tempo dessen, was wirklich spielt.
- Groove besitzt kein Tempo mehr. Die frühere Bewegung heißt Rhythmusdichte.
- Tempo ändert nur die Q-Zeile. Groove und gespeichertes Original bleiben.

### Emotionale Bearbeitung

- Gefühle erscheinen erst nach Bearbeiten.
- Acht Gefühle, sofort hörbar, Wechsel am nächsten Akkord oder Takt, höchstens drei Stufen.
- Außer Grooviger ändern Gefühlsklicks nur Akkorde. Grooviger darf den Rhythmus verdichten, nicht den Klang.
- Nach dem letzten Gefühlsklick nimmt ein kleiner Pfeil auf diesem Knopf eine Stufe zurück.
- Nils hat die Gefühle gehört: die Änderungen sind subtil, die Richtung ist hörbar. Phase 4 ist angenommen.
- Unter Feinabstimmung liegt nur das Akkordraster. Sperren nutzen ein kleines Schloss.
- Original/Bearbeitung in der Playbar folgt dem Akkordraster. Während Original gewählt ist, ist das Raster nur lesbar.

### Playbar und Verlauf

- Kein zusätzlicher Zurück-Schritt in der Playbar. Der Gefühls-Rückgängig bleibt am Gefühlsknopf.
- „Original übernehmen“ und „Bearbeitung zurückholen“ sind verborgen. Die Knöpfe bleiben im DOM.
- Nils will keinen weiteren Verlauf. Behalten und Zurückholen laufen über Herz und Meine Ideen.
- „Zuletzt ausprobiert“ unter Meine Ideen → Mehr speichert die letzten fünf Würfe, keine Gefühlsklicks.

### Klang

- Blindprobe Piano und E-Piano: FluidR3 GM gegen Musyng Kite. Nils bevorzugte den bisherigen FluidR3-Klang. Die App wurde nicht umgestellt.
- Samples bleiben FluidR3. Wiedergabe und WAV laufen beide über `getAudio`.
- Nach dem Synth kommt kurzer Raum. E-Piano bekommt mehr Raum und etwas mehr Weite, Gitarre bleibt trockener. Andere Programme bekommen einen mittleren Raum.
- Nils: der Hall ist hörbar.
- Balance hängt an Instrument und Bass, nicht am Weltnamen. Fingerbass 33 wird gestützt. Synth-Bass 43 mit E-Piano bleibt unverändert.
- Weite Gitarrenlage öffnet nach unten. Die oberste Gitarrenstimme springt nicht mehr eine Oktave hoch.
- Nils: Bass und Gitarre passen nach dieser Korrektur.
- E-Piano: weicherer Anschlag, wenige Millisekunden Versatz, leichte Phrasenform. Nils: passt.
- Bass: etwas festerer Anschlag und wenige Millisekunden Versatz. Gitarre: weicherer Anschlag, bleibt trocken. Nils: passt.
- Länge bleibt gleich, damit Loop und Takt nicht verrutschen. Ein heißer Mix wird auf Peak 0,95 begrenzt.
- ABC, Groove und MIDI bleiben die Notenquelle. Die Spielweise sitzt im Audiopuffer, MIDI bleibt unverändert.
- Piano hat dieselbe Art Spielweise schon im Code, wurde aber nicht gehört. Nils kann Piano aktuell nicht anhören, deshalb ist das zurückgestellt.
- Die Probe-Seite `klangprobe.html` ist nur Hörhilfe, nicht der App-Klang.

## Entscheidungen, die weiter gelten

- Herz speichert, Bearbeiten ist eine eigene Aktion.
- Änderungen sollen sofort hörbar sein. Bis zum Wechsel spielt der aktuelle Akkord weiter.
- ABC bleibt Quelle für Wiedergabe, Noten, MIDI und WAV. `chordsOff: true`, 4/4, höchstens zwei Akkorde je Takt.
- Harmonievarianten würfeln den Groove nicht neu. Nur Grooviger darf den Rhythmus ändern.
- Gespeicherte Originale bleiben unverändert.
- Klangregeln folgen dem Instrument, damit spätere Welten dieselben Klänge erben.
- Dunkle Kupferoptik, Vite, Vanilla JS, abcjs, Vitest, IndexedDB.
- Isolierte Browserprüfung über `http://[::1]:5173/`, nicht über die localhost-Session von Nils.
- abcjs cached Noten nur nach Instrument und Tonhöhe, nicht nach Soundfont-URL. Eine zweite Font braucht eine eigene abcjs-Kopie.
- Nicht committen, pushen oder einen weiteren Handoff schreiben ohne ausdrückliches OK.

## Dateien

Neu oder für diesen Stand wichtig:

- `src/emotions.js`, `src/emotions.test.js`
- `src/tempo.js`, `src/tempo.test.js`
- `src/sound.js`, `src/sound.test.js`, `src/audio.js`
- `src/arrange.js`, `src/quality.js`, `src/worlds.js`
- `src/discovery.js`, `src/session.js`, `src/workbench.js`
- `src/ui.js`, `index.html`, `src/style.css`
- `klangprobe.html`, `src/klangprobe.js`, `src/klangprobe-page.js`
- `docs/ALCHI-2.0.md`

Zuletzt geprüft: 22 Testdateien, 181 Tests grün. Nils hat Raum, Balance, E-Piano, Bass und Gitarre gehört und angenommen.

## Offen

- Piano-Hörprobe, sobald Piano wieder hörbar ist. Die Spielweise ist gebaut, aber nicht abgenommen.
- Streicher und Pad sind in der Werkbank wählbar, aktuell aber kein Hörweg. Noch nicht geformt.
- Phase 5 in der Planfassung mit fünf übernommenen Schritten wurde nicht gebaut. Nils will keinen weiteren Verlauf.
- Weitere Welten, Songskizze und Erstkontakt mit neuen Personen sind spätere Etappen.
- Der Arbeitsstand ist uncommitted auf `main`, letzter Commit `c2e9c4b`.

## Nächster Schritt

Im neuen Chat mit diesem Handoff weitermachen. Die hörbaren Weltklänge sind angenommen. Piano, Streicher und Pad erst wieder anfassen, wenn diese Klänge erreichbar sind.

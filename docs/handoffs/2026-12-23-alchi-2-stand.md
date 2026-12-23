# Akkord-Alchemist: Handoff Alchi 2.0, aktueller Stand

Stand: 23.12.2026

Dieser Chat hat Alchi 2.0 weitergebaut. **Nichts davon ist committed oder gepusht.** `docs/HANDOFF.md` ist Stand 14.12. und veraltet. Der ältere Handoff `docs/handoffs/2026-12-23-alchi-2-gefuehle.md` beschreibt die Gefühle vor den späteren Hörkorrekturen. Der ChordForge-Handoff `docs/handoffs/2026-12-23-chordforge-ideen.md` ist nicht der aktuelle App-Stand.

Maßstab bleibt `docs/ALCHI-2.0.md`. Leitfrage: Würde ich freiwillig noch eine Variante ausprobieren?

## Ziel

Ohne Musiktheorie eine Idee hören, behalten und gezielt verändern. Die Belohnung ist der Klang. Deutsch in der Oberfläche, Englisch in Codekommentaren. Kein Backend, keine DAW.

## Umgesetzt

### Einstieg und Hören

- Start: „Wie soll deine Musik klingen?“, Überrasch mich, drei Welten, Meine Ideen.
- Sessions, Backups, Einführung und eigene Akkordfolge liegen im Menü.
- Hören: Name, Visualisierung, Pause, Herz, Noch eine Idee, Vorige Idee, Bearbeiten. Keine BPM, keine Taktzahlen.
- Herz speichert genau die gehörte Idee und öffnet die Werkbank nicht. Namen sind eindeutig, z. B. Mitternacht 01 / 02.
- Meine Ideen zeigt zuerst Name, Anhören, Bearbeiten. A/B, Verschmelzen, Export, Umbenennen und Verlauf liegen unter Mehr.
- Vorige Idee holt den früheren Vorschlag ohne neue Nummer. Eine andere Welt zu hören zerstört eine bestehende Bearbeitung nicht.
- Sind die Klangwelten sichtbar und wählbar, bleibt „Klangwelt wechseln“ verborgen. Nach der Weltwahl erscheint der Knopf wieder.

### Tempo

- Eine Idee, ein Tempo. Entdecken hat keinen Temporegler; die Welt bringt ihre BPM.
- In der Bearbeitung gibt es einen Regler von Langsamer bis Schneller mit BPM-Anzeige.
- Die Playbar zeigt das Tempo dessen, was wirklich spielt. Beim Originalvergleich steht „Original · … BPM“.
- Groove besitzt kein Tempo mehr. Die frühere Bewegung heißt Rhythmusdichte. Ein dichter Groove bei 70 BPM ist gültig.
- Tempo ändert nur die Q-Zeile. Groove und gespeichertes Original bleiben. Pause setzt an derselben Schlagposition fort.
- `src/tempo.js`: ABC-Tempo gewinnt gegen veraltete Metadaten.

### Emotionale Bearbeitung

- Gefühle erscheinen erst nach Bearbeiten, nicht schon beim Hören.
- Acht Gefühle: Melancholischer, Hoffnungsvoller, Verträumter, Dramatischer, Grooviger, Intimer, Epischer, Überraschender.
- Ein Klick wirkt sofort. Der aktuelle Akkord läuft im Loop weiter, die neue Fassung setzt am nächsten Akkord oder Takt ein.
- Dasselbe Gefühl verstärkt sich höchstens drei Stufen. Danach bleibt der Knopf stehen. Verschiedene Gefühle sind kombinierbar.
- Außer Grooviger ändern Gefühlsklicks nur Akkorde. Instrument, Lage, Bassklang und Groove bleiben. Grooviger darf den Rhythmus verdichten, nicht den Klang.
- Nach dem letzten Gefühlsklick nimmt ein kleiner Pfeil oben rechts auf diesem Knopf eine Stufe zurück. Der nächste Klick darf eine andere Akkordvariante wählen.
- Tempo und gesperrte Takte bleiben. Original bleibt vergleichbar und unverändert.
- Stufen stehen in `live.emotions`, `emotionSkip` und `emotionTrail` und überstehen ein Neuladen.

### Feinabstimmung

- Unter Feinabstimmung liegt nur das Akkordraster. Variante und die technischen Werkzeuge bleiben im DOM, sind aber verborgen, damit eine Variantenwahl die gehörte Idee nicht zerstört.
- Sperren nutzen ein kleines Schloss statt der Raute. Hilfe: „Schloss sperrt den Takt · Klick zum Hören · Doppelklick zum Ändern“.

## Entscheidungen, die weiter gelten

- Herz speichert, Bearbeiten ist eine eigene Aktion.
- Änderungen sollen sofort hörbar sein. Bis zum Wechsel spielt der aktuelle Akkord weiter.
- ABC bleibt Quelle für Wiedergabe, Noten, MIDI und WAV. `chordsOff: true`, 4/4, höchstens zwei Akkorde je Takt.
- Harmonievarianten würfeln den Groove nicht neu. Nur Grooviger darf den Rhythmus ändern.
- Gespeicherte Originale bleiben unverändert.
- Dunkle Kupferoptik, Vite, Vanilla JS, abcjs, Vitest, IndexedDB.
- Isolierte Browserprüfung über `http://[::1]:5173/`, nicht über die localhost-Session von Nils.
- Nicht committen, pushen oder einen weiteren Handoff schreiben ohne ausdrückliches OK.

## Dateien

Neu oder für diesen Stand wichtig:

- `src/emotions.js`, `src/emotions.test.js`
- `src/tempo.js`, `src/tempo.test.js`
- `src/discovery.js`, `src/worlds.js`, `src/session.js`, `src/workbench.js`
- `src/ui.js`, `index.html`, `src/style.css`
- `docs/ALCHI-2.0.md`

Zuletzt geprüft: 19 Testdateien, 161 Tests grün. Desktop und 360 px für den Klangwelt-Wechsel ohne sichtbaren Wechselknopf. Frühere Prüfungen für Vereinfachung, Tempo, Gefühle und Akkordraster. Test-Sessions danach gelöscht.

## Offen

- Nils hört die Gefühle nach der Akkord-Korrektur: trifft die Richtung, bleibt die Idee erkennbar, bleibt der Klang stehen?
- Phase 3 ist für Gefühlsklicks teilweise da, aber noch nicht als eigener durchgehender Wechsel für alle Änderungen abgenommen.
- Phase 5 fehlt: Vorschau mit Gefällt mir / Noch eine / Zurück, Original plus fünf übernommene Schritte.
- Klangqualität, weitere Welten, Songskizze und Erstkontakt mit neuen Personen sind spätere Etappen.
- Der Arbeitsstand ist uncommitted auf `main`, letzter Commit `c2e9c4b`.

## Nächster Schritt

Nils hört zwei, drei Gefühlsklicks nach der Akkord-Korrektur. Wenn Richtung und Klang stimmen, als Nächstes Phase 5: sicher experimentieren, ohne die gerade vereinfachte Oberfläche wieder zu überladen.

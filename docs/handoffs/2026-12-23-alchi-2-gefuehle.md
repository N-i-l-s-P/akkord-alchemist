# Akkord-Alchemist: Handoff Alchi 2.0, Vereinfachung und Gefühle

Stand: 23.12.2026

Dieser Chat hat Alchi 2.0 weitergebaut. **Nichts davon ist committed oder gepusht.** `docs/HANDOFF.md` ist Stand 14.12. und veraltet. Der ältere ChordForge-Handoff `docs/handoffs/2026-12-23-chordforge-ideen.md` beschreibt nur den Vergleich, nicht den aktuellen App-Stand.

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

### Tempo

- Eine Idee, ein Tempo. Entdecken hat keinen Temporegler; die Welt bringt ihre BPM.
- In der Bearbeitung gibt es einen Regler von Langsamer bis Schneller mit BPM-Anzeige.
- Die Playbar zeigt das Tempo dessen, was wirklich spielt. Beim Originalvergleich steht „Original · … BPM“.
- Groove besitzt kein Tempo mehr. Die frühere Bewegung heißt Rhythmusdichte. Ein dichter Groove bei 70 BPM ist gültig.
- Tempo ändert nur die Q-Zeile. Groove und gespeichertes Original bleiben. Pause setzt an derselben Schlagposition fort.
- `src/tempo.js`: ABC-Tempo gewinnt gegen veraltete Metadaten.

### Emotionale Bearbeitung

Freigegeben und umgesetzt:

- Gefühle erscheinen erst nach Bearbeiten, nicht schon beim Hören.
- Zuerst die acht Gefühle: Melancholischer, Hoffnungsvoller, Verträumter, Dramatischer, Grooviger, Intimer, Epischer, Überraschender.
- Harmonie, Klang, Groove, Songform, Akkordraster und Sperren liegen unter Feinabstimmung, zunächst zugeklappt.
- Ein Klick wirkt sofort. Der aktuelle Akkord läuft im Loop weiter, die neue Fassung setzt am nächsten Akkord oder Takt ein.
- Dasselbe Gefühl verstärkt sich höchstens drei Stufen. Danach bleibt der Knopf stehen.
- Verschiedene Gefühle sind kombinierbar.
- Jedes Gefühl hat eine feste Rezeptur aus Harmonie, Groove und Klang. Nur wenige passende Stellen ändern sich. Die Akkordgrundtöne bleiben bei den geprüften Schritten erhalten.
- Tempo und gesperrte Takte bleiben. Original bleibt vergleichbar und unverändert.
- Stufen stehen in `live.emotions` und überstehen ein Neuladen.

Hörprobe durch Nils steht noch aus: Richtung erkennen und Ausgangsidee wiedererkennen.

## Entscheidungen, die weiter gelten

- Herz speichert, Bearbeiten ist eine eigene Aktion.
- Änderungen sollen sofort hörbar sein. Bis zum Wechsel spielt der aktuelle Akkord weiter.
- ABC bleibt Quelle für Wiedergabe, Noten, MIDI und WAV. `chordsOff: true`, 4/4, höchstens zwei Akkorde je Takt.
- Harmonievarianten würfeln den Groove nicht neu. Ein Gefühl darf Groove und Klang gezielt ändern.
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

Zuletzt geprüft: 19 Testdateien, 158 Tests grün. Produktionsbuild erfolgreich. Desktop und 360 px für Vereinfachung, Tempo und Gefühle geprüft. Test-Sessions danach gelöscht.

## Offen

- Nils hört die Gefühle: trifft die Richtung, bleibt die Idee erkennbar?
- Phase 3 ist für Gefühlsklicks teilweise da, aber noch nicht als eigener durchgehender Wechsel für alle Änderungen abgenommen.
- Phase 5 fehlt: Vorschau mit Gefällt mir / Noch eine / Zurück, Original plus fünf übernommene Schritte.
- Klangqualität, weitere Welten, Songskizze und Erstkontakt mit neuen Personen sind spätere Etappen.
- Der Arbeitsstand ist uncommitted auf `main`, letzter Commit `c2e9c4b`.

## Nächster Schritt

Nils hört zwei, drei Gefühlsklicks. Wenn die Richtung stimmt, als Nächstes Phase 5: sicher experimentieren, ohne die gerade vereinfachte Oberfläche wieder zu überladen.

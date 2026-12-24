# Akkord-Alchemist: Handoff Alchi 2.0, Ideenboard und Export

Stand: 24.12.2026

Dieser Chat hat den Stand aus `docs/handoffs/2026-12-23-alchi-2-workflow.md` weitergebaut. Der Workflow-Handoff und die älteren Alchi-2.0-Handoffs sind überholt. `docs/HANDOFF.md` ist Stand 14.12. und veraltet.

Maßstab bleibt `docs/ALCHI-2.0.md`. Leitfrage: Würde ich freiwillig noch eine Variante ausprobieren?

Der Arbeitsstand ist committed: `8bf7cbd` auf `main`. Direkt davor liegen die Loop-, Playbar-, Expert- und Groove-Lock-Commits `06b7c0c`, `b27c881`, `cf3ec46`.

## Ziel

Ohne Musiktheorie eine Idee hören, behalten und gezielt verändern. Die Belohnung ist der Klang. Deutsch in der Oberfläche, Englisch in Codekommentaren. Kein Backend, keine DAW.

## Aktueller Workflow

1. Klangwelt wählen oder „Überrasch mich“. Jede Weltidee hat fest 8 Takte.
2. Idee hören. Gefühle erscheinen nach der Weltidee.
3. Akkordgrid: nur manuell ändern, plus Gefühlsklicks. Varianten und Harmonie-Tab bleiben verborgen.
4. Expert auf der Seite: Klang und Groove nebeneinander. Sofort hörbar, Loop läuft weiter. Groove-Halten heißt nur Figur und Bass plus Schloss.
5. Notenblatt sitzt direkt unter dem Grid. Playhead folgt der sichtbaren Partitur.
6. Weiterverwenden nur in „Meine Ideen“: Export öffnen, Ideen anhaken, dann WAV, MIDI, PDF und Briefe.

Playbar: kompakt in Entdecken und Bearbeiten. Ein Play/Pause, „Ab Beginn“, Tempo, Speichern, Meine Ideen, Original/Bearbeitung. Kein zweiter Expert-Knopf.

Unter der Wellenform läuft eine Lichtleiste im Tempo. Volle Schläge sind größer.

„Eigene Akkordfolge“ im Header bleibt ausgegraut mit Badge „Coming Soon“.

## Umgesetzt seit dem Workflow-Handoff

- Loop war an der Mini-Pause durch den abcjs-Fade von 200 ms. Der nächste Durchlauf startet an der musikalischen Länge, der Fade-Schwanz überlappt.
- „Diese Idee merken“ sitzt neben der Wellenform. Umbenennen einer gespeicherten Idee gilt überall.
- Ideenboard: Vorschau stoppt beim Schließen, außer bei Bearbeiten. Tempo und Instrument stehen in der Zeile wie unter Mehr.
- Verschmelzen sitzt neben Export: zwei Ideen zufällig, nur Klang und Groove, neue Idee speichern. A/B-Hören und „Wurf wählen“ sind weg.
- Der Button hieß Mehr und heißt jetzt Export. Unter Export liegen nur Exportfunktionen.
- Weiterverwenden lag doppelt auf der Werkbank. Die Section bleibt nur im Ideenboard, nach Export und mit angehakter Idee.
- Simple Brief und Songidee haben kleine Infobadges: Suno Simple Mode bzw. Mastermind.
- Einzel-PDF öffnete den Druckdialog; Speichern als PDF schrieb eine leere Datei mit Host-Titel. Einzel- und Mehrfach-PDF laden jetzt eine echte Datei herunter.
- „Export & Weiterverarbeitung“ war ausklappbar. Der Block bleibt dauerhaft sichtbar. Die Brieftexte selbst bleiben ausklappbar.
- Weltideen waren 4 oder 8 Takte. Neue Würfe nehmen immer die volle 8-Takt-Phrase. Gespeicherte 4-Takt-Ideen bleiben, bis eine neue Weltidee kommt.
- Playbar in der Bearbeitung war wieder die volle Transportleiste. Sie bleibt kompakt. Erster Bearbeiten-Loop nutzt die musikalische Länge, nicht die Fade-Dauer.
- Expert-Reiter Klang und Groove stehen mobil nebeneinander.

## Entscheidungen, die weiter gelten

- Herz speichert die gehörte Fassung. Original bleibt der erste Stand der Idee.
- Gefühlsklicks warten auf den nächsten Akkord. Klang, Groove und Tempo wechseln sofort.
- ABC bleibt interne Quelle. `chordsOff: true`, 4/4, höchstens zwei Akkorde je Takt.
- Harmonievarianten würfeln den Groove nicht neu. Nur Grooviger darf den Rhythmus ändern.
- Gespeicherte Originale bleiben unverändert.
- Dunkle Kupferoptik, Vite, Vanilla JS, abcjs, Vitest, IndexedDB.
- Isolierte Browserprüfung über `http://[::1]:5173/`, nicht über die localhost-Session von Nils.
- Nils will keine weiteren Hörtests in diesem Stand.
- Piano-Anschlag nur nachziehen, wenn Nils sagt, dass er stört.
- Taktart bleibt 4/4 im Weltfluss. Andere Taktarten später höchstens in „Eigene Akkordfolge“ oder als eigene Welt. Taktzahl 4/8 später optional, Standard bleibt 8.

## Dateien

Für diesen Stand besonders:

- `index.html`, `src/ui.js`, `src/style.css`
- `src/worlds.js`, `src/loop.js`, `src/audio.js`
- `src/playbar.test.js`, `src/worlds.test.js`, `src/pdf.js`

Zuletzt geprüft: 24 Testdateien, 218 Tests grün. Board-Export, dauerhaft sichtbare Exportwerkzeuge, Briefbadges und PDF-Download auf Desktop und Handy über `[::1]`.

## Offen

- „Eigene Akkordfolge“ später wieder einbinden, ohne den Welt-Workflow zu zerlegen.
- Andere Taktarten und optionale Taktzahl 4/8 nicht in den aktuellen Weltfluss legen.
- Piano-Formung nur, falls der Anschlag stört.
- Streicher und Pad sind kein Hörweg und noch nicht geformt.
- Plan-Abnahmen mit Hörproben sind durch die Absage der Hörtests nicht der nächste Schritt.
- `docs/ALCHI-2.0.md` beschreibt noch die ursprünglichen Etappen, nicht den späteren Grid-/Expert-Schnitt.

## Nächster Schritt

Im neuen Chat mit diesem Handoff weitermachen. Als Nächstes klären, ob die Oberfläche so bleibt oder „Eigene Akkordfolge“ wieder drankommt.

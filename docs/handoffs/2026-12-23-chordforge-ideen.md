# Akkord-Alchemist: Handoff ChordForge-Ideen

Stand: 23.12.2026

Dieser Chat hat ChordForge Studio Pro (Klangfix R2) mit dem Alchi verglichen und Ideen für mehr Flexibilität entwickelt. **Noch nichts davon ist umgesetzt.** Der nächste Chat soll mit der Umsetzung beginnen — nach kurzem Product Judgment und Nils’ OK, nicht alles auf einmal.

`docs/HANDOFF.md` ist Stand 14.12. und kennt Palette, Scratchbox und ZIP nicht. Für den aktuellen App-Stand gilt dieses Dokument.

## Ziel

Laien und Musiker erzeugen aus Akkordfolgen abwechslungsreiche Varianten. Der Alchi bleibt ein Ideengenerator, keine DAW.

Leitgedanke der nächsten Arbeit:

**Was gefällt, bleibt. Nur das andere wird neu erfunden.**

Weniger vom Zufall abhängig sein, ohne auf Überraschungen zu verzichten.

## Prinzipien (unverändert)

- Kein Backend. KI nur BYOK, falls später nötig.
- Minimalistische Oberfläche, Bedienung ohne Musiktheorie.
- UI-Texte Deutsch, Code-Kommentare Englisch.
- Pipeline: Varianten entstehen erst nach bewusster Übernahme; Einstellungen feuern nicht still neu.
- ChordForge: Ideen und Daten unter der Haube, keine Studio-UI übernehmen.
- Bestehendes Designsystem bewahren (Tokens, eine Hauptaktion je Job).
- ABC bleibt Quelle für Noten, Ton, MIDI, WAV (Grid-Akkord-Preview nutzt eigenes Kurz-ABC).
- abcjs überall `chordsOff: true`.
- Nur 4/4, keine Melodie, kein Schlagzeug.
- `generate()` / Varianten-Würfeln ändert den Groove nicht.
- Färbung/Weirdness ändern die Anzeige erst nach Button.

## Projekt / Git

- Repo: [N-i-l-s-P/akkord-alchemist](https://github.com/N-i-l-s-P/akkord-alchemist)
- Live: https://akkord-alchemist.vercel.app
- Branch: `main`, zuletzt `c2e9c4b` — *Add scale palette, keeper box, and sharper multi-export* (bereits gepusht)
- Stack: Vite, Vanilla JS, abcjs 6.4.4, Vitest. Kein Backend.
- Dev: `npm run dev -- --open` → http://localhost:5173
- Tests zuletzt: 76 grün. Nach jeder Umsetzung `npm test` und bei UI-Änderung Browser-Smoke.
- ChordForge-Quelle (nur lesen, liegt **außerhalb** des Repos): `/Users/nilspocklitz/Desktop/ChordForge_STUDIO_PRO_KLANGFIX_R2.html` (~70 262 Zeilen)

## Aktueller App-Stand (`c2e9c4b`)

Pipeline:

1. **Akkorde** — Familie + Länge + optionales „Eher so“ → Würfelsymbol, **Aus Skala…**, MIDI laden, oder tippen. Dann **Varianten erzeugen**.
2. **Skalen-Palette** (Modal) — Basiston, Skala (Dur/Moll/modale Skalen), Raster Triaden/Septimen. Klick vorhören, Anhängen in Entwurfszeile, **Ins Feld** übernimmt gültige Folge. Manuelle Eingabe bleibt, Palette minimiert ungültige Symbole.
3. **Varianten** — Klangstil, Weirdness, optionale Extra-Würze. **Neu würfeln**, Ergebnis-Dropdown, Grid mit Sperren.
4. **Klang** — nur Instrument (Piano, E-Piano, Gitarre, Streicher, Pad).
5. **Groove** — Bewegung, Tempo, **Neuer Groove**. Player Play/Stop/Loop.
6. **Noten** + **Merken**.
7. **Gemerkt** — bis 10 Entwürfe. Play startet/stoppt. Löschen während Wiedergabe stoppt. Checkbox = Exportquelle. Ohne Haken gilt der aktuelle Entwurf.
8. **Export** — WAV (1/2/4 Durchläufe), MIDI, PDF, ABC. Ab 2 Haken ZIP. Dateiname `akkord-alchemist-wav.zip` usw. Briefe: Simple Brief → Suno, Songidee → Mastermind.
9. **Alles neu würfeln**.

Module: `theory`, `arrange`, `audio`, `export`, `zip`, `pdf`, `presets`, `brief`, `locks`, `tricks`, `midi`, `palette`, `keeper`, `ui`.

### Grid / Locks

- Ein Input pro Takt. Doppelakkord: `Am F` / `Am, F`.
- ◇/◆ sperrt; Inhalt bleibt bei Folge-/Varianten-Würfeln.
- Einfachklick: Akkord-Preview ohne Groove. Doppelklick: bearbeiten.
- Würfel max. 32 Takte, freie Folge Soft-Cap 64.

### Briefs

- Deterministisch, kein KI.
- Suno-Brief: BPM statt „mittlerer Entwurf“; kein Hinweis auf späteren Gesang.
- Snapshot kommt nur aus dem **aktuellen** Entwurf (`snapshot()` in `src/ui.js`), nicht aus einem gemerkten Exportziel.

### Groove heute

- 8 Achtel-Slots pro Takt. Zeichen: `x` Akkord, `0`–`3` Einzelton, `-` halten, `.` Pause. Bass: `R`/`F`/`O`/`A`.
- Pool nach letzter Erweiterung grob: ruhig 20/12, mittel 21/12, lebhaft 20/12 (Oberstimme/Bass), 12 Fills.
- `newGroove` wählt `up`, `alt`, `bass`, `fill` unabhängig (`src/arrange.js` 280–292). Letzte Muster werden nicht ausgeschlossen.
- Starres Schema: Takt 0/2 = `up`, Takt 1 = `alt`, Takt 3 = `fill`. Gleicher Bass vier Takte, Wiederholung nach 16 Takten (`floor(Takt/4) % 4`).
- Akkorde und Bass spielen dasselbe Instrument.
- `voice()` hat nur eine Lage (`src/arrange.js` 88–99).

Nils merkt beim vielen Ausprobieren: Grooves wiederholen sich bzw. klingen sehr ähnlich. Mehr Achtelmuster allein bringt wenig charakteristische Unterschiede.

## ChordForge R2: was relevant ist

Datei nur analysieren, nicht kopieren/umbauen.

| Thema | ChordForge | Alchi-Ableitung |
|---|---|---|
| Begleitfiguren | Benannte Charaktere, getrennte Akkord- und Bassfiguren, 1–2-taktige Muster, Akzente, Artikulation, 16tel, Triolen, Swing. Beispiele: Funk-Stabs, 3-3-2, Motown, Bossa, Ska-Offbeat, Neo-Soul, Synthwave, Afrobeats, Boom Bap. Raster und Spielweise getrennt. | Groove 2.0 mit Familien statt mehr Zufallsstrings |
| Puls | Gemeinsamer Puls, Swing-Anteil, Achtel-/Sechzehntel-Swing, Hemiole/Polyrhythmik | Swing erst, wenn Timing in Noten/WAV/MIDI stimmt |
| Harmonie | Komplexität unabhängig von Veränderungswahrscheinlichkeit; Presets schlicht/Pop/Film/Jazz/experimentell; harte Ton-Obergrenze; sus/7/9; leiterfremd; Pedal; Polychords | Drei verständliche Stufen, keine 8 Prozentregler |
| Voicing | eng/weit/Drop 2, Lage, Stimmenzahl, Transposition, Seed, Stimmführungsbewertung | Einfach: kompakt / weit / fließend + Transposition |
| Form | Sektionen, Abschnitt anhören/neu würfeln, Abschnittsbibliothek, optional transponieren | Später: kleine Songformen, kein Timeline-Editor |
| Übergänge | Fortsetzungsvorschläge nach Wirkung, Stärke, Häufigkeit; Verbindung vorhören | Palette um Folgevorschläge erweitern |
| Verlauf | Letzte drei Würfe, benannte Merkliste, A/B an gleicher Position; Rekonstruktion aus Seed+Parametern | Scratchbox zur Werkbank; **vollen Zustand** speichern, nicht nur Seed |
| Klangfix R2 | Unverbindliche Hörprobe Piano/Streicher/beides/Original, optional Arpeggio/Hall; Original bleibt unverändert | Hörprobe mit explizitem Übernehmen, damit Export zum gespeicherten Klang passt |
| Export | Stems, Komplett-Export inkl. Suno-Prompt | Nur merken; Alchi hat schon WAV/MIDI/ABC/PDF/ZIP |

**Nicht übernehmen:** Mixer, Piano-Roll, Orchestrierung, Beatmaker, eigene Samples, Text-/KI-Assistent, wissenschaftliche Detailregler, Prozent-Harmoniepanel.

## Bekannte Schwächen im aktuellen Code

Vor feinerer Harmonie und Scratchbox-Werkbank diese Punkte kennen:

1. **Drei Akkorde in einem Takt**  
   Tricks `modalMix` / `backdoor` / `tritone` können einen dritten Akkord anhängen (`src/tricks.js` 66–81), auch in einen schon doppelten Takt.  
   `toABC` spielt nur zwei: `bar[bar.length > 1 && k >= 4 ? 1 : 0]` (`src/arrange.js` 319).  
   `chordPreviewABC` verteilt alle Akkorde im Takt (`src/arrange.js` 118–138).  
   Reproduktion: Takt mit `C, Am` + Tritone → Preview zeigt `C`, `Am`, `Ab7`; Notenblatt nur `C`, `Am`.  
   `brief.js` liest alle Akkorde; `mergeProgressionWithLocks` überträgt nur den ersten ins Feld (`src/locks.js` 35–48).  
   **Empfehlung:** vor Übergangs-Vorschlägen gemeinsames Taktmodell mit expliziter Dauer oder harte Zwei-Akkord-Grenze.

2. **Scratchbox ist dünn** (`src/keeper.js`, `src/ui.js` ~1025–1040)  
   Speichert ABC, Name, Instrument, BPM, selected. Kein Wiederladen als editierbare Variante, kein localStorage, keine Briefe.  
   Export kann eine gemerkte Version nehmen, Copy-Buttons bleiben beim aktuellen Entwurf → Risiko falscher Suno-Brief zur WAV.

3. **Tonart/Tempo**  
   `rollProgression` würfelt Tonika und BPM immer (`src/presets.js` 355–374). Palette hat Root/Modus, Würfel nicht.  
   Brief/Arrange leiten Tonart aus dem ersten Akkord ab (`src/brief.js` 103–105, `src/arrange.js` 22).

4. **Weirdness vermischt Mut und Fülle**  
   Weirdness steuert Wahrscheinlichkeit und harmonische Veränderung (`src/arrange.js` 16–64, `src/tricks.js`). Komplexitätsgrenze fehlt unabhängig.

5. **Locks sind taktweise, aber Würfeln bleibt global**  
   Für einen neuen Schluss muss man oft sieben Takte sperren. Gezieltes „nur hier variieren“ fehlt.

## Vorgeschlagene Ideen

Nicht alles gleichrangig. Phase 1 zuerst.

### 1. Groove 2.0 — Favorit, Phase 1

Neue Einstellungen im Groove-Bereich, aufklappbar, bisherige Einfachheit bleibt:

- **Bewegung:** ruhig / mittel / lebhaft / wechselnd (wie bisher, bleibt unabhängige Dichte)
- **Charakter:** Zufall, Funk, Soul, Latin, Offbeat, Shuffle, Elektronisch, Ballade, Filmisch
- **Spielweise:** Akkordanschläge, gebrochen, Arpeggio, gemischt
- **Bass:** schlicht, pulsierend, laufend, synkopiert, Oktavsprünge
- **Swing:** optionaler Regler — erst versprechen, wenn Timing stimmt

Sperrsymbole analog zu Akkord-Locks, z. B. Funk-Bass sperren und nur Klavierfiguren neu würfeln.

Musikalische Familien mit zusammenpassenden Bass-/Akkordfiguren, Zweitaktmotiven, kontrollierter Variation. „Neuer Groove“ bleibt innerhalb der Familie.

Zuerst bestehendes 8er-Achtelraster nutzen, sobald Familien greifen. Echtes 16tel-/triolisches Timing später, gemeinsam für Noten, WAV und MIDI.

Aufwand größer, Nutzen sehr hoch.

### 2. Harmonik gezielter steuern — Phase 2

Drei Stufen, Weirdness bleibt Mut-Regler:

- **Akkordfülle:** schlicht → ausgewogen → reichhaltig
- **Tonarttreue:** streng → offen → überraschend
- **Akkordwechsel:** sparsam → normal → häufig

Ungewöhnliche Folgen aus Dreiklängen und vertraute Folgen mit Jazzakkorden werden beide möglich.

Aufwand mittel, Nutzen sehr hoch.

### 3. Intelligente Akkordvorschläge — Phase 2

Erweiterung der Skalen-Palette. Beispiel `Am – F – C – ?`:

- Vertraut: G
- Mehr Sog: E7
- Weich: Dm7
- Überraschend: Abmaj7
- Offen: Gsus4

Klick hört den Übergang vom vorherigen Akkord, nicht nur den Einzelakkord. Später auch im Variantengrid zum Austauschen.

Aufwand mittel, Nutzen sehr hoch. Vorher Taktmodell klären.

### 4. Klang und Spielweise trennen — Phase 1, nach Groove-Familien

Drei Ebenen reichen:

- Akkorde: Piano, E-Piano, Gitarre, Streicher, Pad …
- Bass: wie Hauptinstrument, Kontrabass, E-Bass, Synthbass, aus
- Zusatz: aus, Streicherfläche, Pad, Arpeggio

Dazu Lage: kompakt / weit / luftig. Dieselbe Folge klingt anders, Harmonie bleibt.

R2-Hörprobe adaptieren: anderer Klang/Lage/Arpeggio vorhören, **explizit übernehmen**, damit Export zum bewusst gespeicherten Klang passt.

Aufwand größer, Nutzen hoch.

### 5. Scratchbox als Ideenwerkbank — Phase 3

- Benennen („Dunkler Refrain“)
- Als bearbeitbare Kopie zurückladen
- A/B-Vergleich
- Letzte ~5 Würfe automatisch wiederherstellbar
- localStorage, Ideen überleben Browser-Schließen
- Zugehörige Suno-Briefe / Songideen mitspeichern

**Volle Zustandskopie**, nicht nur Seed: manuelle Taktänderungen und Locks gingen sonst verloren.

Aufwand mittel, Nutzen sehr hoch.

### 6. Verschmelzen — Phase 3, nach Werkbank

Eigene Alchi-Idee: zwei gemerkte Entwürfe kombinieren.

- Akkordfolge aus A
- Groove und Bass aus B
- Klang aus A oder B
- Button **Verschmelzen** erzeugt neuen Entwurf, Originale bleiben

Aufwand mittel nach Scratchbox-Ausbau, Nutzen sehr hoch.

### 7. Kleine Songformen — Phase 4

Optionaler Bereich **Verlauf**:

- Loop: A – A – A – A
- Entwicklung: A – A′ – B – A
- Steigerung: A – B – C – B
- Songskizze: Intro – Strophe – Refrain – Bridge – Refrain

Abschnitte sperren/neu würfeln, Intensität und Übergänge. Keine Timeline. Für Suno-WAV nützlich, weil die Referenz schon Dramaturgie trägt.

Aufwand groß, Nutzen hoch.

### 8. Kleine Verbesserungen

Unabhängig von den großen Umbauten:

- Tonart, Tempo, ggf. Instrument beim Würfeln fixierbar
- Folge um ± Halbton transponieren
- Nur einen ausgewählten Takt neu würfeln
- Letzte Änderung rückgängig
- Lieblingskombinationen als Preset

Zuerst den Drei-Akkord-Bug beheben.

## Empfohlene Reihenfolge

**Phase 1 – Mehr musikalische Vielfalt**  
Groove 2.0 (Familien, unabhängiger Bass, Locks), dann Akkordlagen. Tonart/Tempo fixierbar kann mitlaufen.

**Phase 2 – Mehr Kontrolle**  
Harmoniestufen, Akkordvorschläge, gezieltes Neuwürfeln. Vorher Taktmodell/Drei-Akkord-Bug.

**Phase 3 – Mehr Alchemie**  
Scratchbox-Werkbank, A/B, Verschmelzen, Briefe an gemerkte Entwürfe binden.

**Phase 4 – Musikalische Entwicklung**  
Songformen.

Mixer, Piano-Roll, Schlagzeugeditor, Orchestrierung, Melodiekomposition bewusst draußen lassen.

## Produktentscheidungen für den nächsten Chat

- Bestehende einfache Bedienung erhalten. Neue Groove-Optionen aufklappbar, Default bleibt nah am heutigen Verhalten.
- Product Judgment vor UI: schlüssiger Workflow, Risiken (Datenverlust, Dead-Ends, a11y, Mobile), keine Design-Klischees.
- Kein stilles Neuberechnen. Hörprobe/Verschmelzen/Vorschläge erst nach Klick übernehmen.
- Design-Tokens und eine Hauptaktion je Job behalten.
- Tests mit Vitest, UI im Browser prüfen.
- Nicht committen/pushen, außer Nils sagt es.

## Offene Punkte (älter)

- Bei 4/8 Takten bleiben Groove-Abschnitte 2–4 ungenutzt (4er-Blöcke).
- Manuelles ABC-Edit kann vom Grid abweichen (kein Reverse-Parse).
- Samples von `paulrosen.github.io` laden nicht überall; Fallback-Synth.
- Lange WAV bleibt speicherintensiv trotz Cap 64.
- Altes Backlog in `docs/HANDOFF.md`: Taktarten 3/4 und 6/8, Schlagzeug, Melodie, lokale Samples, KI-Arrangeur. Hat hinter den ChordForge-Phasen zurückzustehen, außer Nils will es anders.

## Nächster Schritt

Neuen Chat öffnen, dieses Dokument lesen, **Phase 1 Groove 2.0** mit Product Judgment vorschlagen und auf Nils’ OK warten. Danach umsetzen: Familien + unabhängiger Bass + optionale Locks, Bewegung als Dichte behalten, UI aufklappbar.

# Akkord-Alchemist: Handoff

Stand: 14.12.2026

## Ziel
Laien und Musiker erzeugen aus Akkordfolgen abwechslungsreiche Varianten. Die App zeigt Noten, spielt Ton und exportiert Dateien — plus Bridge zu Suno (WAV + Simple Brief / Songidee).

## Prinzipien
- Kein Backend. KI-Funktionen nutzen den API-Key des Nutzers (BYOK), sofern später nötig.
- Minimalistische Oberfläche. Bedienung ohne Musiktheorie.
- UI-Texte auf Deutsch, Code-Kommentare auf Englisch.
- Dokumentation beschreibt nur den aktuellen Stand.
- **Pipeline:** Varianten entstehen erst nach bewusster Übernahme; Einstellungen feuern nicht still neu.

## Stand
Vite, Vanilla JS. Module: `theory`, `arrange`, `audio`, `export`, `presets`, `brief`, `locks`, `tricks`, `midi`, `ui`.
Tests: Vitest (`npm test`) — parse/clamp, presets, build/toABC/chordPreviewABC, brief/fingerprint, locks, tricks, midi.
Abhängigkeiten: abcjs 6.4.4 (npm), Google Fonts (Bricolage Grotesque, Figtree).
Dev: `npm run dev -- --open` → http://localhost:5173
Header: Logo + **Einführung**-Modal (Pipeline kurz; Bridge Suno-Brief+WAV / Mastermind-Songidee ausführlicher).

### UI-Ablauf (Pipeline)
1. **Akkorde** — Familie + Länge + optionales **Eher so**-Dropdown (— = alles) → **Folge würfeln**, oder **MIDI laden**, oder tippen → **Übernehmen**.
2. **Varianten** — Klangstil + Weirdness + optionales **Extra-Würze**-Dropdown (— = alle). Greifen bei Übernehmen / **Neu würfeln**. **Ergebnis**-Dropdown + Grid.
3. **Klang** — Instrument, Tempo (ändert ABC ohne Brief-Overwrite außer bei syncScore-Pfaden mit Briefs).
4. **Groove** — Bewegung + **Neuer Groove**. Player: Play / Stop / Loop (eckig, Design-Tokens).
5. **Noten** (`#paper`) + **Export** — WAV/MIDI/PDF/ABC; **Brief kopieren & Suno öffnen** / **Songidee kopieren & Mastermind öffnen** (externer Tab + Hinweis).
6. **Alles neu würfeln** — randomisiert Familie/Länge/Bias/Stil/Weirdness/Würze/Instrument/Bewegung/Loops/Loop-Toggle, würfelt Folge, **übernimmt** und setzt neuen Groove.

### Eingabe / Limits
- Trenner: `,` `|` Zeilenumbruch, sonst Leerzeichen. Akkordtypen laut `Q` in `theory.js` (inkl. Slash-Bass).
- Freie Folge: max. **64** Takte (`MAX_BARS` / `clampChords`) — kürzen mit Warnung in `#msg`, Feld wird angepasst.
- Würfel: max. 32 Takte über Dropdown.

### Grid
- Ein Input pro Takt (Doppelakkord: `Am F` / `Am, F`).
- **Sperren:** ◇/◆ am Tile; Inhalt bleibt bei Folge-/Varianten-Würfeln (`locks.js`: `applyBarLocks` / `mergeProgressionWithLocks`). Kürzere Länge verwirft Sperren hinter dem Ende. „Alles neu“ löscht Sperren.
- Einfachklick: nur Akkord vorhören (`chordPreviewABC`, kein Groove).
- Doppelklick: bearbeiten; Enter/Blur speichert → ABC/Noten/Briefe. Ungültig → Revert auf letzten gültigen Takt + Meldung.
- Abspielen: Noten-`.hl` + aktueller Takt `.tile.on`.

### Briefs (deterministisch, kein KI)
- `buildSimpleBrief` — Harmonie/Groove/WAV-Hinweise für Suno Simple Mode.
- `buildSongIdeaSeed` — Mastermind-Songidee: nur musikalische Parameter (Genre/Tempo/Energie/Harmonie/Instrumente/Arrangement); kein Titel, keine Metaphern, kein WAV.
- Textareas editierbar; Copy nimmt aktuellen Text. „Briefe neu erzeugen“ überschreibt.

## Architektur
| Baustein | Datei | Aufgabe |
|---|---|---|
| `parse`, `clampChords`, `MAX_BARS`, `pickPhrases` | `theory` | Text → Akkorde; Soft-Cap 64 |
| `POOLS`, `rollProgression` | `presets` | Progressions-Familien (Grad-Phrasen), Würfel |
| `build`, `voice`, `GROOVES`, `toABC`, `chordPreviewABC` | `arrange` | Varianten, Groove → ABC; Akkord-Preview |
| `getAudio`, `renderOwn` | `audio` | abcjs-Samples, sonst Synthesizer |
| `encodeWav` | `export` | WAV mit Loops |
| `fingerprint`, `buildSimpleBrief`, `buildSongIdeaSeed` | `brief` | Suno-/Mastermind-Texte |
| `applyBarLocks`, `mergeProgressionWithLocks`, `pruneLocks` | `locks` | Gesperrte Takte über Würfeln/Varianten hinweg |
| `applyTrick`, `spiceBars` | `tricks` | ChordForge-Tricks skaliert mit Weirdness (iv, Pedal, Modal Mix, Backdoor, Tritone, Umkehrung, Line-Cliché) |
| `chordsFromMidi`, `guessChordFromPcs` | `midi` | SMF → Akkordsymbole (4/4, ohne Drums); Rohfolge fürs Feld |
| Pipeline-UI | `ui` | Würfel, MIDI laden, Übernehmen, Grid, Locks, Playback, Export |

**Färbung (STYLE):** pop, jazz, neo, film, folk, blues, rock, ambient, latin.

**Weirdness:** 0 konservativ … 4 wild (`WEIRD_PROB` in `arrange` + `spiceBars` in `tricks`). Pools enthalten PROGLIB-inspirierte Wendungen (Backdoor, iv, aeolischer Lift …) — ohne Extra-UI.

**Varianten-Namen:** Original, Mehr Farbe, Mehr Spannung, Abenteuer.

**Muster-Zeichen:** `x` Akkord, `0`–`3` Einzelton, `-` halten, `.` Pause. Bass: `R`/`F`/`O`/`A`.

`toABC(v, { groove, bpm, program })` — ohne DOM. Groove: 4 Abschnitte, `floor(Takt/4) % 4`.

## Regeln, die gelten müssen
- Jeder Takt hat in jeder Stimme genau 8 Achtel.
- abcjs überall `chordsOff: true`.
- ABC ist Quelle für Noten, Ton, MIDI, WAV (außer Grid-Akkord-Preview nutzt eigenes Kurz-ABC).
- Erster Akkord = Grundton.
- `generate()` / Varianten-Würfeln **ändert den Groove nicht**; Groove nur über Bewegung / Neuer Groove (beim ersten Übernehmen `ensureGroove`).
- Färbung/Weirdness ändern die Anzeige erst nach Button (kein Auto-`generate` onchange).

## Grenzen
- Nur 4/4, keine Melodie, kein Schlagzeug.
- Samples von `paulrosen.github.io` laden nicht überall; Fallback-Synth.
- Lange WAV (viele Takte × Loops) bleibt speicherintensiv trotz Cap 64.

## Design-Tokens
`--bg #1b1410` · `--panel #241b15` · `--field #140f0c` · `--line #453428` · `--text #eee3d7` · `--muted #ab9583` · `--copper #c57f52` · `--bronze #9d7b45` · Notenpapier `#f6efe6`

Felder vertieft (`--field`), Aktionen bronze-umrandet, Hauptaktionen copper. Eine Hauptaktion je Job.

## Entscheidungen
- Laien-Flow durch Reihenfolge/Pipeline, nicht Wizard.
- Kein Groove-Katalog; kein Akkord-Modal in Suno Mastermind (entfernt) — Bridge über Brief/WAV.
- Würfel 4/8/16/32; freie Folge Soft-Cap 64 mit Warnung.
- Pool-Option „Zufall“ (`id: all`).
- Simple Brief ≠ Songidee (Suno+WAV vs. Mastermind rein musikalisch).
- Ergebnis als Dropdown, nicht Tabs.
- ChordForge: Daten/Tricks unter der Haube, keine Studio-UI übernehmen.

## Offene Punkte
- Bei 4/8 Takten bleiben Groove-Abschnitte 2–4 ungenutzt (by design der 4er-Blöcke).
- Manuelles ABC-Edit kann vom Grid abweichen (kein Reverse-Parse).

## Backlog (Reihenfolge)
1. ~~Struktur: Vite, Module, Vitest.~~
2. ~~Pipeline, Presets, Briefs, Weirdness, editierbares Grid.~~
3. ~~Takte sperren: Gesperrte Takte bleiben beim Würfeln/Varianten erhalten.~~
4. **Taktarten:** 3/4 und 6/8 mit eigenen Mustern.
5. **Schlagzeug:** MIDI-Kanal 10 + Synth.
6. **Melodie:** Akkordtöne auf schweren Zeiten, Durchgangstöne.
7. **Samples lokal** (Lizenz prüfen).
8. **KI-Arrangeur (BYOK):** KI liefert nur JSON, Code erzeugt Noten; Schema + Fallback; Key lokal mit Zustimmung.

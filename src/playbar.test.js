import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const playbar = html.slice(html.indexOf('id="playbar"'), html.indexOf('<footer'));
const fineTune = html.slice(html.indexOf('id="fineTune"'), html.indexOf('id="playbar"'));

describe('playbar restore actions', () => {
  it('keeps listening controls in the playbar and hides the restore actions', () => {
    expect(playbar).toContain('id="hearOrigin"');
    expect(playbar).toContain('id="hearEdit"');
    expect(playbar).toContain('id="remember"');
    expect(playbar).toContain('id="bpm"');
    expect(playbar).toContain('id="tempoSlider"');
    expect(playbar).not.toContain('>Expert</button>');
    expect(playbar).not.toContain('id="editIdea"');
    expect(html).toContain('<h2>Weiterverwenden</h2>');
    expect(html.indexOf('id="discoveryBars"')).toBeLessThan(html.indexOf('id="rememberIdea"'));
    expect(html).toContain('>Diese Idee merken</button>');
    expect(playbar).toContain('id="remember"');
    expect(html).not.toContain('id="abcsave"');
    expect(html).not.toContain('id="abcDetails"');
    expect(html).toContain('id="abc"');
    expect(html).toContain('id="briefs"');
    expect(html).not.toContain('Coming Soon');
    expect(html).toMatch(/id="editSequence" aria-controls="composer" aria-expanded="false">Eigene Akkordfolge/);
    expect(html).toContain('id="ownSequence"');
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(ui).toContain("$('editSequence').onclick = toggleComposer");
    expect(ui).toContain("$('ownSequence').onclick = toggleComposer");
    // Composer flow: field before dice parameters, main actions gated
    // on content, generated drafts are heard immediately.
    expect(html.indexOf('id="chords"')).toBeLessThan(html.indexOf('id="dice"'));
    expect(html.indexOf('id="dice"')).toBeLessThan(html.indexOf('id="diceMore"'));
    expect(html).toContain('Würfeln feiner');
    expect(ui).toContain('function syncComposerActions()');
    expect(ui).toContain('autoplay = false');
    expect(ui).toMatch(/roll\.label[\s\S]*?, true\);/);
    expect(html).toContain('id="composer"');
    expect(html.indexOf('id="emotionPanel"')).toBeLessThan(html.indexOf('id="tiles"'));
    expect(html.indexOf('id="tiles"')).toBeLessThan(html.indexOf('id="scoreToggle"'));
    expect(html.indexOf('id="scoreToggle"')).toBeLessThan(html.indexOf('id="paper"'));
    expect(html.indexOf('id="paper"')).toBeLessThan(html.indexOf('id="fineTune"'));
    // Score and Expert pills sit side by side; Score opens a small
    // preview that can be enlarged.
    expect(html).toMatch(/class="score-expert-row"[^>]*>[\s\S]*id="scoreToggle"[\s\S]*id="expertToggle"/);
    expect(html).toContain('id="scorePanel"');
    expect(html).toContain('id="scoreZoom"');
    expect(html).toContain('Vergrößern');
    expect(html).toContain('jedes Gefühl hat drei Stufen');
    expect(html).toContain('Geänderte Akkorde leuchten kurz im Grid');
    expect(html).toContain('Rückgängig-Pfeil bleibt');
    expect(html).toContain('<strong>♪ Noten? – Kann ich!</strong>');
    expect(html).toContain('Eine neue Form ersetzt die vorige');
    expect(html.indexOf('<h1>Akkord-Alchemist</h1>')).toBeLessThan(html.indexOf('id="appMenu"'));
    expect(html).not.toContain('id="santa"');
    expect(html).not.toContain('id="snow"');
    expect(html).not.toContain('Notenblatt anzeigen');
    expect(html).not.toContain('Notenblatt ausblenden');
    expect(html).toMatch(/id="expertToggle"[^>]*>Ich bin Experte/);
    expect(html).toMatch(/id="variant"[^>]*hidden|hidden[^>]*id="variant"/);
    expect(html).toMatch(/id="tabHarmony"[^>]*hidden|hidden[^>]*id="tabHarmony"/);
    expect(html).toContain('id="tabSound"');
    expect(html).toContain('id="tabGroove"');
    expect(html).toMatch(/id="tabForm"(?![^>]*hidden)/);
    expect(html).not.toMatch(/id="tabForm"[^>]*hidden|hidden[^>]*id="tabForm"/);
    expect(html).not.toContain('Neuer Groove');
    expect(html).not.toContain('id="regroove"');
    expect(html).toContain('id="midiIn"');
    const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
    // Rounded cards and pills: segmented Expert tabs, pill summaries that
    // invite opening, and bar cards filling in bar tempo via --fill.
    expect(css).toMatch(/\.tools\{[^}]*border-radius:\s*999px/);
    expect(css).not.toMatch(/\.tools\{[^}]*justify-content:\s*space-between/);
    expect(css).not.toMatch(/#fineTune[^{]*\{[^}]*display:\s*none/);
    expect(css).toMatch(/summary\{[^}]*border-radius:\s*999px/);
    expect(css).toMatch(/#tiles \.tile\{[^}]*border-radius:\s*16px/);
    expect(css).toMatch(/#tiles \.tile::before\{[^}]*width:\s*var\(--fill,0%\)/);
    expect(css).toMatch(/\.score-expert-row\{[^}]*display:\s*flex/);
    expect(css).toMatch(/\.area-pill\{\s*flex:\s*0 0 128px;[^}]*height:\s*38px/);
    expect(css).toMatch(/\.score-preview #paper\{[^}]*width:\s*min\(460px,88%\)/);
    expect(css).toMatch(/\.score-preview\.is-large #paper\{width:\s*100%/);
    expect(css).toMatch(/#scoreExpertPanels\.score-open\.expert-open:not\(\.score-large\)\{[^}]*grid-template-columns:/);
    expect(css).toMatch(/\.score-large #fineTune\{order:\s*1\}/);
    expect(css).toMatch(/#keeperExtras\[hidden\][^{]*checkbox/);
    expect(css).not.toMatch(/keeper-fields>:not\(\.keeper-title\)/);
    expect(css).not.toMatch(/#keeperExtras\[hidden\][^{]*keeper-extra/);
    expect(playbar).not.toContain('id="restoreStart"');
    expect(playbar).not.toContain('id="previousTake"');
    expect(fineTune).toMatch(/class="[^"]*restore-row[^"]*"[^>]*hidden|hidden[^>]*class="[^"]*restore-row/);
  });

  it('opens Meine Ideen from the playbar as its own dialog', () => {
    expect(playbar).toContain('id="openKeepersBar"');
    expect(html).toContain('id="keeperDialog"');
    const dialog = html.slice(html.indexOf('id="keeperDialog"'), html.indexOf('id="playbar"'));
    expect(dialog).toContain('id="keeperSection"');
    expect(dialog).toContain('id="keeperMore"');
    expect(dialog).toMatch(/id="keeperMore"[^>]*>Export</);
    expect(dialog).not.toMatch(/id="keeperMore"[^>]*>Mehr</);
    expect(dialog).toContain('id="keeperDialogClose"');
    expect(html).toContain('id="mergeKeepers"');
    expect(html).toContain('>Verschmelzen</button>');
    expect(html).not.toContain('id="mergeSound"');
    expect(html).not.toContain('A: Akkorde · B: Groove');
    expect(html).not.toContain('id="compareAB"');
    expect(html).not.toContain('A/B hören');
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(ui).not.toContain('compareAB');
    expect(ui).not.toContain("textContent = 'A'");
    expect(ui).not.toContain("textContent = 'B'");
    expect(ui).toMatch(/keeperMore'\)\.textContent = 'Export'/);
    expect(ui).toMatch(/expand \? 'Weniger' : 'Export'/);
    expect(ui).not.toMatch(/textContent = 'Mehr'/);
    expect(html).not.toContain('id="lastThrows"');
    expect(html).not.toContain('id="throwPicker"');
    expect(html).not.toContain('Wurf wählen');
    expect(html).not.toContain('Zuletzt ausprobiert');
    expect(dialog.indexOf('id="keeperMore"')).toBeLessThan(dialog.indexOf('id="mergeKeepers"'));
    expect(dialog.indexOf('id="mergeKeepers"')).toBeLessThan(dialog.indexOf('id="keeperList"'));
    expect(dialog).toContain('Klang &amp; Groove von 2 Ideen zufällig verschmelzen');
    const extras = dialog.slice(dialog.indexOf('id="keeperExtras"'));
    expect(extras).toContain('id="keeperHint"');
    expect(extras).not.toContain('id="mergeKeepers"');
  });

  it('stops a keeper preview when the ideas board closes', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    const start = ui.indexOf("$('keeperDialog').addEventListener('close'");
    const closeHandler = ui.slice(start, ui.indexOf("$('undoDraft')", start));
    expect(closeHandler).toMatch(/audioTarget === 'keeper'/);
    expect(closeHandler).toMatch(/\bstop\(\)/);
    expect(ui).toMatch(/keeperEditHandoff/);
  });

  it('restarts looped playback at the musical end instead of after the synth fade', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(ui).toContain("from './loop.js'");
    expect(ui).toContain('musicalLoopSeconds');
    expect(ui).toContain('loopRestartAt');
    expect(ui).toContain('getTotalTime');
    expect(ui).not.toMatch(/if \(playing && loopOn\(\)[\s\S]{0,180}startBuffer\(buf, 0\)/);
  });

  it('runs a tempo light strip under the waveform and above the idea buttons', () => {
    const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    const discovery = html.slice(html.indexOf('id="discovery"'), html.indexOf('id="emotionPanel"'));
    expect(discovery).toContain('id="beatStrip"');
    expect(discovery.indexOf('id="discoveryBars"')).toBeLessThan(discovery.indexOf('id="beatStrip"'));
    expect(discovery.indexOf('id="beatStrip"')).toBeLessThan(discovery.indexOf('id="rememberIdea"'));
    expect(discovery.indexOf('id="beatStrip"')).toBeLessThan(discovery.indexOf('id="anotherWorld"'));
    expect(playbar).not.toContain('id="beatStrip"');
    expect(playbar).toContain('id="playProgress"');
    expect(css).toMatch(/\.beat-strip\{[^}]*width:\s*100%/);
    expect(css).toMatch(/#discoveryBars\{[^}]*gap:\s*6px/);
    expect(css).toMatch(/\.beat-strip\{[^}]*gap:\s*6px/);
    expect(css).toMatch(/#discoveryBars>div\{[^}]*gap:\s*2px/);
    expect(css).toMatch(/\.beat-strip>div\{[^}]*grid-template-columns:\s*repeat\(8,\s*1fr\)/);
    expect(css).toMatch(/\.beat-strip>div\{[^}]*gap:\s*2px/);
    expect(css).toMatch(/\.beat-strip>div i:nth-child\(1\)\{[^}]*grid-column:\s*1/);
    expect(css).toMatch(/\.beat-strip>div i:nth-child\(2\)\{[^}]*grid-column:\s*3/);
    expect(css).toMatch(/\.beat-strip>div i:nth-child\(3\)\{[^}]*grid-column:\s*5/);
    expect(css).toMatch(/\.beat-strip>div i:nth-child\(4\)\{[^}]*grid-column:\s*7/);
    expect(css).toMatch(/@media\(max-width:[^)]+\)\{[\s\S]*#discoveryBars\{gap:3px\}[\s\S]*\.beat-strip\{gap:3px\}[\s\S]*#discoveryBars>div\{gap:1px\}[\s\S]*\.beat-strip>div\{gap:1px\}/);
    expect(css).not.toMatch(/\.beat-strip\{[^}]*justify-content:\s*space-between/);
    expect(css).toMatch(/\.beat-strip i\.downbeat/);
    expect(css).toMatch(/\.beat-strip i\.on/);
    expect(ui).toContain('beatStrip');
    expect(ui).toMatch(/soundingBpm \/ 60/);
    expect(ui).toMatch(/downbeat/);
    expect(ui).toMatch(/querySelectorAll\('i'\)/);
    expect(ui).toMatch(/createElement\('div'\)/);
  });

  it('keeps one play-pause button and adds a from-start play control', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
    expect(playbar).toContain('id="play"');
    expect(playbar).toContain('id="playFromStart"');
    expect(playbar.indexOf('id="play"')).toBeLessThan(playbar.indexOf('id="playFromStart"'));
    expect(playbar).toMatch(/id="playFromStart"[^>]*aria-label="Ab Beginn"|aria-label="Ab Beginn"[^>]*id="playFromStart"/);
    expect(ui).toMatch(/\$\('playFromStart'\)\.onclick/);
    expect(ui).toMatch(/playSelected\(0\)/);
    expect(ui).toMatch(/pausedBeats = 0/);
    expect(css).toMatch(/@media\(max-width:640px\)\{[\s\S]*#transport\.simple \.playbar-actions\{[^}]*flex:\s*1 1 100%/);
    expect(css).toMatch(/@media\(max-width:640px\)\{[\s\S]*#transport\.simple \.playbar-actions\{[^}]*flex-wrap:\s*nowrap/);
    expect(css).toMatch(/@media\(max-width:640px\)\{[\s\S]*#transport\.simple \.playbar-actions>button\{[^}]*white-space:\s*nowrap/);
    expect(css).toMatch(/@media\(max-width:640px\)\{[\s\S]*#transport\.simple \.hear-mode\{[^}]*flex:\s*1 1 auto/);
  });

  it('uses the compact playbar in edit mode as well as discovery', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(ui).toMatch(/\$\('transport'\)\.classList\.toggle\('simple',\s*true\)/);
    expect(ui).toMatch(/for \(const id of \['rewind', 'stop', 'loop', 'playBars'\]\) \$\(id\)\.hidden = true/);
    expect(ui).toMatch(/hearOrigin'\)\.parentElement\.hidden = discovery \? !discoveryChanged\(discovery\) : draft/);
    expect(ui).toMatch(/function loopOn\(\) \{[\s\S]*return true;/);
  });

  it('keeps edit-mode loops on the musical length even before the score is timed', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    const live = ui.slice(ui.indexOf('function liveExportItem'), ui.indexOf('function currentExportTargets'));
    expect(live).toMatch(/bars:\s*variants\[current\]\.bars/);
    expect(ui).toMatch(/function rememberLoop\([\s\S]*setTiming/);
    expect(ui).toMatch(/function rememberLoop\([\s\S]*activeTake\(\)\?\.bars/);
  });

  it('explains the Suno brief and Mastermind song idea beside the brief expanders', () => {
    const brief = html.slice(html.indexOf('id="briefDetails"'), html.indexOf('id="ideaDetails"'));
    const idea = html.slice(html.indexOf('id="ideaDetails"'), html.indexOf('id="abc"'));
    expect(brief).toContain('Simple Brief · Suno');
    expect(brief).toMatch(/class="[^"]*info-badge/);
    expect(brief).toContain('Suno Simple Mode');
    expect(idea).toContain('Songidee · Mastermind');
    expect(idea).toMatch(/class="[^"]*info-badge/);
    expect(idea).toContain('Mastermind');
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(ui).toMatch(/info-badge/);
  });

  it('keeps Weiterverwenden only inside the ideas board', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(html).toContain('id="output"');
    expect(html).toContain('<h2>Weiterverwenden</h2>');
    expect(html).toContain('id="wav"');
    expect(ui).toMatch(/function syncExport\(\) \{[\s\S]*\$\('output'\)\.hidden = !\$\('keeperDialog'\)\?\.open \|\| /);
    expect(ui).not.toMatch(/: !discovery && !variants\.length/);
  });

  it('keeps export tools permanently visible instead of collapsed', () => {
    const tools = html.slice(html.indexOf('id="exportTools"'), html.indexOf('id="abc"'));
    expect(html).not.toMatch(/<details[^>]*id="exportTools"/);
    expect(tools).toContain('Export &amp; Weiterverarbeitung');
    expect(tools).toContain('id="wav"');
    expect(tools).toContain('id="midi"');
    expect(tools).toContain('id="pdf"');
    expect(tools).not.toContain('<summary>Export');
  });

  it('downloads a PDF file instead of opening the print dialog', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    const pdfClick = ui.slice(ui.indexOf("$('pdf').onclick"), ui.indexOf("$('remember')?.addEventListener"));
    expect(pdfClick).toContain('pdfBlobFor');
    expect(pdfClick).toContain('saveExportFiles');
    expect(pdfClick).not.toMatch(/\bprint\s*\(/);
  });

  it('keeps long song-form waveform ticks from collapsing to zero width', () => {
    const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
    const discovery = readFileSync(new URL('./discovery.js', import.meta.url), 'utf8');
    expect(discovery).toMatch(/waveformDense/);
    expect(discovery).toMatch(/is-dense/);
    expect(css).toMatch(/#discoveryBars\.is-dense/);
    expect(css).toMatch(/#discoveryBars\.is-dense>div\{[^}]*min-width:\s*0/);
    expect(css).toMatch(/#discoveryBars i\{[^}]*min-width:\s*0/);
    expect(css).toMatch(/@media\(max-width:[^)]+\)\{[\s\S]*#discoveryBars\.is-dense>div\{gap:0\}/);
  });

  it('hides the loop light strip while a song form is playing', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    const sync = ui.slice(ui.indexOf('function beatStripWanted'), ui.indexOf('function syncPlaybar'));
    expect(sync).toMatch(/hidden\s*=/);
    expect(sync).toMatch(/<=\s*8/);
  });

  it('puts Songform in Expert and rebuilds from the eight-bar seed', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    const formPanel = html.slice(html.indexOf('id="formPanel"'), html.indexOf('id="soundPanel"'));
    expect(html).toContain('>Songform</button>');
    expect(formPanel).toContain('id="formId"');
    expect(formPanel).not.toContain('id="buildForm"');
    expect(formPanel).not.toContain('Form bauen');
    expect(formPanel).not.toContain('id="formSections"');
    expect(ui).toContain('formSeedBars');
    expect(ui).toMatch(/\$\('formId'\)\.onchange/);
    expect(ui).toMatch(/discovery\.formId[\s\S]*formMsg/);
    expect(ui).toMatch(/function buildSongForm\([\s\S]*discovery\.bars/);
    expect(ui).toMatch(/function buildSongForm\([\s\S]*hearNow/);
    expect(ui).not.toContain('Diese Form wäre länger als 64 Takte');
    expect(ui).not.toMatch(/formState\?\.material\?\.A \|\| variants\[current\]\.bars/);
  });

  it('keeps each emotion undo arrow until that feeling is back at original', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    const render = ui.slice(ui.indexOf('function renderEmotions('), ui.indexOf('function highlightChangedBars('));
    expect(render).toMatch(/level\s*>\s*0/);
    expect(render).not.toMatch(/latest === emotion\.id/);
  });

  it('lightly highlights grid bars changed by an emotion step', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
    expect(ui).toContain('emotionChangedBars');
    expect(ui).toMatch(/function highlightChangedBars\(/);
    expect(ui).toMatch(/chooseEmotion\([\s\S]*emotionChangedBars/);
    expect(ui).toMatch(/undoEmotionStep\([\s\S]*emotionChangedBars/);
    expect(ui).toMatch(/function clearChangedHighlight\(/);
    expect(ui).toMatch(/startProgress\([\s\S]*clearChangedHighlight/);
    expect(ui).toMatch(/function undoEmotionStep\([\s\S]*emotionsAtOriginal[\s\S]*clearChangedHighlight/);
    expect(css).toMatch(/#tiles \.tile\.changed/);
  });

  it('labels groove holds as Figur and Bass with a lock icon', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    const locks = html.slice(html.indexOf('groove-locks'), html.indexOf('id="previewPaper"'));
    expect(locks).toContain('id="lockFigure"');
    expect(locks).toContain('id="lockBass"');
    expect(locks).toMatch(/id="lockFigure"[\s\S]*?>\s*(?:<span>)?Figur/);
    expect(locks).toMatch(/id="lockBass"[\s\S]*?>\s*(?:<span>)?Bass/);
    expect(locks).not.toMatch(/>\s*Figur halten\s*</);
    expect(locks).not.toMatch(/>\s*Bass halten\s*</);
    expect(locks).toContain('<svg');
    expect(ui).toMatch(/function setGrooveLock\([\s\S]*svg/);
  });

  it('offers a tap palette before the text field', () => {
    const composer = html.slice(html.indexOf('id="composer"'), html.indexOf('id="msg"'));
    expect(composer.indexOf('id="tapPalette"')).toBeLessThan(composer.indexOf('id="chords"'));
    expect(composer).toContain('Passt gut zusammen');
    expect(composer).toContain('Akkorde als Text einfügen');
    expect(composer).toContain('Folge verdoppeln');
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(ui).toContain('setupTapComposer');
    expect(ui).toContain('germanChordName');
  });

  it('lights the sounding chip during preview', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(ui).toContain('paintTapChips');
    expect(ui).toMatch(/audioTarget === 'previewDraft'\) \{\s+paintGridFill\(0\);\s+paintTapChips/);
    expect(ui).toContain('clearTapChips');
  });

  it('keeps preview position when tapping and names adopted sequences', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(ui).toContain("previewComposer(audioTarget === 'previewDraft' && playing)");
    expect(ui).toContain("label: 'Eigene Folge'");
    expect(ui).toContain('Übernommen als');
  });

  it('starts preview from a chip play button', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(ui).toContain('tap-slot-play');
    expect(ui).toContain('previewComposer(false, i)');
    expect(ui).toContain('startBar * 240 / draftBpm');
  });

  it('keeps the preview button inside the chip window', () => {
    const composer = html.slice(html.indexOf('id="composer"'), html.indexOf('id="msg"'));
    expect(composer.indexOf('id="previewDraft"')).toBeLessThan(composer.indexOf('id="tapSlots"'));
    expect(composer.indexOf('id="previewDraft"')).toBeLessThan(composer.indexOf('id="go"'));
    expect(composer.match(/id="previewDraft"/g)).toHaveLength(1);
  });

  it('puts key and suggestion length in the chip window head', () => {
    const composer = html.slice(html.indexOf('id="composer"'), html.indexOf('id="msg"'));
    expect(composer.indexOf('id="tapKey"')).toBeLessThan(composer.indexOf('id="tapSlots"'));
    expect(composer).toContain('id="tapLength"');
    expect(composer).toContain('<option value="8" selected>8 Takte</option>');
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(ui).toContain('applyTapSuggestion');
    expect(ui).toContain('tapSuggestionFull.slice(0, len)');
  });

  it('starts empty and generates on demand', () => {
    const composer = html.slice(html.indexOf('id="composer"'), html.indexOf('id="msg"'));
    expect(composer).toContain('id="tapGenerate"');
    expect(composer.indexOf('id="tapGenerate"')).toBeLessThan(composer.indexOf('id="tapSlots"'));
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(ui).toContain('if (!composerTouched)');
    expect(ui).toContain("poolId: key.scaleId === 'minor' ? 'ballade' : 'pop'");
  });

  it('keeps every input path on one visible draft', () => {
    expect(html).toContain('id="paletteAppendToSequence"');
    expect(html).toContain('Folge ersetzen');
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(ui).toContain("draftPreview($('chords').value, draftBpm, new Map())");
    expect(ui).toContain('rollDraft(new Map())');
    expect(ui).toContain('Skalen-Entwurf an deine Folge angehängt');
  });

  it('keeps the surprise button readable on the dark world card', () => {
    const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
    expect(html).toContain('class="main" id="all"');
    expect(css).toMatch(/button\.main\{[^}]*color:var\(--bg\)/);
    expect(css).toMatch(/#worlds button\{[^}]*background:linear-gradient/);
    expect(css).toMatch(/#worlds #all\{[^}]*color:var\(--text\)/);
    expect(css).toMatch(/#worlds #all span\{color:var\(--muted\)\}/);
  });

  it('only generates into an empty grid', () => {
    const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
    expect(ui).toContain("$('tapGenerate').disabled = !empty");
    expect(ui).toContain('Erst Leeren, dann neu erzeugen');
  });
});

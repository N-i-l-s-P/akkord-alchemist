import ABCJS from 'abcjs';
import { MAX_BARS, MAX_CHORDS_PER_BAR, clampBar, clampChords, parse, parseBars, pcOf, sym, useSpelling, withSpelling } from './theory.js';
import { rememberWorlds, rollWorld } from './worlds.js';
import { discoveryChanged, heardDiscovery, keepDiscovery, previousDiscovery, rememberStart, renderDiscovery, setupWorldChoices } from './discovery.js';
import { atTempo, offsetAtTempo, tempoOf } from './tempo.js';
import { advanceHighlightAge, gridFill, highlightLoopDone, loopRestartAt, musicalLoopSeconds, wrapHeardSeconds } from './loop.js';
import { applyEmotion, emotionChangedBars, EMOTIONS, emotionLevel, emotionsAtOriginal, MAX_EMOTION_STEPS, nextSwitchAt, undoEmotion } from './emotions.js';
import { createReturnPoints, draftPreview, exportContext, heardGrid, repeatsEditTap } from './workbench.js';
import {
  LIBRARY_KEY,
  backupLabel,
  createSession,
  renameSession,
  serializeSessionFile,
  sessionFileName,
  sessionSummary,
  parseSessionFile,
  nextIdeaName,
} from './session.js';
import { bootLibrary, createMemoryStore, openSessionStore } from './sessionStore.js';
import { build, chordPreviewABC, groove, newGroove, restoreGroove, toABC } from './arrange.js';
import { ctx, getAudio, hint } from './audio.js';
import { buildSimpleBrief, buildSongIdeaSeed } from './brief.js';
import { encodeWav, save } from './export.js';
import {
  STORE_KEY,
  addKeeper,
  exportTargets,
  applyIdeaName,
  keeperLabel,
  keeperStatus,
  retitleAbc,
  sameHeardTake,
  MAX_KEEPERS,
  mixKeepers,
  pickMergePair,
  pushThrow,
  removeKeeper,
  renameKeeper,
  setSelected,
} from './keeper.js';
import { FORM_CATALOG, assembleForm, formFits, formSeedBars, sectionPlan } from './form.js';
import { zipStore } from './zip.js';
import { rgbPagesToPdf } from './pdf.js';
import { applyBarLocks, cloneBar, mergeProgressionWithLocks, pruneLocks, replaceUnlockedBar } from './locks.js';
import { chordsFromMidi } from './midi.js';
import { BASS_STYLES, CHARACTERS, SPIELWEISEN } from './groove.js';
import { BIAS_OPTIONS, KNOWN_PRESETS, poolOptions, rollProgression } from './presets.js';
import { TUTORIAL_LESSONS } from './tutorial.js';
import { TRICK_FAMILIES } from './tricks.js';
import { LEGAL, PAYPAL_DONATE_URL, SUITE_APPS } from './legal.js';
import {
  QUALITY_OPTIONS,
  ROOT_OPTIONS,
  SCALES,
  appendDraft,
  buildPalette,
  draftToFieldText,
  suggestNext,
  TAP_KEYS,
  tapPalette,
  germanChordName,
  transitionChord,
} from './palette.js';

const $ = (id) => document.getElementById(id);
const SUNO_URL = 'https://suno.com/create';
const MASTERMIND_URL = 'https://suno-mastermind-v2.vercel.app/';
const points = createReturnPoints();
let sourceText = '';
let liveBriefs = {};
let previousDraft = null;
let audioRequest = 0;
let audioTarget = '';
let hearSource = 'edit';
let discovery = null;
let discoveryView = null;
let editLoop = false;
let editBpm = 72;
let draftBpm = 72;
let tapSelectedSlot = -1;
let tapSelectedHalf = -1;
let tapSuggestionFull = null;
let tapSuggestionClean = false;
let composerTouched = false;
let soundingBpm = 72;
let pausedBeats = 0;
let tempoTimer;
let emotionTimer = 0;
let changedHighlightAge = 0;
let changedHighlightHeard = 0;
let changedHighlightOn = false;
let switchTimer = 0;
let editEmotions = {};
let editEmotionSkip = {};
let editEmotionTrail = [];
let sessionStore = null;
let currentSession = null;
let sessions = [];
let saveTimer = 0;
let playView = null;
let paperView = null;
let scoreOpen = false;
let expertOpen = false;
let scoreLarge = false;
let playDuration = 0;
let playBar = 1;
let progressRaf = 0;

let original = [],
  variants = [],
  current = 0,
  locks = new Map(),
  focusBar = -1,
  keepers = [],
  throws = [],
  formState = null,
  keeperPlayingId = null,
  synth = null,
  timing = null,
  view = null,
  playing = false,
  playOffset = 0,
  playClock = 0;

function fillSelect(el, options, { empty = true } = {}) {
  el.replaceChildren();
  if (empty) {
    const blank = document.createElement('option');
    blank.value = '';
    blank.textContent = '—';
    el.append(blank);
  }
  for (const o of options) {
    const opt = document.createElement('option');
    opt.value = o.id;
    opt.textContent = o.label;
    el.append(opt);
  }
  if (empty) el.value = '';
  else if (options[0]) el.value = options[0].id;
}

function optionalSelectIds(el) {
  const v = el.value;
  return v ? [v] : [];
}

function clearTileHighlight() {
  document.querySelectorAll('#tiles .tile.on, #discoveryBars .on').forEach((el) => el.classList.remove('on'));
  $('discoveryBars').querySelector('.beat')?.classList.remove('beat');
}

// Paint the chord grid filling left to right in bar tempo: played bars
// stay tinted, the sounding bar fills over exactly its own duration.
let lastGridPaint = -1;
function paintGridFill(seconds) {
  const tiles = $('tiles')?.children;
  if (!tiles?.length || !(soundingBpm > 0)) return;
  const position = Math.min(tiles.length, Math.max(0, seconds * soundingBpm / 240));
  if (Math.abs(position - lastGridPaint) < 0.002) return;
  lastGridPaint = position;
  for (let i = 0; i < tiles.length; i++) {
    tiles[i].style.setProperty('--fill', `${gridFill(position, i) * 100}%`);
  }
}

// During preview the sounding chip lights up and fills in bar tempo,
// exactly like the chord grid, so eye and ear stay together.
function paintTapChips(seconds) {
  const chips = $('tapSlots')?.querySelectorAll('.tap-slot');
  if (!chips?.length || !(soundingBpm > 0)) return;
  const position = Math.min(chips.length, Math.max(0, seconds * soundingBpm / 240));
  chips.forEach((chip, i) => {
    chip.style.setProperty('--fill', `${gridFill(position, i) * 100}%`);
    chip.classList.toggle('playing', position >= i && position < i + 1);
  });
}

function clearTapChips() {
  document.querySelectorAll('#tapSlots .tap-slot').forEach((chip) => {
    chip.style.setProperty('--fill', '0%');
    chip.classList.remove('playing');
  });
}

function highlightTile(barIndex) {
  clearTileHighlight();
  if (discovery) $('discoveryBars').children[barIndex]?.classList.add('on');
  const tile = document.querySelector(`#tiles .tile[data-bar="${barIndex}"]`);
  if (!tile) return;
  tile.classList.add('on');
  const grid = $('tiles');
  const row = tile.getBoundingClientRect();
  const bounds = grid.getBoundingClientRect();
  if (row.top < bounds.top || row.bottom > bounds.bottom) {
    grid.scrollTop += row.top - bounds.top - grid.clientHeight / 2 + row.height / 2;
  }
}

const PLAY_PATH = 'M8 5v14l11-7z';

function keeperPlayIcon(playingNow) {
  return playingNow
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + PLAY_PATH + '"/></svg>';
}

function syncKeeperPlayButtons() {
  syncPlaybar();
  for (const id of ['play', 'previewDraft']) {
    $(id)?.setAttribute('aria-pressed', String(audioTarget === id));
  }
  if ($('previewDraft')) $('previewDraft').textContent = audioTarget === 'previewDraft' ? '■ Stopp' : '▶ Vorhören';
  document.querySelectorAll('#keeperList .keeper-play').forEach((btn) => {
    const on = keeperPlayingId && btn.dataset.id === keeperPlayingId;
    btn.innerHTML = keeperPlayIcon(!!on);
    const name = btn.closest('.keeper-row').querySelector('.keeper-name').value;
    btn.setAttribute('aria-label', `${name} ${on ? 'stoppen' : 'abspielen'}`);
    btn.closest('.keeper-row').classList.toggle('is-playing', !!on);
    btn.title = on ? 'Stopp' : 'Abspielen';
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

let playGain = null;
let fading = null;
let fadingGain = null;
let keeperEditHandoff = false;
let playLoopSeconds = 0;
let playBuffer = null;
let queuedLoop = null;
let loopWatch = 0;
let loopTails = [];

function haltSource(node) {
  if (!node) return;
  node.onended = null;
  try {
    node.stop();
  } catch {
    /* already stopped */
  }
}

function disconnectGain(gain) {
  if (!gain) return;
  try { gain.disconnect(); } catch { /* already disconnected */ }
}

function cancelQueuedLoop() {
  clearTimeout(loopWatch);
  loopWatch = 0;
  if (!queuedLoop) return;
  haltSource(queuedLoop.source);
  disconnectGain(queuedLoop.gain);
  queuedLoop = null;
}

function releaseTails() {
  for (const tail of loopTails) {
    haltSource(tail.source);
    disconnectGain(tail.gain);
  }
  loopTails = [];
}

function releaseAudio() {
  cancelQueuedLoop();
  releaseTails();
  haltSource(fading);
  fading = null;
  disconnectGain(fadingGain);
  fadingGain = null;
  if (synth) {
    haltSource(synth);
    synth = null;
  }
  disconnectGain(playGain);
  playGain = null;
  if (timing) {
    timing.stop();
    timing = null;
  }
  document.querySelectorAll('.hl').forEach((e) => e.classList.remove('hl'));
  clearTileHighlight();
}

function stop() {
  clearTimeout(tempoTimer);
  clearTimeout(emotionTimer);
  clearTimeout(switchTimer);
  audioRequest++;
  audioTarget = '';
  $('hear').textContent = '';
  playing = false;
  pausedBeats = 0;
  keeperPlayingId = null;
  releaseAudio();
  lastGridPaint = -1;
  document.querySelectorAll('#tiles .tile').forEach((el) => el.style.setProperty('--fill', '0%'));
  clearTapChips();
  syncKeeperPlayButtons();
  stopProgress();
}

function loopOn() {
  if (audioTarget === 'keeper') return !!keepers.find(k => k.id === keeperPlayingId)?.loop;
  return true;
}

function canLoopPlayback() {
  return playing && loopOn() && audioTarget !== 'bar';
}

function rememberLoop(buf, score, item) {
  playBuffer = buf;
  const bpm = tempoOf(item || {});
  score?.setTiming?.(bpm);
  playLoopSeconds = musicalLoopSeconds({
    totalTime: score?.getTotalTime?.(),
    bars: item?.bars?.length || activeTake()?.bars?.length,
    bpm,
    bufferDuration: buf?.duration || 0,
  });
  playDuration = canLoopPlayback() && playLoopSeconds > 0 ? playLoopSeconds : (buf?.duration || 0);
}

function retireTail(source, gain) {
  if (!source) return;
  loopTails.push({ source, gain });
  source.onended = () => {
    loopTails = loopTails.filter((tail) => tail.source !== source);
    disconnectGain(gain);
  };
}

function promoteQueuedLoop() {
  if (!playing || !queuedLoop) return;
  const next = queuedLoop;
  queuedLoop = null;
  clearTimeout(loopWatch);
  loopWatch = 0;
  if (synth && synth !== next.source) retireTail(synth, playGain);
  synth = next.source;
  playGain = next.gain;
  playOffset = 0;
  playClock = next.at;
  playBuffer = next.buf;
  if (audioTarget === 'play') {
    startTiming();
    startProgress();
  }
  queueLoop(next.buf);
}

function queueLoop(buf) {
  cancelQueuedLoop();
  if (!canLoopPlayback() || !buf || !(playLoopSeconds > 0) || !ctx) return;
  const at = Math.max(loopRestartAt({ playClock, playOffset, loopSeconds: playLoopSeconds }), ctx.currentTime);
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buf;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start(at, 0);
  queuedLoop = { source, gain, at, buf };
  source.onended = () => {
    if (queuedLoop?.source === source) queuedLoop = null;
    if (synth === source) finishPass(buf);
    else disconnectGain(gain);
  };
  loopWatch = setTimeout(promoteQueuedLoop, Math.max(0, (at - ctx.currentTime) * 1000));
}

function finishPass(buf) {
  synth = null;
  if (timing) {
    timing.stop();
    timing = null;
  }
  document.querySelectorAll('.hl').forEach((e) => e.classList.remove('hl'));
  clearTileHighlight();
  if (canLoopPlayback()) {
    if (queuedLoop) promoteQueuedLoop();
    else {
      startBuffer(buf, 0);
      if (audioTarget === 'play') {
        startTiming();
        startProgress();
      }
      if (audioTarget === 'previewDraft') startProgress();
    }
    return;
  }
  stop();
}

function startTiming() {
  if (timing) {
    timing.stop();
    timing = null;
  }
  const score = !$('paper')?.hidden && paperView ? paperView : playView;
  if (!score) return;
  timing = new ABCJS.TimingCallbacks(score, {
    eventCallback: (ev) => {
      document.querySelectorAll('.hl').forEach((e) => e.classList.remove('hl'));
      if (!ev) {
        clearTileHighlight();
        return;
      }
      if (ev.elements) ev.elements.flat().forEach((e) => e.classList.add('hl'));
      const bar = barIndexFromEvent(ev);
      if (bar >= 0 && !discovery) {
        playBar = bar + 1;
        highlightTile(bar);
        syncBarLabel();
      }
    },
  });
  timing.start(heardSeconds(), 'seconds');
}

function followVisibleScore() {
  if (playing && audioTarget === 'play') startTiming();
}

function armSource(buf, offset, source, gain) {
  source.buffer = buf;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.onended = () => {
    if (synth !== source) {
      disconnectGain(gain);
      return;
    }
    finishPass(buf);
  };
  source.start(0, Math.max(0, offset));
}

function startBuffer(buf, offset = 0) {
  releaseAudio();
  synth = ctx.createBufferSource();
  playGain = ctx.createGain();
  playOffset = Math.max(0, offset);
  playClock = ctx.currentTime;
  playBuffer = buf;
  armSource(buf, playOffset, synth, playGain);
  queueLoop(buf);
}

function crossfadeTo(buf, offset = 0) {
  if (!synth || !playGain || !ctx) {
    startBuffer(buf, offset);
    return;
  }
  const fade = 0.045;
  const now = ctx.currentTime;
  cancelQueuedLoop();
  releaseTails();
  haltSource(fading);
  disconnectGain(fadingGain);
  fading = synth;
  fadingGain = playGain;
  fading.onended = null;
  fadingGain.gain.cancelScheduledValues(now);
  fadingGain.gain.setValueAtTime(fadingGain.gain.value, now);
  fadingGain.gain.linearRampToValueAtTime(0, now + fade);
  const outgoing = fading;
  fading.stop(now + fade + 0.02);
  fading.onended = () => {
    if (fading !== outgoing) return;
    fading = null;
    disconnectGain(fadingGain);
    fadingGain = null;
  };
  synth = ctx.createBufferSource();
  playGain = ctx.createGain();
  playGain.gain.setValueAtTime(0, now);
  playGain.gain.linearRampToValueAtTime(1, now + fade);
  playOffset = Math.max(0, offset);
  playClock = now;
  playBuffer = buf;
  armSource(buf, playOffset, synth, playGain);
  queueLoop(buf);
}

function heardSeconds() {
  if (!playing) return 0;
  const raw = playOffset + Math.max(0, ctx.currentTime - playClock);
  return wrapHeardSeconds(raw, playLoopSeconds, canLoopPlayback());
}

// All audition paths share one transport, including cancellation while samples load.
async function audition(target, item, offset = 0, keepBeat = false) {
  // Render at the new tempo without repitching samples or stopping the old
  // buffer during synthesis. A newer request or a pause cancels the swap.
  const replacing = keepBeat && playing && audioTarget === target && (target === 'play' || target === 'previewDraft');
  if (!replacing) stop();
  const request = ++audioRequest;
  audioTarget = target;
  const bpm = tempoOf(item);
  if (!replacing) soundingBpm = bpm;
  if (target === 'keeper') keeperPlayingId = item.id;
  syncKeeperPlayButtons();
  if (!replacing) $('hear').textContent = 'Klänge laden …';
  try {
    const score = target === 'play' && hearSource === 'edit'
      ? discoveryView ?? view
      : ABCJS.renderAbc('keeperPreview', item.abc, { responsive: 'resize', add_classes: true })[0];
    if (!replacing) playView = score;
    const buf = await getAudio(score, item.abc, item.program);
    if (request !== audioRequest) return;
    if (replacing) {
      offset = offsetAtTempo(heardSeconds(), soundingBpm, bpm, item.bars?.length ?? variants[current]?.bars.length);
      playView = score;
    }
    soundingBpm = bpm;
    playing = true;
    rememberLoop(buf, score, item);
    const startAt = offset < (playLoopSeconds || buf.duration) ? offset : 0;
    if (replacing) crossfadeTo(buf, startAt);
    else startBuffer(buf, startAt);
    if (audioTarget === 'play') {
      startTiming();
      startProgress();
      syncPlaybar();
    }
    if (audioTarget === 'previewDraft') startProgress();
    if (target === 'bar') highlightTile(focusBar);
    $('hear').textContent = [target === 'keeper' || (discovery && target === 'play') ? '' : item.name, hint()].filter(Boolean).join(' · ');
  } catch (error) {
    if (request !== audioRequest) return;
    stop();
    $('hear').textContent = 'Vorhören fehlgeschlagen. ' + error.message;
  }
}

function draw(adoptView = null) {
  if (adoptView) {
    // Keep the same buffer, pending audio request and ABC timing callbacks alive.
    $('paper').replaceChildren(...adoptView.paper.childNodes);
    view = paperView = adoptView.score;
    return;
  }
  stop();
  renderEditScore();
}

function scoreAbc() {
  if (discovery) return heardDiscovery(discovery, hearSource)?.abc?.trim() || '';
  return $('abc').value.trim();
}

function refreshScore() {
  if ($('paper')?.hidden) return;
  const abc = scoreAbc();
  if (!abc) {
    $('paper').replaceChildren();
    paperView = null;
    if (!discovery) view = null;
    return;
  }
  const score = ABCJS.renderAbc('paper', abc, { responsive: 'resize', add_classes: true })[0];
  paperView = score;
  if (!discovery) {
    view = score;
    if (!playing) playView = view;
  }
  followVisibleScore();
}

function renderEditScore() {
  const abc = $('abc').value.trim();
  if (!abc) {
    $('paper').replaceChildren();
    view = null;
    return;
  }
  view = paperView = ABCJS.renderAbc('paper', abc, { responsive: 'resize', add_classes: true })[0];
  if (!playing) playView = view;
  else followVisibleScore();
}

function snapshot() {
  return {
    variant: variants[current],
    style: $('style').value,
    mut: +$('mut').value,
    program: $('prog').value,
    bassProgram: $('bassProg')?.value || 'same',
    lage: $('lage')?.value || 'kompakt',
    bpm: editBpm,
    movement: $('pat').value,
    groove,
  };
}

function cloneVariants(list) {
  return (list || []).map((v) => ({
    ...v,
    bars: (v.bars || []).map((bar) => cloneBar(bar)),
  }));
}

function firstChords(bars) {
  return (bars || []).map((bar) => ({ ...(bar[0] || bar) }));
}

function fillVariantSelect() {
  const sel = $('variant');
  sel.replaceChildren(
    ...variants.map((v, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = v.name;
      return opt;
    }),
  );
  sel.disabled = !variants.length;
}

function saveStore() {
  queueSave();
}

function queueSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    persistSession().catch(() => {
      $('storageMsg').textContent = 'Speichern im Browser fehlgeschlagen. Änderungen bleiben nur in diesem Tab.';
    });
  }, 280);
}

function snapshotSession() {
  if (!currentSession) return null;
  return {
    ...currentSession,
    discovering: !!discovery,
    discoveryIndex: discovery ? throws.indexOf(discovery) : 0,
    keepers,
    throws,
    live: captureWorkbench(),
    origin: points.start(),
    previous: points.previous(),
    updatedAt: new Date().toISOString(),
  };
}

async function persistSession() {
  if (!sessionStore || !currentSession) return;
  currentSession = snapshotSession();
  await sessionStore.put(currentSession);
  await sessionStore.setActive(currentSession.id);
  sessions = await sessionStore.list();
  $('storageMsg').textContent = '';
  syncSessionChrome();
}

function syncSessionChrome() {
  if ($('sessionName')) $('sessionName').textContent = currentSession?.name || 'Neue Session';
  const label = backupLabel(currentSession?.backedUpAt);
  if ($('backupHint')) $('backupHint').textContent = label;
  if ($('sessionBackupHint')) $('sessionBackupHint').textContent = label;
}

function syncHearMode() {
  $('hearOrigin')?.setAttribute('aria-pressed', String(hearSource === 'origin'));
  $('hearEdit')?.setAttribute('aria-pressed', String(hearSource === 'edit'));
  syncHeart();
}

function syncHeart() {
  const status = keeperStatus(keepers, selectedPlayItem());
  const saved = status === 'saved';
  const heart = $('remember');
  heart.classList.toggle('main', !!discovery && !saved);
  heart.classList.toggle('is-saved', saved);
  heart.disabled = status === 'empty' || saved || !!(audioTarget && audioTarget !== 'play') ||
    (playing && soundingBpm !== tempoOf(selectedPlayItem() ?? {}));
  const name = discovery?.name ?? (hearSource === 'origin' ? 'Original' : 'Idee');
  const label = `${name} ${saved ? 'gespeichert' : 'speichern'}`;
  heart.setAttribute('aria-label', label);
  const short = saved ? 'Gespeichert' : 'Speichern';
  if ($('heartLabel').textContent !== short) $('heartLabel').textContent = short;
  if ($('rememberIdea')) {
    $('rememberIdea').textContent = saved ? 'Diese Idee gemerkt' : 'Diese Idee merken';
    $('rememberIdea').disabled = status === 'empty' || status === 'full' || !!(audioTarget && audioTarget !== 'play') ||
      (playing && soundingBpm !== tempoOf(selectedPlayItem() ?? {}));
  }
}

function rememberCurrentIdea() {
  const status = keeperStatus(keepers, selectedPlayItem());
  if (status === 'empty' || status === 'saved') return status;
  if (status === 'full') {
    $('playerMsg').textContent = '10 Ideen gespeichert. Unter „Meine Ideen“ Platz schaffen.';
    return status;
  }
  const take = discovery
    ? keepDiscovery(heardDiscovery(discovery, hearSource), takeId())
    : points.attach(hearSource === 'origin' ? { ...points.start(), id: takeId() } : captureWorkbench());
  keepers = addKeeper(keepers, take);
  saveStore();
  renderKeeperList();
  $('playerMsg').textContent = '';
  return 'kept';
}

function openIdeas() {
  $('keeperExtras').hidden = true;
  $('keeperMore').setAttribute('aria-expanded', 'false');
  $('keeperMore').textContent = 'Export';
  $('keeperMsg').textContent = '';
  $('keeperDialog').showModal();
  syncExport();
}

function activeTake() {
  if (discovery) return heardDiscovery(discovery, hearSource);
  return hearSource === 'origin' ? points.start() : variants[current];
}

function syncBarLabel() {
  const bars = activeTake()?.bars?.length || 0;
  $('playBars').textContent = bars ? `Takt ${Math.min(Math.max(playBar, 1), bars)} von ${bars}` : '';
}

function beatStripWanted(bars = activeTake()?.bars?.length || 0) {
  return bars > 0 && bars <= 8;
}

function renderBeatStrip(bars = activeTake()?.bars?.length || 0) {
  const strip = $('beatStrip');
  if (!strip) return;
  strip.hidden = !beatStripWanted(bars);
  if (strip.hidden) {
    strip.replaceChildren();
    return;
  }
  const count = Math.max(0, bars);
  const beats = count * 4;
  if (strip.childElementCount === count && strip.querySelectorAll('i').length === beats) return;
  strip.replaceChildren(...Array.from({ length: count }, (_, bar) => {
    const group = document.createElement('div');
    for (let q = 0; q < 4; q++) {
      const beat = bar * 4 + q;
      const dot = document.createElement('i');
      if (beat % 4 === 0) dot.className = 'downbeat';
      group.append(dot);
    }
    return group;
  }));
}

function syncBeatStrip(seconds = 0, lit = false) {
  const strip = $('beatStrip');
  if (!strip) return;
  renderBeatStrip();
  if (strip.hidden) return;
  const dots = strip.querySelectorAll('i');
  const current = lit && dots.length
    ? Math.min(dots.length - 1, Math.floor(seconds * soundingBpm / 60))
    : -1;
  for (let i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i === current);
}

function syncPlaybar() {
  const take = activeTake();
  const auditioned = keeperPlayingId && keepers.find(k => k.id === keeperPlayingId);
  const draft = audioTarget === 'previewDraft';
  const has = !!(take || auditioned || draft);
  const tempoLocked = hearSource === 'origin';
  if ($('playbar')) $('playbar').hidden = !has;
  document.body.classList.toggle('has-playbar', has);
  $('transport').hidden = !!auditioned;
  $('keeperAudition').hidden = !auditioned;
  $('keeperPlaying').textContent = auditioned ? auditioned.name : '';
  $('transport').classList.toggle('simple', true);
  for (const id of ['rewind', 'stop', 'loop', 'playBars']) $(id).hidden = true;
  const active = audioTarget === 'play';
  $('play').hidden = draft;
  if ($('playFromStart')) $('playFromStart').hidden = draft;
  $('play').title = active ? 'Pause' : 'Abspielen';
  $('play').setAttribute('aria-label', $('play').title);
  $('play').querySelector('path').setAttribute('d', active ? 'M6 5h4v14H6zm8 0h4v14h-4z' : PLAY_PATH);
  $('remember').hidden = draft;
  $('playName').textContent = draft ? 'Eigene Akkordfolge' : take?.name || '';
  syncBarLabel();
  renderBeatStrip();
  if (!playing) syncBeatStrip(0, false);
  setGrooveLock('loop', loopOn());
  $('loop').title = loopOn() ? 'Loop an' : 'Loop';
  const origin = hearSource === 'origin';
  const bpm = draft ? draftBpm : discovery || origin ? tempoOf(take || {}) : editBpm;
  $('tempoControl').hidden = draft;
  $('tempoSlider').hidden = tempoLocked || draft;
  $('bpm').disabled = tempoLocked || draft;
  $('bpm').value = bpm;
  $('bpm').setAttribute('aria-valuetext', `${bpm} BPM`);
  $('tempoValue').textContent = `${origin && !draft ? 'Original · ' : ''}${playing ? soundingBpm : bpm} BPM`;
  $('hearOrigin').parentElement.hidden = discovery ? !discoveryChanged(discovery) : draft;
  $('transport').classList.toggle('comparing', !draft && (!discovery || discoveryChanged(discovery)));
  // Restore actions stay out of the beginner flow; hearing Original is enough.
  $('restoreStart').hidden = true;
  $('previousTake').hidden = true;
  if ($('restoreStart').closest('.restore-row')) $('restoreStart').closest('.restore-row').hidden = true;
  syncHearMode();
}

function stopProgress() {
  if (progressRaf) cancelAnimationFrame(progressRaf);
  progressRaf = 0;
  if ($('playProgress') && !playing) $('playProgress').style.width = playBar > 1 ? $('playProgress').style.width : '0%';
  if (!playing) syncBeatStrip(0, false);
}

function startProgress() {
  stopProgress();
  let lastStep = -1;
  const tick = () => {
    if (!playing || !playDuration) return;
    const seconds = heardSeconds();
    const ratio = Math.min(1, seconds / playDuration);
    if ($('playProgress')) $('playProgress').style.width = `${ratio * 100}%`;
    if (audioTarget === 'previewDraft') {
      paintGridFill(0);
      paintTapChips(seconds);
    } else {
      paintGridFill(seconds);
      clearTapChips();
    }
    followChangedHighlight(seconds);
    if (discovery && audioTarget === 'play') syncBeatStrip(seconds, true);
    if (discovery && audioTarget === 'play') {
      const step = Math.min(discovery.bars.length * 8 - 1, Math.floor(seconds * soundingBpm / 30));
      if (step !== lastStep) {
        lastStep = step;
        playBar = Math.floor(step / 8) + 1;
        highlightTile(playBar - 1);
        $('discoveryBars').children[playBar - 1]?.children[step % 8]?.classList.add('beat');
      }
    }
    progressRaf = requestAnimationFrame(tick);
  };
  tick();
}

function selectedPlayItem() {
  if (discovery) return heardDiscovery(discovery, hearSource);
  if (hearSource === 'origin') {
    const start = points.start();
    if (start) return { ...start, name: 'Original' };
  }
  return liveExportItem();
}

function playSelected(offset = 0, keepBeat = false) {
  const item = selectedPlayItem();
  if (!item || (hearSource === 'edit' && !view && !discoveryView)) return;
  audition('play', item, offset, keepBeat);
}

function setHearSource(next) {
  if (next === hearSource) return;
  if (next === 'origin' && discovery && !discoveryChanged(discovery)) return;
  if (next === 'origin' && !discovery && !points.start()) return;
  clearTimeout(tempoTimer);
  clearTimeout(emotionTimer);
  const resume = audioTarget === 'play';
  hearSource = next;
  renderHeardTiles();
  if (discovery) renderDiscovery(heardDiscovery(discovery, hearSource), !!variants.length);
  refreshScore();
  syncPlaybar();
  if (resume) playSelected(0, true);
}

function clearWorkbench() {
  stop();
  discovery = discoveryView = null;
  editLoop = false;
  editBpm = draftBpm = 72;
  renderDiscovery(null, false);
  original = [];
  variants = [];
  current = 0;
  locks = new Map();
  editEmotions = {};
  editEmotionSkip = {};
  editEmotionTrail = [];
  focusBar = -1;
  formState = null;
  liveBriefs = {};
  sourceText = '';
  previousDraft = null;
  hearSource = 'edit';
  playBar = 1;
  points.reset();
  $('workbench').hidden = true;
  $('welcome').hidden = false;
  $('output').hidden = true;
  $('paper').hidden = true;
  if ($('scoreExpertRow')) $('scoreExpertRow').hidden = true;
  setScoreLarge(false);
  setScoreOpen(false);
  setExpertOpen(false);
  $('abc').value = '';
  $('chords').value = '';
  $('undoDraft').hidden = true;
  $('tiles').replaceChildren();
  $('paper').replaceChildren();
  view = null;
  playView = null;
  fillVariantSelect();
  if ($('formId')) $('formId').value = '';
  if ($('formMsg')) $('formMsg').textContent = '';
  syncPlaybar();
  openArea(null);
}

async function openSession(id) {
  stop();
  clearTimeout(saveTimer);
  discovery = discoveryView = null;
  const session = (await sessionStore.get(id)) || currentSession;
  if (!session) return;
  currentSession = session;
  keepers = session.keepers || [];
  throws = session.throws || [];
  hearSource = 'edit';
  playBar = 1;
  renderDiscovery(null, !!session.live);
  renderKeeperList();
  if (session.live?.bars?.length || session.live?.variants?.length) {
    points.restore(session.origin || session.live, session.previous);
    restoreWorkbench(session.live, false);
  } else {
    clearWorkbench();
  }
  const preview = throws[session.discoveryIndex] ?? throws[0];
  if (session.discovering && preview?.variants?.[0]?.worldId) previewWorld(preview, false);
  await sessionStore.setActive(session.id);
  sessions = await sessionStore.list();
  syncSessionChrome();
  syncPlaybar();
  renderSessionList();
}

function renderSessionList() {
  const box = $('sessionList');
  if (!box) return;
  box.replaceChildren(
    ...sessions.map((session) => {
      const row = document.createElement('div');
      row.className = 'session-row' + (session.id === currentSession?.id ? ' is-active' : '');
      const meta = sessionSummary(session);
      const name = document.createElement('strong');
      name.textContent = meta.name;
      const info = document.createElement('span');
      info.className = 'session-meta';
      info.textContent = `${meta.keeperCount} ${meta.keeperCount === 1 ? 'Idee' : 'Ideen'} · ${new Date(meta.updatedAt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}`;
      const open = document.createElement('button');
      open.type = 'button';
      open.textContent = session.id === currentSession?.id ? 'Aktiv' : 'Öffnen';
      open.disabled = session.id === currentSession?.id;
      open.onclick = async () => {
        await persistSession();
        await openSession(session.id);
        $('sessionMsg').textContent = 'Session geöffnet.';
      };
      const del = document.createElement('button');
      del.type = 'button';
      del.textContent = 'Löschen';
      del.onclick = async () => {
        if (!window.confirm(`Session „${session.name}“ löschen? Das kann nicht rückgängig gemacht werden.`)) return;
        const wasCurrent = session.id === currentSession?.id;
        await sessionStore.remove(session.id);
        sessions = await sessionStore.list();
        if (wasCurrent) {
          if (sessions[0]) await openSession(sessions[0].id);
          else {
            const fresh = createSession();
            await sessionStore.put(fresh);
            await openSession(fresh.id);
          }
        }
        renderSessionList();
        $('sessionMsg').textContent = 'Session gelöscht.';
      };
      row.append(name, info, open, del);
      return row;
    }),
  );
}

async function bootSessions() {
  try {
    sessionStore = await openSessionStore();
  } catch {
    sessionStore = createMemoryStore();
    $('storageMsg').textContent = 'Browser-Speicher nicht verfügbar. Die Session bleibt nur in diesem Tab.';
  }
  const library = await bootLibrary(sessionStore, {
    legacyJson: localStorage.getItem(STORE_KEY),
    cachedJson: localStorage.getItem(LIBRARY_KEY),
  });
  sessions = library.sessions;
  await openSession(library.activeId || sessions[0]?.id);
}

async function markBackup() {
  if (!currentSession) return;
  currentSession = { ...snapshotSession(), backedUpAt: new Date().toISOString() };
  await persistSession();
}

function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function takeId() {
  return String(Date.now()) + '-' + Math.random().toString(16).slice(2, 6);
}

function captureWorkbench(name) {
  if (!variants[current]) return null;
  return {
    id: takeId(),
    name: name || variants[current].name,
    abc: $('abc').value,
    program: $('prog').value,
    bassProgram: $('bassProg')?.value || 'same',
    lage: $('lage')?.value || 'kompakt',
    bpm: editBpm,
    selected: false,
    compare: null,
    bars: variants[current].bars.map((bar) => cloneBar(bar)),
    original: original.map((c) => ({ ...c })),
    variants: cloneVariants(variants),
    current,
    style: $('style').value,
    mut: +$('mut').value,
    fuelle: harmonyOpts().fuelle,
    treue: harmonyOpts().treue,
    wechsel: harmonyOpts().wechsel,
    movement: $('pat').value,
    grooveSettings: grooveSettings(),
    tricks: $('tricks').value,
    loop: editLoop,
    groove: groove ? groove.map((sec) => ({ ...sec })) : null,
    locks: [...locks.entries()].map(([i, bar]) => [i, cloneBar(bar)]),
    emotions: { ...editEmotions },
    emotionSkip: { ...editEmotionSkip },
    emotionTrail: editEmotionTrail.map((entry) => ({
      ...entry,
      bars: entry.bars.map((bar) => cloneBar(bar)),
      groove: entry.groove ? entry.groove.map((sec) => ({ ...sec })) : null,
    })),
    ...liveBriefs,
    chordsText: sourceText,
    formId: formState?.formId || '',
    formSeed: (discovery?.formSeed || formState?.material?.A || []).map((bar) => cloneBar(bar)),
    formMaterial: formState?.material
      ? Object.fromEntries(
          Object.entries(formState.material).map(([k, bars]) => [k, bars.map((bar) => cloneBar(bar))]),
        )
      : null,
    sectionLocks: [],
  };
}

function restoreWorkbench(item, switching = true) {
  if (!item?.bars?.length && !item?.variants?.length) return;
  const outgoing = switching ? captureWorkbench() : null;
  const fromKeeper = audioTarget === 'keeper' && item.id === keeperPlayingId;
  let adoptView = null;
  if (fromKeeper) {
    adoptView = { paper: $('keeperPreview'), score: playView };
    keeperPlayingId = null;
    audioTarget = 'play';
    playBar = Math.floor(heardSeconds() * item.bpm / 240) + 1;
  } else if (discovery && (item === discovery || (audioTarget === 'play' && item.abc === discovery.abc))) {
    adoptView = { paper: $('previewPaper'), score: discoveryView };
  }
  if (discovery) {
    discovery = discoveryView = null;
    renderDiscovery(null, true);
  }
  sourceText = item.chordsText || firstChords(item.bars).map(sym).join(', ');
  useSpelling(sourceText);
  $('chords').value = sourceText;
  if (item.style) $('style').value = item.style;
  if (item.mut != null) $('mut').value = String(item.mut);
  if ($('fuelle') && item.fuelle != null) $('fuelle').value = String(item.fuelle);
  if ($('treue') && item.treue != null) $('treue').value = String(item.treue);
  if ($('wechsel') && item.wechsel != null) $('wechsel').value = String(item.wechsel);
  if (item.program) $('prog').value = String(item.program);
  if ($('bassProg') && item.bassProgram) $('bassProg').value = String(item.bassProgram);
  if ($('lage') && item.lage) $('lage').value = item.lage;
  editBpm = tempoOf(item);
  if (item.movement) $('pat').value = item.movement;
  $('tricks').value = item.tricks ?? '';
  const settings = item.grooveSettings;
  $('grooveChar').value = settings?.character ?? 'zufall';
  $('groovePlay').value = settings?.spielweise ?? 'gemischt';
  $('grooveBass').value = settings?.bass ?? 'familie';
  setGrooveLock('lockFigure', settings?.lockFigure);
  setGrooveLock('lockBass', settings?.lockBass);
  editLoop = !!item.loop;
  if (item.groove) restoreGroove(item.groove);
  ensureGroove();
  locks = new Map((item.locks || []).map(([i, bar]) => [+i, cloneBar(bar)]));
  editEmotions = { ...(item.emotions || {}) };
  editEmotionSkip = { ...(item.emotionSkip || {}) };
  editEmotionTrail = (item.emotionTrail || []).map((entry) => ({
    ...entry,
    bars: (entry.bars || []).map((bar) => cloneBar(bar)),
    groove: entry.groove ? entry.groove.map((sec) => ({ ...sec })) : null,
  }));
  renderEmotions();
  if (item.variants?.length) {
    variants = cloneVariants(item.variants);
    original = (item.original || firstChords(variants[0]?.bars)).map((c) => ({ ...c }));
    current = Math.min(item.current || 0, variants.length - 1);
    if (keepers.includes(item)) variants[current].name = item.name;
  } else if (item.bars?.length) {
    variants = [
      {
        name: item.name || 'Idee',
        text: 'Zurückgeladen.',
        bars: item.bars.map((bar) => cloneBar(bar)),
      },
    ];
    original = firstChords(item.bars);
    current = 0;
  } else {
    return;
  }
  if (item.formId && item.formMaterial) {
    if ($('formId')) $('formId').value = item.formId;
    formState = {
      formId: item.formId,
      material: Object.fromEntries(
        Object.entries(item.formMaterial).map(([k, bars]) => [k, bars.map((bar) => cloneBar(bar))]),
      ),
      sectionLocks: new Set(),
    };
  } else {
    formState = null;
    if ($('formId')) $('formId').value = '';
  }
  focusBar = -1;
  fillVariantSelect();
  show(current, item.abc, adoptView);
  if (item.abc && item.briefText != null) liveBriefs.briefText = item.briefText;
  if (item.abc && item.ideaText != null) liveBriefs.ideaText = item.ideaText;
  if (switching) {
    // A saved preview is its own original. Normalize its missing editor defaults
    // before comparison so restoring it twice cannot erase the previous edit.
    const ownOriginal = !item.origin || (item.id && item.id === item.origin.id);
    points.begin(ownOriginal ? captureWorkbench() : item, outgoing);
  }
  enterWorkbench(!!adoptView);
  if (fromKeeper) {
    syncKeeperPlayButtons();
    if (playing) {
      startTiming();
      startProgress();
    }
  }
  queueSave();
}

function rememberThrow(snap = captureWorkbench()) {
  if (!snap) return;
  throws = pushThrow(throws, points.attach(snap));
  saveStore();
}

function freshMaterial(baseBars) {
  const A = (baseBars || []).map((bar) => cloneBar(bar));
  const built = build(firstChords(A), $('style').value, +$('mut').value, harmonyOpts());
  return {
    A,
    "A'": (built[1] || built[0]).bars.map((bar) => cloneBar(bar)),
    B: (built[2] || built[0]).bars.map((bar) => cloneBar(bar)),
    C: (built[3] || built[0]).bars.map((bar) => cloneBar(bar)),
  };
}

function materialForForm(formId, material) {
  const plan = sectionPlan(formId);
  const sections = {};
  for (const [label, key] of Object.entries(plan)) {
    sections[label] = (material[label] || material[key] || []).map((bar) => cloneBar(bar));
  }
  return sections;
}

function currentFormSeed() {
  return formSeedBars({
    currentBars: discovery?.bars || variants[current]?.bars,
    seedBars: discovery?.formSeed || formState?.material?.A,
    startBars: discovery?.start?.bars || original,
  });
}

function writeFormBars(bars, formId, seed, sections = []) {
  const nextBars = bars.map((bar) => cloneBar(bar));
  variants = [
    {
      name: variants[current]?.name || discovery?.name || 'Idee',
      text: formId ? 'Songform.' : variants[current]?.text || '',
      bars: nextBars,
      sections,
      worldId: variants[current]?.worldId || discovery?.variants?.[0]?.worldId,
    },
  ];
  current = 0;
  locks = pruneLocks(locks, nextBars.length);
  sourceText = firstChords(nextBars).map(sym).join(', ');
  if ($('chords')) $('chords').value = sourceText;
  if (discovery) {
    discovery.bars = nextBars.map((bar) => cloneBar(bar));
    discovery.formId = formId || '';
    discovery.sections = sections;
    discovery.formSeed = seed.map((bar) => cloneBar(bar));
    discovery.formMaterial = formState?.material
      ? Object.fromEntries(
          Object.entries(formState.material).map(([k, section]) => [k, section.map((bar) => cloneBar(bar))]),
        )
      : null;
    if (!formId) {
      delete discovery.formSeed;
      discovery.formMaterial = null;
    }
    if (discovery.variants?.[0]) discovery.variants[0].bars = discovery.bars.map((bar) => cloneBar(bar));
    discovery.abc = toABC({ name: discovery.name, bars: discovery.bars }, discovery);
    discovery.chordsText = sourceText;
    const index = throws.indexOf(discovery);
    if (index >= 0) throws[index] = discovery;
    hearSource = 'edit';
    renderDiscovery(discovery, true);
    renderTiles(discovery);
    refreshScore();
    refreshDiscoveryBriefs(true);
    syncExport();
    syncPlaybar();
    hearNow(discovery);
  } else {
    show(0);
    hearNow(liveHearItem());
  }
  queueSave();
}

function restoreFormSeed() {
  const seed = currentFormSeed();
  if (!seed.length) return;
  formState = null;
  writeFormBars(seed, '', seed);
  if ($('formMsg')) $('formMsg').textContent = '';
}

function buildSongForm() {
  const formId = $('formId')?.value;
  if (!formId) {
    restoreFormSeed();
    return;
  }
  if (!discovery && !variants[current]) return;
  const seed = currentFormSeed();
  if (!seed.length || !formFits(formId, seed.length)) return;
  const next = freshMaterial(seed);
  formState = { formId, sectionLen: seed.length, material: next, sectionLocks: new Set() };
  const form = assembleForm(formId, materialForForm(formId, next));
  writeFormBars(form.bars, formId, seed, form.sections);
  if ($('formMsg')) $('formMsg').textContent = form.name + ' · ' + form.bars.length + ' Takte.';
}

function placeExport() {
  const output = $('output');
  const card = $('keeperDialog')?.querySelector('.keeper-dialog-card');
  if ($('keeperDialog')?.open && card) card.append(output);
  else if (output.parentElement !== document.querySelector('main')) document.querySelector('main').append(output);
}

function syncExport() {
  syncHeart();
  placeExport();
  const targets = currentExportTargets();
  const { label, brief: item } = exportContext(targets);
  const saved = targets.length > 0 && targets[0].id !== 'live';
  $('output').hidden = !$('keeperDialog')?.open || $('keeperExtras').hidden || !saved;
  $('exportHint').textContent = label;
  $('clearSelection').hidden = !saved;
  $('briefTools').hidden = !item;
  $('multiHint').hidden = targets.length < 2;
  $('xmsg').textContent = '';
  $('briefText').value = item?.briefText ?? '';
  $('ideaText').value = item?.ideaText ?? '';
  if (item && item.briefText == null && item.bars?.length) {
    const snap = {
      variant: { name: item.name, text: '', bars: item.bars },
      style: item.style || 'pop',
      mut: item.mut ?? 2,
      program: item.program,
      bassProgram: item.bassProgram || 'same',
      lage: item.lage || 'kompakt',
      bpm: item.bpm,
      movement: item.movement || 'mix',
      groove: item.groove,
    };
    $('briefText').value = buildSimpleBrief(snap);
    $('ideaText').value = buildSongIdeaSeed(snap);
  }
}

function klangOpts() {
  return {
    bpm: editBpm,
    program: $('prog').value,
    bassProgram: $('bassProg')?.value || 'same',
    lage: $('lage')?.value || 'kompakt',
  };
}

function refreshBriefs() {
  const snap = snapshot();
  liveBriefs = { briefText: buildSimpleBrief(snap), ideaText: buildSongIdeaSeed(snap) };
  syncExport();
}

function discoverySnap(take = discovery) {
  if (!take) return null;
  return {
    variant: { ...(take.variants?.[0] || {}), name: take.variants?.[0]?.name || take.name, bars: take.bars },
    style: take.style,
    mut: take.mut,
    program: take.program,
    bassProgram: take.bassProgram,
    lage: take.lage,
    bpm: tempoOf(take),
    movement: take.movement,
    groove: take.groove,
  };
}

function refreshDiscoveryBriefs(force = false) {
  if (!discovery) return;
  const snap = discoverySnap();
  const briefText = buildSimpleBrief(snap);
  const ideaText = buildSongIdeaSeed(snap);
  if (force || discovery.briefText == null || discovery.briefText === discovery.autoBrief) discovery.briefText = briefText;
  if (force || discovery.ideaText == null || discovery.ideaText === discovery.autoIdea) discovery.ideaText = ideaText;
  discovery.autoBrief = briefText;
  discovery.autoIdea = ideaText;
}

function paintDiscovery() {
  if (!discovery) return;
  discovery.program = $('prog').value;
  discovery.bassProgram = $('bassProg')?.value || discovery.bassProgram || 'same';
  discovery.lage = $('lage')?.value || discovery.lage || 'kompakt';
  discovery.movement = $('pat').value || discovery.movement;
  discovery.abc = toABC({ name: discovery.name, bars: discovery.bars }, discovery);
  if (discovery.variants?.[0]) discovery.variants[0].bars = discovery.bars.map((bar) => cloneBar(bar));
  const index = throws.indexOf(discovery);
  if (index >= 0) throws[index] = discovery;
}

function liveHearItem() {
  if (discovery) return discovery;
  if (!variants[current]) return null;
  return { abc: $('abc').value, program: $('prog').value, bars: variants[current].bars, bpm: editBpm };
}

function syncScore(live = false) {
  hearSource = 'edit';
  if (discovery) {
    paintDiscovery();
    renderDiscovery(discovery, !!variants.length);
    renderTiles(heardDiscovery(discovery, hearSource));
    if (live) hearNow(discovery);
    else hearEmotionSoon(discovery);
    refreshScore();
    refreshDiscoveryBriefs();
    syncExport();
    syncPlaybar();
    queueSave();
    return;
  }
  if (!variants[current]) return;
  $('abc').value = toABC(variants[current], klangOpts());
  refreshScore();
  refreshBriefs();
  syncPlaybar();
  if (live) hearNow(liveHearItem());
  queueSave();
}

function commitTile(input, barIndex) {
  if (hearSource === 'origin') return;
  const v = discovery || variants[current];
  if (!v) return;
  const fallback = (v.bars[barIndex] || []).map(sym).join(' ');
  if (input.value === fallback) return;
  try {
    const parsed = parse(input.value);
    const chords = clampBar(parsed);
    v.bars[barIndex] = chords;
    if (locks.has(barIndex)) {
      locks.set(barIndex, cloneBar(chords));
      if (discovery) discovery.locks = [...locks.entries()];
      else stampLocksOntoVariants();
    }
    input.value = chords.map(sym).join(' ');
    input.classList.remove('err');
    $('tileMsg').textContent =
      parsed.length > MAX_CHORDS_PER_BAR ? 'Pro Takt höchstens zwei Akkorde.' : '';
    syncScore();
  } catch (e) {
    input.value = fallback;
    input.classList.add('err');
    const note = e.message + ' — Takt zurückgesetzt.';
    $('tileMsg').textContent = note;
    window.setTimeout(() => {
      input.classList.remove('err');
      if ($('tileMsg').textContent === note) $('tileMsg').textContent = '';
    }, 2500);
  }
}

function markFocusTile() {
  $('rerollBar').hidden = !variants[current]?.bars[focusBar] || locks.has(focusBar);
  $('rerollBar').textContent = `Takt ${focusBar + 1} neu`;
  document.querySelectorAll('#tiles .tile').forEach((tile) => {
    tile.classList.toggle('focus', +tile.dataset.bar === focusBar);
  });
}

function harmonyOpts() {
  return {
    trickFamilies: optionalSelectIds($('tricks')),
    fuelle: $('fuelle') ? +$('fuelle').value : 1,
    treue: $('treue') ? +$('treue').value : 1,
    wechsel: $('wechsel') ? +$('wechsel').value : 1,
  };
}

function stampLocksOntoVariants() {
  for (const v of variants) {
    for (const [i, bar] of locks) {
      if (i < v.bars.length) v.bars[i] = cloneBar(bar);
    }
  }
}

function toggleLock(barIndex) {
  if (hearSource === 'origin') return;
  const v = discovery || variants[current];
  if (!v?.bars[barIndex]) return;
  if (locks.has(barIndex)) locks.delete(barIndex);
  else {
    locks.set(barIndex, cloneBar(v.bars[barIndex]));
    if (!discovery) stampLocksOntoVariants();
    else discovery.locks = [...locks.entries()];
    syncScore();
  }
  renderTiles(v);
  if (!$('composer').hidden) updateComposerHint();
  const n = locks.size;
  $('tileMsg').textContent = n
    ? n === 1
      ? '1 Takt gesperrt.'
      : n + ' Takte gesperrt.'
    : 'Keine Sperren.';
}

function barIndexFromEvent(ev) {
  const take = activeTake();
  if (!ev || ev.milliseconds == null || !take) return -1;
  const barMs = 240000 / soundingBpm;
  return Math.min(take.bars.length - 1, Math.max(0, Math.floor(ev.milliseconds / barMs)));
}

function heardTiles() {
  if (discovery) return heardDiscovery(discovery, hearSource);
  return heardGrid(hearSource, points.start(), variants[current]);
}

function renderHeardTiles() {
  const take = heardTiles();
  if (take?.bars) renderTiles(take);
}

function previewBar(barIndex) {
  const v = heardTiles();
  if (!v?.bars[barIndex]) return;
  focusBar = barIndex;
  markFocusTile();
  if (discovery && playing && audioTarget === 'play') return;
  const klang = discovery
    ? { program: discovery.program, bassProgram: discovery.bassProgram, lage: discovery.lage, bpm: tempoOf(discovery) }
    : klangOpts();
  const abc = chordPreviewABC(v.bars[barIndex], klang);
  audition('bar', { abc, program: klang.program, name: `Takt ${barIndex + 1}` });
}

function renderTiles(v) {
  const viewingOrigin = hearSource === 'origin';
  $('tiles').replaceChildren(
    ...v.bars.map((bar, barIndex) => {
      const locked = locks.has(barIndex);
      const tile = document.createElement('div');
      tile.className = 'tile' + (locked ? ' locked' : '') + (barIndex === focusBar ? ' focus' : '');
      tile.dataset.bar = String(barIndex);
      const lockBtn = document.createElement('button');
      lockBtn.type = 'button';
      lockBtn.className = 'lock';
      lockBtn.disabled = viewingOrigin;
      lockBtn.setAttribute('aria-pressed', locked ? 'true' : 'false');
      lockBtn.setAttribute(
        'aria-label',
        locked ? 'Takt ' + (barIndex + 1) + ' entsperren' : 'Takt ' + (barIndex + 1) + ' sperren',
      );
      lockBtn.title = locked ? 'Sperre lösen' : 'Takt sperren';
      lockBtn.innerHTML = locked
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/></svg>';
      lockBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleLock(barIndex);
      });
      const input = document.createElement('input');
      input.type = 'text';
      input.value = bar.map(sym).join(' ');
      input.readOnly = viewingOrigin;
      input.setAttribute('aria-label', 'Takt ' + (barIndex + 1));
      input.spellcheck = false;
      input.addEventListener('focus', () => {
        focusBar = barIndex;
        markFocusTile();
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          input.blur();
        }
      });
      input.addEventListener('blur', () => commitTile(input, barIndex));
      input.addEventListener('mousedown', (e) => {
        if (document.activeElement === input) return;
        if (e.detail >= 2) return;
        e.preventDefault();
        previewBar(barIndex);
      });
      input.addEventListener('dblclick', (e) => {
        e.preventDefault();
        input.focus();
        input.select();
      });
      tile.append(lockBtn, input);
      return tile;
    }),
  );
  markFocusTile();
}

async function copyField(id, label, openUrl) {
  const text = $(id).value.trim();
  if (!text) {
    $('xmsg').textContent = 'Zuerst eine Idee hören, dann Briefe.';
    return;
  }
  // Open before await so popup blockers stay quiet.
  if (openUrl) window.open(openUrl, '_blank', 'noopener,noreferrer');
  try {
    await navigator.clipboard.writeText(text);
    $('xmsg').textContent = openUrl
      ? `${label} kopiert — externe Seite geöffnet.`
      : `${label} kopiert (${text.length} Zeichen).`;
  } catch {
    $('xmsg').textContent = openUrl
      ? 'Externe Seite geöffnet — Clipboard blockiert, Text in der Konsole.'
      : 'Clipboard blockiert — Text steht in der Konsole.';
    console.log(text);
  }
}

function show(i, savedABC, adoptView) {
  if (!variants[i]) return;
  hearSource = 'edit';
  $('workbench').hidden = false;
  $('welcome').hidden = true;
  $('tileMsg').textContent = '';
  $('playerMsg').textContent = '';
  current = i;
  stampLocksOntoVariants();
  const v = variants[i];
  const sel = $('variant');
  if (sel.value !== String(i)) sel.value = String(i);
  const description = i === 0 && variants.length > 1 && !v.worldId ? (v.name && v.name !== 'Original' ? v.name : 'Grundfolge') : v.text;
  $('info').textContent = `${v.bars.length} ${v.bars.length === 1 ? 'Takt' : 'Takte'} · ${description}`;
  renderTiles(v);
  $('abc').value = savedABC ?? toABC(v, klangOpts());
  draw(adoptView);
  refreshBriefs();
  syncPlaybar();
  renderEmotions();
  queueSave();
}

function emotionState() {
  if (discovery) {
    return {
      emotions: discovery.emotions || {},
      emotionSkip: discovery.emotionSkip || {},
      emotionTrail: discovery.emotionTrail || [],
    };
  }
  return { emotions: editEmotions, emotionSkip: editEmotionSkip, emotionTrail: editEmotionTrail };
}

function renderEmotions() {
  const box = $('emotionChoices');
  if (!box) return;
  const state = emotionState();
  const ready = !!(discovery || variants[current]);
  box.replaceChildren(...EMOTIONS.map((emotion) => {
    const level = emotionLevel({ emotions: state.emotions }, emotion.id);
    const wrap = document.createElement('div');
    wrap.className = 'emotion-choice';
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.emotion = emotion.id;
    button.disabled = !ready || level >= MAX_EMOTION_STEPS;
    button.append(emotion.label);
    const step = document.createElement('small');
    step.textContent = level ? `Stufe ${level} von ${MAX_EMOTION_STEPS}` : 'Noch unverändert';
    button.append(step);
    button.onclick = () => chooseEmotion(emotion.id);
    wrap.append(button);
    if (level > 0) {
      const undo = document.createElement('button');
      undo.type = 'button';
      undo.className = 'emotion-undo';
      undo.dataset.undo = emotion.id;
      undo.title = `${emotion.label} zurücknehmen`;
      undo.setAttribute('aria-label', `${emotion.label} zurücknehmen`);
      undo.textContent = '↶';
      undo.onclick = (event) => {
        event.stopPropagation();
        undoEmotionStep(emotion.id);
      };
      wrap.append(undo);
    }
    return wrap;
  }));
}

function clearChangedHighlight() {
  changedHighlightOn = false;
  changedHighlightAge = 0;
  changedHighlightHeard = 0;
  for (const tile of document.querySelectorAll('#tiles .tile.changed')) tile.classList.remove('changed');
}

function highlightChangedBars(indexes) {
  clearChangedHighlight();
  for (const index of indexes || []) {
    document.querySelector(`#tiles .tile[data-bar="${index}"]`)?.classList.add('changed');
  }
  if (!indexes?.length) return;
  changedHighlightOn = true;
  changedHighlightHeard = playing ? heardSeconds() : 0;
}

function followChangedHighlight(seconds) {
  if (!changedHighlightOn) return;
  const loop = playLoopSeconds || playDuration || 0;
  changedHighlightAge = advanceHighlightAge(changedHighlightAge, changedHighlightHeard, seconds, loop);
  changedHighlightHeard = seconds;
  if (highlightLoopDone(changedHighlightAge, loop)) clearChangedHighlight();
}

function chooseEmotion(id) {
  const source = discovery || (variants[current] ? {
    ...captureWorkbench(),
    bars: variants[current].bars,
    groove,
    emotions: editEmotions,
    emotionSkip: editEmotionSkip,
    emotionTrail: editEmotionTrail,
    locks: [...locks.entries()],
  } : null);
  if (!source) return;
  const emotion = EMOTIONS.find((item) => item.id === id);
  const result = applyEmotion(source, id);
  if (!result.changed) {
    $('emotionMsg').textContent = `${emotion.label} ist schon so weit wie möglich.`;
    renderEmotions();
    return;
  }
  if (discovery) {
    hearSource = 'edit';
    applyDiscoveryEmotion(result.take);
  } else applyEmotionTake(result.take);
  highlightChangedBars(emotionChangedBars(result.take));
  $('emotionMsg').textContent = `${emotion.label} · Stufe ${result.level}. Der Wechsel kommt beim nächsten Akkord.`;
  hearEmotionSoon(result.take);
}

function applyDiscoveryEmotion(next) {
  const index = throws.indexOf(discovery);
  discovery = rememberStart({ ...next, start: discovery?.start || next.start });
  if (index >= 0) throws[index] = discovery;
  if (!playing) {
    discoveryView = ABCJS.renderAbc('previewPaper', discovery.abc, { responsive: 'resize', add_classes: true })[0];
    playView = discoveryView;
  }
  renderDiscovery(discovery, !!variants.length);
  renderTiles(discovery);
  refreshScore();
  renderEmotions();
  refreshDiscoveryBriefs();
  syncExport();
  syncPlaybar();
  queueSave();
}

function applyEmotionTake(next) {
  editEmotions = next.emotions || {};
  editEmotionSkip = next.emotionSkip || {};
  editEmotionTrail = next.emotionTrail || [];
  variants[current].bars = next.bars.map((bar) => cloneBar(bar));
  if (next.movement) $('pat').value = next.movement;
  if (next.groove) restoreGroove(next.groove);
  hearSource = 'edit';
  $('abc').value = next.abc;
  renderTiles(variants[current]);
  renderEditScore();
  refreshBriefs();
  syncPlaybar();
  renderEmotions();
  queueSave();
}

function undoEmotionStep(id) {
  const source = discovery || (variants[current] ? {
    ...captureWorkbench(),
    bars: variants[current].bars,
    groove,
    emotions: editEmotions,
    emotionSkip: editEmotionSkip,
    emotionTrail: editEmotionTrail,
    locks: [...locks.entries()],
  } : null);
  if (!source) return;
  const emotion = EMOTIONS.find((item) => item.id === id);
  const result = undoEmotion(source, id);
  if (!result.changed) return;
  if (discovery) {
    hearSource = 'edit';
    applyDiscoveryEmotion(result.take);
  } else applyEmotionTake(result.take);
  if (emotionsAtOriginal(result.take)) clearChangedHighlight();
  else highlightChangedBars(emotionChangedBars(result.take));
  $('emotionMsg').textContent = `${emotion.label} zurückgenommen. Ein neuer Klick kann eine andere Variante bringen.`;
  hearEmotionSoon(result.take);
}

async function hearNow(item) {
  if (!item?.abc) return;
  const score = ABCJS.renderAbc('previewPaper', item.abc, { responsive: 'resize', add_classes: true })[0];
  if (discovery) discoveryView = score;
  else view = score;
  playView = score;
  if (!playing || audioTarget !== 'play' || hearSource !== 'edit') return;
  const request = ++audioRequest;
  clearTimeout(emotionTimer);
  try {
    const buf = await getAudio(score, item.abc, item.program);
    if (request !== audioRequest || !playing) return;
    const bpm = tempoOf(item);
    rememberLoop(buf, score, item);
    const duration = playLoopSeconds || buf.duration || 0;
    const offset = offsetAtTempo(heardSeconds(), soundingBpm, bpm, item.bars?.length);
    soundingBpm = bpm;
    crossfadeTo(buf, offset < duration ? offset : 0);
    startTiming();
    startProgress();
    syncPlaybar();
  } catch (error) {
    if (request !== audioRequest) return;
    $('playerMsg').textContent = 'Die Änderung ist da, konnte aber nicht weitergespielt werden. ' + error.message;
  }
}

async function hearEmotionSoon(item) {
  if (!playing || audioTarget !== 'play' || hearSource !== 'edit') {
    if (!playing && item?.abc) {
      const score = ABCJS.renderAbc('previewPaper', item.abc, { responsive: 'resize', add_classes: true })[0];
      if (discovery) discoveryView = score;
      else view = score;
      playView = score;
    } else playView = discovery ? discoveryView : view;
    return;
  }
  const request = ++audioRequest;
  try {
    const score = ABCJS.renderAbc('previewPaper', item.abc, { responsive: 'resize', add_classes: true })[0];
    const buf = await getAudio(score, item.abc, item.program);
    if (request !== audioRequest || !playing) return;
    const schedule = () => {
      if (request !== audioRequest || !playing) return;
      const boundary = nextSwitchAt(heardSeconds(), soundingBpm, item.bars);
      const wait = Math.max(0, (boundary - heardSeconds()) * 1000);
      clearTimeout(emotionTimer);
      emotionTimer = setTimeout(() => {
        if (request !== audioRequest || !playing) return;
        const late = heardSeconds() - boundary;
        rememberLoop(buf, score, item);
        const duration = playLoopSeconds || buf.duration || 0;
        const offset = late > 0.08 ? heardSeconds() % (duration || 1) : boundary % (duration || boundary || 1);
        playView = score;
        if (discovery) discoveryView = score;
        else view = score;
        playing = true;
        audioTarget = 'play';
        soundingBpm = tempoOf(item);
        crossfadeTo(buf, offset < duration ? offset : 0);
        startTiming();
        startProgress();
        syncPlaybar();
      }, wait);
    };
    schedule();
  } catch (error) {
    if (request !== audioRequest) return;
    $('emotionMsg').textContent = 'Die Änderung ist da, konnte aber nicht weitergespielt werden. ' + error.message;
  }
}

function grooveSettings() {
  return {
    movement: $('pat').value,
    character: $('grooveChar')?.value || 'zufall',
    spielweise: $('groovePlay')?.value || 'gemischt',
    bass: $('grooveBass')?.value || 'familie',
    lockFigure: $('lockFigure')?.getAttribute('aria-pressed') === 'true',
    lockBass: $('lockBass')?.getAttribute('aria-pressed') === 'true',
  };
}

function rollGroove() {
  newGroove(grooveSettings());
}

function setGrooveLock(id, on) {
  const btn = $(id);
  if (!btn) return;
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  const svg = btn.querySelector('svg');
  if (!svg) return;
  svg.innerHTML = on
    ? '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'
    : '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>';
}

function ensureGroove() {
  if (!groove) rollGroove();
}

function generate(mode) {
  const remix = mode === 'remix';
  try {
    const outgoing = remix ? null : captureWorkbench();
    const parsedBars = remix ? original.map((c) => [c]) : parseBars($('chords').value);
    const { chords: keptBars, truncated, dropped } = clampChords(parsedBars, MAX_BARS);
    const chords = keptBars.map((bar) => bar[0]);
    const built = build(chords, $('style').value, +$('mut').value, harmonyOpts());
    for (const variant of built) {
      variant.bars = variant.bars.map((bar, i) => keptBars[i]?.length > 1 ? [bar[0], ...keptBars[i].slice(1)] : bar);
    }
    let ownName = '';
    if (!remix) {
      ownName = currentSession
        ? nextIdeaName(currentSession, { id: 'eigene', label: 'Eigene Folge' }, keepers)
        : 'Eigene Folge';
      built[0] = { ...built[0], name: ownName, text: 'Deine eigene Folge', bars: keptBars.map((bar) => bar.map((c) => ({ ...c }))) };
      editEmotions = {};
      editEmotionSkip = {};
      editEmotionTrail = [];
      if (discovery) {
        discovery.emotions = {};
        discovery.emotionSkip = {};
        discovery.emotionTrail = [];
      }
      delete built[0].worldId;
    }
    if (remix && variants[0]?.worldId) {
      const { worldId, name, text } = variants[0];
      Object.assign(built[0], { worldId, name, text });
    }
    if (!remix) locks = new Map();
    else locks = pruneLocks(locks, chords.length);
    variants = applyBarLocks(built, locks);
    original = chords;
    if (!remix) {
      sourceText = truncated ? chords.map(sym).join(', ') : $('chords').value.trim();
      $('chords').value = sourceText;
      editBpm = draftBpm;
    }
    ensureGroove();
    formState = null;
    if ($('formId')) $('formId').value = '';
    focusBar = -1;
    fillVariantSelect();
    show(remix ? current || 1 : 0);
    if (!remix) {
      const take = captureWorkbench(ownName);
      if (take) {
        delete take.formSeed;
        take.formMaterial = null;
        take.formId = '';
        discovery = rememberStart(take);
        throws = pushThrow(throws, discovery);
        discovery = throws[0];
        discoveryView = ABCJS.renderAbc('previewPaper', discovery.abc, { responsive: 'resize', add_classes: true })[0];
        renderDiscovery(discovery, true);
        renderEmotions();
        if (playing) hearNow(discovery);
      }
    }
    if (!remix) {
      points.begin(captureWorkbench(), outgoing);
      enterWorkbench();
    }
    if (remix) rememberThrow();
    if (!remix && $('discoveryName')) $('discoveryName').textContent = ownName;
    return truncated
      ? `Auf ${MAX_BARS} Takte gekürzt (${dropped} verworfen).`
      : remix ? true : `Übernommen als „${ownName}“.`;
  } catch (e) {
    $(mode === 'sequence' ? 'draftMsg' : 'msg').textContent = e.message;
    return false;
  }
}

function requireVariants(action) {
  if (variants.length) return true;
  $('msg').textContent = `Zuerst Varianten erzeugen — dann ${action}.`;
  return false;
}

function liveExportItem() {
  if (discovery?.abc) {
    refreshDiscoveryBriefs();
    return {
      id: 'live',
      name: discovery.name,
      abc: discovery.abc,
      program: discovery.program,
      bpm: tempoOf(discovery),
      selected: false,
      bars: discovery.bars,
      style: discovery.style,
      mut: discovery.mut,
      bassProgram: discovery.bassProgram,
      lage: discovery.lage,
      movement: discovery.movement,
      groove: discovery.groove,
      briefText: discovery.briefText,
      ideaText: discovery.ideaText,
    };
  }
  if (!variants[current] || !$('abc').value.trim()) return null;
  return {
    id: 'live',
    name: variants[current].name,
    abc: $('abc').value,
    program: $('prog').value,
    bpm: editBpm,
    selected: false,
    bars: variants[current].bars,
    ...liveBriefs,
  };
}

function currentExportTargets() {
  return exportTargets(keepers, liveExportItem());
}

function requireExport(action) {
  if (currentExportTargets().length) return true;
  $('xmsg').textContent = `Zuerst eine Idee bearbeiten oder auswählen — dann ${action}.`;
  return false;
}

function fileStem(name, i) {
  const base =
    String(name || 'entwurf')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'entwurf';
  return `${String(i + 1).padStart(2, '0')}-${base}`;
}

function renderKeeperView(item) {
  const paper = $('keeperPaper');
  paper.replaceChildren();
  return ABCJS.renderAbc(paper, item.abc, { add_classes: true })[0];
}

function renderKeeperList() {
  const box = $('keeperList');
  if (!box) return;
  const ideasLabel = `Meine Ideen (${keepers.length})`;
  $('openKeepers').textContent = ideasLabel;
  if ($('openKeepersBar')) $('openKeepersBar').textContent = ideasLabel;
  $('keeperMore').hidden = !keepers.length;
  $('keeperHint').hidden = !keepers.length;
  if ($('mergeKeepers')) $('mergeKeepers').hidden = keepers.length < 2;
  if ($('mergeHint')) $('mergeHint').hidden = keepers.length < 2;
  syncCompareUi();
  syncExport();
  if (!keepers.length) {
    box.replaceChildren();
    const empty = document.createElement('p');
    empty.className = 'keeper-empty';
    empty.textContent = 'Hier findest du alle Ideen, die du mit dem Herz speicherst.';
    box.append(empty);
    return;
  }
  box.replaceChildren(
    ...keepers.map((item) => {
      const row = document.createElement('div');
      row.className = 'keeper-row';
      const lab = document.createElement('div');
      lab.className = 'keeper-fields';
      const title = document.createElement('strong');
      title.className = 'keeper-title';
      title.textContent = item.name;
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!item.selected;
      cb.setAttribute('aria-label', 'Export: ' + keeperLabel(item));
      cb.addEventListener('change', () => {
        keepers = setSelected(keepers, item.id, cb.checked);
        syncExport();
        saveStore();
      });
      const name = document.createElement('input');
      name.type = 'text';
      name.className = 'keeper-name';
      name.value = item.name;
      name.maxLength = 64;
      name.setAttribute('aria-label', 'Name der gespeicherten Idee');
      name.addEventListener('change', () => {
        const before = keepers.find(k => k.id === item.id);
        keepers = renameKeeper(keepers, item.id, name.value);
        const renamed = keepers.find(k => k.id === item.id);
        throws = throws.map((take) => (sameHeardTake(take, before) ? applyIdeaName(take, renamed.name) : take));
        if (discovery && (sameHeardTake(discovery, before) || sameHeardTake(discovery.start, before))) {
          discovery = rememberStart(applyIdeaName(discovery, renamed.name));
          const index = throws.findIndex((take) => sameHeardTake(take, renamed));
          if (index >= 0) throws[index] = discovery;
          renderDiscovery(heardDiscovery(discovery, hearSource), !!variants.length);
          refreshScore();
        } else if (variants[current] && sameHeardTake({ abc: $('abc').value, bpm: editBpm, program: $('prog').value }, before)) {
          variants[current].name = renamed.name;
          $('abc').value = retitleAbc($('abc').value, renamed.name);
          fillVariantSelect();
          refreshScore();
        }
        const origin = points.start();
        if (origin && sameHeardTake(origin, before)) points.begin(applyIdeaName(origin, renamed.name), points.previous());
        saveStore();
        renderKeeperList();
        syncPlaybar();
      });
      const meta = document.createElement('span');
      meta.className = 'keeper-meta';
      meta.textContent = keeperLabel(item).replace(item.name + ' · ', '');
      lab.append(title, cb, name, meta);
      const load = document.createElement('button');
      load.type = 'button';
      load.textContent = 'Bearbeiten';
      load.setAttribute('aria-label', `${item.name} bearbeiten`);
      load.addEventListener('click', event => editIdea(keepers.find(k => k.id === item.id), event));
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'player-btn play keeper-play';
      play.dataset.id = item.id;
      play.setAttribute('aria-label', `${item.name} abspielen`);
      play.title = 'Abspielen';
      play.setAttribute('aria-pressed', 'false');
      play.innerHTML = keeperPlayIcon(false);
      play.addEventListener('click', () => playKeeper(keepers.find(k => k.id === item.id)));
      const drop = document.createElement('button');
      drop.type = 'button';
      drop.className = 'keeper-extra';
      drop.textContent = 'Entfernen';
      drop.setAttribute('aria-label', 'Aus „Meine Ideen“ entfernen');
      drop.title = 'Entfernen';
      drop.addEventListener('click', () => {
        if (keeperPlayingId === item.id) stop();
        keepers = removeKeeper(keepers, item.id);
        $('playerMsg').textContent = '';
        saveStore();
        renderKeeperList();
      });
      row.append(lab, play, load, drop);
      return row;
    }),
  );
  syncKeeperPlayButtons();
}

function syncCompareUi() {
  const merge = $('mergeKeepers');
  if (merge) merge.disabled = !pickMergePair(keepers, () => 0);
}

function playKeeper(item, { keepOffset = false } = {}) {
  if (keeperPlayingId === item.id && !keepOffset) {
    stop();
    $('hear').textContent = '';
    return;
  }
  const offset = keepOffset ? offsetAtTempo(heardSeconds(), soundingBpm, tempoOf(item), item.bars?.length) : 0;
  return audition('keeper', item, offset);
}

async function wavBlobFor(item) {
  const kView = renderKeeperView(item);
  const buf = await getAudio(kView, item.abc, item.program);
  return encodeWav(buf, +$('loops').value, kView.getTotalTime() || buf.duration);
}

function midiBlobFor(item) {
  const kView = renderKeeperView(item);
  const r = ABCJS.synth.getMidiFile(kView, { midiOutputType: 'binary', chordsOff: true });
  const raw = Array.isArray(r) ? r[0] : r;
  return raw instanceof Blob ? raw : new Blob([raw], { type: 'audio/midi' });
}

function svgPixelSize(svg) {
  const vb = svg.viewBox?.baseVal;
  const attrW = parseFloat(svg.getAttribute('width'));
  const attrH = parseFloat(svg.getAttribute('height'));
  const w = (Number.isFinite(attrW) && attrW > 1 ? attrW : 0) || vb?.width || svg.clientWidth || 800;
  const h = (Number.isFinite(attrH) && attrH > 1 ? attrH : 0) || vb?.height || svg.clientHeight || 400;
  return { w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
}

async function svgToRgbPage(svg) {
  if (!svg.getAttribute('xmlns')) svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const { w, h } = svgPixelSize(svg);
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));
  const xml = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(Error('Notenblatt konnte nicht gezeichnet werden.'));
      img.src = url;
    });
    const scale = 3;
    const canvas = document.createElement('canvas');
    canvas.width = w * scale;
    canvas.height = h * scale;
    const c = canvas.getContext('2d');
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.imageSmoothingEnabled = false;
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    const pix = c.getImageData(0, 0, canvas.width, canvas.height).data;
    const rgb = new Uint8Array(canvas.width * canvas.height * 3);
    for (let i = 0, j = 0; i < pix.length; i += 4, j += 3) {
      rgb[j] = pix[i];
      rgb[j + 1] = pix[i + 1];
      rgb[j + 2] = pix[i + 2];
    }
    return { rgb, width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function pdfBlobFor(item) {
  const abc = String(item.abc || '').trim();
  if (!abc) throw Error('ABC fehlt.');
  const paper = $('pdfPaper');
  paper.replaceChildren();
  ABCJS.renderAbc(paper, abc, { staffwidth: 740, scale: 1.15 });
  const svg = paper.querySelector('svg');
  if (!svg) throw Error('Notenblatt leer.');
  const page = await svgToRgbPage(svg);
  return rgbPagesToPdf([page]);
}

async function saveExportFiles(files) {
  if (files.length === 1) {
    save(files[0].blob, files[0].ext, files[0].stem);
    return;
  }
  const packed = [];
  for (const f of files) {
    packed.push({
      name: f.stem.toLowerCase() + '.' + f.ext,
      data: new Uint8Array(await f.blob.arrayBuffer()),
    });
  }
  const kind = { wav: 'wav', mid: 'midi', abc: 'abc', pdf: 'pdf' }[files[0].ext] || files[0].ext;
  save(zipStore(packed), 'zip', 'akkord-alchemist-' + kind);
}

async function withMsg(text, fn) {
  $('xmsg').textContent = text;
  try {
    $('xmsg').textContent = (await fn()) || '';
  } catch (e) {
    $('xmsg').textContent = 'Export fehlgeschlagen. ' + (e.message || '');
  }
}

function setupIntroModal() {
  const dlg = $('introModal');
  if (!dlg) return;
  const open = () => {
    renderTutorial();
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
  };
  const close = () => {
    if (typeof dlg.close === 'function') dlg.close();
    else dlg.removeAttribute('open');
  };
  const doneSet = () => {
    try { return new Set(JSON.parse(localStorage.getItem('alchi-tutorial-done') || '[]')); }
    catch { return new Set(); }
  };
  const markDone = (id) => {
    const done = doneSet();
    done.add(id);
    try { localStorage.setItem('alchi-tutorial-done', JSON.stringify([...done])); } catch {}
  };
  const runAction = (action) => {
    close();
    if (action === 'world') document.querySelector('[data-world="sommerlicht"]')?.click();
    else if (action === 'feelings') {
      if (!discovery && !variants.length) document.querySelector('[data-world="sommerlicht"]')?.click();
      setTimeout(() => $('emotionPanel')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350);
    } else if (action === 'composer') { if ($('composer').hidden) $('ownSequence').click(); }
    else if (action === 'presets') {
      if ($('composer').hidden) $('ownSequence').click();
      setTimeout(() => { if ($('presetPanel').hidden) $('presetToggle').click(); }, 350);
    } else if (action === 'score') { if ($('scorePanel').hidden) $('scoreToggle').click(); $('scorePanel').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    else if (action === 'expert') { if ($('fineTune').hidden) $('expertToggle').click(); $('fineTune').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    else if (action === 'heart') {
      if (!discovery && !variants.length) document.querySelector('[data-world="sommerlicht"]')?.click();
      setTimeout(() => $('remember')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350);
    } else if (action === 'keepers') $('openKeepers').click();
  };
  function renderTutorial() {
    const wrap = $('tutorialLessons');
    if (!wrap) return;
    const done = doneSet();
    $('tutorialProgress').textContent = done.size
      ? `${done.size} von ${TUTORIAL_LESSONS.length} Lektionen geschafft.`
      : `${TUTORIAL_LESSONS.length} kurze Lektionen, jede mit Ausprobieren-Schritt.`;
    $('tutorialBarFill').style.width = Math.round(done.size / TUTORIAL_LESSONS.length * 100) + '%';
    wrap.replaceChildren(...TUTORIAL_LESSONS.map((lesson, i) => {
      const card = document.createElement('article');
      card.className = 'tutorial-card' + (done.has(lesson.id) ? ' done' : '');
      const head = document.createElement('h3');
      head.textContent = `Lektion ${i + 1} · ${lesson.title}` + (done.has(lesson.id) ? ' ✓' : '');
      const goal = document.createElement('p');
      goal.className = 'tutorial-goal';
      goal.textContent = lesson.goal;
      const text = document.createElement('p');
      text.textContent = lesson.text;
      const row = document.createElement('div');
      row.className = 'row';
      const tryBtn = document.createElement('button');
      tryBtn.type = 'button';
      tryBtn.className = 'main';
      tryBtn.textContent = lesson.tryLabel;
      tryBtn.onclick = () => { markDone(lesson.id); runAction(lesson.action); };
      const doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.textContent = done.has(lesson.id) ? 'Geschafft' : 'Verstanden';
      doneBtn.disabled = done.has(lesson.id);
      doneBtn.onclick = () => { markDone(lesson.id); renderTutorial(); };
      row.append(tryBtn, doneBtn);
      card.append(head, goal, text, row);
      return card;
    }));
  }
  $('introOpen').onclick = open;
  $('introClose').onclick = close;
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
}

function setupPaletteModal() {
  const dlg = $('paletteDialog');
  if (!dlg) return;

  let draft = [];
  let selected = null;
  let paletteSynth = null;
  let previewRequest = 0;
  const parseDraft = text => withSpelling(text, () => parse(text));

  const rootSel = $('paletteRoot');
  const scaleSel = $('paletteScale');
  const qualitySel = $('paletteQuality');
  const grid = $('paletteGrid');
  const draftInput = $('paletteDraft');
  const msg = $('paletteMsg');
  const btnAppend = $('paletteAppend');
  const btnClear = $('paletteDraftClear');
  const btnToField = $('paletteToField');
  const btnAppendToSequence = $('paletteAppendToSequence');

  rootSel.replaceChildren(
    ...ROOT_OPTIONS.map((r) => {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = r.label;
      return opt;
    }),
  );
  scaleSel.replaceChildren(
    ...Object.entries(SCALES).map(([id, s]) => {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = s.label;
      return opt;
    }),
  );
  fillSelect(qualitySel, QUALITY_OPTIONS, { empty: false });
  qualitySel.value = 'triad';

  const syncDraftUi = () => {
    draftInput.value = draftToFieldText(draft);
    btnClear.disabled = !draft.length;
    btnToField.disabled = !draft.length;
    if (btnAppendToSequence) btnAppendToSequence.disabled = !draft.length;
    btnAppend.disabled = !selected;
  };

  const stopPalettePreview = () => {
    previewRequest++;
    try {
      if (paletteSynth) paletteSynth.onended = null;
      paletteSynth?.stop();
    } catch {
      /* ignore */
    }
    paletteSynth = null;
  };

  const lastContextChord = () => {
    const tokens = draft.length
      ? draft
      : String($('chords').value || '')
          .split(/[,|\n]+/)
          .map((s) => s.trim())
          .filter(Boolean);
    if (!tokens.length) {
      try {
        return parseDraft(rootSel.value)[0];
      } catch {
        return parseDraft('C')[0];
      }
    }
    try {
      const bar = parseDraft(tokens[tokens.length - 1]);
      return bar[bar.length - 1];
    } catch {
      return parseDraft(rootSel.value)[0];
    }
  };

  const previewSymbol = async (symbol, fromChord) => {
    stop();
    stopPalettePreview();
    const request = previewRequest;
    const bar = fromChord ? [fromChord, parseDraft(symbol)[0]] : parseDraft(symbol);
    const klang = { bpm: draftBpm, program: '0' };
    const abc = chordPreviewABC(bar, klang);
    const paper = $('palettePreviewPaper');
    paper.replaceChildren();
    const view = ABCJS.renderAbc(paper, abc, { add_classes: true })[0];
    msg.textContent = symbol + ' …';
    try {
      const buf = await getAudio(view, abc, klang.program);
      if (request !== previewRequest) return;
      paletteSynth = ctx.createBufferSource();
      paletteSynth.buffer = buf;
      paletteSynth.connect(ctx.destination);
      paletteSynth.onended = () => {
        paletteSynth = null;
        if (msg.textContent.startsWith(symbol)) msg.textContent = symbol;
      };
      paletteSynth.start();
    } catch (e) {
      msg.textContent = 'Vorhören fehlgeschlagen. ' + (e.message || '');
    }
  };

  const renderGrid = () => {
    const cells = buildPalette({
      rootId: rootSel.value,
      scaleId: scaleSel.value,
      quality: qualitySel.value,
    });
    if (selected && !cells.some((c) => c.symbol === selected)) selected = null;
    grid.replaceChildren(
      ...cells.map((cell) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'palette-cell';
        btn.role = 'option';
        btn.setAttribute('aria-selected', cell.symbol === selected ? 'true' : 'false');
        btn.textContent = cell.symbol;
        btn.title = 'Vorhören: ' + cell.symbol;
        btn.addEventListener('click', () => {
          selected = cell.symbol;
          renderGrid();
          syncDraftUi();
          previewSymbol(cell.symbol);
        });
        return btn;
      }),
    );
    syncDraftUi();
    renderSuggest();
  };

  const renderSuggest = () => {
    const wrap = $('paletteSuggest');
    const row = $('paletteSuggestRow');
    if (!wrap || !row) return;
    const prev = lastContextChord();
    const items = suggestNext({ prev, rootId: rootSel.value, scaleId: scaleSel.value });
    wrap.hidden = false;
    row.replaceChildren(
      ...items.map((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const kind = document.createElement('span');
        kind.textContent = item.label;
        btn.append(kind, document.createTextNode(item.symbol));
        btn.title = item.label + ': ' + sym(prev) + ' → ' + item.symbol;
        btn.addEventListener('click', () => {
          selected = item.symbol;
          syncDraftUi();
          previewSymbol(item.symbol, prev);
        });
        return btn;
      }),
    );
  };

  const open = () => {
    stop();
    selected = null;
    draft = [];
    const key = TAP_KEYS.find((k) => k.id === $('tapKey')?.value);
    if (key) { rootSel.value = key.rootId; scaleSel.value = key.scaleId; }
    const current = tapSymbols();
    msg.textContent = current?.length
      ? `Deine Folge hat ${current.length} Takte. Entwurf anhängen oder Folge ersetzen.`
      : 'Deine Folge ist leer. Entwurf wird deine Folge.';
    renderGrid();
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
  };
  const close = () => {
    stopPalettePreview();
    if (typeof dlg.close === 'function') dlg.close();
    else dlg.removeAttribute('open');
  };

  $('paletteOpen').onclick = open;
  $('paletteDialogClose').onclick = close;
  dlg.addEventListener('cancel', stopPalettePreview);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  [rootSel, scaleSel, qualitySel].forEach((el) => {
    el.onchange = () => {
      selected = null;
      msg.textContent = '';
      renderGrid();
      renderSuggest();
    };
  });
  btnAppend.onclick = () => {
    if (!selected) return;
    draft = appendDraft(draft, selected);
    syncDraftUi();
    renderSuggest();
    msg.textContent = selected + ' angehängt.';
  };
  btnClear.onclick = () => {
    draft = [];
    syncDraftUi();
    renderSuggest();
    msg.textContent = 'Entwurf geleert.';
  };
  btnToField.onclick = () => {
    if (!draft.length) return;
    const text = draftToFieldText(draft);
    prepareDraft(text, draftBpm, 'Folge durch Skalen-Entwurf ersetzt. Vorige Folge holt sie zurück.', true);
    close();
  };
  if (btnAppendToSequence) btnAppendToSequence.onclick = () => {
    if (!draft.length) return;
    const current = tapSymbols();
    if (current === null) { msg.textContent = 'Die Textfolge ist noch nicht lesbar.'; return; }
    setTapSymbols([...current, ...draft]);
    $('draftMsg').textContent = 'Skalen-Entwurf an deine Folge angehängt.';
    close();
  };

  syncDraftUi();
}

function setupLegalAndApps() {
  const donate = $('donateLink');
  if (donate) donate.href = PAYPAL_DONATE_URL;

  const legalDialog = $('legalDialog');
  const legalText = $('legalDialogText');
  const legalTitle = $('legalDialogTitle');
  const legalTabs = document.querySelectorAll('[data-legal-tab]');

  const showLegal = (tab) => {
    if (!legalDialog || !legalText || !legalTitle) return;
    legalText.textContent = LEGAL[tab];
    legalTitle.textContent = tab === 'impressum' ? 'Impressum' : 'Datenschutz';
    legalTabs.forEach((btn) => {
      btn.setAttribute('aria-selected', btn.dataset.legalTab === tab ? 'true' : 'false');
    });
    if (!legalDialog.open) legalDialog.showModal();
  };

  $('legalOpenImpressum')?.addEventListener('click', () => showLegal('impressum'));
  $('legalOpenDatenschutz')?.addEventListener('click', () => showLegal('datenschutz'));
  $('legalDialogClose')?.addEventListener('click', () => legalDialog?.close());
  legalTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.legalTab;
      if (tab === 'impressum' || tab === 'datenschutz') showLegal(tab);
    });
  });
  legalDialog?.addEventListener('click', (e) => {
    if (e.target === legalDialog) legalDialog.close();
  });

  const appsDialog = $('appsDialog');
  const row = $('appsChipRow');
  if (row) {
    row.replaceChildren(
      ...SUITE_APPS.map((app) => {
        const a = document.createElement('a');
        a.className = 'suite-chip';
        a.href = app.href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.role = 'listitem';
        a.textContent = app.label;
        return a;
      }),
      (() => {
        const span = document.createElement('span');
        span.className = 'suite-chip-current';
        span.role = 'listitem';
        span.setAttribute('aria-current', 'page');
        span.textContent = 'Akkord Alchemist';
        return span;
      })(),
    );
  }
  $('appsOpen')?.addEventListener('click', () => appsDialog?.showModal());
  $('appsDialogClose')?.addEventListener('click', () => appsDialog?.close());
  appsDialog?.addEventListener('click', (e) => {
    if (e.target === appsDialog) appsDialog.close();
  });
}

function syncAreaLayout() {
  const panels = $('scoreExpertPanels');
  if (!panels) return;
  panels.classList.toggle('score-open', scoreOpen);
  panels.classList.toggle('expert-open', expertOpen);
  panels.classList.toggle('score-large', scoreLarge);
}

function setScoreOpen(open) {
  scoreOpen = !!open;
  $('scoreToggle')?.setAttribute('aria-expanded', String(scoreOpen));
  if ($('scorePanel')) $('scorePanel').hidden = !scoreOpen;
  $('paper').hidden = !scoreOpen || $('workbench').hidden;
  syncAreaLayout();
  if (scoreOpen) {
    refreshScore();
    followVisibleScore();
  }
}

function setExpertOpen(open) {
  expertOpen = !!open;
  $('expertToggle')?.setAttribute('aria-expanded', String(expertOpen));
  if ($('fineTune')) $('fineTune').hidden = !expertOpen;
  syncAreaLayout();
}

function setScoreLarge(large) {
  scoreLarge = !!large;
  $('scorePreview')?.classList.toggle('is-large', scoreLarge);
  const zoom = $('scoreZoom');
  if (zoom) {
    zoom.setAttribute('aria-expanded', String(scoreLarge));
    zoom.textContent = scoreLarge ? '⤡' : '⤢';
    zoom.title = scoreLarge ? 'Verkleinern' : 'Vergrößern';
    zoom.setAttribute('aria-label', scoreLarge ? 'Score verkleinern' : 'Score vergrößern');
  }
  syncAreaLayout();
}

function openArea(area) {
  if (audioTarget === 'previewDraft' || audioTarget === 'keeper') stop();
  $('discovery').hidden = !discovery || !!area;
  $('welcome').hidden = !!area || !!discovery || !!variants.length;
  $('worlds').hidden = !!area || !!discovery || !!variants.length;
  $('changeWorld').hidden = !!area || (!discovery && !variants.length);
  $('changeWorld').setAttribute('aria-expanded', 'false');
  $('workbench').hidden = !discovery && !variants.length;
  $('emotionPanel').hidden = !discovery && !variants.length;
  if ($('chordGrid')) $('chordGrid').hidden = !discovery && !variants.length;
  if ($('scoreExpertRow')) $('scoreExpertRow').hidden = !discovery && !variants.length;
  $('paper').hidden = $('workbench').hidden || !scoreOpen;
  if ($('scorePanel')) $('scorePanel').hidden = !scoreOpen || $('workbench').hidden;
  for (const [id, trigger] of [['composer', 'editSequence']]) {
    $(id).hidden = area !== id;
    $(trigger).setAttribute('aria-expanded', String(area === id));
  }
  $('ownSequence')?.setAttribute('aria-expanded', String(area === 'composer'));
  $('all').classList.toggle('main', !area && !variants.length && !discovery);
  syncExport();
  syncPlaybar();
  $('msg').textContent = '';
  if (area === 'composer') updateComposerHint();
}

function updateComposerHint() {
  const base = $('chords').value.trim()
    ? 'Tippe einen Takt an, um ihn zu ersetzen, hänge Akkorde an oder teile einen Takt mit ½.'
    : 'Tonart und Takte wählen, dann Erzeugen. Oder Akkorde unten antippen.';
  $('composerHint').textContent = base;
}

function syncComposerActions() {
  const empty = !$('chords')?.value.trim();
  if ($('previewDraft')) $('previewDraft').disabled = empty;
  if ($('go')) $('go').disabled = empty;
  if ($('tapGenerate')) {
    $('tapGenerate').disabled = !empty;
    $('tapGenerate').title = empty ? 'Vorschlag in Tonart und Taktzahl erzeugen' : 'Erst Leeren, dann neu erzeugen. Deine Folge bleibt sonst stehen.';
  }
}

function tapSymbols() {
  const text = $('chords').value.trim();
  if (!text) return [];
  try { return parseBars(text).map((bar) => bar.map((c) => sym(c) + (c.share === 0.25 ? ':4' : '')).join('+')); } catch { return null; }
}

function setTapSymbols(symbols, play = true) {
  composerTouched = true;
  tapSuggestionClean = false;
  $('chords').value = symbols.join(', ');
  $('draftMsg').textContent = '';
  syncComposerActions();
  renderTapComposer();
  if (play && symbols.length) previewComposer(audioTarget === 'previewDraft' && playing);
  if (!symbols.length && audioTarget === 'previewDraft') stop();
}

function renderTapComposer() {
  const slots = $('tapSlots');
  if (!slots) return;
  const symbols = tapSymbols();
  slots.innerHTML = '';
  if (symbols === null) {
    slots.innerHTML = '<span class="tap-empty">Die Textfolge ist noch nicht lesbar. Öffne „Akkorde als Text einfügen“.</span>';
  } else if (!symbols.length) {
    slots.innerHTML = '<span class="tap-empty">Noch leer. Tippe unten einen Akkord an.</span>';
  } else {
    symbols.forEach((symbol, i) => {
      const chip = document.createElement('span');
      chip.className = 'tap-slot' + (i === tapSelectedSlot ? ' selected' : '');
      const halves = symbol.split('+').map((h) => h.replace(/:4$/, ''));
      const quarter = /:4$/.test(symbol);
      const main = document.createElement('span');
      main.className = 'tap-slot-main' + (halves.length > 1 ? ' split' : '');
      halves.forEach((half, h) => {
        const part = document.createElement('button');
        part.type = 'button';
        part.className = 'tap-slot-part' + (i === tapSelectedSlot && tapSelectedHalf === h ? ' selected' : '');
        part.innerHTML = `<strong>${germanChordName(half)}</strong><small>${half}</small>`;
        part.title = halves.length > 1 ? 'Halben Takt antippen, dann unten Ersatz wählen' : 'Antippen, dann unten Ersatz wählen';
        part.onclick = () => {
          const same = tapSelectedSlot === i && tapSelectedHalf === h;
          tapSelectedSlot = same ? -1 : i;
          tapSelectedHalf = same ? -1 : h;
          renderTapComposer();
        };
        main.append(part);
      });
      const splitWrap = document.createElement('span');
      splitWrap.className = 'tap-slot-splits';
      const mkSplit = (label, title, action, active = false) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tap-slot-split' + (active ? ' active' : '');
        b.textContent = label;
        b.title = title;
        b.setAttribute('aria-label', title);
        b.onclick = action;
        return b;
      };
      const setShare = (share) => {
        const current = tapSymbols() || [];
        const next = current[(i + 1) % current.length] || symbol;
        if (halves.length > 1) {
          current[i] = halves[0] + '+' + halves[1] + (share === 0.25 ? ':4' : '');
        } else {
          current[i] = symbol + '+' + transitionChord(symbol, next) + (share === 0.25 ? ':4' : '');
          tapSelectedSlot = i; tapSelectedHalf = 1;
        }
        setTapSymbols(current);
      };
      splitWrap.append(
        mkSplit('½', 'Takt halbieren, Überleitungsakkord zum nächsten Takt', () => setShare(0.5), halves.length > 1 && !quarter),
        mkSplit('¼', 'Letztes Viertel als Überleitung zum nächsten Takt', () => setShare(0.25), quarter),
      );
      if (halves.length > 1) {
        splitWrap.append(mkSplit('1', 'Takt wieder ganz machen', () => {
          const current = tapSymbols() || [];
          current[i] = halves[0];
          tapSelectedSlot = -1; tapSelectedHalf = -1;
          setTapSymbols(current);
        }));
      }
      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.className = 'tap-slot-play';
      playBtn.textContent = '▶';
      playBtn.title = 'Ab hier spielen';
      playBtn.setAttribute('aria-label', 'Ab ' + germanChordName(symbol) + ' spielen');
      playBtn.onclick = () => previewComposer(false, i);
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'tap-slot-del';
      del.textContent = '×';
      del.setAttribute('aria-label', germanChordName(symbol) + ' entfernen');
      del.onclick = () => { tapSelectedSlot = -1; tapSelectedHalf = -1; setTapSymbols(symbols.filter((_, j) => j !== i)); };
      chip.append(main, splitWrap, playBtn, del);
      slots.append(chip);
    });
  }
  const list = symbols || [];
  const bar = $('tapSlotBar');
  if (bar) {
    const active = tapSelectedSlot >= 0 && tapSelectedSlot < list.length;
    bar.hidden = !active;
    if (active) {
      const symbol = list[tapSelectedSlot];
      const halves = symbol.split('+').map((h) => h.replace(/:4$/, ''));
      $('tapSlotBarLabel').textContent = 'Takt ' + (tapSelectedSlot + 1) + ': ' + halves.map(germanChordName).join(' → ');
      $('tapBarWhole').disabled = halves.length < 2;
      $('tapBarHalf').classList.toggle('active', halves.length > 1 && !/:4$/.test(symbol));
      $('tapBarQuarter').classList.toggle('active', /:4$/.test(symbol));
    }
  }
  $('tapDouble').disabled = !list.length;
  $('tapUndo').disabled = !list.length;
  $('tapClear').disabled = !list.length;
  const palette = $('tapPalette');
  palette.innerHTML = '';
  for (const cell of tapPalette($('tapKey').value || 'a-moll')) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tap-card';
    btn.innerHTML = `<strong>${cell.label}</strong><small>${cell.symbol}</small>`;
    btn.onclick = () => {
      const current = tapSymbols();
      if (current === null) { $('draftMsg').textContent = 'Die Textfolge ist noch nicht lesbar. Erst korrigieren oder leeren.'; return; }
      if (tapSelectedSlot >= 0 && tapSelectedSlot < current.length) {
        const parts = current[tapSelectedSlot].split('+');
        const at = Math.min(Math.max(tapSelectedHalf, 0), parts.length - 1);
        parts[at] = cell.symbol + (/:4$/.test(parts[at]) ? ':4' : '');
        current[tapSelectedSlot] = parts.join('+');
        tapSelectedSlot = -1; tapSelectedHalf = -1;
      } else current.push(cell.symbol);
      setTapSymbols(current);
    };
    palette.append(btn);
  }
  const key = TAP_KEYS.find((k) => k.id === $('tapKey').value) || TAP_KEYS[0];
  const wrap = $('tapSuggest');
  const row = $('tapSuggestRow');
  row.innerHTML = '';
  wrap.hidden = !list.length;
  if (list.length) {
    let prev = null;
    try { const lastBar = parseBars(list[list.length - 1])[0]; prev = lastBar[lastBar.length - 1]; } catch { prev = null; }
    for (const item of suggestNext({ prev, rootId: key.rootId, scaleId: key.scaleId })) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tap-suggest-card';
      btn.innerHTML = `<span>${item.label}</span><strong>${germanChordName(item.symbol)}</strong><small>${item.symbol}</small>`;
      btn.onclick = () => {
        const current = tapSymbols();
        if (current === null) { $('draftMsg').textContent = 'Die Textfolge ist noch nicht lesbar. Erst korrigieren oder leeren.'; return; }
        setTapSymbols([...current, item.symbol]);
      };
      row.append(btn);
    }
  }
}

function applyTapSuggestion() {
  if (!tapSuggestionFull?.length) return;
  const len = +($('tapLength')?.value || 8);
  $('chords').value = tapSuggestionFull.slice(0, len).join(', ');
  tapSuggestionClean = true;
  syncComposerActions();
  renderTapComposer();
}

function setupTapComposer() {
  const sel = $('tapKey');
  if (!sel || sel.options.length) return;
  for (const key of TAP_KEYS) {
    const opt = document.createElement('option');
    opt.value = key.id;
    opt.textContent = key.label;
    sel.append(opt);
  }
  sel.value = 'a-moll';
  sel.onchange = renderTapComposer;
  const lenSel = $('tapLength');
  try { lenSel.value = localStorage.getItem('alchi-tap-length') || '8'; } catch { lenSel.value = '8'; }
  if (!lenSel.value) lenSel.value = '8';
  if ($('len')) $('len').value = lenSel.value;
  lenSel.onchange = () => {
    try { localStorage.setItem('alchi-tap-length', lenSel.value); } catch {}
    if ($('len')) $('len').value = lenSel.value;
    if (tapSuggestionClean) {
      applyTapSuggestion();
      if (audioTarget === 'previewDraft' && playing) previewComposer(true);
    }
  };
  $('tapGenerate').onclick = () => {
    const key = TAP_KEYS.find((k) => k.id === sel.value) || TAP_KEYS[0];
    const roll = rollProgression({
      poolId: key.scaleId === 'minor' ? 'ballade' : 'pop',
      bars: +lenSel.value || 8,
      tonicPc: pcOf(key.rootId),
      bpm: $('holdBpm')?.getAttribute('aria-pressed') === 'true' ? draftBpm : undefined,
    });
    prepareDraft(roll.text, roll.bpm, `Vorschlag in ${key.label}, ${lenSel.value} Takte.`, true);
  };
  $('presetToggle').onclick = () => {
    const panel = $('presetPanel');
    panel.hidden = !panel.hidden;
    $('presetToggle').setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  const presetGrid = $('presetGrid');
  if (presetGrid && !presetGrid.children.length) {
    let lastGroup = '';
    const groupOrder = ['Klassik', 'Pop & Rock', 'Silvester'];
    const ordered = [...KNOWN_PRESETS].sort((a, b) => groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group));
    for (const preset of ordered) {
      if (preset.group !== lastGroup) {
        lastGroup = preset.group;
        const head = document.createElement('p');
        head.className = 'hint preset-group';
        head.textContent = preset.group;
        presetGrid.append(head);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-card';
      const title = document.createElement('strong');
      title.textContent = preset.name;
      const sub = document.createElement('span');
      sub.textContent = preset.by;
      btn.append(title, sub);
      btn.onclick = () => {
        if (preset.keyId) sel.value = preset.keyId;
        prepareDraft(preset.chords.join(', '), preset.bpm, `Preset: ${preset.name} (${preset.by}), vereinfacht.`, true);
      };
      presetGrid.append(btn);
    }
  }
  const selectedBarShare = (share) => {
    const current = tapSymbols() || [];
    const i = tapSelectedSlot;
    if (i < 0 || i >= current.length) return;
    const halves = current[i].split('+').map((h) => h.replace(/:4$/, ''));
    if (halves.length > 1) current[i] = halves[0] + '+' + halves[1] + (share === 0.25 ? ':4' : '');
    else {
      const next = current[(i + 1) % current.length] || current[i];
      current[i] = current[i] + '+' + transitionChord(current[i], next) + (share === 0.25 ? ':4' : '');
      tapSelectedHalf = 1;
    }
    setTapSymbols(current);
  };
  $('tapBarHalf').onclick = () => selectedBarShare(0.5);
  $('tapBarQuarter').onclick = () => selectedBarShare(0.25);
  $('tapBarWhole').onclick = () => {
    const current = tapSymbols() || [];
    if (tapSelectedSlot < 0) return;
    current[tapSelectedSlot] = current[tapSelectedSlot].split('+')[0].replace(/:4$/, '');
    tapSelectedHalf = 0;
    setTapSymbols(current);
  };
  $('tapBarPlay').onclick = () => { if (tapSelectedSlot >= 0) previewComposer(false, tapSelectedSlot); };
  $('tapBarDelete').onclick = () => {
    const current = tapSymbols() || [];
    const i = tapSelectedSlot;
    tapSelectedSlot = -1; tapSelectedHalf = -1;
    setTapSymbols(current.filter((_, j) => j !== i));
  };
  $('tapDouble').onclick = () => { const s = tapSymbols() || []; setTapSymbols([...s, ...s]); };
  $('tapUndo').onclick = () => setTapSymbols((tapSymbols() || []).slice(0, -1));
  $('tapClear').onclick = () => {
    if ($('chords').value.trim()) previousDraft = { text: $('chords').value, bpm: draftBpm };
    tapSelectedSlot = -1;
    setTapSymbols([]);
    $('draftMsg').textContent = 'Geleert. Vorige Folge holt sie zurück.';
  };
  renderTapComposer();
}

function previewComposer(keepBeat = false, startBar = 0) {
  try {
    const { abc, truncated } = draftPreview($('chords').value, draftBpm, new Map());
    if (truncated) $('draftMsg').textContent = `Vorschau der ersten ${MAX_BARS} Takte.`;
    const bars = tapSymbols() || [];
    audition('previewDraft', { abc, program: '0', name: 'Piano · Vorhören', bars }, startBar * 240 / draftBpm, keepBeat);
  } catch (e) {
    $('draftMsg').textContent = e.message;
  }
}

function prepareDraft(text, bpm, message, autoplay = false) {
  composerTouched = true;
  if (audioTarget === 'previewDraft') stop();
  if ($('chords').value.trim()) {
    previousDraft = { text: $('chords').value, bpm: draftBpm };
    $('undoDraft').hidden = false;
  }
  $('chords').value = text;
  draftBpm = Math.max(40, Math.min(200, Math.round(+bpm || 72)));
  $('draftMsg').textContent = message;
  syncComposerActions();
  tapSelectedSlot = -1;
  renderTapComposer();
  if (autoplay && text.trim()) previewComposer();
}

function selectTool(tab) {
  for (const button of document.querySelectorAll('.tools [role=tab]')) {
    const active = button === tab;
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
    $(button.getAttribute('aria-controls')).hidden = !active;
  }
}

function enterWorkbench(fromDiscovery = false) {
  openArea(null);
  hearSource = 'edit';
  if (!fromDiscovery) {
    playBar = 1;
    $('playProgress').style.width = '0%';
    syncBeatStrip(0, false);
  }
  $('previousTake').hidden = true;
  draftBpm = editBpm;
  $('draftMsg').textContent = '';
  $('formMsg').textContent = '';
  $('tiles').scrollTop = 0;
  selectTool($('tabSound'));
  syncExport();
  syncPlaybar();
  $('play').focus({ preventScroll: true });
  if (fromDiscovery && playing) highlightTile(playBar - 1);
  if (fromDiscovery) revealWorkbench();
}

function revealWorkbench() {
  setExpertOpen(true);
  if ($('emotionPanel')?.getBoundingClientRect().bottom > $('playbar').getBoundingClientRect().top) {
    $('emotionPanel').scrollIntoView({ block: 'start' });
  }
}

function showDiscovery(take) {
  const index = throws.indexOf(take);
  discovery = rememberStart(take);
  if (index >= 0) throws[index] = discovery;
  $('previousIdea').hidden = !previousDiscovery(throws, discovery);
  discoveryView = ABCJS.renderAbc('previewPaper', discovery.abc, { responsive: 'resize', add_classes: true })[0];
  hearSource = 'edit';
  locks = new Map((discovery.locks || []).map(([i, bar]) => [+i, cloneBar(bar)]));
  if (discovery.program) $('prog').value = String(discovery.program);
  if ($('bassProg') && discovery.bassProgram) $('bassProg').value = String(discovery.bassProgram);
  if ($('lage') && discovery.lage) $('lage').value = discovery.lage;
  if (discovery.movement) $('pat').value = discovery.movement;
  if (discovery.groove) restoreGroove(discovery.groove);
  formState = discovery.formId && discovery.formMaterial
    ? {
        formId: discovery.formId,
        material: Object.fromEntries(
          Object.entries(discovery.formMaterial).map(([k, bars]) => [k, bars.map((bar) => cloneBar(bar))]),
        ),
        sectionLocks: new Set(),
      }
    : null;
  if ($('formId')) $('formId').value = discovery.formId || '';
  if ($('formMsg')) {
    const form = FORM_CATALOG.find((item) => item.id === discovery.formId);
    $('formMsg').textContent = form ? form.label + ' · ' + discovery.bars.length + ' Takte.' : '';
  }
  editBpm = tempoOf(discovery);
  openArea(null);
  renderDiscovery(discovery, !!variants.length);
  renderTiles(discovery);
  refreshScore();
  renderEmotions();
  refreshDiscoveryBriefs(true);
  syncExport();
  syncPlaybar();
}

// Reviewing a previous idea must not reorder history or consume a new number.
function previewWorld(take, autoplay = true) {
  const seamless = autoplay && playing && !!discovery && audioTarget === 'play';
  if (seamless) {
    followDiscovery(take);
    return;
  }
  stop();
  if (!throws.includes(take)) {
    throws = pushThrow(throws, take);
    take = throws[0];
  }
  showDiscovery(take);
  if (autoplay) queueSave();
  playBar = 1;
  if ($('playProgress')) $('playProgress').style.width = '0%';
  syncBeatStrip(0, false);
  $('playerMsg').textContent = '';
  if (!autoplay) return;
  playSelected();
  $('discovery').scrollIntoView({ block: 'nearest' });
}

async function followDiscovery(take) {
  const request = ++audioRequest;
  clearTimeout(emotionTimer);
  clearTimeout(switchTimer);
  $('playerMsg').textContent = 'Die nächste Idee kommt beim nächsten Akkord.';
  try {
    const score = ABCJS.renderAbc('previewPaper', take.abc, { responsive: 'resize', add_classes: true })[0];
    const buf = await getAudio(score, take.abc, take.program);
    if (request !== audioRequest || !playing || !discovery) return;
    const boundary = nextSwitchAt(heardSeconds(), soundingBpm, discovery.bars);
    const wait = Math.max(0, (boundary - heardSeconds()) * 1000);
    switchTimer = setTimeout(() => {
      if (request !== audioRequest || !playing) return;
      const bpm = tempoOf(take);
      rememberLoop(buf, score, take);
      const duration = playLoopSeconds || buf.duration || 0;
      const late = heardSeconds() - boundary;
      const musical = late > 0.08 ? heardSeconds() : boundary;
      const offset = offsetAtTempo(musical, soundingBpm, bpm, take.bars?.length);
      if (!throws.includes(take)) {
        throws = pushThrow(throws, take);
        take = throws[0];
      }
      showDiscovery(take);
      queueSave();
      playView = score;
      soundingBpm = bpm;
      $('playerMsg').textContent = '';
      crossfadeTo(buf, offset < duration ? offset : 0);
      startTiming();
      startProgress();
      syncPlaybar();
    }, wait);
  } catch (error) {
    if (request !== audioRequest) return;
    $('playerMsg').textContent = 'Die nächste Idee konnte nicht vorbereitet werden. ' + error.message;
  }
}

function leaveDiscovery() {
  if (!discovery) return;
  stop();
  discovery = discoveryView = null;
  playBar = 1;
  if ($('playProgress')) $('playProgress').style.width = '0%';
  syncBeatStrip(0, false);
  $('playerMsg').textContent = '';
  renderDiscovery(null, !!variants.length);
  syncExport();
  syncPlaybar();
  queueSave();
}

function setupWorlds() {
  function startWorld(id) {
    previewWorld(rollWorld(id, {
      nameFor: world => nextIdeaName(currentSession, world, keepers),
      previousId: discovery?.variants[0].worldId ?? variants[0]?.worldId,
      previous: discovery?.original ?? original,
      lastByWorld: rememberWorlds(discovery ? [discovery, ...throws] : throws),
    }));
  }

  setupWorldChoices(startWorld);
  renderDiscovery(discovery, !!variants.length);
  $('changeWorld').onclick = () => {
    // Visible worlds already offer the choice, so the switch button steps aside.
    $('worlds').hidden = false;
    $('changeWorld').hidden = true;
    $('worlds').scrollIntoView({ block: 'nearest' });
    $('changeWorld').setAttribute('aria-expanded', 'true');
    $('all').focus({ preventScroll: true });
  };
  $('previousIdea').onclick = () => {
    const previous = previousDiscovery(throws, discovery);
    if (previous) previewWorld(previous);
  };
  $('anotherWorld').onclick = () => startWorld(discovery.variants[0].worldId);
  $('backToEdit').onclick = () => {
    leaveDiscovery();
    openArea(null);
    $('play').focus({ preventScroll: true });
    revealWorkbench();
  };
}

function editIdea(item, event) {
  if (!item) return;
  // On mobile the next tap could otherwise land on a playbar control that just appeared.
  $('playbar').addEventListener('click', next => {
    if (!repeatsEditTap(event, next)) return;
    next.preventDefault();
    next.stopPropagation();
  }, { capture: true, once: true });
  if ($('keeperDialog')?.open) {
    keeperEditHandoff = true;
    $('keeperDialog').close();
    keeperEditHandoff = false;
  }
  if (discovery && (item === discovery || item.abc === discovery.abc)) {
    revealWorkbench();
    return;
  }
  if (item.chordsText) prepareDraft(item.chordsText, item.bpm, '');
  restoreWorkbench(item);
  revealWorkbench();
}

function closeInfoPops() {
  for (const pop of document.querySelectorAll('.info-pop')) pop.hidden = true;
  for (const badge of document.querySelectorAll('.info-badge')) badge.setAttribute('aria-expanded', 'false');
}

function setupInfoBadges() {
  for (const badge of document.querySelectorAll('.info-badge')) {
    badge.onclick = (event) => {
      event.preventDefault();
      event.stopPropagation();
      const details = badge.closest('details');
      const pop = details?.querySelector('.info-pop');
      const open = !!pop?.hidden;
      closeInfoPops();
      if (!pop || !open) return;
      if (details) details.open = true;
      pop.hidden = false;
      badge.setAttribute('aria-expanded', 'true');
    };
  }
  document.addEventListener('click', (event) => {
    if (event.target.closest('.info-badge, .info-pop')) return;
    closeInfoPops();
  });
}

function setupWorkbench() {
  const menu = $('appMenu');
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) || event.target.closest('button')) menu.open = false;
  });
  menu.onkeydown = event => {
    if (event.key === 'Escape') {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  };
  renderEmotions();
  setupInfoBadges();
  $('editKeeper').onclick = event => editIdea(keepers.find(k => k.id === keeperPlayingId), event);
  $('stopKeeper').onclick = stop;
  const toggleComposer = () => {
    if ($('composer').hidden) {
      if (!composerTouched) {
        $('chords').value = '';
        tapSuggestionFull = null;
        tapSuggestionClean = false;
      }
      openArea('composer');
      syncComposerActions();
      renderTapComposer();
      $('composer').scrollIntoView({ block: 'start', behavior: 'smooth' });
    } else {
      openArea(null);
      ($('chordGrid').hidden ? $('entry') : $('chordGrid')).scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  };
  syncComposerActions();
  setupTapComposer();
  $('editSequence').onclick = toggleComposer;
  $('ownSequence').onclick = toggleComposer;
  $('closeComposer').onclick = toggleComposer;
  $('keeperMore').onclick = () => {
    const expand = $('keeperExtras').hidden;
    $('keeperExtras').hidden = !expand;
    $('keeperMore').setAttribute('aria-expanded', String(expand));
    $('keeperMore').textContent = expand ? 'Weniger' : 'Export';
    syncExport();
  };
  $('openKeepers').onclick = openIdeas;
  $('openKeepersBar').onclick = openIdeas;
  $('keeperDialogClose').onclick = () => $('keeperDialog').close();
  $('keeperDialog').addEventListener('click', (event) => {
    if (event.target === $('keeperDialog')) $('keeperDialog').close();
  });
  $('keeperDialog').addEventListener('close', () => {
    syncExport();
    if (audioTarget === 'keeper' && !keeperEditHandoff) stop();
  });
  $('undoDraft').onclick = () => {
    if (previousDraft) prepareDraft(previousDraft.text, previousDraft.bpm, 'Vorige Folge zurückgeholt.', true);
  };
  const tabs = [...document.querySelectorAll('.tools [role=tab]')];
  tabs.forEach((tab, i) => {
    tab.onclick = () => selectTool(tab);
    tab.onkeydown = e => {
      const index = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (index == null) return;
      e.preventDefault();
      const next = tabs[(index + tabs.length) % tabs.length];
      next.focus();
      selectTool(next);
    };
  });
  $('scoreToggle').onclick = () => setScoreOpen(!scoreOpen);
  $('expertToggle').onclick = () => setExpertOpen(!expertOpen);
  $('scoreZoom').onclick = () => setScoreLarge(!scoreLarge);
  $('chords').oninput = () => {
    if (audioTarget === 'previewDraft') stop();
    $('draftMsg').textContent = '';
    syncComposerActions();
    renderTapComposer();
  };
  $('chords').onkeydown = (event) => {
    if (event.key === 'Enter' && !$('go').disabled) $('go').click();
  };
  $('previewDraft').onclick = () => {
    if (audioTarget === 'previewDraft') return stop();
    previewComposer();
  };
  $('hearOrigin').onclick = () => setHearSource('origin');
  $('hearEdit').onclick = () => setHearSource('edit');
  $('rewind').onclick = () => {
    stop();
    playBar = 1;
    $('playProgress').style.width = '0%';
    syncBeatStrip(0, false);
    if (discovery || variants[current]) highlightTile(0);
    syncPlaybar();
  };
  $('restoreStart').onclick = () => {
    const edit = captureWorkbench();
    const start = points.start();
    if (!edit || !start) return;
    // A double click on restore must never overwrite the way back.
    const comparable = ({ id, origin, selected, compare, name, ...state }) => JSON.stringify(state);
    if (comparable(edit) === comparable(start)) {
      $('playerMsg').textContent = 'Du bist bereits beim Original.';
      return;
    }
    rememberThrow(edit);
    restoreWorkbench(points.restoreStart(edit), false);
    $('playerMsg').textContent = 'Original geladen. Unter Feinabstimmung bringt „Bearbeitung zurückholen“ deine Fassung zurück.';
  };
  $('previousTake').onclick = () => {
    const previous = points.swap(captureWorkbench());
    if (!previous) return;
    restoreWorkbench(previous, false);
    $('playerMsg').textContent = 'Bearbeitung zurückgeholt. Erneut klicken zum Wechseln.';
    revealWorkbench();
  };
}

function setupSessions() {
  $('sessionOpen').onclick = () => {
    renderSessionList();
    syncSessionChrome();
    $('sessionRenameRow').hidden = true;
    $('sessionMsg').textContent = '';
    $('sessionModal').showModal();
  };
  $('sessionClose').onclick = () => $('sessionModal').close();
  $('sessionModal').addEventListener('click', (e) => {
    if (e.target === $('sessionModal')) $('sessionModal').close();
  });
  $('sessionContinue').onclick = async () => {
    await persistSession();
    $('sessionMsg').textContent = 'Aktuelle Session bleibt geöffnet.';
    $('sessionModal').close();
  };
  $('sessionNew').onclick = async () => {
    await persistSession();
    const next = createSession();
    await sessionStore.put(next);
    await openSession(next.id);
    $('sessionMsg').textContent = 'Neue Session. Die vorige bleibt gespeichert.';
  };
  $('sessionRename').onclick = () => {
    $('sessionRenameRow').hidden = false;
    $('sessionRenameInput').value = currentSession?.name || '';
    $('sessionRenameInput').focus();
  };
  $('sessionRenameInput').onchange = async () => {
    const lib = renameSession(
      { version: 1, activeId: currentSession.id, sessions: [currentSession] },
      currentSession.id,
      $('sessionRenameInput').value,
    );
    currentSession = lib.sessions.find((s) => s.id === currentSession.id);
    await persistSession();
    renderSessionList();
    $('sessionRenameRow').hidden = true;
    $('sessionMsg').textContent = 'Session umbenannt.';
  };
  $('sessionDiscard').onclick = async () => {
    if (!window.confirm('Diese Session leeren? Gespeicherte Ideen und Bearbeitung gehen ohne Datei-Backup verloren.')) return;
    currentSession.favoriteWorlds = [];
    currentSession.ideaNumbers = {};
    keepers = [];
    throws = [];
    clearWorkbench();
    await persistSession();
    renderKeeperList();
    $('sessionMsg').textContent = 'Session geleert.';
  };
  $('sessionExport').onclick = async () => {
    await persistSession();
    await markBackup();
    downloadBlob(new Blob([serializeSessionFile(currentSession)], { type: 'application/json' }), sessionFileName(currentSession));
    $('sessionMsg').textContent = 'Session als Datei gesichert.';
  };
  $('sessionExportAll').onclick = async () => {
    await persistSession();
    const files = sessions.map((session) => ({
      name: sessionFileName(session),
      data: serializeSessionFile(session),
    }));
    downloadBlob(zipStore(files), 'akkord-alchemist-sessions.zip');
    const at = new Date().toISOString();
    for (const session of sessions) {
      await sessionStore.put({ ...session, backedUpAt: at });
    }
    currentSession = await sessionStore.get(currentSession.id);
    sessions = await sessionStore.list();
    syncSessionChrome();
    $('sessionMsg').textContent = 'Alle Sessions als ZIP gesichert.';
  };
  $('sessionImport').onclick = () => $('sessionFile').click();
  $('sessionFile').onchange = async () => {
    const file = $('sessionFile').files?.[0];
    $('sessionFile').value = '';
    if (!file) return;
    try {
      const parsed = parseSessionFile(await file.text());
      if (!parsed) {
        $('sessionMsg').textContent = 'Datei ist keine Session.';
        return;
      }
      await persistSession();
      const exists = sessions.some((s) => s.id === parsed.id);
      if (exists && !window.confirm('Eine Session mit derselben Kennung ist schon da. Ersetzen?')) {
        parsed.id = createSession().id;
      }
      parsed.backedUpAt = parsed.backedUpAt || new Date().toISOString();
      await sessionStore.put(parsed);
      await openSession(parsed.id);
      $('sessionMsg').textContent = 'Session geladen.';
    } catch (e) {
      $('sessionMsg').textContent = e.message || 'Session konnte nicht geladen werden.';
    }
  };
}

export async function init() {
  setupWorkbench();
  setupIntroModal();
  setupPaletteModal();
  setupLegalAndApps();
  setupSessions();
  window.addEventListener('pagehide', () => {
    persistSession();
  });
  $('pool').replaceChildren(
    ...poolOptions().map((o) => {
      const opt = document.createElement('option');
      opt.value = o.id;
      opt.textContent = o.label;
      return opt;
    }),
  );
  fillSelect($('rollRoot'), [{ id: '', label: 'Zufall' }, ...ROOT_OPTIONS], { empty: false });
  fillSelect($('bias'), BIAS_OPTIONS);
  fillSelect($('tricks'), TRICK_FAMILIES);
  fillSelect($('grooveChar'), CHARACTERS, { empty: false });
  fillSelect($('groovePlay'), SPIELWEISEN, { empty: false });
  fillSelect($('grooveBass'), BASS_STYLES, { empty: false });
  if ($('formId')) fillSelect($('formId'), FORM_CATALOG, { empty: true });

  $('midiIn').onclick = () => $('midiFile').click();
  $('midiFile').onchange = async () => {
    const file = $('midiFile').files?.[0];
    $('midiFile').value = '';
    if (!file) return;
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const result = chordsFromMidi(buf);
      prepareDraft(result.text, result.bpm, `MIDI: ${result.bars} Takte` + (result.truncated ? ' (gekürzt)' : ''), true);
    } catch (e) {
      $('draftMsg').textContent = e.message || 'MIDI nicht lesbar.';
    }
  };

  $('play').onclick = () => {
    if (!discovery && !requireVariants('Abspielen')) return;
    if (audioTarget === 'play') {
      const beats = heardSeconds() * soundingBpm / 60;
      stop();
      pausedBeats = beats;
      if (beats > 0) {
        highlightTile(playBar - 1);
        lastGridPaint = -1;
        paintGridFill(beats * 60 / soundingBpm);
      }
      return;
    }
    const item = selectedPlayItem();
    if (item) playSelected(offsetAtTempo(pausedBeats, 60, tempoOf(item), activeTake()?.bars.length));
  };
  $('playFromStart').onclick = () => {
    if (!discovery && !requireVariants('Abspielen')) return;
    pausedBeats = 0;
    playBar = 1;
    if ($('playProgress')) $('playProgress').style.width = '0%';
    syncBeatStrip(0, false);
    playSelected(0);
  };
  $('stop').onclick = () => {
    stop();
    playBar = 1;
    $('playProgress').style.width = '0%';
    syncBeatStrip(0, false);
    syncPlaybar();
  };
  $('loop').onclick = () => {
    if (discovery) discovery.loop = !discovery.loop;
    else editLoop = !editLoop;
    if (playing && playBuffer) {
      playDuration = canLoopPlayback() && playLoopSeconds > 0 ? playLoopSeconds : (playBuffer.duration || 0);
      if (canLoopPlayback()) queueLoop(playBuffer);
      else cancelQueuedLoop();
    }
    syncPlaybar();
    queueSave();
  };
  $('wav').onclick = () => {
    if (!requireExport('WAV-Export')) return;
    withMsg('WAV wird berechnet …', async () => {
      stop();
      const targets = currentExportTargets();
      const files = [];
      for (let i = 0; i < targets.length; i++) {
        files.push({
          blob: await wavBlobFor(targets[i]),
          ext: 'wav',
          stem: fileStem(targets[i].name, i),
        });
      }
      await saveExportFiles(files);
      return hint();
    });
  };
  $('midi').onclick = () => {
    if (!requireExport('MIDI-Export')) return;
    withMsg('', async () => {
      const targets = currentExportTargets();
      const files = targets.map((item, i) => ({
        blob: midiBlobFor(item),
        ext: 'mid',
        stem: fileStem(item.name, i),
      }));
      await saveExportFiles(files);
    });
  };
  $('pdf').onclick = () => {
    if (!requireExport('PDF')) return;
    const targets = currentExportTargets();
    $('xmsg').textContent = targets.length > 1 ? 'PDF-ZIP wird erzeugt …' : 'PDF wird erzeugt …';
    (async () => {
      try {
        const files = [];
        for (let i = 0; i < targets.length; i++) {
          files.push({
            blob: await pdfBlobFor(targets[i]),
            ext: 'pdf',
            stem: fileStem(targets[i].name, i),
          });
        }
        await saveExportFiles(files);
        $('xmsg').textContent = targets.length > 1 ? 'PDF-ZIP gespeichert.' : 'PDF gespeichert.';
      } catch (e) {
        $('xmsg').textContent = 'PDF-Export fehlgeschlagen. ' + (e.message || '');
      }
    })();
  };
  $('remember')?.addEventListener('click', () => {
    rememberCurrentIdea();
  });
  $('rememberIdea')?.addEventListener('click', () => {
    const before = keeperStatus(keepers, selectedPlayItem());
    const result = rememberCurrentIdea();
    if (result === 'full' || result === 'empty') return;
    openIdeas();
    const kept = keepers.find((item) => keeperStatus([item], selectedPlayItem()) === 'saved');
    const name = kept?.name || discovery?.name || 'Die Idee';
    $('keeperMsg').textContent = before === 'saved'
      ? `${name} ist schon gemerkt. Den Namen kannst du hier ändern.`
      : `${name} ist gemerkt. Den Namen kannst du hier ändern.`;
  });
  $('clearSelection').onclick = () => {
    keepers = keepers.map(k => ({ ...k, selected: false }));
    saveStore();
    renderKeeperList();
  };
  for (const id of ['briefText', 'ideaText']) {
    $(id).oninput = () => {
      if (currentExportTargets()[0]?.id !== 'live') return;
      if (discovery) discovery[id] = $(id).value;
      else liveBriefs[id] = $(id).value;
      syncHeart();
      queueSave();
    };
  }
  $('briefs').onclick = () => {
    const targets = currentExportTargets();
    if (targets.length === 1 && targets[0].id !== 'live') {
      syncExport();
      $('xmsg').textContent = 'Briefe zur gespeicherten Idee.';
      return;
    }
    if (discovery) {
      refreshDiscoveryBriefs(true);
      syncExport();
      $('xmsg').textContent = 'Briefe aktualisiert.';
      return;
    }
    if (!requireVariants('Briefe')) return;
    refreshBriefs();
    $('xmsg').textContent = 'Briefe aktualisiert.';
  };
  $('copyBrief').onclick = () => copyField('briefText', 'Simple Brief', SUNO_URL);
  $('copyIdea').onclick = () => copyField('ideaText', 'Songidee', MASTERMIND_URL);
  $('abc').oninput = () => {
    hearSource = 'edit';
    editBpm = tempoOf({ abc: $('abc').value, bpm: editBpm });
    if ($('chords').value === sourceText) draftBpm = editBpm;
    draw();
    syncExport();
    queueSave();
  };

  $('go').onclick = () => {
    const result = generate('sequence');
    if (result === false) return;
    $('msg').textContent = result === true ? '' : result;
  };

  $('variant').onchange = () => {
    const i = +$('variant').value;
    if (Number.isFinite(i)) show(i);
  };

  $('bpm').oninput = () => {
    if ($('bpm').disabled) return;
    if (!discovery && !variants[current]) return;
    const next = +$('bpm').value;
    if (next === editBpm) return;
    const before = discovery ? null : snapshot();
    editBpm = next;
    if (discovery) {
      discovery.bpm = next;
      discovery.abc = atTempo(discovery.abc, next);
      discoveryView = ABCJS.renderAbc('previewPaper', discovery.abc, { responsive: 'resize', add_classes: true })[0];
      const index = throws.indexOf(discovery);
      if (index >= 0) throws[index] = discovery;
      refreshScore();
    } else {
      if ($('chords').value === sourceText) draftBpm = editBpm;
      $('abc').value = atTempo($('abc').value, editBpm);
      renderEditScore();
    }
    // Preserve handwritten briefs; regenerate only text still managed by Alchi.
    const after = discovery ? null : snapshot();
    if (discovery) refreshDiscoveryBriefs();
    if (!discovery && liveBriefs.briefText === buildSimpleBrief(before)) liveBriefs.briefText = buildSimpleBrief(after);
    if (!discovery && liveBriefs.ideaText === buildSongIdeaSeed(before)) liveBriefs.ideaText = buildSongIdeaSeed(after);
    syncExport();
    syncPlaybar();
    queueSave();
    if (audioTarget === 'play') {
      clearTimeout(tempoTimer);
      audioRequest++;
      tempoTimer = setTimeout(() => playSelected(0, true), 65);
    }
  };
  for (const id of ['prog', 'bassProg', 'lage']) $(id).onchange = () => syncScore(true);
  ['style', 'mut', 'fuelle', 'treue', 'wechsel', 'tricks'].forEach((id) => {
    $(id)?.addEventListener('change', () => queueSave());
  });

  function applyGrooveLive() {
    if (!discovery && !requireVariants('Groove')) return;
    rollGroove();
    if (discovery) {
      discovery.groove = groove.map((part) => ({ ...part }));
      discovery.grooveSettings = grooveSettings();
      discovery.movement = $('pat').value;
    }
    syncScore(true);
  }
  for (const id of ['pat', 'grooveChar', 'groovePlay', 'grooveBass']) $(id).onchange = applyGrooveLive;

  ['lockFigure', 'lockBass'].forEach((id) => {
    $(id).onclick = () => {
      const on = $(id).getAttribute('aria-pressed') !== 'true';
      setGrooveLock(id, on);
    };
  });

  $('holdBpm').onclick = () => {
    const on = $('holdBpm').getAttribute('aria-pressed') !== 'true';
    $('holdBpm').setAttribute('aria-pressed', on ? 'true' : 'false');
  };

  $('remix').onclick = () => {
    if (!requireVariants('Neu würfeln')) return;
    const result = generate('remix');
    if (result === false) return;
    $('msg').textContent = result === true ? 'Neu gewürfelt.' : result + ' — neu gewürfelt.';
  };

  $('rerollBar').onclick = () => {
    if (!requireVariants('Takt neu')) return;
    if (focusBar < 0 || !variants[current]?.bars[focusBar]) {
      $('tileMsg').textContent = 'Zuerst einen Takt anklicken.';
      return;
    }
    if (locks.has(focusBar)) {
      $('tileMsg').textContent = 'Gesperrter Takt bleibt. Erst entsperren.';
      return;
    }
    const before = (variants[current].bars[focusBar] || []).map(sym).join(' ');
    let freshBar = null;
    for (let n = 0; n < 8; n++) {
      const fresh = build(original, $('style').value, +$('mut').value, harmonyOpts());
      const next = fresh[current || 1];
      const candidate = next?.bars[focusBar];
      if (!candidate?.length) continue;
      freshBar = candidate;
      if (candidate.map(sym).join(' ') !== before) break;
    }
    if (!freshBar || freshBar.map(sym).join(' ') === before) {
      $('tileMsg').textContent = 'Kein anderer Vorschlag. Versuche mehr Mut.';
      return;
    }
    variants = replaceUnlockedBar(variants, current, focusBar, freshBar, locks);
    show(current);
    rememberThrow();
    $('tileMsg').textContent = 'Takt ' + (focusBar + 1) + ' neu gewürfelt.';
  };

  let lastRoll = '';
  function rollDraft(activeLocks) {
    const bars = +$('len').value || 8;
    const rootId = $('rollRoot')?.value || '';
    const holdBpm = $('holdBpm')?.getAttribute('aria-pressed') === 'true';
    const roll = rollProgression({
      poolId: $('pool').value,
      bars,
      avoid: lastRoll,
      bias: optionalSelectIds($('bias')),
      tonicPc: rootId ? pcOf(rootId) : undefined,
      bpm: holdBpm ? draftBpm : undefined,
    });
    const kept = pruneLocks(activeLocks, bars);
    const merged = withSpelling(roll.text, () => mergeProgressionWithLocks(parse(roll.text), kept));
    lastRoll = merged.text;
    prepareDraft(merged.text, roll.bpm, roll.label + (kept.size ? ` · ${kept.size} gesperrt` : ''), true);
  }
  $('dice').onclick = () => rollDraft(new Map());

  renderKeeperList();

  $('mergeKeepers')?.addEventListener('click', () => {
    if (keepers.length >= MAX_KEEPERS) {
      $('keeperMsg').textContent = '10 Ideen gespeichert. Bitte erst Platz für die neue Idee schaffen.';
      return;
    }
    const pair = pickMergePair(keepers);
    if (!pair) {
      $('keeperMsg').textContent = 'Zum Verschmelzen braucht es zwei vollständige Ideen.';
      return;
    }
    const merged = mixKeepers(pair[0], pair[1], { id: takeId() });
    merged.chordsText = firstChords(merged.bars).map(sym).join(', ');
    merged.abc = toABC({ name: merged.name, bars: merged.bars }, {
      groove: merged.groove,
      bpm: merged.bpm,
      program: merged.program,
      bassProgram: merged.bassProgram,
      lage: merged.lage,
    });
    keepers = addKeeper(keepers, merged);
    saveStore();
    renderKeeperList();
    const saved = keepers.find((item) => item.id === merged.id) || keepers[0];
    $('keeperMsg').textContent = `${saved.name} ist gespeichert. Den Namen kannst du hier ändern.`;
  });

  if ($('formId')) $('formId').onchange = () => buildSongForm();

  await bootSessions();
  setupWorlds();
  openArea(null);
}

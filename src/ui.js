import ABCJS from 'abcjs';
import { MAX_BARS, clampChords, parse, pick, sym } from './theory.js';
import { build, chordPreviewABC, groove, newGroove, toABC } from './arrange.js';
import { ctx, getAudio, hint } from './audio.js';
import { buildSimpleBrief, buildSongIdeaSeed } from './brief.js';
import { encodeWav, save } from './export.js';
import {
  addKeeper,
  exportTargets,
  keeperLabel,
  removeKeeper,
  setSelected,
} from './keeper.js';
import { zipStore } from './zip.js';
import { rgbPagesToPdf } from './pdf.js';
import { applyBarLocks, cloneBar, mergeProgressionWithLocks, pruneLocks } from './locks.js';
import { chordsFromMidi } from './midi.js';
import { BIAS_OPTIONS, poolOptions, rollProgression } from './presets.js';
import { TRICK_FAMILIES } from './tricks.js';
import { LEGAL, PAYPAL_DONATE_URL, SUITE_APPS } from './legal.js';
import {
  QUALITY_OPTIONS,
  ROOT_OPTIONS,
  SCALES,
  appendDraft,
  buildPalette,
  draftToFieldText,
} from './palette.js';

const $ = (id) => document.getElementById(id);
const SUNO_URL = 'https://suno.com/create';
const MASTERMIND_URL = 'https://suno-mastermind-v2.vercel.app/';

let original = [],
  variants = [],
  current = 0,
  locks = new Map(),
  keepers = [],
  keeperPlayingId = null,
  synth = null,
  timing = null,
  view = null,
  previewView = null,
  playing = false;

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
  document.querySelectorAll('#tiles .tile.on').forEach((el) => el.classList.remove('on'));
}

function highlightTile(barIndex) {
  clearTileHighlight();
  const tile = document.querySelector(`#tiles .tile[data-bar="${barIndex}"]`);
  if (tile) tile.classList.add('on');
}

const PLAY_PATH = 'M8 5v14l11-7z';

function keeperPlayIcon(playingNow) {
  return playingNow
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + PLAY_PATH + '"/></svg>';
}

function syncKeeperPlayButtons() {
  document.querySelectorAll('#keeperList .keeper-play').forEach((btn) => {
    const on = keeperPlayingId && btn.dataset.id === keeperPlayingId;
    btn.innerHTML = keeperPlayIcon(!!on);
    btn.setAttribute('aria-label', on ? 'Gemerkt stoppen' : 'Gemerkt abspielen');
    btn.title = on ? 'Stopp' : 'Abspielen';
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function stop() {
  playing = false;
  keeperPlayingId = null;
  if (synth) {
    try {
      synth.stop();
    } catch {
      /* already stopped */
    }
    synth = null;
  }
  if (timing) {
    timing.stop();
    timing = null;
  }
  document.querySelectorAll('.hl').forEach((e) => e.classList.remove('hl'));
  clearTileHighlight();
  syncKeeperPlayButtons();
}

function loopOn() {
  return $('loop')?.getAttribute('aria-pressed') === 'true';
}

function startTiming() {
  if (timing) {
    timing.stop();
    timing = null;
  }
  if (!view) return;
  timing = new ABCJS.TimingCallbacks(view, {
    eventCallback: (ev) => {
      document.querySelectorAll('.hl').forEach((e) => e.classList.remove('hl'));
      if (!ev) {
        clearTileHighlight();
        return;
      }
      if (ev.elements) ev.elements.flat().forEach((e) => e.classList.add('hl'));
      const bar = barIndexFromEvent(ev);
      if (bar >= 0) highlightTile(bar);
    },
  });
  timing.start();
}

function startBuffer(buf) {
  synth = ctx.createBufferSource();
  synth.buffer = buf;
  synth.connect(ctx.destination);
  synth.onended = () => {
    synth = null;
    if (timing) {
      timing.stop();
      timing = null;
    }
    document.querySelectorAll('.hl').forEach((e) => e.classList.remove('hl'));
    clearTileHighlight();
    if (playing && loopOn()) {
      startBuffer(buf);
      startTiming();
    } else {
      playing = false;
      keeperPlayingId = null;
      syncKeeperPlayButtons();
    }
  };
  synth.start();
}

function draw() {
  stop();
  const abc = $('abc').value.trim();
  if (!abc) {
    $('paper').replaceChildren();
    view = null;
    return;
  }
  view = ABCJS.renderAbc('paper', abc, { responsive: 'resize', add_classes: true })[0];
}

function snapshot() {
  return {
    variant: variants[current],
    style: $('style').value,
    mut: +$('mut').value,
    program: $('prog').value,
    bpm: +$('bpm').value || 72,
    movement: $('pat').value,
    groove,
  };
}

function refreshBriefs() {
  if (!variants[current]) {
    $('briefText').value = '';
    $('ideaText').value = '';
    return;
  }
  const snap = snapshot();
  $('briefText').value = buildSimpleBrief(snap);
  $('ideaText').value = buildSongIdeaSeed(snap);
}

function syncScore() {
  if (!variants[current]) return;
  $('abc').value = toABC(variants[current], {
    bpm: +$('bpm').value || 72,
    program: $('prog').value,
  });
  draw();
  refreshBriefs();
}

function commitTile(input, barIndex) {
  const v = variants[current];
  if (!v) return;
  const fallback = (v.bars[barIndex] || []).map(sym).join(' ');
  try {
    const chords = parse(input.value);
    v.bars[barIndex] = chords;
    if (locks.has(barIndex)) {
      locks.set(barIndex, cloneBar(chords));
      stampLocksOntoVariants();
    }
    input.value = chords.map(sym).join(' ');
    input.classList.remove('err');
    $('tileMsg').textContent = '';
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

function stampLocksOntoVariants() {
  for (const v of variants) {
    for (const [i, bar] of locks) {
      if (i < v.bars.length) v.bars[i] = cloneBar(bar);
    }
  }
}

function toggleLock(barIndex) {
  const v = variants[current];
  if (!v?.bars[barIndex]) return;
  if (locks.has(barIndex)) locks.delete(barIndex);
  else {
    locks.set(barIndex, cloneBar(v.bars[barIndex]));
    stampLocksOntoVariants();
    syncScore();
  }
  renderTiles(variants[current]);
  const n = locks.size;
  $('msg').textContent = n
    ? n === 1
      ? '1 Takt gesperrt.'
      : n + ' Takte gesperrt.'
    : 'Keine Sperren.';
}

function barIndexFromEvent(ev) {
  if (!ev || ev.milliseconds == null || !variants[current]) return -1;
  const bpm = +$('bpm').value || 72;
  const barMs = 240000 / bpm;
  return Math.min(variants[current].bars.length - 1, Math.max(0, Math.floor(ev.milliseconds / barMs)));
}

async function previewBar(barIndex) {
  const v = variants[current];
  if (!v?.bars[barIndex]) return;
  stop();
  highlightTile(barIndex);
  const bpm = +$('bpm').value || 72;
  const program = $('prog').value;
  const abc = chordPreviewABC(v.bars[barIndex], { bpm, program });
  previewView = ABCJS.renderAbc('previewPaper', abc, { add_classes: true })[0];
  await withMsg('Akkord Takt ' + (barIndex + 1) + ' …', async () => {
    const buf = await getAudio(previewView, abc, program);
    synth = ctx.createBufferSource();
    synth.buffer = buf;
    synth.connect(ctx.destination);
    synth.onended = () => {
      if (synth) synth = null;
      clearTileHighlight();
    };
    synth.start();
    return hint();
  });
}

function renderTiles(v) {
  $('tiles').replaceChildren(
    ...v.bars.map((bar, barIndex) => {
      const locked = locks.has(barIndex);
      const tile = document.createElement('div');
      tile.className = 'tile' + (locked ? ' locked' : '');
      tile.dataset.bar = String(barIndex);
      const lockBtn = document.createElement('button');
      lockBtn.type = 'button';
      lockBtn.className = 'lock';
      lockBtn.setAttribute('aria-pressed', locked ? 'true' : 'false');
      lockBtn.setAttribute(
        'aria-label',
        locked ? 'Takt ' + (barIndex + 1) + ' entsperren' : 'Takt ' + (barIndex + 1) + ' sperren',
      );
      lockBtn.title = locked ? 'Sperre lösen' : 'Takt sperren';
      lockBtn.textContent = locked ? '◆' : '◇';
      lockBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleLock(barIndex);
      });
      const input = document.createElement('input');
      input.type = 'text';
      input.value = bar.map(sym).join(' ');
      input.setAttribute('aria-label', 'Takt ' + (barIndex + 1));
      input.spellcheck = false;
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
}

/** Clear everything from variants onward (pipeline reset). */
function clearDownstream(keepLocks = false) {
  stop();
  original = [];
  variants = [];
  current = 0;
  if (!keepLocks) locks = new Map();
  view = null;
  previewView = null;
  const sel = $('variant');
  sel.replaceChildren();
  const empty = document.createElement('option');
  empty.value = '';
  empty.textContent = '—';
  sel.append(empty);
  sel.value = '';
  sel.disabled = true;
  $('info').textContent = '';
  if ($('tileMsg')) $('tileMsg').textContent = '';
  $('tiles').replaceChildren();
  $('abc').value = '';
  $('paper').replaceChildren();
  $('previewPaper').replaceChildren();
  $('briefText').value = '';
  $('ideaText').value = '';
  $('hear').textContent = '';
  $('xmsg').textContent = '';
}

async function copyField(id, label, openUrl) {
  const text = $(id).value.trim();
  if (!text) {
    $('xmsg').textContent = 'Zuerst Varianten erzeugen, dann Briefe.';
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

function show(i) {
  if (!variants[i]) return;
  current = i;
  stampLocksOntoVariants();
  const v = variants[i];
  const sel = $('variant');
  if (sel.value !== String(i)) sel.value = String(i);
  $('info').textContent = v.text;
  renderTiles(v);
  $('abc').value = toABC(v, { bpm: +$('bpm').value || 72, program: $('prog').value });
  draw();
  refreshBriefs();
}

function ensureGroove() {
  if (!groove) newGroove($('pat').value);
}

function generate() {
  try {
    const parsed = parse($('chords').value);
    const { chords, truncated, dropped } = clampChords(parsed, MAX_BARS);
    original = chords;
    locks = pruneLocks(locks, chords.length);
    if (truncated) {
      $('chords').value = chords.map(sym).join(', ');
    }
    variants = applyBarLocks(
      build(original, $('style').value, +$('mut').value, {
        trickFamilies: optionalSelectIds($('tricks')),
      }),
      locks,
    );
    ensureGroove();
    const sel = $('variant');
    sel.replaceChildren(
      ...variants.map((v, i) => {
        const opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = v.name;
        return opt;
      }),
    );
    sel.disabled = false;
    show(Math.min(current || 1, variants.length - 1));
    return truncated
      ? `Auf ${MAX_BARS} Takte gekürzt (${dropped} verworfen).`
      : true;
  } catch (e) {
    clearDownstream();
    $('msg').textContent = e.message;
    return false;
  }
}

function requireVariants(action) {
  if (variants.length) return true;
  $('msg').textContent = `Zuerst Varianten erzeugen — dann ${action}.`;
  return false;
}

function liveExportItem() {
  if (!variants[current] || !$('abc').value.trim()) return null;
  return {
    id: 'live',
    name: variants[current].name,
    abc: $('abc').value,
    program: $('prog').value,
    bpm: +$('bpm').value || 72,
    selected: false,
  };
}

function currentExportTargets() {
  return exportTargets(keepers, liveExportItem());
}

function requireExport(action) {
  if (currentExportTargets().length) return true;
  $('xmsg').textContent = `Zuerst Varianten erzeugen oder merken — dann ${action}.`;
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
  if (!keepers.length) {
    box.replaceChildren();
    const empty = document.createElement('p');
    empty.className = 'keeper-empty';
    empty.textContent = 'Noch nichts gemerkt.';
    box.append(empty);
    return;
  }
  box.replaceChildren(
    ...keepers.map((item) => {
      const row = document.createElement('div');
      row.className = 'keeper-row';
      const lab = document.createElement('label');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!item.selected;
      cb.setAttribute('aria-label', 'Export: ' + keeperLabel(item));
      cb.addEventListener('change', () => {
        keepers = setSelected(keepers, item.id, cb.checked);
      });
      const txt = document.createElement('span');
      txt.textContent = keeperLabel(item);
      lab.append(cb, txt);
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'player-btn play keeper-play';
      play.dataset.id = item.id;
      play.setAttribute('aria-label', 'Gemerkt abspielen');
      play.title = 'Abspielen';
      play.setAttribute('aria-pressed', 'false');
      play.innerHTML = keeperPlayIcon(false);
      play.addEventListener('click', () => playKeeper(item));
      const drop = document.createElement('button');
      drop.type = 'button';
      drop.textContent = '×';
      drop.setAttribute('aria-label', 'Aus Merkliste entfernen');
      drop.title = 'Entfernen';
      drop.addEventListener('click', () => {
        if (keeperPlayingId === item.id) stop();
        keepers = removeKeeper(keepers, item.id);
        renderKeeperList();
      });
      row.append(lab, play, drop);
      return row;
    }),
  );
  syncKeeperPlayButtons();
}

async function playKeeper(item) {
  if (keeperPlayingId === item.id) {
    stop();
    $('hear').textContent = '';
    return;
  }
  stop();
  const kView = renderKeeperView(item);
  await withMsg('Gemerkt hören …', async () => {
    const buf = await getAudio(kView, item.abc, item.program);
    playing = true;
    keeperPlayingId = item.id;
    startBuffer(buf);
    syncKeeperPlayButtons();
    return hint();
  });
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
  $('hear').textContent = text;
  try {
    $('hear').textContent = (await fn()) || '';
  } catch (e) {
    $('hear').textContent = 'Audio oder Export fehlgeschlagen. ' + (e.message || '');
  }
}

function setupIntroModal() {
  const dlg = $('introModal');
  if (!dlg) return;
  const open = () => {
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
  };
  const close = () => {
    if (typeof dlg.close === 'function') dlg.close();
    else dlg.removeAttribute('open');
  };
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

  const rootSel = $('paletteRoot');
  const scaleSel = $('paletteScale');
  const qualitySel = $('paletteQuality');
  const grid = $('paletteGrid');
  const draftInput = $('paletteDraft');
  const msg = $('paletteMsg');
  const btnAppend = $('paletteAppend');
  const btnClear = $('paletteDraftClear');
  const btnToField = $('paletteToField');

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
    btnAppend.disabled = !selected;
  };

  const stopPalettePreview = () => {
    try {
      paletteSynth?.stop();
    } catch {
      /* ignore */
    }
    paletteSynth = null;
  };

  const previewSymbol = async (symbol) => {
    stop();
    stopPalettePreview();
    const bar = parse(symbol);
    const bpm = +$('bpm').value || 72;
    const program = $('prog').value;
    const abc = chordPreviewABC(bar, { bpm, program });
    const paper = $('palettePreviewPaper');
    paper.replaceChildren();
    const view = ABCJS.renderAbc(paper, abc, { add_classes: true })[0];
    msg.textContent = symbol + ' …';
    try {
      const buf = await getAudio(view, abc, program);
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
  };

  const open = () => {
    selected = null;
    msg.textContent = '';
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
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  [rootSel, scaleSel, qualitySel].forEach((el) => {
    el.onchange = () => {
      selected = null;
      msg.textContent = '';
      renderGrid();
    };
  });
  btnAppend.onclick = () => {
    if (!selected) return;
    draft = appendDraft(draft, selected);
    syncDraftUi();
    msg.textContent = selected + ' angehängt.';
  };
  btnClear.onclick = () => {
    draft = [];
    syncDraftUi();
    msg.textContent = 'Entwurf geleert.';
  };
  btnToField.onclick = () => {
    if (!draft.length) return;
    const text = draftToFieldText(draft);
    $('chords').value = text;
    clearDownstream(true);
    $('msg').textContent = 'Palette → Folge im Feld — jetzt Varianten erzeugen.';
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

export function init() {
  setupIntroModal();
  setupPaletteModal();
  setupLegalAndApps();
  $('pool').replaceChildren(
    ...poolOptions().map((o) => {
      const opt = document.createElement('option');
      opt.value = o.id;
      opt.textContent = o.label;
      return opt;
    }),
  );
  fillSelect($('bias'), BIAS_OPTIONS);
  fillSelect($('tricks'), TRICK_FAMILIES);

  $('midiIn').onclick = () => $('midiFile').click();
  $('midiFile').onchange = async () => {
    const file = $('midiFile').files?.[0];
    $('midiFile').value = '';
    if (!file) return;
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const result = chordsFromMidi(buf);
      $('chords').value = result.text;
      $('bpm').value = result.bpm;
      clearDownstream(true);
      $('msg').textContent =
        `MIDI: ${result.bars} Takte` +
        (result.truncated ? ' (gekürzt)' : '') +
        ' — jetzt Varianten erzeugen.';
    } catch (e) {
      $('msg').textContent = e.message || 'MIDI nicht lesbar.';
    }
  };

  $('play').onclick = () => {
    if (!requireVariants('Abspielen') || !view) return;
    withMsg('Klänge laden …', async () => {
      stop();
      const buf = await getAudio(view, $('abc').value, $('prog').value);
      playing = true;
      startBuffer(buf);
      startTiming();
      return hint();
    });
  };
  $('stop').onclick = stop;
  $('loop').onclick = () => {
    const on = $('loop').getAttribute('aria-pressed') !== 'true';
    $('loop').setAttribute('aria-pressed', on ? 'true' : 'false');
    $('loop').title = on ? 'Loop an' : 'Loop';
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
  $('abcsave').onclick = () => {
    if (!requireExport('ABC-Export')) return;
    const targets = currentExportTargets();
    const files = targets.map((item, i) => ({
      blob: new Blob([String(item.abc || '').trim() + '\n'], { type: 'text/plain;charset=utf-8' }),
      ext: 'abc',
      stem: fileStem(item.name, i),
    }));
    saveExportFiles(files);
    $('xmsg').textContent =
      (files.length > 1 ? 'ABC-ZIP gespeichert.' : 'ABC gespeichert.') +
      ' ABC ist Quelltext — mit TextEdit öffnen oder in der App unter ABC ansehen.';
  };
  $('pdf').onclick = () => {
    if (!requireExport('PDF')) return;
    const targets = currentExportTargets();
    if (targets.length > 1) {
      $('xmsg').textContent = 'PDF-ZIP wird erzeugt …';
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
          $('xmsg').textContent = 'PDF-ZIP gespeichert.';
        } catch (e) {
          $('xmsg').textContent = 'PDF-Export fehlgeschlagen. ' + (e.message || '');
        }
      })();
      return;
    }
    if (targets[0].id !== 'live') {
      const prev = $('abc').value;
      $('abc').value = targets[0].abc;
      draw();
      print();
      $('abc').value = prev;
      draw();
      return;
    }
    print();
  };
  $('remember')?.addEventListener('click', () => {
    if (!requireVariants('Merken') || !$('abc').value.trim()) {
      $('keeperMsg').textContent = 'Zuerst Varianten erzeugen — dann merken.';
      return;
    }
    keepers = addKeeper(keepers, {
      id: String(Date.now()) + '-' + Math.random().toString(16).slice(2, 6),
      name: variants[current].name,
      abc: $('abc').value,
      program: $('prog').value,
      bpm: +$('bpm').value || 72,
      selected: false,
    });
    renderKeeperList();
    $('keeperMsg').textContent =
      keepers.length >= 10 ? 'Gemerkt. Ältester Eintrag ist rausgefallen (max. 10).' : 'Gemerkt.';
  });
  renderKeeperList();
  $('briefs').onclick = () => {
    if (!requireVariants('Briefe')) return; // live draft only
    refreshBriefs();
    $('xmsg').textContent = 'Briefe aktualisiert.';
  };
  $('copyBrief').onclick = () => copyField('briefText', 'Simple Brief', SUNO_URL);
  $('copyIdea').onclick = () => copyField('ideaText', 'Songidee', MASTERMIND_URL);
  $('abc').oninput = draw;

  $('go').onclick = () => {
    const result = generate();
    if (result === false) return;
    $('msg').textContent = result === true ? 'Varianten erzeugt.' : result + ' — Varianten erzeugt.';
  };

  $('variant').onchange = () => {
    const i = +$('variant').value;
    if (Number.isFinite(i)) show(i);
  };

  ['prog', 'bpm'].forEach((id) =>
    ($(id).onchange = () => {
      if (!variants[current]) return;
      syncScore();
    }),
  );

  $('pat').onchange = $('regroove').onclick = () => {
    if (!requireVariants('Groove')) return;
    newGroove($('pat').value);
    syncScore();
  };

  $('remix').onclick = () => {
    if (!requireVariants('Neu würfeln')) return;
    const result = generate();
    if (result === false) return;
    $('msg').textContent = result === true ? 'Neu gewürfelt.' : result + ' — neu gewürfelt.';
  };

  $('all').onclick = () => {
    locks = new Map();
    ['style', 'mut', 'prog', 'pat', 'pool', 'bias', 'tricks', 'loops'].forEach((id) => {
      const el = $(id);
      if (!el?.options?.length) return;
      el.selectedIndex = Math.floor(Math.random() * el.options.length);
    });
    $('len').value = pick(['4', '8', '16', '32']);
    const loopOn = Math.random() < 0.5;
    $('loop').setAttribute('aria-pressed', loopOn ? 'true' : 'false');
    $('loop').title = loopOn ? 'Loop an' : 'Loop';
    $('dice').onclick();
    const result = generate();
    if (result === false) return;
    newGroove($('pat').value);
    syncScore();
    $('msg').textContent =
      result === true
        ? 'Alles neu gewürfelt — Varianten bereit.'
        : result + ' — alles neu gewürfelt.';
  };

  let lastRoll = '';
  $('dice').onclick = () => {
    const bars = +$('len').value || 8;
    const roll = rollProgression({
      poolId: $('pool').value,
      bars,
      avoid: lastRoll,
      bias: optionalSelectIds($('bias')),
    });
    const rolled = parse(roll.text);
    locks = pruneLocks(locks, rolled.length);
    const merged = mergeProgressionWithLocks(rolled, locks);
    lastRoll = merged.text;
    $('chords').value = merged.text;
    $('bpm').value = roll.bpm;
    clearDownstream(true);
    const kept = locks.size;
    $('msg').textContent =
      roll.label + (kept ? ` · ${kept} gesperrt` : '') + ' — jetzt Varianten erzeugen.';
  };

  clearDownstream();
  $('msg').textContent = '';
}

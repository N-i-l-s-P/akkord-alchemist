import ABCJS from 'abcjs';
import { MAX_BARS, clampChords, parse, pick, sym } from './theory.js';
import { build, chordPreviewABC, groove, newGroove, toABC } from './arrange.js';
import { ctx, getAudio, hint } from './audio.js';
import { buildSimpleBrief, buildSongIdeaSeed } from './brief.js';
import { encodeWav, save } from './export.js';
import { applyBarLocks, cloneBar, mergeProgressionWithLocks, pruneLocks } from './locks.js';
import { chordsFromMidi } from './midi.js';
import { BIAS_OPTIONS, poolOptions, rollProgression } from './presets.js';
import { TRICK_FAMILIES } from './tricks.js';
import { LEGAL, PAYPAL_DONATE_URL, SUITE_APPS } from './legal.js';

const $ = (id) => document.getElementById(id);
const SUNO_URL = 'https://suno.com/create';
const MASTERMIND_URL = 'https://suno-mastermind-v2.vercel.app/';

let original = [],
  variants = [],
  current = 0,
  locks = new Map(),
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
  el.value = '';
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

function stop() {
  playing = false;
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
    $('xmsg').textContent = 'Zuerst übernehmen, dann Briefe.';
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
  $('msg').textContent = `Zuerst übernehmen — dann ${action}.`;
  return false;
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
        ' — jetzt übernehmen.';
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
    if (!requireVariants('WAV-Export') || !view) return;
    withMsg('WAV wird berechnet …', async () => {
      stop();
      const buf = await getAudio(view, $('abc').value, $('prog').value);
      new ABCJS.TimingCallbacks(view, {});
      save(encodeWav(buf, +$('loops').value, view.getTotalTime() || buf.duration), 'wav', variants[current].name);
      return hint();
    });
  };
  $('midi').onclick = () => {
    if (!requireVariants('MIDI-Export') || !view) return;
    withMsg('', async () => {
      const r = ABCJS.synth.getMidiFile(view, { midiOutputType: 'binary', chordsOff: true });
      save(new Blob([Array.isArray(r) ? r[0] : r], { type: 'audio/midi' }), 'mid', variants[current].name);
    });
  };
  $('abcsave').onclick = () => {
    if (!requireVariants('ABC-Export')) return;
    save(new Blob([$('abc').value], { type: 'text/plain' }), 'abc', variants[current].name);
  };
  $('pdf').onclick = () => {
    if (!requireVariants('PDF')) return;
    print();
  };
  $('briefs').onclick = () => {
    if (!requireVariants('Briefe')) return;
    refreshBriefs();
    $('xmsg').textContent = 'Briefe aktualisiert.';
  };
  $('copyBrief').onclick = () => copyField('briefText', 'Simple Brief', SUNO_URL);
  $('copyIdea').onclick = () => copyField('ideaText', 'Songidee', MASTERMIND_URL);
  $('abc').oninput = draw;

  $('go').onclick = () => {
    const result = generate();
    if (result === false) return;
    $('msg').textContent = result === true ? 'Übernommen.' : result + ' — übernommen.';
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
      roll.label + (kept ? ` · ${kept} gesperrt` : '') + ' — jetzt übernehmen.';
  };

  clearDownstream();
  $('msg').textContent = '';
}

import { toABC } from './arrange.js';
import { tempoOf } from './tempo.js';
import { cloneBar } from './locks.js';

export const MAX_EMOTION_STEPS = 3;

export const EMOTIONS = [
  { id: 'melancholischer', label: 'Melancholischer' },
  { id: 'hoffnungsvoller', label: 'Hoffnungsvoller' },
  { id: 'vertraeumter', label: 'Verträumter' },
  { id: 'dramatischer', label: 'Dramatischer' },
  { id: 'grooviger', label: 'Grooviger' },
  { id: 'intimer', label: 'Intimer' },
  { id: 'epischer', label: 'Epischer' },
  { id: 'ueberraschender', label: 'Überraschender' },
];

// A feeling colours the whole progression on the first click, not one bar
// at a time. Each of the three steps is an intensity stage with its own
// palette; roots, locks, tempo and groove stay, only chord colours move.
// Targets are small arrays so neighbouring bars keep some variety instead
// of all landing on the same quality.
const MAJOR = ['', 'add9', 'maj7', 'maj9', 'sus2', 'sus4', 'maj7#11'];
const MINOR = ['m', 'm7', 'madd9', 'm9'];
const DOMINANT = ['7', '9', '13', '7b9', '7sus4', '7#11'];
const DARK_QUALITIES = ['dim', 'm7b5'];

function stage(...groups) {
  const table = {};
  for (const [qualities, targets] of groups) {
    for (const q of qualities) table[q] = targets;
  }
  return table;
}

const STAGES = {
  melancholischer: [
    stage([MAJOR, ['madd9', 'm7']], [MINOR, ['m9', 'madd9']], [DOMINANT, ['m7', 'm9']], [DARK_QUALITIES, ['m7b5', 'm7']]),
    stage([MAJOR, ['m9', 'm7']], [MINOR, ['m9', 'm7']], [DOMINANT, ['m9', 'm7']], [DARK_QUALITIES, ['m7b5', 'm9']]),
    stage([MAJOR, ['m7b5', 'm9']], [MINOR, ['m7b5', 'm9']], [DOMINANT, ['m7b5', 'm9']], [DARK_QUALITIES, ['m7b5', 'dim']]),
  ],
  hoffnungsvoller: [
    stage([MAJOR, ['add9', 'maj7']], [MINOR, ['add9', 'maj7']], [DOMINANT, ['9', 'add9']], [DARK_QUALITIES, ['m7', 'add9']]),
    stage([MAJOR, ['maj9', 'maj7#11']], [MINOR, ['maj9', 'maj7']], [DOMINANT, ['13', '9']], [DARK_QUALITIES, ['add9', 'maj7']]),
    stage([MAJOR, ['maj7#11', 'sus2']], [MINOR, ['maj7#11', 'maj9']], [DOMINANT, ['13', 'maj7#11']], [DARK_QUALITIES, ['maj7', 'sus2']]),
  ],
  vertraeumter: [
    stage([MAJOR, ['sus2', 'maj9']], [MINOR, ['m9', 'madd9']], [DOMINANT, ['7sus4', 'sus2']], [DARK_QUALITIES, ['sus2', 'm9']]),
    stage([MAJOR, ['maj7#11', 'sus2']], [MINOR, ['m9', 'madd9']], [DOMINANT, ['7sus4', 'maj7#11']], [DARK_QUALITIES, ['m9', 'sus2']]),
    stage([MAJOR, ['maj7#11', 'sus2']], [MINOR, ['madd9', 'm9']], [DOMINANT, ['sus2', '7sus4']], [DARK_QUALITIES, ['sus2', 'madd9']]),
  ],
  dramatischer: [
    stage([MAJOR, ['7', '7sus4']], [MINOR, ['m7', '7']], [DOMINANT, ['7b9', '7']], [DARK_QUALITIES, ['dim', '7b9']]),
    stage([MAJOR, ['7b9', '7']], [MINOR, ['7b9', 'm7']], [DOMINANT, ['7b9', '7#11']], [DARK_QUALITIES, ['dim', '7b9']]),
    stage([MAJOR, ['7b9', '7#11']], [MINOR, ['7b9', 'dim']], [DOMINANT, ['7#11', '7b9']], [DARK_QUALITIES, ['dim', '7b9']]),
  ],
  intimer: [
    stage([MAJOR, ['add9', 'maj7']], [MINOR, ['madd9', 'm7']], [DOMINANT, ['7sus4', 'add9']], [DARK_QUALITIES, ['m7', 'madd9']]),
    stage([MAJOR, ['add9', '']], [MINOR, ['madd9', 'm']], [DOMINANT, ['sus4', 'add9']], [DARK_QUALITIES, ['m', 'madd9']]),
    stage([MAJOR, ['', 'sus2']], [MINOR, ['m', 'sus2']], [DOMINANT, ['sus4', '']], [DARK_QUALITIES, ['m', 'sus2']]),
  ],
  epischer: [
    stage([MAJOR, ['maj7', 'maj9']], [MINOR, ['m7', 'm9']], [DOMINANT, ['9', '13']], [DARK_QUALITIES, ['m7', '9']]),
    stage([MAJOR, ['maj9', 'maj7#11']], [MINOR, ['m9', 'm7']], [DOMINANT, ['13', '9']], [DARK_QUALITIES, ['m9', '13']]),
    stage([MAJOR, ['maj7#11', 'maj9']], [MINOR, ['m9', 'madd9']], [DOMINANT, ['13', '7#11']], [DARK_QUALITIES, ['m9', '13']]),
  ],
  ueberraschender: [
    stage([MAJOR, ['maj7#11', '7sus4']], [MINOR, ['m7b5', '7b9']], [DOMINANT, ['7#11', '7b9']], [DARK_QUALITIES, ['m7b5', 'dim']]),
    stage([MAJOR, ['7#11', 'maj7#11']], [MINOR, ['7b9', 'm7b5']], [DOMINANT, ['7#11', '7b9']], [DARK_QUALITIES, ['dim', '7b9']]),
    stage([MAJOR, ['7#11', 'maj7#11']], [MINOR, ['m7b5', '7#11']], [DOMINANT, ['7b9', '7#11']], [DARK_QUALITIES, ['dim', 'm7b5']]),
  ],
};

// Grooviger means syncopation, not straight quarter-note hits: offbeat
// chord stabs, rests and bass anticipations, denser at every step.
const GROOVE_STAGES = [
  [
    { up: 'x.xx.x.-', alt: '.xx-x.x-', fill: 'x.x-0123', bass: 'R..R.R.A', dyn: '!mf!' },
    { up: '.xx-x.x-', alt: 'x.x-xx.-', fill: 'x--x.x-x', bass: 'R.R-.R.A', dyn: '!mf!' },
    { up: 'x.x-xx.-', alt: 'xx-x.x.-', fill: '.x-x3210', bass: 'R..R.F.A', dyn: '!f!' },
    { up: 'xx-x.x.-', alt: 'x.xx.x.-', fill: '0123x.x-', bass: '.R.R.R.A', dyn: '!f!' },
  ],
  [
    { up: 'x.xx.xx.', alt: '.xx.xx.x', fill: 'x.xx0123', bass: 'R.R.R.RA', dyn: '!f!' },
    { up: '.xx.xx.x', alt: 'xx.xx.x-', fill: '.xx.3210', bass: 'R..ROR.A', dyn: '!f!' },
    { up: 'xx.xx.x-', alt: 'x.x.xx.x', fill: 'xx.x0123', bass: '.R.R.RFA', dyn: '!f!' },
    { up: 'x.x.xx.x', alt: 'x.xx.xx.', fill: '0123x.xx', bass: 'R.OR.R.A', dyn: '!f!' },
  ],
  [
    { up: 'x.xx.xxx', alt: '.xxx.xx.', fill: 'x.xx0123', bass: 'R.ROR.RA', dyn: '!f!' },
    { up: '.xxx.xx.', alt: 'xx.xx.xx', fill: '.xx.3210', bass: 'R.OROR.A', dyn: '!f!' },
    { up: 'xx.xx.xx', alt: 'x.xxx.xx', fill: 'xx.x0123', bass: '.R.RORFA', dyn: '!f!' },
    { up: 'x.xxx.xx', alt: 'x.xx.xxx', fill: '0123x.xx', bass: 'R.ROROFA', dyn: '!f!' },
  ],
];
function barSignature(bar) {
  return (bar || []).map((chord) => `${chord.root}:${chord.q || ''}:${chord.bass ?? ''}`).join(' ');
}

export function changedBarIndexes(before, after) {
  const count = Math.max(before?.length || 0, after?.length || 0);
  const changed = [];
  for (let i = 0; i < count; i++) {
    if (barSignature(before?.[i]) !== barSignature(after?.[i])) changed.push(i);
  }
  return changed;
}

export function emotionChangedBars(take) {
  const baseline = take?.emotionTrail?.[0]?.bars;
  if (!baseline) return [];
  return changedBarIndexes(baseline, take.bars);
}

export function emotionLevel(take, id) {
  const level = Number(take?.emotions?.[id]);
  return Number.isInteger(level) ? Math.max(0, Math.min(MAX_EMOTION_STEPS, level)) : 0;
}

export function emotionsAtOriginal(take) {
  if ((take?.emotionTrail || []).length) return false;
  return EMOTIONS.every((item) => emotionLevel(take, item.id) === 0);
}

function cloneTake(take) {
  return {
    ...take,
    bars: (take.bars || []).map((bar) => cloneBar(bar)),
    groove: take.groove ? take.groove.map((sec) => ({ ...sec })) : null,
    locks: (take.locks || []).map(([i, bar]) => [i, cloneBar(bar)]),
    emotions: { ...(take.emotions || {}) },
    emotionSkip: { ...(take.emotionSkip || {}) },
    emotionTrail: (take.emotionTrail || []).map((entry) => ({
      id: entry.id,
      bars: entry.bars.map((bar) => cloneBar(bar)),
      groove: entry.groove ? entry.groove.map((sec) => ({ ...sec })) : null,
      movement: entry.movement,
      emotions: { ...(entry.emotions || {}) },
      emotionSkip: { ...(entry.emotionSkip || {}) },
    })),
    variants: take.variants?.map((variant) => ({
      ...variant,
      bars: (variant.bars || []).map((bar) => cloneBar(bar)),
    })),
    grooveSettings: take.grooveSettings ? { ...take.grooveSettings } : take.grooveSettings,
  };
}

function locked(take, index) {
  return (take.locks || []).some(([i]) => +i === index);
}

function recolor(take, table, skip = 0) {
  let changed = 0;
  take.bars.forEach((bar, index) => {
    if (locked(take, index)) return;
    const next = bar.map((chord, chordIndex) => {
      const targets = table[chord.q] || Object.values(table)[0];
      const q = targets[(index + chordIndex + skip) % targets.length];
      return q !== chord.q ? { ...chord, q } : chord;
    });
    if (next.some((chord, i) => chord.q !== bar[i].q)) {
      take.bars[index] = next;
      changed += 1;
    }
  });
  return changed;
}

function remember(take, id) {
  take.emotionTrail = [...(take.emotionTrail || []), {
    id,
    bars: take.bars.map((bar) => cloneBar(bar)),
    groove: take.groove ? take.groove.map((sec) => ({ ...sec })) : null,
    movement: take.movement,
    emotions: { ...(take.emotions || {}) },
    emotionSkip: { ...(take.emotionSkip || {}) },
  }];
}

function setGroove(take, patterns, movement) {
  const length = Math.max(4, take.groove?.length || 4);
  take.groove = Array.from({ length }, (_, i) => ({ ...patterns[i % patterns.length] }));
  take.movement = movement;
  take.grooveSettings = { ...(take.grooveSettings || {}), movement };
}

function paint(take) {
  const bpm = tempoOf(take);
  take.bpm = bpm;
  if (take.variants?.[take.current || 0]) {
    take.variants[take.current || 0] = {
      ...take.variants[take.current || 0],
      bars: take.bars.map((bar) => cloneBar(bar)),
    };
  }
  take.abc = toABC({ name: take.name, bars: take.bars }, take);
  return take;
}

function step(take, id, level) {
  const skip = Number(take.emotionSkip?.[id]) || 0;
  if (id === 'grooviger') {
    const patterns = GROOVE_STAGES[level - 1];
    setGroove(take, patterns.map((sec, i) => ({ ...patterns[(i + skip) % patterns.length] })), 'lebhaft');
    return;
  }
  recolor(take, STAGES[id][level - 1], skip);
}

export function applyEmotion(take, id) {
  const level = emotionLevel(take, id);
  if (!EMOTIONS.some((item) => item.id === id) || level >= MAX_EMOTION_STEPS) {
    return { take, changed: false, level };
  }
  const next = cloneTake(take);
  const target = level + 1;
  remember(next, id);
  step(next, id, target);
  next.emotions[id] = target;
  paint(next);
  const chordsChanged = JSON.stringify(next.bars) !== JSON.stringify(take.bars);
  const grooveChanged = JSON.stringify(next.groove) !== JSON.stringify(take.groove);
  const changed = id === 'grooviger' ? grooveChanged : chordsChanged;
  if (!changed) return { take, changed: false, level };
  return { take: next, changed: true, level: target };
}

function cloneTrail(trail) {
  return (trail || []).map((entry) => ({
    ...entry,
    bars: entry.bars.map((bar) => cloneBar(bar)),
    groove: entry.groove ? entry.groove.map((sec) => ({ ...sec })) : null,
    emotions: { ...(entry.emotions || {}) },
    emotionSkip: { ...(entry.emotionSkip || {}) },
  }));
}

function restoreTrailEntry(take, entry, id) {
  const next = cloneTake(take);
  next.bars = entry.bars.map((bar) => cloneBar(bar));
  next.groove = entry.groove ? entry.groove.map((sec) => ({ ...sec })) : next.groove;
  next.movement = entry.movement ?? next.movement;
  next.emotions = { ...entry.emotions };
  next.emotionSkip = { ...entry.emotionSkip, [id]: (Number(entry.emotionSkip?.[id]) || 0) + 1 };
  return next;
}

export function undoEmotion(take, id) {
  const trail = take.emotionTrail || [];
  const index = trail.map((entry) => entry.id).lastIndexOf(id);
  if (index < 0) return { take, changed: false, level: emotionLevel(take, id) };
  const next = restoreTrailEntry(take, trail[index], id);
  next.emotionTrail = cloneTrail(trail.slice(0, index));
  paint(next);
  if (index === trail.length - 1) {
    return { take: next, changed: true, level: emotionLevel(next, id) };
  }
  let rebuilt = next;
  for (const entry of trail.slice(index + 1)) {
    const applied = applyEmotion(rebuilt, entry.id);
    rebuilt = applied.changed ? applied.take : rebuilt;
  }
  rebuilt.emotionSkip = { ...rebuilt.emotionSkip, [id]: next.emotionSkip[id] };
  return { take: rebuilt, changed: true, level: emotionLevel(rebuilt, id) };
}

// The current chord keeps sounding. The prepared take enters at its end.
export function nextSwitchAt(seconds, bpm, bars) {
  const spans = [];
  for (const bar of bars || []) {
    if ((bar?.length || 1) > 1) spans.push(2, 2);
    else spans.push(4);
  }
  const loop = spans.reduce((sum, span) => sum + span, 0) || 4;
  const beats = Math.max(0, seconds) * bpm / 60;
  const pos = beats % loop;
  let acc = 0;
  for (const span of spans.length ? spans : [4]) {
    acc += span;
    if (pos < acc - 1e-9) return (beats - pos + acc) * 60 / bpm;
  }
  return (beats - pos + loop) * 60 / bpm;
}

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

const DARK = { '': 'm', add9: 'madd9', sus2: 'm7', maj7: 'm7', maj9: 'm9', '7': 'm7', '7sus4': 'm7', m: 'm9', m7: 'm9', madd9: 'm9', sus4: 'm', m9: 'm7' };
const BRIGHT = { '': 'add9', add9: 'sus2', sus2: '', m: '', m7: 'add9', m9: 'maj9', madd9: 'add9', '7': '', '7sus4': 'sus2', sus4: '', dim: 'm', m7b5: 'm7', maj7: 'add9', maj9: 'add9', '7b9': '7' };
const DREAM = { '': 'sus2', add9: 'sus2', sus2: 'add9', maj7: 'maj9', maj9: 'sus2', m: 'madd9', m7: 'm9', m9: 'madd9', madd9: 'm9', '7': '7sus4', '7sus4': 'sus2', sus4: 'sus2' };
const DRAMA = { '': '7', add9: '7', maj7: '7', maj9: '7', m: 'm7', m7: '7b9', m9: '7b9', madd9: '7b9', sus2: '7sus4', sus4: '7sus4', '7': '7b9', '7sus4': '7b9', '7b9': '7' };
const SURPRISE = { '': 'maj7#11', add9: 'maj7#11', sus2: '7sus4', maj7: '7#11', maj9: 'maj7#11', m: 'm7b5', m7: '7b9', m9: '7#11', madd9: 'm7b5', '7': '7#11', '7sus4': '7#11', sus4: '7#11', '7b9': '7#11' };
const INTIMATE = { '': 'add9', add9: '', sus2: '', maj7: 'add9', maj9: 'maj7', m: 'madd9', m7: 'm', m9: 'm7', madd9: 'm', '7': '7sus4', '7sus4': 'sus4', sus4: 'sus2', '7b9': 'm7' };
const EPIC = { '': 'maj7', add9: 'maj9', sus2: 'add9', maj7: 'maj9', maj9: 'maj7#11', m: 'm7', m7: 'm9', m9: 'm7', madd9: 'm9', '7': '9', '9': '13', '7sus4': '9', sus4: '7sus4', '7b9': '7' };
const COLORS = {
  melancholischer: DARK,
  hoffnungsvoller: BRIGHT,
  vertraeumter: DREAM,
  dramatischer: DRAMA,
  intimer: INTIMATE,
  epischer: EPIC,
  ueberraschender: SURPRISE,
};

const DENSE = [
  { up: 'x-x-x-x-', alt: 'x--x-x-x', fill: 'x-x-xx-x', bass: 'R-R-R-R-', dyn: '!mf!' },
  { up: 'x--x-x-x', alt: 'x-x--x-x', fill: 'x-x-x--x', bass: 'R-R-F-R-', dyn: '!f!' },
  { up: 'x-x--x-x', alt: 'x--xx-x-', fill: 'xx-x-x-x', bass: 'R-F-R-A-', dyn: '!mf!' },
  { up: 'xx-x-x-x', alt: 'x-x-x-xx', fill: 'x-xx-x-x', bass: 'R-R-R-F-', dyn: '!f!' },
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

function recolor(take, table, count, skip = 0) {
  const open = take.bars.map((_, index) => index).filter((index) => !locked(take, index));
  if (!open.length) return 0;
  let changed = 0;
  for (let n = 0; n < open.length && changed < count; n++) {
    const index = open[(skip + n) % open.length];
    const bar = take.bars[index];
    const next = bar.map((chord) => {
      const q = table[chord.q] || Object.values(table)[0];
      return q && q !== chord.q ? { ...chord, q } : chord;
    });
    if (next.some((chord, i) => chord.q !== bar[i].q)) {
      take.bars[index] = next;
      changed += 1;
    }
  }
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
    const shift = skip + level;
    setGroove(take, DENSE.map((sec, i) => ({ ...DENSE[(i + shift) % DENSE.length], dyn: level === 1 ? '!mf!' : '!f!' })), level === 1 ? 'mittel' : 'lebhaft');
    return;
  }
  recolor(take, COLORS[id], level === 1 ? 1 : 2, skip + level - 1);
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

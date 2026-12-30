import { clampChords, parse, parseBars, withSpelling } from './theory.js';
import { toABC } from './arrange.js';
import { applyBarLocks } from './locks.js';

// The chord grid follows the hear switch: Original shows the start, otherwise the edit.
export function heardGrid(hearSource, origin, edit) {
  if (hearSource === 'origin' && origin?.bars?.length) return origin;
  return edit;
}

// The playbar reflows under the pointer after adoption. Touch browsers can
// report both taps as single clicks when the target changes.
export function repeatsEditTap(first, next) {
  return first.detail > 0 && next.detail > 0 && next.timeStamp - first.timeStamp < 500 &&
    Math.hypot(next.clientX - first.clientX, next.clientY - first.clientY) < 12;
}

// Never chain snapshots: a stored idea has one independent origin, not an undo tree.
export function createReturnPoints() {
  let origin = null;
  let previous = null;
  const attach = (item) => item && { ...item, origin: structuredClone(origin) };
  function begin(item, outgoing = null) {
    if (outgoing) previous = structuredClone(attach(outgoing));
    origin = structuredClone(item.origin || item);
    delete origin.origin;
  }
  return {
    begin,
    attach,
    start: () => structuredClone(origin),
    previous: () => structuredClone(previous),
    hasPrevious: () => !!previous,
    reset() {
      origin = null;
      previous = null;
    },
    restore(originItem, previousItem) {
      origin = originItem ? structuredClone(originItem) : null;
      if (origin) delete origin.origin;
      previous = previousItem ? structuredClone(previousItem) : null;
    },
    restoreStart(current) {
      if (!origin) return null;
      previous = structuredClone(attach(current));
      return structuredClone(origin);
    },
    swap(current) {
      if (!previous) return null;
      const next = previous;
      begin(next, current);
      delete next.origin;
      return next;
    },
  };
}

const piano = Array.from({ length: 4 }, () => ({
  up: 'x-------', alt: 'x-------', fill: 'x-------', bass: 'R-------', dyn: '!mf!',
}));

export function draftPreview(text, bpm, locks = new Map()) {
  return withSpelling(text, () => {
    const allBars = parseBars(text);
    const { chords: bars, truncated } = clampChords(allBars);
    const [take] = applyBarLocks([{ name: 'Vorhören', bars }], locks);
    return { abc: toABC(take, { groove: piano, bpm, program: '0' }), truncated };
  });
}

export function exportContext(targets) {
  if (!targets.length) return { label: 'Keine Auswahl', brief: null };
  if (targets.length > 1) {
    return { label: `ZIP (${targets.length}) · ${targets.map(t => t.name).join(' · ')}`, brief: null };
  }
  const [brief] = targets;
  const source = brief.id === 'live' ? 'Aktuell' : 'Meine Ideen';
  return { label: `${source} · ${brief.name} · ${brief.bpm} BPM`, brief };
}

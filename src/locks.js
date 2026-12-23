import { clampBar, sym } from './theory.js';

/** Deep-copy a bar (chord array) so later edits do not mutate the lock. */
export function cloneBar(bar) {
  return clampBar(bar);
}

/** Drop lock entries at or beyond `length`. */
export function pruneLocks(locks, length) {
  const next = new Map();
  for (const [i, bar] of locks) {
    if (i < length) next.set(i, cloneBar(bar));
  }
  return next;
}

/**
 * Overwrite locked bar indices in every variant.
 * @param {Array<{ bars: Array }>} variants
 * @param {Map<number, Array>|Record<string, Array>} locks
 */
export function applyBarLocks(variants, locks) {
  const entries =
    locks instanceof Map ? [...locks.entries()] : Object.entries(locks).map(([k, v]) => [+k, v]);
  return variants.map((v) => {
    const bars = v.bars.map((bar, i) => cloneBar(bar));
    for (const [i, locked] of entries) {
      if (i >= 0 && i < bars.length) bars[i] = cloneBar(locked);
    }
    return { ...v, bars };
  });
}

/**
 * Merge rolled one-chord-per-bar progression with locks.
 * Multi-chord locks contribute only their first chord to the field text
 * (parser has no bar grouping); full bars stay in the lock map for applyBarLocks.
 */
/**
 * Replace one unlocked bar of a single variant. Other variants and bars stay.
 */
export function replaceUnlockedBar(variants, variantIndex, barIndex, freshBar, locks) {
  const map = locks instanceof Map ? locks : new Map(Object.entries(locks || {}).map(([k, v]) => [+k, v]));
  if (map.has(barIndex)) return variants;
  const target = variants?.[variantIndex];
  if (!target?.bars?.[barIndex] || !freshBar?.length) return variants;
  return variants.map((v, i) => {
    if (i !== variantIndex) return v;
    const bars = v.bars.map((bar, j) => (j === barIndex ? cloneBar(freshBar) : cloneBar(bar)));
    return { ...v, bars };
  });
}

export function mergeProgressionWithLocks(rolled, locks) {
  const map = locks instanceof Map ? locks : new Map(Object.entries(locks).map(([k, v]) => [+k, v]));
  const chords = rolled.map((c, i) => {
    if (!map.has(i)) return { ...c };
    const bar = map.get(i);
    return bar?.length ? { ...bar[0] } : { ...c };
  });
  const text = chords.map(sym).join(', ');
  return { chords, text };
}

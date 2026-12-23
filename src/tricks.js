import { chord, clampBar, mod, names } from './theory.js';

/** Weirdness 0…4 → chance a spice pass fires. */
const SPICE_PROB = [0, 0.12, 0.28, 0.5, 0.72];

export const TRICK_IDS = [
  'borrowedIv',
  'pedal',
  'modalMix',
  'backdoor',
  'tritone',
  'inversion',
  'lineCliche',
];

/** UI chips — empty selection = all tricks allowed. */
export const TRICK_FAMILIES = [
  { id: 'leih', label: 'Weiche Wechsel', tricks: ['borrowedIv', 'modalMix', 'lineCliche'] },
  { id: 'zug', label: 'Mehr Sog', tricks: ['backdoor', 'tritone'] },
  { id: 'bass', label: 'Lebendiger Bass', tricks: ['pedal', 'inversion'] },
];

export function tricksForFamilies(familyIds = []) {
  if (!familyIds?.length) return [...TRICK_IDS];
  const want = new Set(familyIds);
  const out = [];
  for (const fam of TRICK_FAMILIES) {
    if (!want.has(fam.id)) continue;
    for (const t of fam.tricks) {
      if (!out.includes(t)) out.push(t);
    }
  }
  return out.length ? out : [...TRICK_IDS];
}

function cloneBar(bar) {
  return bar.map((c) => ({ ...c }));
}

function appendChord(bar, next) {
  if (bar.length >= 2) bar[bar.length - 1] = next;
  else bar.push(next);
}

/**
 * Apply one named harmonic trick to a bar (chord array).
 * @param {string} id
 * @param {object[]} bar
 * @param {number} tonic pitch class
 * @param {() => number} [rng]
 * @param {number} [nextRoot] target root for tritone (default tonic)
 */
export function applyTrick(id, bar, tonic, rng = Math.random, nextRoot = tonic) {
  const out = cloneBar(bar);
  const head = out[0];
  if (!head) return out;
  const t = mod(tonic);

  switch (id) {
    case 'borrowedIv': {
      const iv = mod(t + 5);
      const target =
        out.find((c) => c.root === iv && (c.q === '' || c.q === 'maj7' || c.q === 'add9')) || head;
      const i = out.indexOf(target);
      out[i] = chord(target.root, 'm', target.bass, names[target.root]);
      return out;
    }
    case 'pedal': {
      out[0] = { ...head, bass: t };
      return out;
    }
    case 'modalMix': {
      const off = [8, 10, 3][Math.floor(rng() * 3)] || 8;
      const r = mod(t + off);
      appendChord(out, chord(r, '', null, names[r]));
      return clampBar(out);
    }
    case 'backdoor': {
      const r = mod(t + 10);
      appendChord(out, chord(r, '7', null, names[r]));
      return clampBar(out);
    }
    case 'tritone': {
      const r = mod((nextRoot ?? t) + 1);
      appendChord(out, chord(r, '7', null, names[r]));
      return clampBar(out);
    }
    case 'inversion': {
      const step = rng() < 0.5 ? 4 : 7;
      out[0] = { ...head, bass: mod(head.root + step) };
      return out;
    }
    case 'lineCliche': {
      const root = head.root;
      const nm = head.name;
      if (head.q === 'm' || head.q === 'm7') {
        return [chord(root, 'm', null, nm), chord(root, 'm7', null, nm)];
      }
      return [chord(root, 'maj7', null, nm), chord(root, '7', null, nm)];
    }
    default:
      return out;
  }
}

/**
 * Light post-pass: with weirdness-scaled probability, rewrite 1–2 bars via tricks.
 * @param {object[][]} bars
 * @param {number} weirdness
 * @param {number} tonic
 * @param {() => number} [rng]
 * @param {string[]} [allowedTricks] subset of TRICK_IDS (default: all)
 */
export function spiceBars(bars, weirdness, tonic, rng = Math.random, allowedTricks = TRICK_IDS) {
  const w = Math.max(0, Math.min(4, +weirdness || 0));
  if (w < 1 || !bars.length) return bars.map(cloneBar);
  const pool = allowedTricks?.length ? allowedTricks : TRICK_IDS;
  const out = bars.map(cloneBar);
  const passes = w >= 3 ? 2 : 1;
  for (let p = 0; p < passes; p++) {
    if (rng() >= SPICE_PROB[w]) continue;
    const i = Math.floor(rng() * out.length);
    const trick = pool[Math.floor(rng() * pool.length)] || pool[0];
    const next = out[(i + 1) % out.length][0]?.root ?? tonic;
    out[i] = applyTrick(trick, out[i], tonic, rng, next);
  }
  return out.map((bar) => clampBar(bar));
}

import { FLAT, SHARP, chord, mod, pcOf, sym } from './theory.js';

/** Twelve pitch names for the root picker (mixed accidental convention). */
export const ROOT_OPTIONS = [
  { id: 'C', label: 'C' },
  { id: 'Db', label: 'Db' },
  { id: 'D', label: 'D' },
  { id: 'Eb', label: 'Eb' },
  { id: 'E', label: 'E' },
  { id: 'F', label: 'F' },
  { id: 'F#', label: 'F#' },
  { id: 'G', label: 'G' },
  { id: 'Ab', label: 'Ab' },
  { id: 'A', label: 'A' },
  { id: 'Bb', label: 'Bb' },
  { id: 'B', label: 'B' },
];

export const QUALITY_OPTIONS = [
  { id: 'triad', label: 'Triaden' },
  { id: 'seventh', label: 'Septimen' },
];

/**
 * Diatonic degree recipes: semitone from tonic + quality keys matching theory.Q.
 * @type {Record<string, { label: string, degrees: { interval: number, triad: string, seventh: string }[] }>}
 */
export const SCALES = {
  major: {
    label: 'Dur (Ionisch)',
    degrees: [
      { interval: 0, triad: '', seventh: 'maj7' },
      { interval: 2, triad: 'm', seventh: 'm7' },
      { interval: 4, triad: 'm', seventh: 'm7' },
      { interval: 5, triad: '', seventh: 'maj7' },
      { interval: 7, triad: '', seventh: '7' },
      { interval: 9, triad: 'm', seventh: 'm7' },
      { interval: 11, triad: 'dim', seventh: 'm7b5' },
    ],
  },
  minor: {
    label: 'Moll (Äolisch)',
    degrees: [
      { interval: 0, triad: 'm', seventh: 'm7' },
      { interval: 2, triad: 'dim', seventh: 'm7b5' },
      { interval: 3, triad: '', seventh: 'maj7' },
      { interval: 5, triad: 'm', seventh: 'm7' },
      { interval: 7, triad: 'm', seventh: 'm7' },
      { interval: 8, triad: '', seventh: 'maj7' },
      { interval: 10, triad: '', seventh: '7' },
    ],
  },
  dorian: {
    label: 'Dorisch',
    degrees: [
      { interval: 0, triad: 'm', seventh: 'm7' },
      { interval: 2, triad: 'm', seventh: 'm7' },
      { interval: 3, triad: '', seventh: 'maj7' },
      { interval: 5, triad: '', seventh: '7' },
      { interval: 7, triad: 'm', seventh: 'm7' },
      { interval: 9, triad: 'dim', seventh: 'm7b5' },
      { interval: 10, triad: '', seventh: 'maj7' },
    ],
  },
  mixolydian: {
    label: 'Mixolydisch',
    degrees: [
      { interval: 0, triad: '', seventh: '7' },
      { interval: 2, triad: 'm', seventh: 'm7' },
      { interval: 4, triad: 'dim', seventh: 'm7b5' },
      { interval: 5, triad: '', seventh: 'maj7' },
      { interval: 7, triad: 'm', seventh: 'm7' },
      { interval: 9, triad: 'm', seventh: 'm7' },
      { interval: 10, triad: '', seventh: 'maj7' },
    ],
  },
  lydian: {
    label: 'Lydisch',
    degrees: [
      { interval: 0, triad: '', seventh: 'maj7' },
      { interval: 2, triad: '', seventh: '7' },
      { interval: 4, triad: 'm', seventh: 'm7' },
      { interval: 6, triad: 'dim', seventh: 'm7b5' },
      { interval: 7, triad: '', seventh: 'maj7' },
      { interval: 9, triad: 'm', seventh: 'm7' },
      { interval: 11, triad: 'm', seventh: 'm7' },
    ],
  },
  phrygian: {
    label: 'Phrygisch',
    degrees: [
      { interval: 0, triad: 'm', seventh: 'm7' },
      { interval: 1, triad: '', seventh: 'maj7' },
      { interval: 3, triad: '', seventh: '7' },
      { interval: 5, triad: 'm', seventh: 'm7' },
      { interval: 7, triad: 'dim', seventh: 'm7b5' },
      { interval: 8, triad: '', seventh: 'maj7' },
      { interval: 10, triad: 'm', seventh: 'm7' },
    ],
  },
};

function nameSetForRoot(rootId) {
  return rootId.includes('#') ? SHARP : FLAT;
}

/**
 * Build a diatonic chord grid for root + scale + quality.
 * @returns {{ symbol: string, chord: object, degree: number }[]}
 */
export function buildPalette({ rootId, scaleId, quality = 'triad' } = {}) {
  if (!ROOT_OPTIONS.some((r) => r.id === rootId)) {
    throw Error('Unbekannter Basiston (root): ' + rootId);
  }
  const scale = SCALES[scaleId];
  if (!scale) throw Error('Unbekannte Skala (scale): ' + scaleId);
  const qKey = quality === 'seventh' ? 'seventh' : 'triad';
  const set = nameSetForRoot(rootId);
  const tonic = pcOf(rootId);

  return scale.degrees.map((deg, i) => {
    const q = deg[qKey];
    const root = mod(tonic + deg.interval);
    const name = set[root];
    const c = chord(root, q, null, name);
    return { symbol: sym(c), chord: c, degree: i + 1 };
  });
}

export function appendDraft(draft, symbol) {
  if (!symbol) return [...draft];
  return [...draft, symbol];
}

export function draftToFieldText(draft) {
  return (draft || []).filter(Boolean).join(', ');
}

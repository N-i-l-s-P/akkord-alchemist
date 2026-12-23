import { FLAT, SHARP, mod, pick, pickPhrases } from './theory.js';

/** Degree phrases: space-separated tokens like `0 7 9m 5` (semitone offset + optional m). */
export const POOLS = {
  pop: {
    label: 'Pop',
    family: 'Dur',
    bpm: [100, 108, 116, 120],
    phrases: [
      '0 7 9m 5',
      '0 9m 5 7',
      '0 5 7 5',
      '0 5 9m 7',
      '0 2m 5 7',
      '0 7 5 0',
      '0 9m 7 5',
      '0 4m 5 7',
      '0 5 0 7',
      '0 7 9m 0',
      '0 9m 2m 7',
      '0 10 5 0',
      '5 10 0 0',
      '5 5m 0 7',
      '9m 5 7 0',
      '5 7 4m 9m',
    ],
  },
  ballade: {
    label: 'Ballade',
    family: 'Moll',
    bpm: [66, 72, 76, 84],
    phrases: [
      '0m 8 3 10',
      '0m 5m 8 7',
      '0m 10 8 7',
      '0m 3 10 5m',
      '0m 8 5m 7',
      '0m 10 8 10',
      '0m 3 8 7',
      '0m 5m 7m 0m',
      '0m 8 10 7',
      '0m 3 5m 7',
      '0 9m 5 7',
      '0 5 9m 7',
      '5 5m 0 7',
      '0m 8 3 10',
      '0 5 0 7',
      '0m 0 5m 7',
    ],
  },
  blues: {
    label: 'Blues',
    family: 'Dur',
    bpm: [84, 92, 100, 112],
    phrases: [
      '0 0 0 0',
      '5 5 0 0',
      '7 5 0 7',
      '0 5 0 7',
      '0 0 5 5',
      '0 7 5 0',
      '0 5 7 5',
      '0 0 7 5',
      '5 0 7 0',
      '0 5 5 0',
      '0 0 5 5',
      '0 5 7 0',
    ],
  },
  andalusisch: {
    label: 'Andalusisch',
    family: 'Moll',
    bpm: [88, 96, 104, 112],
    phrases: [
      '0m 10 8 7',
      '0m 10 8 10',
      '0m 8 7 0m',
      '0m 10 7 0m',
      '0m 8 10 7',
      '0m 3 10 7',
      '0m 10 3 7',
      '0m 8 3 7',
      '0m 5m 10 7',
      '0m 10 8 5m',
      '0m 10 8 7',
      '0m 8 10 0m',
    ],
  },
  jazz: {
    label: 'Jazz / II–V',
    family: 'Dur',
    bpm: [92, 108, 120, 132],
    phrases: [
      '2m 7 0 0',
      '2m 7 0 9m',
      '2m 7 9m 0',
      '0 2m 5 7',
      '9m 2m 7 0',
      '2m 5 0 7',
      '7 0 2m 5',
      '0 7 2m 5',
      '2m 7 5 0',
      '9m 7 0 2m',
      '0 4m 2m 7',
      '2m 7 0 5',
      '5 10 0 0',
      '2m 1 0 0',
      '5 10 0 9m',
      '0 9m 2m 7',
    ],
  },
  neo: {
    label: 'Neo-Soul',
    family: 'Dur',
    bpm: [76, 84, 92, 100],
    phrases: [
      '0 9m 2m 7',
      '0 5 9m 7',
      '0 4m 5 7',
      '0 9m 5 2m',
      '0 7 9m 5',
      '2m 5 0 9m',
      '0 10 5 9m',
      '0 5 7 9m',
      '9m 5 0 7',
      '0 2m 9m 7',
      '0 9m 7 2m',
      '5 9m 0 7',
      '0m 5 10 3',
      '5 10 0 0',
      '0 9m 2m 7',
      '5 5m 0 9m',
    ],
  },
  film: {
    label: 'Film-Moll',
    family: 'Moll',
    bpm: [68, 76, 84, 96],
    phrases: [
      '0m 8 3 10',
      '0m 5m 8 7',
      '0m 10 8 7',
      '0m 3 10 5m',
      '0m 8 5m 10',
      '0m 10 3 8',
      '0m 5m 10 7',
      '0m 8 10 3',
      '0m 3 8 10',
      '0m 10 5m 8',
      '0m 8 7 3',
      '0m 5m 3 7',
      '0m 8 3 10',
      '8 10 0m 0m',
      '0m 8 0m 10',
      '0 8 10 0',
    ],
  },
  folk: {
    label: 'Folk',
    family: 'Dur',
    bpm: [80, 88, 96, 104],
    phrases: [
      '0 5 7 0',
      '0 7 5 0',
      '0 5 0 7',
      '0 9m 5 0',
      '0 7 9m 5',
      '0 5 9m 0',
      '0 2m 5 0',
      '0 7 0 5',
      '0 5 7 5',
      '0 9m 7 0',
      '0 5 0 7',
      '5 5m 0 0',
    ],
  },
  latin: {
    label: 'Latin',
    family: 'Dur',
    bpm: [96, 104, 112, 118],
    phrases: [
      '0 5 7 5',
      '0 7 9m 5',
      '2m 5 0 7',
      '0 5 2m 7',
      '0 9m 5 7',
      '0 7 5 9m',
      '5 0 7 0',
      '0 2m 7 5',
      '0 5 9m 2m',
      '7 5 0 9m',
      '0 5 7 5',
      '2m 5 0 7',
    ],
  },
  gospel: {
    label: 'Gospel',
    family: 'Dur',
    bpm: [72, 80, 88, 96],
    phrases: [
      '0 5 0 7',
      '0 4m 5 7',
      '0 9m 5 7',
      '0 5 7 0',
      '0 7 5 4m',
      '0 5 9m 0',
      '0 2m 5 7',
      '0 7 9m 5',
      '5 0 4m 7',
      '0 9m 2m 5',
      '5 5m 0 7',
      '0 0 5 5m',
      '0 5 5m 0',
      '0 5 0 7',
    ],
  },
  modal: {
    label: 'Modal',
    family: 'Modal',
    bpm: [84, 92, 100, 108],
    phrases: [
      '0m 5 0m 5',
      '0 2 7 0',
      '0m 1 0m 10',
      '0 10 8 10',
      '0m 5 10 3',
      '0 3 5 0',
      '0 2 0 10',
      '0m 3 2m 1',
      '0 5 2 0',
      '0m 10 5 0m',
      '0 7 2 0',
      '0m 5 3 0m',
      '0 5 0 7',
      '0 2 0 7',
      '0 8 10 0',
    ],
  },
  rock: {
    label: 'Rock',
    family: 'Dur',
    bpm: [108, 116, 124, 132],
    phrases: [
      '0 5 7 0',
      '0 7 5 0',
      '0 5 0 7',
      '0 10 5 0',
      '0 7 10 5',
      '0 5 7 5',
      '0m 5 7 0m',
      '0 7 0 5',
      '0 5 10 7',
      '0 10 7 0',
      '0 8 10 0',
      '5 10 0 0',
      '0m 3 10 5',
      '0 10 5 7',
    ],
  },
};

const SHARP_TONICS = {
  Dur: [7, 2, 9, 4, 11],
  Moll: [4, 11, 6, 1, 8],
  Modal: [2, 7, 9, 4],
};

/** Soft bias chips for “Folge würfeln” — empty selection = no preference. */
export const BIAS_OPTIONS = [
  { id: 'classic', label: 'Eingängig' },
  { id: 'color', label: 'Weich überraschend' },
  { id: 'lift', label: 'Filmisch / groß' },
  { id: 'jazz', label: 'Smooth / jazzig' },
];

/** Phrase → bias tags (untagged phrases stay available at lower weight). */
export const PHRASE_TAGS = {
  '0 7 9m 5': ['classic'],
  '0 9m 5 7': ['classic'],
  '0 5 7 5': ['classic'],
  '0 5 9m 7': ['classic'],
  '0 5 0 7': ['classic'],
  '0 7 5 0': ['classic'],
  '0 5 7 0': ['classic'],
  '9m 5 7 0': ['classic'],
  '5 7 4m 9m': ['classic', 'color'],
  '5 10 0 0': ['color'],
  '5 5m 0 7': ['color'],
  '5 5m 0 0': ['color'],
  '5 5m 0 9m': ['color'],
  '0 0 5 5m': ['color'],
  '0 5 5m 0': ['color'],
  '0 10 5 0': ['color'],
  '5 10 0 9m': ['color'],
  '0m 8 3 10': ['lift'],
  '0m 8 0m 10': ['lift'],
  '8 10 0m 0m': ['lift'],
  '0 8 10 0': ['lift'],
  '0m 8 10 0m': ['lift'],
  '0m 10 8 7': ['lift'],
  '0m 3 10 5': ['lift'],
  '0m 5 10 3': ['lift', 'jazz'],
  '2m 7 0 0': ['jazz'],
  '2m 7 0 9m': ['jazz'],
  '2m 7 9m 0': ['jazz'],
  '0 9m 2m 7': ['jazz', 'classic'],
  '9m 2m 7 0': ['jazz'],
  '2m 1 0 0': ['jazz', 'color'],
  '2m 5 0 7': ['jazz'],
  '0 2m 5 7': ['jazz', 'classic'],
};

/**
 * Weight phrases toward selected bias tags (3× tagged + full pool).
 * Empty bias → original list.
 */
export function phrasesForBias(phrases, biasIds = []) {
  if (!biasIds?.length) return phrases;
  const want = new Set(biasIds);
  const tagged = phrases.filter((p) => (PHRASE_TAGS[p] || []).some((t) => want.has(t)));
  if (!tagged.length) return phrases;
  return [...tagged, ...tagged, ...tagged, ...phrases];
}

export function poolOptions() {
  return [{ id: 'all', label: 'Zufall' }, ...Object.entries(POOLS).map(([id, p]) => ({ id, label: p.label }))];
}

export function resolvePool(poolId) {
  if (poolId && poolId !== 'all' && POOLS[poolId]) return { id: poolId, ...POOLS[poolId] };
  const id = pick(Object.keys(POOLS));
  return { id, ...POOLS[id] };
}

export function phraseCountForBars(bars) {
  return Math.max(1, Math.round(Number(bars) / 4) || 1);
}

/** Build absolute chord symbols from degree tokens and a tonic pitch class. */
export function materializeDegrees(degrees, tonicPc, sharp) {
  const set = sharp ? SHARP : FLAT;
  const t = mod(tonicPc);
  return degrees
    .join(' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((d) => set[mod(t + parseInt(d, 10))] + (d.endsWith('m') ? 'm' : ''))
    .join(', ');
}

/**
 * Roll a progression from a pool (or all pools).
 * @returns {{ text: string, label: string, bpm: number, poolId: string }}
 */
export function rollProgression({ poolId = 'all', bars = 8, avoid = '', bias = [], tonicPc, bpm: fixedBpm } = {}) {
  let text = '',
    label = '',
    bpm = 96,
    id = poolId;
  const pinnedTonic = Number.isFinite(+tonicPc) ? mod(+tonicPc) : null;
  const pinnedBpm = Number.isFinite(+fixedBpm) ? Math.max(40, Math.min(200, Math.round(+fixedBpm))) : null;
  let guard = 0;
  do {
    const pool = resolvePool(poolId);
    id = pool.id;
    const t = pinnedTonic == null ? Math.floor(Math.random() * 12) : pinnedTonic;
    const family = pool.family;
    const sharp = (SHARP_TONICS[family] || SHARP_TONICS.Dur).includes(t);
    const degrees = pickPhrases(phrasesForBias(pool.phrases, bias), phraseCountForBars(bars));
    text = materializeDegrees(degrees, t, sharp);
    const set = sharp ? SHARP : FLAT;
    label = `${set[t]} · ${pool.label}`;
    bpm = pinnedBpm == null ? pick(pool.bpm) : pinnedBpm;
    guard += 1;
  } while (text === avoid && guard < 12);
  return { text, label, bpm, poolId: id };
}

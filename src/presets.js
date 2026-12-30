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

/** Bekannte Folgen, vereinfacht auf einen Akkord pro Takt. */
export const KNOWN_PRESETS = [
  { name: 'Pachelbel Kanon', by: 'Johann Pachelbel', group: 'Klassik', keyId: 'd-dur', bpm: 72, chords: ['D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A'] },
  { name: 'Air', by: 'Johann Sebastian Bach', group: 'Klassik', keyId: 'd-dur', bpm: 60, chords: ['D', 'F#m', 'Bm', 'F#m', 'G', 'D', 'Em', 'A'] },
  { name: 'Für Elise', by: 'Ludwig van Beethoven', group: 'Klassik', keyId: 'a-moll', bpm: 72, chords: ['Am', 'E', 'Am', 'E', 'C', 'G', 'Am', 'E'] },
  { name: 'Ode an die Freude', by: 'Ludwig van Beethoven', group: 'Klassik', keyId: 'd-dur', bpm: 96, chords: ['D', 'A', 'D', 'G', 'D', 'A', 'D', 'A'] },
  { name: 'Andalusische Kadenz', by: 'Flamenco', group: 'Klassik', keyId: 'a-moll', bpm: 84, chords: ['Am', 'G', 'F', 'E', 'Am', 'G', 'F', 'E'] },
  { name: 'Let It Be', by: 'The Beatles', group: 'Pop & Rock', keyId: 'c-dur', bpm: 72, chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C'] },
  { name: 'Hallelujah', by: 'Leonard Cohen', group: 'Pop & Rock', keyId: 'c-dur', bpm: 72, chords: ['C', 'Am', 'C', 'Am', 'F', 'G', 'C', 'G'] },
  { name: 'Stand by Me', by: 'Ben E. King', group: 'Pop & Rock', keyId: 'c-dur', bpm: 104, chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G'] },
  { name: 'With or Without You', by: 'U2', group: 'Pop & Rock', keyId: 'd-dur', bpm: 110, chords: ['D', 'A', 'Bm', 'G', 'D', 'A', 'Bm', 'G'] },
  { name: 'House of the Rising Sun', by: 'The Animals', group: 'Pop & Rock', keyId: 'a-moll', bpm: 84, chords: ['Am', 'C', 'D', 'F', 'Am', 'C', 'E', 'E'] },
  { name: 'Country Roads', by: 'John Denver', group: 'Pop & Rock', keyId: 'g-dur', bpm: 82, chords: ['G', 'Em', 'D', 'C', 'G', 'Em', 'D', 'C'] },
  { name: 'Über den Wolken', by: 'Reinhard Mey', group: 'Pop & Rock', keyId: 'g-dur', bpm: 100, chords: ['G', 'D', 'C', 'G', 'G', 'D', 'C', 'D'] },
  { name: 'Greensleeves', by: 'Traditionell', group: 'Klassik', keyId: 'a-moll', bpm: 84, chords: ['Am', 'C', 'G', 'Em', 'Am', 'E', 'Am', 'E'] },
  { name: 'Scarborough Fair', by: 'Traditionell', group: 'Klassik', keyId: 'd-moll', bpm: 72, chords: ['Dm', 'Dm', 'C', 'Dm', 'F', 'C', 'Dm', 'Dm'] },
  { name: 'Imagine', by: 'John Lennon', group: 'Pop & Rock', keyId: 'c-dur', bpm: 76, chords: ['C', 'Cmaj7', 'F', 'F', 'C', 'Cmaj7', 'F', 'F'] },
  { name: 'No Woman, No Cry', by: 'Bob Marley', group: 'Pop & Rock', keyId: 'c-dur', bpm: 80, chords: ['C', 'G', 'Am', 'F', 'C', 'F', 'C', 'G'] },
  { name: 'Someone Like You', by: 'Adele', group: 'Pop & Rock', keyId: 'g-dur', bpm: 68, chords: ['G', 'D', 'Em', 'C', 'G', 'D', 'Em', 'C'] },
  { name: 'Perfect', by: 'Ed Sheeran', group: 'Pop & Rock', keyId: 'g-dur', bpm: 64, chords: ['G', 'Em', 'C', 'D', 'G', 'Em', 'C', 'D'] },
  { name: 'Viva la Vida', by: 'Coldplay', group: 'Pop & Rock', keyId: 'c-dur', bpm: 138, chords: ['C', 'D', 'G', 'Em', 'C', 'D', 'G', 'Em'] },
  { name: 'Sultans of Swing', by: 'Dire Straits', group: 'Pop & Rock', keyId: 'd-moll', bpm: 148, chords: ['Dm', 'C', 'Bb', 'A', 'Dm', 'C', 'Bb', 'A'] },
  { name: '12-Takt-Blues', by: 'Blues-Schema', group: 'Pop & Rock', keyId: 'a-moll', bpm: 96, chords: ['A', 'D', 'A', 'A', 'D', 'D', 'A', 'A', 'E', 'D', 'A', 'E'] },
  { name: 'What a Wonderful World', by: 'Louis Armstrong', group: 'Pop & Rock', keyId: 'c-dur', bpm: 72, chords: ['C', 'Em', 'F', 'Em', 'Dm', 'C', 'E', 'Am'] },
  { name: 'Auld Lang Syne', by: 'Traditionell', group: 'Silvester', keyId: 'g-dur', bpm: 84, chords: ['G', 'Em', 'Am', 'D', 'G', 'C', 'D', 'G'] },
  { name: 'Happy New Year', by: 'ABBA', group: 'Silvester', keyId: 'g-dur', bpm: 72, chords: ['G', 'B7', 'Em', 'C', 'E7', 'Am', 'D', 'G'] },
];

import { chord, FLAT, mod, SHARP, sym, withSpelling } from './theory.js';
import { build, toABC } from './arrange.js';
import { loopCost, similarOpening } from './quality.js';

// Each eight-bar arc also works as a four-bar loop. Offsets are semitones
// from the tonic; chord colors depend on the role of that degree in this world.
export const WORLDS = [
  {
    id: 'mitternacht', label: 'Mitternacht', feel: 'Ruhig & melancholisch',
    mode: 'minor', keys: [9, 2, 4, 7, 0, 11], tempos: [66, 70, 72, 76],
    style: 'ambient', mut: 1, fuelle: 1, treue: 0, wechsel: 0,
    program: '4', bassProgram: '43', lage: 'kompakt',
    grooveSettings: { movement: 'ruhig', character: 'ballade', spielweise: 'gemischt', bass: 'schlicht' },
    phrases: [
      [0, 8, 3, 10, 0, 8, 5, 7],
      [0, 10, 8, 7, 0, 3, 8, 10],
      [0, 5, 10, 3, 8, 5, 0, 7],
      [0, 3, 5, 8, 0, 3, 10, 7],
    ],
    colors: {
      0: ['m9', 'm7', 'madd9'], 3: ['maj7', 'add9'], 5: ['m7', 'm9'],
      7: ['7sus4', '7'], 8: ['maj7', 'maj9'], 10: ['add9', 'sus2'],
    },
    // Paired upper and bass rhythms leave space for one another.
    patterns: [
      { up: 'x-------', alt: 'x---0-2-', fill: 'x-----2-', bass: 'R-------', dyn: '!p!' },
      { up: 'x-----1-', alt: 'x---x---', fill: 'x---2-1-', bass: 'R-----R-', dyn: '!mp!' },
      { up: 'x---2---', alt: 'x-------', fill: 'x--.0-1-', bass: 'R---F---', dyn: '!mp!' },
      { up: 'x-----x-', alt: 'x-------', fill: 'x---0---', bass: 'R-----R-', dyn: '!p!' },
      { up: 'x---x---', alt: 'x-----1-', fill: 'x-----2-', bass: 'R---R---', dyn: '!mp!' },
      { up: 'x--.---1', alt: 'x-------', fill: 'x---2-1-', bass: 'R-------', dyn: '!p!' },
    ],
  },
  {
    id: 'aufbruch', label: 'Aufbruch', feel: 'Hell & treibend',
    mode: 'major', keys: [0, 2, 4, 5, 7, 9], tempos: [108, 112, 116, 120],
    style: 'folk', mut: 1, fuelle: 0, treue: 0, wechsel: 1,
    program: '24', bassProgram: '33', lage: 'weit',
    grooveSettings: { movement: 'lebhaft', character: 'soul', spielweise: 'anschlaege', bass: 'pulsierend' },
    phrases: [
      [0, 7, 9, 5, 0, 7, 5, 7],
      [0, 5, 2, 7, 0, 4, 5, 7],
      [0, 9, 5, 7, 0, 9, 2, 5],
      [0, 4, 5, 2, 0, 4, 9, 7],
    ],
    colors: {
      0: ['', 'add9'], 2: ['m', 'm7'], 4: ['m', 'm7'],
      5: ['', 'add9', 'sus2'], 7: ['', 'sus4'], 9: ['m', 'm7'],
    },
    patterns: [
      { up: 'x--x--x-', alt: 'x--x.x-x', fill: 'x-x--x-x', bass: 'R-R-R---', dyn: '!mf!' },
      { up: 'x-x--x-x', alt: 'x---x-x-', fill: 'x--x-x-x', bass: 'R-R-R-F-', dyn: '!f!' },
      { up: 'x---x-x-', alt: 'x-x-x--x', fill: 'x--x--x.', bass: 'R-R-F-R-', dyn: '!mf!' },
      { up: 'x-x-x--x', alt: 'x--x--x-', fill: 'x---x-x-', bass: 'R-R-R---', dyn: '!mf!' },
      { up: 'x--x-x-x', alt: 'x-x--x--', fill: 'x--x--x-', bass: 'R-R-F-R-', dyn: '!f!' },
      { up: 'x-x---x-', alt: 'x--x--x-', fill: 'x-x--x-x', bass: 'R-R-R-F-', dyn: '!mf!' },
    ],
  },
  {
    id: 'neonregen', label: 'Neonregen', feel: 'Lässig & groovig',
    mode: 'minor', keys: [2, 5, 7, 9, 0, 4], tempos: [88, 92, 96, 98],
    style: 'neo', mut: 2, fuelle: 2, treue: 1, wechsel: 1,
    program: '4', bassProgram: '33', lage: 'kompakt',
    grooveSettings: { movement: 'mittel', character: 'funk', spielweise: 'gemischt', bass: 'synkopiert' },
    phrases: [
      [0, 5, 10, 3, 0, 5, 2, 7],
      [0, 3, 8, 7, 0, 10, 8, 7],
      [0, 10, 3, 5, 0, 3, 2, 7],
      [0, 8, 5, 10, 0, 8, 2, 7],
    ],
    colors: {
      0: ['m9', 'm7'], 2: ['m7b5'], 3: ['maj9', 'maj7'], 5: ['m9', 'm7'],
      7: ['7b9', '7'], 8: ['maj7', 'maj9'], 10: ['9', '7sus4'],
    },
    patterns: [
      { up: 'x.x-.x.-', alt: 'x--.x.x.', fill: 'x..x.x2-', bass: 'R--R--F-', dyn: '!mf!' },
      { up: 'x--.x.x-', alt: 'x.x-.x.-', fill: 'x.x-.21.', bass: 'R..R.R.-', dyn: '!mp!' },
      { up: 'x..x.x-.', alt: 'x.x--.x.', fill: 'x--x.x.x', bass: 'R-.R--R.', dyn: '!mf!' },
      { up: 'x.x---x.', alt: 'x--.x.x-', fill: 'x.x-.x.-', bass: 'R--R--F-', dyn: '!mf!' },
      { up: 'x--x.x.-', alt: 'x.x-.x.-', fill: 'x..x.x2-', bass: 'R..R.R.-', dyn: '!mp!' },
      { up: 'x.x-.x-.', alt: 'x--.x.x.', fill: 'x.x--.x.', bass: 'R-.R--R.', dyn: '!mf!' },
    ],
  },
  {
    id: 'fernweh', label: 'Fernweh', feel: 'Weit & schwebend',
    mode: 'major', keys: [5, 7, 9, 10, 0, 2], tempos: [62, 66, 68, 72],
    style: 'ambient', mut: 1, fuelle: 1, treue: 0, wechsel: 0,
    program: '4', bassProgram: '43', lage: 'luftig',
    grooveSettings: { movement: 'ruhig', character: 'ballade', spielweise: 'gemischt', bass: 'schlicht' },
    phrases: [
      [0, 5, 9, 7, 0, 4, 5, 7],
      [0, 9, 5, 4, 0, 5, 2, 7],
      [0, 4, 5, 9, 0, 7, 5, 4],
      [0, 2, 5, 7, 0, 9, 4, 5],
    ],
    colors: {
      0: ['add9', 'maj7', 'sus2'], 2: ['m7', 'm9'], 4: ['m7', 'madd9'],
      5: ['maj7', 'add9'], 7: ['sus4', '7sus4'], 9: ['m7', 'm9'],
    },
    patterns: [
      { up: 'x-------', alt: 'x-----0-', fill: 'x---.---', bass: 'R-------', dyn: '!p!' },
      { up: 'x------1', alt: 'x-------', fill: 'x-----2-', bass: 'R-----R-', dyn: '!p!' },
      { up: 'x---.---', alt: 'x-------', fill: 'x------0', bass: 'R-------', dyn: '!mp!' },
      { up: 'x-----2-', alt: 'x---.---', fill: 'x-------', bass: 'R-----F-', dyn: '!p!' },
      { up: 'x--.----', alt: 'x-------', fill: 'x-----1-', bass: 'R-------', dyn: '!p!' },
      { up: 'x-----.-', alt: 'x-----0-', fill: 'x---2---', bass: 'R---R---', dyn: '!mp!' },
    ],
  },
  {
    id: 'herzschmerz', label: 'Herzschmerz', feel: 'Intim & verletzlich',
    mode: 'minor', keys: [9, 4, 11, 2, 6, 1], tempos: [60, 64, 66, 70],
    style: 'ambient', mut: 1, fuelle: 0, treue: 0, wechsel: 0,
    program: '0', bassProgram: '43', lage: 'kompakt',
    grooveSettings: { movement: 'ruhig', character: 'ballade', spielweise: 'gebrochen', bass: 'schlicht' },
    phrases: [
      [0, 8, 5, 7, 0, 3, 8, 7],
      [0, 5, 3, 8, 0, 8, 5, 7],
      [0, 3, 8, 5, 0, 5, 10, 7],
      [0, 10, 8, 3, 0, 8, 5, 3],
    ],
    colors: {
      0: ['m9', 'm7', 'madd9'], 3: ['maj7', 'add9'], 5: ['m7', 'm9'],
      7: ['7sus4', 'sus4'], 8: ['maj7', 'maj9'], 10: ['add9', 'sus2'],
    },
    patterns: [
      { up: 'x---1---', alt: 'x-----2-', fill: 'x-1-----', bass: 'R-------', dyn: '!p!' },
      { up: 'x-----2-', alt: 'x---1---', fill: 'x---2-1-', bass: 'R-----R-', dyn: '!p!' },
      { up: 'x-1-----', alt: 'x---2---', fill: 'x------2', bass: 'R-------', dyn: '!mp!' },
      { up: 'x---2-1-', alt: 'x-1-----', fill: 'x---1---', bass: 'R---R---', dyn: '!p!' },
      { up: 'x------2', alt: 'x---1---', fill: 'x-----2-', bass: 'R-------', dyn: '!p!' },
      { up: 'x---0---', alt: 'x-----1-', fill: 'x-2-----', bass: 'R-----F-', dyn: '!mp!' },
    ],
  },
  {
    id: 'kinomoment', label: 'Kinomoment', feel: 'Groß & dramatisch',
    mode: 'minor', keys: [2, 7, 0, 5, 10, 3], tempos: [76, 80, 84, 88],
    style: 'film', mut: 2, fuelle: 2, treue: 0, wechsel: 1,
    program: '4', bassProgram: '33', lage: 'weit',
    grooveSettings: { movement: 'mittel', character: 'filmisch', spielweise: 'anschlaege', bass: 'pulsierend' },
    phrases: [
      [0, 8, 3, 7, 0, 10, 8, 7],
      [0, 5, 8, 10, 0, 3, 5, 7],
      [0, 10, 5, 7, 0, 8, 3, 10],
      [0, 3, 10, 8, 0, 5, 7, 8],
    ],
    colors: {
      0: ['m9', 'm7'], 3: ['maj7', 'add9'], 5: ['m7', 'm9'],
      7: ['7sus4', '7'], 8: ['maj7', 'maj9'], 10: ['add9', 'sus2'],
    },
    patterns: [
      { up: 'x---x---', alt: 'x-x---x-', fill: 'x---x-x-', bass: 'R---R---', dyn: '!mf!' },
      { up: 'x-x---x-', alt: 'x---x---', fill: 'x--x--x-', bass: 'R-R-R---', dyn: '!f!' },
      { up: 'x---x-x-', alt: 'x-x-x---', fill: 'x---x---', bass: 'R---R-F-', dyn: '!mf!' },
      { up: 'x--x--x-', alt: 'x---x-x-', fill: 'x-x---x-', bass: 'R-R---R-', dyn: '!f!' },
      { up: 'x-x-x---', alt: 'x---x---', fill: 'x--x--x-', bass: 'R-R-R-R-', dyn: '!mf!' },
      { up: 'x---x--x', alt: 'x-x---x-', fill: 'x---x-x-', bass: 'R---R---', dyn: '!f!' },
    ],
  },
];

// Newest take first: remember the last key and opening figure of each world.
export function rememberWorlds(takes = []) {
  const lastByWorld = {};
  for (const take of takes) {
    const id = take?.variants?.[0]?.worldId;
    const tonic = take?.original?.[0]?.root;
    const up = take?.groove?.[0]?.up;
    if (!id || lastByWorld[id] || take.origin || tonic == null || !up) continue;
    lastByWorld[id] = { tonic, up };
  }
  return lastByWorld;
}

function withoutLast(list, keep) {
  const next = list.filter(keep);
  return next.length ? next : list;
}

export function rollWorld(id, { previousId, previous = [], bpm, tonicPc, nameFor, random = Math.random, lastByWorld } = {}) {
  const pick = list => list[Math.floor(random() * list.length)];
  const world = WORLDS.find(w => w.id === id) || pick(WORLDS.filter(w => w.id !== previousId));
  const { id: worldId, label, feel, mode, keys, tempos, phrases, colors, patterns, ...profile } = world;
  const name = nameFor?.(world) ?? label;
  const last = lastByWorld?.[worldId];
  const fresh = phrases.filter(phrase => !similarOpening(phrase.map(root => ({ root })), previous));
  const phrase = pick(fresh.length ? fresh : phrases).slice(0, pick([4, 8]));
  const tonic = tonicPc ?? pick(withoutLast(keys, key => key !== last?.tonic));
  const sharpKeys = mode === 'minor' ? [4, 11, 6, 1, 8] : [7, 2, 9, 4, 11, 6];
  const names = sharpKeys.includes(tonic) ? SHARP : FLAT;
  // Keep the chosen key and phrase. Only compete alternative voicings/colors,
  // so smooth progressions don't crowd out the more adventurous ones.
  const candidates = Array.from({ length: 5 }, () => {
    const chords = phrase.map(step => {
      const root = mod(tonic + step);
      return chord(root, pick(colors[step]), null, names[root]);
    });
    return { chords, cost: loopCost(chords, profile.lage, profile.program) };
  });
  const best = candidates.reduce((a, b) => a.cost <= b.cost ? a : b);
  const figures = withoutLast(patterns, pattern => pattern.up !== last?.up);
  const first = pick(figures);
  const answer = pick(patterns.filter(p => p !== first));
  const take = {
    ...profile,
    name, current: 0, loop: true,
    movement: profile.grooveSettings.movement,
    original: best.chords,
    chordsText: best.chords.map(sym).join(', '),
    bpm: bpm == null ? pick(tempos) : Math.max(40, Math.min(200, Math.round(bpm))),
    groove: [first, answer, first, answer].map(part => ({ ...part })),
  };
  return withSpelling(take.chordsText, () => {
    const variants = build(take.original, take.style, take.mut, take);
    // Play the selected harmonies verbatim. The random remixes are opt-in.
    variants[0] = { ...variants[0], name, text: feel, worldId };
    return { ...take, variants, bars: variants[0].bars, abc: toABC(variants[0], take) };
  });
}

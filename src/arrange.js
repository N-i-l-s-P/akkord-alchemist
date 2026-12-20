import { L, PC, Q, STEP, chord, mod, names, pick, sym } from './theory.js';
import { spiceBars, tricksForFamilies } from './tricks.js';

const STYLE = {
  pop: [['add9', '', 'sus2'], ['m7', 'm'], ['7', '7sus4']],
  jazz: [['maj7', 'maj9'], ['m7', 'm9'], ['7b9', '13', '9']],
  neo: [['maj9', 'maj7'], ['m9', 'm7'], ['13', '9', '7sus4']],
  film: [['maj7#11', 'add9', 'sus2'], ['madd9', 'm9'], ['7sus4', 'sus4']],
  folk: [['', 'sus2', 'add9'], ['m', 'madd9'], ['7', 'sus4']],
  blues: [['7', '9', ''], ['m7', 'm'], ['7', '9', '7sus4']],
  rock: [['', 'sus2', 'add9'], ['m', ''], ['7', 'sus4']],
  ambient: [['add9', 'sus2', 'maj7'], ['madd9', 'm9', 'm7'], ['7sus4', 'sus4', '9']],
  latin: [['maj7', '', 'add9'], ['m7', 'm9'], ['9', '7', '7sus4']],
};

/** Weirdness 0…4 → change probability for Farbe/Spannung moves. */
const WEIRD_PROB = [0.08, 0.22, 0.4, 0.62, 0.9];

export function build(src, style, mut, opts = {}) {
  const key = STYLE[style] ? style : 'pop';
  const [maj, min, dom] = STYLE[key],
    tonic = src[0].root,
    n = src.length;
  const w = Math.max(0, Math.min(4, +mut || 0));
  const allowedTricks = tricksForFamilies(opts.trickFamilies || []);
  const rel = (c) => mod(c.root - tonic),
    next = (i) => src[(i + 1) % n],
    prob = WEIRD_PROB[w];
  const color = (c) =>
    c.q === '' ? { ...c, q: pick(rel(c) === 7 ? dom : maj) } : c.q === 'm' ? { ...c, q: pick(min) } : { ...c };
  const vary = (moves) => {
    const sure = Math.floor(Math.random() * n);
    return src.map((c, i) => (i === sure || Math.random() < prob ? pick(moves)(c, i, color(c)) : [color(c)]));
  };
  const A = vary([
    (c, i, x) => [x, chord(next(i).root + 10, '9')],
    (c, i, x) => [x, chord(c.root, c.q === 'm' ? '9' : 'm7')],
    (c, i, x) => [chord(c.root, 'sus4', null, c.name), x],
    (c, i, x) => [x, c.q === 'm' ? chord(c.root + 3, pick(maj)) : chord(c.root + 9, pick(min))],
  ]);
  const B = vary([
    (c, i, x) => [x, chord(next(i).root + 7, pick(dom))],
    (c, i, x) => [x, chord(next(i).root + 1, pick(['7', '7#11']))],
    (c, i, x) => [x, chord(next(i).root + 11, 'dim')],
    (c, i, x) => {
      const d = chord(next(i).root + 7, '7');
      d.bass = mod(d.root + 4);
      return [x, d];
    },
  ]);
  const C = src.map((c) => [color(c)]);
  if (w <= 1) C[n - 1] = [chord(tonic, pick(['maj7', 'add9', 'sus2']))];
  else {
    const shift = pick(w >= 4 ? [1, 4, 6, 8, 11] : w >= 3 ? [2, 3, 4, 8, 9] : [3, 4, 8, 9]);
    const from = Math.max(1, Math.floor(n * pick([0.25, 0.5, 0.6]))),
      to = w >= 4 ? n : Math.min(n, from + Math.max(1, Math.floor(n / 3)));
    for (let i = from; i < to; i++) {
      const r = mod(src[i].root + shift);
      C[i] = [color({ ...src[i], root: r, bass: null, name: names[r] })];
    }
    if (from < n) C[from - 1] = [C[from - 1][0], chord(C[from][0].root + 7, pick(['7', '7sus4']))];
  }
  // ChordForge-inspired tricks scale with Weirdness; Original stays plain.
  const As = spiceBars(A, w, tonic, Math.random, allowedTricks);
  const Bs = spiceBars(B, Math.min(4, w + 1), tonic, Math.random, allowedTricks);
  const Cs = spiceBars(C, w, tonic, Math.random, allowedTricks);
  return [
    { name: 'Original', text: 'Unverändert.', bars: src.map((c) => [{ ...c }]) },
    {
      name: 'Mehr Farbe',
      text: 'Gleiche Richtung, mehr Schattierung.',
      bars: As,
    },
    {
      name: 'Mehr Spannung',
      text: 'Zwischenakkorde für mehr Zug.',
      bars: Bs,
    },
    {
      name: 'Abenteuer',
      text: w <= 1 ? 'Neuer Schluss.' : 'Neue Klangwelt.',
      bars: Cs,
    },
  ];
}

// Voicing: choose each upper note close to the previous chord
export function voice(c, center) {
  let iv = Q[c.q];
  if (iv.length > 3) iv = iv.filter((i) => i !== 0 && !(iv.length > 4 && i === 7));
  return iv
    .map((i) => {
      const pc = mod(c.root + i);
      let m = pc + 48;
      while (m < center - 6) m += 12;
      return { midi: m, letter: (L.indexOf(c.name[0]) + STEP[i]) % 7 };
    })
    .sort((a, b) => a.midi - b.midi);
}

export function note(p, state) {
  let alt = mod(p.midi - PC[p.letter]);
  if (alt > 6) alt -= 12;
  const oct = Math.floor((p.midi - alt) / 12) - 1,
    key = p.letter + ':' + oct;
  let s = '';
  if ((state[key] || 0) !== alt) {
    s = { '-2': '__', '-1': '_', 0: '=', 1: '^', 2: '^^' }[alt];
    state[key] = alt;
  }
  let l = L[p.letter];
  if (oct >= 5) l = l.toLowerCase() + "'".repeat(oct - 5);
  else l += ','.repeat(4 - oct);
  return s + l;
}

/** One-bar ABC of held chord(s) only — no groove patterns. */
export function chordPreviewABC(bar, opts = {}) {
  const bpm = opts.bpm ?? 72;
  const prog = opts.program ?? '0';
  let center = 65;
  const us = {},
    ls = {};
  const n = Math.max(1, bar.length);
  const slice = n === 1 ? 8 : n === 2 ? 4 : Math.max(1, Math.floor(8 / n));
  let up = '',
    low = '',
    used = 0;
  bar.forEach((c, i) => {
    const d = i === n - 1 ? 8 - used : slice;
    used += d;
    const notes = voice(c, center);
    center = Math.round(Math.min(68, Math.max(62, notes.reduce((a, x) => a + x.midi, 0) / notes.length)));
    up += '"' + sym(c) + '"[' + notes.map((x) => note(x, us)).join('') + ']' + d;
    const bpc = c.bass == null ? c.root : c.bass;
    low += note({ midi: 36 + bpc, letter: L.indexOf(names[bpc][0]) }, ls) + d;
  });
  return `X:1\nT:Chord\nM:4/4\nL:1/8\nQ:1/4=${bpm}\n%%MIDI gchordoff\n%%score {1 | 2}\nV:1 clef=treble\nV:2 clef=bass\nK:C\nV:1\n%%MIDI program ${prog}\n${up} |]\nV:2\n%%MIDI program ${prog}\n${low} |]\n`;
}

// 8 slots per bar. x = chord, 0-3 = single chord tone, - = hold, . = rest
// Bass: R root, F fifth, O octave, A approach note to the next bar
export const GROOVES = {
  ruhig: {
    up: [
      'x---x---',
      'x-----x-',
      'x---.x--',
      '.x----x-',
      'x--.---x',
      'x-.----x',
      '--x-----',
      'x-----.-',
      'x--x----',
      '.x--x---',
      'x---x-.x',
      '..x---x-',
      'x-.-x---',
      'x----x.-',
      '.x-----x',
      'x--.--x-',
      '-x---x--',
      '0-2-1---',
      '3---1-2-',
    ],
    bass: [
      'R---R---',
      'R-----R-',
      'R---.--.',
      '.R--.R--',
      'R--R----',
      'R-----A-',
      'R---F---',
      'R--.R---',
      '.R---R--',
      'R-----F-',
      'R-R-----',
      'R---O-A-',
    ],
  },
  mittel: {
    up: [
      'x--x--x-',
      '.x--x-x-',
      'x--x.x--',
      'x.x--x.-',
      '..x-x--x',
      'x---x.x-',
      '.x-x--x.',
      'x--.x--x',
      '.x.x--x-',
      'x-x-x---',
      'x-.x-x..',
      'x--012x-',
      '.x-.x-x.',
      'x-x--x-x',
      '..x-x-x-',
      'x--x-.x-',
      '.x--x.x-',
      'x.x-x--x',
      '.x-x.x-.',
    ],
    bass: [
      'R--.R--.',
      'R.R-R.R-',
      'R---R-F-',
      'R--R--F-',
      '.R--F.-A',
      'R-R---F-',
      'R..R--F-',
      'R---F-A-',
      'R--RF---',
      'R-F-O-F-',
      'R..R..F-',
      'R--F--A-',
    ],
  },
  lebhaft: {
    up: [
      '.x.x.x.x',
      'x.xx.x.x',
      'xx.x.xx.',
      '.x.xx.x.',
      'x.x.xx.x',
      'x-x.x-x.',
      '.xx.x.xx',
      'x.xx.x-x',
      'x.x.x.xx',
      'xx.xx.x.',
      'x.x01.23',
      '01230123',
      'x0x1x2x3',
      '.x.x.xx.',
      'x.xx.xx.',
      'xx.x.x.x',
      '.xx.xx.x',
      '0.x.2.x.',
      'x.x-x.x.',
      '02130213',
    ],
    bass: [
      'R.R.F.FA',
      'RORORORO',
      'R--R.FOA',
      'R.FR.OF.',
      'R.R.R.R.',
      'R.F.R.FA',
      'R.R-F.R.',
      '.R.R.F.A',
      'R-R.F-R.',
      'R.FR.OFA',
      'R.R.F.R.',
      'R.F.O.FA',
    ],
  },
};
export const FILLS = [
  'x-x-0123',
  '0123x---',
  'x--x3210',
  'x---..01',
  '3.2.1.0.',
  'x.x.0123',
  '..x-3210',
  'x--x.x-x',
  '0.1.2.3.',
  'x-0123x-',
  '.x.x3210',
  '3-2-1-0-',
];
export const ARCS = [
  ['ruhig', 'mittel', 'lebhaft', 'mittel'],
  ['mittel', 'mittel', 'lebhaft', 'ruhig'],
  ['ruhig', 'ruhig', 'mittel', 'lebhaft'],
  ['lebhaft', 'mittel', 'ruhig', 'lebhaft'],
];

export let groove;

export function newGroove(fixed) {
  const arc = pick(ARCS);
  groove = arc.map((a) => {
    const level = fixed === 'mix' ? a : fixed,
      g = GROOVES[level];
    return {
      up: pick(g.up),
      alt: pick(g.up),
      bass: pick(g.bass),
      fill: pick(FILLS),
      dyn: { ruhig: '!p!', mittel: '!mf!', lebhaft: '!f!' }[level],
    };
  });
  return groove;
}

export function line(pattern, chordAt, make) {
  let out = '';
  for (let i = 0, n; i < 8; i += n) {
    const c = chordAt(i);
    let t = pattern[i];
    for (n = 1; i + n < 8 && pattern[i + n] === '-' && chordAt(i + n) === c; n++);
    const lens = n === 5 ? [4, 1] : n === 7 ? [6, 1] : [n];
    out += make(c, t, i, lens) + ((i + n) % 4 === 0 ? ' ' : '');
  }
  return out;
}

export function toABC(v, opts = {}) {
  const g = opts.groove || groove;
  const prog = opts.program ?? '0';
  const bpm = opts.bpm ?? 72;
  let center = 65;
  const up = [],
    low = [];
  v.bars.forEach((bar, i) => {
    const sec = g[Math.floor(i / 4) % 4],
      pos = i % 4;
    const pu = pos === 3 ? sec.fill : pos === 1 ? sec.alt : sec.up;
    const chordAt = (k) => bar[bar.length > 1 && k >= 4 ? 1 : 0];
    const voiced = new Map(
      bar.map((c) => {
        const notes = voice(c, center);
        center = Math.round(Math.min(68, Math.max(62, notes.reduce((a, x) => a + x.midi, 0) / notes.length)));
        return [c, notes];
      }),
    );
    const us = {},
      ls = {},
      tie = (one, lens) => lens.map((l) => one() + l).join('-');
    up.push(
      (pos === 0 ? sec.dyn : '') +
        line(pu, chordAt, (c, t, k, lens) => {
          const first = k === 0 || c !== chordAt(k - 1),
            notes = voiced.get(c),
            mark = first ? '"' + sym(c) + '"' : '';
          if (t === '-') t = 'x';
          if (t === '.') return mark + 'z' + lens.join('z');
          if (t === 'x') return mark + tie(() => '[' + notes.map((x) => note(x, us)).join('') + ']', lens);
          const d = +t,
            x = d < notes.length ? notes[d] : { midi: notes[d - notes.length].midi + 12, letter: notes[d - notes.length].letter };
          return mark + tie(() => note(x, us), lens);
        }),
    );
    low.push(
      line(sec.bass, chordAt, (c, t, k, lens) => {
        if (t === '.') return 'z' + lens.join('z');
        const bpc = c.bass == null ? c.root : c.bass,
          step = mod(bpc - c.root);
        const letter =
          step === 0
            ? L.indexOf(c.name[0])
            : STEP[step] != null
              ? (L.indexOf(c.name[0]) + STEP[step]) % 7
              : L.indexOf(names[bpc][0]);
        let p = { midi: 36 + bpc, letter };
        if (t === 'O') p = { midi: p.midi + 12, letter };
        if (t === 'F' && step === 0) p = { midi: p.midi + (c.q === 'dim' || c.q === 'm7b5' ? 6 : 7), letter: (letter + 4) % 7 };
        const nb = v.bars[(i + 1) % v.bars.length][0],
          target = nb.bass == null ? nb.root : nb.bass;
        if (t === 'A' && target !== bpc) p = { midi: 36 + target - 1, letter: (L.indexOf(names[target][0]) + 6) % 7 };
        return tie(() => note(p, ls), lens);
      }),
    );
  });
  let s = `X:1\nT:${v.name}\nM:4/4\nL:1/8\nQ:1/4=${bpm}\n%%MIDI gchordoff\n%%score {1 | 2}\nV:1 clef=treble\nV:2 clef=bass\nK:C\n`;
  for (let i = 0; i < up.length; i += 4) {
    const end = i + 4 >= up.length ? ' |]' : ' |';
    s += `V:1\n%%MIDI program ${prog}\n${up.slice(i, i + 4).join('| ')}${end}\nV:2\n%%MIDI program ${prog}\n${low.slice(i, i + 4).join('| ')}${end}\n`;
  }
  return s;
}

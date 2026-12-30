import { L, PC, Q, STEP, chord, clampBar, mod, names, pick, sym } from './theory.js';
import { spiceBars, tricksForFamilies } from './tricks.js';
import { groove } from './groove.js';

export { ARCS, FILLS, GROOVES, groove, newGroove, restoreGroove } from './groove.js';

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
const CHANGE_PROB = [
  [0.02, 0.08, 0.14, 0.22, 0.32],
  WEIRD_PROB,
  [0.28, 0.48, 0.68, 0.84, 0.96],
];
const THIN = { maj: ['', '', 'sus2'], min: ['m', 'm', 'madd9'], dom: ['', '7', 'sus4'] };
const RICH = { maj: ['maj7', 'maj9', 'add9'], min: ['m7', 'm9', 'm7'], dom: ['9', '13', '7b9'] };

function level3(v, fallback = 1) {
  const n = +v;
  return Number.isFinite(n) ? Math.max(0, Math.min(2, n)) : fallback;
}

export function build(src, style, mut, opts = {}) {
  const key = STYLE[style] ? style : 'pop';
  const styleQs = STYLE[key],
    tonic = src[0].root,
    n = src.length;
  const w = Math.max(0, Math.min(4, +mut || 0));
  const fuelle = level3(opts.fuelle, 1);
  const treue = level3(opts.treue, 1);
  const wechsel = level3(opts.wechsel, 1);
  const [maj, min, dom] = fuelle === 0 ? [THIN.maj, THIN.min, THIN.dom] : fuelle === 2 ? [RICH.maj, RICH.min, RICH.dom] : styleQs;
  const allowedTricks = tricksForFamilies(opts.trickFamilies || []);
  const rel = (c) => mod(c.root - tonic),
    next = (i) => src[(i + 1) % n],
    prob = CHANGE_PROB[wechsel][w];
  const color = (c) => {
    if (fuelle === 2) {
      if (c.q === 'm' || (String(c.q).startsWith('m') && !String(c.q).startsWith('maj'))) return { ...c, q: pick(min) };
      if (rel(c) === 7 || /7/.test(c.q)) return { ...c, q: pick(dom) };
      return { ...c, q: pick(maj) };
    }
    return c.q === '' ? { ...c, q: pick(rel(c) === 7 ? dom : maj) } : c.q === 'm' ? { ...c, q: pick(min) } : { ...c };
  };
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
  if (treue === 0 || w <= 1) C[n - 1] = [chord(tonic, pick(fuelle === 0 ? ['', 'sus2', 'add9'] : ['maj7', 'add9', 'sus2']))];
  else {
    const shift = pick(
      treue === 2 || w >= 4 ? [1, 4, 6, 8, 11] : w >= 3 ? [2, 3, 4, 8, 9] : [3, 4, 8, 9],
    );
    const from = Math.max(1, Math.floor(n * pick([0.25, 0.5, 0.6]))),
      to = treue === 2 || w >= 4 ? n : Math.min(n, from + Math.max(1, Math.floor(n / 3)));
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

export function bassMidiProgram(program, bassProgram) {
  if (bassProgram === 'off') return 'off';
  if (bassProgram == null || bassProgram === '' || bassProgram === 'same') return String(program ?? '0');
  return String(bassProgram);
}

function closeVoice(c, center) {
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

// Voicing: compact follows the previous chord; weit opens; luftig thins.
export function voice(c, center, lage = 'kompakt', program) {
  const notes = closeVoice(c, center);
  if (lage === 'weit' && notes.length) {
    const open = notes.map((n) => ({ ...n }));
    const guitar = String(program) === '24';
    // Guitar opens downward. Other instruments may also lift the top an octave.
    if (open[0].midi - 12 >= (guitar ? 43 : 48)) open[0] = { ...open[0], midi: open[0].midi - 12 };
    const last = open.length - 1;
    if (!guitar && open[last].midi + 12 <= 84) open[last] = { ...open[last], midi: open[last].midi + 12 };
    return open.sort((a, b) => a.midi - b.midi);
  }
  if (lage === 'luftig' && notes.length >= 3) {
    return notes.filter((_, i) => i !== Math.floor(notes.length / 2));
  }
  return notes;
}

export function nextCenter(notes) {
  const average = notes.reduce((sum, n) => sum + n.midi, 0) / notes.length;
  return Math.round(Math.min(68, Math.max(62, average)));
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
  const bassProg = bassMidiProgram(prog, opts.bassProgram);
  const lage = opts.lage || 'kompakt';
  let center = 65;
  const us = {},
    ls = {};
  bar = clampBar(bar);
  const n = Math.max(1, bar.length);
  const slice = n === 1 ? 8 : n === 2 ? 4 : Math.max(1, Math.floor(8 / n));
  let up = '',
    low = '',
    used = 0;
  bar.forEach((c, i) => {
    const d = i === n - 1 ? 8 - used : slice;
    used += d;
    const notes = voice(c, center, lage, prog);
    center = nextCenter(notes);
    up += '"' + sym(c) + '"[' + notes.map((x) => note(x, us)).join('') + ']' + d;
    if (bassProg === 'off') low += 'z' + d;
    else {
      const bpc = c.bass == null ? c.root : c.bass;
      low += note({ midi: 36 + bpc, letter: L.indexOf(names[bpc][0]) }, ls) + d;
    }
  });
  const bassLine = bassProg === 'off' ? '0' : bassProg;
  return `X:1\nT:Chord\nM:4/4\nL:1/8\nQ:1/4=${bpm}\n%%MIDI gchordoff\n%%score {1 | 2}\nV:1 clef=treble\nV:2 clef=bass\nK:C\nV:1\n%%MIDI program ${prog}\n${up} |]\nV:2\n%%MIDI program ${bassLine}\n${low} |]\n`;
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
  const bassProg = bassMidiProgram(prog, opts.bassProgram);
  const lage = opts.lage || 'kompakt';
  const bpm = opts.bpm ?? 72;
  let center = 65;
  const up = [],
    low = [];
  const sectionAt = new Map((opts.sections || v.sections || []).map((sec) => [sec.start, sec.label]));
  v.bars.forEach((raw, i) => {
    const bar = clampBar(raw);
    const sec = g[Math.floor(i / 4) % 4],
      pos = i % 4;
    const pu = pos === 3 ? sec.fill : pos === 1 ? sec.alt : sec.up;
    const chordAt = (k) => bar[bar.length > 1 && k >= (bar[1].share === 0.25 ? 6 : 4) ? 1 : 0];
    const voiced = new Map(
      bar.map((c) => {
        const notes = voice(c, center, lage, prog);
        center = nextCenter(notes);
        return [c, notes];
      }),
    );
    const us = {},
      ls = {},
      tie = (one, lens) => lens.map((l) => one() + l).join('-');
    up.push(
      (sectionAt.has(i) ? '"^' + sectionAt.get(i) + '"' : '') +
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
      bassProg === 'off'
        ? 'z8'
        : line(sec.bass, chordAt, (c, t, k, lens) => {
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
  const bassLine = bassProg === 'off' ? '0' : bassProg;
  let s = `X:1\nT:${v.name}\nM:4/4\nL:1/8\nQ:1/4=${bpm}\n%%MIDI gchordoff\n%%score {1 | 2}\nV:1 clef=treble\nV:2 clef=bass\nK:C\n`;
  for (let i = 0; i < up.length; i += 4) {
    const end = i + 4 >= up.length ? ' |]' : ' |';
    s += `V:1\n%%MIDI program ${prog}\n${up.slice(i, i + 4).join('| ')}${end}\nV:2\n%%MIDI program ${bassLine}\n${low.slice(i, i + 4).join('| ')}${end}\n`;
  }
  return s;
}

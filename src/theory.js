export const L = 'CDEFGAB';
export const PC = [0, 2, 4, 5, 7, 9, 11];
export const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const Q = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  add9: [0, 4, 7, 14],
  madd9: [0, 3, 7, 14],
  maj9: [0, 4, 7, 11, 14],
  m9: [0, 3, 7, 10, 14],
  '9': [0, 4, 7, 10, 14],
  '13': [0, 4, 10, 14, 21],
  '7b9': [0, 4, 7, 10, 13],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  '7sus4': [0, 5, 7, 10],
  'maj7#11': [0, 4, 7, 11, 18],
  '7#11': [0, 4, 7, 10, 18],
  dim: [0, 3, 6],
  m7b5: [0, 3, 6, 10],
};
// interval -> letter steps above the root (correct note spelling)
export const STEP = { 0: 0, 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 10: 6, 11: 6, 13: 1, 14: 1, 18: 3, 21: 5 };

export let names = FLAT;

export const mod = (n) => ((n % 12) + 12) % 12;
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function pickPhrases(seeds, count) {
  const degrees = [];
  for (let i = 0; i < count; i++) {
    const pool = seeds.filter((x) => !degrees.includes(x));
    degrees.push(pick(pool.length ? pool : seeds));
  }
  return degrees;
}
export const chord = (root, q, bass, name) => ({
  root: mod(root),
  q,
  bass: bass == null ? null : mod(bass),
  name: name || names[mod(root)],
});
export const sym = (c) => c.name + c.q + (c.bass == null || c.bass === c.root ? '' : '/' + names[c.bass]);
export const pcOf = (n) =>
  mod(PC[L.indexOf(n[0])] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0));

/** Soft limit for free input / audio safety — extras are truncated with a warning. */
export const MAX_BARS = 64;
/** Grid, preview and score share a two-chord bar. */
export const MAX_CHORDS_PER_BAR = 2;

export function clampBar(bar, max = MAX_CHORDS_PER_BAR) {
  if (!bar?.length) return [];
  return bar.slice(0, max).map((c) => ({ ...c }));
}

// Drafts and auditions must not change accidentals in the active score.
export function withSpelling(text, fn) {
  const previous = names;
  try {
    useSpelling(text);
    return fn();
  } finally {
    names = previous;
  }
}

export function useSpelling(text) {
  names = /[#♯]/.test(text) ? SHARP : FLAT;
}

function parseChordToken(raw) {
    let share = null;
    const p = raw.replace(/:(2|4)$/, (_, d) => { share = d === '4' ? 0.25 : 0.5; return ''; });
    const m = p.match(/^([A-Ga-g])([#b]?)(.*?)(?:\/([A-G][#b]?))?$/);
    if (!m) throw Error('Unbekannter Akkord: ' + p);
    const q = m[3]
      .replace(/^(minor|min|Min|-)/, 'm')
      .replace(/^(major|Maj)/, 'maj')
      .replace(/^M(?=7|9)/, 'maj')
      .replace(/^(maj|dur|M)$/, '');
    if (!Q[q]) throw Error('Unbekannter Akkordtyp: ' + p);
    const n = m[1].toUpperCase() + m[2];
    const c = chord(pcOf(n), q, m[4] ? pcOf(m[4]) : null, n);
    if (share) c.share = share;
    return c;
}

/** Bars separated by comma/|/newline; '+' inside a bar splits it into half bars. */
export function parseBars(text) {
  text = text.replace(/♭/g, 'b').replace(/♯/g, '#').trim();
  const barTexts = (/[,|\n]/.test(text) ? text.split(/[,|\n]+/) : text.split(/\s+/))
    .map((s) => s.trim())
    .filter(Boolean);
  if (!barTexts.length) throw Error('Gib mindestens einen Akkord ein.');
  const bars = barTexts.map((bar) => bar.split('+').map((p) => parseChordToken(p.replace(/\s+/g, ''))));
  useSpelling(text);
  return bars;
}

export function parse(text) {
  return parseBars(text).flat();
}

/** Keep at most max chords; report whether truncation happened. */
export function clampChords(chords, max = MAX_BARS) {
  if (chords.length <= max) return { chords, truncated: false, dropped: 0 };
  return { chords: chords.slice(0, max), truncated: true, dropped: chords.length - max };
}

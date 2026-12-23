import { describe, expect, it, vi, afterEach } from 'vitest';
import { parse } from './theory.js';
import { build, chordPreviewABC, FILLS, GROOVES, toABC, voice } from './arrange.js';

const groove = [
  { up: 'x-------', alt: 'x---x---', bass: 'R-------', fill: 'x-x-0123', dyn: '!p!' },
  { up: 'x--x--x-', alt: 'x-.x-x..', bass: 'R--RF---', fill: '0123x---', dyn: '!mf!' },
  { up: '.x.x.x.x', alt: '01230123', bass: 'R.R.F.FA', fill: 'x--x3210', dyn: '!f!' },
  { up: 'x-------', alt: '0-1-2-3-', bass: 'R---F---', fill: '3.2.1.0.', dyn: '!p!' },
];

function barsForVoice(abc, voice) {
  const lines = abc.split('\n');
  const bars = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] === `V:${voice}`) {
      let j = i + 1;
      while (lines[j]?.startsWith('%%')) j += 1;
      const music = lines[j];
      if (music && !music.startsWith('V:')) {
        for (const part of music.split('|')) {
          const bar = part.trim();
          if (bar && bar !== ']') bars.push(bar);
        }
      }
    }
  }
  return bars;
}

function eighths(bar) {
  let i = 0;
  let total = 0;
  const readDur = () => {
    let n = '';
    while (i < bar.length && /\d/.test(bar[i])) n += bar[i++];
    return n ? Number(n) : 1;
  };
  while (i < bar.length) {
    const c = bar[i];
    if (c === ' ' || c === '\n' || c === '-' || c === '\\') {
      i += 1;
      continue;
    }
    if (c === '"') {
      i = bar.indexOf('"', i + 1) + 1;
      continue;
    }
    if (c === '!') {
      i = bar.indexOf('!', i + 1) + 1;
      continue;
    }
    if (c === '[') {
      i = bar.indexOf(']', i) + 1;
      total += readDur();
      continue;
    }
    if (c === 'z') {
      i += 1;
      total += readDur();
      continue;
    }
    if (c === '_' || c === '=' || c === '^') {
      i += 1;
      continue;
    }
    if (/[A-Ga-g]/.test(c)) {
      i += 1;
      while (bar[i] === ',' || bar[i] === "'") i += 1;
      total += readDur();
      continue;
    }
    i += 1;
  }
  return total;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('build', () => {
  it('returns four named variants and keeps original bars 1:1', () => {
    const src = parse('C, G, Am, F');
    const vs = build(src, 'pop', 2);
    expect(vs.map((v) => v.name)).toEqual(['Original', 'Mehr Farbe', 'Mehr Spannung', 'Abenteuer']);
    expect(vs[0].bars).toHaveLength(4);
    vs[0].bars.forEach((bar, i) => {
      expect(bar).toHaveLength(1);
      expect(bar[0].root).toBe(src[i].root);
      expect(bar[0].q).toBe(src[i].q);
    });
    vs.forEach((v) => expect(v.bars).toHaveLength(src.length));
  });

  it('at low weirdness opens the last adventure bar on the tonic', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const src = parse('Am, F, Dm, E');
    const vs = build(src, 'pop', 1);
    const last = vs[3].bars[3];
    expect(last).toHaveLength(1);
    expect(last[0].root).toBe(src[0].root);
    expect(['maj7', 'add9', 'sus2']).toContain(last[0].q);
  });

  it('accepts new colour styles', () => {
    const src = parse('C, G, Am, F');
    for (const style of ['blues', 'rock', 'ambient', 'latin']) {
      expect(build(src, style, 2)).toHaveLength(4);
    }
  });

  it('keeps more plain triads when Fülle is schlicht than reichhaltig', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const src = parse('C, G, Am, F, C, G, Am, F');
    const plain = new Set(['', 'm', 'dim']);
    const countPlain = (bars) => bars.flat().filter((c) => plain.has(c.q)).length;
    const thin = build(src, 'pop', 2, { fuelle: 0 });
    const rich = build(src, 'pop', 2, { fuelle: 2 });
    expect(countPlain(thin[1].bars)).toBeGreaterThan(countPlain(rich[1].bars));
  });

  it('keeps adventure roots closer to the source when Tonarttreue is streng', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const src = parse('C, G, Am, F, C, G, Am, F');
    const drift = (bars) =>
      bars.reduce((n, bar, i) => n + (bar[0].root === src[i].root ? 0 : 1), 0);
    const strict = build(src, 'pop', 4, { treue: 0 });
    const wild = build(src, 'pop', 4, { treue: 2 });
    expect(drift(strict[3].bars)).toBeLessThan(drift(wild[3].bars));
  });

  it('uses more two-chord bars when Wechsel is häufig than sparsam', () => {
    let i = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => {
      const seq = [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75];
      return seq[i++ % seq.length];
    });
    const src = parse('C, G, Am, F, C, G, Am, F');
    const doubles = (bars) => bars.filter((bar) => bar.length > 1).length;
    const sparse = build(src, 'pop', 2, { wechsel: 0 });
    i = 0;
    const busy = build(src, 'pop', 2, { wechsel: 2 });
    expect(doubles(busy[1].bars) + doubles(busy[2].bars)).toBeGreaterThan(
      doubles(sparse[1].bars) + doubles(sparse[2].bars),
    );
  });
});

describe('chordPreviewABC', () => {
  it('renders held chords without groove arpeggio tokens', () => {
    const bar = parse('Am, F');
    const abc = chordPreviewABC(bar, { bpm: 90, program: '0' });
    expect(abc).toMatch(/"Am"/);
    expect(abc).toMatch(/"F"/);
    expect(abc).not.toMatch(/0123/);
    expect(abc.split('\n').some((l) => l.includes('[') && l.includes(']'))).toBe(true);
  });

  it('plays at most two chords, matching the score split', () => {
    const bar = parse('C, Am, Ab7');
    const preview = chordPreviewABC(bar, { bpm: 90, program: '0' });
    expect(preview).toMatch(/"C"/);
    expect(preview).toMatch(/"Am"/);
    expect(preview).not.toMatch(/"Ab7"/);
    const v = { name: 'Original', bars: [bar, parse('F'), parse('G'), parse('C')] };
    const abc = toABC(v, {
      groove: [
        { up: 'x-------', alt: 'x-------', bass: 'R-------', fill: 'x-------', dyn: '!mf!' },
        { up: 'x-------', alt: 'x-------', bass: 'R-------', fill: 'x-------', dyn: '!mf!' },
        { up: 'x-------', alt: 'x-------', bass: 'R-------', fill: 'x-------', dyn: '!mf!' },
        { up: 'x-------', alt: 'x-------', bass: 'R-------', fill: 'x-------', dyn: '!mf!' },
      ],
      bpm: 90,
      program: '0',
    });
    expect(abc).toMatch(/"C"/);
    expect(abc).toMatch(/"Am"/);
    expect(abc).not.toMatch(/"Ab7"/);
  });
});

describe('groove pool', () => {
  const upTok = /^[x0-3.-]{8}$/;
  const bassTok = /^[RFOA.-]{8}$/;

  it('is much larger and mostly rhythmic, not held pads', () => {
    for (const level of ['ruhig', 'mittel', 'lebhaft']) {
      expect(GROOVES[level].up.length).toBeGreaterThanOrEqual(16);
      expect(GROOVES[level].bass.length).toBeGreaterThanOrEqual(10);
      const unique = new Set(GROOVES[level].up);
      expect(unique.size).toBe(GROOVES[level].up.length);
      const groovy = GROOVES[level].up.filter((p) => p.includes('.') || p.includes('x') && (p.match(/x/g) || []).length >= 2);
      expect(groovy.length).toBeGreaterThan(GROOVES[level].up.length * 0.7);
      GROOVES[level].up.forEach((p) => expect(p).toMatch(upTok));
      GROOVES[level].bass.forEach((p) => expect(p).toMatch(bassTok));
    }
    expect(FILLS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(FILLS).size).toBe(FILLS.length);
    FILLS.forEach((p) => expect(p).toMatch(upTok));
  });
});

describe('toABC bar lengths', () => {
  it('gives exactly 8 eighths per bar in both voices', () => {
    const src = parse('Bbm, Gb, Fm, Bbm, Gb, Db, Ab, Bbm');
    const v = build(src, 'film', 1)[0];
    const abc = toABC(v, { groove, bpm: 72, program: '0' });
    expect(abc).toMatch(/^L:1\/8$/m);
    for (const voice of [1, 2]) {
      const bars = barsForVoice(abc, voice);
      expect(bars.length).toBe(8);
      bars.forEach((bar) => expect(eighths(bar)).toBe(8));
    }
  });

  it('keeps 8 eighths across 16 bars', () => {
    const src = parse('C, G, Am, F, C, G, Am, F, C, G, Am, F, C, G, Am, F');
    const v = build(src, 'pop', 1)[0];
    const abc = toABC(v, { groove, bpm: 100, program: '0' });
    for (const voice of [1, 2]) {
      const bars = barsForVoice(abc, voice);
      expect(bars.length).toBe(16);
      bars.forEach((bar) => expect(eighths(bar)).toBe(8));
    }
  });

  it('holds the 8-eighth rule for every energy groove pattern', () => {
    const src = parse('C, G, Am, F');
    const v = { name: 'Original', bars: src.map((c) => [{ ...c }]) };
    const patterns = [];
    for (const level of Object.keys(GROOVES)) {
      GROOVES[level].up.forEach((up, i) => {
        patterns.push({ up, bass: GROOVES[level].bass[i % GROOVES[level].bass.length] });
      });
    }
    FILLS.forEach((up) => patterns.push({ up, bass: 'R---O-A-' }));
    for (const p of patterns) {
      const g = Array.from({ length: 4 }, () => ({
        up: p.up,
        alt: p.up,
        bass: p.bass,
        fill: p.up,
        dyn: '!mf!',
      }));
      const abc = toABC(v, { groove: g, bpm: 90, program: '48' });
      for (const voice of [1, 2]) {
        barsForVoice(abc, voice).forEach((bar) => expect(eighths(bar)).toBe(8));
      }
    }
  });
});

function programsByVoice(abc) {
  const lines = abc.split('\n');
  const found = { 1: [], 2: [] };
  let voice = null;
  for (const line of lines) {
    if (line === 'V:1' || line === 'V:2') voice = line.slice(2);
    const m = line.match(/^%%MIDI program (\S+)/);
    if (m && voice) found[voice].push(m[1]);
  }
  return found;
}

function span(notes) {
  const midi = notes.map((n) => n.midi);
  return Math.max(...midi) - Math.min(...midi);
}

describe('klang: bass instrument and lage', () => {
  const src = parse('C, G, Am, F');
  const v = { name: 'Original', bars: src.map((c) => [{ ...c }]) };

  it('keeps both voices on the chord instrument by default', () => {
    const abc = toABC(v, { groove, bpm: 72, program: '0' });
    expect(programsByVoice(abc)[1].every((p) => p === '0')).toBe(true);
    expect(programsByVoice(abc)[2].every((p) => p === '0')).toBe(true);
  });

  it('puts a separate bass program on voice 2 only', () => {
    const abc = toABC(v, { groove, bpm: 72, program: '0', bassProgram: '33' });
    expect(programsByVoice(abc)[1].every((p) => p === '0')).toBe(true);
    expect(programsByVoice(abc)[2].every((p) => p === '33')).toBe(true);
  });

  it('silences the bass voice when bass is off, still 8 eighths', () => {
    const abc = toABC(v, { groove, bpm: 72, program: '0', bassProgram: 'off' });
    const bars = barsForVoice(abc, 2);
    expect(bars.length).toBe(4);
    bars.forEach((bar) => {
      expect(bar.replace(/\s/g, '')).toMatch(/^z/);
      expect(eighths(bar)).toBe(8);
      expect(bar).not.toMatch(/[A-Ga-g]/);
    });
  });

  it('opens the voicing when Lage is weit', () => {
    const c = parse('Cmaj7')[0];
    expect(span(voice(c, 65, 'weit'))).toBeGreaterThan(span(voice(c, 65, 'kompakt')));
  });

  it('keeps a wide guitar voicing open without lifting the top note an octave', () => {
    const c = parse('G')[0];
    const wide = voice(c, 65, 'weit');
    const guitar = voice(c, 65, 'weit', '24');
    const top = (notes) => Math.max(...notes.map((n) => n.midi));
    expect(top(guitar)).toBeLessThan(top(wide));
    expect(top(guitar)).toBe(top(voice(c, 65, 'kompakt')));
    expect(Math.min(...guitar.map((n) => n.midi))).toBeLessThan(Math.min(...voice(c, 65, 'kompakt').map((n) => n.midi)));
    expect(span(guitar)).toBeGreaterThan(span(voice(c, 65, 'kompakt')));
    expect(toABC(v, { groove, bpm: 72, program: '24', lage: 'weit' }))
      .not.toBe(toABC(v, { groove, bpm: 72, program: '0', lage: 'weit' }));
  });

  it('thins the voicing when Lage is luftig', () => {
    const c = parse('Cmaj7')[0];
    expect(voice(c, 65, 'luftig').length).toBeLessThan(voice(c, 65, 'kompakt').length);
  });

  it('writes Lage into the upper voice of toABC', () => {
    const compact = toABC(v, { groove, bpm: 72, program: '0', lage: 'kompakt' });
    const wide = toABC(v, { groove, bpm: 72, program: '0', lage: 'weit' });
    expect(wide).not.toBe(compact);
    barsForVoice(wide, 1).forEach((bar) => expect(eighths(bar)).toBe(8));
  });

  it('applies bass program and Lage to chord preview', () => {
    const bar = parse('Am');
    const abc = chordPreviewABC(bar, { bpm: 90, program: '4', bassProgram: '38', lage: 'weit' });
    expect(abc).toMatch(/V:1\n%%MIDI program 4/);
    expect(abc).toMatch(/V:2\n%%MIDI program 38/);
    const compact = chordPreviewABC(bar, { bpm: 90, program: '4', lage: 'kompakt' });
    expect(abc).not.toBe(compact);
  });
});

import { describe, expect, it } from 'vitest';
import { parse } from './theory.js';
import { toABC } from './arrange.js';
import {
  BASS_STYLES,
  CHARACTERS,
  FAMILIES,
  SPIELWEISEN,
  newGroove,
} from './groove.js';

const upTok = /^[x0-3.-]{8}$/;
const bassTok = /^[RFOA.-]{8}$/;
const LEVELS = ['ruhig', 'mittel', 'lebhaft'];
const NAMED = CHARACTERS.map((c) => c.id).filter((id) => id !== 'zufall');

function hits(pattern) {
  return [...pattern].filter((ch) => ch !== '.' && ch !== '-').length;
}

function offbeatShare(pattern) {
  let off = 0;
  let on = 0;
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] === '.' || pattern[i] === '-') continue;
    if (i % 2 === 1) off += 1;
    else on += 1;
  }
  return off / Math.max(1, off + on);
}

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

describe('groove catalogs', () => {
  it('lists layperson character, spielweise and bass options', () => {
    expect(CHARACTERS.map((c) => c.id)).toEqual([
      'zufall',
      'funk',
      'soul',
      'latin',
      'offbeat',
      'shuffle',
      'elektronisch',
      'ballade',
      'filmisch',
    ]);
    expect(SPIELWEISEN.map((s) => s.id)).toEqual(['gemischt', 'anschlaege', 'gebrochen', 'arpeggio']);
    expect(BASS_STYLES.map((s) => s.id)).toEqual([
      'familie',
      'schlicht',
      'pulsierend',
      'laufend',
      'synkopiert',
      'oktav',
    ]);
  });

  it('keeps every named family on the 8-eighth grid', () => {
    for (const id of NAMED) {
      const fam = FAMILIES[id];
      expect(fam, id).toBeTruthy();
      for (const level of LEVELS) {
        expect(fam.up[level].length).toBeGreaterThanOrEqual(4);
        fam.up[level].forEach((p) => expect(p).toMatch(upTok));
      }
      expect(fam.fills.length).toBeGreaterThanOrEqual(3);
      fam.fills.forEach((p) => expect(p).toMatch(upTok));
      expect(fam.bassFamily.length).toBeGreaterThanOrEqual(3);
      fam.bassFamily.forEach((p) => expect(p).toMatch(bassTok));
    }
  });

  it('makes named families rhythmically distinct', () => {
    const offbeat = FAMILIES.offbeat.up.mittel;
    expect(offbeat.filter((p) => offbeatShare(p) >= 0.6).length).toBeGreaterThan(offbeat.length * 0.7);

    const balladeHits =
      FAMILIES.ballade.up.ruhig.reduce((n, p) => n + hits(p), 0) / FAMILIES.ballade.up.ruhig.length;
    const electroHits =
      FAMILIES.elektronisch.up.lebhaft.reduce((n, p) => n + hits(p), 0) /
      FAMILIES.elektronisch.up.lebhaft.length;
    expect(balladeHits).toBeLessThan(3);
    expect(electroHits).toBeGreaterThan(5);

    expect(FAMILIES.shuffle.up.mittel.every((p) => p.includes('-'))).toBe(true);
    expect(FAMILIES.latin.up.mittel.some((p) => p.startsWith('x--x--x'))).toBe(true);
  });
});

describe('newGroove', () => {
  it('still accepts a movement string and returns four valid sections', () => {
    const g = newGroove('ruhig');
    expect(g).toHaveLength(4);
    g.forEach((sec) => {
      expect(sec.up).toMatch(upTok);
      expect(sec.alt).toMatch(upTok);
      expect(sec.fill).toMatch(upTok);
      expect(sec.bass).toMatch(bassTok);
      expect(sec.dyn).toBe('!p!');
    });
  });

  it('stays inside the chosen family pools', () => {
    const fam = FAMILIES.funk;
    const upPool = new Set([...fam.up.ruhig, ...fam.up.mittel, ...fam.up.lebhaft]);
    const fillPool = new Set(fam.fills);
    const bassPool = new Set(fam.bassFamily);
    for (let n = 0; n < 24; n++) {
      const g = newGroove({
        movement: 'mix',
        character: 'funk',
        spielweise: 'gemischt',
        bass: 'familie',
      });
      g.forEach((sec) => {
        expect(upPool.has(sec.up)).toBe(true);
        expect(upPool.has(sec.alt)).toBe(true);
        expect(fillPool.has(sec.fill)).toBe(true);
        expect(bassPool.has(sec.bass)).toBe(true);
      });
    }
  });

  it('uses mostly single tones when Spielweise is arpeggio', () => {
    const g = newGroove({
      movement: 'lebhaft',
      character: 'zufall',
      spielweise: 'arpeggio',
      bass: 'familie',
    });
    g.forEach((sec) => {
      expect(/[0-3]/.test(sec.up)).toBe(true);
      expect(/[0-3]/.test(sec.alt)).toBe(true);
    });
  });

  it('uses only chord hits when Spielweise is Akkordanschläge', () => {
    const g = newGroove({
      movement: 'mittel',
      character: 'zufall',
      spielweise: 'anschlaege',
      bass: 'familie',
    });
    g.forEach((sec) => {
      expect(sec.up).not.toMatch(/[0-3]/);
      expect(sec.alt).not.toMatch(/[0-3]/);
      expect(sec.fill).not.toMatch(/[0-3]/);
    });
  });

  it('uses octave jumps when bass style is Oktavsprünge', () => {
    const g = newGroove({
      movement: 'mittel',
      character: 'soul',
      spielweise: 'gemischt',
      bass: 'oktav',
    });
    g.forEach((sec) => expect(sec.bass).toMatch(/O/));
  });

  it('keeps a locked figure and bass on the next roll', () => {
    const first = newGroove({
      movement: 'ruhig',
      character: 'soul',
      spielweise: 'anschlaege',
      bass: 'schlicht',
    }).map((sec) => ({ ...sec }));
    const second = newGroove({
      movement: 'lebhaft',
      character: 'funk',
      spielweise: 'arpeggio',
      bass: 'oktav',
      lockFigure: true,
      lockBass: true,
    });
    second.forEach((sec, i) => {
      expect(sec.up).toBe(first[i].up);
      expect(sec.alt).toBe(first[i].alt);
      expect(sec.fill).toBe(first[i].fill);
      expect(sec.bass).toBe(first[i].bass);
      expect(sec.dyn).toBe(first[i].dyn);
    });
  });

  it('re-rolls only bass when the figure is locked', () => {
    const first = newGroove({
      movement: 'mittel',
      character: 'latin',
      spielweise: 'gemischt',
      bass: 'schlicht',
    }).map((sec) => ({ ...sec }));
    let changed = false;
    for (let n = 0; n < 20; n++) {
      const next = newGroove({
        movement: 'mittel',
        character: 'latin',
        spielweise: 'gemischt',
        bass: 'oktav',
        lockFigure: true,
        lockBass: false,
      });
      next.forEach((sec, i) => {
        expect(sec.up).toBe(first[i].up);
        expect(sec.bass).toMatch(/O/);
        if (sec.bass !== first[i].bass) changed = true;
      });
    }
    expect(changed).toBe(true);
  });
});

describe('family grooves in ABC', () => {
  it('keeps 8 eighths per bar for a funk groove', () => {
    const g = newGroove({
      movement: 'mittel',
      character: 'funk',
      spielweise: 'anschlaege',
      bass: 'synkopiert',
    });
    const src = parse('C, G, Am, F');
    const v = { name: 'Original', bars: src.map((c) => [{ ...c }]) };
    const abc = toABC(v, { groove: g, bpm: 96, program: '0' });
    for (const voice of [1, 2]) {
      barsForVoice(abc, voice).forEach((bar) => expect(eighths(bar)).toBe(8));
    }
  });
});

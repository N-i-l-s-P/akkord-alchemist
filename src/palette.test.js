import { describe, expect, it } from 'vitest';
import {
  SCALES,
  ROOT_OPTIONS,
  QUALITY_OPTIONS,
  buildPalette,
  appendDraft,
  draftToFieldText,
  suggestNext,
  tapPalette,
  germanChordName,
  transitionChord,
} from './palette.js';
import { parse, sym } from './theory.js';

describe('palette catalogs', () => {
  it('exposes roots, scales, and quality modes', () => {
    expect(ROOT_OPTIONS.length).toBe(12);
    expect(ROOT_OPTIONS[0]).toEqual({ id: 'C', label: 'C' });
    expect(Object.keys(SCALES).length).toBeGreaterThanOrEqual(5);
    expect(QUALITY_OPTIONS.map((q) => q.id)).toEqual(['triad', 'seventh']);
  });
});

describe('buildPalette', () => {
  it('builds seven diatonic triads for C major', () => {
    const cells = buildPalette({ rootId: 'C', scaleId: 'major', quality: 'triad' });
    expect(cells.map((c) => c.symbol)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
    for (const cell of cells) {
      expect(sym(parse(cell.symbol)[0])).toBe(cell.symbol);
    }
  });

  it('builds sevenths for A natural minor', () => {
    const cells = buildPalette({ rootId: 'A', scaleId: 'minor', quality: 'seventh' });
    expect(cells.map((c) => c.symbol)).toEqual([
      'Am7',
      'Bm7b5',
      'Cmaj7',
      'Dm7',
      'Em7',
      'Fmaj7',
      'G7',
    ]);
  });

  it('uses sharp spelling for F# major', () => {
    const cells = buildPalette({ rootId: 'F#', scaleId: 'major', quality: 'triad' });
    expect(cells[0].symbol).toBe('F#');
    expect(cells[1].symbol).toBe('G#m');
    expect(cells.some((c) => c.symbol.includes('b'))).toBe(false);
  });

  it('throws on unknown scale or root', () => {
    expect(() => buildPalette({ rootId: 'H', scaleId: 'major', quality: 'triad' })).toThrow(
      /root/i,
    );
    expect(() => buildPalette({ rootId: 'C', scaleId: 'nope', quality: 'triad' })).toThrow(
      /scale/i,
    );
  });
});

describe('draft helpers', () => {
  it('appends symbols and joins for the chord field', () => {
    expect(appendDraft([], 'C')).toEqual(['C']);
    expect(appendDraft(['C', 'Am'], 'F')).toEqual(['C', 'Am', 'F']);
    expect(draftToFieldText(['C', 'Am', 'F'])).toBe('C, Am, F');
    expect(draftToFieldText([])).toBe('');
  });
});

describe('suggestNext', () => {
  it('offers five labelled followers after C in C major', async () => {
    const prev = parse('C')[0];
    const next = suggestNext({ prev, rootId: 'C', scaleId: 'major' });
    expect(next.map((s) => s.kind)).toEqual(['vertraut', 'sog', 'weich', 'ueberraschend', 'offen']);
    expect(next.map((s) => s.label)).toEqual(['Vertraut', 'Mehr Sog', 'Weich', 'Überraschend', 'Offen']);
    next.forEach((s) => expect(() => parse(s.symbol)).not.toThrow());
    expect(new Set(next.map((s) => s.symbol)).size).toBe(5);
  });

  it('uses the handoff colours after C: G, a dominant pull, a softer minor, a surprise, a sus', async () => {
    const next = suggestNext({ prev: parse('C')[0], rootId: 'C', scaleId: 'major' });
    const by = Object.fromEntries(next.map((s) => [s.kind, s.symbol]));
    expect(by.vertraut).toBe('G');
    expect(by.sog).toMatch(/7/);
    expect(by.weich).toMatch(/m/);
    expect(by.offen).toMatch(/sus/);
  });
});

describe('tap palette', () => {
  it('offers six fitting chords with German names', () => {
    const cells = tapPalette('a-moll');
    expect(cells.map((c) => c.symbol)).toEqual(['Am', 'C', 'Dm', 'Em', 'F', 'G']);
    expect(cells.map((c) => c.label)).toEqual(['A-Moll', 'C-Dur', 'D-Moll', 'E-Moll', 'F-Dur', 'G-Dur']);
    expect(germanChordName('B')).toBe('H-Dur');
    expect(germanChordName('Bb')).toBe('B-Dur');
    expect(germanChordName('F#m')).toBe('Fis-Moll');
  });
});

describe('transition chord', () => {
  it('leads into the next bar via its dominant', () => {
    expect(transitionChord('Am', 'F')).toBe('C7');
    expect(transitionChord('C', 'Am')).toBe('E7');
    expect(transitionChord('E7', 'Am')).toBe('Bm7');
  });
});

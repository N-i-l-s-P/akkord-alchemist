import { describe, expect, it } from 'vitest';
import {
  SCALES,
  ROOT_OPTIONS,
  QUALITY_OPTIONS,
  buildPalette,
  appendDraft,
  draftToFieldText,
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

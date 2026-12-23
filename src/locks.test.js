import { describe, expect, it } from 'vitest';
import { parse, sym } from './theory.js';
import { build } from './arrange.js';
import {
  applyBarLocks,
  cloneBar,
  mergeProgressionWithLocks,
  pruneLocks,
  replaceUnlockedBar,
} from './locks.js';

describe('cloneBar', () => {
  it('deep-copies chords so locks stay stable', () => {
    const bar = parse('Am, F');
    const copy = cloneBar(bar);
    expect(copy).toEqual(bar);
    copy[0].q = 'm7';
    expect(bar[0].q).toBe('m');
  });
});

describe('pruneLocks', () => {
  it('drops lock indices at or beyond the new length', () => {
    const locks = new Map([
      [0, parse('C')],
      [3, parse('Am, F')],
      [7, parse('G')],
    ]);
    const next = pruneLocks(locks, 4);
    expect([...next.keys()]).toEqual([0, 3]);
    expect(next.get(3).map(sym)).toEqual(['Am', 'F']);
  });
});

describe('applyBarLocks', () => {
  it('overwrites locked bars in every variant', () => {
    const src = parse('C, G, Am, F');
    const variants = build(src, 'pop', 2);
    const locks = new Map([[1, parse('Dm, G')]]);
    const locked = applyBarLocks(variants, locks);
    locked.forEach((v) => {
      expect(v.bars[1].map(sym)).toEqual(['Dm', 'G']);
    });
    expect(locked[0].bars[0][0].root).toBe(src[0].root);
  });

  it('ignores lock indices outside the variant length', () => {
    const src = parse('C, G');
    const variants = build(src, 'pop', 0);
    const locks = new Map([[5, parse('Am')]]);
    const locked = applyBarLocks(variants, locks);
    expect(locked[0].bars).toHaveLength(2);
  });
});

describe('replaceUnlockedBar', () => {
  it('replaces only the chosen bar of the current variant', () => {
    const src = parse('C, G, Am, F');
    const variants = build(src, 'pop', 0);
    const next = replaceUnlockedBar(variants, 1, 2, parse('Bb, F'), new Map());
    expect(next[1].bars[2].map(sym)).toEqual(['Bb', 'F']);
    expect(next[0].bars[2].map(sym)).toEqual(variants[0].bars[2].map(sym));
    expect(next[1].bars[0].map(sym)).toEqual(variants[1].bars[0].map(sym));
    expect(variants[1].bars[2].map(sym)).not.toEqual(['Bb', 'F']);
  });

  it('leaves a locked bar unchanged', () => {
    const src = parse('C, G, Am, F');
    const variants = build(src, 'pop', 0);
    const locks = new Map([[2, parse('Am')]]);
    const next = replaceUnlockedBar(variants, 1, 2, parse('Bb'), locks);
    expect(next[1].bars[2].map(sym)).toEqual(variants[1].bars[2].map(sym));
  });
});

describe('mergeProgressionWithLocks', () => {
  it('keeps locked bar symbols (first chord) in the rolled sequence', () => {
    const rolled = parse('C, G, Am, F, C, G, Am, F');
    const locks = new Map([
      [1, parse('Bb')],
      [4, parse('Em, A')],
    ]);
    const { chords, text } = mergeProgressionWithLocks(rolled, locks);
    expect(chords).toHaveLength(8);
    expect(sym(chords[1])).toBe('Bb');
    expect(sym(chords[4])).toBe('Em');
    expect(text).toContain('Bb');
    expect(parse(text)).toHaveLength(8);
  });
});

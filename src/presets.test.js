import { describe, expect, it } from 'vitest';
import { parse } from './theory.js';
import {
  BIAS_OPTIONS,
  POOLS,
  materializeDegrees,
  phraseCountForBars,
  phrasesForBias,
  poolOptions,
  resolvePool,
  rollProgression,
} from './presets.js';

describe('presets', () => {
  it('exposes many pools with degree phrases', () => {
    expect(Object.keys(POOLS).length).toBeGreaterThanOrEqual(10);
    for (const pool of Object.values(POOLS)) {
      expect(pool.phrases.length).toBeGreaterThanOrEqual(12);
      expect(pool.bpm.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('includes PROGLIB-inspired signature phrases', () => {
    const all = Object.values(POOLS).flatMap((p) => p.phrases);
    // Backdoor IV–bVII–I, borrowed iv, aeolian lift, line-cliché roots, pedal colour
    for (const phrase of ['5 10 0 0', '5 5m 0 7', '0 8 10 0', '0m 8 3 10', '0 5 0 7']) {
      expect(all).toContain(phrase);
    }
  });

  it('lists Zufall first in poolOptions', () => {
    const opts = poolOptions();
    expect(opts[0]).toEqual({ id: 'all', label: 'Zufall' });
    expect(opts.some((o) => o.id === 'jazz')).toBe(true);
  });

  it('materializeDegrees is parseable and respects tonic/mode flags', () => {
    const text = materializeDegrees(['0', '7', '9m', '5'], 0, false);
    expect(text).toBe('C, G, Am, F');
    expect(() => parse(text)).not.toThrow();
  });

  it('phraseCountForBars follows 4-bar chunks', () => {
    expect(phraseCountForBars(4)).toBe(1);
    expect(phraseCountForBars(8)).toBe(2);
    expect(phraseCountForBars(16)).toBe(4);
    expect(phraseCountForBars(32)).toBe(8);
  });

  it('rollProgression returns parseable chords for a fixed pool', () => {
    const roll = rollProgression({ poolId: 'pop', bars: 8 });
    expect(roll.poolId).toBe('pop');
    expect(roll.label).toMatch(/Pop/);
    expect(parse(roll.text).length).toBe(8);
    expect(roll.bpm).toBeGreaterThan(0);
  });

  it('pins the tonic when tonicPc is set', () => {
    for (let i = 0; i < 16; i++) {
      const roll = rollProgression({ poolId: 'pop', bars: 8, tonicPc: 5 });
      expect(roll.label.startsWith('F ·')).toBe(true);
      expect(parse(roll.text).length).toBe(8);
    }
  });

  it('keeps a provided bpm instead of rolling a pool tempo', () => {
    const roll = rollProgression({ poolId: 'ballade', bars: 4, bpm: 77 });
    expect(roll.bpm).toBe(77);
  });

  it('resolvePool(all) picks a real pool', () => {
    const p = resolvePool('all');
    expect(POOLS[p.id]).toBeTruthy();
  });

  it('exposes four bias options', () => {
    expect(BIAS_OPTIONS.map((b) => b.id)).toEqual(['classic', 'color', 'lift', 'jazz']);
  });

  it('phrasesForBias prefers tagged phrases when a bias is set', () => {
    const pool = POOLS.pop.phrases;
    const biased = phrasesForBias(pool, ['color']);
    const colorHits = biased.filter((p) => p === '5 10 0 0' || p === '5 5m 0 7');
    expect(colorHits.length).toBeGreaterThan(0);
    expect(biased.filter((p) => p === '5 10 0 0').length).toBeGreaterThan(
      pool.filter((p) => p === '5 10 0 0').length,
    );
  });

  it('phrasesForBias with empty bias returns the pool unchanged', () => {
    expect(phrasesForBias(POOLS.pop.phrases, [])).toEqual(POOLS.pop.phrases);
  });
});

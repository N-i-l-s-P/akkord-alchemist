import { describe, expect, it } from 'vitest';
import { parse, sym } from './theory.js';
import { assembleForm, formFits, formSeedBars, FORM_CATALOG, sectionPlan } from './form.js';
import { MAX_BARS } from './theory.js';

function barsOf(text) {
  return parse(text).map((c) => [c]);
}

describe('FORM_CATALOG', () => {
  it('lists the four small forms', () => {
    expect(FORM_CATALOG.map((f) => f.id)).toEqual(['loop', 'develop', 'rise', 'sketch']);
    expect(FORM_CATALOG.find((f) => f.id === 'loop').pattern).toEqual(['A', 'A', 'A', 'A']);
    expect(FORM_CATALOG.find((f) => f.id === 'develop').pattern).toEqual(['A', "A'", 'B', 'A']);
    expect(FORM_CATALOG.find((f) => f.id === 'rise').pattern).toEqual(['A', 'B', 'C', 'B']);
    expect(FORM_CATALOG.find((f) => f.id === 'sketch').pattern).toEqual([
      'Intro',
      'Vers',
      'Pre-Chorus',
      'Chorus',
      'Bridge',
      'Chorus',
    ]);
  });
});

describe('formFits', () => {
  it('rejects forms longer than 64 bars', () => {
    expect(formFits('loop', 8)).toBe(true);
    expect(formFits('sketch', 16)).toBe(false);
    expect(formFits('loop', 16)).toBe(true);
  });

  it('keeps every catalog form inside 64 bars when the seed is eight bars', () => {
    for (const form of FORM_CATALOG) {
      expect(formFits(form.id, 8)).toBe(true);
      expect(form.pattern.length * 8).toBeLessThanOrEqual(MAX_BARS);
    }
  });
});

describe('formSeedBars', () => {
  it('rebuilds from the eight-bar seed instead of the already assembled form', () => {
    const seed = barsOf('Am, F, C, G, Am, F, C, G');
    const assembled = assembleForm('loop', { A: seed });
    expect(assembled.bars).toHaveLength(32);
    const next = formSeedBars({ currentBars: assembled.bars, seedBars: seed, startBars: seed });
    expect(next).toHaveLength(8);
    const sketch = assembleForm('sketch', {
      Intro: next,
      Vers: next,
      'Pre-Chorus': next,
      Chorus: next,
      Bridge: next,
    });
    expect(sketch.bars).toHaveLength(48);
    expect(formFits('sketch', next.length)).toBe(true);
  });

  it('falls back to the original eight-bar idea when a long form lost its seed', () => {
    const start = barsOf('Am, F, C, G, Am, F, C, G');
    const current = assembleForm('loop', { A: start }).bars;
    expect(formSeedBars({ currentBars: current, startBars: start })).toHaveLength(8);
  });
});

describe('sectionPlan', () => {
  it('maps sketch labels onto A/B/C material', () => {
    expect(sectionPlan('sketch')).toEqual({
      Intro: 'A',
      Vers: 'A',
      'Pre-Chorus': "A'",
      Chorus: 'B',
      Bridge: 'C',
    });
  });
});

describe('assembleForm', () => {
  it('concatenates sections and records section starts', () => {
    const A = barsOf('Am, F, C, G');
    const B = barsOf('Dm, G, C, E7');
    const form = assembleForm('develop', { A, "A'": A, B });
    expect(form.bars).toHaveLength(16);
    expect(form.bars.slice(0, 4).map((bar) => bar.map(sym).join(' '))).toEqual(['Am', 'F', 'C', 'G']);
    expect(form.bars.slice(8, 12).map((bar) => bar.map(sym).join(' '))).toEqual(['Dm', 'G', 'C', 'E7']);
    expect(form.sections.map((s) => s.label)).toEqual(['A', "A'", 'B', 'A']);
    expect(form.sections[2]).toMatchObject({ start: 8, length: 4, key: 'B' });
  });

  it('keeps locked section bars when provided', () => {
    const A = barsOf('C, G, Am, F');
    const lockedIntro = barsOf('Em, Am, F, C');
    const form = assembleForm('sketch', {
      Intro: lockedIntro,
      Vers: A,
      'Pre-Chorus': A,
      Chorus: barsOf('F, G, C, C'),
      Bridge: barsOf('Dm, G, Am, E'),
    });
    expect(form.bars.slice(0, 4).map((bar) => bar.map(sym).join(' '))).toEqual(['Em', 'Am', 'F', 'C']);
    expect(form.bars.slice(-4).map((bar) => bar.map(sym).join(' '))).toEqual(['F', 'G', 'C', 'C']);
  });
});

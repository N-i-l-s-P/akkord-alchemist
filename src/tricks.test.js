import { describe, expect, it } from 'vitest';
import { parse, sym } from './theory.js';
import { applyTrick, spiceBars, tricksForFamilies, TRICK_FAMILIES } from './tricks.js';

describe('applyTrick', () => {
  const tonic = 0; // C

  it('borrowedIv turns a major IV into minor', () => {
    const bar = parse('F');
    const out = applyTrick('borrowedIv', bar, tonic);
    expect(out.map(sym)).toEqual(['Fm']);
  });

  it('pedal sets slash-bass to the tonic', () => {
    const bar = parse('G');
    const out = applyTrick('pedal', bar, tonic);
    expect(sym(out[0])).toBe('G/C');
  });

  it('modalMix appends a borrowed colour chord', () => {
    const bar = parse('C');
    const out = applyTrick('modalMix', bar, tonic, () => 0);
    expect(out.length).toBe(2);
    expect(['Ab', 'Bb', 'Eb']).toContain(sym(out[1]));
  });

  it('backdoor appends bVII7', () => {
    const bar = parse('F');
    const out = applyTrick('backdoor', bar, tonic);
    expect(out.map(sym)).toEqual(['F', 'Bb7']);
  });

  it('tritone appends bII7 of the next target root', () => {
    const bar = parse('Dm');
    const out = applyTrick('tritone', bar, tonic, () => 0, 0); // next root C
    expect(out[out.length - 1].q).toBe('7');
    expect(out[out.length - 1].root).toBe(1); // Db7 toward C
  });

  it('does not grow a two-chord bar past two chords', () => {
    const bar = parse('C, Am');
    for (const id of ['modalMix', 'backdoor', 'tritone']) {
      const out = applyTrick(id, bar, tonic, () => 0, 0);
      expect(out.length).toBeLessThanOrEqual(2);
    }
  });

  it('inversion sets bass to third or fifth', () => {
    const bar = parse('C');
    const out = applyTrick('inversion', bar, tonic, () => 0);
    expect(out[0].bass).toBe(4); // E
  });

  it('lineCliche splits one chord into a falling quality pair', () => {
    const bar = parse('C');
    const out = applyTrick('lineCliche', bar, tonic);
    expect(out).toHaveLength(2);
    expect(out[0].root).toBe(out[1].root);
    expect(out[0].q).not.toBe(out[1].q);
  });
});

describe('tricksForFamilies', () => {
  it('returns all tricks when no family is selected', () => {
    expect(tricksForFamilies([])).toEqual([
      'borrowedIv',
      'pedal',
      'modalMix',
      'backdoor',
      'tritone',
      'inversion',
      'lineCliche',
    ]);
  });

  it('maps family chips to trick ids', () => {
    expect(TRICK_FAMILIES.map((f) => f.id)).toEqual(['leih', 'zug', 'bass']);
    expect(tricksForFamilies(['bass'])).toEqual(['pedal', 'inversion']);
    expect(tricksForFamilies(['leih', 'zug']).sort()).toEqual(
      ['backdoor', 'borrowedIv', 'lineCliche', 'modalMix', 'tritone'].sort(),
    );
  });
});

describe('spiceBars', () => {
  it('leaves bars untouched at weirdness 0', () => {
    const bars = parse('C, G, Am, F').map((c) => [{ ...c }]);
    const out = spiceBars(bars, 0, 0, () => 0);
    expect(out.map((b) => b.map(sym).join(' '))).toEqual(['C', 'G', 'Am', 'F']);
  });

  it('can spice a bar at high weirdness when rng fires', () => {
    let n = 0;
    const rng = () => {
      const seq = [0, 0.3, 0, 0];
      return seq[Math.min(n++, seq.length - 1)];
    };
    const bars = parse('C, F, Am, G').map((c) => [{ ...c }]);
    const out = spiceBars(bars, 3, 0, rng);
    expect(out[1].map(sym)).toEqual(['Fm']);
  });

  it('respects allowed trick list (bass family only → pedal)', () => {
    let n = 0;
    const rng = () => {
      const seq = [0, 0.3, 0, 0];
      return seq[Math.min(n++, seq.length - 1)];
    };
    const bars = parse('C, G, Am, F').map((c) => [{ ...c }]);
    const out = spiceBars(bars, 3, 0, rng, ['pedal', 'inversion']);
    expect(sym(out[1][0])).toBe('G/C');
  });

  it('never leaves more than two chords in a bar', () => {
    const bars = [
      parse('C, Am'),
      parse('F, G'),
      parse('Dm, E'),
      parse('C, Am'),
    ];
    let n = 0;
    const rng = () => {
      const seq = [0, 0, 0.1, 0];
      return seq[n++ % seq.length];
    };
    const out = spiceBars(bars, 4, 0, rng);
    out.forEach((bar) => expect(bar.length).toBeLessThanOrEqual(2));
  });
});

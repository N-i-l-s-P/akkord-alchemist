import { describe, expect, it } from 'vitest';
import { MAX_BARS, clampChords, parse, pickPhrases } from './theory.js';

describe('parse', () => {
  it('splits on commas', () => {
    const c = parse('Am, F, Dm, E');
    expect(c.map((x) => x.name + x.q)).toEqual(['Am', 'F', 'Dm', 'E']);
  });

  it('splits on spaces when there are no commas', () => {
    const c = parse('C G Am F');
    expect(c.map((x) => x.name + x.q)).toEqual(['C', 'G', 'Am', 'F']);
  });

  it('accepts slash bass', () => {
    const [c] = parse('C/E');
    expect(c.root).toBe(0);
    expect(c.bass).toBe(4);
    expect(c.q).toBe('');
  });

  it('normalizes quality aliases', () => {
    expect(parse('Cmin')[0].q).toBe('m');
    expect(parse('C-')[0].q).toBe('m');
    expect(parse('Cmaj7')[0].q).toBe('maj7');
    expect(parse('CM7')[0].q).toBe('maj7');
  });

  it('uses sharps when the input contains #', () => {
    expect(parse('F#m, C#')[0].name).toBe('F#');
  });

  it('uses flats otherwise', () => {
    expect(parse('Bbm, Gb')[0].name).toBe('Bb');
  });

  it('throws on empty input', () => {
    expect(() => parse('   ')).toThrow('Gib mindestens einen Akkord ein.');
  });

  it('throws on unknown quality', () => {
    expect(() => parse('Cxyz')).toThrow(/Unbekannter Akkordtyp/);
  });

  it('throws on unknown token', () => {
    expect(() => parse('H')).toThrow(/Unbekannter Akkord/);
  });
});

describe('clampChords', () => {
  it('leaves short progressions alone', () => {
    const c = parse('C G Am F');
    expect(clampChords(c)).toEqual({ chords: c, truncated: false, dropped: 0 });
  });

  it('truncates above MAX_BARS and reports dropped count', () => {
    const many = Array.from({ length: MAX_BARS + 5 }, () => 'C').join(', ');
    const parsed = parse(many);
    const { chords, truncated, dropped } = clampChords(parsed);
    expect(truncated).toBe(true);
    expect(dropped).toBe(5);
    expect(chords).toHaveLength(MAX_BARS);
  });
});

describe('pickPhrases', () => {
  const seeds = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  it('returns one phrase per four bars', () => {
    expect(pickPhrases(seeds, 1)).toHaveLength(1);
    expect(pickPhrases(seeds, 2)).toHaveLength(2);
    expect(pickPhrases(seeds, 4)).toHaveLength(4);
  });

  it('avoids repeating a phrase while unused ones remain', () => {
    const out = pickPhrases(seeds, 4);
    expect(new Set(out).size).toBe(4);
  });
});

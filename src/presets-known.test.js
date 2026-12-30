import { describe, expect, it } from 'vitest';
import { KNOWN_PRESETS } from './presets.js';
import { parse, parseBars } from './theory.js';

describe('known presets', () => {
  it('offers classics and popular songs, all parseable', () => {
    expect(KNOWN_PRESETS.length).toBeGreaterThanOrEqual(12);
    expect(KNOWN_PRESETS.some((p) => p.name === 'Pachelbel Kanon')).toBe(true);
    expect(KNOWN_PRESETS.some((p) => p.name === 'Air')).toBe(true);
    for (const p of KNOWN_PRESETS) {
      expect(parseBars(p.chords.join(', '))).toHaveLength(p.chords.length);
      expect(p.bpm).toBeGreaterThan(40);
    }
  });

  it('parses split bars with two chords', () => {
    const bars = parseBars('Am+F, C, G+D');
    expect(bars).toHaveLength(3);
    expect(bars[0]).toHaveLength(2);
    expect(bars[2]).toHaveLength(2);
    expect(parse('Am+F, C')).toHaveLength(3);
  });
});

import { describe, expect, it } from 'vitest';
import { JINGLE_BELLS, JINGLE_GAIN, jingleSeconds } from './jingle.js';

describe('santa jingle', () => {
  it('plays the public-domain Jingle Bells chorus opening', () => {
    expect(JINGLE_BELLS.map((note) => note.midi)).toEqual([
      64, 64, 64, 64, 64, 64, 64, 67, 60, 62, 64,
    ]);
    expect(jingleSeconds()).toBeGreaterThan(2);
    expect(jingleSeconds()).toBeLessThan(4);
  });

  it('plays the short gag clearly above the quiet first mix', () => {
    expect(JINGLE_GAIN).toBeGreaterThanOrEqual(0.28);
  });
});

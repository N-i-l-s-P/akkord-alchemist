import { describe, expect, it } from 'vitest';
import { advanceHighlightAge, gridFill, highlightLoopDone, loopRestartAt, musicalLoopSeconds, wrapHeardSeconds } from './loop.js';

describe('seamless loop timing', () => {
  it('restarts at the score length instead of the synth fade tail', () => {
    expect(musicalLoopSeconds({ totalTime: 4.8, bars: 4, bpm: 200, bufferDuration: 5 })).toBe(4.8);
    expect(musicalLoopSeconds({ bars: 4, bpm: 200, bufferDuration: 5 })).toBe(4.8);
    expect(musicalLoopSeconds({ bufferDuration: 5 })).toBe(5);
  });

  it('schedules the next pass when the musical loop ends, not when the buffer does', () => {
    expect(loopRestartAt({ playClock: 10, playOffset: 0, loopSeconds: 4.8 })).toBe(14.8);
    expect(loopRestartAt({ playClock: 10, playOffset: 1.2, loopSeconds: 4.8 })).toBe(13.6);
  });

  it('wraps the heard position at the musical loop so the fade is not counted as extra bars', () => {
    expect(wrapHeardSeconds(4.7, 4.8, true)).toBe(4.7);
    expect(wrapHeardSeconds(4.8, 4.8, true)).toBe(0);
    expect(wrapHeardSeconds(4.95, 4.8, true)).toBeCloseTo(0.15);
    expect(wrapHeardSeconds(4.95, 4.8, false)).toBe(4.95);
  });

  it('fills the grid left to right in bar tempo', () => {
    expect(gridFill(0, 0)).toBe(0);
    expect(gridFill(2.25, 0)).toBe(1);
    expect(gridFill(2.25, 1)).toBe(1);
    expect(gridFill(2.25, 2)).toBe(0.25);
    expect(gridFill(2.25, 3)).toBe(0);
    expect(gridFill(8, 7)).toBe(1);
    expect(gridFill(Number.NaN, 0)).toBe(0);
  });

  it('ends a change highlight after one full musical loop, even across the wrap', () => {
    expect(advanceHighlightAge(0, 4.2, 4.6, 4.8)).toBeCloseTo(0.4);
    expect(advanceHighlightAge(0.4, 4.6, 0.2, 4.8)).toBeCloseTo(0.8);
    expect(highlightLoopDone(4.79, 4.8)).toBe(false);
    expect(highlightLoopDone(4.8, 4.8)).toBe(true);
  });
});

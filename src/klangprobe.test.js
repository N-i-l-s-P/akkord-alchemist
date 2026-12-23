import { describe, expect, it } from 'vitest';
import { applyGain, blindOrder, channelStats, loudnessGain } from './klangprobe.js';

describe('klangprobe loudness', () => {
  it('matches quieter and louder takes to the same RMS without clipping', () => {
    const quiet = [Float32Array.from([0.1, -0.1, 0.1, -0.1])];
    const loud = [Float32Array.from([0.4, -0.4, 0.4, -0.4])];
    const quietGain = loudnessGain(quiet, 0.08, 0.95);
    const loudGain = loudnessGain(loud, 0.08, 0.95);
    const quietMatched = channelStats(applyGain(quiet, quietGain));
    const loudMatched = channelStats(applyGain(loud, loudGain));
    expect(quietMatched.rms).toBeCloseTo(0.08, 5);
    expect(loudMatched.rms).toBeCloseTo(0.08, 5);
    expect(quietMatched.peak).toBeLessThanOrEqual(0.95);
    expect(loudMatched.peak).toBeLessThanOrEqual(0.95);
  });

  it('keeps a blind order that still contains both sources', () => {
    expect(blindOrder(['current', 'candidate'], () => 0)).toEqual(['candidate', 'current']);
    expect(blindOrder(['current', 'candidate'], () => 0.9).sort()).toEqual(['candidate', 'current']);
  });
});

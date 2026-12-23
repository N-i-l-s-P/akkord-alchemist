import { describe, expect, it } from 'vitest';
import { rollWorld } from './worlds.js';
import { tempoOf, atTempo, offsetAtTempo } from './tempo.js';

describe('one tempo per arrangement', () => {
  it('uses the audible score over stale metadata, with a fallback for old drafts', () => {
    expect(tempoOf({ abc: 'X:1\nQ:1/4=108\nK:C', bpm: 72 })).toBe(108);
    expect(tempoOf({ bpm: 88 })).toBe(88);
    expect(tempoOf({ abc: 'Q: 1/4 = 96' })).toBe(96);
  });

  it('only changes the tempo line, including in manually edited music', () => {
    const idea = rollWorld('mitternacht', { bpm: 70 });
    const abc = idea.abc + '% custom ending\n';
    const edit = atTempo(abc, 112);
    expect(edit).toBe(abc.replace('Q:1/4=70', 'Q:1/4=112'));
    expect(tempoOf({ abc: edit })).toBe(112);
    expect(tempoOf(idea)).toBe(70);
    expect(atTempo('X:1\nK:C\nC4|', 86)).toBe('X:1\nQ:1/4=86\nK:C\nC4|');
  });

  it('keeps the musical position for playback, pause and comparison, wrapping shorter loops', () => {
    expect(offsetAtTempo(8, 60, 120, 4)).toBe(4);
    expect(offsetAtTempo(4, 120, 60, 4)).toBe(8);
    expect(offsetAtTempo(10, 120, 60, 4)).toBe(4);
    expect(offsetAtTempo(0, 96, 66, 8)).toBe(0);
  });
});

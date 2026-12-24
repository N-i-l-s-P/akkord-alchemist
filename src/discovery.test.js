import { describe, expect, it } from 'vitest';
import { applyEmotion } from './emotions.js';
import { discoveryChanged, groovePartAt, heardDiscovery, rememberStart, waveformDense } from './discovery.js';
import { rollWorld } from './worlds.js';

const idea = () => rememberStart(rollWorld('mitternacht', { bpm: 70, tonicPc: 9, random: () => 0.2 }));

describe('discovery comparison', () => {
  it('keeps the first hearing as the original after a feeling changes the idea', () => {
    const start = idea();
    const next = rememberStart(applyEmotion(start, 'melancholischer').take);
    expect(discoveryChanged(start)).toBe(false);
    expect(discoveryChanged(next)).toBe(true);
    expect(next.start.abc).toBe(start.abc);
    expect(heardDiscovery(next, 'origin').abc).toBe(start.abc);
    expect(heardDiscovery(next, 'edit').abc).toBe(next.abc);
    expect(next.abc).not.toBe(start.abc);
  });

  it('repeats the four groove parts across a longer song form', () => {
    const groove = [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }];
    expect(groovePartAt(groove, 0)).toEqual({ id: 0 });
    expect(groovePartAt(groove, 7)).toEqual({ id: 1 });
    expect(groovePartAt(groove, 16)).toEqual({ id: 0 });
    expect(groovePartAt(groove, 31)).toEqual({ id: 3 });
    expect(groovePartAt(groove, 39)).toEqual({ id: 1 });
  });

  it('uses a dense waveform layout once a song form is longer than eight bars', () => {
    expect(waveformDense(8)).toBe(false);
    expect(waveformDense(32)).toBe(true);
    expect(waveformDense(40)).toBe(true);
  });
});

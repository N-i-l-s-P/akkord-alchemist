import { describe, expect, it } from 'vitest';
import { applyEmotion } from './emotions.js';
import { discoveryChanged, heardDiscovery, rememberStart } from './discovery.js';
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
});

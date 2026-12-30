import { describe, expect, it } from 'vitest';
import { rollWorld } from './worlds.js';
import { tempoOf } from './tempo.js';
import { applyEmotion, changedBarIndexes, emotionChangedBars, EMOTIONS, emotionLevel, emotionsAtOriginal, MAX_EMOTION_STEPS, nextSwitchAt, undoEmotion } from './emotions.js';

const idea = (id = 'aufbruch') => {
  const take = rollWorld(id, { bpm: 112, tonicPc: 0, random: () => 0.2 });
  return { ...take, locks: [], emotions: {} };
};

const roots = (take) => take.bars.map((bar) => bar.map((chord) => chord.root).join('/')).join('|');

describe('emotional editing', () => {
  it('offers the eight agreed feelings', () => {
    expect(EMOTIONS.map((item) => item.label)).toEqual([
      'Melancholischer', 'Hoffnungsvoller', 'Verträumter', 'Dramatischer',
      'Grooviger', 'Intimer', 'Epischer', 'Überraschender',
    ]);
    expect(MAX_EMOTION_STEPS).toBe(3);
  });

  it('makes a melancholic step audible while keeping tempo and the chord roots', () => {
    const start = idea();
    const next = applyEmotion(start, 'melancholischer');
    expect(next.changed).toBe(true);
    expect(next.take.bpm).toBe(112);
    expect(tempoOf(next.take)).toBe(112);
    expect(next.take.abc).toContain('Q:1/4=112');
    expect(next.take.abc).not.toBe(start.abc);
    expect(roots(next.take)).toBe(roots(start));
    expect(emotionLevel(next.take, 'melancholischer')).toBe(1);
    expect(start.abc).toBe(idea().abc);
  });

  it('leaves locked bars untouched', () => {
    const start = idea();
    const locked = start.bars[0].map((chord) => ({ ...chord }));
    start.locks = [[0, locked]];
    const next = applyEmotion(start, 'melancholischer');
    expect(next.take.bars[0]).toEqual(locked);
    expect(next.take.locks[0][1]).toEqual(locked);
  });

  it('intensifies the same feeling for three steps and then stops', () => {
    let take = idea();
    const heard = [];
    for (let step = 1; step <= 3; step++) {
      const next = applyEmotion(take, 'vertraeumter');
      expect(next.changed).toBe(true);
      expect(emotionLevel(next.take, 'vertraeumter')).toBe(step);
      expect(next.take.abc).not.toBe(take.abc);
      heard.push(next.take.abc);
      take = next.take;
    }
    const stopped = applyEmotion(take, 'verträumter');
    expect(stopped.changed).toBe(false);
    expect(emotionLevel(stopped.take, 'vertraeumter')).toBe(3);
    expect(stopped.take.abc).toBe(take.abc);
    expect(new Set(heard).size).toBe(3);
  });

  it('colours the whole progression on the first click, not one bar at a time', () => {
    for (const id of ['melancholischer', 'hoffnungsvoller', 'vertraeumter', 'dramatischer', 'intimer', 'epischer', 'ueberraschender']) {
      const start = idea();
      const next = applyEmotion(start, id);
      expect(next.changed).toBe(true);
      expect(changedBarIndexes(start.bars, next.take.bars).length)
        .toBeGreaterThanOrEqual(Math.ceil(start.bars.length / 2));
    }
  });

  it('keeps every feeling step audible across all three levels', () => {
    for (const id of ['melancholischer', 'hoffnungsvoller', 'vertraeumter', 'dramatischer', 'intimer', 'epischer', 'ueberraschender']) {
      let take = idea();
      for (let step = 1; step <= 3; step++) {
        const next = applyEmotion(take, id);
        expect(next.changed).toBe(true);
        expect(changedBarIndexes(take.bars, next.take.bars).length).toBeGreaterThan(0);
        take = next.take;
      }
    }
  });

  it('makes grooviger syncopated and denser at every step', () => {
    const hits = (take) => take.groove.reduce(
      (sum, sec) => sum + [...sec.up + sec.bass].filter((ch) => 'x0123RFOA'.includes(ch)).length, 0);
    let take = idea('mitternacht');
    const counts = [];
    for (let step = 1; step <= 3; step++) {
      const next = applyEmotion(take, 'grooviger');
      expect(next.changed).toBe(true);
      // Syncopation: hits land on offbeats, bass anticipates the next bar.
      expect(next.take.groove.some((sec) => sec.up[1] === 'x' || sec.up[3] === 'x')).toBe(true);
      expect(next.take.groove.every((sec) => sec.bass.endsWith('A'))).toBe(true);
      counts.push(hits(next.take));
      take = next.take;
    }
    expect(counts[0]).toBeGreaterThan(24);
    expect(counts[1]).toBeGreaterThan(counts[0]);
    expect(counts[2]).toBeGreaterThan(counts[1]);
  });

  it('makes grooviger denser without changing the tempo', () => {
    const start = idea('mitternacht');
    const next = applyEmotion(start, 'grooviger');
    expect(next.changed).toBe(true);
    expect(tempoOf(next.take)).toBe(tempoOf(start));
    expect(next.take.bpm).toBe(start.bpm);
    expect(JSON.stringify(next.take.groove)).not.toBe(JSON.stringify(start.groove));
    expect(roots(next.take)).toBe(roots(start));
  });

  it('lets different feelings combine', () => {
    const sad = applyEmotion(idea(), 'melancholischer').take;
    const both = applyEmotion(sad, 'grooviger');
    expect(both.changed).toBe(true);
    expect(emotionLevel(both.take, 'melancholischer')).toBe(1);
    expect(emotionLevel(both.take, 'grooviger')).toBe(1);
    expect(JSON.stringify(both.take.groove)).not.toBe(JSON.stringify(sad.groove));
    expect(tempoOf(both.take)).toBe(112);
  });

  it('changes only chords, never instrument, register, bass sound or groove', () => {
    const start = idea();
    for (const id of ['melancholischer', 'hoffnungsvoller', 'vertraeumter', 'dramatischer', 'intimer', 'epischer', 'ueberraschender']) {
      const next = applyEmotion(start, id);
      expect(next.changed).toBe(true);
      expect(next.take.bars.map((bar) => bar.map((chord) => chord.q).join('/')).join('|'))
        .not.toBe(start.bars.map((bar) => bar.map((chord) => chord.q).join('/')).join('|'));
      expect(next.take.program).toBe(start.program);
      expect(next.take.bassProgram).toBe(start.bassProgram);
      expect(next.take.lage).toBe(start.lage);
      expect(JSON.stringify(next.take.groove)).toBe(JSON.stringify(start.groove));
      expect(tempoOf(next.take)).toBe(112);
    }
  });

  it('lets grooviger change the rhythm without changing the sound', () => {
    const start = idea('mitternacht');
    const next = applyEmotion(start, 'grooviger');
    expect(JSON.stringify(next.take.groove)).not.toBe(JSON.stringify(start.groove));
    expect(next.take.program).toBe(start.program);
    expect(next.take.bassProgram).toBe(start.bassProgram);
    expect(next.take.lage).toBe(start.lage);
    expect(next.take.bars).toEqual(start.bars);
  });

  it('undoes an earlier feeling after another feeling was applied', () => {
    const start = idea();
    const sad = applyEmotion(start, 'melancholischer').take;
    const both = applyEmotion(sad, 'hoffnungsvoller').take;
    const undoneSad = undoEmotion(both, 'melancholischer');
    expect(undoneSad.changed).toBe(true);
    expect(emotionLevel(undoneSad.take, 'melancholischer')).toBe(0);
    expect(emotionLevel(undoneSad.take, 'hoffnungsvoller')).toBe(1);
    expect(undoneSad.take.bars).not.toEqual(start.bars);
    const undoneHope = undoEmotion(undoneSad.take, 'hoffnungsvoller');
    expect(undoneHope.changed).toBe(true);
    expect(emotionLevel(undoneHope.take, 'hoffnungsvoller')).toBe(0);
    expect(undoneHope.take.bars).toEqual(start.bars);
  });

  it('knows when undo has brought every feeling back to original', () => {
    const start = idea();
    expect(emotionsAtOriginal(start)).toBe(true);
    const sad = applyEmotion(start, 'melancholischer').take;
    expect(emotionsAtOriginal(sad)).toBe(false);
    expect(emotionsAtOriginal(undoEmotion(sad, 'melancholischer').take)).toBe(true);
  });

  it('undoes one step of a feeling and lets the next click choose another chord change', () => {
    const start = idea();
    const first = applyEmotion(start, 'melancholischer');
    const undone = undoEmotion(first.take, 'melancholischer');
    expect(undone.changed).toBe(true);
    expect(emotionLevel(undone.take, 'melancholischer')).toBe(0);
    expect(undone.take.bars).toEqual(start.bars);
    expect(undone.take.program).toBe(start.program);
    const again = applyEmotion(undone.take, 'melancholischer');
    expect(again.changed).toBe(true);
    expect(again.take.bars).not.toEqual(first.take.bars);
    expect(again.take.program).toBe(start.program);
  });

  it('keeps every bar changed by successive feelings highlighted against the pre-emotion idea', () => {
    const start = idea();
    const sad = applyEmotion(start, 'melancholischer').take;
    const both = applyEmotion(sad, 'vertraeumter').take;
    const latest = changedBarIndexes(sad.bars, both.bars);
    const cumulative = emotionChangedBars(both);
    expect(cumulative).toEqual(changedBarIndexes(start.bars, both.bars));
    expect(cumulative.length).toBeGreaterThan(0);
    expect(latest.every((index) => cumulative.includes(index))).toBe(true);
    const groovier = applyEmotion(both, 'grooviger').take;
    expect(emotionChangedBars(groovier)).toEqual(cumulative);
    expect(emotionChangedBars(undoEmotion(both, 'vertraeumter').take)).toEqual(changedBarIndexes(start.bars, sad.bars));
    expect(emotionChangedBars(start)).toEqual([]);
  });

  it('reports which bars changed after an emotion step', () => {
    const start = idea();
    const next = applyEmotion(start, 'melancholischer');
    const changed = changedBarIndexes(start.bars, next.take.bars);
    expect(changed.length).toBeGreaterThan(0);
    expect(changed.every((index) => JSON.stringify(start.bars[index]) !== JSON.stringify(next.take.bars[index]))).toBe(true);
    expect(changedBarIndexes(start.bars, start.bars)).toEqual([]);
    const groovier = applyEmotion(start, 'grooviger');
    expect(changedBarIndexes(start.bars, groovier.take.bars)).toEqual([]);
  });

  it('keeps the current chord playing until the next chord or bar boundary', () => {
    const bars = [[{ root: 0 }], [{ root: 5 }, { root: 7 }], [{ root: 9 }], [{ root: 0 }]];
    expect(nextSwitchAt(1, 60, bars)).toBe(4);
    expect(nextSwitchAt(4.5, 60, bars)).toBe(6);
    expect(nextSwitchAt(6, 60, bars)).toBe(8);
    expect(nextSwitchAt(15, 60, bars)).toBe(16);
    expect(nextSwitchAt(16, 60, bars)).toBe(20);
  });
});

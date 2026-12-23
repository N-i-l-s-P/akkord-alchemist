import { describe, expect, it } from 'vitest';
import { groove, newGroove } from './groove.js';
import { parse, sym } from './theory.js';
import { parseStore, serializeStore } from './keeper.js';
import { createReturnPoints, draftPreview, exportContext, heardGrid, repeatsEditTap } from './workbench.js';

const draft = (abc, bpm = 96) => ({
  abc, bpm, bars: [parse('Am F')], locks: [[0, parse('Am F')]],
  groove: [{ up: 'x-------' }], variants: [{ bars: [parse('Am F')] }],
});

describe('return points', () => {
  it('ignores a second tap on a control sliding under Edit, not keyboard or deliberate actions', () => {
    const first = { detail: 1, clientX: 180, clientY: 668, timeStamp: 2000 };
    expect(repeatsEditTap(first, { ...first, detail: 2, timeStamp: 2100 })).toBe(true);
    expect(repeatsEditTap(first, { ...first, clientX: 183, timeStamp: 2180 })).toBe(true);
    expect(repeatsEditTap(first, { ...first, detail: 0 })).toBe(false);
    expect(repeatsEditTap(first, { ...first, clientX: 110 })).toBe(false);
    expect(repeatsEditTap(first, { ...first, timeStamp: 2900 })).toBe(false);
  });

  it('keeps an independent first take and a reversible edit, including manual changes', () => {
    const points = createReturnPoints();
    const first = draft('start');
    points.begin(first);
    first.variants[0].bars[0][0].q = 'm7';
    first.locks[0][1].pop();
    first.groove[0].up = 'x-x-x-x-';
    const edited = { ...first, abc: 'custom ABC', bpm: 140, briefText: 'custom brief' };
    const returned = points.restoreStart(edited);
    expect(returned).toEqual(draft('start'));
    returned.bars[0].pop();
    expect(points.start()).toEqual(draft('start'));
    expect(points.swap(returned)).toEqual(edited);
    expect(points.swap(edited)).toEqual(returned);
  });

  it('keeps the right start per idea through switching, saving and reloading without nested history', () => {
    const points = createReturnPoints();
    points.begin(draft('A'));
    const edit = points.attach(draft('A2'));
    points.begin(draft('B'), edit);
    expect(points.start().abc).toBe('B');
    expect(points.swap(draft('B2')).abc).toBe('A2');
    expect(points.start().abc).toBe('A');
    const { keepers } = parseStore(serializeStore({ keepers: [points.attach(edit)] }));
    const fresh = createReturnPoints();
    fresh.begin(keepers[0]);
    expect(fresh.start().abc).toBe('A');
    expect(fresh.start().origin).toBeUndefined();
    expect(fresh.hasPrevious()).toBe(false);
  });

  it('restores a saved origin and previous take without chaining history', () => {
    const points = createReturnPoints();
    points.restore(draft('start'), draft('edit'));
    expect(points.start()).toEqual(draft('start'));
    expect(points.previous()).toEqual(draft('edit'));
    points.reset();
    expect(points.start()).toBeNull();
    expect(points.hasPrevious()).toBe(false);
  });
});

describe('heard grid', () => {
  it('shows the original chords while Original is selected and the edit otherwise', () => {
    const origin = { bars: [parse('Gmadd9')] };
    const edit = { bars: [parse('Gm9')] };
    expect(heardGrid('origin', origin, edit)).toBe(origin);
    expect(heardGrid('edit', origin, edit)).toBe(edit);
    expect(heardGrid('origin', null, edit)).toBe(edit);
  });
});

describe('draft preview', () => {
  it('plays the entire progression on piano without changing groove, spelling or locks', () => {
    newGroove('mittel');
    const before = structuredClone(groove);
    const [sharp] = parse('C/G#');
    const locks = new Map([[1, parse('C# G#')]]);
    const { abc, truncated } = draftPreview('Am, F, C, G, F', 111, locks);
    expect(truncated).toBe(false);
    expect(abc).toContain('Q:1/4=111');
    expect(abc.match(/"[^"]+"/g)).toEqual(['"Am"', '"C#"', '"G#"', '"C"', '"G"', '"F"']);
    expect(abc).not.toMatch(/%%MIDI program [1-9]/);
    expect(groove).toEqual(before);
    expect(sym(sharp)).toBe('C/G#');
    expect(() => draftPreview('???', 80)).toThrow();
    expect(sym(sharp)).toBe('C/G#');
    expect(draftPreview('C '.repeat(70), 80).truncated).toBe(true);
  });
});

it('identifies the export source and avoids ambiguous briefs for a ZIP', () => {
  expect(exportContext([]).label).toContain('Keine');
  expect(exportContext([{ id: 'live', name: 'Original' }]).label).toContain('Aktuell');
  const a = { id: 'a', name: 'Refrain' };
  expect(exportContext([a]).brief).toBe(a);
  const zip = exportContext([a, { id: 'b', name: 'Bridge' }]);
  expect(zip.label).toMatch(/ZIP.*Refrain.*Bridge/);
  expect(zip.brief).toBeNull();
});

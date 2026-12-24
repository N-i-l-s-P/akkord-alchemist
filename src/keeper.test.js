import { describe, expect, it } from 'vitest';
import {
  MAX_KEEPERS,
  addKeeper,
  assignCompare,
  exportTargets,
  keeperLabel,
  keeperStatus,
  lastThrows,
  mergeKeepers,
  mixKeepers,
  pickMergePair,
  parseStore,
  pushThrow,
  renameKeeper,
  selectedKeepers,
  serializeStore,
  setSelected,
} from './keeper.js';

function item(id, extra = {}) {
  return {
    id,
    name: extra.name || 'Original',
    abc: extra.abc || 'X:1\nK:C\nC',
    program: extra.program || '0',
    bassProgram: extra.bassProgram || 'same',
    lage: extra.lage || 'kompakt',
    bpm: extra.bpm ?? 96,
    selected: extra.selected ?? false,
    bars: extra.bars || [[{ root: 0, q: '', bass: null, name: 'C' }]],
    groove: extra.groove || [{ up: 'x-x-x-x-', alt: 'x.x.x.x.', bass: 'R...R...', fill: 'x-x-x-x-', dyn: '!mf!' }],
    briefText: extra.briefText || 'Brief A',
    ideaText: extra.ideaText || 'Idee A',
    style: extra.style || 'pop',
    mut: extra.mut ?? 2,
    movement: extra.movement || 'mix',
    compare: extra.compare ?? null,
  };
}

describe('addKeeper', () => {
  it('distinguishes later edits without changing the saved original or its notes', () => {
    const original = item('original', { name: 'Mitternacht 01' });
    const edited = { ...original, id: 'edit', abc: 'X:2', origin: original };
    const list = addKeeper(addKeeper([original], edited), { ...edited, id: 'edit2', abc: 'X:3' });
    expect(list.map(k => k.name)).toEqual(['Mitternacht 01 · 3', 'Mitternacht 01 · 2', 'Mitternacht 01']);
    expect(list[1].abc).toBe('X:2');
    expect(list[1].origin.name).toBe('Mitternacht 01');
  });

  it('recognizes a heard take across renames, but allows a changed arrangement or brief', () => {
    const take = item('a');
    const saved = [item('b', { name: 'Eigener Name', compare: 'a', selected: true })];
    expect(keeperStatus(saved, take)).toBe('saved');
    expect(keeperStatus(saved, { ...take, program: '4' })).toBe('new');
    expect(keeperStatus(saved, { ...take, bpm: 112 })).toBe('new');
    expect(keeperStatus(saved, { ...take, briefText: undefined, ideaText: undefined })).toBe('saved');
    expect(keeperStatus(saved, { ...take, abc: 'X:2' })).toBe('new');
    expect(keeperStatus(saved, { ...take, briefText: 'Geändert' })).toBe('new');
    expect(keeperStatus(saved, null)).toBe('empty');
  });

  it('distinguishes a full list from a duplicate without discarding older hearts', () => {
    const full = Array.from({ length: MAX_KEEPERS }, (_, i) => item(String(i), { abc: `X:${i}` }));
    expect(keeperStatus(full, item('new'))).toBe('full');
    expect(keeperStatus(full, full[0])).toBe('saved');
    expect(full).toHaveLength(MAX_KEEPERS);
  });

  it('prepends and caps at MAX_KEEPERS by dropping the oldest', () => {
    let list = [];
    for (let i = 1; i <= MAX_KEEPERS + 2; i++) {
      list = addKeeper(list, item(String(i), { name: 'V' + i }));
    }
    expect(list).toHaveLength(MAX_KEEPERS);
    expect(list[0].id).toBe(String(MAX_KEEPERS + 2));
    expect(list.at(-1).id).toBe('3');
  });
});

describe('selection', () => {
  it('toggles selected flags and lists selected items', () => {
    let list = [item('a'), item('b'), item('c')];
    list = setSelected(list, 'b', true);
    list = setSelected(list, 'c', true);
    expect(selectedKeepers(list).map((k) => k.id)).toEqual(['b', 'c']);
    list = setSelected(list, 'b', false);
    expect(selectedKeepers(list).map((k) => k.id)).toEqual(['c']);
  });
});

describe('exportTargets', () => {
  it('uses selected keepers, else the live draft', () => {
    const live = item('live', { name: 'Live' });
    expect(exportTargets([], live)).toEqual([live]);
    const list = [item('a', { selected: true }), item('b')];
    expect(exportTargets(list, live).map((k) => k.id)).toEqual(['a']);
  });
});

describe('keeperLabel', () => {
  it('builds a short readable label', () => {
    expect(keeperLabel({ name: 'Mehr Farbe', bpm: 104, program: '0' })).toMatch(/Mehr Farbe/);
    expect(keeperLabel({ name: 'Mehr Farbe', bpm: 104, program: '0' })).toMatch(/104/);
  });
});

describe('renameKeeper', () => {
  it('renames one keeper and leaves the others', () => {
    const list = [item('a', { name: 'Refrain' }), item('b', { name: 'Strophe' })];
    const next = renameKeeper(list, 'a', 'Dunkler Refrain');
    expect(next[0].name).toBe('Dunkler Refrain');
    expect(next[1].name).toBe('Strophe');
    expect(list[0].name).toBe('Refrain');
  });

  it('carries the new name into notes, origin and a colliding title', () => {
    const origin = item('origin', { name: 'Mitternacht 01', abc: 'X:1\nT:Mitternacht 01\nK:C\nC' });
    const list = [
      { ...item('a', { name: 'Mitternacht 01', abc: 'X:1\nT:Mitternacht 01\nK:C\nC' }), origin },
      item('b', { name: 'Nachtfahrt' }),
    ];
    const next = renameKeeper(list, 'a', 'Nachtfahrt');
    expect(next[0].name).toBe('Nachtfahrt · 2');
    expect(next[0].abc).toContain('T:Nachtfahrt · 2\n');
    expect(next[0].origin.name).toBe('Nachtfahrt · 2');
    expect(next[0].origin.abc).toContain('T:Nachtfahrt · 2\n');
    expect(next[1].name).toBe('Nachtfahrt');
    expect(keeperStatus(next, origin)).toBe('saved');
  });
});

describe('assignCompare', () => {
  it('keeps only one A and one B slot', () => {
    let list = [item('a'), item('b'), item('c')];
    list = assignCompare(list, 'a', 'a');
    list = assignCompare(list, 'b', 'b');
    list = assignCompare(list, 'c', 'a');
    expect(list.find((k) => k.id === 'c').compare).toBe('a');
    expect(list.find((k) => k.id === 'a').compare).toBe(null);
    expect(list.find((k) => k.id === 'b').compare).toBe('b');
  });
});

describe('mergeKeepers', () => {
  it('takes chords from A, groove from B, and sound from the chosen side', () => {
    const a = item('a', {
      name: 'Loop A',
      bars: [[{ root: 9, q: 'm', bass: null, name: 'A' }]],
      program: '0',
      lage: 'kompakt',
      groove: [{ up: 'x-------', alt: 'x-------', bass: 'R-------', fill: 'x-------', dyn: '!p!' }],
      briefText: 'Brief A',
    });
    const b = item('b', {
      name: 'Loop B',
      bars: [[{ root: 5, q: '', bass: null, name: 'F' }]],
      program: '48',
      lage: 'weit',
      bassProgram: '33',
      bpm: 110,
      groove: [{ up: 'x.x.x.x.', alt: 'x.x.x.x.', bass: 'R.R.R.R.', fill: 'x.x.x.x.', dyn: '!f!' }],
      briefText: 'Brief B',
    });
    const merged = mergeKeepers(a, b, { soundFrom: 'b', id: 'm1' });
    expect(merged.bars[0][0].name).toBe('A');
    expect(merged.groove[0].up).toBe('x.x.x.x.');
    expect(merged.program).toBe('48');
    expect(merged.lage).toBe('weit');
    expect(merged.bassProgram).toBe('33');
    expect(merged.bpm).toBe(110);
    expect(merged.name).toMatch(/Loop A/);
    expect(merged.name).toMatch(/Loop B/);
    expect(a.bars[0][0].name).toBe('A');
    expect(b.groove[0].up).toBe('x.x.x.x.');
  });
});

describe('random merge', () => {
  it('picks two different complete ideas', () => {
    const list = [item('a'), item('b'), item('c', { bars: [], groove: [] }), item('d')];
    const pair = pickMergePair(list, () => 0);
    expect(pair).toHaveLength(2);
    expect(pair[0].id).not.toBe(pair[1].id);
    expect(pair.map((k) => k.id).sort()).toEqual(['a', 'b']);
  });

  it('returns null when fewer than two complete ideas exist', () => {
    expect(pickMergePair([item('a'), item('b', { groove: [] })], () => 0)).toBe(null);
  });

  it('mixes chords, groove and sound from the two ideas', () => {
    const a = item('a', {
      name: 'Loop A',
      bars: [[{ root: 9, q: 'm', bass: null, name: 'A' }]],
      program: '0',
      lage: 'kompakt',
      groove: [{ up: 'x-------', alt: 'x-------', bass: 'R-------', fill: 'x-------', dyn: '!p!' }],
    });
    const b = item('b', {
      name: 'Loop B',
      bars: [[{ root: 5, q: '', bass: null, name: 'F' }]],
      program: '48',
      lage: 'weit',
      bassProgram: '33',
      bpm: 110,
      groove: [{ up: 'x.x.x.x.', alt: 'x.x.x.x.', bass: 'R.R.R.R.', fill: 'x.x.x.x.', dyn: '!f!' }],
    });
    const rolls = [0.9, 0.1];
    const mixed = mixKeepers(a, b, { random: () => rolls.shift() ?? 0, id: 'm2' });
    expect(mixed.bars[0][0].name).toBe('F');
    expect(mixed.groove[0].up).toBe('x-------');
    expect(mixed.program).toBe('48');
    expect(mixed.name).toMatch(/Loop A/);
    expect(mixed.name).toMatch(/Loop B/);
    expect(a.bars[0][0].name).toBe('A');
    expect(b.program).toBe('48');
  });
});

describe('store', () => {
  it('roundtrips keepers and last throws', () => {
    const keepers = [item('a', { name: 'Gemerkt' })];
    const throws = [item('t1', { name: 'Wurf' })];
    const json = serializeStore({ keepers, throws });
    const back = parseStore(json);
    expect(back.keepers[0].name).toBe('Gemerkt');
    expect(back.keepers[0].bars[0][0].name).toBe('C');
    expect(back.throws[0].name).toBe('Wurf');
  });

  it('returns empty lists for broken JSON', () => {
    expect(parseStore('nope')).toEqual({ keepers: [], throws: [] });
  });
});

describe('lastThrows', () => {
  it('keeps the newest five throws', () => {
    let list = [];
    for (let i = 1; i <= 7; i++) list = pushThrow(list, item(String(i), { name: 'W' + i }));
    expect(list).toHaveLength(5);
    expect(list.map((t) => t.name)).toEqual(['W7', 'W6', 'W5', 'W4', 'W3']);
  });
});

import { describe, expect, it } from 'vitest';
import {
  MAX_KEEPERS,
  addKeeper,
  exportTargets,
  keeperLabel,
  selectedKeepers,
  setSelected,
} from './keeper.js';

function item(id, extra = {}) {
  return {
    id,
    name: extra.name || 'Original',
    abc: extra.abc || 'X:1\nK:C\nC',
    program: extra.program || '0',
    bpm: extra.bpm ?? 96,
    selected: extra.selected ?? false,
  };
}

describe('addKeeper', () => {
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

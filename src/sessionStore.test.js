import { describe, expect, it } from 'vitest';
import { createSession } from './session.js';
import { bootLibrary, createMemoryStore } from './sessionStore.js';

describe('session store', () => {
  it('saves, lists and deletes sessions and remembers the active id', async () => {
    const store = createMemoryStore();
    const a = createSession('A', 1);
    const b = createSession('B', 2);
    await store.put(a);
    await store.put(b);
    await store.setActive(b.id);
    expect((await store.list()).map((s) => s.name).sort()).toEqual(['A', 'B']);
    expect(await store.getActive()).toBe(b.id);
    await store.remove(a.id);
    expect((await store.get(a.id))).toBeNull();
    expect((await store.list()).map((s) => s.id)).toEqual([b.id]);
  });

  it('boots a migrated library when the store is empty', async () => {
    const store = createMemoryStore();
    const lib = await bootLibrary(store, {
      legacyJson: JSON.stringify({ keepers: [{ id: 'k', name: 'Alt', abc: 'X:1', bars: [[{ root: 0, q: '', name: 'C' }]] }], throws: [] }),
    });
    expect(lib.sessions[0].keepers[0].name).toBe('Alt');
    expect(await store.getActive()).toBe(lib.activeId);
  });
});

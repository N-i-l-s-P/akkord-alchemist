import { describe, expect, it } from 'vitest';
import {
  SESSION_EXT,
  backupLabel,
  createSession,
  emptyLibrary,
  migrateLibrary,
  parseLibrary,
  parseSessionFile,
  renameSession,
  serializeLibrary,
  serializeSessionFile,
  sessionFileName,
  nextIdeaName,
  upsertSession,
} from './session.js';
import { previousDiscovery } from './discovery.js';

const take = (name) => ({
  id: name,
  name,
  abc: `X:1\nT:${name}\nK:C\nC`,
  bpm: 96,
  bars: [[{ root: 0, q: '', bass: null, name: 'C' }]],
});

describe('session model', () => {
  it('retraces world ideas across edits without changing their order or losing the cursor on reload', () => {
    const s = createSession();
    const idea = name => ({ ...take(name), variants: [{ worldId: 'mitternacht' }] });
    s.throws = [idea('03'), { ...idea('edit'), origin: take('origin') }, idea('02'), idea('01')];
    s.discovering = true;
    s.discoveryIndex = 2;
    const restored = parseSessionFile(serializeSessionFile(s));
    const list = restored.throws;
    expect(previousDiscovery(list, list[0])).toBe(list[2]);
    expect(previousDiscovery(list, list[restored.discoveryIndex])).toBe(list[3]);
    expect(previousDiscovery(list, list[3])).toBeUndefined();
    expect(list.map(t => t.name)).toEqual(['03', 'edit', '02', '01']);
  });

  it('repairs conflicting tempo metadata on old ideas and originals from their score', () => {
    const s = createSession();
    s.live = { ...take('edit'), abc: 'X:1\nQ:1/4=110\nK:C' };
    s.keepers = [{ ...s.live, origin: { ...take('start'), abc: 'X:1\nQ:1/4=68\nK:C' } }];
    const restored = parseSessionFile(serializeSessionFile(s));
    expect(restored.live.bpm).toBe(110);
    expect(restored.keepers[0].bpm).toBe(110);
    expect(restored.keepers[0].origin.bpm).toBe(68);
    expect(s.live.bpm).toBe(96);
  });

  it('numbers every new idea by world and session even after throws expire or ideas are removed', () => {
    const s = createSession();
    const night = { id: 'mitternacht', label: 'Mitternacht' };
    expect(nextIdeaName(s, night)).toBe('Mitternacht 01');
    expect(nextIdeaName(s, { id: 'aufbruch', label: 'Aufbruch' })).toBe('Aufbruch 01');
    expect(nextIdeaName(s, night)).toBe('Mitternacht 02');
    const restored = parseSessionFile(serializeSessionFile(s));
    expect(nextIdeaName(restored, night, [take('Mitternacht 03')])).toBe('Mitternacht 04');
    expect(nextIdeaName(createSession(), night)).toBe('Mitternacht 01');
    expect(restored.keepers).toEqual([]);
    expect(restored.live).toBeNull();
  });

  it('roundtrips discovery without replacing an edit and accepts old files', () => {
    const s = createSession();
    s.live = take('Bearbeitung');
    s.throws = [take('Entdeckung')];
    s.favoriteWorlds = ['mitternacht'];
    s.discovering = true;
    const back = parseSessionFile(serializeSessionFile(s));
    expect(back.favoriteWorlds).toEqual(s.favoriteWorlds);
    expect(back.discovering).toBe(true);
    expect(back.live.name).toBe('Bearbeitung');
    expect(back.throws[0].name).toBe('Entdeckung');
    const old = JSON.parse(serializeSessionFile(s));
    delete old.favoriteWorlds;
    delete old.ideaNumbers;
    delete old.discovering;
    expect(parseSessionFile(old)).toMatchObject({ favoriteWorlds: [], ideaNumbers: {}, discovering: false });
  });

  it('creates an empty named session', () => {
    const session = createSession('Refrain', 1_700_000_000_000);
    expect(session.name).toBe('Refrain');
    expect(session.keepers).toEqual([]);
    expect(session.throws).toEqual([]);
    expect(session.live).toBeNull();
    expect(session.backedUpAt).toBeNull();
  });

  it('keeps library entries independent after rename and save', () => {
    let lib = emptyLibrary();
    const first = createSession('A', 1);
    first.keepers = [take('Idee')];
    lib = upsertSession(lib, first);
    lib = renameSession(lib, first.id, 'Dunkler Refrain');
    const back = parseLibrary(serializeLibrary(lib));
    expect(back.sessions[0].name).toBe('Dunkler Refrain');
    expect(back.sessions[0].keepers[0].name).toBe('Idee');
    expect(lib.sessions[0].name).toBe('Dunkler Refrain');
  });

  it('migrates the old keeper store into one session', () => {
    const lib = migrateLibrary(
      JSON.stringify({ keepers: [take('Alt')], throws: [take('Wurf')] }),
      null,
    );
    expect(lib.sessions).toHaveLength(1);
    expect(lib.sessions[0].keepers[0].name).toBe('Alt');
    expect(lib.sessions[0].throws[0].name).toBe('Wurf');
    expect(lib.activeId).toBe(lib.sessions[0].id);
  });
});

describe('session files', () => {
  it('roundtrips one session as .alchi', () => {
    const session = createSession('Bridge', 2);
    session.live = take('Live');
    session.origin = take('Start');
    const json = serializeSessionFile(session);
    const back = parseSessionFile(json);
    expect(back.name).toBe('Bridge');
    expect(back.live.name).toBe('Live');
    expect(back.origin.name).toBe('Start');
    expect(sessionFileName(session)).toBe(`bridge.${SESSION_EXT}`);
  });

  it('rejects unrelated files', () => {
    expect(parseSessionFile('{"keepers":[]}')).toBeNull();
    expect(parseLibrary('nope')).toEqual(emptyLibrary());
  });
});

describe('backupLabel', () => {
  it('names a missing backup and a saved one', () => {
    expect(backupLabel(null)).toBe('Noch kein Datei-Backup');
    expect(backupLabel('2026-12-23T09:57:00.000Z')).toMatch(/Backup/);
  });
});

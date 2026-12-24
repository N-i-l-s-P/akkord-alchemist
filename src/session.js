import { cloneKeeper, MAX_KEEPERS, MAX_THROWS, parseStore } from './keeper.js';
import { tempoOf } from './tempo.js';

export const SESSION_VERSION = 1;
export const SESSION_EXT = 'alchi';
export const LIBRARY_KEY = 'akkord-alchemist-library';
export const LEGACY_STORE_KEY = 'akkord-alchemist-workbench';

function cloneTake(item) {
  if (!item) return null;
  const next = cloneKeeper(item);
  if (item.abc) next.bpm = tempoOf(item);
  if (item.emotions) next.emotions = { ...item.emotions };
  if (item.origin) {
    next.origin = cloneKeeper(item.origin);
    if (item.origin.abc) next.origin.bpm = tempoOf(item.origin);
    delete next.origin.origin;
  } else {
    delete next.origin;
  }
  if (item.variants) {
    next.variants = item.variants.map((v) => ({
      ...v,
      bars: (v.bars || []).map((bar) => (bar || []).map((c) => ({ ...c }))),
    }));
  }
  if (item.formMaterial) {
    next.formMaterial = Object.fromEntries(
      Object.entries(item.formMaterial).map(([k, bars]) => [
        k,
        (bars || []).map((bar) => (bar || []).map((c) => ({ ...c }))),
      ]),
    );
  }
  if (item.formSeed) {
    next.formSeed = item.formSeed.map((bar) => (bar || []).map((c) => ({ ...c })));
  }
  return next;
}

function stamp(now = Date.now()) {
  return new Date(now).toISOString();
}

export function createSession(name = 'Neue Session', now = Date.now()) {
  const at = stamp(now);
  return {
    version: SESSION_VERSION,
    id: `s-${now}-${Math.random().toString(16).slice(2, 8)}`,
    name: String(name || '').trim() || 'Neue Session',
    createdAt: at,
    updatedAt: at,
    backedUpAt: null,
    favoriteWorlds: [],
    ideaNumbers: {},
    discovering: false,
    discoveryIndex: 0,
    keepers: [],
    throws: [],
    live: null,
    origin: null,
    previous: null,
  };
}

// Count new rolls, not saves. Replaying an older idea never consumes a number.
export function nextIdeaName(session, { id, label }, keepers = session.keepers) {
  let n = session.ideaNumbers[id] ?? 0;
  let name;
  do {
    name = `${label} ${String(++n).padStart(2, '0')}`;
  } while (keepers.some(item => item.name === name));
  session.ideaNumbers[id] = n;
  return name;
}

export function cloneSession(session) {
  if (!session) return null;
  return {
    version: SESSION_VERSION,
    id: session.id,
    name: session.name || 'Neue Session',
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    backedUpAt: session.backedUpAt || null,
    // Preserve legacy world preferences in backups, never infer a saved take from them.
    favoriteWorlds: Array.isArray(session.favoriteWorlds)
      ? session.favoriteWorlds.filter(id => typeof id === 'string') : [],
    ideaNumbers: Object.fromEntries(Object.entries(session.ideaNumbers ?? {})
      .filter(([, n]) => Number.isSafeInteger(n) && n >= 0 && n < Number.MAX_SAFE_INTEGER)),
    discovering: session.discovering === true,
    discoveryIndex: Number.isInteger(session.discoveryIndex) && session.discoveryIndex >= 0 &&
      session.discoveryIndex < MAX_THROWS ? session.discoveryIndex : 0,
    keepers: (session.keepers || []).slice(0, MAX_KEEPERS).map(cloneTake),
    throws: (session.throws || []).slice(0, MAX_THROWS).map(cloneTake),
    live: cloneTake(session.live),
    origin: cloneTake(session.origin),
    previous: cloneTake(session.previous),
  };
}

export function emptyLibrary() {
  return { version: SESSION_VERSION, activeId: '', sessions: [] };
}

export function upsertSession(library, session) {
  const next = cloneSession({ ...session, updatedAt: stamp() });
  const sessions = (library.sessions || []).filter((s) => s.id !== next.id);
  return { ...library, activeId: next.id, sessions: [next, ...sessions] };
}

export function renameSession(library, id, name) {
  const nextName = String(name || '').trim() || 'Neue Session';
  return {
    ...library,
    sessions: (library.sessions || []).map((s) =>
      s.id === id ? { ...cloneSession(s), name: nextName, updatedAt: stamp() } : cloneSession(s),
    ),
  };
}

export function removeSession(library, id) {
  const sessions = (library.sessions || []).filter((s) => s.id !== id).map(cloneSession);
  const activeId = library.activeId === id ? sessions[0]?.id || '' : library.activeId;
  return { ...library, activeId, sessions };
}

export function sessionSummary(session) {
  return {
    id: session.id,
    name: session.name,
    updatedAt: session.updatedAt,
    keeperCount: session.keepers?.length || 0,
    backedUpAt: session.backedUpAt || null,
  };
}

export function serializeLibrary(library) {
  return JSON.stringify({
    version: SESSION_VERSION,
    activeId: library.activeId || '',
    sessions: (library.sessions || []).map(cloneSession),
  });
}

export function parseLibrary(json) {
  try {
    const data = typeof json === 'string' ? JSON.parse(json) : json;
    if (!data || !Array.isArray(data.sessions)) return emptyLibrary();
    return {
      version: SESSION_VERSION,
      activeId: data.activeId || data.sessions[0]?.id || '',
      sessions: data.sessions.map(cloneSession).filter(Boolean),
    };
  } catch {
    return emptyLibrary();
  }
}

export function migrateLibrary(legacyJson, existing) {
  const current = existing?.sessions?.length ? parseLibrary(existing) : emptyLibrary();
  if (current.sessions.length) return current;
  if (!legacyJson) return current;
  const legacy = parseStore(legacyJson);
  if (!legacy.keepers.length && !legacy.throws.length) return current;
  const session = createSession('Übernommene Session');
  session.keepers = legacy.keepers.map(cloneTake);
  session.throws = legacy.throws.map(cloneTake);
  return { version: SESSION_VERSION, activeId: session.id, sessions: [session] };
}

export function serializeSessionFile(session) {
  return JSON.stringify({ kind: 'akkord-alchemist-session', ...cloneSession(session) }, null, 2);
}

export function parseSessionFile(json) {
  try {
    const data = typeof json === 'string' ? JSON.parse(json) : json;
    if (data?.kind !== 'akkord-alchemist-session' || !data.id) return null;
    return cloneSession(data);
  } catch {
    return null;
  }
}

export function sessionFileName(session) {
  const stem =
    String(session?.name || 'session')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'session';
  return `${stem}.${SESSION_EXT}`;
}

export function backupLabel(backedUpAt) {
  if (!backedUpAt) return 'Noch kein Datei-Backup';
  const date = new Date(backedUpAt);
  if (Number.isNaN(date.getTime())) return 'Noch kein Datei-Backup';
  return `Backup ${date.toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}`;
}

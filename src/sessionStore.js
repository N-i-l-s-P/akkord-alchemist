import { cloneSession, createSession, emptyLibrary, migrateLibrary, parseLibrary } from './session.js';

const DB_NAME = 'akkord-alchemist';
const DB_VERSION = 1;

function cloneLib(library) {
  return parseLibrary(JSON.stringify(library));
}

export function createMemoryStore(seed = emptyLibrary()) {
  let library = cloneLib(seed);
  return {
    async list() {
      return library.sessions.map(cloneSession);
    },
    async get(id) {
      return cloneSession(library.sessions.find((s) => s.id === id)) || null;
    },
    async put(session) {
      const next = cloneSession(session);
      library.sessions = [next, ...library.sessions.filter((s) => s.id !== next.id)];
      return next;
    },
    async remove(id) {
      library.sessions = library.sessions.filter((s) => s.id !== id);
      if (library.activeId === id) library.activeId = library.sessions[0]?.id || '';
    },
    async getActive() {
      return library.activeId || '';
    },
    async setActive(id) {
      library.activeId = id || '';
    },
    async readLibrary() {
      return cloneLib(library);
    },
    async writeLibrary(next) {
      library = cloneLib(next);
    },
  };
}

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('sessions')) db.createObjectStore('sessions', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function openSessionStore() {
  if (typeof indexedDB === 'undefined') return createMemoryStore();
  const db = await openDb();
  const readAll = () =>
    new Promise((resolve, reject) => {
      const tx = db.transaction(['sessions', 'meta'], 'readonly');
      const sessionsReq = tx.objectStore('sessions').getAll();
      const activeReq = tx.objectStore('meta').get('activeId');
      tx.oncomplete = () =>
        resolve({
          sessions: (sessionsReq.result || []).map(cloneSession),
          activeId: activeReq.result || '',
        });
      tx.onerror = () => reject(tx.error);
    });

  return {
    async list() {
      return (await readAll()).sessions;
    },
    async get(id) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction('sessions', 'readonly');
        const req = tx.objectStore('sessions').get(id);
        req.onsuccess = () => resolve(cloneSession(req.result) || null);
        req.onerror = () => reject(req.error);
      });
    },
    async put(session) {
      const next = cloneSession(session);
      const tx = db.transaction('sessions', 'readwrite');
      tx.objectStore('sessions').put(next);
      await txDone(tx);
      return next;
    },
    async remove(id) {
      const tx = db.transaction('sessions', 'readwrite');
      tx.objectStore('sessions').delete(id);
      await txDone(tx);
      const active = await this.getActive();
      if (active === id) {
        const rest = await this.list();
        await this.setActive(rest[0]?.id || '');
      }
    },
    async getActive() {
      return (await readAll()).activeId;
    },
    async setActive(id) {
      const tx = db.transaction('meta', 'readwrite');
      tx.objectStore('meta').put(id || '', 'activeId');
      await txDone(tx);
    },
    async readLibrary() {
      const data = await readAll();
      return { version: 1, activeId: data.activeId, sessions: data.sessions };
    },
    async writeLibrary(library) {
      const next = parseLibrary(library);
      const tx = db.transaction(['sessions', 'meta'], 'readwrite');
      const store = tx.objectStore('sessions');
      store.clear();
      next.sessions.forEach((session) => store.put(session));
      tx.objectStore('meta').put(next.activeId || '', 'activeId');
      await txDone(tx);
    },
  };
}

export async function bootLibrary(store, { legacyJson, cachedJson } = {}) {
  const existing = await store.readLibrary();
  if (existing.sessions.length) return existing;
  const migrated = migrateLibrary(legacyJson, parseLibrary(cachedJson || emptyLibrary()));
  if (!migrated.sessions.length) {
    const session = createSession('Neue Session');
    migrated.sessions = [session];
    migrated.activeId = session.id;
  }
  await store.writeLibrary(migrated);
  return migrated;
}

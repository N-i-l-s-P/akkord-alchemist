export const MAX_KEEPERS = 10;
export const MAX_THROWS = 5;
export const STORE_KEY = 'akkord-alchemist-workbench';

const INSTRUMENTS = {
  0: 'Piano',
  4: 'E-Piano',
  24: 'Gitarre',
  48: 'Streicher',
  89: 'Pad',
};

function cloneBars(bars) {
  return (bars || []).map((bar) => (bar || []).map((c) => ({ ...c })));
}

function cloneGroove(groove) {
  if (!groove) return null;
  return groove.map((sec) => ({ ...sec }));
}

function cloneLocks(locks) {
  if (!locks) return [];
  const entries = locks instanceof Map ? [...locks.entries()] : locks;
  return (entries || []).map(([i, bar]) => [+i, cloneBars([bar])[0]]);
}

export function cloneKeeper(item) {
  if (!item) return null;
  const next = {
    ...item,
    bars: cloneBars(item.bars),
    groove: cloneGroove(item.groove),
    locks: cloneLocks(item.locks),
  };
  if (item.variants) {
    next.variants = item.variants.map((v) => ({
      ...v,
      bars: cloneBars(v.bars),
    }));
  }
  if (item.origin) {
    next.origin = cloneKeeper({ ...item.origin, origin: undefined });
    delete next.origin.origin;
  } else {
    delete next.origin;
  }
  return next;
}

export function addKeeper(list, item) {
  const saved = cloneKeeper(item);
  const base = saved.name?.replace(/ · \d+$/, '');
  let version = 1;
  while (list?.some(k => k.name === saved.name)) saved.name = `${base} · ${++version}`;
  return [saved, ...(list || [])].slice(0, MAX_KEEPERS);
}

// Identical audio and briefs stay saved across renames, A/B and export selections.
export function keeperStatus(list, take) {
  if (!take?.abc?.trim()) return 'empty';
  const same = list.some(k => sameHeardTake(k, take) &&
    (take.briefText == null || k.briefText === take.briefText) &&
    (take.ideaText == null || k.ideaText === take.ideaText));
  if (same) return 'saved';
  return list.length >= MAX_KEEPERS ? 'full' : 'new';
}

export function setSelected(list, id, selected) {
  return (list || []).map((k) => (k.id === id ? { ...k, selected: !!selected } : k));
}

export function selectedKeepers(list) {
  return (list || []).filter((k) => k.selected);
}

export function exportTargets(list, live) {
  const picked = selectedKeepers(list);
  if (picked.length) return picked;
  return live ? [live] : [];
}

export function keeperLabel(item) {
  const inst = INSTRUMENTS[item.program] || 'Piano';
  return `${item.name} · ${item.bpm} BPM · ${inst}`;
}

export function removeKeeper(list, id) {
  return (list || []).filter((k) => k.id !== id);
}

export function retitleAbc(abc, name) {
  const title = String(name || 'Idee').replace(/\s+/g, ' ').trim() || 'Idee';
  const text = String(abc || '');
  return /^T:/m.test(text) ? text.replace(/^T:.*$/m, `T:${title}`) : text;
}

export function applyIdeaName(item, name) {
  if (!item) return item;
  const nextName = String(name || '').trim() || 'Entwurf';
  const next = cloneKeeper(item);
  next.name = nextName;
  next.abc = retitleAbc(next.abc, nextName);
  if (next.start) next.start = applyIdeaName(next.start, nextName);
  if (next.origin) {
    next.origin = applyIdeaName(next.origin, nextName);
    delete next.origin.origin;
  }
  return next;
}

export function sameHeardTake(a, b) {
  const body = (abc) => String(abc || '').replace(/^T:.*$/m, 'T:');
  return !!a && !!b && body(a.abc) === body(b.abc) && a.bpm === b.bpm && String(a.program ?? '') === String(b.program ?? '');
}

export function renameKeeper(list, id, name) {
  const current = (list || []).find((k) => k.id === id);
  if (!current) return list || [];
  let nextName = String(name || '').trim() || 'Entwurf';
  const taken = new Set((list || []).filter((k) => k.id !== id).map((k) => k.name));
  const base = nextName;
  let version = 1;
  while (taken.has(nextName)) nextName = `${base} · ${++version}`;
  return (list || []).map((k) => (k.id === id ? applyIdeaName(k, nextName) : k));
}

export function assignCompare(list, id, slot) {
  const nextSlot = slot === 'a' || slot === 'b' ? slot : null;
  return (list || []).map((k) => {
    if (k.id === id) return { ...k, compare: nextSlot };
    if (nextSlot && k.compare === nextSlot) return { ...k, compare: null };
    return k;
  });
}

export function mergeKeepers(a, b, { soundFrom = 'a', id } = {}) {
  const sound = soundFrom === 'b' ? b : a;
  return cloneKeeper({
    id: id || String(Date.now()),
    name: `${a?.name || 'A'} × ${b?.name || 'B'}`,
    bars: a?.bars,
    groove: b?.groove,
    grooveSettings: b?.grooveSettings ?? a?.grooveSettings,
    style: a?.style,
    mut: a?.mut,
    movement: b?.movement ?? a?.movement,
    program: sound?.program,
    bassProgram: sound?.bassProgram,
    lage: sound?.lage,
    bpm: sound?.bpm,
    briefText: '',
    ideaText: '',
    selected: false,
    compare: null,
    locks: [],
    chordsText: (a?.bars || []).map((bar) => (bar[0] ? bar[0] : null)).filter(Boolean),
  });
}

function completeKeeper(item) {
  return !!(item?.bars?.length && item?.groove?.length);
}

export function pickMergePair(list, random = Math.random) {
  const ready = (list || []).filter(completeKeeper);
  if (ready.length < 2) return null;
  const first = Math.floor(random() * ready.length);
  let second = Math.floor(random() * (ready.length - 1));
  if (second >= first) second += 1;
  return [ready[first], ready[second]];
}

export function mixKeepers(a, b, { random = Math.random, id } = {}) {
  const chordsFromB = random() >= 0.5;
  const chords = chordsFromB ? b : a;
  const groove = chordsFromB ? a : b;
  const soundFrom = random() < 0.5 ? 'a' : 'b';
  return mergeKeepers(chords, groove, { soundFrom, id });
}

export function pushThrow(list, item) {
  return [cloneKeeper(item), ...(list || [])].slice(0, MAX_THROWS);
}

export function serializeStore({ keepers, throws } = {}) {
  return JSON.stringify({
    keepers: (keepers || []).map(cloneKeeper),
    throws: (throws || []).map(cloneKeeper),
  });
}

export function parseStore(json) {
  try {
    const data = JSON.parse(json);
    return {
      keepers: Array.isArray(data?.keepers) ? data.keepers.slice(0, MAX_KEEPERS).map(cloneKeeper) : [],
      throws: Array.isArray(data?.throws) ? data.throws.slice(0, MAX_THROWS).map(cloneKeeper) : [],
    };
  } catch {
    return { keepers: [], throws: [] };
  }
}

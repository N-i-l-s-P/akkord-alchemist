export const MAX_KEEPERS = 10;

const INSTRUMENTS = {
  0: 'Piano',
  4: 'E-Piano',
  24: 'Gitarre',
  48: 'Streicher',
  89: 'Pad',
};

export function addKeeper(list, item) {
  return [item, ...(list || [])].slice(0, MAX_KEEPERS);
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

import { MAX_BARS, clampBar } from './theory.js';

export const FORM_CATALOG = [
  { id: 'loop', label: 'Loop', pattern: ['A', 'A', 'A', 'A'] },
  { id: 'develop', label: 'Entwicklung', pattern: ['A', "A'", 'B', 'A'] },
  { id: 'rise', label: 'Steigerung', pattern: ['A', 'B', 'C', 'B'] },
  { id: 'sketch', label: 'Songskizze', pattern: ['Intro', 'Vers', 'Pre-Chorus', 'Chorus', 'Bridge', 'Chorus'] },
];

const SKETCH_PLAN = {
  Intro: 'A',
  Vers: 'A',
  'Pre-Chorus': "A'",
  Chorus: 'B',
  Bridge: 'C',
};

export function formById(id) {
  return FORM_CATALOG.find((f) => f.id === id) || FORM_CATALOG[0];
}

export function sectionPlan(formId) {
  if (formId === 'sketch') return { ...SKETCH_PLAN };
  const plan = {};
  for (const label of formById(formId).pattern) plan[label] = label;
  return plan;
}

export function formFits(formId, sectionLen) {
  const form = FORM_CATALOG.find((f) => f.id === formId);
  if (!form || !sectionLen) return false;
  return form.pattern.length * sectionLen <= MAX_BARS;
}

function cloneBars(bars) {
  return (bars || []).map((bar) => clampBar(bar));
}

export function formSeedBars({ currentBars, seedBars, startBars } = {}) {
  if (seedBars?.length) return cloneBars(seedBars);
  if (startBars?.length && (currentBars?.length || 0) > startBars.length) return cloneBars(startBars);
  return cloneBars(currentBars);
}

export function assembleForm(formId, sections) {
  const form = formById(formId);
  const plan = sectionPlan(formId);
  const bars = [];
  const out = [];
  for (const label of form.pattern) {
    const src = cloneBars(sections?.[label]);
    out.push({
      label,
      key: plan[label] || label,
      start: bars.length,
      length: src.length,
    });
    bars.push(...src);
  }
  return { id: form.id, name: form.label, bars, sections: out };
}

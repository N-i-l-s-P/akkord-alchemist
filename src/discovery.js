import { WORLDS } from './worlds.js';
import { buildSimpleBrief, buildSongIdeaSeed } from './brief.js';
import { withSpelling } from './theory.js';

const $ = id => document.getElementById(id);

export function previousDiscovery(history, current) {
  const index = history.indexOf(current);
  return history.find((item, i) => i > index && !item.origin && item.variants?.[0]?.worldId);
}

export function rememberStart(take) {
  if (!take) return take;
  if (take.start?.abc) return take;
  const start = structuredClone(take);
  delete start.start;
  return { ...take, start };
}

export function discoveryChanged(take) {
  return !!(take?.start?.abc && take.abc !== take.start.abc);
}

export function heardDiscovery(take, source) {
  if (source === 'origin' && take?.start?.abc) return { ...take.start, start: take.start, name: take.name };
  return take;
}

// A preview has its own origin and briefs, independent of the hidden workbench.
export function keepDiscovery(take, id) {
  const snap = { ...take, variant: take.variants[0] };
  const origin = withSpelling(take.chordsText, () => ({
    ...structuredClone(take), id, selected: false, compare: null,
    briefText: buildSimpleBrief(snap), ideaText: buildSongIdeaSeed(snap),
  }));
  return { ...origin, origin: structuredClone(origin) };
}

export function setupWorldChoices(start) {
  $('all').onclick = () => start();
  $('all').disabled = false;
  for (const { id, label, feel } of WORLDS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.world = id;
    const name = document.createElement('strong');
    name.textContent = label;
    const description = document.createElement('span');
    description.textContent = feel;
    button.append(name, description);
    button.onclick = () => start(id);

    $('worlds').append(button);
  }
}

export function groovePartAt(groove, barIndex) {
  if (!groove?.length) return null;
  return groove[Math.floor(barIndex / 4) % groove.length];
}

export function waveformDense(barCount) {
  return (Number(barCount) || 0) > 8;
}

export function renderDiscovery(take, hasEdit) {
  $('discovery').hidden = !take;
  $('welcome').hidden = !!take || hasEdit;
  $('workbench').hidden = !take && !hasEdit;
  if ($('emotionPanel')) $('emotionPanel').hidden = !take && !hasEdit;
  if ($('chordGrid')) $('chordGrid').hidden = !take && !hasEdit;
  if ($('scoreExpertRow')) $('scoreExpertRow').hidden = !take && !hasEdit;
  $('paper').hidden = (!take && !hasEdit) || !!$('scorePanel')?.hidden;
  $('backToEdit').hidden = true;
  $('changeWorld').hidden = !take && !hasEdit;
  $('changeWorld').setAttribute('aria-expanded', 'false');
  $('worlds').hidden = !!take || hasEdit;
  for (const button of $('worlds').querySelectorAll('[data-world]')) {
    button.classList.toggle('is-playing', button.dataset.world === take?.variants[0].worldId);
  }
  if (!take) return;
  $('discoveryName').textContent = take.name;
  $('discoveryBars').classList.toggle('is-dense', waveformDense(take.bars.length));
  // Show actual eighth-note attacks, not random equalizer heights.
  $('discoveryBars').replaceChildren(...take.bars.map((_, i) => {
    const part = groovePartAt(take.groove, i);
    const upper = [part.up, part.alt, part.up, part.fill][i % 4];
    const bar = document.createElement('div');
    for (let k = 0; k < 8; k++) {
      const tick = document.createElement('i');
      const hit = /[x0-3]/.test(upper[k]);
      const bass = /[RFOA]/.test(part.bass[k]);
      tick.className = hit && bass ? 'accent' : hit ? 'note' : bass ? 'bass' : '';
      bar.append(tick);
    }
    return bar;
  }));
}

export const ROUNDS = [
  {
    id: 'piano',
    label: 'Piano',
    program: 0,
    abc: 'X:1\nT:Klangprobe Piano\nM:4/4\nL:1/8\nQ:1/4=72\n%%MIDI gchordoff\nK:C\n%%MIDI program 0\n[A,CE]8 | [F,A,C]8 | [CEG]8 | [E,G,B,]8 |]',
  },
  {
    id: 'epiano',
    label: 'E-Piano',
    program: 4,
    abc: 'X:1\nT:Klangprobe E-Piano\nM:4/4\nL:1/8\nQ:1/4=72\n%%MIDI gchordoff\nK:C\n%%MIDI program 4\n[A,CE]8 | [F,A,C]8 | [CEG]8 | [E,G,B,]8 |]',
  },
];

export const SOURCES = {
  current: {
    id: 'current',
    name: 'FluidR3 GM',
    url: 'https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/',
  },
  candidate: {
    id: 'candidate',
    name: 'Musyng Kite',
    url: 'https://paulrosen.github.io/midi-js-soundfonts/MusyngKite/',
  },
};

export function channelStats(channels) {
  let sum = 0;
  let count = 0;
  let peak = 0;
  for (const data of channels) {
    for (let i = 0; i < data.length; i++) {
      const value = data[i];
      sum += value * value;
      count++;
      peak = Math.max(peak, Math.abs(value));
    }
  }
  return { rms: count ? Math.sqrt(sum / count) : 0, peak };
}

export function loudnessGain(channels, targetRms = 0.08, peakLimit = 0.95) {
  const { rms, peak } = channelStats(channels);
  if (!rms) return 1;
  let gain = targetRms / rms;
  if (peak * gain > peakLimit) gain = peakLimit / peak;
  return gain;
}

export function applyGain(channels, gain) {
  return channels.map((data) => {
    const next = new Float32Array(data.length);
    for (let i = 0; i < data.length; i++) next[i] = data[i] * gain;
    return next;
  });
}

export function blindOrder(ids, random = Math.random) {
  const items = [...ids];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Short room and width after the sample synth. Length stays the same so loops
// and bar timing do not move. E-piano sits farther back; guitar stays drier.
// Balance follows the instruments, so a later world with the same pair inherits it.

export function voiceBalance(program, bassProgram) {
  if (String(bassProgram) !== '33') return { upper: 1, bass: 1 };
  if (String(program) === '4') return { upper: 0.82, bass: 1.35 };
  if (String(program) === '24') return { upper: 0.94, bass: 1.22 };
  return { upper: 0.9, bass: 1.25 };
}

export function programsFromAbc(abc) {
  const found = [...String(abc).matchAll(/%%MIDI program (\S+)/g)].map((match) => match[1]);
  return { upper: found[0] || '0', bass: found[1] || found[0] || '0' };
}

function muteMusic(line) {
  return line
    .replace(/"[^"]*"/g, '')
    .replace(/![^!]*!/g, '')
    .replace(/\[[^\]]+\]/g, 'z')
    .replace(/[A-Ga-g][,']*/g, 'z');
}

export function isolateVoice(abc, keep) {
  const keepVoice = keep === 'bass' ? 'V:2' : 'V:1';
  let voice = '';
  return String(abc).split('\n').map((line) => {
    if (line === 'V:1' || line === 'V:2') voice = line;
    if (voice && voice !== keepVoice && line && !line.startsWith('V:') && !line.startsWith('%%') && !line.startsWith('K:')) {
      return muteMusic(line);
    }
    return line;
  }).join('\n');
}

const PROFILES = {
  4: {
    wet: 1,
    taps: [
      [0.024, 0.34, 0.1],
      [0.033, 0.12, 0.32],
      [0.047, 0.22, 0.08],
      [0.061, 0.07, 0.2],
      [0.079, 0.1, 0.05],
    ],
  },
  24: {
    wet: 1,
    taps: [
      [0.008, 0.1, 0.1],
      [0.014, 0.04, 0.04],
    ],
  },
};

const DEFAULT = {
  wet: 1,
  taps: [
    [0.016, 0.16, 0.12],
    [0.027, 0.1, 0.14],
    [0.041, 0.06, 0.05],
  ],
};

function profileFor(program) {
  return PROFILES[String(program)] || DEFAULT;
}

function stereoOf(channels) {
  const left = channels[0] || new Float32Array(0);
  const right = channels[1] || left;
  return [left, right];
}

function stats(channels) {
  let sum = 0;
  let count = 0;
  let peak = 0;
  for (const data of channels) {
    for (let i = 0; i < data.length; i++) {
      sum += data[i] * data[i];
      count++;
      peak = Math.max(peak, Math.abs(data[i]));
    }
  }
  return { rms: count ? Math.sqrt(sum / count) : 0, peak };
}

export function colorTake(channels, sampleRate, program) {
  const [dryL, dryR] = stereoOf(channels);
  const length = dryL.length;
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const profile = profileFor(program);
  for (let i = 0; i < length; i++) {
    left[i] = dryL[i];
    right[i] = dryR[i] ?? dryL[i];
  }
  for (const [seconds, gainL, gainR] of profile.taps) {
    const delay = Math.max(1, Math.round(seconds * sampleRate));
    for (let i = delay; i < length; i++) {
      left[i] += dryL[i - delay] * gainL * profile.wet;
      right[i] += (dryR[i - delay] ?? dryL[i - delay]) * gainR * profile.wet;
    }
  }
  const before = stats([dryL, dryR]);
  const after = stats([left, right]);
  if (!before.rms || !after.rms) return [left, right];
  let gain = before.rms / after.rms;
  const peakLimit = Math.max(0.95, before.peak);
  if (after.peak * gain > peakLimit) gain = peakLimit / after.peak;
  for (let i = 0; i < length; i++) {
    left[i] *= gain;
    right[i] *= gain;
  }
  return [left, right];
}

const EPIANO_DELAYS_MS = [4, 7, 5, 8, 6];
const PHRASE_GAIN = [0.94, 1, 0.96, 1.03];
const ATTACK_FADE_SEC = 0.003;

function delayKeepingTail(left, right, starts, delaysMs, sampleRate) {
  const length = left.length;
  const srcL = Float32Array.from(left);
  const srcR = Float32Array.from(right);
  for (let n = 0; n < starts.length; n++) {
    const start = starts[n];
    const end = n + 1 < starts.length ? starts[n + 1] : length;
    const delay = Math.max(1, Math.round((delaysMs[n % delaysMs.length] / 1000) * sampleRate));
    const fade = Math.min(delay, Math.max(1, Math.round(ATTACK_FADE_SEC * sampleRate)));
    const from = Math.max(0, start - fade);
    for (let i = from; i < end; i++) {
      const delayed = i - delay;
      const delayedL = delayed >= 0 ? srcL[delayed] : 0;
      const delayedR = delayed >= 0 ? srcR[delayed] : 0;
      if (i < start) {
        const t = (i - from + 1) / (start - from || 1);
        left[i] = left[i] * (1 - t) + delayedL * t;
        right[i] = right[i] * (1 - t) + delayedR * t;
      } else {
        left[i] = delayedL;
        right[i] = delayedR;
      }
    }
  }
}

function fadeAttack(left, right, onset, sampleRate, attackSamples, gainAt) {
  const fade = Math.max(1, Math.round(ATTACK_FADE_SEC * sampleRate));
  const length = left.length;
  for (let i = 0; i < attackSamples && onset + i < length; i++) {
    const target = gainAt(i / attackSamples);
    const mix = Math.min(1, i / fade);
    const gain = 1 + (target - 1) * mix;
    left[onset + i] *= gain;
    right[onset + i] *= gain;
  }
}

export function shapeEPiano(channels, sampleRate, onsets, barSeconds) {
  const [dryL, dryR] = stereoOf(channels);
  const length = dryL.length;
  const left = Float32Array.from(dryL);
  const right = Float32Array.from(dryR.length === length ? dryR : dryL);
  const starts = [...new Set((onsets || []).map((time) => Math.max(0, Math.round(time * sampleRate))))]
    .filter((start) => start < length)
    .sort((a, b) => a - b);
  delayKeepingTail(left, right, starts, EPIANO_DELAYS_MS, sampleRate);
  const attack = Math.max(1, Math.round(0.009 * sampleRate));
  starts.forEach((start, n) => {
    const delay = Math.round((EPIANO_DELAYS_MS[n % EPIANO_DELAYS_MS.length] / 1000) * sampleRate);
    const onset = Math.min(length - 1, start + delay);
    fadeAttack(left, right, onset, sampleRate, attack, (t) => 0.35 + 0.65 * t);
  });
  const bar = Math.max(1, Math.round((barSeconds || 1) * sampleRate));
  for (let i = 0; i < length; i++) {
    const gain = PHRASE_GAIN[Math.floor(i / bar) % PHRASE_GAIN.length];
    left[i] *= gain;
    right[i] *= gain;
  }
  const before = stats([dryL, dryR]);
  const after = stats([left, right]);
  if (!before.rms || !after.rms) return [left, right];
  let gain = before.rms / after.rms;
  const peakLimit = Math.max(0.95, before.peak);
  if (after.peak * gain > peakLimit) gain = peakLimit / after.peak;
  for (let i = 0; i < length; i++) {
    left[i] *= gain;
    right[i] *= gain;
  }
  return [left, right];
}

function onsetStarts(onsets, sampleRate, length) {
  return [...new Set((onsets || []).map((time) => Math.max(0, Math.round(time * sampleRate))))]
    .filter((start) => start < length)
    .sort((a, b) => a - b);
}

// Guitar samples often speak about 8–13 ms after the written onset.
// The steepest jump comes later, so the fade has to start at the rise.
function heardOnset(channels, start, sampleRate) {
  const [left, right] = channels;
  const look = Math.round(0.03 * sampleRate);
  const end = Math.min(left.length - 1, start + look);
  const tailFrom = Math.max(1, start - Math.round(0.008 * sampleRate));
  let tail = 0;
  for (let i = tailFrom; i < start; i++) {
    tail = Math.max(tail, Math.abs(left[i] - left[i - 1]), Math.abs(right[i] - right[i - 1]));
  }
  const threshold = Math.max(0.02, tail * 2, tail + 0.012);
  let rise = -1;
  for (let i = Math.max(1, start); i <= end; i++) {
    const jump = Math.max(Math.abs(left[i] - left[i - 1]), Math.abs(right[i] - right[i - 1]));
    if (jump >= threshold) {
      rise = i;
      break;
    }
  }
  if (rise < 0) return -1;
  const lead = Math.round(0.003 * sampleRate);
  return Math.max(start, rise - lead);
}

function matchLevel(dry, left, right) {
  const before = stats(dry);
  const after = stats([left, right]);
  if (!before.rms || !after.rms) return [left, right];
  let gain = before.rms / after.rms;
  const peakLimit = Math.max(0.95, before.peak);
  if (after.peak * gain > peakLimit) gain = peakLimit / after.peak;
  for (let i = 0; i < left.length; i++) {
    left[i] *= gain;
    right[i] *= gain;
  }
  return [left, right];
}

const BASS_DELAYS_MS = [3, 5, 4, 6, 5];

export function shapeBass(channels, sampleRate, onsets) {
  const dry = stereoOf(channels);
  const length = dry[0].length;
  const left = Float32Array.from(dry[0]);
  const right = Float32Array.from(dry[1].length === length ? dry[1] : dry[0]);
  const starts = onsetStarts(onsets, sampleRate, length);
  delayKeepingTail(left, right, starts, BASS_DELAYS_MS, sampleRate);
  const attack = Math.max(1, Math.round(0.012 * sampleRate));
  starts.forEach((start, n) => {
    const delay = Math.round((BASS_DELAYS_MS[n % BASS_DELAYS_MS.length] / 1000) * sampleRate);
    const onset = Math.min(length - 1, start + delay);
    fadeAttack(left, right, onset, sampleRate, attack, (t) => 1.14 - 0.14 * t);
  });
  return matchLevel(dry, left, right);
}

export function limitPeak(channels, peakLimit = 0.95) {
  let peak = 0;
  for (const data of channels) {
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  }
  if (!peak || peak <= peakLimit) return channels.map((data) => Float32Array.from(data));
  const gain = peakLimit / peak;
  return channels.map((data) => {
    const next = new Float32Array(data.length);
    for (let i = 0; i < data.length; i++) next[i] = data[i] * gain;
    return next;
  });
}

const PIANO_DELAYS_MS = [3, 5, 4, 6, 3];
const PIANO_PHRASE = [0.97, 1, 0.98, 1.02];

export function shapePiano(channels, sampleRate, onsets, barSeconds) {
  const dry = stereoOf(channels);
  const length = dry[0].length;
  const left = Float32Array.from(dry[0]);
  const right = Float32Array.from(dry[1].length === length ? dry[1] : dry[0]);
  const starts = onsetStarts(onsets, sampleRate, length);
  delayKeepingTail(left, right, starts, PIANO_DELAYS_MS, sampleRate);
  const attack = Math.max(1, Math.round(0.006 * sampleRate));
  starts.forEach((start, n) => {
    const delay = Math.round((PIANO_DELAYS_MS[n % PIANO_DELAYS_MS.length] / 1000) * sampleRate);
    const onset = Math.min(length - 1, start + delay);
    fadeAttack(left, right, onset, sampleRate, attack, (t) => 0.62 + 0.38 * t);
  });
  const bar = Math.max(1, Math.round((barSeconds || 1) * sampleRate));
  for (let i = 0; i < length; i++) {
    const gain = PIANO_PHRASE[Math.floor(i / bar) % PIANO_PHRASE.length];
    left[i] *= gain;
    right[i] *= gain;
  }
  return matchLevel(dry, left, right);
}

export function shapeGuitar(channels, sampleRate, onsets) {
  const dry = stereoOf(channels);
  const length = dry[0].length;
  const left = Float32Array.from(dry[0]);
  const right = Float32Array.from(dry[1].length === length ? dry[1] : dry[0]);
  const attack = Math.max(1, Math.round(0.026 * sampleRate));
  for (const start of onsetStarts(onsets, sampleRate, length)) {
    const heard = heardOnset([left, right], start, sampleRate);
    if (heard < 0) continue;
    fadeAttack(left, right, heard, sampleRate, attack, (t) => 0.2 + 0.8 * t);
  }
  return matchLevel(dry, left, right);
}

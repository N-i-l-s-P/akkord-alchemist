import { describe, expect, it } from 'vitest';
import { colorTake, isolateVoice, limitPeak, programsFromAbc, shapeBass, shapeEPiano, shapeGuitar, shapePiano, voiceBalance } from './sound.js';

const RATE = 44100;

function click(length = RATE) {
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  left[200] = 0.42;
  right[200] = 0.42;
  return [left, right];
}

function tone(length = RATE, amp = 0.2) {
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const sample = Math.sin((2 * Math.PI * 220 * i) / RATE) * amp;
    left[i] = sample;
    right[i] = sample * 0.92;
  }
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

function lateEnergy(channels, start) {
  let sum = 0;
  for (const data of channels) {
    for (let i = start; i < data.length; i++) sum += data[i] * data[i];
  }
  return sum;
}

function sideEnergy(channels) {
  let sum = 0;
  const [left, right] = channels;
  for (let i = 0; i < left.length; i++) {
    const side = (left[i] - right[i]) / 2;
    sum += side * side;
  }
  return sum;
}

const MIX = `X:1
T:Mix
M:4/4
L:1/8
Q:1/4=72
%%MIDI gchordoff
%%score {1 | 2}
V:1 clef=treble
V:2 clef=bass
K:C
V:1
%%MIDI program 4
!mf![A,CE]8 |]
V:2
%%MIDI program 33
A,,,8 |]
`;

describe('voice balance', () => {
  it('leaves synth bass with e-piano unchanged and supports finger bass by instrument', () => {
    expect(voiceBalance('4', '43')).toEqual({ upper: 1, bass: 1 });
    expect(voiceBalance('4', '33').bass).toBeGreaterThan(voiceBalance('4', '33').upper);
    expect(voiceBalance('24', '33').bass).toBeGreaterThan(1);
    expect(voiceBalance('48', '33').bass).toBeGreaterThan(voiceBalance('48', '33').upper);
    expect(voiceBalance('0', '0')).toEqual({ upper: 1, bass: 1 });
  });

  it('reads both programs and can mute one voice without changing the other', () => {
    expect(programsFromAbc(MIX)).toEqual({ upper: '4', bass: '33' });
    const upper = isolateVoice(MIX, 'upper');
    const bass = isolateVoice(MIX, 'bass');
    expect(upper).toContain('[A,CE]');
    expect(upper).toMatch(/V:2[\s\S]*z8/);
    expect(upper).not.toMatch(/V:2[\s\S]*A,,,/);
    expect(bass).toContain('A,,,8');
    expect(bass).not.toContain('[A,CE]');
    expect(bass).toContain('%%MIDI program 4');
  });
});

function heldChord(start, length = RATE) {
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  for (let i = start; i < length; i++) {
    left[i] = 0.25;
    right[i] = 0.25;
  }
  return [left, right];
}

function onsetIndex(channel, from, to) {
  for (let i = from; i < to; i++) {
    if (Math.abs(channel[i]) > 0.01) return i;
  }
  return to;
}

function ringingTone(length = 16000) {
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const sample = Math.sin((2 * Math.PI * 110 * i) / RATE) * 0.28;
    left[i] = sample;
    right[i] = sample * 0.94;
  }
  return [left, right];
}

function risingThenSteep(written, length = 12000) {
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const rise = written + Math.round(0.01 * RATE);
  const steep = written + Math.round(0.022 * RATE);
  for (let i = 0; i < length; i++) {
    const ring = Math.sin((2 * Math.PI * 180 * i) / RATE) * 0.07;
    let pluck = 0;
    if (i >= rise) {
      const grown = Math.min(1, (i - rise) / Math.round(0.004 * RATE));
      pluck = Math.sin((2 * Math.PI * 620 * i) / RATE) * 0.28 * grown;
    }
    if (i >= steep) pluck += (i === steep ? 0.34 : 0.16);
    left[i] = ring + pluck;
    right[i] = left[i] * 0.95;
  }
  return [left, right];
}

function ringingThenAttack(start, length = 12000) {
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / RATE;
    const ring = Math.sin(2 * Math.PI * 220 * t) * 0.18 * Math.exp(-i / (RATE * 0.8));
    const next = i >= start ? Math.sin(2 * Math.PI * 330 * t) * 0.42 * Math.min(1, (i - start) / 12) : 0;
    left[i] = ring + next;
    right[i] = left[i] * 0.94;
  }
  return [left, right];
}

function jumpAt(channel, index) {
  return Math.abs(channel[index] - channel[index - 1]);
}

describe('e-piano performance', () => {
  it('softens the attack and moves the onset only a few milliseconds', () => {
    const start = 2000;
    const dry = heldChord(start);
    const shaped = shapeEPiano(dry, RATE, [start / RATE], 4 * 60 / 72);
    const moved = onsetIndex(shaped[0], start, start + Math.round(0.02 * RATE));
    const delayMs = ((moved - start) / RATE) * 1000;
    expect(delayMs).toBeGreaterThan(2);
    expect(delayMs).toBeLessThan(12);
    const attack = Math.abs(shaped[0][moved + Math.round(0.002 * RATE)]);
    const later = Math.abs(shaped[0][moved + Math.round(0.02 * RATE)]);
    expect(attack).toBeLessThan(later * 0.85);
    expect(shaped[0]).toHaveLength(dry[0].length);
  });

  it('shapes the phrase lightly and keeps loudness close', () => {
    const dry = heldChord(0, RATE * 4);
    const shaped = shapeEPiano(dry, RATE, [0, 1, 2, 3], 1);
    const early = stats([shaped[0].subarray(0, RATE), shaped[1].subarray(0, RATE)]).rms;
    const later = stats([shaped[0].subarray(RATE * 2, RATE * 3), shaped[1].subarray(RATE * 2, RATE * 3)]).rms;
    expect(Math.abs(later - early) / early).toBeGreaterThan(0.02);
    const before = stats(dry);
    const after = stats(shaped);
    expect(after.rms).toBeGreaterThan(before.rms * 0.92);
    expect(after.rms).toBeLessThan(before.rms * 1.08);
  });

  it('shapes the same e-piano take the same way twice', () => {
    const dry = heldChord(400, 8000);
    const first = shapeEPiano(dry, RATE, [400 / RATE], 2);
    const second = shapeEPiano(dry, RATE, [400 / RATE], 2);
    expect(Array.from(first[0])).toEqual(Array.from(second[0]));
  });

  it('keeps a ringing e-piano tail instead of cutting it at the next attack', () => {
    const start = 4000;
    const dry = ringingThenAttack(start);
    const shaped = shapeEPiano(dry, RATE, [start / RATE], 1);
    expect(Math.abs(shaped[0][start])).toBeGreaterThan(0.02);
    expect(jumpAt(shaped[0], start)).toBeLessThan(jumpAt(dry[0], start) + 0.02);
  });

  it('does not splice a ringing e-piano when the next note is delayed', () => {
    const dry = ringingTone();
    const second = 6000;
    const shaped = shapeEPiano(dry, RATE, [2000 / RATE, second / RATE], 1);
    expect(jumpAt(dry[0], second)).toBeLessThan(0.01);
    expect(jumpAt(shaped[0], second)).toBeLessThan(0.02);
  });
});

describe('piano performance', () => {
  it('keeps the piano attack recognizable and moves the onset only a few milliseconds', () => {
    const start = 2000;
    const dry = heldChord(start);
    const shaped = shapePiano(dry, RATE, [start / RATE], 4 * 60 / 72);
    const moved = onsetIndex(shaped[0], start, start + Math.round(0.02 * RATE));
    const delayMs = ((moved - start) / RATE) * 1000;
    expect(delayMs).toBeGreaterThan(2);
    expect(delayMs).toBeLessThan(10);
    const attack = Math.abs(shaped[0][moved + Math.round(0.002 * RATE)]);
    const later = Math.abs(shaped[0][moved + Math.round(0.02 * RATE)]);
    expect(attack).toBeLessThan(later * 0.95);
    expect(attack).toBeGreaterThan(later * 0.45);
    expect(shaped[0]).toHaveLength(dry[0].length);
  });

  it('shapes the piano phrase more lightly than a flat take', () => {
    const dry = heldChord(0, RATE * 4);
    const shaped = shapePiano(dry, RATE, [0, 1, 2, 3], 1);
    const early = stats([shaped[0].subarray(0, RATE), shaped[1].subarray(0, RATE)]).rms;
    const later = stats([shaped[0].subarray(RATE * 3, RATE * 4), shaped[1].subarray(RATE * 3, RATE * 4)]).rms;
    expect(Math.abs(later - early) / early).toBeGreaterThan(0.01);
    const before = stats(dry);
    const after = stats(shaped);
    expect(after.rms).toBeGreaterThan(before.rms * 0.92);
    expect(after.rms).toBeLessThan(before.rms * 1.08);
  });
});

describe('bass and guitar performance', () => {
  it('makes the bass onset firmer and only a few milliseconds later', () => {
    const start = 2000;
    const dry = heldChord(start);
    const shaped = shapeBass(dry, RATE, [start / RATE]);
    const moved = onsetIndex(shaped[0], start, start + Math.round(0.02 * RATE));
    const delayMs = ((moved - start) / RATE) * 1000;
    expect(delayMs).toBeGreaterThan(2);
    expect(delayMs).toBeLessThan(12);
    const attack = Math.abs(shaped[0][moved + Math.round(0.002 * RATE)]);
    const later = Math.abs(shaped[0][moved + Math.round(0.03 * RATE)]);
    expect(attack).toBeGreaterThan(later * 1.04);
    expect(shaped[0]).toHaveLength(dry[0].length);
    const before = stats(dry);
    const after = stats(shaped);
    expect(after.rms).toBeGreaterThan(before.rms * 0.92);
    expect(after.rms).toBeLessThan(before.rms * 1.08);
  });

  it('does not splice a ringing bass when the next note is delayed', () => {
    const dry = ringingTone();
    const second = 6000;
    const shaped = shapeBass(dry, RATE, [2000 / RATE, second / RATE]);
    expect(jumpAt(dry[0], second)).toBeLessThan(0.01);
    expect(jumpAt(shaped[0], second)).toBeLessThan(0.02);
  });

  it('softens the guitar attack without moving the onset', () => {
    const start = 2000;
    const dry = heldChord(start);
    const shaped = shapeGuitar(dry, RATE, [start / RATE]);
    const moved = onsetIndex(shaped[0], start, start + Math.round(0.02 * RATE));
    expect(moved - start).toBeLessThan(Math.round(0.002 * RATE));
    const attack = Math.abs(shaped[0][moved + Math.round(0.002 * RATE)]);
    const later = Math.abs(shaped[0][moved + Math.round(0.02 * RATE)]);
    expect(attack).toBeLessThan(later * 0.9);
    expect(shaped[0]).toHaveLength(dry[0].length);
  });

  it('does not duck a ringing guitar tail at the next attack', () => {
    const start = 4000;
    const dry = ringingThenAttack(start);
    const shaped = shapeGuitar(dry, RATE, [start / RATE]);
    expect(Math.abs(shaped[0][start])).toBeGreaterThan(Math.abs(dry[0][start]) * 0.85);
    expect(jumpAt(shaped[0], start)).toBeLessThan(jumpAt(dry[0], start) + 0.02);
  });

  it('softens a guitar attack that arrives after the written onset', () => {
    const written = 2000;
    const heard = written + Math.round(0.015 * RATE);
    const dry = heldChord(heard);
    const shaped = shapeGuitar(dry, RATE, [written / RATE]);
    const attack = Math.abs(shaped[0][heard + Math.round(0.002 * RATE)]);
    const later = Math.abs(shaped[0][heard + Math.round(0.02 * RATE)]);
    expect(attack).toBeLessThan(later * 0.9);
  });

  it('softens a late guitar attack while the previous chord is still ringing', () => {
    const written = 4000;
    const heard = written + Math.round(0.015 * RATE);
    const dry = ringingThenAttack(heard);
    const shaped = shapeGuitar(dry, RATE, [written / RATE]);
    const from = heard;
    const to = heard + Math.round(0.006 * RATE);
    let dryPeak = 0;
    let shapedPeak = 0;
    for (let i = from; i < to; i++) {
      dryPeak = Math.max(dryPeak, Math.abs(dry[0][i]));
      shapedPeak = Math.max(shapedPeak, Math.abs(shaped[0][i]));
    }
    expect(shapedPeak).toBeLessThan(dryPeak * 0.9);
    expect(Math.abs(shaped[0][written])).toBeGreaterThan(Math.abs(dry[0][written]) * 0.85);
  });

  it('softens a guitar rise that begins before the steepest sample jump', () => {
    const written = 2000;
    const rise = written + Math.round(0.01 * RATE);
    const dry = risingThenSteep(written);
    const shaped = shapeGuitar(dry, RATE, [written / RATE]);
    const early = rise + Math.round(0.004 * RATE);
    expect(Math.abs(shaped[0][early])).toBeLessThan(Math.abs(dry[0][early]) * 0.75);
    expect(Math.abs(shaped[0][written])).toBeGreaterThan(Math.abs(dry[0][written]) * 0.85);
  });
});

describe('sound color', () => {
  it('keeps length and leaves a silent take silent', () => {
    const silent = [new Float32Array(128), new Float32Array(128)];
    const colored = colorTake(silent, RATE, '4');
    expect(colored).toHaveLength(2);
    expect(colored[0]).toHaveLength(128);
    expect(stats(colored).peak).toBe(0);
  });

  it('gives e-piano more late room and width than dry guitar', () => {
    const dry = click();
    const epiano = colorTake(dry, RATE, '4');
    const guitar = colorTake(dry, RATE, '24');
    const lateFrom = 200 + Math.round(0.02 * RATE);
    expect(lateEnergy(epiano, lateFrom)).toBeGreaterThan(lateEnergy(guitar, lateFrom) * 1.8);
    expect(sideEnergy(epiano)).toBeGreaterThan(sideEnergy(guitar) * 1.8);
    expect(epiano[0]).toHaveLength(dry[0].length);
  });

  it('keeps loudness close and avoids new clipping', () => {
    const dry = tone();
    const colored = colorTake(dry, RATE, '4');
    const before = stats(dry);
    const after = stats(colored);
    expect(after.rms).toBeGreaterThan(before.rms * 0.92);
    expect(after.rms).toBeLessThan(before.rms * 1.08);
    expect(after.peak).toBeLessThanOrEqual(Math.max(0.95, before.peak) + 1e-6);
  });

  it('keeps a hot mix from clipping', () => {
    const hot = [Float32Array.from([1.2, -0.4, 0.2]), Float32Array.from([0.3, -1.1, 0.1])];
    const limited = limitPeak(hot, 0.95);
    expect(stats(limited).peak).toBeLessThanOrEqual(0.95 + 1e-6);
    expect(limited[0][1] / limited[0][0]).toBeCloseTo(hot[0][1] / hot[0][0], 5);
  });

  it('colors the same take the same way twice', () => {
    const dry = tone(2048);
    const first = colorTake(dry, RATE, 4);
    const second = colorTake(dry, RATE, '4');
    expect(Array.from(first[0])).toEqual(Array.from(second[0]));
    expect(Array.from(first[1])).toEqual(Array.from(second[1]));
  });
});

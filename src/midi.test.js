import { describe, expect, it } from 'vitest';
import { parse } from './theory.js';
import { chordsFromMidi, guessChordFromPcs, parseMidiNotes } from './midi.js';

/** Minimal Type-0 SMF: tempo + block chords, one bar each. */
function encodeVlq(n) {
  const bytes = [n & 0x7f];
  n >>= 7;
  while (n > 0) {
    bytes.unshift((n & 0x7f) | 0x80);
    n >>= 7;
  }
  return bytes;
}

function buildChordMidi({ chords, ticksPerBeat = 480, bpm = 100 }) {
  const usPerQuarter = Math.round(60_000_000 / bpm);
  const events = [];
  // tempo
  events.push(0, 0xff, 0x51, 0x03, (usPerQuarter >> 16) & 0xff, (usPerQuarter >> 8) & 0xff, usPerQuarter & 0xff);
  // time sig 4/4
  events.push(0, 0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08);

  let tick = 0;
  chords.forEach((pcs, bar) => {
    const start = bar * ticksPerBeat * 4;
    const deltaOn = start - tick;
    const onBytes = encodeVlq(deltaOn);
    pcs.forEach((pc, i) => {
      const note = 60 + pc;
      if (i === 0) events.push(...onBytes, 0x90, note, 0x60);
      else events.push(0, 0x90, note, 0x60);
    });
    tick = start;
    const end = start + ticksPerBeat * 4 - 10;
    const deltaOff = end - tick;
    const offBytes = encodeVlq(deltaOff);
    pcs.forEach((pc, i) => {
      const note = 60 + pc;
      if (i === 0) events.push(...offBytes, 0x80, note, 0x40);
      else events.push(0, 0x80, note, 0x40);
    });
    tick = end;
  });
  events.push(...encodeVlq(0), 0xff, 0x2f, 0x00);

  const trackLen = events.length;
  const track = [
    0x4d, 0x54, 0x72, 0x6b,
    (trackLen >> 24) & 0xff,
    (trackLen >> 16) & 0xff,
    (trackLen >> 8) & 0xff,
    trackLen & 0xff,
    ...events,
  ];
  const header = [
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1,
    (ticksPerBeat >> 8) & 0xff,
    ticksPerBeat & 0xff,
  ];
  return new Uint8Array([...header, ...track]);
}

describe('guessChordFromPcs', () => {
  it('recognises C major and Am', () => {
    expect(guessChordFromPcs([0, 4, 7])).toMatchObject({ root: 0, q: '' });
    expect(guessChordFromPcs([9, 0, 4])).toMatchObject({ root: 9, q: 'm' });
  });

  it('prefers dominant 7 when b7 is present', () => {
    expect(guessChordFromPcs([0, 4, 7, 10])).toMatchObject({ root: 0, q: '7' });
  });
});

describe('parseMidiNotes', () => {
  it('reads note ons with absolute ticks', () => {
    const bytes = buildChordMidi({ chords: [[0, 4, 7], [5, 9, 0]] });
    const { notes, ticksPerBeat, bpm } = parseMidiNotes(bytes);
    expect(ticksPerBeat).toBe(480);
    expect(bpm).toBe(100);
    expect(notes.length).toBeGreaterThanOrEqual(6);
    expect(notes.every((n) => n.channel !== 9)).toBe(true);
  });
});

describe('chordsFromMidi', () => {
  it('extracts a parseable progression from block chords', () => {
    // C, F, Am, G
    const bytes = buildChordMidi({
      chords: [
        [0, 4, 7],
        [5, 9, 0],
        [9, 0, 4],
        [7, 11, 2],
      ],
      bpm: 96,
    });
    const result = chordsFromMidi(bytes);
    expect(result.bpm).toBe(96);
    expect(result.bars).toBe(4);
    const parsed = parse(result.text);
    expect(parsed).toHaveLength(4);
    expect(parsed.map((c) => c.root)).toEqual([0, 5, 9, 7]);
  });

  it('throws on non-midi input', () => {
    expect(() => chordsFromMidi(new Uint8Array([1, 2, 3]))).toThrow(/MIDI/);
  });
});

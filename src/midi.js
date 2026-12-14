import { FLAT, MAX_BARS, Q, chord, mod, sym } from './theory.js';

/** Prefer simpler qualities when scores tie. */
const QUALITY_ORDER = [
  '',
  'm',
  '7',
  'm7',
  'maj7',
  'dim',
  'sus2',
  'sus4',
  '7sus4',
  'm7b5',
  'add9',
  'madd9',
  '9',
  'maj9',
  'm9',
  '13',
  '7b9',
  'maj7#11',
  '7#11',
];

function readStr(view, offset, n) {
  let s = '';
  for (let i = 0; i < n; i++) s += String.fromCharCode(view.getUint8(offset + i));
  return s;
}

function readVlq(view, offset) {
  let value = 0;
  let o = offset;
  for (;;) {
    const b = view.getUint8(o++);
    value = (value << 7) | (b & 0x7f);
    if (!(b & 0x80)) break;
  }
  return { value, offset: o };
}

/**
 * Best-effort chord label from a set of pitch classes (0–11).
 * @returns {{ root: number, q: string } | null}
 */
export function guessChordFromPcs(pcs) {
  const set = [...new Set(pcs.map((p) => mod(p)))];
  if (!set.length) return null;
  if (set.length === 1) return { root: set[0], q: '' };

  let best = null;
  let bestScore = -Infinity;
  for (const root of set) {
    for (const q of QUALITY_ORDER) {
      const iv = Q[q];
      if (!iv) continue;
      const templ = [...new Set(iv.map((i) => mod(root + i)))];
      let matched = 0;
      for (const p of templ) if (set.includes(p)) matched += 1;
      if (matched < 2) continue;
      let extra = 0;
      for (const p of set) if (!templ.includes(p)) extra += 1;
      const missing = templ.length - matched;
      const score = matched * 3 - extra * 2 - missing;
      if (score > bestScore) {
        bestScore = score;
        best = { root, q };
      }
    }
  }
  return best || { root: set[0], q: '' };
}

/**
 * Parse SMF Type 0/1 into sounding notes (drums channel 10 skipped).
 * @returns {{ notes: { tick: number, duration: number, midi: number, channel: number }[], ticksPerBeat: number, bpm: number }}
 */
export function parseMidiNotes(bytes) {
  const buf = bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes;
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (buf.length < 14 || readStr(view, 0, 4) !== 'MThd') {
    throw Error('Keine gültige MIDI-Datei.');
  }
  const headerLen = view.getUint32(4);
  const format = view.getUint16(8);
  const ntrks = view.getUint16(10);
  const division = view.getUint16(12);
  if (division & 0x8000) throw Error('SMPTE-MIDI wird nicht unterstützt.');
  const ticksPerBeat = division;
  let offset = 8 + headerLen;

  const notes = [];
  let bpm = 120;
  let tempoChanges = [{ tick: 0, us: 500000 }];

  for (let t = 0; t < ntrks; t++) {
    if (readStr(view, offset, 4) !== 'MTrk') throw Error('Beschädigte MIDI-Spur.');
    const trackLen = view.getUint32(offset + 4);
    let o = offset + 8;
    const end = o + trackLen;
    let tick = 0;
    let running = 0;
    const active = new Map(); // key channel<<8|note → startTick

    while (o < end) {
      const vlq = readVlq(view, o);
      tick += vlq.value;
      o = vlq.offset;
      let status = view.getUint8(o);
      if (status < 0x80) {
        if (!running) throw Error('Ungültiges MIDI-Event.');
        status = running;
      } else {
        o += 1;
        running = status >= 0xf0 ? 0 : status;
      }

      if (status === 0xff) {
        const type = view.getUint8(o++);
        const len = readVlq(view, o);
        o = len.offset;
        if (type === 0x51 && len.value === 3) {
          const us = (view.getUint8(o) << 16) | (view.getUint8(o + 1) << 8) | view.getUint8(o + 2);
          tempoChanges.push({ tick, us });
          bpm = Math.round(60_000_000 / us);
        }
        o += len.value;
        continue;
      }
      if (status === 0xf0 || status === 0xf7) {
        const len = readVlq(view, o);
        o = len.offset + len.value;
        continue;
      }

      const cmd = status & 0xf0;
      const channel = status & 0x0f;
      if (cmd === 0x90 || cmd === 0x80) {
        const note = view.getUint8(o++);
        const vel = view.getUint8(o++);
        const key = (channel << 8) | note;
        if (channel === 9) continue; // drums
        if (cmd === 0x90 && vel > 0) {
          active.set(key, tick);
        } else {
          const start = active.get(key);
          if (start != null) {
            notes.push({
              tick: start,
              duration: Math.max(1, tick - start),
              midi: note,
              channel,
            });
            active.delete(key);
          }
        }
      } else if (cmd === 0xa0 || cmd === 0xb0 || cmd === 0xe0) {
        o += 2;
      } else if (cmd === 0xc0 || cmd === 0xd0) {
        o += 1;
      } else {
        throw Error('Unbekanntes MIDI-Event.');
      }
    }
    for (const [key, start] of active) {
      notes.push({
        tick: start,
        duration: Math.max(1, tick - start),
        midi: key & 0xff,
        channel: key >> 8,
      });
    }
    offset = end;
  }

  void format;
  void tempoChanges;
  return { notes, ticksPerBeat, bpm };
}

/**
 * Extract a chord-symbol progression for the Akkordfeld.
 * @returns {{ text: string, bpm: number, bars: number, truncated: boolean }}
 */
export function chordsFromMidi(bytes, { maxBars = MAX_BARS } = {}) {
  const { notes, ticksPerBeat, bpm } = parseMidiNotes(bytes);
  if (!notes.length) throw Error('In der MIDI-Datei wurden keine Noten gefunden.');

  const barTicks = ticksPerBeat * 4;
  let maxTick = 0;
  for (const n of notes) maxTick = Math.max(maxTick, n.tick + n.duration);
  const totalBars = Math.max(1, Math.ceil(maxTick / barTicks));
  const useBars = Math.min(totalBars, maxBars);
  const truncated = totalBars > maxBars;

  const symbols = [];
  let last = null;
  for (let b = 0; b < useBars; b++) {
    const start = b * barTicks;
    const end = start + barTicks;
    const pcs = [];
    for (const n of notes) {
      const nEnd = n.tick + n.duration;
      if (n.tick < end && nEnd > start) pcs.push(mod(n.midi));
    }
    let g = guessChordFromPcs(pcs);
    if (!g && last) g = last;
    if (!g) continue;
    last = g;
    symbols.push(sym(chord(g.root, g.q, null, FLAT[g.root])));
  }

  if (!symbols.length) throw Error('Aus der MIDI-Datei ließ sich keine Akkordfolge lesen.');

  return {
    text: symbols.join(', '),
    bpm: Math.max(40, Math.min(200, bpm || 120)),
    bars: symbols.length,
    truncated,
  };
}

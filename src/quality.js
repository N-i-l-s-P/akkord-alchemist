import { nextCenter, voice } from './arrange.js';
import { mod } from './theory.js';

// Compare the first phrase by relative roots, not key, extensions or total length.
export function similarOpening(a, b) {
  if (a.length < 4 || b.length < 4) return false;
  const matches = a.slice(1, 4).filter((c, i) =>
    mod(c.root - a[0].root) === mod(b[i + 1].root - b[0].root));
  return matches.length >= 2;
}

// Rank only alternative realizations of a curated phrase, never user edits.
// Use the same voicings and bass register as the score, including the loop seam.
export function loopCost(chords, lage, program) {
  let center = 65;
  const parts = chords.map(c => {
    const notes = voice(c, center, lage, program);
    center = nextCenter(notes);
    return { pitches: notes.map(n => n.midi), bass: c.bass ?? c.root };
  });
  return parts.reduce((cost, part, i) => {
    const next = parts[(i + 1) % parts.length];
    const jump = Math.abs(part.bass - next.bass);
    const motion = next.pitches.reduce((sum, pitch) =>
      sum + Math.min(...part.pitches.map(p => Math.abs(pitch - p))), 0);
    const bassCost = jump === 0 ? 8 : jump === 6 ? 6 : Math.max(0, jump - 7);
    return cost + (motion + bassCost) * (i === parts.length - 1 ? 2 : 1);
  }, 0);
}

// Alchi writes a single, quarter-note tempo into the ABC header.
export function tempoOf({ abc, bpm }) {
  const q = abc?.match(/^Q:[ \t]*(?:1\/4[ \t]*=[ \t]*)?(\d+)\b(?!\/)/m);
  return Number(q?.[1]) || Number(bpm) || 72;
}

export function atTempo(abc, bpm) {
  const line = `Q:1/4=${bpm}`;
  if (/^Q:/m.test(abc)) return abc.replace(/^Q:.*$/m, line);
  return abc.replace(/^K:/m, `${line}\nK:`);
}

// Track position in beats, not elapsed seconds. All generated bars are 4/4.
export function offsetAtTempo(seconds, fromBpm, toBpm, bars) {
  const beats = seconds * fromBpm / 60;
  return (bars ? beats % (bars * 4) : beats) * 60 / toBpm;
}

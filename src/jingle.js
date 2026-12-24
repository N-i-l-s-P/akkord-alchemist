export const JINGLE_BPM = 160;
export const JINGLE_GAIN = 0.32;
export const JINGLE_BELLS = [
  { midi: 64, beats: 0.5 },
  { midi: 64, beats: 0.5 },
  { midi: 64, beats: 1 },
  { midi: 64, beats: 0.5 },
  { midi: 64, beats: 0.5 },
  { midi: 64, beats: 1 },
  { midi: 64, beats: 0.5 },
  { midi: 67, beats: 0.5 },
  { midi: 60, beats: 0.75 },
  { midi: 62, beats: 0.25 },
  { midi: 64, beats: 2 },
];

let playing = [];

export function jingleSeconds(bpm = JINGLE_BPM) {
  return JINGLE_BELLS.reduce((sum, note) => sum + note.beats, 0) * 60 / bpm;
}

export async function playJingle(audio) {
  if (!audio) return;
  await audio.resume();
  playing.forEach((node) => {
    try { node.stop(); } catch { /* already stopped */ }
  });
  playing = [];
  const beat = 60 / JINGLE_BPM;
  const master = audio.createGain();
  master.gain.value = JINGLE_GAIN;
  master.connect(audio.destination);
  let time = audio.currentTime;
  JINGLE_BELLS.forEach((note) => {
    const duration = note.beats * beat;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 440 * 2 ** ((note.midi - 69) / 12);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.34, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + Math.max(duration * 0.88, 0.08));
    osc.connect(gain).connect(master);
    osc.start(time);
    osc.stop(time + duration);
    playing.push(osc);
    time += duration;
  });
}

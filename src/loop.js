// abcjs pads every rendered buffer with a 200 ms fade. Live looping has to
// restart at the written length and let that fade overlap the next downbeat.

export function musicalLoopSeconds({ totalTime, bars, bpm, bufferDuration } = {}) {
  const scored = Number(totalTime);
  if (scored > 0) return scored;
  const beats = (Number(bars) || 0) * 4;
  const tempo = Number(bpm) || 0;
  if (beats > 0 && tempo > 0) return beats * 60 / tempo;
  return Number(bufferDuration) || 0;
}

export function loopRestartAt({ playClock, playOffset, loopSeconds } = {}) {
  const clock = Number(playClock) || 0;
  const offset = Math.max(0, Number(playOffset) || 0);
  const loop = Number(loopSeconds) || 0;
  return clock + Math.max(0, loop - offset);
}

export function wrapHeardSeconds(raw, loopSeconds, looping) {
  const seconds = Math.max(0, Number(raw) || 0);
  const loop = Number(loopSeconds) || 0;
  if (!looping || !(loop > 0) || seconds < loop) return seconds;
  return seconds % loop;
}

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

export function advanceHighlightAge(age, previous, current, loopSeconds) {
  const loop = Number(loopSeconds) || 0;
  const prev = Number(previous) || 0;
  const now = Number(current) || 0;
  if (!(loop > 0)) return Number(age) || 0;
  const delta = now >= prev ? now - prev : (loop - prev) + now;
  return (Number(age) || 0) + Math.max(0, delta);
}

export function highlightLoopDone(age, loopSeconds) {
  const loop = Number(loopSeconds) || 0;
  return loop > 0 && (Number(age) || 0) >= loop - 0.005;
}

// How full one grid tile is at a musical position measured in bars:
// played bars stay full, the sounding bar fills left to right over its
// own duration, later bars stay empty.
export function gridFill(positionBars, barIndex) {
  const pos = Number(positionBars);
  if (!Number.isFinite(pos)) return 0;
  return Math.min(1, Math.max(0, pos - barIndex));
}

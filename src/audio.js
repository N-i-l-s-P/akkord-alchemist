import ABCJS from 'abcjs';

const TONES = {
  0: ['triangle', 0.005, 1.2],
  4: ['sine', 0.005, 1.6],
  24: ['sawtooth', 0.004, 0.6],
  48: ['sawtooth', 0.15, 0],
  89: ['triangle', 0.4, 0],
};

export let ctx = null;
export let offline = false;

export async function renderOwn(view, abcText, program) {
  const bpm = +((abcText.match(/^Q:.*=\s*(\d+)/m) || [])[1]) || 72,
    sec = 240 / bpm;
  const notes = view.setUpAudio({ chordsOff: true }).tracks.flat().filter((e) => e.cmd === 'note');
  if (!notes.length) throw Error('Der ABC-Code enthält keine Noten.');
  const end = Math.max(...notes.map((n) => (n.start + n.duration) * sec));
  const oc = new OfflineAudioContext(2, Math.ceil((end + 1) * 44100), 44100);
  const filter = oc.createBiquadFilter();
  filter.frequency.value = 2800;
  filter.connect(oc.destination);
  const [type, att, dec] = TONES[program];
  notes.forEach((n) => {
    const o = oc.createOscillator(),
      g = oc.createGain(),
      t = n.start * sec,
      off = t + Math.max(n.duration * sec, att);
    const peak = (type === 'sawtooth' ? 0.06 : 0.11) * (n.volume || 80) / 100 * (0.85 + Math.random() * 0.3);
    o.type = type;
    o.frequency.value = 440 * Math.pow(2, (n.pitch - 69) / 12);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + att);
    if (dec) g.gain.setTargetAtTime(peak * 0.15, t + att, dec / 3);
    g.gain.setTargetAtTime(0, off, 0.1);
    o.connect(g).connect(filter);
    o.start(t);
    o.stop(off + 0.8);
  });
  return oc.startRendering();
}

export async function getAudio(view, abcText, program) {
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  await ctx.resume();
  if (!offline) {
    try {
      const s = new ABCJS.synth.CreateSynth();
      const r = await s.init({ visualObj: view, audioContext: ctx, options: { chordsOff: true } });
      if (r && r.error && r.error.length) throw Error('samples');
      await s.prime();
      return s.getAudioBuffer();
    } catch (e) {
      offline = true;
    }
  }
  return renderOwn(view, abcText, program);
}

export const hint = () =>
  offline ? 'Eingebauter Synthesizer aktiv, weil die Instrument-Samples nicht laden.' : '';

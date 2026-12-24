import ABCJS from 'abcjs';
import { colorTake, isolateVoice, limitPeak, programsFromAbc, shapeBass, shapeEPiano, shapeGuitar, shapePiano, voiceBalance } from './sound.js';
import { tempoOf } from './tempo.js';

function applyColor(buffer, program) {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const colored = limitPeak(colorTake(channels, buffer.sampleRate, program));
  const out = ctx.createBuffer(colored.length, colored[0].length, buffer.sampleRate);
  colored.forEach((data, i) => out.copyToChannel(data, i));
  return out;
}

const TONES = {
  0: ['triangle', 0.005, 1.2],
  4: ['sine', 0.005, 1.6],
  24: ['sawtooth', 0.004, 0.6],
  32: ['triangle', 0.01, 0.8],
  33: ['sawtooth', 0.008, 0.5],
  38: ['sawtooth', 0.006, 0.4],
  43: ['triangle', 0.02, 1.0],
  48: ['sawtooth', 0.15, 0],
  89: ['triangle', 0.4, 0],
};

export let ctx = null;
export let offline = false;

export async function renderOwn(view, abcText, program) {
  const sec = 240 / tempoOf({ abc: abcText });
  const notes = view.setUpAudio({ chordsOff: true }).tracks.flat().filter((e) => e.cmd === 'note');
  if (!notes.length) throw Error('Der ABC-Code enthält keine Noten.');
  const end = Math.max(...notes.map((n) => (n.start + n.duration) * sec));
  const oc = new OfflineAudioContext(2, Math.ceil((end + 1) * 44100), 44100);
  const filter = oc.createBiquadFilter();
  filter.frequency.value = 2800;
  filter.connect(oc.destination);
  notes.forEach((n) => {
    const tone = TONES[n.instrument] || TONES[program] || TONES[0];
    const [type, att, dec] = tone;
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

async function renderBuffer(view, abcText, program) {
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

function mixVoices(upper, bass, balance) {
  const length = Math.max(upper.length, bass.length);
  const channels = Math.max(upper.numberOfChannels, bass.numberOfChannels, 2);
  const out = ctx.createBuffer(channels, length, upper.sampleRate);
  for (let c = 0; c < channels; c++) {
    const mixed = out.getChannelData(c);
    const up = upper.getChannelData(Math.min(c, upper.numberOfChannels - 1));
    const low = bass.getChannelData(Math.min(c, bass.numberOfChannels - 1));
    for (let i = 0; i < length; i++) {
      mixed[i] = (up[i] || 0) * balance.upper + (low[i] || 0) * balance.bass;
    }
  }
  return out;
}

async function renderAbc(abcText) {
  const host = document.createElement('div');
  return ABCJS.renderAbc(host, abcText, { add_classes: true })[0];
}

function noteOnsets(view, abcText) {
  const barSeconds = 240 / tempoOf({ abc: abcText });
  return [...new Set(
    view.setUpAudio({ chordsOff: true }).tracks.flat()
      .filter((event) => event.cmd === 'note')
      .map((event) => event.start * barSeconds),
  )];
}

function applyShape(buffer, channels) {
  const out = ctx.createBuffer(channels.length, channels[0].length, buffer.sampleRate);
  channels.forEach((data, i) => out.copyToChannel(data, i));
  return out;
}

function shapeUpper(buffer, view, abcText, program) {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const onsets = noteOnsets(view, abcText);
  if (String(program) === '4') {
    return applyShape(buffer, shapeEPiano(channels, buffer.sampleRate, onsets, 240 / tempoOf({ abc: abcText })));
  }
  if (String(program) === '24') return applyShape(buffer, shapeGuitar(channels, buffer.sampleRate, onsets));
  if (String(program) === '0') {
    return applyShape(buffer, shapePiano(channels, buffer.sampleRate, onsets, 240 / tempoOf({ abc: abcText })));
  }
  return buffer;
}

function shapeLow(buffer, view, abcText, program) {
  if (String(program) !== '33' && String(program) !== '43') return buffer;
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  return applyShape(buffer, shapeBass(channels, buffer.sampleRate, noteOnsets(view, abcText)));
}

function silentLike(buffer) {
  return ctx.createBuffer(Math.max(2, buffer.numberOfChannels), buffer.length, buffer.sampleRate);
}

const audioCache = new Map();

function rememberAudio(key, buffer) {
  audioCache.set(key, buffer);
  if (audioCache.size > 8) audioCache.delete(audioCache.keys().next().value);
  return buffer;
}

export async function resumeAudio() {
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  await ctx.resume();
  return ctx;
}

export async function getAudio(view, abcText, program) {
  await resumeAudio();
  const key = `${program || ''}|${offline ? 'own' : 'sample'}|${abcText}`;
  if (audioCache.has(key)) return audioCache.get(key);
  const voices = programsFromAbc(abcText);
  const upperProgram = String(program || voices.upper);
  const balance = voiceBalance(upperProgram, voices.bass);
  const shaped = upperProgram === '0' || upperProgram === '4' || upperProgram === '24' || voices.bass === '33' || voices.bass === '43';
  if (!shaped && balance.upper === 1 && balance.bass === 1) {
    return rememberAudio(key, applyColor(await renderBuffer(view, abcText, program), program));
  }
  const upperAbc = isolateVoice(abcText, 'upper');
  const bassAbc = isolateVoice(abcText, 'bass');
  const upperView = await renderAbc(upperAbc);
  const upper = shapeUpper(await renderBuffer(upperView, upperAbc, voices.upper), upperView, upperAbc, upperProgram);
  let bass;
  if (!bassAbc.split('\n').some((line, index, lines) => {
    const voice = lines.slice(0, index + 1).reverse().find((entry) => entry === 'V:1' || entry === 'V:2');
    return voice === 'V:2' && !line.startsWith('%%') && /[A-Ga-g]/.test(line);
  })) {
    bass = silentLike(upper);
  } else {
    const bassView = await renderAbc(bassAbc);
    bass = shapeLow(await renderBuffer(bassView, bassAbc, voices.bass), bassView, bassAbc, voices.bass);
  }
  return rememberAudio(key, applyColor(mixVoices(upper, bass, balance), program));
}

export const hint = () =>
  offline ? 'Eingebauter Synthesizer aktiv, weil die Instrument-Samples nicht laden.' : '';

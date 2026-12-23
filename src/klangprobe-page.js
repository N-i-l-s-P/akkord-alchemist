import { applyGain, blindOrder, loudnessGain, ROUNDS, SOURCES } from './klangprobe.js';

// abcjs caches notes by instrument name only. A second soundfont needs its own module copy.
async function loadAbc(sourceId) {
  const module = await import(`/node_modules/.vite/deps/abcjs.js?font=${sourceId}`);
  return module.default;
}

const $ = (id) => document.getElementById(id);
const takes = {};
let audio = null;
let playing = null;

function setStatus(text) {
  $('status').textContent = text;
}

function channelsOf(buffer) {
  return Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
}

function bufferFromChannels(ctx, channels, sampleRate) {
  const buffer = ctx.createBuffer(channels.length, channels[0].length, sampleRate);
  channels.forEach((data, i) => buffer.copyToChannel(data, i));
  return buffer;
}

async function renderTake(round, source) {
  const ABCJS = await loadAbc(source.id);
  const view = ABCJS.renderAbc('paper', round.abc, { add_classes: true })[0];
  const synth = new ABCJS.synth.CreateSynth();
  const result = await synth.init({
    visualObj: view,
    audioContext: audio,
    options: { chordsOff: true, soundFontUrl: source.url },
  });
  if (result?.error?.length) throw Error(source.name);
  await synth.prime();
  const raw = synth.getAudioBuffer();
  const channels = channelsOf(raw);
  const gain = loudnessGain(channels);
  return bufferFromChannels(audio, applyGain(channels, gain), raw.sampleRate);
}

function stop() {
  if (playing) {
    playing.stop();
    playing = null;
  }
}

function play(buffer) {
  stop();
  const src = audio.createBufferSource();
  src.buffer = buffer;
  src.connect(audio.destination);
  src.start();
  playing = src;
}

$('prepare').onclick = async () => {
  $('prepare').disabled = true;
  setStatus('Klänge laden …');
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    await audio.resume();
    for (const round of ROUNDS) {
      const order = blindOrder(Object.keys(SOURCES));
      takes[round.id] = { order, buffers: {} };
      for (const id of order) {
        setStatus(`${round.label}: ${SOURCES[id].name} laden …`);
        takes[round.id].buffers[id] = await renderTake(round, SOURCES[id]);
      }
      $(`${round.id}Round`).hidden = false;
    }
    $('reveal').hidden = false;
    setStatus('Bereit. Höre A und B in jeder Runde.');
  } catch (error) {
    setStatus('Laden fehlgeschlagen: ' + error.message);
    $('prepare').disabled = false;
  }
};

document.querySelectorAll('[data-round]').forEach((button) => {
  button.onclick = () => {
    const take = takes[button.dataset.round];
    const id = take?.order[+button.dataset.slot];
    if (id) play(take.buffers[id]);
  };
});

$('reveal').onclick = () => {
  $('revealText').hidden = false;
  $('revealText').textContent = ROUNDS.map((round) => {
    const order = takes[round.id]?.order || [];
    return `${round.label}: A = ${SOURCES[order[0]]?.name}, B = ${SOURCES[order[1]]?.name}`;
  }).join(' · ');
};

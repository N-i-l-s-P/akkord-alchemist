export function save(blob, ext, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name.toLowerCase() + '.' + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

// Overlap-add the loops so the release tails stay natural
export function encodeWav(buf, loops, seconds) {
  const rate = buf.sampleRate,
    ch = buf.numberOfChannels,
    len = Math.round(seconds * rate);
  const total = len * (loops - 1) + buf.length,
    dv = new DataView(new ArrayBuffer(44 + total * ch * 2));
  const str = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  dv.setUint32(4, 36 + total * ch * 2, true);
  str(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, ch, true);
  dv.setUint32(24, rate, true);
  dv.setUint32(28, rate * ch * 2, true);
  dv.setUint16(32, ch * 2, true);
  dv.setUint16(34, 16, true);
  str(36, 'data');
  dv.setUint32(40, total * ch * 2, true);
  for (let c = 0; c < ch; c++) {
    const src = buf.getChannelData(c),
      mix = new Float32Array(total);
    for (let n = 0; n < loops; n++) for (let i = 0; i < src.length; i++) mix[n * len + i] += src[i];
    for (let i = 0; i < total; i++)
      dv.setInt16(44 + (i * ch + c) * 2, Math.max(-1, Math.min(1, mix[i])) * 32767, true);
  }
  return new Blob([dv], { type: 'audio/wav' });
}

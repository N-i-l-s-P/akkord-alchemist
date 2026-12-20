const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function writeU16(view, offset, n) {
  view.setUint16(offset, n, true);
}
function writeU32(view, offset, n) {
  view.setUint32(offset, n, true);
}

function asBytes(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return new TextEncoder().encode(String(data));
}

/** Uncompressed ZIP (store). Fine for WAV/MIDI/ABC batches. */
export function zipStore(files) {
  const encoded = files.map((file) => ({
    name: new TextEncoder().encode(file.name),
    data: asBytes(file.data),
  }));
  const now = new Date();
  const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
  const dosDate = (((now.getFullYear() - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
  let offset = 0;
  const locals = [];
  const centrals = [];
  for (const file of encoded) {
    const crc = crc32(file.data);
    const local = new Uint8Array(30 + file.name.length + file.data.length);
    const lv = new DataView(local.buffer);
    writeU32(lv, 0, 0x04034b50);
    writeU16(lv, 4, 20);
    writeU16(lv, 8, 0);
    writeU16(lv, 10, dosTime);
    writeU16(lv, 12, dosDate);
    writeU32(lv, 14, crc);
    writeU32(lv, 18, file.data.length);
    writeU32(lv, 22, file.data.length);
    writeU16(lv, 26, file.name.length);
    local.set(file.name, 30);
    local.set(file.data, 30 + file.name.length);
    const central = new Uint8Array(46 + file.name.length);
    const cv = new DataView(central.buffer);
    writeU32(cv, 0, 0x02014b50);
    writeU16(cv, 4, 20);
    writeU16(cv, 6, 20);
    writeU16(cv, 12, dosTime);
    writeU16(cv, 14, dosDate);
    writeU32(cv, 16, crc);
    writeU32(cv, 20, file.data.length);
    writeU32(cv, 24, file.data.length);
    writeU16(cv, 28, file.name.length);
    writeU32(cv, 42, offset);
    central.set(file.name, 46);
    locals.push(local);
    centrals.push(central);
    offset += local.length;
  }
  const centralSize = centrals.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  writeU32(ev, 0, 0x06054b50);
  writeU16(ev, 8, files.length);
  writeU16(ev, 10, files.length);
  writeU32(ev, 12, centralSize);
  writeU32(ev, 16, offset);
  const total = offset + centralSize + end.length;
  const out = new Uint8Array(total);
  let p = 0;
  for (const part of [...locals, ...centrals, end]) {
    out.set(part, p);
    p += part.length;
  }
  return new Blob([out], { type: 'application/zip' });
}

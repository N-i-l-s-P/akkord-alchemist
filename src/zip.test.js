import { describe, expect, it } from 'vitest';
import { zipStore } from './zip.js';

describe('zipStore', () => {
  it('builds a ZIP starting with the local file header signature', async () => {
    const blob = zipStore([
      { name: 'a.txt', data: new TextEncoder().encode('hello') },
      { name: 'b.txt', data: new TextEncoder().encode('world') },
    ]);
    expect(blob.type).toBe('application/zip');
    const buf = new Uint8Array(await blob.arrayBuffer());
    expect([...buf.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const text = new TextDecoder().decode(buf);
    expect(text).toContain('a.txt');
    expect(text).toContain('b.txt');
    expect(text).toContain('hello');
  });
});

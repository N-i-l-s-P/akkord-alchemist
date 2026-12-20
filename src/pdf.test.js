import { describe, expect, it } from 'vitest';
import { rgbPagesToPdf } from './pdf.js';

function solid(width, height, rgb = [255, 255, 255]) {
  const data = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    data[i * 3] = rgb[0];
    data[i * 3 + 1] = rgb[1];
    data[i * 3 + 2] = rgb[2];
  }
  return data;
}

describe('rgbPagesToPdf', () => {
  it('writes a PDF with one page per RGB image', async () => {
    const blob = await rgbPagesToPdf([
      { rgb: solid(8, 6), width: 8, height: 6 },
      { rgb: solid(10, 4, [0, 0, 0]), width: 10, height: 4 },
    ]);
    expect(blob.type).toBe('application/pdf');
    const text = new TextDecoder().decode(await blob.arrayBuffer());
    expect(text.startsWith('%PDF')).toBe(true);
    expect(text).toContain('/Count 2');
    expect(text).toMatch(/\/Width 8 \/Height 6/);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
  });
});

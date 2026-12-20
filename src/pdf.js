function enc(str) {
  return new TextEncoder().encode(str);
}

function concat(parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

async function deflate(bytes) {
  if (typeof CompressionStream !== 'function') return null;
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Build a multi-page PDF from raw RGB page images (lossless).
 * @param {{ rgb: Uint8Array, width: number, height: number }[]} pages
 */
export async function rgbPagesToPdf(pages) {
  if (!pages?.length) throw Error('Keine PDF-Seiten.');
  const objs = [];
  const add = (body) => {
    objs.push(body);
    return objs.length;
  };

  const catalogId = add(null);
  const pagesId = add(null);
  const pageIds = [];

  for (const page of pages) {
    const rgb = page.rgb instanceof Uint8Array ? page.rgb : new Uint8Array(page.rgb);
    const w = Math.max(1, Math.round(page.width));
    const h = Math.max(1, Math.round(page.height));
    const packed = await deflate(rgb);
    const payload = packed || rgb;
    const filter = packed ? ' /Filter /FlateDecode' : '';
    const imgId = add(
      concat([
        enc(
          `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8${filter} /Length ${payload.length} >>\nstream\n`,
        ),
        payload,
        enc('\nendstream'),
      ]),
    );
    // Fit onto A4 width in PDF points, keep aspect.
    const pageW = 595;
    const pageH = Math.max(1, Math.round((h / w) * pageW));
    const content = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im0 Do Q`;
    const contentId = add(enc(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    const pageId = add(
      enc(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Contents ${contentId} 0 R /Resources << /XObject << /Im0 ${imgId} 0 R >> >> >>`,
      ),
    );
    pageIds.push(pageId);
  }

  objs[catalogId - 1] = enc(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  objs[pagesId - 1] = enc(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`,
  );

  const chunks = [enc('%PDF-1.4\n')];
  const offsets = [0];
  let pos = chunks[0].length;
  objs.forEach((body, i) => {
    offsets.push(pos);
    const head = enc(`${i + 1} 0 obj\n`);
    const tail = enc('\nendobj\n');
    chunks.push(head, body, tail);
    pos += head.length + body.length + tail.length;
  });
  const xrefPos = pos;
  let xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  xref += `trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  chunks.push(enc(xref));
  return new Blob([concat(chunks)], { type: 'application/pdf' });
}

/* ═══════════════════════════════════════════════════
   NicheInk · the PNG writer (E16 Part 2, plan §5; shared since v4 Create image, Part 3b)
   /js/shared/png.js   (no DOM; needs js/shared/zip.js for the CRC-32 and the browser's
                        CompressionStream; tested by tests/shared-png.test.js)

   Used by 09 Cover's full image, the A+ pictures (as kdpCover.export.png) and the figures
   (js/figures/paint-canvas.js). Any size, row by row; zlib by CompressionStream. RGB, 8 bit,
   no alpha, 300 DPI. The same pixels give the same bytes in the same browser.

   kdpPng.png(width, height, rows, band, { gray }) → PNG bytes; rows(y0, y1) → Promise<RGBA rows>
     gray: true (v4 Part 8b, only the figures use it): when every pixel is gray (r = g = b), the file has one channel
       of 8 bits, with the same pixels in about half the bytes. One pixel with a colour: the RGB file, byte for byte.
       How it knows: it looks at each pixel while it writes the one channel, and the header is made after the last row.
       The first coloured pixel ends that try, and the picture is asked again from its first row, as RGB. So rows() must
       give the same rows twice, and never more than one band is held as RGBA.
   kdpPng.chunk(type, data)               → one PNG chunk with its length and CRC
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  function chunk(type, data) {
    const t = new TextEncoder().encode(type);
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    out.set(t, 4); out.set(data, 8);
    const crcIn = new Uint8Array(4 + data.length); crcIn.set(t, 0); crcIn.set(data, 4);
    dv.setUint32(8 + data.length, root.kdpZip.crc32(crcIn));
    return out;
  }

  /**
   * rows(y0, y1) → Promise<Uint8ClampedArray> RGBA of rows y0..y1-1 (full width).
   * RGB, 8 bit, filter Up, sRGB chunk, 300 DPI (pHYs 11811 px a meter). gray: one channel, when every pixel is gray.
   */
  async function png(width, height, rows, band = 256, { gray = false } = {}) {
    return (gray && await write(width, height, rows, band, 1)) || write(width, height, rows, band, 3);
  }

  /** One row of RGBA (from s) into cur, as RGB or as one channel. False: one channel, and a pixel has a colour. */
  function row(rgba, s, cur, width, ch) {
    if (ch === 3) {
      for (let x = 0; x < width; x++, s += 4) { cur[x * 3] = rgba[s]; cur[x * 3 + 1] = rgba[s + 1]; cur[x * 3 + 2] = rgba[s + 2]; }
      return true;
    }
    for (let x = 0; x < width; x++, s += 4) {
      const v = rgba[s];
      if (rgba[s + 1] !== v || rgba[s + 2] !== v) return false;
      cur[x] = v;
    }
    return true;
  }

  /** The file with ch channels, 3 or 1. Null: one channel is not enough, because a pixel has a colour. */
  async function write(width, height, rows, band, ch) {
    const line = width * ch;
    const cs = new root.CompressionStream('deflate');
    const writer = cs.writable.getWriter();
    const outChunks = [];
    const reading = (async () => { const r = cs.readable.getReader(); for (;;) { const { done, value } = await r.read(); if (done) break; outChunks.push(value); } })();
    let prev = new Uint8Array(line);
    for (let y0 = 0; y0 < height; y0 += band) {
      const y1 = Math.min(height, y0 + band);
      const rgba = await rows(y0, y1);
      const buf = new Uint8Array((y1 - y0) * (1 + line));
      for (let y = 0; y < y1 - y0; y++) {
        const o = y * (1 + line);
        buf[o] = 2;   // Up
        const cur = new Uint8Array(line);
        if (!row(rgba, y * width * 4, cur, width, ch)) { await Promise.allSettled([writer.abort(), reading]); return null; }
        for (let i = 0; i < line; i++) buf[o + 1 + i] = (cur[i] - prev[i]) & 255;
        prev = cur;
      }
      await writer.write(buf);
    }
    await writer.close();
    await reading;
    const idat = new Uint8Array(outChunks.reduce((n, c) => n + c.length, 0));
    let at = 0; for (const c of outChunks) { idat.set(c, at); at += c.length; }
    const ihdr = new Uint8Array(13);
    const dv = new DataView(ihdr.buffer);
    dv.setUint32(0, width); dv.setUint32(4, height); ihdr[8] = 8; ihdr[9] = ch === 1 ? 0 : 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    const phys = new Uint8Array(9); const pv = new DataView(phys.buffer); pv.setUint32(0, 11811); pv.setUint32(4, 11811); phys[8] = 1;
    const parts = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('sRGB', new Uint8Array([0])), chunk('pHYs', phys)];
    for (let i = 0; i < idat.length; i += 1 << 20) parts.push(chunk('IDAT', idat.subarray(i, Math.min(idat.length, i + (1 << 20)))));
    parts.push(chunk('IEND', new Uint8Array(0)));
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }

  root.kdpPng = Object.freeze({ png, chunk });
})(globalThis);

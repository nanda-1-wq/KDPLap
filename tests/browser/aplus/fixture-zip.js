// Reads the last .zip the A+ page made for a download (v3 stage 3 Part 10), from window.__blobs (the mock's init script).
// [{ name, size, kind, w, h, rgb, corner, text }] in the zip's own order. kind, w, h and rgb come from the file's own
// header, not from its name: a PNG's IHDR (color type 2 or 6 is RGB), a JPEG's frame (3 parts is RGB, 4 is CMYK).
// corner is the color of the pixel at 10, 10 after the browser decoded the file.
const AZIP = {
  read: (page) => page.evaluate(async () => {
    const b = window.__blobs[window.__blobs.length - 1];
    if (!b) return null;
    const bytes = new Uint8Array(await b.arrayBuffer()), v = new DataView(bytes.buffer), td = new TextDecoder(), out = [];
    let end = bytes.length - 22;
    while (v.getUint32(end, true) !== 0x06054b50) end--;
    for (let i = 0, p = v.getUint32(end + 16, true); i < v.getUint16(end + 10, true); i++) {
      const size = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
      const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), f = bytes.slice(from, from + size), d = new DataView(f.buffer);
      const one = { name: td.decode(bytes.slice(p + 46, p + 46 + n)), size, stored: v.getUint16(p + 10, true) === 0 };
      if (f[0] === 0x89 && f[1] === 0x50) Object.assign(one, { kind: 'png', w: d.getUint32(16), h: d.getUint32(20), rgb: [2, 6].includes(f[25]) && f[24] === 8 });
      else if (f[0] === 0xff && f[1] === 0xd8) {
        let q = 2;
        while (!(f[q + 1] >= 0xc0 && f[q + 1] <= 0xc2)) q += 2 + d.getUint16(q + 2);
        Object.assign(one, { kind: 'jpg', h: d.getUint16(q + 5), w: d.getUint16(q + 7), rgb: f[q + 9] === 3 });
      } else one.text = td.decode(f);
      if (one.kind) {
        const img = await createImageBitmap(new Blob([f], { type: one.kind === 'png' ? 'image/png' : 'image/jpeg' })), c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        one.corner = [...g.getImageData(10, 10, 1, 1).data].join();
      }
      out.push(one);
      p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return out;
  }),
  count: (page) => page.evaluate(() => window.__blobs.length)
};

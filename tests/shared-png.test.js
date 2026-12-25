// deno test --allow-read tests/shared-png.test.js   (from the repo root)
// v4 Create image, Part 3b: the PNG writer (js/shared/png.js, kdpPng). It was moved out of 09's export
// (js/cover/export.js), so 09, the A+ pictures and the figures write PNG files with the same code. Proved here:
// - every page and loader that loads js/cover/export.js loads zip.js, then png.js, before it;
// - kdpCover.export.png IS kdpPng.png (A+ calls it by that name), and export.js holds no writer of its own;
// - the file itself: signature, chunks in order with a right CRC, RGB 8 bit, 300 DPI, and the pixels read back;
// - the option gray (Part 8b, for the figures only): one channel when every pixel is gray, with the same pixels; the
//   RGB file byte for byte when one pixel has a colour.
// That 09's and A+'s real files did not change was compared once in the browser at STOP 3b: 13 of 13 files byte-equal,
// old code against new (3 full images of 09, 10 A+ pictures). tests/browser/aplus/t-templates-real.mjs keeps the A+
// goldens.
import { assert, assertEquals, assertRejects, assertStrictEquals } from "jsr:@std/assert@1";
import "./lib/aplus-load.js";

const P = globalThis.kdpPng, Z = globalThis.kdpZip;
const read = (p) => Deno.readTextFileSync(new URL(`../${p}`, import.meta.url));

/** Every tracked page, test page and loader that loads js/cover/export.js, found on disk (not a list to forget). */
function loaders() {
  const out = [];
  const walk = (dir) => {
    for (const e of Deno.readDirSync(new URL(`../${dir}`, import.meta.url))) {
      if (e.name.startsWith(".") || e.name === "node_modules" || e.name === "shots") continue;
      const p = `${dir}/${e.name}`;
      if (e.isDirectory) walk(p);
      else if (/\.(html|js|mjs|ts)$/.test(e.name) && /(?:src="|import ")[^"]*js\/cover\/export\.js"/.test(read(p))) out.push(p);
    }
  };
  for (const d of ["app", "js", "tests", "tools"]) walk(d);
  return out.sort();
}

Deno.test("zip.js, then png.js, then 09's export.js, in every page and loader that has export.js", () => {
  const found = loaders();
  assertEquals(found, ["app/book.html", "tests/browser/aplus/engine.html", "tests/browser/cover/engine.html", "tests/lib/aplus-load.js"]);
  for (const p of found) {
    const s = read(p), at = (f) => { const i = s.indexOf(`js/${f}"`); assert(i > 0, `${p} loads ${f}`); return i; };
    assert(at("shared/zip.js") < at("shared/png.js"), `${p}: zip.js before png.js`);
    assert(at("shared/png.js") < at("cover/export.js"), `${p}: png.js before export.js`);
  }
});

Deno.test("one writer: 09's name for it is the shared one", () => {
  assertStrictEquals(globalThis.kdpCover.export.png, P.png);
  const src = read("js/cover/export.js");
  assert(!/CompressionStream|IHDR|IDAT/.test(src), "export.js has no PNG writer of its own");
});

const picture = (w, h) => {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) px.set([(i * 7) & 255, (i * 13) & 255, (i * 29) & 255, 255], i * 4);
  return px;
};
const rowsOf = (px, w) => (y0, y1) => Promise.resolve(px.subarray(y0 * w * 4, y1 * w * 4));

/** A PNG's chunks, each CRC checked, and its pixels (filter Up only). */
async function parse(b) {
  assertEquals([...b.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const dv = new DataView(b.buffer, b.byteOffset), chunks = [];
  for (let at = 8; at < b.length;) {
    const n = dv.getUint32(at), type = new TextDecoder().decode(b.subarray(at + 4, at + 8)), data = b.subarray(at + 8, at + 8 + n);
    assertEquals(dv.getUint32(at + 8 + n), Z.crc32(b.subarray(at + 4, at + 8 + n)), `CRC of ${type}`);
    chunks.push({ type, data }); at += 12 + n;
  }
  const ih = new DataView(chunks[0].data.buffer, chunks[0].data.byteOffset), w = ih.getUint32(0), h = ih.getUint32(4);
  const idat = new Blob(chunks.filter((c) => c.type === "IDAT").map((c) => c.data));
  const raw = new Uint8Array(await new Response(idat.stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
  const each = chunks[0].data[9] === 0 ? 1 : 3;   // numbers for one pixel: color type 0 is gray, 2 is RGB
  const flat = new Uint8Array(w * h * each), line = w * each;
  assertEquals(raw.length, h * (line + 1));
  for (let y = 0; y < h; y++) {
    assertEquals(raw[y * (line + 1)], 2, "filter Up");
    for (let x = 0; x < line; x++) flat[y * line + x] = (raw[y * (line + 1) + 1 + x] + (y ? flat[(y - 1) * line + x] : 0)) & 255;
  }
  const rgb = each === 3 ? flat : Uint8Array.from({ length: w * h * 3 }, (_, i) => flat[Math.floor(i / 3)]);
  return { chunks, w, h, head: [...chunks[0].data.subarray(8)], rgb };
}

Deno.test("the file: chunks, CRC, RGB 8 bit with no alpha, 300 DPI, the pixels, and the same bytes twice", async () => {
  const w = 37, h = 600, px = picture(w, h);
  const a = await P.png(w, h, rowsOf(px, w)), b = await P.png(w, h, rowsOf(px, w));
  assertEquals(a, b);
  const r = await parse(a);
  assertEquals(r.chunks.map((c) => c.type), ["IHDR", "sRGB", "pHYs", "IDAT", "IEND"]);
  assertEquals([r.w, r.h, r.head], [w, h, [8, 2, 0, 0, 0]]);
  const ph = r.chunks[2].data, dv = new DataView(ph.buffer, ph.byteOffset);
  assertEquals([dv.getUint32(0), dv.getUint32(4), ph[8]], [11811, 11811, 1]);
  assertEquals(Math.round(11811 * 0.0254), 300);
  const want = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i++) want.set(px.subarray(i * 4, i * 4 + 3), i * 3);
  assertEquals(r.rgb, want);
});

Deno.test("the bands do not change the file", async () => {
  const w = 20, h = 50, px = picture(w, h);
  assertEquals((await parse(await P.png(w, h, rowsOf(px, w), 7))).rgb, (await parse(await P.png(w, h, rowsOf(px, w)))).rgb);
});

const grayPicture = (w, h) => {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { const v = (i * 7 + (i >> 5)) & 255; px.set([v, v, v, 255], i * 4); }
  return px;
};

Deno.test("gray: true, and every pixel is gray: one channel of 8 bits, the same size, DPI and pixels as the RGB file", async () => {
  for (const [w, h, band] of [[37, 600, 256], [20, 50, 7], [1, 1, 256]]) {
    const px = grayPicture(w, h), rows = rowsOf(px, w), asked = [];
    const g = await P.png(w, h, (a, b) => { asked.push(a); return rows(a, b); }, band, { gray: true });
    const [a, b] = [await parse(g), await parse(await P.png(w, h, rows, band))];
    assertEquals([a.w, a.h, a.head], [w, h, [8, 0, 0, 0, 0]]);
    assertEquals(b.head, [8, 2, 0, 0, 0], "without the option it is RGB, as before");
    assertEquals(a.rgb, b.rgb);
    assertEquals(a.chunks.map((c) => c.type), b.chunks.map((c) => c.type));
    assertEquals(a.chunks[2].data, b.chunks[2].data, "300 DPI");
    assertEquals(asked, Array.from({ length: Math.ceil(h / band) }, (_, i) => i * band), "every band is asked once");
    assertEquals(await P.png(w, h, rows, band, { gray: true }), g);
  }
});

Deno.test("gray: true, and one pixel has a colour, wherever it is: the RGB file, byte for byte", async () => {
  const w = 20, h = 50;
  for (const at of [0, 7 * w, 26 * w + 3, w * h - 1]) for (const c of [0, 1, 2]) {
    const px = grayPicture(w, h);
    px[at * 4 + c] ^= 1;   // the smallest colour there is
    assertEquals(await P.png(w, h, rowsOf(px, w), 7, { gray: true }), await P.png(w, h, rowsOf(px, w), 7), `pixel ${at}, channel ${c}`);
  }
});

Deno.test("gray: true, and the rows fail: the error comes out", async () => {
  await assertRejects(() => P.png(4, 9, (a) => (a ? Promise.reject(new Error("no rows")) : Promise.resolve(grayPicture(4, 3))), 3, { gray: true }), Error, "no rows");
});

Deno.test("chunk: length, name, data and CRC", () => {
  const c = P.chunk("IEND", new Uint8Array(0));
  assertEquals([...c], [0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]);
});

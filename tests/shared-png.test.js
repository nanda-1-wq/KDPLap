// deno test --allow-read tests/shared-png.test.js   (from the repo root)
// v4 Create image, Part 3b: the PNG writer (js/shared/png.js, kdpPng). It was moved out of 09's export
// (js/cover/export.js), so 09, the A+ pictures and the figures write PNG files with the same code. Proved here:
// - every page and loader that loads js/cover/export.js loads zip.js, then png.js, before it;
// - kdpCover.export.png IS kdpPng.png (A+ calls it by that name), and export.js holds no writer of its own;
// - the file itself: signature, chunks in order with a right CRC, RGB 8 bit, 300 DPI, and the pixels read back.
// That 09's and A+'s real files did not change was compared once in the browser at STOP 3b: 13 of 13 files byte-equal,
// old code against new (3 full images of 09, 10 A+ pictures). tests/browser/aplus/t-templates-real.mjs keeps the A+
// goldens.
import { assert, assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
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
  const rgb = new Uint8Array(w * h * 3), line = w * 3;
  for (let y = 0; y < h; y++) {
    assertEquals(raw[y * (line + 1)], 2, "filter Up");
    for (let x = 0; x < line; x++) rgb[y * line + x] = (raw[y * (line + 1) + 1 + x] + (y ? rgb[(y - 1) * line + x] : 0)) & 255;
  }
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

Deno.test("chunk: length, name, data and CRC", () => {
  const c = P.chunk("IEND", new Uint8Array(0));
  assertEquals([...c], [0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]);
});

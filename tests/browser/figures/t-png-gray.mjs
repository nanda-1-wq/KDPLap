// node tests/browser/figures/t-png-gray.mjs   (from the repo root; Playwright's Chromium, about 15 s)
// v4 Create image, Part 8b: a figure's PNG with one gray channel holds the pixels of the RGB file it was before. One
// page has the PNG writer and the painter of commit 182d999 (read with git show, nothing is checked out), the other the
// ones of now; all else is the same. Made-up words only.
//   A. 11 types in 4 styles, print (5 x 8) and narrow (10 types: a Comparison has no narrow picture, it is a table
//      there), normal labels, and sentences of 80 characters: the same width,
//      height and 300 DPI, and each pixel of the new file is the pixel of the old one. Read twice: from the bytes of the
//      two files here (zlib, no browser), and as Chromium shows them;
//   B. a picture with a colour emoji, also when only its last box has one: the old file, byte for byte;
//   C. one picture is painted once, and never more than one band of it is held as RGBA; one with an emoji is started again.
// Control: one gray that is off by 1 in one pixel is seen by both ways to read. Prints the bytes before and after.
import { execFileSync } from 'node:child_process';
import { inflateSync } from 'node:zlib';
import '../../fixtures/figure-sheet.js';
import { types } from '../../fixtures/figure-cases.js';
import { checker, figChromium, REPO } from './lib.mjs';

const BEFORE = '182d999', OLD = ['js/shared/png.js', 'js/figures/paint-canvas.js'];
const SETS = [['normal', globalThis.figureSheet.NORMAL], ['long real', Object.values(types(globalThis.figureSheet.longReal))]];
const T = checker(), { ok } = T;

/** A PNG of ours, from its bytes: size, DPI, color type, and one Buffer of samples (filter Up, 8 bit). */
function decode(b64) {
  const b = Buffer.from(b64, 'base64'), out = { bytes: b.length }, idat = [];
  for (let at = 8; at < b.length; at += 12 + b.readUInt32BE(at)) {
    const n = b.readUInt32BE(at), type = b.toString('latin1', at + 4, at + 8), d = b.subarray(at + 8, at + 8 + n);
    if (type === 'IHDR') Object.assign(out, { w: d.readUInt32BE(0), h: d.readUInt32BE(4), bits: d[8], color: d[9] });
    if (type === 'pHYs') out.dpi = d.toString('hex');
    if (type === 'IDAT') idat.push(d);
  }
  const raw = inflateSync(Buffer.concat(idat)), ch = out.color === 0 ? 1 : 3, line = out.w * ch;
  if (raw.length !== out.h * (line + 1)) throw new Error('not the bytes of its size');
  out.px = Buffer.alloc(out.h * line);
  for (let y = 0; y < out.h; y++) {
    if (raw[y * (line + 1)] !== 2) throw new Error('not the filter Up');
    for (let x = 0; x < line; x++) out.px[y * line + x] = raw[y * (line + 1) + 1 + x] + (y ? out.px[(y - 1) * line + x] : 0);
  }
  return out;
}
/** How many pixels of the one-channel file g are not the pixel of the RGB file c. */
const off = (g, c) => { let n = 0; for (let i = 0; i < g.px.length; i++) if (g.px[i] !== c.px[i * 3] || g.px[i] !== c.px[i * 3 + 1] || g.px[i] !== c.px[i * 3 + 2]) n++; return n; };

const now = await figChromium(), old = await figChromium();
let code = 1;
try {
  await old.ctx.route(/127\.0\.0\.1:5500\/js\//, (route) => {
    const f = OLD.find((x) => route.request().url().split('?')[0].endsWith(`/${x}`));
    if (!f) return route.continue();
    return route.fulfill({ status: 200, contentType: 'text/javascript', body: execFileSync('git', ['show', `${BEFORE}:${f}`], { cwd: REPO, encoding: 'utf8' }) });
  });
  await old.page.reload();
  await old.page.waitForFunction(() => globalThis.figLab);
  await now.page.evaluate(() => {
    /** The pixels of two PNGs as this browser shows them: how many differ. */
    globalThis.shown = async (a, b) => {
      const read = async (s) => {
        const im = new Image(); im.src = `data:image/png;base64,${s}`; await im.decode();
        const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
        const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
        return new Uint32Array(g.getImageData(0, 0, cv.width, cv.height).data.buffer);
      };
      const [x, y] = [await read(a), await read(b)];
      let n = Math.abs(x.length - y.length);
      for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) n++;
      return n;
    };
  });
  const png = (c, f, o) => c.page.evaluate(async ([f, o]) => (await figLab.png(f, o)).b64, [f, o]);

  /* ── A ── */
  const sum = {};
  let last = null;
  for (const style of ['classic', 'modern', 'clean', 'warm']) for (const mode of ['narrow', 'print']) {
    const bad = []; let n = 0, pixels = 0;
    for (const [set, figs] of SETS) for (const f of figs) {
      if (mode === 'narrow' && f.type === 'comparison') {   // there is no narrow drawing of it: it is a table in the EPUB
        if (await now.page.evaluate((f) => figLab.draw(f, { mode: 'narrow' }), f)) bad.push('a Comparison has a narrow drawing now');
        continue;
      }
      const [a, b] = await Promise.all([png(old, f, { style, mode }), png(now, f, { style, mode })]), [c, g] = [decode(a), decode(b)], name = `${f.type} ${set}`;
      n++; pixels += g.px.length;
      if (c.color !== 2 || g.color !== 0 || g.bits !== 8) bad.push(`${name}: color types ${c.color} and ${g.color}`);
      if (c.w !== g.w || c.h !== g.h || c.dpi !== g.dpi || g.dpi !== '00002e2300002e2301') bad.push(`${name}: another size or DPI`);
      const files = off(g, c), screen = await now.page.evaluate(([a, b]) => shown(a, b), [a, b]);
      if (files || screen) bad.push(`${name}: ${files} pixels differ in the files, ${screen} on the screen`);
      const k = `${mode} ${set}`, s = sum[k] = sum[k] || [0, 0]; s[0] += c.bytes; s[1] += g.bytes;
      last = { c, g, a, b };
    }
    ok(n === (mode === 'narrow' ? 20 : 22) && !bad.length, `A ${style} ${mode}: ${n} pictures: the same size, 300 DPI and pixels as the RGB file`, bad.slice(0, 3).join(' | ') || `${(pixels / 1e6).toFixed(1)} million pixels`);
  }
  for (const [k, [a, b]] of Object.entries(sum)) console.log(`     ${k}, ${k.startsWith('narrow') ? 40 : 44} pictures: RGB ${Math.round(a / 1024)} KB, one channel ${Math.round(b / 1024)} KB (${Math.round(b * 100 / a)}%)`);

  const at = last.g.px.length >> 1;
  last.g.px[at] ^= 1;
  const seen = await now.page.evaluate(async (b64) => {
    const im = new Image(); im.src = `data:image/png;base64,${b64}`; await im.decode();
    const w = im.naturalWidth, h = im.naturalHeight, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const px = g.getImageData(0, 0, w, h).data, i = (Math.floor(h / 2) * w + 5) * 4;
    for (const k of [0, 1, 2]) px[i + k] ^= 1;
    return shown(b64, figLab.b64(await kdpPng.png(w, h, async (a, b) => px.subarray(a * w * 4, b * w * 4), 256, { gray: true })));
  }, last.b);
  ok(off(last.g, last.c) === 1 && seen === 1, 'control: one pixel that is off by 1 is seen, in the files and on the screen', `${seen}`);

  /* ── B, C ── */
  const steps = (...items) => ({ v: 1, kind: 'drawing', type: 'steps', items, caption: '', alt: '' });
  const many = steps('Smile \u{1F600}', 'Sit', 'Stand'), end = steps(...Array.from({ length: 7 }, (_, i) => `A long label number ${i + 1}, with more words in it, so that it takes lines`), 'Done \u{1F389}');
  for (const [name, f] of [['in the first box', many], ['only in the last box', end]]) for (const mode of ['narrow', 'print']) {
    const [a, b] = [await png(old, f, { style: 'classic', mode }), await png(now, f, { style: 'classic', mode })];
    ok(a === b && decode(b).color === 2, `B ${mode}, a colour emoji ${name}: the RGB file of before, byte for byte`, `${decode(b).bytes} bytes`);
  }
  const spy = (f) => now.page.evaluate(async (f) => {
    const real = CanvasRenderingContext2D.prototype.getImageData, asked = [];
    CanvasRenderingContext2D.prototype.getImageData = function (x, y, w, h) { asked.push(h); return real.call(this, x, y, w, h); };
    try { const r = await figLab.png(f, { style: 'classic' }); return { asked, h: r.h }; } finally { CanvasRenderingContext2D.prototype.getImageData = real; }
  }, f);
  const tall = await spy(steps(...Array.from({ length: 8 }, () => 'WWWWWWWWW '.repeat(8).trim()))), e = await spy(end), rows = (x) => x.asked.reduce((a, b) => a + b, 0);
  ok(tall.h > 2048 && rows(tall) === tall.h && Math.max(...tall.asked) === 1024, 'C a tall gray picture: each row is painted once, at most 1,024 rows are held', `${tall.asked.join(' + ')} = ${tall.h}`);
  ok(rows(e) > e.h && rows(e) <= 2 * e.h && Math.max(...e.asked) <= 1024, 'C with an emoji: it is started again, once', `${e.asked.join(' + ')}, the picture has ${e.h} rows`);
  ok(!now.errors.length && !old.errors.length, 'no page error', now.errors.concat(old.errors).join(' | '));
  code = T.end();
} finally { await old.close(); await now.close(); }
process.exit(code);

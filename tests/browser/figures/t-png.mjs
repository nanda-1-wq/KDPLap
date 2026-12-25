// node tests/browser/figures/t-png.mjs   (from the repo root; Playwright's Chromium, about 30 s)
// v4 Create image, Part 3b: a figure as a PNG file (js/figures/paint-canvas.js, js/shared/png.js). Made-up words only.
//   A. 11 types in 4 styles, narrow and print (5 x 8), with normal labels and with sentences of 80 characters:
//      the size, 300 DPI, one gray channel of 8 bits without alpha (Part 8b; it was RGB), and every pixel gray
//      (R = G = B). That the pixels are the ones of the RGB file: t-png-gray.mjs;
//   B. the same picture twice is the same file;
//   C. a picture taller than its limit is drawn whole, down to its last line;
//   D. a font that is not there, has no Bold, or fails gives "figure_font"; no canvas gives "figure_canvas"; the
//      canvas is freed each time, also after an error;
//   E. colour emoji: they are the only coloured pixels, and that picture is RGB. This also shows that the gray check
//      can fail.
// Prints the largest file and the slowest picture.
import '../../fixtures/figure-sheet.js';
import { LABELS, types } from '../../fixtures/figure-cases.js';
import { checker, figChromium } from './lib.mjs';

const STYLES = ['classic', 'modern', 'clean', 'warm'];
const NORMAL = globalThis.figureSheet.NORMAL, LONG = Object.values(types(globalThis.figureSheet.longReal));
const T = checker(), { ok } = T;

/** The file's own header: size, bits, color type, pixels per meter, and the names of its chunks. */
function head(b64) {
  const b = Buffer.from(b64, 'base64'), out = { chunks: [], bytes: b.length };
  for (let at = 8; at < b.length; at += 12 + b.readUInt32BE(at)) {
    const type = b.toString('latin1', at + 4, at + 8), d = at + 8;
    out.chunks.push(type);
    if (type === 'IHDR') Object.assign(out, { w: b.readUInt32BE(d), h: b.readUInt32BE(d + 4), bits: b[d + 8], color: b[d + 9] });
    if (type === 'pHYs') Object.assign(out, { ppm: b.readUInt32BE(d), ppmY: b.readUInt32BE(d + 4), unit: b[d + 8] });
  }
  return out;
}

const c = await figChromium();
let code = 1;
try {
  const big = { bytes: 0 }, slow = { ms: 0 }, sums = {};
  for (const style of STYLES) for (const mode of ['narrow', 'print']) for (const [set, figs] of [['normal', NORMAL], ['long real', LONG]]) {
    const bad = []; let n = 0;
    for (const f of figs) {
      if (mode === 'narrow' && f.type === 'comparison') continue;   // a table in the Kindle book, never a picture
      const r = await c.page.evaluate(async ([f, o]) => { const r = await figLab.png(f, o); return { ...r, px: await figLab.pixels(r.b64), twice: (await figLab.png(f, o)).b64 === r.b64 }; }, [f, { style, mode }]);
      const h = head(r.b64), k = mode === 'narrow' ? 4 : 300 / 72, name = `${f.type} ${set} ${style} ${mode}`; n++;
      const width = mode === 'narrow' ? 1440 : 1125, height = Math.ceil(Number((r.d.h * k).toFixed(3)));
      if (h.w !== width || h.h !== height || h.w !== r.w || h.h !== r.h) bad.push(`${f.type}: ${h.w} x ${h.h}, not ${width} x ${height}`);
      if (h.bits !== 8 || h.color !== 0 || h.chunks.includes('tRNS') || r.px.clear) bad.push(`${f.type}: not one gray channel without alpha`);
      if (h.ppm !== 11811 || h.ppmY !== 11811 || h.unit !== 1) bad.push(`${f.type}: ${h.ppm} pixels per meter`);
      if (r.px.coloured) bad.push(`${f.type}: ${r.px.coloured} coloured pixels, ${r.px.worst}`);
      if (r.px.dark < 300) bad.push(`${f.type}: almost nothing is drawn`);
      if (!r.twice) bad.push(`${f.type}: B another file the second time`);
      if (h.bytes > big.bytes) Object.assign(big, { bytes: h.bytes, name, w: h.w, h: h.h });
      if (r.ms > slow.ms) Object.assign(slow, { ms: r.ms, name });
      (sums[`${mode} ${set}`] = sums[`${mode} ${set}`] || []).push(h.bytes);
    }
    ok(!bad.length, `A B ${style} ${mode} ${set}: ${n} pictures: size, 300 DPI, one channel, every pixel gray, the same file twice`, bad.slice(0, 3).join(' | '));
  }
  for (const [k, v] of Object.entries(sums)) console.log(`     ${k}: ${Math.round(Math.min(...v) / 1024)} to ${Math.round(Math.max(...v) / 1024)} KB, middle ${Math.round(v.sort((a, b) => a - b)[v.length >> 1] / 1024)} KB`);
  ok(big.bytes < 1024 * 1024 && slow.ms < 3000, 'A the largest file and the slowest picture', `${Math.round(big.bytes / 1024)} KB, ${big.w} x ${big.h}: ${big.name}; ${Math.round(slow.ms)} ms: ${slow.name}`);

  const tall = await c.page.evaluate(async (figs) => {
    const out = [];
    for (const f of figs) {
      const d = await figLab.draw(f, { mode: 'narrow' });
      if (d.fits) continue;
      const r = await figLab.png(f, {}), px = await figLab.pixels(r.b64);
      // The last thing drawn: some ink in the rows of the lowest shape.
      const bm = await createImageBitmap(new Blob([figLab.bytes(r.b64)])), cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height;
      const g = cv.getContext('2d'); g.drawImage(bm, 0, 0);
      const low = Math.max(...d.shapes.filter((x) => x.t === 'text').map((x) => x.y)), p = g.getImageData(0, Math.floor((low - 10) * 4), cv.width, 40).data;
      out.push({ type: f.type, h: r.h, want: Math.ceil(Number((d.h * 4).toFixed(3))), ink: p.some((v, i) => i % 4 === 0 && v < 64), w: px.w });
    }
    return out;
  }, [...LONG.filter((f) => f.type !== 'comparison'), { v: 1, kind: 'drawing', type: 'steps', items: Array.from({ length: 7 }, () => 'W'.repeat(80)), caption: '', alt: '' }]);
  ok(tall.length && tall.every((x) => x.h === x.want && x.ink), `C ${tall.length} pictures over their limit are drawn whole`, tall.map((x) => `${x.type} ${x.w} x ${x.h}`).join(', '));

  const err = await c.page.evaluate(async (f) => {
    const d = await figLab.draw(f, { mode: 'narrow' }), out = {}, sizes = [], real = document.createElement.bind(document), made = [];
    const doc = (o) => ({ fonts: document.fonts, createElement: (n) => { const e = real(n); made.push(e); return e; }, ...o });
    const run = async (name, o) => { try { const r = await kdpFigurePng.make(d, o); out[name] = `a picture of ${r.bytes.length} bytes`; } catch (e) { out[name] = e.code || e.message; } };
    const bytes = await (await fetch('../.cache/format/' + (() => { const x = kdpFormatFiles.FONTS[kdpFormatFiles.STYLE_FAMILIES.warm[0]].find((y) => y.face === '400Regular'); return `${x.pkg}/${x.path}`; })())).arrayBuffer();
    document.fonts.add(new FontFace('only-regular', bytes, { weight: '400' }));
    document.fonts.add(new FontFace('broken', 'url(no-such-file.ttf)', { weight: '400' }));
    document.fonts.add(new FontFace('broken', 'url(no-such-file.ttf)', { weight: '700' }));
    await run('good', { font: 'fig-modern', doc: doc() });
    await run('unknown', { font: 'no-such-font', doc: doc() });
    await run('no bold', { font: 'only-regular', doc: doc() });
    await run('broken', { font: 'broken', doc: doc() });
    await run('no canvas', { font: 'fig-modern', doc: doc({ createElement: (n) => { const e = real(n); made.push(e); e.getContext = () => null; return e; } }) });
    await run('blank', { font: 'fig-modern', doc: doc({ createElement: (n) => { const e = real(n), get = e.getContext.bind(e); made.push(e); e.getContext = (...a) => { const x = get(...a), g = x.getImageData.bind(x); x.getImageData = (...b) => { const r = g(...b); r.data.fill(0); return r; }; return x; }; return e; } }) });
    sizes.push(...made.map((e) => e.width * e.height));
    return { out, sizes, bold: d.shapes.some((x) => x.bold) };
  }, NORMAL.find((f) => f.type === 'numbers'));
  ok(err.bold && /^a picture/.test(err.out.good) && ['unknown', 'no bold', 'broken'].every((k) => err.out[k] === 'figure_font') && err.out['no canvas'] === 'figure_canvas' && err.out.blank === 'figure_canvas', 'D the errors have their codes', JSON.stringify(err.out));
  ok(err.sizes.length === 3 && err.sizes.every((n) => n === 0), 'D every canvas is freed, also after an error; no canvas is made without the font', err.sizes.join());

  const emoji = await c.page.evaluate(async (f) => {
    const r = await figLab.png(f, {}), all = await figLab.pixels(r.b64);
    const none = await figLab.png({ ...f, items: f.items.map((s) => s.replace(/[^ -~]/gu, '')) }, {});
    // Control: does an opaque canvas give coloured edges here? (Why the painter does not use one.)
    const cv = document.createElement('canvas'); cv.width = 600; cv.height = 80;
    const g = cv.getContext('2d', { alpha: false, willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 80); g.fillStyle = '#000'; g.font = '32px fig-modern'; g.fillText('Will it have coloured edges?', 10, 50);
    const p = g.getImageData(0, 0, 600, 80).data; let opaque = 0; for (let i = 0; i < p.length; i += 4) if (p[i] !== p[i + 1] || p[i] !== p[i + 2]) opaque++;
    return { all, b64: r.b64, none: none.b64, without: await figLab.pixels(none.b64), opaque };
  }, { v: 1, kind: 'drawing', type: 'steps', items: [0, 1, 2, 3].map((i) => LABELS.emoji(i, 80)), caption: '', alt: '' });
  ok(emoji.all.coloured > 500 && !emoji.without.coloured && !emoji.all.clear, 'E colour emoji are the only coloured pixels', `${emoji.all.coloured} coloured with emoji, ${emoji.without.coloured} without`);
  const [he, hn] = [head(emoji.b64), head(emoji.none)];
  ok(he.color === 2 && he.bits === 8 && !he.chunks.includes('tRNS') && hn.color === 0, 'E a picture with colour emoji is RGB, the same one without them has one channel', `color types ${he.color} and ${hn.color}`);
  console.log(`     an opaque canvas (alpha: false) in this browser: ${emoji.opaque} coloured pixels in one line of text`);
  ok(!c.errors.length, 'no page error, nothing from the network', c.errors.join(' | '));
  code = T.end();
} finally { await c.close(); }
process.exit(code);

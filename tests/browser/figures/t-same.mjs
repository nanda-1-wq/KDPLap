// node tests/browser/figures/t-same.mjs   (from the repo root; Playwright's Chromium, about 20 s)
// v4 Create image, Part 3b: do the three painters draw the same picture? One drawing of js/figures/layout.js, painted as
// the SVG of the screen (a screenshot), as the PNG file, and as Typst in a real PDF (drawn by pdf.js), at 300 DPI.
// The measure, for each pair: the share of the figure's INK that has no ink at the same place in the other picture, with
// 1 pixel (0.085 mm) allowed, and the mean difference of all pixels. Two programs never smooth an edge the same way, so
// 0 is not possible; a control shows what a shift of 0.72 pt would give.
// Made-up words only: 11 types, normal labels and sentences of 80 characters, Modern, 5 x 8; 10 types narrow (PNG, SVG).
import '../../fixtures/figure-sheet.js';
import { types } from '../../fixtures/figure-cases.js';
import { marks } from '../../lib/pdf-marks.js';
import { checker, figChromium, originOf } from './lib.mjs';

const SETS = { normal: globalThis.figureSheet.NORMAL, 'long real': Object.values(types(globalThis.figureSheet.longReal)) };
const T = checker(), { ok } = T;
const pct = (v) => `${(v * 100).toFixed(2)}%`;

const c = await figChromium({ viewport: { width: 1500, height: 900 } });
let code = 1;
try {
  await c.page.evaluate(() => {
    document.body.style.cssText = 'margin:0;background:#fff';
    Object.assign(globalThis, { grayOf: figLab.gray, compare: figLab.compare });
  });
  const shotSvg = async (f, o, w, h) => {
    await c.page.evaluate(async ([f, o, w, h]) => {
      const svg = kdpFigureSvg.draw(await figLab.draw(f, o), { font: 'fig-modern', label: 'x' });
      svg.style.cssText = `display:block;width:${w}px;height:${h}px`; document.getElementById('stage').replaceChildren(svg);
    }, [f, o, w, h]);
    return (await c.page.screenshot({ clip: { x: 0, y: 0, width: Math.ceil(w), height: Math.ceil(h) }, fullPage: true })).toString('base64');
  };
  const worst = {}, note = (k, name, v) => { if (!worst[k] || v.lost > worst[k].lost) worst[k] = { ...v, name }; };

  for (const [set, figs] of Object.entries(SETS)) {
    const book = await c.page.evaluate(async (figs) => { const r = await figLab.pdf({ figs }); globalThis.BOOK = await (await kdpTypstRun.loadPdfjs()).getDocument({ data: figLab.bytes(r.b64) }).promise; return r; }, figs.map((f, i) => ({ ...f, alt: `number ${i + 1}` })));
    if (book.error) { ok(false, `${set}: the book was made`, book.error); continue; }
    const pdf = await marks(new Uint8Array(Buffer.from(book.b64, 'base64')));
    for (const [i, f] of figs.entries()) {
      const d = book.figures[i].d, k = 300 / 72, n = pdf.figures.find((x) => x.alt === `number ${i + 1}`).page, o = originOf(d, pdf.pages[n]);
      const png = await c.page.evaluate((f) => figLab.png(f, { mode: 'print' }), f), svg = await shotSvg(f, { mode: 'print' }, d.w * k, d.h * k);
      const r = await c.page.evaluate(async ({ png, svg, n, o, w, h, k }) => {
        const page = await BOOK.getPage(n + 1), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        await page.render({ canvasContext: cv.getContext('2d'), viewport: page.getViewport({ scale: k, offsetX: -o.x * k, offsetY: -o.y * k }) }).promise;
        const P = await grayOf(png, w, h), S = await grayOf(svg, w, h), D = await grayOf(cv, w, h);
        return { 'PNG and SVG': compare(P, S, w, h), 'PDF and SVG': compare(D, S, w, h), 'PDF and PNG': compare(D, P, w, h), control: compare(S, S, w, h, 3) };
      }, { png: png.b64, svg, n, o, w: png.w, h: png.h, k });
      for (const [pair, v] of Object.entries(r)) if (pair !== 'control') note(`${pair}, print`, `${f.type} ${set}`, v);
      const pairs = Object.entries(r).filter(([p]) => p !== 'control');
      ok(pairs.every(([, v]) => v.lost < 0.01 && v.mean < 0.02) && r.control.lost > 0.02, `${set} ${f.type}`, `${pairs.map(([p, v]) => `${p} ${pct(v.lost)} / ${pct(v.mean)}`).join(', ')}; a shift would be ${pct(r.control.lost)}`);
    }
  }
  for (const [set, figs] of Object.entries(SETS)) {
    const bad = []; let count = 0;
    for (const f of figs.filter((x) => x.type !== 'comparison')) {
      const png = await c.page.evaluate((f) => figLab.png(f, {}), f), svg = await shotSvg(f, { mode: 'narrow' }, 1440, png.d.h * 4);
      const v = await c.page.evaluate(async ([p, s, w, h]) => compare(await grayOf(p, w, h), await grayOf(s, w, h), w, h), [png.b64, svg, png.w, png.h]);
      note('PNG and SVG, narrow', `${f.type} ${set}`, v); count++;
      if (v.lost >= 0.01 || v.mean >= 0.02) bad.push(`${f.type} ${pct(v.lost)} / ${pct(v.mean)}`);
    }
    ok(!bad.length, `narrow, ${set}: ${count} types, PNG and SVG`, bad.join(' | '));
  }
  for (const [k, v] of Object.entries(worst)) console.log(`     the largest, ${k}: ${pct(v.lost)} of the ink, mean ${pct(v.mean)} (${v.name})`);
  ok(!c.errors.length, 'no page error, nothing from the network', c.errors.join(' | '));
  code = T.end();
} finally { await c.close(); }
process.exit(code);

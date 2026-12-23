// node tests/browser/figures/make-sheet-3b.mjs [folder]   (from the repo root; Playwright's Chromium, about 15 s)
// v4 Create image, Part 3b: the picture sheets of the PNG and the PDF painter. Made-up words only
// (tests/fixtures/figure-sheet.js). The PDF pages are real ones: the app's own book source and print engine, drawn by pdf.js.
//   a-pdf-screen-1.png, -2.png   11 types: the 5 x 8 PDF page next to the SVG of the same drawing, Modern
//   b-png-svg.png                10 narrow PNG files at phone size (340 px) next to their SVG
//   c-pdf-long.png               Comparison, Tree and Timeline with sentences of 80 characters, PDF pages
//   d-pdf-styles.png             Steps, Venn and Icon list in the 4 styles, PDF pages
//   e-pdf-emoji.png              letters the book's font does not have: PDF page, PNG file and SVG
// Default folder: docs/reviews/v4-create-image/part3b.
import fs from 'node:fs';
import path from 'node:path';
import '../../fixtures/figure-sheet.js';
import { LABELS, types } from '../../fixtures/figure-cases.js';
import { figChromium, REPO } from './lib.mjs';
import { marks } from '../../lib/pdf-marks.js';

const OUT = path.resolve(process.argv[2] || path.join(REPO, 'docs/reviews/v4-create-image/part3b'));
fs.mkdirSync(OUT, { recursive: true });
const NORMAL = globalThis.figureSheet.NORMAL, long = types(globalThis.figureSheet.longReal);
const steps = (caption, label) => ({ v: 1, kind: 'drawing', type: 'steps', items: [0, 1, 2, 3].map((i) => label(i, 80)), caption, alt: caption });

const c = await figChromium();
try {
  const cdp = await c.ctx.newCDPSession(c.page);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1700, height: 3200, deviceScaleFactor: 2, mobile: false });
  await c.page.evaluate(() => {
    document.body.style.cssText = 'margin:0;background:#ececea;font:13px/1.4 system-ui,sans-serif;color:#222';
    globalThis.div = (css, text, ...kids) => { const e = document.createElement('div'); e.style.cssText = css; if (text) e.textContent = text; e.append(...kids); return e; };
    globalThis.show = (title, css, kids) => document.getElementById('stage').replaceChildren(div('padding:24px', '', div('font-size:18px;font-weight:600;margin-bottom:16px', title), div(css, '', ...kids)));
    /** A PDF page as a canvas of w px. */
    globalThis.pdfPage = async (pdf, n, w) => {
      const page = await pdf.getPage(n + 1), v = page.getViewport({ scale: 2 * w / page.getViewport({ scale: 1 }).width }), cv = document.createElement('canvas');
      cv.width = Math.round(v.width); cv.height = Math.round(v.height);
      cv.style.cssText = `display:block;width:${w}px;border:1px solid #999;background:#fff`;
      await page.render({ canvasContext: cv.getContext('2d'), viewport: v }).promise;
      return cv;
    };
    globalThis.svgOf = (d, style, px) => { const s = kdpFigureSvg.draw(d, { font: `fig-${style}`, label: 'x' }); s.style.cssText = `display:block;width:${px}px;height:${px * d.h / d.w}px`; return s; };
    globalThis.openPdf = async (b64) => (await kdpTypstRun.loadPdfjs()).getDocument({ data: figLab.bytes(b64) }).promise;
  });
  const shot = async (name) => {
    const clip = await c.page.evaluate(() => { const st = document.getElementById('stage'); st.style.width = 'max-content'; const r = st.getBoundingClientRect(); return { x: 0, y: 0, width: Math.ceil(r.width), height: Math.ceil(r.height), scale: 1 }; });
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
    fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
    console.log(name, clip.width, clip.height, `${Math.round(data.length * 0.75 / 1024)} KB`);
  };
  const book = async (figs, style) => {
    const r = await c.page.evaluate((o) => figLab.pdf(o), { style, figs: figs.map((f, i) => ({ ...f, alt: `number ${i + 1}` })) });
    if (r.error) throw new Error(r.error);
    const pdf = await marks(new Uint8Array(Buffer.from(r.b64, 'base64')));
    return { b64: r.b64, items: figs.map((f, i) => ({ type: f.type, d: r.figures[i].d, page: pdf.figures.find((x) => x.alt === `number ${i + 1}`).page })) };
  };
  const pages = (name, title, list, cols, w = 360) => c.page.evaluate(async ({ title, list, cols, w }) => {
    const kids = [];
    for (const b of list) { const pdf = await openPdf(b.b64); for (const x of b.items) kids.push(div('', '', div('margin-bottom:6px;color:#555', `${b.style} · ${kdpFigures.NAMES[x.type]} · page ${x.page + 1}`), await pdfPage(pdf, x.page, w))); }
    show(title, `display:grid;grid-template-columns:repeat(${cols},${w + 2}px);gap:24px;align-items:start`, kids);
  }, { title, list, cols, w }).then(() => shot(name));

  const normal = await book(NORMAL, 'modern');
  for (const [part, items] of [[1, normal.items.slice(0, 6)], [2, normal.items.slice(6)]]) {
    await c.page.evaluate(async ({ b64, items, part }) => {
      const pdf = await openPdf(b64), px = 270 * 96 / 72 * (360 / 480), kids = [];
      for (const x of items) kids.push(div('', '', div('margin-bottom:6px;color:#555', `${kdpFigures.NAMES[x.type]} · left: PDF page ${x.page + 1}, right: SVG`),
        div('display:flex;gap:14px;align-items:flex-start', '', await pdfPage(pdf, x.page, 360), div('background:#fff;border:1px solid #999;padding:14px 10px', '', svgOf(x.d, 'modern', px)))));
      show(`a${part}. The real PDF page (5 x 8, Modern) next to the SVG of the same drawing`, 'display:grid;grid-template-columns:repeat(2,690px);gap:24px;align-items:start', kids);
    }, { b64: normal.b64, items, part });
    await shot(`a-pdf-screen-${part}.png`);
  }

  await c.page.evaluate(async (figs) => {
    const kids = [];
    for (const f of figs) {
      const r = await figLab.png(f, {}), img = new Image(); img.src = `data:image/png;base64,${r.b64}`; await img.decode();
      img.style.cssText = 'display:block;width:340px';
      const box = (e) => div('background:#fff;border:1px solid #999;border-radius:12px;padding:14px', '', e);
      kids.push(div('', '', div('margin-bottom:6px;color:#555', `${kdpFigures.NAMES[f.type]} · left: PNG ${r.w} x ${r.h}, ${Math.round(r.b64.length * 0.75 / 1024)} KB, right: SVG`), div('display:flex;gap:12px;align-items:flex-start', '', box(img), box(svgOf(r.d, 'modern', 340)))));
    }
    show('b. The PNG file at phone size (340 px) next to the SVG', 'display:grid;grid-template-columns:repeat(2,752px);gap:24px;align-items:start', kids);
  }, NORMAL.filter((f) => f.type !== 'comparison'));
  await shot('b-png-svg.png');

  await pages('c-pdf-long.png', 'c. Real PDF pages, 5 x 8, Modern: sentences of 80 characters at every label', [{ style: 'Modern', ...await book([long.comparison, long.tree, long.timeline].map((f) => ({ ...f, caption: 'A caption line' })), 'modern') }], 3, 480);
  const four = [];
  for (const style of ['classic', 'modern', 'clean', 'warm']) four.push({ style, ...await book(NORMAL.filter((f) => ['steps', 'venn', 'icons'].includes(f.type)), style) });
  await pages('d-pdf-styles.png', 'd. Real PDF pages, 5 x 8, the 4 styles', four, 3, 420);

  const odd = [steps('Emoji', LABELS.emoji), steps('Arabic letters', LABELS.arabic)], oddBook = await book(odd, 'modern');
  await c.page.evaluate(async ({ b64, items, odd }) => {
    const pdf = await openPdf(b64), kids = [];
    for (const [i, x] of items.entries()) {
      const r = await figLab.png(odd[i], {}), img = new Image(); img.src = `data:image/png;base64,${r.b64}`; await img.decode(); img.style.cssText = 'display:block;width:340px;border:1px solid #999';
      kids.push(await pdfPage(pdf, x.page, 360), img, div('background:#fff;border:1px solid #999', '', svgOf(r.d, 'modern', 340)));
    }
    show('e. Letters the book font does not have: PDF page, PNG file, SVG on this computer', 'display:grid;grid-template-columns:362px 342px 342px;gap:20px;align-items:start', kids);
  }, { b64: oddBook.b64, items: oddBook.items, odd });
  await shot('e-pdf-emoji.png');
  if (c.errors.length) { console.log('ERRORS', c.errors); process.exitCode = 1; }
} finally { await c.close(); }

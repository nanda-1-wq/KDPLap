// node tests/browser/figures/make-sheet.mjs [folder]   (from the repo root; headless Chrome, about 10 s)
// v4 Create image, Part 3a: the picture sheet the owner approves the figures on. Made-up words only
// (tests/fixtures/figure-sheet.js). Drawn by js/figures/layout.js and paint-svg.js with the real book fonts.
//   a-print-normal.png, b-print-long.png   11 types in a 5 x 8 page's text width, true size (1 in = 96 px, saved at 2x)
//   c-narrow-normal.png, c-narrow-long.png 10 types in a 340 px text column, as a phone shows the Kindle picture
//   d-styles.png                           Steps, Comparison and Bar chart in the 4 styles
//   e-designs.png                          Steps and Key numbers beside designs 100b and 100c
//   f-empty-limits.png                     "Start empty", all bars 0, 0 beside 1,000,000,000, and letters the font lacks
// Default folder: docs/reviews/v4-create-image/part3a.
import fs from 'node:fs';
import path from 'node:path';
import '../format/cache-files.mjs';
import { chrome, ensureServer, BASE, REPO } from '../format/lib.mjs';

const OUT = path.resolve(process.argv[2] || path.join(REPO, 'docs/reviews/v4-create-image/part3a'));
fs.mkdirSync(OUT, { recursive: true });
const cases = await import('../../fixtures/figure-cases.js');
await import('../../fixtures/figure-sheet.js');
const S = globalThis.figureSheet;
const NORMAL = S.NORMAL, LONG = Object.values(cases.types(S.longReal));
const EMPTY = Object.entries(cases.EMPTY).map(([type, items]) => ({ v: 1, kind: 'drawing', type, items, caption: '', alt: '' }));
const bars = (caption, unit, values) => ({ v: 1, kind: 'drawing', type: 'bars', items: { unit, bars: values.map((value, i) => ({ label: `Year ${i + 1}`, value })) }, caption, alt: '' });
const words = (caption, items) => ({ v: 1, kind: 'drawing', type: 'steps', items, caption, alt: '' });
const LIMITS = [bars('Every value is 0', '%', [0, 0, 0]), bars('0 beside 1,000,000,000', '', [0, 1e9, 12.5]), words('Arabic: letters from another font', cases.LABELS.arabic ? [0, 1, 2].map((i) => cases.LABELS.arabic(i, 80)) : []), words('Emoji', [0, 1, 2].map((i) => cases.LABELS.emoji(i, 80)))];

const server = await ensureServer();
const c = await chrome();
try {
  await c.page.goto(`${BASE}tests/browser/figures/figures.html`);
  const cdp = await c.ctx.newCDPSession(c.page);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 3200, deviceScaleFactor: 2, mobile: false });
  await c.page.evaluate(async () => {
    globalThis.F = {};
    for (const s of kdpFormatRules.STYLES) F[s] = await figFonts(s);
    document.body.style.cssText = 'margin:0;background:#f3f3f1;font:13px/1.4 system-ui,sans-serif;color:#222';
    globalThis.div = (css, text, ...kids) => { const e = document.createElement('div'); e.style.cssText = css; if (text) e.textContent = text; e.append(...kids); return e; };
    globalThis.fig = (f, o) => {
      const d = kdpFigureLayout.layout(f, { fonts: F[o.style], ...o });
      const svg = kdpFigureSvg.draw(d, { font: `fig-${o.style}`, label: f.alt });
      svg.style.cssText = `display:block;width:${o.px}px;height:${o.px * d.h / d.w}px`;
      return { d, svg };
    };
    globalThis.info = (d) => `${kdpFigures.NAMES[d.type]} · ${d.size} ${d.mode === 'print' ? 'pt' : 'units'} · ${Math.round(d.h)} ${d.mode === 'print' ? 'pt' : 'units'} tall${d.room === 'page' ? ' · over half a page' : d.room === 'over' ? ' · DOES NOT FIT' : ''}`;
    globalThis.show = (title, css, kids) => { const st = document.getElementById('stage'); st.replaceChildren(div('padding:24px', '', div('font-size:18px;font-weight:600;margin-bottom:16px', title), div(css, '', ...kids))); };
  });
  // CDP's own screenshot: Playwright's puts its 1280 px screen back after each one and cuts the next sheet.
  const shot = async (name) => {
    const clip = await c.page.evaluate(() => { const st = document.getElementById('stage'); st.style.width = 'max-content'; const r = st.getBoundingClientRect(); return { x: 0, y: 0, width: Math.ceil(r.width), height: Math.ceil(r.height), scale: 1 }; });
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
    fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
    console.log(name, clip.width, clip.height);
  };

  const pages = (list, title) => c.page.evaluate(({ list, title }) => {
    const p = kdpFigureLayout.page('5x8');
    show(title, 'display:grid;grid-template-columns:repeat(3,480px);gap:24px;align-items:start', list.map((f, i) => {
      const { d, svg } = fig(f, { mode: 'print', ...p, style: 'modern', px: p.width * 96 / 72 });
      return div('', '', div('margin-bottom:6px;color:#666', info(d)),
        div('background:#fff;border:1px solid #bbb;padding:24px 48px 24px 72px;font-family:fig-modern', '', svg, div('font-size:12px;text-align:center;margin-top:8px;font-style:italic', `Figure 1.${i + 1} · ${f.caption}`)));
    }));
  }, { list, title });
  await pages(NORMAL, 'a. Print, 5 x 8 page at true size (page edge drawn, text width 3.75 in), Modern: normal labels');
  await shot('a-print-normal.png');
  await pages(LONG, 'b. Print, 5 x 8 page at true size, Modern: real sentences of 80 characters, every type at its limit');
  await shot('b-print-long.png');

  const phones = (list, title) => c.page.evaluate(({ list, title }) => {
    show(title, 'display:grid;grid-template-columns:repeat(4,372px);gap:20px;align-items:start', list.filter((f) => f.type !== 'comparison').map((f, i) => {
      const { d, svg } = fig(f, { mode: 'narrow', style: 'modern', px: 340 });
      return div('', '', div('margin-bottom:6px;color:#666', info(d)),
        div('background:#fff;border:1px solid #999;border-radius:14px;padding:16px;font:16px/1.4 fig-modern', '', div('margin-bottom:12px', 'This line is body text at 16 px.'), svg, div('font-size:14px;text-align:center;margin-top:8px;font-style:italic', `Figure 1.${i + 1} · ${f.caption}`)));
    }));
  }, { list, title });
  await phones(NORMAL, 'c. Kindle picture on a phone, 340 px text column, Modern: normal labels');
  await shot('c-narrow-normal.png');
  await phones(LONG, 'c. Kindle picture on a phone, 340 px text column, Modern: real sentences of 80 characters');
  await shot('c-narrow-long.png');

  await c.page.evaluate((list) => {
    const p = kdpFigureLayout.page('5x8');
    show('d. The 4 styles: Classic, Modern, Clean, Warm (5 x 8, true size)', 'display:grid;grid-template-columns:repeat(4,360px);gap:24px;align-items:start', list.flatMap((f) => kdpFormatRules.STYLES.map((style) => {
      const { d, svg } = fig(f, { mode: 'print', ...p, style, px: 360 });
      return div('', '', div('margin-bottom:6px;color:#666', `${style} · ${info(d)}`), div('background:#fff;padding:12px 0', '', svg));
    })));
  }, NORMAL.filter((f) => ['steps', 'comparison', 'bars'].includes(f.type)));
  await shot('d-styles.png');

  await c.page.evaluate(async (list) => {
    const p = kdpFigureLayout.page('5x8');
    const crop = async (file, x, y, w, h, scale) => {
      const img = new Image(); img.src = `../../../design/screens/${file}`; await img.decode();
      const box = div(`width:${w * scale}px;height:${h * scale}px;overflow:hidden;position:relative;background:#fff`);
      img.style.cssText = `position:absolute;left:${-x * scale}px;top:${-y * scale}px;width:${img.naturalWidth * scale}px`; box.append(img); return box;
    };
    const cell = (label, node) => div('', '', div('margin-bottom:6px;color:#666', label), div('background:#fff;padding:16px;border:1px solid #ddd', '', node));
    const [steps, numbers] = list;
    const mine = (f, o) => fig(f, { style: 'modern', ...p, ...o }).svg;
    show('e. Beside the designs: the design at the left, ours at the right', 'display:grid;grid-template-columns:repeat(2,680px);gap:20px;align-items:start', [
      cell('Design 100b, S6 Steps', await crop('100b-06-create-image-result-1440.png', 65, 270, 614, 116, 1)), cell('Ours, print layout, drawn 540 px wide', mine(steps, { mode: 'print', px: 540 })),
      cell('Design 100c, S7 in the editor', await crop('100c-06-create-image-figure-1440.png', 65, 165, 614, 95, 1)), cell('Ours, print layout, drawn 565 px wide', mine(steps, { mode: 'print', px: 565 })),
      cell('Design 100c, S11 print preview', await crop('100c-06-create-image-figure-1440.png', 80, 606, 352, 68, 1.6)), cell('Ours, print layout, true size', mine(steps, { mode: 'print', px: 360 })),
      cell('Design 100c, S11 Kindle preview', await crop('100c-06-create-image-figure-1440.png', 541, 584, 358, 150, 1.6)), cell('Ours, narrow layout, 340 px', mine(steps, { mode: 'narrow', px: 340 })),
      cell('Design 100b, S10 Key numbers', await crop('100b-06-create-image-result-1440.png', 761, 131, 614, 148, 1)), cell('Ours, print layout, drawn 564 px wide (the dashed "no source" box comes in Part 5)', mine(numbers, { mode: 'print', px: 564 }))
    ]);
  }, [NORMAL[0], NORMAL[9]]);
  await shot('e-designs.png');

  await c.page.evaluate((list) => {
    const p = kdpFigureLayout.page('5x8');
    show('f. Start empty, and the edge cases (5 x 8, true size, Modern)', 'display:grid;grid-template-columns:repeat(4,360px);gap:24px;align-items:start', list.map((f) => {
      const { d, svg } = fig(f, { mode: 'print', ...p, style: 'modern', px: 360 });
      return div('', '', div('margin-bottom:6px;color:#666', f.caption || `Empty · ${info(d)}`), div('background:#fff;padding:12px 0', '', svg));
    }));
  }, [...EMPTY, ...LIMITS]);
  await shot('f-empty-limits.png');
  if (c.errors.length) { console.log(`PAGE ERRORS ${c.errors.join(' | ')}`); process.exitCode = 1; }
} finally { await c.close(); if (server) process.kill(-server.pid); }

// NicheInk · the picture sheets of v4 Create image, Part 8a: real pages of made-up books with figures.
// node tests/browser/figures/make-sheet-8a.mjs [types] [styles] [hard] [spaces] [pdf]      (no name: all of them)
// → docs/reviews/v4-create-image/part8a/ (or OUT=<folder>). Made-up words only.
//   1-types-*.png   all 11 types, 6 x 9, Classic: whole pages with the text around them
//   2-styles.png    Steps, Comparison and Bar chart in the 4 styles, and on 5 x 8 and 8.5 x 11
//   3-hard-*.png    the hard places (hard() of tests/fixtures/figure-book.js), and a page that ends early
//   4-spaces.png    three sets of spaces beside each other: the chosen one is SPACE of js/figures/print.js
//   sample-book.pdf one whole made-up book
import fs from 'node:fs';
import path from 'node:path';
import '../../../js/shared/figures.js';
import '../../fixtures/figure-sheet.js';
import { allTypes, hard, prose, token } from '../../fixtures/figure-book.js';
import { figChromium, REPO } from './lib.mjs';

const OUT = process.env.OUT || path.join(REPO, 'docs/reviews/v4-create-image/part8a');
fs.mkdirSync(OUT, { recursive: true });
const want = process.argv.slice(2), on = (name) => !want.length || want.includes(name);
const { NORMAL, longReal } = globalThis.figureSheet;
const of = (type) => NORMAL.find((f) => f.type === type);

const c = await figChromium();
try {
  const cdp = await c.ctx.newCDPSession(c.page);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1900, height: 3200, deviceScaleFactor: 2, mobile: false });
  await c.page.evaluate(() => {
    document.body.style.cssText = 'margin:0;background:#ececea;font:13px/1.4 system-ui,sans-serif;color:#222';
    globalThis.div = (css, text, ...kids) => { const e = document.createElement('div'); e.style.cssText = css; if (text) e.textContent = text; e.append(...kids); return e; };
    globalThis.openPdf = async (b64) => (await kdpTypstRun.loadPdfjs()).getDocument({ data: figLab.bytes(b64) }).promise;
    globalThis.pdfPage = async (pdf, n, w) => {
      const page = await pdf.getPage(n), v = page.getViewport({ scale: 2 * w / page.getViewport({ scale: 1 }).width }), cv = document.createElement('canvas');
      cv.width = Math.round(v.width); cv.height = Math.round(v.height);
      cv.style.cssText = `display:block;width:${w}px;border:1px solid #999;background:#fff`;
      await page.render({ canvasContext: cv.getContext('2d'), viewport: v }).promise;
      return cv;
    };
    /** The pages that hold a figure (by its number), or all of them. */
    globalThis.pagesOf = async (pdf, all) => {
      const out = [];
      for (let n = 1; n <= pdf.numPages; n++) {
        const t = (await (await pdf.getPage(n)).getTextContent()).items.map((x) => x.str).join(' ');
        if (all ? t.trim() : /Figure \d/.test(t)) out.push(n);
      }
      return out;
    };
    globalThis.sheet = async ({ title, items, cols, w, all }) => {
      const kids = [];
      for (const it of items) {
        const pdf = await openPdf(it.b64);
        for (const n of it.pages || await pagesOf(pdf, all)) kids.push(div('', '', div('margin-bottom:6px;color:#555', `${it.name} · page ${n}`), await pdfPage(pdf, n, w)));
      }
      document.getElementById('stage').replaceChildren(div('padding:24px', '', div('font-size:18px;font-weight:600;margin-bottom:16px', title),
        div(`display:grid;grid-template-columns:repeat(${cols},${w + 2}px);gap:24px;align-items:start`, '', ...kids)));
    };
  });
  const shot = async (name) => {
    const clip = await c.page.evaluate(() => { const st = document.getElementById('stage'); st.style.width = 'max-content'; const r = st.getBoundingClientRect(); return { x: 0, y: 0, width: Math.ceil(r.width), height: Math.ceil(r.height), scale: 1 }; });
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
    fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
    console.log(name, clip.width, clip.height, `${Math.round(data.length * 0.75 / 1024)} KB`);
  };
  const book = async (o) => {
    const r = await c.page.evaluate((x) => figLab.book(x), o);
    if (r.error) throw new Error(r.error);
    return r;
  };
  const sheet = async (name, o) => { await c.page.evaluate((x) => globalThis.sheet(x), o); await shot(name); };

  if (on('types')) {
    const r = await book({ chapters: allTypes() }), pages = await c.page.evaluate(async (b) => pagesOf(await openPdf(b)), r.b64);
    const half = Math.ceil(pages.length / 2);
    for (const [i, list] of [pages.slice(0, half), pages.slice(half)].entries()) {
      await sheet(`1-types-${i + 1}.png`, { title: `1. All 11 types in a book, 6 x 9 in, Classic (${i + 1} of 2)`, cols: 3, w: 576, items: [{ name: 'Classic', b64: r.b64, pages: list }] });
    }
  }
  if (on('styles')) {
    const three = [of('steps'), of('comparison'), of('bars')], items = [];
    const chapters = [{ kind: 'chapter', title: 'Start small', sections: [{ title: 'The idea', content: [prose(1, 2), token(three[0]), prose(2, 2), token(three[1]), prose(3, 2), token(three[2]), prose(4, 3)].join('\n\n') }] }];
    for (const [style, trim] of [['classic', '6x9'], ['modern', '6x9'], ['clean', '6x9'], ['warm', '6x9'], ['modern', '5x8'], ['classic', '8.5x11']]) items.push({ name: `${style} ${trim}`, b64: (await book({ chapters, style, trim })).b64 });
    await sheet('2-styles.png', { title: '2. Steps, Comparison and Bar chart in the 4 styles, and on 5 x 8 and 8.5 x 11 in', cols: 4, w: 432, items });
  }
  if (on('hard')) {
    const plain = await book({ chapters: hard() }), drop = await book({ chapters: hard().slice(0, 1), settings: { drop_cap: true } });
    await sheet('3-hard-1.png', { title: '3. The hard places, 6 x 9 in, Classic. The first page: with a drop cap', cols: 4, w: 432, all: true, items: [{ name: 'with a drop cap', b64: drop.b64 }, { name: 'Classic', b64: plain.b64 }] });
    // A figure that does not fit on the rest of the page: the page ends early, drawing and caption go on together.
    const early = await book({ chapters: [{ kind: 'chapter', title: 'The page that ends early', sections: [{ content: [prose(1, 7), prose(2, 7), token(of('venn')), prose(3), prose(4)].join('\n\n') }] },
      { kind: 'chapter', title: 'A long caption', sections: [{ content: [prose(5), token({ ...of('steps'), caption: 'Plan a small block, study for ten minutes, and review it the next morning. It\u2019s a "tiny" loop *on purpose*, and [this](https://example.com) stays as typed: 3 + 4 = 7, #1, $5 and 50% off, always.' }), prose(6)].join('\n\n') }] }] });
    await sheet('3-hard-2.png', { title: '3b. A page that ends early, and a long caption with marks in it', cols: 4, w: 432, all: true, items: [{ name: 'Classic', b64: early.b64 }] });
  }
  if (on('spaces')) {
    const items = [], chapters = [{ kind: 'chapter', title: 'Spaces', sections: [{ content: [prose(1, 3), token(of('steps')), prose(2, 3), token(of('numbers')), prose(3, 2)].join('\n\n') }] }];
    for (const [above, gap, below] of [[12, 6, 12], [16, 8, 16], [22, 10, 22]]) {
      const b64 = await c.page.evaluate(async ({ chapters, set }) => {
        const T = kdpFormatTypst, was = T.mainTyp, S = kdpFigurePrint.SPACE;
        T.mainTyp = (...a) => was(...a).replaceAll(`above: ${S.above}pt, below: ${S.below}pt`, `above: ${set[0]}pt, below: ${set[2]}pt`).replaceAll(`#block(width: 100%, above: ${S.gap}pt)`, `#block(width: 100%, above: ${set[1]}pt)`);
        try { return (await figLab.book({ chapters })).b64; } finally { T.mainTyp = was; }
      }, { chapters, set: [above, gap, below] });
      items.push({ name: `above ${above}, gap ${gap}, below ${below} pt`, b64 });
    }
    await sheet('4-spaces.png', { title: '4. Three sets of spaces, 6 x 9 in, Classic', cols: 3, w: 576, items });
  }
  if (on('pdf')) {
    const r = await book({ chapters: allTypes(), settings: { drop_cap: true, parts: { title: true, copyright: true, contents: true } }, book: { title: 'Ten Good Minutes', subtitle: 'A made-up sample book', pen_name: 'Sample Author' } });
    fs.writeFileSync(path.join(OUT, 'sample-book.pdf'), Buffer.from(r.b64, 'base64'));
    console.log('sample-book.pdf', r.pages, 'pages', `${Math.round(r.b64.length * 0.75 / 1024)} KB`);
  }
  void longReal;
  if (c.errors.length) { console.log('ERRORS', c.errors); process.exitCode = 1; }
} finally { await c.close(); }

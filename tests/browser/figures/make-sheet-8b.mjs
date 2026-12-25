// NicheInk · the sheets, the samples and the numbers of v4 Create image, Part 8b. Made-up words only.
// node tests/browser/figures/make-sheet-8b.mjs [word] [quotes] [samples] [numbers]      (no name: all of them)
// → docs/reviews/v4-create-image/part8b/ (or OUT=<folder>)
//   3-word-*.png     pages of the Word file, opened by LibreOffice (SOFFICE=<path>), drawn by pdf.js
//   4-quotes.png     one figure with quotes, before (the layout.js of commit 182d999) and after: the narrow picture
//                    of the EPUB, and a real page of the Print PDF
//   sample-book.*    one made-up book with all 11 types: .epub, .docx, .md
//   numbers          printed: the sizes and times with 0, 11, 50 and 200 figures, no two the same, before (every
//                    picture RGB, the PNG writer of commit 182d999) and now (one gray channel)
// The real screens of 08 are made by tests/browser/format/t-shots-v4-p8b.js.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import '../../../js/shared/figures.js';
import '../../fixtures/figure-sheet.js';
import { allTypes, prose, token } from '../../fixtures/figure-book.js';
import { figChromium, REPO } from './lib.mjs';

const OUT = process.env.OUT || path.join(REPO, 'docs/reviews/v4-create-image/part8b');
const SOFFICE = process.env.SOFFICE || '/Applications/LibreOffice.app/Contents/MacOS/soffice';
fs.mkdirSync(OUT, { recursive: true });
const want = process.argv.slice(2), on = (name) => !want.length || want.includes(name);
const { NORMAL, many } = globalThis.figureSheet;
const of = (type) => NORMAL.find((f) => f.type === type);
const parts = { title: true, copyright: true, contents: true };
const kb = (n) => `${Math.round(n / 1024)} KB`;

const c = await figChromium();
let old = null;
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
    globalThis.texts = async (pdf) => {
      const out = [];
      for (let n = 1; n <= pdf.numPages; n++) out.push((await (await pdf.getPage(n)).getTextContent()).items.map((x) => x.str).join(' '));
      return out;
    };
    globalThis.picture = async (b64, w) => { const im = new Image(); im.src = `data:image/png;base64,${b64}`; await im.decode(); im.style.cssText = `display:block;width:${w}px;border:1px solid #999;background:#fff`; return im; };
    globalThis.stage = (title, cols, w, kids) => document.getElementById('stage').replaceChildren(div('padding:24px', '', div('font-size:18px;font-weight:600;margin-bottom:16px', title),
      div(`display:grid;grid-template-columns:repeat(${cols},${w + 2}px);gap:24px;align-items:start`, '', ...kids)));
  });
  const shot = async (name) => {
    const clip = await c.page.evaluate(() => { const st = document.getElementById('stage'); st.style.width = 'max-content'; const r = st.getBoundingClientRect(); return { x: 0, y: 0, width: Math.ceil(r.width), height: Math.ceil(r.height), scale: 1 }; });
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
    fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
    console.log(name, clip.width, clip.height, kb(data.length * 0.75));
  };
  const files = async (o, page = c.page) => {
    const r = await page.evaluate((x) => figLab.files(x), o);
    if (r.error) throw new Error(r.error);
    return r;
  };
  const ALT = {
    steps: 'Three boxes from left to right: plan one small block, study for ten minutes, review the next morning.',
    cycle: 'Four boxes in a circle. The last one, change one thing, leads back to the first, plan the week.',
    comparison: 'A table of the old plan and the new plan, by time, place, and what to do after a bad week.',
    timeline: 'A line with four weeks, from ten minutes a day in week 1 to teaching a friend in week 8.',
    tree: 'A study plan with three parts under it: read, practice, review.',
    matrix: 'Four fields: do it now, plan a time for it, ask someone to help, leave it out.',
    pyramid: 'Four levels. Reading is at the bottom, and teaching is at the top.',
    venn: 'Three circles that overlap: what you enjoy, what you can do well, what people need.',
    bars: 'Five bars, Monday to Friday. Thursday is the highest with 20 minutes, and Wednesday has none.',
    numbers: 'Two large numbers: 10 min a day is enough to start, and 80% of adult learners quit in month one.',
    icons: 'Four habits, each with a small icon.'
  };
  const sample = { style: 'classic', chapters: allTypes(NORMAL.map((f) => ({ ...f, alt: ALT[f.type] }))),settings: { parts, contents_sections: true }, book: { title: 'Ten Good Minutes', subtitle: 'A made-up sample book', pen_name: 'Sample Author' } };

  if (on('samples')) {
    const r = await files(sample);
    fs.writeFileSync(path.join(OUT, 'sample-book.epub'), Buffer.from(r.epub, 'base64'));
    fs.writeFileSync(path.join(OUT, 'sample-book.docx'), Buffer.from(r.docx, 'base64'));
    fs.writeFileSync(path.join(OUT, 'sample-book.md'), r.md);
    console.log('sample-book', kb(r.epub.length * 0.75), kb(r.docx.length * 0.75), kb(r.md.length));
  }

  if (on('word')) {
    // A folder of its own for LibreOffice's files and its profile; it is removed at the end.
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nicheink-word-'));
    try {
      const toPdf = async (name, o) => {
        fs.writeFileSync(path.join(dir, `${name}.docx`), Buffer.from((await files({ ...o, kinds: 'docx' })).docx, 'base64'));
        execFileSync(SOFFICE, [`-env:UserInstallation=file://${dir}/profile`, '--headless', '--convert-to', 'pdf', '--outdir', dir, path.join(dir, `${name}.docx`)], { stdio: 'ignore' });
        return fs.readFileSync(path.join(dir, `${name}.pdf`)).toString('base64');
      };
      const long = '\u201cA long caption\u201d that goes on for more than one line, to see that it stays under its picture and on the same page, whatever happens above it in the text of the book.';
      const tall = { ...of('comparison'), items: Array.from({ length: 6 }, (_, r) => Array.from({ length: 4 }, (_, k) => globalThis.figureSheet.LONG[(r * 4 + k) % 12])), caption: long, alt: 'A large table.' };
      const books = [['1', '3a. The Word file with all 11 types, 6 x 9 in, opened in LibreOffice', await toPdf('all', { ...sample, settings: { parts: { title: false, copyright: false, contents: false } } })],
        ['2', '3b. A tall figure with a long caption, on 5 x 8 and 8.5 x 11 in, Modern', await toPdf('small', { style: 'modern', trim: '5x8', chapters: [{ kind: 'chapter', title: 'A tall figure', sections: [{ content: [prose(1, 3), token(tall), prose(2, 3), token(of('pyramid')), prose(3)].join('\n\n') }] }] }),
          await toPdf('big', { style: 'modern', trim: '8.5x11', chapters: [{ kind: 'chapter', title: 'A tall figure', sections: [{ content: [prose(1, 3), token(tall), prose(2, 3), token(of('pyramid')), prose(3)].join('\n\n') }] }] })]];
      for (const [n, title, ...pdfs] of books) {
        const said = await c.page.evaluate(async ({ title, pdfs }) => {
          const kids = [], said = [];
          for (const b of pdfs) {
            const pdf = await openPdf(b), t = await texts(pdf);
            // A page that holds a caption must hold its picture: pdf.js lists the pictures it paints.
            for (const [i, words] of t.entries()) {
              const caps = (words.match(/Figure [\d.]+: |Figure [\d.]+ · /g) || []).length;
              const ops = await (await pdf.getPage(i + 1)).getOperatorList(), O = (await kdpTypstRun.loadPdfjs()).OPS;
              const pics = ops.fnArray.filter((f) => f === O.paintImageXObject).length;
              said.push({ page: i + 1, caps, pics });
              if (caps || pics) kids.push(div('', '', div('margin-bottom:6px;color:#555', `page ${i + 1}`), await pdfPage(pdf, i + 1, 432)));
            }
          }
          stage(title, 4, 432, kids);
          return said;
        }, { title, pdfs });
        const apart = said.filter((x) => x.caps !== x.pics);
        console.log(`word ${n}: ${said.reduce((s, x) => s + x.caps, 0)} captions, ${said.reduce((s, x) => s + x.pics, 0)} pictures on ${said.length} pages; pages where they differ: ${JSON.stringify(apart)}`);
        await shot(`3-word-${n}.png`);
      }
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }

  if (on('quotes')) {
    old = await figChromium();
    const was = execFileSync('git', ['show', '182d999:js/figures/layout.js'], { cwd: REPO, encoding: 'utf8' });
    await old.ctx.route('**/js/figures/layout.js*', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: was }));
    await old.page.reload();
    await old.page.waitForFunction(() => globalThis.figLab);
    const f = { ...of('steps'), items: ["Don't start with the hardest page", 'Say "one page is enough" out loud', 'Mark 5\'10" on the door, then stretch'], caption: 'Don\'t say "later"', alt: 'Three steps.' };
    const book = { style: 'classic', chapters: [{ kind: 'chapter', title: 'Quotes', sections: [{ content: [prose(1, 2), token(f), prose(2, 2)].join('\n\n') }] }] };
    const items = [];
    for (const [name, page] of [['Before', old.page], ['After', c.page]]) {
      const r = await page.evaluate(async ({ f, book }) => { const b = await figLab.book(book); return { png: (await figLab.png(f, { style: 'classic' })).b64, pdf: b.b64, error: b.error }; }, { f, book });
      if (r.error) throw new Error(r.error);
      items.push({ name, ...r });
    }
    await c.page.evaluate(async (items) => {
      const kids = [];
      for (const it of items) kids.push(div('', '', div('margin-bottom:6px;color:#555', `${it.name}: EPUB, the narrow picture`), await picture(it.png, 432)));
      for (const it of items) {
        const pdf = await openPdf(it.pdf), n = (await texts(pdf)).findIndex((t) => /Figure \d/.test(t)) + 1;
        kids.push(div('', '', div('margin-bottom:6px;color:#555', `${it.name}: Print PDF, 6 x 9 in, Classic`), await pdfPage(pdf, n, 432)));
      }
      stage('4. Curly quotes in the labels: before and after', 4, 432, kids);
    }, items);
    await shot('4-quotes.png');
  }

  if (on('numbers')) {
    // Before: the PNG writer and the painter of 182d999 (every picture is RGB). Now: one gray channel.
    const rgb = await figChromium();
    try {
      await rgb.ctx.route(/js\/(shared\/png|figures\/paint-canvas)\.js/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript',
        body: execFileSync('git', ['show', `182d999:js/${/js\/((?:shared|figures)\/[a-z-]+\.js)/.exec(r.request().url())[1]}`], { cwd: REPO, encoding: 'utf8' }) }));
      await rgb.page.reload();
      await rgb.page.waitForFunction(() => globalThis.figLab);
      for (const n of [0, 11, 50, 200]) {
        const list = many(n), at = Math.max(1, Math.ceil(n / 10));
        const chapters = Array.from({ length: 10 }, (_, i) => ({ kind: 'chapter', title: `Chapter ${i + 1}`, sections: [{ title: 'The idea', content: [prose(i, 12), ...list.slice(i * at, (i + 1) * at).flatMap((f, k) => [token(f), prose(i + k)])].join('\n\n') }] }));
        for (const [name, page] of [['before', rgb.page], ['now   ', c.page]]) {
          const r = await files({ style: 'classic', chapters }, page), s = r.sizes;
          console.log(`${n} figures, ${name}: EPUB ${kb(r.epub.length * 0.75)}, Word ${kb(r.docx.length * 0.75)}; EPUB pictures ${s.length}, average ${s.length ? kb(s.reduce((a, b) => a + b, 0) / s.length) : 0}, largest ${s.length ? kb(Math.max(...s)) : 0}; ms ${JSON.stringify(r.ms)}; kept ${r.kept.pictures} pictures, ${kb(r.kept.bytes)}`);
        }
      }
    } finally { await rgb.close(); }
  }
  const errors = c.errors.concat(old ? old.errors : []);
  if (errors.length) { console.log('ERRORS', errors); process.exitCode = 1; }
} finally { await c.close(); if (old) await old.close(); }

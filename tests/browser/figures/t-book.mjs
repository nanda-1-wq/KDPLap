// node tests/browser/figures/t-book.mjs   (from the repo root; Playwright's Chromium, about 5 s)
// v4 Create image, Part 8a: figures in a whole book, made as 08 makes it (engine.build, real engine) and read back from
// the PDF's bytes. All 11 types x 4 styles x all 6 trims. Made-up words only (tests/fixtures/figure-book.js).
//   A. KDP on every page of the finished book: text >= 7 pt, lines >= 0.75 pt, gray >= 10%, no color, no picture,
//      nothing see-through, only the style's fonts, all embedded; no warning of Typst.
//   B. each figure once, with its alt text, whole and inside the margins; its caption right under it on the same page.
//   C. the numbers: "Figure 1" in the Introduction, "Figure 2" in the Conclusion, "Figure 1.1" on in the chapters.
//   D. no code of a figure in the text.
import '../../../js/format/pdf-check.js';
import '../../../js/shared/figures.js';
import '../../fixtures/figure-sheet.js';
import { allTypes, WANT } from '../../fixtures/figure-book.js';
import { figureBreaches, kdpBreaches, readBook } from '../../lib/book-pdf.js';
import { checker, figChromium } from './lib.mjs';

const TRIMS = ['5x8', '5.25x8', '5.5x8.5', '6x9', '8x10', '8.5x11'];
const STYLES = ['classic', 'modern', 'clean', 'warm'];
const FIGS = globalThis.figureSheet.NORMAL.map((f) => ({ ...f, alt: `The picture of ${f.type}` }));
const T = checker(), { ok } = T, least = { text: Infinity, line: Infinity, light: 0 };

const c = await figChromium();
let code = 1;
try {
  for (const trim of TRIMS) for (const style of STYLES) {
    const at = `${style} ${trim}`;
    const r = await c.page.evaluate(async ({ style, trim, chapters, figs }) => {
      const b = await figLab.book({ style, trim, chapters });
      const P = kdpFigurePrint, { scale } = kdpFormatRules.layout(trim);
      return { ...b, gap: P.SPACE.gap * scale, size: P.CAPTION_PT[style] * scale, draw: await Promise.all(figs.map((f) => figLab.draw(f, { style, mode: 'print', trim }))) };
    }, { style, trim, chapters: allTypes(FIGS), figs: FIGS });
    if (r.error) { ok(false, `${at}: the book was made`, r.error); continue; }
    const book = await readBook(r.b64), rules = kdpBreaches(book, style);
    ok(!rules.length && !r.diagnostics.length, `A ${at}: KDP's print rules on all ${r.pages} pages`, [...new Set(rules)].slice(0, 4).concat(r.diagnostics).join(' | '));
    const labels = WANT(FIGS), q = figureBreaches(book, FIGS.map((f, i) => ({ alt: f.alt, caption: f.caption, label: labels[i], d: r.draw[i], size: r.size, gap: r.gap })), r.margin);
    ok(!q.bad.length, `B ${at}: 11 figures, whole, with alt text, caption under each`, q.bad.slice(0, 5).join(' | '));
    ok(r.labels.join() === labels.join(), `C ${at}: the numbers`, r.labels.join() === labels.join() ? '' : r.labels.join());
    ok(!/figure:|\{\{|\}\}|eyJ/.test(book.all), `D ${at}: no code in the text`);
    least.text = Math.min(least.text, q.least.text); least.line = Math.min(least.line, q.least.line); least.light = Math.max(least.light, q.least.light);
  }
  ok(least.text >= 7 && least.line >= 0.75 && least.light <= 0.9, 'A the pages with figures', `smallest text ${least.text} pt, thinnest line ${least.line} pt, lightest gray ${((1 - least.light) * 100).toFixed(1)}%`);
  ok(!c.errors.length, 'no page error, nothing from the network', c.errors.join(' | '));
  code = T.end();
} finally { await c.close(); }
process.exit(code);

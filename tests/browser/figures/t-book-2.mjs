// node tests/browser/figures/t-book-2.mjs   (from the repo root; Playwright's Chromium, about 10 s)
// v4 Create image, Part 8a: the hard cases of figures in a whole book, in the real engine. Made-up words only.
//   E. hostile labels, captions and alt texts, 4 styles: printed as typed, never run as Typst, KDP's rules hold.
//   F. sentences of 80 characters and captions of 200, 4 styles, the smallest and the largest trim: what is too tall is
//      refused by name before any build, and the rest prints whole.
//   G. the border of "too tall": in each style and trim, the tallest figure that is let through stands whole on one page
//      with its caption; one step more is refused.
//   H. a heading or a section title right before a figure is always on the figure's page (40 places down the page).
//   I. order: text, figure, caption, text; two in a row; a figure first (with and without a drop cap) and last.
//   J. a figure that cannot be read is left out and keeps its number. A code in a title, a quote, a list, a sentence, a
//      book part or the header never prints. An empty figure prints its boxes.
//   K. chapter_label "none" and "number": the figure keeps the chapter's number.
import '../../../js/format/pdf-check.js';
import '../../../js/shared/figures.js';
import '../../fixtures/figure-sheet.js';
import { EMPTY, types, UNREADABLE } from '../../fixtures/figure-cases.js';
import { prose, token } from '../../fixtures/figure-book.js';
import { figureBreaches, flat, kdpBreaches, readBook } from '../../lib/book-pdf.js';
import { checker, figChromium } from './lib.mjs';

const TRIMS = ['5x8', '5.25x8', '5.5x8.5', '6x9', '8x10', '8.5x11'], STYLES = ['classic', 'modern', 'clean', 'warm'];
const EVIL = ['" ] } #panic("x") //', '\\" #read("/book.typ") \\', '#set page(width: 1pt)', '$ x $ `raw` *b* _i_ ~', '[x](y) #1 = 2', '<label> @ref /* c */ //', '= one', '-- --- ... \'q\' "q"', 'endobj >> stream (', '- 1. + / \\n \\u{41}', '@a_b #sym.arrow https://x.y'];
const { longReal, LONG, NORMAL } = globalThis.figureSheet;
const T = checker(), { ok } = T;
const chapter = (title, content, section = '') => ({ kind: 'chapter', title, sections: [{ title: section, content }] });

const c = await figChromium();
const make = (o, figs = []) => c.page.evaluate(async ({ o, figs }) => {
  const { style = 'classic', trim = '6x9' } = o, b = await figLab.book(o), P = kdpFigurePrint, { scale } = kdpFormatRules.layout(trim);
  return { ...b, gap: P.SPACE.gap * scale, size: P.CAPTION_PT[style] * scale, draw: await Promise.all(figs.map((f) => figLab.draw(f, { style, mode: 'print', trim }))) };
}, { o, figs });
const wants = (r, figs, label = (i) => `Figure 1.${i + 1}`) => figs.map((f, i) => ({ alt: f.alt, caption: f.caption, label: label(i), d: r.draw[i], size: r.size, gap: r.gap }));
const between = (figs) => figs.map((f, i) => `${prose(i, 2)}\n\n${token(f)}`).join('\n\n');

let code = 1;
try {
  /* E */
  const evil = Object.values(types((i, max) => EVIL[i % EVIL.length].slice(0, max))).map((f, i) => ({ ...f, caption: EVIL[i % EVIL.length], alt: `${EVIL[(i + 3) % EVIL.length]} ${i}` }));
  for (const style of STYLES) {
    const r = await make({ style, chapters: [chapter('Hostile', between(evil))] }, evil);
    if (r.error) { ok(false, `E ${style}: the book was made`, r.error); continue; }
    const book = await readBook(r.b64), bad = kdpBreaches(book, style).concat(figureBreaches(book, wants(r, evil), r.margin).bad);
    ok(!bad.length && !r.diagnostics.length, `E ${style}: ${evil.length} hostile figures print as typed`, bad.slice(0, 5).concat(r.diagnostics).join(' | '));
  }

  /* F */
  const cap = `${LONG[0]} ${LONG[1]} ${LONG[2]}`.slice(0, 199).trimEnd();
  const named = (label) => Object.values(types(label)).map((f, i) => ({ ...f, caption: cap, alt: `long ${f.type} ${i}` }));
  const sentences = named(longReal), wide = named((i, max) => 'WWWWWWWWW '.repeat(8).slice(0, max).trim());
  let refused = 0;
  for (const [trim, what, long] of [['5x8', 'sentences', sentences], ['5x8', 'wide words', wide], ['8.5x11', 'sentences', sentences]]) for (const style of STYLES) {
    let r = await make({ style, trim, chapters: [chapter('Long', between(long))] }, long), left = long;
    if (r.kind === 'tall') {
      const out = new Set(r.tall);
      refused += out.size;
      left = long.filter((_, i) => !out.has(`Figure 1.${i + 1}`));
      r = await make({ style, trim, chapters: [chapter('Long', between(left))] }, left);
    }
    if (r.error) { ok(false, `F ${style} ${trim}: the book was made`, r.error); continue; }
    const book = await readBook(r.b64), bad = kdpBreaches(book, style).concat(figureBreaches(book, wants(r, left), r.margin).bad);
    ok(!bad.length, `F ${style} ${trim}: ${left.length} figures with ${what} and 200-character captions, ${long.length - left.length} refused`, bad.slice(0, 5).join(' | '));
  }
  ok(refused > 0, 'F some of them are too tall, by name', String(refused));

  /* G */
  let closest = Infinity, widest = 0;
  for (const trim of TRIMS) for (const style of STYLES) {
    const r = await c.page.evaluate(async ({ style, trim }) => {
      const P = kdpFigurePrint, model = (list) => ({ chapters: [{ kind: 'chapter', fileNumber: 1, sections: [{ id: 's', content: list.map((f) => kdpFigures.encode(f, 'm')).join('\n\n') }] }] });
      // Tables of wide words that grow, with captions that grow: many heights, so one is close to the page's own.
      const word = 'WWWWWWWWW '.repeat(20), figs = [], page = kdpFigureLayout.page(trim);
      const cell = (k, r, col) => word.slice(0, (r + col) % 2 ? k : 10).trim();
      for (let k = 10; k <= 80; k += 5) for (let n = 0; n <= 200; n += 25) figs.push({ v: 1, kind: 'drawing', type: 'comparison', caption: word.slice(0, n).trim(), alt: 't', items: Array.from({ length: 6 }, (_, r) => Array.from({ length: 4 }, (_, col) => cell(k, r, col))) });
      const { tall } = await P.prepare({ model: model(figs), style, trim }), no = new Set(tall.map((f) => f.k));
      const { scale } = kdpFormatRules.layout(trim), size = P.CAPTION_PT[style] * scale, fonts = await figLab.fonts(style);
      const under = (f) => 8 * scale + size * (1.3 * kdpFigureLayout.wrap(`Figure 1.1 · ${f.caption}`, page.width * 0.92 * 0.98 / size, fonts.regular).lines.length - 0.6);
      const rows = await Promise.all(figs.map(async (f, i) => ({ f, i, h: (await figLab.draw(f, { style, mode: 'print', trim })).h + under(f) })));
      const yes = rows.filter((x) => !no.has(x.i) && x.h <= page.height).sort((a, b) => b.h - a.h)[0];
      return { yes: yes.f, count: no.size, all: figs.length };
    }, { style, trim });
    const b = await make({ style, trim, chapters: [chapter('Border', `${prose(1)}\n\n${token({ ...r.yes, alt: 'the tallest' })}\n\n${prose(2)}`)] });
    if (b.error) { ok(false, `G ${style} ${trim}: the tallest one was made`, b.error); continue; }
    const { pdf } = await readBook(b.b64), tag = pdf.figures.find((x) => x.alt === 'the tallest'), page = pdf.pages[tag.page];
    const caps = page.texts.filter((t) => /Italic/.test(t.font) && Math.abs(t.size - b.size) < 0.01), low = Math.max(...caps.map((t) => t.y), 0), bottom = page.h - b.margin.bottom * 72;
    const inside = page.texts.filter((t) => t.size < 20).every((t) => t.y <= bottom + 0.05 || /^\d+$/.test(t.str.trim()));
    const small = ['5x8', '5.25x8', '5.5x8.5'].includes(trim);   // on the larger ones nearly everything fits
    if (small) { closest = Math.min(closest, bottom - low); widest = Math.max(widest, bottom - low); }
    ok(caps.length && low <= bottom + 0.05 && inside && (!small || (r.count > 0 && bottom - low < 40)), `G ${style} ${trim}: the tallest one stands whole on its page`, `${(bottom - low).toFixed(1)} pt free; ${r.count} of ${r.all} refused`);
  }
  console.log(`     G free space under the tallest caption: ${closest.toFixed(1)} to ${widest.toFixed(1)} pt`);

  /* H */
  for (const [style, trim] of [['classic', '6x9'], ['modern', '5x8']]) {
    const figure = token({ ...NORMAL.find((f) => f.type === 'matrix'), alt: 'the matrix' });
    const chapters = Array.from({ length: 40 }, (_, i) => {
      const text = Array.from({ length: Math.floor(i / 3) + 1 }, (_, k) => prose(k, 1 + ((i + k) % 3))).join('\n\n');
      return i % 2 ? chapter(`Place ${i}`, `${text}\n\n## Heading of ${i}\n\n${figure}\n\n${prose(3)}`)
        : { kind: 'chapter', title: `Place ${i}`, sections: [{ content: text }, { title: `Heading of ${i}`, content: `${figure}\n\n${prose(3)}` }] };
    });
    const r = await make({ style, trim, chapters });
    if (r.error) { ok(false, `H ${style}: the book was made`, r.error); continue; }
    const { pdf, text } = await readBook(r.b64), pages = pdf.pages.map((p) => flat(text(p))), alone = [];
    let moved = 0;
    for (let i = 0; i < 40; i++) {
      const h = pages.findIndex((p) => new RegExp(`Headingof${i}(?!\\d)`).test(p)), f = pages.findIndex((p) => p.includes(`Figure${i + 1}.1·`));
      if (h < 0 || h !== f) alone.push(i);
      if (h >= 0 && !pages[h].includes(`Place${i}`)) moved++;
    }
    ok(!alone.length && moved > 5, `H ${style} ${trim}: 40 headings, each on the page of its figure`, alone.length ? `alone: ${alone.join()}` : `${moved} of them went to the next page with it`);
  }

  /* I */
  const [steps, numbers] = ['steps', 'numbers'].map((t) => token(NORMAL.find((f) => f.type === t)));
  for (const drop_cap of [false, true]) {
    const r = await make({ settings: { drop_cap }, chapters: [chapter('One', `${steps}\n\nAlpha text here.\n\n${numbers}\n\n${steps}\n\nBeta text here.\n\n- Gamma item\n\n${numbers}\n\n## Delta\n\nLast words.\n\n${steps}`)] });
    const { all } = await readBook(r.b64), t = flat(all);
    const order = ['Figure1.1·', 'lphatexthere.', 'Figure1.2·', 'Figure1.3·', 'Betatexthere.', 'Gammaitem', 'Figure1.4·', 'Delta', 'Lastwords.', 'Figure1.5·'].map((x) => t.indexOf(x));
    ok(order.every((v, i) => v >= 0 && (!i || v > order[i - 1])), `I the order of the text holds${drop_cap ? ', with a drop cap' : ''}`, order.join());
  }

  /* J */
  const good = token({ ...NORMAL[0], caption: 'Still here' }), broken = UNREADABLE.map((x) => (typeof x === 'string' ? x : x.token || x[1])).filter((x) => typeof x === 'string' && kdpFigures.count(x) === 1);
  const parts = [{ kind: 'dedication', title: 'Dedication', content: `For you ${good}\n\n${good}` }, { kind: 'also_by', title: 'Also by', entries: [{ title: `Another book ${good}` }] }];
  const empty = Object.entries(EMPTY).map(([type, items], i) => ({ v: 1, kind: 'drawing', type, items, caption: '', alt: `empty ${i}` }));
  const r = await make({ book: { subtitle: `A subtitle ${good}` }, settings: { running_header: true, header_title: `Header ${good}`, parts: { title: true, copyright: true, contents: true } }, book_parts: parts,
    chapters: [{ kind: 'chapter', title: `Odd ${good} places`, sections: [{ title: `Section ${good}`, content: [...broken, good, `> A quote ${good} goes on`, `- ${good}\n- item ${good} two`, `A sentence with ${good} inside, and a cut one {{figure:m.eyJ2`, `## ${good}`, 'The end.'].join('\n\n') }] },
      chapter('Empty', empty.map((f) => token(f)).join('\n\n'))] });
  if (ok(!r.error && !r.diagnostics.length, `J the odd book was made, with ${broken.length} broken figures`, r.error || r.diagnostics.join())) {
    const book = await readBook(r.b64), t = flat(book.all);
    ok(!/figure:|\{\{|\}\}|eyJ/.test(t), 'J no code of a figure anywhere in the file', (/.{20}(?:figure:|\{\{|eyJ).{20}/.exec(t) || [''])[0]);
    ok(t.includes(`Figure1.${broken.length + 1}·Stillhere`) && !t.includes('Figure1.1·'), 'J the broken ones are left out and keep their numbers');
    ok(['Aquotegoeson', 'itemtwo', 'Asentencewithinside,andacutone', 'Theend.', 'Oddplaces', 'Foryou', 'Anotherbook', 'Asubtitle'].every((x) => t.includes(x)), 'J the words around the codes all print', ['Aquotegoeson', 'itemtwo', 'Asentencewithinside,andacutone', 'Theend.', 'Oddplaces', 'Foryou', 'Anotherbook', 'Asubtitle'].filter((x) => !t.includes(x)).join());
    ok(book.pdf.figures.length === 1 + empty.length && empty.every((_, i) => t.includes(`Figure2.${i + 1}`)) && !kdpBreaches(book, 'classic').length, 'J empty figures print their boxes and stop nothing', kdpBreaches(book, 'classic').slice(0, 3).join(' | '));
  }

  /* K */
  for (const chapter_label of ['none', 'number']) {
    const b = await make({ settings: { chapter_label }, chapters: [chapter('First', prose(1)), chapter('Second', `${prose(2)}\n\n${steps}`)] });
    ok(!b.error && flat((await readBook(b.b64)).all).includes('Figure2.1·Yourevening'), `K chapter label "${chapter_label}": Figure 2.1`, b.error || '');
  }
  ok(!c.errors.length, 'no page error, nothing from the network', c.errors.join(' | '));
  code = T.end();
} finally { await c.close(); }
process.exit(code);

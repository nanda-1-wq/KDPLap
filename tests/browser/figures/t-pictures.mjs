// node tests/browser/figures/t-pictures.mjs   (from the repo root; Playwright's Chromium, about 15 s)
// v4 Create image, Part 8b: js/figures/pictures.js with the real canvas, the real pinned fonts and the real icon set.
// Made-up words only.
//   A. each picture is the picture of the style's own font file: byte for byte the one made here with that file, and
//      not the one of another style; narrow 1,440 px wide, every pixel gray;
//   B. the second run draws nothing and gives the same bytes; one changed label draws one picture;
//   C. no answer for a font, a font file with other bytes, no icon set, no canvas: an error with its words, no file,
//      and the next try works; a book with no figure asks nothing of the network;
//   D. many slow figures (a text saved through the API): the page gets its turns between them (Part 9a, M1).
import '../../../js/shared/figures.js';
import '../../fixtures/figure-sheet.js';
import { allTypes, prose, token } from '../../fixtures/figure-book.js';
import { checker, figChromium } from './lib.mjs';

const NORMAL = globalThis.figureSheet.NORMAL, STYLES = ['classic', 'modern', 'clean', 'warm'];
const T = checker(), { ok } = T;
const bookWith = (...figs) => [{ kind: 'chapter', title: 'One', sections: [{ content: figs.flatMap((f, i) => [prose(i), token(f)]).join('\n\n') || prose(1) }] }];

const c = await figChromium();
let code = 1;
try {
  const run = (o) => c.page.evaluate((x) => figLab.files(x), { kinds: 'epub', ...o });
  const asked = [];
  c.page.on('request', (r) => { if (/\.ttf|icon-set/.test(r.url())) asked.push(r.url()); });

  const none = await run({ style: 'clean', chapters: bookWith() });
  ok(!none.error && none.made.epub === 0 && !asked.length, 'C a book with no figure asks for no font and no icon', asked.join());

  /* ── C. Failures, before any font is there ── */
  const FONT = /\.ttf(\?|$)/, icons = NORMAL.find((f) => f.type === 'icons');
  const words = (r, kind, text) => r.kind === kind && r.why === text && !r.epub && !r.docx;
  const NOFONT = 'The font of the figures did not load. Check your connection.';
  await c.ctx.route(FONT, (r) => r.abort());
  ok(words(await run({ style: 'clean', chapters: bookWith(NORMAL[0]) }), 'download', NOFONT), 'C no answer for the font: an error with its words, no file');
  await c.ctx.unroute(FONT);
  await c.ctx.route(FONT, (r) => r.fulfill({ status: 200, body: 'another font', headers: { 'access-control-allow-origin': '*' } }));
  ok(words(await run({ style: 'clean', chapters: bookWith(NORMAL[0]) }), 'download', NOFONT), 'C a font file with other bytes is never used');
  await c.ctx.unroute(FONT);
  const good = await run({ style: 'clean', chapters: bookWith(NORMAL[0]) });
  ok(!good.error && good.made.epub === 1, 'C and the next try works', good.error);

  await c.page.evaluate(() => { globalThis.keepSet = kdpCover.iconSet; delete kdpCover.iconSet; });
  await c.ctx.route(/icon-set\.js/, (r) => r.abort());
  const noIcons = await run({ style: 'clean', chapters: bookWith(icons) });
  ok(words(noIcons, 'icons', 'The icons of a figure did not load. Check your connection.'), 'C no icon set: an error with its words, no file with a hole', JSON.stringify(noIcons).slice(0, 200));
  await c.ctx.unroute(/icon-set\.js/);
  const again = await run({ style: 'clean', chapters: bookWith(icons) });
  ok(!again.error && again.made.epub === 1, 'C and the next try loads it', again.error);

  await c.page.evaluate(() => { globalThis.keepCtx = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = () => null; });
  const fresh = { ...NORMAL[0], items: ['Never drawn before', 'Two'] };
  ok(words(await run({ style: 'clean', chapters: bookWith(NORMAL[0], fresh) }), 'picture', 'The picture of Figure 1.2 could not be made.'), 'C no canvas: the error names the figure');
  await c.page.evaluate(() => { HTMLCanvasElement.prototype.getContext = globalThis.keepCtx; });
  ok(!(await run({ style: 'clean', chapters: bookWith(NORMAL[0], fresh) })).error, 'C and the next try works');

  /* ── A, B ── */
  for (const style of STYLES) {
    const r = await c.page.evaluate(async ([chapters, style, all]) => {
      const st = { ...kdpFormatRules.defaults(), style }, model = kdpFormatRules.modelOf({ book: { title: 'T', trim: '6x9' }, known: {}, chapters: chapters.map((x, i) => ({ id: `c${i}`, position: i + 1, ...x,
        sections: x.sections.map((s, k) => ({ id: `s${i}${k}`, position: k + 1, status: 'final', title: '', version: { id: `v${i}${k}`, content: s.content } })) })) }, st);
      const a = await kdpFigurePictures.prepare({ model, style }), b = await kdpFigurePictures.prepare({ model, style });
      const pics = (x) => x.figures.flat(2).filter((y) => y.picture), out = { made: [a.made, b.made], same: true, bad: [], other: 0 };
      for (const [i, p] of pics(a).entries()) {
        const mine = figLab.b64(p.picture.bytes);
        if (figLab.b64(pics(b)[i].picture.bytes) !== mine) out.same = false;
        const ref = await figLab.png(p.figure, { style, mode: 'narrow' }), px = await figLab.pixels(mine);
        if (ref.b64 !== mine) out.bad.push(`${p.figure.type}: not the picture of the font file`);
        if (px.coloured || px.w !== 1440) out.bad.push(`${p.figure.type}: ${px.w} px, ${px.coloured} coloured pixels`);
        if ((await figLab.png(p.figure, { style: all[(all.indexOf(style) + 1) % 4], mode: 'narrow' })).b64 !== mine) out.other++;
      }
      return out;
    }, [allTypes(), style, STYLES]);
    ok(!r.bad.length && r.other === 10, `A ${style}: 10 pictures, each byte for byte the one of the style's own font`, r.bad.slice(0, 3).join(' | ') || `${r.other} of 10 differ from the next style`);
    ok(r.same && r.made[1] === 0, `B ${style}: the second run draws nothing and gives the same bytes`, `${r.made}`);
  }
  const change = allTypes(NORMAL.map((f, i) => (i === 0 ? { ...f, items: ['One changed label', ...f.items.slice(1)] } : f)));
  ok((await run({ style: 'warm', chapters: change })).made.epub === 1, 'B one changed label draws one picture');
  /* ── D ── */
  const slow = await c.page.evaluate(async () => {
    const figs = Array.from({ length: 40 }, (_, i) => kdpFigures.encode({ v: 1, kind: 'drawing', type: 'venn', items: [`d${i}`.padEnd(80, 'i'), `e${i}`.padEnd(80, 'i')], caption: '', alt: 'x' }, 'm'));
    const model = { book: { trim: '6x9' }, chapters: [{ kind: 'chapter', fileNumber: 1, sections: [{ id: 's', content: figs.join('\n\n') }] }] };
    let turns = 0;
    const timer = setInterval(() => { turns++; }, 0), r = await kdpFigurePictures.prepare({ model, style: 'classic' });
    clearInterval(timer);
    return { turns, made: r.made };
  });
  ok(slow.made === 40 && slow.turns >= 3, 'D 40 slow figures: the page gets its turns between them', `${slow.turns} turns`);
  const real = c.errors.filter((e) => !/icon|Failed to load/.test(e));
  ok(!real.length, 'no page error', real.join(' | '));
  code = T.end();
} finally { await c.close(); }
process.exit(code);

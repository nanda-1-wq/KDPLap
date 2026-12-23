// node tests/browser/figures/t-pdf.mjs   (from the repo root; Playwright's Chromium, about 15 s)
// v4 Create image, Part 3b: the figures in a real Print PDF. The book is made by the app's own code (mainTyp, book.typ)
// in the real engine; the figure blocks are put into its last chapter, one page for each. Made-up words only.
//   Books: 5 x 8 in the 4 styles and 8.5 x 11 in Modern, each with normal labels, with real sentences of 80
//   characters and with hostile labels.
// Read from the PDF's bytes (tests/lib/pdf-marks.js, js/format/pdf-check.js):
//   A. KDP: no picture, gray only, nothing see-through, no line under 0.75 pt, no text under 7 pt, no light gray;
//   B. every font embedded, and only the book style's own; no warning of Typst;
//   C. each figure is one whole figure on one page, with its alt text in the tag tree;
//   D. every shape of the layout is there, at its place, with its gray and its line; every text line is ONE line with
//      its own words, size, weight and baseline, and stays inside its box; Typst's widths against ours.
// Prints the smallest text, the thinnest line and the lightest gray it found in the figures.
import '../../../js/format/pdf-check.js';
import '../../fixtures/figure-sheet.js';
import { LABELS, types } from '../../fixtures/figure-cases.js';
import { breaches, marks } from '../../lib/pdf-marks.js';
import { checker, figChromium } from './lib.mjs';

const FAMILY = { classic: /^EBGaramond/, modern: /^SourceS(erif4|ans3)/, clean: /^Literata/, warm: /^Lora/ };
const BODY = { classic: 'EBGaramond', modern: 'SourceSerif4', clean: 'Literata', warm: 'Lora' };
const EVIL = ['" ] } #panic("x") //', '\\" #read("/book.typ") \\', '#set page(width: 1pt)', '$ x $ `raw` *b* _i_ ~', '{{figure:a.eyJ2IjoxfQ}}', '<label> @ref /* c */ //', 'one\ntwo\u2028three', '-- --- ... \'q\' "q"', 'endobj >> stream (', 'tab\there \\n \\u{41}'];
const LONG = Object.values(types(globalThis.figureSheet.longReal)), HOSTILE = Object.values(types((i, max) => EVIL[i % EVIL.length].slice(0, max)));
const name = (list, what) => list.map((f, i) => ({ ...f, alt: what === 'hostile' ? `${EVIL[i % EVIL.length]} ${i}` : `${f.type}: the ${what} picture, number ${i + 1}` }));
const SETS = { normal: name(globalThis.figureSheet.NORMAL, 'normal'), 'long real': name(LONG, 'long'), hostile: name(HOSTILE, 'hostile'), 'one word': name(Object.values(types(LABELS.real)).slice(0, 2), 'short') };
const RUNS = [...['classic', 'modern', 'clean', 'warm'].map((style) => [style, '5x8']), ['modern', '8.5x11']];

const GRAY = 0.5 / 255 + 1e-6;   // Typst keeps a gray in steps of 1/255: 70% ink is 77/255 = 0.302, not 0.3
const T = checker(), { ok } = T;
const near = (a, b, e = 0.02) => Math.abs(a - b) <= e;
const found = { text: Infinity, line: Infinity, light: 0, wide: { d: -Infinity }, thin: { d: Infinity }, lines: 0, shapes: 0, figures: 0, ms: [] };

/** The figure's own marks against the layout's shapes. Gives what differs, as text. */
function compare(d, page, style) {
  const bad = [], first = d.shapes.find((x) => x.t === 'text'), words = (s) => s.replace(/\s+/g, ' ').trim();
  // The caption stands under the figure and the text of the book before it: our texts follow each other in the page.
  const texts = page.texts, want = d.shapes.filter((x) => x.t === 'text');
  const lines = [];
  let k = texts.findIndex((t, i) => { let s = ''; for (let j = i; j < texts.length && near(texts[j].y, t.y); j++) { s += texts[j].str; if (words(s) === words(first.text) && near(t.size, first.size)) return true; if (s.length > 200) break; } return false; });
  if (k < 0) return { bad: [`the first label is not on the page: ${first.text}`] };
  for (const x of want) {
    const from = k; let s = '';
    while (k < texts.length && words(s) !== words(x.text)) s += texts[k++].str;
    if (words(s) !== words(x.text)) { bad.push(`"${x.text}" is not there, or not in one piece`); return { bad }; }
    lines.push({ x, run: texts.slice(from, k) });
  }
  const left = (l) => (l.x.anchor === 'middle' ? l.x.x - (l.end - l.start) / 2 : l.x.x);
  for (const l of lines) { l.start = l.run[0].x; const z = l.run.at(-1); l.end = z.x + z.w; }
  const ox = lines[0].start - left(lines[0]), oy = lines[0].run[0].y - first.y;
  for (const l of lines) {
    const { x, run } = l, w = l.end - l.start, box = d.boxes.find((b) => b.entry === x.entry), n = `"${x.text}"`;
    found.lines++;
    if (!run.every((t) => near(t.y, run[0].y, 0.001))) bad.push(`${n} is on two lines`);
    if (!near(run[0].y - oy, x.y) || !near(l.start - ox, left(l))) bad.push(`${n} is at ${(l.start - ox).toFixed(2)}, ${(run[0].y - oy).toFixed(2)}, not ${left(l).toFixed(2)}, ${x.y}`);
    if (!run.every((t) => near(t.size, x.size, 0.001) && t.gray === 0 && t.font.startsWith(BODY[style]) && /Bold/.test(t.font) === !!x.bold)) bad.push(`${n} has another size, gray or font: ${run[0].font} ${run[0].size}`);
    const rel = (w - x.w) / x.w;
    if (rel > found.wide.d) found.wide = { d: rel, em: (w - x.w) / x.size, text: x.text, style };
    if (rel < found.thin.d && !/[\t\n\u2028]/.test(x.text)) found.thin = { d: rel, text: x.text, style };
    const free = d.type === 'venn' && /^\d$/.test(x.text);   // the key numbers of a Venn stand in no box
    if (l.start - ox < -0.01 || l.end - ox > d.w + 0.01 || (!free && (l.start - ox < box.x - 0.01 || l.end - ox > box.x + box.w + 0.01))) bad.push(`${n} leaves its box`);
    found.text = Math.min(found.text, run[0].size);
  }
  // Shapes, in the layout's order: fills with fills, lines with lines.
  const box = (x) => {
    if (x.t === 'rect') return [x.x, x.y, x.x + x.w, x.y + x.h];
    if (x.t === 'circle') return [x.x - x.r, x.y - x.r, x.x + x.r, x.y + x.r];
    return [Math.min(...x.pts.map((p) => p[0])), Math.min(...x.pts.map((p) => p[1])), Math.max(...x.pts.map((p) => p[0])), Math.max(...x.pts.map((p) => p[1]))];
  };
  const has = (v) => v !== null && v !== undefined;
  const fills = d.shapes.flatMap((x) => (x.t === 'icon' ? x.paths.map(() => ({ ink: x.fill, icon: [x.x, x.y, x.x + x.s, x.y + x.s] })) : x.t !== 'text' && x.t !== 'line' && has(x.fill) ? [{ ink: x.fill, at: box(x) }] : []));
  const strokes = d.shapes.filter((x) => x.t !== 'text' && x.t !== 'icon' && has(x.ink) && x.sw).map((x) => ({ ink: x.ink, at: box(x), sw: x.sw }));
  if (fills.length !== page.fills.length) bad.push(`${page.fills.length} fills, not ${fills.length}`);
  if (strokes.length !== page.strokes.length) bad.push(`${page.strokes.length} lines, not ${strokes.length}`);
  const same = (p, at) => [p.x0 - ox, p.y0 - oy, p.x1 - ox, p.y1 - oy].every((v, i) => near(v, at[i], 0.03));
  fills.forEach((f, i) => {
    const p = page.fills[i]; if (!p) return;
    found.shapes++;
    if (!near(p.gray, 1 - f.ink / 100, GRAY)) bad.push(`fill ${i} has gray ${p.gray}, not ${1 - f.ink / 100}`);
    if (f.at ? !same(p, f.at) : p.x0 - ox < f.icon[0] - 0.6 || p.y0 - oy < f.icon[1] - 0.6 || p.x1 - ox > f.icon[2] + 0.6 || p.y1 - oy > f.icon[3] + 0.6) bad.push(`fill ${i} is at another place`);
    if (p.gray < 1) found.light = Math.max(found.light, p.gray);
  });
  strokes.forEach((f, i) => {
    const p = page.strokes[i]; if (!p) return;
    found.shapes++;
    if (!near(p.gray, 1 - f.ink / 100, GRAY) || !near(p.width, f.sw, 0.001) || !same(p, f.at)) bad.push(`line ${i} differs: ${JSON.stringify(p)} for ${JSON.stringify(f)}`);
    found.line = Math.min(found.line, p.width); found.light = Math.max(found.light, p.gray);
  });
  return { bad, bottom: oy + d.h };
}

const c = await figChromium();
let code = 1;
try {
  for (const [style, trim] of RUNS) {
    for (const [set, figs] of Object.entries(SETS)) {
      const at = `${style} ${trim} ${set}`;
      const r = await c.page.evaluate((o) => figLab.pdf(o), { style, trim, figs });
      if (r.error) { ok(false, `${at}: the book was made`, r.error); continue; }
      found.ms.push(r.ms);
      const bytes = new Uint8Array(Buffer.from(r.b64, 'base64')), pdf = await marks(bytes), P = globalThis.kdpPdfCheck;
      const info = await P.read(bytes, { inflate: P.inflate }), deep = await P.inspect(bytes);
      const rules = pdf.pages.flatMap((p, i) => breaches(p).map((b) => `page ${i + 1}: ${b}`));
      ok(!rules.length && !deep.images.length && !deep.alpha.length && !deep.softMasks && !deep.transparencyGroups, `A ${at}: KDP's print rules on all ${pdf.pages.length} pages`, [...new Set(rules)].slice(0, 4).join(' | ') || deep.colorSpaces.join());
      const names = info.fonts.map((f) => f.name.replace(/^[A-Z]{6}\+/, ''));
      ok(info.fonts.every((f) => f.embedded) && pdf.fonts.every((f) => f.embedded) && names.every((n) => FAMILY[style].test(n)) && !r.diagnostics.length, `B ${at}: only the style's fonts, all embedded, no warning`, `${[...new Set(names)].join(', ')} ${r.diagnostics.join()}`);
      const wrong = [], pages = [];
      for (const f of r.figures) {
        const tag = pdf.figures.filter((x) => x.alt === f.alt.replace(/\s/g, ' '));   // a tab or a line break is a space
        if (tag.length !== 1 || tag[0].page < 0) { wrong.push(`${f.type}: ${tag.length} figures with its alt text`); continue; }
        found.figures++;
        const page = pdf.pages[tag[0].page], q = compare(f.d, page, style);
        pages.push(tag[0].page);
        wrong.push(...q.bad.slice(0, 2).map((b) => `${f.type}: ${b}`));
        // The whole figure and its caption stand inside the page's own margins.
        if (!q.bad.length && q.bottom > page.h - r.margin.bottom * 72 + 0.01) wrong.push(`${f.type}: it leaves the page`);
        if (!page.texts.map((t) => t.str).join('').includes('Figure 1.')) wrong.push(`${f.type}: its caption is on another page`);
      }
      ok(!wrong.length && new Set(pages).size === figs.length && pdf.figures.length === figs.length, `C D ${at}: ${figs.length} figures, one page and one alt text each, every shape and line as laid out`, wrong.slice(0, 4).join(' | '));
    }
  }
  const pct = (v) => `${(v * 100).toFixed(2)}%`;
  ok(found.wide.d <= 0.2 && found.wide.em <= 0.18, `D Typst's widths against ours, ${found.lines} lines`, `at most ${pct(found.wide.d)} (${found.wide.em.toFixed(3)} em) wider: "${found.wide.text}" ${found.wide.style}; ${pct(-found.thin.d)} narrower: "${found.thin.text}" ${found.thin.style}`);
  ok(found.text >= 7 && found.line >= 0.75 && found.light <= 0.9, `A in ${found.figures} figures, ${found.shapes} shapes`, `smallest text ${found.text} pt, thinnest line ${found.line} pt, lightest gray ${Math.round((1 - found.light) * 1000) / 10}%`);
  ok(!c.errors.length, 'no page error, nothing from the network', c.errors.join(' | '));
  console.log(`     ${found.ms.length} books, ${Math.round(Math.min(...found.ms))} to ${Math.round(Math.max(...found.ms))} ms each`);
  code = T.end();
} finally { await c.close(); }
process.exit(code);

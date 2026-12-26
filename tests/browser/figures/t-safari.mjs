// node tests/browser/figures/t-safari.mjs [folder for its PNG files]   (from the repo root; real Safari, about 20 s)
// v4 Create image, Part 3b: one book and a few PNG files in real Safari, against Playwright's Chromium.
//   The PDF: the same bytes as Chromium's. The PNG files: the size, one gray channel (color type 0, read from the file
//   itself), the same samples for both browsers, the same file twice, and every letter and shape at the same place as in
//   Chromium's (figLab.compare). Safari paints letters a little heavier, so the files are never the same bytes; the ink
//   is printed. Control: a figure with colour emoji is seen as coloured, in both browsers. Made-up words only.
// Safari must be fully quit before, with "Allow remote automation" on. The engine's files come from the CDN.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import '../../fixtures/figure-sheet.js';
import { types } from '../../fixtures/figure-cases.js';
import { safari } from '../format/lib.mjs';
import { checker, figChromium, PAGE } from './lib.mjs';

const figs = globalThis.figureSheet.NORMAL, long = Object.values(types(globalThis.figureSheet.longReal));
const PNGS = [...['steps', 'venn', 'numbers', 'icons'].map((t) => figs.find((f) => f.type === t)), long.find((f) => f.type === 'timeline')];
const COLOUR = { v: 1, kind: 'drawing', type: 'steps', items: ['Sit tall \u{1F600}', 'Breathe out \u{1F34E}'], caption: '', alt: '' };
// The same code in both browsers: safaridriver takes a function's body as text, so Chromium gets it as text too.
const BODY = `
  const [figs, pngs, colour] = a;
  for (let i = 0; i < 100 && !globalThis.figLab; i++) await new Promise((r) => setTimeout(r, 100));
  const pdf = await figLab.pdf({ figs }), out = [];
  for (const f of pngs) { const r = await figLab.png(f, {}); out.push({ type: f.type, b64: r.b64, w: r.w, h: r.h, ms: Math.round(r.ms), px: await figLab.pixels(r.b64), twice: (await figLab.png(f, {})).b64 === r.b64 }); }
  return { error: pdf.error, b64: pdf.b64, pages: pdf.pages, ms: Math.round(pdf.ms || 0), out, control: await figLab.pixels((await figLab.png(colour, {})).b64) };`;
const sha = (b64) => createHash('sha256').update(Buffer.from(b64, 'base64')).digest('hex').slice(0, 16);
const pct = (v) => `${(v * 100).toFixed(2)}%`;
const T = checker(), { ok } = T;

const c = await figChromium();
let code = 1, s;
try {
  const mine = await c.page.evaluate(`(async (a) => { ${BODY} })(${JSON.stringify([figs, PNGS, COLOUR])})`);
  s = await safari();
  await s.open(PAGE);
  const r = await s.run(BODY, [figs, PNGS, COLOUR]);
  if (r.error || !r.out) ok(false, 'Safari made the book', r.error || JSON.stringify(r).slice(0, 300));
  else {
    ok(r.b64 === mine.b64, `Safari ${s.version}: a book with ${figs.length} figures, the same bytes as Chromium's`, `${r.pages} pages, ${r.ms} ms, ${sha(r.b64)} and ${sha(mine.b64)}`);
    for (const [i, p] of r.out.entries()) {
      const q = mine.out[i];
      const d = await c.page.evaluate(async ([p, q, w, h]) => { const A = await figLab.gray(p, w, h), B = await figLab.gray(q, w, h); return { ...figLab.compare(A, B, w, h), control: figLab.compare(A, B, w, h, 3).lost }; }, [p.b64, q.b64, q.w, q.h]);
      const there = await c.page.evaluate((b) => figLab.pixels(b), p.b64);   // Safari's file, read by Chromium
      ok(p.w === q.w && p.h === q.h && p.px.w === p.w && p.px.h === p.h && p.px.kind === 0 && !p.px.coloured && !p.px.clear && p.px.sum === there.sum && p.twice && d.lost < 0.01 && d.control > 0.02, `PNG ${p.type}: size, one gray channel, the same samples for both browsers, twice the same, everything at its place`,
        `${p.w} x ${p.h}, ${Math.round(p.b64.length * 0.75 / 1024)} KB, ${p.ms} ms, color type ${p.px.kind}, samples ${p.px.sum} and ${there.sum}, ${pct(d.lost)} of the ink at another place (a shift would be ${pct(d.control)}), ink ${(100 * p.px.dark / q.px.dark).toFixed(0)}% of Chromium's`);
      if (process.argv[2]) fs.writeFileSync(path.join(process.argv[2], `safari-${p.type}.png`), Buffer.from(p.b64, 'base64'));
    }
  }
  if (r.control) ok([r.control, mine.control].every((x) => x.kind === 2 && x.coloured > 500), 'Control: a figure with colour emoji is seen as coloured', `Safari ${r.control.coloured}, Chromium ${mine.control.coloured} pixels`);
  code = T.end();
} finally { if (s) await s.close(); await c.close(); }
process.exit(code);

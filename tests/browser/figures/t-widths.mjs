// node tests/browser/figures/t-widths.mjs   (from the repo root; headless Chrome, about 5 s)
// v4 Create image, Part 3a: our line widths (kdpFigureLayout.measure: the sum of the advances) against the widths
// Chrome draws with the same font files, in the 4 book styles, Regular and Bold.
//   A. every character of the width fixture on its own;
//   B. every pair of letters, digits and common marks (kerning and ligatures);
//   C. whole lines: real words, sentences of 80 characters, 80 wide letters, numbers;
//   D. every line the layout really draws: 11 types, short, long and worst labels, print and narrow, in the SVG itself.
// Ours may be wider (a kerned line is shorter). Chrome's may be wider only by less than the room the layout
// leaves in every box (kdpFigureLayout.ROOM): then no line can leave its box.
import '../format/cache-files.mjs';
import { chrome, ensureServer, BASE } from '../format/lib.mjs';

const server = await ensureServer();
const c = await chrome();
let bad = 0;
const ok = (t, name, extra = '') => { if (!t) bad++; console.log(`${t ? 'ok  ' : 'FAIL'} ${name}${extra ? ` · ${extra}` : ''}`); };
const pct = (v) => `${(v * 100).toFixed(2)}%`;
try {
  await c.page.goto(`${BASE}tests/browser/figures/figures.html`);
  const rows = await c.page.evaluate(async () => {
    const LINES = ['Plan one small block', 'Study for ten minutes', 'Review the next morning', 'Tomorrow we try AVOCADO Toast, To Go',
      'Write one line about what you did today and what you want to try again tomorrow.', 'Ask a friend to join you for the first ten minutes and tell them why it matters.',
      'W'.repeat(80), 'M'.repeat(80), '1,000,000,000 minutes', '999,999,999.99 kg', '80%', '$5.25', 'Fifth office staff shuffle: fjord, flying, Quiet Thief', 'Ärger über Öl, café, naïve, Łódź',
      'of (just) f\'s', 'f)', 'AAA', 'LLL', 'TTT', 'WWI', 'II. VIII', 'if (f) "f"', 'JFK', 'fff'];
    const pool = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;-!?\'"()$%&/’“”–—'];
    const ctx = document.createElement('canvas').getContext('2d');
    const out = [];
    for (const style of kdpFormatRules.STYLES) {
      const fonts = await figFonts(style);
      for (const [key, weight] of [['regular', 400], ['bold', 700]]) {
        const ours = (s) => kdpFigureLayout.measure(s, fonts[key]);
        ctx.font = `${weight} 100px "fig-${style}"`;
        const theirs = (s) => ctx.measureText(s).width / 100;
        const worst = (list) => {
          const r = { n: 0, over: -Infinity, overAt: '', under: Infinity, underAt: '' };
          for (const s of list) {
            const a = ours(s), b = theirs(s), d = (b - a) / a;
            r.n++;
            if (a < 9 && list === LINES) { if (b - a > (r.em || 0)) { r.em = b - a; r.emAt = s; } continue; }   // a short line: in em, see SHORT
            if (d > r.over) { r.over = d; r.overAt = s; }
            if (d < r.under) { r.under = d; r.underAt = s; }
          }
          return r;
        };
        const singles = [];
        for (const [a, b] of [[0x21, 0x7E], [0xA1, 0xAC], [0xAE, 0x17F], [0x2013, 0x2026], [0x20AC, 0x20AC]]) for (let cp = a; cp <= b; cp++) if (fonts[key].advance(cp)) singles.push(String.fromCodePoint(cp));
        // The SVG painter's own measure, at the smallest and the largest label size.
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); document.body.append(svg);
        const svgDiff = Math.max(...[7, 9, 14, 16].flatMap((size) => LINES.filter((s) => ours(s) >= 9).map((s) => {
          const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          t.setAttribute('font-family', `fig-${style}`); t.setAttribute('font-size', size); t.setAttribute('font-weight', weight); t.textContent = s; svg.append(t);
          const w = t.getComputedTextLength(); t.remove();
          return (w - ours(s) * size) / (ours(s) * size);
        })));
        svg.remove();
        out.push({ style, key, singles: worst(singles), pairs: worst(pool.flatMap((a) => pool.map((b) => a + b))), lines: worst(LINES), svgDiff });
      }
    }
    return { out, room: kdpFigureLayout.ROOM };
  });
  // D. The drawings themselves: the box of every text element as Chrome sets it, against its place in the layout.
  const cases = await import('../../fixtures/figure-cases.js');
  await import('../../fixtures/figure-sheet.js');
  const figs = [cases.LABELS.real, globalThis.figureSheet.longReal, (_i, max) => 'W'.repeat(max), cases.LABELS.longest].flatMap((label) => Object.values(cases.types(label)));
  const drawn = await c.page.evaluate(async (figs) => {
    const r = { n: 0, over: -Infinity, at: '', out: [] }, stage = document.getElementById('stage'), p = kdpFigureLayout.page('5x8');
    for (const style of kdpFormatRules.STYLES) {
      const fonts = await figFonts(style);
      for (const f of figs) for (const mode of ['print', 'narrow']) {
        const d = kdpFigureLayout.layout(f, { mode, ...p, fonts });
        if (!d) continue;
        const svg = kdpFigureSvg.draw(d, { font: `fig-${style}` }); stage.replaceChildren(svg);
        const list = d.shapes.filter((x) => x.t === 'text');
        svg.querySelectorAll('text').forEach((t, i) => {
          const x = list[i], w = t.getComputedTextLength(), left = x.anchor === 'middle' ? x.x - w / 2 : x.x, b = d.boxes.find((q) => q.entry === x.entry);
          r.n++;
          if ((w - x.w) / x.w > r.over) { r.over = (w - x.w) / x.w; r.at = `${style} ${f.type}: ${x.text}`; }
          const key = f.type === 'venn' && /^\d$/.test(x.text);
          if (left < -0.01 || left + w > d.w + 0.01 || (!key && (left < b.x - 0.01 || left + w > b.x + b.w + 0.01))) r.out.push(`${style} ${f.type} ${mode}: ${x.text}`);
        });
      }
    }
    return r;
  }, figs);
  ok(drawn.n > 5000 && drawn.over <= rows.room && !drawn.out.length, `${drawn.n} drawn lines stay in their boxes and in the drawing`, `Chrome at most ${pct(drawn.over)} wider (${drawn.at.slice(0, 50)}) ${drawn.out.slice(0, 3).join(' | ')}`);
  // A percent says little about two characters: "f)" is 17% wider, and that is 0.12 em. A line fills at most 98% of its
  // box. Where the box has no padding it is at least 9 em wide, so 0.18 em are free; with padding there is more.
  const SHORT = 0.18;
  let max = 0, min = 0, short = 0;
  for (const r of rows.out) {
    const n = `${r.style} ${r.key}`;
    // Chrome may be narrower by 1% (Literata Bold draws "¢" so): the safe side.
    ok(r.singles.over < 0.002 && r.singles.under > -0.01, `${n}: ${r.singles.n} single characters are equal`, `${pct(r.singles.under)} (${r.singles.underAt}) to ${pct(r.singles.over)} (${r.singles.overAt})`);
    ok((r.lines.em || 0) <= SHORT, `${n}: short lines are at most ${SHORT} em wider`, `${(r.lines.em || 0).toFixed(3)} em (${r.lines.emAt || 'none'})`);
    short = Math.max(short, r.lines.em || 0);
    ok(r.lines.over <= rows.room && r.svgDiff <= rows.room, `${n}: whole lines stay in the room of ${pct(rows.room)}`, `canvas ${pct(r.lines.under)} to ${pct(r.lines.over)} (${r.lines.overAt.slice(0, 24)}), SVG at most ${pct(r.svgDiff)}`);
    console.log(`     ${n}: ${r.pairs.n} pairs, ${pct(r.pairs.under)} (${r.pairs.underAt}) to ${pct(r.pairs.over)} (${r.pairs.overAt})`);
    max = Math.max(max, r.lines.over, r.svgDiff); min = Math.min(min, r.lines.under);
  }
  console.log(`largest difference: a line of 9 em or more, Chrome ${pct(max)} wider, ${pct(-min)} narrower; a short line, ${short.toFixed(3)} em wider`);
  ok(c.errors.length === 0, 'no page error', c.errors.join(' | '));
} finally { await c.close(); if (server) process.kill(-server.pid); }
console.log(bad ? `FAILED ${bad}` : 'ALL OK');
process.exit(bad ? 1 : 0);

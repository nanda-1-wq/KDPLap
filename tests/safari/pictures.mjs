// Pictures of a figure in the 06 editor, and one sheet of them beside design 100c. Made-up text only.
//   node tests/safari/pictures.mjs chromium <work folder>            S7 plain and selected, after Insert, the 11 types at 3 sizes
//   node tests/safari/pictures.mjs safari <work folder>              S7 plain and selected in real Safari (README.md)
//   node tests/safari/pictures.mjs sheet <work folder> <sheet.png>   the sheet, from what is in the work folder
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { serve, shared, ROOT, BASE } from './server.mjs';
import { makeEnv } from './env.mjs';
import * as drivers from './drivers.mjs';

const [what, dir, file] = process.argv.slice(2);
if (!what || !dir) throw new Error('what, and a work folder');
fs.mkdirSync(dir, { recursive: true });
const FIG = shared();
const TYPES = vm.runInThisContext(`${fs.readFileSync(path.join(ROOT, 'tests/browser/write/fixture-figures.js'), 'utf8')}\nFIG_TYPES;`);
// 900 px wide is taken in a high window: at 900 x 728 the text area of 06 is only 59 px high, with or without figures.
const SIZES = [['1287x728', 1287, 728], ['1440', 1440, 900], ['900', 900, 1400]];
const BEFORE = 'First you plan one small block. Then you study for ten minutes. Then you review what you learned the next morning, before work.';
const AFTER = 'A plan this small still counts.';
const server = await serve(), b = await drivers[what === 'safari' ? 'safari' : 'chromium']();

/** One picture, and where the text column stands in it. */
async function shot(name, env, { keep = false } = {}) {
  const at = await b.run(`await document.fonts.ready; await new Promise((r) => setTimeout(r, 250));
    const ed = document.querySelector('[data-editor]'), f = ed.querySelector('.md-figure'); if (!a[0]) f.scrollIntoView({ block: 'center' });
    await new Promise((r) => setTimeout(r, 120));
    const p = [...ed.children].map((e) => e.getBoundingClientRect()), col = ed.getBoundingClientRect(), top = Math.max(col.top, p[0].top - 10), end = Math.min(col.bottom, p[p.length - 1].bottom + 10);
    return { x: Math.max(0, col.left), y: top, w: Math.min(innerWidth, col.right) - Math.max(0, col.left), h: end - top, page: innerWidth, high: innerHeight };`, keep);
  await b.shot(path.join(dir, `${name}.png`));
  fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(at));
  console.log(name, JSON.stringify(at));
}

try {
  if (what !== 'sheet') {
    const env = await makeEnv(b), real = what === 'safari', x = FIG.player(b, env, {});
    if (!real) await b.page.setViewportSize({ width: 1440, height: 900 });
    if (!(await env.front())) await env.toFront();
    await env.open({ s43: `${BEFORE}\n\n${FIG.T1}\n\n${AFTER}` }, 's43');
    await shot(`s7-plain-${what}`, env);
    await x.click(0);
    await shot(`s7-selected-${what}`, env);
    if (!real) {
      // The moment after Insert: the real card, a real press.
      await env.open({ s43: `${BEFORE}\n\n${AFTER}` }, 's43');
      await x.caret('|First you plan', 'before work.|');
      await x.card('F1', false);
      await shot('insert-1-card', env, { keep: true }).catch(async () => { await b.shot(path.join(dir, 'insert-1-card.png')); });
      await x.insertButton(1);
      await shot('insert-2-after', env, { keep: true });
      for (const [size, width, height] of SIZES) {
        await b.page.setViewportSize({ width, height });
        for (const [type, figure] of Object.entries(TYPES)) {
          await env.open({ s43: `${BEFORE}\n\n${FIG.token(figure)}\n\n${AFTER}` }, 's43');
          await shot(`type-${type}-${size}`, env);
        }
      }
    }
  } else {
    const img = (name) => `data:image/png;base64,${fs.readFileSync(path.join(dir, `${name}.png`)).toString('base64')}`;
    const has = (name) => fs.existsSync(path.join(dir, `${name}.png`));
    /** The text column of a picture. */
    const part = (name, scale = 1) => {
      if (!has(name)) return '<p>not made</p>';
      const q = JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf8'));
      return `<div class="part" style="width:${q.w * scale}px;height:${q.h * scale}px"><img style="left:${-q.x * scale}px;top:${-q.y * scale}px;width:${q.page * scale}px" src="${img(name)}"></div>`;
    };
    await b.page.setViewportSize({ width: 1440, height: 900 });
    await b.page.goto(`${BASE}/design/screens/100c-06-create-image-figure.html`, { waitUntil: 'load' });
    await b.page.evaluate(() => document.fonts.ready);
    const design = [];
    for (const n of [0, 1]) design.push((await (await b.page.$$('.card'))[n].screenshot()).toString('base64'));
    const cell = (title, body) => `<div><p>${title}</p>${body}</div>`;
    const html = `<style>body{margin:0;padding:24px;width:2300px;font:15px "IBM Plex Sans",sans-serif;background:#fff;color:#1c1c1a}h1{font-size:22px;margin:0}h2{font-size:18px;margin:28px 0 8px}
      p{margin:0 0 6px;color:#555}.row{display:flex;gap:28px;align-items:flex-start;margin-bottom:22px}.part{position:relative;overflow:hidden;border:1px solid #bbb}.part img{position:absolute}.whole{max-width:1100px;border:1px solid #bbb}</style>
      <h1>v4 Create image, Part 6b1: a figure in the 06 editor</h1>
      <h2>S7 plain</h2><div class="row">${cell('Design 100c', `<img src="data:image/png;base64,${design[0]}">`)}${cell('Chromium, 1440', part('s7-plain-chromium'))}${cell('Safari, 1600', part('s7-plain-safari'))}</div>
      <h2>S7 selected</h2><div class="row">${cell('Design 100c', `<img src="data:image/png;base64,${design[1]}">`)}${cell('Chromium, 1440', part('s7-selected-chromium'))}${cell('Safari, 1600', part('s7-selected-safari'))}</div>
      <h2>Insert</h2><div class="row">${cell('The card, before the press', `<img class="whole" src="${img('insert-1-card')}">`)}${cell('The moment after Insert', `<img class="whole" src="${img('insert-2-after')}">`)}</div>
      <h2>The 11 types in the editor</h2>${Object.keys(TYPES).map((t) => `<div class="row">${SIZES.map(([s]) => cell(`${t}, ${s}`, part(`type-${t}-${s}`))).join('')}</div>`).join('')}`;
    await b.page.setViewportSize({ width: 2348, height: 1000 });
    await b.page.setContent(html);
    await b.page.waitForFunction(() => [...document.images].every((i) => i.complete));
    await b.page.screenshot({ path: file, fullPage: true });
    console.log(file, fs.statSync(file).size);
  }
} finally { await b.close(); server.close(); }

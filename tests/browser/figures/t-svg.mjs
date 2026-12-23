// node tests/browser/figures/t-svg.mjs   (from the repo root; headless Chrome, about 3 s)
// v4 Create image, Part 3a: the SVG painter (js/figures/paint-svg.js).
//   A. hostile labels, alt text and icon names stay text: only our own elements and attributes, nothing runs, nothing loads;
//   B. every shape of the layout becomes one element, with its label, its gray and its size;
//   C. the picture has a name for a screen reader, or is hidden from it;
//   D. the source has no innerHTML, no style and no other way to read markup.
import fs from 'node:fs';
import path from 'node:path';
import '../format/cache-files.mjs';
import { chrome, ensureServer, BASE, REPO } from '../format/lib.mjs';

const cases = await import('../../fixtures/figure-cases.js');
const EVIL = ['<img src=x onerror="globalThis.PWNED=1">', '</text></svg><script>PWNED=1</script>', '"><svg onload=PWNED=1>', '&lt;b&gt; &amp; &#60;i>', 'url(javascript:PWNED=1)', '{{figure:a.x}} **b** <!--', ']]><foreignObject>', "';alert(1)//"];
const hostile = Object.values(cases.types((i, max) => EVIL[i % EVIL.length].slice(0, max)));
const icons = { v: 1, kind: 'drawing', type: 'icons', caption: '', alt: '', items: ['constructor', '__proto__', '"/><script>PWNED=1</script>', 'alarm'].map((icon) => ({ icon, label: icon })) };
const plain = Object.values(cases.types(cases.LABELS.real));

const server = await ensureServer();
const c = await chrome();
let bad = 0;
const ok = (t, name, extra = '') => { if (!t) bad++; console.log(`${t ? 'ok  ' : 'FAIL'} ${name}${!t && extra ? ` · ${extra}` : ''}`); };
try {
  await c.page.goto(`${BASE}tests/browser/figures/figures.html`);
  const asked = [];
  await c.page.evaluate(async () => { globalThis.F = await figFonts('modern'); });
  c.page.on('request', (r) => asked.push(r.url()));
  const run = (figs, alt) => c.page.evaluate(({ figs, alt }) => {
    const TAGS = new Set(['svg', 'g', 'path', 'rect', 'circle', 'polyline', 'polygon', 'text']), stage = document.getElementById('stage');
    const ATTRS = new Set(['viewBox', 'width', 'height', 'overflow', 'font-family', 'text-rendering', 'role', 'aria-label', 'aria-hidden', 'x', 'y', 'rx', 'cx', 'cy', 'r', 'points', 'd', 'transform', 'fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'font-size', 'font-weight', 'text-anchor']);
    const r = { n: 0, tags: [], attrs: [], text: [], count: [], fills: [], names: [], kids: [], small: [] };
    for (const f of figs) for (const mode of ['print', 'narrow']) {
      const d = kdpFigureLayout.layout(f, { mode, ...kdpFigureLayout.page('5x8'), fonts: F });
      if (!d) continue;
      r.n++;
      const svg = kdpFigureSvg.draw(d, { font: 'fig-modern', label: alt }); stage.replaceChildren(svg);
      const els = [svg, ...svg.querySelectorAll('*')];
      els.forEach((e) => {
        if (!TAGS.has(e.localName) || e.namespaceURI !== 'http://www.w3.org/2000/svg') r.tags.push(e.localName);
        for (const a of e.attributes) {
          if (!ATTRS.has(a.name)) r.attrs.push(a.name);
          if ((a.name === 'fill' || a.name === 'stroke') && !/^(none|#([0-9a-f]{2})\2\2)$/.test(a.value)) r.fills.push(a.value);
          if (a.name !== 'aria-label' && /[<>&]|script|url/i.test(a.value)) r.attrs.push(`${a.name}=${a.value}`);
        }
        if (e.localName === 'text' && e.children.length) r.kids.push(e.textContent);
      });
      const want = d.shapes.filter((x) => x.t === 'text'), got = [...svg.querySelectorAll('text')];
      if (JSON.stringify(want.map((x) => x.text)) !== JSON.stringify(got.map((e) => e.textContent))) r.text.push(f.type);
      if (got.some((e, i) => Number(e.getAttribute('font-size')) !== want[i].size || e.getAttribute('fill') !== '#000000')) r.small.push(f.type);
      if (svg.children.length !== d.shapes.length) r.count.push(`${f.type} ${svg.children.length} of ${d.shapes.length}`);
      r.names.push([svg.getAttribute('role'), svg.getAttribute('aria-label'), svg.getAttribute('aria-hidden')].join('|'));
    }
    r.pwned = globalThis.PWNED;
    r.scripts = stage.querySelectorAll('script,img,foreignObject,style,a,image,use').length;
    return r;
  }, { figs, alt });

  const h = await run([...hostile, icons], EVIL[0]);
  await c.page.waitForTimeout(300);
  ok(h.n === 23 && !h.tags.length && !h.scripts, `A ${h.n} hostile drawings: only our own elements`, h.tags.join());
  ok(!h.attrs.length && !h.fills.length, 'A only our own attributes, grays and numbers', [...h.attrs, ...h.fills].join());
  ok(!h.text.length && !h.kids.length, 'A every hostile label is there as text, character for character', h.text.join());
  ok(h.pwned === undefined && (await c.page.evaluate(() => globalThis.PWNED)) === undefined, 'A nothing ran');
  ok(!asked.length, 'A nothing was loaded', asked.join());
  ok(h.names.every((n) => n === `img|${EVIL[0]}|`), 'A a hostile alt text is only the name', h.names[0]);

  const p = await run(plain, '');
  ok(p.n === 21 && !p.count.length && !p.text.length && !p.small.length, 'B one element for each shape, with its text, size and black', [...p.count, ...p.text, ...p.small].join());
  ok(p.names.every((n) => n === '||true'), 'C with no alt text the picture is hidden from a screen reader', p.names[0]);
  const grays = await c.page.evaluate(() => [0, 12, 30, 70, 100].map(kdpFigureSvg.gray).join());
  ok(grays === '#ffffff,#e0e0e0,#b3b3b3,#4d4d4d,#000000', 'B the grays', grays);

  const src = fs.readFileSync(path.join(REPO, 'js/figures/paint-svg.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  ok(!/innerHTML|outerHTML|insertAdjacent|DOMParser|document\.write|createContextualFragment|\bstyle\b|cssText|\.on\w+\s*=/.test(src) && /textContent/.test(src), 'D the source reads no markup and sets no style');
  ok(c.errors.length === 0, 'no page error', c.errors.join(' | '));
} finally { await c.close(); if (server) process.kill(-server.pid); }
console.log(bad ? `FAILED ${bad}` : 'ALL OK');
process.exit(bad ? 1 : 0);

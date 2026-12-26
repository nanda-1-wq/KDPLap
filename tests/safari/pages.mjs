// The cases of a figure outside the 06 editor (README.md): "Open in 06" from 07 and from 08's Ready box, the Kindle
// preview and the EPUB of 08. run.mjs plays them after the cases of the editor.
//   PAGES                          the cases: { id, group, suite: 'qc' | 'format', seed, step, run(p) }
//   runPage(b, env, server, c)     → the same answer as runCase() of tests/browser/write/fixture-fig-editor.js
// p, one open page: ok(label, good, what it was) · get(body, ...args) a value from the page · wait(body, label) ·
//   press(selector) a real click in the middle of it, when nothing covers it · drag(x1, y1, x2, y2) · wheel(x, y, dy) ·
//   skip(why) the case cannot run here
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { BASE, ROOT } from './server.mjs';

const load = (file) => vm.runInThisContext(readFileSync(path.join(ROOT, file), 'utf8'), { filename: file });
load('js/shared/figures.js');
load('tests/fixtures/figure-sheet.js');
const F = globalThis.kdpFigures, NORMAL = globalThis.figureSheet.NORMAL;
const line = (o = {}) => F.encode({ v: 1, kind: 'drawing', type: 'steps', items: ['Sit tall', 'Breathe out'], caption: 'Two moves', alt: 'Two steps.', ...o }, 'm');
const good = line();
const long = line({ items: ['Sit tall', 'Lift both of your shoulders up to the ears'] });          // 07: figure_label_long
const noAlt = line({ alt: '' });                                                                  // 07: figure_alt
const tall = line({ type: 'comparison', caption: 'W'.repeat(200), alt: 'A large table.', items: Array.from({ length: 6 }, () => Array.from({ length: 4 }, () => 'W'.repeat(80))) });
const ELEVEN = NORMAL.map((f) => F.encode(f, 'm'));

/** 06 is open, the editor has the focus, and the figure at this place is selected and inside the text area. */
const PICKED = `const ed = document.querySelector('[data-editor]');
  if (!ed) return null;
  const all = kdpFigureElement.all(ed), el = kdpFigureElement.picked(ed), r = el && el.getBoundingClientRect(), box = ed.getBoundingClientRect();
  return { n: all.length, at: all.indexOf(el), focus: document.activeElement === ed, seen: !!r && r.height > 0 && r.top >= Math.max(box.top, 0) - 1 && r.bottom <= Math.min(box.bottom, innerHeight) + 1,
    said: document.querySelector('[data-live]').textContent, bar: [...document.querySelectorAll('[data-qc-back]')].some((e) => e.offsetParent), section: new URLSearchParams(location.search).get('section') };`;
const SAVES = "return window.__store.writes.filter((w) => w.fn === 'save_version' || w.table === 'section_drafts').length;";

async function opened(p, label, at, n, bar) {
  await p.wait(`const q = (() => { ${PICKED} })(); return q && q.at === ${at} && q.focus && /Selected/.test(q.said);`, `${label}: the figure is selected`);
  await p.sleep(300);   // 06 reads the section again when it was open before, and builds its editor anew: it must hold
  const q = await p.get(PICKED);
  p.ok(`${label}: figure ${at + 1} of ${n} is selected, in view, and the editor has the focus`, q && q.n === n && q.at === at && q.seen && q.focus && /Selected/.test(q.said), q);
  p.ok(`${label}: ${bar ? 'with' : 'without'} the bar of Quality Control`, q && q.bar === bar, q);
}

/** 07: runs the checks and opens the row of a rule. n: which of the rows of that rule. */
async function from07(p, rule, n) {
  const i = await p.get('const l = window.__store.runs[0].results.items; return l.indexOf(l.filter((x) => x.rule === a[0])[a[1]]);', rule, n);
  if (i < 0) throw new Error(`07 has no row ${n + 1} of ${rule}`);
  const g = await p.get('return window.__store.runs[0].results.items[a[0]].g;', i);
  if ((await p.get('return document.querySelector(`[data-group="${a[0]}"]`).getAttribute("aria-expanded");', g)) !== 'true') await p.press(`[data-group="${g}"]`);
  await p.wait(`const e = document.querySelector('[data-item="${i}"] [data-open]'); return !!e && !!e.offsetParent;`, 'the row is there');
  await p.press(`[data-item="${i}"] [data-open]`);
}
const check07 = async (p) => {
  await p.wait("const q = document.querySelector('[data-qc]'); return q && !q.querySelector('.skel') && !!q.querySelector('[data-run]');", '07 is there');
  await p.press('[data-run]');
  await p.wait("return window.__store.runs.length > 0 && !document.querySelector('[data-running]') && !!document.querySelector('.qc-groups');", '07 has its rows');
};

/**
 * Part 9b: the page never pulls the author back. From 08, with the font of the figures held back: the figure is opened and
 * held in view, the author scrolls (act), then the font arrives and every figure is drawn again.
 */
async function scrolledAway(p, act) {
  const LOOK = `const ed = document.querySelector('[data-editor]'), b = ed.getBoundingClientRect(), e = kdpFigureElement.all(ed)[2].getBoundingClientRect();
    const first = [...ed.children].findIndex((x) => x.getBoundingClientRect().bottom > b.top + 1), box = { x: b.left + b.width / 2, y: b.top + b.height / 2, right: b.right, top: b.top, h: b.height };
    return { scroll: Math.round(ed.scrollTop), first, y: Math.round(ed.children[first].getBoundingClientRect().top), away: e.top >= b.bottom || e.bottom <= b.top, anchor: getComputedStyle(ed).overflowAnchor, bar: ed.offsetWidth - ed.clientWidth,
      thumb: (ed.scrollTop + ed.clientHeight / 2) / ed.scrollHeight, drawn: window.__pictures || 0, box };`;
  await p.wait("return document.querySelectorAll('[data-fmt-tall] [data-fmt-fig]').length === 2;", 'the box names 2 figures', 15000);
  await p.get(`const load = kdpFigureCard.loadFonts, picture = kdpFigureCard.picture;
    kdpFigureCard.loadFonts = (limit) => (limit ? load(limit) : load().then(() => new Promise((r) => { window.__fontIsIn = r; })));
    kdpFigureCard.picture = (...x) => { window.__pictures = (window.__pictures || 0) + 1; return picture(...x); };`);
  await p.press('[data-fmt-fig="Figure 2.3"]');
  await p.wait(`const q = (() => { ${PICKED} })(); return q && q.at === 2 && q.focus && !!window.__fontIsIn;`, 'the figure is selected, the font waits');
  await p.sleep(300);
  const a = await p.get(LOOK);
  p.ok('the figure is held in view', !a.away && a.anchor === 'none' && a.scroll > 600, a);
  await act(a, () => p.get(LOOK));
  await p.sleep(600);
  const b = await p.get(LOOK);
  p.ok('the author scrolled away from it, and the hold is over', b.away && b.scroll < a.scroll - 300 && b.anchor === 'auto', b);
  await p.get('window.__fontIsIn();');
  await p.sleep(1000);
  const c = await p.get(LOOK);
  p.ok('every figure was drawn again', c.drawn - b.drawn >= 3, [b.drawn, c.drawn]);
  p.ok('what the author reads stays where it is', c.away && c.first === b.first && Math.abs(c.y - b.y) <= 2, { before: [b.scroll, b.first, b.y], after: [c.scroll, c.first, c.y] });
}

const DBG = 'window.kdpBookSteps[8]._debug()';
const kindleReady = (p) => p.wait(`const x = ${DBG}; return x.kb.state === 'ready' && x.kp && x.kp.state().ready && !document.querySelector('.kp-frame.is-next');`, 'the Kindle preview is ready', 20000);
const FRAME = `const f = document.querySelector('.kp-frame:not(.is-next)'), d = f.contentDocument, w = f.contentWindow, s = d.scrollingElement;`;

export const PAGES = [
  {
    id: 'from 07, a label that is too long: its figure, low in the section', group: '24 Open in 06', suite: 'qc', step: 7, seed: { 2.1: [good, long] },
    async run(p) {
      await check07(p);
      await from07(p, 'figure_label_long', 0);
      await opened(p, 'the second figure', 1, 2, true);
      p.ok('nothing is saved', (await p.get(SAVES)) === 0);
    }
  },
  {
    id: 'from 07, two equal figures: the second one by its place, then back and the first one', group: '24 Open in 06', suite: 'qc', step: 7, seed: { 3.1: [noAlt, good, noAlt] },
    async run(p) {
      await check07(p);
      await from07(p, 'figure_alt', 1);
      await opened(p, 'the last figure', 2, 3, true);
      await p.press('[data-qc-back]');
      await p.wait("return !!document.querySelector('.qc-groups');", '07 is back');
      await from07(p, 'figure_alt', 0);
      await opened(p, 'the first figure', 0, 3, true);
      p.ok('nothing is saved', (await p.get(SAVES)) === 0);
    }
  },
  {
    id: 'from the Ready box of 08: a figure taller than a page, the second of two equal ones', group: '24 Open in 06', suite: 'format', step: 8, seed: { 2.1: [good, tall, 'Some words between.', tall] },
    async run(p) {
      await p.wait("return document.querySelectorAll('[data-fmt-tall] [data-fmt-fig]').length === 2;", 'the box names 2 figures', 15000);
      await p.press('[data-fmt-fig="Figure 2.3"]');
      await p.wait(`const q = (() => { ${PICKED} })(); return q && q.at === 2 && q.focus;`, 'the figure is selected');
      await p.sleep(300);
      const q = await p.get(PICKED);
      // Taller than the text area: its top is in view, not all of it.
      const top = await p.get("const ed = document.querySelector('[data-editor]'), r = kdpFigureElement.picked(ed).getBoundingClientRect(), b = ed.getBoundingClientRect(); return r.bottom > Math.max(b.top, 0) && r.top < Math.min(b.bottom, innerHeight);");
      p.ok('figure 3 of 3 is selected and on the screen, and the editor has the focus', q.n === 3 && q.at === 2 && q.focus && top, q);
      p.ok('it says which figure, and there is no bar of Quality Control', /Selected: Figure 2\.3/.test(q.said) && !q.bar, q);
      p.ok('nothing is saved', (await p.get(SAVES)) === 0);
    }
  },
  {
    id: 'a wheel scroll while the figure is held: the page does not pull the author back', group: '24 Open in 06', suite: 'format', step: 8, seed: { 2.1: [good, tall, 'Some words between.', tall] },
    run: (p) => scrolledAway(p, async (a) => p.wheel(a.box.x, a.box.y, -1400))
  },
  {
    id: 'the scroll bar while the figure is held: the page does not pull the author back', group: '24 Open in 06', suite: 'format', step: 8, seed: { 2.1: [good, tall, 'Some words between.', tall] },
    async run(p) {
      await p.get("const s = document.createElement('style'); s.textContent = '.wr-editor::-webkit-scrollbar { width: 16px; } .wr-editor::-webkit-scrollbar-thumb { background: #888; }'; document.head.append(s);");
      await scrolledAway(p, async (a) => {
        if (a.bar < 12) p.skip(`the text shows no scroll bar here (${a.bar} px)`);   // 16 px, or 15 with Safari's page zoom
        const x = a.box.right - a.bar / 2, y = a.box.top + a.box.h * a.thumb;
        await p.drag(x, y, x, y - 260);
      });
    }
  },
  {
    id: 'the Kindle preview: 11 types at S, M and L, the pictures load, the screens are counted', group: '25 Kindle and EPUB', suite: 'format', step: 8, seed: { 2.1: ELEVEN },
    async run(p) {
      await p.wait(`const b = document.querySelector('[data-fmt-mode="kindle"]'); return !!b && !b.disabled && !!${DBG}.model;`, '08 is there');
      await p.press('[data-fmt-mode="kindle"]');
      await kindleReady(p);
      const count = {};
      for (const size of ['s', 'm', 'l']) {
        await p.press(`[data-kp-sizes] [data-kp-size="${size}"]`);
        await p.sleep(400);
        await kindleReady(p);
        const r = await p.get(`${FRAME} const W = w.innerWidth, H = w.innerHeight;
          return { screens: ${DBG}.kp.state().screens, figures: d.querySelectorAll('figure').length, tables: d.querySelectorAll('figure table').length,
            pics: [...d.querySelectorAll('figure img')].map((i) => { const q = i.getBoundingClientRect(); return { loaded: i.complete && i.naturalWidth === 1440, blob: i.src.startsWith('blob:'), alt: !!i.alt, fits: q.width > 0 && q.width <= W && q.height <= H, shape: Math.abs(q.width / q.height * i.naturalHeight / i.naturalWidth - 1) < 0.02 }; }),
            wide: [...d.querySelectorAll('figure table')].map((t) => Math.round(Math.max(...[...t.getClientRects()].map((q) => q.width)) - W)) };`);
        count[size] = r.screens;
        const bad = r.pics.filter((q) => !Object.values(q).every(Boolean));
        p.ok(`${size}: 11 figures, 10 pictures loaded, inside the screen and with their shape`, r.figures === 11 && r.pics.length === 10 && !bad.length, { ...r, pics: bad });
        p.ok(`${size}: the table is not wider than the screen`, r.tables === 1 && r.wide.every((x) => x <= 0), r.wide);
      }
      p.ok('larger letters make more screens', count.s < count.l, count);
      await p.get(`${DBG}.kp.goTo(1e6);`);
      await p.sleep(400);
      const last = await p.get(`${FRAME} return { at: Math.round(s.scrollLeft / w.innerWidth), max: Math.round((s.scrollWidth - s.clientWidth) / w.innerWidth) };`);
      p.ok('the last screen that was counted is the last of the text', last.at === count.l - 1 && last.max === last.at, { ...last, counted: count.l });
    }
  },
  {
    id: 'the EPUB: 10 pictures with one gray channel and 1 table, no code of a figure, its 3 checks pass', group: '25 Kindle and EPUB', suite: 'format', step: 8, seed: { 2.1: ELEVEN },
    async run(p) {
      await p.wait("return !!document.querySelector('[data-export]') && !document.querySelector('[data-export]').disabled;", 'the export button');
      await p.press('[data-export]');
      await p.wait("const e = document.querySelector('.fmt-exp[open] [data-epub]'); return !!e && !e.disabled && e.getAttribute('aria-disabled') !== 'true';", 'the EPUB row');
      await p.press('.fmt-exp[open] [data-epub]');
      await p.wait("return !!document.querySelector('.fmt-exp[open] .fmt-pill-ok');", 'the export is done and its checks passed', 20000);
      const r = await p.get(`const b = window.__blobs.filter((x) => x.type === 'application/epub+zip').pop(), info = kdpEpubCheck.read(new Uint8Array(await b.arrayBuffer())), text = [...info.files.values()].filter(Boolean).join('\\n');
        const pics = info.entries.filter((e) => e.name.endsWith('.png')).map((e) => ({ name: e.name, bytes: e.data.length, wide: new DataView(e.data.buffer, e.data.byteOffset).getUint32(16), bits: e.data[24], kind: e.data[25] }));
        return { names: window.__names, pics, tables: text.split('<table>').length - 1, captions: (text.match(/<figcaption>Figure [\\d.]+/g) || []).length, code: /\\{\\{figure/.test(text) };`);
      p.ok('one file with an .epub name', r.names.length === 1 && /\.epub$/.test(r.names[0]), r.names);
      p.ok('10 pictures, 1,440 px wide', r.pics.length === 10 && r.pics.every((x) => x.wide === 1440 && x.bytes > 5000), r.pics);
      p.ok('each picture has one gray channel (PNG color type 0, 8 bits)', r.pics.length > 0 && r.pics.every((x) => x.kind === 0 && x.bits === 8), r.pics.map((x) => [x.kind, x.bits]));
      p.ok('1 table, 11 captions, no code of a figure', r.tables === 1 && r.captions === 11 && !r.code, { tables: r.tables, captions: r.captions, code: r.code });
    }
  }
];

export async function runPage(b, env, server, one) {
  const checks = [], notes = [];
  let err = null;
  const p = {
    sleep: env.sleep,
    ok: (label, pass, was = '') => { checks.push({ label, ok: !!pass, bad: [typeof was === 'string' ? was : JSON.stringify(was).slice(0, 400)] }); },
    get: (body, ...args) => b.run(body, ...args),
    // Asked from here, not in the page: a step may load the page again.
    wait: async (body, label, ms = 10000) => {
      for (const end = Date.now() + ms; Date.now() < end; await env.sleep(60)) if (await b.run(body).catch(() => false)) return;
      throw new Error(`waited ${ms / 1000} s: ${label}`);
    },
    press: async (sel) => {
      const at = await b.run(`const e = document.querySelector(a[0]); if (!e) return 'not there';
        e.scrollIntoView({ block: 'center' });
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60)));
        const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y);
        return top && (e.contains(top) || top.contains(e)) ? { x, y } : 'covered by ' + (top ? top.outerHTML.slice(0, 80) : 'nothing');`, sel);
      if (typeof at === 'string') throw new Error(`${sel}: ${at}`);
      await b.click(at.x, at.y);
    },
    drag: (...at) => b.drag(...at),
    /** A real wheel. A driver that has none: the same wheel event made in the page, and the scroll it would make. */
    wheel: async (x, y, dy) => {
      try { await b.wheel(x, y, dy); notes.push('a real wheel'); } catch (e) {
        notes.push(`the wheel was made in the page (${String(e.message).slice(0, 80)})`);
        await b.run('const e = document.elementFromPoint(a[0], a[1]).closest("[data-editor]"); e.dispatchEvent(new WheelEvent("wheel", { deltaY: a[2], bubbles: true, cancelable: true })); e.scrollTop += a[2];', x, y, dy);
      }
    },
    skip: (why) => { throw new Error(`NOTRUN ${why}`); }
  };
  try {
    await b.open(`${BASE}/__test/blank`);
    await b.run('sessionStorage.clear(); localStorage.clear(); sessionStorage.setItem("__seed", JSON.stringify(a[0]));', one.seed);
    server.suite = one.suite;
    const book = one.suite === 'qc' ? 'c1c1c1c1-0000-4000-8000-000000000001' : 'f1f1f1f1-0000-4000-8000-000000000001';
    await b.open(`${BASE}/app/book.html?id=${book}&step=${one.step}`);
    await p.wait('return !!window.__mock;', 'the mock');
    const said = await p.get('return window.__mock;');
    if (said !== 'ready') throw new Error(said);
    await one.run(p);
    const net = await p.get('return window.__net;');
    p.ok('every call was answered here', !net.unknown.length && !net.csp.length, net);
  } catch (e) { err = String(e.message).split('\n')[0].slice(0, 300); } finally {
    server.suite = 'write';
    await b.open(`${BASE}/__test/blank`).catch(() => {});
    await b.run('sessionStorage.clear(); localStorage.clear();').catch(() => {});
  }
  const fails = checks.filter((k) => !k.ok), r = /^NOTRUN/.test(err || '') ? 'not run' : err || fails.length ? (checks.some((k) => k.ok) ? 'PARTLY' : 'FAIL') : 'PASS';
  return { id: one.id, group: one.group, r, err, fails, notes, checks: checks.length };
}

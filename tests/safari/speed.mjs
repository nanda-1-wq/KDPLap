// How long a key press, Insert, Undo and Redo take in a section of 99,000 characters: from the event to the next paint.
//   node tests/safari/speed.mjs safari
//   APP_ROOT=/path/to/older/copy node tests/safari/speed.mjs chromium     the same key presses in another copy of the app
// Each line: median / longest, in ms. An older copy has no steps, so there only the key press is measured.
import { serve, shared } from './server.mjs';
import { makeEnv } from './env.mjs';
import * as drivers from './drivers.mjs';

const which = process.argv[2] || 'safari', KEYS = 40, ROUNDS = 9, CHARS = 99000;
const FIG = shared(), server = await serve(), b = await drivers[which](), env = await makeEnv(b);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LINE = 'Then you study for ten minutes and write one line about what you did today. ';

/** 99,000 characters in paragraphs, with the figures spread over them. */
function build(figures) {
  const out = [], tokens = [FIG.T1, FIG.T2, FIG.T3, FIG.T1, FIG.T2].slice(0, figures), every = Math.floor(CHARS / (figures + 1));
  for (let n = 0, k = 0; ;) {
    const next = k < figures && n > (k + 1) * every - 900 ? tokens[k++] : `Part ${out.length + 1}. ${LINE.repeat(5).trim()}`;
    if (n + next.length + 2 > CHARS) return out.join('\n\n');
    out.push(next);
    n += next.length + 2;
  }
}
const show = (list) => { const s = [...list].sort((x, y) => x - y); return `${s[Math.floor(s.length / 2)].toFixed(0)} / ${s[s.length - 1].toFixed(0)} ms`; };
const PAINT = 'const paint = () => new Promise((r) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => r(performance.now()); c.port2.postMessage(0); }));';
const FIND = "const ed = document.querySelector('[data-editor]'), p = [...ed.querySelectorAll('p')], mid = p[Math.floor(p.length / 2)];";
const toMiddle = () => b.run(`${FIND} ed.focus(); const r = document.createRange(); r.setStart(mid.firstChild, 20); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); mid.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 1200));`);
const front = async () => { if (!(await env.front())) await env.toFront(); await env.tick(); };

try {
  console.log(`${b.name} ${b.version} · ${new Date().toISOString().slice(0, 10)} · ${process.env.APP_ROOT ? 'another copy of the app' : 'the app'}`);
  for (const figures of [0, 5]) {
    const md = build(figures);
    await env.open({ s43: md }, 's43');
    await front();
    await toMiddle();
    await b.run(`${PAINT} window.__k = []; document.addEventListener('keydown', () => { const t = performance.now(); paint().then((x) => window.__k.push(x - t)); }, true);`);
    for (let i = 0; i < KEYS; i++) { await b.type(i % 6 === 5 ? ' ' : 'a'); await sleep(60); }
    const keys = await b.run('return window.__k;');
    await b.safe();
    console.log(`${md.length.toLocaleString('en-US')} characters, ${figures} figures · a key press: ${show(keys)} (${keys.length} presses)`);
  }
  if (await b.run('return !!window.__figSteps;')) {
    const md = build(4), chars = md.length + FIG.T2.length + 2;
    await env.open({ s43: md }, 's43');
    const times = { Insert: [], Undo: [], Redo: [], Remove: [] };
    for (let i = 0; i < ROUNDS; i++) {
      await toMiddle();
      await front();
      times.Insert.push(await b.run(`${PAINT} const ed = document.querySelector('[data-editor]'), E = window.kdpFigureElement, t = performance.now(); if (!window.__figSteps.insert(a[0], E.spot(ed, E.range(), false))) throw new Error('no Insert'); return (await paint()) - t;`, FIG.T2));
      for (const [name, how] of [['Undo', 'undo'], ['Redo', 'redo']]) {
        await front();
        times[name].push(await b.run(`${PAINT} const t = performance.now(); document.execCommand(a[0]); return (await paint()) - t;`, how));
      }
      await front();
      times.Remove.push(await b.run(`${PAINT} const mine = window.kdpFigureElement.all(document.querySelector('[data-editor]')), t = performance.now(); if (mine.length !== 5 || !window.__figSteps.remove(mine[2])) throw new Error('no Remove'); return (await paint()) - t;`));
    }
    console.log(`${chars.toLocaleString('en-US')} characters, 4 figures and one more · ${Object.entries(times).map(([k, v]) => `${k}: ${show(v)}`).join(' · ')} (${ROUNDS} times)`);
  }
} finally { await b.close(); server.close(); }

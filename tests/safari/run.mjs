// The cases of a figure in the 06 editor, in real Safari or in Chromium (README.md).
//   node tests/safari/run.mjs safari                          all cases, the trial's 79 and the newer ones
//   node tests/safari/run.mjs safari all out.txt              the lines go to a file too (trial: only the 79)
//   node tests/safari/run.mjs chromium "11 The three holes"   only the cases with these words in the group or the name
// APP_ROOT=/path/to/copy serves another copy of the app, to see that a test fails without its fix.
import fs from 'node:fs';
import { serve, shared } from './server.mjs';
import { makeEnv } from './env.mjs';
import { PAGES, runPage } from './pages.mjs';
import * as drivers from './drivers.mjs';

const [which = 'safari', only = 'all', file = ''] = process.argv.slice(2);
const FIG = shared(), trial = new Set(FIG.CASES), pages = new Set(PAGES);   // pages: the cases outside the 06 editor
const list = [...FIG.CASES, ...FIG.MORE, ...PAGES].filter((c) => only === 'all' || (only === 'trial' ? trial.has(c) : `${c.group} · ${c.id}`.includes(only)));
const server = await serve(), b = await drivers[which](), lines = [], sum = new Map();
const out = (text) => { console.log(text); lines.push(text); };
// On exit, so that a run the guard stopped (code 3) leaves its lines too.
if (file) process.on('exit', (code) => fs.writeFileSync(file, `${lines.join('\n')}\n${code === 3 ? 'STOPPED: someone touched the Mac.\n' : ''}`));
try {
  const env = await makeEnv(b), began = Date.now();
  out(`${b.name} ${b.version} · ${new Date().toISOString().slice(0, 10)} · ${list.length} cases`);
  for (const one of list) {
    let r = null;
    // The mouse and the Cmd keys reach only a window in front. When an app came to the front by itself, the case runs again.
    for (let go = 1; go <= 4; go++) {
      if (!(await env.front())) await env.toFront();
      r = pages.has(one) ? await runPage(b, env, server, one) : await FIG.runCase(b, env, one);
      if (r.r === 'PASS' || r.r === 'not run' || (await env.front())) break;
      r.err = `${r.err || ''} · Safari was not in front (try ${go})`;
    }
    await b.safe();   // the line can hold text of the page
    out(FIG.line(r) + (process.env.NOTES && r.notes.length ? ` (${r.notes.join('; ')})` : ''));
    const g = sum.get(one.group) || { PASS: 0, FAIL: 0, 'not run': 0 };
    g[r.r === 'PARTLY' ? 'FAIL' : r.r]++;
    sum.set(one.group, g);
  }
  out(`\n${'group'.padEnd(28)} pass  fail  not run`);
  const all = { PASS: 0, FAIL: 0, 'not run': 0 };
  for (const [name, g] of sum) { for (const k of Object.keys(all)) all[k] += g[k]; out(`${name.padEnd(28)} ${String(g.PASS).padStart(4)}  ${String(g.FAIL).padStart(4)}  ${String(g['not run']).padStart(7)}`); }
  out(`${'all'.padEnd(28)} ${String(all.PASS).padStart(4)}  ${String(all.FAIL).padStart(4)}  ${String(all['not run']).padStart(7)}   ${Math.round((Date.now() - began) / 1000)} s`);
  if (b.lostPresses !== undefined) out(`mouse presses that did not reach the page, and were pressed again: ${b.lostPresses}`);
  if (b.errors) out(`page errors: ${[...new Set(b.errors)].join(' | ') || 'none'}`);
} finally {
  await b.close();
  server.close();
}

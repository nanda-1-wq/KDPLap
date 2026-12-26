// Random actions with fixed seeds, then Undo all the way back and Redo all the way (tests/browser/write/fixture-fig-editor.js).
//   node tests/safari/random.mjs chromium <rounds> <actions in a round> [seed] [first round] [result file]
//   node tests/safari/random.mjs safari 10 14
// LOOK=1 prints every action: for one round that went wrong, as "chromium 1 20 1 7". Not in Safari: it prints the text at
// once, before the guard has looked (guard.mjs).
import fs from 'node:fs';
import { serve, shared } from './server.mjs';
import { makeEnv } from './env.mjs';
import * as drivers from './drivers.mjs';

const [which = 'chromium', rounds = '10', steps = '14', seed = '1', from = '0', file = ''] = process.argv.slice(2);
const FIG = shared(), server = await serve();
const b = await drivers[which]();
try {
  const env = await makeEnv(b), began = Date.now();
  if (!(await env.front())) await env.toFront();
  const t = await FIG.random(b, env, { rounds: Number(rounds), steps: Number(steps), seed: Number(seed), from: Number(from), look: !!process.env.LOOK && which === 'chromium' });
  const text = [
    `${b.name} ${b.version} · ${new Date().toISOString().slice(0, 10)} · seed ${seed}, rounds ${from} to ${Number(from) + Number(rounds) - 1}, ${steps} actions each · ${Math.round((Date.now() - began) / 1000)} s`,
    `actions: ${t.actions}   ${Object.entries(t.kinds).map(([k, n]) => `${k} ${n}`).join(' · ')}`,
    `rounds with a wrong text: ${t.wrongText - t.stopped} of ${t.rounds}`,
    `rounds that stopped before their end: ${t.stopped} of ${t.rounds}`,
    `Undo all did not reach the first text: ${t.undo} of ${t.rounds} (${t.presses.undo} presses)`,
    `Redo all did not reach the last text: ${t.redo} of ${t.rounds} (${t.presses.redo} presses)`,
    `what is saved was not the text: ${t.saved} of ${t.rounds}`,
    `page errors: ${b.errors ? [...new Set(b.errors)].join(' | ') || 'none' : 'not read in this browser'}`,
    `calls that left the page: ${b.outside ? b.outside.length : 'blocked by the page\'s own rule'}`,
    ...[...t.first, ...t.again].map((l) => `  ${l}`)
  ].join('\n');
  await b.safe();   // the lines of a round that went wrong hold text of the page
  console.log(text);
  if (file) fs.writeFileSync(file, `${text}\n`);
} finally { await b.close(); server.close(); }

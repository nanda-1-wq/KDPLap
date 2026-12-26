// Nobody uses the Mac while Safari is tested (README.md). A test brings Safari to the front, so what a person types or
// pastes for another app would land in the test page, and in the output of a case. drivers.mjs puts this guard on every
// run that opens Safari.
//   const g = await guard(end)   waits until nobody has touched the mouse or the keyboard for 10 seconds. After 4 minutes
//                                in use it ends the program (exit code 1), and Safari is not opened.
//   await g.safe()               before anything of the page is printed. A touch since the start: it ends the run and never
//                                returns, so that text is not printed.
//   g.off()                      the run is over
// A touch ends the run also by itself, within a quarter of a second: end() closes the session, then exit code 3.
// macOS says how long ago the last touch was. The driver's own keys and mouse do not count there.
// GUARD_FILE=<a file with a number of seconds> is read in place of macOS: only to try the guard, and only with chromium.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const REST = 10, PATIENCE = 240, EVERY = 250;   // seconds, seconds, ms
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Seconds since the last touch of the mouse, the trackpad or the keyboard. */
function sinceTouch(file) {
  const n = file ? Number(readFileSync(file, 'utf8')) : Number(/"HIDIdleTime"\s*=\s*(\d+)/.exec(execFileSync('/usr/sbin/ioreg', ['-c', 'IOHIDSystem', '-d', '4']).toString())?.[1]) / 1e9;
  if (!Number.isFinite(n)) throw new Error('macOS does not say when the Mac was last touched, so Safari is not opened.');
  return n;
}

export async function guard(end, file = '') {
  if (sinceTouch(file) < REST) console.log(`Waiting until nobody has touched the Mac for ${REST} seconds.`);
  for (const until = Date.now() + PATIENCE * 1000; sinceTouch(file) < REST; await sleep(500)) {
    if (Date.now() < until) continue;
    console.log(`The Mac was in use for ${PATIENCE / 60} minutes. Safari was not opened. Run this again later.`);
    process.exit(1);
  }
  const from = Date.now();
  let over = false, timer = null;
  const look = async () => {
    // The time of the last touch, so a short one between two looks is seen too.
    if (over || Date.now() - sinceTouch(file) * 1000 < from) return;
    over = true;
    clearInterval(timer);
    console.log('STOPPED: someone touched the Mac. The case that was running is not printed. Run this again later.');
    await Promise.race([Promise.resolve(end()).catch(() => {}), sleep(4000)]);
    process.exit(3);
  };
  timer = setInterval(look, EVERY);
  return {
    safe: async () => { await look(); if (over) await new Promise(() => {}); },
    off: () => { clearInterval(timer); }
  };
}

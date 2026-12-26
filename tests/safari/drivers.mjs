// Two browsers behind one small interface (README.md): real Safari through safaridriver, with real keys and a real
// mouse, and Playwright's own Chromium for long runs by hand. Both give:
//   name · version · open(url) · run(body, ...args) · key(key, ...mods) · type(text) · click(x, y, times)
//   drag(x1, y1, x2, y2) · wheel(x, y, dy) · shot(file) · safe() before something of the page is printed (guard.mjs) · close()
import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { guard } from './guard.mjs';

const WD = 'http://127.0.0.1:4568';
const K = { Meta: '\uE03D', Shift: '\uE008', Control: '\uE009', Alt: '\uE00A', Backspace: '\uE003', Delete: '\uE017', Enter: '\uE007', Escape: '\uE00C', Tab: '\uE004',
  ArrowLeft: '\uE012', ArrowUp: '\uE013', ArrowRight: '\uE014', ArrowDown: '\uE015', Home: '\uE011', End: '\uE010' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * The Safari that runs now: "" none · "test" safaridriver started it (it stays open after a run, and the next run can use
 * it) · "normal" a person or "open" started it.
 */
export function running() {
  let pids = '';
  try { pids = execFileSync('pgrep', ['-x', 'Safari']).toString().trim(); } catch { return ''; }   // pgrep fails when it finds none
  const args = pids ? execFileSync('ps', ['-o', 'args=', '-p', pids.split('\n').join(',')]).toString().trim() : '';
  return !args ? '' : args.split('\n').every((l) => / --automation\b/.test(l)) ? 'test' : 'normal';
}

export async function safari({ width = 1600, height = 960 } = {}) {
  // A Safari that was opened the normal way refuses every test session ("Safari was not launched for automation").
  if (running() === 'normal') {
    console.error('Safari is open. Quit it (Cmd+Q) and run this again: safaridriver must start Safari itself.');
    process.exit(1);   // nothing was started yet
  }
  let leave = async () => {};
  const nobody = await guard(() => leave());   // before Safari starts
  const alive = async () => { try { return (await fetch(`${WD}/status`)).ok; } catch { return false; } };
  let driver = null;
  if (!(await alive())) {
    driver = spawn('safaridriver', ['-p', '4568'], { stdio: 'ignore', detached: true });
    for (let i = 0; i < 80 && !(await alive()); i++) await sleep(100);
  }
  const call = async (method, p, body) => {
    const what = p.split('/').slice(3).join('/') || 'session';
    const r = await fetch(WD + p, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60000) })
      .catch((e) => { throw new Error(`Safari gave no answer to "${what}": ${e.message}`); });
    const j = await r.json();
    if (!r.ok) throw new Error(`${p}: ${JSON.stringify(j.value || j).slice(0, 400)}`);
    return j.value;
  };
  const stop = () => { if (driver) { try { process.kill(-driver.pid); } catch { /* it has ended */ } } };   // only the driver we started
  leave = async () => stop();
  let se;
  try { se = await call('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }); } catch (e) {
    stop();
    throw new Error(`Safari gave no test session. Do not open Safari yourself: safaridriver must start it. Check that the screen is on and unlocked, and that Safari › Settings › Developer › "Allow remote automation" is on, then quit Safari and run this again. After 3 tries, restart the Mac. (${e.message})`);
  }
  const S = `/session/${se.sessionId}`;
  leave = async () => { try { await call('DELETE', S); } finally { stop(); } };
  await call('POST', `${S}/timeouts`, { script: 25000, pageLoad: 40000 });
  await call('POST', `${S}/window/rect`, { x: 0, y: 0, width, height });
  const actions = (list) => call('POST', `${S}/actions`, { actions: list });
  const keys = (list) => actions([{ type: 'key', id: 'kb', actions: list }]);
  const mouse = (list) => actions([{ type: 'pointer', id: 'm1', parameters: { pointerType: 'mouse' }, actions: list }]);

  // The driver's points are not the page's points when Safari's page zoom is not 100%. Measured once for a session.
  let scale = null;
  const measure = async () => {
    if (scale) return;
    const at = async (n) => {
      await api.run('window.__at = null; document.addEventListener("mousemove", (e) => { window.__at = [e.clientX, e.clientY]; }, { capture: true });');
      await mouse([{ type: 'pointerMove', duration: 40, x: n, y: n, origin: 'viewport' }]);
      await sleep(80);
      return api.run('return window.__at;');
    };
    const a = await at(300), z = await at(700);
    if (!a || !z) throw new Error('the mouse could not be measured');
    const k = (z[0] - a[0]) / 400, m = (z[1] - a[1]) / 400;
    scale = { k, m, x: a[0] - 300 * k, y: a[1] - 300 * m };
  };
  const at = (x, y) => ({ x: Math.round((x - scale.x) / scale.k), y: Math.round((y - scale.y) / scale.m) });
  const move = (x, y, duration = 40) => ({ type: 'pointerMove', duration, ...at(x, y), origin: 'viewport' });
  const down = { type: 'pointerDown', button: 0 }, up = { type: 'pointerUp', button: 0 };
  const api = {
    name: 'Safari', version: se.capabilities.browserVersion,
    open: (url) => call('POST', `${S}/url`, { url }),
    run: async (body, ...args) => {
      // The answer goes as text: safaridriver gives the keys of an object back in another order than the page has them.
      const v = await call('POST', `${S}/execute/async`, { script: `const done = arguments[arguments.length - 1]; (async (...a) => { ${body} })(...arguments).then((v) => done({ v: v === undefined ? null : JSON.stringify(v) }), (e) => done({ e: e && e.message ? e.name + ': ' + e.message + ' (' + e.stack + ')' : String(e) }));`, args });   // Safari's stack has no message
      if (v && v.e !== undefined && v.e !== null) throw new Error(v.e);
      return v && typeof v.v === 'string' ? JSON.parse(v.v) : null;
    },
    key: (k, ...mods) => {
      const list = mods.map((m) => ({ type: 'keyDown', value: K[m] }));
      list.push({ type: 'keyDown', value: K[k] || k }, { type: 'keyUp', value: K[k] || k });
      return keys(list.concat([...mods].reverse().map((m) => ({ type: 'keyUp', value: K[m] }))));
    },
    type: (text) => keys([...text].flatMap((c) => [{ type: 'keyDown', value: c }, { type: 'keyUp', value: c }])),
    /**
     * A press that the page never got changed nothing, so it is pressed again, and counted. A press that the page got is
     * never pressed again, also when it did the wrong thing.
     */
    click: async (x, y, n = 1) => {
      await measure();
      const l = [move(x, y)];
      for (let i = 0; i < n; i++) l.push(down, up);
      for (let go = 1; ; go++) {
        await api.run('window.__downs = 0; if (!window.__downsSeen) { window.__downsSeen = true; window.addEventListener("mousedown", () => { window.__downs++; }, true); }');
        await mouse(l);
        if (await api.run('for (let i = 0; i < 20 && !window.__downs; i++) await new Promise((r) => setTimeout(r, 20)); return window.__downs;')) return;
        api.lostPresses++;
        if (go === 3) throw new Error('the mouse press did not reach the page, 3 times');
        await sleep(700);
      }
    },
    lostPresses: 0,
    wheel: async (x, y, dy) => { await measure(); await mouse([move(x, y)]); await actions([{ type: 'wheel', id: 'w1', actions: [{ type: 'scroll', ...at(x, y), deltaX: 0, deltaY: dy, duration: 0, origin: 'viewport' }] }]); },
    drag: async (x1, y1, x2, y2) => { await measure(); const l = [move(x1, y1), down]; for (let i = 1; i <= 8; i++) l.push(move(x1 + (x2 - x1) * i / 8, y1 + (y2 - y1) * i / 8, 30)); l.push(up); return mouse(l); },
    shot: async (file) => { fs.writeFileSync(file, Buffer.from(await call('GET', `${S}/screenshot`), 'base64')); },
    safe: nobody.safe,
    close: async () => { await nobody.safe(); nobody.off(); await leave(); }
  };
  return api;
}

/** Playwright's Chromium, for runs that are too long for tests/browser (a file there ends after 30 s). */
export async function chromium({ width = 1600, height = 960, scale = 1 } = {}) {
  const PW = process.env.PLAYWRIGHT_CORE || '/opt/homebrew/lib/node_modules/@playwright/cli/node_modules/playwright-core';
  // No window, so nobody has to leave the Mac alone. GUARD_FILE: only to try the guard (guard.mjs).
  let leave = async () => {};
  const nobody = process.env.GUARD_FILE ? await guard(() => leave(), process.env.GUARD_FILE) : { safe: async () => {}, off() {} };
  const browser = await createRequire(import.meta.url)(PW).chromium.launch({ headless: true, channel: 'chromium' });
  leave = () => browser.close();
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale });
  const outside = [], errors = [];
  await ctx.route(/supabase\.co/, (r) => { outside.push(r.request().url()); return r.abort(); });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept().catch(() => {}));
  return { ...(await fromPage(page)), version: browser.version(), page, outside, errors, open: (url) => page.goto(url, { waitUntil: 'domcontentloaded' }), shot: (file) => page.screenshot({ path: file }), safe: nobody.safe, close: async () => { await nobody.safe(); nobody.off(); await leave(); } };
}

/** The interface over a Playwright page. */
async function fromPage(page) {
  const cdp = await page.context().newCDPSession(page);
  const code = { z: 'KeyZ', a: 'KeyA', c: 'KeyC', x: 'KeyX', v: 'KeyV', b: 'KeyB', i: 'KeyI' };
  return {
    name: 'Chromium', cdp,
    run: (body, ...args) => page.evaluate(`(async (...a) => { ${body} })(...${JSON.stringify(args)})`),
    key: (k, ...mods) => page.keyboard.press([...mods, mods.length && code[k] ? code[k] : k].join('+')),
    type: (text) => page.keyboard.type(text),
    click: (x, y, n = 1) => page.mouse.click(x, y, { clickCount: n }),
    wheel: async (x, y, dy) => { await page.mouse.move(x, y); await page.mouse.wheel(0, dy); },
    drag: async (x1, y1, x2, y2) => { await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 8 }); await page.mouse.up(); }
  };
}

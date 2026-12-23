// NicheInk · tests: the browser of the figure PDF and PNG tests (v4 Create image, Part 3b).
// /tests/browser/figures/lib.mjs, used by t-pdf, t-png, t-same, t-safari and make-sheet-3b.
//   figChromium()   Playwright's own Chromium on figures.html, with the print engine's and the fonts' files served
//                   from the test cache (tests/browser/.cache/format). Not the system Chrome: it closes itself about
//                   32 seconds after its start. Anything not in the cache is refused, so a run never needs the network.
//   originOf(drawing, page)   a figure's place on its PDF page, in pt from the top left
//   checker()       ok(pass, name, extra), and end(): prints the result and gives the exit code. A run that never
//                   reached end() has no result.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../format/cache-files.mjs';
import { ensureServer } from '../format/lib.mjs';

const PW = process.env.PLAYWRIGHT_CORE || '/opt/homebrew/lib/node_modules/@playwright/cli/node_modules/playwright-core';
export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const PAGE = 'http://127.0.0.1:5500/tests/browser/figures/figures.html';
const CACHE = path.join(REPO, 'tests/browser/.cache/format');
const CDN = /^https:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/(.+)$/;
const TYPES = { js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', ttf: 'font/ttf' };

export async function figChromium({ viewport = { width: 1280, height: 900 } } = {}) {
  const server = await ensureServer();
  const { chromium } = createRequire(import.meta.url)(PW);
  const browser = await chromium.launch({ headless: true, channel: 'chromium' });
  const ctx = await browser.newContext({ viewport });
  const errors = [];
  await ctx.route(CDN, (route) => {
    const p = path.join(CACHE, decodeURIComponent(CDN.exec(route.request().url())[1]));
    if (!p.startsWith(CACHE) || !fs.existsSync(p)) { errors.push(`not in the cache: ${route.request().url()}`); return route.abort(); }
    return route.fulfill({ status: 200, body: fs.readFileSync(p), headers: { 'content-type': TYPES[p.split('.').pop()] || 'application/octet-stream', 'access-control-allow-origin': '*' } });
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(PAGE);
  await page.waitForFunction(() => globalThis.figLab);
  return { browser, ctx, page, errors, version: browser.version(),
    async close() { await browser.close(); if (server) process.kill(-server.pid); } };
}

/** Where a figure's top left corner stands on its PDF page (a page of tests/lib/pdf-marks.js), from its first label. */
export function originOf(d, page) {
  const x = d.shapes.find((s) => s.t === 'text'), t = page.texts.find((p) => p.str.trim() === x.text && Math.abs(p.size - x.size) < 0.01);
  if (!t) throw new Error(`the first label is not on the page: ${x.text}`);
  return { x: t.x - (x.anchor === 'middle' ? x.x - t.w / 2 : x.x), y: t.y - x.y };
}

export function checker() {
  const t0 = Date.now();
  let good = 0, bad = 0;
  return {
    ok(pass, name, extra = '') { if (pass) good++; else bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${extra ? ` · ${extra}` : ''}`); return !!pass; },
    end() { console.log(`PASS ${good}, FAIL ${bad} (${Date.now() - t0} ms)`); return bad ? 1 : 0; }
  };
}

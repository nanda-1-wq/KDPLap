// node tests/browser/aplus/t-templates-real.mjs [--save <dir>]   (from the repo root; Playwright Chromium)
//   PLAYWRIGHT_BROWSERS_PATH=/Users/adnan/Library/Caches/ms-playwright when HOME is not the owner's.
// v3 stage 3, Part 4: the 5 A+ story pictures for real, on the real 09 engine and fonts (CDN files from the
// test cache, as the cover tests: tests/browser/.cache/cover-fonts), for the fixed test book
// (tests/fixtures/aplus-books.js: kdpAplusBooks.full with the Band cover at 6 x 9).
//   A. 10 goldens: each template with the AI words and from the book only. Each file is a 970 x 600 RGB PNG under
//      2 MB at the first try, its sha256 equals GOLDEN below; every text is 28 px or more at 4.5 : 1 or more;
//      the page passes 0043's shape; the rules find no red but alt_missing (book only: no alt yet).
//   B. The size ladder with the real encoders: a seeded noise picture of 1940 x 600 is 2 MB or more as a PNG,
//      so JPG 0.92, 0.85, 0.8 are tried in turn.
// --save <dir>: writes the 10 PNGs there (docs/reviews/v3-stage3-part4/ for the STOP).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureServer, log } from '../format/lib.mjs';

const require = createRequire(import.meta.url);
const PW = process.env.PLAYWRIGHT_CORE || '/opt/homebrew/lib/node_modules/@playwright/cli/node_modules/playwright-core';
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../../..');
const PAGE = 'http://127.0.0.1:5500/tests/browser/aplus/engine.html';
const CACHES = ['tests/browser/.cache/format', 'tests/browser/.cache/cover-fonts'].map((d) => path.join(REPO, d));
const CDN = /^https:\/\/(cdn\.jsdelivr\.net\/npm|unpkg\.com)\/(.+)$/;
const TYPES = { js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', ttf: 'font/ttf' };
const at = process.argv.indexOf('--save'), SAVE = at > 0 ? path.resolve(process.argv[at + 1]) : null;

// sha256 of each picture file, as Playwright Chromium writes it (variant role → hash)
const GOLDEN = {
  'words promise': 'a8d904122de86f5bea34fd14a45e669b4188345ead466eeddc9600dd438e3295',
  'words method': '4836f601a3e58e7515d69964d1884f57babcda8c54bbfb508be2ef6041140586',
  'words benefits': '61643a1714df892a4e2282fdbd46315db1598574136bd4236b47747cb2ef85e8',
  'words inside': 'ebfbf79d20dba0ab4e0fae671ad9c980e6c16409d391748bf7ff34b18433b5e0',
  'words change': '50cccf06593347601a5d645eb8f39e5ade3c768a3c942e96487ce6837c2db6a4',
  'book promise': '7ac091a516cc819474cdba5dc2636564476e57b6150607bd5db81ef11ec9340e',
  'book method': '20d174ab3c4bfaf35eaf703113d7481ce671cb8ed7d4f90be83c2dd2120bcede',
  'book benefits': '8e49fa662faf4335486d32b63e4fb7cc6eba5694a9823cb3f7838bcc3e06db9c',
  'book inside': '1b073bb45d3bf216e5304ffb1cf7aff1a49dae076f2c998eb3db781bafe72c3b',
  'book change': '9cb0c21207e9059903ba40d0bb59cfcd93187ba8141d9b0ea3cb22b3f355282f',
};

let pass = 0;
const fails = [];
const expect = (ok, what) => { if (ok) pass++; else fails.push(what); return ok; };
const t0 = Date.now();

await ensureServer();
const { chromium } = require(PW);
// channel 'chromium': the full Playwright Chromium, as the mocked suites use it (tests/browser/playwright-cli.json)
const browser = await chromium.launch({ headless: true, channel: 'chromium' });
const served = { disk: 0, net: 0 };
try {
  const ctx = await browser.newContext();
  await ctx.route(CDN, async (route) => {
    const m = CDN.exec(route.request().url()), rel = decodeURIComponent(m[2]);
    for (const dir of CACHES) {
      const p = path.join(dir, rel);
      if (p.startsWith(dir) && fs.existsSync(p)) {
        served.disk++;
        return route.fulfill({ status: 200, body: fs.readFileSync(p), headers: { 'content-type': TYPES[p.split('.').pop()] || 'application/octet-stream', 'access-control-allow-origin': '*' } });
      }
    }
    served.net++;
    return route.abort();   // the test runs on the cached files only
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => globalThis.kdpAplusHarness && globalThis.kdpAplusHarness.ready);
  log('browser', browser.version());

  /* ── A ── */
  const out = await page.evaluate(() => kdpAplusHarness.goldens());
  const got = {};
  for (const r of out) {
    if (r.summary) {
      log(`${r.variant}: pageOk ${r.pageOk}, notes ${r.notes.length}, missing ${r.missing.length}, red [${r.red}], amber [${r.amber}]`);
      expect(r.pageOk, `${r.variant}: the page is in 0043's shape`);
      expect(r.notes.length === 0 && r.missing.length === 0, `${r.variant}: no cut text, no missing picture (${JSON.stringify(r.notes.map((n) => n.shown))})`);
      expect(JSON.stringify(r.red) === JSON.stringify(r.variant === 'words' ? [] : ['alt_missing']), `${r.variant}: red rules ${r.red}`);
      continue;
    }
    const id = `${r.variant} ${r.role}`;
    got[id] = r.sha256;
    log(`${id.padEnd(16)} ${r.name} ${r.w} x ${r.h} ${r.ext} ${r.bytes} B  sha256 ${r.sha256}  cards ${r.cards}  cover [${r.markers}]`);
    expect(r.w === 970 && r.h === 600 && r.sniff.type === 'image/png' && r.sniff.w === 970 && r.sniff.h === 600 && !r.sniff.alpha, `${id}: a 970 x 600 RGB PNG`);
    expect(r.ext === 'png' && r.tries.length === 1 && r.bytes < 2000000, `${id}: PNG under 2 MB at the first try (${r.bytes})`);
    for (const t of r.texts) {
      expect(t.px >= 28, `${id}: "${t.text}" is ${t.px} px`);
      expect(t.contrast >= 4.5, `${id}: "${t.text}" at ${t.contrast} : 1`);
    }
    expect(GOLDEN[id] === r.sha256, `${id}: sha256 ${r.sha256} (golden ${GOLDEN[id] || 'not set'})`);
    if (SAVE) {
      fs.mkdirSync(SAVE, { recursive: true });
      fs.writeFileSync(path.join(SAVE, `${r.variant}-${r.name}`), Buffer.from(r.b64, 'base64'));
    }
  }
  expect(Object.keys(got).length === 10, `10 pictures (${Object.keys(got).length})`);

  /* ── B ── */
  const L = await page.evaluate(() => kdpAplusHarness.ladder());
  log('ladder', JSON.stringify(L.tries), L.ok ? `kept ${L.ext} ${L.quality}` : L.message);
  expect(L.tries[0].ext === 'png' && L.tries[0].bytes >= 2000000, 'the noise PNG is 2 MB or more');
  expect(L.ok && L.ext === 'jpg' && L.tries.slice(1).map((t) => t.quality).join() === [0.92, 0.85, 0.8].slice(0, L.tries.length - 1).join(), 'then JPG 0.92, 0.85, 0.8 in turn');
  expect(L.ok && L.tries.at(-1).bytes < 2000000 && L.tries.slice(0, -1).every((t) => t.bytes >= 2000000), 'the first file under 2 MB is kept');
  expect(L.ok && L.sniff.w === 1940 && L.sniff.h === 600 && L.size.w === 1940, 'the overlay size is 1940 x 600');

  expect(errors.length === 0, `page errors: ${errors.join(' | ')}`);
  expect(served.net === 0, `every CDN file from the test cache (disk ${served.disk}, not cached ${served.net})`);
} finally {
  await browser.close();
}
const ms = Date.now() - t0;
expect(ms < 30000, `under 30 s (${ms} ms)`);
for (const f of fails) console.log('FAIL', f);
console.log(`PASS ${pass}, FAIL ${fails.length} (${ms} ms)`);
process.exit(fails.length ? 1 : 0);

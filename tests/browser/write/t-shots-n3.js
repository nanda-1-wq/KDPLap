// N3 STOP 2 (never in a sweep; not a check): 06 Write, an empty Dedication after "Suggest 3 ideas",
// the server says the reply had the wrong form (502 ai_bad_shape): the amber error card with the new words.
// 1287 x 728, real fonts. Logs the bold line and the page's scrollHeight. Built image goes to docs/reviews/n3-stop2/.
// Run: tests/browser/run.sh write t-shots-n3.js
globalThis.__withFonts = true;
const test = async page => {
  const log = globalThis.__log = [];
  const st = globalThis.__store;
  const W1 = 'e1e1e1e1-0000-4000-8000-000000000001';
  const OUT = SHOTS.replace(/tests\/browser\/shots\/write$/, 'docs/reviews/n3-stop2');
  const REL = 'docs/reviews/n3-stop2';
  const WANT = 'The draft came back in the wrong form, so we didn’t show it.';
  globalThis.__modes.parts = 1;
  const row = st.partOf(W1, 'dedication');
  row.enabled = true;
  await page.setViewportSize({ width: 1287, height: 728 });
  await page.goto(`http://127.0.0.1:5500/app/book.html?id=${W1}&step=6&part=${row.id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-draft-start]', { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
  await page.click('[data-draft-start]');
  await page.waitForFunction(() => window.__drf.requests.length === 1, null, { timeout: 4000 });
  await page.evaluate(() => window.__drf.reply(502, { error: 'ai_bad_shape' }));
  await page.waitForSelector('[data-draft-card="error"]', { timeout: 4000 });
  await page.waitForTimeout(500);
  await page.mouse.move(5, 5);
  const bold = await page.evaluate(() => document.querySelector('[data-draft-card="error"] .wr-draft-note strong').textContent);
  log.push(`${bold === WANT ? 'PASS' : 'FAIL'} dedication bad-shape card: "${bold}"`);
  const amber = await page.evaluate(() => !document.querySelector('[data-draft-card="error"]').classList.contains('is-error'));
  log.push(`${amber ? 'PASS' : 'FAIL'} the card is amber (no is-error)`);
  const f = await page.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight]);
  log.push(`${f[0] === 728 && f[1] === 728 ? 'PASS' : 'FAIL'} 06 at 1287 x 728: scrollHeight ${f[0]}, innerHeight ${f[1]}`);
  await page.screenshot({ path: `${OUT}/built-06-bad-shape-1287x728.png`, timeout: 30000 });
  log.push(`PASS ${REL}/built-06-bad-shape-1287x728.png`);
  return log.join('\n');
};

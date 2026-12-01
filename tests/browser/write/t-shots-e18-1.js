// E18.1 STOP 3 (never in a sweep; not a check): 06 Write, an empty Preface after typing "Thanks": the editor
// footer says "1 word" (live note 7, it said "1 words"). 1287 x 728, real fonts. Logs the page's scrollHeight.
// Built image goes to docs/reviews/e18-1-stop3/.
// Run: tests/browser/run.sh write t-shots-e18-1.js
globalThis.__withFonts = true;
const test = async page => {
  const log = globalThis.__log = [];
  const st = globalThis.__store;
  const W1 = 'e1e1e1e1-0000-4000-8000-000000000001';
  const OUT = SHOTS.replace(/tests\/browser\/shots\/write$/, 'docs/reviews/e18-1-stop3');
  const REL = 'docs/reviews/e18-1-stop3';
  globalThis.__modes.parts = 1;
  const row = st.partOf(W1, 'preface');
  row.enabled = true;
  await page.setViewportSize({ width: 1287, height: 728 });
  await page.goto(`http://127.0.0.1:5500/app/book.html?id=${W1}&step=6&part=${row.id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-editor]', { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
  await page.click('[data-editor]');
  await page.keyboard.type('Thanks');
  await page.waitForFunction(() => document.querySelector('[data-words]').textContent.trim() === '1 word', null, { timeout: 4000 });
  await page.waitForTimeout(1500);   // the draft autosave settles the foot
  await page.mouse.move(5, 5);
  const words = await page.evaluate(() => document.querySelector('[data-words]').textContent.trim());
  log.push(`${words === '1 word' ? 'PASS' : 'FAIL'} 06 footer: "${words}"`);
  const f = await page.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight]);
  log.push(`${f[0] === 728 && f[1] === 728 ? 'PASS' : 'FAIL'} 06 at 1287 x 728: scrollHeight ${f[0]}, innerHeight ${f[1]}`);
  await page.screenshot({ path: `${OUT}/built-06-1-word-1287x728.png`, timeout: 30000 });
  log.push(`PASS ${REL}/built-06-1-word-1287x728.png`);
  return log.join('\n');
};

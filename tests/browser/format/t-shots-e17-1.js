// E17.1 STOP 1 (never in a sweep; not a check): 08 at 1287 x 728 (the owner's window), every book part on,
// Preface focused, then a wheel over the settings column past its end (what the owner did). Before the fix
// the page scrolls and leaves the band; after, it stays. The name says which: "before" while the settings
// column is not positioned. Run: tests/browser/run.sh format t-shots-e17-1.js
globalThis.__withFonts = true;
const test = async page => {
  const log = [];
  const st = globalThis.__store;
  const OUT = SHOTS.replace(/tests\/browser\/shots\/format$/, 'docs/reviews/e17-1');
  for (const p of st.parts) p.enabled = true;
  st.lastPdf = { created_at: new Date().toISOString(), page_count: 48 };
  await page.setViewportSize({ width: 1287, height: 728 });
  await FM.open(page);
  await page.waitForSelector('[data-fmt-bp-row="preface"]', { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  const tag = await page.$eval('.fmt-settings', (e) => getComputedStyle(e).position === 'static' ? 'before' : 'after');
  await page.$eval('[data-fmt-bp-row="preface"]', (e) => e.scrollIntoView({ block: 'center' }));
  await page.keyboard.press('Tab'); // so the ring is a keyboard ring
  await page.focus('[data-fmt-bp="preface"]');
  await page.mouse.move(200, 400);
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 600); await page.waitForTimeout(120); }
  await page.waitForTimeout(400);
  const m = await page.evaluate(() => ({ y: scrollY, docH: document.scrollingElement.scrollHeight, navBottom: Math.round(document.querySelector('.book-nav').getBoundingClientRect().bottom), focus: document.activeElement.dataset.fmtBp }));
  await page.screenshot({ path: `${OUT}/08-${tag}-1287x728.png`, timeout: 30000 });
  log.push(`08-${tag}-1287x728.png ${JSON.stringify(m)}`);
  return log.join('\n');
};

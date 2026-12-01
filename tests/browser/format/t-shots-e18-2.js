// E18.2 STOP 1 (never in a sweep; not a check): 08 at 1287 x 728 with the BOOK PARTS rows in view, on the live row
// shape (7 parts keys, stale about/also_by on, the old also_by column), after Intro off and on (the 7 keys echoed).
// About the author and Also by on (book_parts). The document never scrolls (E17.1): scrollHeight must be 728.
// Run: tests/browser/run.sh format t-shots-e18-2.js   → docs/reviews/e18-2-stop1/
globalThis.__withFonts = true;
const test = async page => {
  const { log, ok } = FM.log();
  const st = globalThis.__store;
  const OUT = SHOTS.replace(/tests\/browser\/shots\/format$/, 'docs/reviews/e18-2-stop1');
  const REL = 'docs/reviews/e18-2-stop1';
  const part = (k) => st.parts.find((p) => p.kind === k);
  st.format = st.DEFAULTS();
  Object.assign(st.format, { parts: { ...st.format.parts, about: true, also_by: true }, also_by: [st.candidates[0].id, st.candidates[1].id] });
  Object.assign(part('about_author'), { enabled: true, status: 'final', version: { id: '9e182000-0000-4000-8000-000000000001', content: 'Adnan Haroun teaches adult learners to study in short, steady sessions.', word_count: 11 } });
  Object.assign(part('also_by'), { enabled: true });
  st.alsoBy = [{ book_id: st.candidates[0].id, title: 'Worry Less Workbook', valid: true }];
  st.lastPdf = { created_at: new Date().toISOString(), page_count: 48 };
  st.changed = false;

  await page.setViewportSize({ width: 1287, height: 728 });
  await FM.open(page);
  await page.waitForSelector('[data-fmt-bp-row="dedication"]', { timeout: 10000 });
  await page.waitForFunction(() => window.kdpBookSteps[8]._debug().build.state === 'ready', null, { timeout: 30000 });
  for (let i = 0; i < 2; i++) { await page.click('label.fmt-row:has([data-fmt-part="intro"])'); await FM.saved(page); }
  const body = FM.lastSave().body;
  ok(Object.keys(body.parts).length === 7 && body.parts.about === true && body.parts.also_by === true && body.parts.intro === true, `Intro off and on: ${JSON.stringify(body)}`);
  await page.waitForFunction(() => window.kdpBookSteps[8]._debug().build.state === 'ready', null, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.querySelector('[data-fmt-bp-row="dedication"]').scrollIntoView({ block: 'start' }));
  await page.mouse.move(5, 5);
  await page.waitForTimeout(500);
  const f = await page.evaluate(() => {
    const vis = (k) => { const r = document.querySelector(`[data-fmt-bp-row="${k}"]`).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; };
    return { sh: document.scrollingElement.scrollHeight, ih: innerHeight, rows: ['dedication', 'about_author', 'also_by'].map(vis) };
  });
  ok(f.sh === 728 && f.ih === 728, `08 at 1287 x 728: scrollHeight ${f.sh}, innerHeight ${f.ih}`);
  ok(f.rows.every(Boolean), `BOOK PARTS rows in view (dedication, about_author, also_by): ${f.rows}`);
  await page.screenshot({ path: `${OUT}/built-08-book-parts-1287x728.png`, timeout: 30000 });
  log.push(`PASS ${REL}/built-08-book-parts-1287x728.png`);
  return log.join('\n');
};

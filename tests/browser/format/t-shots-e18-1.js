// E18.1 STOP 3 (never in a sweep; not a check): the 08 Ready box with book parts that have [ ] blanks, at
// 1287 x 728, real fonts. Kindle: "They stay in the Kindle file as they are." Print: "They print as they are."
// (live note 5). Logs each page's scrollHeight (the document never scrolls, E17.1).
// Built images go to docs/reviews/e18-1-stop3/.
// Run: tests/browser/run.sh format t-shots-e18-1.js
globalThis.__withFonts = true;
const test = async page => {
  const { log } = FM.log();
  const st = globalThis.__store;
  const OUT = SHOTS.replace(/tests\/browser\/shots\/format$/, 'docs/reviews/e18-1-stop3');
  const REL = 'docs/reviews/e18-1-stop3';
  const part = (k) => st.parts.find((p) => p.kind === k);
  const ver = (n, content) => ({ id: `9e181000-0000-4000-8000-00000000000${n}`, content, word_count: content.split(/\s+/).filter(Boolean).length });
  Object.assign(part('dedication'), { enabled: true, status: 'final', version: ver(1, 'For [name].') });
  Object.assign(part('acknowledgments'), { enabled: true, status: 'final', version: ver(2, 'Thank you to [name], who [what they did].\n\nThank you to [group] and to [name].') });
  st.lastPdf = { created_at: new Date().toISOString(), page_count: 48 };
  st.changed = false;
  const box = '[data-fmt-ready] [data-fmt-blanks]';
  const settle = async () => {
    await page.waitForSelector(box, { timeout: 5000 });
    await page.evaluate((b) => document.querySelector(b).scrollIntoView({ block: 'center' }), box);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(400);
  };
  const shot = async (name) => {
    const f = await page.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight]);
    const words = (await FM.txt(page, `${box} .fmt-alert-body > span`)).replace(/\s+/g, ' ');
    log.push(`${f[0] === 728 && f[1] === 728 ? 'PASS' : 'FAIL'} ${name}: scrollHeight ${f[0]}, innerHeight ${f[1]}; box: "${words}"`);
    await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 30000 });
    log.push(`PASS ${REL}/${name}.png`);
  };

  await page.setViewportSize({ width: 1287, height: 728 });
  await FM.open(page);
  await page.waitForSelector('[data-fmt-bp-row="dedication"]', { timeout: 10000 });
  await page.waitForFunction(() => window.kdpBookSteps[8]._debug().build.state === 'ready', null, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);

  await page.click('[data-fmt-mode="kindle"]');
  await page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return x.kb.state === 'ready' && x.kp && x.kp.state().ready; }, null, { timeout: 15000 });
  await settle();
  await shot('built-08-kindle-blanks-1287x728');

  await page.click('[data-fmt-mode="print"]');
  await page.waitForFunction(() => window.kdpBookSteps[8]._debug().build.state === 'ready', null, { timeout: 30000 });
  await settle();
  await shot('built-08-print-blanks-1287x728');
  return log.join('\n');
};

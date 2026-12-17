// STOP 4 pictures of 11 Publish (the frame): 1440 x 900 and 1287 x 728, rail and panel. Not checks; never in a sweep.
// Needs SHOTS (run.sh sets it): tests/browser/shots/publish/p4-*.png
const test = async page => {
  const out = [], d = globalThis.__store.d;
  globalThis.__withFonts = true;
  await page.context().unroute('**/fonts.googleapis.com/**');
  const modes = (m) => { globalThis.__modes = m || {}; };
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(700, 880);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SHOTS}/p4-${name}.png`, fullPage: true });
    out.push(`p4-${name}.png`);
  };
  const open = async (shape, state = 'ready') => {
    await PU.open(page);
    await PU.state(page, state);
    await PU.shape(page, shape);
  };
  for (const [w, h] of [[1440, 900], [1287, 728]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const shape of ['rail', 'panel']) {
      await open(shape);
      await shot(`ready-${shape}-${w}`);
      d.format.changed = true;
      await open(shape);
      await shot(`off-error-${shape}-${w}`);
      d.format.changed = false;
      modes({ slow: 1000 });   // long enough for the picture; the file stays under 30 s
      await open(shape, 'loading');
      await shot(`loading-${shape}-${w}`);
      await PU.state(page);
      modes({ fail: 'format_json' });
      await open(shape, 'error');
      await shot(`could-not-load-${shape}-${w}`);
      modes();
      d.book.status = 'completed'; d.book.completed_at = d.meta.locked_at;
      await open(shape);
      await shot(`finished-${shape}-${w}`);
      d.book.status = 'in_progress'; d.book.completed_at = null;
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const s = d.qc.data.chapters[1].sections[0];
  s.status = 'draft';   // a complete_book() reason only: Finish book stays on, no note (Part 4b)
  await open('rail');
  await shot('on-section-draft-rail-1440');
  s.status = 'final';
  await PU.open(page, 10, 'Metadata');
  await page.waitForSelector('[data-meta-state="ready"]');
  await shot('10-next-on-rail-1440');
  modes({ gone: true });
  await PU.open(page);
  await page.waitForFunction(() => /Book not found/.test(document.body.innerText), null, { timeout: 5000 });
  await shot('not-found-1440');
  modes();
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel'));
  return out.join('\n');
};

// STOP 6 pictures of 11 Publish (the Files card and the zip): 1440 x 900 (rail), 1287 x 728 (rail and panel) and 900 x 800
// (rail). States: files-ready, files-out-of-date (the cover), epub-missing, zip-running, zip-stopped (the cover changed),
// zip-failed (a cover picture), zip-done, zip-offline. The full page, and p6-card-*: the card alone at 1440.
// Not checks; never in a sweep. Needs SHOTS (run.sh sets it): tests/browser/shots/publish/p6-*.png
const test = async page => {
  const out = [], st = globalThis.__store, d = st.d;
  await BUILD.book(page);
  const keep = JSON.stringify(d), reset = () => { const x = JSON.parse(keep); for (const k of Object.keys(x)) d[k] = x[k]; };
  globalThis.__withFonts = true;
  await page.context().unroute('**/fonts.googleapis.com/**');
  const SIZES = [[1440, 900, 'rail'], [1287, 728, 'rail'], [1287, 728, 'panel'], [900, 800, 'rail']];
  const START = '[data-zip="start"]';
  // One read and one zip, then each size: the state is kept when the window or the sidebar changes.
  const shots = async (name, before) => {
    globalThis.__modes = {};
    await page.setViewportSize({ width: 1440, height: 900 });
    await PU.open(page);
    await PU.state(page);
    if (before) await before();
    await page.evaluate(() => document.fonts.ready);
    for (const [w, h, shape] of SIZES) {
      await page.setViewportSize({ width: w, height: h });
      await PU.shape(page, shape);
      await page.mouse.move(w - 10, h - 10);
      await page.screenshot({ path: `${SHOTS}/p6-${name}-${shape}-${w}.png`, fullPage: true, animations: 'disabled' });
      out.push(`p6-${name}-${shape}-${w}.png`);
      if (w === 1440) { await (await page.$(PU.FILES)).screenshot({ path: `${SHOTS}/p6-card-${name}.png`, animations: 'disabled' }); out.push(`p6-card-${name}.png`); }
    }
  };
  await shots('files-ready');
  d.marks.print_changed = true; d.cover.last.print.snapshot.subtitle = 'Ten-minute routines for a full workday';
  await shots('files-out-of-date');
  reset();
  d.format.last_epub = null; d.format.epub_changed = null;
  await shots('epub-missing');
  reset();
  await shots('zip-running', async () => { await PU.hold(page, 'epub'); await page.click(START); await PU.held(page, 'epub'); });
  await shots('zip-stopped', async () => {
    await PU.hold(page, 'sheet'); await page.click(START); await PU.held(page, 'sheet');
    d.cover.key = '4'.repeat(32); d.cover.last.print.id = 'c9';
    await PU.release(page); await PU.zipEnd(page, 'changed');
  });
  reset();
  await shots('zip-failed', async () => { globalThis.__modes = { pictureDown: true }; await page.click(START); await PU.zipEnd(page, 'failed'); });
  await shots('zip-done', async () => { await Promise.all([page.waitForEvent('download'), page.click(START)]); await PU.zipEnd(page, 'done'); });
  await shots('zip-offline', async () => { await page.context().setOffline(true); await page.waitForTimeout(150); });
  await page.context().setOffline(false);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel'));
  return out.join('\n');
};

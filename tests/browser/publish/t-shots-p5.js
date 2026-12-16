// STOP 5 pictures of 11 Publish (the upload kit): 1440 x 900 (rail), 1287 x 728 (rail and panel) and 900 x 800 (rail).
// States: ready, notes, error (the cover out of date), 10 not finished, match problem, Copied, blocked clipboard.
// Part 5b: p5-ready-view-* (the window only, the open row in view), p5-offline-*, and p5-200-* (the text at 200% and
// the zoom at 200% at 1287 x 728, rail and panel, the window and the full page).
// Not checks; never in a sweep. Needs SHOTS (run.sh sets it): tests/browser/shots/publish/p5-*.png
const test = async page => {
  const out = [], d = globalThis.__store.d, keep = JSON.stringify(d);
  const reset = () => { const x = JSON.parse(keep); for (const k of Object.keys(x)) d[k] = x[k]; };
  globalThis.__withFonts = true;
  await page.context().unroute('**/fonts.googleapis.com/**');
  const SIZES = [[1440, 900, 'rail'], [1287, 728, 'rail'], [1287, 728, 'panel'], [900, 800, 'rail']];
  const clip = (mode) => page.evaluate((m) => {
    const fake = m === 'ok' ? async () => {} : () => Promise.reject(new DOMException('Write permission denied.', 'NotAllowedError'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: fake, write: fake }, configurable: true });
  }, mode);
  // One read, then each size: the shape of the sidebar is a click, a size is the window, so the page is not read again.
  const shots = async (name, before) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await PU.open(page);
    await PU.state(page);
    await page.evaluate(() => document.fonts.ready);
    for (const [w, h, shape] of SIZES) {
      await page.setViewportSize({ width: w, height: h });
      await PU.shape(page, shape);
      if (before) await before();
      await page.mouse.move(w - 10, h - 10);
      await page.screenshot({ path: `${SHOTS}/p5-${name}-${shape}-${w}.png`, fullPage: true, animations: 'disabled' });
      out.push(`p5-${name}-${shape}-${w}.png`);
    }
  };
  const press = (row, mode) => async () => {
    await clip(mode);
    await page.click(`.pub-main [data-row="${row}"] .pub-act button`);
    await page.waitForTimeout(100);
  };

  await shots('ready');
  // Part 5b: a full page shot draws the sidebar from its top (Chromium), so the open row can look cut. -view is the window
  // as the author sees it: the row of 11 in view (t-rail checks it).
  for (const [w, h] of [[900, 800], [1287, 728]]) {
    for (const shape of ['rail', 'panel']) {
      await page.setViewportSize({ width: w, height: h });
      await PU.open(page);
      await PU.state(page);
      await PU.shape(page, shape);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `${SHOTS}/p5-ready-view-${shape}-${w}.png`, animations: 'disabled' });
      out.push(`p5-ready-view-${shape}-${w}.png`);
    }
  }
  // Part 5b: offline (98c), with a note so Run again shows.
  d.meta.keywords = d.meta.keywords.slice(0, 5);
  await shots('offline', async () => { await page.context().setOffline(true); await page.waitForTimeout(150); });
  await page.context().setOffline(false);
  reset();
  // Part 5b: 200% at 1287 x 728: the text at 200%, and the zoom at 200% (the window lays out as 643 x 364).
  await page.setViewportSize({ width: 1287, height: 728 });
  await PU.open(page);
  await PU.state(page);
  for (const [how, w, h] of [['text', 1287, 728], ['zoom', 643, 364]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const shape of ['rail', 'panel']) {
      await PU.shape(page, shape);
      if (how === 'text') await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `${SHOTS}/p5-200-${how}-${shape}-view.png`, animations: 'disabled' });
      await page.screenshot({ path: `${SHOTS}/p5-200-${how}-${shape}.png`, fullPage: true, animations: 'disabled' });
      out.push(`p5-200-${how}-${shape}-view.png`, `p5-200-${how}-${shape}.png`);
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
  }
  await shots('copied', press('description', 'ok'));
  await shots('blocked', press('subtitle', 'refused'));
  d.meta.keywords = d.meta.keywords.slice(0, 5);
  d.qc.data.chapters[1].sections[0].version.content = 'Read more at https://example.com today.';
  d.meta.description = '<p><b>Study in ten minutes a day.</b></p><p>Most adults forget 40 percent in a week.</p><ul><li>Build a ten-minute routine</li><li>Review over days</li></ul>';
  d.meta.unsourced = ['40'];
  await shots('notes');
  reset();
  d.marks.print_changed = true; d.cover.last.print.snapshot.subtitle = 'Ten-minute routines for a full workday';
  await shots('error');
  reset();
  d.meta.locked_at = null; d.meta.categories = []; d.meta.ai_used = null; d.missing = ['categories', 'ai_used'];
  await shots('10-not-finished');
  reset();
  d.cover.design.layers[1].text = 'Ten-minute routines that fit a full work day';
  await shots('match');
  reset();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel'));
  return out.join('\n');
};

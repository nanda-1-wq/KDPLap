// STOP 7 pictures of 11 Publish (Finish, the finished book, A+ Content): 1440 x 900 (rail), 1287 x 728 (rail and panel)
// and 900 x 800 (rail). The dialogs (finish, finish-error, refuse, refuse-server) are the window, as the author sees it;
// finished and aplus are the full page. p7-dialog-*, p7-card-*: the dialog or the card alone at 1440.
// Not checks; never in a sweep. Needs SHOTS (run.sh sets it): tests/browser/shots/publish/p7-*.png
const test = async page => {
  const out = [], st = globalThis.__store, d = st.d;
  globalThis.__withFonts = true;
  await page.context().unroute('**/fonts.googleapis.com/**');
  const SIZES = [[1440, 900, 'rail'], [1287, 728, 'rail'], [1287, 728, 'panel'], [900, 800, 'rail']];
  const s12 = d.qc.data.chapters[0].sections[1], s21 = d.qc.data.chapters[1].sections[0], ch2 = d.qc.data.chapters[1];
  const reset = () => { globalThis.__modes = {}; st.hook = null; s12.status = 'final'; s21.status = 'final'; ch2.needs_review = false; d.book.status = 'in_progress'; d.book.completed_at = null; };
  const shots = async (name, { before, press, part, full }) => {
    for (const [w, h, shape] of SIZES) {
      reset();
      if (before) before();
      await page.setViewportSize({ width: w, height: h });
      await PU.open(page);
      await PU.state(page);
      await PU.shape(page, shape);
      await page.evaluate(() => document.fonts.ready);
      if (press) await press();
      await page.mouse.move(w - 10, h - 10);
      await page.waitForTimeout(100);
      await page.screenshot({ path: `${SHOTS}/p7-${name}-${shape}-${w}.png`, fullPage: !!full, animations: 'disabled' });
      out.push(`p7-${name}-${shape}-${w}.png`);
      if (w === 1440 && part) {
        const file = `p7-${part === 'dialog' ? 'dialog' : 'card'}-${name}.png`;
        await (await page.$(part)).screenshot({ path: `${SHOTS}/${file}`, animations: 'disabled' });
        out.push(file);
      }
    }
  };
  const open = (name) => async () => { await page.click('[data-finish-book]'); await PU.dlgOpen(page, name); };
  await shots('finish', { press: open('finish'), part: 'dialog' });
  await shots('finish-error', { part: 'dialog', press: async () => {
    await open('finish')();
    globalThis.__modes = { finishFail: 1 };
    await page.click('[data-fin-go]');
    await page.waitForSelector('[data-fin-error]:not([hidden])');
  } });
  await shots('refuse', { before: () => { s12.status = 'draft'; ch2.needs_review = true; }, press: open('refuse'), part: 'dialog' });
  await shots('refuse-server', { part: 'dialog', press: async () => {   // the other tab: two sections go back to Draft, and the read fails
    st.hook = (name) => { if (name === 'complete_book') { s12.status = 'draft'; s21.status = 'draft'; globalThis.__modes = { fail: 'qc_json' }; } };
    await open('finish')();
    await page.click('[data-fin-go]');
    await PU.dlgOpen(page, 'refuse');
  } });
  await shots('finished', { full: true, part: '[data-pub-finished]', press: async () => { await open('finish')(); await page.click('[data-fin-go]'); await PU.dlgGone(page); } });
  await shots('aplus', { full: true, part: '.pub-card:has(#pub-h-aplus)' });
  reset();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel'));
  return out.join('\n');
};

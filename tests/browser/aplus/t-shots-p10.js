// STOP 10 pictures of the rules card and Download (v3 stage 3 Part 10; designs 99, 99c offline, 99d cards 8 and 9, 99e
// card 20). Not checks; never in a sweep. Needs SHOTS (run.sh sets it): tests/browser/shots/aplus/p10-<name>-1440.png
// and -900.png. page: the whole page. rules: reds, a marked row and notes. rules-clear: nothing to fix. dl-off, dl-offline,
// dl-run, dl-failed, dl-changed, dl-done, dl-ready: the Download card. 11's card: publish/t-shots-p10-aplus.js.
const test = async page => {
  const out = [], st = globalThis.__store;
  globalThis.__withFonts = true;
  await page.context().unroute('**/fonts.googleapis.com/**');
  let W = 1440;
  const shot = async (name, el) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(120);
    const path = `${SHOTS}/p10-${name}-${W}.png`;
    if (el) await (await page.$(el)).screenshot({ path, animations: 'disabled' }); else await page.screenshot({ path, animations: 'disabled', fullPage: true });
    out.push(`p10-${name}-${W}.png`);
  };
  const DL = '[data-ap-dl]', RULES = '[data-ap-rules]';
  for (W of [1440, 900]) {
    st.d.row = null; st.d.history = []; globalThis.__modes = {};
    await page.setViewportSize({ width: W, height: 900 });
    // The 5 story pictures, with a buying word, a boast, a missing alt text and a digit; the picture of 04 is a page.
    await AP.prep(page, (m) => {
      m[0].text = { heading: 'Get Your Copy Tonight', body: 'Study in 5 minutes a day.' };
      m[1].text = { heading: 'The Bestselling Method', body: '' };
      m.forEach((x) => { x.pics[0].alt = 'The book cover beside its promise'; });
      m[2].pics[0].alt = '';
      m[4].text = { heading: 'New Habits', body: '' };
    });
    await page.waitForSelector('[data-ap-rule="boast"] [data-ap-mark]');
    await page.click('[data-ap-rule="boast"] [data-ap-mark]');
    await AP.saved(page);
    await page.evaluate(() => { document.activeElement.blur(); window.scrollTo(0, 0); });
    await shot('page');
    await shot('rules', RULES);
    await shot('dl-off', DL);
    st.d.row.modules.forEach((x) => { x.text = { heading: '', body: '' }; x.pics[0].alt = 'The book cover beside its promise'; });
    st.d.row.marks = []; st.d.row.rev += 1;
    await AP.open(page);
    await shot('rules-clear', RULES);
    await shot('dl-ready', DL);
    await page.context().setOffline(true);
    await page.waitForTimeout(150);
    await shot('dl-offline', DL);
    await page.context().setOffline(false);
    await page.waitForTimeout(150);
    const hold = await page.$$eval('.ap-dl-files li', (a) => a[2].textContent.replace('.png', ''));
    const blur = () => page.evaluate(() => document.activeElement.blur());
    await AP.hold(page, hold);
    await page.click('[data-ap-dl-start]');
    await AP.held(page, hold);
    await blur();
    await shot('dl-run', DL);
    st.d.row.modules[1].text.heading = 'The Micro Study Method'; st.d.row.rev += 1;
    await AP.release(page);
    await AP.zipEnd(page, 'changed');
    await AP.drawn(page);
    await blur();
    await shot('dl-changed', DL);
    await page.evaluate(() => { let n = 0; window.kdpAplus.download.test.fail = () => (++n === 4 ? Object.assign(new Error('mock'), { code: 'file_size' }) : null); });
    await page.click('[data-ap-dl-start]');
    await AP.zipEnd(page, 'failed');
    await blur();
    await shot('dl-failed', DL);
    await page.evaluate(() => { window.kdpAplus.download.test.fail = null; });
    await page.click('[data-ap-dl-start]');
    await AP.zipEnd(page, 'done');
    await blur();
    await shot('dl-done', DL);
  }
  return out.join('\n');
};

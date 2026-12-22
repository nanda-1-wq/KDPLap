// v3 stage 3 Part 7: Picture missing (99e card 14). A module whose picture was removed from Uploads keeps its place and its
// words, shows "Picture missing" with Change picture (never "could not be made"), and the rules say picture_missing. A file
// that only does not load is another thing: "could not be made" with Retry. Change picture mends it.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  AP.ALLOWED = ['book_aplus', 'book_aplus_history', 'cover_assets'];
  await page.setViewportSize({ width: 1440, height: 900 });
  const desk = Object.assign(AP.asset(1, 'upload', 'Desk.png'), { width: 1940, height: 1200 }), mug = Object.assign(AP.asset(2, 'upload', 'Mug.png'), { width: 1940, height: 1200 });
  st.d.uploads = [desk, mug];
  await AP.prep(page, (m) => {
    Object.assign(m[1].pics[0], { layers: [], made: null, own: { asset: desk.id, no_words_at: '2026-12-01T00:00:00Z' }, alt: 'My desk' });
    m[2].pics[0].layers.push({ id: 90, type: 'image', name: 'Mug.png', asset: mug.id, natW: 1940, natH: 1200, transparent: false, x: 100, y: 100, w: 300, h: 186, px: 0, py: 0, pw: 300, ph: 186, flipH: false, flipV: false, bri: 100, con: 100, sat: 100, blur: 0, dark: 0, look: 'none', bw: 0, bcolor: '#1C1C1A', mask: 'none', op: 100, rot: 0, lock: false, hidden: false, noExport: false });
  });
  ok(!(await page.$('[data-ap-gone]')) && !(await page.$('[data-ap-failed]')), 'both files are there: both drawn');

  // The file does not load (the row is there): not "missing".
  globalThis.__modes = { picDown: true };
  await AP.open(page);
  ok((await page.$$('[data-ap-failed]')).length === 2 && !(await page.$('[data-ap-gone]')), 'a file that does not load: "could not be made", with Retry');
  globalThis.__modes = {};
  await page.click('[data-ap-module]:nth-child(2) [data-ap-redraw]');
  await AP.drawn(page);
  ok(!(await page.$('[data-ap-failed]')), 'Retry draws them');

  // Removed in 09: the row is gone.
  st.d.uploads = [];
  await AP.open(page);
  ok(!(await page.$('[data-ap-failed]')) && (await page.$$('[data-ap-gone]')).length === 2, 'both modules say it');
  const c = await AP.txt(page, '[data-ap-module]:nth-child(2)');
  ok(c.includes('Picture missing') && c.includes('This picture was removed') && c.includes('Its file is gone from Uploads. Choose another picture.'), `99e's words (${c.slice(0, 200)})`);
  ok((await AP.names(page))[1] === 'The method' && (await page.$eval('[data-ap-module]:nth-child(2) [data-ap-alt]', (t) => t.value)) === 'My desk', 'the module keeps its place, its name and its alt text');
  ok(!(await page.$('[data-ap-module]:nth-child(2) [data-ap-chip][data-level="ok"]')), 'it is not Ready');
  ok((await AP.rules(page, 1)).includes('picture_missing') && (await AP.rules(page, 2)).includes('picture_missing') && !(await AP.rules(page, 0)).includes('picture_missing'), 'the rules say picture_missing on those two');
  ok((await page.$eval('[data-ap-module]:nth-child(2) [data-ap-pic]', (e) => e.getAttribute('aria-label'))) === 'Picture 02 is missing', 'a screen reader hears it');

  // STOP 7: one Change picture on a missing card, the action row's; the warning box holds words only.
  const btns = await page.$$eval('[data-ap-module]:nth-child(2) button', (a) => a.filter((b) => /Change picture/.test(b.textContent)).map((b) => (b.closest('[data-ap-gone]') ? 'box' : b.closest('.ap-mod-acts') ? 'row' : 'other')));
  ok(btns.join() === 'row', `exactly one Change picture button, in the action row (${btns.join()})`);
  await page.click('[data-ap-module]:nth-child(2) .ap-mod-acts [data-ap-change]');
  await AP.dialog(page, 'change');
  ok((await AP.txt(page, '#ap-dlg-title')) === 'Change picture of module 02', 'it opens the dialog of that module');
  await page.click('[data-apc-kind="cover_flat"]'); await page.click('[data-apc-use]');
  await AP.gone(page); await AP.saved(page); await AP.drawn(page);
  ok((await page.$$('[data-ap-gone]')).length === 1 && AP.pic(1).own === null, 'Change picture mends it; the other one still says it');
  AP.allowList(ok);
  return log.join('\n');
};

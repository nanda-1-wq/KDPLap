// v3 stage 3 Part 7: a picture that is already in Uploads, picked in Change picture (STOP 0b): it asks only for the "no
// words" tick, and not again when this page has it already. A picture that is too small for the module is off with its
// size. Then Remake and Earlier versions around an own picture: Restore brings the old picture back, and an own picture
// that came back from an older version is not "missing" while its file is there.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  AP.ALLOWED = ['book_aplus', 'book_aplus_history', 'cover_assets'];
  await page.setViewportSize({ width: 1440, height: 900 });
  const big = Object.assign(AP.asset(1, 'upload', 'Desk.png'), { width: 1940, height: 1200 }), small = AP.asset(2, 'upload', 'Icon.png');
  const pix = Object.assign(AP.asset(3, 'pixabay', null), { rights_at: null, width: 1280, height: 853, credit: { author: 'Ana P', url: 'https://pixabay.com/' } });
  const pg = Object.assign(AP.asset(4, 'book', 'Page spread'), { width: 1940, height: 1200 });
  st.d.uploads = [big, small, pix, pg];
  st.d.pictures = 4;
  await AP.prep(page);
  const old = JSON.stringify(AP.pic(0));
  st.writes.length = 0;

  await AP.change(page, 1, 'own');
  await page.waitForSelector('[data-apc-asset]', { timeout: 5000 });
  const tiles = await page.$$eval('[data-apc-asset]', (a) => a.map((b) => `${b.getAttribute('aria-label')}:${b.getAttribute('aria-disabled') === 'true' ? 'off' : 'on'}`));
  ok(tiles.join(' | ') === 'Use Desk.png:on | Icon.png, 600 × 400, too small for this module:off | Use Pixabay picture:on', `your uploads, the small one off (${tiles.join(' | ')})`);
  await page.click(`[data-apc-asset="${big.id}"]`);
  await AP.step(page, 'words');
  const t = await AP.txt(page, '[data-apc]');
  ok(t.includes('There are no words on this picture.') && !t.includes('I own this picture'), 'only the "no words" tick is asked');
  ok((await page.getAttribute('[data-apc-use]', 'aria-disabled')) === 'true', 'Use this picture waits for the tick');
  await page.click('[data-apc-use]', { force: true });
  ok(!st.writes.length, 'and does nothing before it');
  await page.check('[data-apc-nowords]');
  await page.click('[data-apc-use]');
  await AP.gone(page); await AP.saved(page);
  ok(AP.pic(0).own.asset === big.id && !!AP.pic(0).own.no_words_at && !AP.pic(0).layers.length, 'the upload is the picture, with its tick');
  ok(!st.writes.some((w) => w.name === 'cover_assets') && !st.storage.length, 'nothing was uploaded again');

  // The same file on another module: this page has its tick, so it is not asked again.
  await AP.change(page, 2, 'own');
  await page.click(`[data-apc-asset="${big.id}"]`);
  await AP.gone(page); await AP.saved(page);
  ok(AP.pic(1).own && AP.pic(1).own.asset === big.id && !!AP.pic(1).own.no_words_at, 'ticked on this page already: used at once');

  // Restore the version before: the old picture is back, layers and all.
  const v = st.d.history.filter((h) => h.reason === 'remake')[0];
  await page.click(`[data-ap-version="${v.id}"] [data-ap-restore]`);
  await page.waitForFunction(() => /Restored the version/.test(document.querySelector('[data-step-status]').textContent), null, { timeout: 5000 });
  await AP.saved(page);
  ok(JSON.stringify(AP.pic(0)) === old, 'Restore brings the old picture back');
  // And the version with the own picture: its file is still in Uploads, so it is drawn.
  await AP.open(page);
  const w = st.d.history.filter((h) => h.reason === 'restore').at(-1);
  await page.click(`[data-ap-version="${w.id}"] [data-ap-restore]`);
  await page.waitForFunction(() => /Restored the version/.test(document.querySelector('[data-step-status]').textContent), null, { timeout: 5000 });
  await AP.saved(page); await AP.drawn(page);
  ok(AP.pic(0).own && AP.pic(0).own.asset === big.id && !(await page.$('[data-ap-gone]')) && !(await page.$('[data-ap-failed]')), 'an own picture from an older version is drawn, not "missing"');
  AP.allowList(ok);
  return log.join('\n');
};

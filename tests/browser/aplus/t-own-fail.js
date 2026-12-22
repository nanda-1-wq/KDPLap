// v3 stage 3 Part 7: when an own picture cannot be kept (99e cards 13 and 17). Uploading, "The upload failed" with Try
// again, a row that fails takes its file with it, the 600 limit in its words, a snapshot that fails (nothing changes, and
// the second try does not upload again), offline, and Cancel. The module stays as it was until all of it worked.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  AP.ALLOWED = ['book_aplus', 'book_aplus_history', 'cover_assets'];
  await page.setViewportSize({ width: 1440, height: 900 });
  st.d.pictures = 12;
  await AP.prep(page);
  const before = JSON.stringify(AP.pic(0));
  st.writes.length = 0; st.storage.length = 0;
  const waitErr = (t) => page.waitForFunction((x) => { const e = document.querySelector('[data-apc-err]'); return e && e.innerText.includes(x); }, t, { timeout: 8000 });

  await AP.change(page, 1, 'own');
  await AP.ticks(page);
  await AP.give(page, '[data-apc-file]', { w: 1940, h: 1200 });
  await AP.step(page, 'crop');
  globalThis.__modes = { uploadFail: 1, uploadSlow: 400 };
  await page.click('[data-apc-use]');
  await page.waitForSelector('[data-apc-busy]', { timeout: 3000 });
  ok((await AP.txt(page, '[data-apc-busy]')) === 'Uploading my-desk-photo.jpg…', `the busy line (${await AP.txt(page, '[data-apc-busy]')})`);
  ok((await AP.status(page)).includes('Uploading my-desk-photo.jpg'), 'and the status line');
  await page.keyboard.press('Escape');
  ok(!!(await page.$('dialog[data-ap-dialog="change"][open]')), 'Escape waits while it uploads');
  await waitErr('The upload failed');
  const e1 = await AP.txt(page, '[data-apc-err]');
  ok(e1.includes('Check your connection, then try again. Nothing was saved.') && e1.includes('Try again'), `the words (${e1})`);
  ok(!st.writes.length && JSON.stringify(AP.pic(0)) === before, 'nothing was saved');

  // The row fails: its file goes.
  globalThis.__modes = { rowFail: 1 };
  await page.click('[data-apc-retry]');
  await page.waitForFunction(() => !document.querySelector('[data-apc-busy]'), null, { timeout: 8000 });
  await waitErr('The upload failed');
  ok(Object.keys(st.files).length === 0 && st.storage.some((s) => s.method === 'DELETE'), 'a row that fails takes its file away again');

  // The 600 limit, from the database.
  globalThis.__modes = { assetsFull: true };
  await page.click('[data-apc-retry]');
  await waitErr('You have 600 pictures, the most you can keep');
  const e2 = await AP.txt(page, '[data-apc-err]');
  ok(e2.includes('Remove some in Uploads, then try again.') && e2.includes('Open Uploads'), `the 600 words and Open Uploads (${e2})`);
  ok(Object.keys(st.files).length === 0, 'no file is left behind');

  // The snapshot fails: the page is untouched, and the next try uses the file already kept.
  globalThis.__modes = { histFail: 1 };
  await page.click('[data-apc-use]');
  await waitErr('Earlier versions');
  ok(JSON.stringify(AP.pic(0)) === before && st.d.uploads.length === 1, 'no snapshot, no change; the picture is in Uploads');
  await page.click('[data-apc-use]');
  await AP.gone(page);
  await AP.saved(page);
  ok(st.d.uploads.length === 1 && AP.pic(0).own.asset === st.d.uploads[0].id, 'the second try uploads nothing again');

  // Offline: refused before anything starts.
  await page.context().setOffline(true);
  await page.waitForFunction(() => navigator.onLine === false);
  await page.click('[data-ap-module]:nth-child(2) [data-ap-change]');
  ok(!(await page.$('dialog[data-ap-dialog="change"]')) && (await AP.status(page)).includes('You’re offline. Try again when you are back online.'), 'offline: Change picture says so and does not open');
  await page.context().setOffline(false);
  await page.waitForFunction(() => navigator.onLine === true);

  // Cancel changes nothing and gives the focus back.
  const n = st.writes.length;
  await AP.change(page, 2, 'own');
  await page.click('[data-ap-dlg-cancel]');
  await AP.gone(page);
  ok(st.writes.length === n && (await page.evaluate(() => document.activeElement.matches('[data-ap-module]:nth-child(2) [data-ap-change]'))), 'Cancel: no write, the focus is on Change picture');
  AP.allowList(ok);
  return log.join('\n');
};

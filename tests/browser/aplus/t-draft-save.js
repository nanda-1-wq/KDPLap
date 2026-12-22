// v3 stage 3 Part 8: placing when something goes wrong. The snapshot fails: nothing is placed. Another tab saved first:
// 99d card 7. Offline: the button is off, Use these says why. Stop: the late answer is not used. Leaving and coming back
// keeps the answer. A failed save keeps the new words on the page with Retry.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  await AP.saved(page);
  const before = AP.pageJson();
  const names = () => st.writes.map((x) => `${x.method} ${x.name}${x.body.reason ? ' ' + x.body.reason : ''}`);

  // Stop, then the answer comes: not used.
  globalThis.__modes = { genSlow: 700 };
  st.writes.length = 0;
  await AP.draft(page, 'working');
  await page.click('[data-ap-draft-stop]');
  ok((await AP.status(page)) === 'Stopped. Nothing was changed. The call can still count in Settings.' && (await AP.txt(page, '[data-ap-draft-why]')) === await AP.status(page) && (await page.evaluate(() => document.activeElement.hasAttribute('data-ap-draft'))), `Stop says it, the focus is on the button (${await AP.status(page)})`);
  await page.waitForTimeout(900);
  ok(!(await page.$('[data-ap-draft-result]')) && !st.writes.length, 'the late answer is not used');

  // Leaving with an answer: it is there after coming back, with no second call.
  globalThis.__modes = {};
  await AP.draft(page);
  await page.fill('[data-ap-dw="headline"]', 'My headline');
  await page.click('[data-back]');
  await AP.title(page, 'Publish');
  await page.goBack();
  await AP.title(page, 'A+ Content');
  await AP.state(page, 'ready');
  await AP.drawn(page);
  ok((await page.$('[data-ap-dw="headline"]')) && (await page.inputValue('[data-ap-dw="headline"]')) === 'My headline', 'back on the page: the words are still there');
  AP.gens(ok, 2, 'Stop and one more press');

  // Offline: off with the reason; Use these places nothing.
  st.writes.length = 0;
  await page.context().setOffline(true);
  await page.waitForFunction(() => document.querySelector('[data-ap-draft]').getAttribute('aria-disabled') === 'true', null, { timeout: 3000 });
  ok((await AP.txt(page, '[data-ap-draft-why]')) === 'You’re offline. The button works again when you are back online.', 'offline: the button is off and says why');
  await page.click('[data-ap-draft]', { force: true });
  await page.click('[data-ap-draft-use]');
  ok((await AP.txt(page, '[data-ap-draft-err]')) === 'You’re offline. Try again when you are back online.', `Use these offline says why (${await AP.txt(page, '[data-ap-draft-err]')})`);
  await page.context().setOffline(false);
  await page.waitForFunction(() => document.querySelector('[data-ap-draft]').getAttribute('aria-disabled') !== 'true', null, { timeout: 3000 });
  ok(st.gen.length === 2 && !st.writes.length && (await page.inputValue('[data-ap-dw="headline"]')) === 'My headline', 'no call, no write; back online the button is on and the words are there');

  // The snapshot fails: nothing is placed.
  globalThis.__modes = { histFail: 1 };
  await page.click('[data-ap-draft-use]');
  await page.waitForSelector('[data-ap-draft-err]:not([hidden])', { timeout: 5000 });
  ok((await AP.txt(page, '[data-ap-draft-err]')) === 'We couldn’t keep a copy in Earlier versions, so nothing was changed. Check your connection, then try again.', `the snapshot failed: it says so (${await AP.txt(page, '[data-ap-draft-err]')})`);
  await page.waitForTimeout(900);
  ok(names().join() === 'POST book_aplus_history draft' && AP.pageJson() === before && (await AP.dbg(page)).page.modules[0].pics[0].alt === '', `nothing placed, nothing saved (${names()})`);

  // The save fails: the new words stay on the page, Not saved with Retry.
  st.writes.length = 0;
  globalThis.__modes = { saveFail: 1 };
  await page.click('[data-ap-draft-use]');
  await AP.saved(page, 'error');
  ok(AP.pageJson() === before && (await page.inputValue('[data-ap-module]:nth-child(1) [data-ap-alt]')) === st.reply.roles.promise.alt, 'the save failed: the words are on the page, with Retry');
  await page.click('[data-ap-save-retry]');
  await AP.saved(page);
  ok(AP.words(0).replace(/\s+/g, ' ').includes('My headline') && names().join() === 'POST book_aplus_history draft,PATCH book_aplus,PATCH book_aplus', `Retry saves them (${names()})`);

  // Another tab saved first: the choice of 99d card 7. Use the saved one.
  await page.click('[data-ap-draft-close]');
  await page.click('[data-ap-draft]');
  await AP.dialog(page, 'draft');   // 01 was typed in the card
  await page.click('[data-ap-dlg-go]');
  await page.waitForSelector('[data-ap-draft-result]', { timeout: 8000 });
  const other = JSON.parse(AP.pageJson());
  other[0].pics[0].alt = 'From the other tab';
  Object.assign(st.d.row, { modules: other, rev: st.d.row.rev + 1 });
  st.writes.length = 0;
  await page.click('[data-ap-draft-use]');
  await AP.dialog(page, 'conflict');
  await page.click('[data-ap-use-saved]');
  await AP.gone(page);
  await AP.drawn(page);
  ok(names().join() === 'POST book_aplus_history draft,PATCH book_aplus,POST book_aplus_history conflict' && (await page.inputValue('[data-ap-module]:nth-child(1) [data-ap-alt]')) === 'From the other tab', `two tabs: the other page is open, the drafted one is in Earlier versions (${names()})`);
  ok(!(await page.$('[data-ap-draft-done]')) && JSON.stringify(st.d.row.modules) === JSON.stringify(other), 'the "New words" card is gone, and the saved page is the other tab’s');
  AP.gens(ok, 3, 'the whole file');
  AP.allowList(ok);
  return log.join('\n');
};

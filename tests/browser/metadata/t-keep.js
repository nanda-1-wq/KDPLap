// v3 stage 1 Part 7: Save failed and Offline (design 97b): the banners, Retry, and the copy kept on this computer while
// nothing can be saved. What happens to that copy on the next open is in t-keep-copy.js.
const test = async page => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { log, ok } = MD.log();
  await setup(page);
  const st = globalThis.__store, modes = globalThis.__modes;
  const FAIL = '[data-save-failed]', OFF = '[data-offline]';
  const line = () => MD.txt(page, '[data-saved-line]');
  const patches = () => st.writes.filter((w) => w.update).map((w) => w.update);

  /* ── A. Save failed ── */
  await MD.with(page, { ...MD.FULL });
  ok(!(await page.$(FAIL)) && !(await page.$(OFF)) && await MD.kept(page) === null, 'nothing to say, nothing kept');
  modes.patchFail = 99;
  await page.fill('#meta-edition', 'Second');
  ok(await MD.until(page, FAIL), 'a failed save: the red banner');
  const f = await MD.txt(page, FAIL).catch(() => '');
  ok(f === 'Not saved Your last change is kept on this computer. Try again, or keep working and NicheInk retries. Retry', `the 97b words (${f})`);
  ok(await page.$eval(FAIL, (e) => e.dataset.level === 'red' && e.getAttribute('role') === 'alert' && !!e.querySelector('svg')), 'red, with an icon, read out');
  const k = await MD.kept(page);
  ok(k && k.fields.edition === 'Second' && k.bookId === MB, `kept on this computer (${JSON.stringify(k && k.fields)})`);
  ok(/Couldn't save\./.test(await line()) && await page.$('[data-saved-line] [data-retry-save]') !== null, 'the sidebar line has Retry too');
  await page.click(`${FAIL} [data-top-retry]`);
  await page.waitForTimeout(400);
  ok(await page.$(FAIL) !== null && await MD.focused(page) === 'data-top-retry', 'Retry that fails: still there, the focus stays on Retry');
  await page.fill('#meta-kw-1', 'night study plan');
  await page.waitForTimeout(1100);
  ok((await MD.kept(page)).fields.keywords[1] === 'night study plan', 'a later change is kept with it');
  modes.patchFail = 0;
  await page.fill('#meta-edition', 'Third');
  await MD.calm(page);
  ok(st.meta.edition === 'Third' && st.meta.keywords[1] === 'night study plan', 'keep working: the next change sends everything');
  ok(!(await page.$(FAIL)) && await MD.kept(page) === null, 'saved: the banner and the kept copy are gone');

  /* Names go alone, and a failed name save keeps both. */
  modes.patchFail = 1;
  await page.fill('#meta-first', 'A.');
  await MD.until(page, FAIL);
  const kn = await MD.kept(page);
  ok(kn && kn.fields.author_first === 'A.' && kn.fields.author_last === 'Haroun', 'a failed name save keeps the names');
  st.writes = [];
  await page.click(`${FAIL} [data-top-retry]`);
  await MD.calm(page);
  ok(st.meta.author_first === 'A.' && patches().every((p) => !(('author_first' in p || 'author_last' in p) && Object.keys(p).some((x) => !/^author_/.test(x)))), 'Retry sends the names in their own call');

  /* ── B. Offline ── */
  await page.context().setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  ok(await MD.until(page, OFF), 'offline: the banner');
  const o = await MD.txt(page, OFF).catch(() => '');
  ok(o === 'You are offline Changes save when you are back online. Draft from Positioning, Suggest and Search ideas are off until then.', `the 97b words (${o})`);
  ok(await page.$eval(OFF, (e) => !e.dataset.level && !!e.querySelector('svg') && e.getAttribute('role') === 'status'), 'neutral, with the wifi icon, read out quietly');
  const calls = st.calls.length;
  await page.fill('#meta-edition', 'Offline edition');
  await page.waitForTimeout(1200);
  ok(st.calls.length === calls, 'nothing is sent');
  ok((await MD.kept(page) || { fields: {} }).fields.edition === 'Offline edition', 'the change is kept on this computer');
  ok(!(await page.$(FAIL)) && /Offline · kept on this computer/.test(await line()) && !(await page.$('[data-retry-save]')), `the sidebar says so, no Retry (${await line()})`);
  await page.context().setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  ok(await MD.until(page, OFF, true), 'back online: the banner goes');
  await MD.calm(page);
  ok(st.meta.edition === 'Offline edition' && await MD.kept(page) === null && /Saved just now/.test(await line()), 'and the change is sent on its own');

  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

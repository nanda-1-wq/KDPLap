// v3 stage 1 Part 7: the copy kept on this computer on the next open, the "which one" question, a name locked in
// another tab, storage that fails, and the Saved line of 10 (book_metadata.updated_at). Save failed and Offline are
// in t-keep.js.
const test = async page => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { log, ok } = MD.log();
  await setup(page);
  const st = globalThis.__store, modes = globalThis.__modes;
  const FAIL = '[data-save-failed]', ASK = '[data-kept-ask]';
  const line = () => MD.txt(page, '[data-saved-line]');
  const seed = (c) => page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [MD.KEEP, { v: 1, bookId: MB, from: {}, base: null, ...c }]);
  const at = (min) => new Date(Date.now() - min * 60e3).toISOString();
  const patches = () => st.writes.filter((w) => w.update).map((w) => w.update);

  /* ── A. The kept copy on the next open: the row is older, so it is sent again ── */
  await MD.with(page, { ...MD.FULL });
  st.meta.updated_at = at(60);
  await seed({ at: at(5), base: st.meta.updated_at, fields: { edition: 'From this computer', author_last: 'Haroun-Lee', keywords: ['kept phrase', '', '', '', '', '', ''] } });
  st.writes = [];
  await MD.open(page);
  await MD.ready(page);
  await MD.calm(page);
  ok(!(await page.$(ASK)) && await page.inputValue('#meta-edition') === 'From this computer' && await page.inputValue('#meta-kw-0') === 'kept phrase', 'an older row: the kept values are back, no question');
  ok(st.meta.edition === 'From this computer' && st.meta.author_last === 'Haroun-Lee' && await MD.kept(page) === null, 'sent again, then the copy is gone');
  ok(patches().length === 2 && patches().some((p) => Object.keys(p).join() === 'author_last'), 'the names in their own call');

  /* The same values are already saved: nothing to ask or send. */
  st.meta.updated_at = at(1);
  await seed({ at: at(30), fields: { edition: 'From this computer' } });
  st.writes = [];
  await MD.open(page);
  await MD.ready(page);
  ok(!(await page.$(ASK)) && patches().length === 0 && await MD.kept(page) === null, 'already saved: the copy is cleared quietly');

  /* ── B. The row is newer: which one? ── */
  st.meta.updated_at = at(1);
  const mine = '<p>My offline words.</p>', saved = st.meta.description;
  await seed({ at: at(30), base: at(90), fields: { description: mine, edition: 'Mine' } });
  st.writes = [];
  await MD.open(page);
  ok(await MD.until(page, ASK), 'a newer row: the question');
  const q = (await MD.txt(page, ASK).catch(() => '')).replace(/ /g, ' ');
  ok(/You have changes on this computer from [A-Z][a-z]{2} \d{1,2}, \d{1,2}:\d\d [AP]M that were not saved/.test(q) && /saved again after that/.test(q), `it says when (${q})`);
  ok(q.includes('Description') && q.includes('Edition') && /Keep mine Use the saved one$/.test(q), 'what is different, and the two buttons');
  ok(patches().length === 0 && st.meta.description === saved, 'nothing is sent before the answer');
  ok(await page.$eval(ASK, (e) => e.getAttribute('role') === 'alertdialog') && await MD.focused(page) === 'data-kept-mine', 'the focus is on it');
  // Keep mine: the saved description is kept as a version first (never overwrite writing).
  modes.verFail = 1;
  await page.click('[data-kept-mine]');
  ok(await MD.until(page, `${ASK} [role="alert"]`) && patches().length === 0, 'the other text could not be kept: nothing changes, it says so');
  await page.click('[data-kept-mine]');
  await MD.ready(page);
  await MD.calm(page);
  ok(st.meta.description === mine && st.meta.edition === 'Mine' && await MD.kept(page) === null, 'Keep mine: saved');
  ok(st.versions.at(-1).body === saved && await page.$('[data-kept]') !== null, 'the saved description is a version, "Put it back" offers it');

  // Use the saved one
  st.meta.updated_at = at(1);
  await seed({ at: at(30), base: at(90), fields: { description: '<p>Another text.</p>', edition: 'Other' } });
  st.writes = [];
  await MD.open(page);
  await MD.until(page, ASK);
  await page.click('[data-kept-saved]');
  await MD.ready(page);
  ok(await page.inputValue('#meta-edition') === 'Mine' && patches().length === 0 && await MD.kept(page) === null, 'Use the saved one: the saved values stay, the copy is gone');
  ok(st.versions.at(-1).body === '<p>Another text.</p>' && /Your earlier text is kept/.test(await MD.txt(page, '[data-kept-slot]')), 'my description is still there as a version');

  // The same question when the connection comes back on an open page and another tab saved meanwhile.
  await page.context().setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await page.fill('#meta-edition', 'Typed offline');
  await page.waitForTimeout(1000);
  Object.assign(st.meta, { edition: 'From another tab', updated_at: new Date(Date.now() + 2000).toISOString() });
  await page.context().setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  ok(await MD.until(page, ASK) && st.meta.edition === 'From another tab', 'back online with a newer row: it asks, nothing is overwritten');
  await page.click('[data-kept-mine]');
  await MD.ready(page);
  await MD.calm(page);
  ok(st.meta.edition === 'Typed offline', 'Keep mine sends it');

  /* ── C. The names locked in another tab ── */
  st.meta.locked_at = new Date().toISOString();
  await page.fill('#meta-last', 'Changed');
  await page.fill('#meta-edition', 'Still saves');
  await MD.calm(page);
  await page.waitForTimeout(300);
  ok(st.meta.edition === 'Still saves' && st.meta.author_last === 'Haroun-Lee', 'locked in another tab: the name is refused, the other field saves');
  ok(await page.inputValue('#meta-last') === 'Haroun-Lee' && await page.$('[data-done-box]') !== null, 'the saved name is back and 10 shows its lock');
  ok(/so your change was not saved/.test(await MD.txt(page, '[data-names-refused]').catch(() => '')) && !(await page.$(FAIL)), 'and it says so');
  st.meta.locked_at = null;

  /* ── D. Storage that can't keep it: the banner does not claim it ── */
  await MD.open(page);
  await MD.ready(page);
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('QuotaExceededError'); }; });
  modes.patchFail = 1;
  await page.fill('#meta-edition', 'Not kept');
  await MD.until(page, FAIL);
  const nk = await MD.txt(page, FAIL).catch(() => '');
  ok(/^Not saved/.test(nk) && !/is kept on this computer/.test(nk) && /Keep this page open/.test(nk), `it does not say it was kept (${nk})`);
  await page.click(`${FAIL} [data-top-retry]`);
  await MD.calm(page);

  /* A damaged copy does not stop the step, and hostile words are never markup. */
  await page.evaluate(() => { delete Storage.prototype.setItem; });
  await MD.open(page);
  await MD.ready(page);
  await page.evaluate((key) => localStorage.setItem(key, '{broken'), MD.KEEP);
  await MD.open(page);
  ok(await MD.until(page, '[data-meta-state="ready"]'), 'a damaged copy: the step opens');
  st.meta.updated_at = at(60);
  await seed({ at: at(5), fields: { description: '<p>Hi<img src=x onerror="window.__xss=1"></p><script>window.__xss=1</' + 'script>', locked_at: 'x' } });
  await MD.open(page);
  await MD.ready(page);
  await MD.calm(page);
  ok(!(await page.evaluate(() => window.__xss)) && await MD.html(page) === '<p>Hi</p>' && st.meta.locked_at === null, 'a kept text is cleaned as any other');

  /* ── E. The Saved line of 10 (STOP 5 point 14) ── */
  st.book.updated_at = new Date().toISOString();
  st.meta.updated_at = at(180);
  await MD.open(page);
  await MD.ready(page);
  ok((await line()) === 'Saved 3 hours ago', `10 shows the time of its own row (${await line()})`);
  await page.click('[data-step="9"]');
  await page.waitForTimeout(400);
  ok((await line()) === 'Saved just now', 'another step keeps the time of the book');
  await page.click('[data-step="10"]');
  await MD.ready(page);
  ok((await line()) === 'Saved 3 hours ago', 'and back');
  await page.fill('#meta-edition', 'Fresh');
  await MD.calm(page);
  ok((await line()) === 'Saved just now', 'a save moves it');
  st.meta.updated_at = at(180);
  await MD.open(page);
  await MD.ready(page);
  await page.click('[data-series-add]');
  await page.fill('#meta-series_name', 'Small Habits');
  await MD.calm(page);
  await page.waitForTimeout(100);
  ok(st.book.series_name === 'Small Habits' && (await line()) === 'Saved just now', 'a series saved from 10 counts too');

  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

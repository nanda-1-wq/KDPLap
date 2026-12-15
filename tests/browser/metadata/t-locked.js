// v3 stage 1 Part 7: the lock of 10 seen from 04 Title, 01 Brief and Pen Names: "Locked in 10 Metadata" with a link,
// a refused save (P0001 metadata_locked) puts the saved value back, the other fields still save.
const test = async page => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { log, ok } = MD.log();
  await setup(page);
  const st = globalThis.__store;
  const NOTE = '[data-locked-10]';
  const href = (s) => `book.html?id=${MB}&step=${s}`;
  const link = (sel) => page.$eval(`${sel} a`, (a) => a.getAttribute('href').replace(/&amp;/g, '&')).catch(() => '');
  const gray = (sel) => page.$eval(sel, (e) => {
    const p = document.createElement('i');
    p.style.background = 'var(--surface-2)';
    document.body.append(p);
    const want = getComputedStyle(p).backgroundColor;
    p.remove();
    return getComputedStyle(e).backgroundColor === want;
  }).catch(() => false);
  const lockNow =() => { st.meta.locked_at = new Date().toISOString(); };
  const TITLE = 'Micro Study Habits for Busy Adult Learners', SUB = 'Ten-minute routines that fit a full workday';
  const books = () => st.writes.filter((w) => w.table === 'books' && !('current_step' in w.body)).map((w) => w.body);

  await MD.with(page, { ...MD.FULL });

  /* ── A. 04 Title ── */
  await MD.open(page, 4, 'Title');
  await page.waitForSelector('#ttlTitle');
  ok(!(await page.$(NOTE)) && /Not locked\. You can change the title until 10 Metadata\./.test(await MD.txt(page, '[data-your]')), '04, not locked: as before');

  // Locked in another tab while 04 is open: the save is refused.
  lockNow();
  await page.fill('#ttlTitle', 'A Title Nobody Locked');
  await page.click('[data-use]');
  ok(await MD.until(page, `[data-your] ${NOTE}`), '04: the refused save shows the lock');
  ok(await page.inputValue('#ttlTitle') === TITLE && await page.inputValue('#ttlSubtitle') === SUB && st.book.title === TITLE, 'the saved title is back');
  ok(/locked in 10 Metadata, so your change was not saved/.test(await MD.txt(page, '[data-use-status]')) && await page.$('[data-use-status] [role="alert"]') !== null, `and it says so (${await MD.txt(page, '[data-use-status]')})`);

  // Opened while locked.
  await MD.open(page, 4, 'Title');
  await page.waitForSelector('#ttlTitle');
  ok(/^Locked in 10 Metadata/.test(await MD.txt(page, `[data-your] ${NOTE}`).catch(() => '')) && await page.$(`[data-your] ${NOTE} svg`) !== null, '04: "Locked in 10 Metadata" with its icon');
  ok((await link(`[data-your] ${NOTE}`)).endsWith(`?id=${MB}&step=10`), `the link opens 10 of this book (${await link(NOTE)})`);
  ok(await page.$eval('#ttlTitle', (e) => e.readOnly) && await page.$eval('#ttlSubtitle', (e) => e.readOnly) && !/Not locked/.test(await MD.txt(page, '[data-your]')), 'the two fields are read-only');
  ok(await gray('#ttlTitle') && await gray('#ttlSubtitle'), 'and gray, as a locked field on 10');
  ok(await page.$$eval('[data-use-opt]', (a) => a.every((b) => b.disabled)), 'an option can not be put in');

  // The same title again (04's own Needs review): the trigger lets it pass.
  st.book.title_needs_review = true;
  await MD.open(page, 4, 'Title');
  await page.waitForSelector('#ttlTitle');
  ok(await page.$eval('[data-use]', (b) => !b.disabled), '04 needs review: Use this title works on the same title');
  await page.click('[data-use]');
  ok(await page.waitForFunction(() => /Title saved/.test(document.querySelector('[data-use-status]').innerText), null, { timeout: 4000 }).then(() => true, () => false) && st.book.title_needs_review === false && st.meta.locked_at, 'and saves, 10 stays locked');

  /* ── B. 01 Brief ── */
  st.meta.locked_at = null;
  await MD.open(page, 1, 'Brief');
  await page.waitForSelector('#bf-pen:not([disabled])');
  ok(!(await page.$(`[data-pen-field] ${NOTE}`)) && await page.$('[data-add-pen-here]') !== null, '01, not locked: as before');
  lockNow();
  st.writes = [];
  const more = await page.$('details.brief-more');
  if (more) await more.evaluate((d) => { d.open = true; });
  await page.fill('#bf-series_name', 'Small Habits').catch(() => {});
  await page.selectOption('#bf-pen', PB);
  ok(await MD.until(page, `[data-pen-field] ${NOTE}`), '01: the refused pen name shows the lock');
  await page.waitForTimeout(400);
  ok(await page.$eval('#bf-pen', (e) => e.value) === PA && st.book.pen === 'Adnan Haroun', 'the saved pen name is back');
  ok(/so your change was not saved/.test(await MD.txt(page, '[data-pen-field] [role="alert"]').catch(() => '')), 'and it says so');
  ok(st.book.series_name === 'Small Habits', `the series in the same save still saves (${JSON.stringify(books())})`);
  ok(!/Couldn't save/.test(await MD.txt(page, '[data-saved-line]')), 'no "Couldn’t save" with a Retry that can never work');

  await MD.open(page, 1, 'Brief');
  ok(await MD.until(page, `[data-pen-field] ${NOTE}`) && /^Locked in 10 Metadata/.test(await MD.txt(page, `[data-pen-field] ${NOTE}`)), '01: "Locked in 10 Metadata"');
  ok((await link(`[data-pen-field] ${NOTE}`)).endsWith(`?id=${MB}&step=10`), 'with the link to 10');
  ok(await page.$eval('#bf-pen', (e) => e.disabled && e.value) === PA && !(await page.$('[data-add-pen-here]')), 'the pen name can not be changed or added there');
  ok(await page.$eval('#bf-pen', (e) => (e.getAttribute('aria-describedby') || '').split(' ').some((id) => /Locked in 10 Metadata/.test((document.getElementById(id) || {}).innerText || ''))), 'the field is described by the note');

  /* ── C. Pen name page ── */
  const openPen = async () => {
    await page.goto(`${MD.base}/app/pen-name.html?id=${PA}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#f-name', { timeout: 8000 });
  };
  st.meta.locked_at = null;
  await openPen();
  ok(!(await page.$(NOTE)) && await page.$eval('#f-name', (e) => !e.readOnly), 'Pen name, not locked: as before');
  lockNow();
  st.penPatches = [];
  await page.fill('#f-niche', 'Study habits');
  await page.fill('#f-name', 'Another Name');
  ok(await MD.until(page, `${NOTE}`), 'Pen name: the refused rename shows the lock');
  await page.waitForTimeout(300);
  ok(await page.inputValue('#f-name') === 'Adnan Haroun' && st.book.pen === 'Adnan Haroun' && (await MD.txt(page, '[data-name]').catch(() => 'Adnan Haroun')) === 'Adnan Haroun', 'the saved name is back');
  ok(/so your change was not saved/.test(await MD.txt(page, '[data-name-refused]').catch(() => '')), 'and it says so');
  ok(st.penMore.niche === 'Study habits', `the niche of the same save still saves (${JSON.stringify(st.penPatches)})`);

  st.moreLocked = 2;
  await openPen();
  const n = await MD.txt(page, NOTE).catch(() => '');
  ok(n === `Locked in 10 Metadata of “${TITLE}” and 2 more. Unlock it there to rename. Open 10 Metadata`, `the first book and "N more" (${n})`);
  ok((await link(NOTE)).endsWith(href(10)), `the link opens 10 of that book (${await link(NOTE)})`);
  ok(await page.$eval('#f-name', (e) => e.readOnly), 'the name is read-only');
  ok(await gray('#f-name'), 'and gray, as a locked field on 10');
  st.moreLocked = 0;
  await openPen();
  ok((await MD.txt(page, NOTE)) === `Locked in 10 Metadata of “${TITLE}”. Unlock it there to rename. Open 10 Metadata`, 'one book: no "more"');

  // The Rename dialog of the list and of this page.
  st.moreLocked = 2;
  await page.goto(`${MD.base}/app/pen-names.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-menu-for], [aria-haspopup="menu"]', { timeout: 8000 });
  await page.click(`[aria-label="More actions for Adnan Haroun"]`);
  await page.click('[role="menu"]:not([hidden]) [role="menuitem"]:has-text("Rename")');
  await page.fill('#pnRnInput', 'List Rename');
  await page.click('dialog[open] [data-save]');
  ok(await MD.until(page, 'dialog[open] [data-error]:not([hidden])'), 'Rename on the list: refused');
  const e = await MD.txt(page, 'dialog[open] [data-error]').catch(() => '');
  ok(e.includes(`This pen name is locked in 10 Metadata of "${TITLE}" and 2 more. Unlock it there first.`) && !/connection/.test(e), `the words of the lock, not "check your connection" (${e})`);
  ok((await link('dialog[open] [data-error]')).endsWith(href(10)) && st.book.pen === 'Adnan Haroun', 'with the link to 10');

  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

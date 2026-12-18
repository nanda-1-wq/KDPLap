// v3 stage 3 Part 5: Earlier versions (99d card 7): the last 10, newest first, with their reason; Restore keeps the
// page as it is first ('restore'), then saves the old one; a snapshot that does not open, and offline, change
// nothing. Marks (plan, Decided at STOP 2, item 4): book_aplus.marks are read with the page and saved cleaned (the
// ones that match nothing any more left out), and only once the book's facts are in.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  await AP.saved(page);
  const rows = () => page.$$eval('[data-ap-version] span', (a) => a.map((e) => e.textContent));
  const r1 = await rows();
  ok(r1.length === 1 && /^Today \d{1,2}:\d\d [AP]M · first visit$/.test(r1[0]), `the first visit is kept (${r1})`);
  const card = await page.$eval('[data-ap-versions]', (e) => e.innerText.replace(/\s+/g, ' ').trim());
  ok(/^EARLIER VERSIONS .* Restore The last 10 are kept\. Restore keeps the page you have now as a new version first\.$/.test(card), `the card's words (${card})`);

  // A Remove: its snapshot is the newest row.
  await page.click('[data-ap-module]:nth-child(5) [data-ap-remove]');
  await AP.dialog(page, 'remove');
  await page.click('[data-ap-dlg-go]');
  await AP.gone(page);
  await AP.saved(page);
  const r2 = await rows();
  ok(r2.length === 2 && / · before a Remove$/.test(r2[0]) && / · first visit$/.test(r2[1]), `newest first (${r2})`);

  // An older one shows its date. A snapshot that does not open changes nothing.
  st.d.history[0].created_at = new Date(Date.now() - 3 * 86400e3).toISOString();
  await AP.open(page);
  const r3 = await rows();
  ok(/^[A-Z][a-z]{2} \d{1,2} · first visit$/.test(r3[1]), `an older day shows its date (${r3[1]})`);
  globalThis.__modes = { snapFail: true };
  st.writes.length = 0;
  await page.click('[data-ap-version]:first-child [data-ap-restore]');
  await page.waitForSelector('[data-ap-v-msg]:not([hidden])', { timeout: 5000 });
  ok((await AP.txt(page, '[data-ap-v-msg]')) === 'We couldn’t open that version. Check your connection, then try again.' && !st.writes.length, 'a snapshot that does not open: nothing written');
  globalThis.__modes = {};

  // Restore: the page as it is kept first ('restore'), then the old page saved.
  st.writes.length = 0;
  await page.click('[data-ap-version]:first-child [data-ap-restore]');
  await AP.saved(page, 'saving').catch(() => {});
  await AP.saved(page);
  const w = st.writes.map((x) => `${x.method} ${x.name}${x.body.reason ? ' ' + x.body.reason : ''}`);
  ok(w.join() === 'POST book_aplus_history restore,PATCH book_aplus' && st.writes[0].body.modules.length === 4, `the page kept first, then the old one saved (${w})`);
  ok(AP.roles().join() === 'promise,method,benefits,inside,change', `the 5 modules are back (${AP.roles()})`);
  const f = await page.evaluate(() => ({ focus: document.activeElement.matches('[data-step-title]'), say: document.querySelector('[data-step-status]').textContent }));
  ok(f.focus && /^Restored the version of Today \d{1,2}:\d\d [AP]M · before a Remove\. The page you had is in Earlier versions\.$/.test(f.say), `the focus on the title; the status line says it (${f.say})`);
  await AP.drawn(page);
  ok((await page.$$('[data-ap-pic] canvas')).length === 5 && / · before a Restore$/.test((await rows())[0]), 'the pictures drawn again; the newest row is the restore');

  // Offline: Restore says so and changes nothing.
  await page.context().setOffline(true);
  st.writes.length = 0;
  await page.click('[data-ap-version]:nth-child(2) [data-ap-restore]');
  await page.waitForSelector('[data-ap-v-msg]:not([hidden])', { timeout: 5000 });
  ok((await AP.txt(page, '[data-ap-v-msg]')) === 'You’re offline. Try again when you are back online.' && !st.writes.length, 'Restore offline: nothing changed');
  await page.context().setOffline(false);
  await page.waitForTimeout(300);

  // Marks: one that matches a text of the page, one whose text is gone, one of a module that is gone.
  st.d.row.modules[0].text = { heading: 'Only $9.99 today', body: '' };
  const real = await page.evaluate((mods) => {
    const f = window.kdpAplusRules.check(window.kdpAplus.model.readPage(mods), { book: { title: 'Micro Study Habits for Busy Adult Learners', pen: 'Sam Rivers' }, competitors: [] }).find((x) => x.rule === 'price');
    return f && { rule: f.rule, module: f.module, hash: f.hash };
  }, st.d.row.modules);
  ok(!!(real && real.hash), `the price finding can be marked (${JSON.stringify(real)})`);
  const flip = (h) => h.slice(0, -1) + (h.at(-1) === '0' ? '1' : '0');
  st.d.row.marks = [real, { rule: 'price', module: real.module, hash: flip(real.hash) }, { rule: 'price', module: '0000aaaa-0000-4000-8000-000000000000', hash: real.hash }];
  st.writes.length = 0;
  let readAt = 0;
  st.hook = async (name) => { if (name === 'aplus_json') readAt = st.writes.length; };
  globalThis.__modes = { slow: 600 };
  await AP.open(page);
  globalThis.__modes = {};
  ok(readAt === 0 && (await AP.dbg(page)).page.marks.length === 3, 'nothing is saved before the read; the 3 marks are read');
  await page.waitForTimeout(900);
  ok(!st.writes.length && st.d.row.marks.length === 3, 'opening writes nothing: the marks stay as they are');
  await page.fill('[data-ap-module]:nth-child(2) [data-ap-alt]', 'The method in three steps');
  await AP.saved(page);
  const sent = AP.writes('book_aplus', 'PATCH').at(-1).body.marks;
  ok(JSON.stringify(sent) === JSON.stringify([real]), `the save sends the cleaned marks: the one that still matches (${JSON.stringify(sent)})`);

  AP.allowList(ok);
  return log.join('\n');
};

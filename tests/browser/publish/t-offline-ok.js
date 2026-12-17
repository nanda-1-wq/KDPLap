// v3 stage 2 Part 5b: Offline (98c): the box over the kit while the browser is offline, gone when it is back; Copy still
// works; Finish book is off; Run again and Retry wait for the connection, then read. Mark as OK (98): the web link note
// writes the qc_dismissed row 07 reads, and goes; a failed or offline press says so under the row. 200% at 1287 x 728:
// the text at 200% and the zoom at 200% (643 x 364), rail and panel: no sideways scroll, nothing cut, the header does
// not overlap, rows read label → value → action.
const test = async page => {
  const { log, ok } = PU.log();
  const st = globalThis.__store, d = st.d;
  const modes = (m) => { globalThis.__modes = m || {}; };
  const say = () => page.$eval('[data-step-status]', (e) => e.textContent).catch(() => null);
  const open = async (state = 'ready') => { await PU.open(page); await PU.state(page, state); };
  const keep = JSON.stringify(d);
  const reset = () => { const x = JSON.parse(keep); for (const k of Object.keys(x)) d[k] = x[k]; };
  const net = async (on) => { await page.context().setOffline(!on); await page.waitForTimeout(150); };
  const box = () => page.evaluate(() => {
    const b = document.querySelector('[data-pub-offline]');
    if (!b) return null;
    const c = getComputedStyle(b);
    return { title: b.querySelector('.pub-ban-title').textContent, text: b.querySelector('.pub-ban-text').textContent, first: b === document.querySelector('.pub-main').firstElementChild,
      bg: c.backgroundColor, line: c.borderTopColor, icon: !!b.querySelector('svg'), live: b.hasAttribute('aria-live') || !!b.getAttribute('role') };
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  /* ── A. Offline: the box of 98c, Finish off, the kit stays ── */
  d.meta.keywords = d.meta.keywords.slice(0, 5);   // a note, so the banner has Run again
  await open();
  ok(!(await box()), 'online: no offline box');
  await net(false);
  let b = await box();
  ok(b && b.title === 'You’re offline' && b.text === 'The kit below is what was loaded. Copy still works. Download and Finish wait until you are back online.' && b.first && b.icon && !b.live
    && b.bg === 'rgb(253, 243, 220)' && b.line === 'rgb(138, 90, 0)', `offline: the box of 98c, first, amber, not a live region (${JSON.stringify(b)})`);
  ok(await say() === 'You’re offline. The kit below is what was loaded. Copy still works. Download and Finish wait until you are back online.', `the status line says it once (${await say()})`);
  ok((await page.$$('.pub-main [data-row]')).length === 37 && !!(await page.$('[data-pub-banner]')), 'the kit and its banner stay');
  let h = await PU.head(page);
  ok(h.finish && h.off && h.text === 'Finish book', `offline: Finish book is off (${JSON.stringify(h)})`);

  /* ── B. Copy still works offline ── */
  await page.evaluate(() => {
    window.__clip = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__clip.push(t); }, write: async () => {} }, configurable: true });
  });
  await page.click('.pub-main [data-row="title"] .pub-act button');
  await page.waitForTimeout(150);
  ok((await page.evaluate(() => window.__clip)).join() === d.book.title && await page.$eval('.pub-main [data-row="title"] [data-copy-word]', (e) => e.textContent) === 'Copied', 'offline: Copy writes the title and reads "Copied"');

  /* ── C. Run again waits for the connection ── */
  st.calls.length = 0;
  await page.click('[data-pub-banner] [data-pub-run]');
  await page.waitForTimeout(300);
  ok(!st.calls.includes('POST metadata_json') && await page.$eval('[data-pub]', (e) => e.dataset.pubState) === 'ready' && await say() === 'You’re offline. 11 reads again when you are back online.',
    `offline: Run again reads nothing and says it waits (${await say()})`);
  ok(await page.evaluate(() => document.activeElement && document.activeElement.matches('[data-pub-run]')), 'the focus stays on Run again');
  d.meta.keywords.push('k six', 'k seven');
  await net(true);
  await PU.state(page);
  await page.waitForFunction(() => /Ready to upload$/.test((document.querySelector('[data-pub-banner] .pub-ban-title') || {}).textContent || ''), null, { timeout: 5000 });
  ok(st.calls.includes('POST metadata_json') && !(await box()), 'back online: it reads, the box is gone, the keyword note too');
  ok(await PU.at(page) === 'title', `the read took Run again away: the focus is on the title (${await PU.at(page)})`);
  h = await PU.head(page);
  ok(!h.off, `back online: Finish book is on again (${JSON.stringify(h)})`);
  // Offline and back with nothing waiting: the box comes and goes, nothing is read.
  await net(false);
  st.calls.length = 0;
  await net(true);
  ok(!(await box()) && !st.calls.includes('POST metadata_json') && await say() === 'You’re back online.' && !(await PU.head(page)).off, 'back online with nothing waiting: the box goes, no read, "You’re back online."');
  reset();

  /* ── D. Retry waits too ── */
  modes({ fail: 'qc_json' });
  await open('error');
  await net(false);
  modes();
  st.calls.length = 0;
  await page.click('[data-pub-retry]');
  await page.waitForTimeout(300);
  ok(!st.calls.length && !!(await page.$('[data-pub-state="error"]')) && await say() === 'You’re offline. 11 reads again when you are back online.', 'offline: Retry reads nothing and says it waits');
  await net(true);
  await PU.state(page);
  ok(st.calls.includes('POST qc_json'), 'back online: Retry reads, and 11 is drawn');

  /* ── E. Mark as OK (98) ── */
  const web = d.qc.data.chapters[1].sections[0];
  web.version.content = 'Read more at https://example.com today.';
  await open();
  const okBtn = '.pub-main [data-row="manuscript"] [data-ok]';
  const btn = await page.$eval(okBtn, (e) => { const r = e.getBoundingClientRect(); return { text: e.textContent, tag: e.tagName, h: Math.round(r.height), w: Math.round(r.width), next: e.previousElementSibling && e.previousElementSibling.textContent }; });
  ok(btn.text === 'Mark as OK' && btn.tag === 'BUTTON' && btn.h >= 44 && btn.w >= 44 && btn.next === 'Open in 06', `Mark as OK beside Open in 06, a 44 px button (${JSON.stringify(btn)})`);
  // Offline: nothing is sent, it says so under the row.
  await net(false);
  st.writes.length = 0;
  await page.click(okBtn);
  await page.waitForTimeout(200);
  let msg = await page.$$eval('.pub-main [data-row="manuscript"] [data-pub-msg] .pub-note-text', (a) => a.map((e) => e.textContent));
  ok(!st.writes.length && msg.join() === 'You’re offline. Mark as OK works when you are back online.', `offline: nothing sent, the message under Manuscript (${msg})`);
  await net(true);
  // The write fails: the note stays, the message says so.
  modes({ okFail: true });
  await page.click(okBtn);
  await page.waitForTimeout(400);
  msg = await page.$$eval('.pub-main [data-row="manuscript"] [data-pub-msg] .pub-note-text', (a) => a.map((e) => e.textContent));
  ok(msg.join() === 'We couldn’t mark it as OK. Check your connection, then try again.' && !!(await page.$(okBtn)) && await say() === msg[0], `a failed write: the note stays, the message under the row (${msg})`);
  // The book has its 500 marks (0028): that is not a connection problem, and 11 has no Undo, so it names 07.
  modes({ okLimit: true });
  await page.click(okBtn);
  await page.waitForTimeout(400);
  msg = await page.$$eval('.pub-main [data-row="manuscript"] [data-pub-msg] .pub-note-text', (a) => a.map((e) => e.textContent));
  ok(msg.join() === 'This book has reached 500 marks as OK. Marks from earlier versions of your text count too. Undo a mark in 07, then try again.' && await say() === msg[0], `at the limit: the words of 07 (${msg})`);
  modes();
  st.writes.length = 0;
  await page.click(okBtn);
  await page.waitForFunction(() => !document.querySelector('.pub-main [data-row="manuscript"] .pub-note'), null, { timeout: 5000 });
  const w = st.writes.filter((x) => x.name === 'qc_dismissed');
  ok(w.length === 1 && w[0].method === 'POST' && w[0].body.book_id === PU.PBK && w[0].body.section_id === web.id && w[0].body.rule === 'web_link' && w[0].body.issue_key.startsWith(web.id)
    && /^2\.1 Section title 2\.1 · /.test(w[0].body.label), `one qc_dismissed row, as 07 writes it (${JSON.stringify(w.map((x) => x.body))})`);
  b = await page.$eval('[data-pub-banner] .pub-ban-title', (e) => e.textContent);
  ok(b === 'Ready to upload' && await say() === 'Marked as OK. The note is gone from 11 and 07.' && await page.evaluate(() => document.activeElement === document.querySelector('[data-step-title]')),
    `the note is gone, the banner is ready, said once, the focus on the title (${b})`);
  await open();
  ok(!(await page.$('.pub-main [data-row="manuscript"] .pub-note')) && d.qc.dismissed.length === 1, 'opened again: the note stays gone (07 reads the same row)');
  reset();

  /* ── F. 200% at 1287 × 728: the text at 200%, and the zoom at 200% (643 × 364) ── */
  const fits = () => page.evaluate(() => {
    const r = (e) => e.getBoundingClientRect(), vw = innerWidth;
    const cut = [...document.querySelectorAll('.pub [data-value], .pub .pub-key, .pub .pub-sub, .pub .pub-note-text, .pub .pub-ban-text, .pub .pub-ban-title, .pub .pub-chip, .pub-copy, .book-head-label, .book-head h1, [data-finish-book], [data-back]')]
      .filter((e) => e.scrollWidth > e.clientWidth + 1 || r(e).right > vw + 1).map((e) => String(e.className).split(' ')[0] || e.tagName);
    const meet = (a, c) => a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom;
    const ctr = document.querySelector('.book-head-center');
    const lap = [...ctr.children].some((x) => ['[data-back]', '[data-finish-book]'].some((s) => meet(r(x), r(document.querySelector(s)))));
    const order = [...document.querySelectorAll('.pub-main [data-row]')].filter((row) => row.querySelector('.pub-act button, .pub-act .pub-chip')).every((row) => {
      const k = r(row.querySelector('.pub-key')), v = r(row.querySelector('[data-value]')), a = r(row.querySelector('.pub-act > *'));
      // The label left of the value (98) or over it (a narrow card); the action right of the value or under its top.
      return (k.right <= v.left + 1 || k.bottom <= v.top + 1) && (a.left >= v.right - 1 || a.top >= v.top - 1);
    });
    return { sw: document.documentElement.scrollWidth, vw, cut, lap, order };
  });
  await page.setViewportSize({ width: 1287, height: 728 });
  d.meta.keywords = d.meta.keywords.slice(0, 6);
  web.version.content = 'Read more at https://example.com today.';
  await open();
  for (const [how, size] of [['text 200%', [1287, 728]], ['zoom 200%', [643, 364]]]) {
    await page.setViewportSize({ width: size[0], height: size[1] });
    for (const shape of ['rail', 'panel']) {
      await PU.shape(page, shape);
      if (how === 'text 200%') await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await page.waitForTimeout(100);
      const z = await fits();
      ok(z.sw === z.vw && !z.cut.length && !z.lap && z.order, `${how}, ${shape}: no sideways scroll, nothing cut, the header does not overlap, label → value → action (${JSON.stringify(z)})`);
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel'));
  reset();

  ok(PU.mockErrors().length === 0, `no mock errors (${PU.mockErrors().join(' | ')})`);
  return log.join('\n');
};

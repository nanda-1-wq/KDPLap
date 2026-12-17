// v3 stage 2 Part 4 (designs 98, 98b, 98c): the shell opens step 11. It opens from 10's Next, from the rail and from
// its URL; "n of 2 done" and the check on 11 (completed and 10 locked); "Finish book" in Next's place, on and off;
// the one read (kdp.getPublish), the page frame, loading, could not load, not found; the status line; no sideways scroll.
const test = async page => {
  const { log, ok } = PU.log();
  const st = globalThis.__store, d = st.d;
  const modes = (m) => { globalThis.__modes = m || {}; };
  const say = () => page.$eval('[data-step-status]', (e) => e.textContent).catch(() => null);
  const readsOf = (list) => PU.READS.map((r) => list.filter((c) => c === r).length).join();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel')).catch(() => {});

  /* ── A. 10's Next opens 11 ── */
  await PU.open(page, 10, 'Metadata');
  await page.waitForSelector('[data-meta-state="ready"]', { timeout: 8000 });
  let h = await PU.head(page);
  ok(h.next && !h.finish && !h.exp && h.note === '', `10: Next, no "11 Publish comes next", no Finish book (${JSON.stringify(h)})`);
  ok(await page.$eval('[data-next]', (b) => !b.disabled && !b.hasAttribute('aria-disabled')), '10: Next is on');
  // An edit that still waits when Next is pressed is saved before 11 reads.
  modes({ patchSlow: 500 });
  await page.fill('[data-f="edition"]', 'Second edition');
  st.calls.length = 0;
  await page.click('[data-next]');
  await PU.title(page, 'Publish');
  await PU.state(page);
  modes();
  ok(/step=11$/.test(page.url()), 'the URL keeps step=11');
  ok(await page.evaluate(() => document.activeElement === document.querySelector('[data-step-title]')), 'the focus goes to the title');
  const saved = st.calls.indexOf('SAVED book_metadata'), read = st.calls.lastIndexOf('POST metadata_json');
  ok(saved >= 0 && read > saved, `the edit of 10 is saved, then 11 reads (${saved}, ${read})`);
  ok(await page.evaluate(() => kdpBookSteps[11]._debug().data.metadata.metadata.edition) === 'Second edition', '11 has the edit of 10');
  const step = st.writes.filter((w) => w.name === 'books');
  ok(step.length === 1 && JSON.stringify(step[0].body) === '{"current_step":11}', `the bookmark moves to 11 once (${JSON.stringify(step.map((w) => w.body))})`);
  ok(d.book.current_step === 11, 'Books opens the book on 11 next time');

  /* ── B. The header of 98 ── */
  ok((await PU.txt(page, '[data-step-label]')) === 'RELEASE · STEP 11 OF 11', `header: ${await PU.txt(page, '[data-step-label]')}`);
  ok(await page.title() === 'Publish · Micro Study Habits for Busy Adult Learners · NicheInk', `tab title (${await page.title()})`);
  h = await PU.head(page);
  ok(h.finish && !h.next && !h.exp && h.text === 'Finish book' && h.icon && !h.off && h.note === '', `"Finish book" in Next's place, on; no Export (${JSON.stringify(h)})`);
  ok(h.by === 'nextNote', 'the note describes Finish book');
  await page.mouse.move(700, 700);   // the pointer is where Next was: off the button, so no hover color
  await page.waitForTimeout(300);
  ok(await page.$eval('[data-finish-book]', (b) => { const r = b.getBoundingClientRect(), c = getComputedStyle(b); return Math.round(r.height) === 44 && c.backgroundColor === 'rgb(28, 28, 26)'; }), 'Finish book: 44 px, ink');
  // Part 7: a press asks first (98b). The dialogs are in t-finish.
  const w0 = st.writes.length, c0 = st.calls.length;
  await page.click('[data-finish-book]');
  await page.waitForTimeout(300);
  const asks = await PU.dlg(page);
  ok(/step=11/.test(page.url()) && st.writes.length === w0 && st.calls.length === c0 && asks && asks.h2 === 'Finish this book?', `a press asks "Finish this book?"; it writes nothing and calls nothing (${JSON.stringify(asks && asks.h2)})`);
  if (asks) await page.click('[data-fin-cancel]');

  /* ── C. One read, in the shape js/publish-rules.js takes ── */
  st.calls.length = 0; st.writes.length = 0;
  await PU.open(page);
  await PU.state(page);
  ok(readsOf(st.calls) === '2,1,1,1,2,1', `one read of each (the page itself also reads the book row, and the cover mark for the row of 09): ${readsOf(st.calls)}`);
  st.calls.length = 0;
  await page.evaluate((id) => kdp.getPublish(id), PU.PBK);
  ok(readsOf(st.calls) === '1,1,1,1,1,1' && st.calls.length === 6, `kdp.getPublish alone: six reads, nothing else (${st.calls})`);
  ok(st.writes.length === 0, 'opening 11 writes nothing: no metadata, format or cover row is made');
  const got = await page.evaluate(() => {
    const x = kdpBookSteps[11]._debug().data, P = kdpPublishRules;
    return { keys: Object.keys(x), arr: Array.isArray(x.marks), mark: x.marks.print_changed, lock: !!x.book.book_metadata.locked_at, status: x.book.status, pages: x.format.last_pdf.page_count, width: x.cover.last.print.width_in, qc: x.qc.data.chapters.length, items: Array.isArray(x.qcItems),
      rows: P.kitRows(x).map((c) => c.rows.length), title: P.kitRows(x)[0].rows[1].value, notes: P.notes(x), refuse: P.finishRefusal(x), zip: P.zipPlan(x).ready };
  });
  ok(got.keys.join() === 'book,metadata,format,cover,marks,qc,qcItems', `getPublish: ${got.keys}`);
  ok(!got.arr && got.mark === false, 'marks is the row of this book, not a list');
  ok(got.lock && got.status === 'in_progress' && got.pages === 48 && got.width === 12.358 && got.qc === 2 && got.items, `the values come through (${JSON.stringify({ ...got, notes: 0 })})`);
  ok(got.rows.join() === '24,12,1' && got.title === d.book.title && got.notes.length === 0 && got.refuse.length === 0 && got.zip, 'the rules read it: 24, 12 and 1 rows, no note, nothing to refuse, the zip is ready');
  // The 07 items are run now, from the text as it is. The stored run is never used.
  const link = d.qc.data.chapters[1].sections[1], plain = link.version.content;
  link.version.content = 'See https://example.com for more.';
  d.qc.last_run = { items: [], more: {} };
  await PU.open(page);
  await PU.state(page);
  const web = await page.evaluate(() => kdpPublishRules.notes(kdpBookSteps[11]._debug().data).map((n) => n.id));
  ok(web.length === 1 && web[0].startsWith(`web_link:${link.id}`), `a web link of today is found, though the stored run has none (${web})`);
  ok(!(await PU.head(page)).off, 'a note never turns Finish off');
  link.version.content = plain;
  d.qc.last_run = null;

  /* ── D. The page frame of 98: three kit cards, the side with Files and A+ Content, all empty ── */
  const heads = (sel) => page.$$eval(sel, (a) => a.map((s) => s.textContent.trim()));
  ok((await heads('.pub-main > section h2')).join('|') === 'Paperback details · KDP page 1|Paperback content · KDP page 2|Pricing · KDP page 3', `kit cards: ${await heads('.pub-main > section h2')}`);
  ok((await heads('.pub-side > section h2')).join('|') === 'Files|A+ Content', `side: ${await heads('.pub-side > section h2')}`);
  ok((await heads('.pub-main .pub-from')).join('|') === 'From 10 Metadata|From 08, 09 and 10', 'the two sources on the right of the titles');
  ok(!/goes live|ASIN|Published/i.test(await page.$eval('.book-main', (e) => e.innerText)), 'no ASIN, no "After it goes live" (owner, Dec 16)');
  ok(await page.$$eval('.pub section', (a) => a.length === 5 && a.every((s) => { const t = document.getElementById(s.getAttribute('aria-labelledby')); return t && s.contains(t); })), 'every card is named by its title');
  ok(await page.$eval('.pub-main > section h2', (e) => { const c = getComputedStyle(e); return c.textTransform === 'uppercase' && /Plex Mono/.test(c.fontFamily) && c.fontSize === '12px' && c.color === 'rgb(85, 85, 79)'; }), 'titles: the mono label');
  ok(await page.$eval('.pub-main > section', (s) => { const c = getComputedStyle(s); return c.borderRadius === '12px' && c.backgroundColor === 'rgb(255, 255, 255)' && c.paddingTop === '20px' && c.paddingLeft === '24px'; }), 'cards: white, 12 px radius, 20 and 24 px padding (98)');

  /* ── E. The rail and the panel ── */
  ok(await PU.shape(page, 'rail') === 76, '11 opens with the rail');
  const rail = await page.$$eval('.book-nav a[data-step]', (a) => a.map((x) => x.querySelector('.step-num').textContent));
  ok(rail.join() === '01,02,03,04,05,06,07,08,09,10,11', `rail: 01 to 11, all links (${rail})`);
  ok(!(await page.$('[data-future]')), 'no row that is not a link');
  let r = await PU.row(page, 11);
  ok(r.tag === 'A' && r.current === 'step' && r.label === '11 Publish' && r.title === '11 Publish' && !r.check && !r.done && r.w === 52 && r.h === 52, `rail 11: open, not done (${JSON.stringify(r)})`);
  ok((await PU.group(page)) === 'RELEASE1 of 2 done', `10 locked, the book in progress: ${await PU.group(page)}`);
  // The ready book: every section is Final, so 06 has its check. 07 was never run here, so it stays hollow:
  // Finish book does not need it (complete_book() in 0026 does not read 07).
  const r6 = await PU.row(page, 6), r7 = await PU.row(page, 7);
  ok(r6.done && r6.check && !r7.done && !r7.check, `rail: 06 done (all sections Final), 07 not run (${JSON.stringify({ r6: r6.label, r7: r7.label })})`);
  await PU.shape(page, 'panel');
  r = await PU.row(page, 11);
  ok(r.text === '11 Publish' && !r.label && r.h === 44, `panel 11: its words, no "Coming in v3" (${JSON.stringify(r)})`);
  ok(!/Coming in v3/.test(await page.$eval('.book-nav', (n) => n.textContent)), 'nothing in the sidebar is "Coming in v3"');
  ok(await page.$eval('.book-nav', (n) => n.scrollWidth <= n.clientWidth), 'the panel does not scroll sideways');
  await PU.shape(page, 'rail');
  await PU.open(page, 1, 'Brief');
  r = await PU.row(page, 11);
  ok(!r.current && !r.check && r.ring === 'solid', `rail 11 from 01: the hollow circle (${JSON.stringify(r)})`);
  ok(await page.$eval('[data-next]', (b) => !b.hidden) && !(await PU.head(page)).finish, '01: Next, no Finish book');
  await page.click('.book-nav [data-step="11"]');
  await PU.title(page, 'Publish');
  await PU.state(page);
  ok(/step=11$/.test(page.url()), 'the rail opens 11');
  await page.click('[data-back]');
  await PU.title(page, 'Metadata');
  h = await PU.head(page);
  ok(/step=10$/.test(page.url()) && h.next && !h.finish, 'Back opens 10, and Next is back');
  await page.waitForSelector('[data-meta-state="ready"]');

  /* ── F. The check on 11: the book is completed and 10 is locked, nothing else ── */
  const lock = d.meta.locked_at;
  const marks = async (status, locked) => {
    d.book.status = status; d.book.completed_at = status === 'completed' ? lock : null; d.meta.locked_at = locked ? lock : null;
    await PU.open(page, 1, 'Brief');
    return { r: await PU.row(page, 11), g: await PU.group(page) };
  };
  let m = await marks('completed', true);
  ok(m.r.check && m.r.done && m.r.label === '11 Publish, done' && m.g === 'RELEASE2 of 2 done', `completed and locked: the check, 2 of 2 done (${JSON.stringify(m)})`);
  m = await marks('completed', false);
  ok(!m.r.check && !m.r.done && m.g === 'RELEASE0 of 2 done', `completed in 06 while 10 is open: no check, 0 of 2 (${m.g})`);
  m = await marks('in_progress', true);
  ok(!m.r.check && m.g === 'RELEASE1 of 2 done', `10 locked, the book in progress: no check, 1 of 2 (${m.g})`);
  // Open on 11 and done: the check, as 07, 08 and 10. The button reads "Finished" and is off (98c).
  await marks('completed', true);
  await page.click('.book-nav [data-step="11"]');
  await PU.title(page, 'Publish');
  await PU.state(page);
  r = await PU.row(page, 11); h = await PU.head(page);
  ok(r.check && r.current === 'step' && r.ring === 'none', `11 open and done: the check, not the dot (${JSON.stringify(r)})`);
  ok(h.finish && h.off && h.text === 'Finished' && h.icon && h.note === '' && !h.next, `a finished book: "Finished", off (${JSON.stringify(h)})`);
  // The book was reopened and 10 unlocked in another tab: opening 11 reads the row again.
  await PU.open(page, 1, 'Brief');
  ok((await PU.row(page, 11)).check, 'the sidebar shows what the page read');
  d.book.status = 'in_progress'; d.book.completed_at = null; d.meta.locked_at = null;
  await page.click('.book-nav [data-step="11"]');
  await PU.title(page, 'Publish');
  await PU.state(page);
  ok(!(await PU.row(page, 11)).check && !(await PU.row(page, 10)).check && (await PU.group(page)) === 'RELEASE0 of 2 done', '11 reads the book again: both checks are gone');

  /* ── G. Finish book is off only for 11's own errors (98b); what complete_book() needs leaves it on, with no note ── */
  h = await PU.head(page);
  ok(h.finish && h.off && h.text === 'Finish book' && h.note === 'Not done yet: 1 error', `10 not finished: off, with the reason of 98b (${JSON.stringify(h)})`);
  d.meta.locked_at = lock;
  const refused = async (words, change, back) => {
    change();
    await PU.open(page);
    await PU.state(page);
    const x = await PU.head(page);
    ok(x.finish && x.off && x.text === 'Finish book' && x.note === words, `Finish book off: "${x.note}"`);
    back();
  };
  await refused('Not done yet: 1 error', () => { d.format.changed = true; }, () => { d.format.changed = false; });
  await refused('Not done yet: 2 errors', () => { d.format.last_pdf = null; d.marks.print_changed = true; }, () => { d.format.last_pdf = { id: 'e1', created_at: lock, page_count: 48 }; d.marks.print_changed = false; });
  await refused('Not done yet: 1 error', () => { d.cover.design.layers[1].text = 'Ten-minute routines that fit a full work day'; }, () => { d.cover.design.layers[1].text = d.book.subtitle; });
  // complete_book() reasons (finishRefusal): Finish book stays on with no note. A press lists them (98b, t-finish).
  const left = async (codes, change, back) => {
    change();
    await PU.open(page);
    await PU.state(page);
    const x = await PU.head(page), dbg = await page.evaluate(() => { const g = kdpBookSteps[11]._debug(); return { errors: g.errors, codes: g.refusal.map((r) => r.code) }; });
    ok(x.finish && !x.off && x.text === 'Finish book' && x.note === '' && dbg.errors === '' && dbg.codes.join() === codes,
      `Finish book on, no note; a press will list: ${dbg.codes} (${JSON.stringify(x)})`);
    back();
  };
  const s0 = d.qc.data.chapters[1].sections[0], s1 = d.qc.data.chapters[0].sections[0];
  await left('section_not_final', () => { s0.status = 'draft'; }, () => {});
  ok(!(await PU.row(page, 6)).done, 'section 2.1 in Draft: the 06 mark is gone too');
  await left('section_not_final,section_not_final', () => { s1.status = 'reviewed'; }, () => { s0.status = 'final'; s1.status = 'final'; });
  await left('outline_not_approved', () => { d.book.outline_approved_at = null; }, () => { d.book.outline_approved_at = lock; });
  // An error and a complete_book() reason together: off, and the note counts only the error.
  await refused('Not done yet: 1 error', () => { s0.status = 'draft'; d.format.changed = true; }, () => { s0.status = 'final'; d.format.changed = false; });

  /* ── H. A book that never saw 08, 09 and 10 ── */
  const keep = JSON.stringify({ meta: d.meta, format: d.format, design: d.cover.design, last: d.cover.last, marks: d.marks, missing: d.missing });
  d.meta = null; d.missing = ['author_last', 'description_empty', 'categories', 'explicit', 'rights', 'ai_used', 'isbn_choice'];
  Object.assign(d.format, { settings: null, last_pdf: null, changed: null, last_epub: null, epub_changed: null });
  d.cover.design = null; d.cover.last = { print: null, image: null, kindle: null }; d.marks = null;
  st.writes.length = 0;
  await PU.open(page);
  await PU.state(page);
  h = await PU.head(page);
  ok(h.off && h.note === 'Not done yet: 3 errors' && st.writes.length === 0, `nothing made yet: 11 opens, Finish off, no row is made (${JSON.stringify(h)})`);
  ok(await page.evaluate(() => kdpBookSteps[11]._debug().data.marks === null), 'no cover mark: marks is null');
  const back = JSON.parse(keep);
  d.meta = back.meta; d.format = back.format; d.cover.design = back.design; d.cover.last = back.last; d.marks = back.marks; d.missing = back.missing;

  /* ── I. Loading (98c) ── */
  modes({ slow: 900 });
  await PU.open(page);
  await PU.state(page, 'loading');
  const ld = await page.evaluate(() => {
    const bars = [...document.querySelectorAll('.pub .skel')], line = document.querySelector('[data-pub-reading]');
    return { line: line && line.textContent.trim(), spin: !!line && !!line.querySelector('.spinner'), bars: bars.length, hidden: bars.every((b) => b.closest('[aria-hidden="true"]')), bg: getComputedStyle(bars[0]).backgroundColor, cards: document.querySelectorAll('.pub section').length };
  });
  ok(ld.line === 'Reading 10 Metadata and your files…' && ld.spin && ld.bars >= 4 && ld.hidden && ld.bg === 'rgb(230, 230, 226)' && ld.cards === 5, `loading: the words, the spinner and gray bars in the cards (${JSON.stringify(ld)})`);
  ok(await say() === 'Reading 10 Metadata and your files…', 'the status line says it once');
  h = await PU.head(page);
  ok(h.finish && h.off && h.note === '', `loading: Finish book is off (${JSON.stringify(h)})`);
  await PU.state(page);
  ok(!(await PU.head(page)).off && (await say()) === '', 'read: Finish book is on, the status line is empty');

  // Leaving while it reads: the late reply draws nothing on the other step.
  await PU.open(page);
  await PU.state(page, 'loading');
  await page.click('.book-nav [data-step="1"]');
  await PU.title(page, 'Brief');
  await page.waitForTimeout(1300);
  h = await PU.head(page);
  ok(!(await page.$('.pub')) && h.next && !h.finish, 'left while it reads: the late reply draws nothing on 01');
  modes();

  /* ── J. Could not load (98c), each read on its own, then Retry ── */
  for (const fail of PU.READS.map((x) => x.split(' ')[1])) {
    const res = await (async () => {
      modes({ fail });
      const out = await page.evaluate(async (id) => { const x = await kdp.getPublish(id); return { data: x.data, error: !!x.error, nf: !!(x.error && x.error.notFound) }; }, PU.PBK);
      modes();
      return out;
    })();
    ok(res.data === null && res.error && !res.nf, `${fail} fails: an error, no half of the data`);
  }
  modes({ fail: 'format_json', failTimes: 2 });
  await PU.open(page);
  await PU.state(page, 'error');
  const er = await page.$eval('.pub [role="alert"]', (e) => { const c = getComputedStyle(e), b = e.querySelector('button'); return { text: e.innerText.replace(/\s+/g, ' ').trim(), icon: !!e.querySelector('svg'), bg: c.backgroundColor, line: c.borderTopColor, r: c.borderRadius, h: Math.round(b.getBoundingClientRect().height) }; });
  ok(er.text === 'We couldn’t load 11 Publish Check your connection, then try again. Nothing was changed. Retry' && er.icon && er.bg === 'rgb(253, 236, 234)' && er.line === 'rgb(180, 35, 24)' && er.r === '12px' && er.h === 44, `could not load (${JSON.stringify(er)})`);
  h = await PU.head(page);
  ok(h.finish && h.off && h.note === '' && !(await page.$('.pub section')), 'could not load: Finish book is off, no card');
  await page.click('[data-pub-retry]');
  await page.waitForFunction(() => document.querySelector('[data-pub-state="error"]'), null, { timeout: 5000 });
  await page.waitForTimeout(300);
  ok(globalThis.__modes.failTimes === 0 && !!(await page.$('[data-pub-state="error"]')), 'Retry reads again (it failed once more)');
  await page.click('[data-pub-retry]');
  await PU.state(page);
  ok(!(await PU.head(page)).off, 'the next Retry draws the page');
  ok(await page.evaluate(() => document.activeElement === document.querySelector('[data-step-title]')), 'after Retry the focus is on the title, not lost');
  modes();

  /* ── K. Not found ── */
  modes({ gone: true });
  await PU.open(page);
  await page.waitForFunction(() => /Book not found/.test(document.body.innerText), null, { timeout: 5000 });
  ok(await say() === 'Book not found', 'not the user’s book: "Book not found", said once');
  ok(await page.$eval('[data-book-head]', (e) => e.hidden), 'no header, so no Finish book');
  modes();

  /* ── L. Only a status line speaks, not the whole step (owner, Q16) ── */
  await PU.open(page, 1, 'Brief');
  const live = await page.evaluate(() => { const main = document.querySelector('[data-book-content]'), s = document.querySelector('[data-step-status]'); return { main: main.hasAttribute('aria-live'), role: s && s.getAttribute('role'), out: s && !main.contains(s), sr: s && s.classList.contains('sr-only') }; });
  ok(!live.main && live.role === 'status' && live.out && live.sr, `the step is not a live region; one status line is (${JSON.stringify(live)})`);
  ok(await say() === 'Step 1 of 11, Brief', `a loaded page says its step (${await say()})`);
  await page.click('.book-nav [data-step="2"]');
  await PU.title(page, 'Research');
  ok(await say() === '', 'a step opened by a link: the focus on the title says it, the status line stays empty');
  await page.goBack();
  await PU.title(page, 'Brief');
  ok(await say() === 'Step 1 of 11, Brief', 'browser Back leaves the focus, so the status line says the step');

  /* ── M. The URL ── */
  await page.goto(`${PU.base}/app/book.html?id=${PU.PBK}&step=12`, { waitUntil: 'domcontentloaded' });
  await PU.title(page, 'Brief');
  ok(/step=1$/.test(page.url()), '?step=12 opens 01');

  /* ── N. No sideways scroll at 1440 and 1287 × 728, rail and panel, every state ── */
  for (const [w, hh] of [[1440, 900], [1287, 728]]) {
    await page.setViewportSize({ width: w, height: hh });
    for (const shape of ['rail', 'panel']) {
      await PU.open(page);
      await PU.state(page);
      const nav = await PU.shape(page, shape);
      const z = await page.evaluate(() => { const b = (s) => document.querySelector(s).getBoundingClientRect(); return { sw: document.documentElement.scrollWidth, main: Math.round(b('.pub-main').width), side: Math.round(b('.pub-side').width), right: Math.round(b('.pub-side').right), top: Math.round(b('.pub-side').top - b('.pub-main').top), fin: Math.round(b('[data-finish-book]').right) }; });
      // 98: 560 + 24 + 360 = 944 px. At 1287 with the panel open there are 927, so the side drops under the kit.
      const under = w === 1287 && shape === 'panel';
      ok(nav === (shape === 'rail' ? 76 : 280) && z.sw === w && z.main >= 560 && (under ? z.side === z.main && z.top > 0 : z.side >= 360 && z.side <= 362 && z.top === 0) && z.right <= w - 40 && z.fin <= w - 40,
        `11 ${w} × ${hh}, ${shape}: no sideways scroll, ${under ? 'the side under the kit' : 'the side 360 px'} (${JSON.stringify(z)})`);
      s0.status = 'draft'; d.format.changed = true;
      await PU.open(page);
      await PU.state(page);
      const off = await page.evaluate(() => { const b = (s) => document.querySelector(s).getBoundingClientRect(); return { sw: document.documentElement.scrollWidth, note: b('[data-next-note]').left > b('[data-step-title]').right, fin: Math.round(b('[data-finish-book]').right) }; });
      ok(off.sw === w && off.note && off.fin <= w - 40, `11 ${w}, ${shape}, Finish off: the note fits beside the title (${JSON.stringify(off)})`);
      s0.status = 'final'; d.format.changed = false;
      modes({ fail: 'qc_json' });
      await PU.open(page);
      await PU.state(page, 'error');
      ok(await page.evaluate((x) => document.documentElement.scrollWidth === x, w), `11 ${w}, ${shape}, could not load: no sideways scroll`);
      modes();
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel'));

  ok(PU.mockErrors().length === 0, `no mock errors (${PU.mockErrors().join(' | ')})`);
  return log.join('\n');
};

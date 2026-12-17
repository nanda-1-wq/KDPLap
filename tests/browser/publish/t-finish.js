// v3 stage 2 Part 7 (designs 98b, 98c): "Finish book" on 11. The two dialogs with their exact words; Cancel, Escape and the
// page behind it; one read, one complete_book call with this book's id, then one new read; the check, "2 of 2 done",
// "Finished", the status line; a list of what is left with its Open links; a refusal by the server; a file out of date
// found by the first read, with no call (Part 8a); a failed call, a lost reply, offline.
// The finished book itself is in t-finish-done.
const test = async page => {
  const { log, ok } = PU.log();
  const st = globalThis.__store, d = st.d;
  const modes = (m) => { globalThis.__modes = m || {}; };
  const BTN = '[data-finish-book]', GO = '[data-fin-go]', CANCEL = '[data-fin-cancel]', CLOSE = '[data-fin-close]';
  const say = () => page.$eval('[data-step-status]', (e) => e.textContent);
  const calls = () => st.writes.filter((w) => w.name === 'complete_book');
  const fresh = async () => { modes(); st.hook = null; st.writes.length = 0; await PU.open(page); await PU.state(page); };
  const press = async (name = 'finish') => { await page.click(BTN); await PU.dlgOpen(page, name); };
  const TEXT = 'It moves to Completed in Books. Every step stays open, so you can still make changes and export again.';
  const REFUSE = 'Finish book uses the same rule as Mark book as completed in 06. Fix these, then try again:';
  await page.setViewportSize({ width: 1440, height: 900 });

  /* ── A. "Finish this book?" (98b) ── */
  await fresh();
  ok(await page.$eval(BTN, (b) => b.getAttribute('aria-haspopup') === 'dialog'), 'the button says it opens a dialog');
  st.calls.length = 0;
  await press();
  let g = await PU.dlg(page);
  ok(g.n === 1 && g.h2 === 'Finish this book?' && g.title === g.h2 && g.text === TEXT && g.buttons.join('|') === 'Cancel|Finish book' && g.rows.length === 0 && g.error === '', `the words of 98b, and the dialog is named by them (${JSON.stringify(g)})`);
  ok(g.focus === 'Cancel' && g.small === 0 && g.w === 438, `focus on Cancel, targets of 44 px, 438 px wide (${g.focus}, ${g.small}, ${g.w})`);
  ok(await page.$eval('dialog', (x) => x.matches(':modal') && !x.hasAttribute('aria-live') && !x.querySelector('[aria-live], [role="status"], [role="log"]')), 'modal, and not a live region');
  const look = await page.$eval('dialog', (x) => { const c = (s) => getComputedStyle(x.querySelector(s)); return [c('h2').fontSize, c('h2').fontWeight, c('#pub-dlg-text').fontSize, c('[data-fin-go]').backgroundColor, c('.dialog-inner').paddingTop].join(); });
  ok(look === '20px,600,14px,rgb(28, 28, 26),24px', `98b: 20 px title, 14 px text, ink button, 24 px padding (${look})`);
  // The focus stays inside, both ways.
  const ring = [];
  for (const k of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) { await page.keyboard.press(k); ring.push((await PU.dlg(page)).focus); }
  ok(ring.join('|') === 'Finish book|Cancel|Finish book|Cancel', `Tab and Shift+Tab stay in the dialog (${ring.join('|')})`);
  await page.keyboard.press('Escape');
  await PU.dlgGone(page);
  ok(await PU.at(page) === 'Finish book', 'Escape closes it, the focus is on Finish book again');
  await press();
  await page.click(CANCEL);
  await PU.dlgGone(page);
  ok(await PU.at(page) === 'Finish book', 'Cancel closes it, the focus is on Finish book again');
  await press();
  await page.mouse.click(20, 880);
  await PU.dlgGone(page);
  ok(true, 'a click beside the dialog closes it');
  await page.dblclick(BTN);
  await page.waitForTimeout(150);
  ok((await PU.dlg(page) || {}).name === 'finish', 'a double click on Finish book opens it, and the second click does not close it');
  ok(st.calls.length === 0 && d.book.status === 'in_progress', `opening and closing calls nothing (${st.calls})`);
  await page.click(CANCEL);

  /* ── B. Finish: one call, then one read ── */
  // 11 from the rail: the browser's Back is then a step of the same page, not another page.
  const fromRail = async () => {
    await PU.open(page, 1, 'Brief');
    await page.click('.book-nav [data-step="11"]');
    await PU.title(page, 'Publish');
    await PU.state(page);
  };
  await fromRail();
  st.calls.length = 0; st.writes.length = 0;
  modes({ finishSlow: 400 });
  await page.evaluate(() => {   // every text the status line gets from here on
    window.__said = [];
    const s = document.querySelector('[data-step-status]');
    new MutationObserver(() => { if (s.textContent) window.__said.push(s.textContent); }).observe(s, { childList: true, characterData: true, subtree: true });
  });
  await press();
  await page.evaluate((s) => { const b = document.querySelector(s); b.focus(); b.click(); b.click(); }, GO);
  await page.keyboard.press('Enter');
  g = await PU.dlg(page);
  ok(g && g.buttons.join('|') === 'Cancel|Finishing…' && g.focus === 'Finishing…', `while it works: the words, and the focus stays (${JSON.stringify(g && g.buttons)})`);
  await page.keyboard.press('Escape');
  await page.click(CANCEL, { force: true });
  await page.evaluate(() => history.back());
  await page.waitForTimeout(100);
  ok((await PU.dlg(page) || {}).name === 'finish' && /step=11$/.test(page.url()), 'while it works: Escape, Cancel and the browser’s Back wait');
  await PU.dlgGone(page);
  ok(calls().length === 1 && JSON.stringify(calls()[0].body) === JSON.stringify({ p_book_id: PU.PBK }) && st.writes.length === 1, `pressed 3 times: one complete_book, with this book's id, and no other write (${JSON.stringify(st.writes)})`);
  const after = st.calls.slice(st.calls.indexOf('POST complete_book') + 1);
  ok(PU.READS.every((r) => after.filter((c) => c === r).length === 1) && after.length === 6, `then the book is read again, once (${after})`);
  const before = st.calls.slice(0, st.calls.indexOf('POST complete_book'));
  ok(PU.READS.every((r) => before.filter((c) => c === r).length === 1) && before.length === 6, `and it was read once before the call (${before})`);
  let h = await PU.head(page), r = await PU.row(page, 11);
  ok(h.finish && h.off && h.text === 'Finished' && h.icon && h.note === '', `the header: "Finished", off (${JSON.stringify(h)})`);
  ok(r.check && r.done && r.label === '11 Publish, done' && await PU.group(page) === 'RELEASE2 of 2 done', `11 has its check, ${await PU.group(page)}`);
  ok(await say() === 'This book is finished.' && (await page.evaluate(() => window.__said)).join('|') === 'This book is finished.', `the status line says it once (${await page.evaluate(() => window.__said)})`);
  ok(await PU.at(page) === 'title', 'the focus goes to the step title, because the button is off');
  ok((await PU.boxes(page))[0].level === 'finished', 'the kit shows the finished box');
  d.book.status = 'in_progress'; d.book.completed_at = null;

  /* ── C. "This book can't be finished yet" (98b) ── */
  const s12 = d.qc.data.chapters[0].sections[1], ch2 = d.qc.data.chapters[1];
  s12.status = 'draft'; ch2.needs_review = true;
  await fresh();
  h = await PU.head(page);
  ok(!h.off && h.note === '', 'what complete_book() needs leaves the button on, with no note (Part 4b)');
  await press('refuse');
  g = await PU.dlg(page);
  ok(g.h2 === 'This book can’t be finished yet' && g.title === g.h2 && g.text === REFUSE && g.buttons.join() === 'Close', `the words of 98b (${JSON.stringify(g)})`);
  ok(JSON.stringify(g.rows) === JSON.stringify([['Section 1.2 is not Final', 'Open in 06', true], ['Chapter 2 needs review', 'Open in 05', true]]), `one line per reason, with its Open link (${JSON.stringify(g.rows)})`);
  ok(g.focus === 'Close' && g.small === 0 && g.w === 438, `focus on Close, targets of 44 px (${g.focus}, ${g.small})`);
  ok(await page.$$eval('dialog li a', (a) => a.every((x) => document.getElementById(x.getAttribute('aria-describedby')).textContent === x.closest('li').querySelector('p').textContent)), 'each Open link is described by its reason');
  const trap = [];
  for (const k of ['Tab', 'Tab', 'Tab', 'Shift+Tab']) { await page.keyboard.press(k); trap.push((await PU.dlg(page)).focus); }
  ok(trap.join('|') === 'Open in 06|Open in 05|Close|Open in 05', `Tab stays in the dialog (${trap.join('|')})`);
  await page.keyboard.press('Escape');
  await PU.dlgGone(page);
  ok(await PU.at(page) === 'Finish book' && calls().length === 0, 'Escape closes it; the server was not asked');
  await press('refuse');
  await page.click(CLOSE);
  await PU.dlgGone(page);
  ok(await PU.at(page) === 'Finish book', 'Close closes it');
  await press('refuse');
  await page.click('dialog li:nth-child(2) a');
  await PU.title(page, 'Outline');
  ok(/step=5$/.test(page.url()) && !(await page.$('dialog[open]')) && await PU.at(page) === 'title', 'Open in 05 opens 05, the dialog is gone');
  await fromRail();
  await press('refuse');
  await page.evaluate(() => history.back());
  await PU.title(page, 'Brief');
  ok(!(await page.$('dialog')) && /step=1$/.test(page.url()), 'the browser’s Back takes the dialog with it');
  await fresh();
  await press('refuse');
  await page.click('dialog li:nth-child(1) a');
  await page.waitForURL((u) => u.searchParams.get('step') === '6', { timeout: 8000 });
  await PU.title(page, 'Write');
  ok(page.url().endsWith(`&section=${s12.id}`), 'Open in 06 opens that section');

  /* ── D. The server refuses: another tab changed the book ── */
  s12.status = 'final'; ch2.needs_review = false;
  await fresh();
  st.hook = (name) => { if (name === 'complete_book') { s12.status = 'reviewed'; d.qc.data.chapters[1].sections[0].status = 'draft'; } };
  await press();
  await page.click(GO);
  await PU.dlgOpen(page, 'refuse');
  g = await PU.dlg(page);
  ok(g.n === 1 && g.h2 === 'This book can’t be finished yet' && g.rows.map((x) => x.join()).join('|') === 'Section 1.2 is not Final,Open in 06,true|Section 2.1 is not Final,Open in 06,true' && g.focus === 'Close', `refused by the server: every reason, from a new read (${JSON.stringify(g.rows)})`);
  h = await PU.head(page);
  ok(h.text === 'Finish book' && !(await PU.row(page, 11)).check && d.book.status === 'in_progress', 'nothing is finished');
  await page.click(CLOSE);
  await PU.dlgGone(page);
  ok(await PU.at(page) === 'Finish book', 'the focus is on Finish book');
  // The read after the refusal fails: the server's own words.
  s12.status = 'final'; d.qc.data.chapters[1].sections[0].status = 'final';
  await fresh();
  st.hook = (name) => { if (name === 'complete_book') { s12.status = 'draft'; modes({ fail: 'qc_json' }); } };
  await press();
  await page.click(GO);
  await PU.dlgOpen(page, 'refuse');
  g = await PU.dlg(page);
  ok(g.rows.map((x) => x.join()).join('|') === '1 section is not Final,Open in 06,true', `the read fails too: the server's reason (${JSON.stringify(g.rows)})`);
  ok(!!(await page.$('.pub-main [data-row="title"]')), 'the kit stays as it was read');
  s12.status = 'final';
  // The refusal finds an error of 11 as well: the button goes off, so the focus goes to the title.
  await fresh();
  st.hook = (name) => { if (name === 'complete_book') { s12.status = 'draft'; d.marks.print_changed = true; } };
  await press();
  await page.click(GO);
  await PU.dlgOpen(page, 'refuse');
  g = await PU.dlg(page);
  ok(g.rows.map((x) => x[0]).join('|') === 'The print cover PDF is out of date|Section 1.2 is not Final', `11's own errors are in the list too (${JSON.stringify(g.rows)})`);
  await page.click(CLOSE);
  await PU.dlgGone(page);
  ok((await PU.head(page)).note === 'Not done yet: 1 error' && await PU.at(page) === 'title', 'the kit shows the new read; the button is off, the focus is on the title');
  s12.status = 'final'; d.marks.print_changed = false;
  // The cover goes out of date in another tab after 11 was read: Finish reads the book first, so it never asks the server.
  await fresh();
  st.hook = null; st.writes.length = 0;
  await press();
  d.marks.print_changed = true;
  await page.click(GO);
  await PU.dlgOpen(page, 'refuse');
  g = await PU.dlg(page);
  ok(calls().length === 0 && st.writes.length === 0 && d.book.status === 'in_progress', `out of date before Finish: no complete_book, the book is not finished (${calls().length}, ${d.book.status})`);
  ok(JSON.stringify(g.rows) === JSON.stringify([['The print cover PDF is out of date', 'Open in 09', true]]) && g.focus === 'Close', `the error is listed, with its Open link (${JSON.stringify(g.rows)})`);
  await page.click(CLOSE);
  await PU.dlgGone(page);
  h = await PU.head(page);
  ok(h.text === 'Finish book' && h.off && h.note === 'Not done yet: 1 error' && (await PU.boxes(page))[0].level === 'error' && await PU.at(page) === 'title', `the kit shows the new read, the focus is on the title (${JSON.stringify(h)})`);
  d.marks.print_changed = false;

  /* ── E. A failed call, a lost reply, offline ── */
  const FAILED = 'We couldn’t finish the book. Check your connection, then try again.';
  const OFF = 'You’re offline, so the book was not finished. Try again when you are back online.';
  await fresh();
  await press();
  modes({ finishFail: 1 });
  await page.click(GO);
  await page.waitForFunction(() => { const e = document.querySelector('[data-fin-error]'); return e && !e.hidden; });
  g = await PU.dlg(page);
  ok(g.name === 'finish' && g.error === FAILED && g.buttons.join('|') === 'Cancel|Try again' && g.focus === 'Try again', `a failed call: a plain error in the dialog, Try again (${JSON.stringify(g)})`);
  ok(await page.$eval('[data-fin-error]', (e) => e.getAttribute('role') === 'alert' && !!e.querySelector('svg')), 'the error says itself, with its icon');
  ok(d.book.status === 'in_progress' && (await PU.head(page)).text === 'Finish book' && !(await PU.row(page, 11)).check, 'nothing changed');
  await page.click(GO);
  await PU.dlgGone(page);
  ok(calls().length === 2 && (await PU.head(page)).text === 'Finished', 'Try again finishes it');
  d.book.status = 'in_progress'; d.book.completed_at = null;
  // The reply is lost after the server finished the book: it is not called "not changed", and Try again is safe.
  await fresh();
  modes({ finishLost: 1 });
  await press();
  await page.click(GO);
  await page.waitForFunction(() => { const e = document.querySelector('[data-fin-error]'); return e && !e.hidden; });
  ok((await PU.dlg(page)).error === FAILED && d.book.status === 'completed', 'a lost reply: the error does not say that nothing changed');
  await page.click(GO);
  await PU.dlgGone(page);
  ok((await PU.head(page)).text === 'Finished' && await say() === 'This book is finished.', 'Try again finds it finished');
  d.book.status = 'in_progress'; d.book.completed_at = null;
  // The read after the finish fails: the book is finished, and 11 says so.
  await fresh();
  st.hook = (name) => { if (name === 'complete_book') modes({ fail: 'cover_json' }); };
  await press();
  await page.click(GO);
  await PU.dlgGone(page);
  ok((await PU.head(page)).text === 'Finished' && (await PU.row(page, 11)).check && (await PU.boxes(page))[0].level === 'finished' && !!(await page.$('.pub-main [data-row="title"]')), 'the read after it fails: finished, the kit stays');
  d.book.status = 'in_progress'; d.book.completed_at = null;
  // The read before it fails: nothing is asked of the server, and Try again works.
  await fresh();
  st.hook = null;
  await press();
  modes({ fail: 'cover_json' });
  await page.click(GO);
  await page.waitForFunction(() => { const d = document.querySelector('dialog[open]'), e = d && d.querySelector('[data-fin-error]'); return !d || (e && !e.hidden); });
  g = await PU.dlg(page);
  ok(g && g.error === FAILED && g.buttons.join('|') === 'Cancel|Try again' && calls().length === 0 && d.book.status === 'in_progress', `the read before it fails: an error in the dialog, no call (${JSON.stringify(g && g.error)}, ${calls().length})`);
  modes();
  if (g) await page.click(GO);
  await PU.dlgGone(page);
  ok(calls().length === 1 && (await PU.head(page)).text === 'Finished', 'Try again reads the book and finishes it');
  d.book.status = 'in_progress'; d.book.completed_at = null;
  // Offline while the dialog is open.
  await fresh();
  await press();
  await page.context().setOffline(true);
  await page.waitForTimeout(150);
  await page.click(GO);
  g = await PU.dlg(page);
  ok(g.error === OFF && g.buttons.join('|') === 'Cancel|Try again' && calls().length === 0, `offline: said in the dialog, no call (${g.error})`);
  await page.click(CANCEL);
  await PU.dlgGone(page);
  ok(await PU.at(page) === 'title' && (await PU.head(page)).off, 'offline Finish book is off, so the focus goes to the title');
  await page.context().setOffline(false);
  await page.waitForTimeout(150);
  await press();
  ok((await PU.dlg(page)).error === '', 'opened again: no old error');
  // 10 was unlocked in another tab meanwhile: the server completes the book, 11 says what is left.
  const lock = d.meta.locked_at;
  st.hook = (name) => { if (name === 'complete_book') d.meta.locked_at = null; };
  await page.click(GO);
  await PU.dlgGone(page);
  h = await PU.head(page);
  ok(h.text === 'Finish book' && h.off && !(await PU.row(page, 11)).check && (await PU.boxes(page)).map((b) => b.title).join() === '10 Metadata is not finished', `10 unlocked meanwhile: no check, and the box says why (${JSON.stringify(h)})`);
  ok(await say() === 'The book is marked completed. 10 Metadata is not finished.', `the status line says both (${await say()})`);
  d.meta.locked_at = lock; d.book.status = 'in_progress'; d.book.completed_at = null;
  modes(); st.hook = null;

  ok(PU.mockErrors().length === 0, `no mock errors (${PU.mockErrors().join(' | ')})`);
  return log.join('\n');
};

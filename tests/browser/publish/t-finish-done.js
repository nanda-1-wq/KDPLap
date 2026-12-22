// v3 stage 2 Part 7 (design 98c): a finished book on 11 (its box, and the kit, Copy, Files and the zip that still work), a
// book reopened in 06 and finished again, long lists and 200% in the Finish dialogs, and the A+ Content card
// before its page is made. The dialogs themselves are in t-finish.
const test = async page => {
  const { log, ok } = PU.log();
  const st = globalThis.__store, d = st.d;
  await BUILD.book(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const at = '2026-12-16T15:00:00Z', finish = (on) => { d.book.status = on ? 'completed' : 'in_progress'; d.book.completed_at = on ? at : null; };

  /* ── A. The box of a finished book (98c) ── */
  finish(true);
  await PU.open(page);
  await PU.state(page);
  let b = await PU.boxes(page);
  ok(b.length === 1 && b[0].level === 'finished' && b[0].title === 'This book is finished · Dec 16' && b[0].text === 'Changing a chapter or section moves it back to In progress. Finish it again here after that.', `the words of 98c, in place of "Ready to upload" (${JSON.stringify(b)})`);
  const look = await page.$eval('.pub-ban[data-level="finished"]', (e) => { const c = getComputedStyle(e), t = getComputedStyle(e.querySelector('.pub-ban-title')); return [c.backgroundColor, c.borderTopColor, t.color, t.fontSize, t.fontWeight, !!e.querySelector('svg'), e.hasAttribute('role')].join('|'); });
  ok(look === 'rgb(231, 244, 236)|rgb(30, 122, 70)|rgb(30, 122, 70)|15px|600|true|false', `green, with its icon, not a live region (${look})`);
  ok(await page.$eval('.pub-main > .pub-ban', (e) => e === e.parentElement.firstElementChild), 'it is over the kit');
  let h = await PU.head(page);
  ok(h.text === 'Finished' && h.off && h.note === '', `the header button: "Finished", off (${JSON.stringify(h)})`);

  /* ── B. The kit, Copy, Files and the zip still work ── */
  ok((await page.$$('.pub-main [data-row]')).length === 37, 'all 37 rows of the kit');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copied = t; } }, configurable: true }));
  await page.click('[data-copy="title"]');
  await page.waitForTimeout(100);
  ok(await page.evaluate(() => window.__copied) === d.book10.title && await page.$eval('[data-copy="title"] [data-copy-word]', (e) => e.textContent) === 'Copied', 'Copy works');
  const z = await PU.button(page);
  ok(!z.off && z.text === 'Download 5 files (.zip)' && (await PU.rows(page)).every((x) => x.level === 'ok'), `Files: ${JSON.stringify(z)}`);
  st.writes.length = 0;
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 25000 }), page.click('[data-zip="start"]')]);
  await PU.zipEnd(page, 'done');
  ok(/-kdp-files\.zip$/.test(file.suggestedFilename()) && st.writes.length === 0 && d.book.status === 'completed', `the zip is made, and the book stays finished (${file.suggestedFilename()})`);

  /* ── C. Notes and errors still show, under the finished box ── */
  const words = d.meta.keywords;
  d.meta.keywords = words.slice(0, 5);
  await PU.open(page); await PU.state(page);
  b = await PU.boxes(page);
  ok(b.map((x) => x.level).join() === 'finished,note' && !!(await page.$('[data-pub-run]')), `a note: its box stays, with Run again (${b.map((x) => x.title)})`);
  d.meta.keywords = words;
  d.marks.print_changed = true;
  await PU.open(page); await PU.state(page);
  b = await PU.boxes(page); h = await PU.head(page);
  ok(b.map((x) => x.level).join() === 'finished,error' && h.text === 'Finished' && h.off && h.note === '', `the cover changed after the finish: both boxes (${b.map((x) => x.title)})`);
  d.marks.print_changed = false;

  /* ── D. Reopened in 06, then finished again here ── */
  await PU.open(page); await PU.state(page);
  await page.click('.book-nav [data-step="6"]');
  await PU.title(page, 'Write');
  await page.waitForSelector('[data-reopen]', { timeout: 8000 });
  await page.click('[data-reopen]');
  await page.waitForSelector('[data-complete]', { timeout: 5000 });
  ok(!(await PU.row(page, 11)).check && await PU.group(page) === 'RELEASE1 of 2 done', `Reopen book in 06: the check on 11 goes, ${await PU.group(page)}`);
  await page.click('.book-nav [data-step="11"]');
  await PU.title(page, 'Publish');
  await PU.state(page);
  b = await PU.boxes(page); h = await PU.head(page);
  ok(b.map((x) => x.title).join() === 'Ready to upload' && h.text === 'Finish book' && !h.off, `11 follows: ${b.map((x) => x.title)}, "${h.text}" is on`);
  await page.click('[data-finish-book]');
  await PU.dlgOpen(page, 'finish');
  await page.click('[data-fin-go]');
  await PU.dlgGone(page);
  ok((await PU.head(page)).text === 'Finished' && d.book.status === 'completed', 'and it can be finished again');
  finish(false);

  /* ── E. The A+ Content card (98c): words, the button on since v3 stage 3 Part 10 (its states: t-aplus-card) ── */
  await PU.open(page); await PU.state(page);
  await page.waitForSelector('[data-aplus-state="none"]', { timeout: 8000 });
  const CARD = '.pub-card:has(#pub-h-aplus)';
  const a = await page.$eval(CARD, (e) => {
    const t = (s) => e.querySelector(s).textContent.trim(), btn = e.querySelector('[data-aplus]');
    return { text: e.innerText.replace(/\s+/g, ' ').trim(), chip: t('.pub-chip'), btn: btn.textContent.trim(), off: btn.hasAttribute('aria-disabled'), links: e.querySelectorAll('a').length, h: Math.round(btn.getBoundingClientRect().height), full: Math.round(btn.getBoundingClientRect().width) === Math.round(e.getBoundingClientRect().width) - 50 };
  });
  ok(a.text.toLowerCase() === 'a+ content pictures and text for the from the publisher part of the book page. optional make a+ content', `its words (${a.text})`);
  ok(a.chip === 'Optional' && a.btn === 'Make A+ Content' && !a.off && a.h === 44 && a.full, `the button is on (${JSON.stringify(a)})`);
  ok(a.links === 1, 'one link, to the A+ page');

  /* ── F. Many reasons, a small window and 200%: the list scrolls, Close stays, nothing runs out ── */
  for (const c of d.qc.data.chapters) for (const s of c.sections) s.status = 'draft';
  for (let i = 0; i < 20; i++) d.qc.data.chapters[0].sections.push({ ...d.qc.data.chapters[0].sections[0], id: `a9000000-0000-4000-8000-${String(i).padStart(12, '0')}` });
  for (const [w, hh, size] of [[1440, 900, ''], [1287, 728, ''], [900, 800, ''], [643, 364, ''], [1287, 728, '200%']]) {
    await page.setViewportSize({ width: w, height: hh });
    await PU.open(page); await PU.state(page);
    if (size) await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
    await page.click('[data-finish-book]');
    await PU.dlgOpen(page, 'refuse');
    const x = await page.evaluate(() => {
      const e = document.querySelector('dialog'), r = e.getBoundingClientRect(), c = e.querySelector('[data-fin-close]').getBoundingClientRect(), list = e.querySelector('ul');
      const last = list.lastElementChild.querySelector('a');
      last.focus();
      const l = last.getBoundingClientRect();
      return { rows: list.children.length, in: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, close: c.bottom <= r.bottom, side: e.scrollWidth <= e.clientWidth && list.scrollWidth <= list.clientWidth, scrolls: list.scrollHeight > list.clientHeight || e.scrollHeight > e.clientHeight, last: l.bottom <= r.bottom, page: document.documentElement.scrollWidth <= innerWidth };
    });
    ok(x.rows >= 24 && x.in && x.side && x.scrolls && x.last && x.page && (hh < 400 || x.close), `${w} × ${hh}${size ? ', text 200%' : ''}: ${x.rows} reasons fit (${JSON.stringify(x)})`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  ok(PU.mockErrors().length === 0, `no mock errors (${PU.mockErrors().join(' | ')})`);
  return log.join('\n');
};

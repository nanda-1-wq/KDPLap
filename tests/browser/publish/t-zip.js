// 11 Publish, Part 6: the Files card (98, 98c "Files") and a zip that works (98c "Making the zip").
// The rows: name, pages or size, state, the Open link. The button: its count, when it waits, offline. Fewer files without
// the EPUB or the Kindle JPG. The step list, the status line, the focus, the rest of the page while it runs, the download.
// The copyright year is the year of the export record. t-zip-stop: what ends a zip. t-zip-same: the bytes of 08 and 09.
const test = async page => {
  const { log, ok } = PU.log(), st = globalThis.__store, d = st.d;
  const say = () => page.$eval('[data-step-status]', (e) => e.textContent).catch(() => null);
  const open = async () => { await PU.open(page); await PU.state(page); await ZIP.install(page); };
  const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}${JSON.stringify(a) === JSON.stringify(b) ? '' : ` (${JSON.stringify(a)})`}`);
  const net = async (on) => { await page.context().setOffline(!on); await page.waitForTimeout(150); };
  const at = () => page.evaluate(() => { const a = document.activeElement; return a.id || a.dataset.zip || a.tagName; });
  const START = '[data-zip="start"]', slug = 'micro-study-habits-for-busy-adult-learners';
  await BUILD.book(page);
  const keep = JSON.stringify(d), reset = () => { const x = JSON.parse(keep); for (const k of Object.keys(x)) d[k] = x[k]; };
  let downloads = 0;
  page.on('download', () => { downloads++; });
  await page.setViewportSize({ width: 1440, height: 900 });

  /* ── A. Every file is current ── */
  await open();
  same((await PU.rows(page)).map((r) => [r.id, r.level, r.icon, r.label, r.name, r.state, r.go]), [
    ['pdf', 'ok', true, 'Print PDF', `${slug}-print-6x9.pdf`, 'Current · 48 pages', ''],
    ['cover', 'ok', true, 'Print cover PDF', `${slug}_6x9_48p_white_cover.pdf`, 'Current · 12.358 × 9.25 in', ''],
    ['epub', 'ok', true, 'EPUB', `${slug}-ebook.epub`, 'Current', ''],
    ['kindle', 'ok', true, 'Kindle cover JPG', `${slug}_6x9_48p_white_kindle.jpg`, 'Current · 1600 × 2560 px', ''],
    ['sheet', 'ok', true, 'Metadata sheet', `${slug}-metadata.txt`, 'Made from 10 when you download', '']
  ], 'ready: 5 rows with name, file name, pages or size, and state');
  same(await PU.button(page), { text: 'Download 5 files (.zip)', off: false, wait: '' }, 'the button: Download 5 files (.zip), on');
  same(await page.$$eval('.pub-main [data-row="manuscript"], .pub-main [data-row="cover"]', (a) => a.map((e) => e.innerText.includes(e.dataset.row === 'cover' ? '_6x9_48p_white_cover.pdf' : '-print-6x9.pdf'))), [true, true], 'the Upload rows of the kit show the real file names');
  same(await page.$eval(`${PU.FILES} a[target="_blank"]`, (a) => [a.href, a.rel, a.innerText.replace(/\s+/g, ' ').trim()]), ['https://kdp.amazon.com/en_US/bookshelf', 'noopener noreferrer', 'Open KDP Bookshelf (opens in a new tab)'], 'Open KDP Bookshelf: a fixed address, nothing of the book in it');
  ok((await PU.txt(page, PU.FILES)).endsWith('NicheInk does not publish for you. You upload on KDP and press Publish there.'), 'the last line of 98');
  ok(!(await page.$(`${PU.FILES} [role="status"], ${PU.FILES} [aria-live], ${PU.FILES} [role="alert"]`)), 'no live region in the card: the status line speaks');
  same(await page.$$eval(`${PU.FILES} button, ${PU.FILES} a`, (a) => a.filter((e) => e.getBoundingClientRect().height < 44).length), 0, 'every button is 44 px or more');

  /* ── B. The run: the step list, the status line, the rest of the page ── */
  await page.focus(START);
  await PU.hold(page, 'cover');
  await page.keyboard.press('Enter');
  await PU.held(page, 'cover');
  same(await PU.steps(page), ['Print PDF: Done', 'Print cover PDF: Making…', 'EPUB: Waiting', 'Kindle cover JPG: Waiting', 'Metadata sheet: Waiting'], 'running: a line per file');
  ok((await PU.txt(page, '.pub-making')) === 'Making your files · 2 of 5' && (await page.$eval('.pub-bar span', (e) => e.style.width)) === '40%', '"Making your files · 2 of 5" and the bar at 40%');
  ok(await say() === 'Making your files. 2 of 5: Print cover PDF.', `the status line says the file (${await say()})`);
  ok((await PU.txt(page, PU.FILES)).endsWith('Stop One file at a time, from your last exports. Nothing is uploaded. Stop keeps nothing.'), 'Stop and the line of 98c');
  ok(!(await page.$(START)) && !(await page.$('[data-files] .pub-file')), 'the rows and the button are away while it runs: no second zip');
  ok(await at() === 'pub-h-files', `focus: the card’s title, so a second Enter stops nothing (${await at()})`);
  const h = await PU.head(page);
  ok(h.finish && !h.off, 'Finish book is as before');
  ok(downloads === 0, 'nothing is downloaded yet');
  const [z] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), PU.release(page)]);
  await PU.zipEnd(page, 'done');
  ok(z.suggestedFilename() === `${slug}-kdp-files.zip` && downloads === 1, `one download: ${z.suggestedFilename()}`);
  const list = await ZIP.read(page);
  same(list.map((f) => f.name), (await PU.rows(page)).map((r) => r.name), 'the zip holds the names of the rows, in their order');
  ok(await PU.txt(page, '[data-zip-done]') === `The zip is ready, with 5 files. Look in your downloads for ${slug}-kdp-files.zip.`, 'done: the green line');
  ok(await say() === 'The zip is ready, with 5 files.' && await at() === 'start', `the status line says it; the focus is on Download (${await at()})`);
  ok(st.writes.length === 0, `nothing is written (${st.writes.map((w) => w.name).join()})`);
  ok(st.d.book.status === 'in_progress' && (await PU.head(page)).finish, 'Finish book is not touched by the zip');

  /* ── C. Fewer files, and the year of the record ── */
  d.format.last_epub = null; d.format.epub_changed = null;
  d.cover.last.kindle = null; d.marks.kindle_at = null; d.marks.kindle_changed = null;
  await open();
  same((await PU.rows(page)).filter((r) => r.level !== 'ok').map((r) => [r.id, r.level, r.name, r.state, r.go]), [['epub', 'none', '', 'Not exported · optional', 'Open 08'], ['kindle', 'none', '', 'Not exported · optional', 'Open 09']], 'no EPUB and no Kindle JPG: a gray row with its link');
  same(await PU.button(page), { text: 'Download 3 files (.zip)', off: false, wait: '' }, 'the button: Download 3 files (.zip), on');
  await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click(START)]);
  same((await ZIP.read(page)).map((f) => f.name), [`${slug}-print-6x9.pdf`, `${slug}_6x9_48p_white_cover.pdf`, `${slug}-metadata.txt`], 'the zip holds 3 files');
  // The EPUB and the Kindle JPG are exported in another tab after 11 was read: the zip is the one the button names.
  await open();
  reset();
  const more = page.waitForEvent('download', { timeout: 15000 }).then(() => true, () => false);
  await page.click(START);
  ok(await more && (await ZIP.read(page)).length === 3, 'two more exports in another tab: the zip still holds the 3 files the button named');
  d.format.last_epub.created_at = '2024-06-01T12:00:00.000Z';
  d.cover.last.kindle = null; d.marks.kindle_at = null; d.marks.kindle_changed = null;
  await open();
  await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click(START)]);
  const text = (await ZIP.read(page)).find((f) => /epub$/.test(f.name)).copyright;
  ok(/2024/.test(text) && !new RegExp(String(new Date().getFullYear())).test(text), 'an EPUB exported in 2024 says 2024 on its copyright page, not this year');
  reset();

  /* ── D. Out of date, missing ── */
  d.marks.print_changed = true; d.cover.last.print.snapshot.subtitle = 'Ten-minute routines for a full workday';
  d.format.epub_changed = true;
  await open();
  let rows = await PU.rows(page);
  ok(rows[1].level === 'error' && /^Out of date: /.test(rows[1].state) && rows[1].go === 'Open 09 Cover' && rows[1].name === '', `cover out of date: red, "${rows[1].state}", Open 09 Cover`);
  ok(rows[2].level === 'note' && /^Out of date: .* · optional$/.test(rows[2].state) && rows[2].go === 'Open 08', `EPUB out of date: amber, "${rows[2].state}", Open 08`);
  same(await PU.button(page), { text: 'Download 4 files (.zip)', off: true, wait: 'Export the cover again in 09, then download.' }, 'the button waits for the cover');
  ok((await PU.txt(page, PU.FILES)).includes('Fix order: Print PDF, then the cover (its spine needs the page count), then the Kindle JPG. The EPUB is on its own.'), 'the fix order of 98c');
  ok(!(await page.$eval('.pub-main [data-row="cover"]', (e) => e.innerText)).includes('_cover.pdf'), 'the cover row of the kit has no file name now');
  reset();
  d.format.last_pdf = null; d.format.changed = null; d.print.pdf = null;
  await open();
  rows = await PU.rows(page);
  ok(rows[0].level === 'error' && rows[0].state === 'Not exported' && rows[0].go === 'Open 08 Format' && (await PU.button(page)).off, 'no Print PDF: red, Open 08 Format, the button waits');
  await page.click('[data-file="pdf"] [data-go]');
  await PU.title(page, 'Format');
  ok(true, 'Open 08 Format opens 08');
  reset();

  /* ── E. Offline ── */
  await open();
  await page.focus(START);
  await net(false);
  same(await PU.button(page), { text: 'Download 5 files (.zip)', off: true, wait: 'You’re offline. Download waits until you are back online.' }, 'offline: the button waits and says why');
  const reads = st.calls.length;
  await page.evaluate(() => document.querySelector('[data-zip="start"]').click());
  ok(st.calls.length === reads && !(await page.$('.pub-steps')), 'a press offline starts nothing');
  await net(true);
  same(await PU.button(page), { text: 'Download 5 files (.zip)', off: false, wait: '' }, 'back online: the button is on again');

  ok(PU.mockErrors().length === 0, `mock: no unknown call ${PU.mockErrors().join(', ')}`);
  return log.join('\n');
};

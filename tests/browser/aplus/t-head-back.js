// v3 stage 3 Part 10b: "Book not found" hides the book header (js/book.js renderMessage). Every step or view that opens
// after it shows the header again: its title, its Back button and its save line. The test waits for "Book not found"
// before it goes on, so it never depends on which answer is first.
//   A. 11 says it, the browser's Back opens the A+ page (a view)      B. 11 says it, Back opens 10 (a step)
//   C. Forward: 11 opens with its header                               D. the A+ page says it, Back changes only &module=
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  const lost = () => page.waitForFunction(() => { const h = document.querySelector('[data-book-content] h2'); return h && h.textContent === 'Book not found'; }, null, { timeout: 8000 });
  /** The header as a person sees it. save: the view's save state in the header, or the rail's save line. */
  const head = () => page.evaluate(() => {
    const seen = (e) => !!e && !e.hidden && e.getClientRects().length > 0, q = (s) => document.querySelector(s);
    const t = (e) => (seen(e) ? e.innerText.replace(/\s+/g, ' ').trim() : ''), line = q('[data-saved-line]');
    return { head: seen(q('[data-book-head]')), title: t(q('[data-step-title]')), back: t(q('[data-back]')), view: t(q('[data-view-save]')), line: line ? line.textContent.trim() : '', lost: /Book not found/.test(q('[data-book-content]').innerText) };
  });

  /* ── A. The A+ page → 11 "Book not found" → the browser's Back ── */
  await AP.open(page);
  await AP.saved(page);
  globalThis.__modes = { gone: true };
  await page.click('[data-back]');
  await lost();
  let h = await head();
  ok(!h.head && h.lost, `11 says "Book not found", with no header (${JSON.stringify(h)})`);
  globalThis.__modes = {};
  await page.goBack();
  await AP.state(page, 'ready');
  await AP.drawn(page);
  h = await head();
  ok(h.head && h.title === 'A+ Content' && !h.lost, `Back: the A+ page has its header (${JSON.stringify(h)})`);
  ok(h.back === 'Back to 11 Publish', `Back: its Back button is there (${h.back})`);
  ok(h.view === 'Saved', `Back: its save line is there (${h.view})`);

  /* ── B. 10 → 11 "Book not found" → the browser's Back ── */
  await page.goto(`${AP.base}/app/book.html?id=${ABK}&step=10`, { waitUntil: 'domcontentloaded' });
  await AP.title(page, 'Metadata');
  await page.waitForSelector('[data-meta-state="ready"]', { timeout: 8000 });
  globalThis.__modes = { gone: true };
  await page.click('[data-next]');
  await lost();
  ok(!(await head()).head, '10, then Next: 11 says "Book not found", with no header');
  globalThis.__modes = {};
  await page.goBack();
  await AP.title(page, 'Metadata');
  await page.waitForSelector('[data-meta-state="ready"]', { timeout: 8000 });
  h = await head();
  ok(h.head && h.title === 'Metadata' && !h.lost, `Back: 10 has its header (${JSON.stringify(h)})`);
  ok(h.back === 'Back' && /^Saved/.test(h.line), `Back: 10 has its Back button and the save line (${h.back}, ${h.line})`);

  /* ── C. Forward: 11, now with its book ── */
  await page.goForward();
  await AP.title(page, 'Publish');
  await page.waitForSelector('[data-pub-state="ready"]', { timeout: 8000 });
  h = await head();
  ok(h.head && h.title === 'Publish' && h.back === 'Back' && !h.lost, `Forward: 11 opens with its header (${JSON.stringify(h)})`);

  /* ── D. The A+ page says it; Back changes only &module= (the picture editor) ── */
  await AP.open(page);
  await AP.edit(page, 1);
  await page.click('[data-back]');   // the editor's own Back: a new entry for the page
  await page.waitForSelector('[data-ap-draft]', { timeout: 8000 });
  globalThis.__modes = { genError: { status: 404, error: 'not_found' } };
  await AP.draft(page, null);
  await lost();
  ok(!(await head()).head, 'the A+ page says "Book not found", with no header');
  globalThis.__modes = {};
  await page.goBack();
  const opened = await AP.edReady(page).then(() => true, () => false);
  h = await head();
  ok(/module=/.test(page.url()) && opened && h.head && h.back === 'Back to A+ Content' && h.view === 'Saved Done' && !h.lost, `Back: the picture editor opens with its header, Back, save line and Done (${JSON.stringify(h)})`);

  const errs = st.calls.filter((c) => c.startsWith('ERR'));
  ok(!errs.length, `the mock knew every call (${errs})`);
  AP.allowList(ok);
  return log.join('\n');
};

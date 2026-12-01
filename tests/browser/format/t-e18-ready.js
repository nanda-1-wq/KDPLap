// 08 Format, E18 Part 4 (design 88): the Ready box warns about book parts in the files (book_parts_files:
// on and Final, with their text) that still have [ ] blanks: "N book parts have blanks. They print as they
// are." then one line and "Open in 06" per part. Print and Kindle. A warning only: export works and the 08
// done mark (the Print PDF only) never changes. A Draft part with blanks is not in the files, so it is not
// listed here (the E17 "not ready" box has it). 1287 x 728: the document never scrolls (E17.1).
// Run: tests/browser/run.sh format t-e18-ready.js
const test = async page => {
  const { log, ok } = FM.log();
  const st = globalThis.__store;
  const g = (fn, arg) => page.evaluate(fn, arg);
  const part = (k) => st.parts.find((p) => p.kind === k);
  const ver = (n, content) => ({ id: `9e180000-0000-4000-8000-00000000000${n}`, content, word_count: content.split(/\s+/).filter(Boolean).length });
  const tidy = (t) => t.replace(/ :/g, ':');
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const ACK = 'Thank you to [name], who [what they did].\n\nThank you to [group] and to [name].';
  Object.assign(part('dedication'), { enabled: true, status: 'final', version: ver(1, 'For [name].') });
  Object.assign(part('acknowledgments'), { enabled: true, status: 'final', version: ver(2, ACK) });
  Object.assign(part('preface'), { enabled: true, status: 'final', version: ver(3, 'No blanks here. "[T]he cost [sic] fell."') });
  Object.assign(part('foreword'), { enabled: true, status: 'draft', version: ver(4, 'A draft with [a blank].') });
  st.lastPdf = { created_at: new Date().toISOString(), page_count: 48 };
  st.changed = false;
  const box = '[data-fmt-ready] [data-fmt-blanks]';
  const open = async (w = 1440, h = 1100) => {
    await page.setViewportSize({ width: w, height: h });
    await FM.open(page);
    await page.waitForSelector('[data-fmt-bp-row="dedication"]', { timeout: 10000 });
    await page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return x.build.state === 'ready'; }, null, { timeout: 30000 });
  };
  const lines = async () => (await FM.all(page, `${box} .fmt-parts-line`)).map(tidy).join('|');

  /* ── Print: the box, its words, its lines and links ── */
  await open();
  ok((await FM.txt(page, `${box} strong`)) === '2 book parts have blanks.', `Print: the bold line (${await FM.txt(page, `${box} strong`)})`);
  ok((await FM.txt(page, box)).startsWith('2 book parts have blanks. They print as they are.'), 'Print: "They print as they are."');
  ok(await page.$eval(box, (b) => b.classList.contains('alert-warning') && !!b.querySelector('svg') && b.getAttribute('role') === 'status'), 'amber box with icon and words, role status');
  const L = await lines();
  ok(L === 'Dedication has 1 [ ] blank. Open in 06: Dedication|Acknowledgments has 4 [ ] blanks. Open in 06: Acknowledgments', `lines in book order: ${L}`);
  ok(await page.$$eval(`${box} [data-fmt-open-part]`, (a, ids) => a.length === 2 && a.every((x) => x.getAttribute('href') === `book.html?id=${ids.FB}&step=6&part=${ids[x.dataset.fmtOpenPart]}`),
    { FB, ...Object.fromEntries(st.parts.map((p) => [p.kind, p.id])) }), 'each line links to its part in 06');
  ok(!(await lines()).includes('Preface') && !(await lines()).includes('Foreword'), 'no line for the preface ([T]he, [sic]) or the Draft foreword');
  ok(((await FM.all(page, '[data-fmt-parts-ready] .fmt-parts-line')).map(tidy).join('|')) === 'Foreword is a Draft. Open in 06: Foreword', 'the Draft foreword stays in the E17 "not ready" box');
  const chip = await g(() => (document.querySelector('[data-fmt-tocheck]') || {}).textContent || '');
  ok(/3 things to check/.test(chip), `the "to check" chip counts both boxes (${chip.trim()})`);

  /* ── Warn only: export works, the done mark stays ── */
  ok(await page.$eval('[data-step="8"]', (a) => a.classList.contains('is-done')), 'the 08 done mark: still done (the Print PDF only)');
  await page.click('[data-export]');
  await page.waitForSelector('.fmt-exp[open] [data-pdf]', { timeout: 10000 });
  ok(await page.$eval('.fmt-exp[open] [data-pdf]', (b) => !b.disabled) && await page.$eval('.fmt-exp[open] [data-epub]', (b) => !b.disabled), 'export is not blocked: Print PDF and EPUB buttons work');
  await page.keyboard.press('Escape');
  ok(!st.changed && await page.$eval('[data-step="8"]', (a) => a.classList.contains('is-done')), 'the done mark is unchanged after the Ready box');

  /* ── Kindle: the same box ── */
  await page.click('[data-fmt-mode="kindle"]');
  await page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return x.kb.state === 'ready' && x.kp && x.kp.state().ready; }, null, { timeout: 15000 });
  await page.waitForSelector(box, { timeout: 5000 });
  ok((await FM.txt(page, `${box} strong`)) === '2 book parts have blanks.' && (await lines()) === L, `Kindle: the same box and lines (${await lines()})`);
  // E18.1 item 6 (live note 5): the EPUB has no print, so the Kindle box says the file keeps them.
  ok((await FM.txt(page, box)).startsWith('2 book parts have blanks. They stay in the Kindle file as they are.'), `Kindle: "They stay in the Kindle file as they are." (${await FM.txt(page, box)})`);
  ok(!(await FM.txt(page, box)).includes('print'), 'Kindle: no "print" in the box');
  ok(await page.$eval('[data-step="8"]', (a) => a.classList.contains('is-done')), 'Kindle: the done mark stays');
  await page.click('[data-fmt-mode="print"]');

  /* ── One part, nothing else to check: singular, the short note ── */
  part('foreword').enabled = false;
  part('dedication').version = ver(5, 'For my teachers.');
  await open();
  ok((await FM.txt(page, `${box} strong`)) === '1 book part has blanks.' && (await lines()) === 'Acknowledgments has 4 [ ] blanks. Open in 06: Acknowledgments', `one part: singular (${await lines()})`);
  ok(!(await FM.has(page, '[data-fmt-parts-ready]')) && (await FM.txt(page, '[data-fmt-ready] .fmt-parts-note')) === 'A warning only: you can still export.', 'blanks only: no "not ready" box, the short note');
  ok(!(await FM.has(page, '[data-fmt-ready] .fmt-alert-ok')), 'blanks only: not the green "Ready to export." box');

  /* ── 1287 x 728 with the box: the document never scrolls (E17.1) ── */
  await open(1287, 728);
  await page.waitForSelector(box, { timeout: 5000 });
  let s = await g(() => [document.scrollingElement.scrollHeight, innerHeight]);
  ok(s[0] === s[1], `1287 x 728: scrollHeight === innerHeight (${s})`);
  await g(() => { const c = document.querySelector('.fmt-settings'); c.scrollTop = c.scrollHeight; });
  await page.mouse.move(200, 500);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(300);
  s = await g(() => [window.scrollY, document.scrollingElement.scrollTop]);
  ok(s[0] === 0 && s[1] === 0, `1287 x 728: a wheel at the end of the settings column does not scroll the page (${s})`);
  // The Ready box sits under the preview: scrolled to the end of the preview column, it is in view, and the page stays.
  await g(() => { const c = document.querySelector('.fmt-preview'); c.scrollTop = c.scrollHeight; });
  const pr = await g(() => document.querySelector('.fmt-preview').getBoundingClientRect());
  await page.mouse.move(pr.x + pr.width / 2, pr.y + pr.height / 2);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(300);
  const seen = await g(() => { const b = document.querySelector('[data-fmt-blanks]').getBoundingClientRect(); const c = document.querySelector('.fmt-preview').getBoundingClientRect(); return [b.top >= c.top - 1 && b.bottom <= c.bottom + 1, window.scrollY, document.scrollingElement.scrollTop]; });
  ok(seen[0] && seen[1] === 0 && seen[2] === 0, `1287 x 728: at the end of the preview column the box is in view, the page does not scroll (${seen})`);

  /* ── Filled: the box goes away ── */
  part('acknowledgments').version = ver(6, 'Thank you to Sam, who read every chapter.');
  await open();
  ok(!(await FM.has(page, box)) && await FM.has(page, '[data-fmt-ready] .fmt-alert-ok'), 'all filled: no box, "Ready to export." is back');

  ok(errs.length === 0, `no page errors (${errs.join(' | ')})`);
  return log.join('\n');
};

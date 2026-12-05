// 08 Format, E19 Part 3 (design 89): the References row in BOOK PARTS, in place of the "Notes and references"
// stub (after Acknowledgments, before About the author). A: off (tick box only). B: on with sources in the
// file ("N sources", "1 source", and "Open in 02" to step 2). C: on with no sources (the dashed "No sources"
// pill, "Open in 02", and the Ready box line "References is on, but your book has no sources in 02 Research."
// with its own "Open in 02"; the box says "for now"). With Dedication not ready too, the line joins the box and
// the count goes up. Turning it on rereads export_json (the server's list decides). Before 0040 (no references
// row): no row. 32 px rows, the whole row ticks, the link never ticks; Open in 02 lands on 02 Research.
// Run: tests/browser/run.sh format t-e19-refs.js
const test = async page => {
  const { log, ok } = FM.log();
  const st = globalThis.__store;
  const g = (fn, arg) => page.evaluate(fn, arg);
  const part = (k) => st.parts.find((p) => p.kind === k);
  const REF = '99999999-0000-4000-8000-000000000019';
  const rowSel = '[data-fmt-bp-row="references"]';
  const side = () => page.$eval(`${rowSel} .fmt-bp-side`, (e) => e.innerText.replace(/\s+/g, ' ').trim().replace(/ :/g, ':'));
  const box = () => g(() => { const b = document.querySelector('[data-fmt-parts-ready]'); return b ? b.innerText.replace(/\s+/g, ' ').trim().replace(/ :/g, ':') : null; });
  const quiet = () => page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return !Object.keys(x.bpSave).some((k) => x.bpSave[k].state === 'saving'); }, null, { timeout: 8000 });
  const rows = () => page.$$eval('.fmt-parts > .fmt-row', (r) => r.map((x) => x.firstElementChild ? x.firstElementChild.textContent.trim() : x.textContent.trim()));
  await page.setViewportSize({ width: 1440, height: 1100 });

  /* Before 0040: book_parts_json has no references row, so 08 shows none (the old stub is gone too). */
  await FM.open(page);
  await page.waitForSelector('[data-fmt-bp-row="dedication"]', { timeout: 10000 });
  ok(!(await FM.has(page, rowSel)) && !(await rows()).some((t) => /Notes and references|^References$/.test(t)), 'before 0040: no References row and no stub');

  /* A · off (the 0040 row, after acknowledgments, off for every book). */
  st.parts.splice(st.parts.findIndex((p) => p.kind === 'acknowledgments') + 1, 0, { id: REF, kind: 'references', enabled: false, status: null, version: null });
  st.refs = Array.from({ length: 12 }, (_, i) => `Author ${String.fromCharCode(65 + i)}. (2020). A source.`);
  await FM.open(page);
  await page.waitForSelector(rowSel, { timeout: 10000 });
  const R = await rows();
  const i = R.indexOf('References');
  ok(i > 0 && R[i - 1] === 'Acknowledgments' && R[i + 1] === 'About the author', `89: References after Acknowledgments, before About the author (${R.slice(i - 1, i + 2).join('|')})`);
  ok((await side()) === '' && !(await page.$eval(`${rowSel} input`, (e) => e.checked)), 'A: off, tick box only');
  ok((await box()) === null, 'A: no Ready box line');

  /* Turn it on by clicking the row (the whole row ticks): B · on, 12 sources. */
  await page.click(`${rowSel} .fmt-bp-name`);
  await quiet();
  await page.waitForSelector(`${rowSel} [data-fmt-refs-count]`, { timeout: 8000 });
  const w = st.writes.filter((x) => x.table === 'book_parts').pop();
  ok(w && w.id === REF && JSON.stringify(w.body) === '{"enabled":true}', `the switch writes book_parts.enabled only (${w && JSON.stringify(w.body)})`);
  ok((await side()) === '12 sources Open in 02: References', `B: "12 sources" and Open in 02 (${await side()})`);
  ok(await page.$eval(`${rowSel} [data-fmt-refs-count]`, (e) => e.classList.contains('fmt-bp-books') && !e.classList.contains('fmt-pill')), 'B: the count is quiet text, as Also by');
  const a = await page.$eval(`${rowSel} a.fmt-bp-open`, (e) => [e.getAttribute('href'), e.dataset.fmtGo]);
  ok(a[0] === `?id=${FB}&step=2` && a[1] === '2', `B: Open in 02 goes to step 2 (${a.join(' ')})`);
  ok((await box()) === null, 'B: in the files, no Ready box line');

  /* 1 source. */
  st.refs = ['Brown, P. C. (2014). Make It Stick.'];
  await FM.open(page);
  await page.waitForSelector(`${rowSel} [data-fmt-refs-count]`, { timeout: 8000 });
  ok((await side()) === '1 source Open in 02: References', `B: "1 source" (${await side()})`);

  /* C · on, no sources: the dashed pill, the Ready box line with its Open in 02, "for now". */
  st.refs = [];
  await FM.open(page);
  await page.waitForSelector(`${rowSel} [data-fmt-refs-count]`, { timeout: 8000 });
  ok((await side()) === 'No sources Open in 02: References', `C: "No sources" and Open in 02 (${await side()})`);
  ok(await page.$eval(`${rowSel} [data-fmt-refs-count]`, (e) => e.classList.contains('fmt-pill') && e.classList.contains('is-empty')), 'C: the dashed Empty pill style');
  await page.waitForSelector('[data-fmt-parts-ready]', { timeout: 8000 });
  ok((await box()) === '1 book part is not ready. It is left out of the files for now. References is on, but your book has no sources in 02 Research. Open in 02: References',
    `C: the Ready box (89) (${await box()})`);
  const bl = await page.$eval('[data-fmt-parts-ready] a.fmt-ready-link', (e) => [e.getAttribute('href'), e.dataset.fmtGo]);
  ok(bl[0] === `?id=${FB}&step=2` && bl[1] === '2', `C: the box link goes to step 2 (${bl.join(' ')})`);

  /* With Dedication on and empty: the line joins the same box, the count goes up, book order. */
  part('dedication').enabled = true;
  await FM.open(page);
  await page.waitForSelector('[data-fmt-parts-ready]', { timeout: 8000 });
  ok((await box()) === '2 book parts are not ready. They are left out of the files for now. Dedication is on but empty. Open in 06: Dedication References is on, but your book has no sources in 02 Research. Open in 02: References',
    `C + Dedication: 2 lines, book order (${await box()})`);
  // Without References the box keeps its E17 words.
  part('references').enabled = false;
  await FM.open(page);
  await page.waitForSelector('[data-fmt-parts-ready]', { timeout: 8000 });
  ok((await box()) === '1 book part is not ready. It is left out of the files until it is Final. Dedication is on but empty. Open in 06: Dedication', `Dedication alone: the E17 words stay (${await box()})`);
  part('dedication').enabled = false;
  part('references').enabled = true;

  /* 32 px rows; the link inside never ticks; focus ring on Open in 02. */
  await FM.open(page);
  await page.waitForSelector(`${rowSel} [data-fmt-refs-count]`, { timeout: 8000 });
  const h = await page.$eval(rowSel, (e) => Math.round(e.getBoundingClientRect().height));
  ok(h === 32, `the row is 32 px (${h})`);
  await g(() => document.querySelector('[data-fmt-bp-row="references"] a.fmt-bp-open').focus());
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const ring = await g(() => { const e = document.activeElement; const s = getComputedStyle(e); return [e.dataset.fmtGo, s.outlineStyle, s.outlineWidth, s.outlineOffset]; });
  ok(ring[0] === '2' && ring[1] === 'solid' && ring[2] === '2px' && ring[3] === '2px', `Open in 02: focus ring 2 px, offset 2 px (${ring.join(' ')})`);
  const n = st.writes.filter((x) => x.table === 'book_parts').length;
  await page.click(`${rowSel} a.fmt-bp-open`);
  await page.waitForURL(/[?&]step=2\b/, { timeout: 8000 }).catch(() => {});
  ok(/[?&]step=2\b/.test(page.url()) && st.writes.filter((x) => x.table === 'book_parts').length === n, `Open in 02: step 2, the switch untouched (${page.url().split('?')[1]})`);
  return log.join('\n');
};

// v3 stage 3 Part 10: Mark as OK at its edges. Must-fix rules never have it (alt text, a picture gone from Uploads, words
// on a picture without the tick); the note of a page picture has none; 100 marks is the most (0043); offline and a save
// that failed keep the mark until it is saved; "Keep mine" after another tab saved keeps the marks of this tab.
const test = async page => {
  const { log, ok } = AP.log(), st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  const MUST = ['alt_missing', 'alt_long', 'picture_missing', 'no_words', 'file_size', 'text_on_picture'];
  const row = (rule) => page.$$eval(`[data-ap-found] [data-ap-rule="${rule}"]`, (a) => a.map((e) => ({ kind: e.dataset.apKind, mark: !!e.querySelector('[data-ap-mark]'), words: e.querySelector('.ap-rule-w').textContent })));

  /* ── A. Must-fix rules, and the page picture ── */
  const pg = AP.asset(4, 'book', 'Page spread'), layer = { id: 1, type: 'image', name: 'Page spread', asset: pg.id, natW: 600, natH: 400, transparent: false, x: 0, y: 0, w: 600, h: 400, px: 0, py: 0, pw: 600, ph: 400,
    flipH: false, flipV: false, bri: 100, con: 100, sat: 100, blur: 0, op: 100, rot: 0, locked: false, hidden: false, noExport: false };
  st.d.uploads = [pg];
  await AP.mods(page, [
    AP.mod('single_left', 1, {}, [AP.good(600, 600, { alt: '' })]),
    AP.mod('single_left', 2, {}, [{ alt: 'A picture', own: { asset: AP.asset(7, 'upload', 'Gone').id, name: 'Gone.png', no_words_at: '2026-12-01T10:00:00Z', crop: { x: 0, y: 0, w: 400, h: 400 } } }]),
    AP.mod('single_right', 3, {}, [{ alt: 'Two pages of the book', layers: [layer], made: { template: 'page_spread', key: 'k' } }])
  ]);
  const all = await page.$$eval('[data-ap-found] > li', (a) => a.map((e) => [e.dataset.apRule, e.dataset.apKind, !!e.querySelector('[data-ap-mark]')]));
  ok(all.some((r) => r[0] === 'alt_missing') && all.some((r) => r[0] === 'picture_missing') && all.filter((r) => MUST.includes(r[0])).every((r) => r[1] === 'red' && !r[2]), `a rule that must be fixed has no Mark as OK (${JSON.stringify(all)})`);
  const p = await row('page_picture');
  ok(p.length === 1 && p[0].kind === 'note' && !p[0].mark && p[0].words === 'Module 03 picture shows a page of your book. Its small text can be hard to read on phones, and KDP may reject it.' , `the note of a page picture, with no button (${JSON.stringify(p)})`);

  /* ── B. Offline: the mark waits, then it is saved ── */
  await AP.mods(page, [AP.mod('standard_text', 1, { text: { heading: 'Get Your Copy', body: 'Plain words.' } }), AP.mod('standard_text', 2, { text: { heading: 'Buy Now', body: 'Plain words.' } })]);
  await page.context().setOffline(true);
  await page.click('[data-ap-mark^="buy|mod-1"]');
  await AP.saved(page, 'offline');
  ok((await page.$$('[data-ap-kind="marked"]')).length === 1 && st.d.row.marks.length === 0, 'offline: marked here, not saved yet');
  await page.context().setOffline(false);
  await AP.saved(page);
  ok(st.d.row.marks.length === 1, 'back online: saved');

  /* ── C. A save that failed ── */
  globalThis.__modes.saveFail = 1;
  await page.click('[data-ap-unmark]');
  await AP.saved(page, 'error');
  ok(st.d.row.marks.length === 1 && !(await page.$('[data-ap-kind="marked"]')), 'Undo with a failed save: open here, "Not saved" in the header');
  await page.click('[data-view-save] button');
  await AP.saved(page);
  ok(st.d.row.marks.length === 0, 'Retry saves it');

  /* ── D. Another tab saved first: Keep mine keeps the mark ── */
  st.d.row.rev += 1;
  await page.click('[data-ap-mark^="buy|mod-2"]');
  await AP.dialog(page, 'conflict');
  await page.click('dialog[data-ap-dialog="conflict"] [data-ap-keep-mine]');
  await AP.gone(page);
  await AP.saved(page);
  ok(st.d.row.marks.length === 1 && st.d.row.marks[0].module === 'mod-2' && (await page.$$('[data-ap-kind="marked"]')).length === 1, 'Keep mine: the mark of this tab is saved');

  /* ── E. 100 marks is the most ── */
  // 5 modules of Three Images; every picture has 8 texts that break one rule each: 120 marks could be made.
  const T = (id, k) => ({ id, type: 'text', src: null, text: `Buy now ${'abcdefghij'[k % 10]}${'klmnopqrst'[id]}${'uvwxyz'[Math.floor(k / 10)]}`, x: 10, y: id * 30, w: 280, size: 28, color: '#FFFFFF', font: 'Inter', weight: 400 });
  let k = 0;
  const mods = [1, 2, 3, 4, 5].map((n) => AP.mod('three_images', n, {}, [0, 1, 2].map(() => { k++; return { bg: '#14213D', alt: 'Words on blue', layers: Array.from({ length: 8 }, (_, i) => T(i + 1, k)) }; })));
  await AP.mods(page, mods);
  const n = await page.$$eval('[data-ap-mark]', (a) => a.length);
  const marks = await page.evaluate(() => {
    const d = window.kdpAplusPage._debug(), R = window.kdpAplusRules;
    let m = [];
    for (const f of d.findings.filter((x) => x.markable)) { const next = R.addMark(m, f); if (!next) break; m = next; }
    return m;
  });
  ok(n === 120 && marks.length === 100, `${n} rows can be marked; the rules stop at ${marks.length}`);
  st.d.row.marks = marks;
  await AP.open(page);
  ok((await page.$$('[data-ap-mark]')).length === 20 && (await page.$$('[data-ap-unmark]')).length === 100, '100 marked, 20 open');
  st.writes.length = 0;
  await page.click('[data-ap-mark]');
  const line = await AP.txt(page, '[data-ap-rule-full]');
  ok(line === 'This page has 100 marks as OK, the most it can keep. Undo one, or change the text.' && (await AP.status(page)) === line && /^data-ap-mark=/.test(await AP.focused(page)), `the 101st: a red line in the row, said once, the focus stays (${line})`);
  await page.waitForTimeout(900);
  ok(AP.writes('book_aplus').length === 0, 'nothing is saved');
  await page.click('[data-ap-unmark]');
  await AP.saved(page);
  ok(st.d.row.marks.length === 99 && !(await page.$('[data-ap-rule-full]')), 'Undo makes room, and the line goes');
  await page.click('[data-ap-mark]');
  await AP.saved(page, 'saved');
  await page.waitForFunction(() => !window.kdpAplusPage._debug().dirty);
  ok((await page.$$('[data-ap-unmark]')).length === 100, 'and another one can be marked');
  AP.allowList(ok);
  return log.join('\n');
};

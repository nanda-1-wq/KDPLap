// 55 F: Mark as OK, Undo, 23505, the errors, an issue back after a text change.
const test = async page => {
  const { log, ok } = QC.log();
  const st = globalThis.__store;
  const COPY = 'Marked as OK. It stays hidden while this text stays the same.';
  const fresh = () => page.$$eval('#qc-g1 .qc-it', (r) => r.length);
  await page.setViewportSize({ width: 1440, height: 1200 });

  // G3 K14: 3 copies of one link in one section share one mark. The words count the places it hides.
  const s32 = st.section('3.2');
  const before = s32.version;
  const LINK = 'https://example.com/study-tips';
  st.edit(s32, `${before.content}\n\nRead more at ${LINK} today.\n\nThe list is on ${LINK} now.\n\nPrint ${LINK} for later.`);
  await QC.open7(page);
  await QC.run(page);
  const warned = await QC.txt(page, '.qc-verdict strong');
  await page.click('#qc-g7 .qc-it:first-child [data-ok]');
  await page.waitForFunction(() => { const b = document.querySelector('[data-justok] [data-undo]'); return b && !b.disabled; }, null, { timeout: 3000 });
  const line3 = await QC.txt(page, '[data-justok] .qc-ok-line');
  ok(line3 === 'Marked as OK in all 3 places. They stay hidden while this text stays the same. Undo' && st.dismissed.length === 1 && !(await page.$('#qc-g7 .qc-it')), `3 places, the line: ${line3}`);
  const verdict3 = await QC.txt(page, '.qc-box.is-success .qc-sub');
  ok(warned === 'Ready for Format, with 3 warnings' && verdict3 === 'No problems found in 30 sections. 3 issues are marked as OK.', `3 places, the verdict: ${warned} -> ${verdict3}`);
  const side3 = await page.$eval('[data-marked]', (c) => ({ label: c.querySelector('.chip-label').textContent, rows: [...c.querySelectorAll('.qc-tx')].map((x) => x.textContent), undo: c.querySelector('[data-undo]').getAttribute('aria-label') }));
  ok(side3.label === 'MARKED AS OK · 3' && side3.rows.length === 1 && side3.rows[0].endsWith('Paperback readers cannot click it. · 3 places') && side3.undo === 'Undo, 3 places', `3 places, the aside: ${JSON.stringify(side3)}`);
  // Two places read "both" (owner, STOP 7).
  st.runs = []; st.dismissed = []; st.writes = [];
  st.edit(s32, `${before.content}\n\nRead more at ${LINK} today.\n\nThe list is on ${LINK} now.`);
  await QC.open7(page);
  await QC.run(page);
  await page.click('#qc-g7 .qc-it:first-child [data-ok]');
  await page.waitForFunction(() => { const b = document.querySelector('[data-justok] [data-undo]'); return b && !b.disabled; }, null, { timeout: 3000 });
  const line2 = await QC.txt(page, '[data-justok] .qc-ok-line');
  ok(line2 === 'Marked as OK in both places. They stay hidden while this text stays the same. Undo', `2 places, the line: ${line2}`);
  s32.version = before;
  st.runs = []; st.dismissed = []; st.writes = [];

  st.sample();
  await QC.open7(page);
  await QC.run(page);
  const items = st.writes.find((w) => w.table === 'qc_runs').body.results.items;
  const first = items.find((x) => x.g === 1);
  const total = items.length;
  const label = (await QC.txt(page, '#qc-g1 .qc-it:first-child .qc-sec'));
  const n1 = await fresh();

  // The row hides at once, before the insert answers.
  globalThis.__modes.okSlow = 400;
  await page.click('#qc-g1 .qc-it:first-child [data-ok]');
  await page.waitForSelector('[data-justok]', { timeout: 1000 });
  ok(await fresh() === n1 - 1, 'the row hides at once');
  ok((await QC.txt(page, '[data-justok] .qc-ok-line')) === `${COPY} Undo`, `owner copy: ${await QC.txt(page, '[data-justok] .qc-ok-line')}`);
  ok((await QC.txt(page, '[data-justok] .qc-ok-was')).startsWith(`${label} · `), 'the line names the issue');
  ok(await page.$eval('[data-justok] [data-undo]', (b) => b.disabled), 'Undo waits for the save');
  ok(await page.evaluate(() => document.activeElement.hasAttribute('data-justok')), 'focus stays on the row');
  globalThis.__modes.okSlow = 0;
  await page.waitForFunction(() => { const b = document.querySelector('[data-justok] [data-undo]'); return b && !b.disabled; }, null, { timeout: 3000 });
  ok(await page.evaluate(() => document.activeElement.hasAttribute('data-undo')), 'focus moves to Undo');

  // What was sent.
  const sent = st.writes.find((w) => w.table === 'qc_dismissed').body;
  ok(sent.book_id === QB && sent.rule === first.rule && sent.issue_key === first.key && sent.section_id === first.section_id, `row sent: ${JSON.stringify(sent)}`);
  ok(sent.label === `${label} · ${first.message}` && !('user_id' in sent), `label: ${sent.label}`);

  // The verdict and the chip move, the aside lists it.
  ok((await QC.txt(page, '.qc-verdict strong')) === `Ready for Format, with ${total - 1} warnings`, 'the verdict counts one less');
  ok(new RegExp(`^1 Complete ${n1 - 1} to check$`).test(await QC.txt(page, '[data-group="1"]')), 'the chip counts one less');
  ok((await QC.txt(page, '[data-marked] .chip-label')) === 'MARKED AS OK · 1', 'aside: MARKED AS OK · 1');
  ok((await QC.txt(page, '[data-marked] .qc-note')) === 'These stay hidden on the next run. You can bring them back.', 'aside note');
  ok((await QC.txt(page, '[data-marked] .qc-it')) === `${label} · ${first.message} Undo` && !(await page.$('[data-marked] [data-undo][aria-label]')), 'aside row has Undo (one place: no count)');

  // A Mark as OK never makes the run out of date, and stays hidden on the next run.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.qc-verdict', { timeout: 10000 });
  ok(await QC.has(page, '.qc-verdict') && !(await page.$('.qc-groups.is-old')), 'a reload: still current');
  ok(!(await page.$('[data-justok]')), 'a reload: the line is gone, the row stays hidden');
  ok(await fresh() === n1 - 1, 'a reload: one row less');
  await QC.run(page);
  ok((await QC.txt(page, '[data-marked] .chip-label')) === 'MARKED AS OK · 1', 'the next run keeps it hidden');

  // Undo from the aside brings it back.
  await page.click('[data-marked] [data-undo]');
  await page.waitForFunction(() => !document.querySelector('[data-marked]'), null, { timeout: 3000 });
  ok(st.dismissed.length === 0, 'Undo deletes the row');
  ok(await fresh() === n1, 'Undo: the row is back');
  ok((await QC.txt(page, '.qc-verdict strong')) === `Ready for Format, with ${total} warnings`, 'Undo: the verdict is back');

  // Undo from the inline line.
  await page.click('#qc-g1 .qc-it:first-child [data-ok]');
  await page.waitForFunction(() => { const b = document.querySelector('[data-justok] [data-undo]'); return b && !b.disabled; }, null, { timeout: 3000 });
  await page.click('[data-justok] [data-undo]');
  await page.waitForFunction(() => !document.querySelector('[data-justok]'), null, { timeout: 3000 });
  ok(await page.evaluate(() => document.activeElement.hasAttribute('data-ok')), 'inline Undo: focus back on Mark as OK');

  // G3 K16: Undo from the aside with the row's group closed: the group opens, the focus lands on the row.
  const ref = await page.$eval('#qc-g1 .qc-it:first-child [data-ok]', (b) => b.dataset.ok);
  await page.click('#qc-g1 .qc-it:first-child [data-ok]');
  await page.waitForFunction(() => { const b = document.querySelector('[data-marked] [data-undo]'); return b && !b.disabled; }, null, { timeout: 3000 });
  await page.click('[data-group="1"]');
  await page.waitForSelector('[data-group="1"][aria-expanded="false"]', { timeout: 3000 });
  await page.focus('[data-marked] [data-undo]');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !document.querySelector('[data-marked]'), null, { timeout: 3000 });
  const at = await page.evaluate(() => ({ open: document.querySelector('[data-group="1"]').getAttribute('aria-expanded'), ok: document.activeElement.dataset.ok || document.activeElement.tagName }));
  ok(at.open === 'true' && at.ok === ref, `aside Undo, group closed: it opens, focus on the row's Mark as OK: ${JSON.stringify(at)}`);
  if (at.open !== 'true') await page.click('[data-group="1"]');

  // 23505: another tab marked it first. It counts as done, and Undo works.
  globalThis.__modes.okRace = true;
  await page.click('#qc-g1 .qc-it:first-child [data-ok]');
  await page.waitForFunction(() => { const b = document.querySelector('[data-justok] [data-undo]'); return b && !b.disabled; }, null, { timeout: 3000 });
  ok(!(await page.$('.qc-row-err')), '23505 is done, not an error');
  await page.click('[data-justok] [data-undo]');
  await page.waitForFunction(() => !document.querySelector('[data-justok]'), null, { timeout: 3000 });
  ok(st.dismissed.length === 0, '23505: Undo deletes the row the other tab made');

  // An error puts the row back.
  globalThis.__modes.okFail = 1;
  await page.click('#qc-g1 .qc-it:first-child [data-ok]');
  await page.waitForSelector('.qc-row-err', { timeout: 3000 });
  ok(await fresh() === n1, 'error: the row is back');
  ok((await QC.txt(page, '.qc-row-err')) === "We couldn't save that. Try again.", `error text: ${await QC.txt(page, '.qc-row-err')}`);
  ok(!(await page.$('[data-justok]')), 'error: no Marked as OK line');
  ok(await page.$eval('.qc-row-err', (e) => e.getAttribute('role') === 'alert'), 'error is an alert');
  ok(await page.evaluate(() => document.activeElement.hasAttribute('data-ok')), 'error: focus back on Mark as OK');

  // The limit.
  globalThis.__modes.okLimit = true;
  await page.click('#qc-g1 .qc-it:first-child [data-ok]');
  await page.waitForFunction(() => /500/.test((document.querySelector('.qc-row-err') || {}).textContent || ''), null, { timeout: 3000 });
  ok(await fresh() === n1 && !(await page.$('[data-justok]')), 'limit: the row is back, nothing is marked');
  ok((await QC.txt(page, '.qc-row-err')) === 'This book has reached 500 marks as OK. Marks from earlier versions of your text count too. Undo a mark, then try again.', `limit text: ${await QC.txt(page, '.qc-row-err')}`);
  globalThis.__modes.okLimit = false;

  // A failed Undo keeps it marked.
  await page.click('#qc-g1 .qc-it:first-child [data-ok]');
  await page.waitForFunction(() => { const b = document.querySelector('[data-justok] [data-undo]'); return b && !b.disabled; }, null, { timeout: 3000 });
  globalThis.__modes.undoFail = 1;
  await page.click('[data-justok] [data-undo]');
  await page.waitForSelector('[data-justok] .qc-row-err', { timeout: 3000 });
  ok(await QC.has(page, '[data-justok]') && st.dismissed.length === 1, 'a failed Undo keeps it marked');
  await page.click('[data-justok] [data-undo]');
  await page.waitForFunction(() => !document.querySelector('[data-justok]'), null, { timeout: 3000 });

  // Marked, then the text changes: a new version gives a new key, so it comes back.
  await page.click('#qc-g1 .qc-it:first-child [data-ok]');
  await page.waitForFunction(() => { const b = document.querySelector('[data-justok] [data-undo]'); return b && !b.disabled; }, null, { timeout: 3000 });
  const was = st.dismissed[0];
  const s = st.sections().find((x) => x.id === first.section_id);
  st.edit(s, s.version.content + ' A changed spot.');
  await QC.open7(page);
  await QC.run(page);
  ok(st.dismissed.includes(was), 'the old row stays in the table (R7)');
  ok(await fresh() === n1, 'the text changed: the issue is back');
  ok(!(await page.$('[data-marked]')), 'an old dismissal is not listed');

  // Mark the last open issues: the verdict turns to all pass, with the count of marks.
  const left = () => page.$$eval('[data-ok]', (b) => b.length);
  for (const g of [2, 3, 5, 7]) {
    if ((await page.$eval(`[data-group="${g}"]`, (b) => b.getAttribute('aria-expanded'))) !== 'true') await page.click(`[data-group="${g}"]`);
  }
  for (let i = 0; i < 20 && (await left()) > 0; i++) {
    const n = st.dismissed.length;
    await page.click('[data-ok]');
    for (let k = 0; k < 40 && st.dismissed.length === n; k++) await page.waitForTimeout(25);
    await page.waitForTimeout(30);
  }
  await page.waitForSelector('.qc-box.is-success', { timeout: 3000 });
  ok(/^No problems found in 30 sections\. \d+ issues are marked as OK\.$/.test(await QC.txt(page, '.qc-box.is-success .qc-sub')), `55 E with marks: ${await QC.txt(page, '.qc-box.is-success .qc-sub')}`);
  ok(/^MARKED AS OK · \d+$/.test(await QC.txt(page, '[data-marked] .chip-label')), 'the aside lists them');
  ok((await page.$$('[data-justok]')).length > 0, 'the lines stay until the page is left');

  if (st.calls.some((c) => c.startsWith('ERR'))) log.push('FAIL mock error: ' + st.calls.filter((c) => c.startsWith('ERR')).join(' | '));
  return log.join('\n');
};

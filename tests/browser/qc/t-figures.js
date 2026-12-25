// v4 Create image, Part 7 (design 100c S12): the rows of 07 for a figure. Their group and words, Mark as OK with its
// return, the three rules with no Mark as OK (0045 refuses them), hostile words, what a saved run holds, 900 px.
const test = async page => {
  const { log, ok } = QC.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  st.clean();
  await QC.open7(page);
  const T = (o, origin) => QC.token(page, o, origin);
  const put = (n, ...tokens) => { const s = st.section(n); st.edit(s, `${s.plain || (s.plain = s.version.content)}\n\n${tokens.join('\n\n')}\n\nThe last words of this section.`); return s; };
  const items = () => st.runs[0].results.items;
  const fig = () => items().filter((x) => x.rule.startsWith('figure_') || /^Figure /.test(x.message));
  const say = (l) => l.map((x) => `${x.rule}: ${x.message}`).join(' | ');
  const rowOf = (x) => `[data-item="${items().indexOf(x)}"]`;
  const openGroup = async (g) => { if ((await page.$eval(`[data-group="${g}"]`, (b) => b.getAttribute('aria-expanded'))) !== 'true') await page.click(`[data-group="${g}"]`); };
  const undoReady = () => page.waitForFunction(() => { const b = document.querySelector('[data-justok] [data-undo]'); return b && !b.disabled; }, null, { timeout: 3000 });

  /* ── The first visit: group 1 says that it reads the figures ── */
  const first = await QC.all(page, '.qc-first li');
  ok(first.some((t) => t.includes('Complete. Sections not Final, empty, still "Needs review", or far under target, and figures that are not finished.')), `the first visit list, item 1: ${first[0]}`);

  /* ── A good figure gives no row ── */
  const good = await T({ items: ['Sit tall', 'Lift your shoulders', 'Roll them back'], caption: 'Three moves' });
  put('1.1', good);
  await QC.run(page);
  ok(items().length === 0, `a good figure: no row (${say(items())})`);

  /* ── Every rule: its group and its words ── */
  const numbers = { type: 'numbers', items: [{ value: '412', label: 'People asked' }, { value: '80%', label: 'Felt better' }, { value: '6 weeks', label: 'How long' }], caption: 'In numbers' };
  put('1.1', good, await T(numbers));                                                          // 1.2
  put('1.2', await T({ items: ['Sit tall', '', ''] }));                                        // 1.3
  put('2.1', await T({ items: ['Sit tall', 'Breathe out'], alt: '' }));                        // 2.1
  put('2.2', '{{figure:a.bm90IGEgZmlndXJl}}');                                                 // 2.2
  put('3.1', await T({ items: ['Sit tall', 'Lift both of your shoulders up to the ears'] }));  // 3.1: 42 characters
  put('3.2', good, good, good, good, good, good);                                              // 3.2 to 3.7
  put('4.1', await T({ items: ['Sit tall 🙂', 'Breathe out 🙂'] }));                            // 4.1
  await QC.open7(page);
  await QC.run(page);
  const want = [
    [1, 'figure_empty_label', 'Figure 1.3: Step 2 is empty, and 1 more. Fill them in.'],
    [1, 'figure_alt', 'Figure 2.1 has no alt text. Write what it shows. It is read aloud on Kindle.'],
    [1, 'figure_unreadable', "Figure 2.2 can't be shown, so it does not print. Remove it, and make it again."],
    [2, 'figure_no_source', 'Figure 1.2: no source for "412" in Value 1, and 2 more. Add a source in 02 Research, or change the number.'],
    [1, 'figure_label_long', 'Figure 3.1: Step 2 is over 40 characters. Make it shorter.'],
    [1, 'figure_many', 'This section has 6 figures. Keep 5 or fewer: move one to another section, or remove one.'],
    [7, 'emoji', 'Figure 4.1: an emoji in Step 1, and 1 more. They print as empty boxes. Use words.']
  ];
  for (const [g, rule, message] of want) {
    const x = fig().filter((i) => i.rule === rule);
    ok(x.length === 1 && x[0].g === g && x[0].message === message, `${rule}, group ${g}: ${x.map((i) => `${i.g} ${i.message}`).join(' | ')}`);
    if (!x.length) continue;
    await openGroup(g);
    const row = await page.$eval(rowOf(x[0]), (e) => ({ text: e.querySelector('.qc-tx').textContent.trim(), marks: !!e.querySelector('[data-ok]'), open: e.querySelector('[data-open]').textContent.trim(), sec: e.querySelector('.qc-sec').textContent.trim() }));
    const can = ['figure_no_source', 'figure_label_long', 'figure_many', 'emoji'].includes(rule);
    ok(row.text.startsWith(message) && row.open === 'Open in 06' && /^\d\.\d /.test(row.sec), `${rule}, on the page: ${JSON.stringify(row)}`);
    ok(row.marks === can, `${rule}: Mark as OK ${can ? 'stands there' : 'is not there'}`);
  }
  ok(fig().length === want.length, `one row for each figure and problem: ${fig().length}`);
  ok(/warning/.test(await QC.txt(page, '.qc-verdict strong')), `warnings, never a block: ${await QC.txt(page, '.qc-verdict strong')}`);
  const saved = JSON.stringify(st.writes.filter((w) => w.table === 'qc_runs').pop().body);
  ok(!/\{\{figure/.test(saved) && !saved.includes('bm90IGEg'), 'the saved run never holds the code of a figure');
  ok(!/\{\{figure/.test(await page.$eval('[data-qc]', (e) => e.innerHTML)), 'nor does the page');
  ok(await page.$$eval('.qc-it button, .qc-it a', (l) => l.filter((b) => b.getClientRects().length).every((b) => b.getBoundingClientRect().height >= 44)), 'every button of a row is 44 px high');

  /* ── Mark as OK: the figure's words, then its return ── */
  const src = () => fig().find((x) => x.rule === 'figure_no_source');
  const key = src().key;
  await page.click(`${rowOf(src())} [data-ok]`);
  await undoReady();
  ok((await QC.txt(page, '[data-justok] .qc-ok-line')) === 'Marked as OK. It stays hidden while this figure stays the same. Undo', `the line: ${await QC.txt(page, '[data-justok] .qc-ok-line')}`);
  ok(st.dismissed.length === 1 && st.dismissed[0].issue_key === key && !/\{\{/.test(JSON.stringify(st.dismissed)), 'one mark is saved, with no code of a figure in it');
  await page.click(`${rowOf(fig().find((x) => x.rule === 'figure_many'))} [data-ok]`);
  await page.waitForFunction(() => [...document.querySelectorAll('[data-justok]')].length === 2 && [...document.querySelectorAll('[data-justok] [data-undo]')].every((b) => !b.disabled), null, { timeout: 3000 }).catch(() => {});
  const oks = await QC.all(page, '[data-justok] .qc-ok-line');
  ok(oks.includes('Marked as OK. It stays hidden while the number of figures stays the same. Undo'), `figure_many: the line speaks of the number of figures (${oks.join(' | ')})`);

  // A figure above it: its number moves on, the mark stays.
  const s11 = st.section('1.1');
  st.edit(s11, `${good}\n\n${s11.version.content}`);
  await QC.open7(page);
  await QC.run(page);
  const counted = await QC.txt(page, '[data-marked]');
  const live = () => page.$$eval('.qc-it[data-item] .qc-tx', (l) => l.map((e) => e.textContent.trim()));
  for (const g of [1, 2, 7]) await openGroup(g).catch(() => {});
  ok(!(await live()).some((t) => /no source for "412"/.test(t)) && /Figure 1\.3: no source|412/.test(counted), `another number of the same figure: still marked (${counted.slice(0, 140)})`);
  // The figure changes: the row is back.
  st.edit(s11, `${s11.plain}\n\n${good}\n\n${await T({ ...numbers, items: [{ value: '412', label: 'People asked' }, { value: '90%', label: 'Felt better' }, { value: '6 weeks', label: 'How long' }] })}`);
  await QC.open7(page);
  await QC.run(page);
  await openGroup(2);
  ok((await live()).some((t) => t.startsWith('Figure 1.2: no source for "412" in Value 1, and 2 more.')), 'a changed figure: the row is back');
  // The seventh figure: the row of figure_many is back.
  put('3.2', good, good, good, good, good, good, good);
  await QC.open7(page);
  await QC.run(page);
  await openGroup(1);
  ok((await live()).some((t) => t.startsWith('This section has 7 figures.')), 'one more figure: the row of the section is back');

  /* ── Hostile words are words ── */
  const bad = '<img src=x onerror="window.__hit=1">';
  put('4.1', await T({ items: ['Sit tall', `${bad} and 5123 more`], caption: bad }));
  await QC.open7(page);
  await QC.run(page);
  for (const g of [1, 2]) await openGroup(g);
  ok(fig().some((x) => x.rule === 'figure_no_source' && x.message.includes('"5123" in Step 2')) && !(await page.$('.qc-groups img')) && !(await page.evaluate(() => window.__hit)), 'HTML in a label stays text');

  /* ── 900 px ── */
  await page.setViewportSize({ width: 900, height: 900 });
  ok(await QC.noScroll(page), '900 px: no sideways scroll');
  ok(await page.$$eval('.qc-it[data-item]', (l) => l.filter((e) => e.getClientRects().length).every((e) => e.scrollWidth <= e.clientWidth + 1)), '900 px: no row is cut');
  return log.join('\n');
};

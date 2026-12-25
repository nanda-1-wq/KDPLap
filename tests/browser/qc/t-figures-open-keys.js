// v4 Create image, Part 7, "Open in 06" with the keyboard only: Previous and Next through text rows and figure rows, a
// held Enter, a spot that moved, a spot that is gone, a figure with typing above it, a locked section, 900 px.
const test = async page => {
  const { log, ok } = QC.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  st.clean();
  await QC.open7(page);
  const T = (o, origin) => QC.token(page, o, origin);
  const smile = await T({ items: ['Sit tall', 'Lift both shoulders 🙂'] });
  const good = await T({ items: ['Sit tall', 'Breathe out'] });
  const base = Object.fromEntries(['1.1', '1.2', '2.1'].map((n) => [n, st.section(n).version.content]));
  const lines = (n) => base[n].split('\n\n');
  const at = (n, i, ...blocks) => { const l = lines(n); l.splice(i, 0, ...blocks); return l.join('\n\n'); };
  // Group 7: a link, a figure with an emoji, another link in one section; then a figure in the next section.
  st.edit(st.section('1.1'), at('1.1', 5, 'See https://one.example/a first.', good, smile, 'Then see https://two.example/b last.'));
  st.edit(st.section('1.2'), at('1.2', 7, smile));
  st.edit(st.section('2.1'), at('2.1', 6, smile));
  await QC.run(page);
  const items = st.runs[0].results.items;
  const list = items.filter((x) => x.g === 7 && x.section_id);
  ok(list.map((x) => x.rule).join() === 'web_link,emoji,web_link,emoji,emoji', `the rows of the group: ${list.map((x) => x.rule).join()}`);
  const saves = () => st.writes.filter((w) => w.fn === 'save_version' || w.table === 'section_drafts').length;
  const doc = () => page.$eval('[data-editor]', (e) => kdpMarkdown.fromDom(e));
  const spot = () => page.evaluate(() => { const h = CSS.highlights.get('qc-spot'); return h ? [...h].map((r) => r.toString()).join('|') : null; });
  const barWaits = (s) => page.waitForFunction((t) => document.querySelector('[data-qc-bar]').innerText.includes(t), s, { timeout: 6000 });
  // Twice: 06 reads a section that was open before again, and builds its editor anew.
  const picked = async (i) => { await once(i); await page.waitForTimeout(250); await once(i); };
  const once = (i) => page.waitForFunction((n) => { const ed = document.querySelector('[data-editor]'); return ed && kdpFigureElement.all(ed).indexOf(kdpFigureElement.picked(ed)) === n && document.activeElement === ed && /Selected/.test(document.querySelector('[data-live]').textContent); }, i, { timeout: 6000 }).catch(() => {});
  const openGroup = async (g) => { if ((await page.$eval(`[data-group="${g}"]`, (b) => b.getAttribute('aria-expanded'))) !== 'true') await page.click(`[data-group="${g}"]`); };
  const lost = () => page.$eval('[data-qc-lost]', (e) => !e.hidden);
  /** Focuses "Open in 06" of a row and presses Enter. */
  const openByKey = async (x) => { await openGroup(x.g); await page.focus(`[data-item="${items.indexOf(x)}"] [data-open]`); await page.keyboard.press('Enter'); };

  /* ── Keyboard only: open, Next, Next, Previous ── */
  await openByKey(list[1]);
  await picked(1);
  let p = await QC.picked(page);
  ok(p.at === 1 && p.focus && p.look && p.seen, `Enter on Open in 06: the figure is selected (${JSON.stringify({ at: p.at, focus: p.focus, seen: p.seen })})`);
  ok((await doc()) === st.section('1.1').version.content, 'the text is as it was');
  // The bar is behind the editor in the Tab order: Shift and Tab goes back to it.
  const toBar = async (sel) => { for (let i = 0; i < 40; i++) { if (await page.evaluate((s) => document.activeElement.matches(s), sel)) return i; await page.keyboard.press('Shift+Tab'); } return -1; };
  ok((await toBar('[data-qc-next]')) > 0, 'Shift and Tab reaches Next issue');
  await page.keyboard.press('Enter');
  await barWaits('issue 3 of 5');
  await page.waitForFunction(() => CSS.highlights.has('qc-spot'), null, { timeout: 4000 });
  p = await QC.picked(page);
  ok((await spot()) === list[2].quote && !p.look && !p.focus, `Next, a text row: its words are marked, and no figure looks selected (${await spot()})`);
  await page.focus('[data-qc-next]');
  await page.keyboard.press('Enter');
  await barWaits('issue 4 of 5');
  await picked(0);
  p = await QC.picked(page);
  ok(p.at === 0 && p.focus && p.look && p.seen && page.url().includes(`section=${list[3].section_id}`) && (await spot()) === null, 'Next, a figure in another section: selected, seen, and no text mark is left');
  await toBar('[data-qc-next]');
  await page.keyboard.press('Enter');
  await barWaits('issue 5 of 5');
  await page.waitForFunction((id) => location.search.includes(`section=${id}`), list[4].section_id, { timeout: 6000 });
  await picked(0);
  await page.waitForTimeout(200);
  p = await QC.picked(page);
  ok(p.at === 0 && p.focus && p.look && p.seen, 'Next, the last issue: the figure keeps the focus, although Next is off now');
  await toBar('[data-qc-prev]');
  await page.keyboard.press('Enter');
  await barWaits('issue 4 of 5');
  await picked(0);
  await page.focus('[data-qc-prev]');
  await page.keyboard.press('Enter');
  await barWaits('issue 3 of 5');
  await page.waitForFunction(() => CSS.highlights.has('qc-spot'), null, { timeout: 6000 });
  ok((await spot()) === list[2].quote, 'Previous, back over the section: the text row');
  await page.focus('[data-qc-prev]');
  await page.keyboard.press('Enter');
  await barWaits('issue 2 of 5');
  await picked(1);
  p = await QC.picked(page);
  ok(p.at === 1 && p.focus && p.seen, 'Previous again, in the same section: the figure is selected');

  /* ── A held Enter ── */
  await page.focus('[data-qc-next]');
  await page.click('[data-qc-prev]');
  await barWaits('issue 1 of 5');
  await page.focus('[data-qc-next]');
  await page.keyboard.down('Enter');
  await picked(1);
  for (let i = 0; i < 4; i++) await page.keyboard.down('Enter');   // the key repeats
  await page.keyboard.up('Enter');
  ok((await doc()) === st.section('1.1').version.content && (await QC.picked(page)).at === 1, 'Enter held down: no line under the figure, and it stays selected');
  ok(saves() === 0, 'nothing was saved');

  /* ── The place moved: words above, then another copy ── */
  const back = async () => { await page.click('[data-qc-back]'); await page.waitForSelector('.qc-groups', { timeout: 6000 }); };
  await back();
  const s11 = st.section('1.1'), was = s11.version;
  st.edit(s11, `New words at the top.\n\n${good}\n\n${was.content}`);
  await QC.open7(page);
  await openByKey(list[1]);
  await picked(2);
  p = await QC.picked(page);
  ok(p.at === 2 && p.n === 3 && !(await lost()), `a new version, another figure above it: the figure with the same content (${p.at} of ${p.n})`);
  await back();

  /* ── A draft: typing above it that is not saved as a version ── */
  st.edit(s11, was.content);
  await QC.open7(page);
  st.drafts[s11.id] = { content: `${smile}\n\n${was.content}`, base_version_id: s11.version.id, saved_at: new Date().toISOString() };
  await openByKey(list[1]);
  await picked(2);
  p = await QC.picked(page);
  ok(p.at === 2 && p.n === 3, `a copy far above it in a draft: the nearest one (${p.at} of ${p.n})`);
  delete st.drafts[s11.id];
  await page.goto('about:blank');

  /* ── Gone ── */
  await QC.open7(page);
  st.edit(s11, was.content.replace(smile, await T({ items: ['Sit tall', 'Lift both shoulders'] })));
  await QC.open7(page);
  await openByKey(list[1]);
  await page.waitForFunction(() => { const e = document.querySelector('[data-qc-lost]'); return e && !e.hidden; }, null, { timeout: 6000 }).catch(() => {});
  p = await QC.picked(page);
  ok((await lost()) && (await QC.txt(page, '[data-qc-bar] .qc-wbar-text')).endsWith('This spot changed. It may be fixed.') && p.at === -1, `the figure changed: ${await QC.txt(page, '[data-qc-bar] .qc-wbar-text')}`);
  await page.waitForFunction(() => /This spot changed/.test(document.querySelector('[data-live]').textContent), null, { timeout: 3000 }).catch(() => {});
  ok(/This spot changed/.test((await QC.picked(page)).live), 'and it is said');
  await back();

  /* ── A locked section: a draft and a newer version, 06 asks which one ── */
  st.edit(s11, was.content);
  st.drafts[s11.id] = { content: `${was.content}\n\nMine.`, base_version_id: '70000000-0000-4000-8000-000000000000', saved_at: new Date().toISOString() };
  await QC.open7(page);
  await openByKey(list[1]);
  await page.waitForFunction(() => { const e = document.querySelector('[data-editor]'); return e && e.getAttribute('contenteditable') === 'false' && e.querySelector('.md-figure'); }, null, { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(300);
  const held = await page.evaluate(() => {
    const ed = document.querySelector('[data-editor]'), el = kdpFigureElement.all(ed)[1], r = el.getBoundingClientRect(), b = ed.getBoundingClientRect();
    return { edit: ed.getAttribute('contenteditable'), seen: r.height > 0 && r.top >= b.top - 1 && r.bottom <= Math.min(b.bottom, innerHeight) + 1, live: document.querySelector('[data-live]').textContent, bar: !document.querySelector('[data-qc-bar]').hidden };
  });
  ok(held.edit === 'false' && held.seen && held.bar, `locked text: the figure is on the screen (${JSON.stringify(held)})`);
  ok(!/Selected/.test(held.live) && !(await lost()), 'and it is not called selected');
  delete st.drafts[s11.id];
  await page.goto('about:blank');

  /* ── 900 px ── */
  await page.setViewportSize({ width: 900, height: 700 });
  await QC.open7(page);
  await openByKey(list[3]);
  await picked(0);
  p = await QC.picked(page);
  ok(p.at === 0 && p.focus && p.look && await QC.noScroll(page), '900 px: the figure is selected, no sideways scroll');
  ok(await page.evaluate(() => { const r = kdpFigureElement.picked(document.querySelector('[data-editor]')).getBoundingClientRect(); return r.top < innerHeight - 100 && r.bottom > 0; }), '900 px: it is on the screen');
  return log.join('\n');
};

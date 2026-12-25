// v4 Create image, Part 7, "Open in 06" on a figure row, for each kind of row: the figure is selected (100c S7) and on
// the screen, the editor has the focus, a screen reader hears it, the text stays, there is no Undo step and no save.
// Two equal figures: the right one, by its place. The sixth figure. An emoji and a missing character in a figure.
const test = async page => {
  const { log, ok } = QC.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  st.clean();
  st.format = { style: 'classic', parts: { copyright: true }, chapter_label: 'number' };
  await QC.open7(page);
  const T = (o, origin) => QC.token(page, o, origin);
  const s11 = st.section('1.1'), plain = s11.version.content;
  const good = await T({ items: ['Sit tall', 'Lift your shoulders', 'Roll them back'], caption: 'Three moves' });
  const twin = await T({ items: ['Sit tall', 'Do it 4321 times'], caption: 'Again and again' });
  const paras = plain.split('\n\n');
  // 1.1: a good figure, the twin, text, a figure of its own, the twin again, low in the section.
  const text11 = [paras[0], good, twin, ...paras.slice(1, 4), await T({ items: ['Sit tall', ''] }), ...paras.slice(4), twin, 'The last words of this section.'].join('\n\n');
  const v11 = st.edit(s11, text11);
  const add = (n, ...tokens) => { const s = st.section(n); return st.edit(s, `${s.version.content}\n\n${tokens.join('\n\n')}\n\nThe last words of this section.`); };
  add('2.1', good, await T({ items: ['Sit tall', 'Breathe out'], alt: '' }));
  add('2.2', good, '{{figure:a.bm90IGEgZmlndXJl}}');
  add('3.1', await T({ items: ['Sit tall', 'Lift both of your shoulders up to the ears'] }), good);
  const six = await Promise.all([1, 2, 3, 4, 5, 6].map((i) => T({ items: ['Sit tall', `Move ${'abcdef'[i - 1]}`] })));
  add('3.2', ...six);
  add('4.1', good, await T({ items: ['Sit tall 🙂', 'Breathe out'] }));
  add('4.2', good, await T({ items: ['語', 'Breathe out'] }));
  await QC.open7(page);
  await QC.run(page);
  const items = st.runs[0].results.items;
  const texts = JSON.stringify(st.sections().map((s) => s.version.content));
  const saves = () => st.writes.filter((w) => w.fn === 'save_version' || w.table === 'section_drafts').length;

  const openGroup = async (g) => { if ((await page.$eval(`[data-group="${g}"]`, (b) => b.getAttribute('aria-expanded'))) !== 'true') await page.click(`[data-group="${g}"]`); };
  const open = async (x) => { await openGroup(x.g); await page.click(`[data-item="${items.indexOf(x)}"] [data-open]`); };
  // Twice: 06 reads a section that was open before again, and builds its editor anew.
  const picked = async (at) => { await once(at); await page.waitForTimeout(250); await once(at); };
  const once = (at) => page.waitForFunction((i) => {
    const ed = document.querySelector('[data-editor]');
    return ed && kdpFigureElement.all(ed).indexOf(kdpFigureElement.picked(ed)) === i && document.activeElement === ed && /Selected/.test(document.querySelector('[data-live]').textContent);
  }, at, { timeout: 6000 }).catch(() => {});
  const back = async () => { await page.click('[data-qc-back]'); await page.waitForSelector('.qc-groups', { timeout: 6000 }); };

  /* ── Each kind of row ── */
  const find = (rule, re, n = 0) => items.filter((x) => x.rule === rule && re.test(x.message))[n];
  const cases = [
    ['figure_no_source, the first of two equal figures', find('figure_no_source', /^Figure 1\.2: .*4321/), 1, 4, 'Figure 1.2.'],
    ['figure_no_source, the second of them, by its place', find('figure_no_source', /^Figure 1\.4: .*4321/), 3, 4, 'Figure 1.4.'],
    ['figure_empty_label', find('figure_empty_label', /^Figure 1\.3/), 2, 4, 'Figure 1.3.'],
    ['figure_alt', find('figure_alt', /^Figure 2\.2/), 1, 2, 'Figure 2.2.'],
    ['figure_unreadable', find('figure_unreadable', /^Figure 2\.4/), 1, 2, 'Figure 2.4.'],
    ['figure_label_long', find('figure_label_long', /^Figure 3\.1/), 0, 2, 'Figure 3.1.'],
    ['figure_many: the sixth', find('figure_many', /6 figures/), 5, 6, 'Figure 3.8.'],
    ['emoji in a figure', find('emoji', /^Figure 4\.2/), 1, 2, 'Figure 4.2.'],
    ['missing_char in a figure', find('missing_char', /^Figure 4\.4/), 1, 2, 'Figure 4.4.']
  ];
  for (const [name, x, at, n, says] of cases) {
    if (!x) { ok(false, `${name}: no such row`); continue; }
    await open(x);
    await picked(at);
    const p = await QC.picked(page);
    ok(p.at === at && p.n === n && p.look && p.focus, `${name}: figure ${at + 1} of ${n} is selected, the editor has the focus (${JSON.stringify({ at: p.at, n: p.n, look: p.look, focus: p.focus })})`);
    ok(p.seen, `${name}: it is on the screen`);
    ok(p.live.startsWith(`From Quality Control · `) && p.live.includes(x.message) && p.live.includes(`Selected: ${says}`), `${name}: said (${p.live.slice(-90)})`);
    ok(page.url().includes(`section=${x.section_id}`) && !(await page.evaluate(() => CSS.highlights.has('qc-spot'))) && !(await page.$eval('[data-qc-lost]', (e) => !e.hidden)), `${name}: its section, no text mark, not "changed"`);
    ok(!/Unsaved/.test(await QC.txt(page, '[data-foot-text]')), `${name}: nothing is unsaved`);
    await back();
  }
  ok(saves() === 0 && JSON.stringify(st.sections().map((s) => s.version.content)) === texts, `opening rows changed no text and saved nothing (${saves()})`);

  /* ── Edit is one press away, and it says the same numbers as the row ── */
  const src = cases[0][1];
  await open(src);
  await picked(1);
  const before = await page.$eval('[data-editor]', (e) => kdpMarkdown.fromDom(e));
  await page.keyboard.press('ControlOrMeta+z');
  await page.waitForTimeout(150);
  ok((await page.$eval('[data-editor]', (e) => kdpMarkdown.fromDom(e))) === before && before === v11.content.trim(), 'Undo right after it changes nothing: there is no Undo step');
  ok((await QC.picked(page)).at === 1, 'and the figure stays selected');
  await page.keyboard.press('Tab');
  ok(await page.evaluate(() => { const a = document.activeElement; return !!a.shadowRoot && a.shadowRoot.activeElement && a.shadowRoot.activeElement.dataset.act === 'edit'; }), 'Tab goes to Edit');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#figTitle', { timeout: 6000 });
  const card = await page.waitForFunction(() => { const l = [...document.querySelectorAll('.fig-num')].map((e) => e.innerText.replace(/\s+/g, ' ')).filter((t) => /no source/.test(t)); return l.length ? l : null; }, null, { timeout: 6000 }).then((h) => h.jsonValue(), () => []);
  ok(card.length === 1 && card[0].startsWith('4321 · Step 2'), `the Edit card names the same number: ${JSON.stringify(card)}`);
  return log.join('\n');
};

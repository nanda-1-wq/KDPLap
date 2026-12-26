// v4 Create image, Part 5b, "Verify: no source" (design 100b S10): the server's list at open, our own check after an
// edit, 02 Research read once, slow or not at all, the dashed edge on the screen only, "Remove this number", the
// button that goes to the field, and an infographic opened from the toolbar. Every answer is made up here.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store, h = figHelpers(page), { g, txt, has } = h;
  st.usage = { month_start: '2026-12-01', resets: '2027-01-01T00:00:00+00:00', limit: 2000000, tokens: 5, by_stage: [] };
  const live = () => txt('[data-live]');
  const lines = () => page.$$eval('.fig-num', (ls) => ls.map((l) => l.innerText.replace(/\s+/g, ' ').trim()));
  const marks = () => page.$$eval('.fig-mark', (rs) => rs.map((r) => Number(r.dataset.entry)));
  const away = async () => { await page.click('[data-fig-cancel]'); if (await h.question()) await h.answer('Close'); };
  const reads = [];
  page.on('request', (r) => { if (/research_sources/.test(r.url())) reads.push(r.url()); });
  const A = 'A study asked', B = 'for 6 weeks.';
  const MISS = [{ text: '80%', place: ['items', 1, 'value'] }, { text: '80%', place: ['alt'] }];
  st.research = { competitors: [{ id: 'c1', title: 'Calm in 12 Minutes' }], sources: [{ id: 's1', kind: 'study', body: 'In the trial 65% slept better.', citation: 'Hale (2021)' }], insights: { loves: [{ text: 'Short, 7 minutes' }], hates: [], gaps: [] } };
  await page.setViewportSize({ width: 1440, height: 900 });
  await h.text(FIG_NUM_TEXT);

  /* ── 1. At open: the server's list ── */
  reads.length = 0;
  await h.card(FIG_NUMBERS, MISS, A, B);
  const l = await lines();
  ok((await txt('#figTitle')) === 'Check your key numbers' && l.length === 4 && l[0] === '400 · Value 1 · from your selected text OK' && l[1] === '80% · Value 2 · no source in your selected text or 02 Research Verify: no source Remove this number'
    && l[2] === '6 · Value 3 · from your selected text OK' && l[3] === '80% · Alt text · no source in your selected text or 02 Research Verify: no source Go to Alt text', `the lines of S10 (${JSON.stringify(l)})`);
  ok((await txt('[data-fig-numbers] > .fig-note')) === 'You can still insert it. 07 Check lists it until you add a source in 02 or change the number.', 'the line under them');
  ok((await marks()).join() === '1' && (await g(() => { const r = getComputedStyle(document.querySelector('.fig-mark')); return r.strokeDasharray !== 'none' && r.fill === 'none'; })), 'a dashed edge around the second number only');
  ok(await g(() => { const o = document.querySelector('.fig-over'), s = document.querySelector('.fig-canvas svg:not(.fig-over)'), a = o.getBoundingClientRect(), b = s.getBoundingClientRect(); return !s.querySelector('.fig-mark') && !s.innerHTML.includes('dash') && Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1; }), 'it is a layer over the picture, not in the drawing');
  ok((await g(() => { const m = document.querySelector('.fig-mark').getBoundingClientRect(), t = [...document.querySelectorAll('.fig-canvas text')].find((x) => x.textContent === '80%').getBoundingClientRect(); return m.left < t.left && m.right > t.right && m.top < t.top && m.bottom > t.bottom; })), 'and it is around "80%"');

  /* ── 2. After an edit: our own check ── */
  const V = h.at('items', 1, 'value');
  await page.focus(V);
  await page.fill(V, '65%');
  await h.settle();
  ok((await lines())[1] === '65% · Value 2 · from 02 Research OK' && (await marks()).length === 0, `a number of 02 Research is OK (${(await lines())[1]})`);
  ok(await g((s) => document.activeElement === document.querySelector(s), V), 'the focus stays in the field');
  for (const [v, why] of [['12', 'a competitor’s title'], ['7', 'an insight'], ['2021', 'a citation'], ['400', 'the selected text']]) { await page.fill(V, v); await h.settle(); if (!(await lines())[1].endsWith('OK')) ok(false, `${v} from ${why}: ${(await lines())[1]}`); }
  await page.fill(V, '91%');
  await h.settle();
  ok((await lines())[1].includes('91% · Value 2 · no source in your selected text or 02 Research Verify') && (await marks()).join() === '1' && (await live()).startsWith('2 numbers have no source'), `a new number: Verify, its edge, announced (${await live()})`);
  await page.fill(h.at('items', 0, 'label'), 'People, 33 of them old');
  await h.settle();
  ok((await marks()).join() === '0,1' && (await lines()).some((x) => x.startsWith('33 · Label 1') && x.includes('Verify: no source')), 'a number in a label with no source has its line and its edge');
  await page.fill(h.at('items', 0, 'label'), 'People, 10 of them old');
  await h.settle();
  ok((await marks()).join() === '1' && !(await lines()).some((x) => x.includes('Label 1')), `a number in a label with a source has no line (${JSON.stringify(await lines())})`);
  ok(reads.length === 1, `02 Research was read once for this card (${reads.length})`);

  /* ── 3. The buttons ── */
  await page.click('[data-fig-num]:has-text("Go to Alt text")');
  ok(await g(() => document.activeElement.id === 'fig-alt'), 'the number in the alt text: to its field');
  await page.click('.fig-num:has-text("91%") [data-fig-num]');
  await h.settle();
  ok((await txt('#figCount')) === 'NUMBERS · 2 OF 4' && !(await h.words()).includes('91%') && !(await lines()).some((x) => x.includes('91%')) && (await live()).startsWith('Number 2 removed.'), `"Remove this number" takes the entry away (${await live()})`);
  await page.fill('#fig-alt', 'Key numbers.');
  await page.fill(h.at('items', 0, 'label'), 'People');
  await h.settle();
  ok((await lines()).every((x) => x.endsWith('OK')) && !(await has('[data-fig-numbers] > .fig-note')), 'all with a source: only OK lines');
  await away();

  /* ── 4. A diagram, and a bar chart ── */
  await h.card({ ...FIG_STEPS, items: ['Ask 400 people', 'Wait 9 weeks', 'Count'] }, [{ text: '9', place: ['items', 1] }], A, B);
  ok(JSON.stringify(await lines()) === JSON.stringify(['9 · Step 2 · no source in your selected text or 02 Research Verify: no source Go to Step 2']) && (await marks()).join() === '1', 'a diagram shows only what has no source');
  await page.click('[data-fig-num]');
  ok(await g(() => document.activeElement.id === 'fig-items-1'), 'and its button goes to the label');
  await page.click('[data-fig-to="cycle"]');
  await h.settle();
  ok((await lines())[0].includes('Stage 2') && (await marks()).join() === '1', `after a switch the place has its new name (${(await lines())[0]})`);
  await away();
  await h.card({ ...FIG_TYPES.bars, items: { unit: '%', bars: [{ label: 'Ten', value: 400 }, { label: 'Better', value: 80 }, { label: 'Same', value: 10 }] }, alt: 'Bars' }, [{ text: '80%', place: ['items', 'bars', 1, 'value'] }], A, B);
  await page.click('[data-fig-num]:has-text("Remove this number")');
  await h.settle();
  ok((await txt('#figCount')) === 'BARS · 2 OF 8' && !(await h.words()).includes('Better'), 'a bar goes the same way');
  await away();

  /* ── 5. From the toolbar: the whole section is the source ── */
  await g(() => { const ed = document.querySelector('[data-editor]'); ed.focus(); getSelection().collapse(ed.querySelector('p').firstChild, 3); });
  await page.click('[data-fig-open]');
  await page.click('[data-fig-kind="infographic"]');
  await page.click('[data-fig-type="numbers"]');
  await h.act('empty');
  await h.drawn();
  await page.fill(h.at('items', 0, 'value'), '6 weeks');
  await h.settle();
  ok((await lines()).join() === '6 · Value 1 · from this section OK' && !(await has('[data-fig-again]')), `the whole section is searched, and there is no Try again (${await lines()})`);
  while (!(await h.off('[data-fig-remove=\'["items",1]\']').catch(() => 'gone'))) await page.click('[data-fig-remove=\'["items",1]\']');
  await page.fill(h.at('items', 0, 'value'), '77');
  await h.settle();
  ok((await lines())[0].startsWith('77 · Value 1 · no source in this section or 02 Research Verify: no source Go to Value 1'), 'the only number cannot be removed: to its field');
  await away();

  /* ── 6. 02 Research is slow, then cannot be read ── */
  await g(() => { const old = kdp.listResearch.bind(kdp); window.__go = null; kdp.listResearch = (id) => new Promise((r) => { window.__go = (bad) => r(bad ? { data: null, error: { message: 'x' } } : old(id)); }); });
  await h.card(FIG_NUMBERS, MISS, A, B);
  ok((await lines()).length === 4, 'the server’s list shows while Research is on its way');
  await page.fill(V, '65%');
  await h.settle();
  ok((await txt('[data-fig-numbers]')) === 'Checking the numbers against 02 Research…' && !(await marks()).length, 'an edit before Research is there: it waits, it does not guess');
  await g(() => window.__go(false));
  await h.until(() => document.querySelectorAll('.fig-num').length > 1);
  ok((await lines())[1].endsWith('from 02 Research OK'), 'then the check runs by itself');
  await away();
  await h.card(FIG_NUMBERS, MISS, A, B);
  await g(() => window.__go(true));
  await page.waitForTimeout(100);
  ok(!(await has('[data-fig-no-research]')), 'Research cannot be read: the server’s list needs no line');
  await page.fill(V, '65%');
  await h.settle();
  ok((await lines())[1].includes('65% · Value 2') && (await lines())[1].includes('Verify: no source') && (await txt('[data-fig-no-research]')) === '02 Research could not be read, so a number from it may show here.', `after an edit it says so, and hides no number (${(await lines())[1]})`);
  await away();
  return log.join('\n');
};

// v4 Create image, Part 7: 06 opened from a figure row of 07 (js/write-qc.js, pickFigure in js/book-write.js), on the
// real 06 screen. All 11 types are selected and seen; Next makes no Undo step; Edit, then the issue says it changed;
// Remove and Undo; the text held while AI writes; 900 px. The session is given as 07 gives it (js/book-qc.js openIn06).
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store, h = figHelpers(page), { g } = h;
  await page.setViewportSize({ width: 1440, height: 900 });
  await h.open(W1, st.s42);
  const enc = (f) => g((x) => kdpFigures.encode(x, 'a'), f);
  const doc = () => g(() => kdpMarkdown.fromDom(document.querySelector('[data-editor]')));
  /** One issue for each figure of the text, as openIn06 of 07 makes them. */
  const session = (md, only = null) => g(([text, id, keep]) => {
    const all = kdpFigures.find(text), use = keep || all.map((_, i) => i);
    const items = use.map((i, n) => ({ i: n, sectionId: id, message: `Row ${i + 1}.`, quote: '', figure: { hash: kdpSectionCheckKey.hash(all[i].token) }, spot: { start: all[i].start, end: all[i].end, versionId: null } }));
    window.__qc = { group: 7, name: 'KDP rules', items, index: 0, runId: null, scroll: 0, back: false };
  }, [md, st.s42, only]);
  /** From another step, as "Open in 06" does. */
  const arrive = async (n = 0) => {
    await page.click('[data-step="5"]');
    await h.until(() => /step=5/.test(location.search) && !document.querySelector('[data-editor]') && document.querySelector('[data-step="5"][aria-current]'));
    await page.waitForTimeout(150);
    await g((i) => { const w = window.kdpBookSteps[6]; window.__qc.index = i; w.qcSession(window.__qc); w.openSpot(window.__qc.items[i]); document.querySelector('[data-step="6"]').click(); }, n);
    await page.waitForSelector('[data-qc-bar]:not([hidden]) [data-qc-where]', { timeout: 6000 });
    await page.waitForTimeout(400);   // 06 reads the open section again and builds its editor anew: the figure must be selected in that one too
  };
  const picked = (i) => h.until((n) => { const ed = document.querySelector('[data-editor]'); return ed && document.activeElement === ed && kdpFigureElement.all(ed).indexOf(kdpFigureElement.picked(ed)) === n; }, i).then(() => true, () => false);
  const seen = (i) => g((n) => {
    const ed = document.querySelector('[data-editor]'), e = kdpFigureElement.all(ed)[n], r = e.getBoundingClientRect(), b = ed.getBoundingClientRect(), edit = e.shadowRoot.querySelector('[data-act="edit"]').getBoundingClientRect();
    const top = Math.max(b.top, 0), low = Math.min(b.bottom, innerHeight);
    return { all: r.top >= top - 1 && r.bottom <= low + 1, tall: r.height > low - top, edit: edit.height > 0 && edit.top >= top - 1 && edit.bottom <= low + 1 };
  }, i);
  const next = async () => { await page.click('[data-qc-next]'); };

  /* ── 1. All 11 types, far apart in the text ── */
  const names = Object.keys(FIG_TYPES), tokens = [];
  for (const n of names) tokens.push(await enc(FIG_TYPES[n]));
  const words = 'Sit near the front of your chair. Breathe in and lift your shoulders. Breathe out and let them drop. '.repeat(6).trim();
  const long = tokens.map((t) => `${words}\n\n${t}`).join('\n\n') + `\n\n${words}`;
  await h.text(long);
  await session(long);
  const wrong = [];
  await arrive(0);
  for (let i = 0; i < names.length; i++) {
    if (i) await next();
    const on = await picked(i), s = await seen(i);
    if (!on || !s.edit || !(s.all || s.tall)) wrong.push(`${names[i]} ${on} ${JSON.stringify(s)}`);
  }
  ok(names.length === 11 && !wrong.length, `11 types: each is selected and on the screen, with its Edit (${wrong.join(' ; ')})`);
  ok((await doc()) === long && !/Unsaved/.test(await h.txt('[data-foot-text]')), 'the text is as it was, and nothing is unsaved');

  /* ── 2. Next makes no Undo step ── */
  const md = `First words.\n\n${tokens[0]}\n\nMore words.\n\n${tokens[1]}\n\nLast words.`;
  await h.text(md);
  await session(md);
  /** Types above the figures, then (or not) Next; how many times Undo is pressed until the typing is gone. */
  const undos = async (withNext) => {
    await arrive(0);
    await picked(0);
    await g(() => { const ed = document.querySelector('[data-editor]'), t = ed.firstChild.firstChild, r = document.createRange(); r.setStart(t, t.length); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); });
    await page.keyboard.type(' Typed');
    await page.waitForTimeout(150);
    ok((await doc()) === md.replace('First words.', 'First words. Typed'), 'words typed above the figures');
    if (withNext) {
      await next();
      ok(await picked(1), 'Next, with typing that is not saved: the right figure');
      ok((await doc()) === md.replace('First words.', 'First words. Typed'), 'Next changed nothing in the text');
    }
    let n = 0;
    while ((await doc()) !== md && n < 12) { await page.keyboard.press('ControlOrMeta+z'); await page.waitForTimeout(60); n++; }
    return n;
  };
  const without = await undos(false), withNext = await undos(true);
  ok(without > 0 && without < 12 && withNext === without, `Undo as often as without Next: opening the row was no step (${without}, ${withNext})`);

  /* ── 3. Edit, then the row's figure is another one ── */
  await h.text(md);
  await session(md);
  await arrive(1);
  ok(await picked(1), 'the second row, from 07');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await h.waitState('card');
  await h.drawn();
  await page.fill(h.at('items', 0), 'Breathe in slowly');
  await h.settle();
  await page.click('[data-fig-insert]');
  await h.waitState('');
  await page.waitForTimeout(150);
  ok((await g(() => kdpFigures.find(kdpMarkdown.fromDom(document.querySelector('[data-editor]'))).length)) === 2 && !(await doc()).includes(tokens[1]), 'Edit from the row changed that figure');
  await page.click('[data-qc-prev]');
  ok(await picked(0), 'Previous: the first figure');
  await next();
  await h.until(() => { const e = document.querySelector('[data-qc-lost]'); return e && !e.hidden; }).catch(() => {});
  ok(/This spot changed\. It may be fixed\./.test(await h.txt('[data-qc-bar]')), `back on the row: it changed (${await h.txt('[data-qc-bar] .qc-wbar-text')})`);

  /* ── 4. Remove and Undo from the row ── */
  await h.text(md);
  await session(md);
  await arrive(1);
  await picked(1);
  await page.keyboard.press('Backspace');
  ok(!(await doc()).includes(tokens[1]), 'Backspace removes the figure of the row');
  await page.keyboard.press('ControlOrMeta+z');
  await h.until((x) => kdpMarkdown.fromDom(document.querySelector('[data-editor]')) === x, md).catch(() => {});
  ok((await doc()) === md, 'and Undo brings it back');

  /* ── 5. Words of a figure in the bar are text ── */
  await h.text(md);
  await session(md);
  await g(() => { window.__qc.items[0].message = '<img src=x onerror="window.__hit=1">'; });
  await arrive(0);
  await picked(0);
  ok(!(await h.has('[data-qc-bar] img')) && !(await g(() => window.__hit)), 'HTML in a row stays text in the bar');

  /* ── 6. 900 px, a low window ── */
  await page.setViewportSize({ width: 900, height: 728 });
  await h.text(long);
  await session(long);
  await arrive(9);
  const low = await picked(9), s9 = await seen(9);
  ok(low && s9.edit && (await g(() => document.documentElement.scrollWidth <= innerWidth)), `900 × 728: the figure and its Edit are on the screen (${JSON.stringify(s9)})`);
  return log.join('\n');
};

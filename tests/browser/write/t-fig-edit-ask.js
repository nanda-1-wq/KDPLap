// v4 Create image, Part 6b2, A2 and A9: where the Edit card stands (1440, 1287 x 728 and 900 px: the picture, one whole
// field and the buttons show), and the question before a loss: only when the author changed something. Escape, Cancel,
// another section, another step, Generate, Restore. The figure in the text is never touched by any of them.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store, h = figHelpers(page), { g } = h, q = h.question;
  st.usage = { month_start: '2026-12-01', resets: '2027-01-01T00:00:00+00:00', limit: 2000000, tokens: 5, by_stage: [] };
  await h.open(W1, st.s42);
  const enc = (f) => g((x) => kdpFigures.encode(x, 'a'), f);
  const press = (s) => g((x) => { const b = document.querySelector(x); b.focus(); b.click(); }, s);
  const inText = () => g(() => [...document.querySelectorAll('[data-editor] [data-fig]')].map((e) => e.getAttribute('data-fig')).join('|'));
  const step = () => g(() => new URLSearchParams(location.search).get('step'));
  const edit = async (i = 0) => {
    await g((n) => { const f = document.querySelectorAll('[data-editor] [data-fig]')[n]; f.scrollIntoView({ block: 'center' }); kdpFigureElement.selectFigure(f); f.shadowRoot.querySelector('[data-act="edit"]').click(); }, i);
    await h.waitState('card');
    await h.drawn();
  };
  const seen = () => g(() => { const p = document.querySelector('[data-fig-panel]'), r = p.getBoundingClientRect(), foot = p.querySelector('.fig-foot').getBoundingClientRect(); const see = (s) => [...p.querySelectorAll(s)].some((e) => { const b = e.getBoundingClientRect(); return b.top >= r.top - 1 && b.bottom <= foot.top + 1; });
    return { pic: see('[data-fig-picture]'), field: see('[data-fig-field]'), foot: foot.bottom <= innerHeight && foot.top > r.top, win: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, side: p.scrollWidth > p.clientWidth + 1, page: document.documentElement.scrollHeight - innerHeight, wide: document.documentElement.scrollWidth > innerWidth }; });

  /* ── 1. Where it stands ── */
  const wide = { ...FIG_TYPES.comparison, items: Array.from({ length: 6 }, () => Array(4).fill('Sit tall near the front of your chair with both feet flat on the floor')) };
  for (const [w, ht] of [[1440, 900], [1287, 728], [900, 900], [900, 728]]) {
    await page.setViewportSize({ width: w, height: ht });
    const wrong = [];
    for (const f of [FIG_STEPS, FIG_TYPES.tree, FIG_TYPES.bars, wide]) {
      await h.text(`${FIG_TEXT}\n\n${await enc(f)}`);
      await edit();
      await h.settle();
      const s = await seen();
      if (!s.pic || !s.field || !s.foot || !s.win || s.side || s.wide || s.page > 0) wrong.push(`${f.type} ${JSON.stringify(s)}`);
      await page.click('[data-fig-cancel]');
      if (await q()) wrong.push(`${f.type}: a question with no change`);
    }
    ok(!wrong.length, `${w} × ${ht}: the picture, a whole field and the buttons show, 06 is one screen (${wrong.join(' ; ')})`);
  }

  /* ── 2. No change: no question ── */
  await page.setViewportSize({ width: 1440, height: 900 });
  const mine = await enc(FIG_STEPS), text = `${FIG_TEXT}\n\n${mine}`;
  await h.text(text);
  await edit();
  await page.keyboard.press('Escape');
  ok(!(await q()) && (await h.state()) === '' && (await h.focus()) === 'editor', 'Escape with no change: closed, the editor has the focus');
  await edit();
  await page.click(`[data-section="${st.s43}"]`);
  await page.waitForTimeout(250);
  ok(!(await q()) && (await h.state()) === '' && (await g((s) => location.search.includes(s), st.s43)), 'another section with no change: it opens, no question');
  await page.click(`[data-section="${st.s42}"]`);
  await h.until(() => document.querySelector('[data-editor] [data-fig]'));
  await edit();
  await press('[data-generate]');
  await h.until(() => window.__gen.requests.length === 1);
  ok(!(await q()) && (await h.state()) === '', 'Generate with no change: it starts at once');
  await g(() => window.__gen.fail());
  await page.waitForTimeout(300);

  /* ── 3. A change: every way out asks, Stay keeps it ── */
  st.addVersion(st.s42, `${FIG_TEXT}\n\nOlder.`, 'manual');   // what Restore brings back
  await h.text(text);
  const n0 = st.versions.length;
  await edit();
  await page.fill(h.at('items', 0), 'My own words');
  const CLOSE = 'Close without saving? Your changes to this figure are not saved. They go away if you close it. Stay Close';
  const LEAVE = 'Leave without saving? Your changes to this figure are not saved. They go away if you leave. Stay Leave';
  const REPLACE = 'Go on without your changes? This section gets another text, and your changes to the figure go away. They are not saved. Stay Go on';
  const gens = await g(() => window.__gen.requests.length);
  for (const [name, go, want] of [
    ['Escape', () => page.keyboard.press('Escape'), CLOSE], ['Cancel', () => page.click('[data-fig-cancel]'), CLOSE],
    ['another section', () => page.click(`[data-section="${st.s43}"]`), LEAVE], ['Next', () => page.click('[data-next]'), LEAVE], ['another step', () => page.click('[data-step="5"]'), LEAVE],
    ['Generate section', () => press('[data-generate]'), REPLACE], ['Generate chapter', () => press('[data-gen-chapter]'), REPLACE]
  ]) {
    await go();
    await page.waitForSelector('dialog[open]', { timeout: 1500 }).catch(() => {});
    const asked = await q();
    if (asked) await h.answer('Stay');
    ok(asked === want && (await h.state()) === 'card' && (await page.inputValue(h.at('items', 0))) === 'My own words' && (await step()) === '6', `${name}: it asks, Stay keeps the card (${asked})`);
  }
  await page.click('[data-tab="versions"]');
  await page.waitForSelector('[data-restore]');
  await press('[data-restore]');
  await page.waitForSelector('dialog[open]', { timeout: 1500 }).catch(() => {});
  const asked = await q();
  await h.answer('Stay');
  ok(asked === REPLACE && (await page.inputValue(h.at('items', 0))) === 'My own words', `Restore: it asks, Stay keeps the card (${asked})`);
  ok((await inText()) === mine && (await g(() => window.__gen.requests.length)) === gens && st.versions.length === n0, 'after all of it: the figure in the text is the same, no version, no call');

  /* ── 4. Yes: only the changes go ── */
  await page.click('[data-fig-cancel]');
  await h.answer('Close');
  ok((await h.state()) === '' && (await inText()) === mine && (await h.focus()) === 'editor', 'Cancel, Close: the figure in the text is as it was');
  await edit();
  await page.fill(h.at('items', 0), 'My own words');
  await page.click(`[data-section="${st.s43}"]`);
  await h.answer('Leave');
  await h.until(() => !document.querySelector('[data-fig-panel]'));
  ok(await g((s) => location.search.includes(s), st.s43), 'Leave: the other section');
  await page.click(`[data-section="${st.s42}"]`);
  await h.until(() => document.querySelector('[data-editor] [data-fig]'));
  ok((await inText()) === mine, 'and back: the figure is as it was');
  await edit();
  await page.fill(h.at('items', 0), 'My own words');
  await press('[data-restore]');
  await h.answer('Go on');
  await h.until(() => !document.querySelector('[data-fig-panel]'));
  await page.waitForTimeout(250);
  ok(st.versions.length === n0 + 1 && (await h.txt('[data-editor]')).includes('Older.') && !(await h.txt('[data-notes]') || '').includes('figure'), 'Restore, Go on: the older text is in, no second message');
  return log.join('\n');
};

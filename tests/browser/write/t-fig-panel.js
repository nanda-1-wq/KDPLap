// v4 Create image, Part 5a, the way to the figure (points 1 to 6 of the part): the menu's row, the panel
// with 5 rows, the types, where the panel stands, the toolbar's "Insert figure", what is off and why,
// the keyboard, 900 px and 200% zoom. t-fig-suggest.js has the call, its answers and the card.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store, h = figHelpers(page), { g, txt, has, state } = h;
  const A = 'First you sit', B = 'roll them back and down.';
  const dis = (s) => g((x) => { const e = document.querySelector(x); return !e ? null : e.disabled || e.getAttribute('aria-disabled') === 'true'; }, s);
  const hint = () => txt('[data-imp-hint]');
  const why = () => txt('#figWhy');
  const imageRow = () => g(() => { const b = document.querySelector('[data-imp-image]'); return { t: b.querySelector('.wr-imp-mi-t').innerText, s: b.querySelector('.wr-imp-mi-s').innerText, off: b.getAttribute('aria-disabled') === 'true', h: b.getBoundingClientRect().height, pill: !!b.querySelector('.wr-imp-pill'), why: (document.getElementById(b.getAttribute('aria-describedby')) || {}).innerText || '' }; });
  const rows = () => page.$$eval('[data-fig-kind]', (bs) => bs.map((b) => `${b.dataset.figKind}:${b.querySelector('.fig-row-t').innerText}:${b.querySelector('.fig-row-s').innerText}:${b.getAttribute('aria-disabled') === 'true' ? b.querySelector('.fig-pill').innerText : 'on'}`));
  const tiles = () => page.$$eval('[data-fig-type]', (bs) => bs.map((b) => b.innerText.trim()).join('|'));
  const picked = () => page.$$eval('[role="radio"][aria-checked="true"]', (bs) => bs.map((b) => b.dataset.figType).join());
  const small = () => page.$$eval('[data-fig-panel] button', (bs) => bs.map((b) => b.getBoundingClientRect()).filter((r) => r.width < 43.9 || r.height < 43.9).length);
  st.addVersion(st.s42, `${FIG_TEXT}\n\nRest now.`, 'manual');
  st.usage = { month_start: '2026-12-01', resets: '2027-01-01T00:00:00+00:00', limit: 2000000, tokens: 5, by_stage: [] };
  await page.setViewportSize({ width: 1440, height: 900 });
  await h.open(W1, st.s42);

  /* ── 1. The menu's row, also with fewer than 3 words ── */
  await h.menu(A, B);
  const row = await imageRow();
  ok(row.t === 'Create image' && row.s === 'A diagram or chart from the selected text' && !row.off && !row.pill && row.h >= 44, `the row: on, its line, no pill, 44 px (${JSON.stringify(row)})`);
  await page.keyboard.press('Escape');
  await h.menu('Rest now');
  ok((await page.$$eval('[data-imp-act]', (bs) => bs.every((b) => b.getAttribute('aria-disabled') === 'true'))) && !(await imageRow()).off, '2 words: every AI action is off, Create image is on');
  await page.click('[data-imp-image]');
  ok((await state()) === 'list', '2 words: the panel opens');

  /* ── 2. The panel with 5 rows ── */
  ok((await txt('#figTitle')) === 'Create image' && (await rows()).join('|') === 'diagram:Diagram:Steps, cycles, comparisons and timelines:on|infographic:Infographic:Charts and key numbers:on|line:Line drawing:Ink, sketch or technical lines:Coming next|photo:Photo style:Looks like a real photo:Coming next|own:Your own style:Describe the look you want:Coming next', `5 rows (${(await rows()).join('|')})`);
  ok((await h.focus()) === 'diagram' && (await small()) === 0, 'focus on Diagram, every button 44 px');
  for (const k of ['line', 'photo', 'own']) await g((x) => document.querySelector(`[data-fig-kind="${x}"]`).click(), k);
  ok((await state()) === 'list', 'the 3 rows that come next do nothing');
  await page.keyboard.press('End'); const e1 = await h.focus();
  await page.keyboard.press('ArrowDown'); const e2 = await h.focus();
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('Home'); const e3 = await h.focus();
  await page.keyboard.press('ArrowDown'); const e4 = await h.focus();
  ok([e1, e2, e3, e4].join() === 'own,diagram,diagram,infographic', `arrows, Home and End (${[e1, e2, e3, e4]})`);

  /* ── 3. The types ── */
  await page.keyboard.press('Enter');
  ok((await state()) === 'type' && (await txt('#figTitle')) === 'Infographic' && (await tiles()) === 'Bar chart|Key numbers|Icon list' && (await picked()) === 'bars', `Infographic: 3 types, the first is picked (${await tiles()})`);
  ok((await txt('.fig-actions')).endsWith('Every number needs a source in your selected text or in 02 Research. A number without one shows "Verify: no source".'), 'its note');
  await page.keyboard.press('Escape');
  ok((await state()) === 'list' && (await h.focus()) === 'infographic', 'Esc: one step back, on the same row');
  await page.click('[data-fig-kind="diagram"]');
  ok((await tiles()) === 'Steps|Cycle|Comparison|Timeline|Tree|Matrix 2×2|Pyramid|Venn|Let AI pick' && (await picked()) === 'steps' && (await h.focus()) === 'steps', `Diagram: 8 types and Let AI pick, Steps is picked (${await tiles()})`);
  ok((await why()) === 'Select at least 2 sentences. Start empty still works.' && (await dis('[data-fig-act="suggest"]')) && !(await dis('[data-fig-act="empty"]')), `under 2 sentences: Suggest is off, with why (${await why()})`);
  await g(() => document.querySelector('[data-fig-act="suggest"]').click());
  ok((await state()) === 'type' && (await h.sent()).length === 0, 'the off button does nothing');
  ok(await g(() => { const r = [...document.querySelectorAll('[role="radio"]')]; return !!document.querySelector('[role="radiogroup"][aria-labelledby="figTitle"]') && r.filter((b) => b.tabIndex === 0).length === 1; }), 'a real radio group: one tab stop, with a name');
  await page.keyboard.press('ArrowRight'); const r1 = await picked();
  await page.keyboard.press('End'); const r2 = await picked();
  ok(r1 === 'cycle' && r2 === 'auto' && (await h.focus()) === 'auto', `arrows and End pick (${r1}, ${r2})`);
  ok(!(await has('[data-fig-act="empty"]')) && (await why()) === 'Select at least 2 sentences. To start empty, pick a type.', `Let AI pick has no Start empty, and no line that promises it (${await why()})`);
  await page.keyboard.press('ArrowDown');
  ok((await picked()) === 'steps', 'the arrows go round');
  await page.keyboard.press('Shift+Tab'); const t1 = await h.focus();
  await page.keyboard.press('Shift+Tab'); const t2 = await h.focus();
  await page.keyboard.press('Tab'); const t3 = await h.focus();
  ok(t1 === 'back' && t2 === 'empty' && t3 === 'back', `Tab stays in the panel (${[t1, t2, t3]})`);
  await page.click('[data-fig-back]');
  await page.click('[data-fig-back]');
  ok((await state()) === '' && (await h.focus()) === 'create-image' && (await h.shown('[data-imp-menu]')), `Back twice: the menu again, on its row (${await h.focus()})`);
  await page.keyboard.press('Escape');
  ok((await h.focus()) === 'editor' && (await g(() => getSelection().toString())) === 'Rest now.', 'Esc: the editor, with its selection');

  /* ── 4. A good passage: the cost and the note ── */
  await h.panel(A, B, 'diagram');
  ok((await txt('.fig-suggest')) === 'Suggest from my text Uses AI · about 1 cent' && !(await dis('[data-fig-act="suggest"]')) && (await txt('.fig-actions')).endsWith('Labels come only from your selected text. You check and edit them before the figure goes in.'), `Suggest is on, with its cost and note (${await txt('.fig-actions')})`);
  ok((await small()) === 0, 'types: every button 44 px');
  await page.mouse.click(700, 60);
  ok((await state()) === '' && !(await has('[data-imp-menu]')), 'a press outside closes the panel and the menu');
  await h.panel(A, B, 'diagram');
  await g(() => document.querySelector('[data-editor]').focus());
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type(' x');
  ok((await state()) === '', 'typing closes the types');

  /* ── 5. Off: too long, a figure, the month, 5 figures ── */
  const token = await g(() => kdpFigures.encode({ v: 1, kind: 'drawing', type: 'steps', items: ['Sit', 'Lift'], caption: 'A figure', alt: 'Two steps' }, 'a'));
  await h.text(`${FIG_TEXT}\n\n${token}\n\nAfter it.\n\nBegin here. ${'Word '.repeat(1500)}ends.`);
  await h.panel('Begin here', 'ends.', 'diagram');
  ok((await why()) === 'Select up to 1,500 words. Start empty still works.', `over 1,500 words (${await why()})`);
  await page.click('[data-fig-back]'); await page.click('[data-fig-back]'); await page.keyboard.press('Escape');
  await h.panel(A, 'After it.', 'infographic');
  ok((await why()) === 'Your selection has a figure. Select the text above or below it. Start empty still works.', `a figure in the selection (${await why()})`);
  st.usage = { ...st.usage, tokens: 2000000 };
  await h.text(FIG_TEXT);
  await h.panel(A, B, 'diagram');
  await h.until(() => !!document.querySelector('#figWhy'));
  ok((await why()) === 'You have used your AI for this month. It resets on Jan 1. Start empty still works.' && (await dis('[data-fig-act="suggest"]')), `the month is used up, the real reset date (${await why()})`);
  globalThis.__modes.usageError = 9;
  await h.open(W1, st.s42);
  await h.panel(A, B, 'diagram');
  await page.waitForTimeout(300);
  ok(!(await dis('[data-fig-act="suggest"]')) && !(await has('#figWhy')), 'the month cannot be read: Suggest stays on');
  globalThis.__modes.usageError = 0;
  st.usage = { ...st.usage, tokens: 5 };

  await h.text(`${FIG_TEXT}\n\n${Array(5).fill(token).join('\n\n')}`);
  const FULL = 'This section has 5 figures, the most allowed. Remove one to add another.';
  ok((await dis('[data-fig-open]')) && (await hint()).endsWith(FULL), `5 figures: Insert figure is off, the hint says why (${await hint()})`);
  await h.menu(A, B);
  const full = await imageRow();
  ok(full.off && full.why === FULL, `5 figures: Create image is off, with why (${full.why})`);
  await g(() => document.querySelector('[data-imp-image]').click());
  ok((await state()) === '', 'and it does not open');

  /* ── 6. The toolbar's "Insert figure": no text, no AI ── */
  await h.text(FIG_TEXT);
  const reads = st.usageReads;
  await page.click('[data-fig-open]');
  ok((await state()) === 'list' && (await rows()).length === 5 && (await h.focus()) === 'diagram' && (await page.getAttribute('[data-fig-open]', 'aria-expanded')) === 'true', 'Insert figure: the same 5 rows');
  const b0 = await h.box(), btn = await g(() => document.querySelector('[data-fig-open]').getBoundingClientRect().bottom);
  ok(b0.card && b0.win && (await g(() => document.querySelector('[data-fig-panel]').getBoundingClientRect().top)) >= btn, 'it stands under its button, inside the card');
  await page.click('[data-fig-kind="diagram"]');
  ok((await tiles()) === 'Steps|Cycle|Comparison|Timeline|Tree|Matrix 2×2|Pyramid|Venn' && (await h.buttons()) === 'Start empty' && !(await txt('[data-fig-panel]')).includes('AI'), `8 types, only Start empty, no word of AI (${await h.buttons()})`);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  ok((await state()) === '' && (await h.focus()) === 'insert-figure', 'Esc twice: closed, focus on Insert figure');
  await page.click('[data-fig-open]'); await page.click('[data-fig-open]');
  ok((await state()) === '' && st.usageReads === reads, 'a second press closes it; the month is not read');
  await h.panel(A, B);
  await page.click('[data-fig-open]');
  ok((await state()) === 'list' && !(await has('[data-imp-menu]')), 'pressed over the menu: the menu goes, its own panel opens');
  await page.click('[data-fig-kind="diagram"]');
  ok((await h.buttons()) === 'Start empty', 'and it is the panel with no text');

  /* ── 7. When it is off, and why ── */
  const both = async () => [await dis('[data-imp-open]'), await dis('[data-fig-open]'), await hint()];
  await h.open(W6, st.w6s);
  let b = await both();
  ok(b[0] && !b[1] && b[2].startsWith('Lock the positioning in 03 to use Improve.'), `positioning not locked: Improve off, Insert figure on (${b})`);
  await page.click('[data-fig-open]'); await page.click('[data-fig-kind="infographic"]'); await page.click('[data-fig-act="empty"]');
  await h.waitState('card');
  ok(true, 'and it works there, up to the card');
  await h.open(W5, st.c11);
  b = await both();
  ok(b[1] && b[2] === 'Choose which text to keep first.', `a conflict (${b})`);
  // An Improve suggestion open.
  await h.text(FIG_TEXT);
  await h.menu(A, B);
  await page.click('[data-imp-act="improve"]');
  await h.until(() => window.__imp.requests.length === 1);
  b = await both();
  ok(b[1] && b[2] === 'Accept or reject the suggestion first.', `an Improve suggestion open (${b})`);
  await g(() => document.querySelector('[data-fig-open]').click());
  ok((await state()) === '', 'and it does not open');
  await page.click('[data-imp-cancel]');
  // The Fix major queue.
  const { c, s } = st.sectionOf(st.s42);
  const key = await g(([p, secs]) => window.kdpSectionCheckKey({ ...p, siblings: window.kdpSectionCheckKey.siblings(p.kind, secs, p.sid) }),
    [{ sid: st.s42, versionId: s.current_version_id, kind: c.kind, chapterTitle: c.title, objective: c.objective, sectionTitle: s.title, lockedAt: st.books[W1].pos.locked_at, penName: 'Nora Hale', voice: st.penVoice, wordTarget: s.word_target }, c.sections.map((x) => ({ id: x.id, title: x.title }))]);
  st.checks[st.s42] = { version_id: s.current_version_id, words: 55, inputs_key: key, checked_at: '2026-10-16T10:00:00+00:00', areas: { objective: 'issues', voice: 'clear', drift: 'clear' },
    findings: [{ type: 'objective', message: 'Say how many times.', quote: 'Turn it around for the second round.' }, { type: 'objective', message: 'Say how long.', quote: 'Rest when you need to.' }] };
  await h.open(W1, st.s42);
  await page.click('[data-tab="checks"]');
  await page.click('[data-chk-fixmajor]');
  await page.waitForSelector('[data-imp-card="q-item"]');
  b = await both();
  ok(b[1] && b[2] === 'Finish or stop Fix major first.', `the fix queue open (${b})`);
  // Generate runs.
  await h.open(W1, st.s43);
  ok(!(await dis('[data-fig-open]')), 'an empty section: on');
  await page.click('[data-generate]');
  await h.until(() => window.__gen.requests.length === 1);
  await page.waitForTimeout(100);
  b = await both();
  ok(b[1] && b[2] === 'Wait for the section to finish writing.', `Generate runs (${b})`);
  await g(() => { window.__gen.send('start', { runId: 'a0000000-0000-4000-8000-000000000098', aim: 100, target: 500, mode: 'continue', recovered: null }); window.__gen.send('done', { reason: 'ai_error', partial: false, counted: false }); window.__gen.send('saved', { versionId: null, versionNo: null, words: 0, current: false, partial: false, conflict: false, flagged: 0 }); window.__gen.close(); });
  await page.waitForTimeout(200);
  // A book part.
  globalThis.__modes.parts = 1;
  const about = st.partOf(W1, 'about_author');
  about.enabled = true;
  st.parts.versions.push({ id: '8ff00000-0000-4000-8000-000000000001', part_id: about.id, version_no: 1, content: 'Nora teaches yoga. She lives by the sea.', word_count: 8, source: 'manual', label: null, partial: false, created_at: new Date().toISOString() });
  about.current_version_id = '8ff00000-0000-4000-8000-000000000001';
  await h.open(W1, st.partOf(W1, 'about_author').id, 'part');
  ok(!(await has('[data-fig-open]')) && (await has('[data-imp-open]')), 'a book part: Improve, and no Insert figure');
  await g(() => { const ed = document.querySelector('[data-editor]'); ed.focus(); const r = document.createRange(); r.selectNodeContents(ed); const x = getSelection(); x.removeAllRanges(); x.addRange(r); });
  await page.waitForTimeout(100);
  await page.click('[data-imp-open]');
  const pr = await imageRow();
  ok(pr.off && pr.why === 'Figures go in chapters only.', `a book part: Create image is off, with why (${pr.why})`);
  globalThis.__modes.parts = 0;

  /* ── 8. Where it stands (100c S13) ── */
  await h.text(FIG_TEXT);
  // Decided at STOP 5a: what does not fit the editor card may use the window's height. The card with the figure always
  // may; the list and the types stay inside the editor card where they fit (1440 and 1287).
  const fits = (b, s, w) => (b.card || s === 'card' || w <= 900) && b.win && !b.side && !b.page && !b.over;
  // A room of 1440 px (720 × 450) is what 200% zoom leaves.
  for (const [w, ht, name] of [[1440, 900, '1440'], [1287, 728, '1287 × 728'], [900, 728, '900'], [720, 450, '200% zoom']]) {
    await page.setViewportSize({ width: w, height: ht });
    await page.waitForTimeout(150);
    const bad = [];
    const look = async (s) => { await page.waitForTimeout(60); const x = await h.box(); if (!(ht < 500 ? x.win && !x.side && !x.page && !x.over : fits(x, s, w))) bad.push(`${s} ${JSON.stringify(x)}`); };
    await h.menu(A, B);
    await page.click('[data-imp-image]'); await look('list');
    await page.click('[data-fig-kind="diagram"]'); await look('types');
    // The last button can be reached by scrolling inside the panel.
    await g(() => document.querySelector('[data-fig-act="empty"]').scrollIntoView({ block: 'nearest' }));
    const seen = await g(() => { const r = document.querySelector('[data-fig-act="empty"]').getBoundingClientRect(), p = document.querySelector('[data-fig-panel]').getBoundingClientRect(); return r.top >= p.top && r.bottom <= p.bottom + 1; });
    await page.click('[data-fig-act="empty"]'); await page.waitForSelector('[data-fig-picture] svg'); await look('card');
    const pic = await g(() => { const s = document.querySelector('[data-fig-picture] svg').getBoundingClientRect(), p = document.querySelector('[data-fig-picture]').getBoundingClientRect(); return s.left >= p.left && s.right <= p.right; });
    const foot = await g(() => { document.querySelector('[data-fig-panel]').scrollTop = 0; const r = document.querySelector('[data-fig-cancel]').getBoundingClientRect(), p = document.querySelector('[data-fig-panel]').getBoundingClientRect(); return r.bottom <= p.bottom && r.top >= p.top; });
    await page.click('[data-fig-cancel]');
    ok(foot, `${name}: Cancel shows without a scroll on the card`);
    if (ht >= 728) {
      await h.panel(A, B, 'diagram');
      await h.act('suggest');
      await h.waitState('working');
      ok(await g(() => { const r = [...document.querySelectorAll('[data-fig-panel] button')].find((b) => b.textContent.trim() === 'Cancel').getBoundingClientRect(), p = document.querySelector('[data-fig-panel]').getBoundingClientRect(); return r.top >= p.top && r.bottom <= p.bottom; }), `${name}: Cancel shows without a scroll while the AI reads`);
      await page.keyboard.press('Escape');
      await h.waitState('type');
      await page.mouse.click(w / 2, 72);   // the empty foot of the page head
    }
    if (ht >= 728 && w > 1000) {
      await h.panel('Keep both feet', 'Keep both feet', 'diagram');
      ok(await g(() => { const r = document.querySelector('[data-fig-act="empty"]').getBoundingClientRect(), p = document.querySelector('[data-fig-panel]').getBoundingClientRect(); return !!document.querySelector('#figWhy') && r.bottom <= p.bottom; }), `${name}: why Suggest is off, and Start empty, show without a scroll`);
      ok((await small()) === 0, `${name}: the tiles stay 44 px or more`);
      await page.mouse.click(w - 700, 20);
    }
    ok(!bad.length && seen && pic, `${name}: inside the editor card or the window's height, over nothing, all of it reachable${bad.length ? ` (${bad.join(' ; ')})` : ''}`);
    if (ht === 728 && w > 1000) ok(await g(() => document.documentElement.scrollHeight <= innerHeight), '1287 × 728: 06 is still one screen');
  }
  // Beside the menu when there is room: the menu at the floating button of a passage near the left edge.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(150);
  await h.select('Keep both feet');
  await page.waitForSelector('[data-imp-float]:not([hidden])');
  await page.click('[data-imp-float]');
  const m0 = await g(() => document.querySelector('[data-imp-menu]').getBoundingClientRect().left);
  await page.click('[data-imp-image]');
  const near = await h.box();
  ok(near.menu && !near.over && near.win, `room beside the menu: both show (menu at ${Math.round(m0)}: ${JSON.stringify(near)})`);
  await page.click('[data-fig-kind="diagram"]');
  ok((await h.box()).menu, 'also with the types');
  await page.click('[data-imp-act="custom"]');
  ok((await state()) === '' && (await has('[data-imp-send]')), 'another action of the menu closes the panel');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  // Large text (the reader's own size): fewer tiles beside each other, no sideways scroll.
  await g(() => { document.documentElement.style.fontSize = '200%'; });
  await h.panel(A, B, 'diagram');
  const big = await h.box();
  ok(!big.side && !big.page && big.win, `200% text: no sideways scroll (${JSON.stringify(big)})`);
  await g(() => { document.documentElement.style.fontSize = ''; });
  return log.join('\n');
};

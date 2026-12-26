// v4 Create image, Part 9b: a figure opened with "Open in 06" stays in view when the figures are drawn again, because the
// book's font came later. Safari 27 put the text at its end about 180 ms after that; and where the browser does not keep
// the place, taller figures above push the figure away. From 07 with its bar and from 08 without it, a figure taller than
// the text area, a section that cannot be changed, 900 px, and 600 px, where the page scrolls. fixture-fig-hold.js.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await figHelpers(page).open(W1, st.s42);
  const H = holdHelpers(page), js = JSON.stringify;
  const names = ['steps', 'timeline', 'cycle', 'venn', 'pyramid', 'matrix', 'tree', 'numbers'], long = await H.text(names.map((n) => FIG_TYPES[n]));
  const tall = FIG_OF('comparison', Array.from({ length: 6 }, () => Array.from({ length: 4 }, () => 'W'.repeat(80))), 'W'.repeat(200), 'A large table.');
  const two = await H.text([FIG_STEPS, tall, tall]);

  /* ── 1. Both ways in, and each kind of move ── */
  for (const [way, open] of [['from 07', H.session], ['from 08', H.solo]]) {
    for (const [what, o] of [['the jump of Safari', { grow: 0, jump: 'safari' }], ['taller figures', { grow: 90 }], ['taller figures and a jump at once', { grow: 90, jump: 'now' }]]) {
      await open(long, 5);
      const on = await H.picked(5), a = await H.see(), drawn = await H.redraw(o), b = await H.see();
      ok(on && a.seen && drawn, `${way}, ${what}: the figure is selected and in view, then all are drawn again (${js([on, a.seen, drawn])})`);
      ok(b.seen && b.on === 5, `${way}, ${what}: it is in view after that (top ${a.top} → ${b.top}, scroll ${a.scroll} → ${b.scroll})`);
      ok(b.focus && b.range === a.range && js(b.said) === js(a.said) && b.said.filter((x) => /Selected/.test(x)).length === 1, `${way}, ${what}: the focus and the selection stay, and it is said once (${js(b.said)})`);
    }
  }

  /* ── 2. Taller than the text area: its top is in view ── */
  await H.solo(two, 2);
  await H.picked(2);
  const t1 = await H.see();
  await H.redraw({ grow: 60, jump: 'safari' });
  const t2 = await H.see();
  ok(t1.tall && t1.seen && t2.seen && t2.on === 2, `the second of two equal tall figures: its top is in view, before and after (${t1.top}, ${t2.top})`);

  /* ── 3. A section that cannot be changed: only scrolled to ── */
  await H.session(long, 5, null, { content: `Other words.\n\n${long}`, base_version_id: '99999999-0000-4000-8000-000000000001', saved_at: new Date().toISOString() });
  await H.h.until(() => { const e = document.querySelector('[data-editor]'); return e && e.getAttribute('contenteditable') === 'false' && window.__fontIsIn; });
  await page.waitForTimeout(150);
  const l1 = await H.see(5);
  await H.redraw({ grow: 90, jump: 'safari' });
  const l2 = await H.see(5);
  ok(l1.seen && l2.seen && l2.on === -1, `a locked section: the figure is in view before and after, and nothing is selected (${js([l1.seen, l2.seen, l2.on])})`);

  /* ── 4. 900 px, and 600 px where the page scrolls and not the text ── */
  for (const width of [900, 600]) {
    await page.setViewportSize({ width, height: 728 });
    await H.session(long, 5);
    await H.picked(5);
    const a = await H.see();
    await H.redraw({ grow: 90, jump: 'safari' });
    const b = await H.see();
    ok(a.seen && b.seen && b.on === 5, `${width} px: in view before and after (${js([a.top, b.top])}; text ${b.scroll}, column ${b.main}, page ${b.page})`);
    if (width === 600) ok(b.page > 0 && !b.scroll, '600 px: it is the page that scrolls');
  }
  return log.join('\n');
};

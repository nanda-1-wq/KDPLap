// v4 Create image, Part 9b: every way the hold of a figure just opened ends (js/write-qc.js): by itself about a second
// after the last change, Previous and Next, another section, leaving 06. After it nothing listens and the browser's scroll
// anchoring is as before. It never ends by itself while 06 waits for the font of the figures or still reads its text: the
// figure is selected again in the new editor. Enter held down is no act. fixture-fig-hold.js.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await figHelpers(page).open(W1, st.s42);
  const H = holdHelpers(page), { h } = H;
  const long = await H.text(['steps', 'timeline', 'cycle', 'venn', 'pyramid', 'matrix', 'tree', 'numbers'].map((n) => FIG_TYPES[n]));
  const FREE = 'auto auto auto', HELD = 'keydown pointerdown wheel touchmove, 1', NONE = ', 0';
  const top = () => page.evaluate(() => { document.querySelector('[data-editor]').scrollTop = 0; });

  /* ── 1. By itself ── */
  for (const [way, open] of [['from 07', H.session], ['from 08', H.solo]]) {
    await open(long, 5);
    await H.picked(5);
    ok((await H.see()).anchor === 'none none none', `${way}: held, the anchoring of the text, its column and the page is off (${(await H.see()).anchor})`);
    await page.waitForTimeout(2200);
    ok((await H.live()) === HELD, `${way}: after 2 seconds with no font it is still held`);
    await H.redraw({ grow: 60, jump: 'now' });
    ok((await H.see()).seen, `${way}: the font came late, and the figure is in view`);
    const ms = 450 + (await H.over()), a = await H.see();
    ok(ms > 700 && ms < 1700 && a.anchor === FREE && (await H.live()) === NONE, `${way}: then it ends by itself, after ${ms > 700 && ms < 1700 ? 'about a second' : `${ms} ms`} (${a.anchor}${await H.live()})`);
    ok(a.on === 5 && a.focus, `${way}: the figure stays selected`);
    await top();
    await H.grow(140);
    ok((await H.see(5)).scroll === 0, `${way}: after that a figure that grows moves nothing`);
  }

  /* ── 2. Previous and Next: the old hold ends, the new figure has its own ── */
  await H.session(long, 5, [3, 5, 6]);
  await H.picked(5);
  await page.click('[data-qc-next]');
  ok(await H.picked(6), 'Next: the next figure is selected');
  ok((await H.live()) === HELD, `one hold only (${await H.live()})`);
  await page.click('[data-qc-prev]');
  await H.picked(5);
  await page.click('[data-qc-prev]');
  ok(await H.picked(3), 'Previous, twice');
  await H.redraw({ grow: 90, jump: 'safari' });
  const p = await H.see();
  ok(p.seen && p.on === 3 && (await H.live()) === HELD, `the figure of the last press is in view after the drawing (${await H.live()})`);

  /* ── 3. Another section, and leaving 06 ── */
  await H.solo(long, 5);
  await H.picked(5);
  const other = await page.evaluate((id) => { const b = [...document.querySelectorAll('[data-ms] [data-section]')].find((e) => e.dataset.section !== id && e.offsetParent); if (b) b.click(); return !!b; }, st.s42);
  await h.until((id) => document.querySelector('[data-editor]') && !location.search.includes(id), st.s42);
  ok(other && (await H.live()) === NONE && (await H.see()).anchor === FREE, `another section, opened by code while the font is not there: it ends at once (${await H.live()})`);
  await H.solo(long, 5);
  await H.picked(5);
  await page.evaluate(() => document.querySelector('[data-step="5"]').click());
  await h.until(() => !document.querySelector('[data-editor]') && /step=5/.test(location.search));
  ok((await H.live()) === NONE && (await page.evaluate(() => getComputedStyle(document.documentElement).overflowAnchor)) === 'auto', `leaving 06 ends it (${await H.live()})`);

  /* ── 4. 06 was open before: it reads its outline and its section again, slowly, and builds the editor anew ── */
  await page.evaluate(() => {
    window.__wait = 1800;
    const read = kdp.getOutline;
    kdp.getOutline = async (...a) => { await new Promise((r) => setTimeout(r, window.__wait)); return read.apply(kdp, a); };
  });
  const again = async (act) => {
    const item = await H.item(long, 5);
    await H.go([item], 0, false);
    await H.picked(5);
    await page.evaluate(() => { window.__first = document.querySelector('[data-editor]'); });
    if (act) await act();
    await h.until(() => { const e = document.querySelector('[data-editor]'); return e && e !== window.__first && !window.__first.isConnected; });
    await page.waitForTimeout(400);
    return H.see(5);
  };
  const r1 = await again(async () => { await page.waitForTimeout(1300); ok((await H.live()) === HELD, 'read again, slowly: still held after 1.4 seconds'); });
  ok(r1.on === 5 && r1.seen && r1.focus, `the new editor: the figure is selected again and in view (${r1.on}, ${r1.seen}, ${r1.focus})`);
  await page.evaluate(() => document.querySelector('[data-step="5"]').click());
  await h.until(() => !document.querySelector('[data-editor]'));
  const r2 = await again(async () => { await page.mouse.move(700, 500); await page.mouse.wheel(0, -900); await page.waitForTimeout(150); ok((await H.live()) === NONE, 'scrolled meanwhile: that ends the hold'); });
  ok(r2.on === 5 && r2.seen, `the new editor opens at the figure, not at its top (${r2.on}, ${r2.seen})`);
  await page.evaluate(() => document.querySelector('[data-step="5"]').click());
  await h.until(() => !document.querySelector('[data-editor]'));
  const r3 = await again(() => page.keyboard.press('ArrowDown'));
  ok(r3.on === -1, `a key meanwhile: the author goes on, and nothing is selected again (${r3.on})`);

  /* ── 5. Enter held down ── */
  await H.solo(long, 5);
  await H.picked(5);
  for (let i = 0; i < 24; i++) {
    await page.evaluate(() => { const e = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true }); document.activeElement.dispatchEvent(e); window.__free = (window.__free || 0) + (e.defaultPrevented ? 0 : 1); });
    if (i === 2) await H.redraw();
    await page.waitForTimeout(60);
  }
  ok((await page.evaluate(() => window.__free)) === 0 && (await H.live()) === HELD, 'Enter held down for 2 seconds is dropped each time, and the hold goes on');
  ok(st.writes ? !st.writes.some((w) => w.fn === 'save_version') : true, 'nothing was saved');
  return log.join('\n');
};

// v4 Create image, Part 9b: the page never pulls the author back. While a figure just opened is held in view, the author
// scrolls (wheel, touch, a key, the scroll bar) or clicks; then the figures are drawn again and are taller. What the author
// reads stays where it is, the figure is not brought back, and the browser's scroll anchoring is as before. A scroll by
// code is not the author's: the hold goes on. fixture-fig-hold.js.
// Playwright starts its browser with no scroll bars, so the scroll bar has a second browser that shows them.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const FREE = 'auto auto auto', HELD = 'keydown pointerdown wheel touchmove, 1', NONE = ', 0';

  const acts = {
    wheel: async (p, b) => { await p.mouse.move(b.x + b.w / 2, b.y + b.h / 2); await p.mouse.wheel(0, -1500); },
    touch: async (p, b) => {
      const cdp = await p.context().newCDPSession(p), x = b.x + b.w / 2, y = b.y + 60, at = (dy) => [{ x, y: y + dy }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
      for (let i = 1; i <= 12; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i * 45) });
      for (let i = 0; i < 4; i++) { await p.waitForTimeout(40); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(541 + (i % 2)) }); }   // the finger rests: no glide after it
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    },
    'the key PageUp': async (p) => { for (let i = 0; i < 3; i++) await p.keyboard.press('PageUp'); },
    'the scroll bar': async (p, b) => {
      const bar = await p.evaluate(() => { const e = document.querySelector('[data-editor]'); return { w: e.offsetWidth - e.clientWidth, thumb: (e.scrollTop + e.clientHeight / 2) / e.scrollHeight }; });
      ok(bar.w === 16, `the scroll bar can be seen (${bar.w} px)`);
      const x = b.x + b.w - 8, y = b.y + b.h * bar.thumb;
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x, y - 120, { steps: 6 });
      await p.mouse.up();
    }
  };
  const start = async (p) => {
    await p.setViewportSize({ width: 1440, height: 900 });
    await figHelpers(p).open(W1, globalThis.__store.s42);
    const H = holdHelpers(p);
    return { H, long: await H.text(['steps', 'timeline', 'cycle', 'venn', 'pyramid', 'matrix', 'tree', 'numbers'].map((n) => FIG_TYPES[n])) };
  };
  const box = (p) => p.evaluate(() => { const r = document.querySelector('[data-editor]').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  async function one(p, { H, long }, way, name) {
    await H[way === 'from 07' ? 'session' : 'solo'](long, 5);
    if (name === 'the scroll bar') await p.addStyleTag({ content: '.wr-editor::-webkit-scrollbar { width: 16px; } .wr-editor::-webkit-scrollbar-thumb { background: #888; }' });
    const on = await H.picked(5), a = await H.see(), held = await H.live();
    await acts[name](p, await box(p));
    for (let x = -1, y = (await H.see()).scroll, n = 0; x !== y && n < 30; n++) { x = y; await p.waitForTimeout(120); y = (await H.see()).scroll; }   // until the text stands still
    const b = await H.see(5), free = await H.live(), drawn = await H.redraw({ grow: 90 }), c = await H.see(5);
    ok(on && a.seen && held === HELD && b.scroll < a.scroll - 300 && b.away, `${way}, ${name}: the author scrolls away from the held figure (${a.scroll} → ${b.scroll}; ${held})`);
    ok(drawn && c.away && c.first.name === b.first.name && Math.abs(c.first.y - b.first.y) <= 2, `${way}, ${name}: all are drawn again, and "${b.first.name}" stays where it was (${b.first.y} → ${c.first.y})`);
    ok(b.anchor === FREE && free === NONE, `${way}, ${name}: the hold is over, the anchoring is as before, nothing listens (${b.anchor}${free})`);
  }

  const here = await start(page), { H } = here;
  for (const way of ['from 07', 'from 08']) for (const name of ['wheel', 'touch', 'the key PageUp']) await one(page, here, way, name);

  /* A click in the text ends it too, and code that scrolls does not. */
  await H.solo(here.long, 5);
  await H.picked(5);
  await page.evaluate(() => { document.querySelector('[data-editor]').scrollTop = 0; });
  await page.waitForTimeout(150);
  ok((await H.live()) === HELD, 'a scroll by code is no act of the author: the figure is still held');
  await H.redraw({ grow: 90 });
  ok((await H.see(5)).seen, 'and the next drawing brings it back');
  const b = await box(page);
  await page.mouse.click(b.x + 80, b.y + 12);
  ok(!(await H.held()) && (await H.live()) === NONE, `a click in the text ends it (${await H.live()})`);

  const seen = await page.context().browser().browserType().launch({ channel: 'chromium', ignoreDefaultArgs: ['--hide-scrollbars'] });
  try {
    const p = await (await seen.newContext()).newPage();
    await setup(p);
    const there = await start(p);
    for (const way of ['from 07', 'from 08']) await one(p, there, way, 'the scroll bar');
  } finally { await seen.close(); }
  return log.join('\n');
};

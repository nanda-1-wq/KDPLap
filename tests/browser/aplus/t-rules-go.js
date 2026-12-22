// v3 stage 3 Part 10: the links of the rules card, the keyboard, typing, and a narrow window. A link takes the focus to
// the field or the button of its picture; a field that is closed is opened first. Typing draws the card again once, after
// a pause, without moving the page or the focus. 900 px and 200% text: under the modules, nothing runs out sideways.
const test = async page => {
  const { log, ok } = AP.log(), st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  const T = (id, text, more) => ({ id, type: 'text', src: null, text, x: 40, y: 60, w: 500, size: 40, color: '#14213D', font: 'Inter', weight: 600, ...more });
  await AP.mods(page, [
    AP.mod('single_left', 1, { text: { heading: '', body: 'Get your copy.' } }, [AP.good(600, 600)]),
    AP.mod('three_images', 2, {}, [AP.good(300, 300), AP.good(300, 300, { alt: '' }), AP.good(300, 300, { layers: [T(1, 'Buy now', { w: 280 })] })]),
    AP.mod('single_right', 3, {}, [{ alt: 'Nothing on it yet' }]),
    AP.mod('standard_text', 4, { text: { heading: 'A Bestselling Method', body: 'Plain words.' } })
  ]);
  const go = async (rule, i = 0) => {
    const b = (await page.$$(`[data-ap-found] [data-ap-rule="${rule}"] [data-ap-go]`))[i];
    await b.focus();
    await page.keyboard.press('Enter');
    return page.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(); return { attr: [...a.attributes].map((x) => x.name).filter((x) => /^data-ap/.test(x)).join(), module: (a.closest('[data-ap-module]') || { dataset: {} }).dataset.apModule, pic: (a.closest('[data-ap-picture]') || { dataset: {} }).dataset.apPicture, seen: r.top >= 0 && r.bottom <= innerHeight }; });
  };
  let g = await go('buy');
  ok(/data-ap-body/.test(g.attr) && g.module === 'mod-1' && g.seen, `a body text: its field (${JSON.stringify(g)})`);
  g = await go('buy', 1);
  ok(/data-ap-edit/.test(g.attr) && g.pic === 'pic-2-3' && g.seen, `words on a picture: Edit picture of that picture (${JSON.stringify(g)})`);
  g = await go('alt_missing');
  ok(/data-ap-alt/.test(g.attr) && g.pic === 'pic-2-2' && g.seen, `an alt text: its field (${JSON.stringify(g)})`);
  g = await go('picture_missing');
  ok(g.module === 'mod-3' && /data-ap-change/.test(g.attr) && g.seen, `no picture yet: Change picture (${JSON.stringify(g)})`);
  g = await go('boast');
  ok(/data-ap-heading/.test(g.attr) && g.module === 'mod-4' && g.seen, `a headline: its field (${JSON.stringify(g)})`);

  /* ── Mark as OK and Undo by keyboard ── */
  await page.focus('[data-ap-rule="boast"] [data-ap-mark]');
  await page.keyboard.press('Space');
  ok(/^data-ap-unmark=/.test(await AP.focused(page)), 'Space marks it, the focus is on Undo');
  await page.keyboard.press('Enter');
  ok(/^data-ap-mark=/.test(await AP.focused(page)), 'Enter undoes it, the focus is on Mark as OK');
  await AP.saved(page);
  const ring = await page.$eval('[data-ap-rule="boast"] [data-ap-mark]', (e) => { const s = getComputedStyle(e); return `${s.outlineWidth} ${s.outlineStyle} ${s.outlineOffset}`; });
  ok(ring === '2px solid 2px', `the focus ring is 2 px, 2 px off (${ring})`);

  /* ── Typing: one redraw after the pause; the caret, the focus and the page stay ── */
  await page.evaluate(() => {
    window.__draws = 0;
    new MutationObserver((l) => { window.__draws += l.filter((m) => [...m.addedNodes].some((n) => n.matches && n.matches('[data-ap-rules]'))).length; }).observe(document.querySelector('.ap-side'), { childList: true });
  });
  const H = '[data-ap-module="mod-4"] [data-ap-heading]';
  await page.focus(H);
  await page.keyboard.press('End');
  const top = await page.$eval(H, (e) => Math.round(e.getBoundingClientRect().top));
  await page.keyboard.type(' for Busy Adults', { delay: 30 });
  ok(await page.evaluate(() => window.__draws) === 0, 'while the writer types nothing is drawn again');
  await page.keyboard.press('Meta+a');
  await page.keyboard.type('Plain Words', { delay: 10 });
  await page.waitForSelector('[data-ap-rule="boast"][data-ap-kind="clear"]', { timeout: 3000 });
  const after = await page.evaluate((h) => ({ on: document.activeElement === document.querySelector(h), at: document.activeElement.selectionStart, top: Math.round(document.querySelector(h).getBoundingClientRect().top), draws: window.__draws }), H);
  ok(after.on && after.at === 11 && after.top === top && after.draws === 1, `then once: the caret and the page stay (${JSON.stringify(after)}, top was ${top})`);
  await page.keyboard.type('.');
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => window.__draws) === 1, 'a key that changes no rule draws nothing');
  await AP.saved(page);

  /* ── The focus stays on a link when its card is drawn again ── */
  await page.focus('[data-ap-found] [data-ap-rule="alt_missing"] [data-ap-go]');
  const was = await AP.focused(page);
  await page.evaluate(() => { const e = document.querySelector('[data-ap-module="mod-4"] [data-ap-heading]'); e.value = 'Buy Now'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForFunction(() => document.querySelectorAll('[data-ap-found] [data-ap-rule="buy"]').length === 3, null, { timeout: 3000 });
  ok(await AP.focused(page) === was, `the focus stays on its link (${was})`);
  await AP.saved(page);

  /* ── 900 px, then 200% text ── */
  await page.setViewportSize({ width: 900, height: 900 });
  await page.waitForTimeout(150);
  const flow = () => page.evaluate(() => {
    const m = document.querySelector('.ap-main').getBoundingClientRect(), s = document.querySelector('.ap-side').getBoundingClientRect(), d = document.documentElement;
    const out = [...document.querySelectorAll('.ap-side *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > s.right + 1; }).length;
    const small = [...document.querySelectorAll('.ap-side button, .ap-side a')].filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.textContent.trim());
    return { under: s.top >= m.bottom, full: Math.abs(s.width - m.width) <= 1, side: d.scrollWidth <= d.clientWidth, out, small };
  });
  let f = await flow();
  ok(f.under && f.full && f.side && !f.out && !f.small.length, `900: under the modules, full width, no sideways scroll, every button 44 px (${JSON.stringify(f)})`);
  await page.evaluate(() => { document.body.style.zoom = 2; });
  f = await flow();
  ok(f.side && !f.out, `200%: nothing runs out (${JSON.stringify(f)})`);
  AP.allowList(ok);
  return log.join('\n');
};

// v3 stage 3 Part 9 at 900 wide (99e card 20) and in a short window: no sideways scroll, 44 px click areas, the Add module
// dialog can be read to its end, the editor boards fit the width. Then the acts that wait offline, and Remove and Move.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 900, height: 700 });
  const F = (w) => ({ layers: [AP.fill(w, 600)] });
  await AP.mods(page, [AP.mod('three_images', 1, {}, [F(600), F(600), F(600)]), AP.mod('single_right', 2, {}, [F(600)]), AP.mod('image_overlay', 3, {}, [F(1940)]), AP.mod('standard_text', 4)]);

  const wide = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  const outside = () => page.evaluate(() => [...document.querySelectorAll('[data-ap-module]')].flatMap((c) => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('button, input, textarea, canvas, .ap-count')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.left < r.left - 1 || b.right > r.right + 1); }).map((e) => e.className); }));
  const small = (root) => page.evaluate((s) => [...document.querySelectorAll(`${s} :is(button, input:not(.sr-only), textarea)`)].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.height < 43.5; }).map((e) => `${e.className} ${e.textContent.trim()}`), root);
  ok((await wide()) && !(await outside()).length, `the cards fit, no sideways scroll (${await outside()})`);
  ok(!(await small('[data-ap-modules]')).length, `every control of the cards is 44 px high (${await small('[data-ap-modules]')})`);
  const over = await page.evaluate(() => { const a = [...document.querySelectorAll('[data-ap-picture]')].map((e) => e.getBoundingClientRect()); return a.every((r, i) => !i || r.left >= a[i - 1].right); });
  ok(over, 'the three columns do not overlap');

  await page.click('[data-ap-add]');
  await AP.dialog(page, 'add');
  const d = await page.evaluate(() => { const g = document.querySelector('dialog[data-ap-dialog]'), r = g.getBoundingClientRect(); return { in: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, scrolls: g.scrollHeight > g.clientHeight, side: g.scrollWidth <= g.clientWidth }; });
  ok(d.in && d.scrolls && d.side, `the dialog is inside the window and scrolls down only (${JSON.stringify(d)})`);
  await page.keyboard.press('Shift+Tab');
  ok(await page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return document.activeElement.textContent === 'Close' && r.bottom <= innerHeight && r.top >= 0; }), 'the focus on Close brings it into view');
  ok(!(await small('dialog[data-ap-dialog]')).length, 'every button of the dialog is 44 px high');
  await page.keyboard.press('Escape');
  await AP.gone(page);

  // The boards fit the width, up to 100 %: a square one leaves the tools in the window.
  for (const [sel, size, w] of [['[data-ap-picture="pic-1-3"]', '600 × 600', 600], ['[data-ap-module="mod-3"]', '1940 × 600', 1940]]) {
    await page.click(`${sel} [data-ap-edit]`);
    await AP.edReady(page);
    const z = await page.evaluate(() => ({ chip: document.querySelector('[data-ape-zoom]').textContent, z: window.kdpAplusPage._debug().editor.view.z, wrap: document.querySelector('[data-wswrap]').clientWidth, tools: Math.round(document.querySelector('[data-ape-tools]').getBoundingClientRect().top) }));
    ok(z.chip.startsWith(size) && Math.abs(z.z * w - Math.min(w, z.wrap - 16)) < 2 && z.z <= 1 && (await wide()), `${size}: the picture fits the width (${JSON.stringify(z)})`);
    await page.click('[data-ape-done]');
    await AP.drawn(page);
  }

  // Offline: Change picture is refused with its words; words are still typed and saved later.
  await page.context().setOffline(true);
  await page.click('[data-ap-picture="pic-1-1"] [data-ap-change]');
  ok(!(await page.$('dialog[data-ap-dialog]')) && (await AP.status(page)) === 'You’re offline. Try again when you are back online.', 'offline: Change picture says why not');
  await page.fill('[data-ap-module="mod-4"] [data-ap-heading]', 'Typed offline');
  await AP.saved(page, 'offline');
  await page.context().setOffline(false);
  await AP.saved(page);
  ok(st.d.row.modules[3].text.heading === 'Typed offline', 'the words typed offline are saved when back online');

  // Move and Remove work on every kind.
  await page.click('[data-ap-module="mod-1"] [data-ap-down]');
  await AP.saved(page);
  ok(st.d.row.modules.map((m) => m.id).join() === 'mod-2,mod-1,mod-3,mod-4', `Move down (${st.d.row.modules.map((m) => m.id)})`);
  await page.click('[data-ap-module="mod-1"] [data-ap-remove]');
  await AP.dialog(page, 'remove');
  await page.click('[data-ap-dlg-go]');
  await AP.gone(page);
  await AP.saved(page);
  ok(st.d.row.modules.map((m) => m.id).join() === 'mod-2,mod-3,mod-4', 'Remove takes the three pictures away with their module');
  await page.click('[data-ap-restore]');
  await page.waitForSelector('[data-ap-module="mod-1"]');
  await AP.saved(page);
  ok(st.d.row.modules[1].pics.length === 3 && st.d.row.modules[1].pics.every((p) => p.text) && st.d.row.modules[2].look === 'dark', 'Restore brings them back whole');
  AP.allowList(ok);
  return log.join('\n');
};

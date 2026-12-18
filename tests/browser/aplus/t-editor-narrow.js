// v3 stage 3 Part 6: the editor at 900 wide (99e card 20) and the keyboard (as 09's editor). At 900: the picture fits
// the width, the tools are a row of pills under it, the panel is under the tools, the right panel is under the panel;
// nothing scrolls sideways. Keyboard: Tab order (header, tools, panel, picture, right panel), Escape steps back (a menu,
// then the selection), the tools have arrow keys, every button has a 44 px click area and the 2 px ink ring.
const test = async page => {
  const { log, ok } = AP.log();
  await page.setViewportSize({ width: 900, height: 900 });
  await AP.prep(page);
  await AP.edit(page, 2);

  const lay = await page.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; };
    return { doc: document.documentElement.scrollWidth, win: innerWidth, board: r('[data-ape] [data-ws]'), tools: r('[data-ape-tools]'), panel: r('[data-ape-panel]'), aside: r('[data-ape-aside]'),
      pills: getComputedStyle(document.querySelector('[data-ape-tools]')).flexDirection };
  });
  ok(lay.doc <= lay.win, `no sideways scroll (${lay.doc} ≤ ${lay.win})`);
  ok(lay.tools.y > lay.board.y && lay.panel.y >= lay.tools.y + lay.tools.h && lay.aside.y >= lay.panel.y + lay.panel.h && lay.pills === 'row', `picture, then the tool pills, the panel, the right panel (${JSON.stringify(lay)})`);
  const fit = await page.evaluate(() => { const v = window.kdpAplusPage._debug().editor.view; return Math.round(970 * v.z); });
  ok(Math.abs(fit - lay.board.w) <= 40, `the picture fits the width (${fit} in ${lay.board.w})`);

  // Back at 900: the short label.
  ok((await page.$eval('[data-back]', (b) => b.innerText.trim())) === 'Back to A+', 'the short Back label');

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(150);

  // Tab order: Back, … the header's Undo, Redo, Done; then the tools, the panel, the picture.
  await page.focus('[data-view-save] [data-ape-done]');
  await page.keyboard.press('Tab');
  const t1 = await page.evaluate(() => document.activeElement.dataset.apeTool);
  ok(t1 === 'layers', `after Done: the tools (${t1})`);
  await page.keyboard.press('ArrowDown');
  ok((await page.evaluate(() => document.activeElement.dataset.apeTool)) === 'text', 'ArrowDown moves along the tools');
  await page.keyboard.press('Enter');
  ok((await page.getAttribute('[data-ape-tool="text"]', 'aria-pressed')) === 'true' && (await page.getAttribute('[data-ape-panel]', 'aria-label')) === 'Text', 'Enter opens the panel');
  // The Text panel adds a heading, the same way as 09.
  await page.click('[data-ape-panel] [data-add-text="heading"]');
  const e = await AP.ed(page), h = e.layers.at(-1);
  ok(h.type === 'text' && h.size * 70 / 72 >= 28 && e.sel === h.id, `Add a heading: at 28 px or more (${(h.size * 70 / 72).toFixed(1)} px)`);

  // Escape: first the open menu, then the selection; the focus stays in the editor.
  await page.click('[data-ape-bar] [data-k="arr"]');
  ok(!!(await page.$('[data-ape-bar] .cv-pop-arr')), 'Order opens');
  await page.keyboard.press('Escape');
  ok(!(await page.$('[data-ape-bar] .cv-pop-arr')) && (await AP.ed(page)).sel === h.id, 'Escape closes the menu, the selection stays');
  await page.keyboard.press('Escape');
  ok((await AP.ed(page)).sel == null && (await page.evaluate(() => !!document.activeElement.closest('[data-ape]'))), 'Escape again clears the selection; the focus stays in the editor');
  // Escape with nothing selected does not leave the editor.
  await page.keyboard.press('Escape');
  ok(!!(await page.$('[data-ape]')), 'Escape never leaves the editor');

  // Typing in a field keeps its own keys: Delete in the icon search does not remove a layer.
  const n = (await AP.ed(page)).layers.length;
  await AP.pick(page, `[data-hit="${h.id}"]`);
  await AP.tool(page, 'icons');
  await page.fill('[data-ape-panel] [data-icon-q]', 'ab');
  await page.focus('[data-ape-panel] [data-icon-q]');
  await page.keyboard.press('Backspace');
  ok((await AP.ed(page)).layers.length === n, 'Backspace in a field removes no layer');

  // 44 px click areas and the 2 px ink ring. A layer's box on the picture (.cv-hit) is the layer itself, as in 09.
  const sizes = await page.evaluate(() => [...document.querySelectorAll('[data-ape] button, [data-view-save] button')].filter((b) => b.offsetParent && !b.matches('.cv-hit')).map((b) => {
    const r = b.getBoundingClientRect(), a = getComputedStyle(b, '::after');
    const h = a.content !== 'none' && a.position === 'absolute' ? Math.max(r.height, parseFloat(a.height) || 0, 44 * (a.inset !== 'auto' ? 1 : 0)) : r.height;
    return { k: b.dataset.apeTool || b.dataset.k || b.textContent.trim().slice(0, 14), h: Math.round(h) };
  }).filter((x) => x.h < 44 && !/^(grip|eye|lock|menu)$/.test(x.k)));
  ok(sizes.length === 0, `every button has a 44 px click area (${JSON.stringify(sizes.slice(0, 6))})`);
  await page.focus('[data-ape-tool="layers"]');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineOffset}`; });
  ok(ring === 'solid 2px 2px', `the focus ring (${ring})`);

  // The status line names what is selected, for a screen reader.
  await AP.pick(page, `[data-hit="${h.id}"]`);
  ok(/^Selected: text, Your heading\./.test(await AP.status(page)), `the status line (${await AP.status(page)})`);
  AP.allowList(ok);
  return log.join('\n');
};

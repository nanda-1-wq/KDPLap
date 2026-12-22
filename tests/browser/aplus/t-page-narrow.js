// v3 stage 3 Part 5: 1440 (design 99: the side cards right of the modules) and 900 wide (99e card 20: the side cards
// under the modules, "Back to 11", no sideways scroll); the keyboard: the Tab order of a card, the focus ring, Add
// module's dialog with Escape.
const test = async page => {
  const { log, ok } = AP.log();
  const box = () => page.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top + scrollY), w: Math.round(b.width), b: Math.round(b.bottom + scrollY) }; };
    const se = document.scrollingElement, main = document.querySelector('.book-main');
    const cv = document.querySelector('[data-ap-pic] canvas').getBoundingClientRect(), card = document.querySelector('[data-ap-module]').getBoundingClientRect();
    return { main: r('.ap-main'), side: r('.ap-side'), wide: se.scrollWidth > se.clientWidth + 1 || main.scrollWidth > main.clientWidth + 1,
      back: document.querySelector('[data-back]').innerText.trim(), label: document.querySelector('[data-back]').getAttribute('aria-label'), pic: cv.right <= card.right + 0.5 && cv.left >= card.left - 0.5 };
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  await AP.saved(page);
  const b1 = await box();
  ok(b1.side.x > b1.main.x + b1.main.w && Math.abs(b1.side.y - b1.main.y) < 2 && b1.side.w <= 360 && b1.back === 'Back to 11 Publish', `1440: the side cards right of the modules (${JSON.stringify(b1)})`);
  ok(!b1.wide && b1.pic, '1440: no sideways scroll; the picture fits its card');

  await page.setViewportSize({ width: 900, height: 800 });
  await page.waitForTimeout(200);
  const b2 = await box();
  ok(b2.side.y >= b2.main.b && Math.abs(b2.side.w - b2.main.w) <= 2, `900: the side cards under the modules, as wide (${JSON.stringify({ main: b2.main, side: b2.side })})`);
  ok(b2.back === 'Back to 11' && b2.label === 'Back to 11 Publish' && !b2.wide && b2.pic, `900: Back to 11, no sideways scroll, the picture fits (${JSON.stringify({ back: b2.back, label: b2.label, wide: b2.wide, pic: b2.pic })})`);
  const head = await page.evaluate(() => ({ title: document.querySelector('[data-step-title]').textContent, save: document.querySelector('[data-view-save]').innerText.trim() }));
  ok(head.title === 'A+ Content' && head.save === 'Saved', `900: the header (${JSON.stringify(head)})`);

  // The Tab order of a card: Move up, Move down, Remove, Edit picture (on from Part 6), Change picture (Part 7), the
  // alt text, Copy, the prompt, Copy, Add text under the picture.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.focus('[data-ap-module]:first-child [data-ap-up]');
  const order = [];
  for (let i = 0; i < 10; i++) {
    order.push(await page.evaluate(() => { const e = document.activeElement; return e.getAttribute('aria-label') || (e.matches('textarea') ? e.id.split('-')[1] : e.innerText.trim()); }));
    await page.keyboard.press('Tab');
  }
  ok(order.join('|') === 'Move module 01 up|Move module 01 down|Remove module 01|Edit picture|Change picture|alt|Copy the alt text of module 01|pr|Copy the prompt of module 01|Add text under the picture', `the Tab order of a card (${order.join('|')})`);

  // The focus ring: 2 px ink, 2 px off (a button reached with the keyboard).
  await page.focus('[data-ap-module]:first-child [data-ap-down]');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineOffset}`; });
  ok(ring === 'solid 2px 2px', `the focus ring (${ring})`);

  // Add module with the keyboard: Escape closes it and gives the focus back.
  await page.click('[data-ap-module]:nth-child(2) [data-ap-remove]');
  await AP.dialog(page, 'remove');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await AP.gone(page);
  await AP.saved(page);
  await page.focus('[data-ap-add]');
  await page.keyboard.press('Enter');
  await AP.dialog(page, 'add');
  const add = await page.evaluate(() => ({ focus: document.activeElement.dataset.apAddRole, t: document.querySelector('dialog[data-ap-dialog] h2').textContent }));
  ok(add.t === 'Add module' && add.focus === 'method', `Add module opens with the focus on the first choice (${JSON.stringify(add)})`);
  await page.keyboard.press('Escape');
  await AP.gone(page);
  ok(await page.evaluate(() => document.activeElement.matches('[data-ap-add]')), 'Escape closes it; the focus is back on Add module');
  await page.keyboard.press('Enter');
  await AP.dialog(page, 'add');
  await page.keyboard.press('Enter');
  await AP.gone(page);
  await AP.saved(page);
  ok(AP.roles().join() === 'promise,method,benefits,inside,change' && (await page.evaluate(() => document.activeElement.textContent)) === 'Module 02, The method', 'Enter adds it; the focus on its card');

  AP.allowList(ok);
  return log.join('\n');
};

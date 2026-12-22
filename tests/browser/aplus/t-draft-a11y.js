// v3 stage 3 Part 8: Draft A+ words with the keyboard, and 900 wide. Press, page, change, Use these with keys only; every
// control is 44 px high with the ink ring; nothing sticks out sideways at 900 and at 200% text.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 900, height: 900 });
  await AP.open(page);
  await AP.saved(page);
  const at = () => page.evaluate(() => { const e = document.activeElement; return e.id || [...e.attributes].filter((a) => a.name.startsWith('data-')).map((a) => a.name + (a.value ? `=${a.value}` : '')).join() || e.textContent.trim(); });
  const fits = () => page.evaluate(() => {
    const w = document.documentElement.clientWidth, out = [...document.querySelectorAll('[data-ap-draft-foot], [data-ap-draft-foot] *, [data-ap-draft-box] *, dialog[open] *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > w + 1 || r.left < -1); });
    return { side: document.documentElement.scrollWidth <= w, out: out.length };
  });
  const small = () => page.$$eval('[data-ap-draft-foot] :is(a, button), [data-ap-draft-box] :is(a, button, textarea)', (a) => a.filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.textContent.trim() || e.id));

  await page.focus('[data-ap-draft]');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const ring = await page.$eval('[data-ap-draft]', (e) => { const s = getComputedStyle(e); return [s.outlineWidth, s.outlineOffset, s.outlineStyle].join(); });
  ok(ring === '2px,2px,solid', `the ring on the button (${ring})`);
  globalThis.__modes = { genSlow: 500 };
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-ap-drafting]');
  ok((await at()).startsWith('data-ap-draft'), `the focus stays on the button while it runs (${await at()})`);
  let f = await fits();
  ok(f.side && !f.out && !(await small()).length, `drafting at 900: nothing sticks out, 44 px (${JSON.stringify(f)}, ${await small()})`);
  await page.waitForSelector('[data-ap-draft-result]', { timeout: 8000 });
  ok((await at()) === 'ap-draft-h', 'then it goes to the title of the result');

  // The Tab order of the card: the fields, the pager, the angles' link, the three buttons.
  const order = [];
  for (let i = 0; i < 9; i++) { await page.keyboard.press('Tab'); order.push(await at()); }
  ok(order.slice(0, 4).join() === 'ap-dw-headline,ap-dw-line,ap-dw-alt,ap-dw-prompt', `Tab goes through the fields (${order.slice(0, 4)})`);
  ok(/draft-page=-1/.test(order[4]) && /draft-page=1/.test(order[5]) && order[6] === 'data-go=3' && order[7] === 'data-ap-draft-use' && order[8] === 'data-ap-draft-again', `then the pager, Open 03, Use these, Try again (${order.slice(4)})`);
  f = await fits();
  ok(f.side && !f.out && !(await small()).length, `the result at 900: nothing sticks out, 44 px (${JSON.stringify(f)}, ${await small()})`);
  await page.focus('[data-ap-draft-page="1"]');
  await page.keyboard.press('Enter');
  ok((await at()) === 'ap-draft-role' && (await AP.txt(page, '.ap-draft-role')) === '02 The method', 'Next with Enter: the focus is on the name of the next picture');
  const labels = await page.$$eval('[data-ap-dw]', (a) => a.every((e) => document.querySelector(`label[for="${e.id}"]`)));
  ok(labels, 'every field has its label');

  // 200% text.
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  f = await fits();
  ok(f.side && !f.out, `200% text: nothing sticks out (${JSON.stringify(f)})`);
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });

  await page.focus('[data-ap-draft-use]');
  await page.keyboard.press('Space');
  await page.waitForSelector('[data-ap-draft-done]', { timeout: 8000 });
  await AP.saved(page);
  ok((await at()) === 'ap-draft-h', 'Use these with Space: the focus is on "New words on 5 pictures"');
  f = await fits();
  ok(f.side && !f.out && !(await small()).length, `the done card at 900 (${JSON.stringify(f)}, ${await small()})`);

  // The question at 900, with keys.
  await page.fill('[data-ap-module]:nth-child(1) [data-ap-alt]', 'Mine');
  await AP.saved(page);
  await page.focus('[data-ap-draft]');
  await page.keyboard.press('Enter');
  await AP.dialog(page, 'draft');
  f = await fits();
  const lab = await page.$eval('dialog[data-ap-dialog]', (d) => [d.getAttribute('aria-labelledby'), d.getAttribute('aria-describedby')].every((i) => document.getElementById(i)));
  ok(!f.out && lab, `the question fits and is named and described (${JSON.stringify(f)})`);
  await page.keyboard.press('Escape');
  await AP.gone(page);
  ok((await at()) === 'data-ap-draft', `Escape: the focus is back on the button (${await at()})`);
  AP.gens(ok, 1, 'one press, one refused question');
  AP.allowList(ok);
  return log.join('\n');
};

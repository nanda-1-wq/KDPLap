// v3 stage 3 Part 7: Change picture with the keyboard, its sizes and 900 wide (99e card 20). Tab stays inside and reaches the
// ticks, the file button and the crop; Escape closes and gives the focus back; the arrows move the crop; every control
// has a 44 px click area; at 900 and at 390 nothing scrolls sideways.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  AP.ALLOWED = ['book_aplus', 'book_aplus_history', 'cover_assets'];
  await page.setViewportSize({ width: 1440, height: 900 });
  st.d.uploads = [Object.assign(AP.asset(1, 'upload', 'Desk.png'), { width: 1940, height: 1200 })];
  await AP.prep(page);
  const small = () => page.$$eval('dialog[data-ap-dialog] :is(button, label, input[type="range"])', (a) => a.filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') || e.innerText || e.type).trim().slice(0, 40), h: r.height }; }).filter((x) => x.h < 43.5).map((x) => `${x.t}: ${x.h}`));
  const walk = async () => { const seen = []; for (let i = 0; i < 30; i++) { await page.keyboard.press('Tab'); const s = await page.evaluate(() => { const a = document.activeElement; return a.closest('dialog') ? [...a.attributes].map((x) => x.name + (x.value && x.name !== 'data-apc-file' ? `=${x.value}` : '')).find((x) => x.startsWith('data-ap')) : 'OUT'; }); if (seen.includes(s)) return { seen, back: s === seen[0] }; seen.push(s); } return { seen, back: false }; };

  await page.focus('[data-ap-module]:first-child [data-ap-change]');
  await page.keyboard.press('Enter');
  await AP.dialog(page, 'change');
  ok(await page.evaluate(() => document.activeElement.matches('[data-apc-tab="book"]')), 'the focus starts on the first choice');
  ok(!(await small()).length, `From your book: 44 px (${await small()})`);
  await page.click('[data-apc-tab="own"]');
  await page.waitForSelector('[data-apc-asset]');
  ok(await page.evaluate(() => document.activeElement.matches('[data-apc-tab="own"]')), 'the focus stays on the choice pressed');
  ok(!(await small()).length, `Upload your own: 44 px (${await small()})`);
  const w = await walk();
  ok(w.back && !w.seen.includes('OUT') && ['data-apc-rights', 'data-apc-nowords', 'data-apc-choose', 'data-ap-dlg-cancel'].every((k) => w.seen.some((s) => s.startsWith(k))), `Tab goes round inside (${w.seen.join(', ')})`);
  await page.focus('[data-apc-rights]'); await page.keyboard.press('Space'); await page.focus('[data-apc-nowords]'); await page.keyboard.press('Space');
  ok((await page.isChecked('[data-apc-rights]')) && (await page.isChecked('[data-apc-nowords]')) && (await page.evaluate(() => document.activeElement.matches('[data-apc-nowords]'))), 'Space ticks, and the focus stays');

  await AP.give(page, '[data-apc-file]', { w: 2400, h: 1600 });
  await AP.step(page, 'crop');
  ok(await page.evaluate(() => document.activeElement.matches('[data-apc-frame]')), 'the crop has the focus');
  ok(!(await small()).length, `the crop: 44 px (${await small()})`);
  const at = () => page.evaluate(() => JSON.stringify(window.kdpAplusPage._debug().crop));
  const c0 = await at();
  await page.focus('[data-apc-zoom]'); await page.keyboard.press('End');
  await page.focus('[data-apc-frame]'); await page.keyboard.press('ArrowRight');
  const c1 = await at();
  ok(c0 !== c1, `the arrows move it (${c0} → ${c1})`);
  await page.keyboard.press('Escape');
  await AP.gone(page);
  ok(await page.evaluate(() => document.activeElement.matches('[data-ap-module]:first-child [data-ap-change]')), 'Escape closes, the focus is back');

  for (const width of [900, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await AP.change(page, 1, 'own');
    await AP.ticks(page);
    await AP.give(page, '[data-apc-file]', { w: 2400, h: 1600 });
    await AP.step(page, 'crop');
    const o = await page.evaluate(() => { const d = document.querySelector('dialog[data-ap-dialog]'), r = d.getBoundingClientRect(), i = d.querySelector('.dialog-inner'); return { l: r.left, r: innerWidth - r.right, over: i.scrollWidth - i.clientWidth, page: document.documentElement.scrollWidth - innerWidth }; });
    ok(o.l >= 0 && o.r >= 0 && o.over <= 0 && o.page <= 0, `${width} wide: inside the window (${JSON.stringify(o)})`);
    await page.keyboard.press('Escape');
    await AP.gone(page);
  }
  // The editor's Upload panel at 900.
  await page.setViewportSize({ width: 900, height: 900 });
  await AP.edit(page, 1);
  await AP.tool(page, 'upload');
  await page.waitForSelector('[data-ape-panel] [data-add-asset]');
  const p = await page.$$eval('[data-ape-panel] :is(button, label)', (a) => a.filter((e) => e.offsetParent && !e.matches('.cv-sbtn')).map((e) => ({ t: (e.getAttribute('aria-label') || e.innerText).trim().slice(0, 30), h: e.getBoundingClientRect().height })).filter((x) => x.h < 43.5).map((x) => `${x.t}: ${x.h}`));
  ok(!p.length && (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)), `the Upload panel at 900: 44 px, nothing sideways (${p})`);
  AP.allowList(ok);
  return log.join('\n');
};

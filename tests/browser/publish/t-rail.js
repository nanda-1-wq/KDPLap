// v3 stage 2 Part 5b: the open step's row in the sidebar is fully in view (under the pinned top, over the Saved line)
// at 900 x 800 and 1287 x 728, rail and panel: 11, 10 and 09 opened by their address, 10 → 11 and 09 → 10 by Next,
// and after the window grows and shrinks again (the shell's resize, js/book.js rowSeen). A sidebar the writer scrolled
// stays where it is. 09 draws a stub here: the cover suite checks the editor.
// playwright-cli keeps an init script for as long as the browser is open, so the next test file gets the stub too. It
// acts only while this tab holds the flag, and test() below takes the flag away, also when a check stops the test.
const RAIL_STUB = 'nicheink.test.rail09';
const railChecks = async page => {
  const { log, ok } = PU.log();
  const seen = () => page.evaluate(() => {
    const nav = document.querySelector('.book-nav'), row = nav.querySelector('a[aria-current="step"]'), line = nav.querySelector('[data-saved-line]');
    const r = row.getBoundingClientRect(), top = parseFloat(getComputedStyle(nav, '::before').height), l = line.getBoundingClientRect().top;
    return { step: row.dataset.step, in: r.top >= top - 0.5 && r.bottom <= l + 0.5 && r.bottom <= innerHeight, top: Math.round(r.top), bottom: Math.round(r.bottom), line: Math.round(l), pin: Math.round(top), st: Math.round(nav.scrollTop) };
  });
  const stub9 = () => page.addInitScript((flag) => {
    // The cover editor has its own suite: 09 draws a stub, with the Next of a done 09.
    let on = false;
    try { on = sessionStorage.getItem(flag) === 'on'; } catch (e) { /* about:blank has no storage */ }
    if (!on) return;
    const at = setInterval(() => {
      const m = window.kdpBookSteps && window.kdpBookSteps[9];
      if (!m) return;
      clearInterval(at);
      Object.assign(m, { render: (root) => { root.innerHTML = '<p data-stub9>09</p>'; }, nextOff: () => false, nextNote: () => '' });
    }, 1);
  }, RAIL_STUB);
  const opened = async (n, title) => {
    await PU.open(page, n, title);
    if (n === 11) await PU.state(page);
    if (n === 10) await page.waitForSelector('[data-meta-state="ready"]', { timeout: 8000 });
    await page.waitForTimeout(150);
  };
  const next = async (title) => {
    await page.click('[data-next]');
    await PU.title(page, title);
    if (title === 'Publish') await PU.state(page);
    if (title === 'Metadata') await page.waitForSelector('[data-meta-state="ready"]', { timeout: 8000 });
    await page.waitForTimeout(150);
  };
  await stub9();
  await PU.open(page);   // the page's own address, so this test can set the sidebar's shape
  await page.evaluate((flag) => sessionStorage.setItem(flag, 'on'), RAIL_STUB);

  for (const [w, h] of [[900, 800], [1287, 728]]) {
    for (const shape of ['rail', 'panel']) {
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate((s) => localStorage.setItem('nicheink.steps.panel', s === 'panel' ? 'open' : 'closed'), shape);
      const where = `${w} × ${h} ${shape}`;
      await opened(11, 'Publish');
      let s = await seen();
      ok(s.step === '11' && s.in, `${where}: 11 by its address, its row in view (${JSON.stringify(s)})`);
      await opened(10, 'Metadata');
      s = await seen();
      ok(s.step === '10' && s.in, `${where}: 10 by its address (${JSON.stringify(s)})`);
      await next('Publish');
      s = await seen();
      ok(s.step === '11' && s.in, `${where}: 10 → Next → 11 (${JSON.stringify(s)})`);
      await opened(9, 'Cover');
      s = await seen();
      ok(s.step === '9' && s.in, `${where}: 09 by its address (${JSON.stringify(s)})`);
      await next('Metadata');
      s = await seen();
      ok(s.step === '10' && s.in, `${where}: 09 → Next → 10 (${JSON.stringify(s)})`);
      await next('Publish');
      // The window grows (the sidebar's scroll falls back), then shrinks: the row shows again.
      await page.setViewportSize({ width: w, height: h + 500 });
      await page.waitForTimeout(100);
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(150);
      s = await seen();
      ok(s.step === '11' && s.in, `${where}: taller, then back: 11 in view again (${JSON.stringify(s)})`);
    }
  }
  // A sidebar the writer scrolled to the top stays there through a resize.
  await page.setViewportSize({ width: 900, height: 800 });
  await page.evaluate(() => localStorage.setItem('nicheink.steps.panel', 'open'));
  await opened(11, 'Publish');
  await page.evaluate(() => { document.querySelector('.book-nav').scrollTop = 0; });
  await page.waitForTimeout(100);
  await page.setViewportSize({ width: 900, height: 780 });
  await page.waitForTimeout(150);
  const s = await seen();
  ok(!s.in && s.st === 0, `the writer scrolled the sidebar up: a resize leaves it there (${JSON.stringify(s)})`);
  ok(PU.mockErrors().length === 0, `no mock errors (${PU.mockErrors().join(' | ')})`);
  return log.join('\n');
};
const test = async page => {
  try {
    return await railChecks(page);
  } finally {
    await page.evaluate((flag) => { sessionStorage.removeItem(flag); localStorage.removeItem('nicheink.steps.panel'); }, RAIL_STUB);
    await page.setViewportSize({ width: 1440, height: 900 });
  }
};

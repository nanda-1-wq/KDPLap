// v3 stage 1 Part 4 evidence: 10 and 01 at 1440 × 900 and 1287 × 728, the panel open and closed (the 09 shots
// are cover/t-shots-v3p4.js), plus 10 full page and the 10 marks (done, needs review) seen from 01.
const test = async page => {
  const { log, ok } = MD.log();
  const st = globalThis.__store;
  const shape = async (want) => {
    const open = await page.$eval('.book-nav', (n) => n.getBoundingClientRect().width === 280);
    if (open !== (want === 'panel')) await page.click('[data-rail-toggle]');
    await page.waitForTimeout(250);
    return page.$eval('.book-nav', (n) => Math.round(n.getBoundingClientRect().width));
  };
  const view = async (name) => {
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SHOTS}/${name}.png`, timeout: 15000 }).catch(() => log.push('shot timeout ' + name));
    log.push(`SHOT ${SHOTS}/${name}.png`);
  };
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel')).catch(() => {});

  for (const [w, h] of [[1440, 900], [1287, 728]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const [n, title] of [[10, 'Metadata'], [1, 'Brief']]) {
      await MD.open(page, n, title);
      if (n === 10) await MD.ready(page);
      for (const s of ['rail', 'panel']) {
        const nav = await shape(s);
        ok(nav === (s === 'rail' ? 76 : 280) && await MD.noScroll(page), `${String(n).padStart(2, '0')} ${w} × ${h}, ${s}: nav ${nav}, no sideways scroll`);
        await view(`p4-${String(n).padStart(2, '0')}-${w}-${s}`);
      }
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await MD.open(page);
  await MD.ready(page);
  await shape('rail');
  await MD.shot(page, 'p4-10-1440-full', log);

  /* The 10 marks from 01: done (the check, 1 of 2 done), needs review (the amber dot, the flag). */
  st.meta.locked_at = new Date().toISOString();
  await MD.open(page, 1, 'Brief');
  await shape('rail'); await view('p4-01-1440-rail-10-done');
  await shape('panel'); await view('p4-01-1440-panel-10-done');
  st.meta.locked_at = null;
  st.meta.needs_review = true;
  st.meta.review_reasons = ['subtitle'];
  await MD.open(page, 1, 'Brief');
  await shape('rail'); await view('p4-01-1440-rail-10-review');
  await shape('panel'); await view('p4-01-1440-panel-10-review');
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel'));
  ok(MD.mockErrors().length === 0, 'no mock errors');
  return log.join('\n');
};

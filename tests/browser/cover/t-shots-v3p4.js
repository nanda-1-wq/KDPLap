// v3 stage 1 Part 4 evidence: 09 with step 10 in the shell, at 1440 × 900 and 1287 × 728, the panel open and
// closed (10 a link under 09, 11 the hollow circle; RELEASE "0 of 2 done" in the panel). The 10 and 01 shots are
// metadata/t-shots.js. Never in a sweep: it writes images.
const test = async page => {
  const { log, ok } = CV.log();
  const shape = async (want) => {
    const open = await page.$eval('.book-nav', (n) => n.getBoundingClientRect().width === 280);
    if (open !== (want === 'panel')) await page.click('[data-rail-toggle]');
    await page.waitForTimeout(250);
    return page.$eval('.book-nav', (n) => Math.round(n.getBoundingClientRect().width));
  };
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel')).catch(() => {});
  for (const [w, h] of [[1440, 900], [1287, 728]]) {
    await page.setViewportSize({ width: w, height: h });
    await CV.open(page, { design: 'band' });
    for (const s of ['rail', 'panel']) {
      const nav = await shape(s);
      const z = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, rel: [...document.querySelectorAll('.step-group-head')].pop().textContent.replace(/\s+/g, '') }));
      ok(nav === (s === 'rail' ? 76 : 280) && z.sw === w && z.sh === h && z.rel === 'RELEASE0of2done', `09 ${w} × ${h}, ${s}: one screen, no sideways scroll (${JSON.stringify(z)})`);
      await page.screenshot({ path: `${SHOTS}/p4-09-${w}-${s}.png`, timeout: 15000 }).catch(() => log.push('shot timeout'));
      log.push(`SHOT ${SHOTS}/p4-09-${w}-${s}.png`);
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel'));
  ok(CV.mockErrors().length === 0, 'no mock errors');
  return log.join('\n');
};

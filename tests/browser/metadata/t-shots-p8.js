// v3 stage 1 Part 8a evidence: step 10 by keyboard, at 1440 × 900 and 1287 × 728. The focus ring on a button, a field
// and the toolbar, the fields with errors, the lock dialog and the keep-which question with the focus in them.
globalThis.__withFonts = true;   // the real fonts (set before setup)
const test = async page => {
  const { log, ok } = MD.log();
  await page.setViewportSize({ width: 1440, height: 900 });
  await setup(page);
  const st = globalThis.__store;
  const at = (min) => new Date(Date.now() - min * 60e3).toISOString();
  const focusOn = (sel) => page.$eval(sel, (e) => { e.focus({ focusVisible: true }); e.scrollIntoView({ block: 'center' }); });
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(200);
    const path = `${SHOTS}/${name}.png`;
    await page.screenshot({ path, timeout: 60000 }).then(() => log.push(`SHOT ${path}`), () => log.push('shot timeout ' + name));
    ok(await MD.noScroll(page), `${name}: no sideways scroll`);
  };
  for (const [w, h] of [[1440, 900], [1287, 728]]) {
    await page.setViewportSize({ width: w, height: h });
    const n = (name) => `p8-${w}-${name}`;
    await MD.with(page, { ...MD.FULL, locked_at: null, needs_review: false, review_reasons: [] });
    await focusOn('[data-cmd="heading"]');
    await shot(n('01-toolbar-focus'));
    await focusOn('[data-finish]');
    await page.keyboard.press('Enter');
    await page.waitForSelector('[data-lock-dialog][open]');
    await shot(n('02-lock-dialog-focus'));
    await page.keyboard.press('Escape');
    await MD.with(page, { ai_text: 'none', ai_images: 'none', ai_translations: 'none', ai_used: 'yes', ai_tools: 'Claude' });
    await focusOn('[data-f="ai_text"]');
    await shot(n('03-ai-conflict'));
    await MD.with(page, { ...MD.FULL });
    st.meta.updated_at = at(1);
    await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [MD.KEEP, { v: 1, bookId: MB, from: {}, base: at(90), at: at(30), fields: { edition: 'Mine' } }]);
    await MD.open(page);
    await page.waitForSelector('[data-kept-ask]');
    await page.keyboard.press('Tab');
    await shot(n('04-keep-which-focus'));
    await page.click('[data-kept-saved]');
    await MD.ready(page);
  }
  return log.join('\n');
};

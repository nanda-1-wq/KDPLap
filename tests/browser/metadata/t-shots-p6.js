// v3 stage 1 Part 6 evidence: 10 next to designs 97 and 97b, at 1440 × 900 and 1287 × 728, the rail open (97).
// The filled page, then one card a shot: over 4,000, the AI draft, Put it back, keywords, keyword ideas, categories
// with search words, and the AI error states.
globalThis.__withFonts = true;   // the real fonts, for the side-by-side with 97 (set before setup)
const test = async page => {
  const { log, ok } = MD.log();
  const st = globalThis.__store, modes = globalThis.__modes;
  const rail = async () => {
    const open = await page.$eval('.book-nav', (n) => n.getBoundingClientRect().width === 280);
    if (open) await page.click('[data-rail-toggle]');
    await page.waitForTimeout(250);
  };
  const card = (id) => `section[aria-labelledby="meta-h-${id}"]`;
  const shot = async (name, sel) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const path = `${SHOTS}/${name}.png`;
    await (sel ? page.locator(sel).screenshot({ path, timeout: 60000 }) : page.screenshot({ path, fullPage: true, timeout: 60000 })).then(() => log.push(`SHOT ${path}`), () => log.push('shot timeout ' + name));
  };
  // The words of 97.
  const DESC = '<p><b>Study in ten minutes a day, even after a full shift.</b></p><p>You want to learn, but work, family and errands take the hours. This book turns study into small habits you can start tonight, at the kitchen table or on the bus.</p>'
    + '<h4>Inside you will find</h4><ul><li>Ten-minute routines that fit before work, at lunch or after dinner</li><li>Short reviews that help you remember more</li><li>A four-week plan you can restart after a bad week</li></ul><p>Start small. Keep going.</p>';
  const FILL = { description: DESC, unsourced: [], keywords: ['study habits for adults', 'time management for students', 'how to study after work', 'memory techniques that last', 'adult learner motivation', '', ''],
    categories: ['Books › Education & Teaching › Studying & Workbooks › Study Skills', 'Books › Self-Help › Time Management'], explicit: false, rights: 'own', isbn_choice: 'kdp' };
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel')).catch(() => {});

  for (const [w, h] of [[1440, 900], [1287, 728]]) {
    await page.setViewportSize({ width: w, height: h });
    const open = async (over = {}) => { modes.genFail = null; st.versions = []; await MD.with(page, { ...FILL, ...over }); await rail(); };
    const n = (name) => `p6-10-${w}-${name}`;

    await open();
    ok(await MD.noScroll(page), `${w}: filled, no sideways scroll`);
    await shot(n('filled'));

    await open({ description: `${DESC}${`<p>${'This line makes the text longer. '.repeat(112)}</p>`.replace(' </p>', '</p>')}` });
    ok(/characters over/.test(await MD.txt(page, '[data-notes="description"]')), `${w}: over 4,000`);
    await shot(n('too-long'), card('desc'));

    await open({ description: '<p>My own first try at the description.</p>' });
    await page.click('[data-ai-btn="draft"]');
    await page.waitForSelector('[data-ai-result="desc"]');
    ok(await MD.noScroll(page), `${w}: the AI draft`);
    await shot(n('draft-result'), card('desc'));
    await page.click('[data-ai-use]');
    await page.waitForSelector('[data-kept]');
    await page.evaluate(() => document.activeElement.blur());
    await shot(n('put-it-back'), card('desc'));

    await open({ keywords: ['study habits book bestseller', 'atomic habits study method', 'study skills and study habits for adult learners ab', 'micro study habits', '', '', ''] });
    ok((await page.$$('[data-kw-notes] [data-level="red"]')).length === 2 && (await page.$$('[data-kw-notes] [data-level="amber"]')).length === 1, `${w}: keywords, 2 red and 1 amber`);
    await shot(n('keywords'), card('kw'));

    await open({ keywords: ['study tips for working adults', '', '', '', '', '', ''] });
    await page.click('[data-ai-btn="keywords"]');
    await page.waitForSelector('[data-ai-result="kw"]');
    await page.evaluate(() => document.activeElement.blur());
    await shot(n('keyword-ideas'), card('kw'));

    await open({ categories: ['Books › Education & Teaching › Studying & Workbooks › Study Skills', 'Self-Help'] });
    await page.click('[data-ai-btn="categories"]');
    await page.waitForSelector('[data-ai-result="cat"]');
    await page.evaluate(() => document.activeElement.blur());
    ok(await MD.noScroll(page), `${w}: categories with search words`);
    await shot(n('categories-ideas'), card('cat'));

    for (const f of [{ code: 'ai_bad_shape' }, { code: 'ai_unavailable' }, { code: 'not_enough_facts', missing: 'brief' }, { code: 'positioning_not_locked' }]) {
      await open();
      modes.genFail = f;
      await page.click('[data-ai-btn="draft"]');
      await page.waitForSelector(`[data-code="${f.code}"]`);
      await page.evaluate(() => document.activeElement.blur());
      await shot(n(`error-${f.code}`), card('desc'));
    }
    modes.genFail = null;
  }
  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

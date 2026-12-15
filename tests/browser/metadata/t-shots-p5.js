// v3 stage 1 Part 5 evidence: full-page shots of 10 next to design 97, at 1440 × 900 and 1287 × 728, the rail open (97).
// S1 the first visit (nothing answered), filled (97's values), AI Yes with the conflict, explicit Yes.
globalThis.__withFonts = true;   // the real fonts, for the side-by-side with 97 (set before setup)
const test = async page => {
  const { log, ok } = MD.log();
  const st = globalThis.__store;
  const rail = async () => {
    const open = await page.$eval('.book-nav', (n) => n.getBoundingClientRect().width === 280);
    if (open) await page.click('[data-rail-toggle]');
    await page.waitForTimeout(250);
  };
  // Full page, after the fonts: the shared MD.shot stops at 15 s, too short with the web fonts.
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true, timeout: 60000 }).then(() => log.push(`SHOT ${SHOTS}/${name}.png`), () => log.push('shot timeout ' + name));
  };
  const fresh = () => {
    st.meta = null;
    st.book.series_name = null; st.book.series_number = null;
    st.ai = { sections: 30, sections_ai: 12, parts_ai: 0, back_cover_ai: false };
    st.coverMark = null;
  };
  const fill = (over) => Object.assign(st.meta, { explicit: false, rights: 'own', ai_used: null, isbn_choice: 'kdp', edition: null, contributors: [] }, over);
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel')).catch(() => {});

  for (const [w, h] of [[1440, 900], [1287, 728]]) {
    await page.setViewportSize({ width: w, height: h });

    fresh();
    await MD.open(page);
    await MD.ready(page);
    await rail();
    ok(await MD.noScroll(page), `${w}: S1 first visit, no sideways scroll`);
    await shot(`p5-10-${w}-s1-empty`);

    fill({});
    await MD.open(page);
    await MD.ready(page);
    await rail();
    ok(await MD.noScroll(page), `${w}: filled, no sideways scroll`);
    await shot(`p5-10-${w}-filled`);

    fill({ ai_used: 'yes', ai_text: 'none', ai_images: 'none', ai_translations: 'none', ai_tools: 'Claude (Anthropic), inside NicheInk',
      contributors: [{ role: 'editor', first: 'Mira', last: 'Stone' }] });
    st.book.series_name = 'Small Habits'; st.book.series_number = 1;
    await MD.open(page);
    await MD.ready(page);
    await rail();
    ok(await MD.noScroll(page) && await page.$('[data-ai-conflict]') !== null, `${w}: AI Yes with the conflict`);
    await shot(`p5-10-${w}-ai-conflict`);

    fill({ explicit: true, age_min: null, age_max: null, ai_used: 'yes', ai_text: 'some_extensive', ai_images: 'none', ai_translations: 'none' });
    st.book.series_name = null; st.book.series_number = null;
    await MD.open(page);
    await MD.ready(page);
    await rail();
    ok(await MD.noScroll(page) && await page.$eval('[data-f="age_min"]', (s) => s.disabled), `${w}: explicit Yes, reading age off`);
    await shot(`p5-10-${w}-explicit-yes`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel'));
  globalThis.__withFonts = false;
  ok(MD.mockErrors().length === 0, 'no mock errors');
  return log.join('\n');
};

// v4 Create image, Part 7 (plan decision 6, owner answers 3 and 9): the AI question of 10 when AI wrote the words of
// figures. The line counts them, the hint says why, Text is "some" and never "entire" for figures alone, Images stays
// "None", nothing is saved for the author, and a book or a reply with no figure of the AI has the page of before.
const test = async page => {
  const { log, ok } = MD.log();
  const st = globalThis.__store;
  const ai = '.meta-main > section[aria-labelledby="meta-h-ai"]';
  const HINT = 'NicheInk drew these figures. AI suggested their words. KDP does not name this case, so this is the careful answer. You can change it.';
  const line = () => MD.txt(page, `${ai} [data-ai-facts] li`);
  const hint = () => page.$eval(`${ai} [data-ai-figures]`, (e) => e.textContent).catch(() => null);
  const show = async (more) => { st.ai = { sections: 12, sections_ai: 3, parts_ai: 0, back_cover_ai: false, ...more }; await MD.open(page); await MD.ready(page); };
  const saves = () => st.writes.filter((w) => w.table === 'book_metadata' && w.update).length;
  await page.setViewportSize({ width: 1440, height: 900 });

  /* ── 1. No figure of the AI: the page of before, letter for letter ── */
  await show({});
  const old = await page.$eval(ai, (e) => e.innerHTML);
  ok(await hint() === null && !/figure/i.test(old), 'an older reply without figures_ai: no hint, no word of figures');
  await show({ figures_ai: 0 });
  ok((await page.$eval(ai, (e) => e.innerHTML)) === old, 'figures_ai 0: the same card, letter for letter');

  /* ── 2. Two figures, one figure, and figures alone ── */
  await show({ figures_ai: 2 });
  ok((await line()) === 'Text: AI wrote a first draft in 3 of 12 sections and the words of 2 figures (06 Write history)', `the line: ${await line()}`);
  ok((await hint()) === HINT, `the hint: ${await hint()}`);
  ok(await page.$eval(ai, (e) => { const a = e.querySelector('[data-ai-suggest]'), b = e.querySelector('[data-ai-figures]'); return a.nextElementSibling === b && b.getBoundingClientRect().top >= a.getBoundingClientRect().bottom - 1; }), 'the hint stands under the question');
  await show({ sections_ai: 0, figures_ai: 1 });
  ok((await line()).includes('0 of 12 sections and the words of 1 figure (') && /history: Yes\./.test(await MD.txt(page, `${ai} [data-ai-suggest]`)), `figures alone: the suggestion is Yes (${await line()})`);
  ok(!(await page.$(`${ai} input:checked`)) && saves() === 0, 'nothing is chosen for the author, and nothing is saved');

  /* ── 3. The author says Yes: Some sections is suggested, Images stays None ── */
  await page.click(`${ai} input[name="meta-ai_used"][value="yes"]`);
  await page.waitForSelector('[data-ai-suggest-text]', { timeout: 4000 });
  ok(/Some sections/.test(await MD.txt(page, '[data-ai-suggest-text]')) && !/Entire/i.test(await MD.txt(page, '[data-ai-suggest-text]')), `Text: ${await MD.txt(page, '[data-ai-suggest-text]')}`);
  ok((await page.$$('[data-ai-suggest-text]')).length === 1 && (await page.$eval('[data-f="ai_images"]', (s) => s.value)) === '', 'Images has no suggestion of its own, and no answer yet');
  await page.waitForTimeout(1200);
  ok(st.meta && st.meta.ai_used === 'yes' && !st.meta.ai_text && !st.meta.ai_images, `only the answer of the author is saved (${JSON.stringify({ used: st.meta.ai_used, text: st.meta.ai_text, images: st.meta.ai_images })})`);
  await page.selectOption('[data-f="ai_text"]', 'some_minimal');
  await page.selectOption('[data-f="ai_images"]', 'none');
  await page.selectOption('[data-f="ai_translations"]', 'none');
  await page.waitForTimeout(1200);
  ok(/Answered/.test(await MD.txt(page, `${ai} [data-ai-chip]`)) && !(await page.$(`${ai} [data-ai-conflict]`)) && st.meta.ai_images === 'none', 'Some sections and Images None: answered, no warning');
  ok((await hint()) === HINT, 'the hint stays');

  /* ── 4. 900 px ── */
  await page.setViewportSize({ width: 900, height: 900 });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && await page.$eval(`${ai} [data-ai-figures]`, (e) => e.scrollWidth <= e.clientWidth + 1), '900 px: the hint wraps, no sideways scroll');
  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

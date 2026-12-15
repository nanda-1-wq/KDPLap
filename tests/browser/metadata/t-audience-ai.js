// v3 stage 1 Part 5 (design 97, plan "AI question"): Audience and rights, and the AI-generated content card.
// Nothing is preselected. Explicit Yes turns reading age off and clears it in the same save (0042 age check).
// The AI card: the facts line from aiSuggestion, the yes/no first, then Text, Images, Translations and the tool.
// The suggestion is shown, never saved. Yes with no tool fills "Claude (Anthropic), inside NicheInk".
const test = async page => {
  const { log, ok } = MD.log();
  const st = globalThis.__store;
  const patches = () => st.writes.filter((w) => w.table === 'book_metadata' && w.update).map((w) => w.update);
  const settle = async (ms = 1200) => { await page.waitForTimeout(ms); };
  const aud = '.meta-main > section[aria-labelledby="meta-h-aud"]';
  const ai = '.meta-main > section[aria-labelledby="meta-h-ai"]';
  const checked = (name) => page.$$eval(`input[name="${name}"]`, (a) => a.filter((x) => x.checked).map((x) => x.value));
  await page.setViewportSize({ width: 1440, height: 900 });
  await MD.open(page);
  await MD.ready(page);

  /* ── A. Audience and rights: 97's words; nothing preselected ── */
  const legends = await page.$$eval(`${aud} legend, ${aud} .meta-lb`, (a) => a.map((l) => l.textContent.replace(/\s+/g, ' ').trim()));
  ok(legends.join('|') === 'Sexually explicit images or title|Reading age optional|Minimum|Maximum|Publishing rights', `audience labels: ${legends.join('|')}`);
  const ex = await page.$$eval('input[name="meta-explicit"]', (a) => a.map((x) => `${x.value}:${x.closest('label').textContent.trim()}`));
  ok(ex.join('|') === 'no:No|yes:Yes', `explicit: ${ex.join('|')}`);
  const rights = await page.$$eval('input[name="meta-rights"]', (a) => a.map((x) => `${x.value}:${x.closest('label').textContent.trim()}`));
  ok(rights.join('|') === 'own:I own the copyright and I hold the publishing rights|public_domain:This is a public domain work', `rights: ${rights.join('|')}`);
  ok(!(await checked('meta-explicit')).length && !(await checked('meta-rights')).length, 'nothing preselected');
  const ages = await page.$$eval('[data-f="age_min"] option', (a) => a.map((o) => o.value || o.textContent));
  ok(ages[0] === 'Choose' && ages.length === 20 && ages[1] === '0' && ages[19] === '18', `ages: Choose, 0 to 18 (${ages.length})`);
  ok(await page.$eval('[data-f="age_min"]', (s) => s.value === '' && !s.disabled), 'reading age: empty, on');
  ok(await page.$$eval('input[name="meta-explicit"], input[name="meta-rights"]', (a) => a.every((x) => x.closest('label').getBoundingClientRect().height >= 44)), 'each choice is 44 px high');

  /* ── B. Reading age: min above max is not saved ── */
  await page.selectOption('[data-f="age_min"]', '8');
  await settle(400);
  ok(st.meta.age_min === 8 && st.meta.age_max === null, `min 8 saved: ${st.meta.age_min}/${st.meta.age_max}`);
  await page.selectOption('[data-f="age_max"]', '6');
  await settle(400);
  ok(st.meta.age_max === null && /minimum is above the maximum/.test(await MD.txt(page, '[data-age-error]').catch(() => '')), 'min 8, max 6: the error, not saved');
  await page.selectOption('[data-f="age_max"]', '12');
  await settle(400);
  ok(st.meta.age_min === 8 && st.meta.age_max === 12 && await page.$eval('[data-age-error]', (e) => e.hidden).catch(() => false), 'max 12: saved, error gone');

  /* ── C. Explicit Yes turns reading age off and clears it in the same save; No turns it on ── */
  const n0 = patches().length;
  await page.check('input[name="meta-explicit"][value="yes"]');
  await settle(400);
  const yes = patches().slice(n0);
  ok(yes.some((x) => x.explicit === true && x.age_min === null && x.age_max === null), `Yes: explicit, ages null in one save: ${JSON.stringify(yes)}`);
  ok(await page.$$eval('[data-f="age_min"], [data-f="age_max"]', (a) => a.every((s) => s.disabled && s.value === '')), 'Yes: the ages are off and empty');
  ok(/KDP turns reading age off/.test(await MD.txt(page, '[data-age-off]').catch(() => '')), 'Yes: says why reading age is off');
  await page.check('input[name="meta-explicit"][value="no"]');
  await settle(400);
  ok(st.meta.explicit === false && await page.$eval('[data-f="age_min"]', (s) => !s.disabled), 'No: saved, reading age on again');
  await page.check('input[name="meta-rights"][value="own"]');
  await settle(400);
  ok(st.meta.rights === 'own', 'rights saved');

  /* ── D. The AI card before an answer: facts, amber, the yes/no only ── */
  const facts = await page.$$eval(`${ai} [data-ai-facts] li`, (a) => a.map((l) => l.textContent.replace(/\s+/g, ' ').trim()));
  ok(facts.join('|') === 'Text: AI wrote a first draft in 12 of 30 sections (06 Write history)|Images: none (NicheInk makes no AI pictures yet)|Translations: none', `facts: ${facts.join('|')}`);
  ok(await MD.txt(page, `${ai} [data-ai-intro]`).catch(() => '') === 'KDP asks whether AI created any text, images or translations in this book. Here is what you accepted from AI in NicheInk:', 'intro words');
  const usedOpts = await page.$$eval('input[name="meta-ai_used"]', (a) => a.map((x) => `${x.value}:${x.closest('label').textContent.trim()}`));
  ok(usedOpts.join('|') === 'no:No|yes:Yes' && !(await checked('meta-ai_used')).length, `ai_used: No, Yes, none checked (${usedOpts.join('|')})`);
  ok(await page.$(`${ai} [data-ai-more]`) === null, 'before Yes: no Text, Images, Translations or tool');
  ok(/Suggested from your NicheInk history: Yes/.test(await MD.txt(page, `${ai} [data-ai-suggest]`).catch(() => '')), 'the suggestion is shown');
  ok(await MD.txt(page, `${ai} [data-ai-rule]`).catch(() => '') === 'Declare text that AI drafted, even if you edited it a lot. AI that only improved your own writing is not declared.', 'the rule line');
  ok(await page.$eval(ai, (s) => getComputedStyle(s).borderTopColor === 'rgb(138, 90, 0)').catch(() => false), 'the card is amber until answered');
  ok(/Not answered/.test(await MD.txt(page, `${ai} [data-ai-chip]`).catch(() => '')) && await page.$eval(`${ai} [data-ai-chip] svg`, () => true).catch(() => false), 'chip: icon and "Not answered"');
  ok(!patches().some((x) => 'ai_used' in x || 'ai_text' in x), 'the suggestion is never saved');

  /* ── E. Yes: the three answers and the tool, filled when empty ── */
  await page.check('input[name="meta-ai_used"][value="yes"]');
  await settle(400);
  ok(st.meta.ai_used === 'yes' && st.meta.ai_tools === 'Claude (Anthropic), inside NicheInk', `Yes saved with the tool: ${st.meta.ai_tools}`);
  ok(await page.$eval('[data-f="ai_tools"]', (e) => e.value === 'Claude (Anthropic), inside NicheInk' && !e.readOnly && e.maxLength === 300).catch(() => false), 'the tool is visible and editable');
  const sel = async (f) => page.$$eval(`[data-f="${f}"] option`, (a) => a.map((o) => o.textContent));
  const text = await sel('ai_text');
  ok(text.join('|') === 'Choose an answer|None|Some sections, with minimal or no editing|Some sections, with extensive editing|Entire work, with minimal or no editing|Entire work, with extensive editing', `Text options: ${text.join('|')}`);
  const imgs = await sel('ai_images');
  ok(imgs.length === 6 && imgs[1] === 'None' && imgs[2] === 'One or a few AI-generated images, with minimal or no editing', `Images options: ${imgs.join('|')}`);
  ok((await sel('ai_translations')).join('|') === text.join('|'), 'Translations: the Text words');
  ok(await page.$$eval('[data-f="ai_text"], [data-f="ai_images"], [data-f="ai_translations"]', (a) => a.every((s) => s.value === '')), 'no answer preselected');
  ok(/Some sections/.test(await MD.txt(page, '[data-ai-suggest-text]').catch(() => '')), 'the text suggestion: Some sections');
  const lbls = await page.$$eval(`${ai} [data-ai-more] .meta-lb`, (a) => a.map((l) => l.textContent.trim()));
  ok(lbls.join('|') === 'Text|Images|Translations|Which AI tools did you use?', `labels: ${lbls.join('|')}`);

  /* The tool the author typed is kept on No, then Yes. */
  await page.fill('[data-f="ai_tools"]', 'Claude');
  await settle();
  await page.check('input[name="meta-ai_used"][value="no"]');
  await settle(400);
  ok(await page.$(`${ai} [data-ai-more]`) === null && st.meta.ai_used === 'no', 'No hides the answers');
  ok(/Check your answer|AI drafts/.test(await MD.txt(page, `${ai} [data-ai-doubt]`).catch(() => '')), 'No while 06 has AI drafts: the amber note');
  await page.check('input[name="meta-ai_used"][value="yes"]');
  await settle(400);
  ok(await page.$eval('[data-f="ai_tools"]', (e) => e.value === 'Claude').catch(() => false) && st.meta.ai_tools === 'Claude', 'a typed tool is not replaced');

  /* ── F. The conflict: Yes, then None for all three ── */
  for (const f of ['ai_text', 'ai_images', 'ai_translations']) await page.selectOption(`[data-f="${f}"]`, 'none');
  await settle(400);
  const conflict = await MD.txt(page, `${ai} [data-ai-conflict]`).catch(() => '');
  ok(conflict === 'You said Yes to AI, then None for text, images and translations. Change one of them.', `conflict note: "${conflict}"`);
  ok(await page.$eval(`${ai} [data-ai-conflict]`, (e) => e.dataset.level === 'red' && !!e.querySelector('svg')).catch(() => false), 'the conflict is red, with an icon');
  ok(/Answers do not agree/.test(await MD.txt(page, `${ai} [data-ai-chip]`).catch(() => '')), 'chip: "Answers do not agree"');
  ok(st.meta.ai_text === 'none' && st.meta.ai_images === 'none' && st.meta.ai_translations === 'none', 'the answers are saved as they are');
  await page.selectOption('[data-f="ai_text"]', 'some_extensive');
  await settle(400);
  ok(await page.$(`${ai} [data-ai-conflict]`) === null && /Answered/.test(await MD.txt(page, `${ai} [data-ai-chip]`).catch(() => '')), 'Some sections: no conflict, "Answered"');
  ok(await page.$eval(ai, (s) => getComputedStyle(s).borderTopColor === 'rgb(217, 217, 213)').catch(() => false), 'answered: the card border is plain again');

  /* ── G. The facts line with book parts and the back cover; no drafts at all ── */
  st.ai = { sections: 30, sections_ai: 12, parts_ai: 2, back_cover_ai: true };
  await MD.open(page);
  await MD.ready(page);
  ok((await MD.txt(page, `${ai} [data-ai-facts] li`).catch(() => '')) === 'Text: AI wrote a first draft in 12 of 30 sections, 2 book parts and the back cover text (06 Write history)', 'facts: book parts and the back cover');
  st.ai = { sections: 30, sections_ai: 0, parts_ai: 0, back_cover_ai: false };
  st.meta.ai_used = null;
  await MD.open(page);
  await MD.ready(page);
  ok(/Suggested from your NicheInk history: No/.test(await MD.txt(page, `${ai} [data-ai-suggest]`).catch(() => '')), 'no drafts: the suggestion is No');
  st.ai = { sections: 30, sections_ai: 12, parts_ai: 0, back_cover_ai: false };

  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

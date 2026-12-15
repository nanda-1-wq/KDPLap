// v3 stage 1 Part 6 (designs 97, 97b, plan D4): up to 3 typed categories with Add and Remove, the notes, the guide,
// and "Search ideas": words to search for on KDP, as text, no Copy and no KDP list.
const test = async page => {
  const { log, ok } = MD.log();
  const st = globalThis.__store, modes = globalThis.__modes;
  const settle = (ms = 900) => page.waitForTimeout(ms);
  const until = (sel) => page.waitForSelector(sel, { timeout: 4000 }).then(() => true, () => false);
  const CARD = '.meta-main > section[aria-labelledby="meta-h-cat"]';
  const list = () => MD.all(page, '[data-cats] li .meta-cat-t').catch(() => []);
  const label = () => page.$eval('#meta-cat', (e) => e.labels[0].textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
  const add = async (t) => { await page.fill('#meta-cat', t); await page.click('[data-cat-add]'); };
  await page.setViewportSize({ width: 1440, height: 900 });

  /* ── A. Empty ── */
  await MD.open(page); await MD.ready(page);
  ok(await label() === 'Category 1' && await page.$eval('#meta-cat', (e) => e.maxLength === 250 && e.placeholder === 'Type it as KDP shows it, for example Books › Reference › Study Guides'), `the field: ${await label()}`);
  ok(await MD.txt(page, '[data-cat-chip]') === '0 of 3', 'chip 0 of 3');
  ok(/Pick them on KDP, then type the same ones here\. NicheInk keeps them so 11 Publish can list them for you\./.test(await MD.txt(page, `${CARD} [data-cat-guide]`)), 'the guide');
  await page.click('[data-cat-add]');
  ok(/Type a category first/.test(await MD.txt(page, '[data-cat-notes]')) && await page.$eval('#meta-cat', (e) => e.getAttribute('aria-invalid') === 'true' && e === document.activeElement), 'Add with nothing typed says so');

  /* ── B. Add (button and Enter), bold last level, saved ── */
  await add('  Books › Education & Teaching › Study Skills ');
  ok((await list()).join() === 'Books › Education & Teaching › Study Skills', `added: ${await list()}`);
  ok(await page.$eval('[data-cats] li b', (b) => b.textContent) === 'Study Skills', 'the last level is bold (97)');
  ok(await page.$eval('[data-cats] li', (li) => { const c = getComputedStyle(li), r = getComputedStyle(li.querySelector('.meta-cat')); return c.borderTopWidth === '1px' && r.borderTopWidth === '0px' && r.paddingLeft === '0px'; }), 'a row between two lines, not a box (97)');
  ok(await page.evaluate(() => { const b = document.querySelector('[data-ai-btn="categories"]').getBoundingClientRect(), h = document.querySelector('[data-cat-guide]').getBoundingClientRect(); return b.left >= h.right && b.top < h.bottom; }), 'the guide on the left, Search ideas on the right (97)');
  ok(await page.$eval('section[aria-labelledby="meta-h-cat"]', (s) => s.getBoundingClientRect().bottom - s.querySelector('[data-ai-cost]').getBoundingClientRect().bottom <= 26), 'no empty space under the last line');
  ok(await label() === 'Category 2 optional' && await page.$eval('#meta-cat', (e) => e.value === '' && e === document.activeElement), 'the field is empty, focused, Category 2 optional');
  await page.fill('#meta-cat', 'Self-Help');
  ok((await MD.notes(page, '[data-cat-notes]')).join() === 'info:Type it the way KDP shows it, with › between levels.', `note while typing: ${await MD.notes(page, '[data-cat-notes]')}`);
  await page.keyboard.press('Enter');
  ok((await list()).length === 2, 'Enter adds');
  await settle();
  ok(JSON.stringify(st.meta.categories) === '["Books › Education & Teaching › Study Skills","Self-Help"]', `saved: ${JSON.stringify(st.meta.categories)}`);
  ok(/with › between levels/.test((await MD.notes(page, '[data-cats] li:nth-child(2)'))[0] || ''), 'the note stays under its row');
  await add('books › education & teaching › study skills');
  ok((await MD.notes(page, '[data-cats] li:nth-child(3)'))[0] === 'amber:This is the same as category 1.', 'a repeat is marked');
  ok(await page.$('#meta-cat') === null && await MD.txt(page, '[data-cat-chip]') === '3 of 3' && /Remove one to add another/.test(await MD.txt(page, CARD)), '3 of 3: no field, and it says why');
  ok(await page.evaluate(() => document.activeElement.matches('[data-cat-remove]')), 'the focus is on a Remove');

  /* ── C. Remove ── */
  ok(await page.$eval('[data-cats] li:nth-child(3) [data-cat-remove]', (b) => b.getAttribute('aria-label')) === 'Remove category 3', 'Remove is named');
  await page.click('[data-cats] li:nth-child(1) [data-cat-remove]');
  ok((await list()).join() === 'Self-Help,books › education & teaching › study skills' && await label() === 'Category 3 optional', 'removed, the field is back');
  await settle();
  ok(st.meta.categories.length === 2, 'saved');
  ok(/2 of 3/.test(await MD.txt(page, 'button[data-jump="categories"]')), 'Ready row');
  await page.click('button[data-jump="categories"]');
  ok(await page.evaluate(() => document.activeElement.id) === 'meta-cat', 'the Ready row jumps to the field');
  await add('<img src=x onerror="window.__xss=1"> › <b>x</b>');
  ok((await list())[2] === '<img src=x onerror="window.__xss=1"> › <b>x</b>' && await page.$('[data-cats] img') === null, 'a category is drawn as text');

  /* ── D. Search ideas ── */
  await MD.with(page, { categories: [] });
  st.gen = [];
  ok(/^Search ideas AI$/.test(await MD.txt(page, '[data-ai-btn="categories"]')), 'the button: Search ideas AI');
  await page.click('[data-ai-btn="categories"]');
  ok(await until('[data-ai-result="cat"]') && JSON.stringify(st.gen) === JSON.stringify([{ stage: 'meta_categories', bookId: MD.MB }]), 'one call, stage and bookId');
  ok((await MD.all(page, '[data-ai-result="cat"] li')).join('|') === 'study skills|adult continuing education|time management|test preparation|study guides', 'the words');
  ok(/Search these on KDP/.test(await MD.txt(page, '[data-ai-result="cat"]')) && /not categories/.test(await MD.txt(page, '[data-ai-result="cat"]')), 'labeled: search these on KDP');
  ok(await page.$('[data-ai-result="cat"] button') === null && !/Copy/.test(await MD.txt(page, CARD)), 'no Copy, no Add (plan D4)');
  await settle(300);
  ok(st.meta.categories.length === 0, 'nothing is added');
  st.ai6.meta_categories = { words: ['<b>study</b>', 7] };
  await page.click('[data-ai-btn="categories"]');
  await page.waitForFunction(() => document.querySelectorAll('[data-ai-result="cat"] li').length === 1, null, { timeout: 3000 }).catch(() => {});
  ok((await MD.all(page, '[data-ai-result="cat"] li')).join() === '<b>study</b>' && await page.$('[data-ai-result="cat"] li b') === null, 'a word is drawn as text only');
  modes.genFail = { code: 'ai_unavailable' };
  await page.click('[data-ai-btn="categories"]');
  ok(await until('[data-ai-slot="cat"] [data-code="ai_unavailable"]') && await page.$('[data-ai-slot="desc"] [data-ai-notice]') === null, 'an error shows in its own card');
  modes.genFail = null;

  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

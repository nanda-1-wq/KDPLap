// v3 stage 1 Part 6 (designs 97, 97b): the 7 keyword boxes, their counters and notes with the names of 02 Research,
// the autosaved array, and "Suggest from Research": each phrase is added by the author, into the next empty box.
const test = async page => {
  const { log, ok } = MD.log();
  const st = globalThis.__store, modes = globalThis.__modes;
  const settle = (ms = 1200) => page.waitForTimeout(ms);
  const until = (sel) => page.waitForSelector(sel, { timeout: 4000 }).then(() => true, () => false);
  const notes = (i) => MD.notes(page, `[data-kw-notes="${i}"]`);
  const cnt = (i) => MD.txt(page, `[data-kw-count="${i}"]`).catch(() => '');
  const border = (i) => page.$eval(`[data-kw="${i}"]`, (e) => getComputedStyle(e).borderTopColor).catch(() => '');
  const vals = () => page.$$eval('[data-kw]', (a) => a.map((e) => e.value));
  await page.setViewportSize({ width: 1440, height: 900 });

  /* ── A. Seven boxes ── */
  await MD.open(page); await MD.ready(page); await settle(200);
  const labels = await page.$$eval('[data-kw]', (a) => a.map((e) => e.labels[0] && e.labels[0].textContent.trim()));
  ok(labels.join() === '1,2,3,4,5,6,7'.split(',').map((n) => `Keyword ${n}`).join(), `labels: ${labels}`);
  ok((await page.$$eval('[data-kw]', (a) => a.every((e) => e.placeholder === 'Optional' && e.maxLength === 100))), 'Optional, at most 100 (0042)');
  ok(await cnt(0) === '0/50' && await MD.txt(page, '[data-kw-chip]') === '0 of 7 filled', 'counters and chip at 0');
  ok(/Use phrases readers type into Amazon\. Leave out other authors, brands, and claims like “bestseller” or “free”\./.test(await MD.txt(page, '[data-kw-hint]')) && /02 Research/.test(await MD.txt(page, '[data-kw-hint]')), 'the hint, and what the check knows');

  /* ── B. Typing saves the array; an empty box is '' ── */
  await page.fill('[data-kw="0"]', 'study habits for adults');
  await page.fill('[data-kw="2"]', ' time management for students ');
  ok(await cnt(0) === '23/50', `counter: ${await cnt(0)}`);
  await settle();
  ok(JSON.stringify(st.meta.keywords) === JSON.stringify(['study habits for adults', '', 'time management for students', '', '', '', '']), `saved: ${JSON.stringify(st.meta.keywords)}`);
  ok(await MD.txt(page, '[data-kw-chip]') === '2 of 7 filled' && /2 of 7 · optional/.test(await MD.txt(page, 'button[data-jump="keywords"]')), 'chip and Ready row');
  await page.fill('[data-kw="0"]', ''); await page.fill('[data-kw="2"]', '');
  await settle();
  ok(JSON.stringify(st.meta.keywords) === '[]', `all empty: ${JSON.stringify(st.meta.keywords)}`);

  /* ── C. The notes of 97b ── */
  await page.fill('[data-kw="0"]', 'study habits book bestseller');
  await page.fill('[data-kw="1"]', 'atomic habits study method');
  await page.fill('[data-kw="2"]', 'study skills and study habits for adult learners ab');
  await page.fill('[data-kw="3"]', 'micro study habits');
  await page.fill('[data-kw="4"]', 'james clear habits');
  await page.fill('[data-kw="5"]', 'get free study guide');
  await page.fill('[data-kw="6"]', 'stress free study');
  let n = await notes(0);
  ok(n[0] === 'red:Remove “bestseller”. KDP does not allow sales claims in keywords.' && await border(0) === 'rgb(180, 35, 24)', `1: ${n}`);
  n = await notes(1);
  ok(n[0] === 'amber:“Atomic Habits” is another author’s book. KDP can remove keywords that name other books.' && await border(1) === 'rgb(138, 90, 0)', `2: ${n}`);
  n = await notes(2);
  ok(/^red:1 character too long\. KDP keeps 50\.$/.test(n[0]) && await cnt(2) === '51/50' && await page.$eval('[data-kw-count="2"]', (e) => getComputedStyle(e).color === 'rgb(180, 35, 24)'), `3: ${await cnt(2)} ${n}`);
  n = await notes(3);
  ok(n[0] === 'info:These words are already in your title, so this box can carry something new.' && await border(3) === 'rgb(217, 217, 213)', `4: ${n}`);
  ok(/^amber:“James Clear” is an author from your Research/i.test((await notes(4))[0]), `5: ${await notes(4)}`);
  ok(/^red:Remove “free”/.test((await notes(5))[0]), `6, get free is red: ${await notes(5)}`);
  ok(/^amber:KDP can read “free” as a sales claim/.test((await notes(6))[0]), `7, stress free is amber: ${await notes(6)}`);
  ok(await page.$$eval('[data-kw-notes] .meta-fnote', (a) => a.length >= 7 && a.every((e) => e.querySelector('svg'))), 'every note has an icon');
  ok(await page.$eval('[data-kw="0"]', (e) => e.getAttribute('aria-invalid') === 'true' && e.getAttribute('aria-describedby').split(' ').every((i) => document.getElementById(i))) && await page.$eval('[data-kw="1"]', (e) => e.getAttribute('aria-invalid') === 'false'), 'red is invalid, amber is not; described by its note');
  await settle();
  ok(st.meta.keywords[2].length === 51, 'over 50 is kept and saved');
  ok(/3 to fix/.test(await MD.txt(page, 'button[data-jump="keywords"]')), 'Ready row: 3 to fix');
  await page.fill('[data-kw="0"]', 'night study');
  await page.click('button[data-jump="keywords"]');
  ok(await page.evaluate(() => document.activeElement.dataset.kw) === '2', 'the Ready row jumps to the first box to fix');
  await page.fill('[data-kw="3"]', 'Night studies');
  ok((await notes(3)).some((x) => /repeats keyword 1/.test(x)), 'a repeat of box 1');

  /* ── D. Suggest from Research ── */
  await MD.with(page, { keywords: ['study habits for adults', '', 'night study', '', '', 'a', 'b'] });
  st.gen = [];
  await page.click('[data-ai-btn="keywords"]');
  ok(await until('[data-ai-result="kw"]') && JSON.stringify(st.gen) === JSON.stringify([{ stage: 'meta_keywords', bookId: MD.MB }]), 'one call, stage and bookId');
  const rows = await MD.all(page, '[data-ai-result="kw"] li');
  ok(rows.length === 6 && rows[0] === 'study tips for working adults Add' && /Pick any; nothing is added on its own\./.test(await MD.txt(page, '[data-ai-result="kw"]')), `rows: ${rows[0]}`);
  ok((await vals()).join('|') === 'study habits for adults||night study|||a|b', 'nothing is added on its own');
  ok(/KDP can read “free” as a sales claim/.test(rows[5]) && await page.$eval('[data-ai-result="kw"] li:nth-child(6) .meta-fnote', (e) => e.dataset.level) === 'amber', 'a free_word phrase has the amber note');
  await page.click('[data-add="1"]');
  ok((await vals())[1] === 'short study sessions', 'Add fills the next empty box (2)');
  ok(/Added/.test((await MD.all(page, '[data-ai-result="kw"] li'))[1]) && await page.$('[data-add="1"]') === null, 'the row says Added');
  ok(await page.evaluate(() => document.activeElement.dataset.add) === '2', 'the focus goes to the next Add');
  ok(/Added to keyword 2/.test(await page.$eval('[data-kw-said]', (e) => e.textContent)), 'and it is said');
  await page.click('[data-add="0"]'); await page.click('[data-add="2"]');
  ok((await vals()).join('|') === 'study habits for adults|short study sessions|night study|study tips for working adults|learn faster with spaced repetition|a|b', 'boxes 4 and 5');
  ok(await page.$$eval('[data-add]', (a) => a.every((b) => b.getAttribute('aria-disabled') === 'true')) && /All 7 boxes are filled/.test(await MD.txt(page, '[data-ai-result="kw"]')), 'all full: Add is off and says why');
  await page.click('[data-add="3"]', { force: true });   // aria-disabled: Playwright clicks only when forced
  ok((await vals())[6] === 'b', 'a full set is not changed');
  await page.fill('[data-kw="1"]', '');
  ok(await page.$('[data-add="1"]') !== null && await page.$eval('[data-add="3"]', (b) => b.getAttribute('aria-disabled') !== 'true'), 'a box emptied: Add is back, for that phrase too');
  await settle();
  ok(st.meta.keywords[3] === 'study tips for working adults' && st.meta.keywords[1] === '', 'the array is saved');
  ok(/Suggest again/.test(await MD.txt(page, '[data-ai-btn="keywords"]')), 'the button: Suggest again');

  /* ── E. Drawn as text (security L2); wrong form; needs Research ── */
  st.ai6.meta_keywords = { keywords: [{ text: '<img src=x onerror="window.__xss=1">', flags: [] }] };
  await page.click('[data-ai-btn="keywords"]');
  await page.waitForFunction(() => /img/.test((document.querySelector('[data-ai-result="kw"] li') || {}).textContent || ''), null, { timeout: 3000 }).catch(() => {});
  ok(/<img src=x/.test((await MD.all(page, '[data-ai-result="kw"] li'))[0]) && await page.$('[data-ai-result="kw"] img') === null && !(await page.evaluate(() => window.__xss)), 'a phrase is drawn as text only');
  st.ai6.meta_keywords = { keywords: [{ text: 5 }, null] };
  await page.click('[data-ai-btn="keywords"]');
  ok(await until('[data-ai-slot="kw"] [data-code="ai_bad_shape"]'), 'a reply with no phrase: the wrong form');
  modes.genFail = { code: 'not_enough_facts', missing: 'research' };
  await page.click('[data-ai-btn="keywords"]');
  ok(await until('[data-ai-slot="kw"] [data-code="not_enough_facts"]') && /Open 02/.test(await MD.txt(page, '[data-ai-slot="kw"]')), 'needs 02 Research: Open 02');
  await page.click('[data-ai-slot="kw"] [data-go="2"]');
  await page.waitForFunction(() => /step=2/.test(location.search), null, { timeout: 5000 }).catch(() => {});
  ok(/step=2/.test(page.url()), 'it opens 02');
  modes.genFail = null;

  /* ── F. Research can't be read: the boxes still work ── */
  modes.compsFail = true;
  await MD.with(page, { keywords: ['atomic habits study method', 'bestseller'] });
  ok((await notes(0)).length === 0 && /^red/.test((await notes(1))[0]), 'no names to check: the other checks still run');
  modes.compsFail = false;

  /* ── The last row (97): the hint on the left, the button on the right ── */
  await MD.with(page, {});
  ok(await page.evaluate(() => { const b = document.querySelector('[data-ai-btn="keywords"]').getBoundingClientRect(), h = document.querySelector('[data-kw-hint]').getBoundingClientRect(); return b.left >= h.right && b.top < h.bottom; }), 'the hint on the left, Suggest from Research on the right (97)');
  ok(await page.$eval('section[aria-labelledby="meta-h-kw"]', (s) => s.getBoundingClientRect().bottom - s.querySelector('[data-ai-cost]').getBoundingClientRect().bottom <= 26), 'no empty space under the last line');
  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

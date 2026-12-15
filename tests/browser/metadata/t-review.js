// v3 stage 1 Part 7: Needs review on 10 (design 97b), its reasons, and how 04 and 01 set it (0042 triggers in the mock).
const test = async page => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { log, ok } = MD.log();
  await setup(page);
  const st = globalThis.__store, modes = globalThis.__modes;
  const BAN = '[data-review-banner]';
  const dot = () => page.$eval('[data-step="10"]', (e) => !!e.querySelector('.is-review, .step-flag, [class*="review"], [aria-label*="eeds review"]') || /Needs review/.test(e.innerText + (e.title || '') + (e.getAttribute('aria-label') || ''))).catch(() => null);

  /* ── A. The banner and its words ── */
  await MD.with(page, { ...MD.FULL });
  ok(!(await page.$(BAN)), 'no review: no banner');
  await MD.with(page, { needs_review: true, review_reasons: ['subtitle'] });
  const t = await MD.txt(page, BAN).catch(() => '');
  ok(t.startsWith('Needs review: the subtitle changed in 04 Check that the description and keywords still match. The rail shows an amber dot on 10 until you mark it reviewed.'), `the 97b words (${t})`);
  ok(/Open 04 Mark as reviewed$/.test(t) && await page.$eval(BAN, (e) => e.dataset.level === 'amber' && !!e.querySelector('svg')), 'amber, with its icon and both buttons');
  ok(await page.$eval(BAN, (e) => e.getBoundingClientRect().bottom <= document.querySelector('.meta-main').getBoundingClientRect().top).catch(() => false), 'above the cards');
  ok(await dot() === true, 'the rail marks 10');
  ok(await page.$eval('[data-finish]', (b) => b.getAttribute('aria-disabled') === 'true') && (await MD.all(page, '[data-left]')).join() === 'Mark the step as reviewed', 'Finish waits for it');
  await page.click('[data-left="needs_review"]');
  ok(await MD.focused(page) === 'data-mark-reviewed', 'and leads to the button');

  await MD.with(page, { review_reasons: ['title', 'subtitle', 'pen_name'] });
  const many = await MD.txt(page, BAN);
  ok(many.startsWith('Needs review: the title changed in 04, the subtitle changed in 04 and the pen name changed in 01'), `several reasons (${many.slice(0, 110)})`);
  ok((await MD.all(page, '[data-review-go]')).join() === 'Open 04,Open 01', 'one button for each step it needs');
  ok(/the KDP names, the description and keywords still match/.test(many), 'a pen name change: check the KDP names too');
  await MD.with(page, { review_reasons: ['pen_name_renamed'] });
  ok((await MD.txt(page, BAN)).startsWith('Needs review: the pen name was renamed in Pen Names') && (await MD.all(page, '[data-review-go]')).join() === 'Open 01', 'a renamed pen name');
  await MD.with(page, { review_reasons: ['<img src=x>'] });
  ok((await MD.txt(page, BAN)).startsWith('Needs review') && !(await page.$(`${BAN} img`)), 'an unknown reason: the plain words, never markup');

  /* ── B. Mark as reviewed ── */
  modes.reviewFail = 1;
  await page.click('[data-mark-reviewed]');
  ok(await MD.until(page, `${BAN} [data-review-error]`) && st.meta.needs_review === true, 'a failed mark says so, the mark stays');
  await page.click('[data-mark-reviewed]');
  ok(await MD.until(page, BAN, true) && st.meta.needs_review === false && st.meta.review_reasons.length === 0, 'marked: the banner goes');
  ok(await dot() === false, 'the rail dot too');
  ok(await page.$eval('[data-finish]', (b) => b.getAttribute('aria-disabled') !== 'true'), 'Finish is on again');
  ok(await MD.focused(page) === 'meta-h-det', `the focus is not lost (${await MD.focused(page)})`);

  /* ── C. A real change in 04 after Unlock sets it, and the rail knows at once ── */
  await page.click('[data-finish]');
  await page.click('[data-lock-go]');
  await MD.until(page, '[data-done-box]');
  await page.click('[data-done-box] [data-unlock]');
  await MD.until(page, '[data-finish]');
  ok(st.meta.needs_review === false, 'unlocking alone asks for no review');
  await page.click('[data-hint="title"] [data-go="4"]');
  await page.waitForSelector('#ttlSubtitle');
  await page.fill('#ttlSubtitle', 'Short routines for a full workday');
  await page.click('[data-use]');
  await page.waitForFunction(() => /Title saved/.test(document.querySelector('[data-use-status]').innerText));
  await page.waitForTimeout(300);
  ok(st.meta.review_reasons.join() === 'subtitle' && await dot() === true, '04 changes the subtitle: the amber dot on 10 shows while still in 04');
  await page.click('[data-step="10"]');
  await MD.ready(page);
  ok((await MD.txt(page, BAN).catch(() => '')).startsWith('Needs review: the subtitle changed in 04'), '10 says why');
  await page.click('[data-review-go="4"]');
  ok(await page.waitForSelector('#ttlTitle', { timeout: 3000 }).then(() => true, () => false), 'Open 04 opens it');

  /* ── D. The pen name in 01 ── */
  await page.click('[data-step="1"]');
  await page.waitForSelector('#bf-pen:not([disabled])');
  await page.selectOption('#bf-pen', PB);
  await page.waitForTimeout(700);
  ok(st.book.pen === 'Nora Hale' && st.meta.review_reasons.join() === 'subtitle,pen_name', `01 changes the pen name: its reason is added (${st.meta.review_reasons})`);
  await page.click('[data-step="10"]');
  await MD.ready(page);
  ok((await MD.all(page, '[data-review-go]')).join() === 'Open 04,Open 01', 'both steps to open');

  /* The edit under way is not lost by marking. */
  await page.fill('#meta-edition', 'Fourth');
  await page.click('[data-mark-reviewed]');
  await MD.until(page, BAN, true);
  await MD.calm(page);
  ok(st.meta.edition === 'Fourth' && await page.inputValue('#meta-edition') === 'Fourth', 'an edit under way stays');

  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

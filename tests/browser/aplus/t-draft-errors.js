// v3 stage 3 Part 8: every error of Draft A+ words (99d card 12, 99c) has its own words and one next step, one call per
// press, and the page stays as it was: nothing written, the 5 pictures the same.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  await AP.saved(page);
  const before = AP.pageJson();
  st.writes.length = 0;
  const next = await page.evaluate(() => kdpUi.nextMonthUtc());
  // [mode, words, the next step: its words and where it goes ('' = none), level]
  const CASES = [
    [{ status: 409, error: 'positioning_not_locked' }, '03 Positioning is not locked Draft A+ words writes from your locked promise.', 'Open 03 Positioning', '3', 'warn'],
    [{ status: 422, error: 'not_enough_facts', missing: 'brief' }, 'Not enough to write from Add the topic, the target reader and the reader problem in 01 Brief.', 'Open 01 Brief', '1', 'warn'],
    [{ status: 422, error: 'not_enough_facts', missing: 'outline' }, 'Not enough to write from Add at least 3 chapters in 05 Outline.', 'Open 05 Outline', '5', 'warn'],
    [{ status: 429, error: 'monthly_limit' }, `Monthly AI limit reached Draft A+ words works again on ${next}. Your pictures still work.`, '', '', 'error'],
    [{ status: 429, error: 'rate_limited' }, 'Too many AI calls Wait a minute, then try again. This try was not counted.', '', '', 'error'],
    [{ status: 502, error: 'ai_bad_shape' }, 'The AI answer came back in the wrong form Nothing was changed and the call was not counted.', 'Try again', 'again', 'warn'],
    [{ status: 502, error: 'ai_unavailable' }, 'The AI service is not answering Nothing was changed and the call was not counted. Try again in a few minutes.', 'Try again', 'again', 'error'],
    [{ status: 502, error: 'ai_stopped' }, 'The AI service is not answering Nothing was changed and the call was not counted. Try again in a few minutes.', 'Try again', 'again', 'error'],
    [{ status: 500, error: 'server_error' }, 'The AI service is not answering Nothing was changed and the call was not counted. Try again in a few minutes.', 'Try again', 'again', 'error'],
    ['down', 'We couldn’t reach NicheInk Nothing was changed. Check your connection, then try again.', 'Try again', 'again', 'error'],
    ['shape', 'The AI answer came back in the wrong form Nothing was changed.', 'Try again', 'again', 'warn'],
    [{ status: 401, error: 'unauthorized' }, 'Your session has ended Nothing was changed. Sign in, then open A+ Content again.', 'Sign in', '../login.html', 'warn']
  ];
  const good = st.reply;
  let calls = 0;
  for (const [m, words, act, to, level] of CASES) {
    const name = typeof m === 'string' ? m : `${m.error}${m.missing ? ` ${m.missing}` : ''}`;
    globalThis.__modes = m === 'down' ? { genDown: true } : m === 'shape' ? {} : { genError: m };
    st.reply = m === 'shape' ? { stage: 'aplus_words', roles: {} } : good;
    await page.click('[data-ap-draft]');
    calls++;
    await page.waitForFunction((w) => { const e = document.querySelector('[data-ap-draft-error] .ap-ban-title'); return e && w.startsWith(e.textContent); }, words, { timeout: 8000 }).catch(() => {});
    const e = await page.evaluate(() => {
      const b = document.querySelector('[data-ap-draft-error]');
      if (!b) return null;
      const n = b.querySelectorAll('a, button'), x = n[0];
      return { t: [...b.querySelectorAll('.ap-ban-title, .ap-ban-text')].map((p) => p.textContent.trim()).join(' '), n: n.length, act: x ? x.textContent.trim() : '', to: x ? x.dataset.go || (x.hasAttribute('data-ap-draft-again') ? 'again' : x.getAttribute('href')) : '',
        role: b.getAttribute('role'), svg: !!b.querySelector('svg'), level: b.dataset.level, on: document.querySelector('[data-ap-draft]').getAttribute('aria-disabled') !== 'true' };
    });
    ok(e && e.t === words && e.act === act && e.to === to && e.n === (act ? 1 : 0) && e.level === level && e.svg && e.role === 'alert' && e.on, `${name}: its words and next step (${JSON.stringify(e)})`);
    ok(st.gen.length === calls && !st.writes.length && AP.pageJson() === before && (await page.$$('[data-ap-pic] canvas')).length === 5, `${name}: one call, nothing written, the pictures are the same (${st.gen.length} calls)`);
  }
  AP.gens(ok, CASES.length, 'all the errors');

  // Try again after an error: one more call, and the words come.
  globalThis.__modes = { genError: CASES[5][0] };
  await page.click('[data-ap-draft]');
  await page.waitForSelector('[data-ap-draft-error="ai_bad_shape"]');
  globalThis.__modes = {};
  await page.click('[data-ap-draft-error] [data-ap-draft-again]');
  await page.waitForSelector('[data-ap-draft-result]', { timeout: 8000 });
  ok(!(await page.$('[data-ap-draft-error]')), 'Try again: the error is gone, the words are there');

  // An error on Try again keeps the words that are there already.
  await page.fill('[data-ap-dw="headline"]', 'My headline');
  globalThis.__modes = { genError: CASES[6][0] };
  await page.click('[data-ap-draft-result] [data-ap-draft-again]');
  await page.waitForSelector('[data-ap-draft-error]', { timeout: 8000 });
  ok((await page.inputValue('[data-ap-dw="headline"]')) === 'My headline', 'a failed Try again keeps the words that are there');
  ok(!st.writes.length && AP.pageJson() === before, 'still nothing written');

  // The link opens the step.
  globalThis.__modes = { genError: CASES[0][0] };
  await page.click('[data-ap-draft]');
  await page.waitForSelector('[data-ap-draft-error="positioning_not_locked"]');
  await page.click('[data-ap-draft-error] a');
  await page.waitForFunction(() => /step=3/.test(location.search), null, { timeout: 5000 });
  ok(true, 'Open 03 Positioning opens step 3');
  AP.allowList(ok);
  return log.join('\n');
};

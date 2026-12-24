// v4 Create image, STOP 5b: Try again keeps the figure before it until a new one is drawn. Cancel, Back and Esc while it
// works, an error, "does not fit", a figure we cannot draw, what asks first, leaving, and a text from another tab.
// Every answer is made up here.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store, h = figHelpers(page), { g, txt, has } = h;
  st.usage = { month_start: '2026-12-01', resets: '2027-01-01T00:00:00+00:00', limit: 2000000, tokens: 5, by_stage: [] };
  const live = () => txt('[data-live]'), q = h.question, state = h.state;
  const A = 'First you sit', B = 'roll them back and down.', BACK = 'Back to my figure', LOSE = 'Go on without your figure?';
  const WHY = 'Stopped. If the AI had already finished, this call may still count.';
  /** Everything the author sees of the figure. */
  const seen = async () => JSON.stringify([await h.values(), await txt('#figTitle'), await txt('#figCount'), await txt('[data-fig-hidden]'), await txt('[data-fig-alt-say]'),
    await page.$$eval('.fig-num', (ls) => ls.map((l) => l.innerText.replace(/\s+/g, ' ').trim())), await page.$$eval('.fig-mark', (rs) => rs.map((r) => r.dataset.entry)),
    await g(() => (document.querySelector('[data-fig-to][aria-checked="true"]') || { dataset: {} }).dataset.figTo), await h.words()]);
  /** The figure is back when its picture is. */
  const same = async (was, name) => {
    await h.waitState('card').catch(() => {});
    if ((await state()) !== 'card') { ok(false, `${name} (${await state()})`); return; }
    await h.drawn();
    await h.settle();
    const now = await seen();
    ok(now === was, `${name}${now === was ? '' : ` (${was} / ${now})`}`);
  };
  /** Try again from the card, past its question, up to the call. */
  const again = async () => {
    const n = (await h.sent()).length;
    await page.click('[data-fig-again]');
    await page.waitForTimeout(60);
    if (await q()) await h.answer('Try again');
    await h.waitSent(n + 1);
  };
  const fail = async (code = 'ai_unavailable', status = 502) => { await h.reply(status, { error: code }); await h.waitState('error'); };
  await page.setViewportSize({ width: 1440, height: 900 });
  await h.text(FIG_TEXT);

  /* ── 1. A figure with everything changed: another type, a label, the caption, the alt text, a number with no source ── */
  await h.card(FIG_TYPES.timeline);
  await page.click('[data-fig-to="steps"]');
  await page.fill(h.at('items', 0), 'Sit for 77 breaths');
  await page.fill('#fig-caption', 'My caption');
  await h.settle();
  const mine = await seen();
  ok(mine.includes('77') && mine.includes('Verify') && mine.includes('Check the alt text') && mine.includes('My caption'), 'the figure: another type, a new label, a caption, a number with no source, the alt text line');
  await page.click('[data-fig-again]');
  await page.waitForSelector('dialog[open]');
  ok((await q()) === 'Try again? A new figure takes the place of this one, with your changes. If the call fails, you keep this one. Uses AI · about 1 cent. Stay Try again', `the question (${await q()})`);
  await h.answer('Stay');

  /* ── 2. While it works: Cancel, Back and Esc ── */
  for (const [name, press] of [['Cancel', () => h.act('cancel')], ['Back', () => page.click('[data-fig-back]')], ['Esc', () => page.keyboard.press('Escape')]]) {
    await again();
    const gone = await g(() => window.__fig.aborted);
    await press();
    await same(mine, `${name} while it works: the figure is back, with every change`);
    ok((await g(() => window.__fig.aborted)) === gone + 1 && (await txt('[data-fig-again-say]')) === WHY && (await live()).startsWith(`${WHY} Your figure is back.`) && (await h.focus()) === 'title', `${name}: the call is closed, the card says it may count, the title has the focus (${await live()})`);
  }
  await page.click('[data-fig-to="timeline"]');
  ok((await page.inputValue(h.at('items', 0, 'when'))) === 'Minute 1' && (await page.inputValue(h.at('items', 0, 'label'))) === 'Sit for 77 breaths', 'the words kept for the other type come back too');
  await page.click('[data-fig-to="steps"]');

  /* ── 3. A failure ── */
  await again();
  await fail();
  ok((await h.buttons()) === `${BACK}|Try again|Start empty` && (await g(() => document.activeElement.textContent.trim())) === BACK, `an error: "${BACK}" stands first and has the focus (${await h.buttons()})`);
  await page.locator('[data-fig-act]', { hasText: BACK }).click({ timeout: 1500 }).catch(() => {});
  await same(mine, `"${BACK}": every change is there`);
  ok(!(await txt('[data-fig-again-say]')), 'and no line about a stopped call');
  for (const [name, press] of [['Back', () => page.click('[data-fig-back]')], ['Esc', () => page.keyboard.press('Escape')]]) {
    await again();
    await fail('ai_declined');
    await press();
    await same(mine, `${name} after an error does the same`);
  }
  await again();
  await fail();
  await h.act('suggest');
  await h.until(() => window.__fig.pending.length === 1);
  await g(() => window.__fig.fail());
  await h.waitState('error');
  await page.keyboard.press('Escape');
  await same(mine, 'two failures in a row: still there');

  /* ── 4. The month fills up during the calls ── */
  await again();
  st.usage = { ...st.usage, tokens: 2000000 };
  await fail();
  await page.waitForTimeout(200);
  const calls = (await h.sent()).length;
  await h.act('suggest');
  await page.waitForTimeout(100);
  ok((await state()) === 'error' && (await h.note()).startsWith('You have used your AI for this month.') && (await h.buttons()) === `${BACK}|Start empty` && (await h.sent()).length === calls, `Try again with the month used up: no call, the way back stays (${await h.note()})`);
  st.usage = { ...st.usage, tokens: 5 };
  await page.keyboard.press('Escape');
  await same(mine, 'and the figure is there');

  /* ── 5. A figure that does not fit, or cannot be drawn ── */
  const ask = async () => { await page.click('[data-fig-cancel]'); await h.answer('Close'); await h.card(FIG_TYPES.timeline); await page.click('[data-fig-to="steps"]'); await page.fill(h.at('items', 0), 'Sit for 77 breaths'); await page.fill('#fig-caption', 'My caption'); await h.settle(); await again(); };
  await ask();
  await h.reply(200, { stage: 'figure_suggest', fits: false, others: ['steps', 'cycle'] });
  await h.waitState('nofit');
  ok((await h.buttons()) === `${BACK}|Pick another type|Start empty`, `does not fit (${await h.buttons()})`);
  for (const act of ['other', 'empty']) {
    await h.act(act);
    await page.waitForTimeout(80);
    const asked = await q();
    if (asked) await h.answer('Stay');
    ok(asked === `${LOSE} Your figure is not saved. It goes away if you go on. Stay Go on` && (await state()) === 'nofit', `${act === 'other' ? 'Pick another type' : 'Start empty'} asks first, Stay stays (${asked})`);
  }
  await page.keyboard.press('Escape');
  await same(mine, 'Esc: the figure is back');
  await again();
  await h.fits({ ...FIG_TYPES.timeline, items: 'x' });
  await h.waitState('error');
  await page.keyboard.press('Escape');
  await same(mine, 'an answer that fails our check does not replace it');
  await again();
  await g(() => { window.__svg = window.kdpFigureSvg; window.kdpFigureSvg = { draw: () => { throw new Error('test'); } }; });
  await h.fits(FIG_TYPES.timeline);
  await h.waitState('error');
  await g(() => { window.kdpFigureSvg = window.__svg; });
  ok((await h.buttons()).startsWith(BACK), 'a figure that passes the check but cannot be drawn: the way back is there');
  await page.keyboard.press('Escape');
  await same(mine, 'and the figure too');
  return log.join('\n');
};

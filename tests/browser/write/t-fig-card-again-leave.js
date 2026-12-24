// v4 Create image, STOP 5b, the second half of t-fig-card-again.js (each file stays under 30 s): what makes the figure
// that Try again keeps go away. A new figure, a yes, another section, another step, and a text from another tab.
// Every answer is made up here.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store, h = figHelpers(page), { g, txt } = h;
  st.usage = { month_start: '2026-12-01', resets: '2027-01-01T00:00:00+00:00', limit: 2000000, tokens: 5, by_stage: [] };
  const S = (i) => h.at('items', i), q = h.question, state = h.state, LEAVE = 'Leave without the figure?', MINE = 'My own words';
  const first = () => page.inputValue(S(0), { timeout: 1500 }).catch(() => '');
  /** A changed figure, then Try again up to the call. */
  const start = async () => {
    await h.card(FIG_STEPS);
    await page.fill(S(0), MINE);
    const n = (await h.sent()).length;
    await page.click('[data-fig-again]');
    await h.answer('Try again');
    await h.waitSent(n + 1);
  };
  const fail = async () => { await h.reply(502, { error: 'ai_unavailable' }); await h.waitState('error'); };
  await page.setViewportSize({ width: 1440, height: 900 });
  await h.text(FIG_TEXT);

  /* ── 1. Only a new figure, or a yes, takes it away ── */
  await start();
  await h.fits({ ...FIG_STEPS, items: ['New one', 'New two'] });
  await h.waitState('card');
  await h.drawn();
  ok((await first()) === 'New one' && !(await txt('[data-fig-again-say]')), 'a new figure takes its place');
  await page.keyboard.press('Escape');
  await h.answer('Close');
  ok((await state()) === 'type', 'then the old one is gone: Esc and Close go to the types, as before');
  await h.act('empty');
  await page.keyboard.press('Escape');
  ok((await state()) === 'type' && !(await q()), 'and no question speaks of it');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await start();
  await fail();
  await h.act('empty');
  await page.waitForTimeout(80);
  if (await q()) await h.answer('Go on');
  await h.drawn();
  await page.keyboard.press('Escape');
  ok((await state()) === 'type' && !(await q()), 'Start empty after yes: an empty card, the old figure is gone');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await start();
  await h.reply(200, { stage: 'figure_suggest', fits: false, others: ['cycle'] });
  await h.waitState('nofit');
  await h.act('other');
  await page.waitForTimeout(80);
  if (await q()) await h.answer('Go on');
  ok((await state()) === 'type' && (await h.focus()) === 'cycle', 'Pick another type after yes: the types');
  await h.ask();
  await h.act('cancel');
  ok((await state()) === 'type', 'a first call that is cancelled goes to the types, as before');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');

  /* ── 2. Leaving asks as for a figure ── */
  await start();
  for (const [name, go] of [['another section', () => page.click(`[data-section="${st.s43}"]`)], ['another step', () => page.click('[data-step="5"]')]]) {
    await go();
    await page.waitForSelector('dialog[open]');
    const asked = await q();
    await h.answer('Stay');
    ok(asked.startsWith(LEAVE) && (await state()) === 'working', `while it works, ${name}: asks as for a figure (${asked})`);
  }
  await fail();
  await page.click('[data-next]');
  await page.waitForTimeout(120);
  const asked = await q();
  if (asked) await h.answer('Stay');
  ok(asked.startsWith(LEAVE) && (await state()) === 'error', `after an error, Next asks too (${asked})`);
  await h.act('kept');
  await h.waitState('card').catch(() => {});
  ok((await first()) === MINE, 'Stay, then "Back to my figure": every word is there');

  /* ── 3. A passage that moved is found again ── */
  await g(() => { const ed = document.querySelector('[data-editor]'); ed.focus(); getSelection().collapse(ed.querySelector('p').firstChild, 0); });
  await page.keyboard.type('Now. ');
  await page.waitForTimeout(80);
  const n = (await h.sent()).length;
  await page.click('[data-fig-again]');
  await h.answer('Try again');
  await h.waitSent(n + 1);
  await fail();
  await page.keyboard.press('Escape');
  await h.waitState('card').catch(() => {});
  ok((await first()) === MINE, 'the author typed above the passage: the call goes, the figure stays');

  /* ── 4. A text from another tab ── */
  await page.click('[data-fig-again]');
  await h.answer('Try again');
  await h.waitSent(n + 2);
  await fail();
  await g(() => kdpBookSteps[6].flush());
  st.addVersion(st.s42, 'Another text. From another tab.', 'manual');
  await g(() => document.dispatchEvent(new Event('visibilitychange')));
  await h.until(() => !document.querySelector('[data-fig-panel]'));
  await page.waitForTimeout(200);
  ok((await txt('[data-notes]') || '').includes('Your open figure is closed, because the text of this section changed. The figure was not saved.'), `it closes with the message, also from the error (${await txt('[data-notes]')})`);

  /* ── 5. 02 Research comes while the figure waits ── */
  st.research = { competitors: [], sources: [{ id: 's1', kind: 'study', body: 'In the trial 65% slept better.', citation: 'Hale' }], insights: { loves: [], hates: [], gaps: [] } };
  await h.text(FIG_NUM_TEXT);
  await g(() => { const old = kdp.listResearch.bind(kdp); window.__go = []; kdp.listResearch = (id) => new Promise((r) => { window.__go.push(() => r(old(id))); }); });
  await h.card(FIG_NUMBERS, [{ text: '80%', place: ['items', 1, 'value'] }], 'A study asked', 'for 6 weeks.');
  await page.fill(h.at('items', 1, 'value'), '65%');
  await h.settle();
  ok((await txt('[data-fig-numbers]')) === 'Checking the numbers against 02 Research…', 'the check waits for 02 Research');
  const m = (await h.sent()).length;
  await page.click('[data-fig-again]');
  await h.answer('Try again');
  await h.waitSent(m + 1);
  await g(() => window.__go.forEach((f) => f()));
  await page.waitForTimeout(150);
  // The author is in the editor when the call ends: the focus stays there.
  await g(() => { const ed = document.querySelector('[data-editor]'); ed.focus(); getSelection().collapse(ed.querySelector('p').firstChild, 0); });
  await fail();
  ok((await h.focus()) === 'editor', 'the error does not take the focus from the editor');
  await h.act('kept');
  await h.drawn();
  await h.settle();
  const l = await page.$$eval('.fig-num', (ls) => ls.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
  ok((await page.inputValue(h.at('items', 1, 'value'))) === '65%' && l.some((x) => x === '65% · Value 2 · from 02 Research OK'), `and the numbers are checked with it (${JSON.stringify(l)})`);
  return log.join('\n');
};

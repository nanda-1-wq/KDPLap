// v4 Create image, Part 5b: the page asks before a figure is lost. What asks and what does not, Stay keeps every word,
// Try again, another section, Generate section and chapter, Restore, Next, Back and another step, a running call, and
// a text that another tab replaced. Every answer is made up here.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store, h = figHelpers(page), { g, txt, has } = h;
  st.usage = { month_start: '2026-12-01', resets: '2027-01-01T00:00:00+00:00', limit: 2000000, tokens: 5, by_stage: [] };
  const live = () => txt('[data-live]'), S = (i) => h.at('items', i), q = h.question;
  const A = 'First you sit', B = 'roll them back and down.', MINE = 'My own words';
  const step = () => g(() => new URLSearchParams(location.search).get('step'));
  const empty = async () => { await h.panel(A, B, 'diagram', 'steps'); await h.act('empty'); await h.drawn(); };
  /** The question, then Stay: the card is as it was. */
  const stays = async (press, words, name) => {
    await press();
    await page.waitForSelector('dialog[open]', { timeout: 3000 }).catch(() => {});
    const asked = await q();
    if (asked) await h.answer('Stay');
    ok(asked.startsWith(words) && (await h.state()) === 'card' && (await page.inputValue(S(0))) === MINE && !(await q()), `${name}: asks, Stay keeps every word (${asked})`);
  };
  const LEAVE = 'Leave without the figure?', REPLACE = 'Go on without the figure?';
  await page.setViewportSize({ width: 1440, height: 900 });
  await h.text(FIG_TEXT);

  /* ── 1. What is work ── */
  await empty();
  await page.click('[data-fig-cancel]');
  ok((await h.state()) === '' && !(await q()), 'an untouched empty card closes without a question');
  await empty();
  await page.fill(S(0), 'x'); await page.fill(S(0), '');
  await page.keyboard.press('Escape');
  ok((await h.state()) === 'type' && !(await q()), 'typed and taken away again: no question, Esc goes one step back');
  await h.act('empty');
  await page.fill(S(0), MINE);
  await page.keyboard.press('Escape');
  await page.waitForSelector('dialog[open]');
  ok((await q()) === 'Close without the figure? Your figure is not saved. It goes away if you close it. Stay Close' && (await g(() => document.activeElement.textContent.trim())) === 'Stay', `one word is work: Esc asks (${await q()})`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(80);
  ok(!(await q()) && (await page.inputValue(S(0))) === MINE && (await g((s) => document.activeElement === document.querySelector(s), S(0))), 'Esc in the question is Stay, the focus goes back to the field');
  await page.keyboard.press('Escape');
  await h.answer('Close');
  ok((await h.state()) === 'type', 'Close after Esc: one step back');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await h.card(FIG_STEPS);
  await page.click('[data-fig-cancel]');
  ok((await q()).startsWith('Close without the figure?'), 'a figure of the AI is work before any change');
  await h.answer('Close');
  ok((await h.state()) === '' && (await h.focus()) === 'editor', 'Close: away, the editor has the focus');

  /* ── 2. Try again ── */
  await h.card(FIG_STEPS);
  let calls = (await h.sent()).length;
  await page.click('[data-fig-again]');
  await h.waitSent(calls + 1);
  const [one, two] = (await h.sent()).slice(-2);
  ok(!(await q()) && (await h.state()) === 'working' && JSON.stringify(one) === JSON.stringify(two), 'nothing changed: Try again is one new call with the same text and type');
  await h.fits(FIG_STEPS);
  await h.waitState('card');
  await page.fill(S(0), MINE);
  calls++;
  await stays(() => page.click('[data-fig-again]'), 'Try again? A new figure takes the place of this one, with your changes.', 'Try again after a change');
  ok((await h.sent()).length === calls, 'and no call was made');
  await page.click('[data-fig-again]');
  await h.answer('Try again');
  await h.waitSent(calls + 1);
  await h.fits({ ...FIG_STEPS, items: ['New one', 'New two'] });
  await h.waitState('card');
  ok((await page.inputValue(S(0))) === 'New one', 'yes: the new answer is in the card');
  calls++;
  await page.waitForTimeout(150);
  st.usage = { ...st.usage, tokens: 2000000 };
  await page.click('[data-fig-again]');   // this call reads the month again when it ends
  await h.waitSent(calls + 1);
  await h.fits(FIG_STEPS);
  await h.waitState('card');
  await page.waitForTimeout(200);
  calls++;
  await page.click('[data-fig-again]');
  await page.waitForTimeout(100);
  ok((await h.sent()).length === calls && (await h.state()) === 'card' && (await txt('[data-fig-again-say]')) === 'You have used your AI for this month. It resets on Jan 1. You can still change this figure.' && (await live()) === (await txt('[data-fig-again-say]')), `the month is used up: said in the card, the figure stays (${await txt('[data-fig-again-say]')})`);
  st.usage = { ...st.usage, tokens: 5 };
  await page.click('[data-fig-cancel]'); await h.answer('Close');

  /* ── 3. Leaving the section and the step ── */
  await h.card(FIG_STEPS);
  await page.fill(S(0), MINE);
  await stays(() => page.click(`[data-section="${st.s43}"]`), LEAVE, 'another section');
  await stays(() => page.click('[data-next]'), LEAVE, 'Next');
  await stays(() => page.click('[data-back]'), LEAVE, 'Back');
  await stays(() => page.click('[data-step="5"]'), LEAVE, 'another step');
  ok((await step()) === '6' && (await g((s) => location.search.includes(s), st.s42)), 'still in the same step and section');

  /* ── 4. Generate and Restore put another text in ── */
  const gens = () => g(() => window.__gen.requests.length);
  // The card can lie over these buttons in a window this low, so they are pressed from the script.
  const press = (s) => g((x) => { const b = document.querySelector(x); b.focus(); b.click(); }, s);
  await stays(() => press('[data-generate]'), REPLACE, 'Generate section');
  await stays(() => press('[data-gen-chapter]'), REPLACE, 'Generate chapter');
  await stays(() => press('[data-restore]'), REPLACE, 'Restore');
  ok((await gens()) === 0, 'nothing was generated');
  const n = st.versions.length;
  await press('[data-restore]');
  await h.answer('Go on');
  await h.until(() => !document.querySelector('[data-fig-panel]'));
  await page.waitForTimeout(250);
  ok(st.versions.length === n + 1 && !(await txt('[data-notes]') || '').includes('figure'), 'Restore after yes: the version is back, the figure is gone, no second message');
  await h.text(FIG_TEXT);
  await h.card(FIG_STEPS);
  await press('[data-gen-chapter]');
  await h.answer('Go on');
  await page.waitForSelector('dialog[open] [data-chap-cancel]');
  ok((await h.state()) === '', 'Generate chapter after yes: its own dialog, the figure is gone');
  await page.click('[data-chap-cancel]');
  await empty();
  await press('[data-generate]');
  await h.until(() => window.__gen.requests.length === 1);
  ok(!(await q()) && (await h.state()) === '', 'an untouched empty card: Generate section starts at once');
  await g(() => window.__gen.fail());
  await page.waitForTimeout(300);

  /* ── 5. Yes, leave ── */
  await h.text(FIG_TEXT);
  await h.card(FIG_STEPS);
  await page.click(`[data-section="${st.s43}"]`);
  await h.answer('Leave');
  await h.until(() => !document.querySelector('[data-fig-panel]'));
  ok(await g((s) => location.search.includes(s), st.s43), 'Leave: the other section, the figure is gone');

  /* ── 6. A running call ── */
  await h.text(FIG_TEXT);
  await h.panel(A, B, 'diagram', 'steps');
  await h.ask();
  const gone = await g(() => window.__fig.aborted);
  await page.click(`[data-section="${st.s43}"]`);
  await page.waitForSelector('dialog[open]');
  ok((await q()).startsWith('Stop the AI and go on?') && (await q()).includes('this call may still count'), `a running call asks too (${await q()})`);
  await h.answer('Stay');
  ok((await h.state()) === 'working' && (await g(() => window.__fig.aborted)) === gone, 'Stay: it still runs');
  await page.click('[data-step="5"]');
  await page.waitForSelector('dialog[open]');
  await h.fits(FIG_STEPS);   // the answer comes while the page asks
  await h.waitState('card');
  await h.answer('Stay');
  ok((await h.state()) === 'card' && (await page.inputValue(S(0))) === 'Sit tall', 'an answer that comes during the question is kept');

  /* ── 7. Another tab replaced the text ── */
  await page.fill(S(0), MINE);
  st.addVersion(st.s42, 'Another text. From another tab.', 'manual');
  await g(() => document.dispatchEvent(new Event('visibilitychange')));
  await h.until(() => !document.querySelector('[data-fig-panel]'));
  await h.until(() => /figure/.test((document.querySelector('[data-notes]') || {}).innerText || ''));
  ok((await txt('[data-notes]')).includes('Your open figure is closed, because the text of this section changed. The figure was not saved.') && (await has('[data-notes] .alert-warning svg')) && (await live()).includes('The figure was not saved.'), `the card goes with a clear message (${await txt('[data-notes]')})`);
  await h.text(FIG_TEXT);
  await empty();
  st.addVersion(st.s42, 'Another text again. From another tab.', 'manual');
  await g(() => document.dispatchEvent(new Event('visibilitychange')));
  await h.until(() => !document.querySelector('[data-fig-panel]'));
  await page.waitForTimeout(150);
  ok(!((await txt('[data-notes]')) || '').includes('figure'), 'an untouched empty card goes without it');
  return log.join('\n');
};

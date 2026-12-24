// v4 Create image, Part 5a, "Suggest from my text" and the simple card (points 4, 7 and 8 of the part):
// what is sent, Cancel, a double press, leaving, every answer and refusal, hostile labels, Start empty,
// the picture's size, the icon set, and where the panel stands at every size. Every answer is made up here.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store, h = figHelpers(page), { g, txt, has, state } = h;
  const A = 'First you sit', B = 'roll them back and down.';
  const PASSAGE = 'First you sit tall near the front of your chair. Then you lift your shoulders toward your ears. Last you roll them back and down.';
  const icons = [];
  page.on('request', (r) => { if (/icon-set\.js/.test(r.url())) icons.push(r.url()); });
  st.usage = { month_start: '2026-12-01', resets: '2027-01-01T00:00:00+00:00', limit: 2000000, tokens: 5, by_stage: [] };
  const live = () => txt('[data-live]');
  const aborted = () => g(() => window.__fig.aborted);
  const drawn = () => page.waitForSelector('[data-fig-picture] svg', { timeout: 5000 });
  /** From the working state: an answer, then the state it leads to. */
  const answer = async (status, body, next) => { await h.reply(status, body); await h.waitState(next); };
  // Part 5b: a figure of the AI is work, so closing it asks first.
  const drop = async (how) => { await (how ? page.click(how) : page.keyboard.press('Escape')); await h.answer('Close'); };
  const caption = () => page.inputValue('#fig-caption');
  await page.setViewportSize({ width: 1440, height: 900 });
  await h.text(FIG_TEXT);
  const versions = st.versions.length;

  /* ── 1. The call ── */
  await h.panel(A, B, 'diagram', 'comparison');
  await g(() => { const b = document.querySelector('[data-fig-act="suggest"]'); b.click(); b.click(); });
  await h.waitSent(1);
  await page.waitForTimeout(100);
  const sent = await h.sent();
  ok(sent.length === 1, 'a double press: one call');
  ok(JSON.stringify(Object.keys(sent[0]).sort()) === JSON.stringify(['after', 'before', 'bookId', 'family', 'sectionId', 'selection', 'stage', 'type']), `exactly the 8 keys (${Object.keys(sent[0])})`);
  ok(sent[0].stage === 'figure_suggest' && sent[0].bookId === W1 && sent[0].sectionId === st.s42 && sent[0].family === 'diagram' && sent[0].type === 'comparison' && sent[0].selection === PASSAGE
    && sent[0].before === '## Shoulder rolls, both ways' && sent[0].after.startsWith('Turn it around for the second round.') && FIG_TEXT.endsWith(sent[0].after), `the passage with its before and after (${JSON.stringify(sent[0])})`);
  ok((await state()) === 'working' && (await txt('.fig-working')) === 'Reading your text…' && (await h.buttons()) === 'Cancel' && (await h.focus()) === 'cancel' && (await live()) === 'Reading your text…', `working: its words, Cancel has the focus, announced (${await live()})`);
  ok((await dis('[data-imp-open]')) && (await dis('[data-fig-open]')) && (await txt('[data-imp-hint]')) === 'Finish or cancel the figure first.' && !(await h.shown('[data-imp-menu]')), 'Improve and Insert figure are off meanwhile, the menu is away');
  await page.mouse.click(700, 60);
  ok((await state()) === 'working', 'a press outside does not lose a running call');

  /* ── 2. Cancel, Back and Esc ── */
  await h.act('cancel');
  ok((await state()) === 'type' && (await aborted()) === 1 && (await txt('[data-fig-stopped]')).includes('this call may still count') && (await g(() => document.querySelector('[aria-checked="true"]').dataset.figType)) === 'comparison', 'Cancel: closed here, back to the types, the honest line');
  await h.ask();
  await page.keyboard.press('Escape');
  ok((await state()) === 'type' && (await aborted()) === 2, 'Esc while it works: the same');
  await h.ask();
  await page.click('[data-fig-back]');
  ok((await state()) === 'type' && (await aborted()) === 3, 'Back while it works: the same');

  /* ── 3. It fits: the card ── */
  await h.ask();
  await h.fits({ ...FIG_STEPS, type: 'comparison', items: [['Way', 'Chair'], ['Safe', 'Yes']], caption: 'Chair and floor' });
  await h.waitState('card');
  await drawn();
  ok((await txt('#figTitle')) === 'Check your diagram' && (await caption()) === 'Chair and floor' && (await has('[data-fig-again]')) && (await has('[data-fig-cancel]')) && (await h.focus()) === 'title', 'the card: title, caption, Try again and Cancel');
  const pic = await g(() => { const s = document.querySelector('[data-fig-picture] svg'), v = s.getAttribute('viewBox').split(' ').map(Number), r = s.getBoundingClientRect(); return { k: r.width / v[2], ratio: r.width / r.height - v[2] / v[3], in: r.right <= document.querySelector('[data-fig-panel]').getBoundingClientRect().right }; });
  ok(Math.abs(pic.k - 14 / 9) < 0.01 && Math.abs(pic.ratio) < 0.05 && pic.in, `9 pt shows as 14 px (${JSON.stringify(pic)})`);
  ok((await live()).startsWith('Check your diagram'), 'announced');
  await drop();
  ok((await state()) === 'type', 'Esc on the card, then Close: one step back');
  await page.click('[data-fig-type="steps"]');
  await h.ask();
  await h.fits(FIG_STEPS);
  await h.waitState('card');
  await drop('[data-fig-cancel]');
  ok((await state()) === '' && (await h.focus()) === 'editor' && !(await dis('[data-imp-open]')), 'Cancel on the card, then Close: everything closes, the editor has the focus');
  ok(st.versions.length === versions, 'nothing was written to the book');

  /* ── 4. Hostile and wrong answers ── */
  const EVIL = '<img src=x onerror="window.__evil=1">';
  await h.panel(A, B, 'diagram');
  await h.ask();
  await h.fits({ ...FIG_STEPS, items: [EVIL, '"><script>window.__evil=1</script>', '&lt;b&gt;'], caption: EVIL, alt: EVIL });
  await h.waitState('card');
  await drawn();
  await page.waitForTimeout(150);
  ok(!(await has('[data-fig-panel] img, [data-fig-panel] script')) && !(await g(() => window.__evil)) && (await caption()) === EVIL, 'hostile labels, caption and alt text stay text');
  await drop();
  for (const [name, body] of [
    ['a figure that does not pass the check', { fits: true, figure: { ...FIG_STEPS, items: 'x' }, numbers: [] }],
    ['no figure', { fits: true, numbers: [] }],
    ['another type than asked', { fits: true, figure: { ...FIG_STEPS, type: 'venn', items: ['a', 'b'] }, numbers: [] }],
    ['fits is not true or false', { figure: FIG_STEPS }]
  ]) {
    await h.ask();
    await answer(200, { stage: 'figure_suggest', ...body }, 'error');
    ok((await h.note()) === 'The diagram could not be shown. Nothing changed in your section.' && (await h.buttons()) === 'Try again|Start empty|Cancel', `${name}: not drawn, no promise about the charge`);
    await page.click('[data-fig-back]');
  }

  /* ── 5. It does not fit: counted, so never "not charged" ── */
  const nofit = async (others) => { await h.ask(); await answer(200, { stage: 'figure_suggest', fits: false, others }, 'nofit'); return h.note(); };
  let n = await nofit(['comparison', 'bars']);
  ok(n === 'Your text does not list steps. Try Comparison or Bar chart, or Start empty.' && (await h.buttons()) === 'Pick another type|Start empty' && (await has('.alert-warning svg')), `amber, two other types (${n})`);
  ok((await live()) === n, 'announced');
  await h.act('other');
  ok((await state()) === 'type' && (await h.focus()) === 'comparison', 'Pick another type: the first one is picked');
  await page.click('[data-fig-type="steps"]');
  await nofit(['bars']);
  await h.act('other');
  ok((await txt('#figTitle')) === 'Infographic' && (await h.focus()) === 'bars', 'also when it is in the other family');
  await page.click('[data-fig-back]'); await page.click('[data-fig-kind="diagram"]');
  n = await nofit([EVIL, 'constructor', 'steps', 7]);
  ok(n === 'Your text does not list steps. Pick another type, or Start empty.' && !(await has('[data-fig-panel] img')), `unknown types from the server are left out (${n})`);
  await h.act('empty');
  ok((await state()) === 'card' && (await caption()) === '' && !(await has('[data-fig-again]')), 'Start empty from there: no Try again');
  await page.keyboard.press('Escape');
  await page.click('[data-fig-type="auto"]');
  n = await nofit([]);
  ok(n === 'No type fits your text. Select other text, or pick a type and start empty.' && (await h.buttons()) === 'Pick another type', `Let AI pick (${n})`);
  await page.click('[data-fig-back]');
  await h.ask();
  ok((await h.sent()).slice(-1)[0].type === 'auto', 'Let AI pick sends "auto"');
  await h.fits(FIG_STEPS);
  await h.waitState('card');
  ok(true, 'and any diagram type is right for it');
  await drop();
  await page.click('[data-fig-type="steps"]');

  /* ── 6. Refusals and failures ── */
  const CASES = [
    ['ai_unavailable', 502, 'The diagram could not be made. Nothing changed in your section, and you were not charged.', 'Try again|Start empty|Cancel'],
    ['ai_bad_shape', 502, 'The diagram could not be made. Nothing changed in your section, and you were not charged.', 'Try again|Start empty|Cancel'],
    ['ai_stopped', 502, 'The AI stopped before the diagram was done. Nothing changed in your section, and you were not charged.', 'Try again|Start empty|Cancel'],
    ['ai_declined', 502, 'The AI declined this text. Nothing changed in your section, and you were not charged.', 'Start empty|Cancel'],
    ['server_error', 500, 'Something went wrong on our side. Nothing changed in your section.', 'Try again|Start empty|Cancel'],
    ['rate_limited', 429, 'Too many requests. Wait a minute, then try again.', 'Try again|Start empty|Cancel'],
    ['positioning_not_locked', 409, 'Lock the positioning in 03 to use Suggest. Start empty still works.', 'Start empty|Cancel'],
    ['outline_not_approved', 409, 'Approve the outline in 05 to use Suggest. Start empty still works.', 'Start empty|Cancel'],
    ['not_found', 404, 'We couldn’t find this section. It may have been deleted in another tab. Reload the page.', 'Cancel'],
    ['unauthorized', 401, 'Your session ended. Sign in again, then try again.', 'Cancel'],
    ['selection_too_short', 400, 'Select at least 2 sentences. Start empty still works.', 'Start empty|Cancel'],
    ['selection_too_long', 400, 'Select up to 1,500 words. Start empty still works.', 'Start empty|Cancel'],
    ['selection_has_figure', 400, 'Your selection has a figure. Select the text above or below it. Start empty still works.', 'Start empty|Cancel'],
    ['selection_not_in_text', 409, 'We couldn’t find the selected text in your saved section. Try again.', 'Try again|Start empty|Cancel']
  ];
  const wrong = [];
  for (const [code, status, words, buttons] of CASES) {
    await h.ask();
    await answer(status, { error: code }, 'error');
    const got = [await h.note(), await h.buttons()];
    if (got[0] !== words || got[1] !== buttons || (await live()) !== words) wrong.push(`${code}: ${got} / ${await live()}`);
    await page.click('[data-fig-back]');
  }
  ok(!wrong.length, `${CASES.length} codes: their words, buttons, announced${wrong.length ? ` (${wrong.join(' ; ')})` : ''}`);
  await h.ask();
  await g(() => window.__fig.fail());
  await h.waitState('error');
  ok((await h.note()) === 'No connection. Check your internet and try again.' && (await h.buttons()) === 'Try again|Cancel' && (await has('.alert-error svg')), 'a lost connection: no promise about the charge');
  const before = (await h.sent()).length;
  await h.act('suggest');
  await h.waitSent(before + 1);
  ok((await state()) === 'working' && (await h.sent()).slice(-1)[0].selection === PASSAGE, 'Try again sends the same passage');
  await answer(429, { error: 'monthly_limit' }, 'error');
  ok((await h.note()) === 'You have used your AI for this month. It resets on Jan 1. Start empty still works.' && (await h.buttons()) === 'Start empty|Cancel', 'the month is used up: no Try again');
  await page.click('[data-fig-back]');
  ok(await dis('[data-fig-act="suggest"]'), 'and Suggest is off after it');
  await page.click('[data-fig-back]'); await page.click('[data-fig-back]'); await page.keyboard.press('Escape');

  /* ── 6b. Start empty: all 11 types, and the icon set of 09 ── */
  st.usage = { ...st.usage, tokens: 6 };
  await h.open(W1, st.s42);
  icons.length = 0;
  await page.click('[data-fig-open]');
  const empty = [];
  for (const [family, types] of await g(() => Object.entries(kdpFigures.TYPES))) {
    if ((await txt('#figTitle')) !== 'Create image') await page.click('[data-fig-back]');
    await page.click(`[data-fig-kind="${family}"]`);
    for (const t of types.filter((x) => x !== 'icons')) {
      await page.click(`[data-fig-type="${t}"]`);
      await h.act('empty');
      await drawn();
      // S10 names the infographic; a diagram has its type row for that.
      const title = `Check your ${{ bars: 'bar chart', numbers: 'key numbers' }[t] || family}`;
      if ((await caption()) !== '' || (await txt('#figTitle')) !== title || (await has('[data-fig-again]'))) empty.push(t);
      await page.keyboard.press('Escape');
    }
  }
  ok(!empty.length, `Start empty draws the empty picture, its title, no AI, and Esc asks nothing (${empty})`);
  ok(!icons.length && !(await g(() => !!(window.kdpCover && kdpCover.iconSet))), 'the 540 KB icon set was not loaded so far');
  await page.click('[data-fig-type="icons"]');
  await h.act('empty');
  await drawn();
  await page.keyboard.press('Escape');
  await page.click('[data-fig-back]'); await page.click('[data-fig-back]');
  await h.panel(A, B, 'infographic', 'icons');
  await h.ask();
  await h.fits({ ...FIG_STEPS, type: 'icons', items: [{ icon: 'armchair', label: 'Sit' }, { icon: 'heart', label: 'Breathe' }, { icon: '', label: 'Rest' }] });
  await h.waitState('card');
  await drawn();
  ok(icons.length === 1 && (await txt('#figTitle')) === 'Check your icon list', `an Icon list loads it, once (${icons.length}, ${await txt('#figTitle')})`);
  await drop('[data-fig-cancel]');

  // The drawing fails: Start empty offers no AI call, a suggestion does. The month fills up before "Try again".
  await g(() => { window.__svg = window.kdpFigureSvg; window.kdpFigureSvg = { draw: () => { throw new Error('test'); } }; });
  await h.panel(A, B, 'diagram');
  await h.act('empty');
  await h.waitState('error');
  ok((await h.buttons()) === 'Start empty|Cancel', `an empty figure that cannot be drawn: no AI "Try again" (${await h.buttons()})`);
  await page.click('[data-fig-back]');
  await h.ask();
  st.usage = { ...st.usage, tokens: 2000000 };
  await h.fits(FIG_STEPS);
  await h.waitState('error');
  ok((await h.buttons()) === 'Try again|Start empty|Cancel', 'a suggestion that cannot be drawn: Try again');
  await page.waitForTimeout(200);
  const paid = (await h.sent()).length;
  await h.act('suggest');
  await h.waitState('type');
  ok((await h.sent()).length === paid && (await txt('#figWhy')).startsWith('You have used your AI for this month.'), 'the month filled up since: no call, the types say why');
  await g(() => { window.kdpFigureSvg = window.__svg; });
  await page.mouse.click(700, 60);
  st.usage = { ...st.usage, tokens: 6 };

  /* ── 6c. The passage is gone, and a figure alone ── */
  await h.panel(A, B, 'diagram');
  await h.ask();
  await g(() => { const ed = document.querySelector('[data-editor]'); ed.focus(); const s = getSelection(); s.selectAllChildren(ed); });
  await page.keyboard.type('All of it is new. And more.');
  await answer(502, { error: 'ai_unavailable' }, 'error');
  const calls = (await h.sent()).length;
  await h.act('suggest');
  ok((await h.sent()).length === calls && (await h.note()) === 'The selected text changed. Select it again to use Suggest. Start empty still works.', `Try again after the passage went: no call (${await h.note()})`);
  await h.act('close');
  const token = await g(() => kdpFigures.encode({ v: 1, kind: 'drawing', type: 'steps', items: ['Sit', 'Lift'], caption: 'A figure', alt: 'Two steps' }, 'a'));
  await h.text(`${FIG_TEXT}\n\n${token}\n\nAfter it.`);
  await g(() => { const f = document.querySelector('[data-editor] .md-figure'); document.querySelector('[data-editor]').focus(); const r = document.createRange(); r.selectNode(f); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  await page.waitForTimeout(100);
  await page.click('[data-imp-open]');
  await page.click('[data-imp-image]');
  await page.click('[data-fig-kind="diagram"]');
  ok((await txt('#figWhy')) === 'Your selection has a figure. Select the text above or below it. Start empty still works.', `only a figure selected (${await txt('#figWhy')})`);
  await page.mouse.click(700, 60);
  await h.text(FIG_TEXT);

  /* ── 7. Typing and leaving ── */
  await h.panel(A, B, 'diagram');
  await h.ask();
  await g(() => { const ed = document.querySelector('[data-editor]'), p = ed.querySelector('p'); ed.focus(); getSelection().collapse(p.firstChild, 0); });
  await page.keyboard.type('Now. ');
  ok((await state()) === 'working', 'typing keeps the call');
  await h.fits(FIG_STEPS);
  await h.waitState('card');
  ok((await h.focus()) === 'editor', 'the card opens, and the focus stays where the author types');
  await drop('[data-fig-cancel]');
  await h.panel('Turn it', 'need to.', 'diagram');
  await h.ask();
  const gone = await aborted();
  await page.click(`[data-section="${st.s43}"]`);
  await h.answer('Stop and go on');   // Part 5b: a running call asks too
  await h.until(() => !document.querySelector('[data-fig-panel]'));
  await h.fits(FIG_STEPS);
  await page.waitForTimeout(150);
  ok((await aborted()) === gone + 1 && (await state()) === '', 'another section: the call is closed, its answer is dropped');
  await h.text(FIG_TEXT);
  await h.panel(A, B, 'diagram');
  await h.ask();
  const last = await aborted();
  await page.click('[data-step="5"]');
  await h.answer('Stop and go on');
  await h.until(() => !document.querySelector('[data-fig-panel]'));
  ok((await state()) === '' && (await aborted()) === last + 1, 'another step: the same');
  return log.join('\n');

  function dis(s) { return g((x) => { const e = document.querySelector(x); return !e ? null : e.disabled || e.getAttribute('aria-disabled') === 'true'; }, s); }
};

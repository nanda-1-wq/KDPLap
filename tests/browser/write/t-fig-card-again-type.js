// v4 Create image, Part 6b2, B1: Try again asks for the type that the card shows when the author switched it,
// else for the author's first choice, also "Let AI pick". Every answer is made up here.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store, h = figHelpers(page);
  st.usage = { month_start: '2026-12-01', resets: '2027-01-01T00:00:00+00:00', limit: 2000000, tokens: 5, by_stage: [] };
  await page.setViewportSize({ width: 1440, height: 900 });
  await h.text(FIG_TEXT);
  const to = (t) => page.click(`[data-fig-to="${t}"]`);
  /** A card with an answer: asked for one type, got a figure of that type or of another one. */
  const card = async (asked, figure) => {
    await h.panel('First you sit', 'roll them back and down.', 'diagram', asked);
    await h.ask();
    await h.fits(figure);
    await h.waitState('card');
    await h.drawn();
  };
  const again = async () => {
    const n = (await h.sent()).length;
    await page.click('[data-fig-again]');
    await page.waitForTimeout(60);
    if (await h.question()) await h.answer('Try again');
    await h.waitSent(n + 1);
    return (await h.sent()).at(-1).type;
  };
  const answer = async (figure) => { await h.fits(figure); await h.waitState('card'); await h.drawn(); };
  const shut = async () => { await page.click('[data-fig-cancel]'); await h.answer('Close'); };

  await card('timeline', FIG_TYPES.timeline);
  let t = await again();
  ok(t === 'timeline', `not switched: the first choice (${t})`);
  await answer(FIG_TYPES.timeline);
  await to('steps');
  t = await again();
  ok(t === 'steps', `switched to Steps: Steps (${t})`);
  await h.act('cancel');
  await h.waitState('card');
  ok((await h.g(() => document.querySelector('[data-fig-to][aria-checked="true"]').dataset.figTo)) === 'steps', 'stopped: the figure is back, as Steps');
  t = await again();
  ok(t === 'steps', `and once more: Steps (${t})`);
  await answer(FIG_STEPS);
  t = await again();
  ok(t === 'steps', `a new figure from that call: the same type again (${t})`);
  await answer(FIG_STEPS);
  await shut();

  await card('timeline', FIG_TYPES.timeline);
  await to('steps');
  await to('timeline');
  t = await again();
  ok(t === 'timeline', `switched and back: the first choice (${t})`);
  await answer(FIG_TYPES.timeline);
  await shut();

  await card('auto', FIG_STEPS);
  t = await again();
  ok(t === 'auto', `"Let AI pick", not switched: the AI picks again (${t})`);
  await answer(FIG_STEPS);
  await to('cycle');
  t = await again();
  ok(t === 'cycle', `"Let AI pick", switched to Cycle: Cycle (${t})`);
  // An error, then its own Try again: the same question to the AI.
  await h.reply(502, { error: 'ai_unavailable' });
  await h.waitState('error');
  const n = (await h.sent()).length;
  await h.act('suggest');
  await h.waitSent(n + 1);
  t = (await h.sent()).at(-1).type;
  ok(t === 'cycle', `an error, then Try again there: still Cycle (${t})`);
  await answer(FIG_TYPES.cycle);
  await shut();
  return log.join('\n');
};

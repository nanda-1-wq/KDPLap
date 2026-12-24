// v4 Create image, Part 5b (pictures, never in a sweep): the states of the card at 1440, 1287 × 728 and 900 px, real
// fonts, made-up answers. The pictures go to docs/reviews/v4-create-image/part5b/. The card of each type is in
// t-shots-v4-p5b-types.js, the sheet beside the design in t-shots-v4-p5b-sheet.js (run it last).
// Run: tests/browser/run.sh write t-shots-v4-p5b.js
globalThis.__withFonts = true;
const test = async page => {
  const log = globalThis.__log = [];
  const st = globalThis.__store, h = figHelpers(page), { g } = h;
  const OUT = SHOTS.replace(/tests\/browser\/shots\/write$/, 'docs/reviews/v4-create-image/part5b');
  st.usage = { month_start: '2026-12-01', resets: '2027-01-01T00:00:00+00:00', limit: 2000000, tokens: 5, by_stage: [] };
  const LONG = 'Sit tall near the front of your chair with both feet flat on the floor and relax';
  const WIDE = 'WARM UP MOVES FOR SWOLLEN KNEES, WEAK WRISTS AND WORN DOWN SHOULDERS: MWMWMWMWMWM';
  for (const [w, ht, size] of [[1440, 900, '1440'], [1287, 728, '1287x728'], [900, 728, '900']]) {
    await page.setViewportSize({ width: w, height: ht });
    const shot = async (name) => { await page.mouse.move(2, 2); await page.waitForTimeout(80); await page.screenshot({ path: `${OUT}/${name}-${size}.png` }); };
    const see = async () => { await page.evaluate(() => document.fonts.ready); if (w === 900) await g(() => document.querySelector('.wr-card').scrollIntoView({ block: 'start' })); };
    const away = async () => { await page.click('[data-fig-cancel]'); if (await h.question()) await h.answer('Close'); };
    await h.text(FIG_TEXT);
    await see();
    await h.panel('First you sit', 'roll them back and down.', 'diagram');
    await shot('01-diagram-panel');
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');

    await h.card(FIG_STEPS);
    await shot('02-s6-card');
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog[open]');
    await shot('03-question');
    await h.answer('Stay');
    await page.fill(h.at('items', 0), LONG);
    await page.fill(h.at('items', 1), 'Lift your shoulders toward your ears, slowly');
    await h.settle();
    await page.focus(h.at('items', 0));
    await shot('04-long-label');
    await away();

    await h.card({ ...FIG_STEPS, items: ['Sit tall', 'Plant your feet', 'Breathe in', 'Lift', 'Roll back', 'Roll down', 'Breathe out', 'Rest'] });
    await g(() => document.querySelector('[data-fig-add]').scrollIntoView({ block: 'center' }));
    await shot('05-full-type');
    await g(() => { document.querySelector('[data-fig-panel]').scrollTop = 0; });
    await shot('06-type-off');
    await away();

    // A figure is taller than a page only in the 5 × 8 book, with wide letters in every box.
    st.books[W1].brief.trim_size = '5x8';
    await h.open(W1, st.s42);
    await see();
    await h.card({ ...FIG_TYPES.comparison, items: Array.from({ length: 6 }, (_, i) => Array.from({ length: 4 }, (_, k) => `${i + 1}.${k + 1} ${WIDE}`.slice(0, 80))) });
    await shot('07-too-tall');
    await away();
    st.books[W1].brief.trim_size = '6x9';
    await h.open(W1, st.s42);
    await see();

    await h.card(FIG_TYPES.icons);
    await page.click('[data-fig-icon]');
    await page.fill('[data-fig-icon-q]', 'chair');
    await page.waitForSelector('.fig-ic');
    await g(() => document.querySelector('[data-fig-pick]').scrollIntoView({ block: 'center' }));
    await shot('08-icon-search');
    await page.keyboard.press('Escape');
    await away();

    await h.text(FIG_NUM_TEXT);
    await see();
    await h.card(FIG_NUMBERS, [{ text: '80%', place: ['items', 1, 'value'] }, { text: '80%', place: ['alt'] }], 'A study asked', 'for 6 weeks.');
    await shot('09-s10-numbers');
    await away();

    // S8 has no way in before Part 6: the card is opened here with its own open(), as Part 6 will.
    await g((f) => {
      const el = document.createElement('div');
      el.className = 'fig-panel'; el.dataset.state = 'card'; el.id = 's8';
      const box = document.querySelector('.wr-card').getBoundingClientRect();
      Object.assign(el.style, { left: `${Math.max(box.left, 0) + 8}px`, top: `${Math.max(box.top, 0) + 8}px`, maxHeight: `${innerHeight - Math.max(box.top, 0) - 16}px`, maxWidth: `${Math.min(box.right, innerWidth) - Math.max(box.left, 0) - 16}px` });
      document.querySelector('.wr').append(el);
      kdpFigureCard.create({ box: () => el, trim: () => '6x9', drawn() {}, say() {}, cancel() {}, failed() {}, again: async () => '', bookId: () => kdpBookSteps[6] && new URLSearchParams(location.search).get('id'), section: () => '', label: () => '' })
        .open({ figure: f, numbers: [], origin: 'a', place: null, mode: 'edit', number: 'Figure 4.1' });
    }, FIG_STEPS);
    await h.drawn();
    await shot('10-s8-edit');
    log.push(`${size}: 10 states`);
  }
  return log.join('\n');
};

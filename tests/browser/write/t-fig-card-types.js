// v4 Create image, Part 5b: the fields of all 11 types (add, remove, the fewest and the most, the focus after them),
// the type row (labels move over, old words come back, why a type is off), the numbers of a bar chart, the icon
// search, a figure that is too tall, and the real tree of the early test with its loose box. Answers are made up.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store, h = figHelpers(page), { g, txt, has } = h;
  st.usage = { month_start: '2026-12-01', resets: '2027-01-01T00:00:00+00:00', limit: 2000000, tokens: 5, by_stage: [] };
  const live = () => txt('[data-live]');
  const focus = () => g(() => { const a = document.activeElement; return (document.querySelector(`label[for="${a.id}"]`) || {}).textContent || a.dataset.figTo || a.getAttribute('aria-label') || a.id || a.tagName; });
  const rm = (path) => `[data-fig-remove='${JSON.stringify(path)}']`, press = (s) => page.click(s, { force: true });
  const away = async () => { await page.click('[data-fig-cancel]'); if (await h.question()) await h.answer('Close'); };
  const icons = [];
  page.on('request', (r) => { if (/icon-set\.js/.test(r.url())) icons.push(r.url()); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await h.text(FIG_TEXT);

  /* ── 1. Every type: add to the most, remove to the fewest ── */
  // [type, its fields at the start, the focus after Add, the announcement, the words at the most, a remove button, its name, at the fewest]
  const T = [
    ['steps', 5, 'Step 4', 'Step 4 added.', 'Steps can have 8 boxes at most. Split it into two figures.', ['items', 1], 'Remove step 2', 'Keep at least 2 boxes.'],
    ['cycle', 6, 'Stage 5', 'Stage 5 added.', 'Cycle can have 6 stages at most. Split it into two figures.', ['items', 1], 'Remove stage 2', 'Keep at least 2 stages.'],
    ['timeline', 8, 'When 4', 'Point 4 added.', 'Timeline can have 10 points at most. Split it into two figures.', ['items', 1], 'Remove point 2', 'Keep at least 2 points.'],
    ['pyramid', 5, 'Level 4', 'Level 4 added.', 'Pyramid can have 5 levels at most. Split it into two figures.', ['items', 1], 'Remove level 2', 'Keep at least 2 levels.'],
    ['venn', 4, 'Circle 3', 'Circle 3 added.', 'Venn can have 3 circles at most. Split it into two figures.', ['items', 1], 'Remove circle 2', 'Keep at least 2 circles.'],
    ['tree', 8, 'Box 4', 'Box 4 added.', 'Tree can have 12 boxes at most. Split it into two figures.', ['items', 1], 'Remove box 2 and the 2 boxes under it', 'Keep at least 2 boxes.'],
    ['comparison', 11, 'Row 3, column 1', 'Row 3 added.', 'Comparison can have 5 rows at most. Split it into two figures.', ['row', 1], 'Remove row 1', 'Keep at least 1 row.'],
    ['bars', 9, 'Bar 4', 'Bar 4 added.', 'Bar chart can have 8 bars at most. Split it into two figures.', ['items', 'bars', 1], 'Remove bar 2', 'Keep at least 2 bars.'],
    ['numbers', 6, 'Value 3', 'Number 3 added.', 'Key numbers can have 4 numbers at most. Split it into two figures.', ['items', 0], 'Remove number 1', 'Keep at least 1 number.'],
    ['icons', 5, 'Label 4', 'Point 4 added.', 'Icon list can have 6 points at most. Split it into two figures.', ['items', 1], 'Remove point 2', 'Keep at least 2 points.']
  ];
  for (const [type, n, first, words, most, path, name, fewest] of T) {
    await h.card(FIG_TYPES[type]);
    const bad = [], is = (what, a, b) => { if (a !== b) bad.push(`${what}: ${a}`); };
    is('fields', Object.keys(await h.values()).length, n);
    is('name', await page.getAttribute(rm(path), 'aria-label'), name);
    await page.click('[data-fig-add=\'"entry"\']');
    is('focus', await focus(), first);
    is('said', (await live()).startsWith(words), true);   // a number that now has no source is said after it
    for (let i = 0; i < 12 && !(await h.off('[data-fig-add=\'"entry"\']')); i++) await page.click('[data-fig-add=\'"entry"\']');
    is('the most', await h.off('[data-fig-add=\'"entry"\']'), most);
    const full = await txt('#figCount');
    await press('[data-fig-add=\'"entry"\']');
    is('off', await txt('#figCount'), full);
    is('off said', await live(), most);
    const before = Object.values(await h.values());
    await page.click(rm(path));
    is('said', await live(), `${name.replace(/^Remove (.)/, (_, a) => a.toUpperCase())} removed.`);
    is('focus in a field', await g(() => document.activeElement.matches('[data-fig-field], [data-fig-icon]')), true);
    is('one entry less', Object.keys(await h.values()).length < before.length, true);
    const low = path[0] === 'row' ? path : [...path.slice(0, -1), 0];
    for (let i = 0; i < 12 && !(await h.off(rm(low))); i++) await page.click(rm(low));
    is('the fewest', await h.off(rm(low)), fewest);
    const few = await txt('#figCount');
    await press(rm(low));
    is('fewest off', await txt('#figCount'), few);
    ok(!bad.length, `${type}: ${n} fields, add, the most, remove, the fewest, the focus, announced${bad.length ? ` (${bad.join(' ; ')})` : ''}`);
    await away();
  }
  await h.card(FIG_TYPES.matrix);
  ok(!(await has('[data-fig-add], [data-fig-remove]')) && (await txt('#figCount')) === 'LABELS · 4 OF 4' && Object.keys(await h.values()).slice(0, 4).join() === 'Top left,Top right,Bottom left,Bottom right', 'Matrix: 4 named fields, nothing to add or remove');
  await away();

  /* ── 2. A column, and a box under a box ── */
  await h.card(FIG_TYPES.comparison);
  await page.click('[data-fig-add=\'"col"\']');
  ok((await focus()) === 'Header 4' && (await live()) === 'Column 4 added.' && (await h.off('[data-fig-add=\'"col"\']')).startsWith('Comparison can have 4 columns'), 'a column: added, the focus in its header, 4 at most');
  await page.click(rm(['col', 1]));
  const cols = await h.values();
  ok(cols['Header 1'] === 'Move' && cols['Header 2'] === 'On the floor' && cols['Row 1, column 2'] === 'Hard to sit up' && !('Header 4' in cols), `the second column is gone, the others kept their words (${JSON.stringify(cols)})`);
  await away();
  const TREE = { v: 1, kind: 'drawing', type: 'tree', items: [{ label: 'Pick three practices', children: [] }, { label: 'One to sense', children: ['Quick body scan', 'Check of jaw, shoulders and breath'] }, { label: 'One to settle', children: ['Long exhale', 'Feet pressing into the floor'] }, { label: 'One to release', children: ['Jaw softening', 'Shoulder drop', 'Belly breath'] }], caption: 'Pick three practices, one from each kind', alt: 'Tree with the root Pick three practices and three groups. One to sense: quick body scan, check of jaw, shoulders and breath. One to settle: long exhale, feet pressing into the floor. One to release: jaw softening, shoulder drop, belly breath.' };
  await h.card(TREE);
  ok((await txt('#figCount')) === 'BOXES · 11 OF 12' && (await page.getAttribute(rm(['items', 0]), 'aria-label')) === 'Remove box 1', 'the real tree of the early test: 11 boxes');
  await page.click(rm(['items', 0]));
  await h.settle();
  ok((await txt('#figCount')) === 'BOXES · 10 OF 12' && (await page.inputValue(h.at('items', 0, 'label'))) === 'One to sense' && !(await h.words()).includes('Pick three practices'), 'its loose box is gone in one press');
  await page.click('[data-fig-add=\'["under",0]\']');
  ok((await focus()) === 'Box 1.3' && (await live()) === 'Box 1.3 added.', `a box under a box (${await focus()})`);
  await away();

  /* ── 3. The type row ── */
  await h.card(FIG_TYPES.timeline);
  const start = JSON.stringify(await h.values());
  ok((await g(() => [document.querySelector('.fig-kinds').getAttribute('role'), document.querySelectorAll('.fig-kinds [role="radio"][tabindex="0"]').length, document.querySelector('[aria-checked="true"]').textContent].join())) === 'radiogroup,1,Timeline', 'a radio group with one stop');
  ok((await txt('#figTypeLine')) === 'Switching type keeps your labels. No new AI call. Matrix needs 4 labels, so it is off here.' && (await h.off('[data-fig-to="matrix"]')) === (await txt('#figTypeLine')), 'why Matrix is off');
  const calls = (await h.sent()).length;
  await press('[data-fig-to="matrix"]');
  ok((await page.getAttribute('[data-fig-to="timeline"]', 'aria-checked')) === 'true' && (await live()).includes('Matrix needs 4 labels'), 'pressing it changes nothing and says why');
  await page.focus('[data-fig-to="timeline"]');
  await page.keyboard.press('ArrowRight');
  ok((await focus()) === 'tree', 'the arrow keys pick the next type');
  await page.keyboard.press('ArrowRight');
  ok((await focus()) === 'pyramid' && JSON.stringify(Object.values(await h.values()).slice(0, 3)) === '["Sit tall","Roll back","Roll forward"]', `and step over the one that is off (${await focus()})`);
  await page.click('[data-fig-to="steps"]');
  await h.settle();
  ok((await txt('[data-fig-hidden]')) === 'Steps does not show the times. They come back when you pick Timeline.' && (await h.words()) === 'Sit tall Roll back Roll forward', 'Steps: the labels moved over, a line about the times');
  ok((await txt('[data-fig-alt-say]')) === 'Check the alt text: the figure changed.' && (await page.inputValue('#fig-alt')) === FIG_TYPES.timeline.alt, 'the alt text is not rewritten, one line asks to check it');
  await page.click('[data-fig-to="timeline"]');
  ok(JSON.stringify(await h.values()) === start && (await txt('[data-fig-alt-say]')) === '', 'back: every word as it was, and the alt text is right again');
  await page.click('[data-fig-to="steps"]');
  await page.fill(h.at('items', 1), 'Changed');
  await page.click('[data-fig-to="timeline"]');
  const back = await h.values();
  ok(back['When 2'] === 'Minute 2' && back['Point 2'] === 'Changed', 'a label changed in between stays changed, its time comes back');
  ok((await h.sent()).length === calls, 'no AI call for a switch');
  await away();
  await h.card(FIG_TYPES.bars);
  ok(!(await has('.fig-kinds')) && (await txt('#figTitle')) === 'Check your bar chart', 'an infographic has no type row');

  /* ── 4. The numbers of the bars ── */
  const V = h.at('items', 'bars', 1, 'value'), say = () => txt(`${V}-m`);
  await page.fill(V, '80%');
  await h.settle();
  ok((await say()) === 'Use digits only. The sign goes in Unit.' && (await page.inputValue(V)) === '80%' && (await page.getAttribute(V, 'aria-invalid')) === 'true', 'a sign in a number: said, not taken out');
  ok((await txt('[data-fig-pic-say]')) === 'The picture waits for Number 2.' && (await h.words()).includes('10 min') && (await txt('[data-fig-foot-say]')).startsWith('Number 2: Use digits only.'), 'the picture waits, Insert would be off');
  const said = [];
  for (const t of ['12.345', '-1', '1000000001', 'ten']) { await page.fill(V, t); said.push(await say()); }
  ok(said.join('|') === 'Use 2 decimals at most.|Use 0 or more.|The most is 1,000,000,000.|Use digits only, like 1200 or 12.5.', `every reason (${said.join('|')})`);
  await page.fill(V, '');
  await h.settle();
  ok((await txt('[data-fig-foot-say]')).startsWith('Type a number for bar 2. 0 is fine.'), 'an empty number');
  await page.fill(V, '12.5');
  await h.settle();
  ok((await h.words()).includes('12.5 min') && !(await say()) && !(await page.getAttribute(V, 'aria-invalid')) && (await txt('[data-fig-pic-say]')) === '', 'a right number is drawn');
  await away();

  /* ── 5. The icons ── */
  ok(icons.length === 1, `the icon set was loaded once, for the icon list (${icons.length})`);
  await h.card(FIG_TYPES.icons);
  const I = h.at('items', 0, 'icon');
  await page.click(I);
  ok((await g(() => document.activeElement.hasAttribute('data-fig-icon-q'))) && (await page.getAttribute(I, 'aria-expanded')) === 'true' && (await g(() => document.querySelectorAll('.fig-ic').length)) === 24, 'the search opens under its point, 24 icons first');
  await page.fill('[data-fig-icon-q]', 'heart');
  const same = await g(() => [kdpCover.shapesUi.iconRows('heart').slice(0, 24).map((r) => r[0]).join(), [...document.querySelectorAll('.fig-ic')].map((b) => b.dataset.figIc).join()]);
  ok(same[0] === same[1] && same[0].length > 0, `09's search rule (${same[1]})`);
  await page.focus('.fig-ic');
  await page.keyboard.press('ArrowRight');
  const pick = await g(() => document.activeElement.dataset.figIc);
  await page.keyboard.press('Enter');
  await h.settle();
  ok(pick && !(await has('[data-fig-pick]')) && (await page.getAttribute(I, 'aria-label')).startsWith('Icon 1: ') && (await g((s) => document.activeElement === document.querySelector(s), I)) && (await live()).endsWith('picked.'), `picked with the keyboard, the focus goes back (${pick}, ${await live()})`);
  await page.click(I);
  await page.fill('[data-fig-icon-q]', 'zzzz <b>');
  ok((await txt('[data-fig-ics]')) === 'No icon matches "zzzz <b>".', 'nothing found');
  await page.click('[data-fig-ic=""]');
  ok((await page.getAttribute(I, 'aria-label')) === 'Icon 1: No icon. Change it' && (await live()) === 'No icon.', '"No icon"');
  await page.click(I);
  await page.keyboard.press('Escape');
  ok((await h.state()) === 'card' && !(await h.question()) && !(await has('[data-fig-pick]')), 'Esc closes the search only');
  await away();
  await h.open(W1, st.s42);
  await page.route(/icon-set\.js/, (r) => r.abort());
  await h.card(FIG_TYPES.icons);
  ok((await txt('[data-fig-pic-say]')) === 'The icons did not load, so each one is a dot.', 'the set does not load: said, and drawn with dots');
  await page.click(I);
  await h.until(() => !!document.querySelector('[data-fig-icons-again]'));
  await page.unroute(/icon-set\.js/);
  await page.click('[data-fig-icons-again]');
  await page.waitForSelector('.fig-ic');
  await h.settle();
  ok((await txt('[data-fig-pic-say]')) === '' && (await has(`${I} svg`)), 'Try again loads it, and the picture has its icons');
  await away();

  /* ── 6. Too tall, and too many characters ── */
  st.books[W1].brief.trim_size = '5x8';
  await h.open(W1, st.s42);
  await h.card({ ...FIG_TYPES.comparison, items: Array.from({ length: 6 }, () => Array(4).fill('W'.repeat(80))) });
  ok((await txt('[data-fig-pic-say]')) === 'This figure is taller than one page. Shorten Header 1 and Header 2, or remove a row.' && !(await txt('[data-fig-foot-say]')).includes('characters'), `too tall: said, with what to do (${await txt('[data-fig-pic-say]')})`);
  st.books[W1].brief.trim_size = '6x9';
  await g(() => { document.querySelectorAll('[data-fig-field]').forEach((e) => { e.value = '計'.repeat(500); e.dispatchEvent(new InputEvent('input', { bubbles: true })); }); });
  await h.settle();
  ok((await txt('[data-fig-foot-say]')).startsWith('This figure has too many characters to save. Shorten the labels, the caption or the alt text.') && (await txt('[data-fig-pic-say]')).startsWith('The picture waits until the words are shorter.'), `too many characters: its own words, Insert would be off (${await txt('[data-fig-pic-say]')})`);
  await away();
  return log.join('\n');
};

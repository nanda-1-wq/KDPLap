// v4 Create image, Part 5b, the result card (designs 100b S6 and S8, 100c S13): what it shows, typing without a jump,
// the picture 250 ms later, lengths and a paste of 5,000 characters, hostile and Arabic labels, an input method,
// the alt text, the keyboard, where the card stands, large text, and the prepared "Edit figure". Answers are made up.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (c, m) => log.push(`${c ? 'PASS' : 'FAIL'} ${m}`);
  const st = globalThis.__store, h = figHelpers(page), { g, txt, has } = h;
  st.usage = { month_start: '2026-12-01', resets: '2027-01-01T00:00:00+00:00', limit: 2000000, tokens: 5, by_stage: [] };
  const live = () => txt('[data-live]');
  const S = (i) => h.at('items', i), val = (s) => page.inputValue(s), msg = (s) => txt(`${s}-m`);
  await page.setViewportSize({ width: 1440, height: 900 });
  await h.text(FIG_TEXT);
  const versions = st.versions.length;

  /* ── 1. What it shows ── */
  await h.card(FIG_STEPS);
  ok((await txt('#figTitle')) === 'Check your diagram' && (await txt('.fig-top .fig-note')) === 'Nothing is saved until you press Insert.', 'the title and its line');
  ok((await txt('#figCount')) === 'LABELS · 3 OF 8' && JSON.stringify(await h.values()) === JSON.stringify({ 'Step 1': 'Sit tall', 'Step 2': 'Lift your shoulders', 'Step 3': 'Roll them back and down', 'Caption · prints as "Figure 4.1"': FIG_STEPS.caption, 'Alt text · read aloud on Kindle': FIG_STEPS.alt }), `the fields, with the real number of the figure (${JSON.stringify(await h.values())})`);
  ok((await h.words()) === 'Sit tall Lift your shoulders Roll them back and down', `the picture (${await h.words()})`);
  ok((await g(() => [...document.querySelectorAll('.fig-foot button')].map((b) => b.textContent).join('|'))) === 'Insert|Try again|Cancel' && (await txt('.fig-foot .fig-buttons .fig-note')) === 'Try again uses AI · about 1 cent', 'Insert, Try again, Cancel');
  // Since Part 6b1 Insert works (t-fig-ed-card-*.js press it). Here it is off for a real reason: no alt text.
  ok((await h.off('[data-fig-insert]')) === '' && (await txt('[data-fig-foot-say]')) === '', `Insert is on, and says nothing (${await h.off('[data-fig-insert]')})`);
  await page.fill('#fig-alt', '');
  ok((await h.off('[data-fig-insert]')) === 'Write the alt text first. It is read aloud on Kindle.', `with no alt text it is off, and says why (${await h.off('[data-fig-insert]')})`);
  await page.click('[data-fig-insert]', { force: true });
  ok((await h.state()) === 'card' && (await live()) === 'Write the alt text first. It is read aloud on Kindle.' && st.versions.length === versions && !(await has('[data-editor] .md-figure')), 'pressing it says why and writes nothing');
  await page.fill('#fig-alt', FIG_STEPS.alt);

  /* ── 2. One field changes: nothing else moves ── */
  await g(() => { window.__draws = 0; const old = window.kdpFigureSvg; window.kdpFigureSvg = { draw: (...a) => { window.__draws++; return old.draw(...a); } }; window.__keep = [...document.querySelectorAll('[data-fig-field]')]; });
  await page.focus(S(1));
  await g((s) => document.querySelector(s).setSelectionRange(4, 4), S(1));
  await page.keyboard.type(' slowly and', { delay: 15 });
  ok((await val(S(1))) === 'Lift slowly and your shoulders' && (await g((s) => document.querySelector(s).selectionStart, S(1))) === 15 && (await g(() => window.__draws)) === 0, 'the cursor stays in the middle; no picture while the author types');
  await h.settle();
  ok((await g(() => window.__draws)) === 1 && (await h.words()).includes('Lift slowly and your shoulders'), `one picture after 11 keys (${await g(() => window.__draws)})`);
  ok(await g(() => window.__keep.every((e) => e.isConnected)) && (await g((s) => document.activeElement === document.querySelector(s), S(1))), 'the fields are the same ones, the focus stays');
  // A fast typist over a whole sentence: the newest words win.
  await page.fill(S(0), '');
  await page.focus(S(0));
  await page.keyboard.type('Sit near the front of your chair', { delay: 3 });
  await h.settle();
  ok((await h.words()).startsWith('Sit near the front of your chair') && (await g(() => window.__draws)) <= 3, `the newest text is drawn (${await g(() => window.__draws)} pictures)`);
  // The scroll and the focused field do not move when the picture above grows.
  await page.setViewportSize({ width: 1287, height: 728 });
  await page.focus(S(2));
  await page.waitForTimeout(100);
  const y = () => g((s) => Math.round(document.querySelector(s).getBoundingClientRect().top), S(2));
  const y0 = await y();
  await page.fill(S(2), 'Roll them back and down and then rest for a moment with your hands on your knees');
  await h.settle();
  const y1 = await y();
  ok(Math.abs(y1 - y0) <= 1, `the field stays where it is when the picture grows (${y0} → ${y1})`);

  /* ── 3. Lengths ── */
  ok((await msg(S(2))) === 'Full: 80 characters at most.', `80 is full (${await msg(S(2))})`);
  await page.fill(S(2), 'x'.repeat(40));
  ok(!(await h.shown(`${S(2)}-m`)), '40 characters: no line');
  await page.keyboard.press('End'); await page.keyboard.type('y');
  ok((await msg(S(2))) === 'Long label: 41 of 80 characters.' && (await g((s) => document.querySelector(s).getAttribute('aria-describedby'), S(2))) === 'fig-items-2-m', 'from 41: a quiet line, tied to the field');
  await page.fill(S(1), 'Lift them');
  await page.focus(S(1));
  await g((s) => document.querySelector(s).setSelectionRange(5, 5), S(1));
  await page.keyboard.insertText('p'.repeat(5000));
  const cut = await val(S(1));
  ok(cut === `Lift ${'p'.repeat(71)}them` && (await msg(S(1))) === 'Too long: 80 characters at most. The rest was left out.' && (await live()) === `Step 2. ${await msg(S(1))}`, `5,000 pasted: 80 stay, and the card says so (${cut.length}, ${await live()})`);
  ok((await g((s) => document.querySelector(s).selectionStart, S(1))) === 76, 'the cursor is after what was kept');
  await page.fill(S(1), '😀'.repeat(90));
  ok([...(await val(S(1)))].length === 80, 'an emoji counts as one character, as in figures.js');
  await page.fill('#fig-caption', 'c'.repeat(5000));
  await page.fill('#fig-alt', 'a'.repeat(5000));
  ok((await val('#fig-caption')).length === 200 && (await val('#fig-alt')).length === 500 && (await msg('#fig-caption')).includes('200 characters') && (await msg('#fig-alt')).includes('500 characters'), 'caption 200, alt text 500');

  /* ── 4. Hostile and Arabic labels, an input method ── */
  const EVIL = '"><img src=x onerror="window.__evil=1"><script>window.__evil=1</script>';
  for (const s of [S(0), '#fig-caption', '#fig-alt']) await page.fill(s, EVIL);
  await page.click('[data-fig-add]');   // the fields are written again, from the draft
  await h.settle();
  ok(!(await has('[data-fig-panel] img, [data-fig-panel] script')) && !(await g(() => window.__evil)) && (await val(S(0))) === EVIL && (await val('#fig-alt')) === EVIL, 'hostile text stays text, also when the fields are drawn again');
  const AR = 'اجلس مستقيما على الكرسي';
  await page.fill(S(0), AR);
  await h.settle();
  ok((await val(S(0))) === AR && (await g(() => [...document.querySelectorAll('.fig-canvas text')].map((t) => t.textContent).join(' '))).includes('اجلس') && (await g((s) => getComputedStyle(document.querySelector(s)).direction, S(0))) === 'rtl', 'an Arabic label: kept, drawn, written from the right');
  const cdp = await page.context().newCDPSession(page);
  await page.fill(S(0), '');
  await h.settle();
  await page.focus(S(0));
  const draws = await g(() => window.__draws);
  for (const t of ['s', 'si', 'sit']) { await cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length }); await page.waitForTimeout(150); }
  await page.waitForTimeout(350);
  ok((await val(S(0))) === 'sit' && (await g(() => window.__draws)) === draws, 'in the middle of a composition nothing is read or drawn');
  await cdp.send('Input.insertText', { text: '座る' });
  await h.settle();
  ok((await val(S(0))) === '座る' && (await h.words()).startsWith('座る'), `when it ends the picture follows (${(await h.words()).slice(0, 12)})`);
  await cdp.detach();

  /* ── 5. The alt text ── */
  await page.fill('#fig-alt', '');
  ok((await txt('[data-fig-foot-say]')) === 'Write the alt text first. It is read aloud on Kindle.', 'no alt text: Insert says why it is off');
  await page.fill('#fig-alt', 'Four steps.');
  ok((await txt('[data-fig-alt-say]')) === '' && (await txt('[data-fig-foot-say]')) === '' && (await h.off('[data-fig-insert]')) === '', 'a new alt text: all is well');
  await page.fill(S(0), 'Sit down');
  ok((await txt('[data-fig-alt-say]')) === 'Check the alt text: the figure changed.' && (await val('#fig-alt')) === 'Four steps.' && (await has('[data-fig-alt-say] svg')), 'after a label it asks to check it, and never rewrites it');
  await page.fill('#fig-alt', 'Four steps, sitting.');
  ok((await txt('[data-fig-alt-say]')) === '', 'and it goes when the author changed it');

  /* ── 6. The keyboard ── */
  await page.focus(S(0));
  await page.keyboard.press('Enter');
  await page.focus('#fig-alt');
  await page.keyboard.press('Enter');
  ok((await h.state()) === 'card' && (await val('#fig-alt')) === 'Four steps, sitting.', 'Enter in a label or the alt text does nothing');
  await page.focus('[data-fig-to="steps"]');
  const order = ['steps'];
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab');
    order.push(await g(() => { const a = document.activeElement; return a.dataset.figTo || (a.id || '').replace('fig-', '') || (a.dataset.figRemove ? 'x' : a.dataset.figAdd ? 'add' : a.hasAttribute('data-fig-insert') ? 'insert' : a.hasAttribute('data-fig-again') ? 'again' : a.hasAttribute('data-fig-cancel') ? 'cancel' : '?'); }));
  }
  ok(order.join(' ') === 'steps items-0 x items-1 x items-2 x items-3 x add caption alt insert again cancel', `Tab goes in reading order (${order.join(' ')})`);
  await page.keyboard.press('Tab');
  ok((await g(() => document.activeElement.dataset.figTo)) === 'steps', 'and stays in the card');
  const hid = await g(() => { const p = document.querySelector('[data-fig-panel]'), foot = p.querySelector('.fig-foot').getBoundingClientRect(); const bad = []; for (const e of p.querySelectorAll('[data-fig-field], [data-fig-remove]')) { e.focus(); const r = e.getBoundingClientRect(); if (r.bottom > foot.top + 1 || r.top < p.getBoundingClientRect().top - 1) bad.push(e.id || e.dataset.figRemove); } return bad.join(); });
  ok(!hid, `a field with the focus is never under the buttons (${hid})`);
  const small = await g(() => [...document.querySelectorAll('[data-fig-panel] button, [data-fig-panel] input, [data-fig-panel] textarea')].filter((e) => { const r = e.getBoundingClientRect(); return r.height < 43.9 || r.width < 43.9; }).map((e) => e.outerHTML.slice(0, 60)));
  ok(!small.length, `44 px for everything (${small})`);
  await page.click('[data-fig-cancel]'); await h.answer('Close');
  ok((await h.state()) === '' && (await h.focus()) === 'editor' && st.versions.length === versions, 'Cancel: away, the editor has the focus, nothing was written');

  /* ── 7. Where the card stands ── */
  const seen = () => g(() => { const p = document.querySelector('[data-fig-panel]'), r = p.getBoundingClientRect(), foot = p.querySelector('.fig-foot').getBoundingClientRect(); const see = (s) => { const b = p.querySelector(s).getBoundingClientRect(); return b.top >= r.top - 1 && b.bottom <= foot.top + 1; };
    return { pic: see('[data-fig-picture]'), field: see('[data-fig-field]'), foot: foot.bottom <= innerHeight && foot.top > r.top, win: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, side: p.scrollWidth > p.clientWidth + 1, page: document.documentElement.scrollHeight - innerHeight, wide: document.documentElement.scrollWidth > innerWidth }; });
  for (const [w, ht] of [[1440, 900], [1287, 728], [900, 728]]) {
    await page.setViewportSize({ width: w, height: ht });
    const wrong = [];
    for (const f of [FIG_STEPS, FIG_TYPES.tree, FIG_TYPES.bars, { ...FIG_TYPES.comparison, items: Array.from({ length: 6 }, () => Array(4).fill('Sit tall near the front of your chair with both feet flat on the floor and relax')) }]) {
      await h.card(f);
      await h.settle();
      const s = await seen();
      if (!s.pic || !s.field || !s.foot || !s.win || s.side || s.wide || (w === 1287 && s.page > 0)) wrong.push(`${f.type} ${JSON.stringify(s)}`);
      await page.click('[data-fig-cancel]'); await h.answer('Close');
    }
    ok(!wrong.length, `${w} × ${ht}: the picture, a field and the buttons show, inside the window (${wrong.join(' ; ')})`);
  }
  await page.setViewportSize({ width: 1287, height: 728 });
  await g(() => { document.documentElement.style.fontSize = '200%'; });
  await h.card(FIG_TYPES.comparison);
  await h.settle();
  const big = await seen();
  ok(!big.side && big.win && big.foot, `200% text: no sideways scroll, the buttons show (${JSON.stringify(big)})`);
  await page.click('[data-fig-cancel]'); await h.answer('Close');
  await g(() => { document.documentElement.style.fontSize = ''; });

  /* ── 8. S8, prepared for Part 6: no way in yet, so the card is opened by itself ── */
  const s8 = await g(async (f) => {
    const el = document.createElement('div');
    document.body.append(el);
    let lines = 0, again = 0;
    const c = kdpFigureCard.create({ box: () => el, trim: () => '6x9', drawn() {}, say() {}, cancel: () => { lines++; }, failed() {}, again: async () => { again++; return ''; }, bookId: () => new URLSearchParams(location.search).get('id'), section: () => '', label: () => 'wrong' });
    c.open({ figure: f, numbers: [], origin: 'a', place: null, mode: 'edit', number: 'Figure 1.1' });
    const first = c.isWork();
    const i = el.querySelector('#fig-items-0'); i.value = 'Sit'; i.dispatchEvent(new InputEvent('input', { bubbles: true }));
    const out = [el.querySelector('#figTitle').textContent, el.querySelector('.fig-top .fig-note').textContent, [...el.querySelectorAll('.fig-foot button')].map((b) => b.textContent).join('|'), el.querySelector('[data-fig-foot-say]').textContent, el.querySelector('label[for="fig-caption"]').textContent, first, c.isWork(), c.value().off];
    c.close(); el.remove();
    return out;
  }, FIG_STEPS);
  ok(JSON.stringify(s8) === JSON.stringify(['Edit figure 1.1', 'Nothing is saved until you press Save.', 'Save|Cancel', 'Save comes in the next build step.', 'Caption · prints as "Figure 1.1"', false, true, '']), `"Edit figure 1.1": Save and Cancel, no Try again (${JSON.stringify(s8)})`);
  return log.join('\n');
};

// v4 Create image, Part 6b2: the cases of Edit, for Chromium (t-fig-ed-*.js) and for Safari (tests/safari/run.mjs).
// Same shape and same author as in fixture-fig-editor.js. Every Edit goes through the real card.
//   18 Edit from the card     all 11 types: a label, the caption, the alt text and the type, each with one Undo and one Redo
//   19 Save is refused        why, in the card, with everything still in it, and never another figure
//   20 Edit, small rules      nothing changed, 5 figures, the keys, a figure that cannot be read, Save off, the numbers
//   21 Up and Down            select a figure on their way, but first go through the lines of the paragraph
//   22 A refusal is heard     the number line does not take the place of the reason
//   23 Improve is off         on a selection with a figure, in the menu
// A function: run.sh puts this file before the ones it needs (fixture-fig-editor.js, fixture-figures.js).
const figEdit = () => {
  const { T1, P1, P2, P3, H, UL, PILL, join: j, token, names, short, expand } = FIG_EDITOR;
  const GONE = 'This figure was removed or changed in your text, so nothing was saved. Press Undo in your text to bring it back, then press Save again.';
  const OUT = 'This figure is not in your text any more, so nothing was saved. Copy what you need, then press Cancel.';
  const NOT_SAVED = 'The figure was not saved, and your text did not change. Try again.';
  const NOT_READY = 'This section is not ready. Wait a moment, then press Save again.';
  const HAS_FIGURE = 'Your selection has a figure. Select the text above or below it.';

  const cases = [];
  const add = (group, name, seed, run, more = {}) => cases.push({ id: `${group.split(' ')[0]} ${name}`, group, seed, run, ...more });
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* ── What the card and the page show ── */

  /** The open card: its title, its buttons, why it stays, why Save is off, all fields. null: no card. */
  const cardNow = (x) => x.run(`const p = document.querySelector('[data-fig-panel]'); if (!p) return null; const t = (s) => { const e = p.querySelector(s); return e ? e.innerText.replace(/\\s+/g, ' ').trim() : ''; };
    return { title: t('#figTitle'), buttons: [...p.querySelectorAll('.fig-buttons button')].map((b) => b.innerText.trim()).join('|'), why: t('[data-fig-again-say]'), foot: t('[data-fig-foot-say]'), numbers: t('[data-fig-numbers]'),
      off: p.querySelector('[data-fig-insert]').getAttribute('aria-disabled') === 'true', fields: [...p.querySelectorAll('input, textarea')].map((e) => e.value).join('|'), drawn: !!p.querySelector('[data-fig-picture] svg'),
      inside: p.contains(document.activeElement), said: document.querySelector('[data-live]').textContent };`);

  /** After Save: no card, no question, this figure is selected and on the screen, the editor has the focus, a screen reader hears it. */
  async function saved(x, i, was) {
    const s = await x.run(`await nap(30); const f = figs()[a[0]], q = f.getBoundingClientRect(), k = ed().getBoundingClientRect();
      return { card: !!document.querySelector('[data-fig-panel]'), question: !!document.querySelector('dialog[open]'), picked: E.picked(ed()) === f, focus: document.activeElement === ed(),
        seen: q.bottom > Math.max(k.top, 0) && q.top < Math.min(k.bottom, innerHeight), said: document.querySelector('[data-live]').textContent };`, i);
    x.ok('the card closed with no question', !s.card && !s.question, s);
    x.ok('the figure is selected, and the editor has the focus', s.picked && s.focus, s);
    x.ok('the figure is on the screen', s.seen, s);
    x.ok('a screen reader hears it', new RegExp(`^Figure \\d+\\.${i + 1} is changed\\. It is selected\\.$`).test(s.said), s.said);
    if (was === undefined) return;
    const { md } = await x.state();
    x.ok('it is saved as a draft, like typing', (await x.env.autosaved(md)) === md, 'no draft');
    x.ok('no new version', (await x.env.versions()) === was, 'another number of versions');
  }
  /** Exactly this text: names() shows every other figure as <F?>. */
  async function exact(x, label, md) {
    const s = await x.expect(label, null);
    x.ok(`${label}: exactly the text`, s.md === md, short(s.md));
  }

  /* ── 18 Every type, through the real card ── */

  const EDIT = '18 Edit from the card';
  const LABEL = { comparison: ['items-1-0', (v, t) => { v[1][0] = t; }], timeline: ['items-0-label', (v, t) => { v[0].label = t; }], tree: ['items-0-label', (v, t) => { v[0].label = t; }],
    bars: ['items-bars-0-label', (v, t) => { v.bars[0].label = t; }], numbers: ['items-0-label', (v, t) => { v[0].label = t; }], icons: ['items-0-label', (v, t) => { v[0].label = t; }] };
  const FIRST = ['items-0', (v, t) => { v[0] = t; }];
  for (const [type, figure] of Object.entries(FIG_TYPES)) {
    add(EDIT, type, j(P1, token(figure), P3), async (x) => {
      const versions = await x.env.versions(), line = (f) => j(P1, token(f), P3);
      let now = figure;
      const step = async (what, change, next, typeOf) => {
        await x.openEdit(0);
        const card = await cardNow(x);
        x.ok(`${what}: the card of S8`, card.buttons === 'Save|Cancel' && !card.off && !card.foot && card.inside && !/cent|AI/.test(card.numbers), card);
        const got = await change();
        await x.insertButton();
        const f = await x.figure(0);
        const want = next(JSON.parse(JSON.stringify(now)), got);
        x.ok(`${what}: only that changed, and it still comes from the AI`, typeOf ? f.type === got && f.origin === 'a' && f.caption === want.caption && f.alt === want.alt : same(f, { origin: 'a', ...want }), f);
        await saved(x, 0, versions);
        const after = (await x.state()).md;
        await x.undo(); await exact(x, `${what}: one Undo`, line(now));
        x.ok(`${what}: Undo selects the figure`, (await x.state()).picked, 'not selected');
        await x.redo(); await exact(x, `${what}: one Redo`, after);
        if (!typeOf) now = want;
      };
      const [at, put] = LABEL[type] || FIRST;
      await step('a label', () => x.field(at, 'New words'), (f) => { put(f.items, 'New words'); return f; });
      await step('the caption', () => x.field('caption', 'Another caption'), (f) => ({ ...f, caption: 'Another caption' }));
      await step('the alt text', () => x.field('alt', 'Another alt text.'), (f) => ({ ...f, alt: 'Another alt text.' }));
      const drawing = !['bars', 'numbers', 'icons'].includes(type);
      if (drawing) await step('the type', () => x.otherType(), (f) => f, true);
      else { await x.openEdit(0); x.ok('an infographic has no type row', !(await x.otherType()), 'it has one'); }
    });
  }

  /* ── 19 Save is refused ── */

  const NO = '19 Save is refused';
  /** Save is pressed and must be refused: the reason stands in the card, and the card and the text stay as they were. */
  async function refused(x, why, text) {
    const was = await cardNow(x), md = (await x.state()).md;
    await x.insertButton();
    const now = await cardNow(x);
    x.ok('the card is still open', !!now, 'closed');
    if (!now) return;
    x.ok('it says why', now.why === why, now.why);
    x.ok('a screen reader hears why', now.said === why, now.said);
    x.ok('the focus is in the card', now.inside, 'it went away');   // Safari gives a pressed button no focus
    x.ok('everything is still in it', now.fields === was.fields && now.drawn, now.fields);
    x.ok('the text did not change', (await x.state()).md === md, short((await x.state()).md));
    if (text) await x.expect('the text', text);
  }
  const TEXT = j(P1, '<F1>', P3);
  const change = async (x, i = 0) => { await x.openEdit(i); await x.field('caption', 'My caption'); };
  /** Save works, and exactly the figure i is the changed one. */
  async function works(x, i, before, after) {
    await x.insertButton();
    x.ok('Save after it', (await x.figure(i)).caption === 'My caption', await x.figure(i));
    await x.expect('the text after Save', after);
    await x.undo(); await x.expect('one Undo', before);
  }
  const words = (x) => x.run('ed().focus();');

  add(NO, 'the figure was removed, then Undo brings it back', TEXT, async (x) => {
    await change(x); await x.remove(0); await refused(x, GONE, j(P1, P3));
    await words(x); await x.undo(); await x.expect('Undo in the text', TEXT);
    await works(x, 0, TEXT, j(P1, '<F?>', P3));
  });
  add(NO, 'Undo took its Insert back, then Redo', j(P1, P3), async (x) => {
    await x.caret('small| block'); await x.insert('F1'); await change(x);
    await words(x); await x.undo(); await refused(x, GONE, j(P1, P3));
    await words(x); await x.redo(); await x.expect('Redo in the text', TEXT);
    await works(x, 0, TEXT, j(P1, '<F?>', P3));
  });
  add(NO, 'the figure was changed another way', TEXT, async (x) => {
    await change(x); await x.edit(0, 'F2'); await refused(x, GONE, j(P1, '<F2>', P3));
  });
  add(NO, 'two figures with the same words: the other one is never changed', j(P1, '<F1>', P2, '<F1>', P3), async (x) => {
    await change(x, 1); await x.remove(1); await refused(x, GONE, j(P1, '<F1>', P2, P3));
    await words(x); await x.undo();
    await works(x, 1, j(P1, '<F1>', P2, '<F1>', P3), j(P1, '<F1>', P2, '<F?>', P3));
    await change(x, 0); await x.remove(0); await refused(x, GONE, j(P1, P2, '<F1>', P3));
  });
  const lock = (x, set) => x.run(`const cur = window.__impHost.cur(); window.__was = {}; for (const [k, v] of Object.entries(a[0])) { window.__was[k] = cur[k]; cur[k] = v; }`, set);
  const unlock = (x) => x.run(`Object.assign(window.__impHost.cur(), window.__was);`);
  for (const [name, set, why] of [
    ['the section is written in another tab', { otherRun: true }, 'This section is being written in another tab or window.'],
    ['another tab saved another text', { conflict: { content: 'x', base: null, at: null } }, 'Choose which text to keep first.'],
    ['an older version is on its way back', { busy: 'restore' }, NOT_READY],
    ['the section is not loaded', { state: 'loading' }, NOT_READY],
    ['a book part is open', { type: 'part' }, 'Figures go in chapters only.']
  ]) {
    add(NO, name, TEXT, async (x) => {
      await change(x);
      await lock(x, set);
      const was = await cardNow(x);
      await x.insertButton();
      const now = await cardNow(x);
      await unlock(x);
      x.ok('it says why, and a screen reader hears it', now && now.why === why && now.said === why, now || 'closed');
      x.ok('the focus is in the card', now && now.inside, 'it went away');
      x.ok('everything is still in it', now && now.fields === was.fields && now.drawn, now);
      await x.expect('the text did not change', TEXT);
      await works(x, 0, TEXT, j(P1, '<F?>', P3));
    });
  }
  add(NO, 'the editor is read only', TEXT, async (x) => {
    await change(x);
    await x.run(`ed().setAttribute('contenteditable', 'false');`);
    await refused(x, NOT_SAVED, TEXT);
    x.ok('the focus stays in the card', (await cardNow(x)).inside, 'it went away');
    await x.run(`ed().setAttribute('contenteditable', 'true');`);
    await works(x, 0, TEXT, j(P1, '<F?>', P3));
  });
  add(NO, 'the number of the step does not go in', TEXT, async (x) => {
    await change(x);
    await x.run(`window.__real = document.execCommand; document.execCommand = function (cmd, ui, value) { return cmd === 'insertText' && document.activeElement.classList.contains('fig-steps') ? false : window.__real.call(document, cmd, ui, value); };`);
    await refused(x, NOT_SAVED, TEXT);
    await x.run('delete document.execCommand;');
    await works(x, 0, TEXT, j(P1, '<F?>', P3));
  });
  const otherTab = (x) => x.run(`document.dispatchEvent(new Event('visibilitychange')); await nap(20);`);
  add(NO, 'another tab saved another text: the card stays, and says why', TEXT, async (x) => {
    await change(x);
    await x.env.version('s43', expand(j('Another text.', '<F1>')));
    await otherTab(x);
    await x.run(`await wait(() => ed() && /Another text/.test(ed().textContent), 'the other text'); await nap(80);`);
    const card = await cardNow(x);
    x.ok('the card is open with everything in it', card && /My caption/.test(card.fields) && card.drawn, card);
    x.ok('no word that the figure is gone', !/figure is closed/.test(await x.run(`return document.querySelector('[data-notes]').innerText + document.querySelector('[data-live]').textContent;`)), 'it says so');
    await refused(x, OUT, j('Another text.', '<F1>'));
  });
  add(NO, 'another tab saved while the author typed: first the choice, then Save works', TEXT, async (x) => {
    const mine = j(P1.replace('small', 'smallA'), '<F1>', P3);
    await x.caret('small| block'); await x.type('A');
    await x.env.autosaved(expand(mine));   // the draft first: the other tab saves after it
    await change(x);
    await x.run(`const st = window.__impHost.cur(); st.base = 'an-older-version';`);   // the server has a newer version than this one
    await otherTab(x);
    await x.run(`await wait(() => document.querySelector('[data-use-draft]'), 'the choice'); await nap(60);`);
    await refused(x, 'Choose which text to keep first.');
    await x.run(`document.querySelector('[data-use-draft]').click(); await wait(() => !document.querySelector('[data-use-draft]') && ed() && ed().getAttribute('contenteditable') === 'true', 'the end of the choice'); await nap(120);`);
    x.ok('the card is still open', /My caption/.test((await cardNow(x) || { fields: '' }).fields), 'closed');
    await x.insertButton();
    await x.expect('Save after the choice', mine.replace('<F1>', '<F?>'));
  });

  /* ── 20 Small rules ── */

  const RULES = '20 Edit, small rules';
  add(RULES, 'nothing changed: Save makes no step', TEXT, async (x) => {
    const a = TEXT.replace('small', 'smallA');
    await x.caret('small| block'); await x.type('A'); await x.expect('a letter before it', a);
    await x.openEdit(0); await x.insertButton();
    const s = await x.run(`await nap(30); return { card: !!document.querySelector('[data-fig-panel], dialog[open]'), picked: !!E.picked(ed()), focus: document.activeElement === ed(), steps: window.__figSteps.active() };`);
    x.ok('the card closed, the figure is selected, no step was made', !s.card && s.picked && s.focus && !s.steps, s);
    await x.expect('the text', a);
    await x.undoTo(TEXT); await x.expect('Undo takes the letter', TEXT);
  });
  add(RULES, 'a changed word that is put back is no change', TEXT, async (x) => {
    await x.openEdit(0); await x.field('caption', 'X'); await x.field('caption', 'Your evening study routine'); await x.insertButton();
    x.ok('no step', !(await x.run('return window.__figSteps.active();')) && !(await cardNow(x)), 'a step, or the card is open');
    await x.expect('the text', TEXT);
  });
  add(RULES, 'a figure made by hand stays made by hand', j(P1, T1.replace('figure:a.', 'figure:m.'), P3), async (x) => {
    await change(x); await x.insertButton();
    const f = await x.figure(0);
    x.ok('the letter m stays', f.origin === 'm' && f.caption === 'My caption', f);
  });
  add(RULES, 'five figures: Edit works', j(P1, '<F1>', '<F2>', '<F3>', '<F1>', P3, '<F2>'), async (x) => {
    await change(x, 3);
    await works(x, 3, j(P1, '<F1>', '<F2>', '<F3>', '<F1>', P3, '<F2>'), j(P1, '<F1>', '<F2>', '<F3>', '<F?>', P3, '<F2>'));
  });
  add(RULES, 'the positioning is not locked: Edit works, like typing', TEXT, async (x) => {
    await x.run(`const p = window.__impHost.book().positioning; (Array.isArray(p) ? p[0] : p).locked_at = null;`);
    x.ok('Improve is off for it', (await x.run('return window.__impHost.why();')) === 'positioning', 'on');
    await change(x);
    await works(x, 0, TEXT, j(P1, '<F?>', P3));
  });
  add(RULES, 'typing in the text while the card is open: both are kept', TEXT, async (x) => {
    const a = TEXT.replace('small', 'smallA');
    await change(x); await x.caret('small| block'); await x.type('A');
    await works(x, 0, a, a.replace('<F1>', '<F?>'));
    await x.undoTo(TEXT); await x.expect('and then the letter', TEXT);
  });
  add(RULES, 'the keys: Tab to Edit and Remove and back, Enter, Escape', TEXT, async (x) => {
    const at = () => x.run(`const f = figs()[0], e = document.activeElement; return (e === ed() ? 'editor' : e === f && f.shadowRoot.activeElement ? f.shadowRoot.activeElement.dataset.act : e.nodeName) + (f.shadowRoot.querySelector('[data-act="edit"]').offsetWidth ? '' : ' (no buttons)');`);
    await x.pick(0);
    for (const [keys, want] of [[['Tab'], 'edit'], [['Tab'], 'remove'], [['Tab', 'Shift'], 'edit'], [['Tab', 'Shift'], 'editor'], [['Tab'], 'edit']]) {
      await x.key(...keys);
      const got = await at();
      x.ok(`${keys.reverse().join('+')}: ${want}`, got === want, got);
    }
    x.ok('the button has the number of its figure', /^Edit Figure \d+\.1$/.test(await x.run(`return figs()[0].shadowRoot.activeElement.getAttribute('aria-label');`)), 'another name');
    await x.key('Enter'); await x.editCard();
    x.ok('the focus is in the card', (await cardNow(x)).inside, 'outside');
    await x.key('Escape');
    x.ok('Escape: no card, no question', !(await cardNow(x)) && !(await x.run(`return !!document.querySelector('dialog[open]');`)), 'open');
    await x.expect('the figure is selected again', TEXT, { picked: true });
    x.ok('and the editor has the focus', (await at()) === 'editor', await at());
  });
  add(RULES, 'Cancel with no change: no question, the figure is selected again', TEXT, async (x) => {
    await x.openEdit(0);
    await x.run(`document.querySelector('[data-fig-cancel]').click(); await nap(40);`);
    x.ok('no card, no question', !(await cardNow(x)) && !(await x.run(`return !!document.querySelector('dialog[open]');`)), 'open');
    await x.expect('the figure is selected again', TEXT, { picked: true });
  });
  add(RULES, 'a figure that cannot be read: Edit is off with why, Remove works', j(P1, '{{figure:a.bm9wZQ}}', P3), async (x) => {
    await x.click(0);
    const b = await x.run(`const f = figs()[0].shadowRoot, e = f.querySelector('[data-act="edit"]'), n = f.getElementById(e.getAttribute('aria-describedby') || '-'); return { off: e.getAttribute('aria-disabled'), why: n ? n.textContent : '', seen: !!n && n.getClientRects().length > 0 };`);
    x.ok('Edit is off, and the reason stands beside it', b.off === 'true' && b.why === 'This figure can’t be read, so it can’t be edited.' && b.seen, b);
    await x.button('edit');
    x.ok('no card opens, and a screen reader hears why', !(await cardNow(x)) && (await x.run(`return document.querySelector('[data-live]').textContent;`)) === b.why, 'open or silent');
    await x.button('remove'); await x.expect('Remove', j(P1, P3));
  });
  add(RULES, 'a figure that can be read has no reason beside Edit', TEXT, async (x) => {
    await x.click(0);
    const b = await x.run(`const f = figs()[0].shadowRoot, e = f.querySelector('[data-act="edit"]'); return { off: e.getAttribute('aria-disabled'), by: e.getAttribute('aria-describedby'), row: f.querySelector('[part~="row"]').innerText.replace(/\\s+/g, ' ').trim() };`);
    x.ok('Edit is on', !b.off && !b.by && b.row === 'Edit Remove', b);
  });
  add(RULES, 'Save is off without an alt text, and says why', TEXT, async (x) => {
    await x.openEdit(0); await x.field('alt', '');
    const c = await cardNow(x);
    x.ok('off, with why', c.off && c.foot === 'Write the alt text first. It is read aloud on Kindle.', c);
    await x.insertButton();
    const pressed = await cardNow(x) || {};
    x.ok('a press does nothing and says why', pressed.said === c.foot, pressed);
    x.ok('the focus is in the card', pressed.inside, 'it went away');
    await x.expect('the text', TEXT);
    await x.field('alt', 'Three steps.'); await x.insertButton();
    x.ok('on again', (await x.figure(0)).alt === 'Three steps.', await x.figure(0));
  });
  // 400 stands in the section. 80% only in a marked sentence and in another figure: both are no source.
  const NUMBERS = { v: 1, kind: 'drawing', type: 'numbers', items: [{ value: '400', label: 'People asked' }, { value: '80%', label: 'Felt better' }], caption: 'In numbers', alt: 'Two key numbers.' };
  add(RULES, 'the numbers are checked against the section without its figures', j('A study asked 400 people.', token(NUMBERS), PILL, token(NUMBERS)), async (x) => {
    await x.openEdit(0);
    await x.run(`await wait(() => /Verify/.test(document.querySelector('[data-fig-numbers]').innerText), 'the numbers', 3000);`);
    const { numbers, off } = await cardNow(x);
    x.ok('400 is in this section', /400 · [^·]* · [^·]*this section[^·]*OK/.test(numbers), numbers);
    x.ok('80% has no source', /80% · [^·]*· [^·]*Verify: no source/.test(numbers), numbers);
    x.ok('it does not stop Save, and says so', !off && numbers.includes('You can still save it.') && !/insert it/.test(numbers), numbers);
    x.ok('nothing in the card says that a build step comes', !/build step/.test(await x.run(`return document.querySelector('[data-fig-panel]').innerText;`)), 'it does');
  });

  /* ── 21 Up and Down ── */

  const UPDOWN = '21 Up and Down';
  const LONG = 'You sit down at the same table every evening, and you put the phone in another room before you open the book. Then you read one page, close the book, and say the main idea in your own words, so that you find out what you know and what you only think you know. After that you stop.';
  const heard = async (x, label) => { const s = await x.run(`return document.querySelector('[data-live]').textContent;`); x.ok(`${label}: the voice says it`, /^Selected: Figure \d+\.\d+ · /.test(s), s); };
  add(UPDOWN, 'Down selects the figure under a short paragraph, then goes on', TEXT, async (x) => {
    await x.caret('small| block'); await x.key('ArrowDown'); await x.expect('Down', TEXT, { picked: true }); await heard(x, 'Down');
    await x.key('ArrowDown'); await x.type('Z'); await x.expect('Down again: the line below', j(P1, '<F1>', `Z${P3}`));
  });
  add(UPDOWN, 'Up selects the figure above a short paragraph, then goes on', TEXT, async (x) => {
    await x.caret('Last| words'); await x.key('ArrowUp'); await x.expect('Up', TEXT, { picked: true }); await heard(x, 'Up');
    await x.key('ArrowUp'); await x.type('Z'); await x.expect('Up again: the line above', j(`${P1}Z`, '<F1>', P3));
  });
  /** Presses until the figure is selected; the caret must stay in its paragraph until then. */
  const through = async (x, key, block) => {
    for (let n = 1; n < 9; n++) {
      await x.key(key);
      const s = await x.state();
      if (s.picked) return n;
      if (!s.sel.startsWith(`${block}:`)) return `after ${n} presses the caret is at ${s.sel}`;
    }
    return 'never';
  };
  /** How many lines a paragraph has, when the fonts of the page are in: a font that comes later breaks the lines at other words. */
  const linesOf = (x, block) => x.run(`await Promise.race([document.fonts.ready, nap(10000)]); const r = document.createRange(); r.selectNodeContents(ed().childNodes[a[0]]); return new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size;`, block);
  add(UPDOWN, 'a paragraph of some lines: Down goes through each line first', j(LONG, '<F1>', P3), async (x) => {
    const lines = await linesOf(x, 0);
    x.ok('it breaks over some lines', lines > 1, lines);
    await x.caret('You sit| down'); const n = await through(x, 'ArrowDown', 0);
    x.ok('one press for each line', n === lines, `${n} presses, ${lines} lines`);
    await x.expect('the text', j(LONG, '<F1>', P3), { picked: true });
  });
  add(UPDOWN, 'a paragraph of some lines: Up goes through each line first', j(P1, '<F1>', LONG), async (x) => {
    const lines = await linesOf(x, 2);
    await x.caret('that you sto|p.'); const n = await through(x, 'ArrowUp', 2);
    x.ok('one press for each line', n === lines, `${n} presses, ${lines} lines`);
  });
  // At a soft break one place of the text stands for the end of one line and the start of the next.
  add(UPDOWN, 'at the end of a line and at the start of a line', j(P1, '<F1>', LONG, '<F2>', P3), async (x) => {
    const lines = await linesOf(x, 2), to = (where) => x.run(`getSelection().modify('move', a[0], 'lineboundary'); await nap(20);`, where);
    await x.caret('You sit| down'); await to('forward');
    x.ok('Down from the end of the first line', (await through(x, 'ArrowDown', 2)) === lines, lines);
    await x.caret('that you sto|p.'); await to('backward');
    x.ok('Up from the start of the last line', (await through(x, 'ArrowUp', 2)) === lines, lines);
    await x.caret('that you sto|p.'); await to('backward'); await x.key('ArrowDown');
    x.ok('Down from the start of the last line', (await x.state()).picked, (await x.state()).sel);
    await x.caret('You sit| down'); await to('forward'); await x.key('ArrowUp');
    x.ok('Up from the end of the first line', (await x.state()).picked, (await x.state()).sel);
  });
  add(UPDOWN, 'a list beside a figure: first its items', j(UL, '<F1>', UL), async (x) => {
    await x.caret('al|pha');
    x.ok('three items, three presses', (await through(x, 'ArrowDown', 0)) === 3, (await x.state()).sel);
    await x.run(`const li = ed().lastChild.lastChild; ed().focus(); put([li.firstChild, 2]); await nap(20);`);
    x.ok('and up', (await through(x, 'ArrowUp', 2)) === 3, (await x.state()).sel);
  });
  add(UPDOWN, 'a heading, an empty line, a Verify mark and two figures in a row', j(PILL, '<F1>', '<F2>', H, P3), async (x) => {
    await x.caret('Sleep| helps'); await x.key('ArrowDown'); await x.expect('Down over the line with the mark', null, { picked: true });
    await x.key('ArrowDown'); await x.expect('the second figure', null, { picked: true });
    await x.caret('Next| step'); await x.key('ArrowUp'); await x.expect('Up from the heading', null, { picked: true });
    await x.key('Enter'); await x.caret('Next| step'); await x.key('ArrowUp'); await x.key('ArrowUp'); await x.expect('Up from an empty line', null, { picked: true });
  });
  add(UPDOWN, 'no figure beside the paragraph: the browser\'s own way', j(P1, P2, '<F1>', P3), async (x) => {
    await x.caret('small| block'); await x.key('ArrowDown');
    const s = await x.state();
    x.ok('the caret is in the next paragraph', !s.picked && s.sel.startsWith('1:'), s.sel);
  });

  /* ── 22 A refusal is heard ── */

  const HEARD = '22 A refusal is heard';
  const WHY = 'This section is being written in another tab or window.';
  /** A number with no source is typed, and the button is pressed before the numbers are looked at (250 ms). */
  const pressAtOnce = (x, words) => x.run(`const e = document.querySelector('#fig-caption'); e.focus(); e.value = a[0]; e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' })); window.__impHost.cur().otherRun = true; document.querySelector('[data-fig-insert]').click();`, words);
  const after = async (x) => { await x.env.sleep(700); return cardNow(x); };
  for (const [name, seed, open] of [
    ['Insert', j(P1, P2, P3), async (x) => { await x.caret('ten| minutes'); await x.card('F1', true); }],
    ['Save', TEXT, (x) => x.openEdit(0)]
  ]) {
    add(HEARD, `${name} right after a number with no source`, seed, async (x) => {
      await open(x); await pressAtOnce(x, 'It takes 7,777 steps');
      const c = await after(x);
      x.ok('the last words are the reason', c && c.why === WHY && c.said === WHY, c);
      x.ok('the number has its line in the card', c && /7,777/.test(c.numbers), c);
      await x.run('window.__impHost.cur().otherRun = false;');
      await x.field('caption', 'It takes 7,777 steps and 8,888 more');
      const d = await after(x);
      x.ok('the next number is said again', /no source/.test(d.said), d.said);
    });
    add(HEARD, `${name} while 02 Research is on its way`, seed, async (x) => {
      await x.run(`const old = kdp.listResearch.bind(kdp); window.__go = null; window.__listResearch = kdp.listResearch; kdp.listResearch = (id) => new Promise((r) => { window.__go = () => r(old(id)); });`);
      await open(x); await pressAtOnce(x, 'It takes 7,777 steps');
      const c = await after(x);
      x.ok('the reason is heard', c.said === WHY, c.said);
      await x.run('window.__go(); kdp.listResearch = window.__listResearch;');
      const d = await after(x);
      x.ok('and it stays the last word when Research comes', d.said === WHY && /7,777/.test(d.numbers) && !/Checking/.test(d.numbers), d);
      await x.run('window.__impHost.cur().otherRun = false;');
    });
  }

  /* ── 23 Improve is off on a figure ── */

  const OFF = '23 Improve is off';
  const menu = (x) => x.run(`document.querySelector('[data-imp-open]').click(); const m = await wait(() => document.querySelector('[data-imp-menu]'), 'the menu');
    const r = { note: (m.querySelector('.wr-imp-note') || { innerText: '' }).innerText.trim(), all: m.querySelectorAll('[data-imp-act]').length, off: m.querySelectorAll('[data-imp-act][aria-disabled="true"]').length, image: m.querySelector('[data-imp-image]').getAttribute('aria-disabled') };
    const n = window.__imp.requests.length; m.querySelector('[data-imp-act]').click(); await nap(60); r.sent = window.__imp.requests.length - n; r.card = !!document.querySelector('[data-imp-accept], [data-imp-cancel]'); return r;`);
  for (const [name, select] of [
    ['text above it, the figure and text below it', (x) => x.caret('plan |one', 'Last words| here')],
    ['only the figure', (x) => x.pick(0)]
  ]) {
    add(OFF, name, TEXT, async (x) => {
      await select(x);
      const m = await menu(x);
      x.ok('every action is off, and one line says why', m.all > 3 && m.off === m.all && m.note === HAS_FIGURE, m);
      x.ok('Create image is still on', m.image !== 'true', m);
      x.ok('a press sends nothing', m.sent === 0 && !m.card, m);
      await x.expect('the text', TEXT);
    });
  }
  add(OFF, 'text beside a figure: Improve is on', TEXT, async (x) => {
    await x.caret('|First you', 'block|.');
    const m = await menu(x);
    x.ok('the actions are on', m.off < m.all && m.note !== HAS_FIGURE, m);
  });

  return cases;
};

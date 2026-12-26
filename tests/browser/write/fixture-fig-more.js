// v4 Create image, Part 6b1: the cases that the trial did not have, for Chromium (t-fig-ed-*.js) and for Safari
// (tests/safari/run.mjs). Same shape and same author as in fixture-fig-editor.js.
//   9 Insert from the card      every row of table 4b of the plan, through the real "Create image" and "Insert figure"
//   10 Insert is refused        why, in the card, with everything still in it
//   11 The three holes          of STOP 6a: the number does not go in, our change fails, Undo in a locked section
//   12 Old bugs                 Backspace and Delete at a Verify mark; Undo after Improve with two paragraphs
//   13 The steps start new      another section, Restore, Improve's fallback
//   14 Numbers                  in chapters, in Introduction and Conclusion
//   15 Hostile text             a caption and labels with markup are words
//   16 Over a Verify mark       a change over a selection of two lines that ends right before a mark
//   17 Toolbar and a mark       List and Heading over lines with a mark
// A function: run.sh puts this file before fixture-fig-editor.js.
const figMore = () => {
  const { P1, P2, P3, H, UL, OL, PILL, join: j, names, short } = FIG_EDITOR;
  const NOT_IN = 'The figure did not go in, and your text did not change. Try again.';
  const PLACE_GONE = 'The place for this figure is gone. Click in your text where it should go, then press Insert again.';
  const FULL = 'This section has 5 figures, the most allowed. Remove one to add another.';
  const FAILED = 'That change did not work, so your text stays as it was. Try again.';
  const NOTE = `[...document.querySelectorAll('[data-notes]')].map((n) => n.innerText).join(' ').replace(/\\s+/g, ' ')`;

  /* ── What the card and the page show ── */

  /** Everything the author has in the card, and what it says. null: no card. */
  const cardNow = (x) => x.run(`const p = document.querySelector('[data-fig-panel]'); if (!p) return null;
    const why = p.querySelector('[data-fig-again-say]');
    return { why: why ? why.innerText.trim() : '', fields: [...p.querySelectorAll('input, textarea, select')].map((e) => e.value).join('|'), drawn: !!p.querySelector('[data-fig-picture] svg'), inside: p.contains(document.activeElement), said: document.querySelector('[data-live]').textContent };`);

  /** After Insert: no card, no question, the figure on the screen, the cursor under it, a line for the screen reader, no new version. */
  async function inserted(x, origin, was) {
    const s = await x.run(`await nap(30);
      const r = E.range(), at = r && E.topOf(ed(), r.startContainer), f = E.picked(ed()) || (at && at.previousSibling), on = E.isFigure(f), q = on && f.getBoundingClientRect(), k = ed().getBoundingClientRect();
      return { card: !!document.querySelector('[data-fig-panel], [data-imp-menu]'), question: !!document.querySelector('dialog[open]'), figure: on, origin: on ? E.tokenOf(f).slice(9, 10) : '', caret: !!r && r.collapsed && document.activeElement === ed(),
        seen: on && q.bottom > Math.max(k.top, 0) && q.top < Math.min(k.bottom, innerHeight), said: document.querySelector('[data-live]').textContent };`);
    x.ok('the card closed with no question', !s.card && !s.question, s);
    x.ok('the cursor is in the line under the figure', s.figure && s.caret, s);
    x.ok('the figure is on the screen', s.seen, s);
    x.ok(`the figure comes from ${origin === 'a' ? 'the AI' : 'the author'}`, s.origin === origin, s.origin);
    x.ok('a screen reader hears it', /^Figure \d+\.\d+ .*is in your text\. The cursor is in the line under it\.$/.test(s.said), s.said);
    const md = (await x.state()).md;
    x.ok('it is saved as a draft, like typing', (await x.env.autosaved(md)) === md, 'no draft');
    x.ok('no new version', (await x.env.versions()) === was, 'another number of versions');
  }

  const cases = [];
  const add = (group, name, seed, run, more = {}) => cases.push({ id: `${group.split(' ')[0]} ${name}`, group, seed, run, ...more });

  /* ── 9 Insert from the card: table 4b ── */

  const CARD = '9 Insert from the card', Q1 = 'First you plan one small block. You write it down.', HL = '## Next step for you';
  /** how: 'ai' an answer for the selected text · 'selected' Start empty for the selected text · 'cursor' Insert figure */
  const row = (name, seed, place, how, want, before = seed) => add(CARD, name, seed, async (x) => {
    await place(x);
    const was = await x.env.versions();
    await x.card('F1', { ai: false, selected: 'selected', cursor: true }[how]);
    await x.insertButton();
    await x.expect('Insert', want);
    await inserted(x, how === 'ai' ? 'a' : 'm', was);
    await x.undo(); await x.expect('one Undo', before);
    await x.redo(); await x.expect('one Redo', want);
  });
  const at = (...c) => (x) => x.caret(...c);
  row('the cursor in a paragraph: under it, never split', j(P1, P2, P3), at('ten| minutes'), 'cursor', j(P1, P2, '<F?>', P3));
  row('selected text: under its paragraph', j(Q1, P2, P3), at('plan |one', 'write| it'), 'ai', j(Q1, '<F1>', P2, P3));
  row('selected text in two paragraphs: under the last one', j(P1, P2, P3), at('plan |one', 'ten| minutes'), 'ai', j(P1, P2, '<F1>', P3));
  row('the cursor in a list: under the whole list', j(P1, UL, P3), at('t|wo'), 'cursor', j(P1, UL, '<F?>', P3));
  row('selected text that ends in a numbered list: under the whole list', j(P1, OL, P3), at('plan |one', 'alph|a'), 'selected', j(P1, OL, '<F?>', P3));
  row('the cursor in a heading: under it', j(P1, H, P3), at('Next| step'), 'cursor', j(P1, H, '<F?>', P3));
  row('selected text that ends in a heading: above the heading', j(P1, P2, H, P3), at('plan |one', 'Next st|ep'), 'ai', j(P1, P2, '<F1>', H, P3));
  row('only a heading is selected: under it', j(P1, HL, P3), at('|Next', 'for yo|u'), 'selected', j(P1, HL, '<F?>', P3));
  row('right before another figure: between the text and that figure', j(P1, '<F2>', P3), at('small| block'), 'cursor', j(P1, '<F?>', '<F2>', P3));
  row('a figure is selected: under it', j(P1, '<F2>', P3), (x) => x.click(0), 'cursor', j(P1, '<F2>', '<F?>', P3));
  row('the cursor in an empty line: in it', j(P1, P3), async (x) => { await x.caret('block.|'); await x.key('Enter'); }, 'cursor', j(P1, '<F?>', P3));
  row('an empty section', '', async () => {}, 'cursor', '<F?>');
  row('no cursor: at the end of the section', j(P1, P3), (x) => x.noCaret(), 'cursor', j(P1, P3, '<F?>'));
  // The end of the selection stands right before the list. Neither the passage (t-improve-end.js) nor the figure goes into it.
  row('a paragraph over a list, all of it selected: under the paragraph', j(P1, UL, P3), at('|First', 'block.|'), 'selected', j(P1, '<F?>', UL, P3));

  add(CARD, 'a double click puts in one figure, and selects no word under the card', j(P1, P2, P3), async (x) => {
    await x.caret('ten| minutes'); await x.card('F1', true);
    const [px, py] = await x.run(`const e = document.querySelector('[data-fig-insert]'); e.scrollIntoView({ block: 'nearest' }); return mid(e);`);
    await x.b.click(px, py, 2); await x.env.sleep(60); await x.env.tick();
    const s = await x.expect('Insert', j(P1, P2, '<F?>', P3), { figures: 1 });
    x.ok('nothing is selected', !/→/.test(s.sel), s.sel);
    await x.undo(); await x.expect('one Undo', j(P1, P2, P3));
  });
  add(CARD, 'Enter on Insert: one figure, and no line in the text', j(P1, P2, P3), async (x) => {
    await x.caret('ten| minutes'); await x.card('F1', true);
    await x.run(`document.querySelector('[data-fig-insert]').focus();`);
    await x.key('Enter'); await x.env.sleep(60);
    await x.expect('Insert', j(P1, P2, '<F?>', P3), { figures: 1, empties: 0 });
    x.ok('no empty line', !x.notes.length, x.notes.join());
  });
  add(CARD, 'typing in the text while the card is open: the figure still goes under its paragraph', j(P1, P2, P3), async (x) => {
    await x.caret('ten| minutes'); await x.card('F1', true);
    await x.caret('small| block'); await x.type('A');
    await x.insertButton();
    await x.expect('Insert', j(P1.replace('small', 'smallA'), P2, '<F?>', P3));
    await x.undo(); await x.expect('one Undo takes only the figure', j(P1.replace('small', 'smallA'), P2, P3));
    await x.undoTo(j(P1, P2, P3)); await x.expect('and then the letter', j(P1, P2, P3));
  });

  /* ── 10 Insert is refused ── */

  const NO = '10 Insert is refused';
  /** Insert is pressed and must be refused: the reason stands in the card, and the card and the text stay as they were. */
  async function refused(x, why, text) {
    const was = await cardNow(x);
    await x.insertButton();
    const now = await cardNow(x);
    x.ok('the card is still open', !!now, 'closed');
    if (!now) return;
    x.ok('it says why', now.why === why, now.why);
    x.ok('a screen reader hears why', now.said === why, now.said);
    x.ok('the focus is in the card', now.inside, 'it went away');   // Safari gives a pressed button no focus
    x.ok('everything is still in it', now.fields === was.fields && now.drawn, now.fields);
    await x.expect('the text did not change', text);
  }
  /** A state of the open section that locks it, and the end of that state. */
  const lock = (x, set) => x.run(`const cur = window.__impHost.cur(); window.__was = {}; for (const [k, v] of Object.entries(a[0])) { window.__was[k] = cur[k]; cur[k] = v; }`, set);
  const unlock = (x) => x.run(`Object.assign(window.__impHost.cur(), window.__was);`);
  for (const [name, set, why] of [
    ['the section is written in another tab', { otherRun: true }, 'This section is being written in another tab or window.'],
    ['another tab saved another text', { conflict: { content: 'x', base: null, at: null } }, 'Choose which text to keep first.'],
    ['an older version is on its way back', { busy: 'restore' }, 'This section is not ready. Wait a moment, then press Insert again.'],
    ['the section is not loaded', { state: 'loading' }, 'This section is not ready. Wait a moment, then press Insert again.'],
    ['a book part is open', { type: 'part' }, 'Figures go in chapters only.']
  ]) {
    add(NO, name, j(P1, P2, P3), async (x) => {
      await x.caret('ten| minutes'); await x.card('F1', true);
      await lock(x, set);
      const was = await cardNow(x);
      await x.insertButton();
      const now = await cardNow(x);
      await unlock(x);
      x.ok('it says why', now && now.why === why, now ? now.why : 'closed');
      x.ok('the focus is in the card', now && now.inside, 'it went away');
      x.ok('everything is still in it', now && now.fields === was.fields && now.drawn, now);
      await x.expect('the text did not change', j(P1, P2, P3));
      await x.insertButton(); await x.expect('Insert after it', j(P1, P2, '<F?>', P3));
      await x.undo(); await x.expect('one Undo', j(P1, P2, P3));
    });
  }
  add(NO, 'the editor is read only', j(P1, P2, P3), async (x) => {
    await x.caret('ten| minutes'); await x.card('F1', true);
    await x.run(`ed().setAttribute('contenteditable', 'false');`);
    await refused(x, NOT_IN, j(P1, P2, P3));
    await x.run(`ed().setAttribute('contenteditable', 'true');`);
    await x.insertButton(); await x.expect('Insert after it', j(P1, P2, '<F?>', P3));
  });
  add(NO, 'the section got its fifth figure while the card was open', j(P1, '<F1>', '<F2>', '<F3>', '<F1>', P3), async (x) => {
    const five = j(P1, '<F1>', '<F2>', '<F3>', '<F1>', P3, '<F2>');
    await x.caret('Last| words'); await x.card('F1', true);
    await x.caret('here.|'); await x.insert('F2'); await x.expect('five figures', five);
    await refused(x, FULL, five);
    await x.remove(4); await x.insertButton(); await x.expect('Insert after one is removed', j(P1, '<F1>', '<F2>', '<F3>', '<F1>', P3, '<F?>'));
  });
  add(NO, 'the place is gone, then the author clicks in the text', j(P1, P2, P3), async (x) => {
    await x.caret('ten| minutes'); await x.card('F1', true);
    await x.caret('block.|', 'minutes.|'); await x.key('Backspace'); await x.expect('the paragraph is gone', j(P1, P3));
    await x.noCaret(); await x.run('window.getSelection().removeAllRanges();');
    await refused(x, PLACE_GONE, j(P1, P3));
    await x.caret('Last| words'); await x.insertButton(); await x.expect('Insert at the cursor', j(P1, P3, '<F?>'));
    await x.undo(); await x.expect('one Undo', j(P1, P3));
  });

  /* ── 11 The three holes of STOP 6a ── */

  const HOLES = '11 The three holes';
  /** From now on the number does not go into the hidden box, in one of three ways. */
  const breakBox = (x, how) => x.run(`
    window.__real = document.execCommand;
    document.execCommand = function (cmd, ui, value) {
      const box = document.activeElement && document.activeElement.classList.contains('fig-steps');
      if (cmd !== 'insertText' || !box) return window.__real.call(document, cmd, ui, value);
      if (a[0] === 'false') return false;
      if (a[0] === 'throws') throw new Error('no');
      return true;                                        // it says yes, and the box holds the old number
    };`, how);
  const mendBox = (x) => x.run('delete document.execCommand;');
  const noteSays = async (x, text) => { const got = await x.run(`return ${NOTE};`); x.ok('the author is told', got.includes(text), got); };
  const clearNote = (x) => x.run(`const b = document.querySelector('[data-notes]'); if (b) b.textContent = '';`);

  for (const how of ['false', 'silent', 'throws']) {
    add(HOLES, `a: the number does not go in (${how}): nothing happens to the text, and older steps still undo`, j(P1, P2, '<F2>', P3), async (x) => {
      const zero = j(P1, P2, '<F2>', P3), one = j(P1, '<F1>', P2, '<F2>', P3);
      await x.caret('small| block'); await x.insert('F1'); await x.expect('a step before it', one);
      for (const [name, act] of [
        ['Remove', () => x.remove(1)], ['Edit', () => x.edit(0, 'F3')], ['Insert', async () => { await x.caret('Last| words'); await x.insert('F3'); }],
        ['typing over a figure', async () => { await x.pick(1); await x.type('Z'); }], ['Backspace on a figure', async () => { await x.pick(0); await x.key('Backspace'); }]
      ]) {
        await clearNote(x); await breakBox(x, how); await act(); await mendBox(x);
        await x.expect(`${name}: the text stays`, one);
        await noteSays(x, FAILED);
      }
      await x.undo(); await x.expect('Undo takes the older step', zero);
      await x.redo(); await x.expect('Redo', one);
      await x.remove(1); await x.expect('the next step works', j(P1, '<F1>', P2, P3));
      await x.undo(); await x.expect('and undoes', one);
      await x.undo(); await x.expect('and the one before it', zero);
    });
  }
  add(HOLES, 'a: Insert in the card when the number does not go in: nothing in the card is lost', j(P1, P2, P3), async (x) => {
    await x.caret('ten| minutes'); await x.card('F1', true);
    await breakBox(x, 'false');
    await refused(x, NOT_IN, j(P1, P2, P3));
    await mendBox(x);
    await x.insertButton(); await x.expect('the same Insert again', j(P1, P2, '<F?>', P3));
    await x.undo(); await x.expect('one Undo', j(P1, P2, P3));
  });
  add(HOLES, 'b: our change fails after the number went in: older steps still undo, and new ones too', j(P1, '<F2>', P2, P3), async (x) => {
    const zero = j(P1, '<F2>', P2, P3), one = j(P1, '<F2>', P2, '<F1>', P3);
    await x.caret('ten| minutes'); await x.insert('F1'); await x.expect('a step before it', one);
    // Something else changes the editor between the number and our change: an empty text node between two of the blocks.
    // Chromium says so with "input" of the hidden box. Safari sends that one only after our change, but "beforeinput" in time.
    await x.run(`window.__stray = document.createTextNode(''); const once = new AbortController();
      for (const t of ['beforeinput', 'input']) window.addEventListener(t, (e) => { if (!e.target.classList.contains('fig-steps')) return; once.abort(); ed().insertBefore(window.__stray, figs()[0]); }, { capture: true, signal: once.signal });`);
    await x.caret('plan |one', 'minutes.|'); await x.key('Backspace');
    await x.run('window.__stray.remove();');
    await x.expect('the text stays', one);
    await noteSays(x, FAILED);
    // The very next step: the trial typed the number of the failed one again, so one Undo did nothing to it.
    await x.remove(0); await x.expect('a step right after it', j(P1, P2, '<F1>', P3));
    await x.undo(); await x.expect('one Undo takes it back', one);
    // The browser has one more number in its list, and it stands for no change: at most one Undo does nothing.
    await x.undo(); if (names((await x.state()).md) === one) await x.undo();
    await x.expect('Undo takes the older step', zero);
    await x.redoTo(one); await x.expect('Redo', one);
    await x.remove(0); await x.expect('the next step works', j(P1, P2, '<F1>', P3));
    await x.undo(); await x.expect('and undoes', one);
    await x.undo(); if (names((await x.state()).md) === one) await x.undo();
    await x.expect('and the one before it', zero);
  });
  add(HOLES, 'c: Undo and Redo while Accept holds the section: nothing changes, and the steps work after it', j(P1, P2, '<F2>', P3), async (x) => {
    const zero = j(P1, P2, '<F2>', P3), one = j(P1, P2, '<F1>', '<F2>', P3), two = j(P1, P2, '<F1>', P3);
    await x.caret('ten| minutes'); await x.insert('F1'); await x.remove(1); await x.expect('two steps', two);
    await x.env.mode({ applyDelay: x.env.hold || 900 });   // Safari needs more time for the presses
    await x.improve(P1, 'You plan one block.', async () => {
      await x.env.sleep(150);
      const held = await x.run(`return { off: ed().getAttribute('contenteditable') === 'false', busy: window.__impHost.cur().busy };`);
      x.ok('the section is held', held.off && held.busy === 'apply', held);
      for (const press of ['undo', 'menuUndo', 'redo', 'menuRedo', 'menuUndo']) { await x[press](); await x.expect(`${press} while it is held`, two); }
      await x.run(`const b = document.querySelector('.fig-steps'); b.focus(); document.execCommand('insertText', false, '0'); await nap(20);`);
      await x.expect('typing into the hidden box', two);
      x.ok('it was held all the time', await x.run(`return ed().getAttribute('contenteditable') === 'false' && window.__impHost.cur().busy === 'apply';`), 'Accept ended before the last press');
    });
    await x.env.mode({ applyDelay: 0 });
    const done = j('You plan one block.', P2, '<F1>', P3);
    await x.expect('Accept', done);
    await x.undoTo(two); await x.expect('Undo takes the answer', two);
    await x.undoTo(one); await x.expect('Undo takes the Remove', one);
    await x.undoTo(zero); await x.expect('Undo takes the Insert', zero);
    await x.redoTo(one); await x.redoTo(two); await x.expect('Redo', two);
  });
  add(HOLES, 'c: Undo and Redo while the editor is read only: the steps work after it, in the same order', j(P1, P2, '<F2>', P3), async (x) => {
    const zero = j(P1, P2, '<F2>', P3), one = j(P1, P2, '<F1>', '<F2>', P3), two = j(P1, P2, '<F1>', P3);
    await x.caret('ten| minutes'); await x.insert('F1'); await x.remove(1); await x.undo(); await x.expect('one step done, one to do again', one);
    await x.run(`ed().setAttribute('contenteditable', 'false');`);
    for (const press of ['undo', 'redo', 'menuUndo', 'menuRedo']) { await x[press](); await x.expect(`${press} while it is read only`, one); }
    await x.run(`ed().setAttribute('contenteditable', 'true'); ed().focus();`);
    await x.redo(); await x.expect('one Redo', two); await x.undo(); await x.expect('one Undo', one); await x.undo(); await x.expect('another Undo', zero);
  });

  /* ── 12 Old bugs of the editor (trial report, section 8) ── */

  const OLD = '12 Old bugs', FIRST = '[Verify: no source] says a study.';
  const JOINED = 'First you plan one small block. [Verify: no source] says a study.';
  const inPill = (x, where) => x.run(`const f = [...ed().querySelectorAll('[data-flag]')][0], p = f.parentElement; ed().focus(); put(a[0] === 'before' ? [p, [...p.childNodes].indexOf(f)] : [p, p.childNodes.length]); await nap(20);`, where);
  const joined = (md) => names(md).replace('block.[', 'block. [');   // with or without the space: the words and the mark are what counts
  const keeps = async (x, label, want) => { const s = await x.state(); x.ok(label, joined(s.md) === want, short(s.md)); x.ok(`${label}: the mark is a mark`, (await x.run(`return ed().querySelectorAll('[data-flag]').length;`)) === 1, s.blocks); };
  for (const [name, seed, end, want] of [
    ['under a paragraph', j(P1, FIRST, P3), 'block.|', j(JOINED, P3)],
    ['under a heading', j(`## ${P1}`, FIRST, P3), 'block.|', j(`## ${JOINED}`, P3)],
    ['under a list', j(`- alpha\n- ${P1}`, FIRST, P3), 'block.|', j(`- alpha\n- ${JOINED}`, P3)]
  ]) {
    add(OLD, `1 and 2: Backspace at the start of a paragraph that begins with a Verify mark, ${name}`, seed, async (x) => {
      await inPill(x, 'before'); await x.key('Backspace'); await keeps(x, 'Backspace', want);
      await x.undo(); await x.expect('one Undo', seed); await x.redo(); await keeps(x, 'one Redo', want);
    });
    add(OLD, `1 and 2: Delete at the end over it, ${name}`, seed, async (x) => {
      await x.caret(end); await x.key('Delete'); await keeps(x, 'Delete', want);
      await x.undo(); await x.expect('one Undo', seed);
    });
  }
  add(OLD, '1 and 2: the same Backspace in a section with a figure', j(P1, FIRST, '<F1>', P3), async (x) => {
    await inPill(x, 'before'); await x.key('Backspace'); await keeps(x, 'Backspace', j(JOINED, '<F1>', P3)); await x.undo(); await x.expect('one Undo', j(P1, FIRST, '<F1>', P3));
  });
  add(OLD, '1 and 2: a Verify mark inside the paragraph, not at its start', j(P1, PILL, P3), async (x) => {
    await x.caret('|Sleep'); await x.key('Backspace'); await keeps(x, 'Backspace', j(`${P1}${PILL}`, P3)); await x.undo(); await x.expect('one Undo', j(P1, PILL, P3));
  });
  add(OLD, '3: Improve gives two paragraphs, in a section with no figure', j(P1, P2, P3), async (x) => {
    const done = j('You plan.', 'One block.', P2, P3);
    await x.caret('small| block'); await x.type('A'); const typed = j(P1.replace('small', 'smallA'), P2, P3);
    await x.improve(P1.replace('small', 'smallA'), 'You plan.\n\nOne block.'); await x.expect('Accept', done);
    await x.undo(); await x.expect('one Undo', typed);
    await x.undo(); await x.expect('and the letter typed before it', j(P1, P2, P3));
    await x.redo(); await x.redo(); await x.expect('Redo', done);
  });
  add(OLD, '3: Improve makes a list out of a paragraph', j(P1, P2, P3), async (x) => {
    const done = j('- You plan.\n- One block.', P2, P3);
    await x.improve(P1, '- You plan.\n- One block.'); await x.expect('Accept', done); await x.undo(); await x.expect('one Undo', j(P1, P2, P3));
  });

  /* ── 13 The steps start new ── */

  const NEW = '13 The steps start new';
  const again = async (x, now, n = 4) => { for (let i = 0; i < n; i++) await x.undo(); await x.expect('Undo changes nothing in the new text', now); for (let i = 0; i < n; i++) await x.redo(); await x.expect('Redo neither', now); };
  add(NEW, 'another section opens', j(P1, P2, P3), async (x) => {
    await x.caret('ten| minutes'); await x.insert('F1'); await x.remove(0); await x.insert('F2');
    x.ok('there are steps', await x.run('return window.__figSteps.active();'), 'none');
    await x.section('s51', j('Other words.', '<F3>'));
    x.ok('no steps', !(await x.run('return window.__figSteps.active();')), 'some');
    await again(x, j('Other words.', '<F3>'));
    await x.caret('Other| words'); await x.insert('F1'); await x.expect('a new step', j('Other words.', '<F1>', '<F3>')); await x.undo(); await x.expect('undoes', j('Other words.', '<F3>'));
  });
  add(NEW, 'an older version is restored', j(P1, '<F1>', P3), async (x) => {
    await x.section('s51', 'Other words.'); await x.section('s43', j(P1, P2, '<F2>', P3));   // a newer version, so there is one to restore
    await x.remove(0); await x.expect('Remove', j(P1, P2, P3));
    await x.run(`
      const q = (s) => document.querySelector(s);
      if (!q('[data-restore]')) { const t = q('[data-tab="versions"]'); if (t) t.click(); }
      (await wait(() => q('[data-restore]'), 'Restore')).click(); await nap(80);
      const yes = document.querySelector('dialog[open] .btn-primary'); if (yes) yes.click();
      await wait(() => window.__impHost.cur().busy !== 'restore' && ed() && ed().getAttribute('contenteditable') === 'true' && document.querySelector('[data-live]').textContent.startsWith('Restored'), 'the end of Restore', 8000); await nap(80); ed().focus();`);
    const now = names((await x.state()).md);
    x.ok('no steps', !(await x.run('return window.__figSteps.active();')), 'some');
    await again(x, now);
  });
  add(NEW, "Improve's answer reads back different: the right text, and the steps start new", j(P1, P2, P3), async (x) => {
    await x.caret('ten| minutes'); await x.insert('F1');
    // Our own step for the answer cannot be made: the fallback of before writes the whole text.
    const done = j('You plan.', 'One block.', P2, '<F1>', P3);
    await breakBox(x, 'false'); await x.improve(P1, 'You plan.\n\nOne block.'); await mendBox(x);
    await x.expect('Accept', done);
    x.ok('no steps', !(await x.run('return window.__figSteps.active();')), 'some');
    await again(x, done);
    await x.remove(0); await x.expect('a new step', j('You plan.', 'One block.', P2, P3)); await x.undo(); await x.expect('undoes', done);
  });

  /* ── 14 Numbers ── */

  const NUM = '14 Numbers';
  const said = (x) => x.run(`await nap(40); return figs().map((f) => f.shadowRoot.querySelector('[part="caption"]').textContent);`);
  const numbers = async (x, label, want) => { const got = await said(x); x.ok(label, got.map((t) => t.split(' · ')[0]).join() === want, got.join(' | ')); };
  /** The first and the last section of the book: Introduction and Conclusion. */
  const ends = (x) => x.run(`document.querySelectorAll('[data-toggle]').forEach((q) => { if (q.getAttribute('aria-expanded') !== 'true') q.click(); }); await nap(60); const all = [...document.querySelectorAll('[data-section]')].map((e) => e.dataset.section); return [all[0], all[all.length - 1]];`);
  add(NUM, 'in a chapter: after Insert, Remove, a move, Undo and Redo', j(P1, '<F1>', P2, '<F2>', P3), async (x) => {
    await numbers(x, 'two figures', 'Figure 4.1,Figure 4.2');
    await x.caret('Last| words'); await x.insert('F3'); await numbers(x, 'Insert', 'Figure 4.1,Figure 4.2,Figure 4.3');
    await x.remove(0); await numbers(x, 'Remove', 'Figure 4.1,Figure 4.2'); await x.undo(); await numbers(x, 'Undo', 'Figure 4.1,Figure 4.2,Figure 4.3');
    await x.click(0); await x.key('x', 'Meta'); await numbers(x, 'Cut', 'Figure 4.1,Figure 4.2');
    await x.caret('here.|'); await x.key('v', 'Meta'); await numbers(x, 'Paste at another place', 'Figure 4.1,Figure 4.2,Figure 4.3');
    x.ok('the first figure is the next one now', (await said(x))[0] === 'Figure 4.1 · Three moves for a stiff neck', (await said(x))[0]);
    await x.undo(); await x.undo(); await x.redo(); await numbers(x, 'Undo, Undo, Redo', 'Figure 4.1,Figure 4.2');
  });
  add(NUM, 'the numbers go on from the section before', j(P1, '<F1>', P3), async (x) => {
    await x.section('s42', j('Words of the section before.', '<F2>', '<F3>')); await numbers(x, 'section 4.2', 'Figure 4.1,Figure 4.2');
    await x.section('s43', j(P1, '<F1>', P3)); await numbers(x, 'section 4.3', 'Figure 4.3');
    await x.section('s51', j('Another chapter.', '<F1>')); await numbers(x, 'chapter 5', 'Figure 5.1');
  });
  add(NUM, 'in Introduction and Conclusion: no chapter number, counted over both', j(P1, P3), async (x) => {
    const [first, last] = await ends(x);
    await x.section(first, j('Some first words.', '<F1>', '<F2>')); await numbers(x, 'Introduction', 'Figure 1,Figure 2');
    await x.section(last, j('Some last words.', '<F3>')); await numbers(x, 'Conclusion', 'Figure 3');
  });

  /* ── 15 A figure in the text that wants to do harm ── */

  const BAD = '<img src=x onerror=window.__hit=1>';
  const hostile = FIG_EDITOR.token({ v: 1, kind: 'drawing', type: 'steps', items: [BAD, '<script>window.__hit=1</script>'], caption: BAD, alt: BAD });
  add('15 Hostile text', 'a caption and labels with markup are words, in the editor and for a screen reader', j(P1, hostile, P3), async (x) => {
    const r = await x.run(`await nap(60); const f = figs()[0], s = f.shadowRoot;
      return { hit: !!window.__hit, inEditor: ed().querySelectorAll('img, script, iframe').length, inFigure: s.querySelectorAll('img, script, iframe, a, foreignObject').length, caption: s.querySelector('[part="caption"]').textContent, handlers: [...s.querySelectorAll('*')].some((e) => [...e.attributes].some((q) => /^on/i.test(q.name))) };`);
    x.ok('nothing ran and nothing was made', !r.hit && !r.inEditor && !r.inFigure && !r.handlers, r);
    x.ok('the caption shows the words', r.caption.endsWith(BAD), r.caption);
  });

  /* ── 16 A selection over two lines that ends right before a Verify mark ── */

  const OVER = '16 Over a Verify mark', M = '[Verify: no source]', Q = '- alpha\n- First you plan one small block.';
  /** From a text to the place right before the first mark, after any space. */
  const toMark = async (x, from) => { await x.run(`const f = ed().querySelector('[data-flag]'); ed().focus(); put(find(a[0]), [f.parentNode, [...f.parentNode.childNodes].indexOf(f)]); await nap(20);`, from); await x.env.tick(); };
  /** One press, then one Undo and one Redo. The mark stays a mark. */
  const press = (name, seed, from, want, go) => add(OVER, name, seed, async (x) => {
    const marks = () => x.run(`return ed().querySelectorAll('[data-flag]').length;`), had = seed.split(M).length - 1;
    if (/paste/.test(name)) await x.fromApp(/lines/.test(name) ? 'one\ntwo' : 'pasted');
    await toMark(x, from);
    await go(x); await x.expect('the change', want); x.ok('the mark is a mark', (await marks()) === had, 'another number of marks');
    await x.undo(); await x.expect('one Undo', seed); x.ok('the mark is there again', (await marks()) === had, 'another number of marks');
    await x.redo(); await x.expect('one Redo', want);
  });
  const back = (x) => x.key('Backspace'), type = (x) => x.type('x'), enter = (x) => x.key('Enter'), cut = (x) => x.key('x', 'Meta'), paste = (x) => x.key('v', 'Meta');
  const PARA = [j(P1, M, P3), 'small| block'], ITEM = [j(Q, M, P3), '|First you'], TWO = ['- First you plan one small block.\n- [Verify: no source]\n- next', 'small| block'];
  press('Backspace, two paragraphs', ...PARA, j(`First you plan one small${M}`, P3), back);
  press('type, two paragraphs', ...PARA, j(`First you plan one smallx${M}`, P3), type);
  press('Enter, two paragraphs', ...PARA, j('First you plan one small', M, P3), enter);
  press('paste, two paragraphs', ...PARA, j(`First you plan one smallpasted${M}`, P3), paste);
  press('paste two lines, two paragraphs', ...PARA, j('First you plan one smallone', `two${M}`, P3), paste);
  press('Backspace, from the start of a list item', ...ITEM, j(`- alpha\n- ${M}`, P3), back);
  press('Delete, from the start of a list item', ...ITEM, j(`- alpha\n- ${M}`, P3), (x) => x.key('Delete'));
  press('cut, from the start of a list item', ...ITEM, j(`- alpha\n- ${M}`, P3), cut);
  // Whole lines typed over: the next line stays a line of its own, as in Safari. (Chromium with no mark glues it to the new words.)
  press('type, from the start of a list item', ...ITEM, j('- alpha\n- x', M, P3), type);
  press('Enter, inside a list item', j(Q, M, P3), 'small| block', j(`- alpha\n- First you plan one small\n- ${M}`, P3), enter);
  press('paste, from the start of a list item', ...ITEM, j('- alpha\n- pasted', M, P3), paste);
  press('type, inside a list item', j(Q, M, P3), 'small| block', j(`- alpha\n- First you plan one smallx${M}`, P3), type);
  press('Backspace, a whole paragraph over a list', j(P1, `- ${M}\n- next`, P3), '|First you', j(`- ${M}\n- next`, P3), back);
  press('Backspace, two items of one list', ...TWO, `- First you plan one small${M}\n- next`, back);
  press('type, two items of one list', ...TWO, `- First you plan one smallx${M}\n- next`, type);
  press('Enter, two items of one list', ...TWO, `- First you plan one small\n- ${M}\n- next`, enter);
  press('Backspace, a list, a paragraph and the words before the mark', j(Q, P2, PILL, P3), 'small| block', j(`- alpha\n- First you plan one small${M}`, P3), back);
  press('Backspace, from a heading into a list', j(`## ${P1}`, `- ${M}\n- next`, P3), 'small| block', j(`## First you plan one small${M}`, '- next', P3), back);
  press('Backspace, a figure under it', j(P1, M, '<F1>', P3), 'small| block', j(`First you plan one small${M}`, '<F1>', P3), back);
  add(OVER, 'a letter before it and a letter after it: Undo goes all the way back', j(Q, M, P3), async (x) => {
    await x.caret('words| here'); await x.type('A'); await toMark(x, '|First you'); await back(x); await x.caret('wordsA| here'); await x.type('B');
    await x.expect('all three', j(`- alpha\n- ${M}`, 'Last wordsAB here.'));
    await x.undoTo(j(Q, M, P3)); await x.expect('Undo all', j(Q, M, P3)); await x.redoTo(j(`- alpha\n- ${M}`, 'Last wordsAB here.')); await x.expect('Redo all', j(`- alpha\n- ${M}`, 'Last wordsAB here.'));
  });
  add(OVER, 'an input method over it', ...[j(P1, M, P3)], async (x) => {
    await toMark(x, 'small| block'); await x.compose(['に', 'にほ'], '日本'); await x.expect('typed over', j(`First you plan one small日本${M}`, P3)); await x.undoTo(j(P1, M, P3)); await x.expect('Undo all', j(P1, M, P3));
  });
  // A triple click ends at the start of the next paragraph: only its own paragraph is typed over.
  add(OVER, 'a triple click over a paragraph with a mark', j(P1, `${M} says a study.`, P3), async (x) => {
    await x.clickText('one| small', 3); await x.type('x'); await x.expect('type', j('x', `${M} says a study.`, P3)); await x.undoTo(j(P1, `${M} says a study.`, P3)); await x.expect('Undo', j(P1, `${M} says a study.`, P3));
  });
  // These stay with the browser: no step of ours.
  for (const [name, seed, from] of [['inside one paragraph', j(PILL, P3), 'helps| 80%'], ['with no mark', j(P1, P2, P3), 'small| block']]) add(OVER, `no step of ours ${name}`, seed, async (x) => {
    if (name === 'with no mark') await x.caret(from, 'study| for'); else await toMark(x, from);
    await back(x); x.ok('no step', !(await x.run('return window.__figSteps.active();')), 'a step'); await x.undo(); await x.expect('one Undo', seed);
  });

  /* ── 17 List and Heading over lines with a Verify mark: Safari deleted words, lost the mark, or could not undo it ── */

  const TOOLS = '17 Toolbar and a mark', A1 = 'Upper words here.', A2 = 'Low part here.';
  const press2 = (name, seed, from, to, cmd, want, then) => add(TOOLS, name, seed, async (x) => {
    const marks = () => x.run(`return ed().querySelectorAll('[data-flag]').length;`), had = seed.split(M).length - 1;
    const Z = (md) => md.replace(P3, `${P3}Z`);
    await x.run(`const w = document.createTreeWalker(ed(), NodeFilter.SHOW_TEXT); let t = null; while (w.nextNode()) t = w.currentNode; put([t, t.length]);`); await x.type('Z');
    await x.caret(from, to); await x.tool(cmd);
    await x.expect(cmd, Z(want)); x.ok('the mark is a mark', (await marks()) === had, 'another number of marks');
    await x.undo(); await x.expect('one Undo', Z(seed)); x.ok('the mark is there again', (await marks()) === had, 'another number of marks');
    await x.undoTo(seed); await x.expect('and the letter typed before it', seed);
    await x.redoTo(Z(want)); await x.expect('Redo all', Z(want));
    if (then) await then(x, Z);
  });
  press2('List over two paragraphs, a mark in the first', j(`${A1} ${M}`, A2, P3), 'Upper| words', 'part| here', 'list', j(`- ${A1} ${M}\n- ${A2}`, P3));
  press2('List over two paragraphs, a mark in the last', j(A1, `${A2} ${M}`, P3), 'Upper| words', 'part| here', 'list', j(`- ${A1}\n- ${A2} ${M}`, P3));
  press2('List over three paragraphs, a mark in the middle', j(A1, `${A2} ${M}`, P2, P3), 'Upper| words', 'you study| for', 'list', j(`- ${A1}\n- ${A2} ${M}\n- ${P2}`, P3));
  press2('List off over two items, the others stay items', j(`- one\n- alpha words. ${M}\n- two words\n- four`, P3), 'al|pha', 'two| words', 'list', j('- one', `alpha words. ${M}`, 'two words', '- four', P3));
  press2('List off with the cursor in an item: only this item, and the cursor stays', j(`- alpha words. ${M}\n- two words`, P3), 'al|pha', undefined, 'list', j(`alpha words. ${M}`, '- two words', P3), async (x, Z) => {
    await x.undoTo(Z(j(`- alpha words. ${M}\n- two words`, P3))); await x.caret('al|pha'); await x.tool('list'); await x.type('Q'); await x.expect('a letter goes in at the cursor', Z(j(`alQpha words. ${M}`, '- two words', P3)));
  });
  press2('Heading over two paragraphs', j(A1, `${A2} ${M}`, P3), 'Upper| words', 'part| here', 'h2', j(`## ${A1}`, `## ${A2} ${M}`, P3), async (x, Z) => {
    await x.tool('h2'); await x.expect('Heading again', Z(j(A1, `${A2} ${M}`, P3)));
  });
  press2('Heading over a list, a heading and a bold sentence', j(A1, UL, H, `**${A2}** ${M}`, P3), 'Upper| words', 'part| here', 'h2', j(`## ${A1}`, UL, H, `## **${A2}** ${M}`, P3));
  // Safari's own List leaves the list inside a paragraph. The steps after it must see its items.
  for (const [name, key, end] of [['Backspace', back, `- one\n- two${M}`], ['Enter', enter, `- one\n- two\n- ${M}`]]) {
    add(TOOLS, `the browser's own List, then ${name} from its last item to a mark`, j('one', 'two words', M, P3), async (x) => {
      await x.caret('o|ne', 'two| words'); await x.tool('list'); await x.expect('List', j('- one\n- two words', M, P3));
      await toMark(x, 'two| words'); await key(x); await x.expect(name, j(end, P3)); await x.undo(); await x.expect('one Undo', j('- one\n- two words', M, P3)); await x.undoTo(j('one', 'two words', M, P3)); await x.expect('Undo all', j('one', 'two words', M, P3));
    });
  }
  add(TOOLS, "the browser's own List, then Backspace at a mark under it", j('one', 'two words', `${M} and more.`, P3), async (x) => {
    await x.caret('o|ne', 'two| words'); await x.tool('list');
    await x.run(`const f = ed().querySelector('[data-flag]'); put([f.parentNode, 0]); await nap(20);`); await back(x);
    await x.expect('Backspace', j(`- one\n- two words${M} and more.`, P3)); await x.undo(); await x.expect('one Undo', j('- one\n- two words', `${M} and more.`, P3));
  });
  add(TOOLS, "the browser's own List, then List off over it and a figure", j('one', 'two words', '<F1>', P3), async (x) => {
    await x.caret('o|ne', 'two| words'); await x.tool('list'); await x.caret('o|ne', 'Last| words'); await x.tool('list');
    await x.expect('all in lists', j('- one\n- two words', '<F1>', `- ${P3}`)); await x.tool('list'); await x.expect('List off', j('one', 'two words', '<F1>', P3)); await x.undo(); await x.undo(); await x.expect('two Undo', j('- one\n- two words', '<F1>', P3));
  });
  for (const [name, seed, from, to, cmd] of [['List over two paragraphs with no mark', j(A1, A2, P3), 'Upper| words', 'part| here', 'list'], ['Heading over two paragraphs with no mark', j(A1, A2, P3), 'Upper| words', 'part| here', 'h2'], ['List with the cursor in a paragraph with a mark', j(`${A2} ${M}`, P3), 'Low| part', undefined, 'list'], ['Bold over a mark', j(`${A2} ${M}`, P2, P3), 'Low| part', 'you study| for', 'bold']]) {
    add(TOOLS, `no step of ours: ${name}`, seed, async (x) => { await x.caret(from, to); await x.tool(cmd); x.ok('no step', !(await x.run('return window.__figSteps.active();')), 'a step'); await x.undo(); await x.expect('one Undo', seed); });
  }
  return cases;
};

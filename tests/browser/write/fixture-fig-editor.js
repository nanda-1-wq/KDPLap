// v4 Create image, Part 6b1: the cases of a figure inside the 06 editor. One set for two browsers:
//   Chromium: tests/browser/write/t-fig-ed-*.js, through FIG_EDITOR.suite(page)
//   Safari:   tests/safari/run.mjs, through tests/safari/env.mjs
// Nothing here imports anything, and every body that runs in the page is a text: Safari's WebDriver takes only that.
//
// FIG_EDITOR
//   T1 T2 T3        three figure lines. In a text <F1> <F2> <F3> stand for them, and a blank line parts two blocks
//   SPY             a script for the page, before the app's own: window.__figSteps is the steps object of the open editor
//   CASES           the 79 cases of the Part 6a trial: { id, group, seed, run(x), drafts }
//   player(b, env)  → x, the author: keys, mouse, clipboard, and x.expect(label, text, options), the full check
//   runCase(b, env, c) → { id, r: 'PASS' | 'PARTLY' | 'FAIL' | 'not run', err, fails, notes, checks }
//   random(b, env, { rounds, steps, seed, from }) → the counts and the first problems
//   suite(page)     → { b, env, x, cases(filter), random(options) } for the tests in this folder
//
// b    a driver: tests/safari/drivers.mjs, or the page of the suite
// env  what differs between the two homes of the mock: open · sleep · tick · hist · menu · version · saved · autosaved ·
//      suggestion · mode · clip · otherApp · compose
const FIG_EDITOR = (() => {
  const b64 = (text) => {   // plain ASCII only
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let out = '';
    for (let i = 0; i < text.length; i += 3) {
      const [x, y, z] = [text.charCodeAt(i), text.charCodeAt(i + 1), text.charCodeAt(i + 2)];
      out += A[x >> 2] + A[((x & 3) << 4) | (y >> 4)] + (i + 1 < text.length ? A[((y & 15) << 2) | (z >> 6)] : '') + (i + 2 < text.length ? A[z & 63] : '');
    }
    return out;
  };
  const FIGURE = (items, caption) => ({ v: 1, kind: 'drawing', type: 'steps', items, caption, alt: `Steps: ${items.join(', ')}` });
  const FIGURES = {
    F1: FIGURE(['Plan one small block', 'Study for ten minutes', 'Review the next morning'], 'Your evening study routine'),
    F2: FIGURE(['Sit tall', 'Lift the arm', 'Breathe out'], 'Three moves for a stiff neck'),
    F3: FIGURE(['Open the book', 'Read one page'], 'A small start')
  };
  const token = (figure) => `{{figure:a.${b64(JSON.stringify(figure))}}}`;
  const TOKEN = { F1: token(FIGURES.F1), F2: token(FIGURES.F2), F3: token(FIGURES.F3) };
  const LINE = /\{\{figure:[^}\n]*\}\}/g;
  const expand = (s) => s.replace(/<(F\d)>/g, (m, n) => TOKEN[n]);
  const names = (md) => String(md).replace(LINE, (t) => `<${Object.keys(TOKEN).find((k) => TOKEN[k] === t) || 'F?'}>`);
  const short = (md) => names(md).replace(/\n/g, '⏎');

  const SPY = `(() => {
    // The test browser keeps the init scripts of the files before this one: the last definition wins.
    const spy = (name, seen) => {
      let real;
      Object.defineProperty(window, name, { configurable: true, get: () => real, set: (v) => {
        real = Object.freeze({ ...v, create: (...a) => { const made = v.create(...a); seen(made, a); return made; } });
      } });
    };
    spy('kdpFigureSteps', (steps) => { window.__figSteps = steps; });        // the steps of the open editor
    spy('kdpWriteImprove', (imp, [host]) => { window.__impHost = host; });   // what 06 gives to Improve: cur() is the open section
  })();`;

  // In front of every body that runs in the page.
  const HELP = `
    const E = window.kdpFigureElement, F = window.kdpFigures, MD = window.kdpMarkdown;
    const ed = () => document.querySelector('[data-editor]'), figs = () => [...ed().querySelectorAll('[data-fig]')];
    const nap = (ms) => new Promise((r) => setTimeout(r, ms));
    const wait = async (f, what, ms = 6000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw new Error('waited for: ' + what); await nap(10); } };
    const find = (s) => { const i = s.indexOf('|'), t = s.replace('|', ''), w = document.createTreeWalker(ed(), NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const at = n.nodeValue.indexOf(t); if (at >= 0) return [n, at + i]; } throw new Error('not in the editor: ' + s); };
    const put = (from, to) => { const r = document.createRange(); r.setStart(...from); if (to) r.setEnd(...to); else r.collapse(true); E.select(r); };
    const mid = (el) => { const q = el.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; };
  `;

  /* ── The cases of the trial ── */

  const P1 = 'First you plan one small block.', P2 = 'Then you study for ten minutes.', P3 = 'Last words here.';
  const H = '## Next step', UL = '- alpha\n- two\n- three', OL = '1. alpha\n2. two\n3. three';
  const j = (...x) => x.filter((s) => s !== '').join('\n\n');
  const PILL = 'Sleep helps 80% of people. [Verify: no source]';

  /** One Insert at a place, then one Undo, one Redo, and a letter typed where the caret stands. */
  const insertAt = (name, seed, caret, want, typed, { kind = 'cursor', empties = 1 } = {}) => ({
    id: `1 ${name}`, group: '1 Insert', seed, run: async (x) => {
      if (caret) await x.caret(...[].concat(caret)); else await x.noCaret();
      await x.insert('F1', kind); await x.expect('Insert', want, { empties });
      await x.undo(); await x.expect('one Undo', seed);
      await x.redo(); await x.expect('one Redo', want, { empties });
      if (typed) { await x.type('Z'); await x.expect('type after it', typed); }
    }
  });
  const c = (group, name, seed, run, more) => ({ id: `${group[0]} ${name}`, group, seed, run, ...more });
  const [UNDO, KEYS, CLIP, MOUSE, AROUND, INPUT] = ['2 Undo and Redo', '3 Keys', '4 Clipboard', '5 Mouse', '6 Around it', '7 Input method'];

  const CASES = [
    insertAt('paragraph, cursor', j(P1, P2, P3), 'ten |minutes', j(P1, P2, '<F1>', P3), j(P1, P2, '<F1>', `Z${P3}`)),
    insertAt('paragraph, from selected text', j(P1, P2, P3), ['|First you', 'ten| minutes'], j(P1, P2, '<F1>', P3), j(P1, P2, '<F1>', `Z${P3}`), { kind: 'selection' }),
    insertAt('cursor in the middle of a word', j(P1, P2, P3), 'stu|dy', j(P1, P2, '<F1>', P3), j(P1, P2, '<F1>', `Z${P3}`)),
    insertAt('last paragraph', j(P1, P2), 'ten |minutes', j(P1, P2, '<F1>'), j(P1, P2, '<F1>', 'Z')),
    insertAt('bulleted list, first item', j(P1, UL, P3), 'al|pha', j(P1, UL, '<F1>', P3), j(P1, UL, '<F1>', `Z${P3}`)),
    insertAt('bulleted list, middle item', j(P1, UL, P3), 't|wo', j(P1, UL, '<F1>', P3), j(P1, UL, '<F1>', `Z${P3}`)),
    insertAt('bulleted list, last item', j(P1, UL, P3), 'thr|ee', j(P1, UL, '<F1>', P3), j(P1, UL, '<F1>', `Z${P3}`)),
    insertAt('numbered list, first item', j(P1, OL, P3), 'al|pha', j(P1, OL, '<F1>', P3), j(P1, OL, '<F1>', `Z${P3}`)),
    insertAt('numbered list, middle item', j(P1, OL, P3), 't|wo', j(P1, OL, '<F1>', P3), j(P1, OL, '<F1>', `Z${P3}`)),
    insertAt('numbered list, last item, list ends the section', j(P1, OL), 'three|', j(P1, OL, '<F1>'), j(P1, OL, '<F1>', 'Z')),
    insertAt('under a heading, cursor', j(P1, H, P2), 'Next| step', j(P1, H, '<F1>', P2), j(P1, H, '<F1>', `Z${P2}`)),
    insertAt('above a heading, text and heading selected', j(P1, P2, H, P3), ['|First you', 'Next |step'], j(P1, P2, '<F1>', H, P3), j(P1, P2, '<F1>', 'Z', H, P3), { kind: 'selection' }),
    insertAt('only headings selected', j('## One', '## Two', P3), ['|One', 'Two|'], j('## One', '## Two', '<F1>', P3), j('## One', '## Two', '<F1>', `Z${P3}`), { kind: 'selection' }),
    insertAt('right before a figure', j(P1, '<F2>', P3), 'small| block', j(P1, '<F1>', '<F2>', P3), j(P1, '<F1>', 'Z', '<F2>', P3)),
    c('1 Insert', 'figure selected', j(P1, '<F2>', P3), async (x) => {
      await x.pick(0); await x.insert('F1'); await x.expect('Insert', j(P1, '<F2>', '<F1>', P3));
      await x.undo(); await x.expect('one Undo', j(P1, '<F2>', P3)); await x.redo(); await x.expect('one Redo', j(P1, '<F2>', '<F1>', P3));
    }),
    c('1 Insert', 'empty line', j(P1, P2, P3), async (x) => {
      await x.caret('minutes.|'); await x.key('Enter'); await x.expect('Enter', j(P1, P2, P3), { empties: 1 });
      await x.insert('F1'); await x.expect('Insert', j(P1, P2, '<F1>', P3), { empties: 0 });
      await x.undo(); await x.expect('one Undo', j(P1, P2, P3), { empties: 1 }); await x.redo(); await x.expect('one Redo', j(P1, P2, '<F1>', P3));
    }),
    insertAt('empty section', '', null, '<F1>', j('<F1>', 'Z')),
    insertAt('no cursor', j(P1, P2), null, j(P1, P2, '<F1>'), null),

    c(UNDO, 'Edit', j(P1, '<F1>', P3), async (x) => {
      await x.edit(0, 'F2'); await x.expect('Edit', j(P1, '<F2>', P3)); await x.undo(); await x.expect('one Undo', j(P1, '<F1>', P3)); await x.redo(); await x.expect('one Redo', j(P1, '<F2>', P3));
    }),
    c(UNDO, 'Remove', j(P1, '<F1>', P3), async (x) => {
      await x.remove(0); await x.expect('Remove', j(P1, P3)); await x.undo(); await x.expect('one Undo', j(P1, '<F1>', P3)); await x.redo(); await x.expect('one Redo', j(P1, P3));
    }),
    c(UNDO, 'Remove, the figure is all there is', '<F1>', async (x) => {
      await x.remove(0); await x.expect('Remove', '', { empties: 1 }); await x.type('Z'); await x.expect('type', 'Z'); await x.undoTo(''); await x.expect('Undo the letter', '', { empties: 1 }); await x.undo(); await x.expect('one Undo', '<F1>');
    }),
    c(UNDO, 'a mix of six steps, all the way back and again', j(P1, P2, P3), async (x) => {
      const s = [j(P1, P2, P3)], a = P1.replace('small', 'smallA'), b = P2.replace('ten', 'tenB'), d = P3.replace('words', 'wordsC');
      const step = async (what, md, f) => { await f(); await x.expect(what, md); s.push(md); };
      await x.caret('small| block');
      await step('type', j(a, P2, P3), () => x.type('A'));
      await step('insert', j(a, '<F1>', P2, P3), () => x.insert('F1'));
      await x.caret('ten| minutes');
      await step('type 2', j(a, '<F1>', b, P3), () => x.type('B'));
      await step('edit', j(a, '<F2>', b, P3), () => x.edit(0, 'F2'));
      await x.caret('words| here');
      await step('type 3', j(a, '<F2>', b, d), () => x.type('C'));
      await step('remove', j(a, b, d), () => x.remove(0));
      for (let i = s.length - 2; i >= 0; i--) { await x.undo(); await x.expect(`undo to step ${i}`, s[i]); }
      for (let i = 1; i < s.length; i++) { await x.redo(); await x.expect(`redo to step ${i}`, s[i]); }
      // A new change after an Undo ends the Redo list.
      await x.undo(); await x.caret('small|A'); await x.type('D');
      const e = s[5].replace('smallA', 'smallDA');
      await x.expect('type after an Undo', e); await x.redo(); await x.expect('Redo now does nothing', e);
    }),
    c(UNDO, 'typing in the new line, then all back', j(P1, H), async (x) => {
      await x.caret('small| block'); await x.insert('F1'); await x.type('New words'); await x.expect('type', j(P1, '<F1>', 'New words', H));
      await x.undoTo(j(P1, '<F1>', H)); await x.expect('Undo the words', j(P1, '<F1>', H), { empties: 1 }); await x.undo(); await x.expect('Undo the figure', j(P1, H));
      await x.redo(); await x.expect('Redo the figure', j(P1, '<F1>', H), { empties: 1 }); await x.redoTo(j(P1, '<F1>', 'New words', H)); await x.expect('Redo the words', j(P1, '<F1>', 'New words', H));
    }),
    c(UNDO, 'Undo from the menu', j(P1, P2, P3), async (x) => {
      const a = P1.replace('small', 'smallA');
      await x.caret('small| block'); await x.type('A'); await x.insert('F1');
      await x.menuUndo(); await x.expect('the figure goes first', j(a, P2, P3)); await x.menuUndo(); await x.expect('then the letter', j(P1, P2, P3));
      await x.menuRedo(); await x.expect('Redo the letter', j(a, P2, P3)); await x.menuRedo(); await x.expect('Redo the figure', j(a, '<F1>', P2, P3));
    }),
    c(UNDO, 'Undo from the menu, nothing typed before', j(P1, P2), async (x) => {
      await x.caret('small| block'); await x.insert('F1'); await x.menuUndo(); await x.expect('the menu reaches the figure', j(P1, P2));
    }),

    c(KEYS, 'Backspace right after a figure', j(P1, '<F1>', P3), async (x) => {
      await x.caret('|Last words'); await x.key('Backspace'); await x.expect('first press selects', j(P1, '<F1>', P3), { picked: true });
      await x.key('Backspace'); await x.expect('second press removes', j(P1, P3)); await x.undo(); await x.expect('one Undo', j(P1, '<F1>', P3));
    }),
    c(KEYS, 'Delete right before a figure', j(P1, '<F1>', P3), async (x) => {
      await x.caret('block.|'); await x.key('Delete'); await x.expect('first press selects', j(P1, '<F1>', P3), { picked: true });
      await x.key('Delete'); await x.expect('second press removes', j(P1, P3)); await x.undo(); await x.expect('one Undo', j(P1, '<F1>', P3));
    }),
    c(KEYS, 'Backspace in the first item of a list under a figure', j(P1, '<F1>', UL), async (x) => { await x.caret('|alpha'); await x.key('Backspace'); await x.expect('the text stays whole', j(P1, '<F1>', UL), { picked: true }); }),
    c(KEYS, 'Delete at the end of a list above a figure', j(UL, '<F1>', P3), async (x) => { await x.caret('three|'); await x.key('Delete'); await x.expect('the text stays whole', j(UL, '<F1>', P3), { picked: true }); }),
    c(KEYS, 'Backspace in the empty line under a figure', j(P1, H), async (x) => { await x.caret('small| block'); await x.insert('F1'); await x.key('Backspace'); await x.expect('selects the figure', j(P1, '<F1>', H), { empties: 1, picked: true }); }),
    c(KEYS, 'Enter before and after a figure', j(P1, '<F1>', P3), async (x) => {
      await x.caret('block.|'); await x.key('Enter'); await x.type('Up'); await x.expect('a line above', j(P1, 'Up', '<F1>', P3));
      await x.caret('|Last words'); await x.key('Enter'); await x.expect('a line below', j(P1, 'Up', '<F1>', P3), { empties: 1 });
    }),
    c(KEYS, 'Enter on a selected figure', j(P1, '<F1>', P3), async (x) => {
      await x.click(0); await x.key('Enter'); await x.expect('a new line under it', j(P1, '<F1>', P3), { empties: 1 }); await x.type('Z'); await x.expect('type there', j(P1, '<F1>', 'Z', P3));
    }),
    c(KEYS, 'type over a selection that holds a figure', j(P1, '<F1>', P3), async (x) => {
      const want = 'First you plan Zwords here.';
      await x.caret('plan |one', '|words'); await x.type('Z'); await x.expect('type', want); await x.undoTo(j(P1, '<F1>', P3)); await x.expect('Undo', j(P1, '<F1>', P3)); await x.redoTo(want); await x.expect('Redo', want);
    }),
    c(KEYS, 'Delete a selection from a list, over a figure, into a heading', j(P1, UL, '<F1>', H, P3), async (x) => {
      await x.caret('t|wo', 'Next| step'); await x.key('Backspace'); await x.expect('Backspace', null, { oneOf: [j(P1, '- alpha\n- t', '## step', P3), j(P1, '- alpha\n- t step', P3)] }); await x.undo(); await x.expect('one Undo', j(P1, UL, '<F1>', H, P3));
    }),
    c(KEYS, 'Enter over a selection that holds a figure', j(P1, '<F1>', P3), async (x) => {
      await x.caret('plan |one', '|words'); await x.key('Enter'); await x.expect('Enter', j('First you plan', 'words here.')); await x.undoTo(j(P1, '<F1>', P3)); await x.expect('Undo', j(P1, '<F1>', P3));
    }),
    c(KEYS, 'Select all and type', j(P1, '<F1>', P2, '<F2>', P3), async (x) => {
      const all = j(P1, '<F1>', P2, '<F2>', P3);
      await x.key('a', 'Meta'); await x.type('Z'); await x.expect('type', 'Z'); await x.undoTo(all); await x.expect('Undo', all); await x.redoTo('Z'); await x.expect('Redo', 'Z');
    }),
    c(KEYS, 'Select all and Delete', j(P1, '<F1>', P2, '<F2>', P3), async (x) => {
      await x.key('a', 'Meta'); await x.key('Backspace'); await x.expect('Delete', '', { empties: 1 }); await x.undo(); await x.expect('one Undo', j(P1, '<F1>', P2, '<F2>', P3)); await x.redo(); await x.expect('one Redo', '', { empties: 1 });
    }),
    c(KEYS, 'Select all and Delete, a figure first and last', j('<F1>', P2, '<F2>'), async (x) => {
      await x.caret('ten| minutes'); await x.key('a', 'Meta'); await x.key('Backspace'); await x.expect('Delete', '', { empties: 1 }); await x.undo(); await x.expect('one Undo', j('<F1>', P2, '<F2>'));
    }),

    c(CLIP, 'cut and paste a figure alone', j(P1, '<F1>', P2, P3), async (x) => {
      await x.click(0); await x.key('x', 'Meta'); await x.expect('cut', j(P1, P2, P3)); await x.caret('words| here'); await x.key('v', 'Meta'); await x.expect('paste', j(P1, P2, P3, '<F1>'), { empties: 1 });
      await x.undo(); await x.expect('Undo the paste', j(P1, P2, P3)); await x.undo(); await x.expect('Undo the cut', j(P1, '<F1>', P2, P3)); await x.redo(); await x.expect('Redo the cut', j(P1, P2, P3));
    }),
    c(CLIP, 'copy a figure and paste it twice', j(P1, '<F1>', P2, P3), async (x) => {
      await x.click(0); await x.key('c', 'Meta'); await x.expect('copy', j(P1, '<F1>', P2, P3));
      await x.caret('ten| minutes'); await x.key('v', 'Meta'); await x.expect('paste', j(P1, '<F1>', P2, '<F1>', P3));
      await x.caret('words| here'); await x.key('v', 'Meta'); await x.expect('paste again', j(P1, '<F1>', P2, '<F1>', P3, '<F1>'), { empties: 1 });
      await x.undo(); await x.expect('Undo', j(P1, '<F1>', P2, '<F1>', P3)); await x.undo(); await x.expect('Undo again', j(P1, '<F1>', P2, P3));
    }),
    c(CLIP, 'cut and paste text with a figure inside', j(P1, '<F1>', P2, P3), async (x) => {
      const cut = j('First you plan for ten minutes.', P3), done = j('First you plan for ten minutes.', 'Last wordsone small block.', '<F1>', 'Then you study here.');
      await x.caret('plan |one', 'you study| for'); await x.key('x', 'Meta'); await x.expect('cut', cut);
      await x.caret('words| here'); await x.key('v', 'Meta'); await x.expect('paste', done);
      await x.undo(); await x.expect('Undo the paste', cut); await x.undo(); await x.expect('Undo the cut', j(P1, '<F1>', P2, P3)); await x.redo(); await x.redo(); await x.expect('Redo both', done);
    }),
    c(CLIP, 'copy text with a list and a figure, paste into a list', j(UL, '<F1>', P2, OL), async (x) => {
      await x.caret('t|wo', 'you study| for'); await x.key('c', 'Meta'); await x.caretInNumbers(); await x.key('v', 'Meta'); await x.expect('paste', null, { empties: 0, figures: 2, holds: ['<F1>', '- wo\n- three', 'Then you study'] }); await x.undo(); await x.expect('one Undo', j(UL, '<F1>', P2, OL));
    }),
    c(CLIP, 'into another section', j(P1, '<F1>', P3), async (x) => {
      await x.click(0); await x.key('x', 'Meta'); await x.expect('cut', j(P1, P3)); await x.section('s51', j(P2, H)); await x.caret('ten| minutes'); await x.key('v', 'Meta'); await x.expect('paste there', j(P2, '<F1>', H), { empties: 1 }); await x.undo(); await x.expect('Undo there', j(P2, H)); await x.redo(); await x.expect('Redo there', j(P2, '<F1>', H), { empties: 1 });
    }),
    c(CLIP, 'a figure into another app, as plain text', j(P1, '<F1>', P3), async (x) => {
      await x.click(0); await x.key('c', 'Meta'); await x.plain('Your evening study routine');
      await x.caret('plan |one', 'words| here'); await x.key('c', 'Meta'); await x.plain('one small block.\n\nYour evening study routine\n\nLast words');
    }),
    c(CLIP, 'paste from another app', j(P1, '<F1>', P3), async (x) => {
      await x.fromApp('Plain words'); await x.caret('small| block'); await x.key('v', 'Meta'); await x.expect('beside a figure', j(P1.replace('small', 'smallPlain words'), '<F1>', P3)); await x.undoTo(j(P1, '<F1>', P3)); await x.expect('Undo', j(P1, '<F1>', P3));
      await x.caret('plan |one', '|words'); await x.key('v', 'Meta'); await x.expect('over a figure', 'First you plan Plain wordswords here.'); await x.undoTo(j(P1, '<F1>', P3)); await x.expect('Undo', j(P1, '<F1>', P3));
    }),
    c(CLIP, 'a hostile figure in our clipboard type (by script)', j(P1, P3), async (x) => { await x.hostile(); await x.expect('refused', j(P1, P3)); }),
    c(CLIP, 'a sixth figure is refused', j(P1, '<F1>', P2, '<F2>', '<F3>', '<F1>', '<F2>', P3), async (x) => {
      await x.click(0); await x.key('c', 'Meta'); await x.caret('words| here'); await x.key('v', 'Meta'); await x.expect('paste', j(P1, '<F1>', P2, '<F2>', '<F3>', '<F1>', '<F2>', P3));
    }),

    c(MOUSE, 'click selects', j(P1, '<F1>', P3), async (x) => { await x.click(0); await x.expect('click', j(P1, '<F1>', P3), { picked: true }); await x.key('Backspace'); await x.expect('Backspace removes it', j(P1, P3)); }),
    c(MOUSE, 'the Remove button', j(P1, '<F1>', P3), async (x) => { await x.click(0); await x.button('remove'); await x.expect('Remove', j(P1, P3)); await x.undo(); await x.expect('one Undo', j(P1, '<F1>', P3)); }),
    c(MOUSE, 'drag a selection across, from above', j(P1, '<F1>', P3), async (x) => { await x.dragText('plan |one', 'Last |words'); await x.expect('nothing changed', j(P1, '<F1>', P3), { range: 1 }); await x.key('Backspace'); await x.expect('Backspace', 'First you plan words here.'); await x.undo(); await x.expect('one Undo', j(P1, '<F1>', P3)); }),
    c(MOUSE, 'drag a selection across, from below', j(P1, '<F1>', P3), async (x) => { await x.dragText('Last |words', 'plan |one'); await x.expect('nothing changed', j(P1, '<F1>', P3), { range: 1 }); await x.key('Backspace'); await x.expect('Backspace', null, { oneOf: ['First you plan words here.', 'First you planwords here.'] }); await x.undo(); await x.expect('one Undo', j(P1, '<F1>', P3)); }),
    c(MOUSE, 'double click a word beside it', j(P1, '<F1>', P3), async (x) => { await x.clickText('blo|ck.', 2); await x.type('Z'); await x.expect('only the word is replaced', j('First you plan one small Z.', '<F1>', P3)); }),
    c(MOUSE, 'triple click the paragraph above it', j(P1, '<F1>', P3), async (x) => { await x.clickText('sm|all', 3); await x.type('Z'); await x.expect('only the paragraph is replaced', j('Z', '<F1>', P3)); await x.undoTo(j(P1, '<F1>', P3)); await x.expect('Undo', j(P1, '<F1>', P3)); }),
    c(MOUSE, 'triple click the paragraph below it', j(P1, '<F1>', P3), async (x) => { await x.clickText('wo|rds', 3); await x.type('Z'); await x.expect('only the paragraph is replaced', j(P1, '<F1>', 'Z')); }),
    c(MOUSE, 'Shift and arrows across it', j(P1, '<F1>', P3), async (x) => { await x.caret('block|.'); for (let i = 0; i < 4; i++) await x.key('ArrowRight', 'Shift'); await x.expect('nothing changed', j(P1, '<F1>', P3), { range: 1 }); await x.key('Backspace'); await x.expect('Backspace', null, { figures: 0 }); await x.undo(); await x.expect('one Undo', j(P1, '<F1>', P3)); }),
    c(MOUSE, 'arrows past it', j(P1, '<F1>', P3), async (x) => { await x.caret('block.|'); await x.key('ArrowRight'); await x.expect('Right selects it', j(P1, '<F1>', P3), { picked: true }); await x.key('ArrowRight'); await x.type('Z'); await x.expect('Right again: the line below', j(P1, '<F1>', `Z${P3}`)); }),
    c(MOUSE, 'drag the figure', j(P1, '<F1>', P2, P3), async (x) => { await x.dragFig(0, 'Last |words'); await x.expect('nothing happens', j(P1, '<F1>', P2, P3)); }),
    c(MOUSE, 'drop text on it and beside it (by script)', j(P1, '<F1>', P3), async (x) => { await x.caret('small| block'); await x.drop(0, 'DROPPED'); await x.expect('on it: refused', j(P1, '<F1>', P3)); await x.drop(null, 'DROPPED', 'words |here'); await x.expect('beside it: the text goes in, the figure stays', null, { figures: 1, holds: ['DROPPED'] }); }),

    ...[['bold', 'Bold', j('First you plan **one small block.**', '<F1>', '**Last** words here.')], ['h2', 'Heading', j(`## ${P1}`, '<F1>', `## ${P3}`)], ['list', 'List', j(`- ${P1}`, '<F1>', `- ${P3}`)], ['clear', 'Clear', j(P1, '<F1>', P3)]].map(([cmd, name, want]) => c(AROUND, `${name} on a selection that holds a figure`, j(P1, '<F1>', P3), async (x) => {
      await x.caret('plan |one', 'Last| words'); await x.tool(cmd); await x.expect(name, want); await x.undoTo(j(P1, '<F1>', P3)); await x.expect('Undo', j(P1, '<F1>', P3));
    })),
    c(AROUND, 'Improve, the paragraph above it', j(P1, '<F1>', P3), async (x) => { await x.improve(P1, 'You plan one block.'); await x.expect('Accept', j('You plan one block.', '<F1>', P3)); await x.undo(); await x.expect('one Undo', j(P1, '<F1>', P3)); }),
    c(AROUND, 'Improve, the paragraph below it', j(P1, '<F1>', P3), async (x) => { await x.improve(P3, 'Some last words.'); await x.expect('Accept', j(P1, '<F1>', 'Some last words.')); await x.undo(); await x.expect('one Undo', j(P1, '<F1>', P3)); }),
    // The trial took any result of this Undo. Now it is our own step (bug 3 of the old editor): one Undo, the old text.
    c(AROUND, 'Improve gives two paragraphs, after an Insert', j(P1, P2, P3), async (x) => { const done = j('You plan.', 'One block.', P2, '<F1>', P3); await x.caret('ten| minutes'); await x.insert('F1'); await x.improve(P1, 'You plan.\n\nOne block.'); await x.expect('Accept', done); await x.undo(); await x.expect('one Undo', j(P1, P2, '<F1>', P3)); await x.undo(); await x.expect('Undo the Insert', j(P1, P2, P3)); await x.redo(); await x.redo(); await x.expect('Redo both', done); }),
    c(AROUND, 'two paragraphs in place of one, made as our own step', j(P1, P2, P3), async (x) => { const done = j('You plan.', 'One block.', P2, '<F1>', P3); await x.caret('ten| minutes'); await x.insert('F1'); await x.rewrite(done); await x.expect('the new text', done); await x.undo(); await x.expect('one Undo', j(P1, P2, '<F1>', P3)); await x.undo(); await x.expect('Undo the Insert', j(P1, P2, P3)); await x.redo(); await x.redo(); await x.expect('Redo both', done); }),
    c(AROUND, 'a Verify pill beside a figure', j(PILL, '<F1>', P3), async (x) => {
      await x.caret('|Last words'); await x.key('Backspace'); await x.expect('Backspace selects the figure', j(PILL, '<F1>', P3), { picked: true }); await x.key('Backspace'); await x.expect('and removes only it', j(PILL, P3)); await x.undo(); await x.expect('Undo', j(PILL, '<F1>', P3)); await x.edit(0, 'F2'); await x.expect('Edit', j(PILL, '<F2>', P3));
    }),
    c(AROUND, 'two figures one after the other', j(P1, '<F1>', '<F2>', P3), async (x) => {
      await x.click(0); await x.key('Enter'); await x.type('Z'); await x.expect('a line between them', j(P1, '<F1>', 'Z', '<F2>', P3)); await x.undoTo(j(P1, '<F1>', '<F2>', P3)); await x.click(1); await x.key('Backspace'); await x.expect('remove the second', j(P1, '<F1>', P3), { empties: [0, 1] }); await x.undo(); await x.expect('Undo', j(P1, '<F1>', '<F2>', P3), { empties: [0, 1] });
    }),
    c(AROUND, 'a figure first in the section: type above', j('<F1>', P3), async (x) => { await x.click(0); await x.key('ArrowUp'); await x.type('Top'); await x.expect('type above', j('Top', '<F1>', P3)); }),
    c(AROUND, 'a figure last in the section: type below', j(P1, '<F1>'), async (x) => { await x.click(0); await x.key('ArrowDown'); await x.type('End'); await x.expect('type below', j(P1, '<F1>', 'End')); }),
    c(AROUND, 'only a figure in the section: click below it and type', '<F1>', async (x) => { await x.clickBelow(0); await x.type('Z'); await x.expect('the figure is not lost', j('<F1>', 'Z')); }),
    // loose: Chromium's own List off leaves the words with no paragraph around them, also with no figure in the section.
    // So one Undo brings back exactly that. The saved text is the same as with a paragraph.
    c(AROUND, 'List off, then Enter in that line, above a figure', j(P1, '- alpha', '<F1>', P3), async (x) => { await x.caret('al|pha'); await x.tool('list'); await x.expect('List off', j(P1, 'alpha', '<F1>', P3), { loose: true }); await x.key('Enter'); await x.expect('Enter', j(P1, 'al', 'pha', '<F1>', P3)); await x.undo(); await x.expect('one Undo', j(P1, 'alpha', '<F1>', P3), { loose: true }); await x.redo(); await x.expect('one Redo', j(P1, 'al', 'pha', '<F1>', P3)); }),

    ...[['before', 'block.|', (s) => j(`${P1}${s}`, '<F1>', P3)], ['after', '|Last words', (s) => j(P1, '<F1>', `${s}${P3}`)]].flatMap(([side, at, want]) => [['Japanese', ['に', 'にほ', 'にほん'], '日本'], ['Arabic', ['م', 'مر', 'مرح'], 'مرحبا']].map(([lang, parts, word]) => c(INPUT, `${lang} right ${side} a figure`, j(P1, '<F1>', P3), async (x) => {
      await x.caret(at); await x.compose(parts, word); await x.expect('typed', want(word)); await x.undoTo(j(P1, '<F1>', P3)); await x.expect('Undo', j(P1, '<F1>', P3));
    }))),
    c(INPUT, 'Japanese while a figure is selected', j(P1, '<F1>', P3), async (x) => { await x.click(0); await x.compose(['に', 'にほ'], '日本'); await x.expect('the figure stays, the word is under it', j(P1, '<F1>', '日本', P3)); }),
    c(INPUT, 'Japanese over a selection that holds a figure', j(P1, '<F1>', P3), async (x) => { await x.caret('plan |one', '|words'); await x.compose(['に', 'にほ'], '日本'); await x.expect('typed over', 'First you plan 日本words here.'); await x.undoTo(j(P1, '<F1>', P3)); await x.expect('Undo', j(P1, '<F1>', P3)); }),

    // Here the draft that autosave sent is read after EVERY action.
    c('8 Autosave', 'Autosave after each action', j(P1, P2, P3), async (x) => {
      const a = P1.replace('small', 'smallA');
      await x.caret('small| block'); await x.type('A'); await x.expect('type', j(a, P2, P3));
      await x.insert('F1'); await x.expect('Insert', j(a, '<F1>', P2, P3)); await x.edit(0, 'F2'); await x.expect('Edit', j(a, '<F2>', P2, P3));
      await x.undo(); await x.expect('Undo', j(a, '<F1>', P2, P3)); await x.redo(); await x.expect('Redo', j(a, '<F2>', P2, P3));
      await x.click(0); await x.key('x', 'Meta'); await x.expect('Cut', j(a, P2, P3)); await x.caret('ten| minutes'); await x.key('v', 'Meta'); await x.expect('Paste', j(a, P2, '<F2>', P3));
      await x.remove(0); await x.expect('Remove', j(a, P2, P3)); await x.undo(); await x.expect('Undo Remove', j(a, P2, '<F2>', P3));
    }, { drafts: true })
  ];

  /* ── What the page shows, read in one go ── */

  const STATE = `
    await nap(a[0]);
    const e = ed(), md = MD.fromDom(e), map = MD.fromDomMap(e), all = figs();
    const s = getSelection(), r = s.rangeCount ? s.getRangeAt(0) : null;
    const say = (n, o) => { const at = E.topOf(e, n), i = at ? [...e.childNodes].indexOf(at) : -1; return (n === e ? 'ED' : e.contains(n) ? i + ':' + (n.nodeType === 3 ? '"' + n.nodeValue.slice(Math.max(0, o - 8), o) + '|' + n.nodeValue.slice(o, o + 8) + '"' : n.nodeName) : 'OUT:' + n.nodeName) + '@' + o; };
    return { md, map: map.md === md && all.every((f) => { const at = map.mdOffset(f.parentNode, [...f.parentNode.childNodes].indexOf(f)); return md.startsWith(f.getAttribute('data-fig'), at); }),
      blocks: [...e.childNodes].map((n) => n.nodeType === 3 ? '#text' + (n.nodeValue.trim() ? '"' + n.nodeValue + '"' : '') : E.isFigure(n) ? 'FIG' : n.nodeName + (n.textContent.trim() || n.querySelector('[data-fig]') ? '' : '(empty)')).join(' '),
      figs: all.length, drawn: all.filter((f) => f.shadowRoot && f.shadowRoot.querySelector('svg[part="picture"], [data-state="unreadable"]')).length, top: all.every((f) => f.parentNode === e),
      names: all.map((f) => (f.shadowRoot ? f.shadowRoot.querySelector('[part="caption"]').textContent : '').split(' · ')[0]), light: all.some((f) => f.childNodes.length),
      sel: r ? say(r.startContainer, r.startOffset) + (r.collapsed ? '' : ' → ' + say(r.endContainer, r.endOffset)) : 'none', picked: !!E.picked(e), net: window.__net || null };`;

  /** What must be true after every action, whatever the text is. */
  function unsound(s) {
    const bad = [], lines = (s.md.match(/^\{\{figure:[^}\n]*\}\}$/gm) || []).length;
    if (lines !== s.figs) bad.push(`${lines} figure lines but ${s.figs} figures`);
    if (/figure:/.test(s.md.replace(/^\{\{figure:[^}\n]*\}\}$/gm, ''))) bad.push('a figure line is not whole');
    if (!s.top) bad.push('a figure is inside another block');
    if (s.drawn !== s.figs) bad.push(`${s.drawn} of ${s.figs} drawn`);
    if (!s.map) bad.push('fromDomMap differs');
    if (s.light) bad.push('something is inside the figure element');
    if (!s.names.every((n, i) => new RegExp(`^Figure \\d+\\.${i + 1}$`).test(n))) bad.push(`the numbers are ${s.names.join(', ')}`);
    if (s.net && (s.net.unknown.length || s.net.csp.some((u) => /supabase/.test(u)))) bad.push('a call left the page');
    return bad;
  }

  /* ── The author ── */

  function player(b, env, one = {}) {
    const checks = [], notes = [], { sleep } = env;
    let last = null;
    const run = (body, ...args) => b.run(HELP + body, ...args);
    const state = () => run(STATE, env.pause);
    const tick = () => env.tick();
    const point = (i, where) => run(`const f = figs()[a[0]]; f.scrollIntoView({ block: 'center' }); await nap(40); const q = f.shadowRoot.querySelector('[part~="frame"]').getBoundingClientRect(); return a[1] === 'below' ? [q.left + 60, q.bottom + 30] : [q.left + q.width / 2, q.top + q.height / 2];`, i, where || '');
    const textPoint = (s) => run(`const [n, at] = find(a[0]), r = document.createRange(); r.setStart(n, at); r.setEnd(n, Math.min(n.length, at + 1)); const q = r.getBoundingClientRect(); return [q.left + 1, q.top + q.height / 2];`, s);
    const walk = async (kind, want) => {
      // The raw text, not the saved text: a press that takes back only a space at an end does not change the saved text.
      const raw = () => run('return ed().textContent;');
      let n = 0;
      while (n < 14 && (n === 0 || names((await state()).md) !== want)) { const was = await raw(); await env.hist(kind); n++; if (n > 3 && (await raw()) === was) break; }
      notes.push(`${kind} presses: ${n}`);
    };
    const x = {
      run, state, notes, checks, env, b,
      last: () => last,
      ok: (label, good, detail = '') => checks.push({ label, ok: !!good, bad: [typeof detail === 'string' ? detail : JSON.stringify(detail)] }),
      caret: async (from, to) => { await run('ed().focus(); put(find(a[0]), a[1] && find(a[1])); await nap(20);', from, to || null); await tick(); },
      caretInNumbers: async () => { await run(`ed().focus(); put([ed().querySelector('ol li').firstChild, 1]); await nap(20);`); await tick(); },
      noCaret: () => run('getSelection().removeAllRanges(); document.activeElement.blur(); await nap(20);'),
      type: async (t) => { await b.type(t); await tick(); },
      key: async (k, ...mods) => { await env.clip(k, mods, notes, () => b.key(k, ...mods)); await tick(); },
      pick: async (i) => { await run('ed().focus(); E.selectFigure(figs()[a[0]]); await nap(20);', i); await tick(); },
      insert: async (f, kind) => { await run(`const r = E.range(), e = ed(); return window.__figSteps.insert(a[0], E.spot(e, r && e.contains(r.commonAncestorContainer) ? r : null, a[1] === 'selection'));`, TOKEN[f], kind || 'cursor'); await tick(); },
      edit: async (i, f) => { await run('return window.__figSteps.edit(figs()[a[0]], a[1]);', i, TOKEN[f]); await tick(); },
      remove: async (i) => { await run('return window.__figSteps.remove(figs()[a[0]]);', i); await tick(); },
      rewrite: async (md) => { await run('return window.__figSteps.rewrite(a[0]);', expand(md)); await tick(); },
      undo: () => env.hist('undo'), redo: () => env.hist('redo'), menuUndo: () => env.menu('undo'), menuRedo: () => env.menu('redo'),
      undoTo: (want) => walk('undo', want), redoTo: (want) => walk('redo', want),
      click: async (i, n) => { await b.click(...(await point(i)), n); await sleep(30); await tick(); },
      clickBelow: async (i) => { await b.click(...(await point(i, 'below'))); await sleep(30); await tick(); },
      clickText: async (s, n) => { await b.click(...(await textPoint(s)), n); await sleep(30); await tick(); },
      button: async (act) => { await b.click(...(await run(`return mid(figs().map((f) => f.shadowRoot.querySelector('[data-act="' + a[0] + '"]')).find((q) => q.offsetWidth));`, act))); await sleep(30); await tick(); },
      dragText: async (s, t) => { const p = await textPoint(s), q = await textPoint(t); await b.drag(...p, ...q); await sleep(50); await tick(); },
      dragFig: async (i, t) => { const p = await point(i), q = await textPoint(t); await b.drag(...p, ...q); await sleep(70); await tick(); },
      drop: async (i, text, at) => {
        const p = i === null ? await textPoint(at) : await point(i);
        await run(`const el = a[0] === null ? document.elementFromPoint(a[1], a[2]) : figs()[a[0]], d = new DataTransfer(); d.setData('text/plain', a[3]); for (const t of ['dragover', 'drop']) el.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, composed: true, dataTransfer: d, clientX: a[1], clientY: a[2] }));`, i, ...p, text);
        await tick();
      },
      tool: async (cmd) => { await b.click(...(await run(`return mid(document.querySelector('[data-cmd="' + a[0] + '"]'));`, cmd))); await sleep(40); await tick(); },
      /** What another app gets. */
      plain: async (want) => { const got = await env.otherApp(run); checks.push({ label: 'the other app gets', ok: got === want, bad: [`${JSON.stringify(got)}, not ${JSON.stringify(want)}`] }); },
      fromApp: async (text) => { await run(`const t = document.createElement('textarea'); t.id = 'other'; t.value = a[0]; document.body.appendChild(t); t.focus(); t.select();`, text); await x.key('c', 'Meta'); await run(`document.querySelector('#other').remove(); ed().focus();`); },
      hostile: async () => {
        await x.caret('small| block');
        const r = await run(`
          const enc = (o) => btoa(unescape(encodeURIComponent(typeof o === 'string' ? o : JSON.stringify(o)))).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, ''), tok = (o) => '{{figure:a.' + enc(o) + '}}';
          const bad = [tok('not json'), tok({ v: 1, kind: 'drawing', type: 'steps', items: ['a', 'b'], caption: '', alt: '', extra: 1 }), tok({ v: 1, kind: 'script', type: 'steps', items: ['a', 'b'], caption: '', alt: '' }), tok({ v: 1, kind: 'drawing', type: '__proto__', items: [], caption: '', alt: '' }), '{{figure:a."><img src=x onerror=window.__hit=1>}}', '<div class="md-figure" data-fig="x"><img src=x onerror="window.__hit=1"></div>'];
          const out = [], T = 'application/x-nicheink-section', before = MD.fromDom(ed());
          for (const t of bad) {
            const d = new DataTransfer(); d.setData('text/plain', 'x'); d.setData(T, t);
            const has = [...d.types].includes(T);
            ed().dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: d })); await nap(30);
            out.push([has, figs().length, ed().querySelectorAll('img').length, MD.fromDom(ed()) !== before]);
            if (MD.fromDom(ed()) !== before) { document.execCommand('undo'); await nap(30); }
          }
          await nap(60); return { out, hit: !!window.__hit };`);
        checks.push({ label: 'six hostile texts: no figure, no picture, no script', ok: !r.hit && r.out.every((o) => o[1] === 0 && o[2] === 0), bad: [JSON.stringify(r)] });
        if (!r.out[0][0]) notes.push('this browser takes no type of our own in a made up event');
      },
      /** Another section, by its row in the manuscript list. */
      section: async (key, text) => {
        const id = await env.version(key, expand(text));
        await run(`const row = () => document.querySelector('[data-section="' + a[0] + '"]'); if (!row()) document.querySelectorAll('[data-toggle]').forEach((q) => { if (q.getAttribute('aria-expanded') !== 'true') q.click(); }); (await wait(row, 'the row')).click(); await wait(() => ed() && MD.fromDom(ed()) === a[1], 'the text'); await nap(60); ed().focus();`, id, expand(text));
        env.now = key;
        await tick();
      },
      /** The real Improve: the menu, an answer of the mock, Accept. The buttons are pressed by script. */
      improve: async (from, to, during) => {
        const sent = await run(`
          const e = ed(); e.focus();
          if (a[0] !== null) { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let hit = null; for (let n = w.nextNode(); n && !hit; n = w.nextNode()) if (n.nodeValue === a[0]) hit = n; if (!hit) throw new Error('no passage'); put([hit, 0], [hit, hit.length]); }
          const n = window.__imp.requests.length;
          await wait(() => { const o = document.querySelector('[data-imp-open]'); return o && !o.disabled; }, 'the Improve button is on');
          document.querySelector('[data-imp-open]').click();
          (await wait(() => document.querySelector('[data-imp-act]'), 'the Improve menu')).click();
          await wait(() => window.__imp.requests.length > n, 'the request'); return window.__imp.requests[n].body || window.__imp.requests[n];`, from);
        const id = env.suggestion(sent, to);
        await (await id, run(`window.__imp.reply(200, { stage: 'section_improve', suggestionId: a[0], action: a[2], text: a[1], words: { before: 6, after: 4 }, flagged: 0, notes: { markersLost: 0, newNames: [], structureChanged: null } });
          (await wait(() => { const q = document.querySelector('[data-imp-accept]'); return q && !q.disabled && q; }, 'Accept')).click();`, await id, to, sent.action));
        if (during) await during();
        await run(`await wait(() => !document.querySelector('[data-imp-accept]') && ed().getAttribute('contenteditable') === 'true', 'the end of Accept'); await nap(60); ed().focus();`);
        await tick();
      },
      /**
       * The card, ready for Insert, which is not pressed. byHand: false = "Create image" with an answer of the AI for the
       * selected text; true = "Insert figure" with the author's own words at the cursor; 'selected' = "Create image" and
       * "Start empty"; 'either' = the AI, or "Start empty" where Suggest is off (one sentence, or a figure in the selection).
       */
      card: (f, byHand) => run(`
        const q = (s) => document.querySelector(s), press = async (s) => { (await wait(() => { const e = q(s); return e && !e.disabled && e; }, s)).click(); };
        const figure = a[0], n = window.__fig.requests.length;
        if (a[1] === true) await press('[data-fig-open]'); else { await press('[data-imp-open]'); await press('[data-imp-image]'); }
        await press('[data-fig-kind="diagram"]'); await press('[data-fig-type="' + figure.type + '"]');
        const off = await wait(() => q('[data-fig-act]'), 'the buttons') && a[1] === 'either' && q('[data-fig-act="suggest"]').getAttribute('aria-disabled') === 'true';
        if (off || a[1] === true || a[1] === 'selected') {
          await press('[data-fig-act="empty"]'); await wait(() => q('#fig-caption'), 'the card');
          const set = (s, v) => { const e = q(s); e.focus(); e.value = v; e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' })); };
          for (let i = 0; i < figure.items.length; i++) { if (!q('#fig-items-' + i)) q('[data-fig-add]').click(); set('#fig-items-' + i, figure.items[i]); }
          while (q('#fig-items-' + figure.items.length)) q('[data-fig-remove="items.' + figure.items.length + '"], [data-fig-remove]').click();
          set('#fig-caption', figure.caption); set('#fig-alt', figure.alt);
        } else {
          await press('[data-fig-act="suggest"]'); await wait(() => window.__fig.requests.length > n, 'the call');
          window.__fig.reply(200, { stage: 'figure_suggest', fits: true, figure, numbers: [] });
        }
        await wait(() => q('[data-fig-picture] .fig-canvas svg'), 'the picture');
        await wait(() => { const e = q('[data-fig-insert]'); return e && e.getAttribute('aria-disabled') !== 'true'; }, 'Insert is on: ' + ((q('[data-fig-foot-say]') || {}).innerText || ''));`, FIGURES[f], byHand || false),
      insertButton: async (n) => { await b.click(...(await run(`const e = document.querySelector('[data-fig-insert]'); e.scrollIntoView({ block: 'nearest' }); return mid(e);`)), n); await sleep(40); await tick(); },
      compose: async (parts, word) => { await env.compose(parts, word); await sleep(40); },
      /** The real Edit (Part 6b2): the figure is selected, its Edit button is pressed, and the card shows it. byScript: no mouse. */
      openEdit: async (i, byScript) => {
        if (byScript) { await x.pick(i); await run(`figs()[a[0]].shadowRoot.querySelector('[data-act="edit"]').click();`, i); }
        else { await x.click(i); await x.button('edit'); }
        await x.editCard();
      },
      editCard: () => run(`await wait(() => { const t = document.querySelector('[data-fig-panel] #figTitle'); return t && /^Edit figure \\d+\\.\\d+$/.test(t.innerText); }, 'the Edit card', 2500);
        await wait(() => document.querySelector('[data-fig-picture] .fig-canvas svg'), 'the picture');`),
      /** The words of one field of the card, as if they were typed. at: "items-0", "caption", "alt". */
      field: (at, value) => run(`const e = document.querySelector('#fig-' + a[0]); if (!e) throw new Error('no field ' + a[0]);
        e.focus(); e.value = a[1]; e.setSelectionRange(a[1].length, a[1].length); e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));`, at, value),
      /** The card's type row: the first other type that takes these labels. It gives its name, or "" when there is none. */
      otherType: () => run(`const b = [...document.querySelectorAll('[data-fig-to]')].find((q) => q.getAttribute('aria-checked') !== 'true' && q.getAttribute('aria-disabled') !== 'true'); if (!b) return ''; b.click(); return b.dataset.figTo;`),
      /** What a figure in the text holds: { origin, v, kind, type, items, caption, alt }. */
      figure: (i) => run(`const t = figs()[a[0]].getAttribute('data-fig'); return { origin: F.find(t)[0].origin, ...F.decode(t) };`, i),
      expect: async (label, want, o = {}) => {
        const s = await state(), got = names(s.md), bad = unsound(s);
        if (o.oneOf ? !o.oneOf.includes(got) : want !== null && got !== want) bad.unshift(`text: ${short(s.md)}`);
        for (const h of o.holds || []) if (!got.includes(h)) bad.push(`missing: ${h.replace(/\n/g, '⏎')}`);
        if (o.figures !== undefined && s.figs !== o.figures) bad.push(`${s.figs} figures, not ${o.figures}`);
        const empties = (s.blocks.match(/\(empty\)/g) || []).length;
        if (o.empties !== undefined && ![].concat(o.empties).includes(empties)) notes.push(`${label}: ${empties} empty lines`);
        if (/#text"/.test(s.blocks) && !o.loose) bad.push('loose text');
        if (o.picked && !s.picked) bad.push(`not selected (${s.sel})`);
        if (o.range && !/→/.test(s.sel)) bad.push(`no selection (${s.sel})`);
        if (one.drafts) { const d = await env.autosaved(s.md); if (d !== s.md) bad.push(`autosave sent: ${d === null ? 'nothing' : short(d)}`); }
        checks.push({ label, ok: !bad.length, bad, sel: s.sel, blocks: s.blocks });
        last = s.md;
        return s;
      }
    };
    return x;
  }

  async function runCase(b, env, one) {
    const x = player(b, env, one);
    let err = null;
    try {
      await env.open({ s43: expand(one.seed), s51: 'Other.' }, 's43');
      await env.tick();
      await one.run(x);
      // The end of every case: what is saved is what the editor shows.
      const now = (await x.state()).md, saved = await env.saved();
      if (saved !== now) x.checks.push({ label: 'what is saved', ok: false, bad: [short(saved)] });
    } catch (e) { err = String(e.message).split('\n')[0].slice(0, 300); }
    const fails = x.checks.filter((k) => !k.ok);
    const r = /NOTRUN/.test(err || '') ? 'not run' : err || fails.length ? (x.checks.some((k) => k.ok) ? 'PARTLY' : 'FAIL') : 'PASS';
    return { id: one.id, group: one.group, r, err, fails, notes: x.notes, checks: x.checks.length };
  }
  const line = (q) => `${q.r === 'PASS' ? 'PASS' : q.r === 'not run' ? 'SKIP' : 'FAIL'} ${q.id} (${q.checks} checks)${q.err ? ` · ${q.err}` : ''}${q.fails.map((f) => ` · ${f.label}: ${f.bad.join(' | ')}${f.sel ? ` [${f.blocks}] ${f.sel}` : ''}`).join('')}`;

  /* ── Random actions, then Undo all the way back and Redo all the way ── */

  const SEED = j(P1, UL, '<F1>', 'Then you study for **ten** minutes.', H, PILL, '<F2>', P3);
  const ACTIONS = ['type', 'type', 'enter', 'back', 'del', 'insert', 'insert', 'edit', 'remove', 'over', 'overdel', 'pick-back', 'bold', 'h2', 'list', 'undo', 'redo', 'card', 'two', 'lock'];
  // These change no word of the author.
  const KEEPS = ['enter', 'insert', 'edit', 'remove', 'pick-back', 'bold', 'card', 'lock', 'real-edit'];
  // Two old bugs of Chromium's own Heading and List, the same with no figure: Heading over some blocks with a Verify mark
  // joins them, puts another heading and the mark after them, and List drops a mark that is alone in its paragraph. So
  // for these two: no letter of the author is lost, in any order, and no mark but that one.
  const MOVES = ['h2', 'list'], MARK = '[Verify: no source]';
  const letters = (md) => md.replace(LINE, '').replace(/[^\p{L}%]/gu, '');
  const words = (md) => [...letters(md.split(MARK).join(''))].sort().join(''), marks = (md) => md.split(MARK).length;
  const alone = (md) => md.split('\n').filter((l) => l.trim() === MARK).length;
  // A caret or a selection at any place of the text, sometimes over blocks. Never in a pill.
  const ANYWHERE = `const l = [], w = document.createTreeWalker(ed(), NodeFilter.SHOW_TEXT); ed().focus(); for (let n = w.nextNode(); n; n = w.nextNode()) if (!n.parentElement.closest('[data-flag]')) l.push(n);
    if (!l.length) return; const at = (r) => { const n = l[Math.floor(r * l.length)]; return [n, Math.floor(r * 7919 % 1 * (n.length + 1))]; };
    const r = document.createRange(), p = at(a[0]); r.setStart(...p); r.collapse(true); if (a[2]) { const q = at(a[1]); if (r.comparePoint(...q) >= 0) r.setEnd(...q); else { r.setStart(...q); r.setEnd(...p); } } E.select(r); await nap(10);`;
  // One whole paragraph that is long enough for Improve and for a figure, with no Verify mark. The selection ends one
  // letter before the end: with the last letter in it, Improve used to take the next line too when that is a heading
  // or a list. That bug is fixed (t-improve-end.js); the selection stays as it was, so that a seed gives the same round.
  const PARAGRAPH = `const l = [...ed().children].filter((p) => p.nodeName === 'P' && p.textContent.trim().split(/\\s+/).length >= 4 && p.textContent.trim().length >= 24 && !p.querySelector('[data-flag]') && MD.fromDom(ed()).split(p.textContent.trim()).length === 2);
    if (!l.length) return ''; const p = l[Math.floor(a[0] * l.length)], w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), t = []; while (w.nextNode()) t.push(w.currentNode); ed().focus(); put([t[0], 0], [t[t.length - 1], Math.max(0, t[t.length - 1].length - 1)]); await nap(20); return p.textContent;`;

  /** card false: without Edit from the real card (Part 6b2), so that a round of Part 6b1 stays the same round. */
  async function random(b, env, { rounds, steps, seed = 1, from = 0, look = false, card = true }) {
    const acts = card ? [...ACTIONS, 'real-edit', 'real-edit'] : ACTIONS;
    // wrongText counts the rounds that stopped too (an error, no answer): a round that did not end proves nothing.
    const none = () => ({ rounds: 0, actions: 0, kinds: {}, wrongText: 0, stopped: 0, undo: 0, redo: 0, saved: 0, presses: { undo: 0, redo: 0 } });
    const all = none(), first = [], again = [];
    const x = player(b, env);
    const inFront = async () => { if (env.front && !(await env.front())) await env.toFront(); };
    const add = (to, one) => { for (const [n, v] of Object.entries(one)) if (typeof v === 'object') add(to[n], v); else to[n] = (to[n] || 0) + v; };
    for (let k = from, go = 1; k < from + rounds; k++) {
      const t = none(), notes = [], lost = env.lost || 0;
      await round(k, t, notes);
      // Another app took the front from real Safari, so keys did not arrive. That round is played again, and it is said.
      if (notes.length && (env.lost || 0) > lost && go < 4) { again.push(`round ${k} was played again (try ${go}): Safari lost the front · ${notes[0].slice(0, 160)}`); go++; k--; continue; }
      go = 1;
      add(all, t);
      first.push(...notes);
    }
    return { ...all, first, again };

    async function round(k, t, notes) {
      let s = seed * 1000 + k;
      const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
      for (let i = 0; i < 5; i++) rnd();
      const trail = [];
      let now = expand(SEED), bad = null;
      const note = (what) => notes.push(`round ${k} ${what} | ${trail.join(' ')}`);
      t.rounds++;
      try {
        await inFront();
        await env.open({ s43: now }, 's43');
        await env.tick();
        for (let i = 0; i < steps && !bad; i++) {
          const act = acts[Math.floor(rnd() * acts.length)], p = rnd(), q = rnd(), count = (now.match(LINE) || []).length, f = ['F1', 'F2', 'F3'][Math.floor(q * 3)];
          await inFront();
          if (/^(type|enter|back|del|insert)$/.test(act)) await x.run(ANYWHERE, p, q, false);
          if (/^(over|overdel|bold|h2|list)$/.test(act)) await x.run(ANYWHERE, p, q, true);
          if (act === 'type' || act === 'over') await b.type('xyz'[Math.floor(q * 3)]);
          else if (act === 'enter') await b.key('Enter');
          else if (act === 'back' || act === 'overdel') await b.key('Backspace');
          else if (act === 'del') await b.key('Delete');
          else if (act === 'insert') { if (count < 5) await x.insert(f); }
          else if (act === 'edit') { if (count) await x.edit(Math.floor(p * count), f); }
          else if (act === 'remove') { if (count) await x.remove(Math.floor(p * count)); }
          else if (act === 'pick-back') { if (count) { await x.pick(Math.floor(p * count)); await b.key('Backspace'); } }
          else if (/^(bold|h2|list)$/.test(act)) await x.run('document.querySelector(`[data-cmd="${a[0]}"]`).click();', act);
          else if (act === 'card') {   // the real card: with an answer of the AI for a paragraph, or by hand at the cursor
            if (count < 5) {
              const hand = i % 2 === 0 || !(await x.run(`${ANYWHERE} return /\\S+\\s+\\S+\\s+\\S+/.test(getSelection().toString());`, p, q, true));
              if (hand) await x.run(ANYWHERE, p, q, false);
              await x.card(f, hand ? true : 'either');
              await x.run(`document.querySelector('[data-fig-insert]').click(); await nap(30); const p = document.querySelector('[data-fig-panel]'); if (p) throw new Error('Insert was refused: ' + p.innerText.slice(-200));`);
            }
          } else if (act === 'real-edit') {   // the real Edit card: a label, the caption, the alt text or the type, then Save
            if (count) {
              const at = Math.floor(p * count), was = await x.figure(at), what = ['items-0', 'caption', 'alt', 'type'][Math.floor(q * 4)], to = `Changed in step ${i + 1}`;
              await x.openEdit(at, true);
              const type = what === 'type' ? await x.otherType() : '';
              if (what !== 'type') await x.field(what, to);
              await x.run(`document.querySelector('[data-fig-insert]').click(); await nap(30); const p = document.querySelector('[data-fig-panel]'); if (p) throw new Error('Save was refused: ' + p.innerText.slice(-200));`);
              const now2 = await x.figure(at), want = { ...was, ...(what === 'type' ? { type } : what === 'items-0' ? { items: [to, ...was.items.slice(1)] } : { [what]: to }) };
              if (JSON.stringify(now2) !== JSON.stringify(want)) bad = `real-edit: ${what} is ${JSON.stringify(now2)}`;
            }
          } else if (act === 'two') {
            const words = await x.run(PARAGRAPH, q);
            if (words) {
              const to = `You plan part ${i + 1} of the work now.\n\nThen you stop for a while and rest.`;
              await x.improve(null, to);
              const got = (await x.state()).md;
              if (!got.includes(to)) bad = 'two: the answer is not in the text';
            }
          } else if (act === 'lock') {   // read only for a moment: Undo and Redo must do nothing
            await x.run(`ed().setAttribute('contenteditable', 'false');`);
            for (const kind of p < 0.5 ? ['undo', 'redo', 'undo'] : ['redo', 'undo']) await env.hist(kind);
            await x.run(`ed().setAttribute('contenteditable', 'true'); ed().focus();`);
          } else await env.hist(act);
          await env.tick();
          const was = now, st = await x.state(), wrong = unsound(st);
          now = st.md;
          trail.push(act);
          t.actions++;
          t.kinds[act] = (t.kinds[act] || 0) + 1;
          if (look) console.log(act.padEnd(9), short(now), `[${st.blocks}]`, st.sel);
          if (KEEPS.includes(act) && letters(was) !== letters(now)) wrong.push('a word of the author changed');
          if (MOVES.includes(act) && words(was) !== words(now)) wrong.push('a letter of the author was lost');
          if (MOVES.includes(act) && marks(now) < marks(was) - (act === 'list' ? alone(was) : 0)) wrong.push('a Verify mark was lost');
          if (act === 'lock' && was !== now) wrong.push('the text changed while it was read only');
          if (wrong.length) bad = `${act}: ${wrong.join(', ')} [${st.blocks}] before: ${short(was)} → ${short(now)}`;
        }
        if (bad) { t.wrongText++; note(bad); return; }
        const saved = await env.saved();
        if (saved !== now) { t.saved++; note(`what is saved is not the text: ${short(saved)} ≠ ${short(now)}`); }
        const walk = async (kind) => {
          let same = 0, n = 0, was = null;
          while (same < 4 && n < 120) {
            await env.hist(kind);
            n++;
            const st = await x.state(), wrong = unsound(st);
            if (look) console.log(' ', kind, n, short(st.md), `[${st.blocks}]`);
            if (wrong.length && !bad) bad = `${kind} ${n}: ${wrong.join(', ')} [${st.blocks}]`;
            same = st.md === was ? same + 1 : 0;
            was = st.md;
          }
          t.presses[kind] += n;
          return was;
        };
        const last = await walk('redo'), zero = await walk('undo'), again = await walk('redo');
        if (bad) { t.wrongText++; note(bad); }
        if (zero !== expand(SEED)) { t.undo++; note(`Undo all: ${short(zero)}`); }
        if (again !== last) { t.redo++; note(`Redo all: ${short(again)} ≠ ${short(last)}`); }
      } catch (e) { t.wrongText++; t.stopped++; note(`stopped: ${String(e.message).split('\n')[0]}`); }
    }
  }

  /* ── Chromium in tests/browser: the store of the mock is on this side ── */

  async function suite(page) {
    const st = globalThis.__store, cdp = await page.context().newCDPSession(page);
    const code = { z: 'KeyZ', a: 'KeyA', c: 'KeyC', x: 'KeyX', v: 'KeyV' };
    await page.addInitScript({ content: SPY });
    await page.setViewportSize({ width: 1600, height: 960 });   // wide, so the whole toolbar is one line (until Part 6b2 it lost a line at 1440 px, see t-fig-toolbar.js)
    const b = {
      run: (body, ...args) => page.evaluate(`(async (...a) => { ${body} })(...${JSON.stringify(args)})`),
      key: (k, ...mods) => page.keyboard.press([...mods, mods.length && code[k] ? code[k] : k].join('+')),
      type: (text) => page.keyboard.type(text),
      click: (px, py, n = 1) => page.mouse.click(px, py, { clickCount: n }),
      drag: async (x1, y1, x2, y2) => { await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 8 }); await page.mouse.up(); }
    };
    let n = 0;
    const idOf = (key) => st[key] || key;
    const flush = () => page.evaluate(() => (window.kdpBookSteps ? window.kdpBookSteps[6].flush() : null)).catch(() => {});
    const env = {
      now: 's43', pause: 10,
      sleep: (ms) => page.waitForTimeout(ms),
      open: async (seed, key) => {
        await flush();   // the page is left without a question
        for (const [k, md] of Object.entries(seed)) { delete st.drafts[st[k]]; st.addVersion(st[k], md, 'manual'); }
        env.now = key;
        await page.goto(`http://127.0.0.1:5500/app/book.html?id=e1e1e1e1-0000-4000-8000-000000000001&step=6&section=${st[key]}`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction((md) => { const e = document.querySelector('[data-editor]'); return e && window.__figSteps && window.kdpMarkdown.fromDom(e) === md; }, seed[key], { timeout: 10000 });
        await page.waitForTimeout(60);
        await page.focus('[data-editor]');
      },
      tick: () => page.waitForTimeout(5),
      hist: async (kind) => { await b.key('z', 'Meta', ...(kind === 'redo' ? ['Shift'] : [])); await page.waitForTimeout(15); },
      /** What the Edit menu sends: the editing command without a key. */
      menu: async (kind) => { await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Unidentified', code: '', windowsVirtualKeyCode: 0, commands: [kind] }); await page.waitForTimeout(40); },
      /** key: a name of the mock's store (s43), or the id of a section. */
      version: async (key, md) => { await flush(); delete st.drafts[idOf(key)]; st.addVersion(idOf(key), md, 'manual'); return idOf(key); },
      saved: async () => { await flush(); const id = idOf(env.now), d = st.drafts[id]; if (d) return d.content; const s = st.sectionOf(id).s, v = st.versions.find((q) => q.id === s.current_version_id); return v ? v.content : ''; },
      versions: async () => st.versions.filter((v) => v.section_id === idOf(env.now)).length,
      /** The draft that autosave sent by itself. */
      autosaved: async (md) => { const d = () => { const q = st.drafts[idOf(env.now)]; return q ? q.content : null; }; for (let i = 0; i < 40 && d() !== md; i++) await page.waitForTimeout(50); return d(); },
      suggestion: (sent, output) => { const id = `5a000000-0000-4000-8000-${String(++n).padStart(12, '0')}`; st.suggestions[id] = { id, section_id: sent.sectionId, action: sent.action, selection: sent.selection, output, base_version_id: sent.baseVersionId, used_at: null, created_at: new Date().toISOString() }; return id; },
      mode: async (o) => { Object.assign(globalThis.__modes, o); },
      clip: (k, mods, notes, press) => press(),
      /** Chromium's clipboard stays inside the test browser, so a plain field of the page reads it. */
      otherApp: async (run) => { await run(`const t = document.createElement('textarea'); t.id = 'other'; document.body.appendChild(t); t.focus();`); await b.key('v', 'Meta'); return run(`const t = document.querySelector('#other'), v = t.value; t.remove(); ed().focus(); return v;`); },
      compose: async (parts, word) => {
        for (const s of parts) { await cdp.send('Input.imeSetComposition', { text: s, selectionStart: s.length, selectionEnd: s.length }); await page.waitForTimeout(30); }
        await cdp.send('Input.insertText', { text: word });
      }
    };
    return {
      b, env, x: () => player(b, env),
      /** list: other cases than the trial's (figMore() of fixture-fig-more.js). */
      cases: async (which, log, list = CASES) => { for (const one of list.filter(which)) log.push(line(await runCase(b, env, one))); },
      random: (o) => random(b, env, o)
    };
  }

  return { ...TOKEN, token, T1: TOKEN.F1, T2: TOKEN.F2, T3: TOKEN.F3, FIGURES, SPY, HELP, CASES, SEED, P1, P2, P3, H, UL, OL, PILL, join: j, expand, names, short, unsound, player, runCase, line, random, suite };
})();

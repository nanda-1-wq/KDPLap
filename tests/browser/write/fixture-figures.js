// v4 Create image, Part 5a: what t-fig-panel.js, t-fig-suggest.js and t-shots-v4-p5a.js share.
// Every answer of the AI is made up here; no real call is made.
const FIG_TEXT = '## Shoulder rolls, both ways\n\nFirst you sit tall near the front of your chair. Then you lift your shoulders toward your ears. Last you roll them back and down.\n\nTurn it around for the second round. Rest when you need to.\n\n- Sit near the front of your chair\n- Keep both feet flat on the floor';
const FIG_STEPS = { v: 1, kind: 'drawing', type: 'steps', items: ['Sit tall', 'Lift your shoulders', 'Roll them back and down'], caption: 'Shoulder rolls in three steps', alt: 'Three steps in a row: sit tall, lift your shoulders, roll them back and down.' };
// Part 5b: one figure of each type, as the AI could answer.
const FIG_OF = (type, items, caption, alt) => ({ v: 1, kind: 'drawing', type, items, caption, alt });
const FIG_TYPES = {
  steps: FIG_STEPS,
  cycle: FIG_OF('cycle', ['Breathe in', 'Lift', 'Breathe out', 'Lower'], 'One round of a shoulder roll', 'A cycle of four stages: breathe in, lift, breathe out, lower.'),
  comparison: FIG_OF('comparison', [['Move', 'On a chair', 'On the floor'], ['Shoulder rolls', 'Easy to start', 'Hard to sit up'], ['Rest', 'Lean back', 'Lie down']], 'Chair and floor', 'A comparison of two moves on a chair and on the floor.'),
  timeline: FIG_OF('timeline', [{ when: 'Minute 1', label: 'Sit tall' }, { when: 'Minute 2', label: 'Roll back' }, { when: 'Minute 3', label: 'Roll forward' }], 'Three minutes', 'A timeline of three minutes: sit tall, roll back, roll forward.'),
  tree: FIG_OF('tree', [{ label: 'Pick two moves', children: [] }, { label: 'Upper body', children: ['Shoulder rolls', 'Neck turns'] }, { label: 'Lower body', children: ['Knee lifts'] }], 'Where to start', 'A tree with two groups of moves.'),
  matrix: FIG_OF('matrix', ['Easy, short', 'Easy, long', 'Hard, short', 'Hard, long'], 'Pick a move', 'A matrix of moves by effort and time.'),
  pyramid: FIG_OF('pyramid', ['Lift', 'Breathe', 'Sit tall'], 'What comes first', 'A pyramid with three levels: lift, breathe, sit tall.'),
  venn: FIG_OF('venn', ['Breath', 'Movement'], 'Yoga is both', 'Two circles that overlap: breath and movement.'),
  bars: FIG_OF('bars', { unit: 'min', bars: [{ label: 'Week 1', value: 5 }, { label: 'Week 2', value: 10 }, { label: 'Week 3', value: 15 }] }, 'Minutes a day', 'A bar chart of minutes a day for three weeks.'),
  numbers: FIG_OF('numbers', [{ value: '3', label: 'Steps in one roll' }, { value: '15 min', label: 'A full routine' }], 'The routine in numbers', 'Key numbers of the routine.'),
  icons: FIG_OF('icons', [{ icon: 'bed', label: 'A good night' }, { icon: 'clock', label: 'A quiet moment' }, { icon: '', label: 'Loose clothes' }], 'What you need', 'An icon list of three things you need.')
};
const FIG_NUM_TEXT = '## Shoulder rolls, both ways\n\nA study asked 400 people about shoulder rolls. Most of them felt better after 10 minutes a day. They did it for 6 weeks.';
const FIG_NUMBERS = FIG_OF('numbers', [{ value: '400', label: 'People asked' }, { value: '80%', label: 'Felt better' }, { value: '6 weeks', label: 'How long' }], 'Shoulder rolls in numbers', 'Key numbers: 400 people, 80% felt better, 6 weeks.');
const figHelpers = (page) => {
  const g = (fn, arg) => page.evaluate(fn, arg);
  const h = {
    g,
    has: (sel) => page.$(sel).then((e) => !!e),
    shown: (sel) => g((s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }, sel),
    txt: (sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => null),
    until: (fn, arg, ms = 5000) => page.waitForFunction(fn, arg, { timeout: ms }),
    open: async (id, section, query = 'section') => {
      await g(() => (window.kdpBookSteps ? kdpBookSteps[6].flush() : null)).catch(() => {});   // typed text is saved, so the page is left without a question
      await page.goto(`http://127.0.0.1:5500/app/book.html?id=${id}&step=6&${query}=${section}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.wr-editor', { timeout: 10000 });
      await page.waitForTimeout(400);
    },
    /** The section 4.2 with this text saved, and no draft over it. */
    text: async (md) => {
      const st = globalThis.__store;
      await g(() => (window.kdpBookSteps ? kdpBookSteps[6].flush() : null)).catch(() => {});
      delete st.drafts[st.s42];
      st.addVersion(st.s42, md, 'manual');
      await h.open(W1, st.s42);
    },
    /** Selects from the text `a` to the end of the text `b` in the editor. */
    select: async (a, b = a) => {
      await g(([x, y]) => {
        const ed = document.querySelector('[data-editor]');
        const find = (s) => {
          const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
          for (let t = w.nextNode(); t; t = w.nextNode()) { const i = t.nodeValue.indexOf(s); if (i >= 0) return [t, i]; }
          throw new Error(`not in the editor: ${s}`);
        };
        const [ta, ia] = find(x), [tb, ib] = find(y);
        ed.focus();
        const r = document.createRange();
        r.setStart(ta, ia);
        r.setEnd(tb, ib + y.length);
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
      }, [a, b]);
      await page.waitForTimeout(80);
    },
    /** The Improve menu for the passage, opened at the toolbar's button. */
    menu: async (a, b) => {
      await h.select(a, b);
      await page.click('[data-imp-open]');
      await page.waitForSelector('[data-imp-menu]', { timeout: 3000 });
    },
    /** The panel with 5 rows, then a family, then a type. */
    panel: async (a, b, family, type) => {
      await h.menu(a, b);
      await page.click('[data-imp-image]');
      await page.waitForSelector('[data-fig-panel]', { timeout: 3000 });
      if (family) await page.click(`[data-fig-kind="${family}"]`);
      if (type) await page.click(`[data-fig-type="${type}"]`);
    },
    state: () => g(() => { const p = document.querySelector('[data-fig-panel]'); return p ? p.dataset.state : ''; }),
    waitState: (s) => h.until((x) => ((document.querySelector('[data-fig-panel]') || { dataset: {} }).dataset.state || '') === x, s),
    act: (a) => page.click(`[data-fig-act="${a}"]`),
    sent: () => g(() => window.__fig.requests),
    waitSent: (n) => h.until((x) => window.__fig.requests.length === x, n),
    reply: (status, body) => g(([s, b]) => window.__fig.reply(s, b), [status, body]),
    fits: (figure, numbers = []) => h.reply(200, { stage: 'figure_suggest', fits: true, figure, numbers }),
    /** One suggestion from the open type panel, up to the call. */
    ask: async () => { const n = (await h.sent()).length; await h.act('suggest'); await h.waitSent(n + 1); },
    /** Part 5b. The card with an answer of the AI for the passage a … b. */
    card: async (figure, numbers = [], a = 'First you sit', b = 'roll them back and down.') => {
      await h.panel(a, b, figure.type === 'bars' || figure.type === 'numbers' || figure.type === 'icons' ? 'infographic' : 'diagram', figure.type);
      await h.ask();
      await h.fits(figure, numbers);
      await h.waitState('card');
      await h.drawn();
    },
    drawn: () => page.waitForSelector('[data-fig-picture] .fig-canvas svg', { timeout: 5000 }),
    /** The selector of a field: path as in the figure, ["items", 1]. */
    at: (...path) => `#fig-${path.join('-')}`,
    /** The picture and the numbers follow 250 ms after the last key. */
    settle: () => page.waitForTimeout(420),
    /** Every field of the card, by the words of its label. */
    values: () => g(() => Object.fromEntries([...document.querySelectorAll('[data-fig-panel] [data-fig-field]')].map((e) => [document.querySelector(`label[for="${e.id}"]`).textContent, e.value]))),
    /** The words in the picture, line breaks as spaces. */
    words: () => g(() => [...document.querySelectorAll('.fig-canvas svg:not(.fig-over) text')].map((t) => t.textContent).join(' ')),
    /** Off (aria-disabled), and the words of what it points at. */
    off: (sel) => g((s) => { const b = document.querySelector(s); return b.getAttribute('aria-disabled') !== 'true' ? '' : (b.getAttribute('aria-describedby') || '').split(' ').map((id) => (document.getElementById(id) || { textContent: '?' }).textContent.trim()).join(' '); }, sel),
    /** The page's question, or "" when none is open. */
    question: () => g(() => { const d = document.querySelector('dialog[open]'); return d ? d.innerText.replace(/\s+/g, ' ').trim() : ''; }),
    answer: async (word) => { await page.locator('dialog[open] button', { hasText: word }).first().click(); await page.waitForTimeout(80); },
    note: () => h.txt('[data-fig-note]'),
    buttons: () => page.$$eval('[data-fig-panel] [data-fig-act], [data-fig-panel] [data-fig-cancel]', (bs) => bs.map((b) => b.innerText.trim()).join('|')),
    /** What has the focus: a short name. */
    focus: () => g(() => {
      const a = document.activeElement;
      return !a || a === document.body ? 'body' : a.matches('[data-editor]') ? 'editor' : a.dataset.figKind || a.dataset.figType || a.dataset.figAct
        || (a.id === 'figTitle' ? 'title' : a.hasAttribute('data-imp-image') ? 'create-image' : a.hasAttribute('data-fig-open') ? 'insert-figure' : a.hasAttribute('data-fig-back') ? 'back' : a.hasAttribute('data-fig-cancel') ? 'card-cancel' : a.dataset.impAct || a.className || a.tagName);
    }),
    /** The panel inside the editor card and the window; how it stands to the menu. */
    box: () => g(() => {
      const r = (s) => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
      const p = r('[data-fig-panel]'), c = r('.wr-card'), m = r('[data-imp-menu]');
      const el = document.querySelector('[data-fig-panel]');
      const inside = (x) => p.l >= x.l - 1 && p.t >= x.t - 1 && p.r <= x.r + 1 && p.b <= x.b + 1;
      return { card: inside(c), win: inside({ l: 0, t: 0, r: innerWidth, b: innerHeight }), menu: !!m, over: !!m && p.l < m.r && m.l < p.r && p.t < m.b && m.t < p.b,
        scrolls: el.scrollHeight > el.clientHeight + 1, side: el.scrollWidth > el.clientWidth + 1, page: document.documentElement.scrollWidth > innerWidth, w: Math.round(p.r - p.l), h: Math.round(p.b - p.t) };
    }),
    say: () => g(() => [...document.querySelectorAll('[aria-live], [role="status"]')].map((e) => e.textContent.trim()).filter(Boolean).join(' | '))
  };
  return h;
};

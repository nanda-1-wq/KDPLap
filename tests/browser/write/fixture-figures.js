// v4 Create image, Part 5a: what t-fig-panel.js, t-fig-suggest.js and t-shots-v4-p5a.js share.
// Every answer of the AI is made up here; no real call is made.
const FIG_TEXT = '## Shoulder rolls, both ways\n\nFirst you sit tall near the front of your chair. Then you lift your shoulders toward your ears. Last you roll them back and down.\n\nTurn it around for the second round. Rest when you need to.\n\n- Sit near the front of your chair\n- Keep both feet flat on the floor';
const FIG_STEPS = { v: 1, kind: 'drawing', type: 'steps', items: ['Sit tall', 'Lift your shoulders', 'Roll them back and down'], caption: 'Shoulder rolls in three steps', alt: 'Three steps in a row: sit tall, lift your shoulders, roll them back and down.' };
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

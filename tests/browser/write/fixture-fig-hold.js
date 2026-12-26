// v4 Create image, Part 9b: what t-fig-hold.js, t-fig-hold-author.js and t-fig-hold-end.js share. A figure was just
// opened in 06 ("Open in 06"), and the figures are drawn again when the book's font arrives, as late as the test wants.
//   H = holdHelpers(page)
//   H.session(md, i)   the figure i of the section 4.2, from 07 with its bar · H.solo(md, i)   from 08, without it
//   H.picked(i)        waits until it is selected and the editor has the focus
//   H.redraw({ grow, jump })   the font is there: every figure is drawn again, `grow` px taller.
//        jump 'safari'  what Safari 27 did in Part 9b: about 180 ms later the text stands at its end, unless its scroll
//                       anchoring is off · jump 'now'  the text stands at its end at once, whatever the page says
//   H.grow(px)         every figure gets taller by itself, with no new drawing
//   H.see()            { seen, away, tall, top, scroll, main, page, anchor: 'text column page', first, focus, on, range, said }
//   H.live()           what listens and watches because a figure was opened
const holdHelpers = (page) => {
  const st = globalThis.__store, h = figHelpers(page), { g } = h;
  const words = 'Sit near the front of your chair. Breathe in and lift your shoulders. Breathe out and let them drop. '.repeat(6).trim();
  const H = {
    h, words,
    /** A text with these figures, far apart. */
    text: async (figures) => {
      const tokens = [];
      for (const f of figures) tokens.push(await g((x) => kdpFigures.encode(x, 'a'), f));
      return tokens.map((t, i) => `Part ${i + 1}. ${words}\n\n${t}`).join('\n\n') + `\n\nPart ${tokens.length + 1}. ${words}\n\n${words}`;
    },
    /** 05 is open in a new page, and nothing of 06 is drawn yet: the font of the figures waits for H.redraw(). */
    before: async (md, draft) => {
      await g(() => (window.kdpBookSteps ? kdpBookSteps[6].flush() : null)).catch(() => {});
      delete st.drafts[st.s42];
      st.addVersion(st.s42, md, 'manual');
      if (draft) st.drafts[st.s42] = draft;
      await page.goto(`http://127.0.0.1:5500/app/book.html?id=${W1}&step=5`, { waitUntil: 'domcontentloaded' });
      await h.until(() => window.kdpBookSteps && document.querySelector('[data-step="5"][aria-current]') && document.querySelector('[data-step="6"]'), null, 10000);
      await page.waitForTimeout(250);
      await g(() => {
        const card = kdpFigureCard, load = card.loadFonts, picture = card.picture;
        window.__grow = 0;
        card.loadFonts = (limit) => (limit ? load(limit) : new Promise((r) => { window.__fontIsIn = r; }));
        window.__taller = (svg, px) => svg.style.setProperty('margin-bottom', `${px}px`, 'important');   // ::part() of css/figures.css wins without it
        card.picture = (...a) => { const r = picture(...a); if (window.__grow) window.__taller(r.svg, window.__grow); r.svg.dataset.drawn = window.__round || 0; return r; };
        const kinds = ['keydown', 'pointerdown', 'wheel', 'touchmove', 'touchstart', 'mousedown', 'scroll'], on = [];
        const add = document.addEventListener, off = document.removeEventListener;
        document.addEventListener = function (k, f, o) { if (kinds.includes(k)) on.push([k, f]); return add.call(this, k, f, o); };
        document.removeEventListener = function (k, f, o) { const i = on.findIndex((x) => x[0] === k && x[1] === f); if (i >= 0) on.splice(i, 1); return off.call(this, k, f, o); };
        let eyes = 0;
        const Eye = window.ResizeObserver;
        window.ResizeObserver = class extends Eye {
          constructor(f) { super(f); eyes++; }
          disconnect() { if (!this.gone) { this.gone = true; eyes--; } super.disconnect(); }
        };
        window.__live = () => ({ listeners: on.filter((x) => x[1].name === 'act').map((x) => x[0]), eyes });   // act: the one of js/write-qc.js
      });
    },
    item: (md, i) => g(([text, id, n]) => {
      const all = kdpFigures.find(text), f = all[n];
      return { sectionId: id, message: `Row ${n + 1}.`, quote: '', figure: { hash: kdpSectionCheckKey.hash(f.token) }, spot: { start: f.start, end: f.end, versionId: null } };
    }, [md, st.s42, i]),
    /** What listens before a figure is opened is not the hold's. */
    go: async (list, index, bar) => {
      await g(([items, n, withBar]) => {
        const w = window.kdpBookSteps[6];
        window.__said = [];
        window.__was = window.__live();
        if (withBar) w.qcSession(window.__qc = { group: 7, name: 'KDP rules', items: items.map((x, i) => ({ i, ...x })), index: n, runId: null, scroll: 0, back: false });
        new MutationObserver((l) => {
          const live = document.querySelector('[data-live]');
          if (live && l.some((x) => x.target === live || live.contains(x.target))) window.__said.push(live.textContent);
        }).observe(document.body, { childList: true, characterData: true, subtree: true });
        w.openSpot(items[n]);
        document.querySelector('[data-step="6"]').click();
      }, [list, index, bar]);
      await page.waitForSelector('[data-editor]', { timeout: 6000 });
    },
    session: async (md, i, only, draft) => {
      await H.before(md, draft);
      const list = [];
      for (const n of only || [i]) list.push(await H.item(md, n));
      await H.go(list, only ? only.indexOf(i) : 0, true);
    },
    solo: async (md, i, draft) => { await H.before(md, draft); await H.go([await H.item(md, i)], 0, false); },
    picked: (i) => h.until((n) => {
      const ed = document.querySelector('[data-editor]');
      return ed && document.activeElement === ed && kdpFigureElement.all(ed).indexOf(kdpFigureElement.picked(ed)) === n && window.__fontIsIn;
    }, i).then(() => page.waitForTimeout(120)).then(() => true, () => false),
    redraw: async ({ grow = 0, jump = '' } = {}) => {
      await g(async ([px, how]) => {
        const ed = document.querySelector('[data-editor]');
        const height = ed.scrollHeight, all = kdpFigureElement.all(ed);
        window.__grow = px;
        window.__round = 1;
        window.__fontIsIn();
        for (let i = 0; i < 12; i++) await null;   // drawn again, before the page is painted
        window.__drawn = all.every((e) => e.shadowRoot.querySelector('svg').dataset.drawn === '1') && (!px || ed.scrollHeight - height > (px - 20) * all.length);
        const box = getComputedStyle(ed).overflowY === 'auto' ? ed : document.documentElement;   // what scrolls: the text, or the page
        if (how === 'now') box.scrollTop = box.scrollHeight;
        if (how === 'safari') setTimeout(() => { if (getComputedStyle(box).overflowAnchor !== 'none') box.scrollTop = box.scrollHeight; }, 180);
      }, [grow, jump]);
      await page.waitForTimeout(450);
      return g(() => window.__drawn);
    },
    grow: async (px) => {
      await g((n) => kdpFigureElement.all(document.querySelector('[data-editor]')).forEach((e) => window.__taller(e.shadowRoot.querySelector('svg'), n)), px);
      await page.waitForTimeout(200);
    },
    /** at: which figure; the selected one without it. first: the first text or figure on the screen, and where it stands. */
    see: (at = -1) => g((n) => {
      const ed = document.querySelector('[data-editor]'), F = kdpFigureElement, on = F.picked(ed), el = n < 0 ? on : F.all(ed)[n];
      const r = el && el.getBoundingClientRect(), b = ed.getBoundingClientRect(), main = document.querySelector('[data-main]');
      const top = Math.max(b.top, main.getBoundingClientRect().top, 0), low = Math.min(b.bottom, innerHeight), sel = getSelection();
      const parts = [...ed.children].flatMap((e) => (F.isFigure(e) ? [...e.shadowRoot.querySelectorAll('svg, [part="caption"]')] : [e]));
      const p = parts.find((e) => e.getBoundingClientRect().bottom > top + 1);
      const anchor = (e) => getComputedStyle(e).overflowAnchor;
      return {
        seen: !!r && (r.height > low - top ? Math.abs(r.top - top) < 3 : r.top >= top - 1 && r.bottom <= low + 1), away: !!r && (r.top >= low || r.bottom <= top), tall: !!r && r.height > low - top,
        top: r && Math.round(r.top - top), scroll: Math.round(ed.scrollTop), main: Math.round(main.scrollTop), page: Math.round(scrollY),
        anchor: [anchor(ed), anchor(main), anchor(document.documentElement)].join(' '),
        first: p ? { name: p.getRootNode() === document ? p.textContent.slice(0, 7) : `${p.localName} of figure ${F.all(ed).indexOf(p.getRootNode().host) + 1}`, y: Math.round(p.getBoundingClientRect().top) } : null,
        focus: document.activeElement === ed, on: F.all(ed).indexOf(on), range: `${sel.anchorOffset} ${sel.focusOffset}`, said: window.__said.slice()
      };
    }, at),
    /** "keydown pointerdown wheel touchmove, 1" while a figure is held, ", 0" after it. */
    live: () => g(() => { const n = window.__live(); return `${n.listeners.join(' ')}, ${n.eyes - window.__was.eyes}`; }),
    held: () => g(() => getComputedStyle(document.querySelector('[data-editor]')).overflowAnchor === 'none'),
    /** The hold ends by itself: when, in ms from now, or -1. */
    over: (ms = 4000) => g(async (limit) => {
      const t = performance.now(), ed = document.querySelector('[data-editor]');
      while (performance.now() - t < limit) { if (getComputedStyle(ed).overflowAnchor !== 'none') return Math.round(performance.now() - t); await new Promise((r) => setTimeout(r, 20)); }
      return -1;
    }, ms)
  };
  return H;
};

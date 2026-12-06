/* ═══════════════════════════════════════════════════
   NicheInk · 09 Cover: the Layouts panel (E16 Part 8, design 67, plan §3)
   /js/cover/layouts-panel.js   (browser; needs layouts, palettes, geo, render,
                                 images and fonts; driven by js/cover/editor.js)

   MY LAYOUTS: every export adds an entry; the last 5 of each book are kept
   (E16.2, 0032, owner choice B; was one per book, Q-3b). Each row shows the
   entry's thumbnail (cover_my_layouts.thumb), its name, the book it came from
   and the export date and time in local time ("Exported Nov 18, 10:09", owner
   Q-2, so 5 entries of one book can be told apart); a click applies it (this
   book's words, plan D2), the × removes it (its label names the time too).
   No Storage call: an entry owns no file (plan F5).
   SERIES COLORS: the 6 palettes; a click maps the cover's colors onto one
   (kdpCover.palettes.swap).
   READY LAYOUTS: 12 + Blank, authored at 6 × 9 and remapped to the book's
   size; the small covers are drawn by our renderer with this book's words.
   A layout applies at once; when it replaces layers, the note "[Layout]
   applied. Your old design is one Undo away." shows for 6 s with Undo
   (the editor's toast).

   SUGGEST A COVER (E20 Part 3, designs 92 and 92b, plan §5): under the LAYOUTS help. One generate call
   ({ stage: 'cover_suggest', bookId }, counted) returns up to 3 recipes; their fonts load, then
   kdpCover.suggest.keep builds each with this book's words and drops the ones hard to read. E.sug lives
   with the editor, so leaving 09 clears it. The lock comes from the book row the wizard has
   (E.sugLocked) or a positioning_not_locked reply (by its code). Use this asks first when own pictures
   or the spine text would leave (suggest.confirmText); the editor applies it (E.applyIdea: one Undo
   step, the 6 s toast). Search Pixabay opens the wide picker with the picture idea (stock.openWith).

   kdpCover.layoutsPanel.html(E)          → the panel's inner HTML
   kdpCover.layoutsPanel.bind(panel, E)   → clicks (once per panel element)
   kdpCover.layoutsPanel.paint(panel, E)  → draws the ready layouts' and the ideas' small covers (after each html)
   kdpCover.layoutsPanel.FONTS            → the faces the 12 layouts use (loaded when the panel opens)
   kdpCover.layoutsPanel.sugView(E)       → the suggest state shown: idle, loading, locked, offline, ok, none,
                                            shape, down, limit, facts, fonts
   kdpCover.layoutsPanel.suggest(E)       → the call, then the ideas (the button and every Try again)
   kdpCover.layoutsPanel.askHtml(E) / bindAsk(host, E) / closeAsk(E, refocus) → the Use this question
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = (root.kdpCover = root.kdpCover || {});
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MINI_H = 129, MY_H = 90;
  // The faces the 12 ready layouts draw with (layouts.js base()).
  const FONTS = [['Source Serif 4', 700], ['IBM Plex Sans', 400], ['IBM Plex Sans', 600], ['Bebas Neue', 400], ['Anton', 400]];
  const X = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  /** { day: "Nov 18", time: "10:09" } in local time (24 hours), or null for a bad date. */
  function when(iso) {
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return null;
    const p2 = (n) => String(n).padStart(2, '0');
    return { day: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), time: `${p2(d.getHours())}:${p2(d.getMinutes())}` };
  }
  const dateText = (iso) => { const w = when(iso); return w ? `${w.day}, ${w.time}` : ''; };
  const xLabel = (m) => { const w = when(m.exported_at); return `Remove ${m.name}${w ? `, exported ${w.day} ${w.time},` : ''} from My layouts`; };

  /** The book's own words for a layout (layouts.js book = { title, subtitle, pen }). */
  const bookOf = (E) => ({ title: E.bookWords('title'), subtitle: E.bookWords('subtitle'), pen: E.bookWords('pen') });

  function myHtml(E) {
    const list = E.my || [];
    if (!list.length) return '<p class="cv-help cv-help-sm" data-my-empty>Every cover you export is saved here. Use it for your next book or a series.</p>';
    const g = C.geo.geo(E.cover.fmt), w = Math.round(MY_H * g.trimW / g.trimH);
    const rows = list.map((m) => {
      const on = E.cover.layout === 'my:' + m.id, busy = E.lay.busy === 'my:' + m.id;
      const thumb = m.thumb ? `<img class="cv-my-img" src="${esc(m.thumb)}" alt="" width="${w}" height="${MY_H}">` : `<span class="cv-my-img cv-my-none" style="width:${w}px">No picture</span>`;
      return `<div class="cv-my">
        <button type="button" class="cv-my-btn${on ? ' is-on' : ''}" data-k="my-${esc(m.id)}" data-my="${esc(m.id)}" aria-pressed="${on}"${busy ? ' aria-busy="true"' : ''}>
          ${thumb}
          <span class="cv-my-text"><span class="cv-my-name">${esc(m.name)}</span>
            <span class="cv-my-from">From ${esc(m.from_title || 'another book')}</span>
            <span class="cv-my-date cv-mono">Exported ${esc(dateText(m.exported_at))}</span></span>
        </button>
        <button type="button" class="cv-my-x" data-k="my-x-${esc(m.id)}" data-my-x="${esc(m.id)}" aria-label="${esc(xLabel(m))}" title="Remove from My layouts">${X}</button>
      </div>`;
    }).join('');
    return `<div class="cv-mys">${rows}</div>
      <p class="cv-help cv-help-sm">Your title, subtitle and pen name replace the old book's words. Your own photos come along.</p>`;
  }

  /* ── E20 Part 3: Suggest a cover ── */
  const SUG_H = 96;
  const SV = (w, body) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const IC = {
    wand: SV(16, '<path d="M15 4V2M15 10V8M11 6h2M17 6h2M4 20 14 10"/><path d="M19 13v2M18 14h2"/>'),
    info: SV(16, '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
    off: SV(16, '<path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.2-2.8M19 13a10 10 0 0 0-2-1.5M12 20h.01"/>'),
    warn: SV(16, '<path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>'),
    err: SV(16, '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>'),
    search: SV(14, '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>')
  };
  const COUNTED = 'Counted in your usage.';
  const FONT_ERR = 'We couldn’t load the fonts of these ideas. Check your connection, then try again.';

  /** The state on screen: the lock and the connection come before what the last call left. */
  function sugView(E) {
    const S = E.sug;
    if (S.st === 'loading') return 'loading';
    if (S.st === 'locked' || !E.sugLocked()) return 'locked';
    if (E.offline) return 'offline';
    return S.st;
  }
  const box = (kind, icon, inner, alert) => `<div class="cv-sug-box is-${kind}"${alert ? ' role="alert"' : ''}>${icon}<span>${inner}</span></div>`;
  const link = (k, attr, label) => `<button type="button" class="cv-sug-link" data-k="${k}" ${attr}>${label}</button>`;
  const row = (retry) => `<div class="cv-sug-row">${retry ? link('sug-again', 'data-sug-go', 'Try again') : ''}${link('sug-close', 'data-sug-close', 'Close')}</div>`;

  function cardHtml(E, k, i, w) {
    const x = k.idea, lay = (C.layouts.LIST.find((l) => l[0] === x.layout) || ['', x.layout])[1];
    const pic = C.suggest.PHOTO_LAYOUTS.includes(x.layout) && typeof x.picture === 'string' && x.picture.trim() ? x.picture.trim() : '';
    return `<div class="cv-sug-card" data-sug-card>
        <div class="cv-sug-top"><span class="cv-sug-pv" style="width:${w}px;height:${SUG_H}px"><canvas data-sug-mini="${i}" width="${w}" height="${SUG_H}" aria-hidden="true"></canvas></span>
          <span class="cv-sug-txt"><span class="cv-sug-t" id="cv-sug-t${i}">Idea ${i + 1}</span><span class="cv-sug-m">${esc(lay)} · ${esc(x.palette)} · ${esc(x.font)}</span></span></div>
        ${pic ? `<div class="cv-sug-pic"><span class="cv-sug-pw">Picture idea: ${esc(pic)}</span>
          <button type="button" class="cv-sug-pix" data-k="sug-pix-${i}" data-sug-pix="${i}" aria-describedby="cv-sug-t${i}">${IC.search}Search Pixabay</button></div>` : ''}
        <button type="button" class="cv-sug-use" data-k="sug-use-${i}" data-sug-use="${i}" aria-describedby="cv-sug-t${i}"${E.lay.busy ? ' aria-disabled="true"' : ''}>Use this</button>
      </div>`;
  }

  function sugHtml(E) {
    const S = E.sug, v = sugView(E), loading = v === 'loading';
    const off = loading || v === 'locked' || v === 'offline';
    const btn = `<button type="button" class="cv-sug-btn" data-k="sug-go" data-sug-btn data-sug-go${off ? ' aria-disabled="true"' : ''}${loading ? ' aria-busy="true"' : ''}>${loading ? '<span class="cv-sug-spin" aria-hidden="true"></span>Making 3 ideas…' : IC.wand + 'Suggest a cover'}</button>`;
    let body = '';
    if (v === 'idle') body = '<p class="cv-help cv-help-sm">3 ideas from your title and Positioning. Counted in your usage.</p>';
    else if (v === 'locked') body = box('info', IC.info, `Lock your Positioning in 03 first. <a class="cv-sug-link" href="?id=${encodeURIComponent(E.bookId)}&step=3" data-k="sug-03" data-sug-03>Open in 03</a>`);
    else if (v === 'offline') body = box('info', IC.off, 'You are offline. Ideas need a connection.');
    else if (loading) body = `<div class="cv-sug-skels" aria-hidden="true">${'<div class="cv-sug-skel" data-sug-skel><i class="cv-sug-skel-pv"></i><span><i></i><i></i></span></div>'.repeat(3)}</div>`;
    else if (v === 'ok') {
      const g = C.geo.geo(E.cover.fmt), w = Math.round(SUG_H * g.trimW / g.trimH), n = S.kept.length;
      body = `<div class="cv-sug-head cv-mono" data-sug-head tabindex="-1">${n} IDEA${n === 1 ? '' : 'S'}</div>
        ${S.kept.map((k, i) => cardHtml(E, k, i, w)).join('')}
        ${S.note ? `<p class="cv-sug-note">${esc(S.note)}</p>` : ''}
        <div class="cv-sug-row cv-sug-foot">${link('sug-again', 'data-sug-go', 'Try again')}<span class="cv-sug-small">${COUNTED}</span></div>`;
    } else if (v === 'none') body = box('info', IC.info, `No idea was easy to read. ${link('sug-again', 'data-sug-go', 'Try again')}`) + `<p class="cv-sug-small">${COUNTED}</p>`;
    else if (v === 'shape') body = box('warn', IC.warn, 'The ideas came back in the wrong form, so we didn’t show them.<br>Your cover is safe. This attempt was not counted in your usage.', true) + row(true);
    else if (v === 'down') body = box('err', IC.err, 'The AI service did not respond. Your cover is safe.', true) + row(true);
    else if (v === 'limit') body = box('warn', IC.warn, esc(S.err), true) + row(S.retry);
    else if (v === 'facts') body = box('info', IC.info, 'This book has no title yet. Add it in 04 Title first. Nothing was counted in your usage.') + row(false);
    else if (v === 'fonts') body = box('err', IC.err, esc(FONT_ERR), true) + `<div class="cv-sug-row">${link('sug-refont', 'data-sug-refont', 'Try again')}${link('sug-close', 'data-sug-close', 'Close')}</div>`;
    return `<div class="cv-sug" data-sug>${btn}${body}</div>`;
  }

  /** The faces the ideas draw with: each layout's own, and the idea's title font at the layout's title weight. */
  function faces(ideas, book, fmt, blurb) {
    const want = new Map();
    const add = (f, w) => { const s = C.fonts.snap(f, w); if (s) want.set(f + '|' + s, [f, s]); };
    for (const x of ideas) {
      if (!x || x.layout === 'blank' || !C.layouts.KEYS.includes(x.layout)) continue;
      const split = C.suggest.BREAK_LAYOUTS.includes(x.layout) && Number.isInteger(x.break) && x.break >= 1 && x.break <= C.suggest.MAX_BREAK ? { split: x.break } : undefined;
      for (const l of C.layouts.build(x.layout, book, fmt, 1, blurb, split).layers) {
        if (l.type !== 'text') continue;
        add(l.font, l.weight);
        if (l.src === 'title' && C.suggest.FONTS.includes(x.font)) add(x.font, l.weight);
      }
    }
    return [...want.values()];
  }

  /** The fonts in, then the covers (our code; the words are the book's). After a call, or the fonts' Try again. */
  async function buildIdeas(E, seq) {
    const S = E.sug, book = bookOf(E), fmt = E.cover.fmt, blurb = E.currentBlurb();
    S.st = 'loading'; E.refreshPanel();
    try { await Promise.all(faces(S.ideas, book, fmt, blurb).map(([f, w]) => C.fonts.load(f, w))); } catch (e) {
      if (E.live() && seq === S.seq) end(E, 'fonts');
      return;
    }
    if (!E.live() || seq !== S.seq) return;
    const out = C.suggest.keep(S.ideas, book, fmt, 1, blurb);
    S.kept = out.kept; S.note = out.note;
    end(E, out.kept.length ? 'ok' : 'none');
  }

  function end(E, st) {
    const a = document.activeElement, onBtn = !!(a && a.matches && a.matches('[data-sug-btn]'));
    E.sug.st = st;
    E.refreshPanel();
    // The button was off while it worked: the focus goes to the ideas (or stays on the button).
    const h = onBtn && st === 'ok' ? E.root.querySelector('[data-panel] [data-sug-head]') : null;
    if (h) h.focus({ preventScroll: true });
  }

  async function suggest(E) {
    const v = sugView(E);
    if (v === 'loading' || v === 'locked' || v === 'offline' || E.lay.busy) return;
    const S = E.sug, seq = ++S.seq;
    const a = document.activeElement;
    if (a && a.matches && a.matches('[data-sug-go]:not([data-sug-btn])')) E.root.querySelector('[data-panel] [data-sug-btn]').focus({ preventScroll: true });
    S.st = 'loading'; S.kept = []; S.ideas = null; S.note = ''; S.err = ''; S.retry = false;
    E.refreshPanel();
    let res;
    try { res = await root.kdp.generate({ stage: 'cover_suggest', bookId: E.bookId }); } catch (e) { res = { error: { code: 'network' } }; }
    if (!E.live() || seq !== S.seq) return;
    const code = res.error ? res.error.code : null;
    const ideas = !code && res.data && Array.isArray(res.data.ideas) ? res.data.ideas : null;
    if (code === 'positioning_not_locked') return end(E, 'locked');   // by its code (409), not the status
    if (code === 'ai_bad_shape') return end(E, 'shape');
    if (code === 'monthly_limit' || code === 'rate_limited') {
      const m = root.kdpUi ? root.kdpUi.aiMessage(code) : ['warning', 'Try again in a moment.', true];
      S.err = m[1]; S.retry = !!m[2];
      return end(E, 'limit');
    }
    if (code === 'not_enough_facts') return end(E, 'facts');
    if (code === 'network' && E.offline) return end(E, 'idle');      // the offline line says it
    if (code || !ideas) return end(E, 'down');
    S.ideas = ideas;
    return buildIdeas(E, seq);
  }

  function closeState(E) {
    E.sug.st = 'idle'; E.sug.err = '';
    E.refreshPanel();
    const b = E.root.querySelector('[data-panel] [data-sug-btn]');
    if (b) b.focus({ preventScroll: true });
  }

  /** Use this: at once, or after the question when own pictures or the spine text would leave (Q6). */
  function use(E, i) {
    const k = E.sug.kept[i];
    if (!k || E.lay.busy) return;
    const text = C.suggest.confirmText(E.cover.layers);
    if (!text) { E.applyIdea(i); return; }
    E.sug.ask = { i, text };
    renderAsk(E);
    const no = E.root.querySelector('[data-sug-ask-no]');
    if (no) no.focus({ preventScroll: true });
  }

  function askHtml(E) {
    const a = E.sug && E.sug.ask;
    if (!a) return '';
    return `<div class="cv-sug-wrap"><div class="cv-sug-ask" role="alertdialog" aria-modal="true" aria-labelledby="cv-sug-ask-h" aria-describedby="cv-sug-ask-p" data-sug-ask>
        <h2 class="cv-sug-ask-h" id="cv-sug-ask-h">Use this idea?</h2>
        <p class="cv-sug-ask-p" id="cv-sug-ask-p">${esc(a.text)}</p>
        <div class="cv-sug-ask-btns"><button type="button" class="cv-btn2" data-sug-ask-no>Cancel</button><button type="button" class="cv-btn2 is-ink" data-sug-ask-go>Use this idea</button></div>
      </div></div>`;
  }
  function renderAsk(E) {
    const h = E.root.querySelector('[data-sug-host]');
    if (h) h.innerHTML = askHtml(E);
  }
  /** The question goes (Cancel, Escape, or Use this idea); the focus goes back to its Use this. */
  function closeAsk(E, refocus) {
    const a = E.sug.ask;
    if (!a) return;
    E.sug.ask = null;
    renderAsk(E);
    const b = refocus && E.root.querySelector(`[data-panel] [data-sug-use="${a.i}"]`);
    if (b) b.focus({ preventScroll: true });
  }
  function bindAsk(host, E) {
    host.addEventListener('click', (e) => {
      const a = E.sug.ask;
      if (!a) return;
      if (e.target.closest('[data-sug-ask-go]')) { closeAsk(E, false); E.applyIdea(a.i); return; }
      if (e.target.closest('[data-sug-ask-no]')) closeAsk(E, true);
    });
    host.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || !E.sug.ask) return;
      const bs = [...host.querySelectorAll('[data-sug-ask] button')];
      const i = bs.indexOf(document.activeElement);
      e.preventDefault();
      bs[(i + (e.shiftKey ? bs.length - 1 : 1)) % bs.length].focus();
    });
  }

  function html(E) {
    const g = C.geo.geo(E.cover.fmt), w = Math.round(MINI_H * g.trimW / g.trimH);
    const pals = C.palettes.PALETTES.map(([name, pal], i) => `<button type="button" class="cv-pal" data-k="pal-${i}" data-pal="${i}" aria-label="${esc(name)}" title="${esc(name)}">
        <span class="cv-pal-sw">${pal.map((c) => `<span style="--sw:${c}"></span>`).join('')}</span>${esc(name)}</button>`).join('');
    const tiles = C.layouts.LIST.map(([key, label, note]) => {
      const on = E.cover.layout === key, busy = E.lay.busy === key;
      return `<button type="button" class="cv-lay${on ? ' is-on' : ''}" data-k="lay-${key}" data-lay="${key}" aria-pressed="${on}"${busy ? ' aria-busy="true"' : ''}>
        <span class="cv-lay-mini" style="width:${w}px;height:${MINI_H}px"><canvas data-mini="${key}" width="${w}" height="${MINI_H}" aria-hidden="true"></canvas></span>
        <span class="cv-lay-label">${esc(label)}</span><span class="cv-lay-note">${esc(note)}</span></button>`;
    }).join('');
    const err = E.lay.err ? `<p class="cv-lay-err" role="alert"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17v.5"/></svg><span>${esc(E.lay.err)}</span></p>` : '';
    return `
      <div class="cv-cap">LAYOUTS</div>
      <p class="cv-help">Click one and it fills your cover with your title, subtitle and pen name. Changed your mind? Undo brings back what you had.</p>
      ${err}
      ${sugHtml(E)}
      <div class="cv-cap cv-cap-gap">MY LAYOUTS</div>
      ${myHtml(E)}
      <div class="cv-cap cv-cap-gap">SERIES COLORS</div>
      <p class="cv-help cv-help-sm">Same design, new colors. Each book in a series gets its own look.</p>
      <div class="cv-pals">${pals}</div>
      <div class="cv-cap cv-cap-gap">READY LAYOUTS</div>
      <div class="cv-lays">${tiles}</div>
      <p class="cv-help cv-help-sm">Layouts follow your trim, page count and paper, so they still fit if those change in 08 Format.</p>`;
  }

  function bind(panel, E) {
    panel.addEventListener('click', (e) => {
      if (E.panel !== 'layouts') return;
      // E20 Part 3: Suggest a cover (an off button says why in its box: no call).
      const sg = e.target.closest('[data-sug-go]');
      if (sg) { if (sg.getAttribute('aria-disabled') !== 'true') suggest(E); return; }
      const su = e.target.closest('[data-sug-use]');
      if (su) { if (su.getAttribute('aria-disabled') !== 'true') use(E, Number(su.dataset.sugUse)); return; }
      const sp = e.target.closest('[data-sug-pix]');
      if (sp) { const k = E.sug.kept[Number(sp.dataset.sugPix)]; if (k) C.stock.openWith(E, 'pixabay', k.idea.picture, 'sug-pix-' + sp.dataset.sugPix); return; }
      if (e.target.closest('[data-sug-close]')) { closeState(E); return; }
      if (e.target.closest('[data-sug-refont]')) { if (E.sug.ideas) buildIdeas(E, E.sug.seq); return; }
      const o3 = e.target.closest('[data-sug-03]');
      if (o3) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); E.goStep(3); return; }
      const x = e.target.closest('[data-my-x]');
      if (x) { E.removeMy(x.dataset.myX); return; }
      const m = e.target.closest('[data-my]');
      if (m) { E.applyMy(m.dataset.my); return; }
      const p = e.target.closest('[data-pal]');
      if (p) { E.swapPalette(Number(p.dataset.pal)); return; }
      const t = e.target.closest('[data-lay]');
      if (t) E.applyLayout(t.dataset.lay);
    });
  }

  /** The small covers: the front of each layout at the book's size, with this book's words (fonts loaded first; else blank paper). */
  function paint(panel, E) {
    const g = C.geo.geo(E.cover.fmt), dpr = root.devicePixelRatio || 1;
    const book = bookOf(E);
    for (const cv of panel.querySelectorAll('canvas[data-mini]')) {
      const key = cv.dataset.mini;
      const w = Number(cv.getAttribute('width')), h = MINI_H;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      const ctx = cv.getContext('2d');
      const r = C.layouts.build(key, book, E.cover.fmt, 1, null);
      if (!E.lay.fonts) { ctx.fillStyle = r.bg; ctx.fillRect(0, 0, cv.width, cv.height); continue; }
      const s = (h * dpr) / g.trimH;
      try {
        C.render.paint(ctx, { fmt: E.cover.fmt, bg: r.bg, layers: r.layers }, { scale: s, x0: g.foldR, y0: g.b, images: (l) => C.images.source(E, l) });
      } catch (err) { ctx.fillStyle = r.bg; ctx.fillRect(0, 0, cv.width, cv.height); }
    }
    // E20: the ideas' small fronts, from the covers suggest.keep built (their fonts are loaded first).
    for (const cv of panel.querySelectorAll('canvas[data-sug-mini]')) {
      const k = E.sug.kept[Number(cv.dataset.sugMini)];
      if (!k) continue;
      const w = Number(cv.getAttribute('width')), h = SUG_H;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      const ctx = cv.getContext('2d');
      try {
        C.render.paint(ctx, { fmt: E.cover.fmt, bg: k.cover.bg, layers: k.cover.layers }, { scale: (h * dpr) / g.trimH, x0: g.foldR, y0: g.b, images: (l) => C.images.source(E, l) });
      } catch (err) { ctx.fillStyle = k.cover.bg; ctx.fillRect(0, 0, cv.width, cv.height); }
      cv.dataset.drawn = '1';
    }
  }

  C.layoutsPanel = { FONTS, MINI_H, html, bind, paint, bookOf, dateText, xLabel, sugView, suggest, askHtml, bindAsk, closeAsk };
})(globalThis);

/* ═══════════════════════════════════════════════════
   NicheInk · 09 Cover: the back blurb dialog's actions (E16 Part 8, design 68)
   /js/cover/blurb-dialog.js   (browser; loads before js/cover/editor.js)

   Moved out of editor.js (PACKAGE G2 Part 5b, K29). blurb.js draws the
   dialog and binds its clicks; this file opens, closes and draws it, writes
   with AI (generate cover_blurb) and puts the blurb on the back cover.
   Each function takes E, the open editor. The editor's own helpers are
   reached through E (its api()); after an await, E.live() says E is still
   this visit's editor (09 left, or another book: the late reply is let go).
   The editor calls these as E.openBlurb, E.closeBlurb, E.writeBlurb,
   E.putBlurb and E.refreshBlurb.

   kdpCover.blurbDialog.render(E)              → draws [data-blurb-host] from E.blurb
   kdpCover.blurbDialog.open(E, opener, opt)   → opens it (opt.author: tick the author line)
   kdpCover.blurbDialog.close(E)               → closes it; focus back on the opener
   kdpCover.blurbDialog.write(E)               → Write with AI
   kdpCover.blurbDialog.put(E)                 → Put on the back cover (the version first)
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = (root.kdpCover = root.kdpCover || {});

  /* ── The back blurb dialog (design 68) ── */
  function renderBlurb(E) {
    const host = E.root.querySelector('[data-blurb-host]'); if (!host) return;
    const ta = host.querySelector('[data-bl-text]'), caret = ta && document.activeElement === ta ? [ta.selectionStart, ta.selectionEnd] : null;
    const scroll = ta ? ta.scrollTop : 0;
    E.keepFocus(host, () => { host.innerHTML = C.blurb.hostHtml(E); });
    const nt = host.querySelector('[data-bl-text]');
    if (nt) { nt.scrollTop = scroll; if (caret) try { nt.setSelectionRange(caret[0], caret[1]); } catch (e) { /* not a text field */ } }
  }
  /** opener: the button that opened it (focus goes back there); opt.author: tick the author line (Text panel, Author line). */
  function openBlurb(E, opener, opt) {
    const prev = E.blurb, real = C.bookData.realBlurb(E.cover.layers);
    const draft = real ? real.text : E.data && E.data.blurb && E.data.blurb.body ? E.data.blurb.body : '';
    const bio = !!E.bioText();
    E.blurb = {
      open: true, len: prev ? prev.len : 'medium', tone: prev ? prev.tone : 'warm',
      author: bio && (opt && opt.author != null ? !!opt.author : prev ? prev.author : true),
      draft, shown: !!draft, aiText: null, unsourced: [], busy: false, err: '', saving: false, saveErr: '', seq: 0,
      opener: opener && opener.getAttribute ? opener.getAttribute('data-k') : null
    };
    E.menu = null; E.refreshBars();
    renderBlurb(E);
    const f = E.root.querySelector('[data-blurb-host] .cv-bl-seg.is-on');
    if (f) f.focus({ preventScroll: true });
  }
  function closeBlurb(E) {
    const B = E.blurb; if (!B || !B.open) return;
    B.open = false; B.seq++;   // a reply that comes after this is let go (the server still counts a finished call)
    renderBlurb(E);
    const o = B.opener && E.root.querySelector(`[data-k="${CSS.escape(B.opener)}"]`);
    if (o) o.focus({ preventScroll: true });
  }
  async function writeBlurb(E) {
    const B = E.blurb; if (!B || !B.open || B.busy) return;
    // Part 9: offline, no AI call (design 73b: AI needs a connection); nothing is counted.
    if (E.offline) { B.err = C.offline.BLOCKED.ai; renderBlurb(E); return; }
    const me = E, seq = ++B.seq;
    B.busy = true; B.err = ''; B.saveErr = '';
    renderBlurb(E);
    let res;
    try { res = await root.kdp.generate({ stage: 'cover_blurb', bookId: E.bookId, length: B.len, tone: B.tone, authorLine: !!(B.author && E.bioText()) }); } catch (e) { res = { error: { code: 'network' } }; }
    if (!me.live() || E.blurb !== B || !B.open || seq !== B.seq) return;
    B.busy = false;
    if (res.error || !res.data || typeof res.data.blurb !== 'string' || !res.data.blurb.trim()) {
      B.err = C.blurb.errorText(res.error || {});
      renderBlurb(E);
      const w = E.root.querySelector('[data-blurb-host] [data-bl-write]'); if (w) w.focus({ preventScroll: true });
      return;
    }
    B.draft = res.data.blurb; B.aiText = res.data.blurb; B.shown = true;
    B.unsourced = Array.isArray(res.data.unsourced) ? res.data.unsourced.filter((x) => typeof x === 'string') : [];
    renderBlurb(E);
    const t = E.root.querySelector('[data-blurb-host] [data-bl-text]'); if (t) t.focus({ preventScroll: true });
  }
  /**
   * Put on the back cover: the version is saved first (0029 cover_blurbs; 'ai' when the AI's draft goes on
   * unchanged, else 'manual'); only then the one blurb layer gets the words (or a new one is placed, from the
   * layouts' 6 × 9 place, remapped). A failed save keeps the dialog open and the cover as it was.
   */
  async function putBlurb(E) {
    const B = E.blurb; if (!B || !B.open || B.busy || B.saving) return;
    const body = B.draft.trim();
    if (!body || C.blurb.fit(body).key === 'long') return;
    const me = E;
    B.saving = true; B.saveErr = ''; renderBlurb(E);
    const ex = E.cover.layers.find((l) => l.src === 'blurb');
    const w = ex ? ex.weight : await E.withFace('IBM Plex Sans', 400);
    if (!me.live() || E.blurb !== B) return;
    if (w == null) { B.saving = false; B.saveErr = 'We couldn’t load the blurb’s font. Check your connection, then try again.'; renderBlurb(E); return; }
    const source = B.aiText != null && body === B.aiText.trim() ? 'ai' : 'manual';
    let res;
    try { res = await root.kdp.addCoverBlurb(E.bookId, body, source); } catch (e) { res = { error: e }; }
    if (!me.live() || E.blurb !== B) return;
    B.saving = false;
    if (res.error || !res.data) { B.saveErr = 'We couldn’t save the blurb. Check your connection, then try again. Your cover did not change.'; renderBlurb(E); return; }
    E.data.blurb = res.data;
    B.open = false; B.seq++;
    renderBlurb(E);
    if (E.editing != null) E.stopEdit(false);
    E.hist.step();
    let id;
    if (ex) { id = ex.id; E.sel = id; E.multi = []; E.cropping = null; E.patchLayer(id, { text: body.slice(0, C.model.CAPS.text) }); }
    else {
      const L0 = C.model.textLayer(C.model.nextId(E.cover.layers), { src: 'blurb', text: body, x: 60, y: 120, w: 310, font: 'IBM Plex Sans', size: 11, weight: w, align: 'left', color: '#1C1C1A' });
      const L = C.remap.remap([L0], C.geo.geo(C.layouts.AUTHORED), C.geo.geo(E.cover.fmt)).layers[0];
      id = L.id;
      E.addLayer(L);
    }
    E.hist.step();
    E.view_.sync(); E.refreshBars(); E.refreshPanel();
    const hit = E.root.querySelector(`[data-hit="${CSS.escape(String(id))}"]`); if (hit) hit.focus({ preventScroll: true });
  }

  C.blurbDialog = { render: renderBlurb, open: openBlurb, close: closeBlurb, write: writeBlurb, put: putBlurb };
})(globalThis);

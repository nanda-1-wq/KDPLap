/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content: the picture editor (design 99b, panels 99f, states 99e; v3 stage 3, Part 6)
   /js/aplus/editor.js   (browser; load after js/cover/* (09) and js/aplus/model.js, templates.js,
   cover-part.js, export.js; js/book-aplus.js opens it)

   One picture at its module's size (kdpAplus.model.SIZES: E.W × E.H), edited with 09's own parts: the canvas view
   (js/cover/view.js on a flat board, kdpCover.board), the layer types (text, shape, icon, picture; no groups: several selected move
   together), the Layers panel, the shape and icon panels, the bars, the color picker, undo and redo. This file
   is the editor object those parts expect (09's js/cover/editor.js is the model), with what A+ needs:
   - Tools: Layers, Text, Shapes, Icons, Book, Upload, Colors (99b, 99f).
   - The cover marker ({ part: 'cover', look }) is drawn from the live cover (kdpAplus.coverPart), never copied.
     Its bar: Opacity, Order, Remove. It has no crop.
   - Bars as 99e card 17: picture Crop, Replace, Adjust, Opacity, Border, Order, Remove; shape Shape, Fill, Border,
     Opacity, Order, Remove; icon Fill, Border, Opacity, Order, Remove; several: Align left, center, right, Space
     evenly, Remove, Done. 09's bar markup, with the rest left out and "Arrange" named "Order".
   - The text panel on the right (99b): Font (09's list), Size in px, Weight, the amber "Too small on phones"
     note under 28 px with "Make it 28 px", Letter case (Sentence or Title Case; no all caps), Color, the A+
     rules on this layer, and the phone view (the small text marked).
   - Upload: the user's pictures from 09's uploads; picking one adds it, after the "no words" tick when this visit
     and this page have none for it. "Upload image" (Part 7): the 2 ticks of 99e card 13, then 09's takeFile.
     The tick's time is kept on the layer (Part 9, no_words_at: 0044 keeps the first one of a layer and its file),
     so it is not asked again after a reload. A page of the book has none.
   - Three Images and the overlays take no words (Part 9, 99e card 18): a text on one shows a red box.
   - An own picture (pic.own, Part 7) is drawn under the layers and is not one of them (kdpAplus.own.layerOf).
   - Book: the cover, flat or standing, and the book's words as copied text layers.
   Saving is the page's: every change goes to hooks.changed(pic), which writes book_aplus with the rev.

   kdpAplus.editor
     open(host, o) → the editor; o = { module, index, num, name, pic, data, facts, look, rulesFacts(), hooks }
       num: which picture of three (1 to 3), else 0
       hooks: changed(pic), say(text), saveState() → 'saved' | 'saving' | 'idle' | 'error' | 'offline',
              retry(), back(), added(row): a new upload, ticked(asset) → the page's "no words" time or null, openUploads()
     editor.close(), editor.undo(), editor.redo(), editor.canUndo(), editor.canRedo(), editor.saveState(s),
     editor.debug()
     letterCase(text, 'sentence' | 'title') → the text in that case (acronyms stay)
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = root.kdpCover;
  const A = (root.kdpAplus = root.kdpAplus || {});
  const M = () => A.model;
  const R = () => root.kdpAplusRules;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FMT = { trim: '6x9', pages: 120, paper: 'white' };   // render.paint reads a format; a flat board ignores it
  const TOOLS = [['layers', 'Layers'], ['text', 'Text'], ['shapes', 'Shapes'], ['icons', 'Icons'], ['book', 'Book'], ['upload', 'Upload'], ['colors', 'Colors']];
  const LABEL = { layers: 'Layers', text: 'Text', shapes: 'Shapes', icons: 'Icons', book: 'Book', upload: 'Upload', colors: 'Colors' };
  const MENU_BTN = { fonts: 'font', opacity: 'op', arrange: 'arr', shape: 'shape', sfill: 'sfill', stroke: 'stroke', iadjust: 'iadjust', iborder: 'iborder' };
  const PHONE_W = 262;   // 99b: the phone view, 262 × 162 for a 970 × 600 picture
  const TEXT_EDGE = 30;  // a new text keeps this free on both sides of a narrow board
  const NARROW = 1100;   // 99e card 20: under this the picture fits the width and the panels go under it
  const svg = (body, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const ICON = {
    layers: svg('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'),
    text: svg('<path d="M5 6V4h14v2M12 4v16M9 20h6"/>'),
    shapes: svg('<rect x="3" y="3" width="8" height="8" rx="1"/><circle cx="16.5" cy="16.5" r="4.5"/>'),
    icons: svg('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
    book: svg('<path d="M4 5a2 2 0 012-2h5v16H6a2 2 0 00-2 2zM20 5a2 2 0 00-2-2h-5v16h5a2 2 0 012 2z"/>'),
    upload: svg('<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 20h16"/>'),
    colors: svg('<path d="M12 3a9 9 0 100 18c1 0 1.6-.8 1.6-1.6 0-1.2-1-1.4-1-2.4s.8-1.6 1.8-1.6H17a4 4 0 004-4c0-4.7-4-8.4-9-8.4z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="14.5" cy="7" r="1"/>'),
    warn: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17v.5"/></svg>',
    err: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16v.5"/></svg>',
    undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>', 18),
    redo: svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 000 10h3"/>', 18),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 18)
  };
  const LOOK_NAME = { flat: 'Cover, flat', standing: 'Cover, standing' };
  const COVER_BOX = { flat: { w: 280, h: 420 }, standing: { w: 320, h: 500 } };   // in the middle of the board
  const WORDS = [['title', 'Title'], ['subtitle', 'Subtitle'], ['pen', 'Pen name'], ['promise', 'Promise', 'from 03 Positioning'],
    ['chapters', 'Chapter titles', 'from 05 Outline'], ['bio', 'Author bio', 'from Pen Names']];
  const WHY = { title: 'This book has no title in 04 Title.', subtitle: 'This book has no subtitle in 04 Title.', pen: 'This book has no pen name yet.',
    promise: 'Lock 03 Positioning to use its reader promise.', chapters: 'This book has no chapters in 05 Outline yet.', bio: 'Add a bio in Pen Names first.' };
  const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'nor', 'of', 'on', 'or', 'so', 'the', 'to', 'up', 'yet', 'via', 'with']);

  /** The text in Sentence case or Title Case. Words in capitals that are not the first of a sentence (ADHD) stay. */
  function letterCase(text, how) {
    const s = String(text || '');
    if (how === 'title') {
      let first = true;
      return s.replace(/[\p{L}\p{N}’']+/gu, (w, at) => {
        const before = s.slice(0, at).trim(), start = first || /[.!?:]$/.test(before);
        first = false;
        if (w.length > 1 && w === w.toUpperCase() && /\p{L}{2}/u.test(w) && !isAllCaps(s)) return w;
        const low = w.toLowerCase();
        if (!start && SMALL_WORDS.has(low)) return low;
        return low.charAt(0).toUpperCase() + low.slice(1);
      });
    }
    const all = isAllCaps(s);
    let start = true;
    return s.replace(/[\p{L}\p{N}’']+|[.!?]+/gu, (w) => {
      if (/^[.!?]+$/.test(w)) { start = true; return w; }
      const keep = !all && w.length > 1 && w === w.toUpperCase() && /\p{L}{2}/u.test(w);
      const low = keep ? w : w.toLowerCase();
      const out = start ? low.charAt(0).toUpperCase() + low.slice(1) : low;
      start = false;
      return out;
    });
  }
  const isAllCaps = (s) => { const letters = s.replace(/[^\p{L}]/gu, ''); return letters.length > 3 && letters === letters.toUpperCase(); };
  /** The two case buttons (99b): the one the text is in now is pressed. Sentence wins when both read the same. */
  function caseButtons(text) {
    const s = String(text || ''), sen = !!s && letterCase(s, 'sentence') === s, tit = !sen && !!s && letterCase(s, 'title') === s;
    return `<button type="button" class="ape-segb" data-k="case-s" data-ape-case="sentence" aria-pressed="${sen}">Sentence</button>`
      + `<button type="button" class="ape-segb" data-k="case-t" data-ape-case="title" aria-pressed="${tit}">Title Case</button>`;
  }

  /** A light or a dark board: the ink its words take. */
  function inkOn(bg) {
    const [r, g, b] = C.picker.hexToRgb(bg || '#FFFFFF');
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return lum < 0.5 ? '#FFFFFF' : '#1C1C1A';
  }

  let open1 = null;   // the open editor (one at a time)
  let keyBound = false;

  function open(host, o) {
    if (open1) open1.close();
    const E = newEditor(host, o);
    open1 = E;
    start(E);
    return E.handle;
  }

  function newEditor(host, o) {
    const pic = o.pic, { w: W, h: H } = M().SIZES[o.module.type];
    const E = {
      W, H,
      root: null, host, o, status: 'loading', data: o.data, bookId: o.data && o.data.book ? o.data.book.id : null,
      cover: { fmt: FMT, bg: pic.bg, layers: pic.layers.map((l) => Object.assign({}, l)), layout: null },
      sel: null, multi: [], editing: null, act: null, menu: null,
      panel: 'layers', layerMenu: null, renaming: null, rowDrag: null, fxSnap: null, alignTo: 'sel',
      iconQ: '', iconN: 48, icons: C.iconSet ? 'ready' : 'idle',
      img: { rights: false, err: '', busy: '', pdf: null, tab: 'up' }, uploads: null, replaceId: null, cropping: null, pics: new Map(),
      up: { rights: false, words: false, err: null, file: null, ask: null, askWords: false, before: null },   // Part 7: the ticks, the error's code, the pick that waits for its tick; Part 9: the uploads there were before this one
      own: A.own.layerOf(pic, { w: W, h: H }, (o.data && o.data.assets) || []),
      view: { z: 1, px: 40, py: 30 }, tpl: { op: 100, hide: true, pop: false }, guides: false, snap: true,
      fontQ: '', cat: 'All', fontBusy: null, fontErr: null,
      pk: { target: 'bg', hue: 0, sat: 0, val: 0, hexDraft: pic.bg, recent: [], rgbOnly: true },
      hist: C.history.create(), painted: 0, view_: null, coverImgs: null, loadErr: { pics: false, fonts: [], cover: false },
      saveState: o.hooks.saveState ? o.hooks.saveState() : 'saved', narrow: false, capMsg: null
    };
    E.live = () => open1 === E && !!E.root && E.root.isConnected;
    E.geo = () => C.board.flat(W, H);
    E.paintLayers = (ctx, cover, view) => paintLayers(E, ctx, cover, view);
    Object.assign(E, api(E));
    E.handle = {
      close: () => close(E), undo: () => E.undo(), redo: () => E.redo(), canUndo: () => E.hist.canUndo(), canRedo: () => E.hist.canRedo(),
      saveState: (s) => { E.saveState = s; renderBanners(E); }, module: o.module.id, pic: pic.id, debug: () => debug(E)
    };
    return E;
  }

  /** What the tests read: plain data only. */
  function debug(E) {
    const st = {};
    for (const l of E.cover.layers) if (l.type === 'image' && !M().isMarker(l)) st[l.id] = C.images.state(E, l);
    return { state: E.status, module: E.o.module.id, pic: E.o.pic.id, panel: E.panel, sel: E.sel, multi: E.multi.slice(), menu: E.menu, cropping: E.cropping,
      bg: E.cover.bg, layers: E.cover.layers, canUndo: E.hist.canUndo(), canRedo: E.hist.canRedo(), view: Object.assign({}, E.view), imgState: st, ownState: ownState(E) };
  }

  /* ── Opening ── */

  async function start(E) {
    E.host.innerHTML = '<div class="ape cv-root" data-ape data-ape-state="loading"><div class="ape-loading" role="status" data-ape-loading><span class="spinner" aria-hidden="true"></span>Opening the picture…</div></div>';
    E.root = E.host.querySelector('[data-ape]');
    E.o.hooks.say('Opening the picture…');
    await loadAll(E);
    if (!E.live()) return;
    E.status = 'ready';
    renderEditor(E);
    E.o.hooks.say(`Editing ${E.o.num ? `picture ${E.o.num}` : 'the picture'} of module ${String(E.o.index + 1).padStart(2, '0')}, ${E.o.name}.`);
  }

  /** The fonts of the picture and of the cover, the cover's own pictures (for the marker), the icon set. A font or a
      picture that does not load is said on the banner; the editor opens anyway. */
  async function loadAll(E) {
    const fonts = new Map();
    for (const l of E.cover.layers) if (l.type === 'text') fonts.set(`${l.font}|${l.weight}`, l);
    const bad = [];
    await Promise.all([...fonts.values()].map(async (l) => {
      try { await C.fonts.load(l.font, C.fonts.snap(l.font, l.weight) || l.weight); } catch (e) { if (!bad.includes(l.font)) bad.push(l.font); }
    }));
    E.loadErr.fonts = bad;
    const cover = E.o.facts.cover;
    try { await A.export.ready(null, cover); } catch (e) { /* the cover's own fonts: the marker shows what loaded */ }
    if (cover && E.cover.layers.some((l) => M().isMarker(l))) {
      try { E.coverImgs = await C.images.full({ data: { assets: (E.data && E.data.assets) || [] } }, cover.layers); } catch (e) { E.loadErr.cover = true; }
    }
    if (!C.iconSet) { try { await C.shapesUi.loadIcons(); E.icons = 'ready'; } catch (e) { E.icons = 'error'; } }
  }

  function close(E) {
    if (open1 === E) open1 = null;
    if (E.coverImgs) { E.coverImgs.close(); E.coverImgs = null; }
    E.status = 'closed';
    if (E.root) E.root.remove();
    E.root = null;
  }

  /* ── Painting ── */

  /** The own picture's file: null (none), 'ready', 'loading', 'failed' or 'missing' (no longer in Uploads). */
  const ownState = (E) => (E.own ? C.images.state(E, E.own) : E.o.pic.own ? 'missing' : null);

  /** The own picture, then the layers in order: runs of 09 layers by 09's painter, the cover marker by kdpAplus.coverPart. */
  function paintLayers(E, ctx, cover, view) {
    // In crop mode the view paints twice: what is under the cropped picture, then that picture and the rest.
    const second = E.cropping != null && view.ids && view.ids.includes(E.cropping);
    if (E.own && !second) C.render.paint(ctx, Object.assign({}, cover, { layers: [E.own] }), Object.assign({}, view, { ids: [E.own.id] }));
    const ids = view.ids ? new Set(view.ids) : null;
    const list = cover.layers.filter((l) => (ids ? ids.has(l.id) : !l.hidden));
    let run = [];
    const flush = () => { if (run.length) C.render.paint(ctx, cover, Object.assign({}, view, { ids: run })); run = []; };
    for (const l of list) {
      if (!M().isMarker(l)) { run.push(l.id); continue; }
      flush();
      if (!E.o.facts.cover) continue;
      const k = view.scale, moved = Object.assign({}, l, { x: l.x - (view.x0 || 0), y: l.y - (view.y0 || 0) });
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      try { A.coverPart.draw(ctx, moved, E.o.facts.cover, E.coverImgs ? E.coverImgs.get : () => null, k); } catch (e) { /* drawn as far as it went */ }
      ctx.restore();
    }
    flush();
  }

  /** The phone view: the whole picture at 262 px wide (a small paint, so at once), its small texts marked. */
  function paintPhone(E) {
    if (!E.live()) return;
    const box = E.root.querySelector('[data-ape-phone]');
    if (!box) return;
    const cv = box.querySelector('canvas'), dpr = root.devicePixelRatio || 1, k = PHONE_W / E.W;
    cv.width = Math.round(PHONE_W * dpr); cv.height = Math.round(E.H * k * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = E.cover.bg; ctx.fillRect(0, 0, cv.width, cv.height);
    try { paintLayers(E, ctx, E.cover, { scale: k * dpr, x0: 0, y0: 0, bg: false, screen: true, images: (l) => C.images.source(E, l) }); } catch (e) { /* drawn as far as it went */ }
    const marks = E.cover.layers.filter((l) => l.type === 'text' && !l.hidden && small(l)).map((l) => {
      const h = E.textH(l);
      return `<span class="ape-phone-mark" data-ape-phone-mark title="Too small on phones" style="left:${(l.x * k).toFixed(1)}px;top:${(l.y * k).toFixed(1)}px;width:${(l.w * k).toFixed(1)}px;height:${(h * k).toFixed(1)}px"></span>`;
    }).join('');
    box.querySelector('[data-ape-marks]').innerHTML = marks;
  }

  /* ── The frame ── */

  function renderEditor(E) {
    const name = R().moduleName(E.o.module);
    E.root.innerHTML = `
      <nav class="cv-tools ape-tools" aria-label="Picture tools" data-ape-tools data-tools></nav>
      <section class="cv-panel ape-panel" aria-label="Layers" data-ape-panel data-panel></section>
      <div class="cv-main ape-main">
        <div class="ape-banners" data-ape-banners></div>
        <div class="cv-textbar ape-bar" role="toolbar" aria-label="Selected layer" data-ape-bar data-textbar hidden></div>
        <div class="cv-capnote" role="status" data-capnote hidden></div>
        <div class="cv-wswrap ape-wswrap" data-wswrap></div>
        <div class="ape-chips"><span class="ape-chip cv-mono" data-ape-chip data-ape-zoom></span><span class="ape-chip" data-ape-chip>${esc(name)}</span></div>
      </div>
      <aside class="ape-aside" aria-label="Selected layer and phone view" data-ape-aside></aside>
      <div class="cv-lmenu-host" data-lmenu-host></div>`;
    const v = E.view_ = C.view.create(E);
    E.root.querySelector('[data-wswrap]').append(v.el);
    const panel = E.root.querySelector('[data-panel]'), bar = E.root.querySelector('[data-textbar]'), aside = E.root.querySelector('[data-ape-aside]');
    C.text.bindPanel(panel, E);
    C.shapesUi.bindPanel(panel, E);
    C.layersPanel.bind(panel, E);
    C.text.bindBar(bar, E);
    C.images.bindBar(bar, E);
    C.shapesUi.bindBar(bar, E);
    C.multi.bind(bar, E);
    C.text.bindBar(aside, E);
    C.layersPanel.bindMenu(E.root.querySelector('[data-lmenu-host]'), E);
    panel.addEventListener('click', (e) => onPanelClick(E, e));
    panel.addEventListener('change', (e) => onPanelChange(E, e));
    aside.addEventListener('click', (e) => onAsideClick(E, e));
    E.root.querySelector('[data-ape-banners]').addEventListener('click', (e) => onBannerClick(E, e));
    E.root.querySelector('[data-tools]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-ape-tool]');
      if (b) showPanel(E, b.dataset.apeTool);
    });
    E.root.querySelector('[data-tools]').addEventListener('keydown', (e) => {
      const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      const all = [...E.root.querySelectorAll('[data-ape-tool]')], i = all.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      all[(i + d + all.length) % all.length].focus();
    });
    renderTools(E);
    renderPanel(E);
    renderBars(E);
    renderBanners(E);
    C.images.loadUsed(E);
    if (E.own) C.images.ensure(E, E.own);
    bindKeys();
    fitView(E);
    v.sync();
    // Ready once the layout has settled (one frame on): the picture, its layer boxes and the panels stay where they are.
    root.requestAnimationFrame(() => { if (E.live()) { fitView(E); v.sync(); E.root.dataset.apeState = 'ready'; } });
  }

  /** Wide: the picture centered at up to 100 %. Narrow (99e card 20): the picture fits the width, up to 100 % too
      (Part 9: a square one would push the tools under the window). */
  function fitView(E) {
    const wrap = E.root.querySelector('[data-wswrap]');
    E.narrow = root.innerWidth < NARROW;
    E.root.classList.toggle('is-narrow', E.narrow);
    if (E.narrow) {
      const ww = wrap.clientWidth || 600, z = Math.min(1, Math.max(0.1, (ww - 16) / E.W));
      wrap.style.height = Math.round(E.H * z + 16) + 'px';
      Object.assign(E.view, { z, px: (ww - E.W * z) / 2, py: 8 });
      E.viewChanged();
    } else {
      wrap.style.height = '';
      E.view_.center();
    }
    E.fit = Object.assign({}, E.view);
  }
  /** A box above the picture came or went: fit again, but not when the writer moved or zoomed the view. */
  function refit(E) {
    if (E.fit && !E.narrow && ['z', 'px', 'py'].every((k) => E.view[k] === E.fit[k])) fitView(E);
  }

  function renderTools(E) {
    const t = E.root.querySelector('[data-tools]');
    keepFocus(t, () => {
      t.innerHTML = TOOLS.map(([k, label]) => `<button type="button" class="cv-tool ape-tool${k === E.panel ? ' is-on' : ''}" data-k="tool-${k}" data-ape-tool="${k}" aria-pressed="${k === E.panel}">${ICON[k]}<span>${label}</span></button>`).join('');
    });
  }

  function showPanel(E, k) {
    if (k === 'images') k = 'upload';   // 09's Replace asks for its Images panel
    if (!LABEL[k]) return;
    if (E.editing != null) stopEdit(E, false);
    E.panel = k; E.layerMenu = null; E.renaming = null;
    if (k !== 'upload') { E.replaceId = null; E.up.ask = null; }
    renderTools(E);
    E.root.querySelector('[data-panel]').scrollTop = 0;
    if (k === 'colors') openPicker(E, pickTarget(E));
    renderPanel(E); renderMenu(E);
    if (k === 'icons' && (E.icons !== 'ready' || !C.iconSet)) openIcons(E);
    if (k === 'upload') loadUploads(E, false);
  }
  function openIcons(E) {
    if (C.iconSet) { E.icons = 'ready'; renderPanel(E); return; }
    E.icons = 'loading'; renderPanel(E);
    C.shapesUi.loadIcons().then(() => { if (E.live()) { E.icons = 'ready'; renderPanel(E); } },
      () => { if (E.live()) { E.icons = 'error'; renderPanel(E); } });
  }
  function loadUploads(E, force) {
    const p = C.images.loadUploads(E, force);
    renderPanel(E);
    Promise.resolve(p).then(() => { if (E.live() && E.panel === 'upload') renderPanel(E); }, () => {});
  }

  /* ── Panels ── */

  function renderPanel(E) {
    if (!E.live() || E.status !== 'ready') return;
    const p = E.root.querySelector('[data-panel]');
    const top = p.scrollTop;
    p.setAttribute('aria-label', LABEL[E.panel]);
    p.dataset.kind = E.panel;
    keepFocus(p, () => { p.innerHTML = panelHtml(E); });
    p.scrollTop = top;
    if (E.panel === 'colors') { const pk = p.querySelector('[data-picker]'); if (pk) C.picker.bind(pk, E.pk, pickerApi(E)); }
    if (E.panel === 'layers') renderMenu(E);
    if (E.panel === 'book') paintCovers(E);
  }

  /** Part 6b: the Book panel's two tiles show the live cover, flat and standing (js/aplus/cover-part.js), as the
      marker will draw it on the picture. The cover's own pictures load once, then the tiles are drawn again. */
  function paintCovers(E) {
    const cover = E.o.facts.cover;
    if (!cover) return;
    const needs = cover.layers.some((l) => l.type === 'image' && !l.hidden);
    if (needs && !E.coverImgs && !E.coverImgsP) {
      E.coverImgsP = C.images.full({ data: { assets: (E.data && E.data.assets) || [] } }, cover.layers)
        .then((imgs) => { E.coverImgs = imgs; }, () => { E.loadErr.cover = true; })
        .then(() => { if (E.live() && E.panel === 'book') paintCovers(E); });
    }
    const dpr = root.devicePixelRatio || 1, pad = 4;
    for (const b of E.root.querySelectorAll('[data-panel] [data-ape-cover]')) {
      const cv = b.querySelector('canvas');
      if (!cv) continue;
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) continue;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, cv.width, cv.height);
      let ok = false;
      try { ok = A.coverPart.draw(ctx, M().marker(0, b.dataset.apeCover, { x: pad, y: pad, w: w - 2 * pad, h: h - 2 * pad }), cover, E.coverImgs ? E.coverImgs.get : () => null, dpr); } catch (e) { ok = false; }
      b.dataset.drawn = ok ? 'ok' : 'error';
    }
  }

  function panelHtml(E) {
    if (E.panel === 'layers') return C.layersPanel.html(E, { warn: (l) => (l.type === 'text' && small(l) ? 'Too small on phones' : null), warnIcon: ICON.warn,
      empty: 'Nothing on the picture yet. Add text, shapes, icons or pictures, and they show here.',
      help: 'Click a row to select. Shift-click for several. Double-click a name to rename. Hidden layers are left out of the picture.', wrap: true });
    if (E.panel === 'shapes') return C.shapesUi.panelHtml(E, { part: 'shapes', shapesHelp: 'The same 27 shapes as 09 Cover. A shape drops in the middle of the picture. Use shapes for color bands, tiles behind text, frames and dividers.' });
    if (E.panel === 'icons') return C.shapesUi.panelHtml(E, { part: 'icons', iconsHelp: '<p class="cv-help cv-help-sm">The same icon set as 09 Cover: Tabler Icons, free to use on books you sell (MIT licence). An icon drops in the middle of the picture. Recolor it with Fill.</p>' });
    if (E.panel === 'text') return textPanelHtml();
    if (E.panel === 'book') return bookPanelHtml(E);
    if (E.panel === 'upload') return uploadPanelHtml(E);
    return colorsPanelHtml(E);
  }

  function textPanelHtml() {
    return `
      <div class="cv-cap">TEXT</div>
      <button type="button" class="cv-preset cv-preset-h" data-k="add-heading" data-add-text="heading">Add a heading</button>
      <button type="button" class="cv-preset cv-preset-s" data-k="add-sub" data-add-text="sub">Add a subheading</button>
      <button type="button" class="cv-preset cv-preset-b" data-k="add-body" data-add-text="body">Add body text</button>
      <p class="cv-help">The text drops in the middle of the picture. Double-click to type. Pick its font, size and color on the right. New text starts at 28 px or more, so phones can read it.</p>`;
  }

  function bookWords(E, key) {
    const b = (E.data && E.data.book) || {}, f = E.o.facts;
    if (key === 'title') return String(b.title || '').trim();
    if (key === 'subtitle') return String(b.subtitle || '').trim();
    if (key === 'pen') return String(b.pen_name || '').trim();
    if (key === 'promise') return String(f.promise || '').trim();
    if (key === 'chapters') return f.chapters.map((c) => c.title).filter(Boolean).join('\n');
    return String(b.bio_text || '').trim();
  }
  function bookPanelHtml(E) {
    const cover = !!E.o.facts.cover;
    // Part 6b: each tile draws the live cover in its look (paintCovers, after the panel is on the page).
    const tiles = ['flat', 'standing'].map((k) => `<button type="button" class="ape-cover" data-k="cover-${k}" data-ape-cover="${k}"${cover
      ? ' data-drawn="wait"><canvas class="ape-cover-cv" aria-hidden="true"></canvas>'
      : ' aria-disabled="true" aria-describedby="ape-nocover">'}<span class="ape-cover-n">${LOOK_NAME[k]}</span></button>`).join('');
    const rows = WORDS.map(([k, label, from]) => {
      const w = bookWords(E, k), shown = from || (w ? w.split('\n')[0] : '');
      return `<div class="ape-bookrow"><span class="ape-bookrow-t">${esc(label)}${shown ? ` · <span class="ape-bookrow-w">${esc(shown)}</span>` : ''}</span>
        <button type="button" class="cv-sbtn" data-k="words-${k}" data-ape-words="${k}" aria-label="Add ${esc(label.toLowerCase())}"${w ? '' : ` aria-disabled="true" title="${esc(WHY[k])}"`}>Add</button></div>`;
    }).join('');
    return `
      <div class="cv-cap">BOOK</div>
      <div class="ape-cap2">PICTURES</div>
      <div class="ape-covers">${tiles}</div>
      ${cover ? '' : '<p class="cv-help" id="ape-nocover">No cover yet. Make one in 09 Cover.</p>'}
      <div class="ape-cap2">WORDS FROM YOUR BOOK</div>
      <div class="ape-bookrows">${rows}</div>
      <p class="cv-help cv-help-sm">Each one drops in as its own layer in your cover’s fonts. The words are a copy: change them here, and the book stays as it is.</p>`;
  }

  function uploadPanelHtml(E) {
    const list = E.uploads, n = E.data && typeof E.data.pictures === 'number' ? E.data.pictures : null;
    let body;
    if (list === 'error') body = `<div class="cv-iconerr" role="alert"><p>We couldn’t load your pictures. Check your connection, then try again.</p><button type="button" class="cv-sbtn" data-k="up-retry" data-ape-up-retry>Retry</button></div>`;
    else if (!Array.isArray(list)) body = '<p class="cv-help" role="status">Loading your pictures…</p>';
    else if (!list.length) body = '<p class="cv-help" data-ape-up-empty>No pictures yet. Pictures you add to your cover show here.</p>';
    else {
      const mine = list.filter((r) => r.source !== 'book'), book = list.filter((r) => r.source === 'book');
      const group = (k, title, rows) => (rows.length ? `<div class="ape-upgroup" data-ape-group="${k}"><h3 class="ape-uph">${title}</h3><div class="cv-uptiles ape-uptiles" data-uptiles>${rows.map((r) => tile(E, r)).join('')}</div></div>` : '');
      body = group('mine', 'Your uploads', mine) + group('book', 'From your book', book);
    }
    return `
      <div class="cv-cap">UPLOAD</div>
      ${n != null ? `<p class="ape-count cv-mono" data-ape-count>${n.toLocaleString('en-US')} of 600 pictures</p>` : ''}
      ${askHtml(E)}
      ${body}
      ${uploadFormHtml(E)}
      <p class="cv-help cv-help-sm">The same uploads as 09 Cover: one list for your covers and A+. Pixabay and Unsplash pictures you saved in 09 Cover are here too. Searching for them stays in 09 Cover.</p>`;
  }
  /** Upload image (99e card 13): the 2 ticks, the button, and what went wrong. */
  function uploadFormHtml(E) {
    const u = E.up, both = u.rights && u.words, busy = !!E.img.busy, e = u.err && !busy ? A.own.errorOf(u.err) : null;
    const buttons = !e ? '' : e.uploads ? '<button type="button" class="cv-sbtn" data-k="up-open" data-ape-open-uploads>Open Uploads</button>'
      : u.err === 'upload' ? '<button type="button" class="cv-sbtn" data-k="up-again" data-ape-up-again>Try again</button>' : '';
    return `<div class="ape-upform">
        ${A.own.tickHtml('data-ape-rights', 'up-rights', A.own.WORDS.rights, u.rights)}${A.own.tickHtml('data-ape-nowords', 'up-words', A.own.WORDS.noWords, u.words)}
        <button type="button" class="ape-upload" data-k="upload" data-ape-upload${both && !busy ? '' : ' aria-disabled="true"'}${both ? '' : ' aria-describedby="ape-up-both"'}>Upload image</button>
        <input type="file" class="sr-only" accept="image/jpeg,image/png" tabindex="-1" aria-label="Upload image" data-ape-file>
        ${both ? '' : `<p class="cv-help cv-help-sm" id="ape-up-both">${A.own.WORDS.both}</p>`}
        ${busy ? `<p class="apc-busy" data-ape-up-busy><span class="spinner" aria-hidden="true"></span><span>Uploading ${esc(u.file ? u.file.name : 'your picture')}…</span></p>` : ''}
        ${e ? A.own.errHtml('data-ape-up-err', e, buttons) : ''}</div>`;
  }
  /** STOP 0b: a picture picked from the list has its rights already, and is asked for its "no words" tick once. */
  function askHtml(E) {
    const row = E.up.ask;
    if (!row) return '';
    return `<div class="ape-ask" data-ape-ask role="group" aria-label="${esc(C.images.nameOf(row))}"><p class="ape-uph">${esc(C.images.nameOf(row))}</p>
      ${A.own.tickHtml('data-ape-ask-words', 'ask-words', A.own.WORDS.noWords, E.up.askWords)}
      <div class="ape-ask-acts"><button type="button" class="cv-sbtn" data-k="ask-cancel" data-ape-ask-cancel>Cancel</button>
        <button type="button" class="cv-sbtn" data-k="ask-go" data-ape-ask-go${E.up.askWords ? '' : ' aria-disabled="true"'}>${E.replaceId != null ? 'Replace picture' : 'Add picture'}</button></div></div>`;
  }
  function focusPanel(E, k) { const n = E.live() && E.root.querySelector(`[data-panel] [data-k="${CSS.escape(k)}"]`); if (n) n.focus(); }

  function pickUpload(E, row) {
    if (row.source !== 'book' && !A.own.confirmed.has(row.id) && !E.o.hooks.ticked(row.id)) {
      E.up.ask = row; E.up.askWords = false;
      renderPanel(E);
      focusPanel(E, 'ask-words');
      E.o.hooks.say('One tick is needed: there are no words on this picture.');
      return;
    }
    E.up.ask = null;
    C.images.adopt(E, row);
    E.o.hooks.say(`${C.images.nameOf(row)} added.`);
  }

  /** 09's own path (readPicture, uploadCoverAsset, a new layer or the replaced one), with 99e's words for its errors. */
  async function uploadFile(E, file) {
    const u = E.up;
    if (!file || E.img.busy) return;
    if (!(u.rights && u.words)) { E.o.hooks.say(A.own.WORDS.both); return; }
    if (E.replaceId == null && E.cover.layers.length >= M().CAPS.layers) { capNote(E, true); return; }
    u.file = file; u.err = null;
    E.img.rights = true; E.img.err = '';
    E.o.hooks.say(`Uploading ${file.name}…`);
    u.before = new Set(rowsOf(E).map((r) => r.id));   // takeFile puts the picture on the board itself: tickOf knows it by this
    await C.images.takeFile(E, file);
    u.before = null;
    if (!E.live()) return;
    if (E.img.err) {
      const T = C.imagePrep.E16_TEXT;
      u.err = Object.keys(T).find((k) => T[k] === E.img.err) || 'upload';
    } else {
      const row = Array.isArray(E.uploads) ? E.uploads[0] : E.data.assets.at(-1);   // images.remember put it there
      A.own.confirmed.add(row.id);
      E.o.hooks.added(row);
      u.file = null;
      E.o.hooks.say(`${C.images.nameOf(row)} added.`);
    }
    renderPanel(E);
    if (E.panel === 'upload' && document.activeElement === document.body) focusPanel(E, u.err === 'upload' ? 'up-again' : u.err === 'full' ? 'up-open' : 'upload');
  }
  function onFile(E, e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    e.target.value = '';
    uploadFile(E, f);
  }
  function onPanelChange(E, e) {
    const t = e.target;
    if (t.matches('[data-ape-file]')) { onFile(E, e); return; }
    if (t.matches('[data-ape-rights]')) E.up.rights = t.checked;
    else if (t.matches('[data-ape-nowords]')) E.up.words = t.checked;
    else if (t.matches('[data-ape-ask-words]')) E.up.askWords = t.checked;
    else return;
    renderPanel(E);
  }

  function tile(E, r) {
    const p = E.pics.get(r.id), name = C.images.nameOf(r);
    const what = E.replaceId != null ? 'Replace with' : 'Add';
    const thumb = p && p.thumb ? `<img class="cv-uptile-img${r.transparent ? ' is-clear' : ''}" src="${p.thumb}" alt="">`
      : `<span class="cv-uptile-img cv-uptile-wait">${p && p.st === 'failed' ? 'Did not load' : 'Loading…'}</span>`;
    return `<button type="button" class="cv-uptile ape-uptile" data-k="up-${esc(r.id)}" data-add-asset="${esc(r.id)}" aria-label="${esc(`${what} ${name}`)}" title="${esc(name)}">${thumb}</button>`;
  }

  function colorsPanelHtml(E) {
    const t = pickTarget(E), title = TARGET_TITLE[t];
    const help = t === 'bg' ? '<p class="cv-help">Pick a layer on the picture or in Layers to color it. With nothing selected, the picker colors the picture’s background.</p>'
      : '<p class="cv-help">Press Escape, or a free spot of the picture, to color the background instead.</p>';
    return `
      <div class="cv-cap">COLORS</div>
      ${help}
      <div class="ape-pk" role="group" aria-label="${esc(title)}" data-picker>${C.picker.html(E.pk, { title, cur: colorOf(E, t) })}</div>
      <p class="cv-help cv-help-sm">Drag in the square, set the hue, type a hex, or pick a color from the screen. Recent keeps the colors you used, so the five pictures look like one set.</p>`;
  }
  const TARGET_TITLE = { bg: 'Background color', color: 'Text color', fill: 'Fill color', bcolor: 'Border color' };
  /** What the Colors panel colors: the selected text, shape or picture border; else the background. */
  function pickTarget(E) {
    const l = E.selLayer();
    if (!l || E.multi.length > 1 || M().isMarker(l)) return 'bg';
    return l.type === 'text' ? 'color' : l.type === 'shape' ? 'fill' : 'bcolor';
  }

  function onPanelClick(E, e) {
    const b = e.target.closest('button');
    if (!b || b.getAttribute('aria-disabled') === 'true') return;
    if (b.dataset.apeCover) { addCover(E, b.dataset.apeCover); return; }
    if (b.dataset.apeWords) { addWords(E, b.dataset.apeWords); return; }
    if (b.hasAttribute('data-ape-up-retry')) { loadUploads(E, true); return; }
    if (b.dataset.addAsset && E.panel === 'upload') {
      const row = Array.isArray(E.uploads) ? E.uploads.find((r) => r.id === b.dataset.addAsset) : null;
      if (row) pickUpload(E, row);
      return;
    }
    if (b.hasAttribute('data-ape-upload')) {
      // The panel may be drawn again while the computer's file window is open (a thumbnail came in): the field that
      // opened it is then off the page, so it is listened to itself. onFile empties it, so a file is taken once.
      const f = E.root.querySelector('[data-ape-file]');
      f.addEventListener('change', (ev) => onFile(E, ev), { once: true });
      f.click();
      return;
    }
    if (b.hasAttribute('data-ape-up-again')) { uploadFile(E, E.up.file); return; }
    if (b.hasAttribute('data-ape-open-uploads')) { E.o.hooks.openUploads(); return; }
    if (E.up.ask && (b.hasAttribute('data-ape-ask-go') || b.hasAttribute('data-ape-ask-cancel'))) {
      const row = E.up.ask;
      E.up.ask = null;
      if (b.hasAttribute('data-ape-ask-go')) { A.own.confirmed.add(row.id); pickUpload(E, row); } else renderPanel(E);
      focusPanel(E, `up-${row.id}`);
    }
  }

  /* ── The right panel (99b): the text layer, its rules, the phone view ── */

  function asideHtml(E) {
    const l = E.selLayer(), text = l && l.type === 'text' && E.multi.length < 2 ? l : null;
    const phone = `<div class="ape-phone-wrap"><h3 class="ape-ah" data-ape-phone-h>Phone view</h3>
      <div class="ape-phone" data-ape-phone style="--ape-ratio:${E.W} / ${E.H}"><canvas class="ape-phone-cv" width="${PHONE_W}" height="${Math.round(E.H * PHONE_W / E.W)}" aria-hidden="true"></canvas><div class="ape-phone-marks" data-ape-marks></div></div>
      <p class="cv-help cv-help-sm" data-ape-phone-hint>About the size a phone shows it.</p></div>`;
    if (!text) return phone;
    const fam = C.fonts.families().find((f) => f.family === text.font), weights = fam ? fam.weights : [400];
    const px = shownPx(text), low = small(text);
    const look = E.o.look ? E.o.look.colors.slice(0, 6) : [];
    const finds = findingsOf(E, text);
    return `<div class="ape-textpanel" data-ape-textpanel>
      <h2 class="ape-cap">Text layer</h2>
      <div class="ape-field"><span class="ape-fl">Font</span>
        <button type="button" class="ape-fontbtn" data-k="font" data-act="fonts" aria-expanded="${E.menu === 'fonts'}" aria-label="Font: ${esc(text.font)}">${esc(text.font)}</button>
        ${E.fontBusy ? `<span class="cv-status" role="status">Loading ${esc(E.fontBusy)}…</span>` : ''}${E.fontErr ? `<span class="cv-status is-error" role="alert">${esc(E.fontErr)}</span>` : ''}
        ${E.menu === 'fonts' ? C.text.fontsHtml(E, text) : ''}</div>
      <div class="ape-two">
        <div class="ape-field"><span class="ape-fl">Size</span><div class="ape-size"${low ? ' data-small' : ''}>
          <button type="button" class="ape-size-b" data-k="size-down" data-act="size-down" aria-label="Smaller">−</button><span class="ape-size-v" data-ape-size aria-live="polite">${px} px</span><button type="button" class="ape-size-b" data-k="size-up" data-act="size-up" aria-label="Bigger">+</button></div></div>
        <label class="ape-field"><span class="ape-fl">Weight</span><span class="cv-selwrap"><select class="cv-select" data-k="weight" data-act="weight">
          ${weights.map((w) => `<option value="${w}"${w === text.weight ? ' selected' : ''}>${C.text.WEIGHT[w] || w}</option>`).join('')}</select></span></label>
      </div>
      ${low ? `<div class="ape-note" data-ape-small-note role="status">${ICON.warn}<div><p class="ape-note-t">Too small on phones</p><p>KDP rejects text that phones can’t read. Use 28 px or more.</p>
        <button type="button" class="cv-sbtn ape-note-b" data-k="make28" data-ape-make28>Make it 28 px</button></div></div>` : ''}
      <div class="ape-field"><span class="ape-fl" id="ape-case-l">Letter case</span>
        <div class="ape-seg" role="group" aria-labelledby="ape-case-l">${caseButtons(text.text)}</div>
        <p class="cv-help cv-help-sm" data-ape-case-hint>No all-caps option: KDP can reject strings of all-caps text.</p></div>
      <div class="ape-field"><span class="ape-fl">Color${look.length ? ' · from your cover' : ''}</span>
        <div class="ape-sws">${look.map((h) => `<button type="button" class="cv-sw ape-sw${h === text.color ? ' is-on' : ''}" data-k="sw-${h}" data-ape-swatch="${h}" aria-label="${h}" aria-pressed="${h === text.color}" style="--sw:${h}"></button>`).join('')}
          <button type="button" class="cv-sbtn" data-k="more-colors" data-ape-color>More colors</button></div></div>
      ${finds.length ? `<div class="ape-field"><span class="ape-fl">KDP’s A+ rules</span><ul class="ape-finds">${finds.map((f) => `<li class="ape-find" data-ape-finding data-level="${f.level}">${f.level === 'red' ? ICON.err : ICON.warn}<span><strong>${esc(f.title)}</strong> ${esc(f.words)}</span></li>`).join('')}</ul></div>` : ''}
    </div>${phone}`;
  }

  /** The A+ rules on this text layer (kdpAplusRules.check on this module, with the text sizes in px). */
  function findingsOf(E, l) {
    const mod = Object.assign({}, E.o.module, { pics: [Object.assign({}, E.o.pic, { layers: E.cover.layers, bg: E.cover.bg })] });
    const px = {};
    for (const x of E.cover.layers) if (x.type === 'text') px[x.id] = M().textPx(x);
    const facts = Object.assign({}, E.o.rulesFacts(), { pictures: { [E.o.pic.id]: { px } } });
    let all = [];
    try { all = R().check([mod], facts); } catch (e) { return []; }
    const title = new Map(R().RULES.map((r) => [r.code, r.title]));
    return all.filter((f) => f.layer === l.id).map((f) => ({ level: f.level, title: title.get(f.rule) || f.rule, words: f.words.replace(/^Module \d\d picture( \d)?: /, '') }));
  }

  const shownPx = (l) => Math.round(M().textPx(l));
  const small = (l) => Math.round(M().textPx(l) * 10) / 10 < R().LIMITS.textPx;

  function onAsideClick(E, e) {
    const b = e.target.closest('button');
    if (!b) return;
    const l = E.selLayer(); if (!l || l.type !== 'text') return;
    if (b.hasAttribute('data-ape-make28')) { E.patchLayer(l.id, { size: M().MIN_PT }); E.o.hooks.say('The text is 28 px now.'); focusAside(E, 'size-up'); return; }
    if (b.dataset.apeCase) { E.patchLayer(l.id, { text: letterCase(l.text, b.dataset.apeCase), caps: false, ls: 0 }); focusAside(E, b.dataset.k); return; }
    if (b.dataset.apeSwatch) { E.pk.recent = C.picker.remember(E.pk.recent, b.dataset.apeSwatch); E.patchLayer(l.id, { color: b.dataset.apeSwatch }); focusAside(E, b.dataset.k); return; }
    if (b.hasAttribute('data-ape-color')) showPanel(E, 'colors');
  }
  function focusAside(E, k) { const n = E.root && E.root.querySelector(`[data-ape-aside] [data-k="${CSS.escape(k)}"]`); if (n) n.focus({ preventScroll: true }); }

  /* ── Bars: 09's, with what A+ does not offer left out (99e card 17) ── */

  const KEEP = {
    image: ['crop', 'replace', 'iadjust', 'op', 'iborder', 'arr', 'del'],
    marker: ['op', 'arr', 'del'],
    shape: ['shape', 'sfill', 'stroke', 'op', 'arr', 'del'],
    icon: ['sfill', 'stroke', 'op', 'arr', 'del'],
    text: ['edit', 'al', 'ac', 'ar', 'op', 'arr', 'del'],
    multi: ['al-left', 'al-hcenter', 'al-right', 'dist-h', 'm-del', 'm-done']
  };
  function barKind(E) {
    if (E.multi.length > 1) return 'multi';
    const l = E.selLayer(); if (!l) return null;
    if (M().isMarker(l)) return 'marker';
    if (l.type === 'image') return E.cropping === l.id ? 'crop' : 'image';
    if (l.type === 'shape') return l.kind === 'icon' || l.kind === 'path' ? 'icon' : 'shape';
    return 'text';
  }
  function barHtml(E, kind) {
    if (!kind) return '';
    // The cover picture has only a marker's keys: 09's picture bar reads it with a picture's defaults (only Opacity,
    // Order and Remove are kept).
    const asPic = kind === 'marker' ? Object.assign(Object.create(E), { selLayer: () => Object.assign(C.model.newImage({ name: 'Your cover', natW: 2, natH: 3 }, E.geo(), E.sel), E.selLayer()) }) : E;
    const raw = kind === 'multi' ? C.multi.barHtml(E) : kind === 'text' ? C.text.barHtml(E) : kind === 'shape' || kind === 'icon' ? C.shapesUi.barHtml(E) : C.images.barHtml(asPic);
    if (kind === 'crop') return raw;
    const t = document.createElement('template');
    t.innerHTML = raw;
    const keep = KEEP[kind], kids = [...t.content.children], pops = kids.filter((n) => n.classList.contains('cv-pop'));
    const out = keep.map((k) => kids.find((n) => n.getAttribute('data-k') === k)).filter(Boolean);
    for (const n of out) {
      if (n.getAttribute('data-k') === 'arr') { n.lastChild.textContent = n.lastChild.textContent.replace('Arrange', 'Order'); }
      if (n.getAttribute('data-k') === 'del') n.setAttribute('aria-label', 'Remove');
      if (n.getAttribute('data-k') === 'm-del') n.textContent = 'Remove';
      if (n.getAttribute('data-k') === 'dist-h') { n.lastChild.textContent = 'Space evenly'; }
      if (n.getAttribute('data-k') === 'al-hcenter') { n.setAttribute('aria-label', 'Align center'); n.setAttribute('title', 'Align center'); }   // 99e card 17's words
    }
    for (const p of pops) { if (p.getAttribute('aria-label') === 'Arrange') p.setAttribute('aria-label', 'Order'); }
    const box = document.createElement('div');
    if (kind === 'multi') { const nEl = kids.find((n) => n.classList.contains('cv-multi-n')); if (nEl) box.append(nEl); }
    if (kind === 'marker') box.insertAdjacentHTML('beforeend', '<span class="cv-shname" title="The cover, drawn from 09 Cover">Your cover</span>');
    for (const n of out) { if (n.getAttribute('data-k') === 'arr' || n.getAttribute('data-k') === 'm-del') box.insertAdjacentHTML('beforeend', '<span class="cv-grow"></span>'); box.append(n); }
    for (const p of pops) box.append(p);
    // one spacer at most
    const grows = box.querySelectorAll(':scope > .cv-grow'); for (let i = 1; i < grows.length; i++) grows[i].remove();
    return box.innerHTML;
  }

  function renderBars(E) {
    if (!E.live() || E.status !== 'ready') return;
    const tb = E.root.querySelector('[data-textbar]');
    const kind = barKind(E), html = barHtml(E, kind);
    keepFocus(tb, () => { tb.innerHTML = html; });
    tb.hidden = !html;
    tb.setAttribute('aria-label', kind === 'multi' ? 'Several layers selected' : kind === 'shape' || kind === 'icon' ? 'Selected shape' : kind === 'image' || kind === 'marker' ? 'Selected picture' : kind === 'crop' ? 'Crop the picture' : 'Selected text');
    const pk = tb.querySelector('[data-picker]');
    if (pk) C.picker.bind(pk, E.pk, pickerApi(E));
    const aside = E.root.querySelector('[data-ape-aside]');
    keepFocus(aside, () => { aside.innerHTML = asideHtml(E); });
    if (E.menu === 'fonts') { const on = aside.querySelector('.cv-font.is-on'); if (on && !E.fontScrolled) { on.scrollIntoView({ block: 'nearest' }); E.fontScrolled = true; } }
    paintPhone(E);
    const z = E.root.querySelector('[data-ape-zoom]');
    if (z) z.textContent = `${E.W} × ${E.H} · ${Math.round(E.view.z * 100)}%`;
    renderUndo(E);
  }

  function renderMenu(E) {
    const host = E.root && E.root.querySelector('[data-lmenu-host]');
    if (host) host.innerHTML = E.panel === 'layers' ? C.layersPanel.menuHtml(E) : '';
  }

  /** The banners of 99e card 18: offline, not saved, and what did not load. */
  function renderBanners(E) {
    if (!E.live() || E.status !== 'ready') return;
    const el = E.root.querySelector('[data-ape-banners]');
    const s = E.saveState, out = [];
    if (s === 'offline') out.push(`<div class="ape-ban" data-ape-banner="offline" data-level="warn" role="status">${ICON.warn}<div><p class="ape-ban-t">You are offline</p><p>Editing works. Saving waits until you are back online.</p></div></div>`);
    if (s === 'error') out.push(`<div class="ape-ban" data-ape-banner="error" data-level="warn" role="alert">${ICON.warn}<div><p class="ape-ban-t">Not saved</p><p>Your last change is not saved yet. Check your connection, then press Retry.</p>
      <button type="button" class="cv-sbtn" data-k="ban-retry" data-ape-retry>Retry</button></div></div>`);
    if (R().MODULES[E.o.module.type].noText && E.cover.layers.some((l) => l.type === 'text' && !l.hidden && !l.noExport && String(l.text || '').trim())) {
      out.push(`<div class="ape-ban" data-ape-banner="nowords" data-level="error" role="alert">${ICON.err}<div><p class="ape-ban-t">No words on this picture</p><p>KDP does not allow text on Three Images or Overlay pictures. Put the words in the caption or the overlay box.</p></div></div>`);
    }
    if (ownState(E) === 'missing') out.push(`<div class="ape-ban" data-ape-banner="gone" data-level="warn" role="status">${ICON.warn}<div><p class="ape-ban-t">This picture was removed</p><p>Its file is gone from Uploads. Press Done, then choose another one with Change picture.</p></div></div>`);
    const failed = ownState(E) === 'failed' || E.cover.layers.some((l) => l.type === 'image' && !M().isMarker(l) && ['failed', 'missing'].includes(C.images.state(E, l)));
    const words = [];
    if (failed || E.loadErr.cover) words.push(failed ? 'The picture did not load.' : 'Your cover’s picture did not load.');
    if (E.loadErr.fonts.length) words.push(`A font did not load: ${E.loadErr.fonts.join(', ')}. The text shows in a stand-in font.`);
    if (words.length) out.push(`<div class="ape-ban" data-ape-banner="load" data-level="error" role="alert">${ICON.err}<div><p class="ape-ban-t">Something did not load</p><p>${esc(words.join(' '))} Check your connection, then try again.</p>
      <button type="button" class="cv-sbtn" data-k="ban-reload" data-ape-reload>Try again</button></div></div>`);
    const html = out.join('');
    if (E.banners === html && el.childElementCount === out.length) return;   // an alert is said once, not after every change
    E.banners = html;
    keepFocus(el, () => { el.innerHTML = html; });
    root.requestAnimationFrame(() => { if (E.live()) refit(E); });   // one frame on: the layer's bar is there too
  }
  function onBannerClick(E, e) {
    if (e.target.closest('[data-ape-retry]')) { E.o.hooks.retry(); return; }
    if (e.target.closest('[data-ape-reload]')) reload(E);
  }
  async function reload(E) {
    for (const [id, p] of E.pics) if (p.st === 'failed' || p.st === 'missing') E.pics.delete(id);
    E.loadErr = { pics: false, fonts: [], cover: false };
    await loadAll(E);
    if (!E.live()) return;
    C.images.loadUsed(E);
    if (E.own) C.images.ensure(E, E.own);
    E.view_.sync(); renderBars(E); renderBanners(E);
  }

  /** The header's Undo and Redo (99b), drawn by the page in the view slot. */
  function renderUndo(E) {
    const slot = root.document.querySelector('[data-view-save]');
    if (!slot) return;
    for (const [k, on] of [['undo', E.hist.canUndo()], ['redo', E.hist.canRedo()]]) {
      const b = slot.querySelector(`[data-ape-${k}]`);
      if (b) b.setAttribute('aria-disabled', String(!on));
    }
  }

  function keepFocus(el, fn) {
    const a = document.activeElement;
    const k = a && el.contains(a) ? a.getAttribute('data-k') : null;
    const selStart = k && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null;
    fn();
    if (!k) return;
    const n = el.querySelector(`[data-k="${CSS.escape(k)}"]`);
    if (n) { n.focus({ preventScroll: true }); if (selStart && n.setSelectionRange) try { n.setSelectionRange(selStart[0], selStart[1]); } catch (e) { /* not a text field */ } }
  }

  /* ── Changes (09's commit) ── */

  const textH = (l) => C.textlayout.height(l);

  /** The uploads the editor knows: Uploads when it is listed, and the page's own rows. */
  const rowsOf = (E) => (Array.isArray(E.uploads) ? E.uploads : []).concat((E.data && E.data.assets) || []);
  /** When the writer said there are no words on this upload: the page's time, or now for one said in this visit.
      Null: a page of the book (never asked), or a picture that was never asked about. */
  function tickOf(E, asset) {
    const row = rowsOf(E).find((r) => r.id === asset);
    if (!row || row.source === 'book') return null;
    const now = A.own.confirmed.has(asset) || (E.up.before && !E.up.before.has(asset));
    return E.o.hooks.ticked(asset) || (now ? new Date().toISOString() : null);
  }
  /** Part 9: a picture layer that is new, or shows another file (Replace), gets that file's tick, or none. */
  function ticksOn(E, layers, before) {
    const was = new Map(before.map((l) => [l.id, l.asset]));
    return layers.map((l) => {
      if (l.type !== 'image' || M().isMarker(l) || !l.asset || was.get(l.id) === l.asset) return l;
      const next = Object.assign({}, l), at = tickOf(E, l.asset);
      if (at) next.no_words_at = at; else delete next.no_words_at;
      return next;
    });
  }

  function commit(E, next, bg, act, opt) {
    const prev = { layers: E.cover.layers, bg: E.cover.bg, layout: null };
    if (next === prev.layers && bg === prev.bg) return false;
    if (next.length > prev.layers.length && next.length > M().CAPS.layers) { capNote(E, true); return false; }
    if (E.capMsg) capNote(E, false);
    const layers = next === prev.layers ? next : ticksOn(E, next, prev.layers);
    E.hist.change(prev, act || null);
    E.cover = Object.assign({}, E.cover, { layers, bg });
    afterChange(E, act, opt);
    writeBack(E);
    return true;
  }
  function capNote(E, on) {
    E.capMsg = on ? `The picture is full: it holds ${M().CAPS.layers} layers at most. Remove a layer, then add again.` : null;
    const n = E.root.querySelector('[data-capnote]'); if (!n) return;
    n.hidden = !E.capMsg;
    n.innerHTML = E.capMsg ? `${ICON.warn}<span>${esc(E.capMsg)}</span>` : '';
  }
  function afterChange(E, act, opt) {
    const o = opt || {};
    if (E.cropping != null) { const c = E.cover.layers.find((l) => l.id === E.cropping); if (!c || c.lock || c.hidden) { E.cropping = null; if (!act) o.bars = true; } }
    if (act) { E.view_.paint(); paintPhone(E); return; }
    if (o.overlay === false) { E.view_.paint(); E.view_.syncSelBox(); } else E.view_.sync();
    if (o.bars !== false) renderBars(E); else { paintPhone(E); renderUndo(E); }
    renderBanners(E);
    if (o.panel !== false) renderPanel(E);
  }
  /** The edited picture goes back to the page (0043's keys; made.key kept), which saves it with the rev. */
  function writeBack(E) {
    const layers = E.cover.layers.map((l) => M().readLayer(l)).filter(Boolean);
    E.o.hooks.changed({ layers, bg: E.cover.bg }, E.uploads);
  }

  function patchLayer(E, id, patch, act, opt) {
    commit(E, E.cover.layers.map((l) => (l.id === id ? Object.assign({}, l, patch) : l)), E.cover.bg, act, opt);
  }
  function commitLayers(E, layers, act) {
    const ids = layers.map((l) => l.id);
    E.multi = E.multi.filter((id) => ids.includes(id));
    if (E.sel != null && !ids.includes(E.sel)) E.sel = null;
    return commit(E, layers, E.cover.bg, act || null);
  }
  const selIds = (E) => (E.multi.length ? E.multi.slice() : E.sel != null ? [E.sel] : []);

  function addLayer(E, L) {
    if (!commit(E, E.cover.layers.concat([L]), E.cover.bg, null, { bars: false })) return;
    E.sel = L.id; E.multi = []; E.editing = null; E.menu = null; E.cropping = null;
    C.images.ensure(E, L);
    E.view_.sync(); renderBars(E);
    const hit = E.root.querySelector(`[data-hit="${CSS.escape(String(L.id))}"]`);
    if (hit) hit.focus({ preventScroll: true });
    sayLayer(E, L, 'Added');
  }
  async function withFace(E, family, weight) {
    const w = C.fonts.snap(family, weight) || weight;
    const f = C.fonts.face(family, w);
    if (f && C.fonts.loaded(f)) return w;
    E.fontBusy = family; E.fontErr = null; renderBars(E);
    try { await C.fonts.load(family, w); if (!E.live()) return null; E.fontBusy = null; return w; }
    catch (e) { if (!E.live()) return null; E.fontBusy = null; E.fontErr = `Could not load ${family}. Check your connection and try again.`; renderBars(E); return null; }
  }

  /** A text in the middle of the picture: the cover's faces, 28 px or more (phones). */
  const PRESET = { heading: { px: 44, w: 700, face: 'title', text: 'Your heading' }, sub: { px: 34, w: 640, face: 'body', bold: 600, text: 'Your subheading' }, body: { px: 28, w: 600, face: 'body', text: 'Your text' } };
  async function newText(E, text, p, src) {
    const look = E.o.look, face = look ? look[p.face] : { font: p.face === 'title' ? 'Source Serif 4' : 'IBM Plex Sans', weight: p.face === 'title' ? 700 : 400 };
    const w = await withFace(E, face.font, p.bold || face.weight);
    if (w == null || !E.live()) return null;
    const L = C.model.newText('heading', 0, E.geo(), C.model.nextId(E.cover.layers));
    Object.assign(L, { text, src: src || null, font: face.font, weight: w, size: Math.max(M().MIN_PT, Math.round(p.px / M().PT * 10) / 10), w: Math.min(p.w, E.W - 2 * TEXT_EDGE), color: inkOn(E.cover.bg), align: 'center', caps: false, ls: 0 });
    L.x = (E.W - L.w) / 2;
    L.y = Math.max(0, (E.H - textH(L)) / 2);
    return L;
  }
  async function addText(E, kind) {
    const p = PRESET[kind]; if (!p) return;
    const L = await newText(E, p.text, p);
    if (L) addLayer(E, L);
  }
  async function addWords(E, key) {
    const words = bookWords(E, key); if (!words) return;
    const p = key === 'title' ? PRESET.heading : key === 'subtitle' || key === 'pen' ? PRESET.sub : Object.assign({}, PRESET.body, { w: key === 'chapters' ? 640 : 760 });
    const L = await newText(E, words, p, null);
    if (L) addLayer(E, L);
  }
  function addCover(E, look) {
    if (!E.o.facts.cover) return;
    const { w, h } = COVER_BOX[look];
    const L = M().marker(C.model.nextId(E.cover.layers), look, { x: (E.W - w) / 2, y: (E.H - h) / 2, w, h });
    if (!E.coverImgs && E.o.facts.cover) {
      C.images.full({ data: { assets: (E.data && E.data.assets) || [] } }, E.o.facts.cover.layers)
        .then((r) => { if (E.live()) { E.coverImgs = r; E.view_.paint(); paintPhone(E); } else r.close(); }, () => { if (E.live()) { E.loadErr.cover = true; renderBanners(E); } });
    }
    addLayer(E, L);
  }
  function addShape(E, kind) {
    const L = Object.assign({ id: C.model.nextId(E.cover.layers) }, C.shapes.defaults(kind, E.geo()), C.model.common());
    addLayer(E, C.model.shapeLayer(L.id, L));
  }
  function addIcon(E, row) {
    const id = C.model.nextId(E.cover.layers);
    addLayer(E, C.model.shapeLayer(id, Object.assign({}, C.shapes.iconDefaults(row, E.geo()), C.model.common())));
  }
  async function pickFont(E, family, weight) {
    const l = E.selLayer(); if (!l) return;
    const id = l.id;
    const w = await withFace(E, family, weight || l.weight);
    if (w == null || !E.live()) return;
    if (!E.cover.layers.some((x) => x.id === id)) { renderBars(E); return; }
    E.menu = null;
    patchLayer(E, id, { font: family, weight: w });
  }
  function arrange(E, mode) {
    const l = E.selLayer(); if (!l) return;
    commit(E, C.model.arrange(E.cover.layers, l.id, mode, textH), E.cover.bg, null);
    E.menu = null; renderBars(E);
  }
  function dupId(E, id) {
    const r = C.model.dup(E.cover.layers, id, C.model.nextId(E.cover.layers));
    if (r.layers.length > M().CAPS.layers) { capNote(E, true); return; }
    E.sel = r.sel; E.multi = []; E.layerMenu = null; E.menu = null; E.cropping = null;
    commit(E, r.layers, E.cover.bg, null);
  }
  function removeIds(E, ids) {
    if (!ids.length) return;
    E.sel = null; E.multi = []; E.editing = null; E.menu = null; E.layerMenu = null; E.renaming = null; E.cropping = null;
    if (ids.includes(E.replaceId)) E.replaceId = null;
    commit(E, C.model.remove(E.cover.layers, ids), E.cover.bg, null);
    E.view_.sync(); renderBars(E);
    E.o.hooks.say(ids.length > 1 ? `${ids.length} layers removed.` : 'Layer removed.');
    if (document.activeElement === document.body) { const first = E.root.querySelector('[data-hit]') || E.root.querySelector('[data-canvas]'); if (first) first.focus({ preventScroll: true }); }
  }

  /* ── Selection ── */

  const kindWord = (l) => (M().isMarker(l) ? 'cover picture' : l.type === 'text' ? 'text' : l.type === 'image' ? 'picture' : l.kind === 'icon' ? 'icon' : 'shape');
  function sayLayer(E, l, verb) { E.o.hooks.say(`${verb ? `${verb}: ` : 'Selected: '}${kindWord(l)}, ${C.names.layerName(l)}.`); }
  function selected(E) {
    if (E.multi.length > 1) E.o.hooks.say(`Selected: ${E.multi.length} layers.`);
    else { const l = E.selLayer(); if (l) sayLayer(E, l); else E.o.hooks.say('Nothing selected.'); }
  }
  function select(E, id, opt) {
    if (E.sel === id && !E.multi.length) return;
    if (E.editing != null && E.editing !== id) stopEdit(E, false);
    E.sel = id; E.multi = []; E.menu = null; E.fontScrolled = false; E.fontErr = null;
    if (E.cropping != null && E.cropping !== id) E.cropping = null;
    E.view_.sync();
    renderBars(E); syncPanelSel(E);
    selected(E);
    if (opt && opt.keepFocus && id != null) { const hit = E.root.querySelector(`[data-hit="${CSS.escape(String(id))}"]`); if (hit) hit.focus({ preventScroll: true }); }
  }
  function selectIds(E, ids) {
    const list = [...new Set(ids)].filter((id) => E.cover.layers.some((l) => l.id === id));
    if (E.editing != null) stopEdit(E, false);
    if (list.length === 1) { E.sel = list[0]; E.multi = []; } else { E.sel = null; E.multi = list.length > 1 ? list : []; }
    if (E.cropping != null && E.cropping !== E.sel) E.cropping = null;
    E.menu = null; E.fontScrolled = false; E.fontErr = null;
    E.view_.sync(); renderBars(E); syncPanelSel(E);
    selected(E);
  }
  function syncPanelSel(E) {
    if (E.panel === 'layers' && E.renaming == null && !E.layerMenu) C.layersPanel.syncSel(E.root.querySelector('[data-panel]'), E);
    else if (E.panel === 'layers' || E.panel === 'colors') { if (E.panel === 'colors') openPicker(E, pickTarget(E)); renderPanel(E); }
  }
  function toggleSel(E, id) {
    const cur = selIds(E), i = cur.indexOf(id);
    if (i >= 0) cur.splice(i, 1); else cur.push(id);
    selectIds(E, cur);
  }

  function startRename(E, id) {
    if (E.panel !== 'layers') showPanel(E, 'layers');
    E.renaming = id; E.layerMenu = null;
    renderPanel(E); renderMenu(E);
    const n = E.root.querySelector(`[data-rename="${CSS.escape(String(id))}"]`);
    if (n) { n.focus({ preventScroll: true }); n.select(); }
  }
  function endRename(E, value, refocus) {
    const id = E.renaming; if (id == null) return;
    E.renaming = null;
    const l = E.cover.layers.find((x) => x.id === id);
    if (l && value != null) {
      const v = String(value).replace(/\s+/g, ' ').trim().slice(0, C.model.CAPS.label);
      const auto = C.names.layerName(Object.assign({}, l, { label: null }));
      const label = v && v !== auto ? v : undefined;
      if (label !== l.label) commit(E, E.cover.layers.map((x) => { if (x.id !== id) return x; const y = Object.assign({}, x); if (label) y.label = label; else delete y.label; return y; }), E.cover.bg, null);
      else renderPanel(E);
    } else renderPanel(E);
    if (refocus) { const n = E.root.querySelector(`[data-pick="${CSS.escape(String(id))}"]`); if (n) n.focus({ preventScroll: true }); }
  }
  function openLayerMenu(E, id, btn) {
    if (E.layerMenu && E.layerMenu.id === id) { closeLayerMenu(E, true); return; }
    const Rr = E.root.getBoundingClientRect(), b = btn.getBoundingClientRect();
    const h = 430, y = Math.max(8, Math.min(Rr.height - h - 8, b.top - Rr.top - 8));
    E.layerMenu = { id, x: Math.round(b.right - Rr.left + 22), y: Math.round(y) };
    E.menu = null;
    renderBars(E); renderPanel(E);
    const f = E.root.querySelector('[data-lmenu-pop] [role="menuitem"]'); if (f) f.focus({ preventScroll: true });
  }
  function closeLayerMenu(E, refocus) {
    const m = E.layerMenu; if (!m) return;
    E.layerMenu = null;
    renderMenu(E); renderPanel(E);
    if (refocus) { const b = E.root.querySelector(`[data-lmenu="${CSS.escape(String(m.id))}"]`); if (b) b.focus({ preventScroll: true }); }
  }

  function startEdit(E, id) {
    const l = E.cover.layers.find((x) => x.id === id);
    if (!l || l.type !== 'text' || l.lock) return;
    E.sel = id; E.editing = id; E.menu = null;
    E.view_.sync(); renderBars(E);
  }
  function setText(E, id, text) {
    if (!E.cover.layers.some((x) => x.id === id)) return;
    patchLayer(E, id, { text: text.slice(0, C.model.CAPS.text) }, null, { bars: false, panel: false, overlay: false });
  }
  function stopEdit(E, refocus) {
    const id = E.editing;
    if (id == null) return;
    E.editing = null;
    E.view_.sync();
    renderBars(E); renderPanel(E);
    if (refocus) { const hit = E.root.querySelector(`[data-hit="${CSS.escape(String(id))}"]`); if (hit) hit.focus({ preventScroll: true }); }
  }

  function startCrop(E, id) {
    const l = E.cover.layers.find((x) => x.id === id);
    if (!l || l.type !== 'image' || l.lock || M().isMarker(l)) return;   // the cover picture has no crop
    if (E.editing != null) stopEdit(E, false);
    E.sel = id; E.multi = []; E.menu = null; E.cropping = id;
    E.view_.sync(); renderBars(E);
    const b = E.root.querySelector('.cv-textbar [data-k="crop-zoom"]'); if (b) b.focus({ preventScroll: true });
  }
  function endCrop(E, refocus) {
    if (E.cropping == null) return;
    E.cropping = null;
    E.view_.sync(); renderBars(E);
    if (refocus) { const b = E.root.querySelector('.cv-textbar [data-k="crop"]'); if (b) b.focus({ preventScroll: true }); }
  }
  function movePic(E, dx, dy) {
    const l = E.selLayer(); if (!l || l.type !== 'image' || M().isMarker(l)) return;
    const r = (l.rot || 0) * Math.PI / 180;
    const lx = dx * Math.cos(r) + dy * Math.sin(r), ly = -dx * Math.sin(r) + dy * Math.cos(r);
    const c = C.model.clampPic(Object.assign({}, l, { px: l.px + lx, py: l.py + ly }));
    patchLayer(E, l.id, { px: c.px, py: c.py }, null, { panel: false });
  }

  const histState = (E) => ({ layers: E.cover.layers, bg: E.cover.bg, layout: null });
  function undo(E) { const s = E.hist.undo(histState(E)); if (s) restore(E, s); }
  function redo(E) { const s = E.hist.redo(histState(E)); if (s) restore(E, s); }
  function restore(E, s) {
    E.cover = Object.assign({}, E.cover, { layers: s.layers, bg: s.bg });
    const k = C.history.keepSelection(s, E.sel, E.multi);
    E.sel = k.sel; E.multi = k.multi.length > 1 ? k.multi : []; E.editing = null; E.cropping = null;
    for (const l of s.layers) C.images.ensure(E, l);
    afterChange(E, null);
    writeBack(E);
  }

  /* ── Menus and the color picker ── */

  function closeMenus(E) {
    let changed = false;
    if (E.menu) { E.menu = null; changed = true; }
    if (E.layerMenu) { E.layerMenu = null; renderPanel(E); changed = true; }
    if (changed) renderBars(E);
  }
  function toggleMenu(E, m) {
    // 09's Background "Color" and the text color: the Colors panel (99f) holds the picker in A+.
    if (m === 'bg') { selectIds(E, []); showPanel(E, 'colors'); const f = E.root.querySelector('[data-panel] [data-pk-hex]'); if (f) f.focus({ preventScroll: true }); return; }
    if (m === 'color') { showPanel(E, 'colors'); return; }
    E.menu = E.menu === m ? null : m;
    E.layerMenu = null;
    const l = E.selLayer();
    if (E.menu === 'sfill' && l) openPicker(E, 'fill');
    if (E.menu === 'stroke') openPicker(E, 'scolor');
    if (E.menu === 'iborder') openPicker(E, 'bcolor');
    if (E.menu === 'fonts') E.fontScrolled = false;
    renderBars(E); if (E.panel === 'layers') renderPanel(E);
    const pop = E.root.querySelector('[data-textbar] .cv-pop, [data-ape-aside] .cv-pop');
    if (pop) { const f = pop.querySelector('[data-font-q], [data-pk-sv], input, button[role="menuitem"], .cv-segb.is-on, .cv-swap.is-on'); if (f) f.focus({ preventScroll: true }); }
  }
  function colorOf(E, t) {
    if (t === 'bg') return E.cover.bg;
    const l = E.selLayer(); if (!l) return '#1C1C1A';
    return l[t] || '#1C1C1A';
  }
  function openPicker(E, t, hex) {
    const v = hex || colorOf(E, t), hsv = C.picker.hexToHsv(v);
    Object.assign(E.pk, { target: t, hexDraft: v, sat: hsv.sat, val: hsv.val, hue: hsv.sat > 0 ? hsv.hue : E.pk.hue });
  }
  function applyColor(E, hex) {
    const o = { bars: false, panel: false, overlay: false };
    const t = E.pk.target;
    if (t === 'bg') { commit(E, E.cover.layers, hex, null, o); E.view_.sync(); if (E.panel === 'layers') renderPanel(E); return; }
    const l = E.selLayer(); if (!l) return;
    patchLayer(E, l.id, { [t]: hex }, null, o);
  }
  function pickerApi(E) {
    return {
      set(hex, keep) {
        hex = hex.toUpperCase();
        const hsv = C.picker.hexToHsv(hex);
        Object.assign(E.pk, { hexDraft: hex, sat: hsv.sat, val: hsv.val }, hsv.sat > 0 ? { hue: hsv.hue } : {});
        if (keep) E.pk.recent = C.picker.remember(E.pk.recent, hex);
        applyColor(E, hex); renderBars(E);
        if (E.panel === 'colors') renderPanel(E);
      },
      hsv(h, s, v) {
        const hex = C.picker.hsvToHex(h, s, v);
        Object.assign(E.pk, { hue: h, sat: s, val: v, hexDraft: hex });
        applyColor(E, hex);
        for (const pk of E.root.querySelectorAll('[data-picker]')) C.picker.update(pk, E.pk, hex);
      },
      close() {
        if (E.panel === 'colors' && !E.menu) { showPanel(E, 'layers'); const b = E.root.querySelector('[data-ape-tool="colors"]'); if (b) b.focus({ preventScroll: true }); return; }
        const m = E.menu; E.menu = null; renderBars(E);
        const b = E.root.querySelector(`.cv-textbar [data-k="${MENU_BTN[m] || 'op'}"]`); if (b) b.focus({ preventScroll: true });
      }
    };
  }

  /* ── Keyboard (09's onKeyEvt) ── */

  function bindKeys() {
    if (keyBound) return;
    keyBound = true;
    document.addEventListener('keydown', (e) => {
      const E = open1;
      if (!E || E.status !== 'ready' || !E.live()) return;
      if (document.querySelector('dialog[open]')) return;   // the page's dialogs (two tabs) are modal
      const t = e.target, mod = e.metaKey || e.ctrlKey, k = e.key;
      const inEd = t && t.closest && (t.closest('[data-ape]') || t.closest('[data-view-save]'));
      if (k === 'Escape') {
        if (!inEd && t !== document.body) return;
        if (E.layerMenu) { e.preventDefault(); closeLayerMenu(E, true); return; }
        if (E.menu) { e.preventDefault(); const m = E.menu; E.menu = null; renderBars(E); E.view_.sync(); const b = E.root.querySelector(`[data-k="${MENU_BTN[m] || 'op'}"]`); if (b) b.focus({ preventScroll: true }); return; }
        if (E.cropping != null) { e.preventDefault(); endCrop(E, true); return; }
        if (E.multi.length && !(t && (t.tagName === 'INPUT' || t.tagName === 'SELECT'))) { e.preventDefault(); selectIds(E, []); E.root.querySelector('[data-canvas]').focus({ preventScroll: true }); return; }
        if (E.sel != null && !(t && (t.tagName === 'INPUT' || t.tagName === 'SELECT'))) {
          e.preventDefault();
          const id = E.sel; select(E, null);
          const hit = E.root.querySelector(`[data-hit="${CSS.escape(String(id))}"]`);
          (hit || E.root.querySelector('[data-canvas]')).focus({ preventScroll: true });
        }
        return;
      }
      if (!inEd && t !== document.body) return;
      const typing = t && (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable || (t.tagName === 'INPUT' && !['range', 'checkbox'].includes(t.type)));
      if (typing || (t && t.tagName === 'INPUT' && !(mod && /^[zZyY]$/.test(k)))) return;
      if (mod && (k === 'z' || k === 'Z')) { e.preventDefault(); if (e.shiftKey) redo(E); else undo(E); return; }
      if (mod && (k === 'y' || k === 'Y')) { e.preventDefault(); redo(E); return; }
      if (t && t.closest && t.closest('[data-handle]')) return;   // view.js: arrows resize with a handle focused
      if (mod && (k === 'a' || k === 'A') && !(t && t.closest && t.closest('.cv-textbar'))) { e.preventDefault(); selectIds(E, C.model.selectAll(E.cover.layers)); return; }
      if ((k === 'Delete' || k === 'Backspace') && selIds(E).length && !(t && t.closest && t.closest('.cv-textbar, .cv-tools, [data-ape-aside], [data-view-save]'))) { e.preventDefault(); removeIds(E, selIds(E)); return; }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (d && selIds(E).length && !(t && t.closest && t.closest('.cv-textbar, .cv-panel, .cv-tools, [data-ape-aside], [data-view-save]'))) {
        e.preventDefault();
        if (E.cropping != null && E.cropping === E.sel) movePic(E, d[0] * (e.shiftKey ? 10 : 1), d[1] * (e.shiftKey ? 10 : 1));
        else commit(E, C.model.nudge(E.cover.layers, selIds(E), d[0], d[1], e.shiftKey), E.cover.bg, null, { panel: false });
        if (E.sel != null) { const hit = E.root.querySelector(`[data-hit="${CSS.escape(String(E.sel))}"]`); if (hit && (document.activeElement === document.body || !document.activeElement)) hit.focus({ preventScroll: true }); }
      }
    });
    root.addEventListener('resize', () => { const E = open1; if (E && E.live() && E.status === 'ready') { fitView(E); E.view_.sync(); } });
  }

  /* ── The API that 09's view, bars and panels call ── */

  function api(E) {
    const bars = () => renderBars(E);
    return {
      textH, selLayer: () => (E.cover ? E.cover.layers.find((l) => l.id === E.sel) || null : null),
      select: (id, opt) => select(E, id, opt), startEdit: (id) => startEdit(E, id), stopEdit: (r) => stopEdit(E, r), setText: (id, t) => setText(E, id, t),
      patchLayer: (id, p, act, opt) => patchLayer(E, id, p, act, opt), addText: (k) => addText(E, k), addBook: () => {}, bookWords: (k) => bookWords(E, k),
      pickFont: (f, w) => pickFont(E, f, w), arrange: (m) => arrange(E, m), duplicate: () => { const l = E.selLayer(); if (l) dupId(E, l.id); },
      removeSel: () => removeIds(E, selIds(E)), toggleMenu: (m) => toggleMenu(E, m), toggleTpl: () => {}, closeMenus: () => closeMenus(E),
      commitLayers: (l, act) => commitLayers(E, l, act), setLayer: (id, p) => patchLayer(E, id, p, null), selIds: () => selIds(E), selectIds: (ids) => selectIds(E, ids),
      toggleSel: (id) => toggleSel(E, id), nudgeSel: (dx, dy, s) => commit(E, C.model.nudge(E.cover.layers, selIds(E), dx, dy, s), E.cover.bg, null, { panel: false }),
      removeIds: (ids) => removeIds(E, ids), dupId: (id) => dupId(E, id), arrangeId: (id, m) => commit(E, C.model.arrange(E.cover.layers, id, m, textH), E.cover.bg, null),
      addShape: (k) => addShape(E, k), addIcon: (r) => addIcon(E, r), openIcons: () => openIcons(E), showPanel: (k) => showPanel(E, k),
      startRename: (id) => startRename(E, id), endRename: (v, r) => endRename(E, v, r), openLayerMenu: (id, b) => openLayerMenu(E, id, b), closeLayerMenu: (r) => closeLayerMenu(E, r),
      fxDone: () => bars(), addLayer: (L) => addLayer(E, L), startCrop: (id) => startCrop(E, id), endCrop: (r) => endCrop(E, r), movePic: (dx, dy) => movePic(E, dx, dy),
      gate: () => { if (E.panel === 'upload') renderPanel(E); renderBanners(E); paintPhone(E); },
      undo: () => undo(E), redo: () => redo(E), keepFocus, withFace: (f, w) => withFace(E, f, w),
      pickerTo: (t, hex) => openPicker(E, t, hex), refreshPanel: () => renderPanel(E), refreshBars: bars,
      layerName: (l) => C.names.layerName(l),
      viewChanged() { if (E.view_ && E.live()) { E.view_.sync(); bars(); } },
      wsResized() { if (E.view_ && E.live()) E.view_.sync(); },
      dragEnded() { bars(); renderPanel(E); },
      keyEdited(hd) { E.view_.sync(); bars(); const n = E.root.querySelector(`[data-handle="${hd.dataset.handle}"][data-c="${hd.dataset.c}"]`); if (n) n.focus({ preventScroll: true }); }
    };
  }

  A.editor = { open, letterCase, forgetUploads: () => { if (open1) open1.uploads = null; } };
})(globalThis);

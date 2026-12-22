/* ═══════════════════════════════════════════════════
   NicheInk · A+ Content: Change picture (design 99e card 13; v3 stage 3, Part 7)
   /js/aplus/change-picture.js   (browser; load after js/aplus/own.js, page-picture.js, templates.js and js/cover/*)

   What is inside the "Change picture of module 02" dialog. js/book-aplus.js owns the dialog itself (Tab, Escape,
   the focus going back), the snapshot and the page; this file asks it through hooks and never writes the page.
     From your book    Cover flat, Cover standing and About the author are layers, made at once. Page spread, Contents
                       page and a chapter's first page are drawn from the Print PDF (js/aplus/page-picture.js) and kept
                       as a picture with source 'book' and its rights time.
     Upload your own   the 2 ticks, then a file (09's reader and its checks), the crop, then 09's upload path. Under it
                       the pictures already in Uploads: a pick asks only for the "no words" tick, once (STOP 0b).
   Order of a change: the file is kept in Uploads, then the 'remake' snapshot, then the page. A step that fails says so;
   the next try uses the file already kept.

   kdpAplus.changePicture.open({ root, foot, module, pic, bookId, facts, hooks }) → { stop(), debug() }
     root, foot   the dialog's body and its row of buttons
     hooks: use(next, words) → Promise of null | { title, text }   next = { own, layers, made, bg }; null: done, the
                                 dialog is closed
            added(row)         a picture was kept: the page's list and its count
            ticked(asset)      → the "no words" time this page has for that picture, or null
            busy(on)           the dialog must not close now
            say(text), openUploads()
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = root.kdpCover;
  const A = (root.kdpAplus = root.kdpAplus || {});
  const O = A.own;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const KINDS = [['cover_flat', 'Cover, flat'], ['cover_standing', 'Cover, standing'], ['page_spread', 'Page spread'],
    ['page_contents', 'Contents page'], ['page_chapter', 'A chapter’s first page'], ['author', 'About the author']];
  const NO_COVER = 'No cover yet. Make one in 09 Cover.', NO_BIO = 'Add a bio in Pen Names first.';
  const MOMENT = 'This takes a moment. The picture is kept with its date and counts in your 600 pictures.';
  const isPage = (k) => !!A.pagePicture.KINDS[k];

  function open(o) {
    const size = A.model.SIZES[o.module.type], rule = root.kdpAplusRules.MODULES[o.module.type], F = o.facts, H = o.hooks;
    const S = { tab: 'book', step: 'pick', kind: null, rights: false, words: false, err: null, again: null, busy: null, file: null, crop: null, kept: null, row: null, list: null };
    const thumbs = new Map();   // asset id → a thumbnail, or 'failed'
    const off = new AbortController();
    let live = true, build = null, seq = 0;
    const $ = (s) => o.root.querySelector(s) || o.foot.querySelector(s);

    /** Why a kind cannot be picked, or ''. */
    function why(k) {
      if ((k === 'cover_flat' || k === 'cover_standing') && !F.cover) return NO_COVER;
      if (k === 'author' && !(F.pen.trim() && F.bio.trim())) return NO_BIO;
      if (rule.noText && (k === 'author' || isPage(k))) return `KDP allows no words on this picture. ${rule.noText}`;
      return '';
    }

    /* ── Drawing ── */

    const dis = (b) => (b ? ' aria-disabled="true"' : '');
    const errBox = () => (S.err ? O.errHtml('data-apc-err', S.err, `${S.again ? '<button type="button" class="btn btn-secondary btn-sm" data-apc-retry>Try again</button>' : ''}${S.err.uploads ? '<button type="button" class="btn btn-secondary btn-sm" data-apc-open-uploads>Open Uploads</button>' : ''}`) : '');
    const busyLine = () => (S.busy ? `<p class="apc-busy" data-apc-busy><span class="spinner" aria-hidden="true"></span><span>${esc(S.busy)}</span></p>` : '');

    function bookHtml() {
      if (S.busy) return `${busyLine()}${isPage(S.kind) ? `<p class="hint">${MOMENT}</p>` : ''}`;
      const tiles = KINDS.map(([k, name]) => {
        const no = why(k);
        return `<div class="apc-kind-w"><button type="button" class="apc-kind" data-k="kind-${k}" data-apc-kind="${k}" aria-pressed="${S.kind === k}"${no ? ` aria-disabled="true" aria-describedby="apc-no-${k}"` : ''}>${name}</button>
          ${no ? `<p class="hint" id="apc-no-${k}">${esc(no)}</p>` : ''}</div>`;
      }).join('');
      return `<div class="apc-kinds">${tiles}</div>${errBox()}<p class="hint">About the author uses your Pen Names bio as you wrote it.</p>`;
    }

    function listHtml() {
      if (S.list === 'error') return '<p class="hint">We couldn’t load your pictures. Check your connection, then try again.</p><button type="button" class="btn btn-secondary btn-sm" data-k="list-again" data-apc-list-retry>Retry</button>';
      if (!Array.isArray(S.list)) return '<p class="hint" role="status">Loading your pictures…</p>';
      const rows = S.list.filter((r) => r.source !== 'book');
      if (!rows.length) return '';
      return `<h3 class="ape-uph">Your uploads</h3><div class="apc-assets">${rows.map((r) => {
        const name = C.images.nameOf(r), small = O.tooSmall(size, r.width, r.height), t = thumbs.get(r.id);
        return `<button type="button" class="apc-asset" data-k="asset-${esc(r.id)}" data-apc-asset="${esc(r.id)}" title="${esc(name)}"
          aria-label="${esc(small ? `${name}, ${r.width} × ${r.height}, too small for this module` : `Use ${name}`)}"${dis(small)}>${thumbHtml(t)}${small ? '<span class="apc-small">Too small</span>' : ''}</button>`;
      }).join('')}</div>`;
    }
    const thumbHtml = (t) => (t && t !== 'failed' ? `<img src="${t}" alt="">` : `<span class="apc-wait">${t ? 'Did not load' : 'Loading…'}</span>`);

    function ownHtml() {
      const both = S.rights && S.words;
      return `<div class="apc-drop" data-apc-drop><p class="apc-drop-t">Drop a JPG or PNG here</p>
          <p class="hint">At least ${size.w} × ${size.h} for this module. Up to 10 MB.</p>
          <button type="button" class="btn btn-secondary" data-k="choose" data-apc-choose${both ? '' : ' aria-disabled="true" aria-describedby="apc-both"'}>Choose a file</button>
          <input type="file" class="sr-only" accept="image/jpeg,image/png" tabindex="-1" aria-label="Choose a picture" data-apc-file></div>
        ${busyLine()}${errBox()}
        <div class="apc-ticks">${O.tickHtml('data-apc-rights', 'rights', O.WORDS.rights, S.rights)}${O.tickHtml('data-apc-nowords', 'words', O.WORDS.noWords, S.words)}</div>
        <p class="hint" id="apc-both" data-apc-both${both ? ' hidden' : ''}>${O.WORDS.both}</p>
        <div class="apc-list" data-apc-list>${listHtml()}</div>`;
    }

    function cropHtml() {
      return `<canvas class="apc-frame" data-k="frame" data-apc-frame tabindex="0" role="img" width="${size.w}" height="${size.h}" style="--apc-ratio:${size.w} / ${size.h}"
          aria-label="${esc(`${S.file.name}. Drag it, or press the arrow keys, to place it in the frame.`)}"></canvas>
        <p class="hint">Drag to place it. The frame is ${size.w} × ${size.h}.</p>
        <label class="apc-zoom"><span>Zoom</span><input type="range" data-k="zoom" data-apc-zoom min="1" max="${S.crop.max}" step="0.01" value="${S.crop.zoom}"${S.crop.max > 1 ? '' : ' disabled'}></label>
        ${S.crop.max > 1 ? '' : '<p class="hint">This picture has no room to zoom in.</p>'}
        ${busyLine()}${errBox()}`;
    }

    function wordsHtml() {
      return `<div class="apc-picked"><span class="apc-asset">${thumbHtml(thumbs.get(S.row.id))}</span><p>${esc(C.images.nameOf(S.row))}</p></div>
        ${O.tickHtml('data-apc-nowords', 'words', O.WORDS.noWords, S.words)}${busyLine()}${errBox()}`;
    }

    function footHtml() {
      const can = S.step === 'crop' || (S.step === 'words' ? S.words : S.tab === 'book' && !!S.kind);
      const use = S.step === 'pick' && S.tab === 'own' ? '' : `<button type="button" class="btn btn-primary" data-k="use" data-apc-use${dis(!can || !!S.busy)}>Use this picture</button>`;
      return `<button type="button" class="btn btn-secondary" data-k="cancel" data-ap-dlg-cancel${dis(S.hard)}>Cancel</button>${use}`;
    }

    /** focus: a selector; else the control that had it keeps it. */
    function paint(focus) {
      if (!live) return;
      const a = document.activeElement, k = a && (o.root.contains(a) || o.foot.contains(a)) ? a.getAttribute('data-k') : null;
      const tabs = S.step === 'pick' ? `<div class="apc-tabs" role="group" aria-label="Where the picture comes from">
        ${[['book', 'From your book'], ['own', 'Upload your own']].map(([t, n]) => `<button type="button" class="apc-tab" data-k="tab-${t}" data-apc-tab="${t}" aria-pressed="${S.tab === t}"${dis(!!S.busy)}>${n}</button>`).join('')}</div>` : '';
      o.root.dataset.apcStep = S.step;
      o.root.innerHTML = tabs + (S.step === 'crop' ? cropHtml() : S.step === 'words' ? wordsHtml() : S.tab === 'own' ? ownHtml() : bookHtml());
      o.foot.innerHTML = footHtml();
      if (S.step === 'crop') draw();
      const to = (focus && $(focus)) || (k && $(`[data-k="${CSS.escape(k)}"]`)) || (k || focus ? $('[data-ap-dlg-cancel]') : null);
      if (to) to.focus();
    }
    /** Only the list of uploads: a thumbnail came in. */
    function paintList() {
      const el = S.step === 'pick' && S.tab === 'own' && live ? $('[data-apc-list]') : null;
      if (!el) return;
      const k = el.contains(document.activeElement) ? document.activeElement.getAttribute('data-k') : null;
      el.innerHTML = listHtml();
      const to = k && el.querySelector(`[data-k="${CSS.escape(k)}"]`);
      if (to) to.focus({ preventScroll: true });
    }

    function draw() {
      const cv = $('[data-apc-frame]');
      if (!cv) return;
      const a = O.area(S.crop), src = S.file.screen, k = src.width / S.file.w, g = cv.getContext('2d');
      g.clearRect(0, 0, cv.width, cv.height);
      g.imageSmoothingQuality = 'high';
      g.drawImage(src, a.x * k, a.y * k, a.w * k, a.h * k, 0, 0, cv.width, cv.height);
    }

    /* ── Steps ── */

    /** hard: a write is on its way, so the dialog stays open. */
    function busy(text, hard) {
      S.busy = text; S.hard = !!(text && hard); S.err = null; S.again = null;
      H.busy(S.hard);
      paint();
      if (text) H.say(text);
    }
    function fail(err, again) {
      S.busy = null; S.hard = false; S.err = err; S.again = again || null;
      H.busy(false);
      paint(again ? '[data-apc-retry]' : err.uploads ? '[data-apc-open-uploads]' : '[data-apc-choose]');
    }

    async function takeFile(file) {
      if (!file || S.busy || S.step !== 'pick' || S.tab !== 'own') return;
      if (!(S.rights && S.words)) { H.say(O.WORDS.both); return; }
      const me = ++seq, name = file.name || 'picture.png';
      busy(`Opening ${name}…`);
      const r = await C.imagePrep.readPicture(file);
      if (!live || me !== seq) return;
      if (!r.ok) { fail(O.errorOf(r.error)); return; }
      if (O.tooSmall(size, r.w, r.h)) { fail(O.errorOf('small', { size, w: r.w, h: r.h })); return; }
      S.file = { name, bytes: r.bytes, mime: r.mime, w: r.w, h: r.h, transparent: r.transparent, screen: r.screen };
      S.crop = O.crop(size, r.w, r.h);
      S.kept = null; S.busy = null; S.step = 'crop';
      paint('[data-apc-frame]');
      H.say(`Drag to place it, or use the arrow keys. The frame is ${size.w} × ${size.h}.`);
    }

    /** Keeps a file in Uploads by 09's path. → its row, or null after the error is shown. */
    async function keepFile(f, source, again) {
      let up;
      try {
        up = await root.kdp.uploadCoverAsset({ bytes: f.bytes, mime: f.mime, width: f.w, height: f.h, transparent: !!f.transparent, source, rightsTicked: true, originBookId: o.bookId, name: f.name });
      } catch (e) { up = { error: e }; }
      if (up.data && !up.error) { H.added(up.data); return up.data; }
      if (live) fail(O.errorOf(C.images.isFull(up.error) ? 'full' : 'upload'), C.images.isFull(up.error) ? null : again);
      return null;
    }
    async function apply(next, words, again) {
      const err = await H.use(next, words);
      if (err && live) fail(err, again);
    }

    async function useCrop() {
      const key = JSON.stringify(S.crop);
      busy(`Uploading ${S.file.name}…`, true);
      if (!S.kept || S.kept.key !== key) {
        let f;
        try {
          const bmp = await C.imagePrep.decode(new Blob([S.file.bytes], { type: S.file.mime }));
          try { f = await O.bake(bmp, S.crop, S.file.transparent); } finally { if (bmp.close) bmp.close(); }
        } catch (e) { fail(O.errorOf('unreadable'), useCrop); return; }
        if (f.bytes.length > C.imagePrep.E16.maxBytes) { fail(O.errorOf('bytes')); return; }
        const row = await keepFile(Object.assign(f, { name: S.file.name, transparent: S.file.transparent }), 'upload', useCrop);
        if (!row) return;
        O.confirmed.add(row.id);
        S.kept = { key, row };
      }
      await apply(ownOf(S.kept.row.id, new Date().toISOString()), 'Your picture is in place.', useCrop);
    }
    const ownOf = (asset, at) => ({ own: { asset, no_words_at: at }, layers: [], made: null, bg: o.pic.bg });

    function pickAsset(id) {
      const row = Array.isArray(S.list) && S.list.find((r) => r.id === id);
      if (!row) return;
      S.row = row;
      const at = H.ticked(id) || (O.confirmed.has(id) ? new Date().toISOString() : null);
      S.err = null; S.again = null; S.words = false; S.step = 'words';
      if (at) { S.words = true; useAsset(at); return; }
      paint('[data-apc-nowords]');
      H.say('One tick is needed: there are no words on this picture.');
    }
    async function useAsset(at) {
      if (!(typeof at === 'string')) { at = new Date().toISOString(); O.confirmed.add(S.row.id); }
      busy('Changing the picture…', true);
      await apply(ownOf(S.row.id, at), 'Your picture is in place.', () => useAsset(at));
    }

    async function useKind() {
      const kind = S.kind, me = ++seq;
      if (isPage(kind)) { usePage(kind, me); return; }
      busy('Changing the picture…', true);
      let r;
      try {
        await A.export.ready(null, F.cover);
        r = A.templates.make(kind, F, null, { ids: { picture: () => o.pic.id }, size });
      } catch (e) { r = { pic: null }; }
      if (!live) return;
      if (!r.pic) { fail({ title: 'The picture could not be made', text: 'A font did not load. Check your connection, then try again. Nothing was saved.' }, useKind); return; }
      const cut = kind === 'author' && r.notes.length ? ' Your bio is too long for the picture, so it ends early. Make it shorter with Edit picture.' : '';
      await apply({ own: null, layers: r.pic.layers, made: r.pic.made, bg: r.pic.bg }, `${KINDS.find((k) => k[0] === kind)[1]} is in place.${cut}`, useKind);
    }

    async function usePage(kind, me) {
      const again = () => usePage(kind, ++seq), bg = A.templates.look(F.cover).light;
      if (!S.kept || S.kept.key !== kind) {
        busy(A.pagePicture.KINDS[kind].busy);
        build = A.pagePicture.start({ kind, bookId: o.bookId, size, bg });
        let f;
        try { f = await build.done; } catch (e) {
          build = null;
          if (live && me === seq && !e.stopped) fail(e.words || { title: 'The picture could not be made', text: 'Check your connection, then try again. Nothing was saved.' }, again);
          return;
        }
        build = null;
        if (!live) return;
        S.hard = true; H.busy(true);
        o.foot.innerHTML = footHtml();
        const row = await keepFile(f, 'book', again);
        if (!row) return;
        S.kept = { key: kind, row };
      } else busy('Changing the picture…', true);
      const row = S.kept.row;
      const l = Object.assign(O.layer(row.id, size, row.width, row.height), { id: 1, name: C.images.nameOf(row) });
      await apply({ own: null, layers: [C.model.normalizeLayer(l)], made: { template: kind, key: A.templates.key(kind, F) }, bg }, `${C.images.nameOf(row)} is in place.`, again);
    }

    /* ── The pictures already in Uploads ── */

    async function loadList() {
      S.list = 'loading'; paintList();
      let res;
      try { res = await root.kdp.listCoverAssets(); } catch (e) { res = { error: e }; }
      if (!live) return;
      S.list = res.error ? 'error' : res.data;
      paintList();
      if (res.error) return;
      const todo = res.data.filter((r) => r.source !== 'book' && !thumbs.has(r.id));
      let i = 0;
      const next = async () => { while (i < todo.length && live) { const r = todo[i++]; thumbs.set(r.id, await thumbOf(r)); paintList(); } };
      await Promise.all([next(), next()]);
    }
    async function thumbOf(row) {
      try {
        let blob;
        if (row.path) { const res = await root.kdp.downloadCoverAsset(row.path); if (res.error || !res.data) throw res.error; blob = res.data; }
        else { const res = await root.fetch(C.stock.remoteUrl(row, 480), { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!res.ok) throw new Error('HTTP'); blob = await res.blob(); }
        const bmp = await C.imagePrep.decode(blob);
        try { return C.imagePrep.thumb(bmp, 240, row.transparent); } finally { if (bmp.close) bmp.close(); }
      } catch (e) { return 'failed'; }
    }

    /* ── Events ── */

    function onClick(e) {
      const b = e.target.closest('button');
      if (!b || b.getAttribute('aria-disabled') === 'true' || S.busy) return;
      if (b.dataset.apcTab) {
        S.tab = b.dataset.apcTab; S.err = null; S.again = null;
        if (S.tab === 'own' && !Array.isArray(S.list) && S.list !== 'loading') loadList();
        paint();
      } else if (b.dataset.apcKind) { S.kind = b.dataset.apcKind; S.err = null; S.again = null; paint(); }
      else if (b.hasAttribute('data-apc-choose')) $('[data-apc-file]').click();
      else if (b.dataset.apcAsset) pickAsset(b.dataset.apcAsset);
      else if (b.hasAttribute('data-apc-list-retry')) loadList();
      else if (b.hasAttribute('data-apc-open-uploads')) H.openUploads();
      else if (b.hasAttribute('data-apc-retry')) S.again();
      else if (b.hasAttribute('data-apc-use')) { if (S.step === 'crop') useCrop(); else if (S.step === 'words') useAsset(); else useKind(); }
    }
    function onChange(e) {
      const t = e.target;
      if (t.matches('[data-apc-file]')) { const f = t.files && t.files[0]; t.value = ''; takeFile(f); return; }
      if (t.matches('[data-apc-rights]')) S.rights = t.checked;
      else if (t.matches('[data-apc-nowords]')) S.words = t.checked;
      else return;
      paint();
    }
    function onInput(e) {
      if (!e.target.matches('[data-apc-zoom]') || S.busy) return;
      S.crop = O.zoomTo(S.crop, e.target.value);
      draw();
    }
    function onKey(e) {
      if (!e.target.matches('[data-apc-frame]') || S.busy) return;
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      const n = e.shiftKey ? 50 : 10;
      S.crop = O.move(S.crop, d[0] * n, d[1] * n);
      draw();
    }
    let grab = null;
    function onDown(e) {
      const cv = e.target.closest('[data-apc-frame]');
      if (!cv || S.busy || e.button) return;
      grab = { x: e.clientX, y: e.clientY, k: size.w / cv.getBoundingClientRect().width };
      cv.setPointerCapture(e.pointerId);
    }
    function onMove(e) {
      if (!grab || S.step !== 'crop' || S.busy) return;
      S.crop = O.move(S.crop, (e.clientX - grab.x) * grab.k, (e.clientY - grab.y) * grab.k);
      Object.assign(grab, { x: e.clientX, y: e.clientY });
      draw();
    }
    const onUp = () => { grab = null; };
    /** A file dropped anywhere on the dialog is taken or left alone: the browser never opens it in the page's place. */
    function onDrop(e) {
      e.preventDefault();
      if (e.type === 'drop' && e.dataTransfer) takeFile(e.dataTransfer.files[0]);
    }

    const dlg = o.root.closest('dialog'), on = (el, type, fn) => el.addEventListener(type, fn, { signal: off.signal });
    on(o.root, 'click', onClick); on(o.foot, 'click', onClick);
    on(o.root, 'change', onChange); on(o.root, 'input', onInput); on(o.root, 'keydown', onKey);
    on(o.root, 'pointerdown', onDown); on(o.root, 'pointermove', onMove); on(o.root, 'pointerup', onUp); on(o.root, 'pointercancel', onUp);
    on(dlg, 'dragover', onDrop); on(dlg, 'drop', onDrop);
    paint('[data-apc-tab="book"]');

    return {
      stop() { live = false; if (build) build.stop(); off.abort(); H.busy(false); },
      debug: () => ({ step: S.step, tab: S.tab, crop: S.crop })
    };
  }

  A.changePicture = { KINDS, open };
})(globalThis);

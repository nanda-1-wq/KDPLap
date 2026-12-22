/* ═══════════════════════════════════════════════════
   NicheInk · 09 Cover: Split cover, the panel (E21 Part 5; designs 93, 93b, 93c; E21.1 93d; E21.2 93e)
   /js/cover/split-panel.js   (tested by tests/browser/cover/t-split.js)

   The 7th tool. A cover PDF of any size (page 1; E21.1 fits it), read on this computer (import-pdf.js) and mapped to 09 layers
   (import-map.js), replaces the cover in one Undo step. No AI, no usage.
   States (E.split.st): idle (the drop area) · reading (Reading your PDF… + Cancel: the pdf.js loading
   task is destroyed) · summary (the file line, counts, shadows, hidden parts (93e), baked parts, marks, font swaps, the amber
   notes: pages, margins, size, front, bleed, spine, net (93e, last); the rights tick, Import) · making (the pictures drawn and stored; Cancel goes back to the summary, the cover
   unchanged, the pictures already stored kept in Uploads and reused, E21 Part 8b) · error (errors 3, 7, 8, 09's own
   sentences for 25 MB, pdf.js, the fonts, the caps; error 11 with Try again) · done (the green line).
   Order on Import: the question when the cover has any layer (N = all layers, owner Q1), then every
   picture and baked part is drawn and stored through kdp.uploadCoverAsset (source pdf, rights ticked)
   BEFORE the cover changes; a failed one stops with error 11 and the cover unchanged; Try again
   reuses the pictures already stored. Then E.replaceAll(r, null, toast): one Undo step, layout key
   null. Pictures stored stay in Uploads after Undo (as any upload).
   Pictures: the reader's RGBA pixels, JPEG when opaque, PNG with alpha, under 10 MB (JPEG quality
   lowered, then the size 0.75 at a time). Baked parts: pdf.js draws the page box with every other
   part's paint ops filtered out (render operationsFilter; the reader's part.oi), on clear pixels, PNG.

   kdpCover.splitPanel.fresh()            → a new E.split
   kdpCover.splitPanel.html(E)            → the panel
   kdpCover.splitPanel.bind(panel, E)     → clicks, the file input, the drop area
   kdpCover.splitPanel.bindAsk(host, E)   → the "Replace your cover?" dialog; closeAsk(E, refocus)
   kdpCover.splitPanel.words              → the counted sentences (singular forms)
   kdpCover.splitPanel.errorText(r, E)    → the words of a reader or mapper error
   ═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const C = (root.kdpCover = root.kdpCover || {});
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const P = () => C.imagePrep;
  const svg = (w, body, sw) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const I = {
    pdf: svg(22, '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/><path d="M8 16h8M8 12h4"/>', 1.6),
    ok: svg(16, '<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2.4),
    info: svg(16, '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/>'),
    warn: svg(16, '<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17v.5"/>'),
    err: svg(16, '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>')   // as layouts-panel.js (designs 93c 3-8, 11)
  };

  /* ── Words (designs 93, 93b, 93c; plan §6) ── */
  const TEXT = {
    intro: 'Bring in a cover you made in Canva or another tool. Each part becomes its own layer: text, pictures and shapes.',
    drop: 'Drop your cover PDF here', choose: 'Choose a PDF',
    hint: 'Best: one page with bleed. In Canva: Download, PDF Print, tick Crop marks and bleed. Other sizes are fitted to your cover.',   // 93d
    local: 'Runs on your computer. Not counted in your usage.',
    reading: 'Reading your PDF…', making: 'Making your layers…',
    rights: 'I have the rights to use this cover and its pictures.', importNote: 'Import replaces your cover. Undo brings it back.',
    notPdf: 'Choose a PDF file.',
    front: 'This PDF has the front cover only. We put it on the front. Check the back and the spine.',   // 93d notes
    noBleed: 'This PDF has no bleed. We stretched it to the bleed edge. Keep words and faces away from the edges.',
    margins: 'Your PDF has crop marks with uneven margins. We cut it at the marks. Check the edges before export.',   // gate 2 G3
    broken: 'We couldn’t read this PDF. Download it again from your tool.',
    empty: 'We found nothing to import in this PDF.',
    picture: 'We couldn’t save the picture. Your cover is unchanged.',
    // 09's own sentence (editor.js, the cover's fonts at open), as one line
    fonts: 'We couldn’t load the fonts of your cover. Check your connection, then try again.'
  };
  const count = (k, one, many) => `${k} ${k === 1 ? one : many}`;
  const MARK = { title: 'title', titlerest: 'title', subtitle: 'subtitle', pen: 'pen name' };
  /** layersMade() in words (gate 2 G3): a 0 is left out, 'and' before the last; '' when all are 0. */
  const counted = (s, one, many) => {
    const p = [[s.text, one, many], [s.pictures, 'picture', 'pictures'], [s.shapes, 'shape', 'shapes']].filter(([k]) => k).map((a) => count(...a));
    return p.length > 1 ? `${p.slice(0, -1).join(', ')} and ${p[p.length - 1]}` : p.join('');
  };
  const words = {
    found(s) { const t = counted(s, 'text piece', 'text pieces'); return t && `Found ${t}.`; },
    shadows: (k) => (!k ? '' : k === 1 ? '1 Canva shadow will be removed.' : `${k} Canva shadows will be removed.`),
    hidden: (k) => (!k ? '' : k === 1 ? '1 hidden part removed.' : `${k} hidden parts removed.`),   // E21.2 (93e)
    baked: (k) => (!k ? '' : k === 1 ? '1 part was kept as a picture because 09 can’t edit it.' : `${k} parts were kept as pictures because 09 can’t edit them.`),
    marks(src) {
      const m = [...new Set((src || []).map((k) => MARK[k]).filter(Boolean))];
      return m.length ? `${m.join(', ').replace(/^./, (c) => c.toUpperCase())}: matched to your book.` : '';
    },
    spine: (w) => `Your PDF was made for ${count(w.pdfPages, 'page', 'pages')}. Your book has ${w.bookPages}. We fit the back and front and adjust the spine. Check the spine before export.`,
    // E21.1 (design 93d): the file line of a fitted PDF, and the amber notes (inches as the mapper gives them)
    file: (p) => `${count(p.pages, 'page', 'pages')} · ${p.w} × ${p.h} in${p.bleed ? '' : ', no bleed'}`,
    pages: (w) => `We used page 1 of ${w.n}.`,
    size: (w) => `This PDF is ${w.pdf.w} × ${w.pdf.h} in. Your cover is ${w.cover.w} × ${w.cover.h} in. We fitted it. Check the edges and the spine.`,
    margins: () => TEXT.margins,
    front: () => TEXT.front,
    bleed: () => TEXT.noBleed,
    // E21.2 (93e): the safety net (n parts joined, m pictures made)
    net: (w) => `We joined ${count(w.n, 'small part', 'small parts')} into ${count(w.m, 'picture', 'pictures')} to stay under 200 layers.`,
    // v3 stage 3 Part 7 (design 99e card 17)
    noRoom: (n, room) => `This cover needs ${count(n, 'new picture', 'new pictures')}, and you have room for ${room}. Remove some in Uploads, then import again. Nothing was imported.`,
    imported(s) { const t = counted(s, 'text layer', 'text layers'); return t ? `Cover imported: ${t}.` : 'Cover imported.'; },   // no layers: only a Background color
    replaceBody: (k) => (k === 1 ? 'Your 1 layer leaves the cover. Undo brings it back.' : `Your ${k} layers leave the cover. Undo brings them back.`)
  };
  /** The layers by kind, for the found line and the Import line: every picture layer, baked parts and net pictures included. */
  const layersMade = (layers) => {
    const n = (t) => layers.filter((l) => l.type === t).length;
    return { text: n('text'), pictures: n('image'), shapes: n('shape') };
  };
  const NOTES = ['pages', 'margins', 'size', 'front', 'bleed', 'spine', 'net'], FIT = ['size', 'front', 'bleed'];   // a fit always gives 1 of FIT
  let last = null;   // the open editor (errorText's caps words come from it)
  /** A reader or mapper error in words: errors 3, 7, 8 of design 93c (4, 5, 6 are notes since 93d), else 09's own sentences. */
  function errorText(r, E) {
    const T = P().E16_TEXT, ed = E || last, cap = (reason) => (ed && ed.capText ? ed.capText(reason) : '');
    switch (r && r.error) {
      case 'notPdf': return TEXT.notPdf;
      case 'empty': return TEXT.empty;
      case 'bytes': return T.pdfBytes;
      case 'side': return T.side;
      case 'engine': return T.pdfEngine;
      case 'fonts': return TEXT.fonts;
      case 'caps': return cap(r.reason === 'layers' ? 'layers' : 'bytes');
      case 'parts': case 'ops': return cap('layers');   // more parts than a cover can hold
      default: return TEXT.broken;   // broken, locked
    }
  }

  function fresh() {
    return { st: 'idle', seq: 0, name: '', bytes: null, task: null, mtask: null, read: null, res: null, rights: false, err: '', retry: false, done: '', saved: new Map(), ask: null };
  }
  /** Forget the file (a new one, Choose another, Cancel, after Import). */
  function clear(S) { S.name = ''; S.bytes = null; S.read = null; S.res = null; S.rights = false; S.err = ''; S.retry = false; S.saved = new Map(); }

  /* ── The panel ── */
  function html(E) {
    const S = E.split, g = C.geo.geo(E.cover.fmt), L = C.names.labels(g);
    const head = `<div class="cv-cap">SPLIT COVER</div><p class="cv-help">${esc(TEXT.intro)}</p>
      <input type="file" accept=".pdf,application/pdf" hidden tabindex="-1" data-split-file>`;
    const drop = `<div class="cv-sp-drop" data-split-drop>${I.pdf}<b class="cv-sp-drop-t">${esc(TEXT.drop)}</b>
      <button type="button" class="cv-sp-ink" data-k="split-choose" data-split-choose>${esc(TEXT.choose)}</button></div>`;
    const hints = `<p class="cv-sp-small">${esc(TEXT.hint)}</p><p class="cv-sp-small">${esc(`Your book: ${L.trim}, ${L.pages}, ${L.paper}.`)}</p><p class="cv-sp-small">${esc(TEXT.local)}</p>`;
    const file = (meta) => `<div class="cv-sp-file">${I.pdf}<span class="cv-sp-file-t"><b>${esc(S.name)}</b>${meta ? `<span class="cv-sp-small">${esc(meta)}</span>` : ''}</span></div>
      <button type="button" class="cv-sp-link" data-k="split-another" data-split-another>Choose another</button>`;
    const busy = (t) => `<p class="cv-sp-busy" role="status" data-split-busy><span class="cv-sp-spin" aria-hidden="true"></span>${esc(t)}</p>`;
    const stop = `<button type="button" class="cv-sp-link" data-k="split-cancel" data-split-cancel>Cancel</button>`;
    const box = (kind, icon, t, attr) => `<p class="cv-sp-box is-${kind}" ${attr}>${icon}<span>${esc(t)}</span></p>`;
    switch (S.st) {
      case 'reading':
        return head + file('') + busy(TEXT.reading) + stop;
      case 'making':   // E21 Part 8b L2: Cancel here too (stopMake)
        return head + busy(TEXT.making) + stop;
      case 'error':
        return head + box('err', I.err, S.err, 'role="alert" data-split-err')
          + (S.retry ? `<button type="button" class="cv-sp-ink" data-k="split-retry" data-split-retry>Try again</button>` : drop);
      case 'summary': {
        const s = S.res.summary, ln = (ok, t) => (t ? `<p class="cv-sp-ln${ok ? ' is-ok' : ''}">${ok ? I.ok : I.info}<span>${esc(t)}</span></p>` : '');
        const lines = `${ln(true, words.found(layersMade(S.res.layers)))}${ln(true, words.shadows(s.shadows))}${ln(true, words.hidden(s.hidden))}${ln(true, words.baked(s.baked))}${ln(true, words.marks(s.src))}${s.swaps.map((t) => ln(false, t)).join('')}`;
        const sum = lines && `<div class="cv-sp-sum" data-split-sum>${lines}</div>`;   // only a Background color: no empty box
        // E21.1 (93d): every note, in the mapper's order (pages, margins, size, front, bleed, spine; E21.2 net last); an unknown code is not shown
        const warn = S.res.warn.filter((w) => NOTES.includes(w.code)).map((w) => box('warn', I.warn, words[w.code](w), 'data-split-warn')).join('');
        // the file line: an exact 1-page PDF says the book's trim (93b); a fitted or longer one its own size (93d)
        const exact = !S.res.warn.some((w) => FIT.includes(w.code)), pg = s.page || { pages: 1 };
        return head + file(exact && pg.pages === 1 ? `1 page · ${g.tw} × ${g.th} with bleed` : words.file(pg)) + sum + warn
          + `<label class="cv-sp-tick"><input type="checkbox" data-k="split-rights" data-split-rights${S.rights ? ' checked' : ''}><span>${esc(TEXT.rights)}</span></label>
            <button type="button" class="cv-sp-ink" data-k="split-import" data-split-import${S.rights ? '' : ' aria-disabled="true"'}>Import</button>
            <p class="cv-sp-small">${esc(TEXT.importNote)}</p>`;
      }
      case 'done':
        return head + box('ok', I.ok, S.done, 'role="status" data-split-done') + drop + hints;
      default:
        return head + drop + hints;
    }
  }
  /** Draw the panel (only while Split cover is the open panel); key: the control to focus. */
  function render(E, key) {
    if (!E.live() || E.panel !== 'split') return;
    E.refreshPanel();
    const b = key && E.root.querySelector(`[data-panel] [data-k="split-${key}"]`);
    if (b) b.focus();
  }

  /* ── Reading ── */
  async function take(E, file) {
    const S = E.split;
    if (!file || S.st === 'reading' || S.st === 'making') return;
    const me = E, seq = ++S.seq;
    clear(S);
    S.name = String(file.name || 'cover.pdf'); S.st = 'reading'; S.done = '';
    render(E, 'cancel');
    const stale = () => !me.live() || S.seq !== seq;
    const fail = (r) => { if (stale()) return; S.task = null; S.st = 'error'; S.err = errorText(r, E); S.retry = false; render(E, 'choose'); };
    if (file.size > P().E16.pdfBytes) { fail({ error: 'bytes' }); return; }
    let bytes, lib;
    try { bytes = new Uint8Array(await file.arrayBuffer()); } catch (e) { fail({ error: 'broken' }); return; }
    if (stale()) return;
    try { lib = await root.kdpTypstRun.loadPdfjs(); } catch (e) { fail({ error: 'engine' }); return; }
    if (stale()) return;
    const r = await C.importPdf.read(lib, bytes, { onTask: (t) => { if (!stale()) S.task = t; else t.destroy().catch(() => {}); } });
    if (stale()) return;
    S.task = null;
    if (!r.ok) { fail(r); return; }
    try { await Promise.all(C.importMap.fontsNeeded(r).map((f) => C.fonts.load(f.family, f.weight))); } catch (e) { fail({ error: 'fonts' }); return; }
    if (stale()) return;
    const res = C.importMap.map(r, Object.assign({ fmt: E.cover.fmt }, E.layoutBook()), { firstId: C.model.nextId(E.cover.layers), measure: C.fonts.measure });
    if (!res.ok) { fail(res); return; }
    try { await C.fonts.loadAll(res.layers); } catch (e) { fail({ error: 'fonts' }); return; }
    if (stale()) return;
    S.bytes = bytes; S.read = r; S.res = res; S.st = 'summary';
    render(E, 'rights');
  }
  /** Cancel (or Choose another): the loading task is destroyed; back to the drop area. */
  function cancel(E) {
    const S = E.split, t = S.task;
    S.seq++; S.task = null;
    if (t) t.destroy().catch(() => {});
    clear(S); S.st = 'idle'; S.done = '';
    render(E, 'choose');
  }
  /** E21 Part 8b L2: Cancel while making. The drawing stops (pdf.js task destroyed, make() goes stale), the cover
   *  is unchanged, and the pictures already stored stay in Uploads (and are reused by the next Import). */
  function stopMake(E) {
    const S = E.split, t = S.mtask;
    if (S.st !== 'making') return;
    S.seq++; S.mtask = null;
    if (t) t.destroy().catch(() => {});
    for (const s of S.saved.values()) C.images.keep(E, s.row, s.screen);
    S.st = 'summary';
    render(E, 'import');
  }

  /* ── Import ── */
  function ask(E) {
    const S = E.split;
    if (S.st !== 'summary' || !S.rights) return;
    const n = E.cover.layers.length;
    if (!n) { make(E); return; }
    S.ask = { n };
    renderAsk(E);
    const no = E.root.querySelector('[data-split-ask-no]');
    if (no) no.focus({ preventScroll: true });
  }
  function askHtml(E) {
    const a = E.split.ask;
    if (!a) return '';
    return `<div class="cv-sug-wrap"><div class="cv-sug-ask" role="alertdialog" aria-modal="true" aria-labelledby="cv-sp-ask-h" aria-describedby="cv-sp-ask-p" data-split-ask>
        <h2 class="cv-sug-ask-h" id="cv-sp-ask-h">Replace your cover?</h2>
        <p class="cv-sug-ask-p" id="cv-sp-ask-p">${esc(words.replaceBody(a.n))}</p>
        <div class="cv-sug-ask-btns"><button type="button" class="cv-btn2" data-split-ask-no>Cancel</button><button type="button" class="cv-btn2 is-ink" data-split-ask-go>Replace cover</button></div>
      </div></div>`;
  }
  function renderAsk(E) {
    const h = E.root.querySelector('[data-split-host]');
    if (h) h.innerHTML = askHtml(E);
  }
  /** The question goes (Cancel, Escape, or Replace cover); Cancel gives the focus back to Import. */
  function closeAsk(E, refocus) {
    if (!E.split.ask) return;
    E.split.ask = null;
    renderAsk(E);
    const b = refocus && E.root.querySelector('[data-panel] [data-split-import]');
    if (b) b.focus();
  }

  const blobOf = (c, type, q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('no blob'))), type, q));
  /** A drawn picture → its stored file: JPEG when opaque, PNG with alpha, under 10 MB (quality, then size). */
  async function fileOf(c, alpha) {
    let cur = c;
    for (let k = 0; k < 4; k++) {
      let b = null;
      for (const q of alpha ? [null] : [P().E16.pdfQuality, 0.85, 0.75]) {
        b = await blobOf(cur, alpha ? 'image/png' : 'image/jpeg', q == null ? undefined : q);
        if (b.size <= P().E16.maxBytes) break;
      }
      if (b.size <= P().E16.maxBytes) {
        return { bytes: new Uint8Array(await b.arrayBuffer()), mime: alpha ? 'image/png' : 'image/jpeg', w: cur.width, h: cur.height, transparent: alpha, screen: P().screenCopy(cur) };
      }
      const s = { w: Math.max(1, Math.round(cur.width * 0.75)), h: Math.max(1, Math.round(cur.height * 0.75)) };
      const n = P().makeCanvas(s.w, s.h, true), g = n.getContext('2d');
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(cur, 0, 0, s.w, s.h);
      cur = n;
    }
    return null;
  }
  /** The reader's RGBA pixels on a canvas. */
  function pixelsOf(px, w, h) {
    if (!px || px.length !== w * h * 4) return null;
    const c = P().makeCanvas(w, h, true);
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px), w, h), 0, 0);
    return c;
  }
  // The paint ops: every one not of a baked part is skipped; the rest (state, transforms, clips) run.
  const PAINT = ['showText', 'showSpacedText', 'nextLineShowText', 'nextLineSetSpacingShowText', 'paintImageXObject', 'paintImageXObjectRepeat',
    'paintInlineImageXObject', 'paintInlineImageXObjectGroup', 'paintImageMaskXObject', 'paintImageMaskXObjectGroup', 'paintImageMaskXObjectRepeat',
    'paintSolidColorImageMask', 'shadingFill'];
  /** A baked part: pdf.js draws its box of the page with only its own paint ops, on clear pixels. */
  async function bakeOf(lib, page, read, job, L) {
    const keep = new Set(job.parts.flatMap((i) => (read.parts[i] && read.parts[i].oi) || []));
    if (!keep.size) return null;
    const OPS = lib.OPS, paint = new Set(PAINT.map((k) => OPS[k]).filter((v) => v != null)), CP = OPS.constructPath, END = OPS.endPath;
    const b = job.box, w = L.natW, h = L.natH, sc = w / Math.max(0.001, b[2] - b[0]);
    const vp = page.getViewport({ scale: sc, offsetX: -b[0] * sc, offsetY: -b[1] * sc });
    const c = P().makeCanvas(w, h, true);
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp, background: 'rgba(0,0,0,0)', annotationMode: lib.AnnotationMode ? lib.AnnotationMode.DISABLE : 0,
      operationsFilter: (i, list) => {
        const f = list.fnArray[i];
        if (f === CP) return keep.has(i) || (list.argsArray[i] && list.argsArray[i][0] === END);   // a clip's path always runs
        return !paint.has(f) || keep.has(i);
      } }).promise;
    return c;
  }

  /** Draw and store every picture and baked part, then replace the cover (one Undo step). */
  async function make(E) {
    const S = E.split;
    if (!S.rights) return;   // E21 Part 8b I1: never without the rights tick (ask() checks it too)
    if (!S.res || S.st === 'making') return;
    const me = E, seq = ++S.seq, res = S.res, read = S.read;
    S.st = 'making'; S.err = ''; S.retry = false;
    render(E, 'cancel');
    const saved = S.saved;   // the map of this try: an upload that ends after Cancel still lands in it
    const stale = () => !me.live() || S.seq !== seq;
    const byId = new Map(res.layers.map((l) => [l.id, l]));
    const jobs = res.jobs.pics.map((j, i) => ({ key: 'p' + j.id, id: j.id, pic: j, name: `${S.name} picture ${i + 1}` }))
      .concat(res.jobs.bake.map((j, i) => ({ key: 'b' + j.id, id: j.id, bake: j, name: `${S.name} part ${i + 1}` })));
    let task = null, page = null, lib = null, ok = true, full = false;
    // v3 stage 3 Part 7 (design 99e card 17): the 600 picture limit, counted before anything is drawn. A count that
    // could not be read does not stop the import: the database still holds the limit.
    const need = jobs.filter((j) => !S.saved.has(j.key)).length;
    if (need) {
      let have;
      try { have = await root.kdp.listCoverAssets(); } catch (e) { have = { error: e }; }
      if (stale()) return;
      const room = have.error || !Array.isArray(have.data) ? need : Math.max(0, P().E16.maxPictures - have.data.length);
      if (need > room) { S.st = 'error'; S.err = words.noRoom(need, room); S.retry = true; render(E, 'retry'); return; }
    }
    try {
      for (const j of jobs) {
        if (S.saved.has(j.key)) continue;   // Try again: kept from the last try
        const L = byId.get(j.id);
        let c;
        if (j.pic) c = pixelsOf(read.images[j.pic.pix], L.natW, L.natH);
        else {
          if (!page) {
            lib = await root.kdpTypstRun.loadPdfjs();
            task = lib.getDocument({ data: S.bytes.slice(), ...C.importPdf.OPTIONS });
            if (stale()) return;
            S.mtask = task;
            page = await (await task.promise).getPage(1);
          }
          c = await bakeOf(lib, page, read, j.bake, L);
        }
        if (stale()) return;
        const f = c && await fileOf(c, j.bake ? true : !!L.transparent);
        if (stale()) return;
        if (!f) { ok = false; break; }
        let up;
        try {
          up = await root.kdp.uploadCoverAsset({ bytes: f.bytes, mime: f.mime, width: f.w, height: f.h, transparent: f.transparent, source: 'pdf', rightsTicked: true,
            originBookId: E.bookId, name: [...j.name].slice(0, C.model.CAPS.name).join('') });
        } catch (e) { up = { error: e }; }
        const stored = !up.error && up.data;
        if (stored) saved.set(j.key, { row: up.data, screen: f.screen });
        if (stale()) { if (stored && me.live()) C.images.keep(me, up.data, f.screen); return; }   // stored before Cancel: in Uploads
        if (!stored) { ok = false; full = C.images.isFull(up.error); break; }
      }
    } catch (e) {
      ok = false;
    } finally {
      if (task) task.destroy().catch(() => {});
      if (S.mtask === task) S.mtask = null;
    }
    if (stale()) return;
    if (!ok) { S.st = 'error'; S.err = full ? P().E16_TEXT.full : TEXT.picture; S.retry = true; render(E, 'retry'); return; }
    const built = res.layers.map((l) => {
      const s = S.saved.get('p' + l.id) || S.saved.get('b' + l.id);
      return s ? Object.assign({}, l, { asset: s.row.id, name: s.row.name || l.name, natW: s.row.width, natH: s.row.height, transparent: !!s.row.transparent }) : l;
    });
    // E21 Part 8b L3: every layer goes through normalize, as a loaded cover does (numbers clamped, #RRGGBB colors);
    // one it refuses (a bad free shape) is dropped and counted
    const layers = built.map(C.model.normalizeLayer).filter(Boolean), dropped = built.length - layers.length;
    const fit = C.model.fits({ layers });
    if (!fit.ok) { S.st = 'error'; S.err = errorText({ error: 'caps', reason: fit.reason }, E); S.retry = false; render(E, 'choose'); return; }
    for (const s of S.saved.values()) C.images.keep(E, s.row, s.screen);
    const text = words.imported(layersMade(layers));   // the toast and the green line
    clear(S);
    S.st = 'done'; S.done = layers.length ? `${text} See them in Layers.` : text; S.dropped = dropped;
    E.replaceAll({ layers, bg: res.bg }, null, text);
    render(E, 'choose');
  }

  /* ── Events ── */
  function bind(panel, E) {
    last = E;
    const on = () => E.panel === 'split';
    panel.addEventListener('click', (e) => {
      if (!on()) return;
      const t = e.target;
      if (t.closest('[data-split-choose]')) { const i = panel.querySelector('[data-split-file]'); if (i) i.click(); return; }
      if (t.closest('[data-split-cancel]') && E.split.st === 'making') { stopMake(E); return; }
      if (t.closest('[data-split-cancel]') || t.closest('[data-split-another]')) { cancel(E); return; }
      if (t.closest('[data-split-import]')) { if (t.closest('[data-split-import]').getAttribute('aria-disabled') !== 'true') ask(E); return; }
      if (t.closest('[data-split-retry]')) make(E);
    });
    panel.addEventListener('change', (e) => {
      if (!on()) return;
      const t = e.target;
      if (t.matches('[data-split-file]')) { const f = t.files && t.files[0]; t.value = ''; take(E, f); return; }
      if (t.matches('[data-split-rights]')) { E.split.rights = t.checked; E.refreshPanel(); }
    });
    // the drop area takes a PDF; a drop anywhere on the panel never opens the file in the tab
    const zone = (e) => e.target.closest && e.target.closest('[data-split-drop]');
    panel.addEventListener('dragover', (e) => {
      if (!on()) return;
      e.preventDefault();
      const z = zone(e);
      if (e.dataTransfer) e.dataTransfer.dropEffect = z ? 'copy' : 'none';
      if (z) z.classList.add('is-over');
    });
    panel.addEventListener('dragleave', (e) => { const z = zone(e); if (z && !z.contains(e.relatedTarget)) z.classList.remove('is-over'); });
    panel.addEventListener('drop', (e) => {
      if (!on()) return;
      e.preventDefault();
      const z = zone(e);
      if (!z) return;
      z.classList.remove('is-over');
      take(E, e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]);
    });
  }
  function bindAsk(host, E) {
    host.addEventListener('click', (e) => {
      if (!E.split.ask) return;
      if (e.target.closest('[data-split-ask-go]')) { closeAsk(E, false); make(E); return; }
      if (e.target.closest('[data-split-ask-no]')) closeAsk(E, true);
    });
    host.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || !E.split.ask) return;
      const bs = [...host.querySelectorAll('[data-split-ask] button')];
      const i = bs.indexOf(document.activeElement);
      e.preventDefault();
      bs[(i + (e.shiftKey ? bs.length - 1 : 1)) % bs.length].focus();
    });
  }

  C.splitPanel = { TEXT, words, errorText, fresh, html, bind, bindAsk, closeAsk };
})(globalThis);

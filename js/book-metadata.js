/* ═══════════════════════════════════════════════════
   NicheInk · Step 10 Metadata (designs 97, 97b; v3 stage 1)
   /js/book-metadata.js   (used by app/book.html)

   Registers kdpBookSteps[10]. Part 4: the frame. Opening 10 makes the
   book's book_metadata row once (kdp.ensureMetadata: only book_id is sent,
   the database fills the KDP first and last name from the pen name), then
   reads metadata_json and draws the page frame of 97: the seven section
   cards and the "Ready for 11 Publish" card. Loading draws the same frame
   with skeleton lines; a failed read draws the error with Retry; a book that
   is not the user's is "Book not found". The fields come in Parts 5 to 7.

   The rail mark: done = locked_at is set (the check), needs_review = the
   amber dot. js/book.js reads it with the book (books.book_metadata); a read
   here puts the newest one on the book and redraws the sidebar.

   10 is not a one-screen step: the page scrolls, as 07.
═══════════════════════════════════════════════════ */

(function () {
  const { esc, ICON } = kdpUi;
  const STEP = 10;
  // The section cards of 97, in page order: [id, title]. The titles are the design's words.
  const SECTIONS = [
    ['det', 'Book details'],
    ['desc', 'Description'],
    ['kw', 'Keywords · 7 boxes'],
    ['cat', 'Categories · up to 3'],
    ['aud', 'Audience and rights'],
    ['ai', 'AI-generated content'],
    ['prt', 'Print details · from 08 Format']
  ];
  const READY = ['rd', 'Ready for 11 Publish'];

  let ctx = null, book = null, host = null;
  let state = 'idle';              // loading | error | ready
  let data = null;                 // the metadata_json reply
  let loadSeq = 0;

  const one = (rel) => (Array.isArray(rel) ? rel[0] : rel) || null;
  const markOf = (b) => one(b && b.book_metadata);
  const active = () => !!(ctx && ctx.isActive(STEP) && host && host.isConnected);

  /** The 10 mark of the row metadata_json returned onto the book; the sidebar is drawn again when it changed. */
  function adoptMark(row) {
    const next = row ? { locked_at: row.locked_at || null, needs_review: !!row.needs_review, review_reasons: row.review_reasons || [] } : null;
    const was = JSON.stringify(markOf(book));
    book.book_metadata = next;
    if (JSON.stringify(next) !== was) ctx.refresh();
  }

  function card([id, title], body, side) {
    return `<section class="meta-card${side ? ' meta-side-card' : ''}" aria-labelledby="meta-h-${id}"${state === 'loading' ? ' aria-hidden="true"' : ''}>
        <h2 id="meta-h-${id}" class="meta-label">${esc(title)}</h2>${body}</section>`;
  }

  const SKELETON = '<div class="skel skel-line"></div><div class="skel skel-line skel-w40"></div>';

  function frame() {
    const body = state === 'loading' ? SKELETON : '';
    return `<div class="meta-main">${SECTIONS.map((s) => card(s, body)).join('')}</div>
      <div class="meta-side">${card(READY, body, true)}</div>
      ${state === 'loading' ? '<p class="sr-only" role="status">Loading Metadata…</p>' : ''}`;
  }

  function paint() {
    if (!active()) return;
    host.setAttribute('data-meta-state', state);
    if (state === 'error') {
      host.innerHTML = `<div class="center-state"><div class="state-box" role="alert">
          <div class="state-icon danger" aria-hidden="true">${ICON.warn(26)}</div>
          <h2>We couldn't load Metadata</h2>
          <p>Check your connection, then try again.</p>
          <div class="state-actions"><button type="button" class="btn btn-primary" data-meta-retry>Retry</button></div>
        </div></div>`;
      return;
    }
    host.innerHTML = frame();
  }

  async function load() {
    const seq = ++loadSeq;
    state = 'loading';
    paint();
    let res;
    try { res = await kdp.ensureMetadata(book.id); } catch (e) { res = { error: e }; }
    if (seq !== loadSeq || !active()) return;
    if (res.error) {
      if (res.error.notFound) { ctx.notFound(); return; }
      state = 'error';
      paint();
      return;
    }
    data = res.data;
    state = 'ready';
    adoptMark(data.metadata);
    paint();
  }

  function onClick(e) {
    const t = e.target.closest('button');
    if (!t || !host.contains(t) || t.disabled) return;
    if (t.matches('[data-meta-retry]')) load();
  }

  function render(root) {
    root.innerHTML = '<div class="meta" data-meta></div>';
    host = root.querySelector('[data-meta]');
    host.addEventListener('click', onClick);
    load();
  }

  window.kdpBookSteps = window.kdpBookSteps || {};
  window.kdpBookSteps[STEP] = {
    init(b, c) { book = b; ctx = c; },
    render,
    /** Done = Finish Metadata locked the step (0042 locked_at). */
    isDone: (b) => { const m = markOf(b); return !!(m && m.locked_at); },
    /** A title, subtitle or pen name change after 10 had text (0042 review triggers). */
    needsReview: (b) => { const m = markOf(b); return !!(m && m.needs_review); },
    blockers: () => 0,
    /** Tests and later parts: the last metadata_json reply. */
    _debug: () => ({ state, data })
  };
})();

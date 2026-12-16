/* ═══════════════════════════════════════════════════
   NicheInk · Step 11 Publish (designs 98, 98b, 98c; v3 stage 2)
   /js/book-publish.js   (used by app/book.html; load js/publish-rules.js
   and the files it names first)

   Registers kdpBookSteps[11]. 11 asks for nothing, uses no AI and sends
   nothing to KDP. It reads the book once (kdp.getPublish) and shows what
   js/publish-rules.js says about it. 98c wins where 98 and 98b differ.

   Part 4 (this file): the page frame with empty cards, loading, could not
   load, not found, the check on 11 and the state of the header button.
   Later: Part 5 the kit rows, notes and banner; Part 6 Files and the zip;
   Part 7 the Finish dialogs, the finished book and A+ Content.

   - Opening 11 waits for what the step before still saves (ctx.settled,
     at most 4 s), so an edit made in 10 right before Next is in the read.
     It shows saved values only.
   - The read brings the book's row with it, so a book reopened or a 10
     unlocked in another tab loses its check here.
═══════════════════════════════════════════════════ */

(function () {
  const { esc, ICON } = kdpUi;
  const P = window.kdpPublishRules;
  const STEP = 11;
  const READING = 'Reading 10 Metadata and your files…';
  const SIDE = [['files', 'Files'], ['aplus', 'A+ Content']];

  let book = null, ctx = null, host = null;
  let state = 'loading';   // loading | error | ready
  let data = null;         // the kdp.getPublish reply
  let refusal = [];        // kdpPublishRules.finishRefusal(data): the list of 98b's "This book can't be finished yet" (Part 7)
  let errors = '';         // the banner's count of 11's own errors, "Not done yet: N error(s)" (98b), '' with none
  let loadSeq = 0;

  const BARS = `<div class="pub-bars" aria-hidden="true">${'<div class="skel"></div>'.repeat(4)}</div>`;

  function card(id, title, from, body) {
    return `<section class="pub-card" aria-labelledby="pub-h-${id}">
        <div class="pub-head"><h2 id="pub-h-${id}" class="pub-label">${esc(title)}</h2>${from ? `<span class="pub-from">${esc(from)}</span>` : ''}</div>${body}</section>`;
  }

  /** The cards of 98. While it reads: the first one says so, and gray bars stand where the rows will be (98c). */
  function frame() {
    const loading = state === 'loading', bars = loading ? BARS : '';
    const reading = `<p class="pub-reading" data-pub-reading><span class="spinner" aria-hidden="true"></span>${READING}</p>`;
    const kit = P.kitRows(data).map((c, i) => card(c.id, c.title, c.from, (loading && !i ? reading : '') + bars));
    return `<div class="pub-main">${kit.join('')}</div>
      <div class="pub-side">${SIDE.map(([id, title]) => card(id, title, '', bars)).join('')}</div>`;
  }

  const errorHtml = () => `<div class="pub-ban" data-level="error" role="alert">
      <span class="pub-ban-icon">${ICON.warn(20)}</span>
      <div><p class="pub-ban-title">We couldn’t load 11 Publish</p>
        <p class="pub-ban-text">Check your connection, then try again. Nothing was changed.</p>
        <button type="button" class="btn btn-secondary" data-pub-retry>Retry</button></div></div>`;

  function paint() {
    host.dataset.pubState = state;
    host.innerHTML = state === 'error' ? errorHtml() : frame();
    ctx.say(state === 'loading' ? READING : '');   // the error box is an alert: it says itself
    ctx.setGate();
  }

  async function load() {
    const seq = ++loadSeq;
    state = 'loading';
    data = null;
    refusal = [];
    errors = '';
    paint();
    await ctx.settled();
    let res;
    try { res = await kdp.getPublish(book.id); } catch (e) { res = { error: e }; }
    if (seq !== loadSeq || !ctx.isActive(STEP)) return;
    if (res.error) {
      if (res.error.notFound) { ctx.notFound(); return; }
      state = 'error';
      paint();
      return;
    }
    data = res.data;
    refusal = P.finishRefusal(data);
    errors = P.banner(P.notes(data)).count;
    state = 'ready';
    const { status, completed_at, updated_at, outline_approved_at, book_metadata } = data.book;
    ctx.setStatus({ status, completed_at, updated_at, outline_approved_at, book_metadata });
    paint();
  }

  window.kdpBookSteps = window.kdpBookSteps || {};
  window.kdpBookSteps[STEP] = {
    init(b, c) { book = b; ctx = c; },
    render(root) {
      root.innerHTML = '<div class="pub" data-pub></div>';
      host = root.querySelector('[data-pub]');
      host.addEventListener('click', (e) => {
        if (!e.target.closest('[data-pub-retry]')) return;
        document.querySelector('[data-step-title]').focus();   // Retry goes away with its box
        load();
      });
      load();
    },
    /** The book is completed and 10 is locked (owner, Dec 16). */
    isDone: (b) => P.check11(b),
    /**
     * The header button in Next's place (98). Off only for 11's own errors (98b): 10 not finished, the Print PDF
     * or the cover missing or out of date, a match problem. What complete_book() still needs (a section not Final,
     * the outline not approved) leaves it on with no note: in Part 7 a press opens 98b's list of it. "Finished"
     * and off once 11 is done (98c).
     */
    finish: () => (P.check11(book) ? { label: 'Finished', on: false } : { label: 'Finish book', on: state === 'ready' && !errors }),
    nextNote: () => (P.check11(book) || state !== 'ready' ? '' : errors),
    /** Tests and later parts: the last read, the error count and what complete_book() would refuse. */
    _debug: () => ({ state, data, errors, refusal })
  };
})();

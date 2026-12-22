/* ═══════════════════════════════════════════════════
   KDP Lab — Book page (design 05)
   /js/book.js   (used by app/book.html)

   URL: book.html?id=<book uuid>&step=<1..11>. The step stays in the URL,
   so a reload keeps it. Next writes books.current_step when it moves past
   the furthest step reached; Back and the sidebar never write it.

   Steps with a screen register in window.kdpBookSteps (E7.1: 01 Brief in
   js/book-brief.js; E7.2: 02 Research in js/book-research.js; E8.1:
   03 Positioning in js/book-positioning.js; E8.2: 04 Title in
   js/book-title.js; E9.1: 05 Outline in js/book-outline.js):
   init(book, ctx) once, render(root) on each visit,
   isDone(book) for the sidebar mark, blockers() for the Next button,
   missing() for what is still needed (one short sentence, '' when done),
   optional doneMark: 'lock' (03 shows a lock instead of a check),
   optional needsReview(book) for the "Needs review" flag.
   The reason shows under each step in the sidebar and next to Next. Only
   01 Brief blocks Next; on 02 to 04 the note only informs.
   A title marked "Needs review" (books.title_needs_review, set by an
   unlock of 03) shows a warning on 04, chapters marked "Needs review"
   (chapters.needs_review, same unlock) one on 05.
   E10.1: 06 Write in js/book-write.js. A step may define
   leave(): called when another step opens or on Exit to Books (Write saves
   the typed text as a version there; Exit waits for it, at most 4 s).
   E10.2: a step may define confirmLeave(): resolves false to stay (Write
   asks "Stop and leave?" while the AI writes). go, Exit and Back/Forward
   wait for it.
   E12 fix batch 3: ctx.setStatus(fields) updates the book's status (Write's
   Mark book as completed); ctx.reloadStatus() reads it again. E16.1 (owner,
   Nov 18): no step shows the "This book is marked completed" strip any more
   (design 22f, 13 replaced); Reopen book stays in the 06 Write foot and the
   Books card menu, the Completed mark on the Books card.
   Opening a step of a completed book reads the status again, because a
   change elsewhere (an outline edit, an unlock of 03) reopens it (0026).
   E14.3 (designs 51, 51b, 57): one sidebar lists 01 to 09, and the rail
   lists them one by one. 07 Quality Control is js/book-qc.js. Its
   mark comes from qc_mark: read at load, on every step change, after a run
   (ctx.readQcMark) and 2 s after 06 saves (ctx.refresh, debounced; a draft
   passes { draft: true } and is left out: a draft is not in the run's key).
   E13.2 (designs 41, 51b): 08 Format is js/book-format.js. On 08 the
   header button reads "Export files" and opens the 08 panel when the step
   has one (openExport); other steps keep the E11 dialog. The note says what 08 still needs; Next opens 09 (E16).
   ctx.go(n, { focus }) opens a step and asks it to focus one control
   (07 "How to add one" → 08 at the Copyright row).
   E16 Part 4 (designs 58, 73): 09 Cover is js/cover/editor.js. A step may set
   its own Next:
   nextOff() (09: off until a current export, Part 10), nextTitle (09: the
   button's title, "10 Metadata"; v3 stage 1: no tip, Next opens 10), and
   nextNote() (09: "Fix 3 problems before export."). exportLabel names the
   header button.
   PRODUCE gate 2 G5 (design 95, owner Dec 14): every step, 01 to 11, opens with
   the rail (76 px), and the steps button is on every step. Open or closed is
   one choice for all steps and books, kept on this computer (RAIL_KEY). In the
   rail each row's note and state are its hover title and aria-label.
   v3 stage 1 Part 4 (designs 97, 97b): 10 Metadata is js/book-metadata.js.
   RELEASE counts "n of 2 done". 10's check is book_metadata.locked_at and its
   amber dot needs_review, read with the book (getBook) and again when 10 opens.
   09's Next opens 10. The header Export shows on 08 and 09 only.
   Part 7: a step may give savedAt(book), the time its Saved line shows (10:
   its own row). ctx.readMetaMark() reads 10's lock and review mark again
   after 04 or 01 changed what 10 locks.
   v3 stage 2 Part 4 (designs 98, 98b, 98c): 11 Publish is js/book-publish.js,
   the last step. Its check is kdpPublishRules.check11 (the book completed and
   10 locked). 10's Next opens it. A step may define finish() → { label, on }:
   then "Finish book" stands in Next's place.
   Part 5b: after a window resize the open step's row shows again, when it
   was in view before (rowSeen).
   ctx.say(text) fills the one status line of the page ([data-step-status]).
   The step area is not a live region, so a step that is drawn again is not
   read out again (owner, Q16).
═══════════════════════════════════════════════════ */

(async function () {
  const TOTAL_STEPS = 11;
  const LAST_STEP = 11;                 // the last step with a screen (v3 stage 2: 11 Publish)
  const RAIL_KEY = 'nicheink.steps.panel';   // "open" or "closed", on this computer (design 95)
  const ROW_CLEAR = 4;   // px between the open step's row and the Saved line or the pinned top
  const FORMAT_STEP = 8;
  const COVER_STEP = 9;
  const META_STEP = 10;
  const QC_STEP = 7;
  const PUBLISH_STEP = 11;
  const MARK_DELAY = 2000;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const STEPS = {
    1: { group: 'Plan', name: 'Brief' },
    2: { group: 'Plan', name: 'Research' },
    3: { group: 'Plan', name: 'Positioning' },
    4: { group: 'Plan', name: 'Title' },
    5: { group: 'Produce', name: 'Outline' },
    6: { group: 'Produce', name: 'Write' },
    7: { group: 'Produce', name: 'Quality Control' },
    8: { group: 'Package', name: 'Format' },
    9: { group: 'Package', name: 'Cover' },
    10: { group: 'Release', name: 'Metadata' },
    11: { group: 'Release', name: 'Publish' }
  };

  const nav = document.querySelector('[data-book-nav]');
  const head = document.querySelector('[data-book-head]');
  const content = document.querySelector('[data-book-content]');
  const backBtn = document.querySelector('[data-back]');
  const nextBtn = document.querySelector('[data-next]');
  const nextNote = document.querySelector('[data-next-note]');
  const finishBtn = document.querySelector('[data-finish-book]');   // 10 has its own [data-finish]
  const statusLine = document.querySelector('[data-step-status]');
  const MODULES = window.kdpBookSteps || {};
  const PLAN_STEPS = [1, 2, 3, 4];
  const stepLabel = document.querySelector('[data-step-label]');
  const stepTitle = document.querySelector('[data-step-title]');

  const CHECK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
  const LOCK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const WARN = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5M12 18h.01"/></svg>';

  const { esc, ICON } = kdpUi;
  const SAVE_WARN = ICON.warn(16);
  const one = (rel) => (Array.isArray(rel) ? rel[0] : rel) || null;
  const pad = (n) => String(n).padStart(2, '0');

  const params = new URLSearchParams(location.search);
  const bookId = params.get('id') || '';
  let step = readStep(params.get('step'));
  // v3 stage 3 Part 5: a view of a step, in the step's place (&view=aplus: A+ Content, a view of 11). null: the step itself.
  const readView = (v, n) => (v === 'aplus' && n === PUBLISH_STEP ? 'aplus' : null);
  let view = readView(params.get('view'), step);
  // v3 stage 3 Part 6: &module=<id> in the A+ view is the picture editor of that module (the page checks the id).
  const readModule = (m, v) => (v === 'aplus' && /^[A-Za-z0-9_-]{1,64}$/.test(m || '') ? m : null);
  let viewModule = readModule(params.get('module'), view);
  const viewSave = document.querySelector('[data-view-save]');
  const backLabel = document.querySelector('[data-back-label]');
  let book = null;
  const saves = {};   // step number → its last save state { state, message, canRetry, at }
  const layout = document.querySelector('.book-layout');
  let panelOpen = readPanel();   // the steps sidebar: open, or folded to the rail
  let saveSeq = 0;
  let qcMark = null;      // { checked_at, current } of the last run, null before the first
  let markSeq = 0, markTimer = null;
  let leaving = Promise.resolve();   // the version 06 saves when it is left

  function readPanel() {
    try { return localStorage.getItem(RAIL_KEY) === 'open'; } catch (e) { return false; }   // blocked: the rail
  }

  function setPanel(on) {
    const seen = !rowOff();
    panelOpen = on;
    try { localStorage.setItem(RAIL_KEY, on ? 'open' : 'closed'); } catch (e) { /* blocked: kept for this visit only */ }
    applyRail();
    if (seen) showRow();   // the rows have other heights in the other shape
  }

  function readStep(value) {
    const n = parseInt(value, 10);
    return n >= 1 && n <= LAST_STEP ? n : 1;
  }

  function workingTitle(b) {
    const brief = one(b.book_briefs);
    return (b.title || (brief && brief.topic_text) || '').trim() || 'Untitled book';
  }

  /** The newest save time: the book row, its Brief or its positioning. 10 has its own row, so its own time (STOP 5 point 14). */
  function lastSaved(b) {
    const own = MODULES[step] && MODULES[step].savedAt && MODULES[step].savedAt(b);
    if (own) return own;
    const brief = one(b.book_briefs);
    const pos = one(b.positioning);
    const times = [b.updated_at, brief && brief.updated_at, pos && pos.updated_at].filter(Boolean);
    return times.sort().pop();
  }

  const isDone = (n) => !!(MODULES[n] && MODULES[n].isDone && MODULES[n].isDone(book));
  /** What step n still needs, or '' (done, or no reason to show). */
  const missing = (n) => (!isDone(n) && MODULES[n] && MODULES[n].missing ? MODULES[n].missing() : '');
  const lowerFirst = (t) => t.charAt(0).toLowerCase() + t.slice(1);

  function savedText(iso) {
    const mins = Math.round((Date.now() - new Date(iso)) / 60000);
    if (mins < 1) return 'Saved just now';
    if (mins < 60) return `Saved ${mins} min ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `Saved ${hours} hour${hours === 1 ? '' : 's'} ago`;
    return `Saved ${new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  }

  /* ── Rendering ───────────────────────────── */

  /** A completed book may have been reopened elsewhere: read its status again (no error shown). */
  async function readStatus() {
    let res;
    try { res = await kdp.getBookStatus(bookId); } catch (e) { return; }
    if (!res.error && res.data) ctx.setStatus(res.data);
  }

  const isLocked = (n) => isDone(n) && MODULES[n].doneMark === 'lock';
  const inReview = (n) => (n === 4 && book.title_needs_review) || !!(MODULES[n] && MODULES[n].needsReview && MODULES[n].needsReview(book));

  /** The row in words, for the rail (design 95): "02 Research, needs 3 competitors and 1 source", "04 Title, needs review". */
  function rowLabel(n) {
    if (n === QC_STEP) return `07 ${STEPS[QC_STEP].name}, ${!qcMark ? 'not run' : qcMark.current ? 'done' : 'out of date'}`;
    const need = missing(n);
    return [`${pad(n)} ${STEPS[n].name}`, lowerFirst(need), isLocked(n) ? 'locked' : isDone(n) ? 'done' : '', inReview(n) ? 'needs review' : ''].filter(Boolean).join(', ');
  }

  function stepLink(n) {
    if (n === QC_STEP) return qcLink();
    const s = STEPS[n];
    const current = n === step ? ' aria-current="step"' : '';
    const done = isDone(n);
    const lock = isLocked(n);
    const review = inReview(n);
    // Rule D (E14.3, design 53): on its own screen a done step shows the check, as 07. 08 follows it
    // (E13.2 Part 5), 10 (v3, design 97b Done) and 11 (98b); 01 to 06 keep the v1 look (E14.3 B).
    const ownCheck = done && n === step && (n === FORMAT_STEP || n === META_STEP || n === PUBLISH_STEP);
    const mark = lock ? LOCK : (done && (n !== step || ownCheck) ? CHECK : '');
    const state = lock ? ', locked' : (done ? ', done' : '');
    const need = missing(n);
    const name = need
      ? `<span class="step-name">${s.name}<span class="sr-only">, </span><span class="step-missing" data-step-missing>${esc(need)}</span></span>`
      : s.name;
    return `<a class="step-link${done ? ' is-done' : ''}${ownCheck ? ' has-check' : ''}${lock ? ' is-locked' : ''}${need ? ' has-missing' : ''}" href="?id=${encodeURIComponent(bookId)}&step=${n}" data-step="${n}"${current}>
        <span class="step-mark" aria-hidden="true">${mark}</span><span class="step-num">${pad(n)}</span>${name}${state ? `<span class="sr-only">${state}</span>` : ''}${review ? `<span class="step-flag">${SAVE_WARN}Needs review</span><span class="step-dot" aria-hidden="true"></span>` : ''}</a>`;
  }

  /**
   * 07 in the sidebar and the rail (design 57). A run with warnings is still
   * done. Open on the screen, the row shows its check when done (design 53).
   * "Out of date" takes a second line: the row has no room for it beside the name.
   */
  function qcLink() {
    const done = !!(qcMark && qcMark.current);
    const stale = !!qcMark && !qcMark.current;
    const name = stale
      ? `<span class="step-name">${STEPS[QC_STEP].name}<span class="step-flag is-tag">${SAVE_WARN}Out of date</span></span><span class="step-dot" aria-hidden="true"></span>`
      : STEPS[QC_STEP].name;
    return `<a class="step-link${done ? ' is-done has-check' : ''}${stale ? ' has-missing' : ''}" href="?id=${encodeURIComponent(bookId)}&step=${QC_STEP}" data-step="${QC_STEP}" aria-label="${rowLabel(QC_STEP)}"${step === QC_STEP ? ' aria-current="step"' : ''}>
        <span class="step-mark" aria-hidden="true">${done ? CHECK : ''}</span><span class="step-num">${pad(QC_STEP)}</span>${name}</a>`;
  }

  /** The sidebar is the rail or the open panel, the same on every step (design 95); the button changes it. */
  function applyRail() {
    const rail = !panelOpen;
    layout.classList.toggle('is-rail', rail);
    const exitLink = document.querySelector('.exit-link');
    if (exitLink) exitLink.title = rail ? 'Exit to Books' : '';
    const btn = nav.querySelector('[data-rail-toggle]');
    if (btn) {
      btn.setAttribute('aria-expanded', String(!rail));
      btn.title = rail ? 'Open the steps sidebar' : 'Fold the steps sidebar';
      btn.setAttribute('aria-label', btn.title);
    }
    // The rail has no words: hover and screen readers get the whole row (designs 57, 95). In the panel the
    // row's own words are read; 07 keeps its label there (design 57).
    nav.querySelectorAll('a[data-step]').forEach((a) => {
      const n = Number(a.dataset.step);
      if (rail) a.title = rowLabel(n); else a.removeAttribute('title');
      if (rail || n === QC_STEP) a.setAttribute('aria-label', rowLabel(n)); else a.removeAttribute('aria-label');
    });
  }

  /** How far the open step's row is out of view in the sidebar: > 0 under the Saved line, < 0 under the pinned top, 0 in view. */
  function rowOff() {
    const row = nav.querySelector('a[aria-current="step"]');
    const line = nav.querySelector('[data-saved-line]');
    if (!row || !line) return 0;
    const r = row.getBoundingClientRect();
    const under = r.bottom - line.getBoundingClientRect().top;
    const top = parseFloat(getComputedStyle(document.querySelector('.book-nav'), '::before').height);   // design 95 rule 8
    return under > 0 ? under : Math.min(0, r.top - top);
  }

  /** A step that opens shows its own row (owner, G5). Only the sidebar scrolls, as little as needed; the focus stays. */
  function showRow() {
    const off = rowOff();
    if (off) document.querySelector('.book-nav').scrollTop += off + Math.sign(off) * ROW_CLEAR;
    rowSeen = !rowOff();
  }

  // v3 stage 2 Part 5b: a window that grows lets the sidebar's scroll fall back to 0, and when it shrinks again
  // nothing scrolled the open row back (found at 900 × 800). After a resize the row shows again, but only when it
  // was in view before: a sidebar the writer scrolled stays where it is. rowSeen follows the sidebar's own scroll.
  let rowSeen = true;
  document.querySelector('.book-nav').addEventListener('scroll', () => { rowSeen = !rowOff(); }, { passive: true });
  window.addEventListener('resize', () => { if (rowSeen) showRow(); });

  /** Reads the 07 mark. A failed read keeps the mark on screen. */
  async function readMark() {
    clearTimeout(markTimer);
    const seq = ++markSeq;
    let res;
    try { res = await kdp.getQcMark(bookId); } catch (e) { return; }
    if (seq !== markSeq || res.error) return;
    const was = qcMark;
    qcMark = res.data;
    if (!was === !qcMark && (!was || was.current === qcMark.current)) return;
    // E13.2: 08's Ready box ends with the 07 line.
    if (MODULES[step] && MODULES[step].qcMarkChanged) MODULES[step].qcMarkChanged();
    const row = nav.querySelector(`[data-step="${QC_STEP}"]`);
    if (!row) return;
    const focused = document.activeElement === row;
    const seen = !rowOff();
    row.outerHTML = qcLink();
    applyRail();
    if (seen) showRow();   // "Out of date" makes the row taller in the panel
    if (focused) nav.querySelector(`[data-step="${QC_STEP}"]`).focus();
  }

  /** After a version 06 is still saving: then the mark sees it. */
  function markAfterLeave() {
    const at = leaving;
    at.then(() => { if (at === leaving) readMark(); });
  }

  function markSoon() {
    clearTimeout(markTimer);
    markTimer = setTimeout(readMark, MARK_DELAY);
  }

  function renderNav() {
    const title = workingTitle(book);
    const pen = one(book.pen_names);
    // A note that arrives late must not push the row out; a sidebar the writer scrolled stays where it is.
    const seen = !rowOff();
    nav.innerHTML = `
      <button type="button" class="rail-toggle" data-rail-toggle>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>
      </button>
      <div class="book-id">
        <div class="cover-ph mini" aria-hidden="true">
          <div class="cover-ph-title">${esc(title)}</div><div class="cover-ph-rule"></div>
          <div class="cover-ph-pen">${esc(pen ? pen.name : '')}</div>
        </div>
        <div>
          <div class="book-id-title">${esc(title)}</div>
          <div class="book-id-pen${pen ? '' : ' none'}">${esc(pen ? pen.name : 'No pen name yet')}</div>
        </div>
      </div>
      <div class="step-group">
        <div class="step-group-head"><span class="group-name">PLAN</span><span class="group-count">${PLAN_STEPS.filter(isDone).length} of 4 done</span></div>
        ${[1, 2, 3, 4].map(stepLink).join('')}
      </div>
      <div class="step-group">
        <div class="step-group-head"><span class="group-name">PRODUCE</span></div>
        ${[5, 6, QC_STEP].map(stepLink).join('')}
      </div>
      <div class="step-group">
        <div class="step-group-head"><span class="group-name">PACKAGE</span></div>
        ${stepLink(FORMAT_STEP)}${stepLink(COVER_STEP)}
      </div>
      <div class="step-group">
        <div class="step-group-head"><span class="group-name">RELEASE</span><span class="group-count">${[META_STEP, PUBLISH_STEP].filter(isDone).length} of 2 done</span></div>
        ${stepLink(META_STEP)}${stepLink(PUBLISH_STEP)}
      </div>
      <div class="sidebar-spacer"></div>
      <div class="saved-line" data-saved-line aria-live="polite"></div>`;
    renderSaveLine();
    applyRail();
    if (seen) showRow();
  }

  /**
   * What the shared save line shows. An error with Retry (edits still unsaved)
   * stays until its own step saves, so a save on another step cannot hide it;
   * the newest such error wins. Otherwise Saving… while any step saves, else
   * the newest state.
   */
  function saveView() {
    const all = Object.keys(saves).map((k) => ({ ...saves[k], owner: Number(k) })).sort((a, b) => b.at - a.at);
    return all.find((v) => v.state === 'error' && v.canRetry)
      || all.find((v) => v.state === 'saving')
      || all[0]
      || { state: 'idle', message: '', canRetry: false, owner: 1 };
  }

  /** The sidebar save line: time of the last save, Saving…, or an error with Retry. */
  function renderSaveLine() {
    const el = nav.querySelector('[data-saved-line]');
    if (!el) return;
    const v = saveView();
    el.dataset.state = v.state;
    if (v.state === 'saving') {
      el.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>Saving…</span>';
    } else if (v.state === 'error') {
      el.innerHTML = `<span class="save-error">${SAVE_WARN}<span></span></span>${v.canRetry ? '<button type="button" class="link-btn" data-retry-save>Retry</button>' : ''}`;
      el.querySelector('.save-error span').textContent = v.message || "Couldn't save.";
      const retry = el.querySelector('[data-retry-save]');
      // Retry goes to the step whose save failed.
      if (retry) retry.addEventListener('click', () => MODULES[v.owner] && MODULES[v.owner].retrySave());
    } else {
      el.innerHTML = `${CHECK}<span>${savedText(lastSaved(book))}</span>`;
    }
  }

  /**
   * Next is blocked while the step has required fields left (design 16; only
   * 01 Brief has them). The note says what is missing: on a blocking step the
   * reason itself, otherwise "Not done yet: …" (Next stays on).
   */
  function setGate() {
    const m = MODULES[step];
    const left = m && m.blockers ? m.blockers() : 0;
    // E16: a step with its own Next (09) decides on and off itself.
    const own = !!(m && m.nextOff);
    nextBtn.disabled = own ? !!m.nextOff() : left > 0;
    if (m && m.nextTitle) nextBtn.title = m.nextTitle; else nextBtn.removeAttribute('title');
    // v3 stage 3 Part 5 (99): a view has no Next and no Finish; its save state is in their place.
    if (view) {
      nextBtn.hidden = true;
      finishBtn.hidden = true;
      nextNote.textContent = '';
      nextNote.hidden = true;
      return;
    }
    // v3 stage 2 (98): 11 has "Finish book" in Next's place.
    const finish = m && m.finish ? m.finish() : null;
    nextBtn.hidden = !!finish;
    finishBtn.hidden = !finish;
    if (finish) {
      finishBtn.disabled = !finish.on;
      finishBtn.querySelector('[data-finish-label]').textContent = finish.label;
    }
    const need = m && m.missing ? m.missing() : '';
    let note = '';
    if (m && m.nextNote) note = m.nextNote();
    else if (left) note = need || `${left} required field${left === 1 ? '' : 's'} left`;
    else if (need && !isDone(step)) note = `Not done yet: ${lowerFirst(need)}.`;
    nextNote.textContent = note;
    nextNote.hidden = !note;
    nextBtn.setAttribute('aria-describedby', 'nextNote');
  }

  const ctx = {
    content: () => content,
    isActive: (n) => n === step,
    /** What the page says to a screen reader: one short line, '' to clear it. */
    say(text) { statusLine.textContent = text; },
    setGate,
    /** opts.draft: only a draft was saved, which never moves the 07 mark. */
    refresh(opts) {
      renderNav();
      setGate();
      document.title = `${viewHead() ? viewHead().title : STEPS[step].name} · ${workingTitle(book)} · NicheInk`;
      if (step === 6 && !(opts && opts.draft)) markSoon();
    },
    /** v3 stage 3 Part 5: the open view of the step ('aplus' on 11), or null. */
    view: () => view,
    /** Opens a view of this step (or the step itself with null), as a link does: a new history entry. */
    setView: (v) => setView(v),
    /** The header's place for a view's save state (design 99: "Saved"). */
    viewSlot: () => viewSave,
    /** v3 stage 3 Part 6: the module in the address (&module=, the A+ picture editor), or null. */
    viewModule: () => viewModule,
    /** Puts a module in the address, or takes it out (null): a new history entry, or opts.replace. The header is drawn again. */
    setViewModule(m, opts) {
      viewModule = readModule(m, view);
      history[opts && opts.replace ? 'replaceState' : 'pushState']({ step, view, module: viewModule }, '', here());
      paintHead();
    },
    /** The header again (the view's label, title and Back changed). */
    refreshHead: () => paintHead(),
    /** The 07 mark: { checked_at, current }, or null before the first run. */
    qcMark: () => qcMark,
    readQcMark: () => readMark(),
    /** Resolves when the version 06 saves on leaving is in, at most 4 s (as Exit). */
    settled: () => Promise.race([leaving, new Promise((r) => setTimeout(r, 4000))]),
    /** owner = the step number that saves (default 1, the Brief). */
    renderSave(state, message, canRetry, owner = 1) {
      saves[owner] = { state, message, canRetry, at: ++saveSeq };
      renderSaveLine();
    },
    notFound() { renderNotFound(); },
    /** E12 fix batch 3: the book's status changed (status, completed_at, updated_at). */
    setStatus(fields) {
      const was = book.status;
      Object.assign(book, fields);
      renderNav();
      if (was !== book.status && MODULES[step] && MODULES[step].statusChanged) MODULES[step].statusChanged();
    },
    reloadStatus: () => readStatus(),
    /**
     * v3 stage 1 Part 7: the database may have marked 10 for review (a new title, subtitle or pen name), or 10 was
     * locked in another tab: read its mark again and draw the sidebar. Quiet when the read fails. refused: a save came
     * back as locked, so read it even when this page never saw a 10 row.
     */
    readMetaMark: (refused) => (MODULES[META_STEP] && MODULES[META_STEP].readMark ? MODULES[META_STEP].readMark(refused) : Promise.resolve()),
    /**
     * Open another step, as a sidebar link does (Brief "Open 02 Research").
     * opts.focus: a control the step focuses once it is drawn (step's focusOn).
     */
    go: (n, opts) => go(n, true, opts)
  };

  /** The header of the open view (its label, title and Back), from the step's module; null outside a view. */
  function viewHead() {
    const m = view && MODULES[step];
    return m && m.viewHead ? m.viewHead(view) : null;
  }

  /** The header's label, title and Back (a view's own, from its module), and the tab title. */
  function paintHead() {
    const s = STEPS[step], vh = viewHead();
    stepLabel.textContent = vh ? vh.label : `${s.group.toUpperCase()} · STEP ${step} OF ${TOTAL_STEPS}`;
    stepTitle.textContent = vh ? vh.title : s.name;
    // 99e card 20: "Back to 11" when the header is narrow (css/aplus.css).
    backLabel.innerHTML = vh ? `<span class="back-long">${vh.back}</span><span class="back-short" aria-hidden="true">${vh.backShort || vh.back}</span>` : 'Back';
    if (vh) backBtn.setAttribute('aria-label', vh.back); else backBtn.removeAttribute('aria-label');
    viewSave.hidden = !vh;
    if (!vh) viewSave.innerHTML = '';
    head.classList.toggle('is-view', !!vh);
    if (book) document.title = `${vh ? vh.title : s.name} · ${workingTitle(book)} · NicheInk`;
  }

  function renderStep(moveFocus) {
    const s = STEPS[step], vh = viewHead();
    head.hidden = false;   // "Book not found" hid it (renderMessage); the browser's Back can still open a step
    paintHead();
    // A step opened by a link: the focus on its title says it. On load, Back and Forward the focus stays.
    ctx.say(moveFocus ? '' : vh ? `${vh.title}, a page of step ${step}` : `Step ${step} of ${TOTAL_STEPS}, ${s.name}`);
    backBtn.disabled = step === 1 && !vh;
    const exportLabel = document.querySelector('[data-export-label]');
    const mod = MODULES[step];
    if (exportLabel) exportLabel.textContent = mod && mod.exportLabel ? mod.exportLabel : step === FORMAT_STEP ? 'Export files' : 'Export';
    const exportBtnEl = document.querySelector('[data-export]');
    // E17 N3 (design 78): Export shows from 08 on. Markdown stays in the Books card menu and the 08 Word row.
    // v3 stage 1 (design 97): not on 10, which makes no files.
    if (exportBtnEl) exportBtnEl.hidden = step < FORMAT_STEP || step > COVER_STEP;
    renderNav();
    showRow();
    if (book.status === 'completed') readStatus();
    markAfterLeave();
    content.classList.add('has-step');
    MODULES[step].render(content);
    setGate();   // the tab title: paintHead (Part 6)
    if (moveFocus) stepTitle.focus();
  }

  /** The address of the open step (and view). */
  const here = () => `?id=${encodeURIComponent(bookId)}&step=${step}${view ? `&view=${view}` : ''}${view && viewModule ? `&module=${encodeURIComponent(viewModule)}` : ''}`;

  function renderLoading() {
    head.hidden = true;
    nav.innerHTML = `<div class="book-id" aria-hidden="true"><div class="cover-ph mini skel"></div>
      <div class="skel-stack"><div class="skel skel-title"></div><div class="skel skel-line skel-w40"></div></div></div>`;
    content.innerHTML = '';
    ctx.say('Loading the book…');
  }

  function renderMessage({ title, text, action, danger }) {
    head.hidden = true;
    nav.innerHTML = '';
    ctx.say(danger ? '' : title);   // an error box is an alert: it says itself
    content.innerHTML = `
      <div class="center-state">
        <div class="state-box"${danger ? ' role="alert"' : ''}>
          <div class="state-icon${danger ? ' danger' : ''}" aria-hidden="true">${WARN}</div>
          <h2>${title}</h2>
          <p>${text}</p>
          <div class="state-actions">${action}</div>
        </div>
      </div>`;
  }

  function renderNotFound() {
    document.title = 'Book not found · NicheInk';
    renderMessage({
      title: 'Book not found',
      text: 'This book does not exist, or it belongs to another account.',
      action: '<a class="btn btn-primary" href="dashboard.html">Go to Books</a>'
    });
  }

  function renderError() {
    renderMessage({
      title: "We couldn't load this book",
      text: 'Check your connection, then try again.',
      action: '<button type="button" class="btn btn-primary" data-retry>Retry</button>',
      danger: true
    });
    content.querySelector('[data-retry]').addEventListener('click', load);
  }

  /* ── Navigation between steps ────────────── */

  /** True when the open step lets us leave (Write asks while the AI writes). */
  async function mayLeave() {
    const m = book && MODULES[step];
    if (!m || !m.confirmLeave) return true;
    // Any error while asking means stay: leaving must never skip "Stop and leave?".
    try { return (await m.confirmLeave()) === true; } catch (e) { return false; }
  }

  async function go(n, moveFocus = true, opts) {
    // A link to the open step closes its view (the rail's 11 on the A+ page).
    if (n < 1 || n > LAST_STEP || (n === step && !view)) return;
    if (!(await mayLeave())) return;
    // Write keeps the typed text as a draft; leaving makes it a version. Errors show on the save line.
    if (MODULES[step] && MODULES[step].leave) leaving = MODULES[step].leave().catch(() => {});
    step = n;
    view = null;
    viewModule = null;
    history.pushState({ step }, '', here());
    renderStep(moveFocus);
    if (opts && opts.focus && MODULES[n] && MODULES[n].focusOn) MODULES[n].focusOn(opts.focus);
  }

  /** v3 stage 3 Part 5: opens a view of the open step, or closes it (null), with a new history entry. */
  async function setView(v) {
    const to = readView(v, step);
    if (to === view) return;
    if (!(await mayLeave())) return;
    if (MODULES[step] && MODULES[step].leave) leaving = MODULES[step].leave().catch(() => {});
    view = to;
    viewModule = null;
    history.pushState({ step, view }, '', here());
    renderStep(true);
  }

  // In a view, Back closes it ("Back to 11 Publish", design 99). A view may have its own Back (the A+ picture editor).
  backBtn.addEventListener('click', () => {
    const vh = viewHead();
    if (vh && vh.onBack) { vh.onBack(); return; }
    if (view) setView(null); else go(step - 1);
  });
  // Export (design 24b): on every step. Typed text is saved as a draft first;
  // the dialog exports saved versions and says when a section has unsaved edits.
  const exportBtn = document.querySelector('[data-export]');
  if (exportBtn) exportBtn.addEventListener('click', () => {
    if (!book) return;
    // 08 (design 42): "Export files" opens the 08 panel once the step has it.
    if (MODULES[step] && MODULES[step].openExport) { MODULES[step].openExport(exportBtn); return; }
    if (!window.kdpExport) return;
    if (MODULES[step] && MODULES[step].flush) MODULES[step].flush();
    kdpExport.open(bookId, { opener: exportBtn });
  });
  nextBtn.addEventListener('click', () => {
    if (nextBtn.disabled) return;
    const n = step + 1;
    if (n > LAST_STEP) return;
    // Edits keep saving in the background; an error shows in the sidebar with Retry.
    if (MODULES[step] && MODULES[step].flush) MODULES[step].flush();
    go(n);
    if (n > book.current_step) {
      // Only a bookmark for the Books page. If it fails, the next Next tries again.
      kdp.setCurrentStep(bookId, n)
        .then((r) => { if (!r.error && n > book.current_step) book.current_step = n; })
        .catch(() => {});
    }
  });
  // Finish book (11, design 98b): the step opens its dialog (js/book-publish.js).
  finishBtn.addEventListener('click', () => { if (book && MODULES[step] && MODULES[step].openFinish) MODULES[step].openFinish(); });
  nav.addEventListener('click', (e) => {
    if (e.target.closest('[data-rail-toggle]')) {
      setPanel(!panelOpen);
      nav.querySelector('[data-rail-toggle]').focus({ preventScroll: true });   // pinned: always in view
      return;
    }
    const link = e.target.closest('a[data-step]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;   // let "open in new tab" work
    e.preventDefault();
    go(Number(link.dataset.step));
  });
  // Exit to Books: let the step save first (Write: the typed text as a version), at most 4 s.
  const exit = document.querySelector('.exit-link');
  if (exit) exit.addEventListener('click', (e) => {
    const m = book && MODULES[step];
    if (!m || !m.leave || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    mayLeave().then((ok) => {
      if (!ok) return;
      Promise.race([m.leave().catch(() => {}), new Promise((r) => setTimeout(r, 4000))])
        .then(() => { location.href = exit.href; });
    });
  });
  window.addEventListener('popstate', async () => {
    const q = new URLSearchParams(location.search), to = readStep(q.get('step')), toView = readView(q.get('view'), to);
    const toModule = readModule(q.get('module'), toView);
    // Only &module= changed (the A+ picture editor opened or closed): the step stays, its module is told.
    // Not after "Book not found" (the header is hidden): the step is gone from the page, so it is drawn again below.
    if (book && !head.hidden && to === step && toView === view && toModule !== viewModule) {
      viewModule = toModule;
      if (MODULES[step] && MODULES[step].moduleChanged) MODULES[step].moduleChanged();
      paintHead();
      return;
    }
    if (book && (to !== step || toView !== view) && !(await mayLeave())) {
      // Stay: put this step's address back.
      history.pushState({ step }, '', `${here()}${step === 6 && MODULES[6] && MODULES[6].sectionQuery ? MODULES[6].sectionQuery() : ''}`);
      return;
    }
    if (book && MODULES[step] && MODULES[step].leave) leaving = MODULES[step].leave().catch(() => {});
    step = to;
    view = toView;
    viewModule = toModule;
    if (book) renderStep(false);
  });

  /* ── Data ────────────────────────────────── */

  async function load() {
    if (!UUID.test(bookId)) { renderNotFound(); return; }
    renderLoading();
    let res;
    try { res = await kdp.getBook(bookId); } catch (e) { res = { error: e }; }
    if (res.error) { renderError(); return; }
    if (!res.data) { renderNotFound(); return; }
    book = res.data;
    Object.values(MODULES).forEach((m) => m.init && m.init(book, ctx));
    // Normalise the URL (for example a missing or bad step) without a new history entry.
    // Step 06 keeps the open section (?section=, js/book-write.js) or book part (?part=, E17).
    const section = step === 6 ? params.get('section') : null;
    const part = step === 6 && !section ? params.get('part') : null;
    const keep = section && UUID.test(section) ? `&section=${encodeURIComponent(section)}` : part && UUID.test(part) ? `&part=${encodeURIComponent(part)}` : '';
    history.replaceState({ step }, '', `${here()}${keep}`);
    renderStep(false);
  }

  applyRail();   // before the book loads, so the page does not jump
  const user = await kdp.requireAuth('../login.html');
  if (!user) return;
  load();
})();

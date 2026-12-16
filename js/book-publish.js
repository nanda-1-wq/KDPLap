/* ═══════════════════════════════════════════════════
   NicheInk · Step 11 Publish (designs 98, 98b, 98c; v3 stage 2)
   /js/book-publish.js   (used by app/book.html; load js/publish-rules.js
   and the files it names first)

   Registers kdpBookSteps[11]. 11 asks for nothing, uses no AI and sends
   nothing to KDP. It reads the book once (kdp.getPublish) and shows what
   js/publish-rules.js says about it. 98c wins where 98 and 98b differ.

   Part 4: the page frame, loading, could not load, not found, the check on
   11 and the state of the header button.
   Part 5 (this part): the upload kit. The 3 cards of kitRows in KDP's order:
   a text row has Copy, a choice row "Pick on KDP", a file row "Upload".
   The banner over the kit (ready, notes, errors, 10 not finished). Each
   note sits under its own row and is tied to it (aria-describedby).
   Later: Part 6 Files and the zip; Part 7 the Finish dialogs, the finished
   book and A+ Content.

   - Opening 11 waits for what the step before still saves (ctx.settled,
     at most 4 s), so an edit made in 10 right before Next is in the read.
     It shows saved values only, and says so while 10 is not finished.
   - The read brings the book's row with it, so a book reopened or a 10
     unlocked in another tab loses its check here.
   - Copy: text rows write text. The description writes text/html (from
     cleanHtml only) and text/plain, so KDP's editor keeps bold and lists.
     The button reads "Copied" for 2 s; the status line says it once. A
     clipboard that is refused or missing selects the text and says so,
     under the row and on the status line. Nothing is ever silent.
   - The banner and the kit are not live regions: only the status line of
     the page speaks (owner, Q16).
   Part 5b:
   - Offline (98c): the box "You’re offline" over the kit, gone when the
     browser is back online. Copy still works. Finish book is off, and Run
     again or Retry wait: 11 reads again once the connection is back.
   - Mark as OK (98): a web link note can be marked as OK, as in 07
     (kdp.dismissQcIssue, the qc_dismissed rows 07 reads). The note goes
     away in 11 and 07. 11 has no Undo: 07 lists what is marked as OK.
═══════════════════════════════════════════════════ */

(function () {
  const { esc, ICON } = kdpUi;
  const P = window.kdpPublishRules;
  const STEP = 11;
  const READING = 'Reading 10 Metadata and your files…';
  const SIDE = [['files', 'Files'], ['aplus', 'A+ Content']];
  const COPIED_MS = 2000;   // 98b: "Copied" for 2 seconds, then "Copy"
  const BLOCKED = 'Your browser blocked copying. The text is selected: press Cmd+C (Ctrl+C on Windows).';   // 98c
  const DESC_COPIED = 'Description copied with its bold and lists. Paste it into KDP’s description box.';   // 98b
  const KINDLE = 'Kindle eBook uses the same details. Its content page takes the EPUB and the Kindle cover from Files.';   // 98
  const SAVED_ONLY = 'Kit rows show what 10 has saved so far. Empty rows read Empty. Changes kept on this computer and not saved in 10 are not shown here.';   // 98c
  const OFFLINE_TITLE = 'You’re offline';   // 98c
  const OFFLINE_TEXT = 'The kit below is what was loaded. Copy still works. Download and Finish wait until you are back online.';
  const WAITING = 'You’re offline. 11 reads again when you are back online.';
  const OK_OFFLINE = 'You’re offline. Mark as OK works when you are back online.';
  const OK_FAILED = 'We couldn’t mark it as OK. Check your connection, then try again.';
  const OK_DONE = 'Marked as OK. The note is gone from 11 and 07.';
  const CHIP = { pick: 'Pick on KDP', upload: 'Upload' };
  const COPY_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/></svg>';

  let book = null, ctx = null, host = null;
  let state = 'loading';   // loading | error | ready
  let data = null;         // the kdp.getPublish reply
  let notes = [];          // kdpPublishRules.notes(data)
  let refusal = [];        // kdpPublishRules.finishRefusal(data): the list of 98b's "This book can't be finished yet" (Part 7)
  let errors = '';         // the banner's count of 11's own errors, "Not done yet: N error(s)" (98b), '' with none
  let readAt = '';         // the time of the read, for the banner ("10:42 AM")
  let loadSeq = 0;
  let waiting = false;     // Run again or Retry was pressed offline: read when the connection is back
  let marking = false;     // a Mark as OK is on its way

  const offline = () => navigator.onLine === false;

  const BARS = `<div class="pub-bars" aria-hidden="true">${'<div class="skel"></div>'.repeat(4)}</div>`;
  /** A label as a screen reader says it: "Author · first name" → "Author first name". */
  const spoken = (label) => label.replace(/\s*·\s*/g, ' ');

  function card(id, title, from, body) {
    return `<section class="pub-card" aria-labelledby="pub-h-${id}">
        <div class="pub-head"><h2 id="pub-h-${id}" class="pub-label">${esc(title)}</h2>${from ? `<span class="pub-from">${esc(from)}</span>` : ''}</div>${body}</section>`;
  }

  /** An Open link. A section of 06 opens by its address (06 reads ?section= when it opens); a step through the shell. */
  function link(l, cls = 'pub-link') {
    const href = `?id=${encodeURIComponent(book.id)}&step=${l.step}${l.section ? `&section=${encodeURIComponent(l.section)}` : ''}`;
    return `<a class="${cls}" href="${esc(href)}"${l.section ? '' : ` data-go="${l.step}"`}>${esc(l.label)}</a>`;
  }

  /** Two texts of a match problem, one under the other, the words that differ marked (98b). */
  const sidesHtml = (sides) => `<div class="pub-sides">${sides.map((s, i) => `<div class="pub-side-row" data-side="${i}">
      <span class="pub-side-label">${esc(s.label)}</span>
      <span class="pub-side-text">${s.parts.map((x, j) => `${j ? ' ' : ''}${x.differs ? `<b class="pub-diff">${esc(x.text)}</b>` : esc(x.text)}`).join('')}</span></div>`).join('')}</div>`;

  /** A note: its links on the right of the text (98), or under the two texts of a match problem (98b). i: its place in notes. */
  function noteHtml(n, id, i) {
    const ok = n.ok ? `<button type="button" class="pub-link" data-ok="${i}">${esc(n.ok.label)}</button>` : '';
    const links = n.links.length || ok ? `<span class="pub-note-links">${n.links.map((l) => link(l)).join('')}${ok}</span>` : '';
    return `<div class="pub-note" id="${id}" data-note="${esc(n.id)}" data-level="${n.level}">
        <span class="pub-note-icon">${ICON.warn(14)}</span>
        <div class="pub-note-body">${n.sides ? sidesHtml(n.sides) : ''}<p class="pub-note-text">${esc(n.text)}</p>${n.sides ? links : ''}</div>
        ${n.sides ? '' : links}</div>`;
  }

  /** One kit row of 98: the label, the value (and the line under it), then Copy, a chip, or nothing when empty. */
  function rowHtml(r, mine) {
    const ids = mine.map((x) => x.id), by = ids.length ? ` aria-describedby="${ids.join(' ')}"` : '';
    const value = r.id === 'description' && !r.empty
      ? `<div class="pub-desc" data-value>${r.html}</div>`   // cleanHtml's output: its own tags only
      : `<p class="pub-value${r.empty ? ' is-empty' : ''}" data-value>${esc(r.value)}</p>`;
    let act = '';
    if (!r.empty && r.kind === 'copy') {
      act = `<button type="button" class="btn btn-secondary btn-sm pub-copy" data-copy="${esc(r.id)}"${by}>${COPY_ICON}<span data-copy-word>Copy</span><span class="sr-only"> ${esc(spoken(r.label))}</span></button>`;
    } else if (!r.empty) act = `<span class="pub-chip">${CHIP[r.kind]}</span>`;
    return `<div class="pub-row" role="group" aria-labelledby="pub-k-${esc(r.id)}"${by} data-row="${esc(r.id)}" data-kind="${r.kind}">
        <p class="pub-key" id="pub-k-${esc(r.id)}">${esc(r.label)}</p>
        <div class="pub-val">${value}${r.sub ? `<p class="pub-sub">${esc(r.sub)}</p>` : ''}${r.link ? link(r.link, 'pub-link pub-row-link') : ''}</div>
        <div class="pub-act">${act}</div>
        ${mine.map((x) => noteHtml(x.n, x.id, x.i)).join('')}</div>`;
  }

  /** The box over the kit (98, 98b, 98c). Not a live region: the status line speaks. */
  function bannerHtml(b) {
    const btn = !b.button ? ''
      : b.button.step ? link(b.button, 'btn btn-primary')
        : '<button type="button" class="btn btn-secondary" data-pub-run>Run again</button>';
    const inside = b.level === 'error';
    return `<div class="pub-ban" data-level="${b.level}" data-pub-banner>
        <span class="pub-ban-icon">${b.level === 'ok' ? ICON.check(24) : ICON.warn(24)}</span>
        <div class="pub-ban-body"><p class="pub-ban-title">${esc(b.title)}</p><p class="pub-ban-text">${esc(b.text)}</p>${inside ? btn : ''}</div>
        ${inside ? '' : btn}</div>`;
  }

  /** The cards of 98. While it reads: the first one says so, and gray bars stand where the rows will be (98c). */
  function frame() {
    const loading = state === 'loading', bars = loading ? BARS : '';
    if (loading) {
      const reading = `<p class="pub-reading" data-pub-reading><span class="spinner" aria-hidden="true"></span>${READING}</p>`;
      const kit = P.kitRows(null).map((c, i) => card(c.id, c.title, c.from, (!i ? reading : '') + bars));
      return `<div class="pub-main">${kit.join('')}</div>
        <div class="pub-side">${SIDE.map(([id, title]) => card(id, title, '', bars)).join('')}</div>`;
    }
    const under = new Map();
    notes.forEach((n, i) => {
      if (!n.row) return;
      if (!under.has(n.row)) under.set(n.row, []);
      under.get(n.row).push({ n, id: `pub-n-${i}`, i });
    });
    const kit = P.kitRows(data).map((c) => card(c.id, c.title, c.from,
      `${c.hint ? `<p class="pub-hint">${esc(c.hint)}</p>` : ''}<div class="pub-rows">${c.rows.map((r) => rowHtml(r, under.get(r.id) || [])).join('')}</div>${c.foot ? `<p class="pub-foot">${esc(c.foot)}</p>` : ''}`));
    const saved = notes.some((n) => n.id === 'metadata') ? `<p class="pub-saved" data-pub-saved>${SAVED_ONLY}</p>` : '';
    return `<div class="pub-main">${offline() ? offlineHtml() : ''}${bannerHtml(P.banner(notes, readAt))}${saved}${kit.join('')}<p class="pub-kindle">${KINDLE}</p></div>
      <div class="pub-side">${SIDE.map(([id, title]) => card(id, title, '', '')).join('')}</div>`;
  }

  /** 98c: over the kit while the browser is offline. Not a live region: the status line says it. */
  const offlineHtml = () => `<div class="pub-ban" data-level="offline" data-pub-offline>
      <span class="pub-ban-icon">${ICON.warn(20)}</span>
      <div class="pub-ban-body"><p class="pub-ban-title">${OFFLINE_TITLE}</p><p class="pub-ban-text">${OFFLINE_TEXT}</p></div></div>`;

  /** Offline or back online: the box comes or goes without drawing the kit again (a "Copied" or a selection stays). */
  function onNetwork() {
    if (!host || !host.isConnected || !ctx.isActive(STEP)) return;
    const main = host.querySelector('.pub-main'), box = host.querySelector('[data-pub-offline]');
    if (box && !offline()) box.remove();
    if (!box && offline() && state === 'ready' && main) main.insertAdjacentHTML('afterbegin', offlineHtml());
    ctx.setGate();
    if (offline()) { ctx.say(`${OFFLINE_TITLE}. ${OFFLINE_TEXT}`); return; }
    if (waiting) { waiting = false; load(); return; }
    ctx.say('You’re back online.');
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
    waiting = false;
    state = 'loading';
    data = null;
    notes = [];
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
    notes = P.notes(data);
    refusal = P.finishRefusal(data);
    errors = P.banner(notes).count;
    readAt = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    state = 'ready';
    const { status, completed_at, updated_at, outline_approved_at, book_metadata } = data.book;
    ctx.setStatus({ status, completed_at, updated_at, outline_approved_at, book_metadata });
    paint();
  }

  /* ── Copy ── */

  const rowOf = (id) => P.kitRows(data).flatMap((c) => c.rows).find((r) => r.id === id);

  /** Takes the one message of 11 under a row away (blocked copying, Mark as OK failed), and its id from the row and the button. */
  function clearMessage() {
    const old = host.querySelector('[data-pub-msg]');
    if (!old) return;
    for (const el of host.querySelectorAll(`[aria-describedby~="${old.id}"]`)) {
      const rest = el.getAttribute('aria-describedby').split(' ').filter((x) => x && x !== old.id);
      if (rest.length) el.setAttribute('aria-describedby', rest.join(' ')); else el.removeAttribute('aria-describedby');
    }
    old.remove();
  }

  /** One red message under a row, tied to the row and to the button that made it (98c). text is plain text. */
  function rowMessage(btn, text, more = '') {
    clearMessage();
    const row = btn.closest('[data-row]'), note = document.createElement('div');
    note.className = 'pub-note';
    note.id = 'pub-n-msg';
    note.dataset.level = 'error';
    note.dataset.pubMsg = '';
    note.innerHTML = `<span class="pub-note-icon">${ICON.warn(14)}</span><div class="pub-note-body"><p class="pub-note-text">${esc(text)}</p>${more}</div>`;
    row.appendChild(note);
    for (const el of [row, btn]) el.setAttribute('aria-describedby', [el.getAttribute('aria-describedby'), note.id].filter(Boolean).join(' '));
    ctx.say(text);
    return note;
  }

  /** The clipboard was refused or is missing: the message under the row, the text selected (98c). The focus stays. */
  function blocked(btn, r) {
    const shown = btn.closest('[data-row]').querySelector('[data-value]');
    // A value that is not the text KDP takes (Series "Name, book 2", Contributors with roles): the text to copy is shown in the note.
    const same = r.id === 'description' || shown.textContent === r.copy;
    const note = rowMessage(btn, BLOCKED, same ? '' : `<p class="pub-sel" data-sel>${esc(r.copy)}</p>`);
    const range = document.createRange(), sel = getSelection();
    range.selectNodeContents(same ? shown : note.querySelector('[data-sel]'));
    sel.removeAllRanges();
    sel.addRange(range);
  }

  async function copy(btn) {
    const r = rowOf(btn.dataset.copy);
    if (!r || !r.copy) return;
    clearMessage();
    let ok = false;
    try {
      const c = navigator.clipboard;
      if (!c) throw new Error('no clipboard');
      if (r.html) {
        if (!window.ClipboardItem || !c.write) throw new Error('no rich clipboard');   // selected, Cmd+C keeps the bold
        await c.write([new ClipboardItem({ 'text/html': new Blob([r.html], { type: 'text/html' }), 'text/plain': new Blob([r.copy], { type: 'text/plain' }) })]);
      } else {
        await c.writeText(r.copy);
      }
      ok = true;
    } catch (e) { /* refused or missing: said below */ }
    if (!btn.isConnected) return;   // the page was drawn again meanwhile
    if (!ok) { blocked(btn, r); return; }
    const word = btn.querySelector('[data-copy-word]');
    word.textContent = 'Copied';
    clearTimeout(btn.pubTimer);
    btn.pubTimer = setTimeout(() => { word.textContent = 'Copy'; }, COPIED_MS);
    ctx.say(r.id === 'description' ? DESC_COPIED : `${spoken(r.label)} copied.`);
  }

  /** Mark as OK (98): the same row 07 writes. Then the note goes from 11 (and from 07, which reads the same rows). */
  async function markOk(btn) {
    const n = notes[Number(btn.dataset.ok)];
    if (!n || !n.ok || marking) return;
    if (offline()) { rowMessage(btn, OK_OFFLINE); return; }
    marking = true;
    btn.setAttribute('aria-disabled', 'true');
    const { sectionId, rule, issueKey, text } = n.ok;
    let res;
    try { res = await kdp.dismissQcIssue({ bookId: book.id, sectionId, rule, issueKey, label: text }); } catch (e) { res = { error: e }; }
    marking = false;
    if (!ctx.isActive(STEP) || !data) return;
    if (res.error) {
      if (btn.isConnected) { btn.removeAttribute('aria-disabled'); rowMessage(btn, OK_FAILED); }
      return;
    }
    data.qc = data.qc || {};
    data.qc.dismissed = [...(data.qc.dismissed || []), res.data || { rule, issue_key: issueKey }];
    notes = P.notes(data);
    refusal = P.finishRefusal(data);
    errors = P.banner(notes).count;
    document.querySelector('[data-step-title]').focus();   // the button goes away with its note
    paint();
    ctx.say(OK_DONE);
  }

  function onClick(e) {
    const t = e.target.closest('a, button');
    if (!t || !host.contains(t)) return;
    if (t.matches('[data-pub-retry], [data-pub-run]')) {
      if (offline()) { waiting = true; ctx.say(WAITING); return; }   // 98c: it reads once the connection is back
      document.querySelector('[data-step-title]').focus();   // the button goes away while it reads
      load();
      return;
    }
    if (t.matches('[data-copy]')) { copy(t); return; }
    if (t.matches('[data-ok]')) { markOk(t); return; }
    if (t.dataset.go && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
      e.preventDefault();
      ctx.go(Number(t.dataset.go));
    }
  }

  window.kdpBookSteps = window.kdpBookSteps || {};
  window.kdpBookSteps[STEP] = {
    init(b, c) {
      book = b;
      ctx = c;
      window.addEventListener('online', onNetwork);
      window.addEventListener('offline', onNetwork);
    },
    render(root) {
      root.innerHTML = '<div class="pub" data-pub></div>';
      host = root.querySelector('[data-pub]');
      host.addEventListener('click', onClick);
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
    finish: () => (P.check11(book) ? { label: 'Finished', on: false } : { label: 'Finish book', on: state === 'ready' && !errors && !offline() }),
    nextNote: () => (P.check11(book) || state !== 'ready' ? '' : errors),
    /** Tests and later parts: the last read, the error count and what complete_book() would refuse. */
    _debug: () => ({ state, data, errors, refusal })
  };
})();

/* ═══════════════════════════════════════════════════
   NicheInk · Step 11 Publish (designs 98, 98b, 98c; v3 stage 2)
   /js/book-publish.js   (used by app/book.html; load js/publish-rules.js
   and the files it names first)

   Registers kdpBookSteps[11]. 11 asks for nothing, uses no AI and sends
   nothing to KDP. It reads the book once (kdp.getPublish) and shows what
   js/publish-rules.js says about it. 98c wins where 98 and 98b differ.

   Part 4: the page frame, loading, could not load, not found, the check on
   11 and the state of the header button.
   Part 5: the upload kit. The 3 cards of kitRows in KDP's order:
   a text row has Copy, a choice row "Pick on KDP", a file row "Upload".
   The banner over the kit (ready, notes, errors, 10 not finished). Each
   note sits under its own row and is tied to it (aria-describedby).
   Part 6: Files and the zip (below).
   Part 7: Finish book, the finished book and A+ Content (below).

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
   Part 6 (98, 98c): the Files card, from kdpPublishRules.zipPlan.
   - A row per file: its name, pages or size, and its state. A file that is
     missing or out of date has an Open link to 08 or 09. The zip waits for the
     Print PDF and the cover; without the EPUB or the Kindle JPG it has fewer
     files (owner, Q5).
   - One button makes the zip in the browser (js/publish-zip.js), one file at a
     time, with a step list and Stop. It writes nothing to the database, and
     Finish book does not know about it. Stop, or leaving 11, keeps nothing.
   - A file that could not be made, or a book that changed meanwhile: a box
     takes the place of the button. After a change the kit shows the new read.
   - Offline the button is off, and comes back with the connection.
   Part 7 (98b, 98c):
   - Finish book opens js/publish-finish.js: it asks, or lists what is left
     (kdpPublishRules.finishRefusal of the last read). It reads the book, and
     with an error of 11's own it lists that and stops. Otherwise it calls the
     function 06 uses (kdp.completeBook, 0026) and reads the book again. A
     refusal by the server lists the reasons of that read, or its own words
     when the read failed. No new rule: the server decides the rest.
   - A finished book (completed, 10 locked): the green box takes the place of
     "Ready to upload". Notes and errors keep their box under it, and the kit,
     Copy, Files and the zip work as before. A book reopened elsewhere loses
     the box with the next read.
   v3 stage 3 Part 10 (99d card 19):
   - A+ Content: the card says how far the A+ page is (none yet, N of M pictures, N rules to fix, ready to download)
     and opens it (&view=aplus). It has its own read (kdp.getAplus), once each time 11 opens, after the rest is
     drawn: 11 never waits for it, and when it fails only this card says so. The rules are the A+ page's own
     (kdpAplusPage.card). The card writes nothing, and it stops nothing: A+ Content is optional.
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
  const OK_LIMIT = 'This book has reached 500 marks as OK. Marks from earlier versions of your text count too. Undo a mark in 07, then try again.';   // 07's words (0028's limit)
  const OK_DONE = 'Marked as OK. The note is gone from 11 and 07.';
  const FIX_ORDER = 'Fix order: Print PDF, then the cover (its spine needs the page count), then the Kindle JPG. The EPUB is on its own.';   // 98c
  const MAKING = 'One file at a time, from your last exports. Nothing is uploaded. Stop keeps nothing.';   // 98c
  const NO_ZIP = 'No zip was saved. Your files in 08 and 09 are not changed.';   // 98c
  const ZIP_OFFLINE = 'You’re offline. Download waits until you are back online.';
  const NOT_FOR_YOU = 'NicheInk does not publish for you. You upload on KDP and press Publish there.';   // 98
  const BOOKSHELF = 'https://kdp.amazon.com/en_US/bookshelf';   // a fixed address: nothing of the book is in it
  // Owner, Dec 17: 0026 reopens a book only on a chapter or section change, so 98c's "Any change to the book" is design history.
  const FINISHED_TEXT = 'Changing a chapter or section moves it back to In progress. Finish it again here after that.';
  const FINISH_DONE = 'This book is finished.';
  const FINISH_FAILED = 'We couldn’t finish the book. Check your connection, then try again.';   // not "nothing changed": the reply can be lost
  const FINISH_OFFLINE = 'You’re offline, so the book was not finished. Try again when you are back online.';
  const APLUS_TEXT = 'Pictures and text for the From the Publisher part of the book page.';   // 98c
  const APLUS_FAILED = 'We couldn’t read its state. Open it to see your page.';
  const CHIP = { pick: 'Pick on KDP', upload: 'Upload' };
  const svg = (body) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const DOWN_ICON = svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'), CIRCLE_ICON = svg('<circle cx="12" cy="12" r="8"/>'), OUT_ICON = svg('<path d="M8 16L16 8M9 8h7v7"/>');
  const COPY_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/></svg>';

  let book = null, ctx = null, host = null;
  let state = 'loading';   // loading | error | ready
  let data = null;         // the kdp.getPublish reply
  let notes = [];          // kdpPublishRules.notes(data)
  let refusal = [];        // kdpPublishRules.finishRefusal(data): the list of 98b's "This book can’t be finished yet"
  let errors = '';         // the banner's count of 11's own errors, "Not done yet: N error(s)" (98b), '' with none
  let readAt = '';         // the time of the read, for the banner ("10:42 AM")
  let loadSeq = 0;
  let waiting = false;     // Run again or Retry was pressed offline: read when the connection is back
  let marking = false;     // a Mark as OK is on its way
  let job = null;          // the zip being made: kdpPublishZip.start's { done, stop }
  // What the Files card shows of the zip, null for nothing: { phase: 'run', i, list } | { phase: 'done', name, count }
  // | { phase: 'failed', title, text, checks, link } | { phase: 'changed', text, links }
  let zip = null;
  let aplus = null;        // the A+ card: null while it reads, { failed: true }, or kdpAplusPage.card's { state, text, button, hint }

  const offline = () => navigator.onLine === false;

  const BARS = `<div class="pub-bars" aria-hidden="true">${'<div class="skel"></div>'.repeat(4)}</div>`;
  /** A label as a screen reader says it: "Author · first name" → "Author first name". */
  const spoken = (label) => label.replace(/\s*·\s*/g, ' ');

  function card(id, title, from, body) {
    return `<section class="pub-card" aria-labelledby="pub-h-${id}">
        <div class="pub-head"><h2 id="pub-h-${id}" class="pub-label"${id === 'files' ? ' tabindex="-1"' : ''}>${esc(title)}</h2>${from ? `<span class="pub-from">${esc(from)}</span>` : ''}</div>${body}</section>`;
  }

  /** An Open link. A section of 06 opens by its address (06 reads ?section= when it opens); a step through the shell.
      by: the id of the words that say what it is for. */
  function link(l, cls = 'pub-link', by = '') {
    const href = `?id=${encodeURIComponent(book.id)}&step=${l.step}${l.section ? `&section=${encodeURIComponent(l.section)}` : ''}`;
    return `<a class="${cls}" href="${esc(href)}"${l.section ? '' : ` data-go="${l.step}"`}${by ? ` aria-describedby="${esc(by)}"` : ''}>${esc(l.label)}</a>`;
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

  /** The boxes over the kit. A finished book (98c) has its own box in place of "Ready to upload"; notes and errors still show. */
  function bannersHtml() {
    const b = P.banner(notes, readAt);
    if (!P.check11(book)) return bannerHtml(b);
    const day = book.completed_at ? ` · ${new Date(book.completed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : '';
    return `<div class="pub-ban" data-level="finished" data-pub-finished>
        <span class="pub-ban-icon">${ICON.check(20)}</span>
        <div class="pub-ban-body"><p class="pub-ban-title">This book is finished${day}</p><p class="pub-ban-text">${FINISHED_TEXT}</p></div></div>${b.level === 'ok' ? '' : bannerHtml(b)}`;
  }

  /** A+ Content (99d card 19): how far its page is, and the way in. The button is on in every state. */
  function aplusHtml() {
    const c = aplus && !aplus.failed ? aplus : null;
    const chip = { started: ['none', ''], fix: ['error', ICON.x(13)], ready: ['ok', ICON.check(13)] }[c && c.state];
    const right = chip ? `<span class="pub-chip" data-level="${chip[0]}" id="pub-aplus-state">${chip[1]}${esc(c.text)}</span>` : '<span class="pub-chip">Optional</span>';
    const line = !aplus ? '<p class="pub-hint" data-aplus-line>Reading its state…</p>' : aplus.failed ? `<p class="pub-hint" data-aplus-line>${APLUS_FAILED}</p>` : '';
    return `<div class="pub-aplus" data-aplus-state="${!aplus ? 'reading' : aplus.failed ? 'failed' : aplus.state}"><p>${APLUS_TEXT}</p>${right}</div>
      <a class="btn btn-secondary pub-wide" href="?id=${esc(encodeURIComponent(book.id))}&amp;step=${STEP}&amp;view=aplus" data-aplus${chip ? ' aria-describedby="pub-aplus-state"' : ''}>${c ? esc(c.button) : 'Open A+ Content'}</a>${line}`;
  }

  /** The A+ card's own read. Only this card is drawn again: a "Copied", a selection and the focus stay. */
  async function loadAplus(seq) {
    let got = { failed: true };
    try {
      const res = await kdp.getAplus(book.id);
      if (!res.error) got = window.kdpAplusPage.card(res.data);
    } catch (e) { /* this card says it */ }
    if (seq !== loadSeq || !ctx.isActive(STEP) || state !== 'ready') return;
    aplus = got;
    const body = host.querySelector('[data-aplus-body]');
    if (!body) return;
    const mine = body.contains(document.activeElement);
    body.innerHTML = aplusHtml();
    if (mine) body.querySelector('[data-aplus]').focus({ preventScroll: true });
  }

  /* ── Files (98, 98c) ── */

  /** One file: its name, the file name, its state in words with an icon, and where to fix it. */
  function fileHtml(f) {
    const ok = f.state === 'current', level = ok ? 'ok' : !f.optional ? 'error' : f.state === 'stale' ? 'note' : 'none';
    const icon = { ok: ICON.check(16), error: ICON.x(16), note: ICON.warn(16), none: CIRCLE_ICON }[level];
    return `<li class="pub-file" data-file="${f.id}" data-level="${level}">
        <span class="pub-file-icon">${icon}</span>
        <div class="pub-file-body"><p class="pub-file-label">${esc(f.label)}</p>${f.name ? `<p class="pub-file-name">${esc(f.name)}</p>` : ''}<p class="pub-file-state">${esc(f.text)}</p></div>
        ${f.link ? link(f.link, f.optional ? 'pub-link' : 'btn btn-secondary btn-sm pub-file-open') : ''}</li>`;
  }

  /** 98c "Making the zip": the count, the bar and a line per file. */
  function progressHtml() {
    const { i, list } = zip, n = list.length;
    const row = (f, k) => {
      const [level, icon, word] = k < i ? ['ok', ICON.check(16), 'Done'] : k === i ? ['now', '<span class="spinner"></span>', 'Making…'] : ['none', CIRCLE_ICON, 'Waiting'];
      return `<li class="pub-step" data-level="${level}"><span class="pub-file-icon" aria-hidden="true">${icon}</span><span class="pub-step-name">${esc(f.label)}</span><span class="pub-step-word">${word}</span></li>`;
    };
    return `<p class="pub-making">Making your files · ${i + 1} of ${n}</p>
      <div class="pub-bar" aria-hidden="true"><span style="width: ${Math.round((i + 1) / n * 100)}%"></span></div>
      <ol class="pub-steps">${list.map(row).join('')}</ol>`;
  }

  /** 98c "Zip stopped": a file that could not be made (red), or a book that changed meanwhile (amber). */
  function stoppedHtml(ready) {
    const bad = zip.phase === 'failed', links = bad ? [zip.link].filter(Boolean) : zip.links;
    const checks = (bad && zip.checks) || [];
    return `<div class="pub-ban" data-level="${bad ? 'error' : 'changed'}" data-zip-box="${zip.phase}">
        <span class="pub-ban-icon">${ICON.warn(20)}</span>
        <div class="pub-ban-body"><p class="pub-ban-title">${bad ? esc(zip.title) : 'Your book changed while we worked'}</p>
          <p class="pub-ban-text">${esc(zip.text)}</p>${checks.length ? `<ul class="pub-ban-list">${checks.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
          ${bad ? `<p class="pub-ban-text">${NO_ZIP}</p>` : ''}
          <div class="pub-zip-acts">${ready ? `<button type="button" class="btn btn-primary" data-zip="start"${offline() ? ' disabled' : ''}>Try again</button>` : ''}
            ${links.map((l) => link(l, 'btn btn-secondary')).join('')}<button type="button" class="btn btn-secondary" data-zip="close">Close</button></div></div></div>`;
  }

  function filesHtml() {
    const plan = P.zipPlan(data);
    if (zip && zip.phase === 'run') {
      return `<div data-zip-progress>${progressHtml()}</div>
        <div class="pub-zip-stop"><button type="button" class="btn btn-secondary" data-zip="stop">Stop</button></div>
        <p class="pub-hint">${MAKING}</p>`;
    }
    const wait = plan.wait || (offline() ? ZIP_OFFLINE : '');
    const button = `<button type="button" class="btn btn-primary pub-wide" data-zip="start"${wait ? ' disabled aria-describedby="pub-zip-wait"' : ''}>${DOWN_ICON}${esc(plan.button)}</button>
      ${wait ? `<p class="pub-zip-wait" id="pub-zip-wait" data-level="${plan.wait ? 'error' : 'note'}">${esc(wait)}</p>` : ''}`;
    const done = zip && zip.phase === 'done' ? `<p class="pub-zip-done" data-zip-done><span class="pub-file-icon">${ICON.check(16)}</span><span>The zip is ready, with ${zip.count} files. Look in your downloads for <b>${esc(zip.name)}</b>.</span></p>` : '';
    return `<ul class="pub-files">${plan.files.map(fileHtml).join('')}</ul>
      ${zip && zip.phase !== 'done' ? stoppedHtml(plan.ready) : button}${done}${plan.ready ? '' : `<p class="pub-hint">${FIX_ORDER}</p>`}
      <a class="btn btn-secondary pub-wide" href="${BOOKSHELF}" target="_blank" rel="noopener noreferrer">Open KDP Bookshelf${OUT_ICON}<span class="sr-only"> (opens in a new tab)</span></a>
      <p class="pub-hint">${NOT_FOR_YOU}</p>`;
  }

  /** Run again waits while the zip is made: the files come from one read. */
  function holdRun() {
    const run = host.querySelector('[data-pub-run]');
    if (run) run.disabled = !!job;
  }

  /** Draws the Files card again and nothing else, so a "Copied" or a selection in the kit stays. focus: where the
      focus goes when it was in the card (what had it is drawn again). It is never taken out of the kit. */
  function paintFiles(focus) {
    const body = host.querySelector('[data-files]');
    if (!body || state !== 'ready') return;
    const mine = body.closest('.pub-card').contains(document.activeElement);
    body.innerHTML = filesHtml();
    holdRun();
    const to = mine && host.querySelector(focus);
    if (to) to.focus();
  }

  const TITLE = '#pub-h-files', START = '[data-zip="start"]';

  async function makeZip() {
    if (job || state !== 'ready' || offline()) return;
    const plan = P.zipPlan(data);
    if (!plan.ready) return;
    zip = { phase: 'run', i: 0, list: plan.files.filter((f) => f.inZip) };
    const onFile = (i) => {
      if (!zip || zip.phase !== 'run') return;
      zip.i = i;
      const el = host.querySelector('[data-zip-progress]');
      if (el) el.innerHTML = progressHtml();
      ctx.say(`Making your files. ${i + 1} of ${zip.list.length}: ${zip.list[i].label}.`);
    };
    const mine = job = kdpPublishZip.start({ bookId: book.id, data, onFile });
    paintFiles(TITLE);   // not Stop: the same Enter could press it
    let res = null, err = null;
    try { res = await mine.done; } catch (e) { err = e || {}; }
    if (job !== mine) return;   // Stop, or 11 was left
    job = null;
    if (res) {
      kdpUi.download(res.bytes, res.name, 'application/zip');
      zip = { phase: 'done', name: res.name, count: res.count };
      paintFiles(START);
      ctx.say(`The zip is ready, with ${res.count} files.`);
    } else if (err.changed) {
      zip = { phase: 'changed', ...err.changed };
      take(err.data);
      paint();
      const to = host.querySelector('[data-zip-box] .btn');
      if (to) to.focus();
      ctx.say(`Your book changed while we worked. ${err.changed.text}`);
    } else {
      const { title = 'The zip could not be made', text = 'Try again. If it happens again, reload the page.', checks, link: to } = err;
      zip = { phase: 'failed', title, text, checks, link: to };
      paintFiles('[data-zip-box] .btn');
      ctx.say(`${title}. ${text} ${NO_ZIP}`);
    }
  }

  /** Ends the zip that is being made. Nothing of it is kept. */
  function endZip() {
    const was = job;
    job = null;
    zip = null;
    if (was) was.stop();
    return !!was;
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
    return `<div class="pub-main">${offline() ? offlineHtml() : ''}${bannersHtml()}${saved}${kit.join('')}<p class="pub-kindle">${KINDLE}</p></div>
      <div class="pub-side">${SIDE.map(([id, title]) => card(id, title, '', id === 'files' ? `<div class="pub-files-body" data-files>${filesHtml()}</div>` : `<div class="pub-files-body" data-aplus-body>${aplusHtml()}</div>`)).join('')}</div>`;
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
    if (!job) paintFiles(TITLE);   // Download is off, or on again; a zip that is being made goes on as far as it can
    ctx.setGate();
    if (offline()) { ctx.say(`${OFFLINE_TITLE}. ${OFFLINE_TEXT}`); return; }
    if (waiting) {
      waiting = false;
      if (host.contains(document.activeElement)) document.querySelector('[data-step-title]').focus();   // the read draws 11 again
      load();
      return;
    }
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
    holdRun();
    ctx.say(state === 'loading' ? READING : '');   // the error box is an alert: it says itself
    ctx.setGate();
  }

  /** A new read of the book: what 11 shows, and the status the shell shows. */
  function take(d) {
    data = d;
    notes = P.notes(data);
    refusal = P.finishRefusal(data);
    errors = P.banner(notes).count;
    readAt = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    state = 'ready';
    const { status, completed_at, updated_at, outline_approved_at, book_metadata } = data.book;
    ctx.setStatus({ status, completed_at, updated_at, outline_approved_at, book_metadata });
  }

  async function load() {
    const seq = ++loadSeq;
    waiting = false;
    zip = null;
    aplus = null;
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
    take(res.data);
    paint();
    loadAplus(seq);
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
      const full = /qc_dismissed_limit/.test(res.error.message || '');
      if (btn.isConnected) { btn.removeAttribute('aria-disabled'); rowMessage(btn, full ? OK_LIMIT : OK_FAILED); }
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

  /* ── Finish book (98b) ── */

  /**
   * "Finish book" in the dialog: one read, one complete_book, one read. The first read finds an error of 11's own
   * (another tab changed the cover): complete_book does not know those, so it is not called. The last read makes 11
   * show what is true now.
   */
  async function finish() {
    if (offline()) return { error: FINISH_OFFLINE };
    if (refusal.length) return { refused: refusal };   // a zip that stopped read the book again behind the dialog
    let first, res, now;
    try { first = await kdp.getPublish(book.id); } catch (e) { first = { error: e }; }
    if (first.error) return first.error.notFound ? { gone: true } : { error: offline() ? FINISH_OFFLINE : FINISH_FAILED };
    if (P.notes(first.data).some((n) => n.level === 'error')) {
      take(first.data);
      paint();
      return { refused: refusal };
    }
    try { res = await kdp.completeBook(book.id); } catch (e) { res = { error: e }; }
    const no = res.error;
    if (no && no.code === 'P0002') return { gone: true };
    if (no && no.code !== 'P0001') return { error: offline() ? FINISH_OFFLINE : FINISH_FAILED };
    try { now = await kdp.getPublish(book.id); } catch (e) { now = { error: e }; }
    if (now.error && now.error.notFound) return { gone: true };
    if (!now.error) take(now.data);
    else if (!no) take({ ...data, book: { ...data.book, status: 'completed', completed_at: res.data } });   // finished, only the read failed
    paint();
    return no ? { refused: P.finishRefusal(data, no) } : { done: true };
  }

  /** The dialog is closed: the focus goes back to Finish book, or to the step title when that button is off now. */
  function finishEnded(how) {
    if (how === 'gone') { ctx.notFound(); return; }
    const button = document.querySelector('[data-finish-book]');
    (button.disabled ? document.querySelector('[data-step-title]') : button).focus();
    if (how !== 'done') return;
    if (P.check11(book)) { ctx.say(FINISH_DONE); return; }
    // Another tab unlocked 10, or reopened the book, at the same moment.
    const left = refusal.length ? ` ${refusal[0].text}.` : '';
    ctx.say(`${book.status === 'completed' ? 'The book is marked completed.' : 'The book was reopened in another tab.'}${left}`);
  }

  function openFinish() {
    if (state !== 'ready') return;
    kdpPublishFinish.open({ refusal: () => refusal, linkHtml: (l, by) => link(l, 'btn btn-secondary btn-sm', by), go: (n) => ctx.go(n), finish, ended: finishEnded });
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
    if (t.matches(START)) { makeZip(); return; }
    if (t.matches('[data-zip]')) {   // Stop, or Close on a stopped zip
      const stopped = endZip();
      paintFiles(START);
      ctx.say(stopped ? 'Stopped. No zip was saved.' : '');
      return;
    }
    if (t.matches('[data-aplus]') && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
      e.preventDefault();
      ctx.setView('aplus');
      return;
    }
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
      if (window.kdpAplusPage) window.kdpAplusPage.init(b, c);
    },
    render(root) {
      // v3 stage 3 Part 5: &view=aplus is the A+ page (js/book-aplus.js), in 11's place.
      if (ctx.view() === 'aplus') { loadSeq++; endZip(); window.kdpAplusPage.render(root); return; }
      root.innerHTML = '<div class="pub" data-pub></div>';
      host = root.querySelector('[data-pub]');
      host.addEventListener('click', onClick);
      load();
    },
    /** The header of a view of 11 (design 99): its label, title and Back. */
    viewHead: (v) => (v === 'aplus' && window.kdpAplusPage ? window.kdpAplusPage.viewHead() : null),
    /** v3 stage 3 Part 6: Back or Forward changed only &module= (the picture editor of one module). */
    moduleChanged: () => { if (ctx.view() === 'aplus' && window.kdpAplusPage) window.kdpAplusPage.moduleChanged(); },
    /** Leaving 11 (Back too) closes a Finish dialog and ends a zip that is being made: its engine and its pictures go. The A+ page saves. */
    async leave() {
      kdpPublishFinish.close();
      endZip();
      if (window.kdpAplusPage) await window.kdpAplusPage.leave();
    },
    /** Finish is on its way, or an A+ snapshot is being kept: 11 stays until the answer is here. A+ changes that are not
        saved are saved first, or asked about. */
    confirmLeave: async () => !kdpPublishFinish.busy() && (!window.kdpAplusPage || (await window.kdpAplusPage.mayLeave())),
    openFinish,
    /** The book is completed and 10 is locked (owner, Dec 16). */
    isDone: (b) => P.check11(b),
    /**
     * The header button in Next's place (98). Off only for 11's own errors (98b): 10 not finished, the Print PDF
     * or the cover missing or out of date, a match problem. What complete_book() still needs (a section not Final,
     * the outline not approved) leaves it on with no note: a press opens 98b's list of it (openFinish). "Finished"
     * and off once 11 is done (98c).
     */
    finish: () => (P.check11(book) ? { label: 'Finished', on: false } : { label: 'Finish book', on: state === 'ready' && !errors && !offline() }),
    nextNote: () => (P.check11(book) || state !== 'ready' ? '' : errors),
    /** Tests only: the last read, the error count and what complete_book() would refuse. */
    _debug: () => ({ state, data, errors, refusal, zip, making: !!job })
  };
})();

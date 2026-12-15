/* ═══════════════════════════════════════════════════
   NicheInk · Step 10 Metadata (designs 97, 97b; v3 stage 1)
   /js/book-metadata.js   (used by app/book.html; load js/title-checks.js,
   js/metadata-rules.js, js/usage-rules.js and js/metadata-editor.js first)

   Registers kdpBookSteps[10]. Opening 10 makes the book's book_metadata row
   once (kdp.ensureMetadata: only book_id is sent, the database fills the KDP
   first and last name from the pen name), then reads metadata_json and draws
   97: the seven section cards, "Ready for 11 Publish" and the Listing
   preview. Loading draws the frame with skeleton lines; a failed read draws
   the error with Retry; a book that is not the user's is "Book not found".

   Part 5: Book details, Audience and rights, AI-generated content, Print
   details, the Ready list and the preview. Part 6: description, keywords,
   categories and their AI. Finish, lock and the save states come in Part 7.
   - Language is English, fixed (plan D7). Title, subtitle and the pen name
     are read-only here (04 and 01 own them). "First name (KDP)" and "Last
     name (KDP)" are 10's own (plan D3).
   - Series edits the same books fields as 01, through kdp.updateBook.
   - The KDP names go out in their own updateMetadata call, never mixed
     with other fields: while 10 is locked a name change refuses the whole
     call (0042), and the other fields must still save.
   - Declarations start empty: nothing is preselected (explicit, rights,
     ai_used, the AI answers, the ISBN choice).
   - The AI suggestion (kdpMetadataRules.aiSuggestion) is shown, never saved.
     Yes with no tool fills "Claude (Anthropic), inside NicheInk".
   - A value the database would refuse is not sent: a reading age minimum
     above the maximum, a book number outside 1 to 999, a contributor
     without a role or a last name (kept on screen with a note).
   - Every value from the book, the user or the AI is drawn as text: esc() in
     the markup, .value and .textContent after. The description alone is
     drawn as HTML, and only as the output of cleanHtml.

   The description and its versions (book_description_versions, newest 20):
   - A text over 4,000 is kept and saved, in red (plan D6). Over 12,000 the
     database refuses it, so it is not sent and the note says so.
   - An AI text is shown first. "Use this" keeps the open text as a version,
     then the AI text, and only then puts it in the box. When a version
     can't be kept, nothing is placed. Leaving 10 keeps a changed text too.
   - "Verify: no source": the numbers generate marked, as long as they are in
     the text. Shown under the box, never in it.

   The AI (kdp.generate, { stage, bookId } only): one state per card, ai.desc,
   ai.kw and ai.cat. A reply that comes after the step was left waits there.
   Nothing an AI button returns is added on its own.
   Autosave is js/autosave.js on the sidebar Saved line (owner 10).

   The rail mark: done = locked_at is set (the check), needs_review = the
   amber dot. js/book.js reads it with the book (books.book_metadata); a read
   here puts the newest one on the book and redraws the sidebar.

   10 is not a one-screen step: the page scrolls, as 07.
═══════════════════════════════════════════════════ */

(function () {
  const { esc, ICON } = kdpUi;
  const R = () => window.kdpMetadataRules;
  const STEP = 10;
  const TOOL = 'Claude (Anthropic), inside NicheInk';   // plan D4: not "NicheInk"
  const TYPE_DELAY = 800;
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
  const PREVIEW = ['lp', 'Listing preview'];
  const NAME_FIELDS = ['author_first', 'author_last'];
  const BOOK_FIELDS = ['series_name', 'series_number'];
  const TEXT_FIELDS = ['edition', 'author_first', 'author_last', 'ai_tools'];
  const AI_PARTS = [['ai_text', 'Text', 'AI_TEXT'], ['ai_images', 'Images', 'AI_IMAGES'], ['ai_translations', 'Translations', 'AI_TRANSLATIONS']];
  // A thumbnail is drawn only when it is a picture (0030 keeps a JPEG data URL).
  const THUMB = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
  const BOXES = 7;                 // KDP's keyword boxes
  const KEPT = 20;                 // 0042 keeps the newest 20 versions of the description
  // The AI buttons: the card it belongs to, the stage, the words, the words while it works.
  const AI = {
    draft: { slot: 'desc', stage: 'meta_description', label: 'Draft from Positioning', busy: 'Writing…' },
    shorten: { slot: 'desc', stage: 'meta_shorten', label: 'Shorten to 4,000', busy: 'Shortening…' },
    keywords: { slot: 'kw', stage: 'meta_keywords', label: 'Suggest from Research', again: 'Suggest again', busy: 'Reading your Research…' },
    categories: { slot: 'cat', stage: 'meta_categories', label: 'Search ideas', busy: 'Looking for words…' }
  };
  const SLOTS = ['desc', 'kw', 'cat'];

  let ctx = null, book = null, host = null;
  let state = 'idle';              // loading | error | ready
  let data = null;                 // the metadata_json reply
  let loadSeq = 0;
  let saver = null;
  let m = null;                    // the fields as shown (the row of metadata_json, edited)
  let contribs = [];               // [{ role, first, last }] as shown, rows not complete yet included
  let series = { open: false, name: '', number: '' };
  let thumb = null;                // the last cover export's thumbnail, or null (the placeholder)
  // Part 6
  let editor = null;               // kdpMetadataEditor on the description box
  let boxes = Array(BOXES).fill('');   // the 7 keyword boxes as shown
  let catText = '';                // the category being typed, not added yet
  let catEmpty = false;            // Add was pressed with nothing typed
  let comps = [];                  // { title, author } of 02 Research, for checkKeyword
  let versions = null;             // the kept texts, newest first; null until they are read
  let earlier = null;              // the text "Put it back" brings back, or null
  let keepFailed = false;          // a version could not be kept, so nothing was placed
  let placing = false;             // a text is being kept and placed: the box is locked
  let touched = false;             // the description changed since 10 was opened
  let keeping = null;              // the version being kept on leaving
  let sources = [];                // every number with no source seen here, also those not in the text now
  let descNote = '';               // a note about the last paste, until the next change
  let lpOpen = false;              // "Read more" in the preview
  const idle = () => ({ state: 'idle' });
  let ai = { desc: idle(), kw: idle(), cat: idle() };   // { state: idle|working|result|error, kind, out, code, missing }

  const one = (rel) => (Array.isArray(rel) ? rel[0] : rel) || null;
  const markOf = (b) => one(b && b.book_metadata);
  const active = () => !!(ctx && ctx.isActive(STEP) && host && host.isConnected);
  const str = (s) => (s === null || s === undefined ? '' : String(s));
  const trimOrNull = (s) => str(s).trim() || null;
  const $ = (sel) => host.querySelector(sel);
  const $$ = (sel) => [...host.querySelectorAll(sel)];

  /** The 10 mark of the row metadata_json returned onto the book; the sidebar is drawn again when it changed. */
  function adoptMark(row) {
    const next = row ? { locked_at: row.locked_at || null, needs_review: !!row.needs_review, review_reasons: row.review_reasons || [] } : null;
    const was = JSON.stringify(markOf(book));
    book.book_metadata = next;
    if (JSON.stringify(next) !== was) ctx.refresh();
  }

  /* ── Saving ───────────────────────────────── */

  /** The value autosave sends for a field. */
  function read(field) {
    if (TEXT_FIELDS.includes(field)) return trimOrNull(m[field]);
    if (field === 'contributors') return complete().map((c) => ({ role: c.role, first: c.first.trim(), last: c.last.trim() }));
    if (field === 'series_name') return trimOrNull(series.name);
    if (field === 'series_number') return series.number === '' ? null : Number(series.number);
    if (field === 'description') return str(m.description);
    if (field === 'unsourced') return m.unsourced || [];
    if (field === 'keywords') return keywords();
    if (field === 'categories') return m.categories || [];
    return m[field] === undefined ? null : m[field];
  }
  const complete = () => contribs.filter((c) => c.role && c.last.trim());
  /** The 7 boxes as saved: an empty box is '', all empty is an empty list. */
  function keywords() {
    const list = boxes.map((k) => k.trim());
    return list.some(Boolean) ? list : [];
  }
  /** What the rules read: the fields as shown. */
  const viewNow = () => ({ book: data.book, metadata: { ...m, contributors: complete(), keywords: keywords() }, print: data.print, ai: data.ai, competitors: comps });

  /**
   * Up to three writes, one after the other: the KDP names alone, the books fields (series), the other 10 fields.
   * When one fails, res.saved holds what did save, so onError keeps it.
   */
  async function save(fields) {
    const keys = Object.keys(fields);
    const groups = [
      keys.filter((k) => NAME_FIELDS.includes(k)),
      keys.filter((k) => BOOK_FIELDS.includes(k)),
      keys.filter((k) => !NAME_FIELDS.includes(k) && !BOOK_FIELDS.includes(k))
    ].filter((g) => g.length);
    const done = {};
    let bookRow = null;
    for (const g of groups) {
      const part = {};
      g.forEach((k) => { part[k] = fields[k]; });
      const onBook = BOOK_FIELDS.includes(g[0]);
      let res;
      try { res = onBook ? await kdp.updateBook(book.id, part) : await kdp.updateMetadata(book.id, part); } catch (e) { res = { error: e }; }
      if (res.error) return { error: res.error, saved: { fields: done, book: bookRow } };
      Object.assign(done, part);
      if (onBook) bookRow = res.data;
    }
    return { data: { fields: done, book: bookRow }, error: null };
  }

  function onSaved(res) {
    const { fields, book: row } = res.data;
    let bookChanged = false;
    Object.keys(fields).forEach((k) => {
      if (BOOK_FIELDS.includes(k)) {
        book[k] = fields[k];
        if (data) data.book[k] = fields[k];
        bookChanged = true;
      }
    });
    if (row && row.updated_at) book.updated_at = row.updated_at;
    if (bookChanged) ctx.refresh();
  }

  function onError(res, sent) {
    const e = res.error || {};
    if (e.notFound) { saver.reset('error'); ctx.notFound(); return true; }
    // The part that saved is kept, and not sent again unless it was edited while the save ran.
    const done = res.saved ? Object.keys(res.saved.fields) : [];
    if (done.length) {
      onSaved({ data: res.saved });
      done.forEach((f) => { if (JSON.stringify(read(f)) === JSON.stringify(res.saved.fields[f])) saver.drop(f); });
    }
    return false;   // "Couldn't save." with Retry (Part 7 adds the save failed and offline states)
  }

  const edit = (field, delay = 0) => saver.edit(field, delay);

  /* ── Drawing ──────────────────────────────── */

  const SKELETON = '<div class="skel skel-line"></div><div class="skel skel-line skel-w40"></div>';
  const optional = (words = 'optional') => ` <span class="meta-opt">${esc(words)}</span>`;
  const INFO_ICON = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
  const LEVEL_ICON = { red: ICON.x(13), amber: ICON.warn(13), info: INFO_ICON };
  const note = (level, text, attrs = '') =>
    `<p class="meta-fnote" data-level="${level}"${attrs}><span class="meta-fnote-icon" aria-hidden="true">${LEVEL_ICON[level]}</span><span>${esc(text)}</span></p>`;
  const notesHtml = (list) => list.map((n) => note(n.level, n.text)).join('');
  /** Draws a part again only when it changed: a live region is not read out on every key, and a button keeps the focus. */
  function put(el, html) {
    if (!el || el._meta === html) return;
    el.innerHTML = html;
    el._meta = html;
  }
  const AI_TAG = '<span class="meta-ai-tag">AI</span>';
  const radio = (name, value, label, sub) =>
    `<label class="meta-radio"><input type="radio" name="meta-${name}" value="${esc(value)}" /><span>${esc(label)}${sub ? `<span class="meta-hint meta-radio-sub">${esc(sub)}</span>` : ''}</span></label>`;
  const goLink = (n, words) => `<button type="button" class="meta-link" data-go="${n}">${esc(words)}</button>`;
  const LOCK_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

  function card([id, title], body, opts = {}) {
    const head = opts.head ? `<div class="meta-head"><h2 id="meta-h-${id}" class="meta-label" tabindex="-1">${esc(title)}</h2>${opts.head}</div>`
      : `<h2 id="meta-h-${id}" class="meta-label" tabindex="-1">${esc(title)}</h2>`;
    return `<section class="meta-card${opts.side ? ' meta-side-card' : ''}${opts.cls ? ` ${opts.cls}` : ''}" aria-labelledby="meta-h-${id}"${state === 'loading' ? ' aria-hidden="true"' : ''}>
        ${head}${body}</section>`;
  }

  function detailsHtml() {
    const b = data.book;
    return `
      <div class="meta-note" data-lock-note><span class="meta-note-icon">${LOCK_ICON}</span>
        <p><b>Title and subtitle lock when you finish this step.</b> KDP checks that they match the cover word for word.</p></div>
      <div class="meta-pair">
        <div><label class="meta-lb" for="meta-lang">Language</label>
          <input class="text-input meta-input" id="meta-lang" value="English" readonly aria-readonly="true" /></div>
        <div><label class="meta-lb" for="meta-edition">Edition${optional()}</label>
          <input class="text-input meta-input" id="meta-edition" data-f="edition" maxlength="50" autocomplete="off" /></div>
      </div>
      <div><label class="meta-lb" for="meta-title">Title <span class="meta-from">from 04 Title</span></label>
        <input class="text-input meta-input" id="meta-title" readonly aria-readonly="true" /></div>
      <div><label class="meta-lb" for="meta-subtitle">Subtitle <span class="meta-from">from 04 Title</span></label>
        <input class="text-input meta-input" id="meta-subtitle" readonly aria-readonly="true" aria-describedby="meta-title-hint" />
        <p class="meta-hint meta-under" id="meta-title-hint" data-hint="title">Change the title and subtitle in ${goLink(4, '04 Title')}. They lock when you finish this step.</p></div>
      <div class="meta-pair">
        <div><label class="meta-lb" for="meta-pen">Author · pen name</label>
          <input class="text-input meta-input" id="meta-pen" readonly aria-readonly="true" aria-describedby="meta-pen-hint" />
          <p class="meta-hint meta-under" id="meta-pen-hint" data-hint="pen">${b.pen_name_id ? 'Change it in ' : ''}${goLink(1, b.pen_name_id ? '01 Brief' : 'Choose a pen name in 01 Brief')}</p></div>
        <div data-series></div>
      </div>
      <div class="meta-pair">
        <div><label class="meta-lb" for="meta-first">First name (KDP)</label>
          <input class="text-input meta-input" id="meta-first" data-f="author_first" maxlength="100" autocomplete="off" /></div>
        <div><label class="meta-lb" for="meta-last">Last name (KDP)</label>
          <input class="text-input meta-input" id="meta-last" data-f="author_last" maxlength="100" autocomplete="off" /></div>
      </div>
      <div class="meta-notes" id="meta-name-notes" data-notes="author" aria-live="polite"></div>
      <div class="meta-contribs">
        <p class="meta-lb">Contributors${optional('optional: editor, illustrator, translator')}</p>
        <ul class="meta-contrib-list" data-contribs></ul>
        <div data-contrib-foot></div>
      </div>`;
  }

  function seriesHtml() {
    if (!series.open) {
      return `<p class="meta-lb">Series${optional()}</p>
        <button type="button" class="btn btn-secondary btn-block" data-series-add>${ICON.plus}<span>Add to a series</span></button>`;
    }
    return `<div class="meta-series">
        <div><label class="meta-lb" for="meta-series_name">Series${optional()}</label>
          <input class="text-input meta-input" id="meta-series_name" data-f="series_name" maxlength="200" autocomplete="off" placeholder="Series name" aria-describedby="meta-series-hint" /></div>
        <div class="meta-series-n"><label class="meta-lb" for="meta-series_number">Book number</label>
          <input class="text-input meta-input" id="meta-series_number" data-f="series_number" type="number" min="1" max="999" step="1" inputmode="numeric" aria-describedby="meta-series_number-error" /></div>
      </div>
      <p class="field-error meta-under" id="meta-series_number-error" hidden></p>
      <p class="meta-hint meta-under" id="meta-series-hint">The same series as in 01 Brief.</p>`;
  }

  function contribRow(c, i) {
    const roles = R().CONTRIBUTOR_ROLES.map(([v, t]) => `<option value="${esc(v)}"${c.role === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
    const need = !c.role && !c.last.trim() ? 'Choose a role and add a last name to save this contributor.'
      : !c.role ? 'Choose a role to save this contributor.' : !c.last.trim() ? 'Add a last name to save this contributor.' : '';
    const n = i + 1;
    return `<li data-i="${i}">
        <div class="meta-contrib">
          <select class="select meta-input" data-c="role" aria-label="Contributor ${n} role"><option value="">Choose a role</option>${roles}</select>
          <input class="text-input meta-input" data-c="first" maxlength="100" placeholder="First name" aria-label="Contributor ${n} first name" autocomplete="off" />
          <input class="text-input meta-input" data-c="last" maxlength="100" placeholder="Last name" aria-label="Contributor ${n} last name" autocomplete="off" />
          <button type="button" class="btn btn-secondary btn-sm" data-contrib-remove aria-label="Remove contributor ${n}">Remove</button>
        </div>
        ${need ? note('amber', need) : ''}
      </li>`;
  }

  function audienceHtml() {
    const ages = ['<option value="">Choose</option>', ...Array.from({ length: 19 }, (_, n) => `<option value="${n}">${n}</option>`)].join('');
    return `
      <fieldset class="meta-fs"><legend class="meta-lb">Sexually explicit images or title</legend>
        <div class="meta-radios meta-radios-row">${radio('explicit', 'no', 'No')}${radio('explicit', 'yes', 'Yes')}</div></fieldset>
      <div>
        <p class="meta-lb" id="meta-age-lb">Reading age${optional()}</p>
        <div class="meta-pair">
          <div><label class="meta-lb" for="meta-age_min">Minimum</label>
            <select class="select select-block meta-input" id="meta-age_min" data-f="age_min" aria-describedby="meta-age-error meta-age-off">${ages}</select></div>
          <div><label class="meta-lb" for="meta-age_max">Maximum</label>
            <select class="select select-block meta-input" id="meta-age_max" data-f="age_max" aria-describedby="meta-age-error meta-age-off">${ages}</select></div>
        </div>
        <p class="field-error meta-under" id="meta-age-error" data-age-error hidden></p>
        <p class="meta-hint meta-under" id="meta-age-off" data-age-off hidden>KDP turns reading age off for a book with explicit images or title.</p>
      </div>
      <fieldset class="meta-fs"><legend class="meta-lb">Publishing rights</legend>
        <div class="meta-radios">${R().RIGHTS.map(([v, t]) => radio('rights', v, t)).join('')}</div></fieldset>`;
  }

  function aiHtml() {
    const sug = R().aiSuggestion(data.ai);
    const line = sug.line.replace(/\.$/, '');
    return `
      <p class="meta-text" data-ai-intro>KDP asks whether AI created any text, images or translations in this book. Here is what you accepted from AI in NicheInk:</p>
      <ul class="meta-facts" data-ai-facts>
        <li><b>Text:</b> ${esc(line)} (06 Write history)</li>
        <li><b>Images:</b> none (NicheInk makes no AI pictures yet)</li>
        <li><b>Translations:</b> none</li>
      </ul>
      <fieldset class="meta-fs"><legend class="meta-lb">Did you use AI to create text, images or translations in this book?</legend>
        <div class="meta-radios meta-radios-row">${radio('ai_used', 'no', 'No')}${radio('ai_used', 'yes', 'Yes')}</div>
        <p class="meta-hint" data-ai-suggest>Suggested from your NicheInk history: ${sug.used === 'yes' ? 'Yes' : 'No'}. You give the answer.</p>
      </fieldset>
      <div data-ai-doubt-slot></div>
      <div data-ai-more-slot></div>
      <p class="meta-hint" data-ai-rule>Declare text that AI drafted, even if you edited it a lot. AI that only improved your own writing is not declared.</p>
      <p class="meta-hint">Answer truthfully: you give the same answers on KDP. NicheInk only keeps them so 11 Publish can remind you.</p>`;
  }

  function aiMoreHtml() {
    const sug = R().aiSuggestion(data.ai);
    const sugText = { none: 'None', some: 'Some sections', entire: 'Entire work' }[sug.text];
    const select = ([f, label, list]) => `<div><label class="meta-lb" for="meta-${f}">${esc(label)}</label>
        <select class="select select-block meta-input" id="meta-${f}" data-f="${f}"><option value="">Choose an answer</option>${R()[list].map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></div>`;
    return `<div class="meta-ai-more" data-ai-more>
        <div class="meta-three">${AI_PARTS.map(select).join('')}</div>
        <p class="meta-hint" data-ai-suggest-text>Suggested for Text: ${esc(sugText)}${sug.text === 'none' ? '' : '. You know how much you edited it'}.</p>
        <div data-ai-conflict-slot></div>
        <div><label class="meta-lb" for="meta-ai_tools">Which AI tools did you use?</label>
          <input class="text-input meta-input" id="meta-ai_tools" data-f="ai_tools" maxlength="300" autocomplete="off" /></div>
      </div>`;
  }

  function printHtml() {
    const p = data.print || {};
    const F = window.kdpFormatRules;
    const trim = p.trim ? (F && F.trimText ? F.trimText(p.trim) : `${String(p.trim).replace('x', ' × ')} in`) : 'Not set';
    const pages = p.pdf && p.pdf.pages ? `${p.pdf.pages}${p.pdf.current === false ? ' · out of date' : ''}` : 'No Print PDF yet';
    const rows = [
      ['Ink and paper', `Black and white on ${p.paper === 'cream' ? 'cream' : 'white'} paper`],
      ['Trim size', trim],
      ['Bleed', 'No bleed'],
      ['Pages', pages],
      ['Cover finish', 'You choose matte or glossy on KDP']
    ];
    return `
      <div class="meta-rows" data-print>${rows.map(([k, v]) => `<div><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join('')}</div>
      <fieldset class="meta-fs"><legend class="meta-lb">ISBN for the paperback</legend>
        <div class="meta-radios">
          ${radio('isbn_choice', 'kdp', R().wordsFor(R().ISBN_CHOICE, 'kdp'), 'KDP gives it when you set up the paperback. Add it in 08 Format, then export the Print PDF again.')}
          ${radio('isbn_choice', 'own', R().wordsFor(R().ISBN_CHOICE, 'own'))}
        </div>
        <div data-isbn-slot></div>
      </fieldset>`;
  }

  /* ── Part 6: description, keywords, categories ── */

  /** An AI button with its cost line. paintBtn fills the button. */
  const aiAct = (kind) => `<div class="meta-ai-act"><button type="button" class="btn btn-secondary" data-ai-btn="${kind}"></button>
      <p class="meta-hint" data-ai-cost>${esc(kdpUsage.META_LINE)}</p></div>`;
  /** Where a card's AI shows its state: said (for a screen reader), offline, then the error and the result. */
  const aiSlot = (slot) => `<div class="meta-ai-slot" data-ai-slot="${slot}"><p class="sr-only" role="status" data-ai-say></p><div data-ai-off></div><div data-ai-body></div></div>`;

  const descHtml = () => `
      ${kdpMetadataEditor.markup({ labelledby: 'meta-h-desc', describedby: 'meta-desc-count meta-desc-hint meta-desc-notes' })}
      <div class="meta-ed-foot">
        <p class="meta-count" id="meta-desc-count" data-desc-count></p>
        ${aiAct('draft')}
      </div>
      <div class="meta-under-ed">
        <div class="meta-notes" id="meta-desc-notes" data-notes="description" aria-live="polite"></div>
        <div data-over-slot></div>
        <div data-unsourced></div>
        <div data-kept-slot role="status"></div>
        ${aiSlot('desc')}
        <p class="meta-hint" id="meta-desc-hint" data-desc-hint>KDP allows bold, italic, lists and headings, nothing else. KDP counts the HTML tags too. 11 Publish copies it ready to paste.</p>
      </div>`;

  const keywordsHtml = () => `
      <div class="meta-pair meta-kws">${boxes.map((_, i) => `
        <div><label class="meta-kw-lb" for="meta-kw-${i}">Keyword ${i + 1}</label>
          <div class="meta-kw"><input class="text-input meta-input" id="meta-kw-${i}" data-kw="${i}" maxlength="${R().LIMITS.keyword_db}" placeholder="Optional" autocomplete="off" aria-describedby="meta-kw-count-${i} meta-kw-notes-${i}" />
            <span class="meta-count" id="meta-kw-count-${i}" data-kw-count="${i}"></span></div>
          <div class="meta-kw-notes" id="meta-kw-notes-${i}" data-kw-notes="${i}" aria-live="polite"></div></div>`).join('')}
      </div>
      <div class="meta-ed-foot">
        <p class="meta-hint" data-kw-hint>Use phrases readers type into Amazon. Leave out other authors, brands, and claims like “bestseller” or “free”. The check knows only the books and authors you saved in 02 Research.</p>
        ${aiAct('keywords')}
      </div>
      <p class="sr-only" role="status" data-kw-said></p>
      ${aiSlot('kw')}`;

  const categoriesHtml = () => `
      <ol class="meta-cats" data-cats></ol>
      <div data-cat-field></div>
      <div class="meta-ed-foot">
        <p class="meta-hint" data-cat-guide>Pick them on KDP, then type the same ones here. NicheInk keeps them so 11 Publish can list them for you. NicheInk can’t check them against KDP’s list.</p>
        ${aiAct('categories')}
      </div>
      ${aiSlot('cat')}`;

  /** One typed category: the last level in bold (97). */
  function categoryRow(text, i) {
    const cut = Math.max(text.lastIndexOf('›'), text.lastIndexOf('>'));
    const tail = text.slice(cut + 1).trimStart();
    const path = cut > 0 && tail ? `${esc(text.slice(0, text.length - tail.length))}<b>${esc(tail)}</b>` : esc(text);
    const notes = R().checkCategory(text, { categories: m.categories, index: i });
    return `<li><div class="meta-cat"><span class="meta-cat-t">${path}</span>
        <button type="button" class="btn btn-secondary btn-sm" data-cat-remove="${i}" aria-label="Remove category ${i + 1}">Remove</button></div>${notesHtml(notes)}</li>`;
  }

  /** The list and the field under it. The field goes when there are 3. */
  function drawCategories() {
    const max = R().LIMITS.categories, n = m.categories.length;
    put($('[data-cats]'), m.categories.map(categoryRow).join(''));
    put($('[data-cat-field]'), n >= max
      ? `<p class="meta-hint" data-cat-max>KDP takes ${max} categories. Remove one to add another.</p>`
      : `<label class="meta-lb" for="meta-cat">Category ${n + 1}${n ? optional() : ''}</label>
        <div class="meta-cat-add"><input class="text-input meta-input" id="meta-cat" data-cat-input maxlength="${R().LIMITS.category}" autocomplete="off" aria-describedby="meta-cat-notes" placeholder="Type it as KDP shows it, for example Books › Reference › Study Guides" />
          <button type="button" class="btn btn-secondary" data-cat-add>Add</button></div>
        <div class="meta-kw-notes" id="meta-cat-notes" data-cat-notes aria-live="polite"></div>`);
    const input = $('#meta-cat');
    if (input && input.value !== catText) input.value = catText;
    drawCatNotes();
  }
  function drawCatNotes() {
    const input = $('#meta-cat');
    if (!input) return;
    const notes = catEmpty ? [{ level: 'red', text: 'Type a category first.' }] : R().checkCategory(catText, { categories: m.categories, index: m.categories.length });
    put($('[data-cat-notes]'), notesHtml(notes));
    input.setAttribute('aria-invalid', String(notes.some((n) => n.level === 'red')));
  }

  /** The numbers with no source, next to a text and never in it (CLAUDE.md §5). */
  const unsourcedHtml = (list) => (list.length
    ? `<div class="meta-verify">${ICON.warn(13)}<p><b>Verify: no source</b> <span class="meta-nums">${list.map(esc).join(' · ')}</span><br />Your Brief and Research don’t have ${list.length === 1 ? 'this number' : 'these numbers'}. Check ${list.length === 1 ? 'it' : 'them'} or take ${list.length === 1 ? 'it' : 'them'} out.</p></div>` : '');

  /* ── Part 6: the AI buttons and their states ── */

  const working = (slot) => ai[slot].state === 'working';
  const offline = () => navigator.onLine === false;

  function paintBtn(kind) {
    const el = $(`[data-ai-btn="${kind}"]`);
    if (!el) return;
    const k = AI[kind], mine = working(k.slot) && ai[k.slot].kind === kind;
    put(el, mine ? `<span class="spinner" aria-hidden="true"></span><span>${esc(k.busy)}</span>`
      : `${ICON.sparkle}<span>${esc(k.again && ai[k.slot].out ? k.again : k.label)}</span>${AI_TAG}`);
    if (mine) el.setAttribute('aria-busy', 'true'); else el.removeAttribute('aria-busy');
    if (working(k.slot) || offline() || placing) el.setAttribute('aria-disabled', 'true'); else el.removeAttribute('aria-disabled');
  }

  /** What went wrong, what to do: { level, title, text, go: [step, words], retry }. */
  function problem(a) {
    const own = a.kind === 'draft' ? 'or write it yourself' : a.kind === 'shorten' ? 'or shorten it yourself' : 'or type them yourself';
    switch (a.code) {
      case 'not_enough_facts': return a.missing === 'research'
        ? { level: 'amber', title: '02 Research has no review insights yet', text: 'The suggestions come from what readers say there. Add reviews in 02 Research, then try again.', go: [2, 'Open 02'] }
        : { level: 'amber', title: '01 Brief has no topic yet', text: 'The AI starts from your topic. Add it in 01 Brief, then try again.', go: [1, 'Open 01'] };
      case 'positioning_not_locked': return { level: 'amber', title: 'Lock your Positioning first', text: 'The AI keeps to the promise you locked in 03 Positioning.', go: [3, 'Open 03'] };
      // a.counted: the server took the reply as good, so it is in the usage.
      case 'ai_bad_shape': return { level: 'amber', title: 'The AI answer came back in the wrong form', text: a.counted ? 'Nothing was changed.' : 'Nothing was changed and the call was not counted.', retry: true };
      case 'nothing_to_shorten': return { level: 'amber', title: '', text: 'The saved description fits in 4,000 characters already.' };
      case 'monthly_limit': case 'rate_limited': case 'save_first': case 'network': {
        const [kind, text, retry] = kdpUi.aiMessage(a.code);
        return { level: kind === 'warning' ? 'amber' : 'red', title: '', text, retry };
      }
      default: return { level: 'red', title: 'The AI service is not answering', text: `Nothing was counted. Try again in a few minutes, ${own}.`, retry: true };
    }
  }
  function problemHtml(a) {
    const p = problem(a);
    return `<div class="meta-notice" data-ai-notice data-level="${p.level}" data-code="${esc(a.code)}" role="alert">
        <span class="meta-notice-icon">${p.level === 'red' ? ICON.x(16) : ICON.warn(16)}</span>
        <div class="meta-notice-text">${p.title ? `<p><b>${esc(p.title)}</b></p>` : ''}<p>${esc(p.text)}</p></div>
        ${p.go ? `<button type="button" class="btn btn-secondary btn-sm" data-go="${p.go[0]}">${esc(p.go[1])}</button>` : ''}
        ${p.retry ? `<button type="button" class="btn btn-secondary btn-sm" data-ai-retry="${esc(a.kind)}">Try again</button>` : ''}
      </div>`;
  }

  const resHead = (slot, title, chip = AI_TAG) => `<div class="meta-res-top"><h3 class="meta-res-h" id="meta-res-${slot}" tabindex="-1">${esc(title)}</h3>${chip}</div>`;

  function descResult(a) {
    const o = a.out, off = placing || working('desc') ? ' aria-disabled="true"' : '';
    return `<section class="meta-res" data-ai-result="desc" aria-labelledby="meta-res-desc">
        ${resHead('desc', o.kind === 'shorten' ? 'A shorter description' : 'A draft from your Positioning')}
        <p class="meta-hint">Nothing changes until you press Use this. Your own text is kept first.</p>
        <div class="meta-res-html" data-ai-html>${R().cleanHtml(o.html)}</div>
        <p class="meta-count">${esc(countText(o.html))}</p>
        <div data-ai-unsourced>${unsourcedHtml(o.unsourced)}</div>
        ${o.angles.length ? `<div class="meta-angles" data-ai-angles><p class="meta-lb">New ideas to check</p>
          <p class="meta-hint">These are not in your Brief or Research. Use one only if the book covers it.</p>
          <ul>${o.angles.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
        ${keepFailed ? `<div role="alert">${note('red', KEEP_FAILED)}</div>` : ''}
        <div class="meta-res-acts"><button type="button" class="btn btn-primary" data-ai-use${off}>Use this</button>
          <button type="button" class="btn btn-secondary" data-ai-retry="${esc(o.kind)}"${off}>Try again</button>
          <button type="button" class="btn btn-secondary" data-ai-close${off}>Close</button></div>
      </section>`;
  }

  const sameKeyword = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  function keywordsResult(a) {
    const full = boxes.every((k) => k.trim());
    const ctxNow = { title: data.book.title, subtitle: data.book.subtitle, categories: m.categories, competitors: comps, keywords: [], index: 0 };
    return `<section class="meta-res" data-ai-result="kw" aria-labelledby="meta-res-kw">
        ${resHead('kw', 'Ideas from your Research')}
        <p class="meta-hint">From the reviews you collected in 02 Research and your locked promise. Pick any; nothing is added on its own.</p>
        <ul class="meta-ideas">${a.out.map((k, i) => {
    const free = k.free ? note('amber', (R().checkKeyword(k.text, ctxNow).find((n) => n.code === 'free_word') || { text: 'KDP can read “free” as a sales claim.' }).text) : '';
    return `<li><div class="meta-idea"><span>${esc(k.text)}</span>${free}</div>
            ${boxes.some((b) => sameKeyword(b, k.text)) ? `<span class="meta-chip" data-level="ok">${ICON.check(12)}<span>Added</span></span>`
    : `<button type="button" class="btn btn-secondary btn-sm" data-add="${i}" aria-label="Add “${esc(k.text)}”"${full ? ' aria-disabled="true"' : ''}>${ICON.plus}<span>Add</span></button>`}</li>`;
  }).join('')}</ul>
        ${full ? `<p class="meta-hint" data-kw-full>All ${BOXES} boxes are filled. Empty one to add another.</p>` : ''}
      </section>`;
  }

  const categoriesResult = (a) => `<section class="meta-res" data-ai-result="cat" aria-labelledby="meta-res-cat">
        ${resHead('cat', 'Search these on KDP', '<span class="meta-chip" data-level="none">AI · ideas only</span>')}
        <p class="meta-hint">From your topic and Positioning. These are search words for KDP’s category screen, not categories.</p>
        <ul class="meta-words">${a.out.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
      </section>`;

  const KEEP_FAILED = 'We couldn’t keep your text, so nothing changed. Check your connection, then try again.';
  const RESULT = { desc: descResult, kw: keywordsResult, cat: categoriesResult };

  function drawAi(slot) {
    if (state !== 'ready' || !active()) return;
    const a = ai[slot], root = $(`[data-ai-slot="${slot}"]`);
    Object.keys(AI).filter((k) => AI[k].slot === slot).forEach(paintBtn);
    const say = a.state === 'working' ? AI[a.kind].busy : '';
    const said = root.querySelector('[data-ai-say]');
    if (said.textContent !== say) said.textContent = say;
    put(root.querySelector('[data-ai-off]'), offline() ? `<div class="meta-notice" data-ai-offline><span class="meta-notice-icon">${INFO_ICON}</span><div class="meta-notice-text"><p><b>You are offline</b></p><p>The AI button works again when you are back online.</p></div></div>` : '');
    const body = root.querySelector('[data-ai-body]');
    body._meta = null;   // a notice can be gone already
    put(body, `${a.state === 'error' ? problemHtml(a) : ''}${a.out ? RESULT[slot](a) : ''}`);
  }
  const drawAllAi = () => SLOTS.forEach(drawAi);

  const num = (n) => n.toLocaleString('en-US');
  const countText = (html) => `${num(R().descriptionLength(html))} of ${num(R().LIMITS.description)} characters`;

  function previewHtml() {
    const b = data.book;
    return `
      <div class="meta-lp">
        <div class="meta-lp-cover" data-lp-cover></div>
        <div class="meta-lp-text">
          <p class="meta-lp-title" data-lp-title>${esc(b.title || 'No title yet')}</p>
          ${b.subtitle ? `<p class="meta-lp-sub" data-lp-sub>${esc(b.subtitle)}</p>` : ''}
          <p class="meta-lp-by" data-lp-by>${b.pen_name ? `by <span class="meta-lp-pen">${esc(b.pen_name)}</span>` : 'No pen name yet'}</p>
          <p class="meta-hint" data-lp-formats>Paperback · Kindle</p>
        </div>
      </div>
      <div class="meta-lp-desc"><div data-lp-desc></div><div data-lp-foot></div></div>
      <p class="meta-hint">Close to how the description reads on the book’s page. Keywords and categories never show to readers.</p>`;
  }

  function frame() {
    if (state === 'loading') {
      return `<div class="meta-main">${SECTIONS.map((s) => card(s, SKELETON)).join('')}</div>
        <div class="meta-side">${card(READY, SKELETON, { side: true })}${card(PREVIEW, SKELETON, { side: true })}</div>
        <p class="sr-only" role="status">Loading Metadata…</p>`;
    }
    const body = {
      det: detailsHtml(),
      desc: descHtml(),
      kw: keywordsHtml(),
      cat: categoriesHtml(),
      aud: audienceHtml(),
      ai: aiHtml(),
      prt: printHtml()
    };
    const head = {
      desc: '<span class="meta-chip" data-desc-chip></span>',
      kw: '<span class="meta-chip" data-level="none" data-kw-chip></span>',
      cat: '<span class="meta-chip" data-level="none" data-cat-chip></span>',
      ai: '<span class="meta-chip" data-ai-chip></span>',
      prt: goLink(8, 'Open 08')
    };
    return `<div class="meta-main">${SECTIONS.map((s) => card(s, body[s[0]] || '', { head: head[s[0]], cls: s[0] === 'ai' ? 'meta-ai-card' : '' })).join('')}</div>
      <div class="meta-side">
        ${card(READY, `<ul class="meta-rd" data-ready></ul>
          <p class="meta-hint" data-ready-hint>Nothing here blocks: a row without a check stays marked until you fix it.</p>`, { side: true })}
        ${card(PREVIEW, previewHtml(), { side: true })}
      </div>`;
  }

  function paint() {
    if (!active()) return;
    if (editor) { editor.destroy(); editor = null; }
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
    if (state !== 'ready') return;
    // Values go in as properties: never as markup.
    $('#meta-title').value = str(data.book.title);
    $('#meta-subtitle').value = str(data.book.subtitle);
    if (!data.book.subtitle) $('#meta-subtitle').placeholder = 'No subtitle';
    $('#meta-pen').value = str(data.book.pen_name);
    ['edition', 'author_first', 'author_last'].forEach((f) => { $(`[data-f="${f}"]`).value = str(m[f]); });
    ['explicit', 'rights', 'ai_used', 'isbn_choice'].forEach(checkRadio);
    drawSeries();
    drawContribs();
    drawAges();
    drawAiMore();
    drawCover();
    editor = kdpMetadataEditor.create({ box: $('[data-ed]').parentElement, max: R().LIMITS.description_db, onChange: onDescription, onTooLong });
    editor.set(m.description);
    if (placing) editor.lock(true);
    boxes.forEach((k, i) => { $(`[data-kw="${i}"]`).value = k; });
    drawCategories();
    sync();
    drawKept();
    drawAllAi();
  }

  /* ── Part 6: drawing what follows the description ── */

  /** The notes, the counter, the Shorten row, the numbers with no source and the preview. */
  function drawDescription(row) {
    const rules = R(), html = str(m.description), length = rules.descriptionLength(html);
    const over = length > rules.LIMITS.description;
    const notes = rules.checkDescription(html);
    if (descNote) notes.push({ level: 'red', text: descNote });
    put($('[data-notes="description"]'), notesHtml(notes));
    const bad = notes.some((n) => n.level === 'red');
    editor.el.setAttribute('aria-invalid', String(bad));
    $('[data-ed]').classList.toggle('is-bad', bad);

    const count = $('[data-desc-count]');
    count.textContent = countText(html);
    count.classList.toggle('is-over', over);
    const overSlot = $('[data-over-slot]');
    if (over !== !!overSlot.firstElementChild) {
      put(overSlot, over ? `<div class="meta-over">${aiAct('shorten')}<button type="button" class="btn btn-secondary" data-edit-myself>Edit myself</button></div>` : '');
      paintBtn('shorten');
    }

    const chip = $('[data-desc-chip]');
    const [level, words] = row.level === 'red' ? ['red', row.text] : !row.done ? ['amber', row.text] : row.level ? ['amber', 'Check it'] : ['ok', 'Ready'];
    chip.dataset.level = level;
    put(chip, `${level === 'ok' ? ICON.check(12) : level === 'red' ? ICON.x(12) : ICON.warn(12)}<span>${esc(words)}</span>`);
    put($('[data-unsourced]'), unsourcedHtml(m.unsourced));
    drawPreviewText();
  }

  /** "Your earlier text is kept" with "Put it back" (plan Part 6). */
  function drawKept() {
    const slot = $('[data-kept-slot]');
    if (!slot) return;
    const failed = keepFailed && !ai.desc.out;
    put(slot, earlier === null ? '' : `<div class="meta-kept" data-kept><span>Your earlier text is kept.</span>
        <button type="button" class="btn btn-secondary btn-sm" data-put-back${placing ? ' aria-disabled="true"' : ''}>Put it back</button></div>${failed ? note('red', KEEP_FAILED) : ''}`);
  }

  /** The start of the description as readers see it, then "Read more" (97). */
  function drawPreviewText() {
    const p = R().previewText(m.description), slot = $('[data-lp-desc]');
    const open = lpOpen && p.more;
    slot.className = p.text ? 'meta-lp-words' : 'meta-hint';
    put(slot, open ? R().cleanHtml(m.description) : esc(p.text || 'No description yet'));
    put($('[data-lp-foot]'), p.more ? `<button type="button" class="meta-link" data-lp-more aria-expanded="${open}">${open ? 'Read less' : 'Read more'}</button>` : '');
  }

  function drawKeywords() {
    const rules = R(), list = boxes.map((k) => k.trim());
    const c = { title: data.book.title, subtitle: data.book.subtitle, categories: m.categories, competitors: comps, keywords: list };
    list.forEach((k, i) => {
      const notes = rules.checkKeyword(k, { ...c, index: i });
      const level = notes.some((n) => n.level === 'red') ? 'red' : notes.some((n) => n.level === 'amber') ? 'amber' : '';
      const el = $(`[data-kw="${i}"]`), count = $(`[data-kw-count="${i}"]`), size = [...k].length;
      put($(`[data-kw-notes="${i}"]`), notesHtml(notes));
      el.setAttribute('aria-invalid', String(level === 'red'));
      el.dataset.level = level;
      count.textContent = `${size}/${rules.LIMITS.keyword}`;
      count.classList.toggle('is-over', size > rules.LIMITS.keyword);
    });
    $('[data-kw-chip]').textContent = `${list.filter(Boolean).length} of ${BOXES} filled`;
  }

  function checkRadio(name) {
    const v = name === 'explicit' ? (m.explicit === true ? 'yes' : m.explicit === false ? 'no' : null) : m[name];
    $$(`input[name="meta-${name}"]`).forEach((r) => { r.checked = r.value === v; });
  }

  function drawSeries() {
    const slot = $('[data-series]');
    slot.innerHTML = seriesHtml();
    if (!series.open) return;
    $('[data-f="series_name"]').value = series.name;
    $('[data-f="series_number"]').value = series.number;
  }

  function drawContribs() {
    const list = $('[data-contribs]');
    list.innerHTML = contribs.map(contribRow).join('');
    $$('[data-contribs] li').forEach((li) => {
      const c = contribs[Number(li.dataset.i)];
      li.querySelector('[data-c="first"]').value = c.first;
      li.querySelector('[data-c="last"]').value = c.last;
    });
    const max = R().LIMITS.contributors;
    $('[data-contrib-foot]').innerHTML = contribs.length >= max
      ? `<p class="meta-hint" data-contrib-max>${max} contributors at most. Remove one to add another.</p>`
      : `<button type="button" class="btn btn-secondary" data-contrib-add>${ICON.plus}<span>Add a contributor</span></button>`;
  }

  /** The note under one contributor row, after typing (the row itself is not drawn again: the focus stays). */
  function contribNote(li) {
    const c = contribs[Number(li.dataset.i)];
    const old = li.querySelector('.meta-fnote');
    if (old) old.remove();
    const need = !c.role && !c.last.trim() ? 'Choose a role and add a last name to save this contributor.'
      : !c.role ? 'Choose a role to save this contributor.' : !c.last.trim() ? 'Add a last name to save this contributor.' : '';
    if (need) li.insertAdjacentHTML('beforeend', note('amber', need));
  }

  function drawAges(errorText) {
    const off = m.explicit === true;
    $$('[data-f="age_min"], [data-f="age_max"]').forEach((s) => {
      s.disabled = off;
      s.value = off || m[s.dataset.f] === null || m[s.dataset.f] === undefined ? '' : String(m[s.dataset.f]);
    });
    $('[data-age-off]').hidden = !off;
    const err = $('[data-age-error]');
    err.textContent = errorText || '';
    err.hidden = !errorText;
    $$('[data-f="age_min"], [data-f="age_max"]').forEach((s) => s.setAttribute('aria-invalid', errorText ? 'true' : 'false'));
  }

  function drawAiMore() {
    const slot = $('[data-ai-more-slot]');
    if (m.ai_used !== 'yes') { slot.innerHTML = ''; return; }
    slot.innerHTML = aiMoreHtml();
    AI_PARTS.forEach(([f]) => { $(`[data-f="${f}"]`).value = str(m[f]); });
    $('[data-f="ai_tools"]').value = str(m.ai_tools);
  }

  function drawCover() {
    const slot = $('[data-lp-cover]');
    if (!slot) return;
    slot.textContent = '';
    if (thumb) {
      const pic = document.createElement('div');
      pic.className = 'cover-pic';
      pic.setAttribute('aria-hidden', 'true');
      const span = document.createElement('span');
      const img = document.createElement('img');
      img.alt = '';
      img.src = thumb;
      span.append(img);
      pic.append(span);
      slot.append(pic);
      return;
    }
    // The Books placeholder (design 96): the title and the pen name on paper.
    const title = str(data.book.title).trim() || 'Untitled';
    const ph = document.createElement('div');
    ph.className = 'cover-ph';
    ph.setAttribute('aria-hidden', 'true');
    ph.innerHTML = '<div class="cover-ph-title"></div><div class="cover-ph-rule"></div><div class="cover-ph-pen"></div>';
    ph.querySelector('.cover-ph-title').textContent = title;
    if (Math.max(...title.split(/\s+/).map((w) => w.length)) > 8) ph.querySelector('.cover-ph-title').classList.add('long');
    ph.querySelector('.cover-ph-pen').textContent = str(data.book.pen_name);
    slot.append(ph);
  }

  /** What follows the fields: the name notes, the AI card's state, the ISBN note, the Ready list. */
  function sync() {
    if (state !== 'ready' || !active()) return;
    const rules = R();

    // Name notes (checkName): red first, under both name fields.
    const notes = rules.checkName(m.author_first, m.author_last, { penName: data.book.pen_name });
    $('[data-notes="author"]').innerHTML = notes.map((n) => note(n.level === 'red' ? 'red' : 'amber', n.text)).join('');
    const lastBad = notes.some((n) => n.code === 'last' || n.code === 'last_long'), firstBad = notes.some((n) => n.code === 'first_long');
    [['author_first', firstBad], ['author_last', lastBad]].forEach(([f, bad]) => {
      const el = $(`[data-f="${f}"]`);
      el.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (notes.length) el.setAttribute('aria-describedby', 'meta-name-notes'); else el.removeAttribute('aria-describedby');
    });

    const rows = rules.readyRows(viewNow());
    const aiRow = rows.find((r) => r.code === 'ai');

    // Part 6: the three text cards.
    drawDescription(rows.find((r) => r.code === 'description'));
    drawKeywords();
    $('[data-cat-chip]').textContent = `${m.categories.length} of ${rules.LIMITS.categories}`;

    // The AI card: amber until answered, red for answers that do not agree (97).
    const cardEl = $('.meta-ai-card');
    const level = aiRow.level;
    cardEl.classList.toggle('is-warn', level === 'amber' || (!aiRow.done && level !== 'red'));
    cardEl.classList.toggle('is-bad', level === 'red');
    const chip = $('[data-ai-chip]');
    const chipLevel = aiRow.done && !level ? 'ok' : level === 'red' ? 'red' : 'amber';
    chip.dataset.level = chipLevel;
    chip.innerHTML = `${chipLevel === 'ok' ? ICON.check(12) : chipLevel === 'red' ? ICON.x(12) : ICON.warn(12)}<span></span>`;
    chip.querySelector('span').textContent = aiRow.text;
    const sug = rules.aiSuggestion(data.ai);
    const doubt = sug.used === 'yes' && (m.ai_used === 'no' || (m.ai_used === 'yes' && m.ai_text === 'none'));
    $('[data-ai-doubt-slot]').innerHTML = doubt ? note('amber', 'NicheInk saw AI drafts in this book. KDP counts them as AI-generated, even after big edits. Check your answer.', ' data-ai-doubt') : '';
    const conflictSlot = $('[data-ai-conflict-slot]');
    if (conflictSlot) {
      const conflict = aiRow.missing.includes('ai_answers_conflict');
      conflictSlot.innerHTML = conflict ? note('red', `${rules.wordsFor(rules.MISSING, 'ai_answers_conflict')}.`, ' data-ai-conflict') : '';
    }

    // The ISBN: own and no ISBN in 08.
    const isbn = data.print && data.print.isbn;
    $('[data-isbn-slot]').innerHTML = m.isbn_choice !== 'own' ? ''
      : isbn ? `<p class="meta-hint meta-under" data-isbn-own>From 08 Format: <span></span></p>`
        : note('amber', 'Add your ISBN in 08', ' data-isbn-note');
    if (m.isbn_choice === 'own' && isbn) $('[data-isbn-own] span').textContent = isbn;

    // Ready for 11 Publish: one button a row, it jumps to the field.
    $('[data-ready]').innerHTML = rows.map((r) => {
      const mark = r.done && !r.level ? `<span class="meta-rd-mark is-ok" aria-hidden="true">${ICON.check(16)}</span>`
        : r.level === 'red' ? `<span class="meta-rd-mark is-bad" aria-hidden="true">${ICON.x(16)}</span>`
          : r.level === 'amber' ? `<span class="meta-rd-mark is-warn" aria-hidden="true">${ICON.warn(16)}</span>`
            : '<span class="meta-rd-dot" aria-hidden="true"></span>';
      return `<li><button type="button" class="meta-rd-row${r.level ? ' is-marked' : ''}" data-jump="${esc(r.code)}" data-done="${r.done}" data-level="${esc(r.level || '')}">
          ${mark}<span class="meta-rd-label">${esc(r.label)}</span><span class="meta-rd-text">${esc(r.text)}</span></button></li>`;
    }).join('');
  }

  /* ── Jumps from the Ready list ────────────── */

  function focusEl(el) {
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  const radioOf = (name) => $(`input[name="meta-${name}"]:checked`) || $(`input[name="meta-${name}"]`);

  function jump(code) {
    const row = R().readyRows(viewNow()).find((r) => r.code === code) || { missing: [] };
    const has = (c) => row.missing.includes(c);
    switch (code) {
      case 'title': {
        const cover = !row.missing.length && row.level === 'amber';
        return focusEl(has('title') ? $('#meta-title') : has('pen_name') ? $('[data-hint="pen"] [data-go]') : has('author_last') ? $('[data-f="author_last"]')
          : cover ? $('[data-f="author_first"]') : $('#meta-title'));
      }
      case 'audience': return focusEl(has('explicit') || !has('rights') ? radioOf('explicit') : radioOf('rights'));
      case 'ai': {
        if (has('ai_used') || m.ai_used !== 'yes') return focusEl(radioOf('ai_used'));
        const first = ['ai_answers_conflict', 'ai_text', 'ai_images', 'ai_translations', 'ai_tools'].find(has);
        return focusEl(first === 'ai_answers_conflict' ? $('[data-f="ai_text"]') : first ? $(`[data-f="${first}"]`) : radioOf('ai_used'));
      }
      case 'print': return focusEl(radioOf('isbn_choice'));
      case 'description': return focusEl(editor && editor.el);
      // The first box to fix, then the first to check, then the first empty one.
      case 'keywords': return focusEl($('[data-kw][data-level="red"]') || $('[data-kw][data-level="amber"]') || $$('[data-kw]').find((el) => !el.value.trim()) || $('[data-kw]'));
      default: return focusEl($('#meta-cat') || $('[data-cat-remove]'));
    }
  }

  /* ── Part 6: the description and its versions ─ */

  /** The description as it is now, with its numbers. delay: typing waits, a placed text does not. */
  function adoptDescription(html, delay) {
    if (html === m.description) return;
    const nums = R().stillUnsourced(sources, html);
    const numsChanged = JSON.stringify(nums) !== JSON.stringify(m.unsourced);
    m.description = html;
    m.unsourced = nums;
    touched = true;
    if (R().descriptionLength(html) > R().LIMITS.description_db) {
      // The database refuses it, and one refused field would stop the others too.
      saver.drop('description');
      saver.drop('unsourced');
      descNote = `NicheInk can save ${num(R().LIMITS.description_db)} characters. Your last changes are not saved until it is shorter.`;
      return;
    }
    edit('description', delay);
    if (numsChanged) edit('unsourced', delay);
  }

  function onDescription() {
    descNote = '';
    adoptDescription(editor.html(), TYPE_DELAY);
    sync();
  }
  function onTooLong() {
    descNote = `That paste is too long to add. NicheInk can save ${num(R().LIMITS.description_db)} characters.`;
    sync();
  }

  const hasWords = (html) => !!R().previewText(html).text;
  /** Is this text one of the kept versions? The oldest is left out: the next version pushes it out. */
  const isKept = (html) => !!versions && versions.slice(0, KEPT - 1).some((v) => v.body === html);

  async function addVersion(body, source) {
    let res;
    try { res = await kdp.addDescriptionVersion(book.id, body, source); } catch (e) { res = { error: e }; }
    if (!res || res.error || !res.data) return false;
    versions = [res.data, ...(versions || [])].slice(0, KEPT);
    return true;
  }

  /**
   * Puts a text in the box. The open text is kept first (when it has words and is not a version yet), then the new
   * one when it comes from the AI. If a version can't be kept, nothing changes. → true when the text was placed.
   */
  async function place(html, source, nums) {
    if (placing) return false;
    placing = true;
    keepFailed = false;
    if (editor) editor.lock(true);
    drawAi('desc');
    drawKept();
    const open = str(m.description);
    let ok = !hasWords(open) || isKept(open) || await addVersion(open, 'manual');
    if (ok && source) ok = await addVersion(html, source);
    placing = false;
    if (editor) editor.lock(false);
    if (!ok) {
      keepFailed = true;
      drawAi('desc');
      drawKept();
      return false;
    }
    nums.forEach((n) => { if (!sources.includes(n)) sources.push(n); });
    earlier = hasWords(open) && open !== html ? open : null;
    descNote = '';
    adoptDescription(html, 0);
    if (source) ai.desc = idle();
    if (state === 'ready' && active()) {
      editor.set(html);
      sync();
      drawAi('desc');
      drawKept();
      editor.focus(false);
      editor.el.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    return true;
  }

  /** On leaving 10: a text that changed since the last version is kept as 'manual'. Its failure is quiet: the text itself is saved. */
  function keepOnLeave() {
    if (keeping) return keeping;
    const html = m ? str(m.description) : '';
    if (!m || placing || !hasWords(html) || isKept(html) || (!versions && !touched) || R().descriptionLength(html) > R().LIMITS.description_db) return Promise.resolve();
    keeping = addVersion(html, 'manual').finally(() => { keeping = null; });
    return keeping;
  }

  /* ── Part 6: the AI calls ─────────────────── */

  const textList = (list) => (Array.isArray(list) ? list : []).filter((x) => typeof x === 'string' && x.trim());

  /** The reply as 10 uses it, or null when it has the wrong form. Text stays text; html is cleaned. */
  function readReply(kind, d) {
    if (!d || typeof d !== 'object') return null;
    if (kind === 'keywords') {
      const list = (Array.isArray(d.keywords) ? d.keywords : []).filter((k) => k && typeof k.text === 'string' && k.text.trim())
        .map((k) => ({ text: k.text.trim(), free: Array.isArray(k.flags) && k.flags.includes('free_word') }));
      return list.length ? list : null;
    }
    if (kind === 'categories') { const list = textList(d.words); return list.length ? list : null; }
    const html = R().cleanHtml(d.html);
    return hasWords(html) ? { kind, html, unsourced: R().stillUnsourced(d.unsourced, html), angles: textList(d.angles) } : null;
  }

  async function run(kind) {
    const { slot, stage } = AI[kind];
    if (working(slot) || placing || offline()) return;
    // The button keeps the focus while the notice or the old result goes.
    const root = $(`[data-ai-slot="${slot}"]`);
    const inSlot = root.contains(document.activeElement);
    keepFailed = false;
    ai[slot] = { state: 'working', kind, out: ai[slot].out };
    drawAi(slot);
    if (inSlot) { const b = $(`[data-ai-btn="${kind}"]`); if (b) b.focus({ preventScroll: true }); }

    let res = null;
    // The server reads the saved row: the description to shorten, the keywords already chosen.
    if (saver.hasUnsaved()) await saver.flush();
    if (kind === 'shorten' && saver.isDirty('description')) res = { error: { code: 'save_first' } };
    if (!res) { try { res = await kdp.generate({ stage, bookId: book.id }); } catch (e) { res = { error: { code: 'network' } }; } }

    const err = res.error;
    if (err && err.code === 'unauthorized') { location.replace('../login.html'); return; }
    if (err && err.code === 'not_found') { ai[slot] = idle(); ctx.notFound(); return; }
    const out = err ? null : readReply(kind, res.data);
    const old = ai[slot].out;
    ai[slot] = out ? { state: 'result', kind, out }
      : { state: 'error', kind, out: old, code: (err && err.code) || (err ? 'ai_unavailable' : 'ai_bad_shape'), missing: err && err.missing, counted: !err };
    if (state !== 'ready' || !active()) return;
    // Someone typing in a field keeps the focus there.
    const f = document.activeElement;
    const move = !f || f === document.body || f.matches(`[data-ai-btn="${kind}"]`) || $(`[data-ai-slot="${slot}"]`).contains(f);
    drawAi(slot);
    if (move && out) focusEl($(`#meta-res-${slot}`));
    else if (move) { const n = $(`[data-ai-slot="${slot}"] [data-ai-notice]`); if (n) n.scrollIntoView({ block: 'nearest' }); }
  }

  /** A suggested phrase goes into the next empty box. */
  function addKeyword(i) {
    const k = ai.kw.out && ai.kw.out[i], at = boxes.findIndex((b) => !b.trim());
    if (!k || at < 0) return;
    boxes[at] = k.text;
    $(`[data-kw="${at}"]`).value = k.text;
    edit('keywords');
    sync();
    drawAi('kw');
    $('[data-kw-said]').textContent = `Added to keyword ${at + 1}`;
    const left = $$('[data-add]');
    const next = left.find((b) => Number(b.dataset.add) > i) || left[0] || $(`[data-kw="${at}"]`);
    next.focus({ preventScroll: true });
  }

  function addCategory() {
    const text = catText.replace(/\s+/g, ' ').trim();
    if (m.categories.length >= R().LIMITS.categories) return;
    if (!text) {
      catEmpty = true;
      drawCatNotes();
      $('#meta-cat').focus();
      return;
    }
    m.categories = [...m.categories, text];
    catText = '';
    edit('categories');
    drawCategories();
    sync();
    focusEl($('#meta-cat') || $('[data-cats] li:last-child [data-cat-remove]'));
  }
  function removeCategory(i) {
    m.categories = m.categories.filter((_, at) => at !== i);
    edit('categories');
    drawCategories();
    sync();
    focusEl($$('[data-cat-remove]')[Math.min(i, m.categories.length - 1)] || $('#meta-cat'));
  }

  /* ── Events ───────────────────────────────── */

  function onInput(e) {
    const el = e.target;
    if (state !== 'ready') return;
    const f = el.dataset.f;
    if (TEXT_FIELDS.includes(f)) {
      m[f] = el.value;
      if (NAME_FIELDS.includes(f)) { edit('author_first', TYPE_DELAY); edit('author_last', TYPE_DELAY); } else edit(f, TYPE_DELAY);
      sync();
      return;
    }
    if (f === 'series_name') { series.name = el.value; edit('series_name', TYPE_DELAY); return; }
    if (f === 'series_number') { onSeriesNumber(el); return; }
    if (el.dataset.kw) {
      boxes[Number(el.dataset.kw)] = el.value;
      edit('keywords', TYPE_DELAY);
      sync();
      if (ai.kw.out) drawAi('kw');   // "Added" follows the boxes
      return;
    }
    if (el.matches('[data-cat-input]')) { catText = el.value; catEmpty = false; drawCatNotes(); return; }
    if (el.dataset.c) {
      const li = el.closest('li');
      contribs[Number(li.dataset.i)][el.dataset.c] = el.value;
      edit('contributors', el.tagName === 'SELECT' ? 0 : TYPE_DELAY);
      contribNote(li);
      sync();
    }
  }

  /** As 01 Brief: a whole number from 1 to 999, or empty. Anything else shows the error and is not sent. */
  function onSeriesNumber(el) {
    const err = $('#meta-series_number-error');
    const raw = el.value.trim();
    const n = Number(raw);
    const bad = el.validity.badInput ? 'Enter a whole number.' : raw !== '' && (!Number.isInteger(n) || n < 1 || n > 999) ? 'Use a whole number from 1 to 999.' : '';
    err.textContent = bad;
    err.hidden = !bad;
    el.setAttribute('aria-invalid', bad ? 'true' : 'false');
    if (bad) { saver.drop('series_number'); return; }
    series.number = raw === '' ? '' : String(n);
    edit('series_number', TYPE_DELAY);
  }

  function onChange(e) {
    const el = e.target;
    if (state !== 'ready') return;
    if (el.type === 'radio') {
      const name = el.name.replace(/^meta-/, '');
      if (name === 'explicit') {
        m.explicit = el.value === 'yes';
        // KDP turns reading age off for explicit books (0042 refuses an age with explicit = true): one save.
        if (m.explicit) { m.age_min = null; m.age_max = null; edit('age_min'); edit('age_max'); }
        edit('explicit');
        drawAges();
      } else {
        m[name] = el.value;
        edit(name);
        if (name === 'ai_used') {
          if (el.value === 'yes' && !str(m.ai_tools).trim()) { m.ai_tools = TOOL; edit('ai_tools'); }
          drawAiMore();
        }
      }
      sync();
      return;
    }
    const f = el.dataset.f;
    if (f === 'age_min' || f === 'age_max') {
      const v = el.value === '' ? null : Number(el.value);
      const next = { ...m, [f]: v };
      if (next.age_min !== null && next.age_max !== null && next.age_min > next.age_max) {
        m[f] = v;
        saver.drop('age_min');
        saver.drop('age_max');
        drawAges('The minimum is above the maximum. Change one of them.');
        $(`[data-f="${f}"]`).value = el.value;
        return;
      }
      m[f] = v;
      edit('age_min');
      edit('age_max');
      drawAges();
      sync();
      return;
    }
    if (AI_PARTS.some(([k]) => k === f)) {
      m[f] = el.value || null;
      edit(f);
      sync();
    }
  }

  /** A text field that loses the focus sends its edit now. */
  function onFocusOut(e) {
    const f = e.target.dataset && (e.target.dataset.f || (e.target.dataset.c && 'contributors') || (e.target.dataset.kw && 'keywords'));
    if (!f || !saver) return;
    const field = NAME_FIELDS.includes(f) ? 'author_first' : f;
    if (saver.isDirty(field) && saver.scheduled()) saver.flush();
  }

  /** Enter in the category field adds it. */
  function onKeyDown(e) {
    if (e.key !== 'Enter' || e.isComposing || !e.target.matches('[data-cat-input]')) return;
    e.preventDefault();
    addCategory();
  }

  /** The Part 6 buttons. → true when the click was one of them. */
  function onTextClick(t) {
    const d = t.dataset;
    if (d.aiBtn || d.aiRetry) run(d.aiBtn || d.aiRetry);
    else if ('aiUse' in d) { const o = ai.desc.out; if (o) place(o.html, o.kind === 'shorten' ? 'ai_shorten' : 'ai_draft', o.unsourced); }
    else if ('aiClose' in d) {
      ai.desc = idle();
      keepFailed = false;
      drawAi('desc');
      $('[data-ai-btn="draft"]').focus();
    } else if ('putBack' in d) { if (earlier !== null) place(earlier, null, []); }
    else if ('editMyself' in d) { editor.focus(true); editor.el.scrollIntoView({ block: 'center', behavior: 'instant' }); }
    else if (d.add) addKeyword(Number(d.add));
    else if ('catAdd' in d) addCategory();
    else if (d.catRemove) removeCategory(Number(d.catRemove));
    else if ('lpMore' in d) { lpOpen = !lpOpen; drawPreviewText(); $('[data-lp-more]').focus({ preventScroll: true }); }
    else return false;
    return true;
  }

  function onClick(e) {
    const t = e.target.closest('button');
    if (!t || !host.contains(t) || t.disabled || t.getAttribute('aria-disabled') === 'true') return;
    if (t.matches('[data-meta-retry]')) { load(); return; }
    if (state !== 'ready') return;
    if (t.matches('[data-go]')) { ctx.go(Number(t.dataset.go)); return; }
    if (t.matches('[data-jump]')) { jump(t.dataset.jump); return; }
    if (onTextClick(t)) return;
    if (t.matches('[data-series-add]')) {
      series.open = true;
      drawSeries();
      $('[data-f="series_name"]').focus();
      return;
    }
    if (t.matches('[data-contrib-add]')) {
      if (contribs.length >= R().LIMITS.contributors) return;
      contribs.push({ role: '', first: '', last: '' });
      drawContribs();
      $('[data-contribs] li:last-child [data-c="role"]').focus();
      return;
    }
    if (t.matches('[data-contrib-remove]')) {
      const i = Number(t.closest('li').dataset.i);
      const wasComplete = !!(contribs[i].role && contribs[i].last.trim());
      contribs.splice(i, 1);
      drawContribs();
      if (wasComplete) edit('contributors');
      const rows = $$('[data-contribs] li');
      focusEl(rows.length ? rows[Math.min(i, rows.length - 1)].querySelector('[data-contrib-remove]') : $('[data-contrib-add]'));
      sync();
    }
  }

  /* ── Loading ──────────────────────────────── */

  /** The last cover export's thumbnail (0030 cover_marks), as Books reads it. A failed read keeps the placeholder. */
  async function loadCover(seq) {
    let res;
    try { res = await kdp.listCoverMarks(book.id); } catch (e) { return; }
    if (seq !== loadSeq || !res || res.error) return;
    const row = (res.data || []).find((r) => r.book_id === book.id && r.print_at && r.thumb);
    thumb = row && THUMB.test(row.thumb) ? row.thumb : null;
    if (state === 'ready' && active()) drawCover();
  }

  /** The names of 02 Research for the keyword notes. A failed read leaves the other checks. */
  async function loadNames(seq) {
    let res;
    try { res = await kdp.getCompetitorNames(book.id); } catch (e) { return; }
    if (seq !== loadSeq || !res || res.error) return;
    comps = res.data || [];
    sync();
  }

  /**
   * The kept texts. When the newest one is an AI text and it is still the one in the box, the text before it can be
   * put back, after a reload too. A failed read offers nothing, and leaving keeps a changed text all the same.
   */
  async function loadVersions(seq) {
    if (keeping) await keeping;
    let res;
    try { res = await kdp.listDescriptionVersions(book.id); } catch (e) { return; }
    if (seq !== loadSeq || !res || res.error) return;
    const here = versions || [];   // added while the list was on its way
    versions = [...here, ...(res.data || []).filter((v) => !here.some((x) => x.id === v.id))];
    if (state === 'ready') offerEarlier();
  }
  function offerEarlier() {
    const [last, before] = versions || [];
    if (earlier !== null || !last || !before || last.source === 'manual' || last.body !== m.description || before.body === last.body) return;
    earlier = R().cleanHtml(before.body);
    if (active()) drawKept();
  }

  function adopt(reply) {
    data = reply;
    m = { ...reply.metadata };
    // Part 6: what is saved is cleaned too, before it is drawn.
    m.description = R().cleanHtml(m.description);
    m.unsourced = R().stillUnsourced(m.unsourced, m.description);
    m.unsourced.forEach((n) => { if (!sources.includes(n)) sources.push(n); });
    m.categories = Array.isArray(m.categories) ? m.categories : [];
    boxes = Array.from({ length: BOXES }, (_, i) => str((m.keywords || [])[i]));
    touched = false;
    contribs = (Array.isArray(m.contributors) ? m.contributors : []).map((c) => ({ role: str(c.role), first: str(c.first), last: str(c.last) }));
    const name = str(reply.book.series_name), number = reply.book.series_number === null || reply.book.series_number === undefined ? '' : String(reply.book.series_number);
    series = { open: !!(name || number), name, number };
  }

  async function load() {
    const seq = ++loadSeq;
    state = 'loading';
    paint();
    // An edit still waiting goes out first, so the read shows it.
    if (saver && saver.hasUnsaved()) await saver.flush();
    thumb = null;
    versions = null;
    descNote = '';
    loadCover(seq);
    loadNames(seq);
    loadVersions(seq);
    let res;
    try { res = await kdp.ensureMetadata(book.id); } catch (e) { res = { error: e }; }
    if (seq !== loadSeq || !active()) return;
    if (res.error) {
      if (res.error.notFound) { ctx.notFound(); return; }
      state = 'error';
      paint();
      return;
    }
    adopt(res.data);
    state = 'ready';
    adoptMark(data.metadata);
    paint();
    offerEarlier();
  }

  /** Offline turns the AI buttons off; back online they work again. */
  const onNetwork = () => drawAllAi();

  function render(root) {
    root.innerHTML = '<div class="meta" data-meta></div>';
    host = root.querySelector('[data-meta]');
    host.addEventListener('click', onClick);
    host.addEventListener('input', onInput);
    host.addEventListener('change', onChange);
    host.addEventListener('focusout', onFocusOut);
    host.addEventListener('keydown', onKeyDown);
    load();
  }

  window.kdpBookSteps = window.kdpBookSteps || {};
  window.kdpBookSteps[STEP] = {
    init(b, c) {
      book = b;
      ctx = c;
      saver = kdpAutosave.create({ read, save, onSaved, onError, render: (s, message, canRetry) => ctx.renderSave(s, message, canRetry, STEP) });
      window.addEventListener('online', onNetwork);
      window.addEventListener('offline', onNetwork);
    },
    render,
    /** Done = Finish Metadata locked the step (0042 locked_at). */
    isDone: (b) => { const mk = markOf(b); return !!(mk && mk.locked_at); },
    /** A title, subtitle or pen name change after 10 had text (0042 review triggers). */
    needsReview: (b) => { const mk = markOf(b); return !!(mk && mk.needs_review); },
    blockers: () => 0,
    /** Leaving 10 sends the edit that waits, and keeps a changed description as a version. */
    leave: () => (saver ? Promise.all([saver.flush(), state === 'ready' ? keepOnLeave() : null]) : Promise.resolve()),
    flush: () => (saver ? saver.flush() : Promise.resolve()),
    retrySave: () => saver && saver.retry(),
    hasUnsaved: () => !!saver && saver.hasUnsaved(),
    saveState: () => (saver ? saver.state : 'idle'),
    /** Tests and later parts: the last metadata_json reply and the fields as shown. */
    _debug: () => ({ state, data, fields: m, contributors: contribs })
  };
})();

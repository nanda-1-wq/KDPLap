/* ═══════════════════════════════════════════════════
   NicheInk · Step 10 Metadata (designs 97, 97b; v3 stage 1)
   /js/book-metadata.js   (used by app/book.html; load js/title-checks.js and
   js/metadata-rules.js first)

   Registers kdpBookSteps[10]. Opening 10 makes the book's book_metadata row
   once (kdp.ensureMetadata: only book_id is sent, the database fills the KDP
   first and last name from the pen name), then reads metadata_json and draws
   97: the seven section cards, "Ready for 11 Publish" and the Listing
   preview. Loading draws the frame with skeleton lines; a failed read draws
   the error with Retry; a book that is not the user's is "Book not found".

   Part 5 fills Book details, Audience and rights, AI-generated content,
   Print details, the Ready list and the preview. Description, keywords and
   categories come in Part 6; Finish, lock and the save states in Part 7.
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
   - Every value from the book or the user is drawn as text: esc() in the
     markup, .value and .textContent after.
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

  let ctx = null, book = null, host = null;
  let state = 'idle';              // loading | error | ready
  let data = null;                 // the metadata_json reply
  let loadSeq = 0;
  let saver = null;
  let m = null;                    // the fields as shown (the row of metadata_json, edited)
  let contribs = [];               // [{ role, first, last }] as shown, rows not complete yet included
  let series = { open: false, name: '', number: '' };
  let thumb = null;                // the last cover export's thumbnail, or null (the placeholder)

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
    return m[field] === undefined ? null : m[field];
  }
  const complete = () => contribs.filter((c) => c.role && c.last.trim());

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
  const note = (level, text, attrs = '') =>
    `<p class="meta-fnote" data-level="${level}"${attrs}><span class="meta-fnote-icon" aria-hidden="true">${level === 'red' ? ICON.x(13) : ICON.warn(13)}</span><span>${esc(text)}</span></p>`;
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
      <div class="meta-lp-desc"><p class="meta-hint" data-lp-desc>No description yet</p></div>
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
      aud: audienceHtml(),
      ai: aiHtml(),
      prt: printHtml()
    };
    const head = {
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
    sync();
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

    const view = { book: data.book, metadata: { ...m, contributors: complete() }, print: data.print, ai: data.ai, competitors: [] };
    const rows = rules.readyRows(view);
    const aiRow = rows.find((r) => r.code === 'ai');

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
    const view = { book: data.book, metadata: { ...m, contributors: complete() }, print: data.print, ai: data.ai, competitors: [] };
    const row = R().readyRows(view).find((r) => r.code === code) || { missing: [] };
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
      default: return focusEl($(`#meta-h-${{ description: 'desc', keywords: 'kw', categories: 'cat' }[code]}`));
    }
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
    const f = e.target.dataset && (e.target.dataset.f || (e.target.dataset.c && 'contributors'));
    if (!f || !saver) return;
    const field = NAME_FIELDS.includes(f) ? 'author_first' : f;
    if (saver.isDirty(field) && saver.scheduled()) saver.flush();
  }

  function onClick(e) {
    const t = e.target.closest('button');
    if (!t || !host.contains(t) || t.disabled) return;
    if (t.matches('[data-meta-retry]')) { load(); return; }
    if (state !== 'ready') return;
    if (t.matches('[data-go]')) { ctx.go(Number(t.dataset.go)); return; }
    if (t.matches('[data-jump]')) { jump(t.dataset.jump); return; }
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

  function adopt(reply) {
    data = reply;
    m = { ...reply.metadata };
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
    loadCover(seq);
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
  }

  function render(root) {
    root.innerHTML = '<div class="meta" data-meta></div>';
    host = root.querySelector('[data-meta]');
    host.addEventListener('click', onClick);
    host.addEventListener('input', onInput);
    host.addEventListener('change', onChange);
    host.addEventListener('focusout', onFocusOut);
    load();
  }

  window.kdpBookSteps = window.kdpBookSteps || {};
  window.kdpBookSteps[STEP] = {
    init(b, c) {
      book = b;
      ctx = c;
      saver = kdpAutosave.create({ read, save, onSaved, onError, render: (s, message, canRetry) => ctx.renderSave(s, message, canRetry, STEP) });
    },
    render,
    /** Done = Finish Metadata locked the step (0042 locked_at). */
    isDone: (b) => { const mk = markOf(b); return !!(mk && mk.locked_at); },
    /** A title, subtitle or pen name change after 10 had text (0042 review triggers). */
    needsReview: (b) => { const mk = markOf(b); return !!(mk && mk.needs_review); },
    blockers: () => 0,
    /** Leaving 10 sends the edit that waits. */
    leave: () => (saver ? saver.flush() : Promise.resolve()),
    flush: () => (saver ? saver.flush() : Promise.resolve()),
    retrySave: () => saver && saver.retry(),
    hasUnsaved: () => !!saver && saver.hasUnsaved(),
    saveState: () => (saver ? saver.state : 'idle'),
    /** Tests and later parts: the last metadata_json reply and the fields as shown. */
    _debug: () => ({ state, data, fields: m, contributors: contribs })
  };
})();

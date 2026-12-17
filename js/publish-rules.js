/* ═══════════════════════════════════════════════════
   NicheInk · Publish rules (step 11)
   /js/publish-rules.js   (tested by tests/publish-rules.test.js)

   Pure rules, no DOM and no network: they run in the browser and in Deno. 11 asks for nothing and
   saves nothing but Finish; NicheInk sends nothing to KDP. The words are those of designs 98, 98b and
   98c (98c wins where it differs). Plan: docs/reviews/2026-12-16-v3-stage2-plan.md.

   It uses, and does not copy: js/metadata-rules.js (KDP's words, cleanHtml, the Ready rows),
   js/cover/checks.js (C1b: do the cover's words match the book), js/word-diff.js, the file names of
   js/format-rules.js, js/format/epub.js and js/cover/names.js, and the size in js/cover/kindle.js.
   Load them first.

   data = what the app reads already, as it comes:
     book      kdp.getBook             (status, outline_approved_at, book_metadata)
     metadata  kdp.getMetadata         (metadata_json, 0042)
     format    kdp.getFormat           (format_json)
     cover     kdp.getCover            (cover_json)
     marks     kdp.listCoverMarks      (the row of this book)
     qc        kdp.getQcData           (qc_json: the sections and what is marked as OK)
     qcItems   kdpQcRules.run(qc).items, run now. Never the stored run: it can be out of date.

   Every text is plain text. The screen escapes it. Only the description has html, from cleanHtml.

   kdpPublishRules
     kitRows(data)        → [{ id, title, from, hint, foot, rows }], 3 cards in KDP's order. A row:
                            { id, label, value, kind: 'copy' | 'pick' | 'upload', copy, empty, sub?, path?, link?, html? }
                            copy is '' when there is nothing to copy; empty: no Copy button and no chip
     notes(data)          → [{ id, row, level: 'error' | 'note', text, links: [{ label, step, section? }], title?, short?, ok?, sides? }]
                            errors first, in the order to fix them. row: a kit row, or 'epub' / 'kindle' in Files.
                            ok: what kdp.dismissQcIssue needs. sides: both texts of a match problem
     banner(notes, time)  → { level: 'ok' | 'note' | 'error', title, text, button, count }
     finishRefusal(data, refused?) → [{ code, text, link }], [] when the book can be finished. refused: the error of
                            complete_book(), when it said no. Its own reason is in the list only when data shows none
                            of its reasons (the read after it failed)
     zipPlan(data)        → { ready, button, wait, name, files: [{ id, label, state, text, link, optional, inZip, name, year }] }
                            year: the copyright year the file was exported with, never today's
     metadataSheet(data)  → the .txt of the zip
     check11(book)        → true when the book is completed and 10 is locked
     zipMoved(a, b)       → null, or { text, links } when a file of a's zip is not the same in b (two reads of the
                            same book: the one the files were made from, and the one just before the zip is saved)
═══════════════════════════════════════════════════ */

(function (root) {
  const R = () => root.kdpMetadataRules;
  const PICK = 'Pick on KDP', UPLOAD = 'Upload', EMPTY = 'Empty';
  const BOXES = 7, CATEGORIES = 3;
  const LABEL_MAX = 300;   // qc_dismissed.label, as js/book-qc.js

  const str = (s) => String(s === null || s === undefined ? '' : s);
  const num = (n) => Number(n).toLocaleString('en-US');
  const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;
  const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]);
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const one = (rel) => (Array.isArray(rel) ? rel[0] : rel) || null;
  const open = (label, step, more) => ({ label, step, ...more });
  const openIn = (step, more) => open(`Open in ${String(step).padStart(2, '0')}`, step, more);

  /** One line of plain text: every kind of line end is a space, the other control characters go. Nothing is cut. */
  const line = (s) => str(s).replace(/[\t-\r\x1c-\x1f\x85\p{Zl}\p{Zp}]+/gu, ' ').replace(/\p{Cc}/gu, '').trim();

  /** The parts of data, each an object, so a book with nothing yet reads as empty. */
  function parts(data) {
    const d = data || {}, meta = d.metadata || {};
    return {
      meta, m: meta.metadata || {}, b: meta.book || {}, print: meta.print || {},
      format: d.format || {}, cover: d.cover || {}, last: (d.cover && d.cover.last) || {}, marks: d.marks || {},
      chapters: (d.qc && d.qc.data && d.qc.data.chapters) || [], dismissed: (d.qc && d.qc.dismissed) || [],
      qcItems: d.qcItems || [], book: d.book || {},
    };
  }

  /** The rows of 10's own Ready list that stop it: a code of metadata_json, or a red check that SQL cannot make (an emoji). */
  function rowsLeft({ meta }) {
    const codes = meta.missing || [];
    return meta.book ? R().readyRows(meta).filter((r) => r.level === 'red' || r.missing.some((c) => codes.includes(c))) : [];
  }

  // Locked, and nothing missing or red since: after Finish the other fields of 10 can still change. finish_metadata
  // answers [] for a locked book (0042), so its list is never used.
  const metaDone = (p) => !!p.m.locked_at && !(p.meta.missing || []).length && !rowsLeft(p).length;

  // ── The files ──
  const stateOf = (record, changed) => (!record ? 'missing' : changed === false ? 'current' : 'stale');

  /** What changed since a cover file was exported, from its record. listing: one of the words KDP lists. */
  function coverChange(p, record) {
    const s = record && record.snapshot;
    if (!s) return { words: 'the book changed' };
    const differs = (a, b) => str(a) !== str(b);
    const names = [['title', 'title'], ['subtitle', 'subtitle'], ['pen_name', 'pen name']].filter(([k]) => differs(s[k], p.b[k])).map(([, w]) => `the ${w}`);
    if (names.length) return { words: `${and(names)} changed`, listing: true };
    if (stateOf(p.format.last_pdf, p.format.changed) !== 'current') return { words: 'the Print PDF is not current', pdf: true };
    if (differs(s.trim, p.print.trim)) return { words: 'the trim size changed' };
    if (differs(s.paper, p.print.paper)) return { words: 'the paper changed' };
    if (differs(s.page_count, p.format.last_pdf.page_count)) return { words: 'the page count changed' };
    return { words: differs(s.rev, p.cover.design && p.cover.design.rev) ? 'the design changed' : 'the book changed' };
  }

  function filesOf(p) {
    const { format, last, marks } = p;
    const inside = { words: 'the book or a setting in 08 changed' };   // the record of 08 does not say which
    const file = (id, label, step, required, record, changed, why) => {
      const state = stateOf(record, changed);
      return { id, label, step, required, record, state, why: state === 'stale' ? why() : null };
    };
    return [
      file('pdf', 'Print PDF', 8, true, format.last_pdf, format.changed, () => inside),
      file('cover', 'Print cover PDF', 9, true, last.print, marks.print_changed, () => coverChange(p, last.print)),
      file('epub', 'EPUB', 8, false, format.last_epub, format.epub_changed, () => inside),
      file('kindle', 'Kindle cover JPG', 9, false, last.kindle, marks.kindle_changed, () => coverChange(p, last.kindle)),
    ];
  }

  /** The full cover's size, "12.358 × 9.25 in", from its export record. */
  const coverSize = (record) => `${Number(record.width_in).toFixed(3)} × ${Number(record.height_in).toFixed(2)} in`;

  /** Pages or size of a current file: the Print PDF's and the cover's from their records, the Kindle JPG's always the same. */
  function fileSize(f) {
    if (f.id === 'pdf') return plural(f.record.page_count, 'page', 'pages');
    if (f.id === 'cover') return coverSize(f.record);
    if (f.id === 'kindle') { const { w, h } = root.kdpCover.kindle.SIZE; return `${w} × ${h} px`; }
    return '';   // an EPUB has no pages, and its record has no size
  }

  /** The names 08 and 09 save the files with, by id. */
  function fileNames(p) {
    const { title } = p.b, cover = root.kdpCover.names.files(title, p.cover.fmt);
    return { pdf: root.kdpFormatRules.fileName(title, p.print.trim), cover: cover.pdf, epub: root.kdpEpub.fileName(title), kindle: cover.kindle };
  }

  /** The line under a file's name in Files (98c). */
  function fileText(f) {
    if (f.state === 'current') return ['Current', fileSize(f)].filter(Boolean).join(' · ');
    return `${f.state === 'missing' ? 'Not exported' : `Out of date: ${f.why.words}`}${f.required ? '' : ' · optional'}`;
  }

  const exportLabel = (f) => `Export the ${f.id === 'pdf' ? 'Print PDF' : 'cover'}${f.state === 'stale' ? ' again' : ''}`;

  /** The note of a file that is missing or out of date: an error for the two the paperback needs. */
  function fileNote(f) {
    const row = f.id === 'pdf' ? 'manuscript' : f.id;
    if (!f.required) return { id: f.id, row, level: 'note', text: fileText(f), links: [open(`Open 0${f.step}`, f.step)] };
    const name = f.id === 'pdf' ? 'the Print PDF' : 'the print cover PDF', it = f.id === 'pdf' ? 'manuscript' : 'cover';
    const text = f.state === 'missing' ? `${cap(name)} is not exported yet. KDP needs it for the ${f.id === 'pdf' ? 'manuscript' : 'book cover'}.`
      : f.why.pdf ? 'The Print PDF is not current. Export it in 08 first, because the spine needs the page count.'
        : `${cap(f.why.words)} after the ${f.id === 'pdf' ? 'Print PDF' : 'cover'} was exported. The ${it} on KDP would not match ${f.why.listing ? 'the listing' : 'your book'}.`;
    return { id: f.id, row, level: 'error', text, short: `${cap(name)} is ${f.state === 'missing' ? 'not exported' : 'out of date'}`, links: [open(exportLabel(f), f.step)] };
  }

  // ── The kit ──
  /** The description as plain words: a blank line between blocks, one line for each list item. clean: from cleanHtml. */
  function plainText(clean) {
    const out = [], lists = [];
    let raw = '', mark = '', gap = false;
    const flush = () => {
      const t = R().previewText(raw, Infinity).text;   // reads the entities
      raw = '';
      if (!t) return false;
      if (gap && out.length) out.push('');
      gap = false;
      out.push(mark + t);
      mark = ' '.repeat(mark.length);   // a new line in the same item
      return true;
    };
    for (const [tok, closing, tag] of clean.matchAll(/<(\/?)(p|br|b|i|h4|ul|ol|li)>|[^<]+/g)) {
      if (!tag) raw += tok;
      else if (tag === 'br') { if (!flush() && out.length) out.push(''); }
      else if (tag === 'p' || tag === 'h4') { flush(); mark = ''; gap = true; }
      else if (tag === 'li') {
        flush();
        const top = lists.at(-1);
        if (!closing && top) mark = '  '.repeat(lists.length - 1) + (top.ol ? `${top.n += 1}. ` : '• ');
      } else if (tag === 'ul' || tag === 'ol') {
        flush();
        if (closing) lists.pop(); else lists.push({ ol: tag === 'ol', n: 0 });
        if (!lists.length || (!closing && lists.length === 1)) { mark = ''; gap = true; }
      }
    }
    flush();
    return out.join('\n');
  }

  function kitRows(data) {
    const p = parts(data), { m, b, print, format, last } = p, done = metaDone(p);
    const words = (list, code) => R().wordsFor(R()[list], code);
    // none: the words 98 draws for an optional field with no value. While 10 is not finished every empty row reads "Empty" (98c).
    const row = (id, label, kind, value, { none, copy, ...more } = {}) => {
      const v = line(value), empty = !v;
      for (const k of Object.keys(more)) if (!more[k]) delete more[k];
      return { id, label, value: v || (done && none) || EMPTY, kind, copy: !empty && kind === 'copy' ? line(copy === undefined ? v : copy) : '', empty, ...more };
    };
    const locked = m.locked_at ? 'Locked in 10 Metadata' : '';

    const html = R().cleanHtml(m.description), plain = plainText(html);
    const description = plain
      ? { value: plain, copy: plain, empty: false, html, sub: `${num(R().descriptionLength(html))} characters. Copy keeps bold, italic and lists for KDP’s editor.` }
      : { value: EMPTY, copy: '', empty: true, html: '' };

    const people = (m.contributors || []).map((c) => ({ name: line(`${str(c.first)} ${str(c.last)}`), role: words('CONTRIBUTOR_ROLES', c.role) })).filter((c) => c.name);
    const none = (v) => v === null || v === undefined;
    const age = none(m.age_min) && none(m.age_max) ? '' : none(m.age_max) ? `From ${m.age_min}` : none(m.age_min) ? `Up to ${m.age_max}` : `${m.age_min} to ${m.age_max}`;

    const category = (i) => {
      const path = line((m.categories || [])[i]), leaf = path.split(/[›>]/).map((x) => x.trim()).filter(Boolean).at(-1) || '';
      const sub = [path !== leaf && path, leaf && i === 0 && 'Paste it in KDP’s category search.'].filter(Boolean).join('. ');
      return row(`category${i + 1}`, `Category ${i + 1}`, 'copy', leaf, { none: i ? 'Not chosen (optional)' : '', sub, path });
    };

    const isbn = line(print.isbn), own = m.isbn_choice === 'own';
    const isbnWords = own ? words('ISBN_CHOICE', 'own') : m.isbn_choice === 'kdp' ? 'Get a free KDP ISBN' : '';
    // The ai_ answers count only with Yes (0042): after a change to No the old ones are still in the row.
    const ai = (f, list) => (m.ai_used === 'no' ? 'None' : m.ai_used === 'yes' ? words(list, m[f]) : '');
    const size = last.print ? `Print cover PDF, ${coverSize(last.print)}` : '';
    // The name of the file to upload, as it is in the zip. Only a current file has one.
    const current = filesOf(p).filter((f) => f.state === 'current').map((f) => f.id);
    const fileName = (id) => (current.includes(id) ? fileNames(p)[id] : '');

    return [
      {
        id: 'details', title: 'Paperback details · KDP page 1', from: 'From 10 Metadata',
        hint: 'Copy each field into KDP in this order. Rows marked Pick on KDP are choices you click there.',
        foot: 'NicheInk does not ask for these dates or keep them. You choose them on KDP.',
        rows: [
          row('language', 'Language', 'copy', m.language === 'en' ? 'English' : ''),   // 0042 takes 'en' only
          row('title', 'Book title', 'copy', b.title, { sub: locked }),
          row('subtitle', 'Subtitle', 'copy', b.subtitle, { sub: locked }),
          row('series', 'Series', 'copy', b.series_name && `${b.series_name}${b.series_number ? `, book ${b.series_number}` : ''}`, { none: 'None', copy: b.series_name }),
          row('edition', 'Edition number', 'copy', m.edition, { none: 'None' }),
          row('author_first', 'Author · first name', 'copy', m.author_first),
          row('author_last', 'Author · last name', 'copy', m.author_last),
          row('contributors', 'Contributors', 'copy', people.map((c) => c.name + (c.role && ` (${c.role})`)).join(', '), { none: 'None', copy: people.map((c) => c.name).join(', ') }),
          { id: 'description', label: 'Description', kind: 'copy', ...description },
          row('rights', 'Publishing rights', 'pick', words('RIGHTS', m.rights)),
          row('explicit', 'Sexually explicit', 'pick', m.explicit === true ? 'Yes' : m.explicit === false ? 'No' : ''),
          row('age', 'Reading age', 'pick', age, { none: 'Not set (optional)' }),
          ...Array.from({ length: CATEGORIES }, (_, i) => category(i)),
          ...Array.from({ length: BOXES }, (_, i) => row(`keyword${i + 1}`, `Keyword ${i + 1}`, 'copy', (m.keywords || [])[i])),
          row('publication_date', 'Publication date', 'pick', 'Leave it blank for a first publication'),
          row('release_date', 'Release date', 'pick', 'Release now, or choose a later date on KDP'),
        ],
      },
      {
        id: 'content', title: 'Paperback content · KDP page 2', from: 'From 08, 09 and 10', hint: null, foot: null,
        rows: [
          row('isbn', 'ISBN', own && isbn ? 'copy' : 'pick', isbnWords && [isbnWords, isbn].filter(Boolean).join(': '), { copy: isbn, link: open('Open 08', 8) }),
          row('ink', 'Ink and paper', 'pick', `Black and white on ${print.paper === 'cream' ? 'cream' : 'white'} paper`),
          row('trim', 'Trim size', 'pick', print.trim && root.kdpFormatRules.trimText(print.trim)),
          row('bleed', 'Bleed', 'pick', 'No bleed'),
          row('finish', 'Cover finish', 'pick', 'You choose matte or glossy'),
          row('manuscript', 'Manuscript', 'upload', format.last_pdf && `Print PDF, ${plural(format.last_pdf.page_count, 'page', 'pages')}`, { sub: fileName('pdf') }),
          row('cover', 'Book cover', 'upload', size, { sub: fileName('cover') }),
          row('ai_used', 'AI-generated content', 'pick', m.ai_used === 'yes' ? 'Yes' : m.ai_used === 'no' ? 'No' : ''),
          row('ai_text', 'AI content · text', 'pick', ai('ai_text', 'AI_TEXT')),
          row('ai_images', 'AI content · images', 'pick', ai('ai_images', 'AI_IMAGES')),
          row('ai_translations', 'AI content · translations', 'pick', ai('ai_translations', 'AI_TRANSLATIONS')),
          row('ai_tools', 'AI tools used', 'copy', m.ai_used === 'yes' ? m.ai_tools : '', { none: 'None' }),
        ],
      },
      {
        id: 'pricing', title: 'Pricing · KDP page 3', from: null, hint: null, foot: 'KDP shows your print cost and royalty for each price on that page.',
        rows: [row('price', 'Price', 'pick', 'You set your list price on KDP')],
      },
    ];
  }

  // ── Notes and errors ──
  /** Every section with its chapter, "3.2" and "3.2 Title" ("Introduction", "Conclusion"), as 06 and 07 name them. */
  function sectionsOf(p) {
    let n = 0;
    return p.chapters.map((c) => {
      if (c.kind === 'chapter') n += 1;
      const fixed = c.kind === 'intro' ? 'Introduction' : c.kind === 'conclusion' ? 'Conclusion' : '';
      return {
        c, name: fixed || `Chapter ${n}`,
        sections: (c.sections || []).map((s, i) => ({ s, name: fixed || `Section ${n}.${i + 1}`, full: fixed || `${n}.${i + 1} ${line(s.title) || 'Untitled section'}` })),
      };
    });
  }

  function metadataNote(p) {
    if (metaDone(p)) return [];
    const names = rowsLeft(p).map((r) => r.label);
    return [{
      id: 'metadata', row: null, level: 'error', title: '10 Metadata is not finished',
      text: `Finish it in 10 first.${names.length ? ` Still needed there: ${names.join(', ')}.` : ''}`,
      short: '10 Metadata is not finished', links: [open('Open 10 Metadata', 10)],
    }];
  }

  /** Two texts as runs of words, marked where they differ. Case and white space are not a difference (C1b). */
  function sides(want, has) {
    const split = (s) => line(s).split(/\s+/).filter(Boolean);
    const left = split(want), right = split(has), a = [], b = [];
    const take = (from, to, n, differs) => {
      const text = from.splice(0, n).join(' '), prev = to.at(-1);
      if (prev && prev.differs === differs) prev.text += ` ${text}`; else to.push({ text, differs });
    };
    const { fold } = root.kdpCover.checks;
    for (const x of root.kdpWordDiff.diff(fold(left.join(' ')), fold(right.join(' ')))) {
      const n = (x.text.match(/\S+/g) || []).length;
      if (x.op !== 'add') take(left, a, n, x.op === 'del');
      if (x.op !== 'del') take(right, b, n, x.op === 'add');
    }
    return [{ label: '10 Metadata', parts: a }, { label: 'Cover', parts: b }];
  }

  /** The title, subtitle, pen name and spine words against the cover, by 09's own check (C1b), so 09 and 11 always agree. */
  function matchNotes(p) {
    const { design } = p.cover;
    if (!design || !design.layers) return [];
    const { b } = p, book = { title: b.title, subtitle: b.subtitle, pen: b.pen_name };
    const want = { ...book, spine: `${str(b.title)} ${str(b.pen_name)}` };   // as C1b reads the spine
    const names = { title: 'title', subtitle: 'subtitle', pen: 'pen name', spine: 'spine words' };
    const items = root.kdpCover.checks.run({ fmt: design.fmt, bg: design.bg, layers: design.layers }, { book, textH: () => 0, spineInk: false });
    const wrong = new Map();
    for (const x of items) {
      const l = x.code === 'C1b' && design.layers.find((y) => y.id === x.id);
      if (l && names[l.src] && !wrong.has(l.src)) wrong.set(l.src, l);
    }
    const rest = design.layers.find((l) => l.src === 'titlerest' && !l.hidden && !l.noExport);
    return Object.keys(names).filter((src) => wrong.has(src)).map((src) => ({
      id: `match:${src}`, row: 'cover', level: 'error',
      text: src === 'spine' ? 'KDP asks for the words on the spine to match the title and the pen name word for word, spaces included.'
        : `KDP asks for the ${names[src]} to match the cover word for word, spaces included.`,
      short: `The ${names[src]} on the cover ${src === 'spine' ? 'do' : 'does'} not match 10 Metadata`,
      links: [open('Open 09 Cover', 9)],
      sides: sides(want[src], str(wrong.get(src).text) + (src === 'title' && rest ? ` ${str(rest.text)}` : '')),
    }));
  }

  function unsourcedNote({ m }) {
    const list = R().stillUnsourced(m.unsourced, m.description), n = list.length;
    if (!n) return [];
    return [{
      id: 'unsourced', row: 'description', level: 'note',
      text: `${plural(n, 'number', 'numbers')} in the description ${n === 1 ? 'has' : 'have'} no source: ${list.map((x) => `“${x}”`).join(', ')}. Check ${n === 1 ? 'it' : 'them'} in 10 before you paste.`,
      links: [open('Open 10 Metadata', 10)],
    }];
  }

  function keywordNote({ m }) {
    const n = (m.keywords || []).slice(0, BOXES).filter((k) => line(k)).length;
    return n === BOXES ? [] : [{
      id: 'keywords', row: `keyword${BOXES}`, level: 'note',
      text: `${n} of ${BOXES} boxes filled. Empty boxes are allowed, but more phrases help readers find the book.`, links: [open('Open 10', 10)],
    }];
  }

  function webLinkNotes(p) {
    const names = new Map(sectionsOf(p).flatMap((c) => c.sections.map((x) => [x.s.id, x.full])));
    const off = new Set(p.dismissed.filter((x) => x.rule === 'web_link').map((x) => x.issue_key));
    return p.qcItems.filter((x) => x.rule === 'web_link' && !off.has(x.key)).map((x) => {
      const where = names.get(x.section_id) || 'Removed section', label = [...`${where} · ${line(x.message)}`];
      return {
        id: `web_link:${x.key}`, row: 'manuscript', level: 'note',
        text: `${where}: a web link in print text. Paperback readers can’t click it.`,
        links: [openIn(6, { section: x.section_id })],
        ok: { label: 'Mark as OK', sectionId: names.has(x.section_id) ? x.section_id : null, rule: x.rule, issueKey: x.key, text: label.length > LABEL_MAX ? `${label.slice(0, LABEL_MAX - 1).join('')}…` : label.join('') },
      };
    });
  }

  function notes(data) {
    const p = parts(data), files = filesOf(p).filter((f) => f.state !== 'current');
    return [
      ...metadataNote(p), ...files.filter((f) => f.required).map(fileNote), ...matchNotes(p),
      ...unsourcedNote(p), ...keywordNote(p), ...webLinkNotes(p), ...files.filter((f) => !f.required).map(fileNote),
    ];
  }

  // ── The banner ──
  function banner(list, time) {
    const errors = (list || []).filter((n) => n.level === 'error'), n = (list || []).length - errors.length;
    const at = time ? ` · ${time}` : '';
    if (errors.length) {
      const [first] = errors, [button] = first.links;
      return { level: 'error', title: first.title || 'Not ready to upload', text: first.text, button: { label: button.label, step: button.step }, count: `Not done yet: ${plural(errors.length, 'error', 'errors')}` };
    }
    if (!n) return { level: 'ok', title: 'Ready to upload', text: `Your 4 book files match 10 Metadata and KDP’s rules${at}`, button: null, count: '' };
    return {
      level: 'note', title: `Ready to upload, with ${plural(n, 'note', 'notes')}`,
      text: `Checked your files and 10 Metadata${at} · Notes show under their rows and never block.`, button: { label: 'Run again', step: null }, count: '',
    };
  }

  // ── Finish ──
  /** What complete_book() (0026) would refuse, in its order, but all of it: the server stops at the first. */
  function completeLeft(p) {
    if (p.book.status === 'completed') return [];   // the server asks nothing more either
    const chapters = sectionsOf(p), all = chapters.flatMap((c) => c.sections), out = [];
    const add = (code, list, says, step, key) => list.forEach((x) => out.push({ code, text: `${x.name} ${says}`, link: openIn(step, { [key]: (x.s || x.c).id }) }));
    if (!p.book.outline_approved_at) out.push({ code: 'outline_not_approved', text: 'The outline is not approved', link: openIn(5) });
    if (!all.length) out.push({ code: 'book_empty', text: 'The book has no sections yet', link: openIn(5) });
    add('section_not_final', all.filter((x) => x.s.status !== 'final'), 'is not Final', 6, 'section');
    add('section_no_text', all.filter((x) => /^[ \t\n\r\f\v]*$/.test(str(x.s.version && x.s.version.content))), 'has no text', 6, 'section');   // public.text_is_blank
    add('needs_review', all.filter((x) => x.s.needs_review), 'needs review', 6, 'section');
    add('needs_review', chapters.filter((x) => x.c.needs_review), 'needs review', 5, 'chapter');
    return out;
  }

  /** complete_book()'s own refusal { message, details } as a line: its words, and the step that fixes it. */
  function serverReason({ message, details }) {
    const in05 = ['outline_not_approved', 'book_empty'].includes(message) || /\b05\b/.test(str(details));   // marks on chapters
    return { code: str(message), text: line(details).replace(/\.$/, '') || 'The book is not ready yet', link: openIn(in05 ? 5 : 6) };
  }

  function finishRefusal(data, refused) {
    const left = completeLeft(parts(data));
    return [
      ...notes(data).filter((n) => n.level === 'error').map((n) => ({ code: n.id, text: n.short, link: openIn(n.links[0].step) })),
      ...(left.length || !refused ? left : [serverReason(refused)]),
    ];
  }

  // ── The zip ──
  function zipPlan(data) {
    const p = parts(data), names = fileNames(p), slug = root.kdpCover.names.slug(p.b.title);
    const list = filesOf(p), blocks = list.find((f) => f.required && f.state !== 'current');
    const files = list.map((f) => {
      const current = f.state === 'current', step = `0${f.step}`;
      return {
        id: f.id, label: f.label, state: f.state, text: fileText(f),
        link: current ? null : open(f.required ? `Open ${step} ${f.step === 8 ? 'Format' : 'Cover'}` : `Open ${step}`, f.step),
        optional: !f.required,
        inZip: f.required || current,
        name: current ? names[f.id] : null,
        // The copyright page prints the year, and no key holds it: a book exported in 2025 and zipped in 2026
        // must still say 2025. The computer's clock zone, as 08 prints it (yearOf in js/format-export.js).
        year: f.record && f.step === 8 ? new Date(f.record.created_at).getFullYear() : null,
      };
    });
    files.push({ id: 'sheet', label: 'Metadata sheet', state: 'current', text: 'Made from 10 when you download', link: null, optional: false, inZip: true, name: `${slug}-metadata.txt`, year: null });
    return {
      ready: !blocks, button: `Download ${files.filter((f) => f.inZip).length} files (.zip)`,
      wait: blocks ? `${exportLabel(blocks)} in 0${blocks.step}, then download.` : '',
      name: `${slug}-kdp-files.zip`, files,
    };
  }

  /**
   * Two reads of the same book: does every file of the first one's zip still stand? A file stands when its key, its
   * export record and its state are the same (the cover also its size). The sheet stands when its own words from 10 do.
   */
  function zipMoved(before, after) {
    const a = parts(before), b = parts(after), state = (p, id) => filesOf(p).find((f) => f.id === id).state;
    const id = (r) => (r ? r.id : null);
    const keys = {
      pdf: (p) => [p.format.key, id(p.format.last_pdf)], epub: (p) => [p.format.epub_key, id(p.format.last_epub)],
      cover: (p) => [p.cover.key, p.cover.fmt, id(p.last.print)], kindle: (p) => [p.cover.key, p.cover.fmt, id(p.last.kindle)],
    };
    const from10 = (data) => metadataSheet({ metadata: (data || {}).metadata });   // without the rows from 08 and 09
    const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    const moved = zipPlan(before).files.filter((f) => f.inZip).map((f) => f.id).filter((f) => (f === 'sheet' ? from10(before) !== from10(after)
      : !same([keys[f](a), state(a, f)], [keys[f](b), state(b, f)])));
    if (!moved.length) return null;
    const words = { pdf: 'the Print PDF', cover: 'the cover', epub: 'the EPUB', kindle: 'the Kindle cover', sheet: '10 Metadata' };
    const steps = { pdf: 8, epub: 8, cover: 9, kindle: 9, sheet: 10 }, label = { 8: 'Open 08 Format', 9: 'Open 09 Cover', 10: 'Open 10 Metadata' };
    const named = moved.filter((f) => f !== 'kindle' || !moved.includes('cover')), { ready, wait } = zipPlan(after);   // one design makes both covers
    return {
      text: `${cap(and(named.map((f) => words[f])))} changed during the download, so we stopped. ${ready ? 'Try again for files that match.' : wait}`,
      links: [...new Set(named.map((f) => steps[f]))].sort((x, y) => x - y).map((s) => open(label[s], s)),
    };
  }

  // ── The metadata sheet ──
  function metadataSheet(data) {
    const field = (r) => {
      if (r.id === 'description' && !r.empty) return `${r.label}:\n${r.value}\n`;
      const tail = r.empty || r.kind === 'copy' ? '' : ` (${r.kind === 'pick' ? PICK : UPLOAD})`;
      return `${r.label}: ${r.path || r.value}${tail}`;
    };
    return `${kitRows(data).map((c) => `${c.title}\n\n${c.rows.map(field).join('\n')}`).join('\n\n')}\n`;
  }

  /** The check on 11 in the rail and the sidebar. book: the row of kdp.getBook. */
  function check11(book) {
    const meta = book && one(book.book_metadata);
    return !!meta && book.status === 'completed' && !!meta.locked_at;
  }

  root.kdpPublishRules = Object.freeze({ kitRows, notes, banner, finishRefusal, zipPlan, metadataSheet, check11, zipMoved });
})(typeof window !== 'undefined' ? window : globalThis);

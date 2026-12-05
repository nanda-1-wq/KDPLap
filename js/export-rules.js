/* ═══════════════════════════════════════════════════
   KDP Lab — Export: what goes in the file (design 24b)
   /js/export-rules.js   (used by js/export-dialog.js and js/export-build.js;
                          needs js/sentences.js, js/word-budget.js and
                          js/text-checks.js for the number rule;
                          tested by tests/export-rules.test.js)

   Pure, no DOM. The data is the export_json() reply (migration 0025).

   The include rule is the same as export_badges() in 0025, so the Books
   badge is fresh right after an export (owner note, STOP 2): a section is
   in the file when its current saved version has text (text_is_blank: only
   spaces, tabs and line breaks are blank), it is Final when include is
   "final", and its chapter is a chapter, or an Introduction or Conclusion
   whose part is on. Partial versions and sections being written now are
   included the same way: their current saved version. Order: chapter
   position, then section position.

   kdpExportRules.defaults(data)          → { format, include, parts }
   kdpExportRules.available(data)         → { intro, conclusion, about } (rows to show)
   kdpExportRules.aboutInFile(data)       → E17: About is in the book_parts list (Word and Markdown, Q-4)
   kdpExportRules.model(data, opts)       → everything the dialog and the builder need
   kdpExportRules.versionIds(model)       → the exported version ids, in order
   kdpExportRules.strip(md)               → the text without "[Verify: no source]" marks
                                            and source labels ("[S3]", E12 fix batch 2)
   kdpExportRules.copyright(pen, year)    → the copyright page text (owner, 2026-10-25)
   kdpExportRules.fileName(title, format) → "chair-yoga-for-seniors-over-60.docx"

   E17 book parts. data.book_parts is book_parts_files() (0035): the parts in
   the file, with their Final text. The server already applies the "in the
   file" rule (part_file_list); bookParts() applies it again and fixes the order.
   kdpExportRules.BOOK_PARTS              → the 9 kinds in book order (E19: references)
   kdpExportRules.bookParts(list)         → [{ kind, front, title, content, entries }]
   kdpExportRules.REVIEW                  → the fixed review request text (design 81)
   model.bookParts is null when data.book_parts is missing (before 0035): the
   builders then print no About and no Also by (E18.4).
═══════════════════════════════════════════════════ */

(function (root) {
  const FLAG = '[Verify: no source]';
  // A Generate run counts as "being written" while its heartbeat is fresh (the 0020 rule, js/book-write.js RUN_FRESH).
  const RUN_FRESH = { heartbeatMs: 20000, startedMs: 160000 };
  const AI_EDITS = ['edit_format', 'improve', 'expand', 'shorten', 'humanize', 'custom'];

  const str = (v) => (typeof v === 'string' ? v : '');
  // public.text_is_blank (0019): null, '' or only spaces, tabs and line breaks.
  const isBlank = (t) => /^[ \t\n\r\f\v]*$/.test(str(t));
  const words = (md) => (root.kdpWords && root.kdpWords.count ? root.kdpWords.count(md) : (str(md).match(/\S+/g) || []).length);

  const hasKind = (data, kind) => (data.chapters || []).some((c) => c.kind === kind);

  function available(data) {
    return {
      intro: hasKind(data, 'intro'),
      conclusion: hasKind(data, 'conclusion'),
      about: !isBlank(data.book && data.book.bio)
    };
  }

  function defaults(data) {
    const a = available(data);
    return {
      format: 'docx',
      include: 'all',
      parts: { title: true, copyright: true, contents: true, intro: a.intro, conclusion: a.conclusion, about: aboutInFile(data) }
    };
  }

  /**
   * E17 (Q-4): About the author is in a Word or Markdown file exactly when the server's book_parts list
   * (0035 book_parts_files: on and Final, with text) has it. No toggle. Before 0035 (no list): off.
   * The DOCX row sends it as parts.about, so the 0035 guard keeps About in the snapshot.
   */
  const aboutInFile = (data) => Array.isArray(data && data.book_parts) && data.book_parts.some((p) => p && p.kind === 'about_author');

  /** The chapter numbers: kind "chapter" only, in outline order (as Write's labels). */
  function numbers(chapters) {
    const out = new Map();
    let n = 0;
    for (const c of chapters) if (c.kind === 'chapter') out.set(c.id, ++n);
    return out;
  }

  /** "2.1 Shoulder rolls", "Introduction", "Conclusion" (js/book-write.js sectionLabel). */
  function labelOf(c, s, idx, num) {
    if (c.kind === 'intro') return 'Introduction';
    if (c.kind === 'conclusion') return 'Conclusion';
    return `${num.get(c.id)}.${idx + 1} ${str(s.title).trim() || 'Untitled section'}`;
  }

  const partOn = (c, parts) => c.kind === 'chapter' || (c.kind === 'intro' && !!parts.intro) || (c.kind === 'conclusion' && !!parts.conclusion);

  /** The rule shared with export_badges: is this section in the file? */
  function inFile(c, s, opts) {
    const v = s.version;
    return !!v && !isBlank(v.content) && (opts.include === 'all' || s.status === 'final') && partOn(c, opts.parts || {});
  }

  function fresh(run, now) {
    if (!run) return false;
    const t = Date.parse(now);
    return t - Date.parse(run.heartbeat_at) < RUN_FRESH.heartbeatMs && t - Date.parse(run.started_at) < RUN_FRESH.startedMs;
  }

  /** Count "[Verify: no source]" anywhere (old v15 marks too: mid-word, after "1."). */
  const markCount = (md) => str(md).split(FLAG).length - 1;

  /** Claim numbers with no source and no mark: the "number" row of the Checks tab. */
  function numberCount(md, known) {
    const T = root.kdpTextChecks;
    if (!T) return 0;
    const row = T.check(md, { known }).rows.find((r) => r.code === 'number');
    return row ? row.ranges.length : 0;
  }

  /** Remove every mark and source label ("[S3]", fix batch 2, item 9), then tidy the spaces they leave. The sentences stay. */
  function strip(md) {
    const T = root.kdpTextChecks;
    return (T && T.stripLabels ? T.stripLabels(str(md)) : str(md))
      .split('\n')
      .map((line) => line.replace(/[ \t]*\[Verify: no source\]/g, '').replace(/([^ \t])[ \t]{2,}/g, '$1 ').replace(/[ \t]+$/, ''))
      .join('\n');
  }

  function model(data, opts) {
    const chapters = data.chapters || [];
    const parts = { ...defaults(data).parts, ...(opts.parts || {}) };
    const o = { include: opts.include === 'final' ? 'final' : 'all', parts };
    const num = numbers(chapters);
    const known = root.kdpTextChecks ? root.kdpTextChecks.knownOf(data.known && data.known.brief, data.known && data.known.research, chapters) : '';

    const out = {
      book: data.book || {}, include: o.include, parts, format: opts.format === 'md' ? 'md' : 'docx',
      chapters: [], sections: [],
      status: { final: 0, reviewed: 0, draft: 0 },       // of the sections with text (any status), parts on
      withText: 0,
      notFinal: [],     // with text but not Final: left out under "Final only"
      noText: [],       // no saved text: always left out
      droppedChapters: [],
      needsReview: [], unsaved: [], partial: [], running: [], cut: [],
      repeats: [],      // sentences in more than one section in the file: [{ text, items }], most places first (fix batch 2, item 11 A)
      marks: { total: 0, numbers: 0, sections: [] },
      ai: { draft: 0, edits: 0, own: 0, words: { draft: 0, edits: 0, own: 0 } },
      words: 0,
      bookParts: Array.isArray(data.book_parts) ? bookParts(data.book_parts) : null   // E17: never counted in words
    };

    for (const c of chapters) {
      if (!partOn(c, parts)) continue;
      const kept = [];
      (c.sections || []).forEach((s, i) => {
        const label = labelOf(c, s, i, num);
        const item = { id: s.id, label, title: str(s.title).trim(), status: s.status };
        const v = s.version;
        const text = !!v && !isBlank(v.content);
        if (!text) { out.noText.push(item); return; }
        out.withText++;
        if (s.status === 'final') out.status.final++;
        else if (s.status === 'reviewed') out.status.reviewed++;
        else out.status.draft++;
        if (!inFile(c, s, o)) { out.notFinal.push(item); return; }
        const sec = { ...item, version: v, content: v.content, words: words(v.content), ai: s.ai || 'none' };
        kept.push(sec);
        out.sections.push(sec);
        out.words += sec.words;
        // Notes (never blocking).
        if (s.needs_review) out.needsReview.push(item);
        if (s.unsaved) out.unsaved.push({ ...item, versionNo: v.version_no });
        if (v.partial) out.partial.push(item);
        // E12 M9: text that ends mid-sentence (a warning, never blocking; the Checks tab's rule).
        if (root.kdpTextChecks && root.kdpTextChecks.ending(v.content)) out.cut.push(item);
        if (fresh(s.run, data.now)) out.running.push({ ...item, versionNo: v.version_no });
        // Marks.
        const m = markCount(v.content), nb = numberCount(v.content, known);
        if (m || nb) out.marks.sections.push({ ...item, marks: m, numbers: nb });
        out.marks.total += m;
        out.marks.numbers += nb;
        // AI note: by section and by words.
        const kind = sec.ai === 'draft' ? 'draft' : sec.ai === 'edits' ? 'edits' : 'own';
        out.ai[kind]++;
        out.ai.words[kind] += sec.words;
      });
      if (kept.length) {
        out.chapters.push({
          id: c.id, kind: c.kind, number: c.kind === 'chapter' ? num.get(c.id) : null,
          title: str(c.title).trim(), needsReview: !!c.needs_review, sections: kept
        });
        if (c.needs_review && !out.needsReview.some((x) => x.chapter === c.id)) out.needsReview.push({ chapter: c.id, label: c.kind === 'chapter' ? `chapter ${num.get(c.id)}` : (c.kind === 'intro' ? 'the Introduction' : 'the Conclusion') });
      } else if ((c.sections || []).length) {
        out.droppedChapters.push({ id: c.id, label: c.kind === 'chapter' ? `Chapter ${num.get(c.id)}` : (c.kind === 'intro' ? 'The Introduction' : 'The Conclusion') });
      }
    }
    // Chapter numbers in the file run 1, 2, 3 over the chapters that are in it.
    let n = 0;
    for (const c of out.chapters) if (c.kind === 'chapter') c.fileNumber = ++n;
    // E12 fix batch 2, item 11 A: the same sentence (8 or more words) in more than one section in the file.
    // A warning, never blocking: the Checks tab's rule (kdpTextChecks.sentenceKeys).
    if (root.kdpTextChecks && root.kdpTextChecks.sentenceKeys) {
      const where = new Map();
      for (const sec of out.sections) {
        for (const k of root.kdpTextChecks.sentenceKeys(sec.content)) {
          const w = where.get(k.key) || { text: k.text, items: [] };
          if (!w.items.includes(sec)) w.items.push(sec);
          where.set(k.key, w);
        }
      }
      out.repeats = [...where.values()].filter((w) => w.items.length > 1).sort((a, b) => b.items.length - a.items.length);
    }
    out.openMarks = out.marks.total + out.marks.numbers;
    out.empty = out.sections.length === 0;
    return out;
  }

  const versionIds = (m) => m.sections.map((s) => s.version.id);

  function copyright(penName, year) {
    const who = str(penName).trim();
    return `Copyright © ${year}${who ? ` ${who}` : ''}. All rights reserved. No part of this book may be reproduced without written permission from the author, except for short quotes in reviews. The information in this book is for general education only. It is not medical, legal or financial advice. Talk to a qualified professional before you act on it.`;
  }

  /* ── E17 book parts ───────────────────────── */

  const BOOK_PARTS = ['dedication', 'epigraph', 'foreword', 'preface', 'acknowledgments', 'references', 'about_author', 'review_request', 'also_by'];
  const FRONT_PARTS = ['dedication', 'epigraph', 'foreword', 'preface'];
  // The printed heading. Dedication and epigraph have none. Q-5: only these are in the contents (E19: References too).
  const PART_TITLES = { foreword: 'Foreword', preface: 'Preface', acknowledgments: 'Acknowledgments', references: 'References', about_author: 'About the author' };
  // Design 81 (owner approved): only the title and the pen name fill in. Amazon's review rules: no rewards, no "good review only".
  const REVIEW = {
    title: 'A short request',
    thanks: 'Thank you for reading',
    body: 'If this book helped you, please think about leaving an honest review on Amazon. A few words about what worked for you, or what did not, help other readers decide if this book is right for them.'
  };
  const ALSO_BY_MAX = 20;

  /** The parts in the file, in book order. Q-10: Also by keeps titles only. */
  function bookParts(list) {
    const byKind = new Map();
    for (const p of Array.isArray(list) ? list : []) {
      if (p && BOOK_PARTS.includes(p.kind) && !byKind.has(p.kind)) byKind.set(p.kind, p);
    }
    const out = [];
    for (const kind of BOOK_PARTS) {
      const p = byKind.get(kind);
      if (!p) continue;
      const item = { kind, front: FRONT_PARTS.includes(kind), title: PART_TITLES[kind] || null, content: '', entries: [] };
      if (kind === 'also_by') {
        item.entries = (Array.isArray(p.entries) ? p.entries : [])
          .map((e) => ({ title: str(e && e.title).trim() })).filter((e) => e.title).slice(0, ALSO_BY_MAX);
        if (!item.entries.length) continue;
      } else if (kind === 'references') {
        // E19 (F1): reference_list (0040) already cleaned, deduped and sorted the citations: taken as sent,
        // only what is not a string (or is empty) is dropped. No entries: no page (never an empty heading).
        item.entries = (Array.isArray(p.entries) ? p.entries : []).filter((e) => typeof e === 'string' && e !== '');
        if (!item.entries.length) continue;
      } else if (kind !== 'review_request') {
        if (isBlank(p.content)) continue;
        item.content = str(p.content);
      }
      out.push(item);
    }
    return out;
  }

  function fileName(title, format) {
    const slug = str(title).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
    return `${slug || 'book'}.${format === 'md' ? 'md' : 'docx'}`;
  }

  root.kdpExportRules = { RUN_FRESH, AI_EDITS, isBlank, available, defaults, model, versionIds, strip, copyright, fileName, markCount,
    BOOK_PARTS, PART_TITLES, REVIEW, bookParts, aboutInFile };
})(globalThis);

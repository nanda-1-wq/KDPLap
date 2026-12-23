/* ═══════════════════════════════════════════════════
   KDP Lab — Words and pages (shared)
   /js/word-budget.js   (used by js/book-brief.js and js/book-outline.js;
                         tested by tests/outline-checks.test.js)

   One place for the page estimate and the Brief length ranges, so step 01
   and step 05 always show the same numbers (owner, E9).

   kdpWords.WORDS_PER_PAGE   about 250 words a page at 6 × 9 in
   kdpWords.RANGES           Brief length_range key → [low, high or null]
   kdpWords.pages(words, trim)   page estimate, nearest 5, at least 10 ("6x9" etc.)
   kdpWords.perPage(trim)    words a page at the trim (the estimate's rate)
   kdpWords.LARGE_FACTOR     E13.2b: words a page against 6 × 9 on the large
     trims, measured by the real engine (STOP 1, mean of the 4 styles; the
     8.5 × 11 page has wider margins and type × 1.1, so page area overstates it)
   kdpWords.target(brief)    the Brief's word target, or null:
     { kind: 'range' | 'custom', min, max (null for 30K+), label }
     A custom target counts as met within 10% either side.
   kdpWords.within(words, target) → true | false (null target: false)
   kdpWords.short(n)         8000 → "8K", 12500 → "12.5K"
   kdpWords.label(n)         1 → "1 word", 1200 → "1,200 words" (E18.1: one
     place for the singular; "N / T words" counters keep the plural)
   kdpWords.count(md)        words in a section's Markdown text (E10.1). Same
     rule as md_word_count in migration 0018, which sets the saved count:
     markers at the start of a line (# to ######, -, +, 1. or 1)) and every *
     are not words; the rest is split on ASCII whitespace. A figure line is
     no words either (0045, js/shared/figures.js).
   kdpWords.bookProgress(book) → { text, pct } for a Books card (E12 fix
     batch 3, item 1; design 01b). book is a kdp.listBooks() row. Words =
     the sum of each section's current version word_count (saved words; a
     draft is not counted, owner Q8). Target, in order: the sum of the
     section word targets (as 06 Write), else the Brief's (target): a range
     fills the bar against its low end (owner Q2). A completed book: its
     words and a full bar. pct is 0 to 1.
═══════════════════════════════════════════════════ */

(function (root) {
  // About 250 words a page at 6 × 9 in, scaled by page area (owner, E9).
  const WORDS_PER_PAGE = 250;
  const BASE_AREA = 6 * 9;

  // Same keys as migration 0001 (book_briefs.length_range) and the server
  // (supabase/functions/generate/lib/limits.ts LENGTH_RANGES).
  const RANGES = { '5-8k': [5000, 8000], '8-12k': [8000, 12000], '12-20k': [12000, 20000], '20-30k': [20000, 30000], '30k+': [30000, null] };

  // E13.2b (owner, STOP 1): measured, not page area (area says 1.48 and 1.73).
  // tests/browser/format/t-engine-real.mjs checks them within 5%.
  const LARGE_FACTOR = { '8x10': 1.03, '8.5x11': 1.13 };

  /** Words a page at a trim: the large trims by LARGE_FACTOR, every other trim by page area. */
  function perPage(trim) {
    const t = String(trim || '6x9');
    if (Object.prototype.hasOwnProperty.call(LARGE_FACTOR, t)) return WORDS_PER_PAGE * LARGE_FACTOR[t];
    const [w, h] = t.split('x').map(Number);
    return WORDS_PER_PAGE * ((w * h) || BASE_AREA) / BASE_AREA;
  }

  /** Pages at a trim size: at least 10, rounded to the nearest 5 (owner, E9). */
  function pages(words, trim) {
    return Math.max(10, Math.round(words / perPage(trim) / 5) * 5);
  }

  function short(n) {
    if (n < 1000) return String(n);
    const k = Math.round(n / 100) / 10;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }

  /** "1 word" or "N words", en-US grouping (E18.1 item 7). */
  function label(n) {
    const v = Number(n || 0);
    return `${v.toLocaleString('en-US')} ${v === 1 ? 'word' : 'words'}`;
  }

  /** The Brief's word target (a range OR a custom number, 0014), or null. */
  function target(brief) {
    const b = brief || {};
    const r = b.length_range && Object.prototype.hasOwnProperty.call(RANGES, b.length_range) ? RANGES[b.length_range] : null;
    if (r) return { kind: 'range', min: r[0], max: r[1], label: r[1] ? `${short(r[0])} to ${short(r[1])}` : `${short(r[0])}+` };
    const t = Number(b.target_words);
    if (Number.isInteger(t) && t > 0) return { kind: 'custom', min: Math.round(t * 0.9), max: Math.round(t * 1.1), aim: t, label: t.toLocaleString('en-US') };
    return null;
  }

  const within = (words, t) => !!t && words >= t.min && (t.max === null || words <= t.max);

  // ASCII whitespace only, like Postgres [ \t\n\r\f\v] (0018 md_word_count).
  const MARKER = /^[ \t]*(#{1,6}|[-+]|[0-9]{1,9}[.)])[ \t]+/gm;
  // The source flag is not words (0020 md_word_count, owner E10.2 answer 7).
  const FLAG = /\[Verify: no source\]/g;
  function count(md) {
    // A figure line is not words (0045 md_word_count, v4). js/shared/figures.js holds the line rule.
    const s = String(md || '');
    const t = (root.kdpFigures ? root.kdpFigures.mask(s) : s).replace(FLAG, ' ').replace(MARKER, '').replace(/\*/g, '');
    return t.split(/[ \t\n\r\f\v]+/).filter(Boolean).length;
  }

  /** The Books card text and bar (design 01b, table 4). */
  function bookProgress(book) {
    const b = book || {};
    const one = (rel) => (Array.isArray(rel) ? rel[0] : rel) || null;
    const num = (n) => n.toLocaleString('en-US');
    const sections = (b.chapters || []).flatMap((c) => c.sections || []);
    const words = sections.reduce((a, s) => a + ((one(s.current) || {}).word_count || 0), 0);
    if (b.status === 'completed') return { text: label(words), pct: 1 };
    const fill = (aim) => Math.min(1, words / aim);
    const planned = sections.reduce((a, s) => a + (s.word_target || 0), 0);
    if (planned > 0) return { text: `${num(words)} of ${num(planned)} words`, pct: fill(planned) };
    const t = target(one(b.book_briefs));
    if (t && t.kind === 'custom') {
      return words ? { text: `${num(words)} of ${num(t.aim)} words`, pct: fill(t.aim) } : { text: `Target ${num(t.aim)} words`, pct: 0 };
    }
    if (t) {
      const span = t.max ? `${num(t.min)} to ${num(t.max)}` : `${num(t.min)}+`;
      return words ? { text: `${num(words)} of ${span} words`, pct: fill(t.min) } : { text: `Target ${span} words`, pct: 0 };
    }
    return words ? { text: `${label(words)} · no target yet`, pct: 0 } : { text: 'No word target yet', pct: 0 };
  }

  root.kdpWords = { WORDS_PER_PAGE, LARGE_FACTOR, RANGES, pages, perPage, target, within, short, label, count, bookProgress };
})(globalThis);

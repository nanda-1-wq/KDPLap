/* ═══════════════════════════════════════════════════
   NicheInk · figures in a section's text (v4 Create image, Part 2)
   /js/shared/figures.js   (pure, no DOM; tested by tests/figures.test.js)

   A figure is one line of the section's Markdown, with no space in it:
     {{figure:<origin>.<base64url of JSON>}}
   origin: a = AI suggested the words, m = made by hand. It stays after edits.

   THE LINE RULE is the one of migration 0045, and PATTERN is its text, letter for
   letter. A line ends at \n only, never at \r, U+2028 or U+2029, because Postgres
   reads it so. A token inside a sentence, a list item or a heading is no figure:
   it is a word. SQL reads the line and the letter, never the JSON, so a figure
   line we cannot read is still a figure line: it counts and it has a number.

   THE JSON has exactly these keys: { v: 1, kind: "drawing", type, items, caption, alt }.
   Another version, kind, type or key: we cannot read it (decode gives null). The
   token then stays as it is, byte for byte.

   type         items                                                    how many
   steps        ["label", …]                                             2 to 8
   cycle        ["label", …]                                             2 to 6
   comparison   [["head", …], ["cell", …], …]  rows, all of one length   2 to 4 columns, 2 to 6 rows (the first is the header)
   timeline     [{ when, label }, …]                                     2 to 10
   tree         [{ label, children: ["label", …] }, …]  2 levels         2 to 12 boxes, both levels together
   matrix       ["top left", "top right", "bottom left", "bottom right"] 4
   pyramid      ["top", …, "bottom"]                                     2 to 5
   venn         ["circle", …]                                            2 or 3
   bars         { unit, bars: [{ label, value }, …] }  one unit for all  2 to 8 bars; value 0 to 1,000,000,000, at most 2 decimals
   numbers      [{ value: "80%", label }, …]  value as the author typed  1 to 4
   icons        [{ icon, label }, …]  icon: a name of 09's set, or ""    2 to 6

   Texts, in characters (code points, so an emoji of one code point is 1):
     a label   over 40 07 and the card say it is long (labelWarn(type)); a cell of a comparison: over 75.
               80 is the most (LABEL.max)
     when 24 · value of numbers 12 · unit 12 · icon name 40 · caption 200 · alt 500
   Every text may be empty here: "Start empty" makes empty boxes, and 07 lists them.
   The whole token is at most 8,000 characters, and a section takes 5 figures.
   clean() is run on every text, on the way in and out: line breaks and tabs become a
   space; control characters, lone surrogates and noncharacters go; spaces are tidied.
   Combining marks, emoji joiners and Arabic direction marks stay.

   kdpFigures.PATTERN, LIMITS, LABEL, CAPS, TYPES, NAMES   the text and the numbers above
   kdpFigures.labelWarn(type)   → the longest label that is not long yet: 40, and 75 in a comparison (v4 Part 7)
   kdpFigures.find(md)          → [{ start, end, lineStart, lineEnd, origin, token }]; start and end are the token's
   kdpFigures.count(md, origin) → md_figure_count of 0045
   kdpFigures.isToken(s)        → s is one whole token and nothing else
   kdpFigures.decode(token)     → { v, kind, type, items, caption, alt }, or null: we cannot read it
   kdpFigures.check(figure)     → { figure, error }: the clean copy, or why not ("shape", "version", "kind",
                                  "type", "count", "long", "number", "size")
   kdpFigures.encode(figure, origin) → the token, or null when check() says no
   kdpFigures.mask(md)          → the same length, each figure line as spaces. For browser code that needs offsets ONLY
   kdpFigures.drop(md)          → the text without its figure lines. EVERY AI prompt uses this one, never mask
   kdpFigures.scrub(md)         → the text with no figure code at all, also inside a sentence, a list, a quote or a
                                  title, whole or cut off. For the files: what prints no figure prints no code (Part 8a)
   kdpFigures.captionLine(label, figure, between) → "Figure 2.3 · caption", or "Figure 2.3" with no caption: the line under
                                  a figure in every file (Part 8b; the Markdown file writes ": " between the two)
   kdpFigures.altLine(label, figure) → its alt text; with none, the caption's line, so a picture always has one
   kdpFigures.entries(figure)   → how many entries it has, to compare with LIMITS
   kdpFigures.fits(type, n)     → n labels can be shown as this type (the type row of design 100b). A comparison
                                  takes one row for each label, under its header
   kdpFigures.valueText(value, unit) → "12 min", "80%", "$5"
   kdpFigures.words(token)      → its caption and labels as lines of text (Compare), or UNREADABLE
   kdpFigures.UNREADABLE        → "This figure can't be shown"

   NUMBERS. Chapter 3 has "Figure 3.1", "Figure 3.2"; the Introduction and the Conclusion
   have "Figure 1", "Figure 2", counted across both (owner Q3). EVERY figure line gets a
   number, also one we cannot read: the files leave that one out and keep the gap. So
   md_figure_count, 06 and the files always say the same number.
   kdpFigures.label(chapter, n) → "Figure 3.2"; chapter null: "Figure 2"
   kdpFigures.numbering(chapters) → [[first, …], …]: for each section, the number of its first figure.
       chapters: [{ kind, sections: [{ figures: 2 } or { content: "…" }] }]
   kdpFigures.numbered(md, chapter, first) → find(md), each with n, label and figure (null: cannot be read)
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  // The one pattern, as md_figure_count has it in 0045_figures.sql (tests/figures.test.js compares the two).
  const PATTERN = String.raw`^[ \t]*\{\{figure:([a-z])\.[A-Za-z0-9_-]+\}\}[ \t]*$`;
  const INNER = PATTERN.slice(1, -1);
  // ^ and $ of Postgres are at \n only. JavaScript's "m" also stops at \r, U+2028 and U+2029, so it is not used.
  const LINE = new RegExp(`(?<![^\\n])${INNER}(?![^\\n])`, 'g');
  const WHOLE = new RegExp(PATTERN);   // no "m": the edges of the text
  const OPEN = '{{figure:';

  const deep = (o) => { Object.values(o).forEach((v) => { if (v && typeof v === 'object') deep(v); }); return Object.freeze(o); };
  const LIMITS = deep({
    steps: { min: 2, max: 8 }, cycle: { min: 2, max: 6 },
    comparison: { min: 1, max: 5, cols: { min: 2, max: 4 } },   // rows under the header
    timeline: { min: 2, max: 10 }, tree: { min: 2, max: 12 }, matrix: { min: 4, max: 4 },
    pyramid: { min: 2, max: 5 }, venn: { min: 2, max: 3 },
    bars: { min: 2, max: 8 }, numbers: { min: 1, max: 4 }, icons: { min: 2, max: 6 }
  });
  const LABEL = deep({ warn: 40, max: 80 });
  // A table cell holds a short sentence (owner, after the second test). Not in LABEL: generate has the same LABEL, and never warns.
  const CELL_WARN = 75;
  const labelWarn = (type) => (type === 'comparison' ? CELL_WARN : LABEL.warn);
  const CAPS = deep({ token: 8000, perSection: 5, when: 24, value: 12, unit: 12, icon: 40, caption: 200, alt: 500, number: 1e9 });
  const TYPES = deep({ diagram: ['steps', 'cycle', 'comparison', 'timeline', 'tree', 'matrix', 'pyramid', 'venn'], infographic: ['bars', 'numbers', 'icons'] });
  const NAMES = deep({ steps: 'Steps', cycle: 'Cycle', comparison: 'Comparison', timeline: 'Timeline', tree: 'Tree', matrix: 'Matrix 2×2',
    pyramid: 'Pyramid', venn: 'Venn', bars: 'Bar chart', numbers: 'Key numbers', icons: 'Icon list' });
  const UNREADABLE = 'This figure can\'t be shown';

  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const text = (md) => (typeof md === 'string' ? md : '');

  /* ── The line ── */

  function find(md) {
    const t = text(md);
    if (!t.includes(OPEN)) return [];
    return [...t.matchAll(LINE)].map((m) => {
      const token = m[0].trim();
      const start = m.index + m[0].indexOf(OPEN);
      return { start, end: start + token.length, lineStart: m.index, lineEnd: m.index + m[0].length, origin: m[1], token };
    });
  }

  const count = (md, origin) => find(md).filter((f) => origin === undefined || origin === null || f.origin === origin).length;
  const isToken = (s) => typeof s === 'string' && s === s.trim() && WHOLE.test(s);

  function mask(md) {
    const t = text(md);
    return t.includes(OPEN) ? t.replace(LINE, (m) => ' '.repeat(m.length)) : t;
  }

  /** The figure lines go, each with one blank line. Text right above and right below it stays two paragraphs. */
  function drop(md) {
    const t = text(md);
    const found = find(t);
    if (!found.length) return t;
    const at = new Set(found.map((f) => f.lineStart));
    const blank = (l) => l === undefined || /^[ \t\r]*$/.test(l);
    const out = [];
    const lines = t.split('\n');
    let from = 0, skip = false;
    lines.forEach((line, i) => {
      const fig = at.has(from);
      from += line.length + 1;
      if (!fig) {
        if (skip && blank(line)) { skip = false; return; }
        skip = false;
        out.push(line);
        return;
      }
      const before = blank(out[out.length - 1]), after = blank(lines[i + 1]);
      if (!before && !after) out.push('');            // "A, figure, B" → two paragraphs
      else if (before && i + 1 >= lines.length) { if (out.length) out.pop(); }
      else if (before && after) skip = true;          // the blank line after it goes too
    });
    return out.join('\n');
  }

  // The code of a figure anywhere, whole or cut off. It has no space in it, so the words around it are safe.
  const LOOSE = /\{\{figure:[^\s{}]+\}{0,2}/g;
  const inQuote = (l) => /^[ \t]*>/.test(l);
  /** What is left of a line is only marks: "- ", "1. ", "## ", "> ", "**". */
  const bare = (l) => /^(?:\d+[.)])?$/.test(l.replace(/[\s>#*+\-\\]+/g, ''));

  /** The text with no figure code in it. For a place that prints no figure: a title, a list, a quote, a book part. */
  function scrub(md) {
    // Again until nothing is cut: two halves around a code that went can be a code themselves. A loop, never a call
    // inside a call: thousands of codes inside each other would be too many calls.
    for (let t = text(md); ;) {
      const left = cutCodes(t);
      if (left === t) return t;
      t = left;
    }
  }

  /** One pass of scrub: every code that is whole or cut off now. The text itself when it has none. */
  function cutCodes(t) {
    if (!t.includes(OPEN)) return t;
    const lines = [];   // [line, cut]
    for (const line of t.split('\n')) {
      const parts = line.split(LOOSE);
      if (parts.length === 1) { lines.push([line, false]); continue; }
      const left = parts.map((p, i) => (i < parts.length - 1 ? p.trimEnd() : p)).join('');
      if (!bare(left)) lines.push([left, true]);
      else if (inQuote(left)) lines.push(['>', true]);
      else if (!left.trim()) lines.push(['', true]);   // else: an empty heading or list item, gone
    }
    const out = [];
    for (let i = 0; i < lines.length;) {
      let j = i;
      while (j < lines.length && inQuote(lines[j][0])) j++;
      if (j === i) { out.push(lines[i++][0]); continue; }
      const run = lines.slice(i, j);
      if (!run.some((l) => l[1]) || run.some((l) => /[^ \t>]/.test(l[0]))) out.push(...run.map((l) => l[0]));   // else: an empty quote, gone
      i = j;
    }
    return out.join('\n');
  }

  /** The caption and the alt text as the files print them. A code typed into them goes, as in every other text (Part 8b). */
  const said = (s) => scrub(s).trim();
  const captionLine = (label, figure, between = ' \u00B7 ') => [label, said(figure.caption)].filter(Boolean).join(between);
  const altLine = (label, figure) => said(figure.alt) || captionLine(label, figure);

  /* ── The JSON ── */

  function clean(s) {
    return s.replace(/[\t\n\v\f\r\u0085\u2028\u2029]+/g, ' ')
      .replace(/[\u0000-\u001F\u007F-\u009F\uFEFF\uFFFE\uFFFF]/g, '')
      .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
      .replace(/ {2,}/g, ' ').trim();
  }

  const no = (code) => { throw { figure: code }; };
  const size = (s) => [...s].length;
  function str(v, max) {
    if (typeof v !== 'string') no('shape');
    const s = clean(v);
    if (size(s) > max) no('long');
    return s;
  }
  const label = (v) => str(v, LABEL.max);
  /** o has exactly these keys. "__proto__" from JSON.parse is a key like any other, so it is refused too. */
  function only(o, keys) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) no('shape');
    if (Object.keys(o).length !== keys.length || !keys.every((k) => has(o, k))) no('shape');
    return o;
  }
  function list(v, lim, each) {
    if (!Array.isArray(v)) no('shape');
    if (v.length < lim.min || v.length > lim.max) no('count');
    return Array.from(v, each);
  }
  const labels = (type) => (v) => list(v, LIMITS[type], label);

  const READ = {
    steps: labels('steps'), cycle: labels('cycle'), matrix: labels('matrix'), pyramid: labels('pyramid'), venn: labels('venn'),
    comparison(v) {
      const L = LIMITS.comparison;
      const rows = list(v, { min: L.min + 1, max: L.max + 1 }, (row) => list(row, L.cols, label));
      if (rows.some((r) => r.length !== rows[0].length)) no('shape');
      return rows;
    },
    timeline: (v) => list(v, LIMITS.timeline, (x) => { only(x, ['when', 'label']); return { when: str(x.when, CAPS.when), label: label(x.label) }; }),
    tree(v) {
      const L = LIMITS.tree;
      const tops = list(v, { min: 1, max: L.max }, (x) => { only(x, ['label', 'children']); return { label: label(x.label), children: list(x.children, { min: 0, max: L.max }, label) }; });
      const n = boxes(tops);
      if (n < L.min || n > L.max) no('count');
      return tops;
    },
    bars(v) {
      only(v, ['unit', 'bars']);
      return { unit: str(v.unit, CAPS.unit), bars: list(v.bars, LIMITS.bars, (x) => { only(x, ['label', 'value']); return { label: label(x.label), value: number(x.value) }; }) };
    },
    numbers: (v) => list(v, LIMITS.numbers, (x) => { only(x, ['value', 'label']); return { value: str(x.value, CAPS.value), label: label(x.label) }; }),
    icons: (v) => list(v, LIMITS.icons, (x) => {
      only(x, ['icon', 'label']);
      if (typeof x.icon !== 'string' || x.icon.length > CAPS.icon || !/^[a-z0-9-]*$/.test(x.icon)) no('shape');
      return { icon: x.icon, label: label(x.label) };
    })
  };
  const boxes = (tops) => tops.reduce((n, t) => n + 1 + t.children.length, 0);
  /** 0 to a billion with at most 2 decimals, so it always prints as plain digits. */
  function number(v) {
    if (typeof v !== 'number') no('shape');
    if (!(v >= 0 && v <= CAPS.number) || Number(v.toFixed(2)) !== v) no('number');
    return v + 0;   // -0 → 0
  }

  /** A clean copy with our own objects only. Throws { figure: code }. */
  function read(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) no('shape');
    if (o.v !== 1) no('version');
    if (o.kind !== 'drawing') no('kind');
    only(o, ['v', 'kind', 'type', 'items', 'caption', 'alt']);
    if (typeof o.type !== 'string' || !has(READ, o.type)) no('type');
    return { v: 1, kind: 'drawing', type: o.type, items: READ[o.type](o.items), caption: str(o.caption, CAPS.caption), alt: str(o.alt, CAPS.alt) };
  }

  function toBase64url(s) {
    let bin = '';
    for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  /** Strict: one text has one base64url form, and the bytes are good UTF-8. Throws. */
  function fromBase64url(data) {
    const s = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
      .decode(Uint8Array.from(atob(data.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
    if (toBase64url(s) !== data) no('shape');
    return s;
  }
  const tokenOf = (figure, origin) => `${OPEN}${origin}.${toBase64url(JSON.stringify(figure))}}}`;

  function check(figure) {
    try {
      const f = read(figure);
      return tokenOf(f, 'a').length > CAPS.token ? { figure: null, error: 'size' } : { figure: f, error: null };
    } catch (e) { return { figure: null, error: (e && typeof e.figure === 'string' && e.figure) || 'shape' }; }
  }

  function decode(token) {
    if (!isToken(token) || token.length > CAPS.token) return null;
    try { return read(JSON.parse(fromBase64url(token.slice(OPEN.length + 2, -2)))); } catch (e) { return null; }
  }

  function encode(figure, origin) {
    if (origin !== 'a' && origin !== 'm') return null;
    const f = check(figure).figure;
    return f && tokenOf(f, origin);
  }

  /* ── Entries and words ── */

  const ENTRIES = { comparison: (v) => v.length - 1, tree: boxes, bars: (v) => v.bars.length };
  const entries = (f) => (has(ENTRIES, f.type) ? ENTRIES[f.type](f.items) : f.items.length);
  const fits = (type, n) => has(LIMITS, type) && n >= LIMITS[type].min && n <= LIMITS[type].max;

  function valueText(value, unit) {
    const n = value.toLocaleString('en-US', { maximumFractionDigits: 2 });
    if (!unit) return n;
    return /^[$£€¥]$/.test(unit) ? `${unit}${n}` : unit === '%' ? `${n}%` : `${n} ${unit}`;
  }

  const LINES = {
    comparison: (v) => v.map((r) => r.filter(Boolean).join(' | ')),
    timeline: (v) => v.map((x) => [x.when, x.label].filter(Boolean).join(': ')),
    tree: (v) => v.flatMap((x) => [x.label, ...x.children]),
    bars: (v) => v.bars.map((x) => [x.label, valueText(x.value, v.unit)].filter(Boolean).join(': ')),
    numbers: (v) => v.map((x) => [x.value, x.label].filter(Boolean).join(': ')),
    icons: (v) => v.map((x) => x.label)
  };
  function words(token) {
    const f = decode(token);
    if (!f) return UNREADABLE;
    return [f.caption, ...(has(LINES, f.type) ? LINES[f.type](f.items) : f.items)].filter(Boolean).join('\n') || NAMES[f.type];
  }

  /* ── Numbers ── */

  const labelOf = (chapter, n) => (chapter === null || chapter === undefined ? `Figure ${n}` : `Figure ${chapter}.${n}`);

  function numbering(chapters) {
    let loose = 1;   // the Introduction and the Conclusion, across both
    return (chapters || []).map((c) => {
      const own = c.kind === 'chapter';
      let next = own ? 1 : loose;
      const firsts = (c.sections || []).map((s) => {
        const first = next;
        next += Number.isInteger(s.figures) ? s.figures : count(s.content);
        return first;
      });
      if (!own) loose = next;
      return firsts;
    });
  }

  const numbered = (md, chapter, first = 1) => find(md).map((f, i) => ({ ...f, n: first + i, label: labelOf(chapter, first + i), figure: decode(f.token) }));

  root.kdpFigures = Object.freeze({
    PATTERN, LIMITS, LABEL, CAPS, TYPES, NAMES, UNREADABLE, labelWarn,
    find, count, isToken, decode, check, encode, mask, drop, scrub, captionLine, altLine, entries, fits, valueText, words,
    label: labelOf, numbering, numbered
  });
})(globalThis);

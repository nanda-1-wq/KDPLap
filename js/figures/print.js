/* ═══════════════════════════════════════════════════
   NicheInk · the figures of a book, ready for the Print PDF (v4 Create image, Part 8a)
   /js/figures/print.js   (used by js/format/engine.js and js/book-format.js; needs js/shared/figures.js,
                           js/figures/layout.js, icons.js, paint-typst.js and card-rules.js, js/format/md2typst.js,
                           js/format-rules.js; prepare() also js/format/files.js, typst-run.js, font-cmap.js and
                           js/cover/shapes-ui.js; tested by tests/figures-print.test.js, and in the real engine by
                           tests/browser/figures/t-book*.mjs)

   The drawing is made on the page, before Typst runs: the layout needs the widths of the book's font, and 08 must
   know that a figure is too tall BEFORE it builds. Typst then only paints.

   A figure in the book is one block that never breaks over two pages: the drawing, a space, the caption in italic,
   centered ("Figure 2.3 · Your evening study routine", or only "Figure 2.3"). The caption's lines are made here,
   as the labels are, so its height is known. Its text goes in through escapeText: "*" prints as typed.
   Numbers: kdpFigures.numbering over the sections in the file, with the chapter number the book prints.
   A figure that cannot be read, or that the layout cannot draw, is left out and keeps its number (07 warns).

   TOO TALL: drawing, space and caption together are higher than the text area of the page. The drawing is the one
   06 shows. Only when it does not fit with its caption is it laid out again, for the room the caption leaves.

   kdpFigurePrint
     list(model)     → [{ c, s, k, label, sectionId, versionId, start, end, token, figure }]: every figure line of the
                       sections in the file; c, s, k: its chapter, section and place; figure null: cannot be read
     words(model)    → [{ text, label }]: what the figures print, for 08's missing letters check (the fields of 07)
     make({ model, style, trim, faces }) → { figures, tall }   pure; faces { regular, bold, italic }: kdpFontCmap.widths
         figures     [chapter][section] → [Typst source, or null: left out], for the extras of kdpFormatTypst.mainTyp
         tall        the entries of list() that are too tall
     prepare({ model, style, trim, live }) → Promise of the same, or of null: the book has no figure, and nothing is loaded.
         It loads the 3 faces (the pinned files the engine uses, so the browser has them already), and 09's icon set
         only when a figure has an icon. Kept for each model, style and trim. Fails with kind 'download' (a font) or
         'icons' (the icon set): a book with holes is never made. With very many figures it works in slices, and the page
         answers between them. live: false when the caller does not wait any more. All callers of one book share one run;
         when none of them waits it ends with kind 'stopped'.
     tallLine(f)     → "Figure 2.3 is taller than a page. Make its words shorter, or remove one entry."
     tallLines(list) → [{ text, f }], at most MOST of them, then { text: "And 2 more.", f: null }
     spot(f)         → what 06 opens (openSpot of js/book-write.js), with the figure selected
     SPACE, CAPTION_PT, MOST → the numbers below
     For js/figures/pictures.js, the pictures of the EPUB and the DOCX (Part 8b), so there is one way to load each:
     faces(style)    → Promise of { regular, bold, italic }, the 3 faces of the style's text, each with its file (bytes)
     icons(list)     → Promise: 09's icon set is there, when a figure of the list has an icon
     pacer()         → { due(), rest() }: the slices of prepare()
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const F = () => root.kdpFigures;
  const L = () => root.kdpFigureLayout;

  // pt, times the type scale of the trim (1.1 on 8 x 10 and 8.5 x 11, as the book's own text).
  const SPACE = Object.freeze({ above: 16, gap: 8, below: 16 });
  // One step smaller than the text of the style (12, 11, 10.5 and 10.5 pt in js/format/book.typ).
  const CAPTION_PT = Object.freeze({ classic: 10, modern: 9.5, clean: 9, warm: 9 });
  const TOP = 0.7, LEADING = 0.6;   // em of the caption: its first line's height, and the space between two lines
  const WIDE = 0.92;                // of the text width: a long caption is a little narrower than its drawing
  const MOST = 5;                   // figures named one by one
  const SLICE = 50;                 // ms of work between two turns of the page

  const num = (n) => +n.toFixed(3);

  /* ── The figures of a model ── */

  function list(model) {
    const chapters = (model && model.chapters) || [], out = [];
    let firsts = null;
    chapters.forEach((c, ci) => (c.sections || []).forEach((s, si) => {
      if (!F().count(s.content)) return;
      firsts = firsts || F().numbering(chapters);
      F().numbered(s.content, c.kind === 'chapter' ? c.fileNumber : null, firsts[ci][si]).forEach((f, k) => out.push({
        c: ci, s: si, k, label: f.label, sectionId: s.id, versionId: (s.version && s.version.id) || null, start: f.start, end: f.end, token: f.token, figure: f.figure
      }));
    }));
    return out;
  }

  const fieldsOf = (figure) => root.kdpFigureCardRules.fields(figure).filter((x) => x.kind !== 'icon' && x.kind !== 'alt' && typeof x.value === 'string');
  // Marks that print nothing (format characters, the emoji selector) are no missing letters, as in 07.
  const words = (model) => list(model).filter((f) => f.figure).map((f) => ({ label: f.label, text: fieldsOf(f.figure).map((x) => x.value).join(' ').replace(/[\p{Cf}\uFE0F]/gu, '') }));

  /* ── One figure ── */

  const lineOf = (f) => F().captionLine(f.label, f.figure);

  /** { src, tall }, or null when it cannot be drawn. */
  function one(f, { style, page, scale, faces }) {
    const size = num(CAPTION_PT[style] * scale), gap = num(SPACE.gap * scale);
    const draw = (height) => L().layout(f.figure, { mode: 'print', width: page.width, height, fonts: faces });
    let d;
    try { d = draw(page.height); } catch (e) { d = null; }
    if (!d) return null;
    const { lines } = L().wrap(lineOf(f), page.width * WIDE * (1 - L().ROOM) / size, faces.italic);
    const under = gap + size * (lines.length * TOP + (lines.length - 1) * LEADING);
    // Only a figure that would not fit: the layout again, for the room its own caption leaves (it keeps CAPTION free).
    if (d.h + under > page.height) {
      const again = draw(page.height - under + L().CAPTION);
      if (again && again.h < d.h) d = again;
    }
    if (d.h + under > page.height) return { src: null, tall: true };
    const pt = (n) => `${num(n)}pt`, T = root.kdpFormatTypst;
    return { tall: false, src: [
      `#block(width: 100%, breakable: false, above: ${pt(SPACE.above * scale)}, below: ${pt(SPACE.below * scale)})[`,
      '#set block(spacing: 0pt)',
      root.kdpFigureTypst.source(d, { style, alt: F().scrub(f.figure.alt) }),
      `#block(width: 100%, above: ${pt(gap)})[`,
      `#set par(justify: false, first-line-indent: 0pt, hanging-indent: 0pt, leading: ${LEADING}em)`,
      `#set text(size: ${pt(size)}, style: "italic", hyphenate: false, top-edge: ${TOP}em, bottom-edge: "baseline")`,
      '#set align(center)',
      lines.map((l) => T.escapeText(l.text)).join('#linebreak();'),
      ']',
      '];'
    ].join('\n') };
  }

  /* ── The book ── */

  /** One figure at a time, so prepare() can let the page answer between two of them. */
  function* steps({ model, style, trim, faces }) {
    const all = list(model), page = L().page(trim), { scale } = root.kdpFormatRules.layout(trim);
    const figures = model.chapters.map((c) => c.sections.map(() => [])), tall = [];
    for (const f of all) {
      const r = f.figure && one(f, { style, page, scale, faces });
      if (r && r.tall) tall.push(f);
      figures[f.c][f.s].push(r ? r.src : null);
      yield;
    }
    return { figures, tall };
  }

  function make(o) {
    const run = steps(o);
    for (;;) { const x = run.next(); if (x.done) return x.value; }
  }

  /**
   * A text saved through the API can hold hundreds of figures in one section: minutes of work for a whole book. The
   * page gets a turn after each SLICE ms (a timer: a promise alone gives it none). due(): is it time? rest(): the turn.
   */
  function pacer() {
    let since = performance.now();
    return {
      due: () => performance.now() - since >= SLICE,
      rest: () => new Promise((r) => setTimeout(r, 0)).then(() => { since = performance.now(); })
    };
  }

  const faces = new Map();   // style → Promise of its 3 faces
  function facesOf(style) {
    if (!faces.has(style)) {
      const W = root.kdpFormatFiles, set = W.FONTS[W.STYLE_FAMILIES[style][0]];
      const face = async (name) => {
        const { bytes } = await root.kdpTypstRun.fetchChecked(set.find((x) => x.face === name));
        return { ...root.kdpFontCmap.widths(bytes), bytes };
      };
      const p = Promise.all([face('400Regular'), face('700Bold'), face('400Regular_Italic')]).then(([regular, bold, italic]) => ({ regular, bold, italic }));
      p.catch(() => faces.delete(style));
      faces.set(style, p);
    }
    return faces.get(style);
  }

  async function icons(all) {
    if (root.kdpFigureIcons.ready() || !all.some((f) => f.figure && f.figure.type === 'icons' && f.figure.items.some((x) => x.icon))) return;
    try { await root.kdpCover.shapesUi.loadIcons(); } catch (e) { throw Object.assign(new Error('The icon set did not load.'), { kind: 'icons' }); }
  }

  const kept = new WeakMap();   // model → Map("style|trim" → { p: Promise, asked: [live, …] })
  function prepare({ model, style, trim, live = () => true }) {
    if (!kept.has(model)) kept.set(model, new Map());
    const mine = kept.get(model), key = `${style}|${trim}`;
    if (mine.has(key)) { mine.get(key).asked.push(live); return mine.get(key).p; }
    const job = { asked: [live] }, gone = () => { if (mine.get(key) === job) mine.delete(key); };
    mine.set(key, job);
    job.p = (async () => {
      const all = list(model);
      if (!all.length) return null;
      const [three] = await Promise.all([facesOf(style), icons(all)]);
      const run = steps({ model, style, trim, faces: three }), pace = pacer();
      for (;;) {
        const x = run.next();
        if (x.done) return x.value;
        if (!pace.due()) continue;
        await pace.rest();
        if (job.asked.some((want) => want())) continue;
        gone();   // now, so who asks next starts a new run
        throw Object.assign(new Error('Nobody waits for the figures any more.'), { kind: 'stopped' });
      }
    })();
    job.p.catch(gone);
    return job.p;
  }

  /* ── Too tall: the words ── */

  function tallLine(f) {
    const { type } = f.figure, limit = F().LIMITS[type], less = !!limit && F().entries(f.figure) > limit.min;
    return `${f.label} is taller than a page. Make its words shorter${less ? ', or remove one entry' : ''}.`;
  }
  const tallLines = (tall) => tall.slice(0, MOST).map((f) => ({ text: tallLine(f), f }))
    .concat(tall.length > MOST ? [{ text: `And ${tall.length - MOST} more.`, f: null }] : []);

  const spot = (f) => ({ sectionId: f.sectionId, quote: '', figure: { hash: root.kdpSectionCheckKey.hash(f.token) }, spot: { start: f.start, end: f.end, versionId: f.versionId } });

  root.kdpFigurePrint = Object.freeze({ list, words, make, prepare, tallLine, tallLines, spot, faces: facesOf, icons, pacer, SPACE, CAPTION_PT, MOST });
})(globalThis);

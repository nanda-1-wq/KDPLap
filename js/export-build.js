/* ═══════════════════════════════════════════════════
   KDP Lab — Export: build the file (design 24b)
   /js/export-build.js   (used by js/export-dialog.js; needs js/markdown-lite.js,
                          js/export-rules.js and js/shared/md-grammar.js (loaded
                          before it); tested by tests/export-build.test.js and
                          tests/docx-parity.test.js)

   kdpExportBuild.toMarkdown(model, { year })  → the .md text
   kdpExportBuild.toDocx(model, docx, { year, figures }) → a docx Document (docx 9.5.1, global "docx")
     Page size from the Brief (trim, inches × 1440 twips). Equal margins of
     0.75 in: docx 9.5.1 has no mirrored-margins option (owner choice 4).
     E13.2b (owner Q5): on the large trims (8 × 10, 8.5 × 11) the side margins
     are (width − 5.5) / 2, so the line is 5.5 in, as in the Print PDF; 1 in
     top and bottom.
     Front matter (title page, copyright, contents) is its own section with
     an empty footer: no page numbers. The body section starts on a new page
     and numbers its pages from 1 in a centered footer, from the first chapter
     (the Introduction, or Chapter 1). Every chapter starts on a new page.
     Heading 1 = a chapter ("Chapter 3: Seated twists"; Introduction and
     Conclusion have no number), Heading 2 = a section title, Heading 3 = a
     "## " heading inside the text. Contents: a linked list of the chapters
     (bookmarks + internal links, no page numbers). Georgia 11 pt, 1.15
     lines, a 0.25 in first-line indent (none right after a heading).
   The text is the section's Markdown subset (js/markdown-lite.js) with the
   "[Verify: no source]" marks removed (kdpExportRules.strip).
   PACKAGE G3 K19: "> " quotes and [text](url) links as the 08 Print PDF and
   EPUB read them (js/shared/md-grammar.js). A quote is read again as blocks
   (a list or a quote inside it works), in the Block Quote style (indented 0.25 in
   on both sides, as book.typ), only in a file that holds a quote. A link is a Word
   hyperlink when SAFE_URL and REAL_WEB or REAL_MAIL take it (the EPUB rule);
   any other stays text as typed.
   v4 Part 8b, figures (js/shared/figures.js; the same numbers as in print):
   - Word: every type is a picture, made BEFORE this runs (js/figures/pictures.js,
     toDocx(…, { year, figures }) as [chapter][section] → [entry or null]), at the
     width of the Word page, with its alt text and the caption under it, centered
     and italic, on the same page. A figure with no picture ready is an error.
     Each picture has its own id, 1, 2, 3 and on (numberPicture).
     kdpExportBuild.figurePage(trim) → { width, height, under } in pt, for the pictures.
   - Markdown: "Figure 1.1: caption", then the alt text as its own paragraph, both as
     typed. No picture, no labels. An alt text that says the caption again is left out.
   - One that cannot be read is left out and keeps its number. The code of a figure in
     any other place (a title, a list, a quote, a book part) is taken out.
═══════════════════════════════════════════════════ */

(function (root) {
  const R = () => root.kdpExportRules;
  const MD = () => root.kdpMarkdown;
  // K19: the 08 grammar (js/shared/md-grammar.js, loaded before this file). Never .test( or .exec( on LINK (/g).
  const { QUOTE, LINK, SAFE_URL, REAL_WEB, REAL_MAIL } = root.kdpMdGrammar;
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  // PACKAGE G3 K18: XML 1.0 refuses these, and Word calls a file that holds one corrupt. The same set as
  // js/format/epub.js (CONTROL + XML_BAD; written here in K18, before this file read md-grammar.js). Tab and
  // line feed stay (legal in XML). Only the Word file is cleaned: the saved text and the Markdown keep them.
  const XML_CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F]/g;
  const XML_BAD = /[\u0080-\u009F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
  const xmlSafe = (s) => String(s).replace(XML_CONTROL, '').replace(XML_BAD, '');
  const TWIPS = 1440;
  const MARGIN = Math.round(0.75 * TWIPS);
  // E13.2b: the same trims as kdpFormatRules.LARGE (tests/export-build.test.js keeps them equal).
  const LARGE = ['8x10', '8.5x11'];
  const LINE = 5.5;

  /** The DOCX page for a trim: size and margins in twips. */
  function pageFor(trim) {
    const t = String(trim || '6x9');
    const [w, h] = t.split('x').map(Number);
    const width = w || 6;
    const size = { width: Math.round(width * TWIPS), height: Math.round((h || 9) * TWIPS) };
    if (!LARGE.includes(t)) return { size, margin: { top: MARGIN, right: MARGIN, bottom: MARGIN, left: MARGIN } };
    const side = Math.round(((width - LINE) / 2) * TWIPS);
    return { size, margin: { top: TWIPS, right: side, bottom: TWIPS, left: side } };
  }

  /** "Chapter 3: Seated twists", "Introduction", "Conclusion". */
  function chapterHeading(c) {
    if (c.kind === 'intro') return c.title || 'Introduction';
    if (c.kind === 'conclusion') return c.title || 'Conclusion';
    return `Chapter ${c.fileNumber}${c.title ? `: ${c.title}` : ''}`;
  }

  const anchorOf = (c, i) => `chapter-${i + 1}`;

  /* ── Markdown ──────────────────────────── */

  /** A section's text: marks removed, its "## " headings one level down. */
  function mdBody(md) {
    return MD().normalize(R().strip(md)).split('\n').map((l) => (/^#{1,5}[ \t]/.test(l) ? `#${l}` : l)).join('\n');
  }

  /** E17: typed text (titles, the pen name) as Markdown that shows it as typed: ASCII punctuation gets a backslash (CommonMark). */
  const mdText = (s) => str(s).replace(/[\\`*_{}\[\]<>()#+\-.!|~&$@"']/g, (c) => `\\${c}`);
  // E19: a References entry is one paragraph: a line break that still came (0040 cleans them, F1) is a space.
  // Part 5b (L3): then C0 (XML_CONTROL) and C1 controls go, as in the EPUB, so Markdown does not count on the server.
  const oneLine = (s) => str(s).replace(/[\r\n\u0085\u2028\u2029]/g, ' ').replace(XML_CONTROL, '').replace(/[\u0080-\u009F]/g, '');
  // E17: the parts of the model (null when data.book_parts is missing: then no parts print; E18.2 removed
  // the old pen name bio About, so About is only ever the about_author part).
  const partOf = (m, kind) => (m.bookParts ? m.bookParts.find((p) => p.kind === kind) || null : null);
  const contentsParts = (m, front) => (m.bookParts || []).filter((p) => p.title && p.front === front);

  /* ── Figures (v4 Part 8b) ──────────────── */

  /** Text with no code of a figure in it, for every place that prints no figure (as the 08 print and EPUB builders). */
  const noCode = (s) => (root.kdpFigures && typeof s === 'string' ? root.kdpFigures.scrub(s) : s);

  /** The model with no code of a figure in a title, a pen name or a book part. The text of the sections stays: it has the figures. */
  function printed(m) {
    const all = (o, keys) => ({ ...o, ...Object.fromEntries(keys.filter((k) => typeof o[k] === 'string').map((k) => [k, noCode(o[k])])) });
    return {
      ...m, book: m.book ? all(m.book, ['title', 'subtitle', 'pen_name']) : m.book,
      chapters: m.chapters.map((c) => ({ ...all(c, ['title']), sections: c.sections.map((s) => all(s, ['title'])) })),
      bookParts: m.bookParts && m.bookParts.map((p) => ({ ...all(p, ['content']),
        ...(p.entries ? { entries: p.entries.map((e) => (typeof e === 'string' ? noCode(e) : all(e, ['title', 'subtitle']))) } : {}) }))
    };
  }

  /** A section's text cut at its figure lines: [{ text }, { fig: 0 }, { text }, …], fig: which one of the section. */
  function pieces(content) {
    const found = root.kdpFigures ? root.kdpFigures.find(content) : [];
    if (!found.length) return [{ text: noCode(content) }];
    const out = [];
    let at = 0;
    found.forEach((f, i) => { out.push({ text: noCode(content.slice(at, f.lineStart)) }, { fig: i }); at = f.lineEnd; });
    return [...out, { text: noCode(content.slice(at)) }];
  }

  // The Word picture and its caption (twips): the space above, between them and under them, as in the Print PDF.
  const FIGURE = { above: 320, gap: 160, below: 320, size: 20 };
  /**
   * The text area of the Word page in pt, for the pictures (js/figures/pictures.js). under(figure): the room its caption
   * needs on the same page, a little more than it takes: nobody knows the widths of the reader's own Georgia.
   */
  function figurePage(trim) {
    const { size, margin } = pageFor(trim), width = (size.width - margin.left - margin.right) / 20;
    const em = (c) => (c.codePointAt(0) > 0x2E7F ? 1.1 : /[A-Z@%\u2014]/.test(c) ? 0.9 : 0.55);
    return {
      width, height: (size.height - margin.top - margin.bottom) / 20,
      under: (f) => (FIGURE.above + FIGURE.gap) / 20
        + (Math.ceil([...root.kdpFigures.captionLine(f.label, f.figure)].reduce((n, c) => n + em(c), 0) * (FIGURE.size / 2) / width) + 1) * FIGURE.size * 0.6
    };
  }

  /**
   * Gives a picture of the Word library its own id. docx 9.5.1 starts a new count for each picture, so each one had
   * id="1", and Word wants them all different. The library has no option for it, so this sets the number in the
   * ImageRun, before the file is made. Only the pictures count together: the bookmarks have a count of their own in
   * Word, so a picture and a bookmark may both be 1. A library that looks different is an error, never one id for all.
   */
  function numberPicture(run, id) {
    const found = [];
    const walk = (x) => { if (x && x.rootKey === 'wp:docPr') found.push(x); else if (x && Array.isArray(x.root)) x.root.forEach(walk); };
    walk(run);
    const ids = found.flatMap((x) => (Array.isArray(x.root) ? x.root : [])).map((a) => a && a.root && a.root.id).filter((a) => a && a.key === 'id' && 'value' in a);
    if (found.length !== 1 || ids.length !== 1) throw new Error('This version of the Word library builds a picture in another way (js/export-build.js, numberPicture).');
    ids[0].value = id;
    return run;
  }

  /** The alt text says the caption again: the same words, whatever the case, with or without one period at the end. */
  const sameWords = (a, b) => { const [x, y] = [a, b].map((s) => s.trim().replace(/\.$/, '').toLowerCase()); return x === y; };

  function toMarkdown(model, { year }) {
    const m = printed(model);
    const firsts = root.kdpFigures ? root.kdpFigures.numbering(m.chapters) : [];
    const b = m.book || {};
    const out = [];
    const bp = m.bookParts;
    // PACKAGE G3 K21: typed titles (book, subtitle, pen name, also in the copyright line, chapters, parts,
    // contents items) go through mdText, so they show as typed. Section titles stay Markdown (as the DOCX).
    const textPart = (p) => { const t = mdBody(p.content); return p.title ? [`# ${mdText(p.title)}`, ...(t ? [t] : [])] : (t ? [t] : []); };
    if (m.parts.title) {
      out.push(`# ${mdText(b.title) || 'Untitled book'}`);
      if (str(b.subtitle)) out.push(`*${mdText(b.subtitle)}*`);
      if (str(b.pen_name)) out.push(`by ${mdText(b.pen_name)}`);
    }
    if (m.parts.copyright) out.push(R().copyright(mdText(b.pen_name), year));
    for (const k of ['dedication', 'epigraph']) if (partOf(m, k)) out.push(...textPart(partOf(m, k)));
    if (m.parts.contents) {
      out.push('# Contents');
      const items = [...contentsParts(m, true).map((p) => p.title), ...m.chapters.map(chapterHeading), ...contentsParts(m, false).map((p) => p.title)];
      out.push(items.map((t) => `- ${mdText(t)}`).join('\n'));
    }
    for (const k of ['foreword', 'preface']) if (partOf(m, k)) out.push(...textPart(partOf(m, k)));
    for (const [ci, c] of m.chapters.entries()) {
      out.push(`# ${mdText(chapterHeading(c))}`);
      for (const [si, s] of c.sections.entries()) {
        if (s.title) out.push(`## ${s.title}`);
        const parts = pieces(s.content);
        if (parts.length === 1) {
          const body = mdBody(parts[0].text);
          if (body) out.push(body);
          continue;
        }
        // v4 Part 8b: a figure is its number and caption, then its alt text. One that cannot be read is left out.
        const figs = root.kdpFigures.numbered(s.content, c.kind === 'chapter' ? c.fileNumber : null, firsts[ci][si]);
        for (const p of parts) {
          const g = p.text === undefined ? figs[p.fig] : null;
          if (g && g.figure) {
            const caption = str(noCode(g.figure.caption)), alt = str(noCode(g.figure.alt));
            out.push(caption ? `${g.label}: ${mdText(caption)}` : g.label);
            if (alt && !(caption && sameWords(caption, alt))) out.push(mdText(alt));   // never the same words twice
          } else if (!g) { const text = mdBody(p.text).replace(/^\n+|\s+$/g, ''); if (text) out.push(text); }
        }
      }
    }
    if (bp) {
      if (partOf(m, 'acknowledgments')) out.push(...textPart(partOf(m, 'acknowledgments')));
      // E19 (F4): "# References", the level of the other back parts (design 90 said ##); one paragraph per
      // entry through mdText, so a leading #, -, 1. or >, and * or [x](y), stay literal.
      const refs = partOf(m, 'references');
      if (refs) out.push(`# ${mdText(refs.title)}`, ...refs.entries.map((e) => mdText(oneLine(e))));
      if (partOf(m, 'about_author')) out.push(...textPart(partOf(m, 'about_author')));
      if (partOf(m, 'review_request')) {
        const W = R().REVIEW;
        out.push(`# ${W.title}`, `${W.thanks} *${mdText(str(b.title) || 'Untitled book')}*.`, W.body, ...(str(b.pen_name) ? [mdText(str(b.pen_name))] : []));
      }
      const also = partOf(m, 'also_by');
      if (also) out.push(`# Also by${str(b.pen_name) ? ` ${mdText(str(b.pen_name))}` : ''}`, also.entries.map((e) => `- *${mdText(e.title)}*`).join('\n'));
    }
    return `${out.join('\n\n')}\n`;
  }

  /* ── DOCX ──────────────────────────────── */

  /** "\- ", "\## ", "1\. " at a line start → the plain marker (as markdown-lite). */
  const unescapeStart = (t) => String(t).replace(/^\\(#{1,6}|[-+])/, '$1').replace(/^([0-9]{1,9})\\([.)])/, '$1$2');

  /**
   * Inline Markdown → runs: { text, bold, italics }. **bold**, *italic* (also
   * inside bold), and \* for a literal star. Same patterns as markdown-lite.
   */
  const STAR = '\u0000';
  /** A line as the inline rules read it: cleaned (K18), a start mark unescaped, \* as STAR. */
  const prep = (text) => unescapeStart(xmlSafe(text)).replace(/\\\*/g, STAR);

  function inlineRuns(text) {
    return emphasisRuns(prep(text));
  }

  /** Prepared text (prep) → runs: bold first, then italic inside and outside it. */
  function emphasisRuns(s) {
    const out = [];
    const put = (t, bold, italics) => { if (t) out.push({ text: t.replace(/\u0000/g, '*'), bold, italics }); };
    const italic = (t, bold) => {
      let last = 0;
      for (const m of t.matchAll(/\*(?=\S)([^*]*?\S)\*/g)) {
        put(t.slice(last, m.index), bold, false);
        put(m[1], bold, true);
        last = m.index + m[0].length;
      }
      put(t.slice(last), bold, false);
    };
    let last = 0;
    for (const m of s.matchAll(/\*\*(?=\S)([^*]*?\S)\*\*/g)) {
      italic(s.slice(last, m.index), false);
      italic(m[1], true);
      last = m.index + m[0].length;
    }
    italic(s.slice(last), false);
    return out;
  }

  /**
   * K19: one line of a section's text → runs and links, as md2typst inline: the links first
   * ({ link, runs } when SAFE_URL and REAL_WEB or REAL_MAIL take the URL; any other stays text
   * as typed), then bold and italic in the text around them and in each link's text.
   */
  function lineParts(text) {
    const s = prep(text);
    const out = [];
    let last = 0;
    for (const m of s.matchAll(LINK)) {
      const url = m[2].replace(/\u0000/g, '*');
      if (!SAFE_URL.test(url) || !(REAL_WEB.test(url) || REAL_MAIL.test(url))) continue;
      out.push(...emphasisRuns(s.slice(last, m.index)), { link: url, runs: emphasisRuns(m[1]) });
      last = m.index + m[0].length;
    }
    return [...out, ...emphasisRuns(s.slice(last))];
  }

  /**
   * K19: a section's text → markdown-lite blocks, each with its quote depth. "> " lines (QUOTE, the
   * md2typst blockList rule: a blank line ends a quote) are read again as blocks one level deeper,
   * so a quote holds paragraphs, lists, headings and quotes. Text with no quote: MD().parse as before.
   */
  function blocksOf(md, depth = 0) {
    const out = [];
    let plain = [];
    let quote = null;
    const flushPlain = () => { if (plain.length) out.push(...MD().parse(plain.join('\n')).map((b) => ({ ...b, depth }))); plain = []; };
    const flushQuote = () => { if (quote) out.push(...blocksOf(quote.join('\n'), depth + 1)); quote = null; };
    for (const line of MD().normalize(md).split('\n')) {
      const q = line.trim() ? QUOTE.exec(line) : null;
      if (q) { flushPlain(); (quote = quote || []).push(q[1]); continue; }
      flushQuote();
      plain.push(line);
    }
    flushPlain();
    flushQuote();
    return out;
  }

  function toDocx(model, docx, { year, figures = null }) {
    const { Document, Paragraph, TextRun, ImageRun, HeadingLevel, AlignmentType, Footer, PageNumber, InternalHyperlink, ExternalHyperlink, BookmarkStart, BookmarkEnd, LevelFormat, SectionType } = docx;
    const m = printed(model);
    // K18: every string the Word file holds goes through xmlSafe: the book fields here (before the trim and
    // the "Untitled book" fallback), all other text in Run().
    const b = { ...(m.book || {}) };
    for (const k of ['title', 'subtitle', 'pen_name']) if (typeof b[k] === 'string') b[k] = xmlSafe(b[k]);
    const Run = (o) => new TextRun(typeof o === 'string' ? xmlSafe(o) : typeof o.text === 'string' ? { ...o, text: xmlSafe(o.text) } : o);
    // The words of a heading in their bookmark. The library's own Bookmark starts a new count each time (docx 9.5.1),
    // so each one had the id 1, and Word wants them all different: 1, 2, 3 and on here, in the order of the file.
    let markNo = 0;
    const marked = (name, text) => { const id = ++markNo; return [new BookmarkStart(name, id), Run(text), new BookmarkEnd(id)]; };
    const pg = pageFor(b.trim);
    const page = { size: pg.size, margin: { ...pg.margin, header: 576, footer: 576, gutter: 0 } };

    const runs = (text) => inlineRuns(text).map((r) => Run({ text: r.text, bold: r.bold || undefined, italics: r.italics || undefined }));
    // K19: the text of a section or a part, with its links (titles stay plain: runs).
    const lineRuns = (text) => lineParts(text).map((p) => (p.link
      ? new ExternalHyperlink({ link: p.link, children: p.runs.map((r) => Run({ text: r.text, bold: r.bold || undefined, italics: r.italics || undefined, style: 'Hyperlink' })) })
      : Run({ text: p.text, bold: p.bold || undefined, italics: p.italics || undefined })));
    let listNo = 0;
    // K19: a quote is indented 0.25 in on both sides per level (book.typ pads a quote 0.25 in). Level 1 is the
    // Block Quote style; deeper levels and the blocks of other kinds in a quote add the indent themselves.
    const QUOTE_IN = 360;
    let usesQuote = false;
    const inQuote = (d, left = 0) => (d ? { indent: { left: left + QUOTE_IN * d, right: QUOTE_IN * d, ...(left ? { hanging: 360 } : {}) } } : {});

    // v4 Part 8b: a figure is its picture (every type, a Comparison too) and the caption under it, on one page.
    let usesFigure = false, pictureNo = 0;   // the ids of the pictures: 1, 2, 3 and on, in the order of the book
    const textArea = figurePage(b.trim);
    function figureParas(g) {
      if (!g) return [];   // it cannot be read or drawn: left out, and it keeps its number
      if (!g.picture || !g.picture.bytes || !g.picture.bytes.length) throw new Error('The picture of a figure is not ready.');
      usesFigure = true;
      const say = (t) => root.kdpMdGrammar.curl(xmlSafe(t));
      const w = g.picture.w * 72 / 300, h = g.picture.h * 72 / 300;   // the picture is 300 DPI; pt
      const k = Math.min(1, textArea.width / w, (textArea.height - textArea.under(g)) / h);   // smaller, never cut, and the same shape
      const px = (pt) => pt * k * 96 / 72;
      const picture = new ImageRun({ type: 'png', data: g.picture.bytes, transformation: { width: px(w), height: px(h) },
        altText: { name: g.label, title: g.label, description: say(root.kdpFigures.altLine(g.label, g.figure)) } });
      return [
        new Paragraph({ style: 'Figure', keepNext: true, children: [numberPicture(picture, ++pictureNo)] }),
        new Paragraph({ style: 'FigureCaption', keepLines: true, children: [Run(say(root.kdpFigures.captionLine(g.label, g.figure)))] })
      ];
    }

    /** One section's text → paragraphs, with its figures where their lines stand. figs: the pictures of the section. */
    function body(md, figs) {
      const out = [];
      const parts = pieces(md);
      if (parts.length > 1 && (!figs || figs.length !== (parts.length - 1) / 2)) throw new Error('The figures of this section are not ready.');   // never a file with holes
      for (const p of parts) out.push(...(p.text === undefined ? figureParas(figs[p.fig]) : textParas(p.text)));
      return out;
    }

    function textParas(md) {
      const out = [];
      let first = true;   // the first paragraph after a heading or a figure has no indent
      for (const blk of blocksOf(R().strip(md))) {
        const d = blk.depth;
        if (d) usesQuote = true;
        if (blk.type === 'h2') {
          out.push(new Paragraph({ heading: HeadingLevel.HEADING_3, keepNext: true, ...inQuote(d), children: lineRuns(blk.lines[0]) }));
          first = true;
        } else if (blk.type === 'p') {
          const children = [];
          blk.lines.forEach((line, i) => {
            if (i > 0) children.push(Run({ break: 1 }));   // a line break inside the paragraph
            children.push(...lineRuns(line));
          });
          out.push(d ? new Paragraph({ style: 'BlockQuote', ...(d > 1 ? inQuote(d) : {}), children })
            : new Paragraph({ style: first ? 'BodyFirst' : 'Body', children }));
          first = d > 0;   // as 08: the paragraph after a quote has no indent
        } else {
          const ref = blk.type === 'ol' ? 'numbers' : 'bullets';
          const instance = ++listNo;
          for (const item of blk.items) out.push(new Paragraph({ style: 'ListItem', numbering: { reference: ref, level: 0, instance }, ...inQuote(d, 720), children: lineRuns(item) }));
          first = true;
        }
      }
      return out;
    }

    // Front matter: its own section, an empty footer, no page numbers.
    const front = [];
    const newPage = () => front.length > 0;
    if (m.parts.title) {
      front.push(new Paragraph({ style: 'TitlePageSpace', children: [] }));
      front.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [Run(str(b.title) || 'Untitled book')] }));
      if (str(b.subtitle)) front.push(new Paragraph({ style: 'Subtitle', children: [Run(str(b.subtitle))] }));
      if (str(b.pen_name)) front.push(new Paragraph({ style: 'Byline', children: [Run(str(b.pen_name))] }));
    }
    if (m.parts.copyright) {
      front.push(new Paragraph({ style: 'Copyright', pageBreakBefore: newPage(), children: [Run(R().copyright(b.pen_name, year))] }));
    }
    const bp = m.bookParts;
    const anchorPart = (p) => `part-${p.kind.replace('_', '-')}`;
    const contentsItem = (anchor, text) => new Paragraph({ style: 'ContentsItem', children: [
      new InternalHyperlink({ anchor, children: [Run({ text, style: 'Hyperlink' })] })] });
    // E17: a part with a heading (Heading 1 with a bookmark), or a centered page (dedication, epigraph).
    const partParas = (p, breakBefore) => {
      if (p.title) {
        return [new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: breakBefore, keepNext: true,
          children: marked(anchorPart(p), p.title) }), ...body(p.content)];
      }
      // Every block becomes one centered paragraph (a list item or a heading too), a third down the page.
      // K19: a quote's blocks too (centered, no quote indent), and links in the text.
      const groups = blocksOf(R().strip(p.content))
        .flatMap((blk) => (blk.type === 'p' ? [blk.lines] : blk.type === 'h2' ? [[blk.lines[0]]] : blk.items.map((it) => [it])));
      return groups.map((lines, i) => new Paragraph({ style: 'BodyFirst', alignment: AlignmentType.CENTER, pageBreakBefore: i === 0 && breakBefore,
        spacing: { before: i === 0 ? 2880 : 240 },
        children: lines.flatMap((line, j) => [...(j ? [Run({ break: 1 })] : []), ...lineRuns(line)]) }));
    };
    // E19: References: Heading 1 with its bookmark (so the contents link lands), then one paragraph per entry,
    // a hanging indent of 0.25 in (360 twips), 6 pt above, the words as sent (Run escapes them; no link in Word).
    const refParas = (p, breakBefore) => [new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: breakBefore, keepNext: true,
      children: marked(anchorPart(p), p.title) }),
    ...p.entries.map((e) => new Paragraph({ style: 'BodyFirst', indent: { left: 360, hanging: 360 }, spacing: { before: 120 }, children: [Run(oneLine(e))] }))];
    for (const k of ['dedication', 'epigraph']) if (partOf(m, k)) front.push(...partParas(partOf(m, k), newPage()));
    if (m.parts.contents) {
      front.push(new Paragraph({ style: 'ContentsHeading', pageBreakBefore: newPage(), children: [Run('Contents')] }));
      for (const p of contentsParts(m, true)) front.push(contentsItem(anchorPart(p), p.title));
      m.chapters.forEach((c, i) => front.push(contentsItem(anchorOf(c, i), chapterHeading(c))));
      for (const p of contentsParts(m, false)) front.push(contentsItem(anchorPart(p), p.title));
    }
    // E17 (Q-3): foreword and preface stay in the front section: no page numbers.
    for (const k of ['foreword', 'preface']) if (partOf(m, k)) front.push(...partParas(partOf(m, k), newPage()));

    // The book: page numbers from 1, centered in the footer.
    const main = [];
    m.chapters.forEach((c, i) => {
      main.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: i > 0, keepNext: true,
        children: marked(anchorOf(c, i), chapterHeading(c)) }));
      c.sections.forEach((s, si) => {
        if (s.title) main.push(new Paragraph({ heading: HeadingLevel.HEADING_2, keepNext: true, children: runs(s.title) }));
        main.push(...body(s.content, figures && figures[i] && figures[i][si]));
      });
    });
    if (bp) {
      for (const k of ['acknowledgments', 'references', 'about_author']) {
        const p = partOf(m, k);
        if (p) main.push(...(k === 'references' ? refParas(p, main.length > 0) : partParas(p, main.length > 0)));
      }
      if (partOf(m, 'review_request')) {
        const W = R().REVIEW;
        main.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: main.length > 0, keepNext: true, children: [Run(W.title)] }),
          new Paragraph({ style: 'BodyFirst', children: [Run(`${W.thanks} `), Run({ text: str(b.title) || 'Untitled book', italics: true }), Run('.')] }),
          new Paragraph({ style: 'BodyFirst', spacing: { before: 240 }, children: [Run(W.body)] }),
          ...(str(b.pen_name) ? [new Paragraph({ style: 'BodyFirst', spacing: { before: 240 }, children: [Run(str(b.pen_name))] })] : []));
      }
      const also = partOf(m, 'also_by');
      if (also) {
        main.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: main.length > 0, keepNext: true,
          children: [Run(str(b.pen_name) ? `Also by ${str(b.pen_name)}` : 'Also by')] }),
          ...also.entries.map((e) => new Paragraph({ style: 'BodyFirst', alignment: AlignmentType.CENTER, spacing: { before: 240 }, children: [Run({ text: e.title, italics: true })] })));
      }
    }

    const numberFooter = new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, style: 'PageNo', children: [Run({ children: [PageNumber.CURRENT] })] })] });
    const sections = [];
    if (front.length) sections.push({ properties: { page }, footers: { default: new Footer({ children: [new Paragraph({ children: [] })] }) }, children: front });
    sections.push({
      properties: { type: SectionType.NEXT_PAGE, page: { ...page, pageNumbers: { start: 1 } } },
      footers: { default: numberFooter },
      children: main.length ? main : [new Paragraph({ children: [] })]
    });

    const SERIF = 'Georgia';
    // Title and Heading 1 to 3 are Word's built-in styles: override the library's
    // defaults (blue, not bold, Title not centered) here, never add them a second
    // time in paragraphStyles, so every style id appears once in styles.xml.
    // Georgia, black (auto), bold, single line spacing so 2-line titles don't crowd.
    const heading = (size, spacing, extra = {}) => ({
      run: { font: SERIF, size, bold: true, color: 'auto' },
      paragraph: { spacing: { line: 240, lineRule: 'auto', ...spacing }, keepNext: true, ...extra }
    });
    return new Document({
      creator: str(b.pen_name) || 'NicheInk',
      title: str(b.title) || 'Untitled book',
      styles: {
        default: {
          document: { run: { font: SERIF, size: 22 }, paragraph: { spacing: { line: 276, before: 0, after: 0 } } },
          title: { next: 'Subtitle', ...heading(48, { after: 240 }, { alignment: AlignmentType.CENTER }) },
          heading1: { next: 'BodyFirst', ...heading(32, { before: 0, after: 360 }) },
          heading2: { next: 'BodyFirst', ...heading(26, { before: 360, after: 120 }) },
          heading3: { next: 'BodyFirst', ...heading(23, { before: 240, after: 80 }) },
          // Not used by the book, but the library gives them its blues: black (auto) too.
          heading4: { run: { font: SERIF, color: 'auto', bold: true } },
          heading5: { run: { font: SERIF, color: 'auto', bold: true } },
          heading6: { run: { font: SERIF, color: 'auto', bold: true } }
        },
        paragraphStyles: [
          { id: 'Body', name: 'Body Text', basedOn: 'Normal', quickFormat: true, paragraph: { indent: { firstLine: 360 }, spacing: { line: 276 } } },
          { id: 'BodyFirst', name: 'Body Text First', basedOn: 'Normal', quickFormat: true, paragraph: { spacing: { line: 276 } } },
          { id: 'ListItem', name: 'List Item', basedOn: 'Normal', paragraph: { spacing: { line: 276, after: 60 } } },
          { id: 'Subtitle', name: 'Subtitle', basedOn: 'Normal', run: { font: SERIF, size: 28, italics: true }, paragraph: { alignment: AlignmentType.CENTER, spacing: { after: 480 } } },
          { id: 'Byline', name: 'Byline', basedOn: 'Normal', run: { size: 26 }, paragraph: { alignment: AlignmentType.CENTER } },
          { id: 'TitlePageSpace', name: 'Title Page Space', basedOn: 'Normal', paragraph: { spacing: { before: 2880 } } },
          { id: 'Copyright', name: 'Copyright', basedOn: 'Normal', run: { size: 18 }, paragraph: { spacing: { line: 276 } } },
          { id: 'ContentsHeading', name: 'Contents Heading', basedOn: 'Normal', run: { size: 32, bold: true }, paragraph: { spacing: { after: 360 } } },
          { id: 'ContentsItem', name: 'Contents Item', basedOn: 'Normal', paragraph: { spacing: { after: 120 } } },
          { id: 'PageNo', name: 'Page Number', basedOn: 'Normal', run: { size: 18 } },
          // K19: only in a file that holds a quote, so every other Word file stays the same.
          ...(usesQuote ? [{ id: 'BlockQuote', name: 'Block Quote', basedOn: 'Normal',
            paragraph: { indent: { left: QUOTE_IN, right: QUOTE_IN }, spacing: { line: 276, before: 60, after: 60 } } }] : []),
          // v4 Part 8b: only in a file that holds a figure. Single line spacing: 1.15 lines would add room above a picture.
          ...(usesFigure ? [
            { id: 'Figure', name: 'Figure', basedOn: 'Normal', next: 'FigureCaption', paragraph: { alignment: AlignmentType.CENTER, keepNext: true, spacing: { line: 240, before: FIGURE.above } } },
            { id: 'FigureCaption', name: 'Figure Caption', basedOn: 'Normal', next: 'BodyFirst', run: { size: FIGURE.size, italics: true },
              paragraph: { alignment: AlignmentType.CENTER, keepLines: true, spacing: { line: 240, before: FIGURE.gap, after: FIGURE.below } } }
          ] : [])
        ]
      },
      numbering: {
        config: [
          { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
          { reference: 'numbers', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] }
        ]
      },
      sections
    });
  }

  root.kdpExportBuild = { toMarkdown, toDocx, inlineRuns, chapterHeading, mdBody, mdText, pageFor, figurePage, LARGE };
})(globalThis);

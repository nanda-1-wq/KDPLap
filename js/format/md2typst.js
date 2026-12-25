/* ═══════════════════════════════════════════════════
   NicheInk · 08 Format: the book → Typst source (E13.1)
   /js/format/md2typst.js   (used by js/format/engine.js and 08 Format;
                             needs js/shared/md-grammar.js (loaded before it),
                             js/markdown-lite.js, js/export-rules.js,
                             js/export-build.js (mdBody) and js/format-rules.js;
                             tested by tests/format-typst.test.js)

   Port of the E13.0 proof converter. Section text is the app's Markdown
   subset (js/markdown-lite.js): paragraphs, headings, "- " and "1. " lists,
   **bold**, *italic*, \* for a literal star, "\- ", "\## ", "1\. " for a line
   that only looks like a marker. A single newline inside a paragraph is a line
   break (as in the DOCX export). Also read: "> " quotes and [text](https://…).

   Safety rule: every character of the writer's text is printed as text.
   Each Typst markup character gets a backslash (Typst prints "\x" as "x").
   We add only our own calls (#strong, #emph, #link, #quote, #linebreak,
   #drop), and each one ends with ";" so the text after it ("." or "(") can
   never continue the call. Quotes stay unescaped, so Typst prints curly
   quotes, except right after a digit, where Typst would print a prime.
   Titles go in as markup (curly quotes) and as Typst strings (the header).

   kdpFormatTypst.escapeText(s)  → Typst markup that prints s as typed
   kdpFormatTypst.str(s)         → a Typst string literal
   kdpFormatTypst.inline(line)   → one line: emphasis, links, escaped text
   kdpFormatTypst.blockList(md)  → [{ type: 'p'|'h'|'list'|'quote', typst }]
   kdpFormatTypst.blocks(md)     → Typst markup for a piece of Markdown
   kdpFormatTypst.chapterLabel(c, settings) → { label, toc } (strings, or null)
   kdpFormatTypst.mainTyp(model, settings, extras) → the main.typ source
     model     kdpExportRules.model(export_json, { include: 'final', parts })
     settings  the book_formats row (kdpFormatRules.normalize)
     extras    { year, trim, figures }
               figures  [chapter][section] → [Typst source or null], from kdpFigurePrint.prepare(). A section with
                        figure lines and no sources throws. Not needed for a book with no figure.
   v4 (Part 8a): a figure line of a section prints as a block of its own. Anywhere else (a sentence, a list, a
   quote, a title, a book part) the code of a figure is taken out and the words around it print.
   E17: model.bookParts (kdpExportRules.bookParts) adds the params dedication,
   epigraph, foreword, preface, acknowledgments and review, each only when that
   part is in the file. About and Also by then come from the parts (Also by:
   titles only, Q-10). Part text goes through mdBody() and blocks(), as sections.
   E19: references (…) only when References is in the file: one entry per
   source, each through refEntry() (escapeText; a URL prints as plain text).
═══════════════════════════════════════════════════ */

(function (root) {
  // Characters Typst reads as markup somewhere in text mode.
  const SPECIAL = /[\\#$*_`<>@\[\]~=\-+\/]/g;
  // The grammar the Print PDF and the EPUB share (js/shared/md-grammar.js, G2 K16):
  // the line patterns, links, bold and italic, the placeholders (CONTROL removes them
  // from the writer's text first), normalize, unescapeStart and s0.
  const { CONTROL, HEADING, BULLET, NUMBERED, QUOTE, LINK, SAFE_URL, BOLD, ITALIC,
    STAR, B_OPEN, B_CLOSE, I_OPEN, I_CLOSE, normalize, unescapeStart, s0 } = root.kdpMdGrammar;
  const MARK = { [B_OPEN]: '#strong[', [I_OPEN]: '#emph[', [B_CLOSE]: '];', [I_CLOSE]: '];' };

  /** Plain text → Typst markup that prints it as typed. */
  function escapeText(s) {
    return String(s)
      .replace(CONTROL, '')
      .replace(/\t/g, ' ')
      .replace(SPECIAL, (c) => `\\${c}`)
      // "1." can start a numbered list and "..." becomes an ellipsis.
      .replace(/(?<=[0-9.])\.|\.(?=\.)/g, '\\.')
      // After a digit Typst prints a prime (5' → 5′), which is wrong for "the 1990's".
      .replace(/(?<=[0-9])['"]/g, (c) => `\\${c}`);
  }

  /**
   * E19: one References entry → markup. The server already cleaned it (0040 reference_list, F1);
   * an entry is one paragraph, so a line break that still came is a space. Then escapeText: the
   * escaped "/" also keeps a URL from becoming a link or a comment (the probe: it still breaks).
   * Part 5b (L3): C0 (CONTROL) and C1 controls go too, after the breaks became spaces, as the
   * EPUB and Word builders do, so the builder does not count on the server alone.
   */
  const refEntry = (s) => escapeText(String(s).replace(/[\r\n\u0085\u2028\u2029]/g, ' ').replace(CONTROL, '').replace(/[\u0080-\u009F]/g, ''));

  /** A Typst string literal. */
  function str(s) {
    return `"${String(s).replace(CONTROL, '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n').replace(/\t/g, ' ')}"`;
  }

  /** Text with STAR placeholders → escaped markup with bold and italic. */
  function emphasis(t) {
    const s = t.replace(BOLD, (_, x) => B_OPEN + x + B_CLOSE).replace(ITALIC, (_, x) => I_OPEN + x + I_CLOSE);
    return s.split(/([\u0001-\u0004])/).map((p) => MARK[p] || escapeText(p.replace(/\u0000/g, '*'))).join('');
  }

  /** One line of text → Typst markup. */
  function inline(line) {
    const s = unescapeStart(String(line).replace(CONTROL, '')).replace(/\\\*/g, STAR);
    let out = '';
    let last = 0;
    for (const m of s.matchAll(LINK)) {
      const url = m[2].replace(/\u0000/g, '*');
      if (!SAFE_URL.test(url)) continue;   // not a web or mail link: stays plain text
      out += emphasis(s.slice(last, m.index)) + `#link(${str(url)})[${emphasis(m[1])}];`;
      last = m.index + m[0].length;
    }
    return out + emphasis(s.slice(last));
  }

  /** Markdown → a list of Typst blocks. Blocks are separated by a blank line. */
  function blockList(md) {
    const lines = normalize(md).split('\n');
    const out = [];
    let para = [];
    let list = null;   // { type: 'ul' | 'ol', items: [] }
    let quote = null;  // lines

    const flushPara = () => { if (para.length) out.push({ type: 'p', typst: para.map(inline).join('#linebreak();') }); para = []; };
    const flushList = () => {
      if (!list) return;
      out.push({ type: 'list', typst: list.items.map((it) => (list.type === 'ul' ? `- ${inline(it.text)}` : `${it.n}. ${inline(it.text)}`)).join('\n') });
      list = null;
    };
    const flushQuote = () => {
      if (!quote) return;
      out.push({ type: 'quote', typst: `#quote(block: true)[\n${blocks(quote.join('\n'))}\n];` });
      quote = null;
    };
    const flushAll = () => { flushPara(); flushList(); flushQuote(); };

    for (const line of lines) {
      let m;
      if (!line.trim()) { flushAll(); continue; }
      if ((m = QUOTE.exec(line))) { flushPara(); flushList(); (quote = quote || []).push(m[1]); continue; }
      flushQuote();
      if ((m = HEADING.exec(line))) {
        flushPara(); flushList();
        if (m[2].trim()) out.push({ type: 'h', typst: `${'='.repeat(m[1].length)} ${inline(m[2].trim())}` });
        continue;
      }
      if ((m = BULLET.exec(line))) {
        flushPara();
        if (list && list.type !== 'ul') flushList();
        (list = list || { type: 'ul', items: [] }).items.push({ text: m[1] });
        continue;
      }
      if ((m = NUMBERED.exec(line))) {
        flushPara();
        if (list && list.type !== 'ol') flushList();
        (list = list || { type: 'ol', items: [] }).items.push({ n: Number(m[1]), text: m[2] });
        continue;
      }
      flushList();
      para.push(line.trim());
    }
    flushAll();
    return out;
  }

  /** Markdown → Typst markup. */
  const blocks = (md) => blockList(md).map((b) => b.typst).join('\n\n');

  /* ── The book ─────────────────────────────── */

  const R = () => root.kdpExportRules;
  const X = () => root.kdpExportBuild;
  const F = () => root.kdpFormatRules;
  const markup = (s) => `[${escapeText(s)}]`;
  const optStr = (s) => (s0(s).trim() ? str(s0(s).trim()) : 'none');
  const optMarkup = (s) => (s0(s).trim() ? markup(s0(s).trim()) : 'none');

  /** The chapter's title as printed: its own title, or "Introduction", "Conclusion", "Chapter 3". */
  function chapterTitle(c) {
    if (c.kind === 'intro') return c.title || 'Introduction';
    if (c.kind === 'conclusion') return c.title || 'Conclusion';
    return c.title || `Chapter ${c.fileNumber}`;
  }

  /** Label above the title and the contents line, per the chapter label setting. */
  function chapterLabel(c, settings) {
    const title = chapterTitle(c);
    if (c.kind !== 'chapter' || !c.title) return { label: null, toc: title };
    const n = c.fileNumber;
    if (settings.chapter_label === 'number') return { label: String(n), toc: `${n}. ${title}` };
    if (settings.chapter_label === 'none') return { label: null, toc: title };
    return { label: `Chapter ${n}`, toc: `Chapter ${n}: ${title}` };
  }

  /* v4 Create image (Part 8a): a figure line of a section is a block of its own. */

  /** Text that prints no figure: its code goes (a title, a book part, a list). Only the figure module knows the code. */
  const noCode = (s) => (root.kdpFigures && typeof s === 'string' ? root.kdpFigures.scrub(s) : s);

  /** A section's blocks. figs: the Typst source of its figures, in order; null: left out. */
  function sectionBlocks(content, figs) {
    const text = (md) => blockList(X().mdBody(noCode(md)));
    const found = root.kdpFigures ? root.kdpFigures.find(content) : [];
    if (!found.length) return text(content);
    if (!figs || figs.length !== found.length) throw new Error('The figures of this section are not ready.');   // never a book with holes
    const out = [];
    let at = 0;
    found.forEach((f, i) => {
      out.push(...text(content.slice(at, f.lineStart)), ...(figs[i] ? [{ type: 'figure', typst: figs[i] }] : []));
      at = f.lineEnd;
    });
    return out.concat(text(content.slice(at)));
  }

  function chapterBody(c, settings, figs) {
    const out = [];
    let first = true;
    let dropped = false;
    for (const [i, s] of c.sections.entries()) {
      if (s.title) out.push(`== ${inline(s.title)}`);
      for (const b of sectionBlocks(s.content, figs && figs[i])) {
        // A figure before the chapter's first paragraph does not take its drop cap.
        if (b.type === 'figure') { out.push(b.typst); dropped = false; continue; }
        // The drop cap: the chapter's first block, when it is a paragraph (after the first section title).
        // The paragraph right after it keeps its first-line indent (after-drop).
        if (first && settings.drop_cap && b.type === 'p') { out.push(`#drop[${b.typst}];`); dropped = true; }
        else if (dropped && b.type === 'p') { out.push(`#after-drop[${b.typst}];`); dropped = false; }
        else { out.push(b.typst); dropped = false; }
        first = false;
      }
    }
    return out.join('\n\n');
  }

  /** The review request page (design 81): the fixed words, the title in italics, the pen name under them. */
  function reviewBody(title, pen) {
    const W = R().REVIEW;
    return [`${escapeText(W.thanks)} #emph[${escapeText(title)}];.`, escapeText(W.body), ...(pen ? [escapeText(pen)] : [])].join('\n\n');
  }

  function mainTyp(model, settings, extras = {}) {
    const st = F().normalize(settings);
    const b = { ...(model.book || {}) };
    for (const k of ['title', 'subtitle', 'pen_name']) b[k] = noCode(b[k]);
    st.header_title = noCode(st.header_title);
    const title = s0(b.title).trim() || 'Untitled book';
    const pen = s0(b.pen_name).trim();
    const trimKey = extras.trim || b.trim;
    const trim = F().trimSize(trimKey);
    // E13.2b: the page layout for the trim (large trims: wider margins, type x 1.1).
    const lay = F().layout(F().isGroupA(trimKey) ? trimKey : '6x9');
    const m = lay.margin;
    const parts = st.parts;
    const recto = st.recto_start ? 'true' : 'false';
    // E17: About and Also by come only from model.bookParts (0035); without it, neither prints (E18.4).
    const bp = model.bookParts;
    const part = (kind) => (bp || []).find((x) => x.kind === kind) || null;
    const partBody = (kind) => (part(kind) ? blocks(X().mdBody(noCode(part(kind).content))) : '');
    const bio = partBody('about_author') ? [partBody('about_author')] : [];
    const alsoBy = part('also_by') ? part('also_by').entries.map((x) => ({ ...x, title: noCode(x.title), subtitle: noCode(x.subtitle) })) : [];
    const refs = part('references') ? part('references').entries.map(noCode) : [];
    const out = [
      '#import "/book.typ": book, chapter, drop, after-drop',
      '#show: book.with(',
      `  style: ${str(st.style)},`,
      `  trim: (w: ${trim.w}, h: ${trim.h}),`,
      `  margin: (inside: ${m.inside}in, outside: ${m.outside}in, top: ${m.top}in, bottom: ${m.bottom}in), type-scale: ${lay.scale},`,
      `  title: ${markup(title)},`,
      `  plain-title: ${str(title)},`,
      `  subtitle: ${optMarkup(b.subtitle)},`,
      `  author: ${pen ? markup(pen) : 'none'}, plain-author: ${pen ? str(pen) : 'none'},`,
      `  copyright: [${escapeText(R().copyright(pen, extras.year || new Date().getFullYear()))}],`,
      `  isbn: ${st.isbn ? str(st.isbn) : 'none'},`,
      `  title-page: ${parts.title}, copyright-page: ${parts.copyright}, contents-page: ${parts.contents},`,
      `  contents-sections: ${st.contents_sections},`,
      `  running-header: ${st.running_header}, header-title: ${optStr(st.header_title)},`,
      `  about: ${bio.length ? `[\n${bio.join('\n\n')}\n]` : 'none'}, about-recto: ${recto},`,
      `  also-by: (${alsoBy.map((x) => `(title: ${markup(s0(x.title).trim())}, subtitle: ${optMarkup(x.subtitle)})`).join(', ')}${alsoBy.length === 1 ? ',' : ''}),`,
      `  also-by-title: ${markup(pen ? `Also by ${pen}` : 'Also by')}, also-by-plain: ${str(pen ? `Also by ${pen}` : 'Also by')},`,
      // E17: one line per part that is in the file, never a line for a part that is not (the print fingerprint).
      ...['dedication', 'epigraph', 'foreword', 'preface', 'acknowledgments'].filter((k) => partBody(k))
        .map((k) => `  ${k}: [\n${partBody(k)}\n],`),
      ...(part('review_request') ? [`  review: (title: ${markup(R().REVIEW.title)}, plain: ${str(R().REVIEW.title)}, body: [\n${reviewBody(title, pen)}\n]),`] : []),
      // E19: one line, only when References is in the file (the print fingerprints).
      ...(refs.length ? [`  references: (${refs.map((e) => `[${refEntry(e)}]`).join(', ')}${refs.length === 1 ? ',' : ''}),`] : []),
      ')',
    ];
    for (const [i, chapter] of model.chapters.entries()) {
      const c = { ...chapter, title: noCode(chapter.title), sections: chapter.sections.map((s) => ({ ...s, title: noCode(s.title) })) };
      const t = chapterTitle(c);
      const { label, toc } = chapterLabel(c, st);
      out.push('', `#chapter(label: ${label ? str(label) : 'none'}, title: ${markup(t)}, plain: ${str(t)}, toc: ${markup(toc)}, recto: ${recto})[`,
        chapterBody(c, st, extras.figures && extras.figures[i]), ']');
    }
    return `${out.join('\n')}\n`;
  }

  root.kdpFormatTypst = { escapeText, refEntry, str, inline, blockList, blocks, chapterTitle, chapterLabel, mainTyp };
})(globalThis);

/* ═══════════════════════════════════════════════════
   NicheInk · the Markdown grammar of the 08 print and EPUB builders (shared since G2 K16)
   /js/shared/md-grammar.js   (pure, no DOM; tested by tests/md-grammar.test.js)

   Read by js/format/md2typst.js (Print PDF) and js/format/epub.js (EPUB), so
   both read the writer's Markdown the same way. Only what was byte-identical in
   both files lives here; each builder keeps its own walker and output rules
   (Typst escapes and MARK in md2typst; XML_BAD, hrefOf and the XHTML escapes
   in epub). G3 K19: the DOCX (js/export-build.js) reads QUOTE, LINK, SAFE_URL,
   REAL_WEB and REAL_MAIL; the real-host link rule (LABEL, REAL_WEB, REAL_MAIL)
   moved here from epub.js as is.

   The object is frozen, so no file can swap a pattern. The patterns are not
   frozen: replace() and matchAll() must write lastIndex. Never call .test() or
   .exec() on a /g pattern here (CONTROL, LINK, BOLD, ITALIC): it keeps
   lastIndex between calls, and every reader shares the one object.
   tests/md-grammar.test.js fails on that.

   kdpMdGrammar.CONTROL        control characters (removed first; also our placeholders) /g
   kdpMdGrammar.HEADING        "# " to "###### " lines
   kdpMdGrammar.BULLET         "- ", "+ ", "* " lines
   kdpMdGrammar.NUMBERED       "1. " and "1) " lines
   kdpMdGrammar.QUOTE          "> " lines
   kdpMdGrammar.LINK           [text](url) /g
   kdpMdGrammar.SAFE_URL       an http(s) or mailto link the builders may link
   kdpMdGrammar.LABEL          a host or domain label (letters and digits, inner hyphens) (G3 K19)
   kdpMdGrammar.REAL_WEB       an http(s) URL with a real host, as typed (G3 K19: EPUB and DOCX)
   kdpMdGrammar.REAL_MAIL      a mailto URL with a real address, as typed (G3 K19: EPUB and DOCX)
   kdpMdGrammar.BOLD           **bold** (may hold one *italic* span) /g
   kdpMdGrammar.ITALIC         *italic* /g
   kdpMdGrammar.STAR, B_OPEN, B_CLOSE, I_OPEN, I_CLOSE   the placeholders
   kdpMdGrammar.normalize(md)      → text with \n line ends
   kdpMdGrammar.unescapeStart(t)   → "\- ", "\## ", "1\. " at a line start as the plain marker
   kdpMdGrammar.s0(v)              → v if it is a string, else ''

   The curly quotes (v4 Create image, Part 8b: moved here from epub.js as is, so there is ONE rule).
   Typst has its own copy inside, which print uses for the text of the book. The EPUB uses this one for all
   its text, the figures (js/figures/layout.js) for their labels, and the DOCX for the caption and alt text of a figure.
   kdpMdGrammar.smarten(tokens)    → the same tokens, their text with curly quotes (one paragraph)
   kdpMdGrammar.curl(text)         → one plain text with curly quotes, a paragraph of its own
═══════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F]/g;

  const HEADING = /^(#{1,6})[ \t]+(.*)$/;
  const BULLET = /^[ \t]*[-+*][ \t]+(.*)$/;
  const NUMBERED = /^[ \t]*([0-9]{1,9})[.)][ \t]+(.*)$/;
  const QUOTE = /^[ \t]*>[ \t]?(.*)$/;
  const LINK = /\[([^\]\n]+)\]\(([^()\s]+)\)/g;
  const SAFE_URL = /^(https?:\/\/[^\s"\\]+|mailto:[^\s"\\]+)$/i;
  // G3 K19 (from js/format/epub.js, as is): a link needs a real host (https) or a real address (mailto)
  // in the text as typed. The URL parser is no help here: it reads "https:///nohost" as the host "nohost".
  const LABEL = '[\\p{L}\\p{N}](?:[\\p{L}\\p{N}-]*[\\p{L}\\p{N}])?';
  const REAL_WEB = new RegExp(`^https?://(?:[^\\s/?#@]+@)?(?:\\[[0-9A-Fa-f:.]+\\]|${LABEL}(?:\\.${LABEL})*)(?::[0-9]{1,5})?(?:[/?#]|$)`, 'iu');
  const REAL_MAIL = new RegExp(`^mailto:[^\\s@/?#]+@${LABEL}(?:\\.${LABEL})+(?:\\?|$)`, 'iu');
  // As the editor (js/markdown-lite.js toHtml): bold first, then italic over
  // the result. Bold may also hold one *italic* span ("**a *b* c**").
  const BOLD = /\*\*(?=\S)((?:[^*]|\*(?=\S)[^*]*?\S\*)*?\S)\*\*/g;
  const ITALIC = /\*(?=\S)([^*]*?\S)\*/g;
  // Placeholders. CONTROL removes them from the writer's text first.
  const STAR = '\u0000';
  const B_OPEN = '\u0001', B_CLOSE = '\u0002', I_OPEN = '\u0003', I_CLOSE = '\u0004';

  const s0 = (v) => (typeof v === 'string' ? v : '');
  const normalize = (md) => String(md || '').replace(/\r\n?/g, '\n');
  /** "\- ", "\## ", "1\. " at a line start → the plain marker (as export-build.js). */
  const unescapeStart = (t) => String(t).replace(/^\\(#{1,6}|[-+])/, '$1').replace(/^([0-9]{1,9})\\([.)])/, '$1$2');

  /* ── Curly quotes (from js/format/epub.js, as is; v4 Part 8b) ── */

  const isNum = (c) => /\p{N}/u.test(c);
  const isAlpha = (c) => /\p{Alphabetic}/u.test(c);
  const isSpace = (c) => /\p{White_Space}/u.test(c);

  /**
   * Curly quotes, as Typst's smart quotes (Typst 0.14, lang en) for one
   * paragraph: an apostrophe after a letter, a prime after a number, close
   * the last open quote of the same kind, else open one. A quote right after
   * an ASCII digit in the same run of text stays straight (md2typst escapes it).
   * tokens: { text } and { br: true }; any other token is passed over. Writes t.text.
   */
  function smarten(tokens) {
    const stack = [];
    let before = ' ';
    const quote = (dbl) => {
      const top = stack.length ? stack[stack.length - 1] : null;
      if (isNum(before) && top !== dbl) return dbl ? '\u2033' : '\u2032';             // double / single prime
      if (!dbl && top !== false && isAlpha(before)) return '\u2019';                   // apostrophe
      if (top === dbl && !isSpace(before) && !'([{'.includes(before)) { stack.pop(); return dbl ? '\u201D' : '\u2019'; }
      if (stack.length < 32) stack.push(dbl);
      return dbl ? '\u201C' : '\u2018';
    };
    for (const t of tokens) {
      if (t.br) { before = '\n'; continue; }
      if (t.text == null) continue;
      const cs = Array.from(t.text);
      let out = '';
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i];
        let o = c;
        if ((c === '"' || c === "'") && !(i > 0 && /[0-9]/.test(cs[i - 1]))) o = quote(c === '"');
        out += o;
        before = o;
      }
      t.text = out;
    }
    return tokens;
  }
  const curl = (text) => smarten([{ text: String(text) }])[0].text;

  root.kdpMdGrammar = Object.freeze({
    CONTROL, HEADING, BULLET, NUMBERED, QUOTE, LINK, SAFE_URL, LABEL, REAL_WEB, REAL_MAIL, BOLD, ITALIC,
    STAR, B_OPEN, B_CLOSE, I_OPEN, I_CLOSE, normalize, unescapeStart, s0, smarten, curl,
  });
})(globalThis);

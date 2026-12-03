/* ═══════════════════════════════════════════════════
   NicheInk · the Markdown grammar of the 08 print and EPUB builders (shared since G2 K16)
   /js/shared/md-grammar.js   (pure, no DOM; tested by tests/md-grammar.test.js)

   Read by js/format/md2typst.js (Print PDF) and js/format/epub.js (EPUB), so
   both read the writer's Markdown the same way. Only what was byte-identical in
   both files lives here; each builder keeps its own walker and output rules
   (Typst escapes and MARK in md2typst; XML_BAD, the real-host link rule and
   the XHTML escapes in epub). The DOCX (js/export-build.js) does not read it.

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
   kdpMdGrammar.BOLD           **bold** (may hold one *italic* span) /g
   kdpMdGrammar.ITALIC         *italic* /g
   kdpMdGrammar.STAR, B_OPEN, B_CLOSE, I_OPEN, I_CLOSE   the placeholders
   kdpMdGrammar.normalize(md)      → text with \n line ends
   kdpMdGrammar.unescapeStart(t)   → "\- ", "\## ", "1\. " at a line start as the plain marker
   kdpMdGrammar.s0(v)              → v if it is a string, else ''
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

  root.kdpMdGrammar = Object.freeze({
    CONTROL, HEADING, BULLET, NUMBERED, QUOTE, LINK, SAFE_URL, BOLD, ITALIC,
    STAR, B_OPEN, B_CLOSE, I_OPEN, I_CLOSE, normalize, unescapeStart, s0,
  });
})(globalThis);

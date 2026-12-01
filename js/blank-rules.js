/* ═══════════════════════════════════════════════════
   NicheInk · [ ] blanks in a book part (E18 Part 4, designs 87 and 88)
   /js/blank-rules.js   (used by js/write-part-draft.js, js/book-write.js,
                         js/qc-rules.js and js/format-rules.js;
                         tested by tests/blank-rules.test.js)

   Pure, no DOM. A blank is text in square brackets that says what the author
   must still write, for example "[name]" or "[Add one sentence about your own
   experience.]". The rule is the plan's P-3, a copy of
   supabase/functions/generate/lib/blanks.ts (the parity test runs both on the
   same cases): 3 to 200 characters on one line, no nested brackets, never
   "[Verify: no source]" (the source mark), never a Markdown link "[text](url)",
   never an editor's mark from the allow-list ("[sic]", "[...]",
   "[emphasis added]"). "[T]he" (1 character) is not a blank.

   06 marks them and shows a bar, 07 lists them (part_blanks), 08 warns in the
   Ready box. None of them blocks anything (Q5).

   kdpBlanks.RE              → the P-3 pattern (g flag; use with matchAll)
   kdpBlanks.ALLOW           → the editor's marks that are not blanks
   kdpBlanks.find(md)        → [{ start, end, text }] in order, brackets in start..end
   kdpBlanks.count(md)       → how many
   kdpBlanks.list(md, n = 3) → "[name], [what they did], [group]": the first n
                                different blanks, each cut to 40 characters,
                                then ", and 2 more" when there are more
═══════════════════════════════════════════════════ */

(function (root) {
  const RE = /\[(?!Verify: no source\])([^\[\]\n]{3,200})\](?!\()/g;
  const ALLOW = ['sic', 'sic!', '...', '…', 'emphasis added', 'emphasis mine', 'italics added', 'italics mine'];
  const CUT = 40;

  function find(md) {
    const out = [];
    for (const m of String(md == null ? '' : md).matchAll(RE)) {
      const text = m[1];
      if (ALLOW.includes(text.trim().toLowerCase())) continue;
      out.push({ start: m.index, end: m.index + m[0].length, text });
    }
    return out;
  }

  const count = (md) => find(md).length;

  function list(md, n = 3) {
    const seen = [];
    for (const b of find(md)) if (!seen.includes(b.text)) seen.push(b.text);
    const shown = seen.slice(0, n).map((t) => `[${t.length > CUT ? `${t.slice(0, CUT - 1).trimEnd()}…` : t}]`);
    const more = seen.length - shown.length;
    return shown.join(', ') + (more > 0 ? `, and ${more} more` : '');
  }

  root.kdpBlanks = { RE, ALLOW, find, count, list };
})(globalThis);

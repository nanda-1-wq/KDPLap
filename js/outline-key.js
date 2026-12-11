/* ═══════════════════════════════════════════════════
   KDP Lab — Outline fingerprint (step 05, E9.2)
   /js/outline-key.js   (used by js/book-outline.js; tested by tests/outline-key.test.js)

   kdpOutlineKey(chapters, lockedAt) → 16 hex

   A short fingerprint (a plain hash, not a security feature) of what the AI
   outline check reads: the chapters in order with their ids, titles and
   objectives, each chapter's sections in order with their ids and titles,
   and the positioning lock time. Words, the Examples and Exercise boxes and
   the "Needs review" marks are left out: the AI does not judge them (owner,
   E9.2). The generate function saves the same key with each check
   (supabase/functions/generate/lib/outline_check.ts outlineKey); when the
   key of the outline on screen differs, the check is "Out of date".
   The hash is js/section-check-key.js's (kdpSectionCheckKey.hash), read at
   call time, so that file must be on the page too (G2 K18).
═══════════════════════════════════════════════════ */

(function (root) {
  const text = (v) => (typeof v === 'string' ? v.trim() : '');

  function outlineKey(rows, lockedAt) {
    const parts = [text(lockedAt)];
    for (const c of rows || []) {
      if (c.kind !== 'chapter') continue;
      parts.push([c.id, text(c.title), text(c.objective), ...(c.sections || []).map((s) => `${s.id}\u0003${text(s.title)}`)].join('\u0001'));
    }
    return root.kdpSectionCheckKey.hash(parts.join('\u0002'));
  }

  root.kdpOutlineKey = outlineKey;
})(globalThis);

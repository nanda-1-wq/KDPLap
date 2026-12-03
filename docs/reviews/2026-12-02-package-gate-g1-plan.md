# PACKAGE gate G1 plan: code review of 08 Format, 09 Cover, the 3 exports, `stock`

## Context
v2 built 08 Format (Print PDF, E13.2), EPUB and the Kindle preview (E13.3), 09 Cover (E16 to E16.3) and the
`stock` Edge Function. They were checked one Part at a time and never reviewed together. G1 is a read-only review in
the same shape as the PRODUCE gate G1 (`docs/reviews/produce-gate-g1.md`, Oct 15). Its findings feed G2 (clean-up)
and G3 (fixes). State check passed: main at 7bad59d, clean tree.

Rules for G1: no code, test, migration or design edits. No AI calls. No live account. No subagents. No design
PNG/HTML. Only files written: the notes file and the report (§3, §5), left uncommitted until the owner says so.

## 1. Areas, files and order (lines from `wc -l`, Dec 2)
Order: server first (trust boundary), then 08, then 09. Tests are read only for names and counts.

| # | Area | Files (lines) |
|---|---|---|
| A1 | `stock` function | `supabase/functions/stock/index.ts` 102, `handler.ts` 407, `lib.ts` 554; migrations `0031_stock.sql` 216, `0032_stock_reserve_my_layouts.sql` 271, `0033_stock_cleanup.sql` 38; client `js/cover/stock.js` 553, `js/supabase.js:1813-1820` |
| A2 | Data and AI for 08/09/exports | migrations `0025` 406, `0027` 599, `0029` 671, `0030` 729, `0034` 341, `0038` 165; `js/supabase.js:1506-1526`, `:1584-1666`, `:1679-1988`; `generate/lib/cover_blurb.ts` 203, `lib/stages.ts:654-680`, the `cover_blurb` entries in `lib/limits.ts` |
| A3 | Print engine and output | `js/format/files.js` 103, `typst-run.js` 273, `engine.js` 246, `engine-worker.js` 71, `md2typst.js` 257, `font-cmap.js` 141, `book.typ` 332, `droplet.typ` 605, `pdf-check.js` 383, `preview.js` 197; `tools/print-fingerprint.mjs` 73, `tools/check-format-cdn.mjs` 55 |
| A4 | 08 screen | `js/book-format.js` 1,476, `js/format-rules.js` 390, `js/format-export.js` 442; `css/app.css:3773-4124` |
| A5 | EPUB and Kindle preview | `js/format/epub.js` 623, `epub-check.js` 382, `kindle-preview.js` 324; `tools/epubcheck.mjs` 141; the Kindle rules in `css/app.css:3996-4124` |
| — | **STOP 1** (5 of 9 areas) | |
| A6 | Word export | `js/export-dialog.js` 582, `js/export-build.js` 299, `js/export-rules.js` 268; `css/app.css:3377-3526` |
| A7 | 09 model and rendering | `js/cover/model.js` 334, `geo.js` 125, `textlayout.js` 147, `shapes.js` 274, `names.js` 65, `remap.js` 82, `history.js` 62, `palettes.js` 71, `checks.js` 139, `layouts.js` 154, `font-catalog.js` 326, `fonts.js` 157, `flatten.js` 187, `render.js` 525, `save.js` 129, `bookdata.js` 70, `kindle.js` 51, `offline.js` 85 |
| A8 | 09 editor UI | `js/cover/editor.js` 1,555, `view.js` 644, `images.js` 736, `image-prep.js` 414, `shapes-ui.js` 246, `layers-panel.js` 217, `text.js` 189, `blurb.js` 167, `effects.js` 155, `preview.js` 138, `layouts-panel.js` 128, `picker.js` 122, `checks-drawer.js` 107, `multi.js` 79, `resize-note.js` 61, `narrow.js` 45; `css/cover.css` 908 |
| A9 | 09 export | `js/cover/typst.js` 169, `cover.typ` 57, `export.js` 264, `export-dialog.js` 398, `zip.js` 79; `icon-set.js` 1,039 (data: skim the shape only); `tools/cover-*.mjs`, `tools/check-cover-fonts.mjs` (build tools: skim) |
| — | **STOP 2** (draft report) | |

Shared helpers (`js/ui.js`, `js/book.js` rail and lock marks, the `js/supabase.js` session and fetch code) are read
only at the call sites the areas above use, found by grep.

## 2. Checklist per area (IDs used in the notes and the report)
Every area answers the questions that apply. A "no" or "unsure" becomes a finding or a test gap.

**S. Security**
- S1 Every table the area touches: RLS on, policy `user_id = auth.uid()`, write grants revoked where an RPC writes, every function `SECURITY INVOKER` (or `DEFINER` with a stated reason) and `search_path = ''`?
- S2 Every user string that goes into Typst (`md2typst`, `cover.typ` data), XHTML (`epub.js`, Kindle iframe), DOCX (`export-build.js`), SVG or `innerHTML` is escaped? Name the escape function and test one hostile title (`#`, `$`, `\`, `]`, `<`, `&`, `"`).
- S3 Every CDN file (Typst, fonts, pdf.js, docx, Supabase) is pinned to a version with a sha384 checked before use, and no fallback path skips the check?
- S4 No secret in the browser code; Pixabay and Unsplash keys read only from `Deno.env` in `stock`; no key or token in logs or error bodies?
- S5 CORS in `stock/index.ts`: allowed origin list, method list, preflight; same rule as `generate`?
- S6 Limits (page size, query length, picks per minute, month cap, bytes per upload, layouts per user) are server constants, never inputs (memory rule "RPC limits")? Every input validated with a clear error?
- S7 Storage: upload paths start with the user id, the bucket policy checks it, picked stock images are stored and served only to their owner, the cleanup (0033) cannot delete another user's file?

**O. Correct output**
- O1 The PDF uses the trim, margins and gutter from the Brief and 08 (one source of truth), and the preview is drawn from the same bytes as the download?
- O2 KDP print rules: bleed only where set, safe zone, gutter by page count, the cover spine from page count and paper, the barcode area left clear, minimum font size on the spine?
- O3 Fonts: every font the PDF and the EPUB use is embedded (and subset in the PDF); `font-cmap.js` catches a missing glyph before export?
- O4 EPUB: `tools/epubcheck.mjs` passes on a fixture book; `epub-check.js` 3 checks match their stated rule; nav, cover image and metadata present?
- O5 DOCX: styles, headings and parts in book order match 06; the same text as the PDF for the same versions?
- O6 Cover exports: print wrap PDF size = (2 × trim + spine + 2 × bleed) at 300 dpi; PNG and Kindle JPG sizes and color space (the Safari JPEG no-ICC finding) match KDP rules?
- O7 Export records (`recordPdfExport`, `recordEpubExport`, `recordCoverExport`) store the version ids and settings key that make the "Out of date" mark correct?

**P. Speed**
- P1 The Typst engine and fonts load once per page, in the worker, and the cache survives a second export?
- P2 A big book (about 80,000 words, 300 pages): the compile does not block the main thread; the preview pages render lazily?
- P3 The cover canvas redraws only on change (no redraw per mouse move without a frame cap); image prep runs once per picture?
- P4 No full re-read of the book on every settings change in 08 (debounce, cache key)?

**A. Accessibility**
- A1 Every clickable item at least 44 px, or a listed exception in CLAUDE.md §7?
- A2 Focus ring 2 px ink, 2 px offset (or a listed exception); focus is not lost after a dialog closes or a layer is deleted?
- A3 Every control has a label; icon buttons have `aria-label`; the canvas has a keyboard path for select, move and delete?
- A4 Progress and results ("Exporting", "Ready", errors) are announced (`aria-live`)?

**E. States**
- E1 Each screen has empty, loading or generating, error with retry, locked, and needs review / out of date? Match by state names to the design list, not by images.
- E2 A failed export, a CDN outage, offline, a lost picture and a stock rate limit each give a clear message and a retry, and keep the user's work?
- E3 No hardcoded colors, sizes or fonts outside `--cv-*` and the listed exceptions; brand colors not on app buttons?

**D. Dead code and duplication**
- D1 Exports, window globals, CSS rules and SQL columns with no reader (grep each)?
- D2 The same logic in two places (two zip writers, two Typst runners, two font loaders, 08 and 09 export dialogs, `supabase.js` fetch code)?
- D3 Files over about 1,000 lines with a clear seam to split?

## 3. Keeping the context small
- One area at a time. Inside an area: `grep -n` first (escape, `innerHTML`, `fetch(`, `sri`, `aria-`, `px`, `rpc(`), then reads of about 80 lines. Files over 400 lines are never read whole.
- After each area, append to `docs/reviews/package-gate-g1-notes.md` (untracked): the area id, the ranges read, each finding as a draft row (id K1, K2…, checklist id, file:line, scenario, fix, "unsure" mark), and "Area done".
- If the context is summarized or cleared, the next step reads only the notes file and goes on from the first area not marked done.
- No subagents. No design PNG or HTML files. Design state lists are taken from code comments and test names.

**Baseline (before A1, local only):** the `stock` Deno suite, the helper tests for cover, format, epub, export and
pdf (commands in `tests/README.md`), the SQL suite (`supabase/tests/sql/run.sh`, local cluster port 55433), the
browser suites `format`, `cover`, `export` (`tests/browser/run.sh`, run in the background), and EPUBCheck if Java is
present. The `*-real` and Safari tests need the network or Safari: listed as "not run" unless the owner asks.

## 4. The verifier session
A new Claude Code session, started after STOP 2. Prompt to paste:

```
Read CLAUDE.md first. Task: verify the PACKAGE gate G1 report. Read only: no code, test, migration or design
edits, no commits, no AI calls, no live account, no subagents, no design PNG or HTML files.
State check: cd ~/Desktop/KDPLap; git status -sb; git log --oneline -1. Expect main at 7bad59d. If not, STOP.
Input: docs/reviews/package-gate-g1.md. For every HIGH and MEDIUM finding:
1. Open each cited file:line (read at most 80 lines around it; grep for callers and tests).
2. Try to prove the finding wrong: a guard elsewhere, a test that covers it, a rule in CLAUDE.md or in a
   migration that makes it safe, or a line number that does not show what it says.
3. If a local test or EPUBCheck run would settle it, you may run an existing suite (tests/README.md). Do not
   write new tests.
4. Give a verdict: CONFIRMED (you traced the failure scenario in the code), PLAUSIBLE (the code allows it but you
   could not show it happens), or REJECTED (say what prevents it). Say if the severity is right.
Write docs/reviews/package-gate-g1-verify.md (do not commit) with:
- One line per finding: | ID | Claimed sev | Verdict | Sev agreed? (yes / should be X) | Evidence (file:line and
  one short reason) |
- A list of cited lines that were wrong or moved.
- Low findings: not checked, listed as "not verified".
Then STOP and report the counts (confirmed / plausible / rejected).
```

## 5. Report format (`docs/reviews/package-gate-g1.md`, same shape as PRODUCE G1)
1. Summary: counts by severity, the top 3 points, the baseline result.
2. Baseline table (suite, command, result) and "What was read" (in full / in part / not read).
3. Findings table: `| ID | Sev | Area | Check | File:line | Problem | Failure scenario | Suggested fix | Effort | Verify |`.
   Severity: high = security, data loss, money, or a file KDP would reject with no warning; medium = wrong output,
   a file that differs from the preview, clear cost or speed problem; low = edge case or clean-up.
   Effort S / M / L as in PRODUCE G1. Verify is filled from the verifier file.
4. Split: **G2 clean-up** (no behavior change: D1-D3, raw px, duplication; rule: all suites green, browser counts
   and print fingerprint unchanged) and **G3 fixes** (behavior change), with an order. REJECTED findings drop out;
   PLAUSIBLE ones go to G3 only with a test that proves them first.
5. Test gaps (one line each, tied to a finding).
6. G4 watch list: what the owner should look at in his own book walk-through (from medium findings marked "unsure").
7. Open questions for the owner.
8. Verifier result (counts and changes), added after the verify session.

## 6. Size and STOPs
- 9 areas, about 25,000 lines in scope (about 14,000 in the files read with grep and ranges, the rest data, tests
  and build tools skimmed).
- Time: baseline about 45 min (browser suites in the background); about 30 to 45 min per area; about 6 to 7 hours
  of work for G1 over 2 or 3 sessions, plus about 1 hour for the verifier.
- **STOP 1** after A5 (08 and the server done): notes file and a short count of findings so far. The owner may
  `/clear`; the next session resumes from the notes file.
- **STOP 2** after A9: the draft report. The owner starts the verifier session.
- **STOP 3** after the verifier: the report updated with verdicts, sent to the owner. Commit (on branch
  `claude/package-gate`) only on the owner's word. G2 and G3 plans are written only after that.

## Verification of this plan in practice
- The baseline numbers are recorded before any finding, so every finding is on green code.
- Every high and medium finding carries a verdict from a session that did not write it.
- `git status` at each STOP shows only the notes, report and verify files as untracked: no other change.

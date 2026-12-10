# PRODUCE gate 2, G1 plan: code review of 06 Write and 07 Quality Control (report only)

## Context
Since the first PRODUCE gate (Oct 15, `docs/reviews/produce-gate-g1.md`, E9 + E10), 06 and 07 grew a lot: book
parts and Also by (E17, E18), part AI drafts and Improve, blanks, References (E19), the Promise check (E14.5),
the QC groups. They were checked one Part at a time and never reviewed together. G1 is a read-only review in
the shape of the PACKAGE gate G1 (`docs/reviews/package-gate-g1.md`, `-verify.md`, plan `2026-12-02-…`).
State check passed: on `claude/roadmap-e21`, main at `dc9087d`, only untracked docs (no tracked change).

Rules: no app code, test, migration or design edits. No commits. No AI calls, no live account, never the owner's
account, never book 919ca117, never the Supabase CLI. No subagents. No design PNG or HTML. Files over 300 lines:
grep first, then reads of about 80 lines. Rule F1 (public repo): a HIGH security row stays out of any committed
report until G3 fixes it. No secrets, emails or account data in any file.

**File names (owner, Dec 10):** the old `produce-gate-g1.md` stays untouched. New files use `produce-gate-2-g1`.

## 0. Setup (first step after approval)
1. `git branch --list claude/produce-gate-2-g1` (checked Dec 10 in planning: empty, the name is free; check again),
   then `git switch -c claude/produce-gate-2-g1 main`. One simple command per call; no tracked changes in the tree.
2. Copy this plan by script: `cp ~/.claude/plans/pasted-content-id-1228-state-gentle-sparrow-of-b62585ef-ae2d-4506-aa9e-93c356b7fc78.md docs/reviews/2026-12-10-produce-gate-2-g1-plan.md` (untracked until the owner says commit).
3. Create `docs/reviews/produce-gate-2-g1-notes.md` (untracked, never staged) with a header and the area list.

## 1. Baseline (before B1, local only, counts into the notes file)
| Suite | Command | Expected |
|---|---|---|
| Deno helpers | `deno test --allow-read tests/` | 2,477 pass |
| generate | `deno test --allow-read=supabase/functions/generate supabase/functions/generate/` | 510 pass |
| SQL | `KDP_PG_PORT=55433 KDP_PG_DATA=<scratch>/kdplab-pg supabase/tests/sql/run.sh` | 3,668 pass |
| Browser sweep | scratch `sweep.sh` (shape in `docs/reviews/2026-12-09-e21-2-stop1.md:289`): every `tests/browser/<suite>/t*.js`, `t-shots*` skipped, run in the background | 141 files, 5,940 pass |

- No git stash or tree-moving git command while the sweep runs. Known flakes (`format/t-kindle`, `t-preview`,
  `outline/t-check` + "Leave site?" dialog trap): rerun alone, report both numbers.
- After the sweep: `git status`; restore any tracked file a test rewrote (known: T8,
  `docs/reviews/e16-stop9/73-locked-1024.png`, by `git restore`). Log every restore in the notes.

## 2. Areas, files and order (lines from `wc -l`, Dec 10)
Order: trust boundary first (data, server), then 06, then 07. Tests read for names and counts only.

| # | Area | Files |
|---|---|---|
| B1 | Data layer + RLS | `0035_book_parts.sql` 1,881 (parts, versions, drafts, also_by, part_suggestions, guards, RPCs `save_part_version`, `restore_part_version`, `copy_bio_to_about`, `set_also_by`, `book_parts_json`, `qc_json` :1724, `qc_inputs_key` :1780; export/format keys :1235-1700 by grep only, 08 is out of scope); `0036` 460; `0037` 248; `0038` 165 (parts bits: `format_parts_ok`, dropped also_by helpers); `0040` 494 (parts guards :100-300, `qc_rule_ok` :443, grants :474-494); **added:** `0028_quality_control.sql` tables and guards still live (`qc_runs`, `qc_dismissed`, `book_checks`, `qc_mark`; only `qc_json`, `qc_inputs_key`, `qc_rule_ok` were replaced later); `js/supabase.js` 680-1047 (sections + `parts`), 1240-1440 (generate, improve, sectionCheck, promiseCheck, kept findings), 1527-1583 (qc) |
| B2 | generate stages | `lib/part_improve.ts` 192, `part_draft.ts` 424, `promise_check.ts` 193, `blanks.ts` 52; `limits.ts` 559 (STAGES, models, BODY_BYTES, caps, error codes :300-330, parse :400-560); `stages.ts` 798 (the 3 stage entries); `index.ts` 642 (:110-140 readPartContext, :440-520 the 3 stages, usage insert, logs); `handler.ts` 190; `lib/common.ts`, `context.ts`, `numbers.ts` at call sites. Tests: `lib.part_draft_corpus`, `handler.part_*`, `handler.promise_check`, `lib.promise_check`, `test_fakes.ts` (names only) |
| B2b | Chapter stages, diff only (owner, Dec 10) | `git diff 4e8a123 main` hunks of `lib/section_write.ts`, `section_improve.ts`, `section_check.ts`, `context.ts` (+412/-208), checked against AI1-AI5 and S6 only |
| B3 | 06 editor core | `js/book-write.js` 2,155 (editor, save, Versions, Brief panel: grep seams), `js/autosave.js` 120, `js/write-checks.js` 897, `js/write-qc.js` 242, `js/word-diff.js`, `word-budget.js`, `section-check-key.js`, `finding-rules.js`, `text-checks.js` 584 (by grep); 06 rules in `css/app.css` (ranges by grep) |
| B4 | 06 book parts + Also by | `js/write-parts.js` 268, `js/write-also-by.js` 308; parts paths in `book-write.js` |
| B5 | 06 AI drafts + Improve + blanks | `js/write-generate.js` 872, `js/write-improve.js` 1,390, `js/write-part-draft.js` 405, `js/blank-rules.js` 54, `js/sse-read.js` 72, `js/usage-rules.js` 210; the `[ ]` highlight and amber bar in `book-write.js` and css |
| — | **STOP 1** | notes file + short count of findings so far |
| B6 | 07 free checks engine | `js/qc-rules.js` 743, `js/qc-lists.js` 312, `js/qc-glyphs.js` 59, `js/sentences.js` 147; `js/book-qc.js` 742 (run, save `qc_json` path) |
| B7 | 07 Promise, Mark as OK, Out of date, groups | `js/qc-promise.js` 504, `js/qc-promise-key.js` 45; `book-qc.js` (dismiss / Mark as OK, stale mark, the E17, E18, E19 groups); rail mark in `js/book.js` 581 (grep) |
| B8 | 05 read paths + shared helpers | `js/outline-key.js` 40, `js/outline-checks.js` 82, `js/book-outline.js` 1,457 (only what 06 and 07 read, by grep); `js/markdown-lite.js` 434 and `js/ui.js` at the call sites 06/07 use |
| — | **STOP 2** | draft report |

Out of scope: 08, 09, all exports, `stock` (PACKAGE gate). Not read: parked generators.

## 3. Checklist per area (same codes as PACKAGE G1, adapted to 06/07)
**S. Security**
- S1 RLS on, policy `user_id = auth.uid()`, write grants revoked where an RPC writes, `SECURITY INVOKER` (or `DEFINER` with a reason), `search_path = ''`, latest definition is the one checked (0028 → 0035 → 0036 → 0037 → 0040)?
- S2 Every user string into `innerHTML`, the editor, Versions diff, Checks list, QC list is escaped (name the function)?
- S3 CDN files pinned with sha384, no unchecked fallback?
- S4 No secret in browser code; no key, token or book text in logs or error bodies?
- S5 CORS and method rules in `generate` unchanged for the new stages?
- S6 Limits (body bytes, caps, per-user month budget, parts count, also_by entries) are server constants, never inputs (rule "RPC limits")? Every input validated with a clear error?
- S7 Guards: owner, book, part and version match; a user cannot apply another user's suggestion or draft; base version conflict is checked?
  The write RPCs and paths S7 checks, each at its **latest** definition (found by grep, Dec 10):
  - `apply_part_suggestion` (first 0035:826, redefined 0036:178, **latest 0037:12**)
  - `apply_part_draft` (first 0036:309, **latest 0037:135**)
  - the 0037 typed-draft delete (E18.1 L3): `delete from book_part_drafts` at 0037:124 and :239, which now deletes only a blank draft or the text the check saw
  - `qc_mark` (**latest 0028:751**, not redefined)
  - the dismiss path (Mark as OK): `qc_dismissed` policies 0028:496-509 and `qc_dismissed_guard` 0028:518 (latest 0028); its `qc_dismissed_rule_check` constraint was replaced in 0035:1719, 0036:451 and **latest 0040:465**; client `dismissQcIssue` / `undismissQcIssue` `js/supabase.js:1556-1583`
  - also `save_part_version`, `restore_part_version`, `copy_bio_to_about`, `set_also_by` (0035, not redefined)

**O. Correct output**
- O1 Never overwrite writing: every save, restore, Improve, Accept and draft pick makes a new version (CLAUDE.md §6)?
- O2 Locked Positioning and "Needs review" flow into 06 and 07 correctly; drift check flags reach the user?
- O3 `qc_inputs_key` / Promise key change exactly when their inputs change (Out of date neither missed nor false)?
- O4 Mark as OK survives what it should and resets when the text changes?
- O5 Word counts, `[ ]` blank detection and Verify flags agree between 06, 07 and the server (`blanks.ts` vs `blank-rules.js`, `limits-parity`)?
- O6 Partial text of a failed or stopped generation is kept as a version (CLAUDE.md §5)?
- O7 Also by and About the author: only facts the user entered, book order correct?

**P. Speed**
- P1 Autosave debounced; no save per keystroke; no full book re-read per keystroke.
- P2 07 free checks on an 80,000-word book do not block the main thread too long.
- P3 Versions list and diff load lazily; no N+1 RPC loops.
- P4 No duplicate fetch of the same data on step load (06 and 07).

**A. Accessibility**
- A1 44 px or a CLAUDE.md §7 exception (editor 4 px ring, Improve 2 px, amber Checks count).
- A2 Focus ring 2 px ink, 2 px offset; focus not lost after a dialog closes, a version restores or an item is marked OK.
- A3 Labels and `aria-label` on icon buttons; the amber bar and highlights are not color only.
- A4 Generating, saved, errors and check results announced (`aria-live`).

**E. States**
- E1 Each screen: empty, loading or generating, error with retry, locked, needs review / out of date.
- E2 A failed save, offline, a conflict (base version moved), a failed AI call keep the user's text and offer a retry.
- E3 No hardcoded colors, sizes or fonts; functional colors with icon and word.

**D. Dead code and duplication**
- D1 Exports, globals, CSS rules, SQL columns or functions with no reader.
- D2 Same logic twice (section vs part save paths, two blank rules, two key builders).
- D3 Files over about 1,000 lines with a clear seam (`book-write.js`, `write-improve.js`, `0035`).

**AI. New block (B2, B2b, and the client side in B5, B7)**
- AI1 Book data stays inside its prompt tags, escaped; user text cannot act as instructions.
- AI2 No drop rule or shape rule can be got around; the corpus tests cover each rule (part_draft has a corpus; part_improve and promise_check: check).
- AI3 Usage counted only on success; failed, dropped and server-stopped calls not counted; user stop counts tokens.
- AI4 No model text reaches any log line; do marker-word tests exist for each stage?
- AI5 Limits checked before any AI call; no limit comes from the browser.

## 4. Keeping the context small, and resume
- One area at a time: `grep -n` first (`innerHTML`, `rpc(`, `aria-`, `px`, `console.`, `insert into`, `security`), then ~80-line reads.
- After each area append to the notes file: area id, ranges read, draft rows (K1…, check id, file:line, scenario, fix, "unsure"), "Area done".
- After `/clear`: read only the notes file and go on from the first area not marked done.

## 5. Report `docs/reviews/produce-gate-2-g1.md` (PACKAGE G1 shape)
1. Summary: counts by level, SEC-HIGH count, top 3, baseline result.
2. Baseline table and "What was read" (in full / in part / not read).
3. Findings: `| ID | Sev | Area | Check | File:line | Problem | Failure scenario | Suggested fix | Effort | Verify |`.
   high = security, data loss, money, or text KDP would reject with no warning; medium = wrong output, a mark that lies, clear cost or speed; low = edge case or clean-up.
4. Split G2 clean-up (no behavior change; all suites green, counts unchanged) / G3 fixes (with order). REJECTED drop out; PLAUSIBLE go to G3 only with a proving test first.
   **G2 extras (listed, not fixed):** E21 later list (I2 soft-mask bake blank; I6 ops cap checked late; unequal crop-mark margin message; dead line `js/cover/import-map.js:398`; summary "0 pictures" vs net note "1 picture"; `t-shots6` "no mock errors" old failure; I5 per-user asset cap stays v3; sources `docs/reviews/2026-12-08-e21-security.md` and the E21.2 STOP files). Topic Lab note: fix batch 2 item 3, `docs/reviews/2026-10-27-e12-fix-batch-2-plan.md:178` ("imported value kept next to a manual edit", postponed to v2, D9): described in the report and **marked "small feature, not a clean-up"**, so the owner can move it to G5.

Report section numbers (fixed):
- §5 Test gaps (one line each, tied to a finding).
- §6 G4 watch list for the owner's walk-through.
- §7 Owner questions.
- §8 Verifier result (added at STOP 3).

## 6. Verifier (new session after STOP 2, read only)
Prompt saved in the report's appendix and the notes: read CLAUDE.md; state check (`claude/produce-gate-2-g1`, main `dc9087d`);
for every HIGH and MEDIUM open each cited file:line (~80 lines), grep callers and tests, try to prove it wrong,
may run existing suites, no new tests; verdict CONFIRMED / PLAUSIBLE / REJECTED with severity agreement; spot-check
5 LOW; list cited lines that were wrong; write `docs/reviews/produce-gate-2-g1-verify.md` (not committed); STOP.

## 7. STOPs and time
- **STOP 1** after B5: notes + short count. Owner may `/clear`.
- **STOP 2** after B8: draft report. Owner starts the verifier.
- **STOP 3** after the verifier: report updated with verdicts. Nothing committed; commit only on the owner's word and only after Claude chat's review, under F1.
- Time: baseline ~45 min (sweep in background), ~30-45 min per area (B2b ~45 min), ~7 hours over 2-3 sessions, verifier ~1 hour.

## Verification
- Baseline counts recorded before any finding, so every finding is on green code.
- Every HIGH and MEDIUM carries a verdict from a session that did not write it.
- At each STOP `git status` shows only untracked review files (notes, report, verify, plan copy) and no tracked change.

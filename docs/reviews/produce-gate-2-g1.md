# PRODUCE gate 2, G1: code review of 06 Write and 07 Quality Control

Status: **Final (STOP 3, Dec 10). Verified.** Written on `claude/produce-gate-2-g1` (from main `dc9087d`). Not committed.
Read only. No code, migration, test or design file changed. No AI call, no live account, no Supabase CLI.
Plan: `docs/reviews/2026-12-10-produce-gate-2-g1-plan.md`. Working notes: `docs/reviews/produce-gate-2-g1-notes.md`
(local only, not tracked). The Oct 15 report `docs/reviews/produce-gate-g1.md` stays untouched.

## 1. Summary

- **17 findings: 0 high, 0 medium, 17 low. SEC-HIGH: 0.** (18 rows were written; the verifier rejected K3, which
  stays in §3 struck through and leaves the counts.) No security finding: RLS on every part table with
  `(select auth.uid())` policies, write grants revoked where an RPC writes, every function `SECURITY INVOKER` with
  `search_path = ''` (one definer with a reason), limits as server constants, every user string escaped in 06 and 07,
  and all prompt data inside escaped tags. Rule F1 needs no hold-back.
- **Top 3:**
  1. **K17:** old Mark as OK rows (their text changed) stay in `qc_dismissed`, count toward the 500-per-book cap,
     and are never shown. A long-edited book can reach "You marked 500 issues as OK… Undo one first." with no row
     left to undo.
  2. **K2:** `save_part_version` deletes the part's typed draft without checking what it holds (E18.1 fixed only the
     two apply RPCs; restore is guarded by `unsaved_draft`). Two tabs on one part: the other tab's unsaved text loses
     its draft row and lives only in that tab until its next autosave.
  3. **K1:** `qc_inputs_key` has no pen name, but the missing-character rule reads it. Rename the pen name in Pen
     Names to one the print font lacks: 07 stays "current" and shows no issue until a re-run (rare; 08 still checks
     the characters itself).
- **K9 timed (owner ask):** one 06 Checks refresh on an 80,904-word, 25-section book takes **17.8 ms median, 20.0 ms
  max** in the suites' Chromium (Apple M4). Under 50 ms: **K9 stays low.** The same harness found **K15**: the 07 run's
  first chunk blocks the page about 117 ms in one piece.
- Baseline: all green and equal to the plan (Deno 2,477; generate 510; SQL 3,668; browser sweep 141 files, 5,940).

- **Verifier (STOP 3, new session, §8):** 16 rows checked: 14 CONFIRMED (K1, K6, K15 narrowed), 2 split (K2 save
  only, K12 bold and italic only), 1 REJECTED (K3). No level change. 9 wrong cites, all fixed below.
- **Owner answers (Dec 10):** all as advised (§7).

Counts by area: B1 2 · B2 4 · B2b 0 · B3 3 · B4 1 · B5 1 · B6 3 · B7 2 · B8 1.

## 2. Baseline and what was read

### Baseline (Dec 10, before B1)
| Suite | Command | Result |
|---|---|---|
| Deno helpers | `deno test --allow-read tests/` | 2,477 pass, 0 fail |
| generate | `deno test --allow-read=supabase/functions/generate supabase/functions/generate/` | 510 pass, 0 fail |
| SQL | `KDP_PG_PORT=55433 KDP_PG_DATA=<scratch> supabase/tests/sql/run.sh` | 3,668 pass, 0 fail |
| Browser sweep | scratch `sweep.sh`, every `tests/browser/<suite>/t*.js`, `t-shots*` skipped | 141 files, 5,940 PASS, 0 FAIL, 0 ERR |

No flake on the first run. The sweep rewrote T8 `docs/reviews/e16-stop9/73-locked-1024.png`; restored with
`git restore`. After it `git status` showed no tracked change.

### What was read
- **In full:** `lib/part_improve.ts`, `lib/promise_check.ts`, `lib/blanks.ts`; `0037`; the B2b hunks of
  `git diff 4e8a123 main` (`section_write.ts`, `section_improve.ts`, `section_check.ts`, `context.ts`);
  `js/autosave.js`, `js/qc-rules.js`, `js/sentences.js`, `js/qc-glyphs.js`, `js/qc-promise-key.js`,
  `js/outline-key.js`, `js/ui.js`.
- **In part (ranges in the notes):** `0035` (tables, RLS, guards, part RPCs, also_by, `qc_json`, `qc_inputs_key`,
  grants), `0036` and `0040` (by grep and scripted diff), `0028` (qc_dismissed, `qc_mark`); `js/supabase.js` (parts,
  qc); `lib/stages.ts`, `limits.ts`, `index.ts`, `handler.ts`, `common.ts`; `js/book-write.js`, `write-checks.js`,
  `text-checks.js`, `write-also-by.js`, `write-parts.js`, `write-generate.js`, `write-improve.js`,
  `write-part-draft.js`, `blank-rules.js`, `export-rules.js`, `book-qc.js` (most of it), `qc-promise.js` (status,
  run loop, every HTML line), `qc-lists.js` (by grep), `book.js` (rail mark), `book-outline.js` (by grep),
  `markdown-lite.js` (escape and `toHtml`), `outline-checks.js` (header); `css/app.css` (06/07 rules by script).
- **By name only (not read):** `js/write-qc.js` (escape grep only), `word-diff.js`, `word-budget.js`,
  `section-check-key.js`, `finding-rules.js`, `usage-rules.js`, `sse-read.js`; tests (names and counts).
- **Out of scope:** 08, 09, all exports, `stock`, the parked generators.

## 3. Findings

high = security, data loss, money, or text KDP would reject with no warning; medium = wrong output, a mark that
lies, clear cost or speed; low = edge case or clean-up. "Verify" gives the verifier's verdict (§8); the rows below
carry the verifier's narrowing and corrected cites.

| ID | Sev | Area | Check | File:line | Problem | Failure scenario | Suggested fix | Effort | Verify |
|---|---|---|---|---|---|---|---|---|---|
| K1 | low | B1 | O3 | `supabase/migrations/0035_book_parts.sql:1780`, `js/qc-rules.js:555` | `qc_inputs_key` has no pen name; the missing_char rule reads `book.pen_name` (bookTitles). A switch to another pen name with About on and Final is covered: the trigger `books_pen_about_draft` (0035:577-597) moves About to Draft, and part status is in the key. The gap is a pen name renamed in Pen Names (same id), or a switch while About is off or not Final. 08 checks the pen name's characters itself (`js/book-format.js:194-213`), so no PDF goes out with a missing glyph and no warning. | Rename the pen name in Pen Names to one with a character the font lacks: 07 stays current with no issue; the reverse keeps an old issue. | Add `pn.name` (left join `pen_names`) to the key. | S | CONFIRMED, narrowed; low (not medium). |
| K2 | low | B1 | O1/E2 | `0035_book_parts.sql:685`, `:701` (save); `0019:81`, `:101` (sections) | The typed-draft delete in `save_part_version` is unconditional (`:685` same-text path, `:701`); E18.1 (0037) made only the two apply RPCs delete just what they checked. Sections have the same lines (`0019:81`, `:101`). Restore is guarded: `restore_part_version` raises `unsaved_draft` first when the draft differs (`:738-739`), so its delete at `:743` only removes a draft equal to the saved text (`supabase/tests/sql/t0035.sql:161`). | Tab B types (draft row), tab A saves the part: B's draft row is gone; lost if B closes before its next autosave. | Save only, parts and sections: the E18.1 pattern, delete only when the draft equals what was saved. Restore needs no change. | S | CONFIRMED (save) / REJECTED (restore); low. |
| ~~K3~~ | ~~low~~ | B1 | D2 | `0035_book_parts.sql:988` | ~~`has_draft` compares with `btrim`; the RPCs compare exactly.~~ | ~~A draft that differs only in edge spaces shows no unsaved mark in 08 while Restore refuses with unsaved_draft.~~ | ~~One compare rule (exact).~~ | ~~S~~ | **REJECTED, dropped, not counted.** The reader was the wrong way round: 08 never reads `has_draft`; its only reader is 06 (`js/book-write.js:163`, `partWords`, a word-count fallback where a trimmed compare is right; `:390` sets it from the real draft when the part opens). The failure cannot happen. |
| K4 | low | B2 | AI2 | `supabase/functions/generate/lib.part_improve.test.ts:44-75` | No corpus for the part_improve About rule (2 planted examples) or the C4 blank drop; promise_check has a shape rule only and no corpus. | A reworded About reply that slips a credential past `factsNotIn` is not caught by a fixture. | A corpus file like `lib.part_draft_corpus` (10-15 replies). | M | Not checked (G2, tests only). |
| K5 | low | B2 | O3 | `lib/promise_check.ts:88-90`, `:98`, `:151` | `promiseKey` has no section titles, but the prompt sends them and `promiseKnown` reads them. | Rename section 2.1 to a title with a new number: the Promise row stays current. | Add the titles (server, `js/qc-promise-key.js`, parity fixture). | S | CONFIRMED; low. 07's own key has the titles, so only the Promise row stays current. |
| K6 | low | B2 | AI2/D2 | `lib/promise_check.ts:185-189` | A promise reply with a blank or no-letter reason (`:188-189`) is `ai_unavailable`; N3 made the same case `ai_bad_shape` with a reason word for part_draft and cover_suggest. The log has no reason, so a prompt problem looks like an outage. A bad verdict cannot reach the rule: every stage asks for `output_config.format = { type: "json_schema" }` (`lib/stages.ts:768`), so the enum blocks it. Linked to the parked **N3 Q2** (true wrong-form words for the other AI steps): the N3 owner answer Q2 kept part_improve and every other stage out of scope on purpose (`docs/reviews/2026-12-02-n3-plan.md:58`, `:102`). | The model returns a blank reason: the log says only "provider result ai_unavailable". | Reopen N3 Q2 for promise_check: `ai_bad_shape` + reason word (owner Q4). | S | CONFIRMED, narrowed (blank reason only); low. Scope choice. |
| K7 | low | B2 | S7/E1 | `lib/stages.ts:411-418` | part_improve does not check `part.enabled` (`check` from `:411`; part_draft does, `:495`). | A stale 06 tab improves a part turned off in another tab: tokens spent on a part not in the book. | `if (!part.enabled) return { fail: "part_off" }`. Needs 06 words for `part_off`: 06 keeps an off part open while it has unsaved text (`js/book-write.js:289`) and `save_part_version` saves an off part, so the refusal can reach a writer mid-edit in their own tab. | S | CONFIRMED; low. |
| K8 | low | B3 | A2 | `js/book-write.js:490-514`, `:1761`, `:1677` (Compare) | After Restore in the Versions list or in the Compare dialog, `openTarget` redraws and nothing takes the focus; the pressed button is gone (the dialog closes). | Keyboard user restores v1 from the list or v2 from Compare: focus on body. The next Tab goes to the side panel's Versions tab (Chromium keeps the focus start point), not to the next control. | Focus the editor or the new top Versions row after the redraw, for both paths. | S | CONFIRMED (scratch browser check, both paths); low. |
| K9 | low (timed) | B3 | P2/P3 | `js/write-checks.js:97-100`, `js/text-checks.js:387-397` | Every Checks refresh rebuilds the sentence keys of all other sections (bookRepeats), no memo for the others side. | Timed: 17.8 ms median, 20.0 ms max per typing pause on 80,904 words (§3.1). Under 50 ms. | Build the others index once per `others.seq` (G2). | S | CONFIRMED (raw timings match); low. |
| K10 | low | B3 | E3 | `css/app.css:3082` (32px), `:3331` (4px) | Raw px equal to a token in 06 rules (same class as PACKAGE G2 Part 4b). | None at runtime; token drift later. | `--space-8`, `--space-1`. | S | Not checked (G2). |
| K11 | low | B4 | O7/E1 | `js/write-also-by.js:47`, `:51`, `:57` | Old ticks whose pen name no longer matches (`valid === false`) are sent back on every save and count toward the cap of 20, but no screen shows them. | 18 ticks, the pen name changes: 0 shown, 2 typed titles get "Also by lists at most 20 books. Remove one" with 2 rows on screen. | Show them in an "Other pen name" group with Remove, or leave them out of the cap. | S | CONFIRMED; low. |
| K12 | low | B5 | O5 | `js/write-part-draft.js:69-77` | The draft card marks blanks on the HTML, one text piece at a time, so a blank with bold or italic inside is not marked; the editor, 07 and the server count it on the Markdown. (`&` and `<` stay in one text piece and are marked; only a blank near the 200-character cap of `kdpBlanks.RE` can be pushed past it by the entities.) | "[Add **one** sentence about you.]": no mark on the card; after Accept the editor says "1 blank to fill". | Bold and italic only: mark on the Markdown with a map (as `paintBlanks`). | S | CONFIRMED (bold, italic) / REJECTED (`&`, `<`); low. |
| K13 | low | B6 | E1/D1 | `js/book-qc.js:386-389`, `js/qc-rules.js:400-430` | The "SOURCES NAMED IN THE TEXT" card shows only its title and note. The run builds the list (up to 50 citations with sections) and saves it in every run; the screen reads only its length (group 2 chip, `:266`). Design 53 draws the card with its title and note only (`design/screens/53-step07-qc-results.html:146-147`), so the code matches the approved design: an owner question, not a defect. | 5 sources named: the card lists none; the writer cannot see which. | List the citations (esc, cut, "and N more"), small design first (owner Q1). | S | CONFIRMED (fact); low, owner question. |
| K14 | low | B6 | O4/A4 | `js/qc-rules.js:172`, `:193`, `:666`, `:687-688` | Some items share one (rule, key): same_paragraph and same_sentence across sections, and leftover, web_link, emoji, verify_mark repeats inside a section. One Mark as OK hides all of them, but `verdict()` counts `marked` by unique key. | 3 copies of one link in 3.2: Mark as OK hides 3 rows; the side card and verdict say 1 marked. | Keep one mark for all places; say "all N places" in the OK line and fix the count words (owner Q2). | S | CONFIRMED; low. |
| K15 | low | B6 | P2 | `js/qc-rules.js:587-593` | The 07 run's first chunk (read + `T.check` of every section) has no yield: 116.9 ms median, 128.9 ms max on an M4 (§3.1); the other chunks are 35 ms or less. | Run checks on a long book on a slower laptop: the page freezes several hundred ms before the progress box paints. | Yield every few sections or each ~20 ms inside group 0. | S | CONFIRMED, narrowed: the box shows only after 300 ms on purpose (`SHOW_AFTER`, `js/book-qc.js:42`); a slower machine still delays it past that. Low. |
| K16 | low | B7 | A2 | `js/book-qc.js:650-651`, `:448-450` | Undo in the side card sends focus to the row's Mark as OK, which may be in a closed group (`hidden`); focus falls to the page. `t-ok.js:52-56` has no focus check. | Group 2 open, Undo of a group 5 mark from the side card: focus on body. | Open that group first (`chosen[g] = true`), or focus the side card heading. | S | CONFIRMED (scratch browser check: group open lands on Mark as OK, group closed on body); low. |
| K17 | low | B7 | O4/E2 | `0028_quality_control.sql:550`, `:488`; `js/book-qc.js:621-622`, `:377` | Mark as OK rows whose key no longer matches stay ("harmless", 0028 comment), count toward the 500 cap, and are never listed. Keys with a version id orphan a row on every new version. | A long-edited book reaches 500: "Undo one first" while the side card shows 3 marks. | G3: reword the error only (owner Q3). A side-card line "N older marks no longer match · Clear them" goes to G5 if wanted. | S | CONFIRMED; low. |
| K18 | low | B8 | D2 | `js/outline-key.js:27-36`, `js/section-check-key.js:28`, `js/book-research.js:111` | The same 64-bit hash is written out three times in the browser (server twins too). | A change to one copy makes one screen's Out of date disagree with the server; parity tests guard pairs, not the three copies. | Call `kdpSectionCheckKey.hash` at call time (book.html loads it at `:78`, after `:65` and `:70`: move it up or read it lazily). A lazy call needs `tests/outline-key.test.js` to import `js/section-check-key.js` too (a test edit G2 names). | S | CONFIRMED; low, G2. |

Notes, not findings: `js/book-write.js` (2,155 lines; next seam: Versions + Compare `:1599-1710`) and
`js/write-improve.js` (1,390; Fix major queue `:940-1180`) are D3 candidates. The copyright page counts as the
disclaimer (owner Q10, `js/book-format.js:39`), so the disclaimer rule skips when it is on: by design.

### 3.1 K9 and P2 timing (Dec 10, scratch only)
Harness `/private/tmp/claude-501/s/506295413978/scratchpad/k9/k9.js` (full text in the notes), `playwright-cli`
run-code in its own session (closed after), HeadlessChrome 158, Apple M4. The 11 app scripts are fetched from the
local server and run in the app's order. Fixture (seeded, made-up words, no real text): 25 sections (Introduction,
8 chapters, Conclusion), 80,904 words, 4,346 sentences, headings, lists, abbreviations, percents, Verify marks, 40
sentences shared across sections. The open section has 3,228 words; the 24 others are 500,702 characters.

| Measure (10 runs) | Median ms | Max ms |
|---|---|---|
| **06 Checks refresh with others (K9)** | **17.8** | **20.0** |
| bookRepeats only | 16.0 | 16.9 |
| Checks refresh, no others | 1.6 | 2.0 |
| sentence keys of the 24 others only (what a memo saves) | 14.8 | 15.4 |
| 07 run total (79,935 words, 199 items) | 153.2 | 177.0 |
| **07 longest chunk between yields (the first, K15)** | **116.9** | **128.9** |

## 4. Split: G2 clean-up and G3 fixes

Final, after the verifier (§8) and the owner's answers (§7). G3 = K1, K2, K5, K6, K7, K8, K11, K12, K13, K14, K15,
K16, K17. G2 = K4 (tests), K9, K10, K18, plus the E21 later list. G5 = the Topic Lab item. K3 is dropped.

**G2 clean-up** (no behavior change; rule: all suites green, counts unchanged), in order:
1. K18: one hash for the browser (keep the fixtures). Names the test edit: `tests/outline-key.test.js` also imports
   `js/section-check-key.js`.
2. K10: tokens for the two raw px.
3. K9: memo the others index per `others.seq` (output unchanged; existing Checks tests hold it).
4. K4 (tests only): the part_improve corpus (About rule, C4 blank drop) and a promise_check corpus. These land
   before the G3 `generate` deploy.
5. Optional, not a K row, only on owner word: D3 seams (Versions + Compare out of `book-write.js`; the Fix major
   queue out of `write-improve.js`).

**G2 extras (the E21 later list, listed, not fixed):**
- E21 later list (sources `docs/reviews/2026-12-08-e21-security.md`, the E21.2 STOP files): I2 soft-mask bake not
  proven (needs a new fixture); I6 ops cap checked after pdf.js builds the whole list; the unequal crop-mark margin
  message; the dead line cited as `js/cover/import-map.js:398` (the E21.2 mapper change moved lines; find it again
  before G2); the summary "0 pictures" vs the net note "1 picture"; `t-shots6` "no mock errors" old failure;
  I5 per-user asset cap stays v3.
**G5 (owner Q7):** Topic Lab, fix batch 2 item 3 (`docs/reviews/2026-10-27-e12-fix-batch-2-plan.md:178`, postponed
to v2, D9): typing a count makes it Manual and the imported value is lost from view; the plan keeps the imported
number next to the manual one, recomputed from the saved import books. A small feature, not a clean-up. Also in G5
if wanted: the K17 "Clear old marks" side-card line (owner Q3).

**Later list (owner Q8):** `js/ui.js:53` network line (§6).

**G3 fixes** (behavior change), in order:
1. K17: reword the 500-cap error only (owner Q3).
2. K2: part save deletes only the draft it saw (`0035:685`, `:701`), and the section twin (`0019:81`, `:101`), in
   one migration. Restore stays as is (guarded by `unsaved_draft`).
3. K1: pen name in `qc_inputs_key` (same migration as K2; owner Q5).
4. K5 section titles in the promise key (owner Q5), K6 `ai_bad_shape` + reason word for promise_check (owner Q4),
   K7 `part.enabled` in part_improve with planned 06 words for a `part_off` refusal while an off part is still open
   with unsaved text: one `generate` deploy. K4's corpus (G2) lands first; the promise_check log marker test (T4)
   comes with K6.
5. K15: yields inside the 07 first chunk (owner Q6).
6. K8, K16: focus after Restore (the Versions list and the Compare dialog) and after a side-card Undo.
7. K13: list the sources, small design first (owner Q1). K14: one mark for all places, fix the count words
   (owner Q2).
8. K11 hidden Also by ticks; K12 draft card blank marks, bold and italic only.

K3 is REJECTED and dropped (it was G3 item 9). PLAUSIBLE rows: none.

## 5. Test gaps
- T1 (K8): no browser test checks the focus after Restore from Versions or from the Compare dialog.
- T2 (K16): `tests/browser/qc/t-ok.js:52-56` presses the side-card Undo with no focus check.
- T3 (K4): no reply corpus for part_improve (About rule, C4 blank drop) or promise_check.
- T4 (K6, AI4): no log-capture marker test for promise_check (it logs codes only today).
- T5 (K2): no SQL test that a part save keeps a draft typed after the saved text (holds after the verifier; restore
  is already proven by `supabase/tests/sql/t0035.sql:161`).
- T6 (K1, K5): no key test that a pen name rename (07) or a section rename (Promise) marks out of date.
- T7 (K15): the Deno test "a 120,000-word book runs in under 1 s" times the whole run, not the longest chunk.
- T8 (K17): no SQL test of the 500 cap with rows whose keys no longer match.
- T9 (K12): no test of the draft card marks for a blank with bold or italic inside.
- T10 (K11): no test of hidden Also by ticks against the cap of 20.

## 6. G4 watch list (the owner's walk-through; the owner drives, numbers read back)
- Press Run checks in 07 on the real book: does the page stop for a moment before the progress box (K15)?
- Mark as OK on a link or sentence found in several places: does the count match what hid (K14)?
- The "Sources named in the text" card: is it what you expect (K13)?
- Restore a version with the keyboard, and Undo a mark from the side card with another group open: where is the
  focus (K8, K16)?
- After a pen name rename in Pen Names, or a switch: 07 status and the Also by list (K1, K11).
- A part draft with bold inside a [ ] blank (K12).
- Out of scope, seen in B8: `js/ui.js:53` says "This try was not counted" after a network error; a lost connection
  on a JSON call may have reached the server and been counted (CLAUDE.md §5). Only 01-05, pen names and topic import
  use it; 06 and 07 have their own lines. Owner Q8: to a later list, not G2 or G3.

## 7. Owner questions
- **Q1 (K13):** the "Sources named in the text" card: A) list the citations found, with "and N more" (advised), or
  B) drop the card and keep the group 2 chip?
- **Q2 (K14):** one Mark as OK for a text found in several places: A) keep "one mark hides all places" and fix the
  words and counts (advised), or B) one mark per place (key change, a migration of old marks)?
- **Q3 (K17):** old marks that no longer match: A) a side-card line "N older marks no longer match · Clear them"
  (advised, no migration), B) the cap counts only rows that match the last run (migration), or C) leave it (500 is far)?
- **Q4 (K6, N3 Q2):** reopen N3 Q2 for promise_check only (it has a shape rule), in G3 with K5 and K7 in one
  `generate` deploy (advised), or keep it parked?
- **Q5 (K1, K5):** fix both "current" gaps in G3 (advised: K1 rides with K2's migration, K5 with the deploy in Q4),
  or leave them low?
- **Q6 (K15):** fix the 07 first chunk in G3 (advised, small), or first watch it on your machine in G4?
- **Q7:** move the Topic Lab item to G5 as a small feature?
- **Q8:** the `ui.js` network line (outside 06/07): add it to a later batch?

### Owner answers (Dec 10, "all as advised")
- **Q1 (K13):** A. List the sources found, with "and N more". A small design comes first.
- **Q2 (K14):** A. One mark for all places; fix the count words.
- **Q3 (K17):** G3 only rewords the 500 error. The "Clear old marks" side-card line goes to G5 if wanted.
- **Q4 (K6):** reopen N3 Q2 for promise_check only: `ai_bad_shape` + reason word, in one `generate` deploy with K5
  and K7.
- **Q5 (K1, K5):** fix both in G3.
- **Q6 (K15):** fix in G3.
- **Q7:** the Topic Lab item goes to G5.
- **Q8:** `js/ui.js:53` goes to a later list.

## 8. Verifier result
New session at STOP 3 (Dec 10), read only, by a verifier who did not write the report. Full text, the wrong-cite
table and the scratch browser checks for K8 and K16: `docs/reviews/produce-gate-2-g1-verify.md`. Deno helpers
2,477 pass, 0 fail (equal to the baseline). Every wrong cite is fixed in §3.

| ID | Verdict | Level | Note |
|---|---|---|---|
| K1 | CONFIRMED | low (agree) | Narrower than written: the trigger `books_pen_about_draft` (0035:577-597) moves a Final About to Draft when `pen_name_id` changes, and part status is in the key, so **that** case marks 07 out of date. The gap stays for a pen name renamed in Pen Names (same id), and for a switch while About is off or not Final. 08 checks the pen name's characters itself (`js/book-format.js:194-213`, the copyright line through `kdpFontCmap`), so no PDF goes out with a missing glyph and no warning. Low is right, not medium. |
| K2 | CONFIRMED (save) / REJECTED (restore) | low (agree) | `save_part_version` deletes any draft at :685 (same-text path) and :701. `restore_part_version` does **not**: it raises `unsaved_draft` first when the draft differs from the current text (0035:738-739), so its delete at :743 only removes a draft equal to the saved text. `supabase/tests/sql/t0035.sql:161` proves it ("restore waits for the typed text"). The section twin `0019:81` and `:101` is the same as the part save. Low matches E18.1, which rated the same class low. G3 fix: save only (parts :685, :701; sections 0019:81, :101). Restore needs no change. |
| K3 | REJECTED | (drop) | The row has the reader the wrong way round. 08 never reads `has_draft` (grep: no hit in `js/book-format.js`, `js/format-rules.js`, `js/format/*`). Its only part reader is **06**, `js/book-write.js:163` (`partWords`: `p.words \|\| (p.has_draft ? 1 : 0)`), a word-count fallback where a trimmed compare is right. When the part opens, `:390` sets `has_draft` from the real draft. The stated failure (08 shows no unsaved mark) cannot happen. Drop from G3 item 9. |
| K5 | CONFIRMED | low (agree) | `promiseKey` (:88-90) and the browser twin `js/qc-promise-key.js:27` have no section titles; the prompt (:151) and `promiseKnown` (:98) read them. 07's own `qc_inputs_key` has section titles, so 07 as a whole goes out of date; only the Promise row stays current. |
| K6 | CONFIRMED | low (agree) | The code is as stated (:185-189). The example does not happen: every stage calls with `output_config.format = { type: "json_schema" }` (`lib/stages.ts:768`), so the enum blocks `verdict: "partly"`. Only a blank or no-letter reason (:188-189) reaches the shape rule. Fix the scenario text. It stays a scope choice (owner Q4). |
| K7 | CONFIRMED | low (agree) | No `part.enabled` check in part_improve (`check` from :411). part_draft has it at **:495** (cited :494). Caveat for G3: 06 keeps an off part open while it has unsaved text (`js/book-write.js:289`), and `save_part_version` saves an off part. So a `part_off` refusal can hit a writer mid-edit in their own tab. The 06 error words need a plan with the fix. |
| K8 | CONFIRMED | low (agree) | Scratch check (§4 A): keyboard Restore from the Versions list leaves focus on **BODY**. Also true for Restore in the Compare dialog (§4 A, case B), which the row does not name. One correction: the next Tab goes to the side panel's Versions tab, not to the top of the page (Chromium keeps the focus start point). Lost focus is still the defect. |
| K9 | CONFIRMED | low (agree) | `bookRepeats` (`js/text-checks.js:387-397`) builds the keys of every other section on each refresh; the memo key holds the text (`js/write-checks.js:97-100`). Raw timings match. |
| K11 | CONFIRMED | low (agree) | `hidden()` :47, `full()` counts `entries()` :51, `payload` sends hidden ticks :57. The server keeps old ticks on purpose (0035:1056-1058). Hiding is tested (`tests/browser/write/t-e17-about-alsoby.js:252-256`); the cap against hidden ticks is not (T10 holds). |
| K12 | CONFIRMED (bold, italic) / REJECTED (`&`, `<`) | low (agree) | `markBlanks` (:69-77) splits on tags, so a blank with `<strong>` or `<em>` inside is never marked. `&` and `<` become `&amp;` and `&lt;` inside one text piece, and `kdpBlanks.RE` (`js/blank-rules.js:29`, `[^\[\]\n]{3,200}`) still matches, so those blanks **are** marked. The only miss is a blank near 200 characters, which the entities push past the cap. Fix the row and T9 to bold or italic. |
| K13 | CONFIRMED (fact) | low, owner question, not a defect | The list is built (`js/qc-rules.js:400-430`) and only its length is read (`js/book-qc.js:266`, chip at `:183`). Design 53 draws the card with its title and note only (`design/screens/53-step07-qc-results.html:146-147`), and `tests/browser/qc/t-run.js:77` checks only the label. So the code matches the approved design. Q1 stands as a design choice. |
| K14 | CONFIRMED | low (agree) | Shared keys at :172, :193, :627 (verify_mark), :666, :687, :688. `verdict()` counts open items one by one and marks by unique key (`js/qc-rules.js:719-724`). Q2 stands. |
| K15 | CONFIRMED | low (agree) | The first chunk is `context()` (the full model) plus `T.check` of every section, before `yield { group: 0 }` (:593). The run loop yields only between groups (`js/book-qc.js:557-562`, `tick` at :83). Note: the progress box shows only after 300 ms on purpose (`SHOW_AFTER`, `js/book-qc.js:42`), so "before the progress box paints" is part design. On a slower machine the block still delays it past 300 ms. |
| K16 | CONFIRMED | low (agree) | Scratch check (§4 B): Undo in the side card with the row's group **open** lands on the row's Mark as OK (`button {"ok":"0"}`); with the group **closed**, focus is on **BODY**. `:651` targets a button inside a `hidden` group body (`:281`), and `el.focus()` (`:450`) does nothing there. |
| K17 | CONFIRMED | low (agree) | Cap at 0028:550. Only a section delete removes rows (0028:472 `on delete cascade`). Keys with a version id (`not_final` :598, `under_target` :600, `needs_review` :607, `stopped_run` :610) leave an orphan row on every new version. The side card lists only matching rows (`js/book-qc.js:377`). |
| K18 | CONFIRMED | low (agree), G2 | Three copies: `js/outline-key.js:27-36`, `js/section-check-key.js:28-37`, `js/book-research.js:111-118`. `kdpSectionCheckKey.hash` is exported (`js/section-check-key.js:62`), and `js/qc-promise-key.js:26` already uses it. Caution for G2: `tests/outline-key.test.js:8` imports `js/outline-key.js` alone, so a lazy call needs that test to import `js/section-check-key.js` too (a test edit, so G2 should name it). |

Totals (verifier): 16 rows checked. 14 CONFIRMED (3 of them narrowed: K1, K6, K15), 2 split (K2, K12: one half
CONFIRMED, one half REJECTED), 1 REJECTED in full (K3). No level change up. One drop: K3. HIGH and MEDIUM stay 0.
K4 and K10 were not in the verifier's scope (G2 test and token rows). "§4 A" and "§4 B" in the notes are sections of
the verify file. Final count after the verdicts: **17 rows, all low, 0 high, 0 medium, SEC-HIGH 0.**

## Appendix: verifier prompt (new session after STOP 2, read only)
Read CLAUDE.md. State check: branch `claude/produce-gate-2-g1`, `git log -1 main` = `dc9087d`, only untracked review
files. Read `docs/reviews/produce-gate-2-g1.md` and the notes. There is no HIGH or MEDIUM row: spot-check at least 5
LOW rows (advised: K2, K17, K1, K15, K16), opening each cited file:line (about 80 lines), grepping callers and tests,
and trying to prove it wrong. You may run existing suites; no new tests. Verdict per row: CONFIRMED / PLAUSIBLE /
REJECTED, with severity agreement. List every cited line that was wrong. Write
`docs/reviews/produce-gate-2-g1-verify.md` (not committed). No commits, no AI calls, no live account, never the
owner's account, never book 919ca117, never the Supabase CLI, no subagents. STOP.

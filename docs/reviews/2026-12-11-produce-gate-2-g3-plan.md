# PRODUCE gate 2, G3: fixes of 06 Write and 07 Quality Control (behavior changes). PLAN

## Context
G1 (`docs/reviews/produce-gate-2-g1.md` §3, §4, §7) found 17 low items in 06 and 07. G2 did the clean-up (no
behavior change) and found I2 (medium, soft-mask bake blank) and 3 E21 items (§6). G3 makes the behavior fixes the
owner chose (Dec 10-11). State (Dec 11): on `claude/produce-gate-2-g2`, clean except the 9 known untracked paths;
`origin/main` = local `main` = `be4ad72`; `claude/produce-gate-2-g3` does not exist (local or remote). Plan mode, so
the branch is made in Part 0. The model is PACKAGE G3 (`docs/reviews/package-gate-g3.md`).

## Found while planning (they change the brief)
- F1 (K6): **4** assert lines pin `ai_unavailable` for a promise shape failure, not 1: `lib.promise_check_corpus.test.ts:49`,
  `lib.promise_check.test.ts:216` (bad verdict), `:223` (blank reason), `handler.promise_check.test.ts:73`. Owner Q2.
- F2 (K1): `qc_inputs_key` feeds the run guard (`0028:441`) and the "07 current" read (`0028:759`). Any key change
  marks 07 out of date once for every book with a run, the owner's too (07 runs are free). Owner Q3.
- F3 (K5): the browser computes the promise key to compare with the saved one. Between the deploy and the merge,
  nicheink.com runs the old browser key, so a Promise check saved in that window shows "Out of date" until merge.
  After merge, every saved Promise row is out of date once (a re-check is an AI call). Owner Q3, Q4.
- F4 (K11): the server caps the whole list at 20, hidden ticks included (`0035:1052`), and keeps hidden ticks on
  purpose (`:1056`). So "leave them out of the cap" is not possible in the browser alone. Owner Q6.
- F5 (K2): after the fix, a stale draft can stay only when its text differs from the saved text. 06 already shows
  such a draft (other base) as the read-only conflict card (`js/book-write.js:381-386`), never silently. Front end
  unchanged, so it works with both DB shapes.

## Words table (owner approves; no em dashes)
| Item | Where | Old | New |
|---|---|---|---|
| K17 | `js/book-qc.js:622` | You marked 500 issues as OK in this book. Undo one first. | This book has reached 500 marks as OK. Marks from earlier versions of your text count too. Undo a mark, then try again. |
| K7 | `js/write-improve.js` errorOf, new `part_off` | (default) The AI service did not respond. + Try again | This part is off. Turn it on in Book parts to use Improve. (sub stays "Your text is safe. This attempt was not counted in your usage."; no Try again) |
| K6 (extra) | `js/qc-promise.js:237` failText, new `ai_bad_shape` | The AI did not answer for chapter N. | The check for chapter N came back in the wrong form. (sub and "Try chapter N again" unchanged) |
| K13 | 07 side card `js/book-qc.js:386` | SOURCES NAMED IN THE TEXT (title + note only) | SOURCES NAMED IN THE TEXT · N; note unchanged; one row per source: the citation, then "In 2.1, 3.4" (up to 3, then "and 2 more"); after 5 rows: "and N more" |
| K13 | 0 state | (none) | None of your 02 sources were found in the text. |
| K14 | OK line `js/book-qc.js:249`, n > 1 | Marked as OK. It stays hidden while this text stays the same. | Marked as OK in all 3 places. They stay hidden while this text stays the same. (n = 1 unchanged) |
| K14 | verdict `:359`, side chip `:382` | counts unique marks | same words, counts the places hidden; a side-card row with n > 1 adds "· 3 places" (Undo aria-label adds ", 3 places") |
| K11 | `js/write-also-by.js:143`, when hidden ticks k > 0 | Also by lists at most 20 books. Remove one to add another. | Also by lists at most 20 books. 2 of them were ticked under another pen name. They are kept but not printed. + button "Remove those 2" |
| E21 pictures | `js/cover/split-panel.js:62` | Found 47 text pieces, 0 pictures and 40 shapes. | Found 47 text pieces, 1 picture and 40 shapes. (the count includes what Import makes, as the Import line) |
| E21 margins | new note in `split-panel.js` NOTES | (no note) | Your PDF has crop marks with uneven margins. We cut it at the marks. Check the edges before export. |

## Design 94 (K13, before its code)
`design/screens/94-step07-sources-card.html` + `-1440.png` + `-900.png`. The 07 side card from design 53 with the
list. States: A 0 found; B 1 to 5 rows; C over the cut (5 rows + "and N more"); D an old run with no list (title
and note only, as today). Long citation: one line, ellipsis, full text in `title`. Advice: Claude Code drafts the
HTML with tokens only and renders the PNGs in Part 6a; Claude chat reviews; the owner approves (Q7).

## Parts (one commit each, STOP each; every Part prompt says "Do NOT commit yet")
Each fix: first the named test, run on today's code, FAILS; then the fix; then it PASSES and S runs.
- **Part 0 baseline** (no code): make `claude/produce-gate-2-g3` from `main`. S once into
  `docs/reviews/produce-gate-2-g3/` (`baseline.md`, `hashes-baseline.txt`, `fingerprint-baseline.txt`, and
  `split-reads-baseline.txt` = sha256 of `parts.json`, `parts-fit.json`, `parts-lines.json`); rebuild the sweep
  script in this session's scratchpad: every `tests/browser/<suite>/t*.js`, skip `t-shots*`; count `^"?PASS`.
  (C1: the old `t-*.js` pattern skipped the 5 `t1.js`/`t2.js` files, so Part 0 sets a new sweep baseline, above
  G2's 141 files / 5,940; the 5 files are listed by name.)
  Find the last deployed generate commit (E20/E21 docs) and show `git diff <it>..main -- supabase/functions` is
  tests only, so the deploy carries Part 3 alone.
- **Part 1 K17** words. Test: `qc/t-ok.js` +1, a mocked `qc_dismissed_limit` shows the new line.
- **Part 2 migration 0041** (`supabase/migrations/0041_g3_draft_keep_qc_pen.sql`, K1 + K2), not applied:
  `save_part_version` (0035:685, :701) and `save_version` (0019:81, :101) delete the draft only when it is blank or
  equals `p_content` (the E18.1 0037 pattern); restore unchanged. `qc_inputs_key` adds `'pen_name', pn.name`
  (left join `pen_names`). Bodies verbatim otherwise; security invoker, search_path '', grants restated, no limit
  input. Tests: `supabase/tests/sql/t0041.sql` (tab B draft kept after a part save and a section save, both paths;
  an equal draft and a blank draft deleted; restore still waits; a pen name rename changes the key; RLS cross-user)
  and `t0041_up.sql` (data from 0040, then 0041: rows unchanged, grants, bodies). Readback:
  `docs/reviews/produce-gate-2-g3/0041-readback.sql`, read only: the migration row, `md5(pg_get_functiondef)` of the
  3 functions equal to the local cluster's (recorded here), invoker, search_path, anon no execute.
- **Part 3 generate (K5 + K6 + K7)**, the one commit that touches `supabase/functions`; tree id
  `git rev-parse HEAD:supabase/functions` noted. K5: section titles in `promiseKey` and `js/qc-promise-key.js`, new
  case in `tests/fixtures/qc-promise-key.json` (rename a section, key changes: fails today). K6: bad verdict and
  blank reason give `ai_bad_shape` + `refused { reason: "verdict" | "reason" }`, logged as part_draft does
  (`lib/stages.ts:516`); the 4 assert lines (F1) change; new log-marker test (T4). K7: `if (!part.enabled) return
  { fail: "part_off" }` in part_improve; `handler.part_improve.test.ts` +1 (refused, no AI call, no usage row).
  Front: K7 and K6 words; `write/t-e17-improve.js` +1, `qc/t-promise.js` +1.
- **Part 4 K15**: yield `{ group: 0 }` after the context and every 4 sections (`js/qc-rules.js:587-593`).
  Test: `tests/qc-rules.test.js` +1, a 9-section book yields group 0 at least 3 times (1 today); old tests hold
  the output equal.
- **Part 5 K8 + K16** focus. K8: after Restore (list and Compare) focus the editor. K16: open the row's group
  (`chosen[g] = true`) before focus. Tests: `write/t-versions.js` +2, `qc/t-ok.js` +1 (group closed).
- **Part 6a design 94** (HTML + 2 PNG; review by Claude chat). **Part 6b K13** code: `qc/t-run.js` +4 (states A to D).
- **Part 7 K14** words and counts: `qc/t-ok.js` or `t-marks.js` +3 (3 copies of a link: line, verdict, chip).
- **Part 8 K11 + K12**: K11 note + "Remove those 2" (`write/t-e17-about-alsoby.js` +2: 18 hidden + 2 typed);
  K12 marks on the Markdown with a map, as `paintBlanks` (`js/book-write.js:1521`); `write/t-e18-draft.js` +2.
- **Part 9a I2** (reader only): in `js/cover/import-pdf.js` the ops of a soft-mask group (beginGroup with `smask`,
  first confirmed in the vendored pdf.js source, to endGroup) become no part; the next `setGState` SMask hands
  their op indices to the masked parts' `oi`. Step 0, before code: count soft-mask groups in every old split
  fixture (numbers only); if any old fixture has one, STOP and report (its read would change by design). Test:
  `tests/browser/cover/t-split-smask.js` from the `.txt` (2 FAIL today, 11 PASS after).
  **Old covers unchanged (C2):** (1) the Deno lock tests stay green with their hash lists untouched: the E21.2 lock
  (`tests/cover-import-map.test.js:710`, 12 inputs x plain + measured = 24 hashes) and the E21.1 lock (`:473`);
  `git diff` of that file shows only added tests. (2) Re-run `t-split-read.js` (it rewrites the recorded reads),
  then `git diff --exit-code tests/fixtures/split/` is empty and the sha256 of `parts.json`, `parts-fit.json`,
  `parts-lines.json` equal `split-reads-baseline.txt`. (3) `node tools/make-split-fixtures.mjs --check`: 24 files
  equal. Only `smask.pdf`'s own read may differ, and it is in none of the 3 files (G2 §3 Part 5b).
- **Part 9b E21 words**: the summary adds the net pictures at word time in `split-panel.js` (`map()` output
  unchanged); the uneven-margins note only on a marks cut with unequal margins. Tests: Deno `cover-import-map`
  +1 (note), `cover/t-split-*.js` +1 (summary). The same C2 proof (24 + E21.1 locks, recorded reads, `--check`)
  runs again; no locked input has a net or unequal margins, so all stay equal.
- **Part 10 security review (C3)** of the whole branch diff, before anything goes live: 0041, the Part 3 functions
  tree, the front. Report `docs/reviews/produce-gate-2-g3/security.md`, committed. A HIGH or MEDIUM stops apply and
  deploy until fixed and re-reviewed. Any later server change (from the live check) gets its own review first.
- **Part 11 STOP, apply and deploy**: Claude chat applies 0041 on "apply" (readback); then deploys generate on
  "deploy" (tree id = Part 3's, checked equal to HEAD's reviewed tree). Old live front works with the new DB
  (keys come from the server; F2). Owner skips 07 Promise on nicheink.com until merge (F3).
- **Part 12 live check** (test account, auto mode): `.env.test` read by script, never printed; browser guard with AI
  cap 2 and a write allow-list (part and section drafts and saves, a section title, the test pen name, `qc_runs`,
  `book_parts.enabled`, one promise_check); book: test book `a5224e83` (owner Q10); 919ca117 never
  opened (guard counts 0 requests); row reads filter by the test user id; renames put back. Checks: K2 two tabs, K1
  rename, K5 one check then a section rename, K7 refusal with 0 AI calls, 07 cards K13/K14.
- **Part 13 report** `docs/reviews/produce-gate-2-g3.md` (last). Merge only on the owner's word.

## Proof set S (every Part), expected changes only
1 Deno `tests/` 2,480 (+1 Part 4; +n Part 9); 2 generate 519 (Part 3: +K5 2, +K6 2, +K7 1, 4 asserts changed, count
same); 3 SQL 3,668 (Part 2: + t0041 and t0041_up); 4 sweep (`tests/browser/<suite>/t*.js`, no `t-shots*`,
`^"?PASS`) = the Part 0 count (Parts 1, 3, 5 to 9b: +the named tests; Part 9a +1 file); 5 fingerprints `6c329ff7`, `5979bce3`, `818d16ad` unchanged; 6 `hashes.mjs` 76 lines,
`diff` with `produce-gate-2-g2/hashes-baseline.txt` empty at every Part. At Parts 3, 5 to 9: 06, 07 and 09 at
1287 x 728 stay one screen high (`scrollHeight <= innerHeight`). After each sweep, `git restore` T8.

Parts 9a and 9b also: the C2 proof (E21.1 and E21.2 locks, the 3 recorded reads, `--check`) all equal.

## Owner answers (Dec 11): Q1 to Q10 all as advised; words table approved as written; design 94 drafted by Claude
Code in Part 6a, reviewed by Claude chat, approved by the owner. Changes C1 (sweep pattern), C2 (old covers proof),
C3 (security before apply and deploy) are in the Parts above.

## Owner questions (advice first, all answered as advised)
- Q1 I6 ops cap: **leave it** (advised). pdf.js has no streaming cap, E16's route has the same exposure, Cancel works.
- Q2 K6: change all 4 asserts (F1), bad verdict too (advised), or blank reason only?
- Q3 one-time "Out of date": accept it for 07 (after apply) and the Promise rows (after merge) (advised, as 0035)?
- Q4 the deploy-to-merge window (F3): no 07 Promise on nicheink.com, merge soon after the live check (advised)?
- Q5 K14: count places everywhere (advised) or count marks and add "3 places" only?
- Q6 K11: the cap note + "Remove those 2" (advised, no design) or an "Other pen name" group (needs a design)?
- Q7 K13: cut at 5 rows (advised); Claude Code drafts 94 and Claude chat reviews (advised), or Claude chat draws it?
- Q8 K8: focus the editor after Restore (advised) or the new top Versions row?
- Q9 E21: add the uneven-margins note (advised) or leave it silent?
- Q10 test book for the live check: `a5224e83` (advised)?

## Rules kept
No AI call in planning; never the owner's account; never 919ca117; never the Supabase CLI; no subagents; no design
file opened for planning; no secrets, emails or local paths in any repo file. Plan copy by script after approval:
`docs/reviews/2026-12-11-produce-gate-2-g3-plan.md`.

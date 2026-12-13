# PRODUCE gate 2, G3: fixes of 06 Write and 07 Quality Control (behavior changes)

Status: final (STOP 13, Dec 13, 2026). Branch `claude/produce-gate-2-g3` from main `be4ad72`, code Parts 1 to 9c committed
(`64ef0fd` to `74c7bbf`). Migration 0041 and `generate` version 42 are live. Not merged: the front end goes live with the merge.
Plan: `docs/reviews/2026-12-11-produce-gate-2-g3-plan.md` (approved Dec 11 with the owner's changes C1 to C3).
Baseline: `docs/reviews/produce-gate-2-g3/baseline.md`. Findings: `docs/reviews/produce-gate-2-g1.md` §4, and
`docs/reviews/produce-gate-2-g2.md` §6 (I2 and the E21 items).

## 1. Summary

- All 13 findings the owner chose are fixed: K1, K2, K5, K6, K7, K8, K11, K12, K13, K14, K15, K16, K17. So are I2 (the blank
  soft-mask picture in Split cover) and the 2 E21 words items.
- **Security review:** 0 high, 0 medium, 2 low. L1 was fixed in Part 9c. L2 is on the later list (section 8).
- **Live check:** all 5 checks PASS on the test book, with 1 AI call ($0.0097). Nothing had to be fixed.
- **Final proof set S on `74c7bbf`:** every count is the G3 baseline plus the new tests of the Parts. The print fingerprints, the
  76 hashes and the recorded split reads are byte-equal.
- **Old covers are unchanged** (owner change C2): the E21.1 and E21.2 hash locks were not edited and stay green.

## 2. Final proof set S, once, on `74c7bbf`

| # | Check | G3 baseline (Part 0) | Part 13 | Difference |
|---|---|---|---|---|
| 1 | `deno test --allow-read tests/` | 2,480 | 2,487 pass, 0 fail | +7: Part 4 +1, 9a +2, 9b +1, 9c +3 |
| 2 | generate | 519 | 524 pass, 0 fail | +5: Part 3 |
| 3 | SQL (port 55433) | 3,668 | 3,772 pass, 0 fail | +104: `t0041.sql` 71, `t0041_up.sql` 33 (Part 2) |
| 4 | Browser sweep (`t*.js`, no `t-shots*`) | 141 files, 5,940 | 142 files, 6,002 pass, 0 fail | +1 file, +62: cover +43, qc +11, write +8 |
| 5 | `tools/print-fingerprint.mjs` | `6c329ff7`, `5979bce3`, `818d16ad` | the same | none, whole output byte-equal |
| 6 | `hashes.mjs` | 76 lines | 76 lines | none, `diff` empty |
| 7 | `make-split-fixtures.mjs --check` | 24 files equal | 24 files equal | none |
| 8 | sha256 of the 3 recorded split reads | `split-reads-baseline.txt` | all 3 equal, before and after the sweep | none |

Browser by suite:

| Suite | Files | Part 0 | Part 13 | Difference |
|---|---|---|---|---|
| books | 3 | 84 | 84 | none |
| brief | 9 | 175 | 175 | none |
| cover | 43 | 2,505 | 2,548 | +43: `t-split-smask.js` 12 (new file), `t-split.js` +31 |
| delete | 1 | 1 | 1 | none |
| export | 3 | 103 | 103 | none |
| format | 19 | 630 | 630 | none |
| outline | 7 | 235 | 235 | none |
| pen | 1 | 9 | 9 | none |
| positioning | 6 | 159 | 159 | none |
| qc | 12 | 537 | 548 | +11: Parts 1, 3, 5, 6b, 7 |
| research | 4 | 77 | 77 | none |
| settings | 2 | 91 | 91 | none |
| title | 4 | 75 | 75 | none |
| write | 28 | 1,259 | 1,267 | +8: Parts 3, 5, 8 |
| **all** | **142** | **5,940** | **6,002** | **+62** |

No flake and no rerun. Browser sessions and the local server were closed after the sweep.
`delete/t-dialog.js` prints one line that starts with `FAIL:`. It is the name of its "counts failed to load" case, not a failed
check (baseline note). The sweep rewrites the tracked screenshot T8 (`docs/reviews/e16-stop9/73-locked-1024.png`); it was put back with
`git restore`. No `git stash`. SQL ran on a new local cluster, stopped after use.

## 3. Per Part

"Sweep" is the browser total after the Part. Deno, generate and SQL are named only where they changed.

| Part | Commit | Finding | What changed | New tests | Sweep |
|---|---|---|---|---|---|
| 0 | none | | Baseline S, equal to G2 | | 5,940 |
| 1 | `64ef0fd` | K17 | 07: new words when a book reaches 500 marks as OK. They say that marks from earlier versions of the text count too | `qc/t-ok.js` +1 | 5,941 |
| 2 | `e342cdf` | K1, K2 | Migration 0041. Saving a version of a section or a part removes the typed draft only when it is blank or equals the saved text. The 07 key now holds the pen name | SQL +104 (3,772) | 5,941 |
| 3 | `ebb84a6` | K5, K6, K7 | `generate`, and the same key in the browser. Section titles are in the Promise key. A bad Promise reply is `ai_bad_shape`, with a reason word in the log. Improve on a part that is off is refused (`part_off`) before the AI call | generate +5 (524), `qc/t-promise.js` +1, `write/t-e17-improve.js` +1 | 5,943 |
| 4 | `26eac93` | K15 | The 07 run pauses after its context and every 4 sections. Longest piece 120 ms to 56 ms | `tests/qc-rules.test.js` +1 (Deno 2,481) | 5,943 |
| 5 | `b17d3f9` | K8, K16 | Keyboard focus: to the editor after Restore; to the row, with its group opened, after Undo in the 07 side card | `write/t-versions.js` +2, `qc/t-ok.js` +1 | 5,946 |
| 6a | `f5ea784` | K13 | Design 94, the 07 sources card (HTML and 2 PNG) | | 5,946 |
| 6b | `16d837b` | K13 | The card lists the sources found, with their sections: 5 rows, then "and N more" | `qc/t-run.js` +4 | 5,950 |
| 7 | `fbc1683` | K14 | Mark as OK counts every place it hides: the line, the verdict and the side card | `qc/t-ok.js` +4 | 5,954 |
| 8 | `23e837c` | K11, K12 | Also by: the 20-book note names the hidden ticks and has a button to remove them. The draft card marks a blank with bold or italic inside | `write/t-e17-about-alsoby.js` +3, `write/t-e18-draft.js` +2 | 5,959 |
| 9a | `3b2bac5` | I2 | Split cover: what a soft mask paints goes to the part it masks, so a fade is no longer blank. Index cap of 1,000,000 | Deno +2 (2,483), `cover/t-split-smask.js` 10 (new file, 142 files) | 5,969 |
| 9b | `63fad4e` | E21 | The found and imported lines count what Import makes. New note for crop marks with uneven margins | Deno +1 (2,484), `cover/t-split.js` +31 | 6,000 |
| 9c | `74c7bbf` | L1 | Pictures inside a soft mask count to the picture caps again | Deno +3 (2,487), `cover/t-split-smask.js` +2 | 6,002 |

Words that differ from the approved table, each on the owner's word: for 2 places K14 says "Marked as OK in both places."; for 1 hidden tick
K11 says "1 of them was ticked under another pen name. It is kept but not printed." with the button "Remove that one".

## 4. Security review (Part 10, before the apply and the deploy)

`docs/reviews/produce-gate-2-g3-security.md`, on `be4ad72..63fad4e`: **0 high, 0 medium, 2 low**. Reviewed functions tree `cf3b53be`.

| # | Finding | Result |
|---|---|---|
| L1 | Pictures inside a soft mask skipped the 12,000 px side and 150 million pixel caps (new in 9a) | Fixed in 9c, `74c7bbf` |
| L2 | No cap on how many masks and groups the bake draws (older than G3) | Later list |

9c came after the review. It changes only `js/cover/import-pdf.js` and tests: one shared check, with the same caps and words as before.

## 5. Apply and deploy (Part 11, Claude chat, on the owner's words)

| | When (Dec 13, UTC) | Result |
|---|---|---|
| Migration 0041 | 06:43 | Row `20261213064500`, file sha256 `053ab416`. Readback: the 3 functions `0040` before, `0041` after; flags and advisors unchanged (`apply-0041-readback.txt`) |
| `generate` | 10:44 | Version 41 to 42 from `74c7bbf`, functions tree `cf3b53be` = the reviewed tree. `stock` stays at 5 (`deploy-generate-42.txt`) |

## 6. Live check (Part 12)

`docs/reviews/produce-gate-2-g3/live.md`, 10 screenshots in `live/`. Test account, test book `a5224e83`, front end served locally from
`74c7bbf`. Requests that named book `919ca117`: 0. AI calls that reached the model: 1 (cap 3), $0.0097.

| Check | Result |
|---|---|
| K2: tab A saves, the draft typed in tab B stays (section and part); a blank draft is still removed | PASS |
| K1: pen name changed, 07 shows Out of date; put back, current again | PASS |
| K5: section renamed, the Promise row shows Out of date; put back, current again | PASS |
| K7: part off, Improve refused with the amber words, no AI call, no usage row | PASS |
| I2 and E21: `smask.pdf` shows its fade, the found line is right, Undo puts the cover back | PASS |

Not checked live, covered by tests only: K8, K11, K12, K13 with sources, K14, K15 (timing), K16, K17, the K6 bad reply (it cannot be
forced) and the 9c caps. The test book has no 02 source, so the live 07 card showed only its title and note (state D of design 94).
**For G4: the K13 and K14 cards are in the owner's walk-through.**

## 7. Corrections and notes

- **G2 gave an old path and a wrong count.** `docs/reviews/produce-gate-2-g2.md` (§1, §3 Part 5b, §6, §8) and
  `docs/reviews/produce-gate-2-g2/g3-list.md` name `t-split-smask.js.txt` and say "9 PASS, 2 FAIL". The test has 10 checks, so it was
  **8 PASS, 2 FAIL**. Since Part 9a it is `tests/browser/cover/t-split-smask.js` (12 checks after 9c). The G2 files are not edited.
- **Plan C1 was not right.** The old sweep already used `t*.js`, so no file had been skipped (`baseline.md`).
- **07 is not one screen high at 1287 x 728**, before or after G3 (925 px before a run, 1,054 px after, in the mock). The plan's
  one-screen check was kept for 06 and 09. For 07 the check was: no sideways scroll, and the same two heights.
- **The network line is at `js/ui.js:49`.** G1 (§4, §6, §7) gives `:53`. It was already at 49 on G1's commit `0364ca9`.
- **The security report** is `docs/reviews/produce-gate-2-g3-security.md`, not `produce-gate-2-g3/security.md` as in the plan.

### At the merge
- **07 runs** show "Out of date" once for every book (K1, the new key). This began with the apply, not the merge. Run again is free.
- **Promise rows** saved before version 42 show "Out of date" once after the merge (K5). A new check is an AI call.
- **Until the merge**, nicheink.com still makes the old Promise key, so a check saved now shows "Out of date" there until the merge. The
  owner skips the 07 Promise check on nicheink.com until then (plan F3).

## 8. Later list (all low)

| # | Item | Where |
|---|---|---|
| 1 | L2: a cap on masks and groups before the bake. A made-up 4 KB PDF takes 10 to 16 s and up to 5 GB in the user's own tab | `js/cover/split-panel.js`, `bakeOf` |
| 2 | Test flake: "1440 px: same pixels" compares 2 live screenshots | `tests/browser/write/t-ms-head.js:34` |
| 3 | `[*sic*]` in italics counts as a blank: the allow-list compares the Markdown with its stars | the shared blanks rule, the same in 06, 07 and 08 |
| 4 | Draft delete race: these delete any draft after their own check, so text typed in that short moment in another tab is lost | `restore_version`, `restore_part_version`, `copy_bio_to_about`, `apply_suggestion` (sections) |
| 5 | The longest 07 piece is now 56 ms, in `R.model` | `js/export-rules.js`, called by `context()` in `js/qc-rules.js` |
| 6 | A failed Undo in the 07 side card may show no error after a reload, when the row's line is not on screen (seen by reading, not tested) | `js/book-qc.js` |
| 7 | "This try was not counted" after a network error. A lost connection can reach the server and be counted | `js/ui.js:49` |
| 8 | The 07 "Out of date" words do not name the pen name | `js/book-qc.js:140`, `staleText` |
| 9 | The green "Cover imported" note stays after Undo | `js/cover/split-panel.js` |

## 9. Files committed with this report

`docs/reviews/produce-gate-2-g3.md` (this file), `docs/reviews/2026-12-11-produce-gate-2-g3-plan.md`,
`docs/reviews/produce-gate-2-g3-security.md`, and in `docs/reviews/produce-gate-2-g3/`: `baseline.md`, `fingerprint-baseline.txt`,
`hashes-baseline.txt`, `split-reads-baseline.txt`, `apply-0041-readback.txt`, `deploy-generate-42.txt`, `live.md`, `live/` (10 PNG) and
`stop6b/` (2 PNG). Every PNG was opened: test data only, no email. No local path, email, key or token in the text files.

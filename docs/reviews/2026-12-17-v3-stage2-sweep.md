# v3 stage 2, Part 8b: full proof on 54f987d

Run Dec 17, 2026, on `claude/v3-stage2-publish` = `54f987d` (not pushed), from main `191a5d0`. Tests only: no app
change, no test change, mocks only. No AI, no database, no deploy.

## Result
**All checks pass: 7,411 of 7,411 in 170 files. 0 real fails, 0 page errors, 0 files without a result, 0 cut off.**

| Proof | Result | Expected | Equal |
|---|---|---|---|
| Browser sweep, Playwright Chromium | 170 files, 7,411 pass | about 7,411 | yes |
| Deno `tests/` | 2,657 pass, 0 fail | 2,657 | yes |
| Deno generate | 555 pass, 0 fail | 555 | yes |
| Print fingerprints | `6c329ff7`, `5979bce3`, `818d16ad` | same | yes |
| Output hashes | 76 lines, `diff` with the saved baseline empty | 76 | yes |
| EPUBCheck 5.4.0 golden | 24 files, 0 fatal, 0 errors, 0 warnings; our 3 checks pass on all | 0/0/0 | yes |
| Cover golden file | `cover-golden.json` matches the design | match | yes |
| Split fixtures `--check` | 24 files equal | 24 | yes |
| `git diff --stat 191a5d0..HEAD -- supabase/` | empty | empty | yes |

SQL: not run. The diff above is empty, so no migration and no function changed since stage 1 (4,259 pass then).

## How the browser sweep ran
- Every `tests/browser/<suite>/t*.js`, without the picture files `t-shots*`. `cover/t-export-real.js` is in.
- One file at a time through `tests/browser/run.sh`, each with a fresh browser, closed before and after the file.
- PASS = lines that match `^"?PASS`. FAIL, ERR and PAGEERR lines were counted too, and the exit code.
- One full run, 10:31 to 11:00. The files took 1,683 s together.

## From stage 1 to now
| Step | Files | PASS |
|---|---|---|
| Stage 1 final (its report, `2e5fecb`) | 161 | 7,024 |
| The `publish` suite, new in stage 2 | + 9 | + 387 |
| **Now** | **170** | **7,411** |

The 7,118 in the Part 8b task is the count at stage 2 Part 4: 7,024 + the first `publish/t-shell.js` (94).
7,118 − 94 + 387 = 7,411.

### Files whose count differs from stage 1
Only the 9 new files. **All 161 old files have the same count as at the end of stage 1.**

| File | Stage 1 | Now | Reason |
|---|---|---|---|
| `publish/t-finish-done.js` | not there | 22 | New (Part 7): the finished book and the A+ card |
| `publish/t-finish.js` | not there | 57 | New (Part 7, more in 8a): the two Finish dialogs |
| `publish/t-kit.js` | not there | 80 | New (Part 5, more in 8a): the kit, Copy, the notes |
| `publish/t-offline-ok.js` | not there | 26 | New (Part 5b, more in 8a): offline, Mark as OK, 200% |
| `publish/t-rail.js` | not there | 26 | New (Part 5b): the open row stays in view |
| `publish/t-shell.js` | not there | 97 | New (Part 4, more later): the frame of 11 |
| `publish/t-zip-same.js` | not there | 13 | New (Part 6): the files equal those of 08 and 09 |
| `publish/t-zip-stop.js` | not there | 29 | New (Part 6): what ends a zip |
| `publish/t-zip.js` | not there | 37 | New (Part 6, more in 8a): the Files card and the zip |

### Old files with changed checks and the same count
These 8 files were edited in stage 2, because 11 has a screen now. Each has as many checks as before.

| File | What changed |
|---|---|
| `cover/t-shell.js` | The rail is 01 to 11, 11 is a link, no "Coming in v3" |
| `format/t-shell.js` | The rail is 01 to 11 |
| `metadata/t-shell.js` | Next is on and opens 11; 11 is a link; step 12 opens 01 |
| `metadata/t-finish.js` | Next is on after Finish in 10 |
| `qc/t-a11y.js` | One status line beside the step area, not a live region on it |
| `qc/t-first.js` | Step 12 has no screen, not step 11 |
| `qc/t-marks.js` | The links and the rail are 01 to 11 |
| `qc/t-steps.js` | "Publish" added to the list of step names |

Stage 1's own per-file table is the Chrome sweep, before the switch to Chromium. 7 of its rows are not the final
count: 6 files Chrome cut off, and `qc/t-first.js` before its fix. The table below uses the final counts of that report
(`cover/t-export` 130, `export/t-cut` 12, `export/t-repeats` 16, `qc/t-steps` 277, `research/t-import` 33,
`write/t-timing` 11, `qc/t-first` 18).

## Fails and flakes
- **Flakes: none seen.** No file had to run again. This was one full run, so it cannot show how often a file might flake.
- **Not a fail: `delete/t-dialog.js`.** The count shows 1 FAIL line. It is a printed label (`FAIL: ["The Brief", …]`,
  the list shown when the counts cannot load). Its one check passes. The stage 1 report says the same.

## Slowest files
| File | Seconds now | Seconds in stage 1 (Chromium) |
|---|---|---|
| `research/t-import.js` | 65 | 65 |
| `export/t-repeats.js` | 64 | 63 |
| `export/t-cut.js` | 63 | 63 |
| `cover/t-export.js` | 42 | 45 |
| `qc/t-steps.js` | 37 | 38 |
| `write/t-timing.js` | 35 | 35 |
| `format/t-export.js` | 31 | 30 (Chrome) |

- `qc/t-steps.js` was **not** split: it finished with all 277 checks.
- These 7 files take more than the 30 s that CLAUDE.md §9 asks for. None was cut in Chromium.
- The slowest `publish` file is `t-zip-stop.js`, 13 s.

## Per suite
| Suite | Files | Stage 1 | Now |
|---|---|---|---|
| books | 4 | 135 | 135 |
| brief | 10 | 188 | 188 |
| cover | 43 | 2,561 | 2,561 |
| delete | 1 | 1 | 1 |
| export | 3 | 103 | 103 |
| format | 19 | 630 | 630 |
| metadata | 15 | 633 | 633 |
| outline | 7 | 236 | 236 |
| pen | 1 | 9 | 9 |
| positioning | 6 | 159 | 159 |
| publish | 9 | 0 | 387 |
| qc | 13 | 826 | 826 |
| research | 4 | 77 | 77 |
| settings | 2 | 91 | 91 |
| title | 4 | 76 | 76 |
| topic | 1 | 32 | 32 |
| write | 28 | 1,267 | 1,267 |
| **Total** | **170** | **7,024** | **7,411** |

## Anything left
1. **A tracked picture is changed in the working tree:** `docs/reviews/e16-stop9/73-locked-1024.png`.
   `cover/t-narrow.js:155` saves its screenshot over it at every run. The new picture shows two approved later changes:
   the pinned top of the sidebar (PRODUCE gate 2 G5) and 11 without its lock (v3). It should not go into the commit.
   Put it back with `git restore docs/reviews/e16-stop9/73-locked-1024.png`. Later: let the test save to
   `tests/browser/shots/`, as the others do.
2. **`qc/t-steps.js` opens 01 to 09 in its loops, not 10 and 11.** That was so in stage 1 too. 10 and 11 have their own
   tests (`metadata/t-shell.js`, `publish/t-shell.js`, `publish/t-rail.js`). Not a fail.
3. Still open from stage 1: `tests/browser/format/lib.mjs` uses `channel: 'chrome'` (real engine checks, outside the
   sweep).

## Per file
"new" = the file was not there in stage 1. The seconds include starting the browser. FAIL is 0 in every file, apart
from the label in `delete/t-dialog.js`.

| File | Stage 1 | Now | Seconds | Reason if different |
|---|---|---|---|---|
| `books/t-badge.js` | 54 | 54 | 7 | |
| `books/t-brand.js` | 33 | 33 | 8 | |
| `books/t-rename-locked.js` | 22 | 22 | 2 | |
| `books/t-words.js` | 26 | 26 | 5 | |
| `brief/t-accept-all.js` | 15 | 15 | 3 | |
| `brief/t-book-type.js` | 21 | 21 | 9 | |
| `brief/t-chapters.js` | 24 | 24 | 15 | |
| `brief/t-help-more.js` | 23 | 23 | 7 | |
| `brief/t-length.js` | 32 | 32 | 16 | |
| `brief/t-missing.js` | 13 | 13 | 4 | |
| `brief/t-partial.js` | 14 | 14 | 3 | |
| `brief/t-rail.js` | 12 | 12 | 4 | |
| `brief/t-references.js` | 21 | 21 | 12 | |
| `brief/t-trims.js` | 13 | 13 | 7 | |
| `cover/t-a11y.js` | 72 | 72 | 3 | |
| `cover/t-adjust.js` | 54 | 54 | 14 | |
| `cover/t-blurb.js` | 71 | 71 | 22 | |
| `cover/t-bookdata.js` | 35 | 35 | 4 | |
| `cover/t-canvas.js` | 48 | 48 | 4 | |
| `cover/t-checks.js` | 98 | 98 | 8 | |
| `cover/t-color.js` | 37 | 37 | 4 | |
| `cover/t-crop.js` | 52 | 52 | 11 | |
| `cover/t-effects.js` | 81 | 81 | 5 | |
| `cover/t-export-real.js` | 31 | 31 | 7 | |
| `cover/t-export.js` | 130 | 130 | 42 | |
| `cover/t-fonts.js` | 34 | 34 | 4 | |
| `cover/t-icons.js` | 36 | 36 | 4 | |
| `cover/t-images-a11y.js` | 65 | 65 | 3 | |
| `cover/t-layers.js` | 55 | 55 | 4 | |
| `cover/t-layouts.js` | 61 | 61 | 15 | |
| `cover/t-locked.js` | 23 | 23 | 5 | |
| `cover/t-multi.js` | 53 | 53 | 6 | |
| `cover/t-my.js` | 44 | 44 | 6 | |
| `cover/t-narrow.js` | 45 | 45 | 10 | |
| `cover/t-offline.js` | 50 | 50 | 17 | |
| `cover/t-palettes.js` | 20 | 20 | 4 | |
| `cover/t-pdf.js` | 29 | 29 | 3 | |
| `cover/t-preview.js` | 53 | 53 | 4 | |
| `cover/t-records.js` | 33 | 33 | 8 | |
| `cover/t-replace-name.js` | 62 | 62 | 9 | |
| `cover/t-save.js` | 33 | 33 | 11 | |
| `cover/t-shapes.js` | 72 | 72 | 7 | |
| `cover/t-shell.js` | 62 | 62 | 4 | |
| `cover/t-size.js` | 48 | 48 | 11 | |
| `cover/t-snap.js` | 56 | 56 | 12 | |
| `cover/t-split-read.js` | 218 | 218 | 4 | |
| `cover/t-split-smask.js` | 12 | 12 | 4 | |
| `cover/t-split.js` | 211 | 211 | 11 | |
| `cover/t-stock-browse.js` | 32 | 32 | 28 | |
| `cover/t-stock-retry.js` | 35 | 35 | 29 | |
| `cover/t-stock.js` | 125 | 125 | 8 | |
| `cover/t-strip.js` | 17 | 17 | 6 | |
| `cover/t-suggest.js` | 93 | 93 | 15 | |
| `cover/t-text.js` | 55 | 55 | 4 | |
| `cover/t-tpl.js` | 21 | 21 | 2 | |
| `cover/t-undo.js` | 21 | 21 | 9 | |
| `cover/t-uploads.js` | 78 | 78 | 6 | |
| `delete/t-dialog.js` | 1 | 1 | 3 | |
| `export/t-cut.js` | 12 | 12 | 63 | |
| `export/t-export.js` | 75 | 75 | 17 | |
| `export/t-repeats.js` | 16 | 16 | 64 | |
| `format/t-dialogs.js` | 18 | 18 | 3 | |
| `format/t-e17-1-scroll.js` | 27 | 27 | 10 | |
| `format/t-e17-rows.js` | 48 | 48 | 8 | |
| `format/t-e18-2-shapes.js` | 30 | 30 | 4 | |
| `format/t-e18-ready.js` | 23 | 23 | 6 | |
| `format/t-e19-refs.js` | 19 | 19 | 4 | |
| `format/t-engine-crash.js` | 8 | 8 | 3 | |
| `format/t-export.js` | 77 | 77 | 31 | |
| `format/t-full.js` | 25 | 25 | 7 | |
| `format/t-kindle.js` | 81 | 81 | 13 | |
| `format/t-large.js` | 28 | 28 | 8 | |
| `format/t-preview.js` | 36 | 36 | 7 | |
| `format/t-screen.js` | 65 | 65 | 8 | |
| `format/t-shell.js` | 29 | 29 | 5 | |
| `format/t-states.js` | 25 | 25 | 14 | |
| `format/t-strip.js` | 2 | 2 | 2 | |
| `format/t-tall.js` | 15 | 15 | 7 | |
| `format/t-tocheck.js` | 18 | 18 | 10 | |
| `format/t-trim.js` | 56 | 56 | 5 | |
| `metadata/t-a11y.js` | 47 | 47 | 9 | |
| `metadata/t-audience-ai.js` | 44 | 44 | 8 | |
| `metadata/t-categories.js` | 32 | 32 | 5 | |
| `metadata/t-description-ai.js` | 63 | 63 | 14 | |
| `metadata/t-description.js` | 50 | 50 | 18 | |
| `metadata/t-details.js` | 51 | 51 | 16 | |
| `metadata/t-finish.js` | 68 | 68 | 3 | |
| `metadata/t-keep-copy.js` | 28 | 28 | 9 | |
| `metadata/t-keep.js` | 21 | 21 | 8 | |
| `metadata/t-keywords.js` | 43 | 43 | 9 | |
| `metadata/t-locked.js` | 35 | 35 | 4 | |
| `metadata/t-print-ready.js` | 43 | 43 | 9 | |
| `metadata/t-review.js` | 25 | 25 | 4 | |
| `metadata/t-shell.js` | 62 | 62 | 5 | |
| `metadata/t-title-ai.js` | 21 | 21 | 4 | |
| `outline/t-approve.js` | 44 | 44 | 9 | |
| `outline/t-blank.js` | 6 | 6 | 3 | |
| `outline/t-check.js` | 37 | 37 | 10 | |
| `outline/t-generate.js` | 46 | 46 | 9 | |
| `outline/t-running.js` | 9 | 9 | 7 | |
| `outline/t-struct.js` | 47 | 47 | 7 | |
| `outline/t1.js` | 47 | 47 | 13 | |
| `pen/t-label.js` | 9 | 9 | 4 | |
| `positioning/t-accept-all.js` | 21 | 21 | 2 | |
| `positioning/t-drift.js` | 5 | 5 | 4 | |
| `positioning/t-missing.js` | 10 | 10 | 2 | |
| `positioning/t-save-owner.js` | 5 | 5 | 3 | |
| `positioning/t1.js` | 78 | 78 | 6 | |
| `positioning/t2.js` | 40 | 40 | 6 | |
| `publish/t-finish-done.js` | new | 22 | 4 | New in stage 2 |
| `publish/t-finish.js` | new | 57 | 6 | New in stage 2 |
| `publish/t-kit.js` | new | 80 | 11 | New in stage 2 |
| `publish/t-offline-ok.js` | new | 26 | 7 | New in stage 2 |
| `publish/t-rail.js` | new | 26 | 9 | New in stage 2 |
| `publish/t-shell.js` | new | 97 | 12 | New in stage 2 |
| `publish/t-zip-same.js` | new | 13 | 5 | New in stage 2 |
| `publish/t-zip-stop.js` | new | 29 | 13 | New in stage 2 |
| `publish/t-zip.js` | new | 37 | 6 | New in stage 2 |
| `qc/t-a11y.js` | 28 | 28 | 4 | |
| `qc/t-e17-parts.js` | 25 | 25 | 4 | |
| `qc/t-e18-blanks.js` | 19 | 19 | 4 | |
| `qc/t-e19-refs.js` | 13 | 13 | 3 | |
| `qc/t-first.js` | 18 | 18 | 2 | |
| `qc/t-marks.js` | 49 | 49 | 11 | |
| `qc/t-ok.js` | 42 | 42 | 5 | |
| `qc/t-open.js` | 89 | 89 | 19 | |
| `qc/t-promise.js` | 155 | 155 | 10 | |
| `qc/t-run.js` | 55 | 55 | 5 | |
| `qc/t-states.js` | 50 | 50 | 5 | |
| `qc/t-steps.js` | 277 | 277 | 37 | |
| `qc/t-to08.js` | 6 | 6 | 2 | |
| `research/t-from.js` | 9 | 9 | 2 | |
| `research/t-import.js` | 33 | 33 | 65 | |
| `research/t-missing.js` | 16 | 16 | 2 | |
| `research/t-stale.js` | 19 | 19 | 4 | |
| `settings/t-footer.js` | 41 | 41 | 8 | |
| `settings/t-settings.js` | 50 | 50 | 11 | |
| `title/t-hyphen.js` | 4 | 4 | 2 | |
| `title/t-missing.js` | 11 | 11 | 2 | |
| `title/t-note.js` | 8 | 8 | 2 | |
| `title/t1.js` | 53 | 53 | 7 | |
| `topic/t-import-said.js` | 32 | 32 | 4 | |
| `write/t-batch2.js` | 28 | 28 | 8 | |
| `write/t-chapter.js` | 43 | 43 | 12 | |
| `write/t-checks.js` | 119 | 119 | 28 | |
| `write/t-complete.js` | 40 | 40 | 16 | |
| `write/t-draft.js` | 44 | 44 | 17 | |
| `write/t-e17-about-alsoby.js` | 70 | 70 | 11 | |
| `write/t-e17-improve.js` | 26 | 26 | 6 | |
| `write/t-e17-parts.js` | 55 | 55 | 14 | |
| `write/t-e17-shell.js` | 64 | 64 | 4 | |
| `write/t-e17-states.js` | 19 | 19 | 8 | |
| `write/t-e18-blanks.js` | 32 | 32 | 5 | |
| `write/t-e18-draft.js` | 87 | 87 | 16 | |
| `write/t-e19-refs.js` | 6 | 6 | 3 | |
| `write/t-empty.js` | 13 | 13 | 22 | |
| `write/t-fix.js` | 75 | 75 | 13 | |
| `write/t-fixes.js` | 32 | 32 | 19 | |
| `write/t-gen-ends.js` | 43 | 43 | 14 | |
| `write/t-generate.js` | 48 | 48 | 10 | |
| `write/t-idle.js` | 5 | 5 | 6 | |
| `write/t-improve.js` | 120 | 120 | 28 | |
| `write/t-ms-head.js` | 12 | 12 | 2 | |
| `write/t-queue.js` | 71 | 71 | 12 | |
| `write/t-ready.js` | 38 | 38 | 26 | |
| `write/t-review-all.js` | 52 | 52 | 21 | |
| `write/t-selection.js` | 21 | 21 | 11 | |
| `write/t-timing.js` | 11 | 11 | 35 | |
| `write/t-versions.js` | 37 | 37 | 7 | |
| `write/t1.js` | 56 | 56 | 5 | |

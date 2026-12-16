# v3 stage 1, Part 8b: full proof on 2e5fecb

Run Dec 15 and 16, 2026, on `claude/v3-release` = `2e5fecb`. Tests only: no app change, mocks only.

## Result
**All checks pass: 7,024 of 7,024, 0 fail, no open point.**

The total comes from two browsers, not from one full sweep. 154 files are counted from Google Chrome (5 of them also ran in Chromium, same counts). The 6 files Chrome
could not finish, and `qc/t-first.js` after its fix, ran in Playwright's Chromium.

| Step | PASS |
|---|---|
| Chrome sweep (161 files) | 6,553 |
| The 6 cut files, in Chromium (479, of which 9 were already counted) | + 470 |
| `qc/t-first.js` after the fix (18, of which 17 were already counted) | + 1 |
| **Final total** (expected 7,024) | **7,024** |

## The Chrome finding
- The system Google Chrome (159.0.8154.108) closes itself about 32 s after launch, also when started alone with an
  empty profile. Claude chat's own run and the owner's own Terminal were also cut at 32 s.
- A Mac restart and a Chrome update did not help.
- The cause is unknown. The updater log shows nothing.
- So it is not the tests, the app or Claude Code. Any test file that needs more than about 30 s is cut.

## The switch to Chromium
- Installed (owner's OK): Chrome for Testing 154.0.8037.0, Playwright's own Chromium, 191 MB download, 360 MB on disk,
  in `~/Library/Caches/ms-playwright/`. The system Chrome is not touched.
- Probe: alive at every check from 11 s to 129 s (12 checks, one about every 10 s), then closed by the probe.
- New file `tests/browser/playwright-cli.json`: `browserName` and `channel` are `chromium`. This channel uses the full
  browser in its normal headless mode, as Chrome did, not the smaller headless shell.
- `tests/browser/run.sh`, last `open` line: `--config="$HERE/playwright-cli.json"`. Nothing else in it changed.
- Not changed: the Node scripts that start Chrome on their own (`tests/browser/format/lib.mjs`, `channel: 'chrome'`).

### The 6 files, with the owner's script
| File | PASS | Expected | FAIL | Page errors | Seconds |
|---|---|---|---|---|---|
| `cover/t-export.js` | 130 | 130 | 0 | **1** | 45 |
| `export/t-cut.js` | 12 | 12 | 0 | 0 | 63 |
| `export/t-repeats.js` | 16 | 16 | 0 | 0 | 63 |
| `qc/t-steps.js` | 277 | 277 | 0 | 0 | 38 |
| `research/t-import.js` | 33 | 33 | 0 | 0 | 65 |
| `write/t-timing.js` | 11 | 11 | 0 | 0 | 35 |
| **Total** | **479** | **479** | **0** | **1** | |

In this run the script marked `cover/t-export.js` NOT OK because of the page error ("1 of 6 files not OK"). After the
cover mock fix below, the file run alone gives 130 pass and 0 page errors.

### Cross-check: Chromium against Chrome
| File | Chromium | Chrome | Equal |
|---|---|---|---|
| `metadata/t-shell.js` | 62 | 62 | yes |
| `metadata/t-a11y.js` | 47 | 47 | yes |
| `books/t-rename-locked.js` | 22 | 22 | yes |
| `qc/t-marks.js` | 49 | 49 | yes |
| `format/t-shell.js` | 29 | 29 | yes |

0 fail and 0 page errors in all 5.

## The t-first fix
`qc/t-first.js`, last check: it now opens step 11, which has no screen yet, and expects 01. Alone: 18 pass, 0 fail.

## Closed: the cover mock had no 10 Metadata data
`cover/t-export.js` presses Next on 09, and 10 opens (since Part 4). The cover mock did not know `metadata_json`, so
its catch-all answered `[]`. Step 10 then stopped with "Cannot read properties of undefined (reading 'series_name')"
(`js/book-metadata.js:1824`). It is not a browser difference: the old `qc/t-first.js` gave the same error in Chrome.
It is not an app fault with real data: 0042 `metadata_json` always returns `book`, or null, and null is handled in
`getMetadata`.

Fixed on Dec 16: `tests/browser/cover/mock.js` answers `metadata_json` with the book and an empty, unlocked row.
`cover/t-export.js`: 130 pass, 0 fail, 0 page errors. `cover/t-shell.js`: 62 pass, 0 fail, 0 page errors.

## Later list
- `tests/browser/format/lib.mjs` still uses `channel: 'chrome'` (real engine checks, outside the sweep).

---
Below is the record of the Chrome sweep, as it was before the switch.

## The Chrome sweep
6 browser files did not finish, because Chrome was killed after about 30 s.
1 test file (`qc/t-first.js`) failed its last check: the check was out of date, because step 10 now has a screen.

| Proof | Result | Expected | Equal |
|---|---|---|---|
| Browser sweep, Chrome only | 161 files run, 6,553 pass | 161 files, 7,024 | no; 7,024 after the switch, see above |
| SQL, own cluster on port 55442 | 4,259 pass, 0 fail, 50 files | at least 4,225 | yes |
| Deno `tests/` | 2,601 pass, 0 fail | 2,601 | yes |
| Deno generate | 555 pass, 0 fail | 555 | yes (note 1) |
| Print fingerprints | `6c329ff7`, `5979bce3`, `818d16ad` | same | yes |
| Output hashes | 76 lines, `diff` empty | 76 | yes |
| EPUBCheck golden | 24 files, 0/0/0 | 0/0/0 | yes |
| Split fixtures `--check` | 24 files equal | equal | yes |

Note 1: generate needs `--allow-read=supabase/functions/generate,supabase/migrations`. With the old command in
`tests/README.md:9` it gave 531 pass, 1 failed, because `lib.metadata_ai.test.ts` reads the 0042 migration.
The README command is now corrected, and run as written it gives 555 pass, 0 fail.

## Chrome probe
Still killed at about 30 s: it answered at 31 s and was gone at 37 s (one check every 6 s).

## From 6,553 to 7,024
"Last full count" is from the sweeps of Dec 14. The gap is fully explained: 468 + 2 + 1 = 471.

| File | Now | Last full count | Missing | Why |
|---|---|---|---|---|
| `cover/t-export.js` | 0 | 130 | 130 | NO RESULT, browser killed |
| `export/t-cut.js` | 0 | 12 | 12 | NO RESULT, browser killed |
| `export/t-repeats.js` | 0 | 16 | 16 | NO RESULT, browser killed |
| `qc/t-steps.js` | 0 | 277 | 277 | NO RESULT, browser killed |
| `research/t-import.js` | 0 | 33 | 33 | NO RESULT, browser killed |
| `write/t-timing.js` | 9 | 11 | 2 | Cut off at 31 s, "browser has been closed" |
| `qc/t-first.js` | 17 | 18 | 1 | Out of date check, below |

## FAIL and flake list
- **Real: `qc/t-first.js`, last check.** Same result in the sweep and in 2 reruns alone, so not a flake. Lines 37 to 40
  expect that step 10 has no screen and opens 01. Step 10 has a screen since Part 4 (`786c21d`). The qc mock also has
  no 10 Metadata data, so the page stops with "Cannot read properties of undefined (reading 'series_name')"
  (`js/book-metadata.js:1824`). Fixed on Dec 16, see "The t-first fix".
- **Not a fail: `delete/t-dialog.js`.** The table counts 1 FAIL, but that line is a printed label (`FAIL: [...]`, the
  list shown when the counts cannot load). Its one check passes, also in 2 reruns. Known since the PACKAGE gate.
- **Flakes: none.**

## Per suite
| Suite | Files | PASS | Files with a problem |
|---|---|---|---|
| books | 4 | 135 | |
| brief | 10 | 188 | |
| cover | 43 | 2,431 | 1 no result |
| delete | 1 | 1 | |
| export | 3 | 75 | 2 no result |
| format | 19 | 630 | |
| metadata | 15 | 633 | |
| outline | 7 | 236 | |
| pen | 1 | 9 | |
| positioning | 6 | 159 | |
| qc | 13 | 548 | 1 no result, 1 fail |
| research | 4 | 44 | 1 no result |
| settings | 2 | 91 | |
| title | 4 | 76 | |
| topic | 1 | 32 | |
| write | 28 | 1,265 | 1 cut off |
| **Total** | **161** | **6,553** | |

## Per file
PASS = lines that match `^"?PASS`. The seconds include starting the browser.

| File | PASS | FAIL | Seconds | Status |
|---|---|---|---|---|
| `books/t-badge.js` | 54 | 0 | 8 | ok |
| `books/t-brand.js` | 33 | 0 | 8 | ok |
| `books/t-rename-locked.js` | 22 | 0 | 2 | ok |
| `books/t-words.js` | 26 | 0 | 6 | ok |
| `brief/t-accept-all.js` | 15 | 0 | 4 | ok |
| `brief/t-book-type.js` | 21 | 0 | 9 | ok |
| `brief/t-chapters.js` | 24 | 0 | 14 | ok |
| `brief/t-help-more.js` | 23 | 0 | 6 | ok |
| `brief/t-length.js` | 32 | 0 | 15 | ok |
| `brief/t-missing.js` | 13 | 0 | 4 | ok |
| `brief/t-partial.js` | 14 | 0 | 3 | ok |
| `brief/t-rail.js` | 12 | 0 | 4 | ok |
| `brief/t-references.js` | 21 | 0 | 12 | ok |
| `brief/t-trims.js` | 13 | 0 | 8 | ok |
| `cover/t-a11y.js` | 72 | 0 | 3 | ok |
| `cover/t-adjust.js` | 54 | 0 | 14 | ok |
| `cover/t-blurb.js` | 71 | 0 | 22 | ok |
| `cover/t-bookdata.js` | 35 | 0 | 4 | ok |
| `cover/t-canvas.js` | 48 | 0 | 5 | ok |
| `cover/t-checks.js` | 98 | 0 | 8 | ok |
| `cover/t-color.js` | 37 | 0 | 3 | ok |
| `cover/t-crop.js` | 52 | 0 | 11 | ok |
| `cover/t-effects.js` | 81 | 0 | 5 | ok |
| `cover/t-export-real.js` | 31 | 0 | 5 | ok |
| `cover/t-export.js` | 0 | 0 | 33 | NO RESULT |
| `cover/t-fonts.js` | 34 | 0 | 4 | ok |
| `cover/t-icons.js` | 36 | 0 | 4 | ok |
| `cover/t-images-a11y.js` | 65 | 0 | 2 | ok |
| `cover/t-layers.js` | 55 | 0 | 4 | ok |
| `cover/t-layouts.js` | 61 | 0 | 14 | ok |
| `cover/t-locked.js` | 23 | 0 | 5 | ok |
| `cover/t-multi.js` | 53 | 0 | 6 | ok |
| `cover/t-my.js` | 44 | 0 | 5 | ok |
| `cover/t-narrow.js` | 45 | 0 | 10 | ok |
| `cover/t-offline.js` | 50 | 0 | 17 | ok |
| `cover/t-palettes.js` | 20 | 0 | 3 | ok |
| `cover/t-pdf.js` | 29 | 0 | 3 | ok |
| `cover/t-preview.js` | 53 | 0 | 4 | ok |
| `cover/t-records.js` | 33 | 0 | 7 | ok |
| `cover/t-replace-name.js` | 62 | 0 | 9 | ok |
| `cover/t-save.js` | 33 | 0 | 11 | ok |
| `cover/t-shapes.js` | 72 | 0 | 7 | ok |
| `cover/t-shell.js` | 62 | 0 | 4 | ok |
| `cover/t-size.js` | 48 | 0 | 11 | ok |
| `cover/t-snap.js` | 56 | 0 | 12 | ok |
| `cover/t-split-read.js` | 218 | 0 | 3 | ok |
| `cover/t-split-smask.js` | 12 | 0 | 5 | ok |
| `cover/t-split.js` | 211 | 0 | 11 | ok |
| `cover/t-stock-browse.js` | 32 | 0 | 28 | ok |
| `cover/t-stock-retry.js` | 35 | 0 | 29 | ok |
| `cover/t-stock.js` | 125 | 0 | 8 | ok |
| `cover/t-strip.js` | 17 | 0 | 6 | ok |
| `cover/t-suggest.js` | 93 | 0 | 15 | ok |
| `cover/t-text.js` | 55 | 0 | 3 | ok |
| `cover/t-tpl.js` | 21 | 0 | 2 | ok |
| `cover/t-undo.js` | 21 | 0 | 9 | ok |
| `cover/t-uploads.js` | 78 | 0 | 6 | ok |
| `delete/t-dialog.js` | 1 | 1 (a label) | 7 | ok, not a fail |
| `export/t-cut.js` | 0 | 0 | 31 | NO RESULT |
| `export/t-export.js` | 75 | 0 | 17 | ok |
| `export/t-repeats.js` | 0 | 0 | 33 | NO RESULT |
| `format/t-dialogs.js` | 18 | 0 | 3 | ok |
| `format/t-e17-1-scroll.js` | 27 | 0 | 11 | ok |
| `format/t-e17-rows.js` | 48 | 0 | 8 | ok |
| `format/t-e18-2-shapes.js` | 30 | 0 | 4 | ok |
| `format/t-e18-ready.js` | 23 | 0 | 5 | ok |
| `format/t-e19-refs.js` | 19 | 0 | 4 | ok |
| `format/t-engine-crash.js` | 8 | 0 | 4 | ok |
| `format/t-export.js` | 77 | 0 | 30 | ok |
| `format/t-full.js` | 25 | 0 | 7 | ok |
| `format/t-kindle.js` | 81 | 0 | 13 | ok |
| `format/t-large.js` | 28 | 0 | 8 | ok |
| `format/t-preview.js` | 36 | 0 | 8 | ok |
| `format/t-screen.js` | 65 | 0 | 7 | ok |
| `format/t-shell.js` | 29 | 0 | 4 | ok |
| `format/t-states.js` | 25 | 0 | 15 | ok |
| `format/t-strip.js` | 2 | 0 | 2 | ok |
| `format/t-tall.js` | 15 | 0 | 6 | ok |
| `format/t-tocheck.js` | 18 | 0 | 10 | ok |
| `format/t-trim.js` | 56 | 0 | 4 | ok |
| `metadata/t-a11y.js` | 47 | 0 | 9 | ok |
| `metadata/t-audience-ai.js` | 44 | 0 | 8 | ok |
| `metadata/t-categories.js` | 32 | 0 | 4 | ok |
| `metadata/t-description-ai.js` | 63 | 0 | 14 | ok |
| `metadata/t-description.js` | 50 | 0 | 18 | ok |
| `metadata/t-details.js` | 51 | 0 | 16 | ok |
| `metadata/t-finish.js` | 68 | 0 | 4 | ok |
| `metadata/t-keep-copy.js` | 28 | 0 | 9 | ok |
| `metadata/t-keep.js` | 21 | 0 | 8 | ok |
| `metadata/t-keywords.js` | 43 | 0 | 9 | ok |
| `metadata/t-locked.js` | 35 | 0 | 4 | ok |
| `metadata/t-print-ready.js` | 43 | 0 | 9 | ok |
| `metadata/t-review.js` | 25 | 0 | 5 | ok |
| `metadata/t-shell.js` | 62 | 0 | 6 | ok |
| `metadata/t-title-ai.js` | 21 | 0 | 3 | ok |
| `outline/t-approve.js` | 44 | 0 | 9 | ok |
| `outline/t-blank.js` | 6 | 0 | 3 | ok |
| `outline/t-check.js` | 37 | 0 | 10 | ok |
| `outline/t-generate.js` | 46 | 0 | 9 | ok |
| `outline/t-running.js` | 9 | 0 | 7 | ok |
| `outline/t-struct.js` | 47 | 0 | 7 | ok |
| `outline/t1.js` | 47 | 0 | 14 | ok |
| `pen/t-label.js` | 9 | 0 | 4 | ok |
| `positioning/t-accept-all.js` | 21 | 0 | 3 | ok |
| `positioning/t-drift.js` | 5 | 0 | 4 | ok |
| `positioning/t-missing.js` | 10 | 0 | 2 | ok |
| `positioning/t-save-owner.js` | 5 | 0 | 3 | ok |
| `positioning/t1.js` | 78 | 0 | 6 | ok |
| `positioning/t2.js` | 40 | 0 | 6 | ok |
| `qc/t-a11y.js` | 28 | 0 | 4 | ok |
| `qc/t-e17-parts.js` | 25 | 0 | 3 | ok |
| `qc/t-e18-blanks.js` | 19 | 0 | 3 | ok |
| `qc/t-e19-refs.js` | 13 | 0 | 3 | ok |
| `qc/t-first.js` | 17 | 0 (stops with ERR) | 12 | FAIL, last check |
| `qc/t-marks.js` | 49 | 0 | 11 | ok |
| `qc/t-ok.js` | 42 | 0 | 4 | ok |
| `qc/t-open.js` | 89 | 0 | 18 | ok |
| `qc/t-promise.js` | 155 | 0 | 10 | ok |
| `qc/t-run.js` | 55 | 0 | 5 | ok |
| `qc/t-states.js` | 50 | 0 | 5 | ok |
| `qc/t-steps.js` | 0 | 0 | 32 | NO RESULT |
| `qc/t-to08.js` | 6 | 0 | 2 | ok |
| `research/t-from.js` | 9 | 0 | 2 | ok |
| `research/t-import.js` | 0 | 0 | 33 | NO RESULT |
| `research/t-missing.js` | 16 | 0 | 3 | ok |
| `research/t-stale.js` | 19 | 0 | 3 | ok |
| `settings/t-footer.js` | 41 | 0 | 7 | ok |
| `settings/t-settings.js` | 50 | 0 | 11 | ok |
| `title/t-hyphen.js` | 4 | 0 | 2 | ok |
| `title/t-missing.js` | 11 | 0 | 2 | ok |
| `title/t-note.js` | 8 | 0 | 3 | ok |
| `title/t1.js` | 53 | 0 | 7 | ok |
| `topic/t-import-said.js` | 32 | 0 | 3 | ok |
| `write/t-batch2.js` | 28 | 0 | 9 | ok |
| `write/t-chapter.js` | 43 | 0 | 11 | ok |
| `write/t-checks.js` | 119 | 0 | 27 | ok |
| `write/t-complete.js` | 40 | 0 | 16 | ok |
| `write/t-draft.js` | 44 | 0 | 16 | ok |
| `write/t-e17-about-alsoby.js` | 70 | 0 | 10 | ok |
| `write/t-e17-improve.js` | 26 | 0 | 6 | ok |
| `write/t-e17-parts.js` | 55 | 0 | 14 | ok |
| `write/t-e17-shell.js` | 64 | 0 | 4 | ok |
| `write/t-e17-states.js` | 19 | 0 | 8 | ok |
| `write/t-e18-blanks.js` | 32 | 0 | 6 | ok |
| `write/t-e18-draft.js` | 87 | 0 | 16 | ok |
| `write/t-e19-refs.js` | 6 | 0 | 2 | ok |
| `write/t-empty.js` | 13 | 0 | 21 | ok |
| `write/t-fix.js` | 75 | 0 | 13 | ok |
| `write/t-fixes.js` | 32 | 0 | 19 | ok |
| `write/t-gen-ends.js` | 43 | 0 | 14 | ok |
| `write/t-generate.js` | 48 | 0 | 10 | ok |
| `write/t-idle.js` | 5 | 0 | 6 | ok |
| `write/t-improve.js` | 120 | 0 | 28 | ok |
| `write/t-ms-head.js` | 12 | 0 | 2 | ok |
| `write/t-queue.js` | 71 | 0 | 12 | ok |
| `write/t-ready.js` | 38 | 0 | 26 | ok |
| `write/t-review-all.js` | 52 | 0 | 20 | ok |
| `write/t-selection.js` | 21 | 0 | 10 | ok |
| `write/t-timing.js` | 9 | 0 | 31 | CUT OFF by the browser kill |
| `write/t-versions.js` | 37 | 0 | 7 | ok |
| `write/t1.js` | 56 | 0 | 5 | ok |

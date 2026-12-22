# v3 stage 3, Part 11b: full proof on db76a4a

Run Dec 22, 2026, on `claude/v3-stage3-aplus` = `db76a4a` (not pushed), functions tree `e02f670b`. Tests only: no app
change, no test change, mocks only. No AI, no live database, no apply, no deploy. Book 919ca117 was not touched.

## Result
**Every check passes: 8,293 of 8,293 in 217 browser files.** Two files each had one failing check in the parallel sweep.
Each passed when it ran once more alone. By the task's rule they are not findings. They are listed below as flakes.

| Browser sweep, Playwright Chromium | First run, 5 lanes | After the two reruns |
|---|---|---|
| Files | 217 | 217 |
| PASS | 8,291 | **8,293** |
| FAIL | 2 | **0** |
| Errors (ERR) | 0 | 0 |
| Page errors | 0 | 0 |
| Files without a result | 0 | 0 |
| Files cut off | 0 | 0 |
| Files over 30 s | 9 | 9 |

The runner also counted the printed label in `delete/t-dialog.js` as a FAIL line, so its own total says 3. That file's one
check passes. The stage 1 and stage 2 reports say the same.

| Proof | Result | Expected | Equal |
|---|---|---|---|
| Deno `tests/` | 2,830 pass, 0 fail | 2,830 | yes |
| Deno generate | 591 pass, 0 fail | 591 | yes |
| Deno stock | 154 pass, 0 fail | 154 | yes |
| SQL, each file on a fresh database | 56 files, **5,101 pass, 0 fail** | 0 fail (5,101 at the 0044 STOP) | yes |
| `race_0032.sh`, 10 rounds | 0 failed (S1, S2, S3 10 of 10; both controls saw their race) | 0 failed | yes |
| Print fingerprints | `6c329ff7`, `5979bce3`, `818d16ad` | same | yes |
| Output hashes | 76 lines, `diff` with the saved baseline empty | 76 | yes |
| EPUBCheck 5.4.0 golden | 24 files, 0 fatal, 0 errors, 0 warnings; our 3 checks pass on all | 0/0/0 | yes |
| Cover golden file | `cover-golden.json` matches the design | match | yes |
| Split fixtures `--check` | 24 files equal | 24 | yes |
| The 3 recorded split reads (`parts*.json`) | sha256 equal before and after the sweep | equal | yes |
| A+ goldens | 134 pass, 0 fail, 10 picture hashes equal | 134 | yes |

## The two flakes
| File | Sweep | Alone | The check that failed |
|---|---|---|---|
| `qc/t-marks.js` | 48 pass, 1 fail | 49 / 0 | "rail 01 to 11" (line 54): all 11 rows were there, but each measured 0 x 0 |
| `write/t-e18-blanks.js` | 31 pass, 1 fail | 32 / 0 | "v1 keeps AI DRAFT, v2 has none" (line 128): the Versions list still had only v1 |

- **Likely cause, not proven:** both checks read the page right after another part of it changed, with no wait for their own
  part. `t-marks` waits for the title "Write", then measures the rail. Size 0 with an empty `display` is what a row that was
  just replaced gives. `t-e18-blanks` waits for the footer "Saved as v2", then reads the list.
- Both ran while 4 other browsers were working. The stage 2 sweep ran one file at a time and saw neither.
- Stage 3 changed neither test file. Each file ran alone only once, so this does not say how often they flake.
- `qc/t-marks.js` flaked before too, at another check (line 76, PACKAGE gate G3).
- Possible later fix, in the tests: wait for the rail rows to have a size, and for the v2 row. Not done here.

## Flake check (Dec 22)
Asked at the STOP 11b review: Part 10b changed when `js/book.js` shows the header, and `t-marks` failed on rail rows of 0 x 0.
Both files ran 5 times on HEAD `db76a4a`, then 5 times on a worktree of `4da7ae7` (before Part 10b). The setup was the
sweep's: a fresh browser per run, and 4 more lanes that ran other `publish`, `qc` and `write` files all the time.

| Run | `t-marks`, db76a4a | `t-marks`, 4da7ae7 | `t-e18-blanks`, db76a4a | `t-e18-blanks`, 4da7ae7 |
|---|---|---|---|---|
| 1 | pass (49) | pass (49) | pass (32) | pass (32) |
| 2 | pass (49) | pass (49) | pass (32) | **fail** (31, 1) |
| 3 | pass (49) | pass (49) | pass (32) | **fail** (31, 1) |
| 4 | pass (49) | pass (49) | **fail** (31, 1) | **fail** (31, 1) |
| 5 | pass (49) | pass (49) | pass (32) | pass (32) |
| **Failed** | **0 of 5** | **0 of 5** | **1 of 5** | **3 of 5** |

- **HEAD does not fail more than 4da7ae7.** So this is not a finding of Part 10b.
- **`t-e18-blanks`:** an old flake under load. Every failure was the same check as in the sweep (line 128): the list still had
  only v1.
- **`t-marks`:** the 0 x 0 did not come back, in 10 runs. So the runs do not show its cause. From the code: `renderNav` replaces
  the whole rail (`nav.innerHTML`), and a row read while it is replaced measures 0 x 0. Part 10b did not change `renderNav`
  or where it is called; it only moved `head.hidden = false` and added a check in the Back handler.
- **A third file flaked, as one of the load files:** `write/t-e18-draft.js` failed on both trees, 2 times on db76a4a and 3 times on
  4da7ae7 (a null `textContent`; "Use this: the editor shows the line"). It passed in the sweep (87/0).

## How it ran
- Every `tests/browser/<suite>/t*.js`, never `t-shots*`. `cover/t-export-real.js` is in, as in stage 2.
- Each file through `tests/browser/run.sh`, unchanged, in a fresh browser that was closed before and after the file.
- 5 lanes, each with its own session name. A small `playwright-cli` wrapper in the scratchpad gave the names and let only
  one browser open at a time.
- PASS = lines that match `^"?PASS`. FAIL, ERR and PAGEERR lines and the exit code were counted too.
- `publish/t-zip-same.js` ran in the sweep (13/0) and once more alone in a fresh browser (13/0).
- SQL: `run.sh` in 4 parts, each on its own throwaway cluster (ports 55433 to 55436), with `reset.sh` before every file.

| Run | Time |
|---|---|
| Browser sweep | 501 s (8 min 21 s); the files took 2,330 s together |
| The three files alone | 22 s |
| SQL | 27 s for the longest of the 4 parts |
| `race_0032.sh` | 22 s |
| Deno `tests/`, run first and alone because of its speed tests | 13 s |
| Deno generate, stock | 5 s, under 1 s |
| A+ goldens | 1 s |

## From stage 2 to now
| Step | Files | PASS |
|---|---|---|
| Stage 2 final | 170 | 7,411 |
| The `aplus` suite, new | + 44 | + 844 |
| `cover/t-aplus-use.js` and `cover/t-assets-full.js`, new | + 2 | + 25 |
| `publish/t-aplus-card.js`, new | + 1 | + 13 |
| **Now** | **217** | **8,293** |

**All 170 old files have the same count as in stage 2.** 168 had it in the sweep, and the two flakes had it alone. The
comparison was made by script against the per-file table in `2026-12-17-v3-stage2-sweep.md`.

Four old test files changed in stage 3, with the same number of checks: `cover/t-narrow.js` (where its picture goes),
`publish/t-rail.js` (its stub of 09 is removed at the end), `publish/t-finish-done.js` and `publish/t-kit.js` (11's A+
button is on now).

## Per suite
| Suite | Files | Stage 2 | Now | Reason if different |
|---|---|---|---|---|
| aplus | 44 | 0 | 844 | New suite |
| books | 4 | 135 | 135 | |
| brief | 10 | 188 | 188 | |
| cover | 45 | 2,561 | 2,586 | 2 new files |
| delete | 1 | 1 | 1 | |
| export | 3 | 103 | 103 | |
| format | 19 | 630 | 630 | |
| metadata | 15 | 633 | 633 | |
| outline | 7 | 236 | 236 | |
| pen | 1 | 9 | 9 | |
| positioning | 6 | 159 | 159 | |
| publish | 10 | 387 | 400 | 1 new file |
| qc | 13 | 826 | 826 | 825 in the sweep, `t-marks` alone gave the last one |
| research | 4 | 77 | 77 | |
| settings | 2 | 91 | 91 | |
| title | 4 | 76 | 76 | |
| topic | 1 | 32 | 32 | |
| write | 28 | 1,267 | 1,267 | 1,266 in the sweep, `t-e18-blanks` alone gave the last one |
| **Total** | **217** | **7,411** | **8,293** | |

## The new stage 3 files
All have 0 FAIL. The seconds are from the sweep.

| File | PASS | Seconds |
|---|---|---|
| `aplus/t-download.js` | 24 | 4 |
| `aplus/t-download-net.js` | 12 | 6 |
| `aplus/t-download-stop.js` | 17 | 5 |
| `aplus/t-draft-a11y.js` | 16 | 4 |
| `aplus/t-draft-confirm.js` | 16 | 5 |
| `aplus/t-draft-errors.js` | 30 | 3 |
| `aplus/t-draft-notes.js` | 18 | 3 |
| `aplus/t-draft-run.js` | 29 | 4 |
| `aplus/t-draft-save.js` | 15 | 5 |
| `aplus/t-editor-bars.js` | 20 | 4 |
| `aplus/t-editor-layers.js` | 24 | 4 |
| `aplus/t-editor-narrow.js` | 17 | 3 |
| `aplus/t-editor-open.js` | 19 | 5 |
| `aplus/t-editor-panels.js` | 28 | 5 |
| `aplus/t-editor-save.js` | 19 | 8 |
| `aplus/t-editor-text.js` | 22 | 5 |
| `aplus/t-editor-upload.js` | 17 | 4 |
| `aplus/t-head-back.js` | 12 | 5 |
| `aplus/t-leave.js` | 15 | 6 |
| `aplus/t-leave-tabs.js` | 7 | 11 |
| `aplus/t-mods-900.js` | 14 | 3 |
| `aplus/t-mods-add.js` | 28 | 3 |
| `aplus/t-mods-kinds.js` | 28 | 12 |
| `aplus/t-mods-three.js` | 28 | 13 |
| `aplus/t-mods-tick.js` | 14 | 12 |
| `aplus/t-own-book.js` | 15 | 4 |
| `aplus/t-own-editor.js` | 26 | 13 |
| `aplus/t-own-fail.js` | 13 | 4 |
| `aplus/t-own-keys.js` | 14 | 6 |
| `aplus/t-own-list.js` | 10 | 3 |
| `aplus/t-own-missing.js` | 13 | 3 |
| `aplus/t-own-page.js` | 13 | 6 |
| `aplus/t-own-upload.js` | 36 | 13 |
| `aplus/t-page-cards.js` | 29 | 13 |
| `aplus/t-page-first.js` | 21 | 7 |
| `aplus/t-page-narrow.js` | 11 | 3 |
| `aplus/t-page-remake.js` | 20 | 4 |
| `aplus/t-page-remove.js` | 20 | 3 |
| `aplus/t-page-save.js` | 20 | 9 |
| `aplus/t-page-versions.js` | 15 | 6 |
| `aplus/t-rules.js` | 26 | 5 |
| `aplus/t-rules-go.js` | 15 | 6 |
| `aplus/t-rules-mark.js` | 14 | 4 |
| `aplus/t-safe.js` | 24 | 4 |
| `cover/t-aplus-use.js` | 14 | 4 |
| `cover/t-assets-full.js` | 11 | 3 |
| `publish/t-aplus-card.js` | 13 | 7 |
| **47 files** | **882** | |

## Files over 30 s
| File | Seconds now, 5 lanes | Seconds in stage 2, one at a time |
|---|---|---|
| `research/t-import.js` | 65 | 65 |
| `export/t-cut.js` | 64 | 63 |
| `export/t-repeats.js` | 63 | 64 |
| `cover/t-export.js` | 49 | 42 |
| `qc/t-steps.js` | 41 | 37 |
| `write/t-timing.js` | 35 | 35 |
| `format/t-export.js` | 32 | 31 |
| `cover/t-stock-browse.js` | 31 | 28 |
| `cover/t-stock-retry.js` | 31 | 29 |

None was cut off. The last two were under 30 s in stage 2. No stage 3 file is over 13 s.

## Tracked files
No test changed a tracked file. T8 (`docs/reviews/e16-stop9/73-locked-1024.png`) and `cover/t-split-read`'s fixtures are
equal. The one changed tracked file is an edit of this Part: "Not committed" is now "Committed db76a4a" in the Part 11a
report. The Part 10 report already said "Committed 559844a" (its 10b section, line 5). Its line 80 still says "Not
committed": that is the older report, kept as it was before 10b.

Every server, database and browser of this Part is stopped.

`git status --short` at the end:

```
 M docs/reviews/2026-12-22-v3-stage3-part11a-stop.md
?? docs/reviews/2026-12-08-e22-findout.md
?? docs/reviews/2026-12-22-v3-stage3-sweep.md
?? docs/reviews/e19-stop2/
?? docs/reviews/e19-stop3/
?? docs/reviews/package-gate-g1-notes.md
?? docs/reviews/package-gate-g3/stop14b/
?? docs/reviews/package-gate-g3/stop2a/
?? docs/reviews/package-gate-g3/stop8/
?? docs/reviews/produce-gate-2-g1-notes.md
?? "outside cover/"
```

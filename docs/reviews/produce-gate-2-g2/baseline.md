# PRODUCE gate 2, G2, Part 0: baseline (Dec 10, 2026)

Branch `claude/produce-gate-2-g2`, HEAD `0364ca9`, no tracked change. No code change in this Part.
Proof set S run once, as in `docs/reviews/2026-12-10-produce-gate-2-g2-plan.md`.

## Results vs the G1 baseline
| # | Check | G1 baseline | Part 0 | Equal |
|---|---|---|---|---|
| 1 | `deno test --allow-read tests/` | 2,477 pass | 2,477 pass, 0 fail | yes |
| 2 | `deno test --allow-read=supabase/functions/generate supabase/functions/generate/` | 510 pass | 510 pass, 0 fail | yes |
| 3 | SQL, `KDP_PG_PORT=55433 supabase/tests/sql/run.sh` | 3,668 pass | 3,668 pass, 0 fail | yes |
| 4 | Browser sweep, scratch `sweep.sh` (`t-shots*` skipped), `^"?PASS` | 141 files, 5,940 | 141 files, 5,940 | yes |
| 5 | `tools/print-fingerprint.mjs` | `6c329ff7`, `5979bce3`, `818d16ad` | `6c329ff7` = baseline, `5979bce3` = saved, `818d16ad` = saved | yes |
| 6 | `docs/reviews/package-gate-g3/hashes.mjs` | 76 lines | 76 lines, total all `71f80ff1…` | yes |

## Sweep per suite (files, PASS)
| Suite | Files | PASS |
|---|---|---|
| books | 3 | 84 |
| brief | 9 | 175 |
| cover | 42 | 2,505 |
| delete | 1 | 1 |
| export | 3 | 103 |
| format | 19 | 630 |
| outline | 7 | 235 |
| pen | 1 | 9 |
| positioning | 6 | 159 |
| qc | 12 | 537 |
| research | 4 | 77 |
| settings | 2 | 91 |
| title | 4 | 75 |
| write | 28 | 1,259 |
| **total** | **141** | **5,940** |

No failed check and no flake on the first run. `delete/t-dialog.js` prints one line that starts with `FAIL:`. That is the
name of its "counts failed to load" case (plain names), not a failed check. Its check line is `PASS delete dialog list`.

## Notes
- SQL: the 55433 cluster was already running from the G1 session. `KDP_PG_DATA` pointed at that cluster's data folder,
  so `reset.sh` reused it (fresh database per file). It was not stopped.
- Fingerprint tool: "11 changed files" are the files E17 and later changed on purpose against the Nov 27 E17 file list.
  That is expected. The three fingerprint lines are the proof.
- Hashes: `total all 71f80ff1…` equals PACKAGE G3 (`docs/reviews/package-gate-g3.md:37`) and E21 STOP 6. G1 kept no
  raw copy, so `hashes-baseline.txt` here is the Part 0 copy for the `diff` in Parts 1 to 6.
- T8 `docs/reviews/e16-stop9/73-locked-1024.png` was rewritten by the sweep and restored with `git restore`.
- No `git stash`. Browser sessions closed after the sweep (`playwright-cli list`: no browsers).

## Files
- `hashes-baseline.txt`: raw `hashes.mjs` output (76 lines).
- `fingerprint-baseline.txt`: raw `print-fingerprint.mjs` output.

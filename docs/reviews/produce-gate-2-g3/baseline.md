# PRODUCE gate 2, G3, Part 0: baseline (Dec 12, 2026)

Branch `claude/produce-gate-2-g3`, made from `main` = `be4ad72`. No code change in this Part.
Proof set S run once, as in `docs/reviews/2026-12-11-produce-gate-2-g3-plan.md`.

## Results
| # | Check | G2 | Part 0 | Equal |
|---|---|---|---|---|
| 1 | `deno test --allow-read tests/` | 2,480 | 2,480 pass, 0 fail | yes |
| 2 | `deno test --allow-read=supabase/functions/generate supabase/functions/generate/` | 519 | 519 pass, 0 fail | yes |
| 3 | SQL, `KDP_PG_PORT=55433 supabase/tests/sql/run.sh` | 3,668 | 3,668 pass, 0 fail | yes |
| 4 | Browser sweep, `t*.js` without `t-shots*`, `^"?PASS` | 141 files, 5,940 | 141 files, 5,940, 0 failed | yes |
| 5 | `tools/print-fingerprint.mjs` | `6c329ff7`, `5979bce3`, `818d16ad` | byte-equal output | yes |
| 6 | `docs/reviews/package-gate-g3/hashes.mjs` | 76 lines | 76 lines, `diff` empty | yes |
| 7 | `tools/make-split-fixtures.mjs --check` | 24 files | 24 files equal | yes |
| 8 | sha256 of the 3 recorded split reads | (new) | `split-reads-baseline.txt`; same after the sweep | - |

## Sweep pattern: the plan's C1 is not right
C1 says the old sweep used `t-*.js` and skipped 5 files. It did not. The G1 and G2 `sweep.sh` copies all loop over
`tests/browser/*/t*.js` and skip only `t-shots*`, and the G2 logs hold the 5 files. Counted on the files:
`t*.js` = 141, `t-*.js` = 136. So G2's 141 files / 5,940 already had them. The new pattern adds **no** file,
and the G3 sweep baseline equals G2's. G1 and G2 missed nothing here.

The 5 files that `t-*.js` would have skipped, all passing on `be4ad72`:

| File | PASS | FAIL |
|---|---|---|
| `outline/t1.js` | 47 | 0 |
| `positioning/t1.js` | 78 | 0 |
| `positioning/t2.js` | 40 | 0 |
| `title/t1.js` | 52 | 0 |
| `write/t1.js` | 56 | 0 |
| total | 273 | 0 |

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

Every file has the same PASS count as in the G2 Part 5a sweep. No flake, no rerun. `delete/t-dialog.js` prints one line that
starts with `FAIL:`. It is the name of its "counts failed to load" case, not a failed check.

## Last deployed generate
- Commit `212d0ca` (E20 Part 5b, Dec 7), `supabase/functions` tree `94c33e05`, platform version 41. Source:
  `docs/reviews/2026-12-07-e20-live-5b.md` lines 8 and 9 (owner's word). The E21 documents say no deploy. This
  session cannot read the deployed version, so Claude chat should confirm it before the Part 11 deploy.
- `git diff 212d0ca..main -- supabase/functions`: 4 added files, +351, 0 changed, all in `generate/`:
  `fixtures/part_improve_corpus.ts`, `fixtures/promise_check_corpus.ts`, `lib.part_improve_corpus.test.ts`,
  `lib.promise_check_corpus.test.ts`. Only the 2 test files import the 2 fixtures. So it is tests only, and the
  Part 11 deploy carries Part 3 alone. `main` tree: `75634bd9`. `stock` is unchanged.

## Notes
- SQL used the cluster that already runs on 55433. It was not stopped.
- T8 `docs/reviews/e16-stop9/73-locked-1024.png` was rewritten by the sweep and restored with `git restore`. No `git stash`.
- Browser sessions were closed after the sweep.

## Files
`hashes-baseline.txt`, `fingerprint-baseline.txt`, `split-reads-baseline.txt`.

# PRODUCE gate 2, G2: clean-up of 06 Write and 07 Quality Control (no behavior change)

Status: Final (STOP 6, Dec 11, 2026). Branch `claude/produce-gate-2-g2` from main `0364ca9`, Parts 1 to 5b committed
(`882e4d9` to `8794782`). Not pushed, not merged.
Plan: `docs/reviews/2026-12-10-produce-gate-2-g2-plan.md` (approved Dec 10 with the owner's additions C1 and C2).
Baseline: `docs/reviews/produce-gate-2-g2/` (`baseline.md`, `hashes-baseline.txt`, `fingerprint-baseline.txt`).
Findings (K4, K9, K10, K18) come from `docs/reviews/produce-gate-2-g1.md` §4. The E21 items come from G1's "G2 extras".

## 1. Summary

- G2 changed how the code reads and what the tests cover, not what the app does. All four G2 rows (K18, K10, K9, K4)
  are done, and the invisible E21 items (dead line, `t-shots6`, I2 fixture) are done.
- **Final check set S (Part 6) equals the Part 0 baseline.** The only count changes are new tests:
  +3 Deno tests in `tests/text-checks.test.js` (Part 3, K9) and +9 generate tests (Part 4, K4).
  Both print fingerprints and the references fingerprint are byte-equal, and all 76 hash lines are byte-equal (`diff` empty).
- **K9 speed:** a 06 Checks refresh with other sections went from 18.1 ms to 2.2 ms (median, section 4).
- **I2 soft-mask bake:** not proven fine. The bake is blank (0 painted pixels). That is a behavior fix, so it goes to
  G3 (medium). The fixture `smask.pdf` landed in G2; its test waits as `t-split-smask.js.txt` (section 6).
- **Deploy:** none needed. Part 4 added test files only under `supabase/functions/generate` (no code). No migration.
- **New for G3:** I2 (medium) and the 3 E21 words and behavior items (section 6).

## 2. Final check set S (Part 6) against the baseline

| # | Check | Part 0 | Part 6 | Difference |
|---|---|---|---|---|
| 1 | `deno test --allow-read tests/` | 2,477 | 2,480 | +3: `tests/text-checks.test.js` (Part 3, K9, incl. C2) |
| 2 | generate (`deno test`, type-checked) | 510 | 519 | +9: part_improve corpus 6, promise_check corpus 3 (Part 4, K4) |
| 3 | SQL (port 55433) | 3,668 / 0 | 3,668 / 0 | none |
| 4 | browser sweep (`t-shots*` skipped) | 141 files, 5,940 | 141 files, 5,940 | none (after the `t-e17-rows.js` rerun, below) |
| 5 | print fingerprint | `6c329ff7` | `6c329ff7` | none (= baseline) |
| 5 | parts fingerprint (9 sets x 96 builds) | `5979bce3` | `5979bce3` | none (= saved value) |
| 5 | references fingerprint (96 builds) | `818d16ad` | `818d16ad` | none (= saved value); whole output byte-equal (`cmp`) |
| 6 | `hashes.mjs` (76 lines) | total all `71f80ff1` | same | none: `diff` with `hashes-baseline.txt` empty |
| + | `node tools/make-split-fixtures.mjs --check` | 23 files equal | 24 files equal | +1: `smask.pdf` (Part 5b) |

Browser by suite (Part 6):

| Suite | Files | Part 0 | Part 6 | Difference |
|---|---|---|---|---|
| books | 3 | 84 | 84 | none |
| brief | 9 | 175 | 175 | none |
| cover | 42 | 2,505 | 2,505 | none |
| delete | 1 | 1 | 1 | none |
| export | 3 | 103 | 103 | none |
| format | 19 | 630 | 630 | none (624 in the sweep; `t-e17-rows.js` 42/48, then 48/48 alone twice) |
| outline | 7 | 235 | 235 | none |
| pen | 1 | 9 | 9 | none |
| positioning | 6 | 159 | 159 | none |
| qc | 12 | 537 | 537 | none |
| research | 4 | 77 | 77 | none |
| settings | 2 | 91 | 91 | none |
| title | 4 | 75 | 75 | none |
| write | 28 | 1,259 | 1,259 | none |
| **all** | **141** | **5,940** | **5,940** | **none** |

In the full sweep, `format/t-e17-rows.js` stopped at 42 of 48: a 10 s `waitForSelector` timeout on the 08 reload
button (`[data-fmt-bp-reload]`), with no failed check. Run alone it gave 48/48 twice. This is a known sweep flake
(`docs/reviews/2026-11-29-e17-1-stop1.md:100`, `docs/reviews/2026-12-09-e21-1-stop2.md:82`). G2 changed nothing in 08 Format.
`delete/t-dialog.js` prints one line that starts with `FAIL:`: the name of its "counts failed to load" case, not a
failed check (baseline note). After the sweep, `git restore docs/reviews/e16-stop9/73-locked-1024.png` (T8); `git status`
then showed only the untracked files. No `git stash` during the sweep. Browser sessions closed after it.

## 3. Per Part

### Part 0: baseline (no commit; folder committed now)
Branch `claude/produce-gate-2-g2` at `0364ca9`. S run once: every result equal to G1. `baseline.md`, the raw
`hashes-baseline.txt` (the `diff` copy) and `fingerprint-baseline.txt` written. Every S result above, Part 0 column.

### Part 1: K18 one browser hash · `882e4d9` · 4 files, +8/-22
- `js/outline-key.js` and `js/book-research.js` `inputsKey()` dropped their own copy of the 64-bit hash. Both now call
  `kdpSectionCheckKey.hash` at call time (the pattern `js/qc-promise-key.js:26` already used).
- `js/section-check-key.js` header: it is now the one browser copy. `app/book.html` unchanged (both callers run only
  after every script loaded).
- `tests/outline-key.test.js`: imports `js/section-check-key.js` first. Fixtures unchanged. The browser mocks keep
  their own copy (they play the server).
- C1 (before any edit): every page or test that loads `outline-key.js` or `book-research.js` also loads
  `section-check-key.js`: `app/book.html` and `tests/outline-key.test.js`. The limits-parity test reads
  `book-research.js` as text only.
- Proof: S all equal; hashes `diff` empty.

### Part 2: K10 two spacing tokens · `63bc799` · 1 file, +2/-2
- `css/app.css:3082` `.wr-chap-list li` `32px` to `var(--space-8)`; `:3331` `.wr-chk-meter` `gap: 4px` to `var(--space-1)`.
- Proof: `css-resolve.mjs css/app.css --rev 0364ca9` EQUAL, exit 0; S all equal; fingerprint file byte-equal.

### Part 3: K9 memo the others index · `c395625` · 3 files, +81/-9
- `js/text-checks.js`: the "seen" Map build moved out of `bookRepeats` verbatim into `othersIndex(others)`.
  `bookRepeats(md, others, index)` uses the index when given, else builds it. `check()` passes `opts.othersIndex`.
  New pure helper `othersMemo()` returns `(seq, list) => index`, rebuilt only when `seq` changes. Both exported.
- `js/write-checks.js` `codeChecks()`: one memo per controller; it passes the index only when the list is
  `others.list` (keyed by `others.seq`). Output unchanged.
- `tests/text-checks.test.js` +3: `check` with and without a prebuilt index deep-equal; `bookRepeats` with and without
  the index equal; C2 memo refresh (list A seq 1, then list B seq 2 reports only B's repeats; the same seq twice
  returns the same index, no rebuild).
- Proof: Deno 2,480; S else equal; hashes `diff` empty; fingerprints byte-equal. Timing in section 4.

### Part 4: K4 reply corpora · `d9ade64` · 4 new files, +351
- `supabase/functions/generate/fixtures/part_improve_corpus.ts` (138 lines) and `lib.part_improve_corpus.test.ts`
  (92 lines, 6 tests), through `L.interpretPartImprove`: clean and hostile About replies (made-up degrees, schools,
  awards, years, employers), clean and hostile blank cases (C4 blank drop), and the non-About control.
- `fixtures/promise_check_corpus.ts` (70 lines) and `lib.promise_check_corpus.test.ts` (51 lines, 3 tests), through
  `interpretPromiseCheck`: clean replies all `ok`, bad shapes all failed and not counted.
- The bad-shape code `ai_unavailable` sits on one line only (`lib.promise_check_corpus.test.ts:49`), so G3 K6 changes
  one line to `ai_bad_shape`. Made-up names only. No generate code change.
- Proof: generate 519 (510 + 9), type check passes; S else equal.

### Part 5a: E21 dead line and t-shots6 seed · `ff5f6bd` · 2 files, +2/-2
- `js/cover/import-map.js:516`: the dead `read && read.pages ? { pages } : {}` half dropped. The reader sets `pages`
  only on a good read (`import-pdf.js:255`), and `split-panel.js:172` maps only good reads.
- `tests/browser/cover/t-shots6.js`: the cause of the old "no mock errors" failure was the test seed (`:104` set a
  stored file key to `undefined`; `mock.js:496` read `.size` on it). The key is now left out. No app code.
- Proof: `t-shots6` 3/1 to 4/0 on a `git archive` copy (no tracked PNG rewritten); S all equal.

### Part 5b: I2 soft-mask fixture (test parked for G3) · `8794782` · 4 files, +66/-1
- `tools/make-split-fixtures.mjs` +21: its own builder for a made-up `smask.pdf` (a shape with an ExtGState soft mask
  fade). The 21 old PDFs stay byte-equal. No `expected.json` entry (the tool writes none for it).
- `tests/fixtures/split/smask.pdf` (1,058 bytes) and `fixtures.sha256` +1 line.
- `tests/cover-import-pdf.test.js`: the fixture count 22 to 23 (needed, see section 7).
- Result: the bake **is blank**, so no app change (behavior). Owner answer Dec 11: the fixture now, the test with the
  G3 fix. The test is kept unchanged as `docs/reviews/produce-gate-2-g2/t-split-smask.js.txt` (9 PASS, 2 FAIL today:
  the two I2 checks).
- Proof: `--check` 24 files equal; S all equal (sweep after a `t-size.js` rerun, section 7).

## 4. K9 timing

Scratch harness only (nothing in the repo), own `playwright-cli` session, closed after. The same seeded fixture as G1
(80,904 words). "06 Checks refresh with others", median per typing pause:

| | G1 | Before (Part 3) | After (Part 3) |
|---|---|---|---|
| refresh with others | 17.8 ms | 18.1 ms | 2.2 ms |
| refresh with no others (G1 reference) | 1.6 ms | | |

The first refresh after opening a section still takes about 18 ms: it builds the index once. Every later refresh
reuses it until another section changes (`others.seq`).

## 5. The E21 later list, sorted

| Item | Kind | Where | Result |
|---|---|---|---|
| Dead line (was `import-map.js:398`, now `:516`) | invisible | G2 5a | done, `ff5f6bd` |
| `t-shots6` "no mock errors" (old, failed on `545de5a`) | test-side only | G2 5a | done, `ff5f6bd`: cause was the test seed, not app code |
| I2 soft-mask bake not proven | new fixture + test | G2 5b | fixture `8794782`; bake blank, fix goes to G3 (section 6) |
| Summary "0 pictures" vs net note "1 picture" | words | G3 list | section 6 |
| Unequal crop-mark margin message | words / behavior | G3 list | section 6 |
| I6 ops cap checked after `getOperatorList` | behavior | G3 list | section 6 (security: no change proposed; owner choice) |
| I5 per-user `cover_assets` cap | migration | v3 | unchanged |

## 6. New for G3

1. **I2 soft-mask bake blank (medium).** pdf.js puts the mask group ops (beginGroup, shadingFill, endGroup) before
   setGState. The reader reads that shadingFill as its own shade part (group, full-page box), so a second blank layer
   (3,713 x 2,775) is baked and uploaded. `bakeOf` keeps only the part's own ops, so the mask is empty and the masked
   part bakes blank. Measured: both baked layers 0 painted pixels. Scratch diagnostic with the same render as `bakeOf`:
   own op only, 0 painted; own op + the mask's shadingFill, 1,077,750 painted, alpha 243 / 128 / 13 along the middle
   row (the fade). Fix in `js/cover/import-pdf.js`. Starting test: `docs/reviews/produce-gate-2-g2/t-split-smask.js.txt`
   (move to `tests/browser/cover/t-split-smask.js` with the fix; 2 checks fail today).
2. **Summary "0 pictures" vs net note "1 picture" (words).** The import summary and the net note count pictures
   differently (`docs/reviews/2026-12-09-e21-2-live.md:111`, `:120`).
3. **Unequal crop-mark margin message (words / behavior).** Unequal crop-mark margins are cut (E21.1 R1,
   `docs/reviews/2026-12-09-e21-1-plan.md:120`); the message for that case is the open item.
4. **I6 ops cap checked after `getOperatorList` (behavior).** The cap is checked after pdf.js has built the whole list
   (`docs/reviews/2026-12-08-e21-security.md:82`). The security review proposes no change; it is the owner's choice.

## 7. Notes

- **21 old PDFs, not 25.** The plan said 25 existing PDFs in `tests/fixtures/split`; there are 21. `--check` compared
  23 files before Part 5b (21 PDFs + `expected.json` + `fixtures.sha256`) and 24 after. The 3 `parts*.json` are
  recorded by `t-split-read.js`, not by the fixture tool.
- **`t-size.js` timing flake (Part 5b).** In the STOP 5b-2 sweep, `cover/t-size.js` gave 32/48 (a `CV.settled` 8 s
  timeout). Run alone it gave 48/48 twice, so the sweep count was 141 files, 5,940 after the rerun. No code change.
- **`tests/cover-import-pdf.test.js` was outside the plan's file list.** It counts the fixtures, so the new `smask.pdf`
  needed its count changed from 22 to 23. One line, needed.
- **`t-e17-rows.js` timing flake (Part 6).** Known sweep flake, section 2. Alone 48/48 twice. No code change.
- **Part 5b paths:** the plan said 3 to 5 files; 4 were committed (the test stays out until G3).

## 8. Files committed with this report

`docs/reviews/produce-gate-2-g2.md` (this file), `docs/reviews/2026-12-10-produce-gate-2-g2-plan.md` (the plan copy),
and `docs/reviews/produce-gate-2-g2/`: `baseline.md`, `hashes-baseline.txt`, `fingerprint-baseline.txt`, `g3-list.md`,
`t-split-smask.js.txt`.
Public-repo check on these files: no `/Users/`, `/private/tmp` or `claude-501` path, no email, no key or token pattern.
The G1 notes file and the other untracked docs stay untracked.

# PRODUCE gate 2, G2: clean-up of 06 + 07 (no behavior change). Plan.

## Context
G1 (`docs/reviews/produce-gate-2-g1.md`, pushed 0364ca9) split its 17 low findings: G2 takes the no-behavior-change rows
(K18, K10, K9, K4) and the invisible part of the E21 later list. Owner scope Dec 10. Model: PACKAGE G2
(`docs/reviews/package-gate-g2.md`). Not in G2: D3 file splits, any G3 row.

State check (done, read only): branch `claude/produce-gate-2-g1`, no tracked change (9 untracked docs paths, left as
they are); `origin/main` = `main` = **0364ca9** (as expected); `claude/produce-gate-2-g2` does not exist (local or remote).

Rules for every Part: no migration, no deploy, no AI call, no live account, never the owner's account, never book
919ca117, no Supabase CLI, no subagents, no design PNG or HTML, no secrets or emails in any file. Every Part prompt
says "Do NOT commit yet". One commit per Part after Claude chat's review, named paths only. Each Part ends at a STOP.

## Proof set S (run at the end of every Part)
| # | Check | Baseline |
|---|---|---|
| 1 | `deno test --allow-read tests/` | 2,477 pass |
| 2 | `deno test --allow-read=supabase/functions/generate supabase/functions/generate/` | 510 pass |
| 3 | SQL, `KDP_PG_PORT=55433 KDP_PG_DATA=<scratch> supabase/tests/sql/run.sh` | 3,668 pass |
| 4 | Browser sweep, scratch `sweep.sh` (G1's, copied to this session's scratchpad): every `tests/browser/<suite>/t*.js`, `t-shots*` skipped, count `^"?PASS` | 141 files, 5,940 PASS |
| 5 | `tools/print-fingerprint.mjs` | `6c329ff7`, `5979bce3`, `818d16ad` |
| 6 | `deno run --allow-read docs/reviews/package-gate-g3/hashes.mjs` | 76 lines + totals byte-equal (`diff` with the Part 0 copy) |

After any sweep: `git restore docs/reviews/e16-stop9/73-locked-1024.png` (T8), then `git status` shows only the Part's
paths. No `git stash` while a sweep runs. A count may change only by new tests, each listed with its count.

## Part 0: branch and baseline (no code)
- Right after approval: plan copy to `docs/reviews/2026-12-10-produce-gate-2-g2-plan.md` by script (`cp`).
- `git switch -c claude/produce-gate-2-g2 main` (a local branch only; push stays a normal-mode step).
- Run S once. Save the hashes output and the fingerprints to `docs/reviews/produce-gate-2-g2/baseline.md` (+ the raw
  hashes file for the `diff`). **STOP 0**: S equals the G1 baseline, or the difference is explained before Part 1.
- No commit here: the plan copy and the baseline folder are committed with the report (Part 6).

## Part 1: K18, one browser hash
- **C1, first, before any edit:** grep every HTML page (`*.html`, `app/**`, `tests/**`) and every test page or
  harness that loads `js/outline-key.js` or `js/book-research.js` (script tags, Deno imports, `addScriptTag`,
  run-code script lists). Confirm each also loads `js/section-check-key.js`. List them all in STOP 1. Found in
  planning: only `app/book.html` (`:65`, `:70`, `:78`) and `tests/outline-key.test.js` (the named edit). If any
  page does not load it: no edit, stop and ask.
- `js/outline-key.js`: drop its own h1/h2 loop; `return root.kdpSectionCheckKey.hash(s)` read **at call time**
  (the pattern `js/qc-promise-key.js:26` already uses). Header: say the hash is `section-check-key.js`'s.
- `js/book-research.js` `inputsKey()` (`:107-121`): same, `kdpSectionCheckKey.hash(text)` at call time.
- `js/section-check-key.js` header (`:20`, "The hash is js/outline-key.js's"): now the one browser copy.
- `app/book.html` unchanged: call time needs no load-order move (both callers run only after every script loaded).
- Named test edit: `tests/outline-key.test.js` adds `import "../js/section-check-key.js";` before `outline-key.js`.
  Fixtures unchanged. The browser mocks (`tests/browser/outline/mock.js:22`, research mock) keep their own copy:
  they play the server, test-side, unchanged.
- Proof: S; counts equal (outline-key, section-check-key, qc-promise-key parity tests; sweep suites outline,
  research `t-stale`, write, qc). **STOP 1.** Paths: 4 files.

## Part 2: K10, two tokens
- `css/app.css:3082` `.wr-chap-list li` `32px` → `var(--space-8)`; `:3331` `.wr-chk-meter` `gap: 4px` →
  `var(--space-1)`. Nothing else on those lines.
- Proof: S plus `node docs/reviews/package-gate-g2/css-resolve.mjs css/app.css --rev 0364ca9` exits 0 (every rule
  resolves to the same values, all media scenarios). **STOP 2.** Paths: 1 file.

## Part 3: K9, memo the others index
- `js/text-checks.js`: move the "seen" Map build out of `bookRepeats` (`:387-397`) verbatim into
  `othersIndex(others)`; `bookRepeats(md, others, index)` uses `index` when given, else builds it (today's call);
  `check()` (`:561`) passes `opts.othersIndex`. Export `othersIndex`. Header lines for both.
- The seq memo itself is a small pure helper in `js/text-checks.js`, so a Deno test can reach it:
  `othersMemo()` returns `(seq, list) → index`, rebuilt only when `seq` differs from the last call.
- `js/write-checks.js` `codeChecks()` (`:89-102`): one `const othersIdx = T.othersMemo()`; when the list is
  `others.list`, pass `othersIndex: othersIdx(others.seq, others.list)`; else no index (today's `[]`). `others` is
  replaced only at `:116` with `seq + 1`, so seq is a safe key. Output unchanged.
- New tests (`tests/text-checks.test.js`, +3):
  1. `check` with a prebuilt index deep-equals `check` without it on the existing repeat cases (`:440-458`);
  2. `bookRepeats(md, o, othersIndex(o))` equals `bookRepeats(md, o)`;
  3. **C2, memo refresh:** `m = othersMemo()`; `m(1, A)` then `check(md, { others: A, othersIndex: m(1, A) })`
     reports A's repeats; then list B with seq 2: `check(md, { others: B, othersIndex: m(2, B) })` reports B's
     repeats (labels and ranges), none of A's; and `m(2, B)` twice returns the same index (no rebuild).
  Unit level, so no browser check is needed (fallback, only if the helper cannot hold the memo: a check in
  `tests/browser/write/t-checks.js` that swaps the others list). Expected Deno 2,480; each count listed at STOP 3.
- Re-time (scratch only, nothing in the repo): copy G1's `k9.js` harness to this session's scratchpad, own
  `playwright-cli` session, closed after; same seeded fixture (80,904 words). Before/after medians of "06 Checks
  refresh with others". Expect about 2 ms (G1: 17.8; "no others" 1.6). **STOP 3.** Paths: 3 files.

## Part 4: K4, reply corpora (tests only, no generate code change)
- `supabase/functions/generate/fixtures/part_improve_corpus.ts` + `lib.part_improve_corpus.test.ts`, on the
  `lib.part_draft_corpus` model, through `L.interpretPartImprove` with `test_fakes.ts` contexts:
  - About rule (`aboutNewFacts`): CLEAN_ABOUT ~12 (rewords only the author's own facts, the pen name, number words
    already in the passage, sentence-start capitals) all kept; HOSTILE_ABOUT ~10 (made-up degree acronym, school,
    award, year, "fifteen years", employer, acronym at a sentence start) all `failed`, not counted, `ai_new_facts`.
  - C4 blank drop (`KEEPS_BLANKS`): CLEAN_BLANKS ~8 (each of the 5 actions keeps blanks in order; custom fills one)
    kept; HOSTILE_BLANKS ~6 (blank dropped, filled, reworded, reordered, doubled) dropped with `dropped.blanks`.
  - One control: a new name in a non-About part is kept (the rule is About only).
- `fixtures/promise_check_corpus.ts` + `lib.promise_check_corpus.test.ts`, through `interpretPromiseCheck`:
  CLEAN ~10 (keeps; drifts with a quote found → section id; quote not found → no spot; em dash cleaned; long reason
  cut at a word) all `ok`; BAD_SHAPE ~6 (blank reason, punctuation only, reason not a string, verdict missing or
  other) all failed and not counted. The expected code (`ai_unavailable` today) sits in **one** assert, so G3 K6
  changes one line to `ai_bad_shape`.
- Made-up names only (no real people or schools). Expected generate 510 + ~10 (exact count at STOP 4).
- Proof: S, plus `deno check` passes in the generate run. **STOP 4.** Paths: 4 new files.

## Part 5: E21 invisible items
**5a, dead line + t-shots6.**
- The dead line was `import-map.js:398`; now `js/cover/import-map.js:516`: the `read && read.pages ? { pages } : {}`
  half. The reader never returns `pages` on a failed read (`import-pdf.js:22`, `:233-258`, `:374`) and no caller
  reads it; tests already expect `{ ok: false, error }` (`tests/cover-import-map.test.js:41-48`). Drop it.
- `t-shots6.js` "no mock errors" (`:137`): the mock throws `reading 'size'` (likely `tests/browser/cover/mock.js:496`,
  a listed name with no stored file). Find the cause on a `git archive` copy (as E21 STOP 6, so no tracked PNG is
  rewritten). Fix only on the test side (the shot's seed, or the mock's list). If the cause is app code: no fix,
  it goes on the G3 list. Proof: t-shots6 4/0 on the archive copy; S (the mock is shared by 39 cover files).
- **STOP 5a.** Paths: 2 or 3 files.

**5b, I2 soft-mask bake (new fixture + test only).**
- `tools/make-split-fixtures.mjs`: one new made-up fixture `smask.pdf` (a shape with an ExtGState soft mask fade),
  its own builder so the 25 existing PDFs and the 3 `parts*.json` stay byte-equal (`--check` passes for them);
  `fixtures.sha256` +1 line (and `expected.json` only its new entry, if the tool writes one).
- New browser test `tests/browser/cover/t-split-smask.js`: read + map the fixture, bake the soft-mask part, count
  painted pixels (as `t-split.js:269-284`). Sweep 142 files, +N.
- If the bake is **not** blank: I2 closed, commit fixture + test. If it **is** blank: no fix (behavior), STOP 5b
  asks: the fixture lands now and the test with the G3 fix, or both in G3.
- **STOP 5b.** Paths: 3 to 5 files.

## E21 later list, sorted
| Item | Kind | Where |
|---|---|---|
| Dead line (was `import-map.js:398`, now `:516`) | invisible | **G2 5a** |
| `t-shots6` "no mock errors" (old, fails on 545de5a) | test-side only | **G2 5a** (G3 if the cause is app code) |
| I2 soft-mask bake not proven | new fixture + test | **G2 5b** (any fix → G3) |
| Summary "0 pictures" vs net note "1 picture" | words | G3 list |
| Unequal crop-mark margin message | words / behavior | G3 list |
| I6 ops cap checked after `getOperatorList` | behavior | G3 list (security: no change proposed; owner choice) |
| I5 per-user `cover_assets` cap | migration | v3 (unchanged) |

## Part 6: report
- `docs/reviews/produce-gate-2-g2.md`, PACKAGE G2 shape: Summary · final S vs Part 0 baseline (per suite, per sweep
  suite) · Per Part (commit, files, +/-) · the K9 timing · the E21 sort table · new for G3 (the 3 E21 words/behavior
  items, plus anything found) · files committed. Commit with the plan copy and `docs/reviews/produce-gate-2-g2/`.
- Final S once more. **STOP 6.** Push and merge only on the owner's word (normal mode).

## Files touched (all Parts)
`js/outline-key.js`, `js/book-research.js`, `js/section-check-key.js`, `tests/outline-key.test.js`, `css/app.css`,
`js/text-checks.js`, `js/write-checks.js`, `tests/text-checks.test.js`, 4 new generate test files,
`js/cover/import-map.js`, `tests/browser/cover/t-shots6.js` and/or `mock.js`, `tools/make-split-fixtures.mjs`,
`tests/fixtures/split/{smask.pdf,fixtures.sha256}`, `tests/browser/cover/t-split-smask.js`, the report files.

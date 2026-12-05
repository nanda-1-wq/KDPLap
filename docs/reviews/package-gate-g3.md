# PACKAGE gate G3: fixes of 08 Format, 09 Cover, the 3 exports and stock (behavior changes)

Status: Final (Part 15, Dec 5). Branch `claude/package-g3` from main `5969dba`, Parts 1 to 14b committed
(`6ae0666` to `0d372ab`, 15 commits, 55 files, +2,402/-99). Not merged.
Plan: `docs/reviews/2026-12-03-package-gate-g3-plan.md` (copy of `~/.claude/plans/…09ed8a69-f349-4d2d-b031-6e43d076bc9e.md`,
`diff` empty at Part 15).
Baseline and proof tools: `docs/reviews/package-gate-g3/` (`baseline.md` with the allowed-change lists, owner
answers and later notes; `hashes.mjs`; `0039-readback.sql`; `k7-measure.md`; `live.md` with `live/`).
Findings (K1 to K32) come from `docs/reviews/package-gate-g1.md` §4 and `package-gate-g2.md` §7. K33 to K36 are new.

## 1. Summary

- G3 fixed the 10 G1 §4 items planned for it plus K32 (G2), and K35 + K36 found in the live check.
  The two high items are closed: K18 (a Word file Word calls corrupt) and K8 (a cover that keeps old book words).
- **Check set S at the end equals the baseline except for named changes:** test counts went up only by the new
  tests of each Part (section 2); both print fingerprints are equal; 23 of the 76 hash lines changed, exactly
  the 3 allowed lists of `baseline.md` §3; EPUBCheck 24 x 0/0/0.
- **Database:** 0039 applied Dec 5. **Functions:** generate platform 38, stock platform 5 (section 4).
- **Live check:** passed on the test account, 1 AI call, $0.0050, owner book `919ca117` 0 requests (section 5).
- **Security:** 0 HIGH, 0 MEDIUM, 3 LOW, 10 INFO (section 6).

## 2. Final check set S against the Part 0 baseline

| # | Check | Part 0 | End (Part 12 + 14b) | Difference |
|---|---|---|---|---|
| 1 | stock (Deno, with `deno check`) | 150 | 152 | +2: K3 pin tests (Part 9) |
| 1 | cover helpers (Deno) | 1,824 | 1,839 | +15: C1b (Part 2a) +6, K23 (Part 6) +1, K35 + K36 (Part 14b) +8 |
| 1 | cover golden `--check` | matches | matches | none |
| 1 | format helpers (Deno, with md-grammar) | 139 | 139 | none |
| 1 | epub helpers (Deno) | 66 | 66 | none |
| 1 | export helpers (Deno) | 39 | 49 | +10: K18 +2 (Part 1), K19 +3 and new `docx-parity` 4 (Part 3), K21 +1 (Part 7) |
| 1 | generate (Deno, with `deno check`) | 468 | 469 | +1: K3 pin test (Part 9) |
| 2 | SQL (port 55433) | 3,494 / 0 | 3,562 / 0 | +68: `t0039` 42 + `t0039_up` 26 (Part 2b) |
| 3 | print fingerprint | `6c329ff7…` | `6c329ff7…` | none (= E17 baseline) |
| 3 | parts fingerprint (9 sets x 96 builds) | `5979bce3…` | `5979bce3…` | none (= saved value) |
| 3 | fingerprint file list | 9 of 17 changed | 10 of 17 changed | +`js/format/engine.js` (Part 5, K11) |
| 4 | output hashes (76 lines) | total all `c68b901a…` | total all `71f80ff1…` | 23 lines, = the allowed lists (table below) |
| 5 | EPUBCheck 5.4.0, 24 golden EPUBs | 0/0/0/0/0 | 0/0/0/0/0 | none; our 3 checks pass on all 24; no EPUB hash line changed |
| 6 | browser sweep | 134 files, 5,331 | 135 files, 5,387 | +56, all new tests (table below) |

Hash lines, allowed (STOP 0, `baseline.md` §3 and §4) against seen (Part 12 trace Part 0 → 1 → 2a → 6 → 7,
re-run at Part 15: 76 lines byte-equal to the Part 11 and Part 14b outputs):

| Part | Allowed | Seen | Equal |
|---|---|---|---|
| 1 · K18 | 37, 39 + `g3/control-chars.docx` (69) | 37, 39, 69 | yes |
| 3 · K19 | 25, 27, 29, 31, 33, 35, 41, 43, 45, 47, 66 + `g3/quotes-links.docx` (71) | the same 12 | yes |
| 7 · K21 | 38, 40, 50, 52 + `g3/md-titles.md` (74) | 38, 40, 50, 52, 74 | yes |
| all other Parts | none | none | yes |
| totals | 68 (67 files), 75 (g3), 76 (all) follow the lines above | 68, 75, 76 | yes |

Lines 70, 72 and 73 (`g3/control-chars.md`, `g3/quotes-links.md`, `g3/md-titles.docx`) never changed. End
totals: 67 files `cbd6dba6…`, g3 `9925300f…`, all `71f80ff1…`.

Browser sweep by step (counts are lines matching `^"?PASS`):

| Part | Change | Sweep after |
|---|---|---|
| 0 | baseline | 134 files, 5,331 |
| 2a | `cover/t-checks.js` 55 → 74 (+19) | |
| 5 | new `format/t-engine-crash.js` (8) | 135 files, 5,358 |
| 8 | `cover/t-palettes.js` K26 (+1) | |
| 10 | `cover/t-stock-retry.js` 32 → 35 (+3) | |
| 11 | `cover/t-blurb.js` K32 (+1) | 135 files, 5,363 |
| 12 | full re-run, no code change | 135 files, 5,363 (5,355 in lanes + 2 flakes re-run alone, 2/2 each) |
| 14b | `cover/t-checks.js` 74 → 98 (+24); full re-run: cover lane 39 files 1,990 / 0, rest lane 96 files 3,397 (= Part 11) | 135 files, **5,387** |

Package total (format + export + cover): 2,648 → 2,704 (+56). 0 real failures. The `delete/t-dialog.js`
`FAIL: [...]` label (G2 note 1) is not a failure. Not run, by decision (plan): `t-shots*`, `t-safari*`, every
`.mjs`. After each cover lane, `git restore docs/reviews/e16-stop9/73-locked-1024.png` (T8).

Flakes: known G2 notes 2 and 10 (`cover/t-palettes.js`, seen once in Part 5, 19/19 alone). **New:**
`positioning/t-save-owner.js` (page `goto` timeout) and `qc/t-marks.js:76` ("no read before 2 s"), both in
Part 12, both 2/2 alone, both outside the G3 diff. Test-only; later.

## 3. Per Part

Every code Part: the named test FAILS on the old code and PASSES after; all other S lines equal.

| Part | K | Commit | Size | Change |
|---|---|---|---|---|
| 1 | K18 (high) | `6ae0666` | 6 files, +488/-20 | DOCX strips XML-illegal characters (C0 except tab/LF/CR, U+FFFE/FFFF, lone surrogates), export only; model and saved text untouched. With the G3 hash tool, fixtures and plan copy. |
| 2a | K8 (high) | `804ce28` | 9 files, +253/-12 | 09 check C1b: cover title, subtitle, pen name and spine words against the book (case and white space folded, Q3); "Use the book's words"; From your book rows show "Differs from your book". |
| 2b | K8 | `9877986` | 6 files, +563/-2 | Migration 0039: `cover_key` reads the book's words, so a word change marks the cover export out of date. SQL tests + readback. |
| 3 | K19 | `ea3c737` | 18 files, +290/-39 | DOCX reads quotes (BlockQuote style) and links (SAFE_URL + the EPUB rule REAL_WEB / REAL_MAIL, moved to `md-grammar.js`). New `docx-parity` test. Found K33. |
| 4 | K7 | `8d4ac90` | 2 files, +131 | Live measure of the back blurb, 12 calls (ai_usage 433 to 444, $0.064), numbers only. Owner: no fix. |
| 5 | K11 | `bc22dbb` | 2 files, +44/-2 | 08 engine restarts a dead worker on load; crash test before and after ready, 5/5. |
| 6 | K23 | `de1c267` | 2 files, +18/-4 | `applyMy` normalizes a saved My layout row first. Accepted output change: a layer with no `hidden` key gets `hidden: false` (as a cover reload does). |
| 7 | K21 | `b3e893b` | 2 files, +53/-7 | Markdown prints typed titles as typed (`mdText`; the copyright pen name too, owner answer 3). |
| 8 | K26 | `df64391` | 5 files, +28/-5 | 09 swatch click area = the 34 px pitch, no overlap. CLAUDE.md §7 exception (Q1); a11y tests allow it. |
| 9 | K3 | `aa5add0` | 4 files, +24/-3 | generate and stock pin `jsr:@supabase/supabase-js@2.117.2`; tests check the pin and that both match. |
| 10 | K5 | `ed35161` | 3 files, +35/-2 | After a lost pick answer (`network` only) Uploads reload; error text kept (Q5). |
| 11 | K32 | `d8bef4d` | 3 files, +20/-2 | `withFace` checks the editor is live after a font load. Found K34. |
| 12 | S | none | none | Full S re-run (section 2). No code change. |
| 13 | security | `f3ba8ce` | 2 files, +33 | `docs/reviews/2026-12-04-package-g3-security.md` (section 6). |
| 14 | apply, deploy, live | `c08155b` | 4 files, +200 | 0039 applied and functions deployed by Claude chat; live check `package-gate-g3/live.md` (section 5). Found K35. |
| 14b | K35 + K36 | `0d372ab` | 4 files, +239/-18 | K35: C1b no longer skips a cover word when the book has none (Must fix; a title with no book title gets Show me only). K36: with the book's words, no C1 item for a subtitle or pen name the book does not have. Spine words join only the words the book has. Tests: 8 of 9 new Deno cases and `t-checks` FAIL on the old code. Export output unchanged. |

## 4. Database and functions

- **0039** applied Dec 5, 06:42 (migration version `20261205064000`, sha256 `8dbb2695…e20f`). Readback R1 to R5
  before and after in `package-gate-g3/live.md`: no row changed; `cover_key` invoker, `search_path` "",
  grants as 0030; 4 designs moved to the 0039 formula; 3 books show their cover export as changed (D5).
- **Functions:** generate platform 38 and stock platform 5, both from `f3ba8ce` (G2 Part 1 comments + K3).
  No file under `supabase/` changed after `f3ba8ce`. Rollback: generate 37 (`f485144`), stock 4.

## 5. Live check (Part 14, Dec 5, 07:10:29Z to 07:23:48Z)

Report: `docs/reviews/package-gate-g3/live.md`. Test account only (read by script, never printed), book
`a5224e83`. Guard: in-page fetch wrapper with an AI cap and a write allow-list; 17 writes, all planned.

- Blurb (generate v38): 1 call, HTTP 200, ai_usage 448, $0.0050 (cap $0.05); 0 claims without a source; 3 borderline added details (closed unused).
- Pixabay (stock v5): 1 search + 1 pick, HTTP 200, no 429; the picked asset deleted after, row and file.
- 0039: the 09 rail shows the cover as not done after the key change, steady over a reload.
- C1b (K8): blocks the export when the subtitle differs; "Use the book's words" clears it; Undo restores.
- DOCX (K18, K19): 0 XML-illegal characters, quote style on 3 paragraphs, 1 external hyperlink. The Word or
  Pages open check was not run (neither is installed; no LibreOffice, owner choice).
- Restore proof per changed part: book row, title and subtitle, design, cover key, blurbs, assets equal.
- Requests touching `919ca117`: 0 (also 0 in Claude chat's log check).
- **Found live:** K35 (C1b skipped a cover word when the book's word is empty) and K36 (C1 asked for a
  subtitle or pen name the book does not have). Both fixed in Part 14b.

## 6. Security (Part 13)

Report: `docs/reviews/2026-12-04-package-g3-security.md` (committed in `f3ba8ce`). Scope `5969dba..d8bef4d`.
**0 HIGH, 0 MEDIUM, 3 LOW, 10 INFO.** Owner (Dec 5): L1 to L3 are not fixed in G3; L2 first, later.
- L1: `col()` in `js/cover/typst.js` trusts its input; check `#RRGGBB` there.
- L2: `REAL_MAIL` accepts any query; allow only subject, body, cc, bcc (EPUB and DOCX).
- L3: no `deno.lock` per function for supabase-js's own dependencies.

## 7. Later items (low)

| Item | What | From |
|---|---|---|
| K33 | DOCX bold holding an *italic* span shows its stars (named difference in `docx-parity`) | Part 3 |
| K34 | writes to a left 09 editor with no live check, no throw: `editor.js` start, `images.js` takePdf, placePdf, pasteNow (same guard as K32) | Part 11 |
| L1, L2, L3 | section 6 | Part 13 |
| blurb length | 6 of 12 blurbs ran 1 to 7 words over the length range | Part 4 |
| `makeCanvas` | the OffscreenCanvas path is no longer reached | G2 note 3 |
| spy helper | the download spy is copied in 3 browser tests; one shared helper | G2 note 4 |
| `CV.quiet` helper | test-only: `E.saver = null`, then an online event calls `E.saver.retry()` | G2 note 8 |
| `supabase.js:1978` | comment says "(0030 cover_key)"; it is 0039 now | Part 2b |
| flakes | `positioning/t-save-owner.js`, `qc/t-marks.js:76` | Part 12 |

## 8. G4 owner watch list

1. Book `919ca117` shows its cover export as not done once after the merge (0039 changed its key): export the
   cover again.
2. Read a back blurb on a book whose pen name has a real bio (K7 measured only a book with no bio).
3. K12: a Modern book with a `###` heading in the Print PDF (upright, accepted unless you dislike it).
4. A cover with a subtitle the book no longer has now shows a Must fix (K35). Expected; "Use the book's words"
   empties that line (the layer stays).

## 9. v3

K1 (no per-user storage cap on `covers`), K2 + K9 (a self-inserted stock row skips the rights tick), K6 (shared
Pixabay key limit), K24 (sign-out keeps offline cover copies), the design pass (off-scale spacing), the state
refactor (Kindle build, full screen view, blurb keys).

## 10. Files committed with this report

`docs/reviews/package-gate-g3.md` (this file) and `CLAUDE.md` (§2 auto-mode rule, owner Dec 5). Already
committed in earlier Parts: the plan copy, `docs/reviews/package-gate-g3/` (`baseline.md`, `hashes.mjs`,
`0039-readback.sql`, `k7-measure.md`, `live.md`, `live/` 3 shots) and the security report. Public-repo check
on the new and changed files: no `/Users/`, `/private/tmp` or `claude-501` path (the plan name uses
`~/.claude/plans/…`), no email, no key or token pattern, and 0 hits for the test account's values (read by
script, never printed). The G1 notes file stays untracked.

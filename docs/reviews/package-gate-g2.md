# PACKAGE gate G2: clean-up of 08 Format, 09 Cover and the 3 exports (no behavior change)

Status: Final (STOP 6, Dec 3). Branch `claude/package-g2` from main `1f5d3a2`, Parts 1 to 5b committed
(`955bc52` to `e753b34`). Not merged.
Plan: `docs/reviews/2026-12-03-package-gate-g2-plan.md` (copy of `~/.claude/plans/…621cf9cc-3cb4-4212-b297-372783377ddd.md`).
Baseline and proof tools: `docs/reviews/package-gate-g2/` (`baseline.md` with notes 1 to 12, `hashes.mjs`, `css-resolve.mjs`).
Findings (K1 to K31) come from `docs/reviews/package-gate-g1.md` §4. K32 is new (found in Part 5b).

## 1. Summary

- G2 changed how the code reads, not what it does. Every G2 item in G1 §4 is done or limited by the owner
  (K15, K27, K29), and K10 needs nothing now.
- **Final check set S (Part 6) equals the Part 0 baseline.** The only count changes are test-only:
  +8 download spy checks (Part 3a), +4 grammar tests (Part 3b), +3 blurb checks (Part 5b), and 2 dropped tests of
  removed E15 code (Part 2). Both print fingerprints, all 67 output hashes and the 24 EPUBCheck runs are unchanged.
- **Accepted behavior changes:** the 6 small download differences of K30 (section 4). No one can see them.
- **Deploy:** none needed. Only Part 1 touched `supabase/functions/generate`, comment lines only. They go live
  with the next `generate` deploy (G3 K3). No migration, no `stock` change.
- **New for G3:** K32 (section 7).

## 2. Final check set S (Part 6) against the baseline

| # | Check | Part 0 | Part 6 | Difference |
|---|---|---|---|---|
| 1 | stock (Deno, with `deno check`) | 150 | 150 | none |
| 1 | cover helpers (Deno) | 1,826 | 1,824 | -2: E15-only tests dropped with the code (Part 2) |
| 1 | cover golden `--check` | matches | matches | none |
| 1 | format helpers (Deno) | 135 | 139 | +4: `tests/md-grammar.test.js` (Part 3b), added to the format command |
| 1 | epub helpers (Deno) | 66 | 66 | none |
| 1 | export helpers (Deno) | 39 | 39 | none |
| 1 | generate (Deno, with `deno check`) | 468 | 468 | none |
| 2 | SQL (port 55433) | 3,494 / 0 | 3,494 / 0 | none |
| 3 | print fingerprint | `6c329ff7…` | `6c329ff7…` | none (= E17 baseline) |
| 3 | parts fingerprint (9 sets x 96 builds) | `5979bce3…` | `5979bce3…` | none (= saved value) |
| 3 | fingerprint file list | 7 of 17 changed | 9 of 17 changed | +`droplet.typ` (Part 1, comment), +`js/cover/zip.js` now `js/shared/zip.js` (Part 3a) |
| 4 | output hashes (67 files) | total `200fbb6c…bf8e3` | same | none: all 68 lines byte-identical (`diff`) |
| 5 | EPUBCheck 5.4.0, 24 golden EPUBs | 0/0/0/0/0 | 0/0/0/0/0 | none; our 3 checks pass on all 24; the 24 files equal the hash list |
| 6 | browser sweep | 134 files, 5,320 | 134 files, 5,331 | +11, all test-only: +8 spy (Part 3a), +3 blurb (Part 5b) |

Browser by suite (Part 6):

| Suite | Files | Part 0 | Part 6 | Difference |
|---|---|---|---|---|
| books | 3 | 84 | 84 | none |
| brief | 9 | 175 | 175 | none |
| cover | 39 | 1,935 | 1,942 | +4 spy (09 Export), +3 `t-blurb.js` |
| delete | 1 | 1 | 1 | none (the `FAIL: [...]` label of baseline note 1, not a failure) |
| export | 3 | 101 | 103 | +2 spy (06 Export) |
| format | 17 | 601 | 603 | +2 spy (08 Export files) |
| outline | 7 | 235 | 235 | none |
| pen | 1 | 9 | 9 | none |
| positioning | 6 | 159 | 159 | none |
| qc | 11 | 524 | 524 | none |
| research | 4 | 77 | 77 | none |
| settings | 2 | 91 | 91 | none |
| title | 4 | 75 | 75 | none |
| write | 27 | 1,253 | 1,253 | none |
| **all** | **134** | **5,320** | **5,331** | **+11, test-only** |

Package total (format + export + cover): 2,637 → 2,648 (+11). 0 real failures. The two known flaky checks
(baseline notes 2 and 10) passed in this run. Not run, by decision (plan): `t-shots*`, `t-safari*`, every `.mjs`.

Also run once in Part 6: `css-resolve.mjs` against `1f5d3a2`, EQUAL for `css/app.css` (1,839 rules, 6,231
declarations, 60 changed, 31 tokens added) and `css/cover.css` (689 rules, 2,911 declarations, 24 changed; its
"31 tokens added" are the app.css tokens it reads, cover.css adds none). After the cover lane,
`git restore docs/reviews/e16-stop9/73-locked-1024.png` (T8); `git status` then showed only the untracked files.

## 3. Per Part

### Part 0: baseline (no commit; folder committed now)
Branch `claude/package-g2` at `1f5d3a2`. `hashes.mjs` and `baseline.md` written. Every S result above, first column.

### Part 1: words only · `955bc52` · 7 files, +18/-16
- `CLAUDE.md` §5: the 09 back blurb rule written as accepted exception "C3 (step A, Oct 31)" (K7 doc).
- "C8" became "C3 (step A, Oct 31)" in 4 comments: `generate/lib/cover_blurb.ts` (2), `lib/types.ts`, `index.ts`.
  No snapshot held "C8", so no snapshot changed.
- K13 `js/format/droplet.typ:3` ("These four package files are joined"), K31 `js/cover/export.js:21`.
- `docs/reviews/package-gate-g1.md`: header lines and the K5 suggested fix.
- Proof: all counts equal; fingerprints equal (file list +`droplet.typ`); 67 hashes identical.

### Part 2: dead code and exports · `c4c6c65` · 12 files, +18/-125
- K4 `js/cover/stock.js`: `creditText` gone (function, export, header line).
- K20 `js/export-rules.js`: `FLAG`, `PARTS`, `inFile` out of `kdpExportRules` (the `PARTS` const went too: no inner use).
- K25: 15 names out of the export objects, inner uses kept: `flatten` rotBox; `geo` BLEED; `layouts` head3,
  rest3; `offline` PREFIX; `palettes` NEUTRAL, RECENT_MAX; `render` MAX_CANVAS, MESH, filterPixels, blurRGBA,
  maskRadii; `shapes` ICON_CAPS; `textlayout` SPINE_MAX_PT, stubMeasure. Header API lists updated.
- K28 `js/cover/image-prep.js`: `prepare()`, `E15`, `ERROR_TEXT`, and the helpers only they used (`ctx2d`, the
  local `toBlob`).
- Tests (`tests/cover-image-prep.test.js`): 2 dropped, both tests of removed code: "every refusal has a message,
  in plain words with no dash" and "prepare keeps E15's limits until Part 6 (...)". `why()` now reads the live
  `uploadError16` with the same expected answers; the case `jpeg(8000, 5001)` "pixels" was dropped (its answer
  came from the E15 limits). Unused `assert` import gone.
- Proof: cover helpers 1,826 → 1,824 (the 2 tests); everything else equal; hashes identical.

### Part 3a: K17 zip and K30 download · `8df239c` · 21 files, +173/-66
- K17: `git mv js/cover/zip.js js/shared/zip.js`. New global `kdpZip`; `kdpCover.zip = kdpZip` set in `zip.js`.
  `epub.js` and `epub-check.js` read `kdpZip`. Load lists updated: `app/book.html`, `tests/browser/cover/engine.html`,
  `tests/lib/cover-engine-load.js`, 4 Deno tests, `tools/epubcheck.mjs`, `tools/e17-samples.mjs`, `hashes.mjs`.
  CLAUDE.md §9 got the `js/shared/` row.
- Plan miss, fixed: `e17-print-before.sha` does list `js/cover/zip.js`. `tools/print-fingerprint.mjs` got a
  MOVED map (old path → new path); the sha file is untouched. Owner accepted.
- K30: one `kdpUi.download(data, name, type)` in `js/ui.js` for the 3 callers (06 Export, 08 Export files,
  09 Export). Six small differences, all accepted (section 4).
- Test first: a download spy (wraps `URL.createObjectURL`, `revokeObjectURL`, `setTimeout`) added to the 3
  `t-export.js` files, run green on the old code, then the code changed: +8 checks (06 +2, 08 +2, 09 +4).
  In that edit the 08 expectations changed: revoke 30 s → 60 s and link shown → hidden.
- Proof: all S equal (EPUB bytes equal); fingerprint file list +zip line (9 changed).

### Part 3b: K16 one grammar for Print PDF and EPUB · `f6aee06` · 15 files, +177/-44
- New `js/shared/md-grammar.js`: frozen `kdpMdGrammar` with 17 names (`CONTROL`, `HEADING`, `BULLET`,
  `NUMBERED`, `QUOTE`, `LINK`, `SAFE_URL`, `BOLD`, `ITALIC`, `STAR`, `B_OPEN`, `B_CLOSE`, `I_OPEN`, `I_CLOSE`,
  `normalize`, `unescapeStart`, `s0`). Each was byte-identical in `md2typst.js` and `epub.js`; both now read it.
  The walkers and the EPUB-only rules stay where they were. The DOCX is untouched (it joins in G3 with K19).
- New `tests/md-grammar.test.js` (4 tests): fails if a `/g` pattern of the grammar is used with `.test(` or
  `.exec(` anywhere in `js/`; checks the object is frozen.
- Load lists: `app/book.html`, `tests/browser/format/engine.html`, 4 Deno tests, `tools/print-fingerprint.mjs`,
  `tools/epubcheck.mjs`, `tools/e17-samples.mjs`, `hashes.mjs`, `tests/README.md`. CLAUDE.md §9 row names it.
- Proof: format helpers 135 → 139 (the 4 tests); both fingerprints, every EPUB hash, EPUBCheck equal.

### Part 4a: K14 + K22 tokens in `css/app.css` · `578e197` · 1 file, +85/-52
- 60 declarations (62 values) in the 08 Format and export dialog ranges: 6 → `--space-*`, 56 → 31 new local
  exact-value tokens (16 `--app-fmt-*`, 15 `--app-e11-*`; the owner renamed `--app-exp-*` to `--app-e11-*`
  because the range also holds E11 Settings). 0 → `--text-*`: the 5 font sizes (11, 8, 9 px) are off the scale.
- Left raw on purpose: `calc(var(--space-1) - 1px)` x2 at `.fmt-style.is-on` (border math).
- Proof: `css-resolve.mjs` EQUAL (it was shown to catch a 1 px change and a token change, chain and calc);
  probe screenshots, old CSS through a route against new: 26 of 26 probes equal; 3 PNG differences are
  anti-aliasing noise that also appears between two old runs (note 6). All S equal.

### Part 4b: K27 on-scale tokens in `css/cover.css` · `ffa14ac` · 1 file, +23/-23
- Owner option A: only on-scale values. 24 changed, 0 new tokens: 15x 13 px → `--text-sm`, 15 px → `--text-base`,
  18 px → `--text-xl`, 40 px → `--space-10` x3, 20 px → `--space-5`, 4 px → `--space-1` x3.
- Proof: `css-resolve.mjs` EQUAL; 44 probes, all 24 selectors covered, before = old-through-route = after.
  Cover lane 39 files, 0 fail. All S equal.

### Part 5a: K15 Kindle warnings out of `js/book-format.js` · `0635478` · 4 files, +89/-57
- Owner B1: only `storeHost`, `storeLinks`, `kindleWarnings` (56 lines) → `js/format/kindle-warnings.js`,
  `kdpKindleWarnings.create(S)` with `S = { STORE_HOSTS, get model, sectionHref }` (13 `S.` prefixes).
  Script tag in `app/book.html`; CLAUDE.md §9 row.
- Proof: a move check (old block = new block with the `S.` map reversed) EQUAL; format lane 17 files, 603 pass.
  All S equal.

### Part 5b: K29 back blurb dialog out of `js/cover/editor.js` · `e753b34` · 5 files, +179/-100
- Owner A: `editor.js` 1206-1298 → `js/cover/blurb-dialog.js`, `kdpCover.blurbDialog` with `render`, `open`,
  `close`, `write`, `put`, each taking `E`. Map: `me !== E` → `!me.live()` x3, `book.id` → `E.bookId` x2,
  `renderBars`/`renderPanel` → `E.refreshBars`/`E.refreshPanel`, `E.` prefix on 6 editor helpers.
  `api()` gained `keepFocus`, `withFace` and 5 small wrappers that read the live `E`.
- Test first: `t-blurb.js` +3 checks (leave 09 during a write, a font load, a version save), green on old and new.
- Proof: reverse map EQUAL, `editor.js` rebuild EQUAL. All S equal. Found K32 (section 7).

## 4. Accepted behavior changes (K30, Part 3a, owner accepted)

1. 08 revoke time 30 s → 60 s.
2. 08 link: before, it was added visible and removed right after the click (never drawn on screen); now it has
   the `hidden` attribute.
3. `rel=noopener` is now on 06 and 08 too. It has no effect on a same-origin `blob:` download.
4. 09 hides the link with the `hidden` attribute instead of `style.display='none'`. The page shows
   `display: none` either way (the spy checked it; no app CSS overrides `[hidden]`).
5. 06 and 08 read `kdpUi.download` once, when their script loads. Their pages load `ui.js` first.
6. The zip: a new global `kdpZip`. `kdpCover.zip` is now set at the end of `zip.js` instead of the start;
   nothing in between reads it. The script tag in `book.html` stays in the same place.

File names, Blob types, Blob bytes and the "a Blob is used as it is" path for 06 did not change.

## 5. Limited scopes (owner choices) and what goes to v3

| Item | Done in G2 | Left, and why | Later |
|---|---|---|---|
| K27 (option A) | the 24 on-scale values in `cover.css` | 205 off-scale px values: a token for each would only rename them. 2 popover positions (16 px) stay raw with the other popover positions. | v3 design pass: snap off-scale spacing to the scale (with note 6) |
| K15 (B1) | the Kindle warnings | Kindle build and paint (33 shared names) and the full screen view (12 names, it writes `full`) share live state (`kb`, `kp`, `full`, `mode`). Moving them now needs many accessors. | v3 state refactor |
| K29 (A) | the back blurb dialog | the keys (26 names): page-level listeners read the live `E`. | v3 state refactor |

## 6. Later items (from baseline.md notes)

- **Note 3 (Part 2):** the `makeCanvas` OffscreenCanvas path is no longer reached (every caller passes true). Low.
- **Note 4 (Part 3a):** the download spy is copied in 3 browser tests. Later: one shared test helper.
- **Note 6 (Part 4a):** screenshot noise (2 anti-aliasing spots, the Settings mock clock); `setupE11()` overrides
  an earlier route. Later (v3): the design pass that snaps off-scale spacing to the scale.
- **Note 8 (Part 4b):** test-only page error (1 of 6 runs): `CV.quiet()` sets `E.saver = null`, then an online
  event reaches `E.saver.retry()` (`js/cover/editor.js:745`, online handler). Later: make the test helper safe or
  guard the handler.
- **Note 10 (Part 5a):** flaky `cover/t-palettes.js:15` ("Forest's swatches"), reads computed style right after
  the click with no wait. Test-only.

## 7. New G3 item: K32 (baseline note 12)

`withFace` (`js/cover/editor.js:831-838`) sets `E.fontBusy` after its `await` with no live check. Leaving 09 while
a font loads throws (the old code did too; Part 5b's new test leaves and comes back for that case).
G3 fix: guard with `E.live()` or a saved editor. Size S.

## 8. K10

Nothing in G2, as planned: it is done on the next rebuild of those SQL functions.

## 9. Files committed with this report

`docs/reviews/package-gate-g2.md` (this file), `docs/reviews/2026-12-03-package-gate-g2-plan.md` (byte copy
of the plan, `diff` empty), `docs/reviews/package-gate-g2/` (`baseline.md`, `hashes.mjs`, `css-resolve.mjs`).
Public-repo check on these files: no `/Users/`, `/private/tmp` or `claude-501` path (the plan name above uses
`~/.claude/plans/…`, no user name, as in G1), no email, no
key or token pattern, and 0 hits for the test account's values (read by script, never printed). Both scripts
use only repo-relative paths (`hashes.mjs` from `import.meta.url`, `css-resolve.mjs` run from the repo root);
both ran again in Part 6 and passed. The G1 notes file stays untracked.

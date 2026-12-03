# PACKAGE gate G1: code review of 08 Format, 09 Cover, the 3 exports and `stock`

Status: Final, verified Dec 3. Written on `main` at `7bad59d` (draft Dec 2), committed on `claude/package-gate`.
Read only. No code, migration, test or design file changed. Not committed.
Plan: `~/.claude/plans/…6909fefa-10a5-4564-972f-0daae0e616f2.md` (to be copied to
`docs/reviews/2026-12-02-package-gate-g1-plan.md` at the first commit). Working notes:
`docs/reviews/package-gate-g1-notes.md`.

## 1. Summary

- **31 findings: 2 high, 2 medium, 27 low. SEC-HIGH: 0.** No security finding is high: RLS, definer reasons,
  `search_path = ''`, server-side limits, key handling, CORS and every CDN hash hold across the 9 areas.
- **Top 3:**
  1. **K18 (high):** the Word export never removes XML-illegal control characters (U+000B, U+000C, U+0001…).
     The PDF and the EPUB strip them; the `docx` library escapes only `& " < > '`. A probe confirmed the raw
     characters land in `word/document.xml`, so Word reports the file as corrupt and KDP cannot convert it,
     while the dialog says "Done".
  2. **K8 (high, CONFIRMED in A7):** the cover's title, subtitle, pen name and spine text are copies made when
     they are added. Rename the book in 04 after making the cover and 09 still shows "✓ On the cover" (the Book
     data panel shows the new title next to it while the layer keeps the old words), no check fails, the "Out of
     date" mark stays off, and every cover file carries the old words. KDP rejects a cover whose title or author
     does not match the book details.
  3. **K19 (medium):** 08 reads `> ` quotes and `[text](https://…)` links, but the DOCX (and the 06 editor)
     do not, so the same Final versions give different text in the PDF and the Word file.
  Also medium: **K1**, no per-user storage cap on the `covers` bucket (stock picks allow up to 6 GB an hour
  (0032:106-107); direct uploads have no app limit, so the real ceiling is the platform's; a money issue in v3).
- Baseline: all green (stock 150, cover helpers 1,826, format 135, epub 66, export 39, SQL 3,494, browser 2,637,
  EPUBCheck 0/0/0 on 24 files, print fingerprint equal). One sweep side effect logged as a test gap (T8).

## 2. Baseline and what was read

### Baseline (Dec 2, before A1)

| Suite | Command | Result |
|---|---|---|
| stock (Deno) | `deno check supabase/functions/stock/index.ts && deno test --allow-read=supabase/functions supabase/functions/stock/` | 150 pass, 0 fail |
| cover helpers | `deno test --allow-read tests/cover-*.test.js` | 1,826 pass, 0 fail |
| cover golden | `deno run --allow-read tools/cover-golden.mjs --check` | matches the design |
| format helpers | `deno test --allow-read tests/format-typst.test.js tests/font-cmap.test.js tests/pdf-check.test.js tests/format-rules.test.js` | 135 pass, 0 fail |
| epub helpers | `deno test --allow-read tests/epub-check.test.js tests/epub-parity.test.js tests/format-epub.test.js` | 66 pass, 0 fail |
| export helpers | `deno test --allow-read tests/export-rules.test.js tests/export-build.test.js` | 39 pass, 0 fail |
| print proof | `deno run --allow-read tools/print-fingerprint.mjs` | fingerprint = baseline; parts fingerprint = saved; 10/17 files unchanged vs `e17-print-before.sha` (7 changed on purpose since E17) |
| EPUBCheck 5.4.0 | `EPUB_OUT=<scratch> node tools/epubcheck.mjs --golden` (Java 21) | 24 files: 0 fatal, 0 errors, 0 warnings; our 3 checks pass on all |
| SQL (port 55433) | `KDP_PG_PORT=55433 KDP_PG_DATA=<scratch>/kdplab-pg supabase/tests/sql/run.sh` | 3,494 pass, 0 fail |
| browser format | `tests/browser/run.sh format <t*.js>`, 17 files (no `t-shots*`) | 601 pass, 0 fail |
| browser export | `tests/browser/run.sh export <t*.js>`, 3 files | 101 pass, 0 fail |
| browser cover | `tests/browser/run.sh cover <t*.js>`, 39 files (no `t-shots*`) | 1,935 pass, 0 fail |
| not run (owner: stay "not run") | `*-real.mjs`, `t-safari*.mjs` (network, Safari); `t-cdn.mjs`, `t-fallback.mjs`, `t-parts.mjs` (node Chrome scripts outside run.sh); `t-shots*` (rewrite docs/reviews) | not run |

One probe in A6 (scratchpad, read only): the cached `docx` 9.5.1 given a run with U+000B, U+000C and U+0001
writes all three raw into `word/document.xml`.

### What was read

- **In full:** `supabase/functions/stock/index.ts`; `js/format/files.js`; `js/export-build.js`;
  `js/cover/save.js`; `js/cover/kindle.js`.
- **In part (grep first, then ranges of about 80 lines; exact ranges per area in the notes):** `stock/handler.ts`,
  `lib.ts`; migrations 0029, 0030, 0031, 0032, 0033, 0034, 0035 (guard), 0038, and 0025 / 0027 by grep;
  `js/supabase.js` (cover, stock, export calls); `generate/lib/cover_blurb.ts`, `stages.ts`, `limits.ts`;
  `js/format/typst-run.js`, `engine.js`, `engine-worker.js`, `md2typst.js`, `font-cmap.js`, `pdf-check.js`,
  `preview.js`, `epub.js`, `epub-check.js`, `kindle-preview.js`; `js/book-format.js`, `format-rules.js`,
  `format-export.js`; `js/export-dialog.js`, `export-rules.js`, `markdown-lite.js`; `js/book-write.js` (paste);
  the 09 files of A7 to A9 (`model`, `geo`, `checks`, `bookdata`, `fonts`, `render`, `flatten`, `offline`,
  `remap`, `layouts`, `editor`, `view`, `images`, `image-prep`, `blurb`, `picker`, `layers-panel`,
  `layouts-panel`, `typst`, `export`, `export-dialog`, `zip`); `css/app.css` 3377-3526 and 3773-4124,
  `css/cover.css` (grep).
- **Not read line by line:** `book.typ`, `droplet.typ`, `cover.typ` (grep only: they take values the JS writers
  escape); `textlayout.js`, `shapes.js`, `names.js`, `history.js`, `palettes.js`, `font-catalog.js` data rows,
  `icon-set.js` data, the remaining 09 UI files (`shapes-ui`, `text`, `effects`, `preview`, `checks-drawer`,
  `multi`, `resize-note`, `narrow`) beyond the sink and key scans; build tools (grep for fetch and integrity);
  test bodies (names and counts only). No design PNG or HTML was opened (plan rule); state lists come from code.

## 3. Findings

Severity: high = security, data loss, money, or a file KDP would reject with no warning; medium = wrong output,
a file that differs from the preview, clear cost or speed; low = edge case or clean-up.
Effort: S (under 2 hours), M (half a day), L (more). "unsure" = the verifier should look hardest here.

| ID | Sev | Area | Check | File:line | Problem | Failure scenario | Suggested fix | Effort | Verify |
|---|---|---|---|---|---|---|---|---|---|
| K18 | high | A6 | O5/S2 | `js/export-build.js:147`, `:181-183`, `:196`, `:230-238`; docx 9.5.1 `escapeForXML`; compare `js/format/md2typst.js:41`, `js/format/epub.js` `clean` | `toDocx` writes every string as is; the library escapes only `& " < > '`, so XML-illegal control characters reach `word/document.xml` (probe). The PDF and EPUB builders strip them. | A writer pastes text from Word into 06 (plain-text paste keeps U+000B, `book-write.js:1791-1797`; `markdown-lite.js:136` folds only `\r \n \t`), exports DOCX: "Done", but Word says the file is corrupt and KDP cannot convert it. Unsure: how often saved text holds such a character. | One `clean` (the `epub.js` set) on every string `toDocx` writes; test with U+000B. Decide whether 06 also strips them at save (open question Q8). | S | |
| K8 | high | A2 (settled in A7) | O7/O2 | `js/cover/editor.js:850-853`, `:860`, `:986-989`, `:200`; `js/cover/layouts.js:105`, `:142-147`; `js/cover/checks.js:73-75`; `supabase/migrations/0030_cover_layers.sql:479-484` | The cover's book words are copies made at Add or apply time; they stay editable with their `src` kept, are never refreshed, C1 checks only that a `src` layer exists, and `cover_key` hashes layers, bg and fmt only. | Owner renames the book in 04 (or changes the pen name, or types a typo into the title layer) after making the cover: 09 shows "✓ On the cover" (the Book data panel, `bookdata.js:31`, shows the new title next to it while the layer keeps the old words), no check, no "Out of date"; the print wrap, PNG and Kindle JPG carry the old title; KDP rejects the mismatch at review. | A C1b error check comparing each `src` layer with `bookWords` (case and line breaks folded; title + titlerest joined; spine = title + pen) with a "Use the book's words" fix (errors already block export); optionally add the book words to `cover_key` so the rail marks it. | M | |
| K19 | medium | A6 | O5 | `js/format/md2typst.js:12`, `:46-48`; `js/export-build.js:117-139`, `:151-173`; `js/markdown-lite.js:50-70` | 08 (PDF, EPUB) reads `> ` quotes and `[text](https://…)` links; the DOCX and the 06 editor know only headings, paragraphs and lists. | A section holding "> Breathe in." or "[the study](https://…)" prints as a block quote and a link in the PDF, but as typed (with `>` and brackets) in the DOCX. Unsure: whether real books hold them. | Owner choice (Q1): teach the DOCX quotes and links with the same SAFE_URL rule, or stop 08 reading them so all three match 06. | M | |
| K1 | medium | A1 | S6/S7 | `0029_cover.sql:625`; `0030_cover_layers.sql:700-705`; `0032_stock_reserve_my_layouts.sql:106-107`; `js/supabase.js:1936-1970` | No per-user storage cap on bucket `covers`: 10 picks a minute x 10 MB, and direct uploads to `<uid>/assets/*` need no `cover_assets` row (orphans removed only by a best-effort client sweep, files over 1 hour). Row counts have no cap either. | One account (the owner's, or a stolen session) can store without limit: stock picks allow up to 6 GB an hour (0032:106-107); direct uploads have no app limit, so the real ceiling is the platform's. Sign-ups are off, so v2 risk is low; in v3 it is money. Unsure: medium for v2, high for v3. | A per-user asset count or byte cap in `cover_assets_guard` (like the My layouts cap) and a server-side orphan sweep; or a v3 item (Q2). | M | |
| K2 | low | A1 | S1/S7 | `0030_cover_layers.sql:334-339`, `:315-320` | The browser can insert its own `cover_assets` row with source `pixabay` or `unsplash` pointing at its own upload. | The row skips the rights tick (`cover_assets_rights_check` covers upload and pdf only) and the SQL credit check does not check URL hosts. Own rows only; the display guards links (`stock.js:114-124`). Unsure. | Accept (self only), or check credit URLs and require `rights_at` unless the row came through `stock`. | S | |
| K3 | low | A1 | S3 | `supabase/functions/stock/index.ts:35`; `generate/index.ts:51` | `jsr:@supabase/supabase-js@2` floats on the major version; no `deno.json` or lock file. | A deploy may bundle a 2.x the tests never ran. | Pin an exact version (or add a lock file) in both functions. | S | |
| K4 | low | A1 | D1 | `js/cover/stock.js:132-136`, `:552` | `kdpCover.stock.creditText` has no reader. | Dead code. | G2: remove (or use it in an export README). | S | |
| K5 | low | A1 | E2 | `js/cover/stock.js:278-288` | A pick that succeeds on the server but whose answer is lost shows an error. | A second pick adds a second asset row and a second 10 MB file. Unsure. | Accept, or reload Uploads after a `network` error before showing it. | S | |
| K6 | low | A1 | S6 | `0032_stock_reserve_my_layouts.sql:106-107` | Pixabay has per-user minute limits only; its own 100 calls a minute is per key, shared by all users. | Fine with one user; in v3 one user can use up the shared minute. v3 note. | v3: a shared Pixabay minute budget like Unsplash's. | M | |
| K7 | low | A2 | rule §5 | `generate/lib/cover_blurb.ts:23`; `lib/stages.ts:653-675` | `cover_blurb` reads no Brief or Research and returns no drift flags, while CLAUDE.md §5 says every generation reads the Brief. | Owner kept the design (STOP 1): locked Positioning only. The rule is not written down; and the blurb has neither the N2 author-fact rule nor the E18.3 book-feature rule. | G2: write the exception into CLAUDE.md §5. G3, measure first: a short live blurb sample (N2 method) decides if a fix is needed. | S | |
| K9 | low | A2 | S1/S7 | `0030_cover_layers.sql:561-563` | The export rights check treats any `pixabay` / `unsplash` row as cleared. | With K2, a picture can print without the rights tick. Own account only. Unsure. | Fold into K2. | S | |
| K10 | low | A2 | D1 | `0029`, `0030` reader functions | `cover_fmt`, `cover_key`, `cover_marks`, `cover_json` and the shape helpers omit `security invoker` (the default). | None; only consistency with 0034. | None now; add it when a later migration rebuilds them. | S | |
| K11 | low | A3 | E2 | `js/format/engine.js:148-155`, `:162-173`; `js/book-format.js:1143` | "Try again" after an engine crash during load reuses the same worker; `load()` never calls `restartWorker()`. | Died before "ready": every retry fails at once (verifier: traced, `ready` stays rejected while `worker` stays set). Only a reload recovers. Not shown: worker dies after "ready" (for example out of memory on the 28 MB wasm in Safari) and Retry posts to a dead worker and waits forever; it depends on whether a dead worker fires `error` in every browser. | In `load()`, on errors other than `typst` / `download`, call `restartWorker()` as `buildSource` does; test a crash during load, then Retry. | S | |
| K12 | low | A3 | O3 | `js/format/files.js:56-59`; `js/format/book.typ:229` | Modern loads Source Sans 3 Regular and Bold only; level-3 headings ask for italic. | Modern prints level-3 headings upright (preview and file agree). Unsure (check one Modern book). | Accept, load the italic, or drop italic for Modern level 3 (Q6). | S | |
| K13 | low | A3 | D | `js/format/droplet.typ:3-4` | The vendoring note says "five files" and lists four. | Misleading comment. | G2: fix the comment. | S | |
| K14 | low | A4 | E3 | `css/app.css:3804-4090` (e.g. 3835, 3868-3869, 3897, 3900, 3928, 3935, 3940, 4041, 4072, 4082-4090) | Raw px spacing in the 08 rules (`gap: 14px` x8, `6px` x8, `10px` x4, `3px` x9, 4, 5, 9 px offsets). | Breaks §7 "no hardcoded sizes". | G2: map to `--space-*` (or `--app-fmt-*` tokens); counts and shots unchanged. | M | |
| K15 | low | A4 | D3 | `js/book-format.js` (1,476 lines) | Over 1,000 lines with clear seams: Kindle preview driver (about 400 on), book parts panel (238-310), full-screen viewer (about 1180-1230). | Harder to change safely. | G2: split into `js/format/screen-kindle.js` and `screen-full.js`. | M | |
| K16 | low | A5 (+A6) | D2 | `js/format/md2typst.js:43-56`, `:78`; `js/format/epub.js:59-81`; `js/export-build.js:111`, `:117-139`; `js/markdown-lite.js:76`, `:103-108` | The Markdown grammar is copied in the PDF and EPUB builders, and `unescapeStart` / inline runs a third time in the DOCX builder. | A change to one copy that misses the others makes the outputs read the same text differently; `epub-parity.test.js` covers only its listed cases. | G2: one shared grammar file for PDF and EPUB; the DOCX joins it only after the K19 decision (joining changes DOCX output). | M | |
| K17 | low | A5 | D2 | `js/format/epub.js:606-611`; `js/format/epub-check.js:66` | 08's EPUB depends on `js/cover/zip.js` (a 09 file). | The 08 page must load a cover script. | G2: move to `js/shared/zip.js`, keep `kdpCover.zip` as an alias. | S | |
| K20 | low | A6 | D1 | `js/export-rules.js:266` | `kdpExportRules.FLAG`, `PARTS`, `inFile` have no reader outside the file. | Dead exports. | G2: drop them from the export object. | S | |
| K21 | low | A6 | O5 | `js/export-build.js:74`, `:76-78`, `:84`, `:89` vs `:100`, `:103` | The Markdown file writes the part titles (`:74`), the book title, subtitle, pen name and chapter titles raw (section titles are Markdown in both files, DOCX `:221`, so they match), while the review and Also by lines escape them (`mdText`). | A title like "*Fast* Meals #2" shows in italics in a Markdown viewer, as typed in the DOCX. | G3: `mdText` on those titles. | S | |
| K22 | low | A6 | E3 | `css/app.css:3396-3397`, `:3408`, `:3437-3442`, `:3464`, `:3506-3518` | Raw px in the export dialog rules. | As K14. | G2 with K14. | S | |
| K23 | low | A7 | E2 | `js/cover/layouts.js:136-150`; `js/cover/editor.js:1100`; `0030_cover_layers.sql:79-93` | `applyMy` uses a My layout's stored layers without `model.normalize`; the server check tests only id, type and text length. | A My layout saved by an older model, or a hand-edited row, enters the design unclamped; an unchecked color would reach the Typst source raw through `col()` (`typst.js:46`). Own rows only. Unsure. | G3: `model.normalize` on `entry.layers` in `applyMy`. | S | |
| K24 | low | A7 | S | `js/cover/offline.js:51-67`; `js/supabase.js:128-129` | Sign-out does not clear the offline cover copies (`nicheink.cover.v1.<uid>.<book>`). | On a shared computer the next person can read a design kept while offline and never synced. v3 note. | v3: clear the `nicheink.cover.v1.` keys on sign-out. | S | |
| K25 | low | A7 | D1 | `geo.js` BLEED; `textlayout.js` SPINE_MAX_PT, stubMeasure; `shapes.js` ICON_CAPS; `palettes.js` NEUTRAL, RECENT_MAX; `layouts.js` head3, rest3; `flatten.js` rotBox; `render.js` MAX_CANVAS, MESH, filterPixels, blurRGBA, maskRadii; `offline.js` PREFIX | 15 exported names with no reader outside their own file. | Dead exports. | G2: drop from the export objects. | S | |
| K26 | low | A8 | A1/A3 | `css/cover.css:189-190`, `:67`; `js/cover/picker.js:42` | Swatches are 28 px with a 6 px gap; each 44 px `::after` reaches 22 px from its center. Each swatch's only label is its hex code. | A click on a swatch's outer 2 px picks the neighbour (the Layers row had this, E16 STOP 5 N1). A screen reader hears "#1A2B3C". Unsure. | Clamp the swatch `::after` to the 34 px pitch; optionally color names (Q7). | S | |
| K27 | low | A8 | E3 | `css/cover.css` (raw px x300+; font sizes at `:170`, `:607`, `:633`, `:650`, `:686`, `:692`, `:738`, `:837`) | The 09 UI rules (not the canvas marks) use raw px spacing and font sizes. | As K14. | G2 with K14: `--space-*`, `--text-*`, or `--cv-*` UI tokens. | M | |
| K28 | low | A8 | D1 | `js/cover/image-prep.js:9-10`, `:61`, `:289` | E15 `prepare()`, `E15` and `ERROR_TEXT` are kept but unused by the app (tests only, `tests/cover-image-prep.test.js:59`, `:153-161`). | Dead code. | G2: remove them and their tests. | S | |
| K29 | low | A8 | D3 | `js/cover/editor.js` (1,555 lines) | Over 1,000 lines with marked seams: blurb dialog (1206-1298), layouts and book data (1034-1172), keyboard (1385-1470), crop (999-1033). | Harder to change safely. | G2: move the blurb dialog and the keyboard map to their own files. | M | |
| K30 | low | A9 | D2 | `js/export-dialog.js:446-457`; `js/format-export.js:387-394`; `js/cover/export-dialog.js:231-238` | Three copies of the download helper with different revoke delays (60 s, 30 s, 60 s). | Drift between copies. | G2: one shared helper (e.g. `kdpUi.download`). | S | |
| K31 | low | A9 | D | `js/cover/export.js:21` | The header says the records and My layouts "are Part 10"; they are done, in `export-dialog.js`. | Misleading comment. | G2: fix the comment. | S | |

### K8 verdict (owner asked at STOP 1: confirm or reject)
**CONFIRMED.** Evidence: `editor.js:850-853` reads the book words from the loaded book; `:860` copies them into a
new layer at Add; `layouts.js:142-147` copies them when a layout or My layout is applied (`:105` the spine text);
`editor.js:986-989` lets the user edit the copy and keeps `src`; `editor.js:200` loads the stored layers with no
refresh; `checks.js:73-75` (C1) checks only that a `src` layer exists; `0030:479-484` `cover_key` hashes layers,
bg and fmt. Raised from medium to high under the owner's definition (a file KDP rejects, with no warning from us).

## 4. Split: G2 clean-up and G3 fixes

Final (Dec 3): after the verifier (no finding REJECTED, section 8) and the owner's answers (section 7).

**G2 clean-up** (no behavior change; rule: all suites green, browser counts and the print fingerprint unchanged), in order:
1. K7 doc: write the blurb rule into CLAUDE.md §5 as an accepted exception, named "C3 (step A, Oct 31)" (Q4).
2. Comments: K13, K31, and the K7 code comment: "C8" becomes "C3 (step A, Oct 31)" in
   `generate/lib/cover_blurb.ts:23` (comment only; it reaches the live function with the next `generate` deploy) (Q4).
3. Dead code and exports: K4, K20, K25, K28 (with their tests).
4. Shared helpers: K17 (zip to a shared place), K30 (one download helper), K16 (one grammar for PDF and EPUB;
   the DOCX joins it in G3 with K19).
5. Tokens: K14, K22, K27 (raw px and font sizes).
6. File splits: K15, K29.
7. K10: none now (on the next rebuild of those functions).

**G3 fixes** (behavior change), in order:
1. K18 DOCX control characters: strip them in the DOCX export only, saved text unchanged (high, S; Q8).
2. K8 cover words: a C1b error check that blocks export, plus the book words in `cover_key` so the rail shows
   "Out of date" (high, M; Q3). The `cover_key` change needs a migration; after it, every existing cover export
   reads "Out of date" once.
3. K19 DOCX learns `> ` quotes and `[text](https://…)` links with the same SAFE_URL rule, through the shared
   grammar from G2 step 4 (medium, M; Q1).
4. K7 measure first: a short live blurb sample (N2 method) for author facts and book features; fix only if the
   sample shows a need.
5. K11 engine restart on a load crash (S).
6. K23 normalize My layout layers (S).
7. K21 Markdown titles escaped, part titles (`:74`) included (S).
8. K26 swatch hit areas: clamp the `::after` to the 34 px pitch; hex labels stay (S; Q7).
9. K3 pin `supabase-js` in both functions (S; needs a deploy on the owner's word).
10. K5 reload Uploads after a lost pick answer (S; owner, Dec 3).

**Accepted, no fix:** K12 upright level-3 headings in Modern (Q6), unless the owner dislikes it in G4 (section 6).

**v3 list:** K1 (per-user storage cap and a server-side orphan sweep; Q2), K2 + K9 (require the rights tick for
stock rows not written by `stock`; Q5), K6 (shared Pixabay budget), K24 (clear offline copies on sign-out).

## 5. Test gaps

- T1 (K18): no test puts a control character through `toDocx` and checks `document.xml` is valid XML.
- T2 (K8): no test renames the book after a cover export, and no check compares the cover words with 04.
- T3 (K19): `epub-parity.test.js` holds PDF = EPUB; nothing compares the DOCX text with the PDF text.
- T4 (K11): no test crashes the engine during load, then presses Try again.
- T5 (K23): no test applies a My layout whose layers hold out-of-range values or a bad color.
- T6 (K1, K2, K9): no SQL test for a per-user storage cap, or that documents a self-inserted stock row passing the rights check.
- T7 (K26): no browser test clicks a swatch's edge.
- T8 (owner, STOP 1): `tests/browser/cover/t-narrow.js:155` rewrites the tracked
  `docs/reviews/e16-stop9/73-locked-1024.png` during a sweep (restored with `git restore` at baseline); it should
  write to a scratch folder like the other non-shot tests.
- T9 (K12): no test or shot of a Modern book with a level-3 heading.
- Not run by decision: `*-real`, Safari, `t-cdn`, `t-fallback`, `t-parts`, `t-shots*`.

## 6. G4 watch list (the owner's book walk-through)

- K19: does the real book hold any line starting with `> ` or a `[text](link)`? If yes, compare the PDF and the
  DOCX at that spot.
- K1: after the walk-through, look at the `covers` bucket size in the Supabase dashboard.
- K18 (high, unsure input): paste a paragraph from Word into a 06 section, export the DOCX, open it in Word.
- K8 (high, confirmed): after a cover export, change one letter of the subtitle in 04 and open 09: today nothing
  warns (do not export that cover).
- K12: Modern book with a ### heading: check the Print PDF, upright or slanted.

## 7. Owner questions (answered Dec 3, all as advised)

- Q1 (K19): should the DOCX learn quotes and links, or should 08 stop reading them so all three outputs match 06?
  **Answered:** the DOCX learns quotes and links (G3 step 3).
- Q2 (K1): a storage cap now (v2), or a v3 item? If now: a count cap, a byte cap, or both?
  **Answered:** K1 moves to v3.
- Q3 (K8): fix with an error check only (it blocks export), add the book words to `cover_key` too (the rail's
  "Out of date"), or both?
  **Answered:** both: an export-blocking error check plus the book words in `cover_key` (G3 step 2).
- Q4 (K7): the code calls the blurb decision "C8" (`cover_blurb.ts:23`); STOP 1 called it "C3 of Oct 31". Which
  name goes into CLAUDE.md §5?
  **Answered:** "C3 (step A, Oct 31)". The "C8" code comment is fixed as a G2 item (G2 steps 1 and 2).
- Q5 (K2, K9): accept the self-only gap, or require the rights tick for any stock row not written by `stock`?
  **Answered:** accept, with a v3 note (v3 list).
- Q6 (K12): accept upright level-3 headings in Modern?
  **Answered:** accept, unless the owner dislikes it in G4 (section 6).
- Q7 (K26): are hex codes enough as swatch labels, or add color names?
  **Answered:** hex labels are enough; the click-edge overlap is fixed in G3 (step 8).
- Q8 (K18): strip control characters only in the DOCX export, or also when 06 saves (this changes saved text)?
  **Answered:** only in the DOCX export (G3 step 1).

## 8. Verifier result

Verifier session, Dec 3, on `main` at `7bad59d`, read only. Full table and evidence:
`docs/reviews/package-gate-g1-verify.md`. Two read-only Deno probes ran in a scratch folder (the real `toDocx` and
`md2typst` with the cached `docx` 9.5.1, SRI checked). No REJECTED finding, no severity change.

- **High and medium:** 4 CONFIRMED, 0 PLAUSIBLE, 0 REJECTED.
- **Low spot-checks (5):** 4 CONFIRMED, 1 PLAUSIBLE, 0 REJECTED.

| ID | Sev | Verdict | One line |
|---|---|---|---|
| K18 | high | CONFIRMED | Probe: the real `toDocx` writes U+000B, U+000C, U+0001 raw into `word/document.xml`; `tests/lib/xml-strict.js` rejects it. No guard on paste, save or export. Not shown: a real browser paste from Word keeping U+000B. |
| K8 | high | CONFIRMED | Every reader of `src` checks presence only; `cover_key`, the rail stale mark (`0030:624-626`) and the export guard (`0030:549`) never read the book's words. |
| K19 | medium | CONFIRMED | Probe: the same text gives `#quote` and `#link` in the PDF, raw `>` and brackets in the DOCX. |
| K1 | medium | CONFIRMED | No count or byte cap on the bucket or on `cover_assets`; the sweep is client-only. The old "about 14 GB an hour" was not derivable (corrected above). |
| K2 | low | CONFIRMED (spot-check) | The insert policy and the export guard accept a self-inserted stock row; own account only. Credit check line corrected to `:315-320`. |
| K11 | low | CONFIRMED (spot-check) | A crash before "ready" leaves `ready` rejected and `worker` set, so Retry fails at once. The "after ready, waits forever" half is not shown. |
| K12 | low | PLAUSIBLE (spot-check) | The code path is real (`###` → level 3, italic asked, no italic face loaded); upright or slanted was not rendered. |
| K21 | low | CONFIRMED (spot-check) | Book title, subtitle, pen name and chapter headings raw; `:91` dropped (section titles match, DOCX `:221`); `:74` part titles added. |
| K23 | low | CONFIRMED (spot-check) | `applyMy` → `replaceAll` → `commit` never normalizes; only a reload does (`editor.js:200`). |

Cited lines corrected in section 3: K2 (`:315-320`), K21 (`:91` out, `:74` in), K1 (the 14 GB figure). K19's
`md2typst.js:46-48` are the patterns; their use is at `:91-94`, `:126` (correct as cited).
Other low findings: not verified (K3 to K7, K9, K10, K13 to K17, K20, K22, K24 to K31).

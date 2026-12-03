# PACKAGE gate G1: verifier result

Status: 2026-12-03, on `main` at `7bad59d`. Read only. Not committed.
Input: `docs/reviews/package-gate-g1.md` (draft at STOP 2). The notes file was not read before the verdicts were written.
Method: each cited file:line opened (about 80 lines around it), callers and tests found with grep, and an attempt to
prove each finding wrong. Two read-only Deno probes ran in the session scratchpad (not in the repo); they import the
repo's real `js/` files and the cached `docx` 9.5.1 (its sha384 matches `DOCX_SRI` in `js/export-dialog.js`).
No test, code, migration or design file changed. No AI call, no live account, no subagent, no design PNG or HTML.

## 1. Verdicts

Counts: HIGH and MEDIUM: 4 CONFIRMED, 0 PLAUSIBLE, 0 REJECTED. Spot-checks (5 LOW): 4 CONFIRMED, 1 PLAUSIBLE, 0 REJECTED.
Severity changes: none.

| ID | Claimed sev | Verdict | Sev agreed? | Evidence (file:line and one short reason) |
|---|---|---|---|---|
| K18 | high | CONFIRMED | yes | `js/export-build.js:147` `runs()` and `:181-183`, `:196`, `:230-238` pass strings to `TextRun` as is; docx 9.5.1 `escapeForXML` replaces only `[&"<>']`. **Probe:** the real `toDocx` with a section holding U+000B, U+000C or U+0001 writes each raw into `word/document.xml`; the repo's own `tests/lib/xml-strict.js` rejects all three ("an illegal character"); plain text passes. No guard on the way in: `book-write.js:1791-1797` pastes `text/plain` as is, `markdown-lite.js:136` folds only `\r \n \t`, `export-rules.js:118` `strip` removes only marks, no SQL or `generate` rule removes them. The PDF (`md2typst.js:41`) and EPUB (`epub.js:55`, `:77`) strip the same set. No test covers it (`export-build.test.js:275` checks well-formed XML, but `PC.HOSTILE` holds no control character). Not shown: that a real browser paste from Word keeps U+000B (needs a browser). The export defect itself does not depend on that. |
| K8 | high | CONFIRMED | yes | `editor.js:850-853` reads the book words and `:860` copies them into the layer; `layouts.js:142-147` (and `:120` spine) copy them on apply; `editor.js:986-989` edits the text and keeps `src`; `editor.js:200` loads layers with no refresh. Every reader of `src` checks presence only: `checks.js:73-75` (C1), `bookdata.js:25`, `:31` (the panel shows the **new** book words beside "✓ On the cover"), `checks-drawer.js:43`. `cover_key` (`0030:479-484`, never redefined later) hashes layers, bg, fmt; the rail stale mark (`0030:624-626`) and the export guard (`0030:549`) use only that key. Nothing compares layer text with the book. High fits the report's rule (a file KDP rejects, with no warning). |
| K19 | medium | CONFIRMED | yes | `md2typst.js:46-48` (the `QUOTE`, `LINK`, `SAFE_URL` patterns, used at `:91-94`, `:126`) and `epub.js:63-64`, `:241`, `:249` read quotes and links; `markdown-lite.js:51-72` `parse` knows only headings, lists, paragraphs. **Probe** on `"> Breathe in."` and `[the study](https://…)`: PDF → `#quote(block: true)[…]` and `#link("https://…")[the study]`; DOCX → runs `"> Breathe in."` and `"Read [the study](https://…)."` as typed. Medium fits (two outputs differ for the same Final text). |
| K1 | medium | CONFIRMED | yes (v2); high in v3 is fair | Bucket `covers` at `0029:625` has only a 10 MB per-file limit. Policy `covers_insert_asset` (`0030:700-705`) checks only the folder and name shape: no `cover_assets` row link, no count. `covers_insert_own` (`0029`) also has no count. `cover_assets_guard` (latest in `0031`) sets clock and name only; no cap on `cover_assets` rows (the only count cap in 0030 is My layouts, `:423`). The orphan sweep is client-only and best effort (`supabase.js:1936-1970`; skips at 1,000 rows, files over 1 hour). The "about 14 GB an hour" figure is not derivable from the code: stock picks give 10 a minute x 10 MB = 6 GB an hour (`0032:106-107`); direct uploads have no app limit at all, so the real ceiling is the platform's. |
| K2 | low | CONFIRMED (spot-check) | yes | `cover_assets_insert_own` (`0030:336-340`) checks only owner and book; `source` may be `pixabay` (`:298`); `cover_assets_rights_check` (`:313`) applies to upload and pdf only; the path check (`:302-303`) is met by an own upload at `<uid>/assets/<id>.jpg` with the same id. The export guard (`0030:563`) accepts any stock row. Own account only: the user skips their own tick, so low is right. |
| K11 | low | CONFIRMED (spot-check) | yes | `engine.js:162-173` `load()` calls `call()` (`:148-155`), which starts a worker only when `worker` is null. A crash before "ready" rejects `ready` (`:112`) but leaves `worker` set, so every Retry (`book-format.js:1143` → `startEngine`, same `engine`, `:331`) awaits the same rejected promise and fails at once. `restartWorker()` is called only from `buildSource` (`:217`). The "after ready, waits forever" half depends on whether the browser fires `error` on a killed worker: not shown. |
| K12 | low | PLAUSIBLE (spot-check) | yes | `files.js:56-59` loads Source Sans 3 Regular and Bold only; Modern's head font is Source Sans 3 (`book.typ:40`); `book.typ:229` asks level 3 for italic; `md2typst.js:130` emits `===` for a writer's `### `. The code path is real. Not shown: whether Typst prints it upright or fakes a slant (no render was run). |
| K21 | low | CONFIRMED (spot-check), one cited line wrong | yes | `export-build.js:76-78` (title, subtitle, pen name) and `:89` (chapter heading) are written raw, while `:100`, `:103` use `mdText`; the DOCX writes those as typed (`new TextRun(...)`, `:181-183`, `:219`). But `:91` (section titles) is **not** a defect: the DOCX also reads section titles as Markdown (`runs(s.title)`, `:221`), so both files agree. Missed spot: part titles at `:74` (`textPart`) are raw too. |
| K23 | low | CONFIRMED (spot-check) | yes | `layouts.js:136-150` `applyMy` remaps the stored layers and copies every field with no `model.normalize`; the caller (`editor.js:1100`) passes the result to `replaceAll` → `commit`, which checks only the 200-layer and byte caps. The server check `cover_layers_ok` (`0030:79-93`) tests array size, id, type and text length only, not color. `typst.js:46` `col()` writes the hex raw into `rgb("…")`. Only a reload normalizes (`editor.js:200`), so until then the raw value reaches export. Own rows only. |

## 2. Cited lines that were wrong or moved

- K21: `js/export-build.js:91` is cited as a raw title, but section titles are Markdown in both the DOCX (`:221`) and the
  Markdown file, so `:91` shows no difference. The same finding misses `:74` (part titles, raw).
- K2: `0030_cover_layers.sql:316-322` for the credit check: the constraint is at `:315-320`; `:322` is an index.
- K1: the "about 14 GB an hour" figure has no source in the cited lines (see the table).
- K19: `md2typst.js:46-48` are the pattern definitions. The quote and link handling that uses them is at `:91-94` and `:126`.
  Correct, but the report could cite both.
- All other cited lines for K18, K8, K19, K1, K11, K12 and K23 show what the report says.

## 3. Not verified

Other low findings: not verified. K3, K4, K5, K6, K7, K9 (folded into K2, whose rights-check line `0030:563` was read),
K10, K13, K14, K15, K16, K17, K20, K22, K24, K25, K26, K27, K28, K29, K30, K31.

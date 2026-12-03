# PACKAGE gate G2: clean-up plan (no behavior change) · revised with owner answers Q1-Q4, changes C1-C5

## Context
G1 (`docs/reviews/package-gate-g1.md`, 1f5d3a2) set the G2 list in §4: doc and comment fixes, dead code,
shared helpers, tokens, file splits. G2 changes how the code reads, never what it does. Branch
`claude/package-g2` from main `1f5d3a2`. Owner answers: Q1 fix "C8" in all 4 comments; Q2 exact-value local
tokens; Q3 add a `js/shared/` row to CLAUDE.md §9; Q4 commit the baseline folder with the report.

## Commit rule (C1)
Every Part ends at a STOP. **Do NOT commit yet.** Claude chat reviews; on the owner's word, commit that Part
alone on `claude/package-g2` with `git add <named paths>` (never `-A`, never the G1 notes file, and not
`docs/reviews/package-gate-g2/` until Part 6). Push only at the end, after Part 6. No merge.

## The check set (S): Part 0, then after every code Part
1. Deno: stock 150; cover helpers 1,826 + golden `--check`; format 135; epub 66; export 39; generate
   `deno test --allow-read=supabase/functions/generate supabase/functions/generate/` (count at Part 0).
2. SQL (port 55433) 3,494.
3. `deno run --allow-read tools/print-fingerprint.mjs`: both fingerprints equal. Its file list (17 files in
   `e17-print-before.sha`) will show more files changed (`droplet.typ`, `md2typst.js`, the tool): each one listed.
4. Output hashes, `docs/reviews/package-gate-g2/hashes.mjs` (read only, modelled on `tools/e17-samples.mjs` and
   `tools/epubcheck.mjs golden()`): sha256 of the 24 golden EPUBs (fixed `now`), the DOCX of each fixture and of
   the all-parts book (each zip entry hashed; `docProps/core.xml` with its dates masked, since docx writes the
   clock), and the Markdown.
5. EPUBCheck 5.4.0 `--golden` into scratch: 24 files 0/0/0 (Parts that touch 08 EPUB code).
6. Browser: full sweep, every suite folder, every `t*.js` through `run.sh` except `t-shots*`. Package total 2,637
   (format 601, export 101, cover 1,935); other suites counted at Part 0.
   Not run, by decision: `*-real` (network), `t-safari*` (Safari), `t-cdn`, `t-fallback`, `t-shots*`, and
   **`t-parts.mjs`: a node Chrome script outside `run.sh`, it loads the real CDN, and it rewrites the tracked
   `docs/reviews/e17-part2/e17-print-6x9-all-parts.pdf`** (as `t-shots` rewrite their shots). Its byte check
   of the 16 group A builds is covered offline by the print fingerprint (same `mainTyp()` source).
- After every cover run: `git restore docs/reviews/e16-stop9/73-locked-1024.png` (T8); `git status` then shows no
  other change under `docs/reviews/`. Never `git stash` or switch branches while a sweep runs.
- Rule: every count and hash equal to Part 0, or each difference named and shown to be test-only.

## Part 0: branch and baseline (no code change)
- `git switch -c claude/package-g2 1f5d3a2`. Create `docs/reviews/package-gate-g2/` with `hashes.mjs` and
  `baseline.md` (every S result and hash list). Run S. **STOP 0.** Nothing to commit (Q4: folder goes with the report).

## Part 1: words only (items 1, 2, 8) · deploy unit `generate`, comment lines only, no deploy needed
- `CLAUDE.md` §5, after "Every generation reads the approved Brief…" (checked against the `cover_blurb.ts` header):
  "Accepted exception, C3 (step A, Oct 31): the 09 back blurb (`cover_blurb`) reads the locked Positioning, the
  title and subtitle, and the pen name with its bio. It reads no Brief or Research and returns no drift flags.
  Numbers without a source still get the Verify flag."
- "C8" → "C3 (step A, Oct 31)": `generate/lib/cover_blurb.ts:11`, `:23`, `lib/types.ts:130`, `index.ts:544`.
  No snapshot holds "C8" (grep of `__snapshots__`): **no snapshot changes**. Live with the next deploy (G3 K3).
- K13 `js/format/droplet.typ:3`: "The package's five files are joined" → "These four package files are joined".
- K31 `js/cover/export.js:21` → "(5. Save to My layouts and the export records: js/cover/export-dialog.js.)".
- Item 8 `docs/reviews/package-gate-g1.md`: header lines 3-7 (committed 1f5d3a2; plan copied to
  `docs/reviews/2026-12-02-package-gate-g1-plan.md`); §3 K5 Suggested fix → "Reload Uploads after a lost pick
  answer (owner, Dec 3)".
- Checks: Deno all + `deno check` of generate; print tool; browser format and cover suites. **STOP 1.**

## Part 2: dead code and exports (item 3) · no deploy unit
- K4 `js/cover/stock.js`: `creditText` (`:132-136`, export `:552`, header line).
- K20 `js/export-rules.js:266`: `FLAG`, `PARTS`, `inFile` out of `kdpExportRules`, after a re-grep for
  `kdpExportRules.` and its local aliases (these words also exist in other modules).
- K25: out of the export objects only (inner uses stay): `geo.js:124`, `textlayout.js:146`, `shapes.js:273`,
  `palettes.js:70`, `layouts.js:153`, `flatten.js:186`, `render.js:524`, `offline.js:84`; header API lists.
- K28 `js/cover/image-prep.js`: `prepare()` (`:289`), `E15` (`:61`), `ERROR_TEXT` (`:50`), export and header lines,
  and helpers only they used (grep after). **C4:** in `tests/cover-image-prep.test.js` drop only tests of removed
  code (the E15 limits and ERROR_TEXT tests near `:153-161`). Tests using `why` (`:59`) that check live behavior
  (`sniff`) stay, pointed at the live function (`uploadError16` / `sniff`) **with the same expected answers**;
  a case whose answer would change is a test of E15 limits and is dropped. STOP lists every dropped test by name
  and the new cover helper count.
- Checks: S without EPUBCheck. **STOP 2.**

## Part 3a: K17 zip and K30 download · no deploy unit
- **C5 grep first** (`app/*.html`, `tools/`, `e17-print-before.sha`, print tool file list, test loaders, any cache
  or preload list). Found at planning: `app/book.html:148`, `tests/browser/cover/engine.html:35`,
  `tests/epub-check.test.js`, `epub-parity.test.js`, `format-epub.test.js`, `cover-zip.test.js`,
  `tests/lib/cover-engine-load.js`, `tools/epubcheck.mjs`, `tools/e17-samples.mjs`; comments `epub.js:6`,
  `epub-check.js:4`, `cover/export-dialog.js:5`. Not in `e17-print-before.sha`; no service worker or preload list.
- K17: `git mv js/cover/zip.js js/shared/zip.js`, global `kdpZip`, alias `kdpCover.zip = kdpZip`. `epub.js:611`
  and `epub-check.js:66` read `kdpZip`. Update every list above and `hashes.mjs`. CLAUDE.md §9 `js/shared/` row.
- K30 (**C3**), the 3 callers today:
  | Caller | Gets | Name | MIME type | Link | Revoke |
  |---|---|---|---|---|---|
  | `export-dialog.js:500` (06 Export) | Blob | `R().fileName(title, format)` | Blob's own: docx type from `Packer.toBlob`, md `text/markdown;charset=utf-8` | hidden | 60 s |
  | `format-export.js:274`, `:344` (08) | bytes | `F().fileName(title, trim)`, `kdpEpub.fileName(title)` | `application/pdf`, `application/epub+zip` | shown, removed at once | **30 s** |
  | `cover/export-dialog.js:211`, `:245` (09) | bytes | file `name`, `<base>_cover_files.zip` | `f.type` (pdf, image/png, image/jpeg), `application/zip` | display none, `rel=noopener` | 60 s |
  New `kdpUi.download(data, name, type)` in `js/ui.js`: a Blob is used as is, bytes get `new Blob([bytes], { type })`;
  hidden link, `rel=noopener`, revoke 60 s. **The one known change: 08 revoke 30 s → 60 s** (no one can see it).
- Proof: first, with the old code, add a download spy (init script wrapping `URL.createObjectURL`, `revokeObjectURL`
  and `setTimeout`) to `tests/browser/export/t-export.js`, `tests/browser/format/t-export.js`,
  `tests/browser/cover/t-export.js`, checking name, Blob type, Blob size and revoke delay of each download. Run them
  (pass on old code), then change the code and run again: all pass, the 08 revoke expectation changes 30 → 60 in
  that edit. New checks are listed as test-only count changes.
- Checks: S with EPUBCheck (EPUB bytes equal). **STOP 3a**, listing every file updated.

## Part 3b: K16 one grammar for PDF and EPUB · no deploy unit
- New `js/shared/md-grammar.js`, frozen `kdpMdGrammar`: `CONTROL`, `HEADING`, `BULLET`, `NUMBERED`, `QUOTE`, `LINK`,
  `SAFE_URL`, `BOLD`, `ITALIC`, `STAR`, `B_OPEN`, `B_CLOSE`, `I_OPEN`, `I_CLOSE`, `normalize`, `unescapeStart`, `s0`.
  `md2typst.js:40-78` and `epub.js:55-81` read them; the walkers stay; EPUB-only rules stay in `epub.js`.
- **C2:** new `tests/md-grammar.test.js` (added to the format command): fails if any `/g` pattern of `kdpMdGrammar`
  is used with `.test(` or `.exec(` anywhere in `js/` (as `kdpMdGrammar.X` and, in files that read it, as the bare
  name). Also checks the object is frozen.
- Load lists (C5 grep first): `app/book.html`, `tests/browser/format/engine.html`, `tests/format-typst.test.js`,
  `epub-parity`, `format-epub`, `epub-check` tests, `tools/print-fingerprint.mjs`, `tools/epubcheck.mjs`,
  `tools/e17-samples.mjs`, `hashes.mjs`, `tests/README.md` (docs). DOCX untouched (joins in G3 with K19).
- Checks: S with EPUBCheck. Both fingerprints and every EPUB hash equal. **STOP 3b.**

## Part 4a: K14 + K22 tokens, `css/app.css` · Part 4b: K27, `css/cover.css` (UI rules) · no deploy unit
- Scope: spacing (`margin*`, `padding*`, `gap`, offsets) and `font-size`: 08 `:3804-4090`, export dialog
  `:3377-3526`, cover.css UI rules. Not borders, focus rings, widths, heights; not canvas marks (`calc(…/var(--z))`,
  the 10 px barcode label).
- On-scale → `--space-*` / `--text-*`. Off-scale → exact-value tokens in the file's own `:root` (`--app-fmt-*`,
  `--app-exp-*` next to `--app-*`; UI `--cv-*` next to `--cv-panel-w`). No pixel moves.
- Proof: `docs/reviews/package-gate-g2/css-resolve.mjs` resolves every `var()` and diffs against
  `git show 1f5d3a2:css/<file>`: equal. Plus S. **STOP 4a**, then **STOP 4b** (each its own commit).

## Part 5a: K15 split `js/book-format.js` · Part 5b: K29 split `js/cover/editor.js` · no deploy unit
- **C5 grep first.** Found at planning: `book-format.js` named in `app/book.html`, `js/book.js`,
  `js/format/kindle-preview.js`, `js/format/preview.js`, `js/format-export.js` (comments); `cover/editor.js` in
  `app/book.html`, `js/book.js`, `css/cover.css`, `layouts-panel.js`, `bookdata.js`, `view.js` (comments).
  No test page loads either file (browser tests open `app/book.html`).
- Seam rule: first list every closure name the moved code reads; if more than about 10, STOP and report.
- 5a: `js/format/screen-kindle.js` (`:398-516` with `paintKindle`, `paintKindleNav`, `paintKindleReady`, `dropKindle`)
  and `js/format/screen-full.js` (`:1169-1307`), each `create(ctx)`. 5b: `js/cover/blurb-dialog.js` (`:1206-1298`)
  and `js/cover/keys.js` (`:1385-1470`), each taking `E` (the `checks-drawer.js` pattern). Code moves as is.
- Script tags in `app/book.html` before the parent file; every comment that names a moved function updated.
- Checks: S. **STOP 5a**, then **STOP 5b**, listing every file updated.

## Part 6: close
- K10: nothing (on the next rebuild of those SQL functions).
- S one last time. Write `docs/reviews/package-gate-g2.md` (per Part: files, counts, hashes, each difference).
  Copy this plan to `docs/reviews/2026-12-03-package-gate-g2-plan.md`. Update memory.
- **STOP 6.** On the owner's word: commit the report, plan copy and `docs/reviews/package-gate-g2/`; push. No merge.

## Deploy units
Only Part 1 touches `supabase/functions` (`generate`, comment lines only). No deploy needed. No Part touches
`stock`, migrations or anything else under `supabase/`.

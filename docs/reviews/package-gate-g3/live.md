# PACKAGE gate G3 · Part 14 · live check

Dec 5, 2026. Branch `claude/package-g3` at `f3ba8ce` (not pushed), served locally (`tests/browser/serve.py`, port
5500) against the live database and the deployed functions. Test account only (user `1e117c74`), signed in by a
script that reads `.env.test` and prints nothing. Book `a5224e83` only. Numbers and ids only (plan D5): no blurb,
title or book text, no account values.

Live window 07:10:29Z to 07:23:48Z (UTC). AI calls: **1** (cap 1). Stock calls: **1 search + 1 pick** (cap 1 + 2).
Cost: **$0.0050** (cap $0.05). Requests touching `919ca117`: **0**.

## 0 · State check

- Branch `claude/package-g3`, HEAD `f3ba8ce`, no upstream (not pushed). Untracked at start: `docs/reviews/package-gate-g1-notes.md`,
  `docs/reviews/package-gate-g3/stop2a/`, `docs/reviews/package-gate-g3/stop8/`. No sweep running (only the
  long-running `serve.py`).
- Plan Part 14 matches the prompt. The plan adds two restore proofs (blurb count, assets count); both are below.
  The plan's "normal mode (not auto)" was not followed, by the owner's Nov 24 rule (auto mode allowed, all other rules hold).
- Live state as given by Claude chat (not re-checked; Supabase CLI never run): DB at 0039, generate platform 38,
  stock platform 5, both from `f3ba8ce`; Pages serves main `5969dba`.
- Owner answers before any call (Dec 5): step 2 "save, then Undo" (proof = {layers, bg, fmt} sha256; rev,
  updated_at and history count are expected changes); step 4 "subtitle + Print PDF, Undo in the same visit";
  step 5 "edit, restore, new Print PDF"; open check by Word or Pages only, no LibreOffice install.

Guard (in-page `fetch` wrapper, state in `localStorage`): generate hard cap 1, stock search 1, stock pick 2;
any table write, write RPC or storage write refused unless the current step lists it; `919ca117` in a URL or
body refused. Final log: 17 writes, all planned (list below), 5 refused (all `STORAGE POST` = the 09 orphan-file
sweep listing Uploads on each 09 open; refusing it means the sweep deletes nothing), owner book 0.

## 1 · Blurb (generate v38)

| Call (UTC) | HTTP | Error | Time | Words | Paragraphs | Verify flags | Drift flags | ai_usage |
|---|---|---|---|---|---|---|---|---|
| 07:10:39.433Z to 07:10:44.733Z | 200 | none | 5.3 s (UI 5.8 s) | 146 | 4 | 0 | 0 | 448, `cover_blurb`, `claude-sonnet-5-5`, 1,306 in / 242 out, ok, counted |

Cost at the app's prices ($2 in / $10 out per million, `js/usage-rules.js:40`): $0.0050.

Source read (E18.3 lesson; against Brief, locked Positioning, title, chapters): claims with no source **0**;
numbers 0; author facts 0; features not in the book 0; **borderline 3** (everyday detail added around the
Positioning's "busy adult learners" and "short daily steps"). One line repeats Positioning `lacks`, which carries
its own kept drift flag (no source) from 03. Same pattern as K7 (0 / 9 borderline of 12).

Closed with the dialog's X, blurb not used. Proof: design row `9cfb6764…` rev 16 equal before and after;
{layers, bg, fmt} sha256 `906e3261886f1f44…` equal; `cover_blurbs` 1 = 1 (newest `a7008da8`).

## 2 · Pixabay pick (stock v5)

| Call (UTC) | Action | HTTP | Error | Time | 429 / retry |
|---|---|---|---|---|---|
| 07:12:16.647Z | search (seeded on tab open) | 200 | none | 1.1 s | no |
| 07:12:17.862Z | pick | 200 | none | 1.1 s | no; no retry needed |

Asset `0b20bfb8` (pixabay) landed in Uploads, and the app placed it on the cover (`images.adopt` → `place`).
Order (owner): pick → autosave (07:12:19 history snapshot + design save) → Undo → autosave (07:12:38) →
delete in Uploads. The delete dialog said "It is not used on any cover", then removed the row (07:13:02) and
the file (07:13:03).

| Proof | Before | After |
|---|---|---|
| {layers, bg, fmt} sha256 | `906e3261886f1f44c2a78c331e8aeaee49cf9e4388bf77f3a24e57c3a7154812` | equal (while placed: `19d3aa55…`) |
| cover key | `a60769ae…` | equal |
| `cover_assets` rows | 4 | 4; id `0b20bfb8`: 0 rows |
| stored files in `covers/<user>/assets` | n/a | 3 = the 3 rows with a path; `0b20bfb8`: 0; files without a row: 0 |
| expected changes | rev 16, history 10 | rev 18, history 11, `cover_designs.updated_at` |
| also changed | `books.updated_at` | moved by each design save (book row without `updated_at` equal) |

## 3 · Out of date (0039)

09 has no "Out of date" words for the cover (the rail words exist for 07 only, design 57). A cover export that
no longer matches shows as: the 09 rail row without its done check (`step-link`, no `is-done`), the header
"Not done yet: export the cover files.", Next off. Seen on the first open and after a reload. During the reload
16 samples 300 ms apart: never done (`norail` while loading, then `notdone`), no flicker; console errors 0.
`cover_marks` for `a5224e83`: `pdf_current` true, print/image/kindle `changed` true (matches R4). Plan Part 14 asks
for no fresh cover export, so none was made.

Screenshot (opened, cover and rail thumbnail masked: book text): `package-gate-g3/live/09-not-done-after-reload.png`.

## 4 · C1b (K8)

Book subtitle before: `null` (sha256 of "" `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`);
the cover's one subtitle layer is "" (equal).

Finding (before acting, owner chose the path): `format_key` holds title, subtitle and pen name, and 09 locks while
the newest Print PDF is not current (`js/cover/editor.js:172`). A changed book subtitle therefore shows "Finish 08
Format first" until a new Print PDF exists (seen live at 07:16). Path taken:

1. 04: test subtitle (22 characters) saved, 07:15:49 (`PATCH books`). 09: locked, as above.
2. 08: Print PDF #1 `dc332f00` (40 pages), 07:17:15. 08 also showed "The preview could not be made" once (export
   fine; not seen on PDF #2; no guard refusal at that time).
3. 09: C1b in the Checks drawer with its detail line and "Use the book's words"; chip "Checks: 1 must fix"; header
   "Fix 1 problem before export."; export dialog "1 problem must be fixed first", Export off. Book data row
   "Differs from your book".
4. "Use the book's words", 07:18:51 (history snapshot + design save): C1b gone, chip "Checks: Ready to export",
   dialog not blocked, Export on (not used). Subtitle layer = book subtitle.
5. Undo in the same visit, 07:19:10: {layers, bg, fmt} back to `906e3261…`; C1b and the block show again (expected).
6. 04: subtitle cleared, 07:19:33: `subtitle` is `null` again (sha256 `e3b0c442…`), `title_needs_review` false.

Book row without `updated_at` equal to the start; title sha256 equal; cover key `a60769ae…` equal; {layers, bg,
fmt} equal. Changed: `books.updated_at`, design rev 18 → 20, history 11 → 12, `cover_designs.updated_at`; Print PDF
#1 left 08 not current until step 5's final Print PDF.

Screenshots (opened; no email, no book text): `package-gate-g3/live/09-c1b-export-dialog.png` (dialog only),
`package-gate-g3/live/09-c1b-blocked.png` (cover masked; the mask also covers part of the dialog).

Finding for the owner (not fixed): C1b skips a layer when the book's word is empty (`js/cover/checks.js:91`). A
book whose subtitle is removed keeps an old subtitle on its cover with no check.

## 5 · DOCX quote + link (K19)

Before: quotes in 1.2, 1.3, 4.1; no link anywhere. Section 4.1 (`e8c00ae2`, version `042d851e`, Final, text
sha256 `73260c86316d959a…`, 545 words).

1. 06: one test line with a Markdown link to `https://example.com` added at the end of 4.1; draft autosave, then
   Save version, 07:21:24 → version `24c10ce0` (Final, 554 words). Draft rows after: 0.
2. 08 → Word: `book_exports` `c4ff50bd` (docx), 07:21:48, 4.8 s, include all, 17 sections.
3. 06: Restore `042d851e`, 07:23:02 → new current version `10e81f23`: text sha256 `73260c86316d959a…` equal,
   Final, 545 words. Versions 17 → 19 (the save and the restore; nothing is deleted). Draft rows: 0.
4. 08: Print PDF #2 `e619fdbc` (40 pages), 07:23:37: Print PDF current again, 09 opens.

DOCX checks (sha256 `f31175504d6331eb97f48cce38b7329e3f56a20610a6302e7e318cc54482841a`, 27,359 bytes, not committed):

| Check | Result |
|---|---|
| zip test | ok, 24 parts |
| XML parts parse | 20 of 20 |
| XML-illegal characters (C0 except tab/LF/CR, U+FFFE/FFFF, surrogates) (K18) | 0 |
| quote style | `BlockQuote` on 3 paragraphs (1.2, 1.3, 4.1); defined in `styles.xml` |
| link | 1 `w:hyperlink` with `r:id` → Relationship type `hyperlink`, Target `https://example.com`, TargetMode `External`, run style `Hyperlink`; no raw `[…](` text left |
| other `w:hyperlink` | 7, all Contents entries with `w:anchor` to an existing bookmark |
| open check | **not run**: neither Microsoft Word nor Pages is installed (Spotlight); LibreOffice not installed, by owner choice |

The 06 note "The outline changed since you approved it" shows on this book. It was there before: the outline key
does not read versions or the subtitle (`js/outline-key.js`), and no outline field changed.

## Restore proof (start of step 1 → end)

| Part | Start | End | |
|---|---|---|---|
| book row without `updated_at` | `df407825…` | equal | `updated_at` moved |
| title / subtitle sha256 | `c3101e60…` / `e3b0c442…` (null) | equal | |
| design {layers, bg, fmt} | `906e3261…` | equal | rev 16 → 20, `updated_at` moved |
| cover key | `a60769ae…` | equal | |
| `cover_design_history` | 10 | 12 | 2 visit snapshots (`1a7bbeaa`, `c0d9fd1f`) |
| `cover_blurbs` | 1 | 1 | |
| `cover_assets` / files | 4 / 3 | 4 / 3 | `0b20bfb8` row and file gone |
| `cover_exports` | 18 | 18 | hash equal |
| sections: text sha256, status | 17 Final | equal, 17 Final | 4.1 current version `042d851e` → `10e81f23` (same text) |
| section versions / drafts | 17 / 0 | 19 / 0 | |
| `book_exports` | 16 | 19 | + `dc332f00` pdf, `c4ff50bd` docx, `e619fdbc` pdf; `4cc2a0b6` untouched |
| 07 mark (`qc_mark`) | current false, checked Nov 28 | equal | |
| 08 Print PDF mark | changed false (`4cc2a0b6`) | changed false (`e619fdbc`) | |
| 08 DOCX badge | changed true (Dec 1) | changed true (Dec 5, made from the link version) | |
| 08 EPUB mark | not read before the run | changed true (`cf2a5353`, Dec 2) | not proven equal |
| 09 marks (`cover_marks`) | pdf current; print/image/kindle changed true | equal | |
| `ai_usage` (own rows) | last 444 | last 448 | +1; 445 to 447 are not this user's rows |

New kept test data: `book_exports` `dc332f00`, `c4ff50bd`, `e619fdbc`; `section_versions` `24c10ce0`, `10e81f23`
(section `e8c00ae2`); `cover_design_history` `1a7bbeaa`, `c0d9fd1f`; `ai_usage` 448.

Writes in order (UTC): 07:12:19 POST `cover_design_history`; 07:12:19 and 07:12:38 PATCH `cover_designs`; 07:13:02
DELETE `cover_assets`; 07:13:03 storage DELETE; 07:13:22 storage list (my asset proof); 07:15:49 PATCH `books`;
07:17:15 POST `book_exports`; 07:18:51 POST `cover_design_history`; 07:18:52 and 07:19:10 PATCH `cover_designs`;
07:19:33 PATCH `books`; 07:21:23 POST `section_drafts`; 07:21:24 RPC `save_version`; 07:21:48 POST `book_exports`;
07:23:02 RPC `restore_version`; 07:23:37 POST `book_exports`. Signed out at the end (session false, 0 `sb-` keys).

## 0039 apply and deploy (Claude chat readback, numbers only)

- R1 equal before/after: books 11 `b97876c8…`, pen_names 4 `e49f0a4e…`, cover_designs 4 `19de65b5…`, cover_exports
  36 `bb842711…`, cover_design_history 30, book_exports 47 `525447ce…` (no row changed).
- R2 `cover_key(uuid)`: 1 function, sql, stable, invoker, search_path "", owner postgres, acl {postgres,
  authenticated, service_role}; body md5 `2d0ca5c6…` → `215600b3…`, holds 'words'.
- R3 designs 4: formula 0030 4 / 0039 0 → 0030 0 / 0039 4, other 0; books with cover export 3; books changed 1 → 3
  (Out of date once, as planned D5).
- R4 test account: `a5224e83` key `bbc56855…` → `a60769ae…` (18 exports, pdf current, print/image/kindle changed
  false → true); `e5209d67` `bc33e44e…` → `4ef9a39d…` (3 exports, false → true).
- R5 newest 20261201205800 (0038) → 20261205064000 (0039). Advisors unchanged.
- Deploy: generate platform 38, stock platform 5, from `f3ba8ce`; rollback generate 37 (`f485144`), stock 4.

## D5 note

After the merge, the owner's book `919ca117` shows its cover as not done ("Out of date") once on the 09 rail, and a
C1b error if its cover words differ from the book (owner checks in G4). Never touched here.

## Other

- `Claude outputs/` (one Markdown file, created 07:13:29Z, inside this run's window) appeared untracked in the repo. Not
  written by this session; not opened, not touched.
- Helper scripts, the DOCX and the PDFs stay in the session scratchpad, not in the repo.

## Claude chat row check (06:45Z to 07:45Z)

Numbers only, read by Claude chat after the run.

- All new rows belong to the test user `1e117c74`: `ai_usage` 1 (448, `cover_blurb`, ok, counted, 1,306 / 242),
  `stock_calls` 2 (pixabay search 1, pick 1), `book_exports` 3 (`dc332f00` pdf 40 p, `c4ff50bd` docx, `e619fdbc`
  pdf 40 p), `books` 1 (`a5224e83`, subtitle null), `cover_designs` 1 (`a5224e83` rev 20), `cover_design_history`
  2, `section_versions` 2 (`24c10ce0` manual, `10e81f23` restore), `cover_assets` total 4. Other users: 0 rows.
- `919ca117`: 0 hits in all log sources; last change Dec 4 17:35Z (before this run).
- Function logs: generate 1 POST 200; stock 2 POST 200; no errors.
- Totals after: `book_exports` 50, `cover_design_history` 32. Export `4cc2a0b6` kept.
- Finding K35: C1b skips a cover layer when the book word is empty (`js/cover/checks.js:91`).

# PACKAGE gate G3: fixes (behavior changes) · PLAN

Status: plan only (Dec 3, 2026), owner answers Q1-Q6 (all as advised) and changes D1-D4 folded in. Nothing started. Branch `claude/package-g3` from main `5969dba` (made in Part 0).
Copy to `docs/reviews/2026-12-03-package-gate-g3-plan.md` at the first commit. Report: `docs/reviews/package-gate-g3.md`.

## Context
G2 cleaned up with no behavior change. G3 fixes the 10 G1 §4 items plus K32 (G2 note 12). Two are high: K18 (a DOCX
Word calls corrupt) and K8 (the cover keeps old book words; KDP rejects it).

## Working rules (every Part)
- Test first: write the named test, run it on the old code and show it FAILS, fix, show it PASSES. Both runs in the STOP.
- Before the edit, the STOP names the outputs allowed to change. After: every other hash line and both print
  fingerprints byte-equal (`diff`), all other S counts equal or each difference named as test-only.
- Bytes edits through a Python script reading/writing `rb`/`wb` (no `\u` decoding; G2 note 5); keep LF/CRLF per file;
  after each edit `git diff` + a check that changed code lines hold no raw control or U+FFFE/FFFF characters.
- One commit per Part on the owner's word, `git add <named paths>` only (never -A/-N/-u), never
  `docs/reviews/package-gate-g1-notes.md`. Push only in Part 15. No merge.
- Sweeps: `t-shots*`, `t-safari*`, `.mjs` never run. After a cover lane: `git restore docs/reviews/e16-stop9/73-locked-1024.png` (T8).
  No `git stash`, no branch switch during a sweep. Known flakes: G2 notes 2, 10 (rerun alone).
- Supabase CLI never. Claude chat applies 0039 on "apply" and deploys on "deploy". Live work: test account only
  (`.env.test`, read by script, never printed), never book `919ca117`, normal mode (not auto), cost cap, restore proof.

## Check set S (from G2 baseline.md §1) + G3 hash tool
S = Deno lanes (stock 150, cover 1,824 + golden, format 139, epub 66, export 39, generate 468), SQL 3,494, print
fingerprints, hashes, EPUBCheck 24 x 0/0/0, browser sweep 134 files 5,331.
G3 hash tool `docs/reviews/package-gate-g3/hashes.mjs` = G2 tool unchanged for lines 1-67, plus section 4 "G3
fixtures" from new `tests/fixtures/export-g3-cases.js` (DOCX + Markdown of each): `control-chars` (U+000B, U+0001,
U+007F, U+0085, U+FFFE, a lone surrogate in title, subtitle, pen name, chapter, section and part titles and text),
`quotes-links` (quote with a list inside, nested quote, safe/unsafe links, link in bold), `md-titles` (titles holding
`* _ # [ ] . - ' "`). Rule: `head -67` compared to G2 Part 6; section 4 lines may change only in their named Part.
Allowed hash changes: Part 1 none of 67; Part 3 DOCX lines (K19 list); Part 7 md lines (K21 list). Parts 2a, 2b, 4b,
5, 6, 8 to 11: no hash line, no fingerprint, cover golden unchanged.

## Parts
**Part 0 · baseline (no commit).** Create branch. Run S = G2 Part 6 values. Write the G3 hash tool and the fixture
file (committed in Part 1). `scan.mjs` (scratch): for each of the 67 lines, which fixture text holds (a) a CONTROL/XML_BAD
character, (b) a QUOTE line or LINK match, (c) a title with an `mdText` character. Output = the exact allowed-change
lists for K18 (expect: none of 67), K19 (DOCX lines only), K21 (md lines only). STOP 0: owner reads the lists.

**Part 1 · K18 DOCX control characters** (`js/export-build.js`). Allowed: section 4 `control-chars.docx` only; all 67 equal.
- Test (`tests/export-build.test.js`): "K18: toDocx writes no XML-illegal character" (every zip entry incl.
  `docProps/core.xml` title/creator, scanned with the epub.js set; the text around them kept) and "K18: Markdown keeps saved text".
- Fix: one `xmlSafe` = `CONTROL` + `XML_BAD` (same set as `epub.js:59-67`, tab kept: legal in XML) on every string
  `toDocx` writes: `runs()`, every `new TextRun(str(..))`, contents items, `title`/`creator`. Strip before the
  `\u0000` STAR placeholder step (`inlineRuns`). Saved text and Markdown untouched (owner Q8).

**Part 2a · K8 C1b check and fix (client)** (`js/cover/checks.js`, `checks-drawer.js`, `editor.js` checkOpt, `layouts.js`).
No hash change; cover golden, fingerprints equal.
- Tests (`tests/cover-checks.test.js`): "C1b: title layer differs from the book → error", "C1b: title + titlerest
  joined", "C1b: spine = title + pen", "C1b: case and spaces/line breaks folded" (stacked title passes), "C1b: empty
  book word → no item", "C1b: hidden / noExport layer skipped". Browser `tests/browser/cover/t-checks.js`: "rename the
  book in the mock → C1b shows, Export blocked, 'Use the book's words' restores, one undo step".
- Fix: `checks.run` gets `opt.book = { title, subtitle, pen }` from `checkOpt()`; one C1b item per `src` layer
  (title, titlerest via the title, subtitle, pen, spine) when folded words differ. Fix action `words` rebuilds the
  text with the `applyMy` rules (`layouts.js` head3/rest3/`spineText`, `fitRest`) as one history step.
- D4 words (drafts; STOP 2a shows them in the drawer, owner approves before commit; no em dash):
  check line "The {title | subtitle | pen name | spine words} on the cover differs from your book. KDP checks that
  the cover matches your book details."; detail "On the cover: “…”. In your book: “…”." (cut to 80 chars);
  button "Use the book's words"; no toast (the drawer item goes away, Undo restores).

**Part 2b · K8 migration 0039** — DEPLOY UNIT (migration). `supabase/migrations/0039_cover_key_words.sql`.
- `cover_key(uuid)` rebuilt: md5 of `layers, bg, fmt, words {title, subtitle, pen}` (books + pen_names join),
  `stable`, `security invoker` (K10), `search_path = ''`, grants as 0030. Signature unchanged, takes no limit or budget.
  Every existing export reads "Out of date" once (accepted).
- SQL tests: `supabase/tests/sql/t0039.sql` "key changes on title / subtitle / pen name / pen switch", "key equal on
  an unrelated book field", "last export reads stale after a title change", "another user's book → null", "guard
  refuses an export with the old key"; `t0039_up.sql`: 0038 data → apply 0039 → keys all differ, row counts equal.
  Both FAIL before 0039 (function unchanged). SQL count rises by the new tests only.
- Readback plan (Claude chat, read-only SQL, before and after apply): counts of `cover_designs`, `cover_exports`;
  test-account books' `cover_key` and `cover_marks` stale flags; `pg_proc` (prosecdef false, proconfig, args).
  Expect after: counts equal, every key different, every book with an export stale, nothing else changed.
- D1 live window (0039 applied before the merge; main 5969dba live). The browser never computes the key: it reads
  `cover_json.key` (`export-dialog.js:315-317`), `cover_key` again before saving (`:352-354`), sends it as
  `settings_key`; the guard (`0030:549`) and `cover_marks` are server side; `editor.js:226` compares two server values.
  So the old front-end works on 0039: one-time "Out of date"; an export spanning the apply fails once with the
  existing `cover_stale` message, a retry passes. **Apply before the merge stays.** Proof: `t0039.sql` "5969dba
  path" (`cover_json` key → print+image rows → guard accepts → marks fresh → title change → stale) + a grep proof
  (no key computed in `js/`). No old-JS browser test: the client only passes the server's string through.

**Part 3 · K19 DOCX quotes and links** (`js/export-build.js`). Allowed: the Part 0 K19 DOCX list + `quotes-links.docx`.
Markdown, EPUB and fingerprints equal.
- Tests: "K19: `> ` lines → Quote paragraphs, inner list and nested quote as 08", "K19: SAFE_URL link → `w:hyperlink`
  with an External rel to the escaped URL; unsafe link stays text", "K19: `&` and `"` in the URL give valid rels XML";
  new `tests/docx-parity.test.js` "DOCX visible text = EPUB text" for `links`, `lists-quotes`, `quotes-links`.
- Fix: the DOCX body reads `kdpMdGrammar.QUOTE`, `LINK`, `SAFE_URL` (`js/shared/md-grammar.js`), quote content parsed
  again as blocks like `md2typst.js:100-110`; links via `docx.ExternalHyperlink`. New paragraph style `BlockQuote`
  (indent, like `book.typ` quote). `md-grammar.test.js` guard stays green.

**Part 4 · K7 measure (no code; live).** Read-only first: limits, test books (`4e2dde85`, `a5224e83`), blurb versions.
Sample (D2): 12 calls through the app's own 09 "Write with AI" button in the browser (N2 method: test account,
12 s between calls, browser guard with the AI cap = 12), 2 books x 2 lengths x {author line on, off} + 4 tone
spread. Never "Put on the back cover" (no `cover_blurbs` row). Drafts read from the dialog, not from REST. No
session token in any script, file or log (sign-in by the runner from `.env.test`). Cost cap $0.15 (N2 rate:
about $0.006 a call), stop at the cap or 2 errors. Count per blurb: author facts not in the bio, book features not
in Positioning (N2 `claims.py` method). Restore proof: `cover_blurbs` newest id + count, `cover_designs` hash equal.
Report `docs/reviews/package-gate-g3/k7-measure.md` (numbers only, no book text). STOP 4: owner decides fix or not.
**Part 4b (only if needed)** — DEPLOY UNIT (generate): prompt rule in `generate/lib/cover_blurb.ts` + tests in
`lib.cover_blurb.test.ts` and snapshot update (named lines).

**Part 5 · K11** (`js/format/engine.js` `load()`): on an error not `typst`/`download`, `restartWorker()` then rethrow
(as `:217`). Test: new `tests/browser/format/t-engine-crash.js` "worker dies before ready → Try again builds" and
"dies after ready → Try again does not hang". No hash change. D3: the "after ready" case stays only if it fails
on old and passes on new in 5 of 5 runs each; otherwise it is dropped and reported as not reproduced. No flaky test.

**Part 6 · K23** (`js/cover/layouts.js` `applyMy`): `C.model.normalize({ layers, bg, fmt })` on the entry first.
Test `tests/cover-layouts.test.js` "K23: applyMy clamps size 9999, color 'red;x', unknown src". Golden equal.

**Part 7 · K21** (`js/export-build.js` `toMarkdown`): `mdText` on book title, subtitle, pen name, chapter titles and
part titles (`:74`) and contents items; section titles stay Markdown. Allowed: the Part 0 K21 md list + `md-titles.md`.
Test: "K21: Markdown titles show as typed" (`*Fast* Meals #2` round-trip through a CommonMark escape check).

**Part 8 · K26** (`css/cover.css`): `.cv-sw::after` width/height = the 34 px pitch, as a `--cv-sw-hit` token
(28 + 6). Test `tests/browser/cover/t-palettes.js` "K26: a point 1 px inside a swatch's edge picks that swatch"
(elementFromPoint; FAILS old: the next swatch's ::after covers it). css-resolve: only that rule changes.
Q1: `CLAUDE.md` §7 gets an accepted exception line (09 swatches: 34 px click area = the pitch, so they never
overlap; above WCAG 2.2's 24 px; G3 K26). CLAUDE.md is a named path of this commit.

**Part 9 · K3** — DEPLOY UNIT (generate + stock). Pin `jsr:@supabase/supabase-js@<x.y.z>` in both `index.ts`;
x.y.z = the version Deno resolves today (`deno info`, read only), so the pin = what the tests ran. Test in each
`handler.test.ts`: "imports pin an exact supabase-js version" (reads the source). `deno check` both.
**Part 10 · K5** (`js/cover/stock.js`): after a `network` pick answer, `C.images.loadUploads(E, true)`. Test
`tests/browser/cover/t-stock-retry.js` "lost pick answer → Uploads reloaded, the new picture listed, no second pick".
**Part 11 · K32** (`js/cover/editor.js:831-838`): `const me = E;` after the await `if (!me.live()) return null;` in
both paths. Test `t-blurb.js` "leave 09 during a font load, stay away → no PAGEERR" (FAILS old).
**Part 12 · full S re-run.** All lanes, sweep in two lanes; the change list per hash line equals the Parts' lists.
**Part 13 · security review** → `docs/reviews/2026-12-0x-package-g3-security.md`: 0039 (invoker, RLS, no limit input,
grants), DOCX hyperlinks (SAFE_URL only, rels escaping, no `javascript:`/`data:`), K23 color → Typst, K3 pin, K18 saved
text unchanged, no key in code. Severity table; fixes only on owner word.

**Part 14 · apply, deploy, live check.** Owner says "apply" (0039, readback before/after) and "deploy" (generate
with Part 1 G2 comments + K3 (+4b), stock K3) to Claude chat. Then live, test account, normal mode, cap $0.05: one
blurb through 09 "Write with AI" (generate up), one Pixabay search + pick (stock up; delete the picked asset after), `a5224e83` (stays 8x10): rail
"Out of date" once, change subtitle → C1b, fix, restore subtitle; DOCX with a quote and a link (XML-valid). Restore
proof per changed part (book row, design hash, blurb count, assets count). Report `docs/reviews/package-gate-g3/live.md`.

**Part 15 · close.** Report `docs/reviews/package-gate-g3.md` (S table, per Part, allowed vs seen hash changes), plan
copy, `docs/reviews/package-gate-g3/`. Commit on owner word, push `claude/package-g3`. No merge.

## Owner answers (Dec 3, all as advised)
Q1 §7 exception for the 34 px swatch (Part 8). Q2 `mdText` on titles. Q3 C1b folds case and white space only.
Q4 K7 12 calls, $0.15 cap. Q5 K5 keeps the error text, only reloads Uploads. Q6 one apply + one deploy after Part 13.
Changes: D1 (Part 2b), D2 (Part 4), D3 (Part 5), D4 (Part 2a), D5 (below, Parts 4, 14, 15).

## D5 · reports
- The report (Part 15) and live notes (Part 14) say: after the merge, the owner's book `919ca117` shows "Out of date"
  once on the 09 rail, and a C1b error if its cover words differ from the book (owner checks in G4). Never touch it.
- Report, K7 measure and live files: numbers and ids only (no blurb, title or book text, no test account values);
  a script checks before each commit, as G2 Part 6 (`.env.test` values, 0 hits, never printed; no paths, emails, keys).
- The live report holds Claude chat's 0039 readback before and after, plus a restore proof per changed part.

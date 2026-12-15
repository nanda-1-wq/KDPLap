# v3 RELEASE · Part 1 find-out (10 Metadata, 11 Publish, A+ Content)

Date: 2026-12-15. Branch `claude/v3-release` at `fe464cf` (the design commit, local). App code read at that commit; it is the same
code as `4a6bde8` (git diff on js, css, app, supabase, tests, tools: empty).
Read only. No code change, no migration, no Supabase CLI, no AI call, book 919ca117 not opened.
Designs: `design/screens/97` to `99c`. Last migration: `0041`. The next free number is `0042`.
The decisions file `v3-10-metadata-decisions.md` is not in this repo, so it was not read here.

## F1 Shell

**How 10 and 11 show today**
- `js/book.js:61-65`: `TOTAL_STEPS = 11`, `LAST_STEP = 9`, `FORMAT_STEP = 8`. The `STEPS` table (`:71-81`) holds 1 to 9 only.
- `futureRow()` (`:217-221`) draws 10 and 11. They are not links: `div.is-future.rail-only`, role `img`, label "10 Metadata, coming in v3".
  10 is drawn open and 11 has a small lock.
- The RELEASE group (`:325-328`): the open panel shows only the tag "Coming in v3". The two rows show only in the rail.
- "Coming next" is the tip on Next for the last step (`setGate()`, `:370-405`). On a finished 09 the tip is "10 Metadata comes in v3".
- Only PLAN has a count ("x of 4 done", `:311`). The "1 of 2 done" on RELEASE in design 97b is new.

**How a step opens**
- One page: `app/book.html?id=&step=`. `readStep` turns any step above 9 into 1 (`:129`). `go()` also stops at `LAST_STEP` (`:531`, `:559`).
- A step is a module in `window.kdpBookSteps[n]` (init, render, isDone, missing, blockers, needsReview, leave, flush, retrySave, nextOff,
  nextTitle, nextNote, exportLabel, openExport, focusOn). 10 and 11 can be two more modules. The amber "Needs review" dot already works.
- `books.current_step` already allows 1 to 11 (`0001:106`). No migration is needed for that.

**Header**
- Back, Export, the note and Next are fixed in `app/book.html:28-42`.
- Export: `exportBtnEl.hidden = step < FORMAT_STEP` (`js/book.js:456`). With 10 and 11 open it would show there too.
  The owner's rule (08 and 09 only) is a one-line change.
- New for the shell: "Finish book" in place of Next on 11, and "Back to 11 Publish" for A+. A+ and its editor have no route today.

**Other places that name the steps**: `js/cover/editor.js:1504` (nextTitle), `js/book-title.js:297` ("You can change the title until
10 Metadata"), `app/dashboard.html:65` (already knows 10 and 11), `CLAUDE.md` §8 ("Steps 10 and 11 show Coming in v3").

## F2 Data for 10

| Design field | Today | Where |
|---|---|---|
| Title, subtitle | `books.title`, `books.subtitle` | `0001:96`, limits `0007:76` |
| Series, number | `books.series_name`, `series_number`, edited in 01 Brief | `js/book-brief.js:555` |
| Pen name | `pen_names.name`, **one field**, 1 to 100 characters. Also `bio_text`, `bio_facts`, `voice` | `0001:29` |
| Trim | `book_briefs.trim_size` | `0001:129` |
| Paper | `book_formats.paper`: white or cream | `0027:123` |
| Ink | **Not stored.** The rules assume black ink | `js/format-rules.js:80` |
| Bleed | **Not stored.** The inside is always no bleed. The cover has a fixed 0.125 in | `js/format-rules.js:68, :206`; `js/cover/geo.js:27` |
| Page count | `book_exports.page_count` of the last Print PDF | `0027:375` |
| ISBN | `book_formats.isbn`: null or a valid ISBN-13. No "free KDP ISBN or my own" choice | `js/book-format.js:898-906` |
| Cover colors, fonts | Inside `cover_designs.layers` (jsonb) and `bg`. No columns. A reader must collect them from the layers | `0030:116` |
| Language, edition, contributors, description, keywords, categories, audience, rights, AI answers | **Nothing** | |

- **There is no metadata table.** 10 needs one, with a row per book.
- **"Needs review" on 04 is not set by a title change.** `title_needs_review` is set only when Positioning is unlocked (`0010:332`, latest
  `0019:161`). A title or subtitle change today makes the cover, the Print PDF and the EPUB out of date (F5), and nothing else.
- **There is no title lock.** `kdp.useTitle` (`js/supabase.js:653`) can change the title at any time. The dialog "Lock the title and finish
  Metadata?" (97b) is a new rule, and the database must hold it, not only the screen.

## F3 The KDP AI question

What is recorded:
- Every version keeps its source: manual, generate, edit_format, improve, expand, shorten, humanize, custom, restore (`0001:290`).
  Versions cannot be changed or deleted by the user (`0018:124`).
- `export_json` already gives one word per section (`0035:1612`): `draft` (an AI draft exists in its history), `edits` (only AI improvements), `none`.
- Book parts and the back blurb have their own source fields (`0035:82`, `0036:28`, `0029:302`).
- `ai_usage` counts calls. It does not say what was kept.

So:
- **We can count "AI wrote a draft in N of M sections" today, with no migration.**
- **We cannot prove "kept".** A section can have an AI draft in its history and be written again by hand. `js/word-diff.js` could compare the
  draft with the final text and give an estimate.
- **We cannot prove "each edited by you".** A draft marked Final with no change is possible, and then the sentence is false.
- **"Images made with NicheInk's image maker" is wrong.** That feature was cancelled on Dec 8 (E22). Cover pictures come from upload, PDF,
  Pixabay or Unsplash (`0030:298`), and the inside has no pictures.
- NicheInk cannot know about AI used outside it (an uploaded picture, pasted text). The author must answer for that.

## F4 A new AI stage

`cover_blurb` is the model. The places to change, in order:
1. `supabase/functions/generate/lib/limits.ts`: `STAGES` (`:6`), `MODEL_FOR_STAGE` (`:15`), `BODY_BYTES` (`:39`), `TIMEOUT_MS` (`:43`),
   `MAX_TOKENS` (`:44`), the input type and `parseInput` (`:415`; exact keys only, see `cover_blurb` at `:512`).
2. A new `lib/<stage>.ts` (prompt, schema, reading the reply) and its exports in `lib.ts`.
3. `lib/stages.ts`: a `StageDef` with read, check, prompt, interpret, reply (`coverBlurb` at `:680`) and its row in `STAGE_TABLE` (`:733`).
4. `index.ts`: the reader of the caller's own rows, under RLS (`getCoverBlurbContext`, `:550`).
5. `js/usage-rules.js:54-69`: the names in Settings. Tests: `stages`, `snapshot`, `limits-parity`, one lib and one handler file.
- `ai_usage.stage` is free text (`0001:314`): **no migration for a new stage.** Monthly and per-minute limits come for free.
- The designs need 5 actions: draft description, shorten it, suggest keywords, search ideas for categories, and alt texts for A+.
  That is 4 or 5 new stages and one deploy (Claude chat).
- **Rule conflict:** CLAUDE.md §5 says every generation reads the approved Brief and the locked Positioning, and numbers without a source get
  "Verify: no source". 97 says "Draft from Positioning" and shows no Verify flag.

Cost words today are not the same everywhere: "One AI call each time, counted in your usage." (`js/cover/blurb.js:117`), "One AI call ·
about 1 cent" (`js/write-part-draft.js:186`), "Uses about $0.01 to $0.04 of AI. It counts only if it works." (`js/book-research.js:850`),
"Uses one AI call." (`js/book-positioning.js:430`). The new designs use "1 AI call, about $0.01, counted in Settings."

## F5 Files for 11

| File | Built by | Saved |
|---|---|---|
| Print PDF | `js/format-export.js:211` `exportPdf()`, Typst in the browser | A row in `book_exports` |
| EPUB | `js/format-export.js:294` `exportEpub()`, `js/format/epub.js` | A row in `book_exports` |
| Print cover PDF, full image, Kindle JPG | `js/cover/export-dialog.js` `run()`, `js/cover/export.js:61, :208, :251` | Rows in `cover_exports`, with a small picture |

- **The files are never stored.** They are made in the browser and downloaded. The database keeps only the record (key, pages, size, date).
- So the 11 zip must **build all four again** in one run. The code for it exists, but it sits inside the two dialogs (it draws, asks and
  records). It must be taken out into shared builders that 08, 09 and 11 all use.
- The cover run needs the pictures at full size and the Print PDF to be current. The order is fixed: Print PDF, then cover, then Kindle JPG.
- **The zip writer exists:** `js/shared/zip.js` (`kdpZip.make`, our own, no library). Both 08 and 09 use it.
- **Out of date per file is known today**, from a key made by the database:

| File | Key | Read by |
|---|---|---|
| Print PDF | `format_key` (`0035:1278`): style, parts, title, subtitle, pen name, trim, ISBN, every section version | `pdf_marks`, `format_json.changed` |
| EPUB | `epub_key` (`0035:1330`): the same without trim and ISBN | `epub_marks`, `epub_changed` |
| Cover PDF, Kindle JPG | `cover_key` (`0039:30`): layers, background, size, title, subtitle, pen name | `cover_marks` (`print_changed`, `kindle_changed`) |

- The insert guards refuse an old key, so a wrong "current" record cannot be saved.
- **A new ISBN makes the Print PDF out of date**, so the ISBN choice in 10 can send the author back to 08.
- Missing for 11: the metadata sheet (TXT), and a check that compares title, subtitle and author between 10, the cover and the files.
  `cover_exports.snapshot` and cover check C1b (`js/cover/checks.js:112-127`) already have most of it. The word difference can use `js/word-diff.js`.
- The note about a web link in print text exists as a 07 finding (`js/qc-rules.js:693`), so 11 can read it.

## F6 Storage for A+ uploads

- **Yes, Storage is used today.** One private bucket, `covers`: 10 MB a file, JPEG and PNG only (`0029:625`).
- Policies: a user can read, add and delete only in their own folder. A new file must be `<user>/assets/<uuid>.jpg|png` (`0030:700`).
  There is no update policy.
- Each file has a row in `cover_assets` (`0030:283`): size, source, the rights tick (`rights_at`), credit, at most 12,000 px.
  Only the small pictures are data URLs (20,000 characters at most).
- Upload, checks and reading back are ready: `js/cover/image-prep.js:238`, `js/supabase.js:1789-1831`.
- **A+ can use the same bucket and table**, so there is no new bucket. But two places must learn about A+ first:
  `coverAssetUse` (`js/supabase.js:1916`) looks only in cover designs and My layouts, so 09 could delete a picture that A+ uses.
- **I5 is still open** (`docs/reviews/2026-12-08-e21-security.md:76`): no limit on the number or total size of a user's pictures. It is on the v3 list.
  A+ adds more uploads, so the cap (count and bytes, in the database) should come in this release.

## F7 The 09 editor for A+

**How bound it is:** the size is the main problem. Every cover number comes from `geo(fmt)` (`js/cover/geo.js:54`), `fmt` is
`{trim, pages, paper}`, and unknown trims become 6x9 (`:42`). The board is 70 px per inch. `cover_designs` has one row per book and its
check accepts only a cover size (`0030:129`). So an A+ picture cannot be saved there, and it needs its own table.

| Part | For A+ |
|---|---|
| `history.js` (Undo), `zip.js`, `picker.js`, `palettes.js`, `fonts.js`, `font-catalog.js` (300 families), `icon-set.js`, `shapes.js`, `textlayout.js` | **As is** |
| Layer types and list work in `model.js` (text, image, shape, icon; arrange, align, nudge, duplicate) | As is. New items are placed on the front cover (`:87`, `:102`), so they need an A+ center |
| `render.js` layer drawing (text, effects, shapes, pictures, masks) | As is |
| `render.js` `paint()` (`:479`) | Change: it fills the cover wrap. It needs a plain width and height |
| `image-prep.js`, uploads | As is. The upload text is about print |
| `layers-panel.js`, `shapes-ui.js`, `effects.js`, `text.js` | Small changes: pt to px, the 28 px minimum, Sentence or Title case |
| `view.js` (selection, snap, zoom) | Change: template, folds, safe areas and snap lines are the cover's |
| `export.js` `png()` (`:169`) | As is (any size, no alpha). `image()` (`:208`) is bound to the wrap at 300 DPI |
| `save.js` | Change: table and fields are fixed |
| `editor.js` (1,530 lines) | **Not reusable whole.** It mixes loading, the cover rules, panels and keys |
| `checks.js` C1 to C17 | C2, C12 and the sample checks give ideas. The rest is print only. A+ needs its own rules |
| `layouts.js`, `remap.js`, `typst.js`, `kindle.js`, `split-panel.js`, `import-*.js`, `bookdata.js` | Not for A+ |

- **Best way (my view):** a small A+ editor of its own that uses the shared parts, not a second mode inside `editor.js`. 09 stays safe.
- Sizes: small enough for one canvas, no Typst. A 1940 x 600 photo as PNG can pass 2 MB. The fallback is JPG (the canvas can write it).
- **3D book:** yes for a simple one. `geo.homography` (`:107`) and the triangle mesh in `render.js` (`warpText`, `tri`, `:192-238`) already
  bend text onto 4 corners. The same mesh can place the front and the spine as two faces, plus a shadow. Today it works for text only, so the
  picture path is new code. Page spreads can come from the real Print PDF preview. Tablet and phone frames are simple shapes, drawn by us.
- The photo-like look in design 99 (soft light, paper edges, a table) is not possible this way. The result will look cleaner and flatter.

## F8 Book data for A+ pictures

| Data | Shape | Limit |
|---|---|---|
| Promise | `positioning.reader_promise`, `one_sentence`, `approach` (text); locked when `locked_at` is set | 600, 400, 1,200 (`0010:64-74`) |
| Benefits | `positioning.selling_points`, `lacks` (jsonb lists), `focus_tags` (`0001:197`) | |
| Chapters | `chapters.title`, `kind` (intro, chapter, conclusion), `objective` (the only "summary") | objective 300 (`0016:60`) |
| Sections | `sections.title` | |
| Author | `pen_names.bio_text`, or the Final "About the author" part | |

- `objective` is a note to the writer ("The reader will…"), not a sales line, and can be empty.
- **The design says the pictures are made "without AI".** Short lines such as a 3-step method, "from this to that", or 4 benefits with icons
  do not exist in the data. A sentence of 300 or 600 characters does not fit at 28 px. So: the author types the short words, or one AI call writes them.

## F9 ASIN and published

- **No ASIN and no "published" field** (search in js, app, migrations and functions: no hit).
- `books.status` is `in_progress` or `completed` (`0001:107`). Books shows it as Completed.
- "Finish book" must go through `complete_book()` (`0026:74`). It refuses when the outline is not approved, a section is not Final or has no
  text, or something needs review. A later change opens the book again. Design 98b has no screen for a refusal.
- 06 already has "Mark book as completed" (`js/book-write.js:820`). There would be two buttons for one thing.
- "The next books link to it on Also by": Also by prints titles only, "No links" (`js/write-also-by.js`), and the author ticks the books.
- The comparison chart in A+ needs 2 or more books with an ASIN, so it stays off for a while.

## F10 Tests

| Check | Count | How I know |
|---|---|---|
| Deno `tests/` (57 files) | **2,487 pass, 0 fail** | Run now |
| Deno generate (37 files) | **524 pass, 0 fail** | Run now |
| Deno stock | **152 pass, 0 fail** | Run now |
| SQL (47 files in `supabase/tests/sql`) | 3,772 | **Not run now.** From `docs/reviews/produce-gate-2-g5.md:64` |
| Browser sweep (145 files `t*.js`, plus 49 `t-shots*` left out) | 6,369 | Files counted now. PASS lines **not run now**, from the same report `:65` |

The SQL run and the sweep were stopped by the auto mode check (they needed a copy of the repo, a local Postgres and test browsers).
The app code has not changed since those two numbers were measured (git diff on the code folders: empty).

**Suites that cover this work**
- Shell and rail: `cover/t-shell.js`, `format/t-shell.js`, `qc/t-marks.js`, `cover/t-strip.js`, `format/t-strip.js`.
- These checks say "Coming in v3" and **must change** when 10 opens: `cover/t-shell.js:47, :54, :56`, `format/t-shell.js:42`, `qc/t-marks.js:24`.
- 08 export: `format/t-export.js`, `format/t-kindle.js`, `format/t-engine-crash.js`, `format/t-engine-real.mjs`. Word: `export/t-export.js`.
- 09 export: `cover/t-export.js`, `cover/t-export-real.js` (by hand, not in a sweep).
- Books cards: `books/t-badge.js`. Parity of limits: `tests/limits-parity.test.js`.

## F11 Risks and questions for the owner

**Decide before the plan**
1. **Title lock.** Who holds it? Proposal: the database refuses a title, subtitle or pen name change while Metadata is locked. "Unlock" in 10
   opens it and marks 10 as "Needs review".
2. **Author first and last name.** The pen name is one field. Proposal: 10 stores first and last name for KDP, filled in once from the pen
   name, and checks that together they are equal to it.
3. **The AI answers.** Proposal: "AI wrote a first draft in N of M sections", and the author picks the KDP answer. Remove "each edited by
   you" and the line about the image maker. Both can be false, and KDP asks for the truth.
4. **Finish book.** It must follow the `complete_book` rules. What does 11 show when it is refused? And does the button in 06 stay?
5. **Description from Positioning only,** or Brief and Positioning as CLAUDE.md §5 says? Positioning only needs a new accepted exception.
   In both cases I propose the "Verify: no source" flag.
6. **A+ words.** The short lines for method, benefits and before/after: typed by you, or one AI call? "No AI" in the design cannot stay as it is.

**Check or correct**
7. **A+ sizes.** The task says 300 x 300 and design 99c says 600 x 600 for the single and the three pictures. Please check in your KDP A+
   manager which sizes it asks for. The editor can make any size.
8. **ISBN in two places.** 08 holds the number. Proposal: 10 holds the choice (free or own) and shows the number from 08.
9. **Series in two places.** 01 Brief holds it. Proposal: 10 edits the same field, never a copy.
10. **Ink and bleed.** Not stored, always black ink and no bleed. Proposal: 10 shows them as fixed text.
11. **Design 98 and 98b differ.** The Finish dialog says "2 of your 4 KDP steps are not ticked", but screen 98 has no such list.
12. **The name of the AI tool** is written in 3 ways in the designs. Proposal: "Claude (Anthropic), inside NicheInk" everywhere.
13. **"Next books link to it on Also by."** Today there are no links. Proposal: titles only, and the ASIN marks the book as published.

**Risks**
14. The zip builds 4 files in one run: time, memory, offline, Safari. It needs steps, Stop and one retry for each file.
15. The description goes out as HTML. Only a short list of tags may pass, and pasted text must be cleaned (XSS).
16. Cover pictures used in A+: 09 must not delete them. The per-user picture cap (I5) should come now.
17. A+ is the biggest part (a new editor, a new table, new drawing code). Proposal: **three stages: 10, then 11, then A+**, each tested and merged
    alone. 11 can open with the A+ card hidden.
18. Database: at least 0042 (metadata and lock), 0043 (ASIN, published, finish), 0044 (A+ and the picture cap). Each needs a security check
    before it is applied.

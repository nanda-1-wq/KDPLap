# Tests

All commands run from the repo root. None of them touch the live project.

## Edge Function `generate` (Deno)

```sh
deno check supabase/functions/generate/index.ts
deno test --allow-read=supabase/functions/generate,supabase/migrations supabase/functions/generate/
```

- `lib.test.ts`: prompts, parsing, limits. `lib.outline.test.ts`: the
  outline_ideas number rule, word target, contents budget and reply cleaning.
  `lib.outline_check.test.ts`: which AI outline findings are kept (real
  chapters, a quote really in the reader promise), the prompt, and the outline
  fingerprint (inputs_key).
- `handler.test.ts`: the shared request flow. `handler.<stage>.test.ts`: one file per stage.
- `lib.section_write.test.ts` and `handler.section_write.test.ts` (E10.2,
  Generate section): the input, words per call and max_tokens, the prompt,
  the clean-up and source markers, the SSE reader, and the whole streamed run
  with a fake Anthropic stream (`streamReply` in `test_fakes.ts`, small timers
  `FAST`): each end (complete, Stop, closed tab, deadline, idle, AI error,
  HTTP 529, refusal, max_tokens, too long, shutdown), what it saves and
  counts, the save retry, the refusals before any AI call, rule A (a stale
  run recovered) and rule C (heartbeats and Stop are not AI calls).
- `lib.section_improve.test.ts` and `handler.section_improve.test.ts` (E10.3,
  Improve menu, not streamed): the input per action (instruction only for
  Custom), the word limits (Expand 1,000), max_tokens per action, the prompt
  (Brief block, voice, data tags, injections, the six task blocks), reading
  the reply, the source markers on the output, the notes (markers lost, new
  names, structure), the saved suggestion and its counted row, the refusals
  before any AI call (with the reserve), and Cancel (the server finishes).
- `lib.promise_check.test.ts` and `handler.promise_check.test.ts` (E14.5, the promise check of
  one chapter: input, the checks before the call in order, prompt, reply, save, usage).
- `lib.cover_blurb.test.ts` and `handler.cover_blurb.test.ts` (E15 Part 5, the back cover
  headline and blurb of 09, not streamed): the input (stage and bookId only, 2 KB), the checks
  before the call in order (positioning locked, a 04 title), the prompt (data tags, escaping,
  nothing from the Brief or Research), the number rule (the locked Positioning, the 04 title and
  subtitle are sources, owner Nov 12; the pen name is not), reading the reply (plain text,
  paragraphs, the headline at 12 words and 80 characters, a blurb 0029 cannot save is not
  counted), the refusals before any AI call (with the reserve), and leaving mid-call (counted).
  The server saves nothing.
- `lib.section_check.test.ts` and `handler.section_check.test.ts` (E10.4, the
  AI check in the Checks tab, not streamed): the input (no text from the
  browser), the checks before the call (50 to 6,000 words, the saved version,
  unsaved typing, a fresh run), the fingerprint (inputs_key), the prompt (data
  tags, escaping, injections, intro and conclusion, voice), which findings are
  kept (a quote really in the text; an empty quote only for at most 2
  objective gaps), the areas, the saved check and its counted row, the
  refusals before any AI call (with the reserve).
- `lib.numbers.test.ts` (E12 step 2): the one number rule. A table of
  phrases runs through every stage's own path (the Write and Improve
  markers, Brief help, Positioning, Title, Outline, the outline check and the
  AI section check), and every path gives the same answer.
- `stages.test.ts`: the stage table.
- `snapshot.test.ts`: the exact provider request for every stage, and every
  reply and error shape. A refactor must leave
  `__snapshots__/snapshot.test.ts.snap` unchanged. Re-record only for an
  intended change, and review the diff:
  `deno test --allow-read --allow-write supabase/functions/generate/snapshot.test.ts -- --update`
- Shared fakes: `test_fakes.ts`.


## Edge Function `stock` (Deno, E16 Part 7)

```sh
deno check supabase/functions/stock/index.ts
deno test --allow-read=supabase/functions supabase/functions/stock/
```

- `lib.test.ts`: the input checks (2 KB, words, page, filters, ids, no links),
  the provider links (the Pixabay key in its query, Unsplash's in a header,
  `content_filter=high`), the hosts, names and credits, which Pixabay file a pick
  stores (10 MB and 12,000 px), the normalized results, the cached-answer check,
  the picture header reader, the error map, and the CORS list equal to generate's.
- `handler.test.ts`: the whole flow with fakes (`test_fakes.ts`; fake keys only):
  sign-in, `not_configured` per source, the per-user limits and the Unsplash
  budget, the cache (hit, miss, poisoned row, errors), provider errors, both picks
  (lookup by id, the 10 MB cap while streaming, magic bytes, redirects, storage
  and row, the Unsplash download ping), and no key in any log line or reply.
- No live calls: Pixabay, Unsplash and Supabase are never reached.
- E16.3 (stock v3): `usableWait` in `lib.test.ts`: a wait header under `HEADER_MIN_S` (2 s), such as the
  live `Retry-After: 0`, counts as no header, so the pick takes the 1.5 to 2.5 s, then 4 to 6 s backoff and
  answers `retry_after_s: 20`. The log line still prints the raw header. Live check: STOP 4 (busy line "20 s").
## Browser helpers (Deno)

```sh
deno test tests/title-checks.test.js
deno test tests/outline-checks.test.js
deno test --allow-read tests/limits-parity.test.js
deno test --allow-read tests/outline-key.test.js
deno test tests/markdown-lite.test.js
deno test tests/word-diff.test.js
deno test --allow-read tests/word-count.test.js
deno test --allow-read tests/book-words.test.js
deno test tests/sse-read.test.js
deno test --allow-read tests/sentences.test.js
deno test --allow-read tests/text-checks.test.js
deno test --allow-read tests/section-check-key.test.js
deno test --allow-read tests/selection-in-text.test.js
deno test --allow-read tests/finding-rules.test.js
deno test --allow-read tests/export-rules.test.js
deno test --allow-read tests/export-build.test.js
deno test --allow-read tests/usage-rules.test.js
deno test --allow-read tests/user-name.test.js
deno test --allow-read tests/brand-name.test.js
deno test --allow-read tests/qc-rules.test.js
deno test --allow-read tests/qc-glyphs.test.js
deno test --allow-read tests/qc-promise-key.test.js
deno test --allow-read tests/format-typst.test.js
deno test --allow-read tests/font-cmap.test.js
deno test --allow-read tests/pdf-check.test.js
deno test --allow-read tests/format-rules.test.js
deno test --allow-read tests/md-grammar.test.js
deno test --allow-read tests/aplus-rules.test.js
deno test --allow-read tests/aplus-parity.test.js
deno test --allow-read tests/aplus-model.test.js
deno test --allow-read tests/aplus-templates.test.js
deno test --allow-read tests/aplus-own.test.js
deno test --allow-read tests/aplus-draft.test.js
deno test --allow-read tests/aplus-download.test.js
deno test --allow-read tests/figures.test.js        # v4: the figure format, its limits, the line rule against 0045_figures.sql, numbering
deno test --allow-read tests/figures-layout.test.js # v4: where everything in a figure goes (11 types, 4 styles, 6 trims, narrow), the heights and the named exceptions, KDP's line, text and gray rules, the icons
node tools/figure-widths.mjs --check                # v4: tests/fixtures/font-widths.json equals a fresh build from the pinned TTFs. Without --check it makes the file again: do that when a font in js/format/files.js changes
deno test --allow-read tests/figures-server.test.js # v4 Part 4: generate's lib/figures.ts, word count and sentence count against the browser's; the icon names of figure_suggest against 09's set
deno test --allow-read tests/figure-numbers.test.js # v4 Part 4: numbers in a figure that have no source (js/shared/figure-numbers.js = generate's lib/figure_numbers.ts), the number words
deno test --allow-read tests/figure-panel.test.js   # v4 Part 5a: the panel's rules: why Suggest is off (= the server's limits and counts), the words of every answer and error, the 11 empty figures
deno test --allow-read tests/figure-card.test.js    # v4 Part 5b: the card's rules: every pair of the 8 diagram types both ways, limits, numbers of a bar, insertOff, what counts as work, the Research text = the server's
deno test --allow-read tests/figure-compare.test.js # v4 Part 6b2: what Compare says about the figures of two texts (js/figures/compare.js)
deno test --allow-read tests/qc-figures.test.js     # v4 Part 7: the figure rows of 07 (js/figures/qc-figures.js): every rule for 11 types, borders, broken tokens, names, keys and marks, the same numbers as the Edit card
deno test --allow-read tests/figures-text.test.js   # v4: a figure line in markdown-lite, word-budget, sentences, text-checks and qc-rules
deno test --allow-read tests/figures-typst.test.js  # v4: a figure as Typst source (11 types, 4 styles, 6 trims), hostile labels stay strings
deno test --allow-read tests/figures-print.test.js  # v4 Part 8a: figures in the book (js/figures/print.js): numbers, order, spaces, captions, stray codes, the border of "taller than a page" for each trim and style
deno test --allow-read tests/figures-files.test.js  # v4 Part 8b: figures in the EPUB, the Word file and the Markdown: numbers, the table, alt text (in Markdown not twice when it is the caption), hostile words, stray codes (also 20,000 inside each other, with the time); the picture ids of the Word file, and an error when the Word library builds a picture in another way; epub-check with gray and RGB pictures, a bad, a missing and an extra picture and an empty alt; the Kindle Ready box
deno test --allow-read tests/figures-pictures.test.js # v4 Part 8b: js/figures/pictures.js with stand-ins: what is drawn and kept, the limit, a stopped run, the errors and their words
deno test --allow-read tests/shared-png.test.js     # v4: the PNG writer (js/shared/png.js), one gray channel only when asked and only when every pixel is gray, and its place before js/cover/export.js on every page
deno test --allow-read tests/pdf-marks.test.js      # v4: the reader the figure PDF tests use (tests/lib/pdf-marks.js): line widths, type sizes, grays, tags
```

- Rename to NicheInk (design 40): `brand-name.test.js` scans every served
  page, script and style (comments left out): no "KDP Lab" where a user sees
  it, every title names NicheInk, the Amazon disclaimer, the wordmark spans
  and their no-wrap rule, the 40c sizes (22 px, 21 px on the landing at 900 px
  and below) and the wrapping logo row with a mark that never shrinks, "PUZZLE TOOLS", the landing text, relative links only
  (no `/KDPLap/`, `github.io`, `<base>` or root-absolute paths, so a rollback
  to github.io keeps working), `robots.txt`, and `CNAME` once GitHub writes it.
  `export-build.test.js` also checks the .docx Author: the pen name, else NicheInk.

- E11 (designs 24b and 25b): `export-rules.test.js` is the Export dialog's
  include rule (the cases in `tests/fixtures/export-include.json`, shared with
  the SQL test `t_export_include`), counts, notes, run freshness, the AI note,
  Verify marks (the old v15 places too), the sections that end mid-sentence
  (E12 M9, a note only), the same sentence in more than one section (E12 fix
  batch 2, a note only), the copyright text and the file name. `strip` takes
  out source labels too.
  `export-build.test.js` checks the exact Markdown and opens a real .docx
  (docx 9.5.1 from `tests/browser/.cache/`, its SRI checked; unzipped by
  `tests/lib/unzip.js`): page sizes, page numbers only in the body and from 1,
  chapter page breaks, bookmarks and links, no marks, lists and styles. Run any
  browser suite once first, so the cache holds docx. `usage-rules.test.js` is
  the Settings usage card (and, E12 fix batch 2, the Generate chapter cost
  line: `chapterEstimate`, `tokensText`); `user-name.test.js` the sidebar name rule.

- `finding-rules.test.js` (G5, design 22d): severity from the type, Keep as is
  matching (type + exact quote; a gap by message on its own check, timestamps
  compared to the microsecond), what the Checks tab shows, the Fix major N
  rule and the tab count. E12 fix batch 2 (design 22e): a check's own Fixes
  (`isCheckFix`), words changed, the owner's rule for a check that still holds
  (`stillValid`, every case of the 22e table), the fixed findings of a still
  valid check, the "Ready to mark Final" block (`ready`), and the AI edit list
  against Export's and 0021.

- `outline-checks.test.js`: the step 05 code checks and the shared words and
  pages helper (`js/word-budget.js`, about 250 words a page).
- `limits-parity.test.js`: the same limits in the browser files,
  `generate/lib/limits.ts` and the migrations (title 200, Brief lengths,
  positioning sizes, competitor caps, insight and title-option caps, Brief
  chapters 3 to 30 and custom word target 2,000 to 150,000, book types and
  the 40-character Other label, competitor import page text, outline limits
  (0016), the Brief length ranges, one page estimate helper, and Generate
  section: 2,000 words a call, max_tokens, the 100 s deadline, the 20 s and
  160 s stale run and 100,000 characters in 0020; the Improve menu: actions,
  text sizes, the stale run and the 1-hour life in 0021, the word limits and
  max_tokens; the AI section check: types, findings, message and quote sizes,
  empty quotes and words in 0022). It fails
  when a value disagrees or can no longer be found.
- `qc-rules.test.js`: 07 Quality Control's free checks (`js/qc-rules.js`, `js/qc-lists.js`,
  plan section 5, E14.2): a hit and a near miss for each of the 25 rules, keys, spots, the
  caps and `more`, US/UK majority and tie, noun/verb pairs, © ® ™ not emoji, "Chapter N",
  the disclaimer cases, sources named, the verdict with dismissals and drifts, and a
  120,000-word book under 1 s. Every output is checked by `tests/lib/qc-shape.js`, a copy of
  `qc_results_ok` (0028) whose numbers and rule ids `limits-parity.test.js` reads from the
  migration. Books come from `tests/fixtures/qc-books.js`: generated or made up, never real
  book text.
- `qc-glyphs.test.js`: the table of characters per 08 style (`js/qc-glyphs.js`, made by
  `tools/qc-glyphs.mjs` from the pinned fonts, sha384 checked). To compare it with the real
  fonts: `deno run --allow-read --allow-write --allow-net tools/qc-glyphs.mjs --check`.
- `qc-promise-key.test.js`: `promiseKey` (`js/qc-promise-key.js`) against the fixed values in
  `tests/fixtures/qc-promise-key.json`, and the server twin (`lib/promise_check.ts`, E14.5) on the
  same file. Also: both list the same versions (the 0019 blank rule).
- `markdown-lite.test.js`: the step 06 text format (`js/markdown-lite.js`): the
  Markdown subset to HTML (everything escaped) and back from the editor's DOM
  (only an allowlist is read; pasted markup and scripts are dropped), the
  "[Verify: no source]" pill both ways (E10.2), and `fromDomMap` (E10.3): the
  same Markdown as `fromDom`, DOM positions to Markdown offsets and back, the
  pill's edges, and Improve outputs that read back the same.
- `sentences.test.js`: the Improve menu's sentence rule (`js/sentences.js`) cuts
  lines exactly like the server's `sentencesOf` (the E10.2 marker rows, read
  from `lib.section_write.test.ts` as data, and more); snapping a selection to
  whole sentences (markers, list and heading lines, blank edges); the context
  on each side (about 300 words, 2,500 characters).
- `text-checks.test.js`: the Checks tab's code checks (`js/text-checks.js`,
  E10.4): the number rule gives the same text as the server's
  `markUnsourced` (the E10.2 marker rows, read as data, and more), the
  known text is the server's `writeKnown`, the numbers row holds exactly the
  sentences that rule marks; text that ends mid-sentence (E12 M9: the row,
  Show on the cut piece, and the same answer as the server's
  `endsMidSentence` and `completeEnd`); mentions of another part of the book
  (E12 Part 3: "next section", "next chapter", "following section", "following
  chapter", "later in this book", "later in the book", "later in this chapter",
  and "section" or "chapter" with a number; back references are allowed); open marks, repeated phrases (3 to 6 words, 3+
  times, the longest, never common words only; E12 fix batch 2: info and never
  counted, never the words of the section title or its own subheadings, headings
  are not uses), "Source not named" (a label such as `[S3]`, Show on the label,
  and "another source" with no name; the label pattern and strip against the
  server's `SOURCE_LABEL` and `stripSourceLabels`; a label at the end is not a
  cut sentence; E12 fix batch 3: "according to one source"), "Check that the
  source is named" (info: "research shows", "experts say"; not after "this",
  "that", "these", "those", "the same", a name's "'s" or a possessive; never a
  sentence with an open mark), "Points back to another part" (info: "earlier
  in this chapter"; a preview stays in the mention row), "Also in another section" (sentences of 8+ words another
  section has, with where; `sentenceKeys`, `bookRepeats`), the same opener (paragraphs
  only; a heading or a list resets), words vs the target (under 80%, over
  120%, never counted), and the speed on a 16,000-word section: at most 1.35
  times a fixed piece of work on the same text, both in processor time, so a
  busy Mac does not count and a check that is twice as slow fails.
- `section-check-key.test.js`: the section check fingerprint in the browser
  (`js/section-check-key.js`) and in the function (`lib/section_check.ts`)
  give the same key, and a pinned value; the word target and the other
  sections of the chapter are parts of it (G3 P10).
- `selection-in-text.test.js` (G3 P9): the browser's own selection and context
  (`js/sentences.js` snap and context) on Markdown with bold, italic, list
  items, headings and a marker, and the whole section, all pass the
  function's check that an Improve passage is part of the section
  (`selectionInText`, `lib/section_improve.ts`).
- `word-diff.test.js`: Compare versions (`js/word-diff.js`), design 23, and a
  10,000-word section.
- `word-count.test.js`: `kdpWords.count` gives the same counts as
  `md_word_count` (0018, and 0020: the source flag is not words); it checks
  that `t0018.sql` and `t0020.sql` have the same cases.
- `book-words.test.js`: the Books card word bar (`kdpWords.bookProgress`, E12 fix batch 3,
  design 01b): section targets, the Brief's custom target or range (bar against the low end),
  no target, over the target, completed, and today's "Target …" texts with no saved words.
- `sse-read.test.js`: the browser's stream reader (`js/sse-read.js`), the same
  rules as the server's: split chunks, comments, several data lines, a body
  split inside a character, a broken stream.
- `outline-key.test.js`: the outline fingerprint in the browser
  (`js/outline-key.js`) and in the function (`lib/outline_check.ts`) give the
  same key (real-length outline, quotes, emoji), a pinned value, and the AI
  check caps against 0017.
- E13.1 (08 Format, print engine): `format-typst.test.js` is the book →
  Typst converter (`js/format/md2typst.js`): every case of the E13.0 proof
  (`tests/fixtures/typst-cases.js`, exact output), 300 seeded fuzz strings
  that must never leave markup unescaped, and `main.typ` from the export
  model and the 08 settings (Final sections only, against the shared include
  fixture; chapter labels; drop cap and the indent after it; parts; ISBN;
  About the author; Also by; header title; recto start; hostile titles).
  `font-cmap.test.js`: the TrueType cmap reader (format 4 and 12 fonts built
  byte by byte) and the missing-character list with where each one is.
  `pdf-check.test.js`: the PDF reader and the checks before a Print PDF
  download, on small PDFs written by hand. `format-rules.test.js`: the 08
  rules (`js/format-rules.js`); styles, labels, papers, every default, the
  header and Also by limits and the ISBN rule are read from 0027 and must match.
  `md-grammar.test.js` (PACKAGE G2 K16): the Markdown grammar the Print PDF and the
  EPUB share (`js/shared/md-grammar.js`, `kdpMdGrammar`) is frozen, and no file in
  `js/` calls `.test(` or `.exec(` on one of its `/g` patterns (they keep `lastIndex`).

## 09 Cover model (E16 Part 1, Deno)

```sh
deno test --allow-read tests/cover-*.test.js
deno run --allow-read tools/cover-golden.mjs --check       # the fixture still equals the design
deno run --allow-read --allow-write tools/cover-golden.mjs # re-freeze, only if design 58 changes (review the diff)
```

- The pure 09 code in `js/cover/` (geo, textlayout, shapes, names, model,
  remap, history, palettes, kindle, checks, layouts), loaded in browser order
  by `tests/lib/cover-load.js` (with `js/format-rules.js` for the spine).
- The oracle is the design itself: `tools/cover-golden.mjs` runs the
  `<script>` class of `design/screens/58-09-cover-new.html` headless
  (`tests/lib/design-cover.js`) and freezes its answers in
  `tests/fixtures/cover-golden.json`. It never reads `js/cover`.
  `cover-golden.test.js` checks the file still equals a fresh run.
- Port proof: with the design's own text-height estimate, every layer number
  and check message equals the design (48 sizes, 288 layouts, 24 Blank, 144
  remaps, 106 shape paths, 72 palette swaps, 22 check scenarios, curves,
  distortion, align, distribute, arrange, adds, My layouts, undo).
- Built: with `kdpCover.textlayout` (a stub measure of 0.55 em a character,
  not real font metrics) the 288 layouts have no check problem and each Blank
  has exactly the 3 missing Must fix items. Spine text by cap height (owner
  Q-9) on every trim, paper and page count to 828.

## 09 Cover data (E16 Part 3)

```sh
deno test --allow-read tests/cover-data.test.js tests/limits-parity.test.js
supabase/tests/sql/run.sh t0030.sql t0030_f8_nofn.sql t0029.sql rls_cross_user.sql
supabase/tests/sql/run.sh t0031.sql t0031_f8_nofn.sql   # E16 Part 7: stock
```
`cover-data.test.js` drives the 09 calls in `js/supabase.js` against a recording stand-in for
supabase-js: every table, column and function they name exists in 0030 (or 0029 for
cover_exports, 0031 for cover_assets.name); the stock calls go to the function "stock" with ids and words only; the rev autosave and its `conflict` marker, the first-open insert, the
row-then-file delete, the per-kind export fields and the My layout insert (0032: no upsert), and E16.2's retry_after_s (1 to 120 only). The 09 checks in
`limits-parity.test.js` read 0030 and t0030: the caps, trims, papers, pages, layout keys,
spine per page, hex rule, the image px (14 sizes pinned in t0030) and the byte measure
(`kdpCover.model.pgBytes` equals Postgres's `octet_length(layers::text)` for the t0030 fixture).

## 09 Cover engine (E16 Part 2)

```sh
deno test --allow-read tests/cover-flatten.test.js tests/cover-typst.test.js tests/cover-fonts.test.js tests/cover-zip.test.js tests/cover-image-prep.test.js
node tools/cover-fonts.mjs                       # re-make js/cover/font-catalog.js + the notices list (network; files cached in tests/browser/.cache/cover-fonts)
node tools/cover-fonts-sprite.mjs                # re-make img/cover-fonts.png from the catalog (headless Chrome)
node tools/check-cover-fonts.mjs --check         # every pinned font: size + sha384; design fonts also on unpkg (--all-cdns: every file on both)
COVER_OUT=<scratch> node tests/browser/cover/t-engine-real.mjs [--quick]   # Chrome: 13 layouts x 6 trims x 2 papers, images, QA sheets, 288 with real metrics, every catalog face
COVER_OUT=<scratch> node tests/browser/cover/t-safari-real.mjs              # real Safari: canvas limit, print + Kindle, round trip, design faces, 288
COVER_OUT=<scratch> node tests/browser/cover/t-icons-real.mjs               # Chrome (Part 5): every icon ours vs the browser's SVG, 96 px and stretched; the icons sheet as a Print PDF
node tools/cover-icons.mjs [--check]             # js/cover/icon-set.js from the pinned Tabler tarball (sha512); --check: the file equals a fresh build
node tests/browser/cover/qa-files.mjs <folder outside git> [--no-safari]   # the KDP Print Previewer files + README.md
```

- Pure (Deno, `tests/lib/cover-engine-load.js`): the flatten plan (what stays
  vector, the 300 DPI patch boxes, growth that keeps text whole), the Typst
  writer (template c2 in `js/cover/cover.typ`: one color space, places from
  `textlayout`, the faces Typst selects by), the font catalog and the weight
  snap (no fake bold), zip + CRC-32, the E15 picture helpers.
- Real engine: `tests/browser/cover/engine.html` + `harness.js` (synthetic
  pictures, `tests/fixtures/cover-qa.js` covers). Chrome serves the CDN files
  from `tests/browser/.cache` (checked against their sha384 in the page);
  Safari loads the real CDNs. Each Print PDF runs the export's own checks
  (coverChecks, glyphs, widths within 0.5%, chosen faces only, no font warning).
- QA files and results go to a scratch or private folder, never into git.

## 09 Cover editor, mocked (E16 Parts 4 to 10, E16.1)

```sh
tests/browser/run.sh cover t-shell.js    # 09 in the shell: header, Next, rail, first open, the inert parts, status bar, 1024
tests/browser/run.sh cover t-locked.js   # design 73 Locked, Loading, a failed read and failed fonts with Retry
tests/browser/run.sh cover t-canvas.js   # template layer, guides, zoom and pan, select, move + snap, width, rotate, shape handles, pixels
tests/browser/run.sh cover t-text.js     # Text panel presets, From your book, typing in place, the text bar, Arrange, duplicate, lock, delete, nudge
tests/browser/run.sh cover t-fonts.js    # the font list: 300, the design 20 first, groups, search, sprite rows, load on pick, real weights, fonts down
tests/browser/run.sh cover t-color.js    # the picker: presets, Recent, hex, the square drag, hue, eyedropper, background color
tests/browser/run.sh cover t-undo.js     # 50 steps, the 500 ms window, keys, background, add and delete
tests/browser/run.sh cover t-save.js     # rev, one save per burst, the visit snapshot, Save failed + Retry, another tab (R11), leaving
tests/browser/run.sh cover t-a11y.js     # Step D: 44 px click areas, focus ring, 12 px text, no blue; Tab front first, Enter, handle keys
tests/browser/run.sh cover t-shots4.js   # STOP 4 compare shots → docs/reviews/e16-stop4/ (never in a sweep)
# Part 5
tests/browser/run.sh cover t-effects.js  # design 61: 9 styles and their controls, effect color, curve, distortion basic and free (the green corners), Cancel, OK, undo
tests/browser/run.sh cover t-shapes.js   # design 64: 27 tiles, the shape bar, Change shape + settings, Fill solid / gradient / none, Border, More, size, saved
tests/browser/run.sh cover t-split-read.js  # E21 P2: the Split cover reader on the real pdf.js, each fixture against tests/fixtures/split/expected.json, refusals, caps, Cancel; records parts.json
node tools/make-split-fixtures.mjs [--check]  # E21 P2: the made-up cover PDFs in tests/fixtures/split/ and their sha256 list (--check: rebuilt bytes equal the files)
tests/browser/run.sh cover t-icons.js    # the Tabler icons: loaded on first open, failed load + Retry, grid, search, no brands, add, recolor, reload without the set
tests/browser/run.sh cover t-multi.js    # design 65: Shift / Cmd-click, box select, Cmd+A, align ×6 to 5 targets, space, duplicate, lock, delete, drag all, keys
tests/browser/run.sh cover t-layers.js   # design 66: rows front first, select, eye, lock, ⋮ menu, rename, drag and keyboard reorder, Background row
tests/browser/run.sh cover t-shots5.js   # STOP 5 compare shots (61, 64, 65, 66) and the icons grid → docs/reviews/e16-stop5/ (never in a sweep)
# Part 6
tests/browser/run.sh cover t-uploads.js  # rights first, JPG/PNG by bytes, 10 MB, 12,000 px, stored as sent, EXIF turn, failures, paste, Uploads, Replace, read back, missing (C15), Retry
tests/browser/run.sh cover t-pdf.js      # a PDF page via pdf.js 6.4.299 (from .cache/format): checks, the page chooser, 300 DPI JPEG, big pages, password, pdf.js down
tests/browser/run.sh cover t-crop.js     # design 62 crop: 8 handles, edge drags (20 px min), move the picture, keys, Zoom, Reset, Done, Escape, the ghost, DPI badge
tests/browser/run.sh cover t-adjust.js   # the picture bar: flip, More, Adjust (one undo step a drag), Border, Mask, Opacity, Fill front/back/whole, Arrange, duplicate, lock, delete
tests/browser/run.sh cover t-images-a11y.js  # Step D on every Part 6 surface, keyboard reach, icon + word on the red and amber parts
tests/browser/run.sh cover t-shots6.js   # STOP 6 compare shot (62) and the Part 6 surfaces → docs/reviews/e16-stop6/ (never in a sweep)
# Part 7
tests/browser/run.sh cover t-stock.js    # design 63: the Pixabay and Unsplash tabs (Unsplash waits for Search, N10), the wide picker, filters, preview, picks (copy and link), Replace, credits, stock down, errors, More results, keys, Step D
tests/browser/run.sh cover t-shots7.js   # STOP 7 compare shot (63) and the Part 7 surfaces → docs/reviews/e16-stop7/ (never in a sweep)
# Part 8
tests/browser/run.sh cover t-layouts.js  # design 67: 13 ready layouts with small covers, apply at once, the 6 s note with Undo (one step), Blank, Stack (D15), another size
tests/browser/run.sh cover t-my.js       # My layouts (Q-3, D2): the list, thumbnail, name, From, date; apply with this book's words and size; the ×; failures
tests/browser/run.sh cover t-palettes.js # series colors: 6 palettes, the color map (swapPalette), one Undo step, keyboard and Step D
tests/browser/run.sh cover t-bookdata.js # design 68: Book data, Add all, On the cover, no subtitle, the Back blurb card, spine text (off under 86 pages on white), Author line
tests/browser/run.sh cover t-blurb.js    # the back blurb dialog: Length, Tone, author line, generate v28 cover_blurb { stage, bookId, length, tone, authorLine }, the fit note, Verify, failures
tests/browser/run.sh cover t-shots8.js   # STOP 8 compare shots (67, 68) and the Part 8 surfaces → docs/reviews/e16-stop8/ (never in a sweep)
# Part 9
tests/browser/run.sh cover t-checks.js   # design 70: the Checks chip and drawer, Must fix / Check / Tip with icon and word, Show me, C1 Add it, C14, Ready, it follows changes
tests/browser/run.sh cover t-preview.js  # design 69: Preview final, As printed / With bleed, black and white, the files' painting (no template), Kindle and search size
tests/browser/run.sh cover t-size.js     # design 72: the book size changed in 08: the remap in one update, the history snapshot, the amber note, Show what moved, Next off
tests/browser/run.sh cover t-offline.js  # design 73b: offline bar and footer, changes kept on this device, AI and Pixabay blocked with no call, saved when back online
tests/browser/run.sh cover t-narrow.js   # designs 74, 74b: 1200 px and up, 900 to 1199 px (panel over the cover), under 900 px the notice
tests/browser/run.sh cover t-shots9.js   # STOP 9 compare shots (69, 70, 72, 73b, 74, 74b) → docs/reviews/e16-stop9/ (never in a sweep)
COVER_OUT=<scratch> node tests/browser/cover/safari-p9.mjs   # real Safari: the Checks drawer, Preview final, 1024 px and 800 px
# Part 10 (run.sh also checks the print engine's file cache for this suite: the export builds with the real Typst engine)
tests/browser/run.sh cover t-export.js   # designs 71, 71b, 73d: ready, blocked (Must fix, offline), steps + Stop (Stop, ×, Escape, leaving 09), done, downloads + zip, Done/Next from data, every failure, My layouts
tests/browser/run.sh cover t-records.js  # Uploads housekeeping: the orphan-file sweep (safety rules, pages, server clock) and the remove × with its "used on N covers" question
tests/browser/run.sh cover t-export-real.js  # the sample book exported for real, KDP checks, files to tests/browser/cover/out/stop10/ (never in a sweep)
tests/browser/run.sh cover t-shots10.js  # STOP 10 compare shots (71, 71b, 73d) and the Part 10 states → docs/reviews/e16-stop10/ (never in a sweep)
supabase/tests/sql/run.sh t0030_one_insert.sql   # the export's one insert against the real 0030 guard: all rows or none
# Nov 17 and E16.1 (owner, Nov 18; designs 75 to 77b, PNG only)
tests/browser/run.sh cover t-strip.js    # no "marked completed" strip on 09 or 08 of a completed book; the editor sits where an in-progress book's does
tests/browser/run.sh cover t-tpl.js      # design 75: the template above the layers, lines and the see-through barcode box only, the notes in the popover (75b), clicks go through
tests/browser/run.sh cover t-snap.js     # design 77: 13 targets across and 7 down, exact, the lit guide, the magnet (holds 16 px), a nearer target takes over, photo resize corners
tests/browser/run.sh cover t-replace-name.js  # Replace takes the new picture's name on every path (upload, tile, PDF, Pixabay, Unsplash), a typed name goes, one Undo step
tests/browser/run.sh cover t-stock-browse.js  # designs 76, 76b: Pixabay searches the topic (else title) on open, once a visit; the end loads more, 3 s apart; errors stop it; Unsplash unchanged
tests/browser/run.sh cover t-shots11.js  # E16.1 after shots → docs/reviews/e16-1/, design/screens/75 and 75b (never in a sweep)
tests/browser/run.sh write t-complete.js # (also) no strip on 01 to 09; Reopen from the 06 foot
# E16.2 Part 3 (plan docs/reviews/2026-11-20-e16-2-plan.md; mock modes pickBusy + pickAfter, the My layouts insert keeps 5 per book)
tests/browser/run.sh cover t-stock-retry.js  # Q-1: "Pixabay is busy. Trying again in N s." in design 63's error slot (grid, preview, panel), said once, one automatic retry; cancel on pick, close, leaving 09; stock v1 and bad values; Unsplash no wait
tests/browser/run.sh cover t-my.js       # (also) Q-2: date and local time, the × label with the time, 5 per book, the 6th drops the oldest of that book only, no Storage call
tests/browser/run.sh cover t-shots-e162.js  # STOP 3 compare shots (63 busy line, 67 with 5 entries, the export line) → docs/reviews/e16-2/ (never in a sweep)
# E16.3 Part 2 (plan docs/reviews/2026-11-20-e16-3-plan.md; fixture-stock.js also posts a 640 px copy, pixabay/<id>_640, served for _640 links)
tests/browser/run.sh cover t-stock.js    # (also) "(E16.3)": the Pixabay preview shows the tile (webformatURL), no pixabay.com/get/…_1280 request on opening or picking, never drawn above its natural size; Unsplash unchanged
tests/browser/run.sh cover t-shots-e163.js  # STOP 2 compare shots (the preview against STOP 7 and design 63, the pixel diff) → docs/reviews/e16-3/ (never in a sweep)
# E17 Part 3 (plan docs/reviews/2026-11-25-e17-plan.md, 06 shell N1 to N3; the write mock opens the panel unless __panelFresh)
tests/browser/run.sh write t-e17-shell.js   # designs 78, 78b: panel hidden by default, the 44 px toggle (aria-pressed, stored, blocked storage, Escape), the amber count, compact head, Generate chapter tip, toolbar hint, spacing, 680 px column, 200% text, header Export hidden on 01 to 07
tests/browser/run.sh write t-shots-e17.js   # STOP 3 compare shots (78, 78b at 1440 and 900, the toggle states) → docs/reviews/e17-stop3/ (never in a sweep)
# E18 Part 3 (plan docs/reviews/2026-11-30-e18-plan.md; the write mock answers part_draft through window.__drf and runs apply_part_draft as 0036)
tests/browser/run.sh write t-e18-draft.js   # designs 85, 85b, 86: the AI button on an empty Preface, Dedication, Acknowledgments only, typing hides it, gray states, writing, cards, errors, Accept, the C2 refusals, 1287 x 728
tests/browser/run.sh write t-shots-e18.js   # STOP 3 compare shots (85, 85b, 86 at 1440 and 900, 1287 x 728) → docs/reviews/e18-stop3/ (never in a sweep)
# v4 Create image, Part 2 (plan docs/reviews/2026-12-23-v4-create-image-plan.md; tests/fixtures/figure-cases.js has the figures and the bad tokens)
tests/browser/run.sh write t-fig-block.js   # a figure line in the real editor: the drawing in its shadow root, a broken one, tokens kept byte for byte, words, Checks, Show, Improve, Compare
# v4 Part 5a: the write mock answers figure_suggest through window.__fig (reply, fail, aborted); fixture-figures.js has the shared helpers and the made-up figures
tests/browser/run.sh write t-fig-panel.js   # Create image in the menu, the 5 rows, the types, keyboard, what is off and why, the toolbar's Insert figure, where the panel stands (1440, 1287 x 728, 900, 200% zoom)
tests/browser/run.sh write t-fig-suggest.js # the call (8 keys, once), Cancel, every answer and error, hostile labels, Start empty for 11 types, typing and leaving
# v4 Part 5b, the card with the figure
tests/browser/run.sh write t-fig-card.js         # limits and pastes, a fast typist, input methods, the picture, alt text, the foot, keyboard, sizes, S8
tests/browser/run.sh write t-fig-card-place.js   # the number on the card is the number the figure has after Insert: 13 places, Start empty then Cancel, 48 random selections with a fixed seed
tests/browser/run.sh write t-fig-card-types.js   # fields, add and remove for the 11 types, the type switch, bar numbers, the icon search, too tall, too many characters, the answers of the early test
tests/browser/run.sh write t-fig-card-numbers.js # Verify: no source: at open, after an edit, 02 Research slow or not there, the dashed edge, Remove this number
tests/browser/run.sh write t-fig-card-leave.js   # the question before a figure is lost, Try again, a text replaced by another tab
tests/browser/run.sh write t-fig-card-again.js   # Try again keeps the figure: Cancel, Back, Esc, an error, does not fit, a figure we cannot draw
tests/browser/run.sh write t-fig-card-again-leave.js # what makes that figure go away, leaving, 02 Research that comes during the call
# v4 Part 6b1, the figure inside the editor. The cases are in fixture-fig-editor.js (the 79 of the Part 6a trial, the player, the random test) and fixture-fig-more.js; tests/safari runs the same ones in real Safari
for f in insert undo keys clip mouse around; do tests/browser/run.sh write t-fig-ed-$f.js; done   # the 79 cases
for n in 1 2; do tests/browser/run.sh write t-fig-ed-card-$n.js; done   # Insert from the real card: every row of table 4b, a double click, Enter
tests/browser/run.sh write t-fig-ed-refuse.js    # each reason that refuses Insert: the card stays, and works when the reason is gone
tests/browser/run.sh write t-fig-ed-holes.js     # the three holes of STOP 6a: no number in the box, a change that fails, Undo in a locked section
tests/browser/run.sh write t-fig-ed-old.js       # a join at a Verify mark, Undo after Improve gives more than one paragraph
tests/browser/run.sh write t-fig-ed-new.js       # the steps start new (another section, Restore, Improve's fallback), the numbers, markup in a figure
tests/browser/run.sh write t-fig-ed-mark.js      # a change over a selection of two lines that ends right before a Verify mark
tests/browser/run.sh write t-fig-ed-tools.js     # List and Heading over lines with a Verify mark
for n in 1 2 3 4 5; do tests/browser/run.sh write t-fig-ed-random-$n.js; done   # 25 rounds of 20 random actions with fixed seeds, then Undo and Redo all the way
tests/browser/run.sh write t-fig-ed-random-6.js  # one fixed round (seed 7, round 14) whose Undo stopped early
# v4 Part 6b2, Edit from the real card and the last points of Part 6. The cases of t-fig-ed-*.js are in fixture-fig-edit.js, and tests/safari runs them too
for n in 1 2 3; do tests/browser/run.sh write t-fig-ed-edit-$n.js; done   # all 11 types: a label, the caption, the alt text, the type, each with one Undo and one Redo
for n in 1 2; do tests/browser/run.sh write t-fig-ed-save-no-$n.js; done   # each reason that refuses Save: the card stays with everything in it, no other figure is touched
tests/browser/run.sh write t-fig-ed-small.js     # no change, no step; the letter stays; 5 figures; the keys; a figure that cannot be read; the numbers
tests/browser/run.sh write t-fig-ed-updown.js    # Up and Down select a figure on their way, after the lines of the paragraph
tests/browser/run.sh write t-fig-ed-heard.js     # a refused Insert or Save is always heard; Improve is off on a selection with a figure
tests/browser/run.sh write t-fig-edit-ask.js     # where the Edit card stands, the question before a loss
tests/browser/run.sh write t-fig-card-again-type.js  # the type that Try again sends
tests/browser/run.sh write t-fig-toolbar.js      # the toolbar keeps its height when text is selected (1287 x 728, 1440, 1600, 900)
tests/browser/run.sh write t-fig-compare.js      # Compare: a new alt text, a new type, a figure that came or went, "No changes"
# v4 Part 7 (07 and 10 know figures; the qc mock answers as 0045: the 6 rules, 3 of them with no Mark as OK)
tests/browser/run.sh qc t-figures.js             # the rows: group, words, Mark as OK and its return, no code of a figure anywhere, hostile words, 900 px
tests/browser/run.sh qc t-figures-open.js        # Open in 06 for each kind of row: the figure selected, seen, focused and said; two equal figures; the sixth; Tab to Edit
tests/browser/run.sh qc t-figures-open-keys.js   # keyboard only: Next and Previous through text and figure rows, a held Enter, a spot that moved or changed, locked text, 900 px
tests/browser/run.sh write t-fig-from-qc.js      # the same on the real 06: all 11 types, no Undo step, Edit then "This spot changed", Remove and Undo
tests/browser/run.sh metadata t-ai-figures.js    # 10: the AI line and the hint with figures, the same card without them, nothing saved for the author
# v4 Part 9b, the figure just opened stays in view (hold() in js/write-qc.js). fixture-fig-hold.js makes Safari's jump and a late font
tests/browser/run.sh write t-fig-hold.js         # the text jumps to its end after a redraw: the figure is in view again; from 07, from 08, taller than the text, locked, 900 px
tests/browser/run.sh write t-fig-hold-author.js  # wheel, touch, a key, a click and the scroll bar during the hold: the page stays where the author put it
tests/browser/run.sh write t-fig-hold-end.js     # every way the hold ends: by itself, Next, another section, leaving 06; nothing listens after it, the anchoring is back
# v4 Part 8a (figures in the Print PDF; format's fixture-figures.js makes figures and answers for 06; the real engine)
tests/browser/run.sh format t-fig-ready.js       # 08: the red box and its lines (at most 5, then "and N more"), no build and no preview, another trim or a shorter figure brings it back, missing letters
tests/browser/run.sh format t-fig-open.js        # 08: the links open 06 with that figure selected
tests/browser/run.sh format t-fig-export.js      # 08: the export with figures, the words when one is too tall, the icon set that cannot load
tests/browser/run.sh publish t-zip-figures.js    # 11: the zip with figures, and its words when one is too tall
tests/browser/run.sh aplus t-own-tall.js         # A+: a page picture of a book with a figure that is too tall: the words, nothing saved
# v4 Part 8b (figures in the EPUB, 08's Kindle preview, Word and Markdown; the pictures are really drawn, with the fonts of the cache)
tests/browser/run.sh format t-fig-kindle.js      # 08's Kindle preview: pictures and table at S, M and L, the addresses freed, an older build never replaces a newer one
tests/browser/run.sh format t-fig-epub.js        # 08: the EPUB download read back; a font, the icon set or a picture that fails: the words in the preview and in the export, no file, Try again
tests/browser/run.sh export t-fig-word.js        # the export dialog on the Books page and the book page: the .docx read back, the font of 08's style, the new step, Cancel, what fails, Markdown
tests/browser/run.sh publish t-fig-zip.js        # 11: the EPUB and the Print PDF of the zip are 08's bytes, with figures; a font that fails makes no zip
# pictures of Part 8b: node tests/browser/figures/make-sheet-8b.mjs (needs LibreOffice), then format t-shots-v4-p8b.js (never in a sweep)
# pictures of Part 8a: node tests/browser/figures/make-sheet-8a.mjs, then format t-shots-v4-p8a.js (never in a sweep)
# picture sheet of Part 7: metadata t-shots-v4-p7.js, then qc t-shots-v4-p7.js (never in a sweep)
# picture sheet of Part 6b2: t-shots-v4-p6b2.js (never in a sweep)
# Real Safari, never in a sweep: it comes to the front and writes over the clipboard. Read tests/safari/README.md first.
# With "chromium" in place of "safari" the same cases run without a window, and nothing of yours is touched:
node tests/safari/run.mjs chromium               # every case: the 06 editor, Open in 06 from 07 and 08, the Kindle preview, the EPUB
node tests/safari/run.mjs chromium "24 Open"     # only the cases with these words in their group or name
# v4, the database (0045: what a figure is, the word count, the counts, the 6 rules of 07) and the function
supabase/tests/sql/run.sh t0045.sql t0045_f8_nofn.sql t0045_up.sql rls_cross_user.sql
deno test --allow-read --no-lock supabase/functions/generate/   # with lib.figures, lib.figure_suggest and handler.figure_suggest
# pictures: t-shots-v4-p5b.js, then t-shots-v4-p5b-types.js, then t-shots-v4-p5b-sheet.js (never in a sweep)
tests/browser/run.sh write t-shots-v4-p5a.js # pictures of the 12 states of the menu and the panel at 3 sizes and 2 sheets beside the design → tests/browser/shots/write/v4-p5a/ (never in a sweep)
tests/browser/run.sh write t-shots-v4-p2.js # pictures of 06 at 1440 and 900 → docs/reviews/v4-create-image/part2/ (never in a sweep)
# E18 Part 4 ([ ] blanks: js/blank-rules.js, the same rule as generate lib/blanks.ts; deno test --allow-read tests/blank-rules.test.js)
tests/browser/run.sh write t-e18-blanks.js    # design 87: the kdp-blank marks, the bar words (singular), typing updates, sections untouched, Final not blocked, AI DRAFT tag and foot, 1287 x 728
tests/browser/run.sh qc t-e18-blanks.js       # design 88: part_blanks in group 4 for parts in the files only, no Mark as OK (the mock refuses it as 0036), clears when filled or off, Open in 06
tests/browser/run.sh format t-e18-ready.js    # design 88: the Ready box lines and links, Print and Kindle, export not blocked, done mark unchanged, 1287 x 728
tests/browser/run.sh write t-shots-e18-4.js   # STOP 4 compare shots (87 at 1440 and 900, 1287 x 728 with the bar) → docs/reviews/e18-stop4/ (never in a sweep)
tests/browser/run.sh qc t-shots-e18-4.js      # STOP 4: the 07 group 4 crops for 88 (run before the format one; never in a sweep)
tests/browser/run.sh format t-shots-e18-4.js  # STOP 4: the 08 Ready box crops, 08 at 1287 x 728, the 88 sheets → docs/reviews/e18-stop4/ (never in a sweep)
COVER_OUT=<scratch> node tests/browser/cover/safari-p10.mjs   # real Safari, the export: real clicks, the real engine (real CDNs), KDP checks, zip read back, Stop
COVER_OUT=<scratch> node tests/browser/cover/safari-editor.mjs   # real Safari, the editor (text, effects, shapes, images, PDF, crop, undo, save); every Supabase call answered in the page (safari-stub.js), none reaches the host
```

- `tests/browser/cover/mock.js` answers as 0030: `cover_json`, the design insert (rev 1, 23505 on a
  second one), the autosave update "where rev = $rev" (0 rows when the rev moved, rev + 1, the layer
  caps), the history insert. Modes: coverFail, coverSlow, saveFail, saveSlow, otherTab, histFail, fontsDown.
  Part 6: cover_assets (0030's CHECKs) and the bucket (multipart upload, the path rule, JPEG/PNG, download);
  modes uploadFail, rowFail, listFail, downloadFail, uploadSlow, pdfDown. `fixture-pictures.js` (PIC) makes
  pictures and PDFs in the page and hands them to the real file field or a paste event.
  Part 7: the function "stock" (search and pick, as the server answers), the providers' picture links and
  cover_assets.name; modes stockFail/stockCode, pickFail/pickCode, stockNet, stockSlow, pickSlow, stockMany
  (1: 30 results; a number: that many), picDown, E16.2 pickBusy/pickAfter (stock_busy with retry_after_s sent as it is; no pickAfter = stock v1). E16.1: the book's Brief topic and Topic Lab topic come from
  `store.book.topicText` and `store.book.topicName`. `fixture-stock.js` (STK) holds the design's sample results and draws their pictures in the page.
  Part 10: cover_key, cover_exports (one insert, 0030's guard codes), cover_marks, the My layouts insert (E16.2, 0032: keeps the book's newest 4 + the new one, store.myTrimmed; an on_conflict upsert gets 42P10),
  cover_assets delete, the "used on" reads (layers cs), the bucket's folder list; modes keyFail, recFail, recCode,
  myUpFail, useFail, delFail, listFilesFail, recSlow, engineDown, keyHook(n). The Typst files come from
  `tests/browser/.cache/format`.
- `fixture-design-book.js` (run.sh puts a suite's `fixture-*.js` before its mock) is the design's book;
  `FIX.band(page)` builds the Band cover with the warm blurb from `js/cover/layouts.js` itself.
- Fonts come from `tests/browser/.cache/cover-fonts` (the Part 2 cache). The run-code sandbox has no
  TextEncoder. `CV.quiet(page)` before leaving a page keeps a "Leave site?" dialog from blocking the session.

## Print engine (E13.1 and E13.2, real CDN, Node + playwright-core)

```sh
node tests/browser/figures/t-widths.mjs    # v4 Part 3a, Chrome: our line widths against Chrome's with the real book fonts, and every drawn line inside its box
node tests/browser/figures/t-svg.mjs       # v4 Part 3a, Chrome: hostile labels stay text in the SVG, one element for each shape
node tests/browser/figures/make-sheet.mjs <a scratch folder>   # v4 Part 3a: the picture sheet; with no folder it writes docs/reviews/v4-create-image/part3a
node tests/browser/figures/t-pdf.mjs       # v4 Part 3b, Playwright's Chromium: figures in a real Print PDF, read from its bytes: KDP's line, text and gray rules, fonts, alt text, one page each, every shape and line at its place
node tests/browser/figures/t-png.mjs       # v4 Part 3b, Playwright's Chromium: size, 300 DPI, one gray channel (RGB only with a colour emoji), gray pixels, the same file twice, the error codes, the largest file and the slowest picture
node tests/browser/figures/t-png-gray.mjs  # v4 Part 8b: every picture has the pixels of the RGB picture of commit 182d999: 11 types, print and narrow, 4 styles; a picture with a colour emoji is that file, byte for byte; the bytes before and now
node tests/browser/figures/t-same.mjs      # v4 Part 3b, Playwright's Chromium: the SVG, the PNG and the PDF of one drawing, compared pixel by pixel
node tests/browser/figures/t-safari.mjs    # v4 Part 3b, real Safari (fully quit before): a book equal to Chromium's bytes, 5 PNG files
node tests/browser/figures/make-sheet-3b.mjs <a scratch folder>   # v4 Part 3b: PDF pages and PNG files next to the SVG; with no folder it writes docs/reviews/v4-create-image/part3b
node tests/browser/figures/t-book.mjs      # v4 Part 8a, Playwright's Chromium: 11 types x 4 styles x 6 trims in a whole book, read from the PDF (tests/lib/book-pdf.js): KDP's rules, the caption on its drawing's page, numbers, alt text, no code
node tests/browser/figures/t-book-2.mjs    # v4 Part 8a: hostile words, long words, the tallest figure that is let through, headings, order, broken and stray codes, chapter label "none"
node tests/browser/figures/t-book-same.mjs # v4 Part 8a: a book with no figure: the code of commit 5bd6d48 against now, main.typ and PDF bytes, 4 styles x 6 trims
OUT=<a scratch folder> node tests/browser/figures/make-sheet-8a.mjs   # v4 Part 8a: whole pages of the made PDF and a sample book; with no OUT it writes docs/reviews/v4-create-image/part8a
node tests/browser/figures/t-files.mjs     # v4 Part 8b: real EPUB and Word files, 11 types x 4 styles, a hostile book, a tall figure, the gray and the RGB pictures, the picture ids in Word; EPUBCheck 5.4.0 (Java 21; FILES_ONLY=1 skips it)
node tests/browser/figures/t-files-same.mjs # v4 Part 8b: a book with no figure: the code of commit 182d999 against now: EPUB, Word, Markdown, main.typ, PDF
node tests/browser/figures/t-pictures.mjs  # v4 Part 8b: js/figures/pictures.js with the real canvas and fonts: what is kept, the font of the style, failures
OUT=<a scratch folder> node tests/browser/figures/make-sheet-8b.mjs [word] [quotes] [samples] [numbers]   # v4 Part 8b: Word pages from LibreOffice, curly quotes, sample files, sizes and times before and now (RGB, gray); with no OUT it writes docs/reviews/v4-create-image/part8b
FORMAT_OUT=<a scratch folder> node tests/browser/format/t-engine-real.mjs   # Chrome: sizes, times, SRI on both CDNs, 5 fonts, 07 glyph table, 4 styles x 6 trims, 17 checks, group A golden bytes
FORMAT_OUT=<a scratch folder> node tests/browser/format/t-fallback.mjs      # Chrome: the main-thread fallback, forced with the test-only flag
FORMAT_OUT=<a scratch folder> node tests/browser/format/t-safari.mjs        # real Safari: a 212-page book falls back by itself
FORMAT_OUT=<a scratch folder> node tests/browser/format/t-cdn.mjs           # Chrome: jsdelivr down (then unpkg first), a wrong file, both CDNs down
FORMAT_OUT=<a scratch folder> node tests/browser/format/t-refs.mjs          # Chrome (E19): group A golden bytes, References in 4 styles at 6 x 9 (order, contents, 18 pt hanging indent), the hostile citation
node tools/check-format-cdn.mjs               # every pinned file on jsdelivr, unpkg and in the npm tarball
deno run --allow-read --allow-write --allow-net tools/qc-glyphs.mjs --check   # the 07 glyph table equals the real font files, every code point
node tools/make-style-samples.mjs             # once: app/format/style-*.png
```

- They load the real engine (typst.ts 0.7.0, Typst 0.14.2) and fonts from the
  CDNs on `tests/browser/format/engine.html` (no app UI, no Supabase), served
  by `tests/browser/serve.py` on port 5500 (started if nothing answers).
  Books are placeholder text from a fixed seed (`placeholder.js`), never a
  real book. Results (numbers only) go to `FORMAT_OUT` when it is set, else to
  `tests/browser/format/out/` (ignored).
- `t-engine-real.mjs`: a cold first visit (bytes on the wire and decoded per
  file and family, the worker's requests too), compile times, three next
  visits (engine ready, style switch), the main thread during a worker build
  (164 pages, longest timer gap under 50 ms), every file's hash on jsdelivr and
  unpkg, the characters of a test text each face lacks, per style the 07 glyph
  table (`js/qc-glyphs.js`) against the real fonts' cmaps (E13.2), and each
  style on each group A trim (plus two option sets): PDF checks, fonts
  embedded as FontFile2 and only the style's families, no Typst warning, the
  17 layout checks (`layout-checks.js`, from the E13.0 bench; the margins from
  `kdpFormatRules.layout(trim)`), words per page within 10% across styles.
  E13.2b: 6 trims; the 16 group A builds (4 styles x 4 trims) must give the
  exact bytes in `golden-group-a.json` (made before E13.2b: the large trims
  never move an old book); on 8 x 10 and 8.5 x 11 a line is within 8% of the
  same style at 6 x 9 and at most 80 characters, and `kdpWords.LARGE_FACTOR`
  is within 5% of the measured words per page. Then the converter cases
  printed and read back. If the Typst version or a font file changes on
  purpose, the golden bytes change too: re-make the file from a run before
  the change and say so in the STOP report.
- `t-fallback.mjs` checks the owner's rules for the fallback (Nov 4):
  the worker ended after a crash and a new one started only when a build
  needs it (no idle worker); the fallback chosen by the error (an overflow in
  the PDF step), never the browser; the book remembered for the session
  (after a reload too, and a remembered book starts no worker); preview delay
  1,500 ms and "Updating preview" painted before the compile. The test-only
  flag is `kdpFormatEngine.create({ test: { overflowPdfFor: [bookId] } })`.
- `t-safari.mjs` needs Safari > Settings > Developer > "Allow remote
  automation" (it starts `safaridriver -p 4567`). No test flag: Safari's
  worker overflows on its own from about 160 pages (the test uses 212, clearly
  over). The PDF must equal Chrome's worker PDF byte for byte.
- `t-cdn.mjs`: after jsdelivr fails both tries of a file, later downloads in
  that worker go to unpkg first (E13.2), so a style switch makes no jsdelivr try.

## Database (local Postgres 18)

```sh
supabase/tests/sql/run.sh                 # every suite, each on a fresh database
supabase/tests/sql/run.sh t0010.sql       # one suite
supabase/tests/sql/reset.sh stop          # stop the test cluster
```

A throwaway cluster on `127.0.0.1:55432` (data in `$TMPDIR/kdplab-pg`).
It never uses port 5432. `stub.sql` adds the parts of Supabase the
migrations need (roles, `auth.uid()`, default grants). Suites:
`t0010` positioning, `t0011` title, `t0012` safety, `t0013` guard function,
`t0014` custom word target and insights fingerprint, `t0015` book types and Other label,
`t0016` outline rules (limits, caps, the "has writing" guard, replace_outline, add_chapter, reorder_chapters),
`t0017` outline approve (approve_outline, the approval guard, every edit that clears it and the writing that does not, unlock, outline_checks shape, owner and RLS),
`t0019` empty version fix (no blank first version; blank versions and drafts are not writing, so Remove and Regenerate work; unlock counts text only),
`t0018` write versions (word count, versions only through save_version / restore_version or the server, the 100,000 limit, drafts, the current version guard, "has writing" with drafts, unlock, outline_json),
`t0020` Generate section (section_runs: claim, refusals, heartbeat, Stop, the guard, finish for each end, conflict, 100,000 cut, rule A stale recovery, the usage row, a partial counts as writing only while current, the marker is not a word, the "Kept partial text" label, RLS),
`t0022` section checks (server only, the owner, book and version guard, the findings shape with objective gaps, the areas shape, the fingerprint, the upsert, the cascades, advice only),
`t0021` Improve suggestions (server only, the owner and version guards, the checks, the replaced version guard, apply_suggestion: once, 1 hour, the base rules, save_version then apply_suggestion, the draft, a fresh run, the text check, 100,000, Needs review, Reviewed and Final kept, a book delete),
`t0023` G3 fixes (the book-level "has writing" outline_ideas reads: a discarded partial is not writing, a draft and a fresh run are; write_cut and the 100,000 cut in finish and recover, never inside a word or a marker, the same cases as cutText; an AI section finding with the optional unsourced list; the grants),
`t0024` kept findings (Keep as is: own select, insert and delete, no update; type, message, quote and check_at shape; a gap only from the current check; older gaps removed; at most 50 per section; the unique keys; the cascades; advice only),
`t0025` export and settings (display_name, book_exports with its guard and the newest 20 per book and format, export_json, export_badges and its "changed" rule, usage_month),
`t0026` book complete and words this month (completed_at, complete_book and each refusal, the books guard, the reopen on its own for each event, D1: a new version on a Final section keeps the book completed, words_month rule 1 with the UTC month edge),
`t0027` format and Print PDF (E13.1: book_formats shape, defaults, the guard with Also by, the touch, Final-only pdf_version_ids, what changes format_key and what does not, PDF export rows and their guard, pdf_marks, format_json, grants),
`t0029` cover (E15; after 0030 only what 0029 still owns: the kept shapes and their grants, cover_blurbs with the 20 kept versions, cover_pdf, the cover_exports privileges),
`t0029_f8_nofn` (E15 F8: the blurb and cover_pdf path on 0029's own grants; run.sh builds it without the default function grants, see below),
`t0030` cover layers (E16 Part 3: the 6 trims, cover_fmt_ok, the layer caps with the exact 524,288-byte boundary and the pgBytes fixture, the grants, what 0030 dropped and kept, cover_designs with rev and the stale autosave, cover_design_history with 20 kept, cover_assets (upload, pdf, pixabay, unsplash; rights clock, path, hotlink, credit), cover_my_layouts (one per book, the export's upsert, the 100 cap, set null), what moves cover_key, the export guard with every refusal, the print size for 6 trims × 2 papers × 24, 54, 400 pages, the image px pinned from kdpCover.geo.px300, picture rights, cover_marks, cover_json, the bucket's JPEG + PNG and the assets path rule, a book delete),
`t0030_f8_nofn` (E16 F8: the signed-in editor path on 0030's own grants),
`t0031` stock (E16 Part 7: cover_assets.name with its plain names by source and the 200 cap, stock_cache with the server clock, the 24-hour purge and the 500 cap, stock_calls with no update or delete and the 2-hour purge of the caller's rows only, stock_usage on the database clock, the grants and trigger functions),
`t0031_f8_nofn` (the stock path on 0031's own grants),
`t0033` stock cleanup (E16.3, B2: one policy left on stock_calls, select own; no insert, update, delete or truncate for anon or authenticated; stock_usage gone (42883); a direct insert refused as A, as B with A's id, signed out and as anon, with no row written; stock_reserve and stock_release still work, with the minute limit, the Unsplash caps and the 2-hour purge; the guard stays the second wall). The lines marked "(0033)" in `t0031`, `t0031_f8_nofn`, `t0032`, `t0032_f8_nofn` and `rls_cross_user` were rewritten for 0033; `race_0032.sh` retired S4 and C4 (the direct-insert race). Live after 0033 (STOP 4 §8): a direct insert 403 `42501`, `rpc/stock_usage` 404 `PGRST202`, `stock_reserve` 200,
`t_export_include` (E11: the fixture cases from `tests/fixtures/export-include.json`, recorded with the dialog's own list, read as not changed by export_badges; E13.1: the "final" cases give the same list from pdf_version_ids; run from the repo root),
`rls_cross_user` (user B against user A's rows in every table; E15 and E16: the cover tables (34 tables after 0031), functions, the rev autosave, the move and give cases, and A's file in the "covers" bucket).

E15: `stub.sql` also copies the parts of Supabase Storage 0029 uses
(`storage.buckets`, `storage.objects` with RLS on, `storage.foldername`,
`filename`, `extension`, as they are live; not the live
`protect_objects_delete` trigger). A file named `*_nofn.sql` runs on a
database without the default `EXECUTE` on new functions
(`KDP_PG_NO_FN_DEFAULTS=1` in `reset.sh`), so it sees only the grants a
migration writes itself.

## Landing page and log in pages (designs 104 and 105)

The pages are the owner's design files, run by the design's own `landing/support.js`. The four log in files must
stay the same but for the title.

```sh
deno test --allow-read tests/auth-pages.test.js   # the four files are one page, no demo left, links, files
tests/browser/run.sh auth t-login.js     # wrong and right password, no network, Google, keyboard, double click
tests/browser/run.sh auth t-signup.js    # sign-ups closed and open, back from Google, Resend email
tests/browser/run.sh auth t-forgot.js    # email, 6-digit code, new password; never says if an email exists
tests/browser/run.sh auth t-link.js      # the email link, an old link, the way from Settings, reload, Back
tests/browser/run.sh auth t-frame.js     # evil.html, a foreign page (localhost, not 127.0.0.1), frames login.html
tests/browser/run.sh landing t-load.js       # the hero book: the order of its pictures, 4.5 s before the first opening, a held back group, clicks, Pause
tests/browser/run.sh landing t-load-fail.js  # failed pictures, reduced motion, 3 pictures at a time, the hero out of view
tests/browser/run.sh landing t-load-app.js   # the app pictures load when they are near, a pressed one first, menu links
tests/browser/run.sh landing t-scroll.js     # the wheel is the browser's own, menu links glide, a scroll by hand ends the glide, the phone menu
tests/browser/run.sh landing t-glide.js      # a menu link lands on its section when the fonts arrive during the glide, down and up the page
tests/browser/run.sh landing t-glide-size.js # the same when a part of the page gets taller or shorter; a scroll by hand still ends it
```

The `landing` suite needs no sign-in and no Supabase. Its `mock.js` opens each scene in a browser context of its own
with a stopped clock, and holds pictures and font files back (or lets pictures fail) with routes. Each file takes about 20 s.

`t-frame.js` prints one PAGEERR about LockManager: in a sandbox the browser closes the storage. That is expected.

## Browser (mocked, playwright-cli)

```sh
tests/browser/run.sh title t1.js
```

Browser: Playwright's own Chromium (`tests/browser/playwright-cli.json`; install once with `playwright-cli install-browser chromium`), because the system Google Chrome closes itself about 32 s after launch on this Mac (Dec 2026).

Needs the static server on port 5500: `run.sh` starts `tests/browser/serve.py`
when nothing listens there (`python3 -m http.server` queues only 5
connections, so pages lose scripts: "kdpAutosave is not defined"). Every Supabase call is answered by
the suite's `mock.js` with a fake session, so no account or real data is
used. Suites: `brief` (t-chapters, t-length, t-missing, t-accept-all, t-partial,
t-book-type, t-help-more, t-references), `research` (t-stale, t-missing, t-from, t-import), `positioning` (t1, t2, t-drift,
t-accept-all, t-missing, t-save-owner), `title` (t1, t-note, t-hyphen, t-missing),
`delete` (t-dialog), `outline` (t1, t-struct, t-generate, t-check, t-approve, t-blank, t-running),
`write` (t1, t-draft, t-versions, t-idle, t-fixes, t-empty, t-generate, t-gen-ends, t-improve, t-checks,
t-timing, t-selection, t-fix, t-queue, and t-batch2 for E12 fix batch 2: Mark as reviewed and the
status clearing Needs review, "Source not named" and "Also in another section"; t-ready for design 22e:
"Ready to mark Final", Mark Final, the owner's rule for a check that still holds (its own Fix, small
edits with the meter, a big edit, Generate, another Improve, Restore, a plan change, a failed read),
"things left" with Show, no check yet, plain-text sentences; t-chapter for design 23b: Generate chapter,
the head button and its line, the confirm with the cost line, the limit warning, running, Stop and
"Generate the rest", done, a failure with "Try again from", the month limit, leaving while it runs;
t-review-all and t-complete for E12 fix batch 3, design 22f: Mark all as reviewed for a chapter and
the book (the confirm with the count, Cancel, one update, Saving…, an error with Retry, the server's
count, the chapter marks line, off while the AI writes), and Mark book as completed (what is left,
Saving…, errors with Retry or Reload, the strip on every step, Reopen from the strip and from the
manuscript, a status change that reopens the book)), for E11 `settings` (t-settings, t-footer), `export`
(t-export, t-cut for E12 M9: the "ends mid-sentence" note never blocks, and t-repeats for E12 fix
batch 2: the repeated-sentence note, the Needs review hint, no `[S3]` in the .docx or .md) and `books` (t-badge; t-words for E12 fix batch 3, design 01b:
the card word bar for each target kind, "Needs review" from a section, the "Words this month" stat,
"Reopen book" in the card menu, the title room; t-brand for the rename to NicheInk, design 40: the
sidebar wordmark, its label, colors and focus ring, "PUZZLE TOOLS", the titles, 200% text, Sign in
signed out and the landing page in light and dark at 1440 and 390, the root redirect, and for 40b the
2 px gap before "Ink" and the mark keeping its size at 200% text; for 40c the 22 px and 21 px sizes, and
at 200% text the sidebar logo wrapping, the wordmark under the mark with no sideways scroll; it loads the
real Google Fonts for its own screenshots, with an 8 s cap),
and for E12 `pen` (t-label: the "Point of view in your books" field and its help line),
and for E14.3 `qc` (07 Quality Control and the shared shell, designs 51, 51b, 52, 53, 55, 57): t-first (52), t-run
(55 A to 53, the row sent, the first group open, Open in 06), t-states (55 B, C, E, qc_stale, the save
and load errors, a removed section), t-ok (55 F, Undo, 23505, the limit, an issue back after a text
change), t-marks (the sidebar and the rail, 01 to 09, 08 a link and 09 Coming next since E13.2, the mark 2 s after a save),
t-a11y (keyboard, focus rings, 44 px, 900 px with no sideways scroll), and for E14.6 t-promise (designs 54,
55 D, group 6: the cost, the skipped list, the monthly room, Esc and the focus trap, progress and Stop, the
chips and counts, Check again, Mark as OK, Open in 06, every error, a lost connection with a fresh read).
`t-shots`, `t-shots-56` and `t-shots-e146` make the compare images of plan section 8.5 in
`docs/reviews/e14-*-stop*/` with the real fonts; they are not checks, and they overwrite tracked images. The
qc mock answers as 0028 does (the qc_stale guard, the unique key, the results shape) and as generate v26
does for promise_check. `write t-ms-head` holds the 06 manuscript head at 900 px, and at 1440 px pixel for
pixel with and without its fix. `qc t-to08` (E13.2): "How to add one" opens 08 with the Copyright row
focused, "Go to 08 Format" (55 E) opens 08.
For E13.2 `format` (08 Format, designs 41, 43, 51b; the qc-style mock answers as 0027 does: book_formats made on
the first open, its update checks, format_json): t-screen (the settings column, every control saved, ISBN, header
title, Title page and Copyright always on, Introduction and Conclusion only when the book has them, the bio note,
Kindle state, load and save errors, keyboard, 32 px rows, 900 px), t-dialogs (Also by with the status from Books,
the print order, Cancel and Escape; the trim warning with and without a Print PDF, Keep, a failed write, Change
trim into the Brief; an old 7 × 10 trim), t-shell (header, the reason line, Next off with the "Coming next" tip,
the rail, 09 Coming next, 07 Next to 08, Export files, the E11 row link), and for Part 3 (the real print engine,
served from `tests/browser/.cache/format/` after `cache-files.mjs` checks each sha384) t-preview (the spread,
page buttons and arrow keys, the chips, the margin note = `marginNote(pages)`, a rebuild, paper with no rebuild,
the Ready box and its 07 line, the engine ending on leave, warnings, Kindle, 900 px) and t-states (41c: first visit
with the bar moving, engine error and Try again, jsdelivr down, a failed rebuild, nothing Final, a trim outside
group A, a trim change), and for Part 4 t-export (design 42: the panel, export, the PDF read back from the
download, the row sent to 0027, the 08 mark, changed since the PDF, "Page count changed", export_stale, a failed
record with Try again, a failed check, Cancel, Word to the E11 dialog, Escape, 900 px, a trim outside group A).
For D2 (owner, Nov 9, plan F13): `format t-full` (the spread fills the box, sharp, after a resize; the full
screen view: modal, focus kept and given back, Previous / Next, arrow keys, Esc and Close, a rebuild while open,
900 px) and `format t-trim` (the trim label under the drawing, inside its box, for every trim at 1440 and 900 px);
`t-shots-d2` makes `docs/reviews/e13-2-d2/` (not a check). For D3: `format t-tall` (the gray area takes the whole height under the preview bar at 1440 × 900, 1440 × 1100 and 900 px; the Ready box below the screen, reached by scrolling; the head unchanged); `format t-tocheck` (owner, Nov 10: the warning chip in the preview bar, shown with warnings or a failed rebuild, hidden when green, click and Enter scroll to the Ready box and focus it, 44 px, 900 px); `t-shots-d3` makes `docs/reviews/e13-2-d3/` (not a check). `books t-badge` also checks the Books card Print PDF mark (design 50: "Print PDF", "Print PDF changed", a failed
pdf_marks read). `format t-shots` (STOP 2), `t-shots3` (STOP 3) and `t-shots4` (STOP 4; run `books t-badge` first)
make the compare images in `docs/reviews/e13-2-stop<n>/`; they are not checks, they overwrite tracked images: never
run them in a sweep.
For E13.2b (trims 8 × 10 and 8.5 × 11, plan `docs/reviews/2026-11-17-e13-2b-plan.md`): `format t-large` (08 at both
large trims: 6 trims in the select, the margin note with the trim's margins after the real build, the cream note
on and off with no rebuild, the Ready box, the spread at 1440, 900 and full screen, 6 × 9 on cream with no note),
`brief t-trims` (the 6 chips, click and Tab and Space, the save, the page estimates at both trims, the row at 1440
and 900 and at 200% text); `format t-trim`, `t-dialogs`, `t-states`, `t-export`, `brief t-length` and `settings
t-settings` check the 6 trims and the texts built from `kdpFormatRules.trimsText`. The book wizard has no phone
layout, so 390 px is a picture only. `format`, `brief`, `settings` and `qc` `t-shots-e132b` make
`docs/reviews/e13-2b-stop3/` (not checks; never in a sweep; the 08 one builds a 618-page book, about 2 minutes).
For E13.3 (EPUB and the Kindle preview, plan `docs/reviews/2026-11-23-e13-3-plan.md`): `format t-kindle` (Part 3:
the Kindle preview, 41d and 41e) and `format t-export` (Part 4, designs 42 and 42b: the EPUB row in every state,
its record against the format mock's 0034 guard, the downloaded file read back and checked, one file at a time,
Cancel, and Q4: an EPUB never makes 08 done). The format mock mirrors 0034: a real `epub_key` hash of the 0034
inputs (print-only settings never change it), `epub_marks`, the EPUB keys in `format_json`, and `pre0034`
(no EPUB keys, `epub_marks` 404, an EPUB row refused with 23514). `books t-badge` checks the "EPUB" and "EPUB
changed" marks and the newest of three dates; `export t-export` and `format t-shell` the E11 row "EPUB: Made in 08
Format". `window.__blobs` is pushed once per stacked init script in a reused browser, so tests compare its count as
"more" or "the same", never as +1. `format t-shots-e133` (STOP 3) and `format` and `books` `t-shots-e134` (STOP 4)
make `docs/reviews/e13-3-stop3/` and `docs/reviews/e13-3-stop4/` (not checks; never in a sweep).
`format t-shots-e19-2` (E19 STOP 2) makes the Kindle preview shots of a References book in `docs/reviews/e19-stop2/` (not a check; never in a sweep).
E19 Part 3 (designs 89, 91): `format t-e19-refs` (the References row in place of the Notes and references stub:
before 0040 no row; A off; B on with "12 sources" / "1 source" and Open in 02 to step 2; C on with the dashed
"No sources" pill and the Ready box line "for now" with its own Open in 02; with Dedication the count goes up;
32 px, the focus ring, the link never ticks), `qc t-e19-refs` (design 91: part_no_sources alone and with
Dedication, Open in 02, no Mark as OK, the mock refuses it as 0040, no item with a source or off) and `write
t-e19-refs` (06 shows no References row or menu entry, even with the 0040 row on). The test adds the 0040
references row to the mock's 8 parts and sets `store.refs` (the cleaned list). `qc` then `format`
`t-shots-e19-3` make `docs/reviews/e19-stop3/` (08 states B and C at 1440 and 1287 x 728 with the one-screen
check, 07 design 91, the 89 and 91 sheets; not checks; never in a sweep).
For v3 stage 1 `metadata` (10 Metadata, designs 97 and 97b; the mock answers as 0042 does): t-shell (the step, the
rail, Next, loading and errors), t-details (names, series, contributors), t-audience-ai (rights and the AI question),
t-description (the editor, paste, the counter), t-description-ai (Draft, Shorten, kept versions, every AI state),
t-keywords, t-categories, t-print-ready (Print details, the Ready list, the preview), t-finish (Finish, the lock
dialog, Done, Unlock), t-review (Needs review), t-keep (Save failed, Offline), t-keep-copy (the copy kept on this
computer), t-locked (the lock seen from 04, 01 and Pen Names), t-title-ai (no AI call from 04 while 10 is locked)
and t-a11y (names, labels, focus, keyboard, 44 px, announcements). `books t-rename-locked` checks the Rename dialog
of a book whose 10 is locked. `t-shots`, `t-shots-p5`, `-p6`, `-p7` and `-p8` are pictures, not checks.
For v3 stage 2 `publish` (11 Publish, designs 98, 98b and 98c; the mock's replies have the shape of
`tests/publish-rules.test.js`): t-shell (11 from 10's Next, the rail and the URL, "n of 2 done", the check on 11,
Finish book on and off: off only for 11's own errors, on with no note when only complete_book() refuses (Part 4b), and
a press asks first (Part 7);
06 done in the ready book, 07 not run; the one read `kdp.getPublish`, loading, Retry, not found, the status line of the page).
t-kit (Part 5: the 3 kit cards with every row of the mock in KDP's order and its kind, Copy, Pick on KDP, Upload or
Empty; Copy writes the exact text, the description as text/html from cleanHtml and text/plain, also through the
browser's real clipboard once; "Copied" for 2 s, said once by the status line, the focus stays; a refused or missing
clipboard selects the text and says so under the row; the banner: ready, notes with Run again, a file out of date,
10 not finished, a match problem with both texts and only "Open 09 Cover"; each note under its own row and tied to it
by aria-describedby; Open links go to their step; the author's text never becomes HTML, in any field, in a section's
id or in a file name; no sideways scroll, nothing cut, 44 px and no target over another at 1440, 1287 x 728 rail and panel, and 900, where the side cards stack under the kit). The test
clipboard is a stub on `navigator.clipboard`, put back by each page load.
t-rail (Part 5b: the open row in the sidebar, under the pinned top and over the Saved line, at 900 x 800 and
1287 x 728, rail and panel: 11, 10 and 09 opened by their address, 10 → 11 and 09 → 10 by Next, and after the window
grows and shrinks again; a sidebar the writer scrolled stays where it is. 09 draws a stub here).
t-offline-ok (Part 5b: the Offline box of 98c while the browser is offline, gone when it is back; Finish book off;
Copy still works; Run again and Retry wait for the connection, then read; Mark as OK writes the qc_dismissed row 07
reads and the note goes, a failed or offline press, or a book with its 500 marks, says so under the row; 200% at 1287 x 728, the text at 200% and
the zoom at 200% (643 x 364), rail and panel: no sideways scroll, nothing cut, the header does not overlap, rows read
label → value → action).
390 px is not tested: the book page is a desktop page (owner, Part 5b).
t-zip (Part 6: the Files card, a row per file with its name, pages or size, state and Open link; the Upload rows show
the real file names; the button's count, when it waits for the Print PDF or the cover, offline; the zip with 5 files
and with 3, also when another tab exports two more meanwhile; the step list, the status line, the focus, one download, nothing written; the copyright year of the export
record). t-zip-stop (Part 6: what ends a zip, with no download: the cover, the text or 10 changed meanwhile, also at
the last read just before it is saved; Stop; leaving 11; a cover picture that does not load, a failed check, other
pages than the record; the connection; then Try again). t-zip-same (Part 6: the same mock book exported by the real
08 panel and the real 09 dialog: Print PDF, EPUB and Kindle JPG have the same bytes in the zip, by SHA-256; the cover
PDF, which holds its own time and ID, the same size and page count; the metadata sheet is `metadataSheet()`).
These three and t-finish-done use `fixture-build.js` (a book that builds: text, 08 settings, a cover with a picture, a
zip reader) and the real page engine from `tests/browser/.cache` (run.sh fills and checks it).
t-finish (Part 7: "Finish this book?" and "This book can't be finished yet" of 98b with their exact words; focus in,
kept inside and given back, Escape, Cancel, the browser's Back; one read, one `complete_book` with this book's id
however often it is pressed, then one new read, the check on 11, "2 of 2 done", "Finished", the status line once; the
Open links; a refusal by the server, also when the read after it fails; Part 8a: a cover out of date in another tab,
or a failed read before Finish, sends no call; a failed call, a lost reply, offline, 10 unlocked meanwhile).
The mock's `complete_book` has the rule of 0026, and `store.hook` is the other tab.
t-finish-done (Part 7: the finished box of 98c with the kit, Copy, Files and one real zip under it; notes and errors
keep their box; Reopen book in 06, then finished again; 24 reasons at 5 sizes with 200%; the A+ card before its page is made).
t-aplus-card (v3 stage 3 Part 10: the A+ card's states, no page yet, pictures left, rules to fix, ready, a read that
failed; its one read is its own and 11 does not wait for it; the button opens `&step=11&view=aplus`; nothing written).
`t-shots-p10-aplus` is its pictures.
t-rail (the open step's row is in view) puts a stub in the place of 09. playwright-cli keeps an init script for as long
as the browser is open, so the stub acts only while a flag in sessionStorage is set, and t-rail takes the flag away at its
end, also after an error (v3 stage 3 Part 11a). A test that adds an init script must do the same.

The A+ Content page (v3 stage 3) has its own suite, `aplus`. Its mock has a book for 11 too (`store.d.pub`), so going back
to 11 is not a race. The files:
- The page: `t-page-first` (the first visit makes 5 pictures), `t-page-cards` (a card and its fields), `t-page-save` (save
  states, two tabs), `t-page-versions` (Earlier versions, marks), `t-page-remake` (the book changed), `t-page-remove`
  (Remove, no modules), `t-page-narrow` (900 wide, the keyboard), `t-nocover` (a book with no cover: the note, its line
  in the rules card, the link to 09; why a story picture cannot be made).
- The picture editor: `t-editor-open` (its frame, Back, Done), `t-editor-text`, `t-editor-bars`, `t-editor-layers`,
  `t-editor-panels`, `t-editor-save`, `t-editor-upload`, `t-editor-narrow` (900 wide, 44 px, the keyboard).
- Own pictures: `t-own-page` (a page of the book), `t-own-book` (the cover, About the author), `t-own-list` (from Uploads),
  `t-own-upload` (the ticks, the crop), `t-own-editor` (Upload in the editor), `t-own-keys`, `t-own-missing`, `t-own-fail`.
- Draft A+ words, with a mocked AI answer: `t-draft-run`, `t-draft-confirm`, `t-draft-notes`, `t-draft-save`,
  `t-draft-errors`, `t-draft-a11y`.
- The other modules: `t-mods-add`, `t-mods-kinds`, `t-mods-three`, `t-mods-tick`, `t-mods-900`.
- KDP's A+ rules and the zip: `t-rules`, `t-rules-mark`, `t-rules-go`; `t-download`, `t-download-stop`, `t-download-net`.
- The whole page: `t-head-back` (the header after "Book not found"), `t-leave` and `t-leave-tabs` (leaving with changes that
  are not saved), `t-safe` (markup in every text stays text; 44 px).
- Helpers: `mock.js`, `fixture-zip.js` (reads the zip). `t-templates-real.mjs` runs with node: it draws the 5 story pictures
  and compares them with the goldens (`harness.js`, `engine.html`, `tools/aplus-page.mjs`).
- Pictures, not checks: `t-shots-p5`, `t-shots-p6`, `t-shots-p7`, `t-shots-p8`, `t-shots-p9`, `t-shots-p10`,
  `t-shots-p12b`.
In a test of leaving, go into the page by 11's own button. The browser's Back out of the app opens the browser's real
"Leave site?" question, and that stops playwright-cli.
The cover suite has two files for A+: `t-aplus-use` (removing a picture that A+ uses) and `t-assets-full` (600 pictures).
The database: `supabase/tests/sql/t0043.sql`, `t0043_f8_nofn.sql`, `t0043_model.sql`, `t0043_up.sql`, `t0044.sql`, `t0044_up.sql`.
`t-shots-p4`, `t-shots-p5`, `t-shots-p6` and `t-shots-p7` are pictures, not checks (`tests/browser/shots/publish/p4-*`,
`p5-*`, `p6-*`, `p7-*`; Part 5b adds `p5-ready-view-*`, the window only, `p5-offline-*` and `p5-200-*`; `p6-card-*` is
the Files card alone; `p7-dialog-*` and `p7-card-*` are a dialog or a card alone).
In auto mode something stops the test browser about 30 s after it opens (Dec 15, the cause is not known). Close the
session before each file. A run that prints no PASS line is no result, never a pass. `run.sh` starts every file with no
steps sidebar stored and an empty sessionStorage, also when the file before it ended early. A test finds and reads in ONE
`page.evaluate` when the page may paint again: `$$eval` finds first and reads after (cover `t-palettes`). When HOME is not the owner's
home folder, set `PLAYWRIGHT_BROWSERS_PATH=/Users/adnan/Library/Caches/ms-playwright`, or no browser is found.
The E11 suites and `pen` share `tests/browser/shared/e11.js`
(a suite's `mock.js` that starts with `// shared: e11` gets it first); it serves the Books page,
Settings, the book page and the Export dialog, routes docx 9.5.1 to the cache and keeps every
downloaded Blob in `window.__blobs`. `t-export` covers 24b states 1 to 9 and the header entry,
opens the real download, and records the fixture cases through the dialog. `t-footer` checks the
name-only footer on four pages. `t-fix` (G5, design 22d) covers severity, the minor fold,
Keep as is and Undo, a kept gap (its check_at sent exactly as read, to the microsecond) and Fix
on Custom; `t-queue` the Fix major queue, every state from 6 to 10b. `t-selection` (G3 P9) makes Improve selections in the real editor across
bold, italic, list items, headings and a marker, the whole section (also with Ctrl+A), and right
after typing (the draft is saved first). Pipe it into the function's own rule:
`tests/browser/run.sh write t-selection.js | deno run tests/browser/write/selection-check.ts`
(one more PASS per case; exit 1 on a FAIL). `t-improve-end` checks where a selection ends: a whole paragraph or list item
above a heading, a list or bold words, with a real triple click and exactly selected, is sent alone. `t-timing` (G2) types 50 characters into a 16,000-word section at normal and 4x slower
CPU, with the Versions and the Checks tab open. It prints the time per keystroke as INFO lines
(never a pass or fail) and checks only that the typing arrives and the panel stays right. The write
mock answers Generate section through the page's own `fetch` with a stream
the test drives (`window.__gen.send(event, data)`), because `route.fulfill`
sends a body all at once. Improve (E10.3) goes the same way so Cancel can
abort it: the test answers each request with `window.__imp.reply(status,
body)`, and the mock's `apply_suggestion` runs the checks of 0021. The AI
section check (E10.4) is answered the same way: `window.__chk.reply(status,
body)`; `__store.checks` holds the saved checks, `__store.research` the
Research rows, `__store.penVoice` the pen voice, and `__store.timeline` the
times of version and draft writes (to check that autosave waits). The runner caches supabase-js (checked
against the app's SRI hash), docx 9.5.1 (checked against the SRI in `js/export-dialog.js`) and two old file versions from git in
`tests/browser/.cache/`. Screenshots go to `tests/browser/shots/`. Both
folders are ignored by git.

A test must not end with unsaved typing: the page then asks "Leave site?" on
the next navigation, and playwright-cli stops at that prompt (the run prints
nothing). The same holds while Generate is writing: a Generate test ends its
run first. If that happens, close the session: `playwright-cli -s=kdp-<suite> close`.

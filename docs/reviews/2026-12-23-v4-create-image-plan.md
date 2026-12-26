# v4 "Create image" in 06 Write, stage 1 (Diagram + Infographic): plan

Approved by the owner on Dec 23, 2026, with the answers to Q1 to Q9.

## Context
The owner wants figures inside chapters: diagrams and small infographics made from the author's own text, checked by the author, then printed in the book. Today a section holds text only, and about 25 places read that text. The risk is not the drawing. It is a figure that gets counted as words, sent to the AI, lost in an edit, or printed as code. So the plan starts with the format and the readers.
Designs: 100 to 100d, and card S14 on 101 (hashes: `docs/reviews/v4-create-image-design.sha256`). Stage 2 (pictures, S25, the rest of 101 to 103) gets no code here, only room in the format.
Base: main `5fd564a`. Functions tree `91611c63`. Next migration: 0045.

## Decisions

**1. Format: one line, its own paragraph, no spaces:** `{{figure:<origin>.<base64url of JSON>}}`
Origin is one letter SQL can count: `a` = AI suggested the words, `m` = made by hand. It stays `a` after edits. Stage 2 adds its own letter for AI pictures.
JSON: `{v:1, kind:"drawing", type, items, caption, alt}`. Stage 2 adds `kind:"picture"` with an asset id. At most 8,000 characters.

| | One line, base64url (**chosen**) | Fenced block with JSON | One line, readable JSON or HTML comment |
|---|---|---|---|
| Cut at 100,000 (`write_cut` 0023:32, `cutText` section_write.ts:479) | kept or dropped whole (no spaces) | can be cut in half | can be cut at a space |
| `normalize`, `fromDom`, `*` and marker escapes (markdown-lite.js) | nothing to change | many lines to protect | `*`, `--`, spaces break it |
| Live HTML or Typst | not possible: only A-Z a-z 0-9 - _ . | must be escaped everywhere | must be escaped everywhere |
| Readable in the database | no | yes | yes |

No square brackets, because blank-rules.js:29 and the link rule read them. A token we cannot read (other `v`, `kind` or broken) shows a gray "This figure can't be shown" box, is kept byte for byte, and is left out of the files with a 07 row.

**2. One shared file, `js/shared/figures.js` (`kdpFigures`):** find, decode with a strict whitelist, encode, `mask` (same length in spaces, so every offset stays right, as qc-rules.js:123 does; **browser code that needs offsets only**), `drop` (the line and one blank line go; **every AI prompt uses this**), count, `fits(type)`, limits, numbering. A Deno twin sits in `generate/lib/figures.ts`, with a parity test.

**3. One drawing source, `js/figures/layout.js`:** figure + width + font widths → a list of simple shapes in points (rect, line, polygon, circle, icon path, one text line). Three small painters use it: SVG (screen), canvas (PNG), native Typst shapes and text (print).
- Not SVG inside Typst: Typst 0.14 takes SVG, but how our web engine picks the book font for SVG text is not proven. Native text uses the fonts it already has, and stays real text. The figure gets Typst's `alt`.
- Font widths come from the TTF bytes that font-cmap.js:25 already parses (add `hmtx`). Arrows are drawn as shapes, because a book font may lack them.
- PNG: canvas, written by 09's PNG writer (js/cover/export.js:167, RGB, no transparent areas, 300 DPI), moved to `js/shared/png.js`.
- **Two layouts from the same source:**

| | Print layout (Print PDF and DOCX) | Narrow layout (Kindle PNG) |
|---|---|---|
| Width | the text width of the trim (3.75 in at 5 x 8) | 360 units, drawn at 4x = 1,440 px |
| Labels | 9 pt, down to 7 pt, never less | 16 units, never under 14 |
| Direction | rows that wrap | Steps, Cycle and Timeline go down the page; Tree is an indented list; Matrix, Pyramid and Venn keep their shape; Comparison is an HTML table in the EPUB, not a PNG (Q8) |
| Tallest | half a page, then up to one full page (Q5) | 1.6 x the width (1,440 x 2,304 px) |

  How the narrow one reads: the EPUB shows it at 100% of the text width (KDP: "at least 80% width of the screen"). On a phone with a text column of about 340 px, labels show at about 15 px (never under 13), close to normal body text at 16 px. The height cap keeps it on one phone screen, because a taller picture would be shrunk to fit. These are calculations, not measurements; STOP 3 shows it at phone size, and Part 10 opens it in Kindle Previewer (owner, if installed). The caption is real HTML text, as KDP asks.
- **KDP's print rules, held by tests in Parts 3 and 8** (kdp.amazon.com/en_US/help/topic/G201857950, read Dec 23):
  - Lines: "give the lines a minimum thickness/weight of 0.75 point or 0.01" (0.3 mm)." So every line is at least 0.75 pt.
  - Text: "Minimum font size: 7 points". The floor is 7 pt after the 1.1 scale of the large trims.
  - Gray: "we recommend a minimum grayscale fill of 10%." So no fill between white and 10%.
  - "Flatten transparent objects": Venn overlaps are drawn as solid shapes, never see-through.

**4. Undo:** the figure is `<div contenteditable="false" data-fig="…">`. Its drawing sits in a shadow root, so the editor's HTML holds only the token and Chrome has no `<svg>` to split (the trap noted at book-write.js:1019-1053). Insert, Edit and Remove are each one `execCommand`. Undo brings back the element, and an observer draws it again. **Not proven yet:** Part 6 starts with a trial in Chrome and Safari's engine.
- **Copy and cut** write two things: the caption as plain text (for Word or mail) and our own clipboard type with the figure (for NicheInk). Today's paste takes plain text only (book-write.js:1799), so without this a cut and paste would lose the figure. Paste reads our type through the same whitelist and stops at 5 figures.
- **Drag:** a figure cannot be dragged. Text dropped on a figure is refused and nothing changes.

**4b. Where a figure goes.** Always between blocks, never inside one.

| Place | Insert (from selected text) | Toolbar "Insert figure" (cursor) |
|---|---|---|
| Paragraph | under the last selected paragraph | under the cursor's paragraph, which is not split |
| List item | under the whole list (inside it would split the list, and a numbered list would start again at 1) | the same |
| Heading | **above** it, under the last selected paragraph or list, because the heading opens the next topic. Only headings selected: under the last one | under the heading |
| Right before another figure | between the text and that figure; the new one takes the lower number | figure selected: under it |
| Empty line, empty section, or no cursor | does not happen | in the empty line; else at the end of the section |

After Insert there is always a line under the figure to type in. The place is kept while the card is open and found again before Insert, as Improve does (`locate`, write-improve.js:188). If it is gone, nothing is inserted and the card says so.

**5. AI stage `figure_suggest`** (Sonnet 5.5, not streamed, JSON schema, no thinking up front):
- Input: `{stage, bookId, sectionId, selection, before, after, family, type|"auto"}`. The server runs `selectionInText` (section_improve.ts:70), at least 2 sentences, at most 1,500 words, and the locks and monthly limits of `section_improve` (stages.ts:352).
- The prompt holds the passage, the chapter title and the section title. Nothing else.
- Output: `{fits, type, items, caption, alt}`. `fits:false` is a valid, counted answer ("Your text does not list steps…"). A wrong form is `ai_bad_shape`: not shown, not counted.
- Our code checks labels and numbers against the passage and Research (`claimNumbers`/`haveOf`, numbers.ts). In a figure every number counts, not only "claim" numbers.
- **Cost:** $2 in and $10 out per million (Anthropic's price page, same as usage-rules.js:40). Estimate: 150 words = about 1,400 in + 300 out = $0.006. 1,500 words = about 3,800 in + 450 out = $0.012. The design's **"about 1 cent" is right**. With `max_tokens` 1,200 the most is $0.02. Part 10 measures it.

**6. 10 Metadata's AI answers.** KDP (help/topic/G200672390): AI-generated is "text, images, or translations created by an AI-based tool", "even if you applied substantial edits afterwards", and images "include cover and interior images and artwork". **KDP does not say what a diagram is when AI suggests the words and normal code draws it.** The owner chose the careful reading (Q9):
- **AI_IMAGES: None** for these figures. No AI tool makes the picture. (Stage 2 pictures will count.)
- **AI_TEXT: "Some sections"**: AI wrote the caption, the alt text and the short labels. Figures made with Start empty do not count.
- The author still gives the answer. Change: `metadata_json` gains `ai.figures_ai`, the figures with origin `a` in the current text (0045, Part 1). `aiSuggestion` (metadata-rules.js:541) adds "2 figures" to its line, and book-metadata.js adds a hint: "NicheInk drew these figures. AI suggested their words. KDP does not name this case." (Part 7).

## Find-out: who reads or writes section text, and what a figure does today

| Reader or writer | Today with a figure line | Change |
|---|---|---|
| Editor: `toHtml`, `fromDom`, `fromDomMap`, `normalize`, `toPlain` (markdown-lite.js) | shows the code as text, saves it back unchanged | a block of its own, 1 position, like the Verify pill |
| Autosave, drafts, versions, Restore (book-write.js:100-260, :424, :490; 0041:25; 0020:221) | kept byte for byte | none |
| Compare (book-write.js:1688-1709) | shows the code | caption and labels as words |
| Copy, paste, drop (book-write.js:1796) | plain text only | see "Undo": our own clipboard type; a pasted token is checked like any other |
| Word count: `md_word_count` (0020:172), word-budget.js:86, `mdWords` (section_write.ts:73) | **1 word too many** | leave the line out |
| **`write_join` (0020:287)** | **glues Generate's new text onto a figure at the end of the text, which breaks it** | a figure line ends a paragraph |
| `text_is_blank` (0019:30), `write_cut` | right as they are | none |
| Improve (write-improve.js:140-186, :542, :690) | a selection over a figure sends it to the AI and **can lose it** | see "Improve and Generate" |
| `apply_suggestion` (0021:195) | text outside the selection stays | none |
| Generate (section_write.ts:361: own text, previous section, `bookSoFar`) | the code goes into the prompt | drop figures from every prompt text |
| `endsMidSentence` (section_write.ts:260, text-checks.js:171) | says "ends mid-sentence" | server: drop; browser: mask |
| AI section check, promise check (section_check.ts:202, promise_check.ts:154) | the code goes into the prompt | **drop** the figure; `findQuote` (:218) still searches the stored text, so quotes place |
| Their cache keys, 07's keys, 08's `format_key` | use version ids, so a new version makes them out of date | none |
| 06 Checks and 07 (text-checks.js, qc-rules.js:123) | long word, wrong rows | mask, plus the figure rows |
| 08 print, EPUB, DOCX, Markdown (md2typst.js, epub.js:491, export-build.js:75, :237) | **prints the code** | draw it (Part 8) |
| Glyph check (font-cmap.js:120), Kindle notes (kindle-warnings.js:35) | reads the code | read the labels; skip |
| 11 zip and A+ page picture (made by js/format/build.js) | follow 08 | none |
| 10 Metadata, A+ words | do not read section text | 10: one more count (decision 6); A+ none |
| Page counts in 08 | come from the made PDF | right by themselves |

**Improve and Generate.** A selection that touches a figure turns the actions off: "Your selection has a figure. Select the text above or below it." The `before` and `after` context stops at a figure, so the server's place check still holds; the server also drops any figure from them before the prompt. A token written by the AI is removed from every reply. Generate only adds text after what is there, so figures stay.

**0045 word count, exact change:** in front of today's expression, `t` becomes `regexp_replace(coalesce(t,''), '^[ \t]*\{\{figure:[a-z]\.[A-Za-z0-9_-]+\}\}[ \t]*$', '', 'gn')`. **Proof:** with no figure line nothing matches, so the old expression gets the same input and gives the same count. Tested old against new on the whole word-count corpus in SQL, JS and Deno. Saved counts are not touched.

**Stored figure numbers: none.** Chapter figures are "Figure <chapter>.<n>". 06 needs counts for the other sections, so `outline_json` (0018:633) gains `figures` and `draft_figures`. Files number with `fileNumber`, as "Chapter N" already does.

## Must stay equal for books with no figure
The 3 print fingerprints (`6c329ff7`, `5979bce3`, `818d16ad`; checked Dec 23, all equal), golden-group-a.json, 09's goldens, the EPUB and DOCX parity tests, md-grammar.test.js, the `generate` snapshots of all old stages, limits-parity, and every old browser count.
Baseline: browser 8,313 / 0 in 218 files, Deno `tests/` 2,832, `generate` 595, `stock` 154, SQL 5,101. These come from the stage 3 reports, not from a new run. Part 1 runs Deno and SQL again before any change.

## Security
- Labels, caption and alt are plain text: control characters removed, length limits, set by `textContent` or escaped. Never `innerHTML`.
- SVG is built by `createElementNS` from numbers and our own paths. No SVG or HTML is ever read from stored text or from the AI. Icons are stored by name and looked up in 09's set (js/cover/icon-set.js).
- Typst gets text only through `str()` (md2typst.js). EPUB alt text goes through its XML escape.
- The browser can save any text (`save_version`), so every reader decodes with the whitelist and trusts nothing.
- The passage goes to the AI as data (`asData`), and the reply is checked by our code. The SQL pattern is linear (no slow regex).

## Parts (each ends with a STOP and no commit before Claude chat's review)

**Part 1. Migration 0045.** `md_word_count`, `md_figure_count` (new), `write_join`, `outline_json`, `metadata_json` (`figures_ai`), `qc_rule_ok` and the `qc_dismissed` check with the new rule ids. Files: `supabase/migrations/0045_figures.sql`, a new SQL test, `tests/word-count.test.js`. Risk: a changed count; covered by the proof above.
**Proof that today's live app (main `5fd564a`) and generate 49 (tree `91611c63`) work the same:** (a) every replaced function runs old and new on the same rows: equal, apart from the 3 new keys (`figures`, `draft_figures`, `figures_ai`); (b) all SQL tests of 0044 pass unchanged; (c) main's own code, unchanged, passes its `generate` tests and its write, outline, metadata, publish and aplus suites with the 3 keys added to the mocks. Claude chat applies it on "apply", after a security read. **STOP 1.**

**Part 2. Format and rules.** `js/shared/figures.js`; markdown-lite.js; word-budget.js; masks in sentences.js, text-checks.js and qc-rules.js. Tests: round trip, broken and hostile tokens, offsets, the 100,000 limit, old versions. Risk: markdown-lite.js is under everything; its old tests must pass unchanged. **STOP 2.**

**Part 3. Drawing code.** `js/figures/layout.js`, `paint-svg.js`, `paint-canvas.js`, `paint-typst.js`, `icons.js`, `js/shared/png.js`. All 11 types, 4 styles, all trims, longest labels. Both layouts. Tests: nothing overlaps or leaves the box, black and gray only, same input gives the same shapes; KDP's rules (lines, 7 pt, 10%, nothing see-through); the longest labels of every type fit one full page at 5 x 8. A picture sheet for the owner's eyes, print and phone size. Risk: long labels on a 5 x 8 page (Q5).
Tests also prove that the longest labels of every type, at its full limit, stay inside the NARROW layout's height cap with labels never under 14 units. **STOP 3.**

**Part 4. AI stage.** `generate/lib/figures.ts`, `figure_suggest.ts`, limits.ts, stages.ts, figures dropped in the Write, Improve, Check and Promise prompts, usage-rules.js (the stage's name), limits-parity. Tests: lib and handler files, new snapshots only added; no prompt ever holds `{{figure:` or a run of spaces in its place; **a quote right before and right after a figure is found in the stored text, in both checks**. A quote that runs across a figure is not found, so that finding is left out, as for any quote that does not match today. Risk: old prompts change; the snapshots prove they do not. **No deploy here: Parts 5 to 9 use mocks. STOP 4.**

**Part 5. Panels and result card (S1 to S6, S8 to S10, S13, S14).** `js/figures/panel.js`, `card.js`, `css/figures.css`, write-improve.js:465, the toolbar (book-write.js:1300). Every state of 100d. Insert stays off until Part 6. Tests: `tests/browser/write/t-fig-*.js`, keyboard, 900 px, 200% text. **STOP 5.**

**Part 6. Figure in the editor (S7).** First the trial, shown to the owner as a pass or fail table for Chrome and Safari's engine: one Undo and Redo for Insert, Edit and Remove; copy, cut and paste of a figure (alone, inside selected text, in another section); selecting text with the mouse across a figure; dropping text on a figure. Then `js/figures/editor-figure.js` and book-write.js: Insert, Edit, Remove, numbering, Compare, Improve off on a figure. Tests: one Undo each, every row of table 4b, typing and Backspace around a figure, two tabs, Restore, Generate after a figure. Risk: the highest of all Parts. If the trial fails, the fallback is our own undo step for figures only. **STOP 6.**

**Part 7. 07 rows (S12).** Rules `figure_no_source`, `figure_empty_label`, `figure_alt`, `figure_label_long`, `figure_many`, `figure_unreadable`. qc-rules.js, book-qc.js, write-qc.js ("Open in 06" selects the figure). Warnings only. Also 10's AI line and hint (decision 6): metadata-rules.js, book-metadata.js. **STOP 7.**

**Part 8. Outputs (S11).** md2typst.js and book.typ (a figure keeps with its caption), epub.js and build.js (PNGs made first, then the zip; Comparison as a real HTML table, Q8), epub-check.js (every picture is in the list, is a real PNG, has alt text), kindle-preview.js, export-build.js (DOCX picture with alt text for all types; Markdown "Figure 1.1: caption" and alt), font-cmap.js. pdf-check.js needs no picture rule, because print stays vector; a new test reads the made PDF with `inspect` (pdf-check.js:27): no image, no color, nothing see-through, no line under 0.75 pt, no text under 7 pt, no fill under 10%. DOCX uses the print layout, EPUB the narrow one. EPUBCheck 5.4.0 on a book with all 11 types.
08's Kindle preview shows Comparison as the same HTML table as the EPUB, with header cells (`th`, `scope`). If a 4 x 6 table is too wide for a phone, STOP 8 shows how it reads. **STOP 8. Nothing merges before this.**

**Part 9. Full proof and security.** All suites, all byte proofs, security review, docs (CLAUDE.md, tests/README.md). Safari: Open in 06 on a figure row. **STOP 9.**

**Part 10. Deploy, then live check.** The one `generate` deploy, by Claude chat on the owner's word. Today's app keeps working with it: the stage is new, and old prompts are equal by snapshot. Then: test account only, a named test book, never 919ca117, AI cap of 5 calls, write allow-list. Measures the real cost. **STOP 10**, then push and merge on the owner's word.

**Going back:** after figures are saved in a book, an older app version would print their code. So after the merge we fix forward and do not roll back the app.

## Owner's answers (Dec 23): Q1 to Q9 all as advised
1. **What the AI reads.** An exception to CLAUDE.md §5, as for the back blurb: a figure only reshapes words the author already wrote, so it reads no Brief and no Positioning. The Positioning must still be locked.
2. **Research numbers.** The AI does not get the Research. Our code uses it to check numbers, and the author can type a number from it into a label.
3. **Introduction and Conclusion.** Figures are allowed there, as "Figure 1", "Figure 2", counted across both.
4. **Mark as OK in 07.** Yes for no source, long label and more than 5 figures. No for empty label, missing alt text and a figure that can't be read.
5. **When labels are too long for half a page.** Boxes wrap into rows, type goes from 9 down to 7 pt, and only then may the figure pass half a page. A figure is never taller than one full page.
6. **Kindle.** Steps go down the page, and Timeline too.
7. **Font in 06.** 06 shows figures in the editor's own serif font, and 08 shows the exact one.
8. **Comparison table on Kindle.** A real HTML table in the EPUB, for Comparison only. The other types stay PNG, and DOCX stays PNG for all. KDP: "Amazon recommends using HTML <table> layouts for tabular content and not rendering tables as images" (help/topic/GZ8BAXASXKB5JVML).
9. **AI words in a figure.** The careful reading in decision 6: Text "Some sections", Images "None". The author can still change both.

## Decided at STOP 2 (Dec 23)
- **Infographic limits (owner: yes).** Bar chart 2 to 8 bars, one unit, 0 to 1,000,000,000, 2 decimals, no negative values. Key numbers 1 to 4, value 12 characters. Icon list 2 to 6.
- **Label cap (owner: yes).** 07 warns above 40, 80 is the most.
- **Part 3:** prove 80-character labels in every type, above all Venn, Pyramid and Cycle. If a type cannot hold them, lower its cap before the merge.
- **Part 5:** the card stops at 80 and says so, never cuts silently. It has words for the "size" error (over 8,000 characters).
- **Part 6:** Compare shows a change of only the alt text or only the figure type. Today it says "No changes: the texts are the same."
- **Later (low, older than v4):** the `js/word-budget.js` count differs from SQL when a text holds `\r`, U+2028 or U+2029 before a list or heading mark.

## Decided at STOP 3a (Dec 23)
- **The look (owner: yes).** The owner approved all 11 types on the picture sheet (`docs/reviews/v4-create-image/part3a/`).
- **80 characters** fit in every type with real sentences. No limit changes.
- **Too tall:** no new 07 rule and no migration. In English only labels over 40 characters can get there, and `figure_label_long` already warns.
  - Part 5: the card says it too.
  - Part 8: the Kindle picture may be taller than 576 units. In print, 08's Ready box names the figure, and the PDF is not built until its words are shorter.
- **Width in 06:** the layout uses the book's trim, drawn so that 9 pt is 14 px (5 x 8 = 420 px, 6 x 9 = 532 px, large trims = 616 px), and never wider than the text column.
- **Part 5:** the card waits a moment after typing before it draws again.
- **Later (low):** the speed test in `tests/text-checks.test.js` depends on the load of the Mac.

## Decided at STOP 3b (Dec 23)
- **The painters:** PDF, PNG and SVG show the same picture for all 11 types. 09 and A+ PNG files: 13 of 13 byte-equal, old code against new.
- **Letters the book font lacks** (emoji, Arabic) print as empty boxes.
  - Part 7: 07's own rules `emoji` and `missing_char` also read figure labels and captions (no new rule, no migration).
  - Part 8: 08's missing letters check reads them too.
- **Emoji** stay coloured in the PNG.
- **Part 8:** a set space above the figure and between the figure and its caption. Caption in italic, as in design 100c.
- **Before Part 9:** fix the unstable `tests/browser/cover/t-palettes.js` as a small job.

## Decided at STOP 4 (Dec 23)
- **What the AI reads:** only the passage and the two titles. `before` and `after` are for the place check only.
- **Numbers:** a number with no source is reported with its place, never removed. A number in a sentence marked [Verify: no source] is no source. Numbers in the titles are no source. Units are not compared.
- **Names** never refuse a figure (measured: 9 right, 7 wrong, 4 missed).
- **No base version check** in `figure_suggest`, because nothing is saved.
- **Improve:** `section_improve` refuses a passage with a figure (`selection_has_figure`, 422, before the AI call).
- **Settings names:** "Create image" and "images".
- **Early deploy, on the owner's word:** `generate` platform 50 from 2bbd4a3, and an early live test (`docs/reviews/2026-12-23-v4-figure-early-test.md`). Part 10 still has its own deploy.

## Decided after the early test (Dec 23)
- **Icons:** the AI writes the label first, then an icon that shows what the label means. No icon ("") is better than a poor match.
- **Stray code:** our code takes off closing `]` and `}` at the end of a text when nothing in that text opened them. "[a]" and "{x}" stay.
- **Slash:** "4 / 6" with a space is two numbers. "1/2", "3/4" and "24/7" without spaces stay one number. The same in both number files.
- **Key numbers:** "about", "at least" and "or more" stay with the number, no total the passage does not give, one number for each value ("3 in 4" is one).
- **Icon labels:** when the passage gives each thing a time, a place or a reason, the label keeps it, within its length.
- **Caption:** no period at the end.

## Decided after the second test (Dec 23)
- **Result:** good enough for Part 5. The report is `docs/reviews/2026-12-23-v4-figure-early-test.md`.
- **A total the passage does not give** ("3 min") is accepted: the author reads the card before Insert. Units stay not compared.
- **Part 5:** more nouns in the count rule, in both number files (techniques, practices, methods, exercises, habits, tips). One entry is easy to delete in the card.
- **Part 6, with the part_improve refusal:** prompt lines: a tree has no root and the joining idea goes in the caption; keep what a number counts; do not leave out a main number. Deployed in Part 10.
- **Part 7:** a higher warning length for Comparison cells than 40.
- **Part 10:** first real calls for matrix, pyramid, venn and bars with amounts.

## Built in Part 5a (Dec 24)
- **Files:** `js/figures/panel.js` (rules and panel), `js/figures/card.js` (simple card), `css/figures.css`. `write-improve.js` makes the panel, because it holds the selection, the hint line and the gates.
- **Place:** beside the menu when the editor card has room for both (at 1440 the menu moves left for it), else in its place. With too little height the type tiles get smaller and the empty box of the working state goes, then the panel scrolls. The card's buttons stay at the bottom.
- **One at a time:** a running call, an answer or the card turns Improve and Insert figure off ("Finish or cancel the figure first."). A press outside closes only the rows and the types. Generate is not blocked: a new text drops the figure, without a question.
- **Cancel, Back or Esc while it works:** back to the types, with "If the AI had already finished, this call may still count."
- **Typing** keeps a running call and the card. The passage is found again by its place, else by its only exact copy. If it is gone, no call is made.
- **"Not charged"** only for `ai_unavailable`, `ai_stopped`, `ai_declined` and `ai_bad_shape`. A figure that fails our own check makes no promise.
- **"Let AI pick"** has no Start empty, so its lines say "To start empty, pick a type." It is not in the toolbar's panel, which has no text.
- **The month** is read each time the panel opens from the menu, and after a call.
- **Card entry for 5b:** `open({ figure, numbers, origin, place })`. `place` is `{ from: 'selection', start, end, text }` or `{ from: 'cursor', at }`, `at` null when there is no cursor.
- **Count rule:** techniques, practices, methods, exercises, habits and tips are in both number files. The server's copy needs a deploy.

## Decided at STOP 5a (Dec 24)
- **Toolbar** 20 px taller at 1287 x 728: fine, 06 stays one screen.
- **S5 words** "until you press Insert" stay. Nothing merges before Insert exists.
- **5b:** ask before a paid answer or typed labels are lost (Back, Esc, another section, Generate, leaving 06).
- **5b:** when the panel does not fit the editor card, it may use the window's height, as the Improve menu does. At 900 px with a short section Suggest and Start empty must show without a scroll.
- **5b:** tidy `menu &&!document` in write-improve.js.
- **Part 6 trial:** Safari too.

## Built in Part 5b (Dec 24)
- **Files:** `js/figures/card.js` (the card), `js/figures/card-rules.js` (`kdpFigureCardRules`, pure: names, limits, add and remove, type switch, `insertOff`, work, Research text, `placeLabel`). `book.html` also loads `js/shared/figure-numbers.js`.
- **Too long:** what fits is kept, and the line says "Too long: 80 characters at most. The rest was left out." The same for every field. The words that stood there before stay; only the new part is shortened.
- **Type switch:** a type is off only when the labels do not all fit. Times, table cells and tree groups have no place in most types, so a line says they come back with their type. Entries keep an id, so they come back to the right label, also after that label was edited.
- **Alt text:** "Check the alt text: the figure changed." goes when the author types in the alt text.
- **Numbers:** at open the server's list. After an edit our own check, with 02 Research read once a card. While Research is on its way it says "Checking the numbers against 02 Research…" and guesses nothing. "Remove this number" is on the line of its number; at the type's minimum it goes to the field. "OK" lines only for a value of Key numbers and a number of a Bar chart. A number with no source always has its line, also in a label, the unit, the caption and the alt text.
- **Bar numbers:** a blank one draws as 0 and keeps Insert off. A wrong one says why, and the picture waits.
- **Too tall:** the picture still shows, with the two longest labels by name. A figure in a 6 x 9 book does not get there; a 5 x 8 book with wide letters does.
- **Picture size:** 9 pt shows as 14 px, smaller when the window is low, so that a field shows too.
- **Questions:** Close, Leave, Go on without the figure, Stop the AI, Try again, Go on without your figure (Pick another type and Start empty after Try again). Generate and Restore ask through `imp.replaceText(run)`. Closing the browser tab asks nothing, as Improve today.
- **Text from outside:** the card goes, with an amber note on the page and an announcement. When only the page around the same text is drawn again, the card stays.
- **Try again** with the month used up or the passage gone: said in the card, the figure stays. A call that started keeps the whole figure before it until the picture of a new one is drawn. Cancel, Back and Esc bring it back at once, with "Stopped. If the AI had already finished, this call may still count." An error and "does not fit" have "Back to my figure" first, in the place of Cancel.
- **For Part 6:** `value()` gives `{ figure, off }`; `open({ figure, mode: 'edit', number: 'Figure 1.1' })` is S8. Take the line "comes in the next build step" out.

## Decided at STOP 5b (Dec 24)
- **Type switch** stays as built: times, table cells and tree groups hide with a line and come back with their type.
- **Try again** keeps the figure before it until a new one comes.
- **OK lines** only for values. A number with no source always shows.
- **Generate chapter** may close the figure before its own dialog: the author said yes.
- **CLAUDE.md section 9** gets its js/figures row in Part 9.
- **Part 6:** S8 is placed like the other cards (one whole field visible at 1287 x 728 and 900); the line "comes in the next build step" goes out.
- **Part 6: Try again** sends the type shown in the card when the author switched it. If not switched, it sends the first choice again, also "Let AI pick".

## Decided at STOP 6a (Dec 24)
The trial: `docs/reviews/2026-12-24-v4-figure-editor-trial.md`. "Section 8" below is its list of today's bugs.
- **Way C** (the owner's choice): our own block change, plus a number typed in a hidden box, so the browser keeps the order. A is out (wrong text). B is out (Safari's Edit menu Undo is not reached).
- **Three holes in the trial's way C,** found by reading the code. 6b1 closes each one, with a test that fails first:
  - a. The number does not go into the hidden box (`execCommand` gives false, or the box does not hold the new number), but the step is still counted.
  - b. Our block change fails after the number went in, so the box and the list of steps disagree.
  - c. Undo or Redo of a figure step while the section is read only (Final, being written, open in another tab) must change nothing.
- **S7:** buttons 44 px, the drawing at book size, the figure moves down when it is selected, as in the design.
- **6b1:** the figure element, way C, keys, mouse, clipboard, drop, Insert, Remove, numbering, Improve's answer with more than one paragraph as our own step (section 8, bug 3), bugs 1 and 2 of section 8, the 79 cases for Chromium and real Safari, the random test with a fixed seed.
- **6b2:** the edit card S8 with Save, Try again sends the card's type when the author switched it, Compare shows a change of only alt text or type, Improve off on a figure, bug 6 (toolbar jump at 1440 px), the server bundle (part_improve refuses a figure, the 3 prompt lines). No deploy before Part 10.
- **By hand before Part 6 is done:** Arabic and Japanese beside a figure in Safari, Undo and Redo from Safari's Edit menu, one VoiceOver check of the hidden box.
- **Later list:** bugs 4, 5, 7 and 8 of section 8.

## Built in Part 6b1 (Dec 24)
- **Files:** `js/figures/editor-figure.js` (`kdpFigureElement`: the element, its drawing, the S7 look, table 4b), `js/figures/editor-steps.js` (`kdpFigureSteps`: way C), `js/figures/editor-rules.js` (`kdpFigureRules`: keys, mouse, clipboard, drop). `book-write.js` makes them for each editor in `bindFigures` and ends them in `dropFigures`.
- **The element** holds only its token, as an attribute. Drawing, "Figure 1.1 · caption", Edit and Remove are in its shadow root, styled through `::part()` in `css/figures.css`.
- **The hidden box** (`.fig-steps`) exists only after the first step in a section. Every attempt types a number that was never used before, and a map says how many steps each number stands for. That closes holes a and b: a failed attempt stands for "no new step".
  - Left over from b: the failed number stays in the browser's own list, so one Undo press may do nothing. The text is right.
- **Hole c:** Undo and Redo do nothing while the section is held or read only. Cmd+Z is stopped before the browser uses a step up. For the Edit menu, the number is put back with the opposite command.
- **Loose text:** Chromium's own "List" off leaves words with no paragraph around them. Our steps take such words as one block, so they are never split or lost.
- **Steps start new:** with each new editor element (another section, Restore, the end of Generate, a text from another tab, the pen name bio, a reload of the page) and, on the same element, after Improve's fallback and after the epigraph limit.
- **Improve with more than one paragraph** is one step of ours, so one Undo takes it back. When the text reads back different, `innerHTML` is still used, and the steps start new.
- **Bugs 1 and 2:** a join at a paragraph with a Verify mark is a step of ours, in both browsers, also with no figure.
- **Undo fix (second round):** Backspace, Delete, cut, typing, Enter and paste are a step of ours, also with no figure, when the selection covers more than one line and what stays of its last line starts with a Verify mark. The browser's own delete there could not be undone. It is an old bug: it also happens with no figure and before this part.
- **List and Heading over a Verify mark (second round, found in Safari):** they are ours, also with no figure, in these cases only. List: more than one line with a mark in one of them, or the cursor in a list item with a mark. Heading: more than one line with a mark in one of them, not all of them list items. Safari's own List deleted the author's words or the mark there. Also an old bug. Bold, Italic, Clear, and every line with no mark stay with the browser.
- **Insert** checks again at the press. When its place is gone, the card says so and stays; the author clicks in the text and presses Insert again, and the cursor is the place. A second press within 600 ms does nothing.
- **A book part** gets a copied figure as its words, with "Figures go in chapters only."
- **Outside the editor** (the Generate box, a kept text, the AI draft of a book part) `toHtml(md, { figures: 'words' })` shows "Figure · caption".
- **No rule for a drag from below:** no test needs it.
- **Improve on a selection with a figure** is refused before any call, with today's words. A last guard in Accept keeps every figure.
- **Real Safari:** `tests/safari/` has its own runner and README. It is never in a sweep.
  - **Run on the final code (Dec 24, Safari 27.3):** 160 of 167 cases pass, none fail, and 7 cannot run there (an input method: they are in the hand test). 280 random actions with two seeds gave no wrong text and no failed Undo or Redo. The cases of bugs 1 and 3: 0 of 10 before, 10 of 10 after. At 99,000 characters a key press takes 7 to 8 ms, and Insert, Undo, Redo and Remove take about 50 ms (`v4-create-image/part6b1/safari.txt`, `random-safari.txt`).
- **Chromium:** all 167 cases pass, and 4,000 random actions with four seeds gave no wrong text and no failed Undo or Redo (`v4-create-image/part6b1/random-chromium.txt`).
- **Old bugs found, not changed** (a section with no figure must behave as today):
  - **First:** Improve on a whole paragraph above a list or heading also takes the next line. **Done Dec 26** (`mdEnd` in `js/markdown-lite.js`, `write/t-improve-end`).
  - Chromium's "List" drops a Verify mark that is alone in its paragraph.
  - "Heading" over several lines with no mark puts them in one heading and can change their order, in both browsers.
  - "Clear" over a list and paragraphs can change their order, in both browsers.
  - Up and Down pass a figure without selecting it or saying it.
  - Undo in a locked section with no figure uses up the browser's step. With a figure, Cmd+Z is safe, but Edit › Undo in the menu still does it when the last change was normal typing.
  - At 900 x 728 the text area of 06 is only 59 px high, so a figure cannot be seen whole there.
- **Small gap of this part, not changed:** the card checks the numbers 250 ms after the last key. When Insert is pressed and refused in that time, a screen reader can hear the number line in place of the reason. The reason still stands in the card. (One check of `t-fig-ed-refuse.js` failed once because of this.)

## Built in Part 6b2 (Dec 25)
- **Edit (S8):** Edit on a figure opens the same card, "Edit figure 1.1": type, labels, caption, alt text, Save, Cancel. No AI. `write-improve.js` has `openEdit` and `saveFigure`, `editor-steps.js` makes the one Undo step (`edit`), `panel.js` has `openEdit`.
  - **The figure is its element, not its words.** The card remembers the element it was opened for. With two equal figures the other one is never changed. When the page draws the editor again with the same text, the figure at the same place is followed.
  - **Save checks again at the press.** Three different answers: the figure was removed or changed (Undo in the text brings it back, then Save works), another text came (copy what you need), or it did not go in. The card stays with everything in it.
  - **Another tab saved another text while the card has changes:** the card stays open, because the author's words are only there. With no change it closes.
  - No step when nothing changed. The letter a or m stays. Save is a normal draft save, no version.
  - **The numbers stand under the fields in Edit, not over them.** A figure with 5 numbers and no source pushed every field off the card at 1287 x 728 and 900. The amber edges on the picture stay at the top. The Insert card is as in Part 5b.
  - **A number that only a figure of the section has is no source,** also for "Insert figure" at the cursor.
  - The question before a loss has its own words in Edit: "Your changes to this figure are not saved."
  - A figure that cannot be read: "This figure can’t be read, so it can’t be edited." Remove works.
- **Keys:** from a selected figure Tab goes to Edit, then Remove, and back with Shift+Tab. Up and Down select a figure on their way, after the lines of the paragraph (`lineOn` in `editor-rules.js` asks the browser where the line goes, with `Selection.modify`).
- **Try again** sends the type the card shows when the author switched it, else the first choice, also "Let AI pick".
- **A refused Insert or Save is always heard:** the number check that still waits is finished first and says nothing over the reason.
- **Improve on a selection with a figure:** its 6 actions are off, with today's line. "Create image" stays on. The refusal in the code and the guard in Accept stay.
- **The toolbar keeps its height** (bug 6): the hint's words go, their room stays (`visibility: hidden`). It was also wrong with 5 figures at 1287, 1440 and 900.
- **Compare:** `js/figures/compare.js` (`kdpFigureCompare`, pure) says what the words cannot show, in a box over the text: "Figure 1.2: the alt text changed" with old and new, "Figure 1.2: Steps → Cycle", a figure that was added, removed or moved. A caption or a label is not repeated there. A text with no figure gives the same page as before.
- **Server, no deploy before Part 10:** `part_improve` refuses a selection with a figure or a part of one (`selection_has_figure`, 422). Three lines in the `figure_suggest` prompt. Schema and model are the same.
- **Test setup:** `run.sh` clears the stored state of the steps sidebar at the start of each file.
- **Chromium:** write and qc 2,713 checks in 82 files, none failed. 3,000 random actions with three seeds (5, 13, 29), 288 of them an Edit from the real card: no wrong text, no failed Undo or Redo (`v4-create-image/part6b2/random-chromium.txt`). Picture sheet: `v4-create-image/part6b2/sheet.png`.
- **Real Safari, run on the final code (Dec 25, Safari 27.3):** 211 of 218 cases pass, none fail, and 7 cannot run there (an input method: they are in the hand test). 280 random actions with two seeds (1 and 5), 31 of them an Edit from the real card: no wrong text, no failed Undo or Redo. At 99,000 characters a key press takes 7 to 8 ms, and Insert, Undo, Redo and Remove take about 50 ms (`v4-create-image/part6b2/safari.txt`, `random-safari.txt`).
  - **Safari found one fault of the app, fixed in `card.js` (`stayOn`):** Safari gives a button no focus when the mouse presses it. After a refused Insert or Save, or a press on a Save that is off, the focus was out of the card, so Esc and Tab did not reach it, and "Selected: Figure 4.1" could be said over the reason. Now the pressed button gets the focus, as in Chromium. 22 cases check it: all 22 failed in Safari before the fix.
  - **Two faults of the test driver, fixed in `tests/safari/drivers.mjs`:** `safaridriver` changed the order of the keys of an object, and a mouse press can get lost. Only a press that the page never got is pressed again, and the run counts it (0 in the final run).
- **Later list:** Insert card: 5 numbers with no source hide the fields at 1287 x 728.
- **Owner's hand test in Safari** (`part6b1/hand-test.md`): PASS, Dec 25 06:41, all 8 steps, on the code of 6b1. Option+E, E (é) was used in place of Japanese. Edit itself was not in it.
- **Later list:** a refused Try again after a mouse press in Safari does not get the focus back.

## Built in Part 7 (Dec 25)
- **07, the rules:** `js/figures/qc-figures.js` (`kdpFigureQc`, pure), used by `js/qc-rules.js`. All are warnings. One row for each figure and each problem, with the figure's printed name, the first place and "and 2 more".

  | Rule | Group | Words | Mark as OK |
  |---|---|---|---|
  | `figure_no_source` | 2 Sources | Figure 1.1: no source for "80%" in Value 2, and 2 more. Add a source in 02 Research, or change the number. | yes |
  | `figure_empty_label` | 1 Complete | Figure 2.3: Step 2 is empty, and 1 more. Fill them in. | no |
  | `figure_alt` | 1 Complete | Figure 2.3 has no alt text. Write what it shows. It is read aloud on Kindle. | no |
  | `figure_unreadable` | 1 Complete | Figure 2.3 can't be shown, so it does not print. Remove it, and make it again. | no |
  | `figure_label_long` | 1 Complete | Figure 4.1: Step 2 is over 40 characters, and 2 more. Make them shorter. (75 in a Comparison) | yes |
  | `figure_many` | 1 Complete | This section has 6 figures. Keep 5 or fewer: move one to another section, or remove one. | yes |
  | `emoji` | 7 KDP rules | Figure 2.3: an emoji in Step 2, and 1 more. They print as empty boxes. Use words. | yes |
  | `missing_char` | 7 KDP rules | Figure 2.3: "語" (U+8A9E) in Step 2. Not in EB Garamond, the font of your 08 style, so it prints as an empty box. | yes |

  - Decided at STOP 7 (Dec 25): our own limits stand in Complete, not in KDP rules. An empty Comparison cell gives a row with no Mark as OK.
  - **The numbers are the card's own check** (`kdpFigureNumbers.unsourced`). A test gives both the same cases. The borders 40 and 75 stand once, in `kdpFigures.labelWarn(type)`, and the card's hint uses them. Before, the card's hint for a Comparison cell came at 40.
  - **Alt text** is read for one thing: characters that no reader can say (private use, U+FFFD). It never prints, and readers say emoji and every script.
  - **"Too tall" is no row** (STOP 3a). `figure_unreadable` means that we cannot read the code or that the layout cannot draw it.
  - **The key** holds the figure's content, not its number: a figure added above it keeps the mark, a changed figure ends it. Two equal figures of a section share one mark. `figure_many`: the mark holds for that many figures.
  - The code of a figure is never in a row, a saved run or a mark. The database needs no change (0045 has the rules).
- **Open in 06:** the figure is selected and on the screen, the editor has the focus, and it is said ("Selected: Figure 2.3."). Tab goes to Edit. The figure is found by its content, the nearest one to the old place. Gone: "This spot changed. It may be fixed."
  - The focus goes to the figure on Previous and Next too. Shift+Tab goes back to the bar.
  - Enter still held down from "Open in 06" is dropped, so it makes no line under the figure.
  - 06 reads its section again when it opens, and builds the editor anew. The figure is selected again there, until the author's first key or click.
  - Locked text: the figure is only scrolled to.
- **10 Metadata:** `figures_ai` is in the AI line ("the words of 2 figures"), gives Text "some" and never "entire" for figures alone, and has its hint. Images has no suggestion. Nothing is saved for the author.
- **A book with no figure is as before:** old code against new code on 3,009 books (170,227 rows), run, saved run and verdict: 0 differences. 10, 900 states: 0 differences.
- **Speed:** 100 sections, 60,100 words, 200 figures: 50 to 74 ms more than the same book without them (170 ms). Without figures: the same time as before.
- **The database takes it:** 400 made-up runs with 14,906 figure rows through the real `qc_results_ok` and `qc_rule_ok` in a local Postgres: none refused.
- **Tests:** Deno 3,008, generate 718, stock 154, the 3 fingerprints equal. Chromium: qc 932, metadata 647, publish 400, write 1,902 checks, none failed. Picture sheet: `v4-create-image/part7/sheet.png`.
- **Later list:** the "Marked as OK" list keeps the words of the day it was marked, so it can name "Figure 1.2" after the figure became 1.3 (as text rows do with a moved section).

## Built in Part 8a (Dec 25)
- **Where the drawing is made:** on the page, before Typst runs (`js/figures/print.js`, `kdpFigurePrint`). `engine.build` waits for it, so 08's preview, the PDF export, 11's zip and the A+ page pictures all use the same way. The worker and `book.typ` did not change. The fonts are the pinned files the engine loads anyway. 09's icon set loads only when a figure in the book has an icon.
- **In the book:** the drawing, 8 pt, the caption in italic and centered, as one block that never breaks. 16 pt above and 16 pt below (times 1.1 on 8 x 10 and 8.5 x 11). 12/6/12 looked tight, 22/10/22 breaks the page apart. Caption size: 10, 9.5, 9 and 9 pt (Classic, Modern, Clean, Warm).
- **The text around it:** no indent on the paragraph after a figure, as after a list. A figure first in a chapter does not take the drop cap: the first paragraph gets it. A heading goes to the next page with its figure.
- **Numbers:** `kdpFigures.numbering` over the sections in the file, with the chapter number the book prints. A figure that cannot be read is left out and keeps its number.
- **A figure code in another place** (a sentence, a list, a quote, a title, a book part): the code is taken out (`kdpFigures.scrub`), the words around it print. A list item, heading or quote with nothing else in it goes too.
- **Too tall:** drawing, space and caption are higher than the text area. 08 starts no build. The Ready box is red and names each figure (at most 5, then "And 2 more."), with "Open in 06", which selects the figure. The preview place says why there is no preview. The check runs at every change of trim or style. The PDF export, 11's zip and the A+ page picture say the same line. "or remove one entry" is left out when the figure has the fewest entries it can have.
  - 06 and 08 can differ a little: 06 compares the drawing with the page less 56 pt, 08 measures the real caption. So a figure with a very long caption can be too tall in 08 only.
  - Real words never made a figure too tall in the tests. Only labels full of the widest letters did.
- **Missing letters:** 08 reads the labels, values and captions with 07's table. The link opens the figure.
- **An icon set or a font that cannot load** stops the build with an error and Try again. No book with holes.
- **KDP, read from the finished PDFs** (11 types x 4 styles x 6 trims): smallest text 8 pt, thinnest line 0.75 pt, lightest gray 12.2%, no color, nothing see-through, all inside the margins, all fonts embedded, no image, alt text there.
- **A book with no figure is as before:** the code of `5bd6d48` against the new code, 4 styles x 6 trims and one book with every part: the same main.typ and the same PDF bytes. The 3 fingerprints are equal.
- **Speed**, 100 sections, first build and repeat builds: no figure 302 ms and about 20 ms; 50 figures 272 and 69 ms; 200 figures 383 and about 160 ms.
- **Known limits:** a heading and a figure that together are higher than a page cannot stay together. A chapter title can stand alone on its page when a large figure comes first. A page can end early, because nothing floats (the author's place wins).
- **Tests:** Deno 3,024, generate 718, stock 154, none failed. The real engine: `t-book` 98, `t-book-2` 53, `t-book-same` 28, and the engine files of figures, format, aplus and cover. Chromium: format 675, export 103, publish 406, aplus 869, qc 932, write 1,902, cover's two export files 161, none failed. No old check was changed.
- **Pictures and a sample PDF:** `v4-create-image/part8a/`.
- **Next, 8b:** EPUB, 08's Kindle preview, Word and Markdown do not have figures yet.
- **Decided at STOP 8a:** the look of the pages, the spaces 16 / 8 / 16 pt, the caption sizes and 08's words stay as built. Accepted: a very long caption can be too tall in 08 and not in 06; a chapter title can stand alone above a large first figure.
- **First job of 8b:** quotes and apostrophes in figure labels become curly, as in the book's text and the caption. One rule for all (the one of kdpEpub.smarten), used before the layout measures, so 06, print, Kindle and Word show the same. The fields of the card and the saved text stay as typed.

## Built in Part 8b (Dec 25)
- **Curly quotes:** `smarten` moved from epub.js to `js/shared/md-grammar.js`, with `curl` for one plain text. The layout uses it for every label, time, value, unit and cell before it measures. 1,852 drawings of the tests are the same as before, 580 changed, each one with a quote or an apostrophe. None became too tall. A unit is read after a digit, so inches stay straight.
- **The pictures** are made in one place, `js/figures/pictures.js` (`kdpFigurePictures.prepare`), before the files. The builders of the EPUB and of Word stay pure and wait for nothing. It loads the pinned fonts of the Print PDF as FontFaces with a name of our own. A picture is kept in the tab's memory by its type, words, style and page, at most 48 MB, so a change draws only what changed.
- **Now async:** the EPUB part of `kdpFormatBuild` before it builds (08's export and 11's zip already waited for it), `runKindle` in 08, and the export dialog for .docx.
- **EPUB:** a `<figure>` with a PNG of the narrow drawing (1,440 px, `images/figure-001.png`), its alt text, and the caption in italic and centered. A Comparison is a real table with `scope`; an empty first header cell is a plain cell. Its columns are equal, as in print, so 4 columns are never wider than a phone, also at text size L (without this the words ran over the next screen). A word longer than its column breaks, with a hyphen where the reader can. A Comparison's alt text is not in the EPUB: the table is read itself.
- **The check before the download** ("File structure"): each picture is in the manifest and used, both ways, is a real PNG with a size, has an alt text, and no code of a figure is in any file.
- **08's Kindle preview:** the same built EPUB. The frame has no scripts. The picture addresses are freed when a frame goes away. Screens are counted when the pictures have their size. An older build never replaces a newer one, also when the author goes back to the first style while the second is drawn. A too tall figure says nothing on the Kindle side.
- **Word:** every type is a PNG of the print drawing, made for Word's own margins, never wider than the text, and smaller when picture and caption would pass a page. The caption keeps to its picture (keepNext, keepLines). The font in the picture is the one of 08's style, or Classic (EB Garamond) for a book with no 08 settings. The caption is in Georgia as the rest of the file. The export dialog has one more step, "Drawing the figures", only for a book with figures. `app/dashboard.html` loads what this needs.
- **Markdown:** "Figure 1.1: caption", then the alt text as its own paragraph, with the author's marks as typed. An alt text that only repeats the caption is left out (second round, below).
- **A font, the icon set or a picture that fails:** no file and no record, the reason in words, Try again. Never another font.
- **Other places that give text out:** Copy and Cut in 06 (for other apps the caption, or the type's name; inside 06 the figure itself), Copy of an AI draft and of a suggestion in 06 (the AI's own words as they came; Improve refuses a selection with a figure), the word counts (a figure line is no words), 07's text checks (figure lines are masked), 10's description and AI line (the first never has a figure; the second only counts them), 11's texts and metadata sheet (nothing of the text of the book), A+ page pictures (they show the page of the Print PDF, with the figure).
- **A book with no figure is as before:** the code of `182d999` against the new code, 4 styles x 2 trims and one book with every part: the same EPUB, Word file (but the random link ids of the library), Markdown, main.typ and PDF. The 3 fingerprints are equal.
- **EPUBCheck 5.4.0:** all 11 types in the 4 styles, a hostile book and a book with a tall figure: 0 errors, 0 warnings.
- **Second round, 4 changes after the review:**
  1. **Word, picture ids:** each picture has its own id, 1, 2, 3 and on, in book order (docx 9.5.1 gave every picture the id 1). The library has no option for it, so `numberPicture` in `js/export-build.js` sets the number in the picture object before the file is made. If a later library builds a picture in another way, it throws: no file, and a test fails. Bookmarks count in their own space (`w:id` pairs a start with its end), so they do not clash.
  2. **`kdpFigures.scrub` is a loop**, not a call inside a call. 5,000 codes inside each other take 65 ms (before 103 ms); 20,000 take 1.1 s (before: too many calls, an error). 400,000 random texts give the same result as before.
  3. **One gray channel:** `kdpPng.png(…, { gray: true })` writes 1 channel of 8 bits when every pixel is gray. It looks at each pixel while it writes, and the header is made after the last row. The first coloured pixel ends that try, and the picture is made again as RGB, the same file as before. Only one band of rows is held as RGBA. Only the figures ask for it: 09 and A+ write the same bytes (26 Full images of 09, the 10 goldens of A+). The decoded pixels are equal to the RGB picture of `182d999`: 11 types in print, 10 narrow (a Comparison has no narrow drawing), 4 styles.
  4. **Markdown:** when the alt text is the caption (trimmed, ignoring case and one period at the end), only the caption line is written.
- **Decided at STOP 8b:** the 4 x 6 table on a phone stays as built; CLAUDE.md section 9 gets its js/figures row in Part 9; the sample .docx in Microsoft Word and the sample EPUB on a real Kindle are still to be opened by hand.
- **Sizes** (Classic, no two figures the same; RGB in round one → gray now): 0 figures: EPUB 23 KB, Word 9 KB, as before. 11: EPUB 643 → 329 KB, Word 391 → 211 KB. 50: 2.7 → 1.4 MB, 1.7 → 0.9 MB. 200: 11.3 → 5.6 MB, 6.9 → 3.6 MB. A picture in the EPUB is 30 KB on average (was 62), at most 60 KB (was 121). A picture with a colour emoji stays RGB.
- **Speed of the Kindle preview**, measured on the same day with both writers: 200 figures: first 2.3 to 2.4 s → 1.5 to 1.7 s, back to a style that was shown before about 60 ms, 11.1 → 5.4 MB kept. 50 figures: first 0.7 s → 0.5 to 0.8 s, 2.7 → 1.3 MB kept.
- **Tests:** Deno 3,058, generate 718, stock 154, none failed. Real engine and real files: `t-files` 33, `t-files-same` 12, `t-pictures` 18, `t-book` 98, `t-book-2` 53, `t-book-same` 28, `t-pdf` 63, `t-png` 23, `t-png-gray` 16, `t-same` 25, `t-svg` and `t-widths` all OK. Chromium: format 708, export 133, publish 414, aplus 869; cover's files that make or read a PNG or a PDF 631, its real engine 5,270 and icons 4,091; A+ `t-templates-real` 134, none failed. In round one, not run again: qc 932, write 1,902.
- **Not finished:** `tests/browser/format/t-engine-real.mjs` needs more than 60 s, and the browser is stopped after about 30 s in auto mode. No check failed before that. Its 16 golden PDFs were compared on their own: all equal.
- **Changed old checks:** `figures-layout` expects curly quotes in the labels; `md-grammar` lists two more names (`smarten`, `curl`); `qc-figures` and `figure-card` load `md-grammar.js`, which the layout needs now. Second round: `t-png` asks for one gray channel where it asked for RGB, and `shared-png` reads both kinds. No check became weaker.
- **Pictures and samples:** `v4-create-image/part8b/`.
- **Known limits:** at text size L a 4-column table breaks some words, a few without a hyphen (capital first letter in Chromium). Word was opened with LibreOffice, not with Microsoft Word. No real Kindle and no Kindle Previewer.
- **Later list (older than v4):** docx 9.5.1 gives every bookmark the id 1, in every Word file. Its own small job after v4, or earlier if Microsoft Word complains about the sample. **Done Dec 26:** 1, 2, 3 and on, in the order of the file.
- **For Part 9:** run format/t-engine-real.mjs to its end in Playwright's Chromium, and all of qc and write again.

## Built in Part 9a (Dec 25)
Security review, unstable tests, new Safari cases, docs. Nothing in `supabase/` changed.

- **Security review of the whole diff** (`2026-12-25-v4-create-image-security.md`): 0 HIGH, 1 MEDIUM (fixed), 2 LOW, 7 INFO. No finding in `supabase/`.
  - **M1, fixed:** a text saved through the API can hold about 300 figures in a section. Opening 08, and the builders of the EPUB, the Kindle preview and Word, then froze the tab (4 sections: 36.7 s). `js/figures/print.js` and `pictures.js` now work in slices of 50 ms (longest hang 73 and 84 ms), and the work ends when nobody waits for it. A normal book gives the same bytes.
  - **L1, later:** 06 opens a section with 300 figures in one hang of about 9 s. Advice: draw in slices.
  - **L2, later:** in a text made by hand, the code of a figure can form after `scrub` took the codes out, and prints as letters in the EPUB and Word. Advice: `scrub` once more on the words after the grammar.
- **Unstable tests, the cause of each:**
  - `cover/t-palettes`: the test. The Layouts panel paints itself again when My layouts has loaded, and `$$eval` finds first and reads after. Now one `evaluate`. 20 of 20.
  - `write/t-e18-blanks`: the test. "Saved as v2" comes before the versions list is read again. It waits for the 2 rows. 20 of 20.
  - The speed of `text-checks`: processor time against a fixed piece of work on the same text, the middle of 15 pairs, at most 1.35. Quiet Mac 0.81 to 0.90, very busy Mac 0.90 to 1.00, the check done twice 1.66 to 1.92.
  - `run.sh` clears sessionStorage too: a file that ended early left its flags to the next one.
  - `write/t-shots-v4-p5a`: updated to the 12 states of the menu and the panel. The card has its own sheet (Part 5b). Its pictures go to `tests/browser/shots/`, so the approved ones stay.
- **Known to fail sometimes, not changed (advice):** `qc/t-marks` line 54 and `write/t-e18-draft` read before the page has drawn: wait for the row. `aplus/t-page-first` ("11 draws its own page again"), `cover/t-my` (a small picture of 0 x 0) and `write/t-fig-ed-refuse` (seen once): find the cause first. `cover/t-export` (43 s) and `qc/t-steps` (about 38 s) are over 30 s: split them. `publish/t-zip-same`: a wait of 20 s at step 9. The A+ helper `AP.pick` clicks again.
- **New Safari cases, run in Chromium only** (`tests/safari/pages.mjs`): Open in 06 from 07 (2) and from 08's Ready box (1), the Kindle preview (1), the EPUB (1). On a copy of the app with the faults put in, the Open cases and the EPUB case fail. The whole list in Chromium: 223 of 223, 199 s.
- **Docs:** CLAUDE.md (sections 6, 7, 8 and 9), `tests/README.md`, `tests/safari/README.md`. `THIRD-PARTY-NOTICES.md`: no change, v4 brought no new library, font or icon set.
- **Tests:** Deno 3,060, generate 718, stock 154, none failed. The 3 fingerprints are equal. Chromium: format 708, export 133, publish 414, aplus 869, cover 2,586 (45 files, without the picture files), none failed. With node: `t-pictures` 19, `t-files` 33, `t-files-same` 12, `t-book` 98, `t-book-2` 53, `t-book-same` 28, `t-pdf` 63, `t-png` 23, `t-png-gray` 16, `t-same` 25, `t-svg` and `t-widths` all OK.
- **For Part 9b:** `format/t-engine-real.mjs` to its end, every browser suite (`run.sh` changed for all of them), then real Safari.
- **Decided at STOP 9a:** L1 and L2 wait until after v4. The new CLAUDE.md lines stay.
- **Order after the merge:** 1. Improve on a whole paragraph also takes the next line (**done Dec 26**). 2. L2 and L1: moved to the launch list (owner, Dec 26). 3. The bookmark ids of the Word file (**done Dec 26**). 4. The figure number on the Create image card when the selection goes over a figure into the heading below (**done Dec 26**).
- **Later, low (Dec 26):** the number on an open Create image card is asked once. A figure cut or pasted above it meanwhile does not change it. The number in the text is right.
- **First in 9b:** qc/t-marks (line 54) and write/t-e18-draft wait for the row before they read it.

## Built in Part 9b (Dec 25 and 26)
The full proof. One fault of v4 found, in real Safari only, and fixed. Nothing in `supabase/` changed.

- **The fault:** "Open in 06" opened the figure, then the text jumped to its end, and a figure taller than a page was out of view. The figures are drawn again when the book's font arrives, and about 180 ms later Safari's scroll anchoring moved the text.
- **The fix** (`hold` in `js/write-qc.js`): the figure just opened is held in view. The scroll anchoring is off meanwhile, only then, and the figure comes back into view when the text or a figure gets another size.
  - It ends at the author's first key, click, wheel, touch or press on the scroll bar, so the page never pulls the author back.
  - It also ends by itself, 1 second after the last change, but never while 06 still reads its text or waits for the font or the icons (`busy` in `js/book-write.js`, `waiting` in `js/figures/editor-figure.js`).
  - In Safari, "bring it back" alone also passed 10 of 10. Both halves stay (owner and Claude chat).
  - **Known limit:** when the author scrolls while 06 still reads its text again, the new editor opens at the figure.
- **Proof of the fix:** Safari: old code 0 of 10, new code 10 of 10. Chromium: `t-fig-hold.js` makes the jump and fails on `5ab0e86`; 3 new files, 77 checks. Then every suite that loads 06 again: 274 files, no real failure.
- **Hidden proof, before the fix:** Deno 3,060, generate 718, stock 154. SQL 59 files, 5,368 checks (`race_0032.sh` not run). Browser 273 files, 9,195 checks. 20 node scripts, with both `t-engine-real.mjs` to their end. The Safari list in Chromium. No real failure.
- **A book, a cover or an A+ page with no figure is as in `5fd564a`:** 52 books (51 with a PDF): the same main.typ, Print PDF, EPUB, Word file (dates and random link ids left out) and Markdown. 09's goldens and 76 output hashes, the A+ goldens, 235 old generate snapshots and the 3 fingerprints are equal. 11's zip is equal but for the date and ID inside the cover PDF, which differ between two runs of the same app too.
- **EPUBCheck 5.4.0:** 6 files with figures and the 24 golden files: 0 errors, 0 warnings.
- **Real Safari 27.3** (`v4-create-image/part9b/safari.txt`), 225 cases: 218 passed with the fix, 7 could not run (input method). Not all in one run: somebody used the Mac during the full list (213 pass, 4 fail, 8 not run). On a quiet Mac the 4 passed 3 of 3 each, and the scroll bar case passed. The Kindle preview was not ready in 20 s once before the fix, cause not proven; on a quiet Mac 8 of 8, ready in 0.7 to 1.4 s.
- **The guard** (`tests/safari/guard.mjs`): a run in Safari waits until nobody has touched the Mac for 10 seconds and stops when somebody does.
- **Tests that were wrong, and their causes:**
  - `qc/t-marks`, `write/t-e18-draft`: they read before the row was there. 20 of 20 each.
  - `figures/t-safari`: it read the colors from Safari's canvas, which tints gray by at most 3 of 255. Now it reads the file itself. The files are pure gray and the same in both browsers.
  - "21 Up and Down", the end of a line (`fixture-fig-edit.js`): it counted the lines before the book's font was in. It failed 5 of 12 on `5ab0e86` too. Now it waits for the fonts: 20 of 20.
  - `cover/t-canvas` and `cover/t-export` ended early once each, because the Mac went to sleep. Alone 3 of 3.
- **Not tested:** an input method, a real Kindle, Apple Books, Microsoft Word, the real server's answers (Part 10). `speed.mjs` ran in Safari before the fix only. The Safari scripts outside `tests/safari` (`cover/t-safari-real`, `figures/t-safari`, `format/t-safari`) do not have the guard.
- **Later list (not v4's order above, not fixed):**
  1. Chromium's own Heading command can double the last lines of a heading with line breaks that is partly not bold.
  2. No EPUB for a book with control characters in its text. The message should say in which section.
  3. Alt texts count the entries ("four levels"), although the prompt says not to. It is wrong when the author later removes one (Part 10, O4).
  4. The labels of a matrix go over 40 characters, and 07 then warns about words the app itself suggested (Part 10, O2).
  5. The export dialog still says "Google Drive · Coming in v3". This is older than v4 (Part 10, O3).
  6. A test, not the app: `format/t-fig-epub.js` leaves a script in the open test browser that blocks every canvas. The format files after it then fail. Until it is fixed, close the browser after it: `playwright-cli -s=kdp-format close` (Part 10b).
- **Decided at STOP 9b:** one full Safari list in a single quiet run in Part 10, before the merge. Microsoft Word does not stop the merge: it is not on the owner's Mac, and he opened the sample files on Dec 25 and found them ok.

## Built in Part 10, live check (Dec 26)
The app passes A to J, 5 calls for $0.0264, everything put back (`2026-12-26-v4-create-image-live.md`). Claude chat read the server log on Dec 26: no error, no text of the book. F1 (the prompt let "Both" become a third circle of a Venn) and F2 (words on the card) are fixed in Part 10b. The quiet Safari list of STOP 9b was still open then.

**Part 10c (Dec 26), after the deploy of Part 10b (generate platform 53):** 3 real Venn calls for $0.0139, all right: 2, 2 and 3 circles, none for the shared part. By the server log the prompt alone was enough. The section was put back.
The Safari list on c638b61: 225 cases, 218 pass, 0 fail, 7 not run (input method). The first run was stopped by a touch after 86 passes. Groups 1 to 8 count from it, and groups 9 to 25 then ran one by one. Details: §10 of the live report.

## Built in Part 10b, two small fixes (Dec 26)
- **F1, the prompt:** the Venn line, for Venn and Auto only, says that each circle is one of the things that overlap, and that what they share is never a circle. It goes in the caption or the alt text.
- **F1, the guard** (`lib/figure_suggest.ts`, after the shape check): a circle that is only a word for the shared part ("Both", "Shared", "In common.") is taken out. A real label that holds such a word stays ("Shared meals"). With fewer than 2 circles left, the answer is refused like any other wrong form. The numbers are looked for after that. The log says `shared 1` or `shared label`, never a text of the book. The word list is English. A figure the author makes is not touched.
- **F2:** a number line now says "no source in your selected text or 02 Research" (or "in this section"), in `js/figures/card-rules.js`. It is also true for a number in a sentence marked Verify.
- **The Infographic hint** (`js/figures/panel.js`, decided at STOP 10b; other words than design 100): 'Every number needs a source in your selected text or in 02 Research. A number without one shows "Verify: no source".' Two lines at 1440 and 900 px, as before.
- **Changed old checks:** 11 expected texts. 5 in `tests/figure-card.test.js` and 5 in `t-fig-card-numbers.js`: "not in" became "no source in". 1 in `t-fig-panel.js`: the new hint. Two snapshots, one line each: `figure_suggest` venn and auto. The other 255 are equal.
- **Tests:** Deno 3,062, generate 734, stock 154, none failed. The 3 fingerprints are equal. Chromium, the figure files: write 711, qc 106, format 78 (53 files). The Safari list in Chromium: 224 pass, 1 cannot run there (the scroll bar).
- **Found, not fixed:** a test leaves a script behind (later list, 6).
- **Not done:** the deploy of generate, and 3 live Venn calls with the new prompt.

## Verification
Each Part: its new tests, the old tests of every file it touches, `deno run --allow-read tools/print-fingerprint.mjs`, and shots at 1440 and 900 px beside the design. End to end (Part 10): select text, suggest, fix a label, Insert, Undo, Redo, Edit, 07 row, Print PDF, EPUB, DOCX, Markdown.

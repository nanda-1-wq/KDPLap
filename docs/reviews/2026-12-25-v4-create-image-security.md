# v4 Create image, stage 1: security review (Part 9a)

Date: Dec 25, 2026. Branch `claude/v4-create-image`, `5fd564a..3c099c0`, plus the fix of this Part (not committed).
Scope: every changed line of `js/`, `app/`, `css/` and `supabase/` (84 files, 11,294 lines in, 365 out), and the files of
the branch as a public repo sees them.
Method: the code read by hand, then attacked with scripts in Deno, in Playwright's Chromium and on a local Postgres 18.
No live database, no AI call, no Safari. Test data only.
Attackers: an author who types or pastes hostile text; a text saved through the API, past the browser; words in the
passage that speak to the AI; a stranger with another account.

## Result

| Grade | Count | State |
|---|---|---|
| HIGH | 0 | |
| MEDIUM | 1 | fixed in this Part, with tests that failed first |
| LOW | 2 | listed, not fixed |
| INFO | 7 | listed |

**`supabase/`: no finding. Nothing there needs a decision.** 0045 and generate platform 51 stay as they are.

The limit that matters: "at most 5 figures in a section" is a rule of Insert and paste in the browser. `save_version` takes
any text up to 100,000 characters, so every reader of a text must be safe with hundreds of figures in a section.

## MEDIUM

### M1. A book with very many figures freezes the tab in 08 and in the file builders (FIXED)

- **Where:** `js/figures/print.js`, `make()` and `prepare()`; `js/book-format.js`, `checkFigures()`; `js/figures/pictures.js`,
  `prepare()`.
- **How:** a signed-in user saves, through the API, sections that hold about 300 small figures each (they fit in 100,000
  characters). Opening 08 is enough: `checkFigures()` lays out every figure in one go. The EPUB, the Kindle preview and Word do the
  same for the pictures. `await` between two pictures did not help: a promise that is ready gives the page no turn.
- **Harm:** only in the author's own book (RLS). The tab answers to nothing, not even to leaving the step.

| Chromium | Before: time, longest hang | After: time, longest hang |
|---|---|---|
| 4 sections, 1,208 Venns, print | 36.7 s, 36.7 s | 38.8 s, **73 ms** |
| the same, pictures | 18.9 s, 18.9 s | 20.0 s, **84 ms** |
| 1 section, 302 Venns, print / pictures | 9.1 s / 4.9 s, in one hang | not measured alone |
| 2,348 bar charts, print / pictures | not measured | 14.5 s / 1.0 s, 73 ms / 105 ms |

  It grows with the number of sections: about 100 full sections would have been about 15 minutes in one hang (worked out,
  not run).
- **Fix:** `prepare()` works in slices of 50 ms and gives the page a turn by a timer. Each caller says if it still waits
  (`live`). When none does (08 was left, the settings changed), the run ends. `make()` is unchanged for its callers. A
  book with a normal number of figures is done in the first slices, with the same bytes.
- **Proof:** `tests/figures-print.test.js`, "Thousands of figures": 2 tests; `tests/browser/figures/t-pictures.mjs`, check D.
  Before the fix: 0 turns, and a run nobody waits for went on to its end. After: 18 of 18 and 19 of 19.
- **What stays:** such a book still takes its time. The page answers, and leaving stops the work.

## LOW (not fixed, with advice)

### L1. 06 opens a section with hundreds of figures in one hang

- **Where:** `js/figures/editor-figure.js:210`, `paint()`.
- **How:** the text of M1, one section, opened in 06. 300 Venns: about 9 s, once at each opening. Typing after it: 13 ms.
- **Why LOW:** one section is the limit (100,000 characters), so it always ends. The author's own book only.
- **Advice:** draw in slices, as M1, or draw only the figures near the window. A small job of its own after v4.

### L2. The code of a figure can form after it was taken out

- **Where:** `noCode` in `js/format/epub.js:282` and `js/export-build.js:103` runs `kdpFigures.scrub` first. Later steps take
  out more: control characters, U+FFFE, a lone surrogate, `**…**`, a link, a Verify mark.
- **How:** a text made by hand, with one of these inside the code, for example `{{**fig**ure:a.…`. `scrub` sees no code. Then the
  stars go, and the letters `{{figure:a.…` are in the book. It happens in the EPUB and Word, and with a Verify
  mark in Markdown. For some of them our own EPUB check stops the export ("the code of a figure is in the text").
- **Proof:** a script that put each of these marks into a real code and read the made EPUB, Word file and Markdown back.
- **Why LOW:** letters only, never markup. The author's own book, and no button of ours makes such a text.
- **Advice:** clean the text before `scrub`, or run `scrub` once more on the words after the grammar. One place for each builder.

## INFO

- **I1.** Compare of two full sections with hundreds of figures: about 0.2 s, at worst 0.9 s.
- **I2.** 07 draws each figure to check it: at most 170 ms for a full section, with a pause every 4 sections. Its number rows
  against 200,000 characters of research: 30 to 130 ms.
- **I3.** Older than v4: `js/text-checks.js` takes about 3.1 s on 100,000 characters of "one in 10 of 10 to …" (3.3 s at `5fd564a`).
- **I4.** Older than v4: the browser and SQL count words differently at rare spaces (U+0085, U+2028, U+3000, U+FEFF, U+00A0):
  290 of 6,000 random texts, the same number before v4.
- **I5.** 7 of the new design pictures (`design/screens/100` to `103`) carry a C2PA block. It names only the tool. 29 older pictures have
  one too.
- **I6.** Text direction marks (U+202E) stay in a label. They can turn letters around in the author's own picture. Arabic and Hebrew
  need such marks.
- **I7.** From the review of 0045, still true: `a` or `m` in a figure's code is a hint for the author's own answer to KDP, not proof.

## What was checked and found safe

### 1. Injection

| Check | Result | How |
|---|---|---|
| Every `innerHTML` in the changed files | each value goes through `esc` or `MD.toHtml`, or is a constant | read, each one |
| SVG, on the screen | hostile labels stay text, no new element | `t-svg.mjs`, `t-fig-suggest.js` |
| Typst | labels are strings, never code | `figures-typst.test.js`, `t-book-2.mjs` |
| XHTML and Word XML | real files with hostile words open; EPUBCheck 0 errors | `t-files.mjs` |
| Icon names | looked up in a `Map` of 09's set; another name draws nothing | `js/figures/icons.js`, read |
| Console, localStorage, sessionStorage | not used in `js/figures/` | grep |

### 2. The figure code

| Check | Result | How |
|---|---|---|
| `__proto__`, `constructor`, `toString` as a type, 1e400, -1, 1e-9, deep nesting, a BOM, 300 items | refused | script, browser and server code |
| Doubled keys, -0, NUL, a newline, a lone surrogate | a clean figure, the same in both | the same script |
| Prototype pollution | none | the same script |
| Browser, server and SQL on what a figure is, how many, and its origin | 6,000 random texts, 0 differences | script and local Postgres |

### 3. Clipboard and drop

| Check | Result | How |
|---|---|---|
| Our clipboard type filled by another site, with a hostile label | one clean figure, nothing runs | script in Chromium, `t-fig-ed-clip.js` |
| The same in a paragraph, a list, a heading | a block of its own, after the whole list | the same |
| In a book part | no figure at all | the same |
| HTML with a false figure; the code as plain text | only its words; it stays letters | the same |

### 4. Slow work

| Check | Worst time | How |
|---|---|---|
| find, count, mask, drop, scrub, numbers, HTML and plain text, 15 worst inputs of 100,000 characters | 32 ms | script |
| `dropCut` on the server with the same inputs | 305 ms; its real input is far shorter (`IMPROVE.contextChars`) | script |
| Layout of one figure, 11 types, random labels | 74 ms, never an error | script |
| 06, 07, 08, PNG, print | M1, L1, I1, I2 | Chromium |

### 5. Server (`generate`: `figure_suggest` and the changed stages)

| Check | Result |
|---|---|
| Sign-in | `getUser` first, else 401. The book is read with the caller's own rights |
| Input | exact keys, a length for each; the passage must be in the saved text, with no figure in it, 2 sentences to 1,500 words |
| Order | every check runs before the reserve and before the AI |
| Answer | goes through the same strict `check` as a stored figure; another form is `ai_bad_shape` and nothing of it is shown |
| Prompt injection | at worst other words in a figure the author sees before Insert. They are text everywhere (1) |
| Log | reasons and counts, never the passage or the labels; of the provider only the status and the request id |
| The AI and figures | `drop` takes every figure out of the prompts of the other stages |

Read in `handler.ts`, `index.ts`, `lib/stages.ts:866`, `lib/limits.ts:595`, `lib/figure_suggest.ts:285`; tested by `handler.figure_suggest.test.ts`.

### 6. Database (0045)

| Check | Result |
|---|---|
| Rights of the functions | SECURITY INVOKER, an empty `search_path` |
| Grants | `md_figure_count`: not for public or anon, only for signed-in users |
| Another user's book | nothing read, nothing written: `rls_cross_user.sql` 348 of 348 |
| The rules | `t0045` 225, `t0045_f8_nofn` 11, `t0045_up` 31, none failed |

### 7. Files, 8. outside loads, 9. the public repo

| Check | Result |
|---|---|
| Private ids, the code of a figure | none in the sample PDF, EPUB, Word and Markdown, the 11 zip, or an A+ picture (but L2) |
| Blob addresses, canvases | freed (`kindle-preview.js:81`), size 0 after use (`paint-canvas.js:102`, `page-picture.js:133`) |
| New outside addresses | none. The book fonts are the pinned ones of 08, with their sha384. The icons are ours |
| A font, the icon set or the canvas fails | no file; the reason and Try again (`t-fig-epub.js`) |
| Keys, tokens, e-mails, home folder paths | none in the added lines. The owner's book id is there once, as "never open" in the plan |
| Pictures and samples | 137 PNG files with picture data only (but I5); the samples say "Sample Author" and hold made-up text |

## Checks run

The numbers after the fix (Deno, the browser suites, the fingerprints) are in the plan, "Built in Part 9a".

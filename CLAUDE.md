# CLAUDE.md · NicheInk

Read this file fully before any task in this repository.

## 1. Product
NicheInk (formerly KDP Lab; the repo keeps the name `KDPLap`) is a web app that
helps one author plan, validate, and write medium- and high-content nonfiction
books for Amazon KDP, with AI assistance. Live at https://nicheink.com.
v1 is done (Oct 29, 2026); next is v2. The first user is the owner (Adnan). Other users come in v3.

v1 flow: Topic Lab (market validation) → Book Wizard steps 01 to 06 → DOCX export.
Low-content generators (Word Search, Sudoku in `app/generators/`, under "Puzzle Tools" in the sidebar) are **parked**.
Keep them working. Do not change them unless asked.

## 2. How we work (mandatory)
1. Before editing any file, explain the plan in plain words and **wait for approval**.
2. One task at a time. Finish, show the result, wait for approval, then continue.
3. Never start the next roadmap task on your own.
4. Small commits with clear messages. Never commit secrets.
5. If a request conflicts with this file, say so and ask.
6. Auto mode (owner, Dec 5, 2026): auto mode is the default for all work, live checks included.
   Normal mode only for: approving a plan in Plan mode, git push, anything near the owner's
   account or book 919ca117, installing software, changing .claude/ settings or deny rules,
   deleting files outside the session scratchpad. A live check in auto mode needs, in its
   prompt: the test account only (.env.test read by script, never printed), a browser guard with
   an AI cap and a write allow-list, the book named, and 919ca117 never opened. Deny rules
   still apply. A commit happens only after Claude chat's review.

## 3. Stack
| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript. No frameworks, no build step. The landing page and the 4 login pages are the exception (§7): the owner's design files, with the Claude Design runtime and React. |
| Database | Supabase PostgreSQL. SQL migrations kept in `supabase/migrations/`. |
| Auth | Supabase Auth |
| Backend | Supabase Edge Functions in TypeScript (AI calls, prompts, usage limits) |
| AI | Anthropic API, called **only** from Edge Functions |
| Export (v1) | DOCX generated in the browser |
| Hosting | GitHub Pages from `main`, custom domain https://nicheink.com. GitHub writes `CNAME`; never edit it. Keep every path relative (no `/KDPLap/`, no root-absolute paths), so a rollback to github.io still works. |

## 4. Security rules (never break)
- The Anthropic API key lives only in Supabase Edge Function secrets. Never in frontend code, never in git.
- Only the Supabase anon key may appear in frontend code.
- Every table has Row Level Security. A user reads and writes only their own rows.
- Prompt templates live server-side. The browser sends `{ stage, bookId, ... }`, never raw prompts.
- Validate and limit every Edge Function input. Return clear errors.
- Log input and output tokens for every AI call in an `ai_usage` table.
- The Pixabay and Unsplash keys live only in the Edge Function secrets of `stock`. The browser never calls a picture provider's API.
- Never run the Supabase CLI. Claude chat deploys after the owner says deploy.

## 5. AI rules
- One section or one step per AI call. Never a full book in one call.
- Every generation reads the **approved Brief and locked Positioning**. New angles not found in Brief or Research are flagged for the user ("drift check").
  Accepted exception, C3 (step A, Oct 31): the 09 back blurb (`cover_blurb`) reads the locked Positioning, the
  title and subtitle, and the pen name with its bio. It reads no Brief or Research and returns no drift flags.
  Numbers without a source still get the Verify flag.
  Accepted exception, v4 Create image (`figure_suggest`, Dec 23): it reads only the selected passage, the chapter
  title and the section title. No Brief, no Positioning, no Research, and no drift flags. The server looks for the
  figure's numbers in the passage and the Research; a number with no source is reported, never taken out.
- The AI may quote facts only from the user's Research sources. Any number or claim without a source gets a "Verify: no source" flag.
- Bios use only facts the user entered. No invented credentials.
- A failed or stopped generation keeps the partial text as a version. A failed generation, or one stopped by the server, is not counted in usage. One stopped by the user (Stop, a closed tab or a lost connection) counts the tokens used.

## 6. Data rules
- **One source of truth** for each value. Example: trim size lives in the Brief; Export only reads it.
- **Never overwrite writing.** Every AI action or manual save creates a new version.
  Create image (v4) is an edit of the author: Suggest saves nothing, Insert and Edit change the draft with one Undo step,
  and the next save makes the version.
- A figure is one line in a section's text, `{{figure:…}}` (v4, 0045): 11 types, at most 5 in a section. It is data, never
  HTML. Only `js/shared/figures.js` reads and writes it; `lib/figures.ts` (generate) and `md_figure_count` (SQL) say the same.
  Its code never goes to the AI (`drop`) and never into a file (`scrub`).
- Locking: Positioning can be approved and locked. Unlocking marks Title, Outline, and written chapters as "Needs review". Nothing is deleted.
- Section status: Not started → Draft → Reviewed → Final.
- Topic status: Idea → Researching → Validated → Book started, or Rejected → Archived.

## 7. Design system (mandatory)
- The landing page (design 104) and the 4 login pages (design 105) ARE the owner's design files: his HTML, CSS, script,
  pictures and animations, run by the Claude Design runtime (`landing/support.js`) and React (`landing/vendor/`).
  Their look is changed only on his word. Never rebuild, clean up or shorten them. The 4 login files stay the same
  except the title. The rules "no frameworks" and "design tokens only" stay for the app itself (owner, Dec 27).
- All styles use tokens from `design/design-tokens.css`. **No hardcoded colors, sizes, or fonts.**
- App UI is "ink on paper": grays only.
- Functional colors carry meaning only: `--danger` (errors, delete), `--success` (pass, done), `--warning` (check this). Always with an icon and a word. Small areas only.
  Accepted exception: in the rail, the 07 "Out of date" mark and the "Needs review" mark on 04, 05, 06 and 10 are an amber dot with an aria-label and a title, because the words do not fit (design 57, plan Q10; design 95; design 97b).
  Accepted exception: in 06 Write, while the right panel is hidden, its toggle shows the Checks count as a small amber
  number with an aria-label and a title, because the word does not fit (design 78b, E17 Q-P1).
- Filled red button only at the final destructive step. In menus, delete is red text.
- In the app, brand navy and blue are allowed on the logo only. Never on app buttons or cards.
- Fonts: IBM Plex Sans (UI), IBM Plex Mono (small labels), Source Serif 4 (editor text only).
- Minimum 44 px for anything clickable. Visible focus ring: 2 px ink outline, 2 px offset.
  Accepted exception: the Write editor (4 px) and the Improve menu items (2 px) draw the ring inside, because the scrolling card clips an outside ring.
  Accepted exception: the 08 Format setting rows are 32 px high, and the whole row (label and box) is the click area (design 51b, owner Q2, Nov 8). 32 px is above the WCAG 2.2 minimum of 24 px.
  Accepted exception: the 09 Layers row buttons are 44 px high but narrower, so they never overlap: grip 22 px, eye, lock and ⋮ 34 px. The whole row also selects, and the grip has arrow keys (design 66, E16 STOP 5 N1).
  Accepted exception: the 09 color swatches have a 34 px click area, their pitch (the 28 px swatch plus the 6 px gap),
  so they never overlap. 34 px is above the WCAG 2.2 minimum of 24 px (G3 K26).
  Accepted exception: in the dark 08 Kindle Full screen view the focus ring is 2 px white (`--surface`), because an ink ring cannot be seen on the dark background (design 41e F, owner Q-E, Nov 24).
- 09 Cover canvas (E16): the cover itself is content, not UI. Its fonts (300 families) and colors are the user's.
  The canvas marks use `--cv-*` tokens defined once at the top of `css/cover.css`: selection blue, fold blue,
  guide green, the magenta lit snap guide, the KDP barcode yellow (plan §3, design D audit point 6). They are
  never used outside the canvas. The barcode box label stays 10 px, because it is drawing on the cover.
- 11 Publish sizes that have no design token are `--app-pub-*`, named once at the top of `css/publish.css`.
  "Open KDP Bookshelf" is the only link out of 11: a fixed address with nothing of the book in it.
- A+ Content (v3 stage 3) sizes that have no design token are `--app-ap-*` (the page), `--app-ape-*` (the picture editor)
  and `--app-apc-*` (Change picture), named once at the top of `css/aplus.css`. The A+ pictures are content, not UI: their
  fonts and colors are the user's, drawn on a canvas. The editor uses 09's canvas marks (`--cv-*`) and the 09 exceptions above.
- Create image (v4) sizes that have no design token are `--app-fig-*`, named once at the top of `css/figures.css`. A figure's
  drawing is content: only black, white and grays, for print (`js/figures/layout.js`).
- Every screen designs its states: empty, loading or generating, error with retry, locked, needs review.
- Reference screens: `design/screens/*.html` (open in a browser) and `*.png`. Match them.
  Accepted exception: designs 75 to 77b (E16.1) are PNG only, because they were drawn on the real editor (owner, STOP E1, Nov 18).
- Logo files: `design/logo/`. Wordmark in the app (design 40, 40b, 40c): "Niche" in navy + "Ink" in blue, with a
  `--wordmark-gap` margin before "Ink" (never a space), 22 px, weight 700. The mark never shrinks (30 px). If the row has
  no room (200% text), the logo wraps: the mark on one line, the wordmark under it. Never sideways scroll.
  The landing and the login pages have the wordmark of designs 104 and 105.
- The name is NicheInk. The Amazon disclaimer stands on the landing page ("NicheInk is not affiliated with Amazon.
  Amazon KDP is a trademark of its owner."). The login design has none (owner, Dec 27).
- Do not use the words "PMA" in the UI. Say "market validation" or "market checks".

## 8. v1 screens
Books (dashboard) · New Book dialog · Delete dialog · Topic Lab · Topic detail · Add topic ·
Pen Names · Pen name detail · Book wizard shell · 01 Brief · 02 Research · 03 Positioning ·
04 Title · 05 Outline · 06 Write · Export dialog · Settings.
v2 screens built so far: 07 Quality Control (E14), 08 Format with its Export files panel (E13.2), the
Kindle preview and the EPUB export in 08 (E13.3; the 08 done mark stays Print PDF only), and
09 Cover (E16): the cover editor with ready layouts and My layouts, uploads and Pixabay and Unsplash pictures,
the AI back blurb, the KDP checks, and the export (print wrap PDF, PNG, Kindle JPG).
v3 screens built so far: 10 Metadata (stage 1, designs 97 and 97b): the KDP details, the description with its
kept versions, keywords, categories, the AI answers, print details, the Ready list and the listing preview.
Finish locks the title, the subtitle and the author name in 04, 01, Books and Pen Names.
11 Publish (stage 2, designs 98, 98b and 98c; 98c wins where they differ): the upload kit with Copy, the Files
card with its zip, the notes, Finish book and the A+ Content card, which opens the A+ page. The rules of 11:
- 11 reads only. It asks for nothing, uses no AI, keeps nothing on the computer, sends nothing to KDP, and holds
  no ASIN and no "Published" state (owner). Only two actions write: Mark as OK and Finish book.
- The zip holds the files 08 and 09 exported, made again in the browser by the same builders, plus the metadata
  sheet. It writes nothing and uploads nothing. Only files whose export is current go in, with the copyright year of
  their export. The book is read again before the work and before the save; if one of those files moved, it stops.
- Mark as OK writes one `qc_dismissed` row, the one 07 writes. 11 has no Undo: 07 has it.
- Finish book (98b) calls `complete_book` (0026), the function 06 uses. It is off only for 11's own errors (10 not
  finished, the Print PDF or the cover missing or out of date, a cover that does not match). It reads the book right
  before the call: one of those errors stops it there. What `complete_book` refuses shows in a list after the press.
  11 has its check when the book is completed and 10 is locked.
- After Finish only a chapter or section change reopens the book (0026), and the finished box says so (owner, Dec 17).
A+ Content (stage 3, designs 99 to 99f): a view inside 11 (`&step=11&view=aplus`; the picture editor is `&module=`), not
a step of its own. Up to 5 modules with their pictures, texts and alt texts, Draft A+ words, own pictures, KDP's A+ rules
with Mark as OK, Earlier versions and Download. The rules of the A+ page:
- 11 itself still only reads. The A+ page writes only `book_aplus`, its history (the last 10 versions) and uploads
  (`cover_assets`, 600 pictures for each user). It never changes the book, and it works after Finish without reopening it.
- Still no ASIN, no "Published", and no link out except KDP Bookshelf. The zip is made in the browser, and nothing is uploaded.
- Draft A+ words is one call (`aplus_words`): it sends only the book id, saves nothing by itself, and changes only the 5
  story pictures. The prompt has the title, the Brief, the locked Positioning and the Outline. Never the sources, the pen
  name or the bio.
- An own picture needs both ticks: the rights and "no words on it". A page keeps its version before Draft, Remake, Remove,
  Restore and a two-tab choice.
- A save goes only on the `rev` it read. Leaving with changes that are not saved saves them first, or asks (Part 11a).
- The modules have KDP's own names. Read them with `kdpAplusRules.moduleName(m)`.
v4 Create image, stage 1 (designs 100 to 101): a part of 06, not a step. From a selected passage the AI suggests the words
of a diagram or an infographic (`figure_suggest`), or the author starts empty; the app draws it. 07 has 6 rules for figures,
08 stops the Print PDF for one that is taller than a page, and the figure is in the Print PDF, EPUB, Word file and Markdown.

## 9. Repository map
| Path | Contents |
|---|---|
| `index.html` | Sends a visitor to `landing/` |
| `login.html`, `signup.html`, `forgot-password.html`, `reset-password.html` | The login pages (design 105): one page in 4 files, only the title differs. They use `landing/support.js` and `landing/vendor/` |
| `js/auth.js` | The real calls of the login pages and their words (`kdpAuth`) |
| `app/` | Signed-in app pages |
| `app/generators/` | Parked low-content generators |
| `js/supabase.js` | Single Supabase client. All data access goes through it (`window.kdp`). |
| `js/shared/` | Code used by more than one step: `zip.js`, the zip writer and CRC-32 (`kdpZip`, also `kdpCover.zip`), for the 08 EPUB, the 09 Cover zip, the 11 zip and the A+ zip; `md-grammar.js`, the Markdown grammar the 08 Print PDF and EPUB share (`kdpMdGrammar`); `figures.js`, the figure line in a text (`kdpFigures`: find, decode, encode, mask, drop, scrub, numbers); `figure-numbers.js`, numbers in a figure with no source (`kdpFigureNumbers`, the same as generate's `lib/figure_numbers.ts`); `png.js`, the PNG writer of 09, A+ and the figures (`kdpPng`) |
| `js/figures/`, `css/figures.css` | v4 Create image. `layout.js` says where everything goes, once; `paint-svg.js` (screen), `paint-typst.js` (print) and `paint-canvas.js` (PNG) draw it. 06: `panel.js`, `card.js`, `card-rules.js`, `compare.js`, and in the editor `editor-figure.js`, `editor-rules.js`, `editor-steps.js` (our own Undo steps). 07: `qc-figures.js`. Files: `print.js` (Print PDF), `pictures.js` (EPUB, Kindle preview, Word). `icons.js`, the icon names |
| `js/cover/`, `css/cover.css` | 09 Cover editor (E16): model, canvas view, panels, checks, export with the Typst engine; `blurb-dialog.js`, the back blurb dialog's actions (taken out of `editor.js`) |
| `js/format/epub.js`, `js/format/epub-check.js`, `js/format/kindle-preview.js`, `js/format/kindle-warnings.js` | 08 EPUB (E13.3): the builder, its 3 checks before download, the Kindle preview; kindle-warnings.js, the Kindle Ready box lines |
| `js/format/build.js` | Makes and checks the Print PDF and the EPUB (`kdpFormatBuild`), for 08 and 11. The copyright year is an input |
| `js/cover/build.js` | Makes and checks the print cover PDF and the Kindle JPG (`kdpCoverBuild`), for 09 and 11 |
| `js/book-metadata.js`, `css/metadata.css` | 10 Metadata (v3 stage 1): the screen, its autosave, Finish, the lock and Needs review |
| `js/metadata-rules.js` | 10's pure rules (`kdpMetadataRules`): the KDP checks, the Ready list, the AI answers, the description cleaner (`cleanHtml`) |
| `js/metadata-editor.js`, `js/metadata-keep.js` | 10's description editor; the copy of unsaved 10 fields on this computer, one per user and book (`kdpMetadataKeep`) |
| `js/book-publish.js`, `css/publish.css` | 11 Publish (v3 stage 2): the kit, Copy, the notes, offline, Mark as OK, the Files card, the finished book |
| `js/publish-rules.js` | 11's pure rules (`kdpPublishRules`): the kit rows, the notes, what stops Finish, what the zip holds, the metadata sheet. It uses the rules of 08, 09 and 10 and copies none |
| `js/publish-zip.js` | 11's zip (`kdpPublishZip`): read, make each file, read again, zip. Only reads |
| `js/publish-finish.js` | 11's two Finish dialogs (98b) |
| `js/book-aplus.js`, `css/aplus.css` | A+ Content (v3 stage 3), a view of 11 (`kdpAplusPage`): the page, its save with `rev`, the dialogs, Earlier versions, and the question before it is left |
| `js/aplus-rules.js` | A+'s pure rules (`kdpAplusRules`): KDP's A+ rules, the marks, the verdict, KDP's module names, the file names and the text file |
| `js/aplus/model.js`, `js/aplus/templates.js`, `js/aplus/cover-part.js`, `js/aplus/export.js` | The page model (the shape 0043 and 0044 store), the 5 story pictures, the cover on a picture, a picture to a file at KDP's size |
| `js/aplus/editor.js`, `js/cover/board.js` | The A+ picture editor (99b), made of 09's parts; `board.js` gives 09 and A+ each their board |
| `js/aplus/own.js`, `js/aplus/change-picture.js`, `js/aplus/page-picture.js` | Own pictures: the rules and words, the Change picture dialog, a picture of a page of the book |
| `js/aplus/draft.js`, `js/aplus/draft-card.js` | Draft A+ words: the rules, the card |
| `js/aplus/rules-card.js`, `js/aplus/download.js`, `js/aplus/download-card.js` | The rules card, the A+ zip (only reads), the Download card |
| `tests/` | `tests/*.test.js`, the pure rules (Deno); `tests/browser/<suite>/`, the mocked browser checks, one suite per screen (`publish` is 11, `aplus` is the A+ page). How to run them: `tests/README.md` |
| `tests/safari/` | Figures in real Safari: the 06 editor, Open in 06, the Kindle preview and the EPUB. It comes to the front and writes over the clipboard, so it is never in a sweep: read its `README.md` first. `chromium` in place of `safari` runs the same without a window |
| `tools/epubcheck.mjs`, `tools/print-fingerprint.mjs` | EPUBCheck 5.4.0 runner (tests only, pinned sha256) and the print bytes proof |
| `supabase/functions/` | Edge Functions: `generate` (AI) and `stock` (Pixabay and Unsplash search and pick, E16) |
| `tools/cover-*.mjs`, `tools/check-cover-fonts.mjs` | 09 font catalog and sprite, icon set, golden files |
| `THIRD-PARTY-NOTICES.md` | Licenses of the fonts, icons and libraries the app ships |
| `landing/` | The landing page (design 104): `index.html`, `assets/` (its pictures), `support.js` (the Claude Design runtime, unchanged), `vendor/` (React and fonts) |
| `design/` | Approved design: tokens, screens (40 = the NicheInk wordmark), logo |
| `kdplapRoadMap/` | Roadmap. `kdp_roadmap_md.md` is the current plan. |
| `CNAME`, `robots.txt` | Pages custom domain (written by GitHub) and the crawler rules for the site root |
| `.nojekyll` | GitHub Pages serves the files as they are. Never delete it: our docs hold `{{`, and Jekyll would stop the build |
| `KDP referance/`, `Inspriations/` | Private reference screenshots. Local only: not tracked, ignored by git. Never copy from them. |

Browser tests, when HOME is not the owner's home folder (some sandboxes change it): Playwright looks for its
browser under HOME and does not find it. Set `PLAYWRIGHT_BROWSERS_PATH=/Users/adnan/Library/Caches/ms-playwright`.
Keep each browser test file under 30 s: in auto mode the browser can be stopped after that time.

## 10. Writing style for UI text
Clear, simple words. Short sentences. Active voice. No em dashes.

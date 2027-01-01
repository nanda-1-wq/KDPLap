# New landing page: find-out and plan (Part 0)

Date: Dec 26, 2026. Branch `claude/landing` from main 6cb5013. No app code was changed.
Part 0b, same day: 12 app pictures of one made-up book (part 11), and the owner's answers (part 10).
Design: `design/screens/104-landing.dc.html` and `105-login.dc.html`, their PNG files, and the pictures in
`design/screens/104-landing/`. Checksums: `docs/reviews/landing-design.sha256`.
How I measured: the owner's page in real Chromium at 1440, 820 and 390, with its real fonts and the motion stopped.
Not done: Safari, a real phone, and a screen reader.

## 1. The sections

"No JS" and "Reduced motion" say what our page must show. The design page itself is no guide for "no JS": without its
runtime it shows raw template text such as `{{PLAYTEXT}}`. With reduced motion I watched it: nothing moves by itself.

| # | Section, id | Content | Behaviour and timing | No JS | Reduced motion |
|---|---|---|---|---|---|
| 1 | Header `.nb` | Logo, 4 links, Log in, Get started | Fixed. 88 px, then 68 px and dark after 24 px of scroll (72/64 at 900, 64/60 at 600). At 900 and below a burger opens a card with a focus trap, Escape and scroll lock | Links work. The menu is a plain open list under the logo | Same, no transition |
| 2 | Hero `.hp` | Giant word, h1, text, 2 buttons, 3 niches, the book, Pause | Book: closed 1.3 s, opens, waits 2.4 s, turns 3 times, flicks back, closes. A click opens or closes it. Text rises 0.9 to 1.2 s. The book floats 6.2 s and follows the mouse | Closed book as one picture | Open book, still |
| 3 | `#app` | App window, 12 screens, click spots | Starts at 08 Format. Back, Next and the rail change the screen. The window tilts with the scroll. At 600 and below a phone frame you swipe sideways | 08 Format as a picture | No tilt, no fade |
| 4 | Problem `.pb` | One long sentence, 17 facts | The ink fills the words with the scroll. The facts run in a 58 s loop and stop on hover | Full ink, facts in rows | Same as no JS |
| 5 | `#path` | 11 steps in 4 phases | A tour every 3.4 s. A click pauses it. Previous, Play, Next. On phones the step row scrolls to the current step | All 11 steps as a list | Paused, buttons work |
| 6 | `#tutorials` | 5 cards, all "Coming soon" | Hover 130 ms (750 ms lock), focus, click, or a swipe over 36 px brings a card to the middle | 5 cards in a row | Changes at once |
| 7 | `#shelf` | 9 books in 3D, a verse | Walks every 1.5 s in view. Hover at an edge moves it. A click opens a book. Swipe over 40 px | Books stand still | No walk, click works |
| 8 | `#features` | 10 tools and a picture window | Tour every 3.6 s in view (450 ms lock). Paused by hover or a tap. Never plays at 900 and below | All 10 texts open | Paused |
| 9 | `#files` | 3 cards drawn in CSS | Hover lifts a card | Same | No lift |
| 10 | `#trust` | 2 columns | None | Same | Same |
| 11 | `#pricing` | 3 plans, Monthly or Yearly | The switch changes the prices ($15/$31/$159 yearly, $19/$39/$199 monthly) | Yearly shown, no switch | Same |
| 12 | `#cta` | Last call, a book | The book opens on hover | Closed book | No opening move |
| 13 | Footer `.pr` | Links, disclaimer, giant word | A letter wave of 3.2 s | Same | No wave |

For the whole page: menu links glide 0.9 to 2.2 s, then move the focus to the section; with reduced motion they jump.
The wheel and the trackpad are the browser's own (the design made the wheel heavier, weight 0.55; the owner changed it
on Dec 28), and a scroll by hand ends a glide. The main button has a border that turns every 3.5 s.

**Breakpoints.** 1320: the hero book gets smaller with the page. 1180: side space 32 px, h1 38 px, smaller menu text.
900: burger menu, everything in one column, the Studio plan first, the Features picture above its list.
600: side space 20 px, hero buttons under each other, the phone frame. Also 1100 (one-line titles), 720 (shelf at 70%)
and `hover: none` (swipe hints). No sideways scroll at 1440, 820 or 390.

## 2. The Claude Design runtime, and what replaces it

| The runtime does | We do |
|---|---|
| Fills `{{…}}`, `<sc-for>` and `<sc-if>` with React (233 KB) | Write the words in the HTML, once. Our script only changes classes and `aria-*` |
| Keeps state in one class and draws the whole page again | One small function for each section, with its own state |
| Starts timers for the whole page | One clock: stops when the section is out of view or the tab is hidden |
| `vendor/open-from-disk.js` opens it by double click | Not needed |
| 267 inline styles and 103 different color codes | Classes, and named values once at the top of `landing.css` |

So the page is complete without JavaScript, and the runtime files never enter the repo. The script lines in the two
design files stay as the owner wrote them, so those files do not open by themselves here. The PNG files show them.

## 3. Weight

| Group | Now | When it should load |
|---|---|---|
| Hero book, 5 still pictures | 362 KB | The closed one first (28 KB). The others with the motion |
| Hero book, 19 motion sheets | 4,089 KB | Part 2 only, one group at a time |
| 12 app screens (all new, Part 0b) | 1,264 KB | 08 Format near the view. The others on the first press |
| The 5 of them on the video cards (01, 05, 06, 08, 09) | 572 KB of the 1,264 | Near the view. A smaller copy is enough for a card |
| Topic Lab, Pen Names (new webp files) | 137 KB | Near the view |
| Word Search, Sudoku (new) | 135 KB | Not now: their boxes have no picture until the whole website is done (owner, Jan 1, 2027) |
| React and the runtime | 233 KB | Never |
| Fonts, 7 Latin files | 251 KB | Bodoni Moda and Plex Sans first, the others with `swap` |

The design loads all hero files at once and the app screens after 1.2 s: more than 5 MB before the first scroll. **Targets:**
- First view, no motion: 450 KB or less in all, fonts included.
- The whole page scrolled, nothing pressed, no motion: 1.3 MB or less.
- Motion on a desktop: the opening (0.9 MB) loads after the page is ready. Each next group loads one turn ahead.
- Motion on a phone: half-size sheets. One trial sheet went from 68 KB to 28 KB, so about 1.7 MB in all. The owner
  must look at the quality. With reduced motion or "save data": no sheets.

## 4. Files

| File | What |
|---|---|
| `landing/index.html`, `landing/landing.css` | New content in the same two files. The address stays the same |
| `landing/landing.js` | Part 1: menu, steps, app window, cards, shelf, features, prices |
| `landing/motion.js`, `landing/hero-book.js` | Part 2: tours, ink, facts loop, scroll glide; the hero book |
| `landing/img/` | The pictures the page uses, with clear names. Each equals a file in the design folder |
| `landing/fonts/` | 7 woff2 files and the license texts |
| `THIRD-PARTY-NOTICES.md` | One new part: landing fonts |
| `tests/landing.test.js`, `tests/browser/landing/` | New tests |

**Fonts.** Bodoni Moda, Newsreader, IBM Plex Sans, IBM Plex Mono and Source Serif 4, all under the SIL Open Font
License 1.1. We take the files that Google Fonts serves, unchanged, with their sha256 in the notices. We do not cut them
ourselves, because the Plex license reserves the name for unchanged files. Then the page asks no other company for
anything. Today's landing still asks Google Fonts. Getting these files is a download: it needs the owner's OK.

**Colors.** `css/auth.css` uses the `--lp-*` tokens for the login pages, so I do not change them. The new page gets its
own names, `--ln-*`, once at the top of `landing.css`. `CLAUDE.md` §7 needs 2 lines: these names, and the 2 new fonts.

## 5. "NicheInk is not open yet."

Buttons: Log in and Get started (header and menu), Start your first book (hero, Author plan, last call, footer),
Choose Studio, Choose Publisher.

> **NicheInk is not open yet.**
> We are testing it on real books first.
> [ OK ]

- One small box in the middle of the screen, the same for every button. No form, no email field, no link.
- It is a `<button popovertarget>` with a `popover` box, `role="dialog"`, named by its title. The browser does the work.
- I tried it in Chromium: Enter and Space open it, the focus goes to OK, Escape and OK close it, and the focus goes back
  to the button. This also works without JavaScript. A click outside closes it. In the phone menu, the menu closes first.
- Safari must be tried in Part 1. If it fails there, I use `<dialog>` with a few lines of script.
- `login.html` keeps working by its address, so the owner and the tests still get in.

## 6. Texts that are not true today, or not finished (listed, not changed)

**Brackets, examples, dashed boxes**
1. Pricing: `[N] book projects` (all three plans), `[N] pen names`, `SAVE [20%]`, and EXAMPLE PRICE on every plan.
2. Features: dashed boxes for Word Search, Sudoku (we have both pictures now), Coloring Book, Low-content, Fiction.
3. Footer: dashed squares for YouTube, TikTok, Instagram and Facebook. About, Terms, Privacy and 3 book links go nowhere.
4. Login: `It expires in [10] minutes`, dashed Google and Facebook icons, the PREVIEW bar, the "You are in" preview text.

**Says more than the app does**
5. "AI helps at every step" (path), "AI help at every step" (last call, login), "AI helps you all the way" (in the hero
   picture). 08 Format and 11 Publish use no AI. Only the A+ page inside 11 does.
6. "plus puzzle and coloring tools" (Features). There is no coloring tool. The hero picture also shows a coloring page
   with no "coming soon", and the closing move starts from that page, so it cannot be cut out.
7. Hero: Fiction "Novels, short stories" and Low-content "Journals, planners", with no "coming soon". The app has neither.
8. "Short tutorials for every niche… Videos are on the way", and "Crossword" puzzles. No video and no crossword tool.
9. Plans: "Priority email support", "The most AI help each month", "Change or cancel your plan at any time". There are no
   plans or payments today. "Start your first book" while it is not open.
10. Login: "Log in with Facebook" and a 6-digit code. The app has Google, and a reset link by email. New sign-ups were
    off in my notes (not checked live today). The picture shows `app.nicheink.com`, which is not our address. There are no Terms or Privacy pages.

**Against our own rules**
11. "AI-powered" (h1, footer). The owner's own notes say: say "AI-assisted".
12. Disclaimer: "NicheInk is not affiliated with Amazon. Amazon KDP is a trademark of its owner." `CLAUDE.md` asks for
    "NicheInk is independent and not affiliated with Amazon."
13. Logo: 19 px, weight 600, no gap. Design 40c says 22 px, weight 700, 2 px gap.
14. Page title: "NicheInk hero · A Midnight". No description, no favicon, no viewport tag. Without a viewport tag a
    phone shows the desktop page, very small.

**Checked and true:** 6 trim sizes, 4 book styles, right-hand chapter start, Kindle preview, Word and Markdown, KDP cover
template, Amazon import (title, author, rank, reviews), stock photos, AI blurb, version history, Verify marks.

**The pictures.** 11 of the 12 app screens showed the owner's own book and pen name. Part 0b replaced them: all 12 now
show one made-up book. The second book on the shelf had a real title too. It is now "Twelve Pots and a Railing",
`NONFICTION · GUIDE`, in the design file and in the three `09-shelf` PNG files (owner).

## 7. Click areas, contrast, headings

| Check | 1440 | 820 | 390 |
|---|---|---|---|
| Click areas under 44 px | 2: Back and Next in the app window, 73 × 40 and 75 × 40 | 13: the same two (47 × 26) and the 11 rail spots, 32 × 29 | None |
| Text under 4.5:1 | None | "Topic Lab" and its label under the picture: 1.1 and 1.9. The picture covers them | "NONFICTION · COMING SOON" on the middle video card: 2.1 and 1.8 |

- Other lowest values: section titles 4.8 (large), main button 4.9, words before the ink arrives 3.4 (24 px or more, so
  3:1 is enough). The big pale step number has 1.2. It is only decoration.
- The open phone menu is fine: every row is 44 px or more, and no text is under 4.5:1.
- Login: no text under 4.5:1 in 9 states at 2 widths ("Check your email" and "Done" were not measured). Small: "Log in"
  under the sign-up form (38 × 44), and the checkboxes: 16 px, in labels 24 px high (log in) and 39 px high (sign up).
  The PREVIEW buttons go away.
- Headings: one h1, then h2 and h3 with no jump, on both pages. There is no `<main>`. We add it, and a skip link.
- Other faults in the design: at 820 the Features picture is 470 px high in a 340 px box. At 390 it goes over by 15 px.
  A few mirrored letters show at the edge of the "Home Composting" book.

## 8. Tests that pin today's page, and the old files

- `tests/brand-name.test.js` pins the title, the description, the lead text, "IN EARLY TESTING", the "Built by" line, the
  X link, the disclaimer in a `<span>`, the wordmark and its sizes, and the style count of 9. Part 1 changes only these
  lines. It keeps: relative links only, no "KDP Lab", robots.txt, the disclaimer, and design 40c (Q2).
- `tests/browser/books/t-brand.js` checks the same page at 1440 and 390, in light and dark, and with 200% text. The new
  page has one look, so the light and dark pair goes. The 200% check stays.
- `tests/README.md` and `README.md` name the page. The root `index.html` keeps sending people to `landing/index.html`.
- `landing/archive/` (3 old files, the KDP Lab page) stays as it is. Nothing links to it, and robots.txt keeps crawlers
  away. Today's landing goes into git history, not into the archive.

## 9. The two parts

The page is an animated page (owner). **It is merged only after Part 2, never after Part 1 alone.** Part 1 is a step on
the branch, so that every word, picture and button is right before anything moves.

**Part 1: all sections, no motion.** Every section, word, picture and font at all widths. Everything works on a click or
a key and changes at once. The hero shows the closed book. The message box. The faults in 7 are fixed. Proof:
- Each section next to its design PNG at 1440, 820 and 390, looked at one by one, with a list of every difference.
- New Deno test: no `{{`, no brackets, "Crossword" is still there (owner, Dec 30), no outside address, every picture has a size and an alt text, one h1,
  the 4 menu links point to real sections. The changed brand test passes.
- New browser suite: every button by mouse and by keyboard, focus and Escape, menu, message box, no JavaScript, 200%
  text, no sideways scroll, click areas of 44 px, contrast of 4.5:1, no request to another site, and the weight targets.
- The whole test sweep before and after. Then Safari by hand.

**Part 2: all the motion of the design.** Nothing from the list in 1 is left out: the header that shrinks, the hero book
with its float and its mouse move, the rising text, the turning button border, the window tilt and its screen changes,
the ink, the facts loop, the tour of the 11 steps, the video cards, the shelf walk and the opening book, the tour of the
features, the file cards, the book of the last call, the letter wave, and the menu glide (not the heavier wheel: owner, Dec 28). Proof:
- One row for each move above: seen in the design, seen in our page, same timing. No row may be empty.
- The timings in 1, checked with a stopped clock, not by waiting.
- With reduced motion: no running animation, no timer, no motion sheet loaded.
- Out of view or in a hidden tab, everything stops. Pause buttons work and stay paused. Nothing jumps while loading.
- The weight targets for desktop and phone. A short screen recording for the owner. Safari by hand.

The login pages (105) are a job of their own later: they change real sign-in code. Main does not change until the owner
says merge, after Part 2. A merge puts the page live.

## 10. The owner's answers (decided Dec 26, 2026, 21:01)

- **Q1. App pictures:** all taken again with the made-up book. Done in Part 0b, see 11.
- **Q2. Logo:** design 40c (22 px, bold, 2 px gap), as in the app.
- **Q3. Prices:** the demo prices and EXAMPLE PRICE stay. No brackets: "SAVE 20%". The `[N]` lines become words without
  a number, see the table.
- **Q4. Fiction, low-content, coloring:** "Coming soon" in the hero strip and in the Features text. The coloring page in
  the hero book may stay. "Crossword" stays (owner, Dec 30: he will build the tool): the Puzzle books card says
  "Crossword, word search and sudoku interiors."
- **Q5. AI words:** "AI-assisted", and "AI helps at most steps".
- **Q6. The message:** the words in 5, as written.
- **Q7. Word Search and Sudoku:** the two boxes stay without pictures until the whole website is done (owner,
  Jan 1, 2027). They say "WORD SEARCH MAKER" and "SUDOKU MAKER", with "Screen to come".
- **Q8. Footer:** About, Terms and Privacy stay as plain words, not links. The 4 empty social squares go out. Contact stays.
- **Q9. Page title:** "NicheInk · An AI studio for nonfiction books".
- **Q10.** Yes: fix the faults in 7, download the 7 fonts, add the 2 lines to `CLAUDE.md`.
- **Motion:** Part 2 builds all the motion of the design. The page is merged only after Part 2.

**The `[N]` lines, decided by the owner:**

| Plan | In the design | On the page |
|---|---|---|
| Author | `[N] book projects` | A few book projects at a time |
| Studio | `[N] book projects` | More book projects than Author |
| Publisher | `[N] book projects, our highest limit` | The most book projects of any plan |
| Publisher | `[N] pen names, our highest limit` | The most pen names of any plan |

**The footer, decided by the owner:** the whole "Handles" column stays out, names and squares, until the accounts exist.
Under "Books", Nonfiction, Fiction and Low-content are plain words, not links. Fiction and Low-content say "Coming soon".

## 11. The 12 app pictures (Part 0b)

Files: `design/screens/104-landing/app-01-brief.webp` to `app-11-publish.webp`, and `app-aplus.webp`. 2000 × 1128, the
real app with the test mocks, the rail closed, no focus ring. Both design files point to them.

**One book in all of them:** "Twelve Pots and a Railing. Small balcony gardens for busy renters", by Nora Halewick. 6 × 9,
white paper, 5 chapters, 16 sections, 48 pages (47 and 1 blank, counted by the real print engine), spine 0.108 in, cover
12.358 × 9.25 in. Dates run from Oct 12 to Dec 18, 2026. No price of the book is shown anywhere.

**Sources.** The cover picture (pots on a railing) is a drawing by Claude Code. The cover and the A+ pictures are drawn by
the app from it. All words are by Claude Code. No stock photo, no AI picture, no real person.

**Click spots against the old pictures.** Back and Next: the same (1 px on 09). The rail: 1 px lower, 2 px on 09. "Go to
08 Format" in 07: within 1 px. "Back to 11 Publish" on the A+ page: the same. **One moved:** the A+ card in 11 is 55 px
higher. The old spot `at(1500, 976, 456, 152)` still covers its button. In Part 1 use `at(1508, 924, 454, 204)`, which
covers the whole card.

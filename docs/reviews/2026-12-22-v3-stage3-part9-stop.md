# v3 stage 3, Part 9: STOP 9 report (Dec 22, 2026)

## Part 9b (after the STOP 9 review, Dec 22). Where it differs from the text below, 9b is right.

- **The overlay was backwards.** KDP's names are about the words. `look: 'dark'` now draws dark words on a light box
  (surface 86 %), `'light'` light words on a dark box (ink 80 %). The stored values, 0044, OVERLAY and moduleName are the same.
  The choice is "Words on the box": "Dark words" / "Light words". The status line and the two Add module lines say it too.
  No other place tied dark to a dark box (editor, templates, the p9 script).
- **The prompt** (`lib/aplus_ai.ts`) now lists the certification words, "Kindle Unlimited" and "Kindle+" under "never write".
  One test checks the line and that our own rules drop each of its words. The prompt snapshot has the new line and hash.
- Functions tree: **e02f670bc9dbcdc34dc5f58af547eb9351f0d003** (was 4dde623f). Not deployed.
- The id dd26b2f1 given at STOP 9b was a whole-repository tree (zsh quoting slip); the functions tree is e02f670b.
- Failing first: 7 overlay checks and the prompt test. The Add module check had a mistake of mine in its first run, so it
  was not seen failing on the old lines.
- After: aplus 34 files 677 pass, 1 fail (t-mods 112/0); Deno 2,819/0; generate 591/0.
- The 1 fail is `t-page-first`, "11 draws its own page again". It fails on unchanged HEAD too (3 of 3 today). Cause: 11 draws
  its frame at once, then the A+ mock answers 11's reads with nothing and 11 says "Book not found". The check passes only if
  it looks in between. The fix is in the test's mock, not in the app. Not done: it is outside 9b.
- Taken again, and all opened: p9-overlay-dark, p9-overlay-light, p9-overlay-empty, p9-add (1440 and 900). In the two overlay
  pictures the card has number 02, because the script made a page with 2 modules only.

The other module types and Add module (design 99e cards 15, 16, 18 and 20). Branch `claude/v3-stage3-aplus`, on c56e84d.
Not committed, not pushed. No apply, no deploy. Book 919ca117 not touched. Part 10 not started. Repository files were
changed with the Write and Edit tools only. All checks ran on the mock.

**`supabase/functions` changed** (one file, the word lists): tree 44cb4c72 → **4dde623f**. The deploy waits for the
owner's word. Until then the server does not mark the new words in an AI answer; the page does.

## Files

Changed:
- `js/book-aplus.js`: the cards of each type, Add module, one place per picture, Dark / Light, the names.
- `js/aplus/editor.js`: the board at the module's size, the layer tick, the red "No words" box, fitting the board.
- `js/aplus-rules.js`: Kindle Unlimited, Kindle+, the certification words, picture texts in the check and the text file.
- `supabase/functions/generate/lib/aplus_words.ts`: the same word rules (the parity test needs both).
- `css/aplus.css`: tokens only, no raw color.
- `tests/aplus-rules.test.js`, `tests/fixtures/aplus-corpus.js`, `tests/browser/aplus/mock.js`, a comment in `tests/browser/run.sh`.

New: `tests/browser/aplus/t-mods-{add,three,kinds,tick,900}.js` (108 checks), `t-shots-p9.js` (pictures only).

Not changed: `js/cover`, `js/aplus/model.js`, `change-picture.js`, `own.js`, `export.js`, `templates.js`, the AI prompt.

## Screenshots and their designs

In `tests/browser/shots/aplus/` (gitignored), each as `-1440.png` and `-900.png`. I opened all 24. After the fixes below
I took all 24 again and opened four of them: ed-600 (1440, 900), overlay-empty-1440 and three-900.
The design is `design/screens/99e-aplus-states-3-1440.png` (and `-900.png`).

| Shot | Design |
|---|---|
| p9-add, p9-add-end | 99e card 16, Add module, all 17 |
| p9-left, p9-right | 99e card 15, Single Left and Right |
| p9-three | 99e card 15, Three Images |
| p9-overlay-dark, p9-overlay-light | 99e card 15, the overlay |
| p9-text | 99e card 15, Standard Text |
| p9-three-empty, p9-overlay-empty | not drawn: as Add makes them |
| p9-ed-600 | 99b with 99e card 18 (the red box) and card 20 (900) |
| p9-ed-1940 | 99b and 99e card 20 |

Fixed after looking:
- The prompt's hint promised "NicheInk adds the words as layers" on pictures where KDP allows no words.
- The red box pushed the bottom of a square board out of the window.
- At 900 a square board grew to 135 % and pushed the tools under the window.
- On an empty overlay the box covered "No picture yet".

## Differences from the design

1. **7 of 17, not 6.** KDP lists the overlay twice (Dark, Light), so 7 rows have Add and 10 say "Make this one on KDP".
   The prompt's own list also names 7. The line under the list says 7.
2. Names are KDP's, from the plan's list. 99e has older ones ("Standard Three Images and Text", "Image & Text Overlay").
3. Each row has a short line of what the module is, and its size. 99e has names only.
4. The 5 story pictures stay above the list. 99e does not draw them.
5. The cards are full cards (buttons, alt text, prompt). 99e draws only the picture and its words.
6. The Dark / Light choice is not drawn. It uses the two-tab style of Change picture.
7. A square board at 900 stops at 100 %. Card 20 says it fits the width.

## Tests

Failing first, against a worktree of HEAD: all 5 t-mods files end in an error there (6 PASS, 9 FAIL, 5 ERR). The page
code was written before these browser tests ran. The word rules: 69 passed and 8 failed before the rules changed.
After that run two checks were added (the board in view, the prompt's hint) and three changed: the size chips are
stricter, and the 900 check now expects 100 % at most.

| | Before (HEAD) | After |
|---|---|---|
| aplus, old files (29) | 566/0 | 566/0 |
| aplus, t-mods (5 files) | all fail | 108/0 |
| publish (9 files, fresh browser for t-zip-same) | 387/0 | 387/0 |
| metadata (15 files) | 633/0 | 633/0 |
| A+ goldens | 134/0 | 134/0 |
| Deno tests/ (with parity) | 2,812/0 | 2,819/0 |
| generate | 590/0 | 590/0 |
| SQL t0043 and t0044 | 818/0 | 818/0 |

- Cover not run after: `js/cover` was not touched (before: 2,586/0). T8 in the repository was not changed.
- The after-sweeps ran files side by side in several browsers. My first try opened them all at once and 9 files gave no
  result. That was my runner; the browsers now open one by one, and the numbers above are from complete runs.
- `t-page-first` is the known unstable check. It passed.

**Write allow-list: held.** The t-mods files check every write: book_aplus, book_aplus_history, and cover_assets with the
user's own folder for uploads. Adding a module makes no AI call.

## The rules

- "Kindle Unlimited" and "Kindle+" are red and markable. They use the time rule, so the sentence is the one about time.
- Certification words are red and markable: "Add who certified it and the year, then Mark as OK."
- Two sentences of the "clean" test list are now marked, as the rule asks: "A proven path" and "Proven by years of use in
  my own class".
- Not marked: a denial ("not certified", "never tested") and "what approved means". This is my choice.

## Choices the plan does not cover

- In Three Images each picture has its own address: `&module=<picture id>`. The module's id opens picture 1.
- Each of the three pictures has its own prompt field.
- Ready shows only when every picture is there and has alt text. Standard Text never shows Ready.
- An empty picture says "No picture yet" and does not ask for alt text yet.
- "Add it on KDP" names the modules in order, and says to paste the words.
- Text limits: headline 160 and body 1,000 as before; Standard Text 6,000 (99e). I found no KDP page that confirms them.
- The layer tick: uploads placed as layers before this Part have none, so they are asked about once more. Replace takes the
  new file's tick. A page of the book has none.
- The text file keeps the module's Headline and Body lines for Three Images too (they are empty there).

## For you to decide

- Decided (owner, Dec 22): the AI prompt tells the model to avoid these words. Done in Part 9b; it needs the deploy.

## Shell use beyond tests and git status/diff

In the session scratchpad only: a temporary git worktree of HEAD (now removed), test runners written with the Write tool,
logs, and a temporary git index to compute the tree id. The test server, database and browsers I started are stopped.

## git status --short (this Part's lines)

```
 M css/aplus.css
 M js/aplus-rules.js
 M js/aplus/editor.js
 M js/book-aplus.js
 M supabase/functions/generate/__snapshots__/snapshot.test.ts.snap
 M supabase/functions/generate/lib.aplus_words.test.ts
 M supabase/functions/generate/lib/aplus_ai.ts
 M supabase/functions/generate/lib/aplus_words.ts
 M tests/aplus-rules.test.js
 M tests/browser/aplus/mock.js
 M tests/browser/run.sh
 M tests/fixtures/aplus-corpus.js
?? docs/reviews/2026-12-22-v3-stage3-part9-stop.md
?? tests/browser/aplus/t-mods-900.js
?? tests/browser/aplus/t-mods-add.js
?? tests/browser/aplus/t-mods-kinds.js
?? tests/browser/aplus/t-mods-three.js
?? tests/browser/aplus/t-mods-tick.js
?? tests/browser/aplus/t-shots-p9.js
```

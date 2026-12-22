# v3 stage 3, Part 7: STOP 7 report (Dec 21, 2026)

Own pictures and Change picture (design 99e cards 13 to 18). Branch `claude/v3-stage3-aplus`, on 0e26cae (Part 6).
Not committed, not pushed. No apply, no deploy. Book 919ca117 not touched. Part 8 not started. Every file was changed
with the Write and Edit tools only. All checks ran on the mock; nothing was tried on the live site.

## Files

New:
- `js/aplus/change-picture.js`: what is inside the Change picture dialog (From your book, Upload your own, the crop, the
  one tick for a picked upload).
- `js/aplus/own.js`: the pure rules of an own picture (the words of each error, the crop, the layer under the layers).
- `js/aplus/page-picture.js`: makes a page picture from the Print PDF (spread, contents, a chapter's first page).
- `tests/aplus-own.test.js` (10), `tests/browser/aplus/t-own-{book,editor,fail,keys,list,missing,page,upload}.js` (138),
  `tests/browser/cover/t-aplus-use.js` (14), `tests/browser/cover/t-assets-full.js` (11).
- `tests/browser/{aplus,cover}/t-shots-p7.js` (pictures only, never in a sweep).

Changed:
- `js/book-aplus.js`: Change picture on; the 'remake' snapshot, then the new picture; Picture missing; the own picture's
  lines; "Say what the picture shows."
- `js/aplus/editor.js`: Upload image on; the own picture under the layers; the "09 Cover" words.
- `js/aplus/templates.js` (About the author, the two covers), `js/aplus/export.js` (draws the own picture).
- `js/cover/images.js`, `image-prep.js`, `stock.js`, `split-panel.js`, `css/cover.css`: the 600 words, the remove question.
- `js/supabase.js`: `coverAssetUse` also reads which A+ modules use a picture (a read only).
- `js/format/build.js`: also returns the page numbers the engine already gives (`meta`).
- `css/aplus.css`, `app/book.html`, `tests/lib/aplus-load.js`, both `mock.js`, one comment in `run.sh`.
- Old tests that said the opposite of this Part: `t-page-cards`, `t-page-narrow` and `t-editor-open` (Change picture was
  off), `t-editor-upload` (Upload was off, a pick asked nothing), `t-editor-panels` ("09 Cover").

## Screenshots and their designs

In `tests/browser/shots/aplus/` (gitignored), each as `-1440.png` and `-900.png`. I opened them all.
The design is `design/screens/99e-aplus-states-3-1440.png`.

| Shot | 99e |
|---|---|
| p7-13-own, p7-13-own-on, p7-13-crop | card 13, upload with the 2 ticks, crop |
| p7-13-small, p7-13-type, p7-13-big | card 13, the errors |
| p7-13-uploading, p7-13-failed | uploading, failed |
| p7-17-full | card 17, the 600 limit |
| p7-16-book, p7-16-nobio, p7-16-making | Change picture; a tile that is off; a page picture being made |
| p7-16-spread, p7-16-author, p7-13-card | the module after it (99, 99c) |
| p7-14-missing | card 14, Picture missing |
| p7-18-words | an upload that has no "no words" tick yet |
| p7-ed-off, p7-ed-on, p7-ed-ask, p7-ed-full, p7-ed-own | the editor's Upload panel; an own picture under a text (99b, 99f) |
| `shots/cover/` p7-09-remove, p7-09-remove-old | card 14, 09's question with and without A+ |

Fixed after looking: "Ready" showed next to "Say what the picture shows." (now it waits for the alt text); 09's
"Remove picture" was squeezed on two lines; "970 × 600" broke over two lines in the red box.

## Differences from the design

1. Uploading shows no percent (99e: 60%): 09's upload path does not give one.
2. The "From your book" tiles are gray, not navy and sand (CLAUDE.md §7: no brand color on buttons).
3. Cancel and Use this picture are at the right, as in every NicheInk dialog (99e: left).
4. Under Upload your own there is also a list, "Your uploads". 99e draws none; item 2 of the plan needs a place to pick.
5. A tile that cannot be used is off, with its reason under it ("Add a bio in Pen Names first.").
6. "Open Uploads" opens 09 Cover, where Uploads lives.
7. 09's question keeps 09's red button and its line "The file is deleted. This cannot be undone." (99e: a black button).
   With the longer "Remove picture", Cancel goes under it.
8. The Picture missing card has one Change picture, in the card's row (99e draws it in the amber box). It was there twice
   at STOP 7; fixed in Part 7b (Dec 22), with a check that failed first. After it: t-own-missing 13/0, aplus 442/0
   (t-own* 140).
9. 99d card 2's line "You can still add a module with your own picture." is not on the page yet: Add module offers only
   the five story modules until Part 9.

## Tests

Failing first, on HEAD from a temporary worktree: all 8 t-own files failed (no Change picture to press),
t-aplus-use had 6 fails, t-assets-full 3 or more.

| | Before (HEAD) | After |
|---|---|---|
| aplus t-page* + t-editor* (15 files) | 300 + 1 fail | 302/0 (one new check) |
| aplus t-own* (8 files) | all fail | 138/0 |
| cover (43 files, no t-shots) | 2,561/0 | 2,561/0, and 25 new checks in 2 new files |
| publish (9 files) | 375 + 1 err | 375 + 1 err in the sweep, 387/0 with a fresh browser |
| metadata (15 files) | 633/0 | 633/0 |
| format (19 files) | not run | 630/0 |
| Deno tests/ | 2,785/0 | 2,795/0 |
| generate, stock | 590/0, 154/0 | 590/0, 154/0 |
| A+ goldens | 134/0 | 134/0 |

- The one fail before is the known flaky check in t-page-first; it passed in both of the last two runs.
- The publish err is t-zip-same, and the cause is now known. t-rail puts a stub in the place of 09, and the stub stays in
  the shared browser, so t-zip-same waits for a 09 that never comes. Alone in a fresh browser it passes on this build
  (13/0: the zip has the same bytes as 08 and 09). I did not get a fresh-browser run of HEAD: my second try was served by
  the main folder. Part 6's 387 has the same 13.
- After the last full sweep I changed one CSS line (the line break in the red box), then ran the whole aplus suite again.
- During the build one cover run stalled (t-stock-retry, then t-stock and t-records failed with it). Alone, and in the
  last sweep, all three pass with the counts of HEAD.
- No pick-retry NOTE lines. (t-kindle prints 3 NOTE lines of its own: timings.)
- T8 (`73-locked-1024.png`) was changed by the cover sweep and restored.

09 proof, equal before and after: the cover golden; the 3 fingerprints (6c329ff7…, 5979bce3…, 818d16ad…); the 76 hashes,
line for line; the 24 split fixtures; the 43 cover files above.

**Write allow-list: held.** The t-own tests that write check every one: only book_aplus, book_aplus_history, cover_assets
(insert) and files under the user's own folder in `covers`. A file whose row fails is taken away again. The delete stays
in 09's own remove.

## Choices the plan does not cover

- The crop is saved as a new file in the module's shape, at most twice its size and never enlarged. The first file is not
  kept, so a crop cannot be changed later: upload again.
- A picked upload is not cropped: it fills the module from its middle.
- Order: the file, the snapshot, the page. If the snapshot fails, nothing changes on the page, and Try again uses the
  file already kept.
- Page pictures and About the author are off on modules where KDP allows no words on the picture.
- A bio that is too long ends early at a whole word, and the status line says so. Its line breaks become spaces.
- Split cover counts first: "This cover needs 14 new pictures, and you have room for 6…". Nothing is imported then.

## 0044 (nothing needed for this Part)

Two things you may want in it, next to the text per picture already decided for Part 9:
1. The "no words" tick for a picture added as a **layer** in the editor. There is no column for it, so it is remembered
   only until the page is loaded again. An own picture keeps its time, as 0043 says.
2. `own.crop`, if a crop should be changeable later.

## Later list (add)

- `tests/browser/publish/t-rail.js` should take its 09 stub away, or run.sh should open a fresh browser for each file.

## Shell use beyond tests and git status/diff

A temporary git worktree of HEAD, with the test cache copied into it (`cp -R`), now removed. `git restore` for T8. The
test server and test browsers I started are stopped.

## git status --short (this Part's lines)

```
 M app/book.html
 M css/aplus.css
 M css/cover.css
 M js/aplus/editor.js
 M js/aplus/export.js
 M js/aplus/templates.js
 M js/book-aplus.js
 M js/cover/image-prep.js
 M js/cover/images.js
 M js/cover/split-panel.js
 M js/cover/stock.js
 M js/format/build.js
 M js/supabase.js
 M tests/browser/aplus/mock.js
 M tests/browser/aplus/t-editor-open.js
 M tests/browser/aplus/t-editor-panels.js
 M tests/browser/aplus/t-editor-upload.js
 M tests/browser/aplus/t-page-cards.js
 M tests/browser/aplus/t-page-narrow.js
 M tests/browser/cover/mock.js
 M tests/browser/run.sh
 M tests/lib/aplus-load.js
?? docs/reviews/2026-12-21-v3-stage3-part7-stop.md
?? js/aplus/change-picture.js
?? js/aplus/own.js
?? js/aplus/page-picture.js
?? tests/aplus-own.test.js
?? tests/browser/aplus/t-own-book.js
?? tests/browser/aplus/t-own-editor.js
?? tests/browser/aplus/t-own-fail.js
?? tests/browser/aplus/t-own-keys.js
?? tests/browser/aplus/t-own-list.js
?? tests/browser/aplus/t-own-missing.js
?? tests/browser/aplus/t-own-page.js
?? tests/browser/aplus/t-own-upload.js
?? tests/browser/aplus/t-shots-p7.js
?? tests/browser/cover/t-aplus-use.js
?? tests/browser/cover/t-assets-full.js
?? tests/browser/cover/t-shots-p7.js
```

Nine more untracked items were there before this Part and are not part of it (e22-findout, e19-stop2, e19-stop3,
package-gate-g1-notes, package-gate-g3/stop14b, stop2a and stop8, produce-gate-2-g1-notes, "outside cover/").

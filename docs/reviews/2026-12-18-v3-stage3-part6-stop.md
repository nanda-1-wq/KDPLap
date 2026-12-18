# v3 stage 3, Part 6: STOP 6 report (Dec 18, 2026)

The A+ picture editor (design 99b with the 99f panels, the 99e editor cards) and its phone view. Branch
`claude/v3-stage3-aplus`, on 9b69c12 (Part 5). Not committed, not pushed. No apply, no deploy. Book 919ca117 not
touched. Part 7 not started. Every file was changed with the Write and Edit tools only.

## Files

New:
- `js/aplus/editor.js` (`kdpAplus.editor`): the editor for one module's picture, built from 09's parts. The layers
  list, the tools, the 970 × 600 board, the right panel (the text layer, the rules on its words, the phone view), the
  panels of 99f, the selection bars, undo and redo, the states of 99e card 18, the 900 layout of 99e card 20.
- `js/cover/board.js` (`kdpCover.board`): the board size that 09's view, images and multi read. The STOP 4 decision:
  `E.geo` is no longer read inside view.js. `board.geo(E)` gives the A+ board when the editor has one, else 09's
  cover geometry as before. `board.paint` paints with the editor's own painter when it has one, else `render.paint`.
- `tests/browser/aplus/t-editor-{open,layers,panels,text,bars,upload,save,narrow}.js` (159 checks).
- `tests/browser/aplus/t-shots-p6.js` (pictures only, never in a sweep).

Changed:
- `js/book-aplus.js`: Edit picture is on and opens the editor in the page's place at `&module=<id>`. Back and Done
  return to the page with the focus on that card's Edit picture. The header in the editor: the module label, Undo,
  Redo, Done and the save state. An edit goes back into the page (layers and background; made.key kept), is saved
  by Part 5's save path with its rev, and the card is drawn again. The two-tab choice closes and opens the editor
  again on the saved picture. Change picture stays off ("Change picture comes in a later update.").
- `js/book.js`: the module in the address (`readModule`, only for the aplus view), `ctx.viewModule()`,
  `ctx.setViewModule()` (push or replace), `ctx.refreshHead()`. `paintHead()` is taken out of `renderStep`, and it
  now sets the tab title (the duplicate line in renderStep is gone, so tests/brand-name.test.js still counts 5).
  Back uses the view's `onBack` when it has one. Browser Back between the page and one module only swaps the module.
- `js/book-publish.js`: hands `moduleChanged` to the A+ page.
- `app/book.html`: loads `js/cover/board.js` and `js/aplus/editor.js`.
- `css/aplus.css`: the Part 6 section, with `--app-ape-*` sizes named once at the top. Tokens only, no raw colors.
- 09 files, small changes. Each one leaves 09 as it was (see "09 proof"):
  - `js/cover/view.js`, `images.js`, `multi.js`: read `C.board.geo(E)` (and `C.board.paint`) in place of
    `C.geo.geo(E.cover.fmt)`. On a flat board (A+ only), view.js leaves out the template overlay and labels the
    canvas "Picture, W × H px".
  - `js/cover/shapes-ui.js`: `panelHtml(E, o)` takes optional words and the panel name (A+ passes them; 09 passes
    none). `loadIcons` lets its promise go when it settles, so a failed load can be tried again.
  - `js/cover/layers-panel.js`: `html(E, o)` takes optional warn, empty and help words.
  - `js/cover/text.js`: exports `fontsHtml` (the font list) for the A+ text panel.
  - `js/cover/picker.js`: an `rgbOnly` flag (A+ only): no CMYK line, no ready-made swatches, a preview and an RGB
    readout. 09 never sets it.
- `tests/browser/aplus/mock.js`: the editor helpers (`AP.edit`, `edReady`, `ed`, `tool`, `bar`, `pick`, `row`,
  `settle`, the uploads and pictures of the read).
- `tests/browser/aplus/t-page-cards.js`, `t-page-narrow.js`: Part 5 checked "Edit picture is off" and a card's Tab
  order without it. Both now check Part 6's rule (Edit picture on, in the Tab order after Remove).
- `tests/browser/run.sh`: one comment line (the aplus suite has t-editor-* and t-shots-p6).

## Screenshots (tests/browser/shots/aplus/, gitignored) and their designs

| Shot | Design |
|---|---|
| p6-99b-1440.png | 99b-aplus-editor-1440.png (module 03, a 22 px card line selected) |
| p6-99b-900.png | 99e-aplus-states-3-900.png, card 20 (editor at 900 wide) |
| p6-99f-shapes.png, p6-99f-icons.png, p6-99f-icons-none.png, p6-99f-icons-error.png | 99f Shapes, Icons |
| p6-99f-book.png, p6-99f-upload.png | 99f Book, Upload |
| p6-99f-colors.png (Fill color), p6-99f-bg.png (nothing selected) | 99f Colors, Nothing selected |
| p6-99e-17-picture.png, -shape.png, -icon.png, -several.png | 99e card 17 |
| p6-99e-18-loading.png, -notsaved.png, -offline.png | 99e card 18 |

I opened all 17. Fixed after looking:
- Letter case: neither button was pressed. Now the case the text is in is pressed (Sentence wins when both read the
  same), as 99b shows. New checks in t-editor-text.
- Colors: the eyedropper and the preview ran out of the picker card, then the Hex box cut its last letter. The Hex
  box now shrinks and the card has less padding. New check in t-editor-panels (inside the card, the whole hex shows).
- The loading shot caught the page's own loading. It now holds the picture's fonts back for a moment and shows the
  editor's "Opening the picture…".

## Differences from the design

From reusing 09's parts as they are (the prompt says reuse, do not copy):
1. Panels are 09's width (240 px), so Shapes and Icons show 3 tiles a row (99f: 4 and 5).
2. Icons: 48 a page with "Show more (N more)", 09's paging (99f draws 10 and "Show more (1,009)").
3. The icon load error is 09's: red words and Retry, with no box and no icon (99f draws a red box with a title).
   "No icon matches "xyz"." uses 09's straight quotes.
4. The Hue control is 09's slider, not the rainbow bar 99f draws. "Recent" shows once a color has been used.
5. The bars look like 09's: Remove is the red bin button, Opacity shows its percent, the shape bar starts with the
   shape's name. The order and names are 99e card 17's.
6. Several layers: 09's "Done" button stays after Remove. 09's "Align centers left to right" reads "Align center".
7. A selection bar shows above the picture when a layer is selected (99b draws none). As in 09, the picture moves
   down by the bar's height when it shows. See the open point below.

Choices on this screen:
8. Layers: one row per layer, with 09's eye, lock and menu (99b groups "4 icons" and "4 tiles" in one row each;
   the prompt says no groups).
9. Book: the two cover tiles are plain dark tiles with their names, not cover pictures. The rows show the value
   where there is one ("Title · Micro Study Habits…"), as 99f does for Title and Pen name.
10. Upload: the "Upload image" button is off, with "Coming next." under it (Part 7). The tiles in the shots show
    the mock's one test picture ("Aa"), not real uploads.
11. Text color: the cover's colors as swatches, then "More colors" (09's picker). 99b draws 5 swatches only.
12. Not saved: "Your last change is not saved yet. Check your connection, then press Retry." 99e says "kept on this
    computer. NicheInk retries", but this Part keeps nothing on the computer and does not retry by itself.
13. 99e card 18's "No words on this picture" is Part 7 (own pictures and the no-words tick). Text effects are left
    out.
14. At 900 wide, Layers stays one of the pills, and its list is the panel under them (99e card 20 says "Layers
    fold into a list").
15. Wide: the page is locked to the window height (09's rule for its editor). Under 1100 px it scrolls as one column.

## Tests

Failing first: on HEAD (9b69c12, from a temporary worktree), all 8 t-editor files failed (open: 1 FAIL and an
ERR; the other 7: ERR, the editor never opens).

New suite, aplus t-editor*: 159/0 in the last full aplus sweep and in two more sweeps of the 8 files.
bars 20, layers 22, narrow 17, open 19, panels 25, save 19, text 22, upload 15. Each file runs in 2 to 7 s.

Counts before (HEAD worktree) → after. The first HEAD sweep had four files that did not run cleanly; I ran each
of them alone on HEAD, and the "before" numbers below use those runs:

| | Before (HEAD) | After |
|---|---|---|
| aplus t-page* (7 files) | 136 | 136 |
| aplus t-editor* (8 files) | 0 (all fail) | 159/0 |
| cover (43 files, no t-shots) | 2,561 | 2,561/0 |
| publish (9 files) | 387 | 387/0 |
| metadata (15 files) | 633 | 633/0 |
| Deno tests/ | 2,785/0 | 2,785/0 |
| generate | 590/0 | 590/0 |
| A+ goldens (t-templates-real.mjs) | 134/0 | 134/0, the same picture hashes |

Notes on the counts:
- The HEAD sweep's four files: cover/t-my (43 + 1 FAIL in the sweep, 44 alone, twice), publish/t-finish-done (no
  output in the sweep, 22 alone), metadata/t-a11y (2 + ERR in the sweep, 47 alone), aplus/t-page-cards (ERR in the
  sweep, 29 alone).
- metadata/t-title-ai shows "1 err" in both sweeps. That is my sweep script: one PASS line reads "no mock errors
  (ERR generate body)". It is 21/0 on both sides.
- aplus/t-page-first fails one check ("11 draws its own page again") 3 times in 5 on HEAD and 3 times in 5 after.
  It is a Part 5 flaky check, not caused by this Part. Later list.
- aplus/t-page-save once took 156 s with an ERR in the after sweep. Alone it is 20/0 (twice, 8 s), and 20/0 in the
  next two sweeps.
- cover/t-export.js takes 44 s before and 43 s after, over the 30 s limit in both. Later list.
- The cover run changed docs/reviews/e16-stop9/73-locked-1024.png (T8). I restored it with git restore.

09 proof, equal before and after:
- cover golden: "cover-golden.json matches the design".
- the 3 fingerprints: baseline 6c329ff722167bd4… = baseline, parts 5979bce35dd32a70… = saved value, references
  818d16ad5316f60c… = saved value.
- the 76 hashes (docs/reviews/package-gate-g3/hashes.mjs): 76 lines, the same as before, line for line.
- the 24 split fixtures: "24 files equal".
- the cover suites: 2,561 → 2,561 (above).
- One more proof, because 4 of 09's files take new options: a scratch script loaded HEAD's and the new
  shapes-ui.js, layers-panel.js and picker.js and compared the HTML they make without the options (layers panel:
  normal, renaming, empty; shapes panel: ready, a search, no match, loading, error; picker: popover and embedded).
  All 10 are the same, character for character.

Write allow-list: every t-editor file ends with the check. In all 8, every write goes to book_aplus or
book_aplus_history, and every rpc is a read (outline_json, book_parts_json, pdf_marks, cover_marks, qc_mark,
aplus_json). Picking an existing upload writes nothing more: the picture is a layer saved in book_aplus.modules.

## Choices the plan does not cover

- New text from Text: heading 44 px, subhead 34 px, body 28 px, in the cover's faces, centered, ink chosen by the
  background (light words on a dark board).
- Book, cover: flat at {345, 90, 280 × 420}, standing at {325, 50, 320 × 500}, in the middle of the picture.
- A picture keeps at most 60 layers (0043's cap). One more shows a note and adds nothing.
- The cover picture (the marker) cannot be cropped. Its bar is Opacity, Order and Remove.
- Under 1100 px wide the picture fits the width; above it, it is centered at up to 100 %.
- The editor says "ready" one frame after it is drawn, when the layout has settled.

## Open point: a click that missed

Before the last fixes, a click on a layer's box selected nothing 5 times (t-editor-save twice, t-editor-bars once,
t-shots-p6 twice), each time near a moment when the selection bar appeared or went away. The boxes move by the
bar's height (about 53 px) then. I could not make it happen in about 45 probe clicks. The fixes: "ready" waits for the layout, `AP.pick` waits two frames, and
`AP.pick` clicks again once if the first click picked nothing, writing a NOTE line when it does. No NOTE line came in
the last three sweeps. The picture moving when the bar shows is 09's behavior too. If you want, a later Part can keep
the bar's row in place in A+ (or float the bar) so the picture never moves.

## 0044

Nothing new from this Part. The decided item stays: text per picture, before Part 9.

## Later list (add)

- aplus/t-page-first.js "11 draws its own page again" is flaky on HEAD too (3 in 5).
- cover/t-export.js takes 43 to 44 s, over the 30 s limit.
- 09's own icon search shows the browser's blue clear cross (seen in p6-99f-icons-none.png; 09 has it too).

## git status --short

```
 M app/book.html
 M css/aplus.css
 M js/book-aplus.js
 M js/book-publish.js
 M js/book.js
 M js/cover/images.js
 M js/cover/layers-panel.js
 M js/cover/multi.js
 M js/cover/picker.js
 M js/cover/shapes-ui.js
 M js/cover/text.js
 M js/cover/view.js
 M tests/browser/aplus/mock.js
 M tests/browser/aplus/t-page-cards.js
 M tests/browser/aplus/t-page-narrow.js
 M tests/browser/run.sh
?? docs/reviews/2026-12-18-v3-stage3-part6-stop.md
?? js/aplus/editor.js
?? js/cover/board.js
?? tests/browser/aplus/t-editor-bars.js
?? tests/browser/aplus/t-editor-layers.js
?? tests/browser/aplus/t-editor-narrow.js
?? tests/browser/aplus/t-editor-open.js
?? tests/browser/aplus/t-editor-panels.js
?? tests/browser/aplus/t-editor-save.js
?? tests/browser/aplus/t-editor-text.js
?? tests/browser/aplus/t-editor-upload.js
?? tests/browser/aplus/t-shots-p6.js
```
Also untracked, from before this Part and not touched: docs/reviews/2026-12-08-e22-findout.md, e19-stop2/,
e19-stop3/, package-gate-g1-notes.md, package-gate-g3/stop14b/, stop2a/, stop8/, produce-gate-2-g1-notes.md,
"outside cover/".

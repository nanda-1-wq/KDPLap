# v3 stage 3, Part 6b: STOP 6b report (Dec 18, 2026)

Branch `claude/v3-stage3-aplus` (Part 5 = 9b69c12). No commit, no push. Part 7 is not started.
Files were edited only with Write and Edit. The shell ran only tests, the proofs and git status or diff.

## What changed

1. **Layer names (99b).** In the A+ editor only, a layer's name wraps to 2 lines at most, then ends with "…".
   - `js/cover/layers-panel.js`: one more field in the option `o` from Part 6, `wrap: true`. With it, the row gets the
     class `is-wrap` and the name sits in `<span class="cv-lr-nt">`. Without it (09 passes no option) the markup is
     byte-identical to HEAD.
   - `js/aplus/editor.js`: the Layers call passes `wrap: true`.
   - `css/aplus.css`, scoped to `.ape`: the row grows past 44 px (min-height `--control-h`), the name clamps to 2 lines.
   - The first run showed words cut in two ("Roun / ded", as in the STOP 6 shot) because 09's 240 px panel leaves the
     name about 70 px. So the A+ left panel is now 280 px (`--app-ape-panel-w`, named once at the top of aplus.css).
     With that, every name breaks between words. 09's `--cv-panel-w` is not touched.
   - Note: 09's own `layerName` already shortens a long text to about 28 characters plus " …". This is why the 900
     view (full-width list, one line) shows "One-page plans at the end …". I left that as it is: it is 09's model.
2. **Book tiles (99f).** "Cover, flat" and "Cover, standing" now show the live cover, drawn by
   `kdpAplus.coverPart.draw` in that look (the same drawing as the marker on the picture). The tile is a canvas with
   the name under it; the cover's own pictures load once (`C.images.full`), then the tiles are drawn again. With no
   cover the tiles stay off (`aria-disabled`), with no canvas, and with "No cover yet. Make one in 09 Cover." The
   tile is now light (`--mist`, a `--stone` border, ink words) so the cover is easy to see.
3. **Words.** Colors help: "Drag in the square, set the hue, type a hex, or pick a color from the screen. Recent keeps
   the colors you used, so the five pictures look like one set." Upload help: "09" is now "09 Cover" in all three
   places. Not changed (not asked; 99f's own words): the Shapes help "The same 27 shapes as 09…", the Icons help "The
   same icon set as 09…", and the marker title "The cover, drawn from 09". Say if those should change too.

## The new checks (each failed first on today's tree)

| File | Check | Before the fix |
|---|---|---|
| t-editor-layers | names wrap to 2 lines, then "…"; a short one stays on 1 line; every name inside its row | FAIL: every name 1 line, cut ("Heart:3", "Rounded:3…") |
| t-editor-layers | no word is cut across two lines | FAIL at the old 240 px panel: "Rounded, routine, around, Rounded" (scratch probe that sets the width back to 240 px) |
| t-editor-panels | the tiles draw the cover, flat and standing (a canvas, ≥ 10 % inked, ≥ 3 colors) | FAIL: "flat:no canvas, standing:no canvas" |
| t-editor-panels | the Colors words exactly, and no "09" in them | FAIL: "09’s color picker, with no ready-made colors…" |
| t-editor-panels | no cover: both tiles off, no canvas, the words shown | passed before too (that state is kept, not new) |
| t-editor-upload | Upload says "09 Cover", and no bare "09" | FAIL: "The same uploads as 09: …" |

After the fixes: tiles "flat:ok:63%:26 colors, standing:ok:62%:29 colors".

## Counts

| Suite | Result |
|---|---|
| aplus (t-page + t-editor, 15 files), 3 runs | 301/0, 301/0, 301/0 (t-page 136, t-editor 165: layers 24, panels 28, upload 16, others as Part 6) |
| NOTE pick-retry lines | none in the 3 runs |
| cover (43 files, not t-shots) | 2,561/0 |
| cover/t-layers alone | 55/0 |
| Deno `tests/` | 2,785/0 |

Notes:
- The first aplus sweeps (before the panel width) gave 299/1 each time: the old t-page-first flake
  ("11 draws its own page again"), seen on HEAD in Part 6. It did not show in the 3 final runs.
- The first cover sweep had 3 files stall (t-layouts, t-multi, t-my: 600 to 940 s). Run alone they gave 61, 53 and 44,
  their usual counts, and the second full sweep was 2,561/0 with no stalls.
- Each cover run changed docs/reviews/e16-stop9/73-locked-1024.png (T8). I restored it with `git restore` both times.

## 09 proofs

| Proof | Result |
|---|---|
| HTML equality (scratch `same09.mjs`, a HEAD worktree, made and removed) | all 10 equal: layersPanel normal, renaming, empty; shapesUi ready, query, none, loading, error; picker popover, embed |
| cover-golden | "cover-golden.json matches the design" |
| fingerprints | 6c329ff7… = baseline; parts 5979bce3… = saved; references 818d16ad… = saved |
| 76 hashes | equal to hashes-before.txt |
| split fixtures | 24 files equal |

## Shots (tests/browser/shots/aplus/, taken again after the last change, opened and checked)

- `p6-99b-1440.png`: names on 2 lines ("One-page / plans at th…", "A routine / built…", "What This / Book Help…"); "Rounded", "Circle check", "Heart" on one line.
- `p6-99b-900.png`: the list is full width, names on one line, as before.
- `p6-99f-book.png`: the two tiles show the cover, flat and standing (with its spine and shadow).
- `p6-99f-colors.png`: the new Colors words.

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
?? docs/reviews/2026-12-08-e22-findout.md
?? docs/reviews/2026-12-18-v3-stage3-part6-stop.md
?? docs/reviews/2026-12-18-v3-stage3-part6b-stop.md
?? docs/reviews/e19-stop2/
?? docs/reviews/e19-stop3/
?? docs/reviews/package-gate-g1-notes.md
?? docs/reviews/package-gate-g3/stop14b/
?? docs/reviews/package-gate-g3/stop2a/
?? docs/reviews/package-gate-g3/stop8/
?? docs/reviews/produce-gate-2-g1-notes.md
?? js/aplus/editor.js
?? js/cover/board.js
?? "outside cover/"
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

(Files from earlier work that are not part of this branch's change, such as the e19, package-gate and "outside cover/"
folders, were there before Part 6 and are left alone.)

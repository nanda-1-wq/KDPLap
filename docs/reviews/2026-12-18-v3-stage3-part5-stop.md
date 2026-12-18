# v3 stage 3, Part 5: STOP 5 report (Dec 18, 2026)

The A+ page (design 99) in the book shell, at `&step=11&view=aplus`. Branch `claude/v3-stage3-aplus`, on d1c6007.
Not committed, not pushed. No apply, no deploy. Book 919ca117 not touched. Part 6 not started.

## Files

New: `js/book-aplus.js` (kdpAplusPage), `css/aplus.css`, `tests/browser/aplus/mock.js`,
`tests/browser/aplus/t-page-{first,cards,remove,remake,save,versions,narrow}.js`, `tests/browser/aplus/t-shots-p5.js`.

Changed:
- `js/book.js`: the view in the URL (`readView` lets only `aplus` on step 11 through), `ctx.view`, `ctx.setView`
  and `ctx.viewSlot`, the head label and title of the view, Back and its short label, `here()`, popstate.
- `js/book-publish.js`: hands `render` to the A+ page in the view, and adds `viewHead`, `leave` and `busy`.
  The A+ card button stays off ("Coming next.").
- `js/supabase.js`: getAplus, createAplus, saveAplus (with the rev it read; 0 rows = conflict), addAplusSnapshot,
  getAplusSnapshot.
- `app/book.html`: aplus.css, the A+ scripts, the Back label span, the save slot of the view.
- `tests/browser/run.sh`: the aplus suite uses the engine cache.
- `tests/brand-name.test.js`: STYLES 7 → 8 (css/aplus.css). The scan now also reads js/aplus/, which the book page
  serves from this Part on.

## Screenshots (tests/browser/shots/aplus/, gitignored) and their designs

| Shot | Design |
|---|---|
| p5-99-1440.png | 99-aplus-content-1440.png |
| p5-99-900.png | 99e-aplus-states-3-900.png, card 20 |
| p5-d1-loading.png, p5-d1-error.png | 99d card 1 |
| p5-d2-missing.png | 99d card 2 |
| p5-d3-failed.png, p5-d3-card.png | 99d card 3 |
| p5-d4-changed.png, p5-d4-remake.png | 99d card 4 |
| p5-d5-full.png, p5-d5-remove.png, p5-d5-empty.png | 99d card 5 |
| p5-d6-text.png | 99d card 6 |
| p5-d7-conflict.png, p5-d7-versions.png | 99d card 7 |

I opened all 15. Fixed after looking:
- The 99d shots were taken at 900 wide. They are now at 1440.
- A text box kept its focus ring in the shot. The page now blurs it first.
- A failed picture still showed "Made from your book". That line is now hidden while the card has the error.
- KDP step 3 said "Add the modules of this page". It now counts them as the design does:
  "Add five Standard Image Header With Text modules".

## Differences from the design

Left out by the plan, for later Parts:
1. The Download card and the KDP's A+ rules card (Part 10).
2. The Draft A+ words button with its cost line (Part 8).
3. Edit picture (Part 6) and Change picture (Part 7) are drawn off and gray. In 99, Edit picture is the filled ink button.
4. The alt text and the prompt are empty on the story pictures, because those words come from Draft A+ words
   (Part 8). The chip says "Ready" when the picture is drawn. The rules about alt text show in Part 10.
5. 99d card 2 has the line "You can still add a module with your own picture." This Part has no own pictures
   (Part 7), so the line is not there.

Other differences:
6. Earlier versions is a side card under "Add it on KDP" (at 900 wide, under the modules). Design 99 shows no
   place for it.
7. In 99d card 2, the three missing rows sit close together. Here each Open link has a 44 px click area, so the rows
   are further apart.
8. In 99d card 3, the picture's background still shows above the error. Here the failed card shows only the error box.
9. 99d card 4 says "Your chapters changed after this picture was made." The words here are "Your chapters or cover
   changed…", because the cover's look is part of the key too.
10. In 99d card 7 a version is named "before Remake 04". Here it is "before a Remake": 0043 history keeps the reason
    but no module number.
11. At 900 wide, the 5 story steps of the intro go on 2 rows (4 + 1).

## Tests

Failing first: all 7 t-page files gave ERR on HEAD (d1c6007, served from a temporary worktree). The cause was
`waitForFunction` timing out at `&step=11`: HEAD shows Publish, not A+ Content.

New suite aplus (t-page*): 136/0. first 21, cards 29, remove 20, remake 20, save 20, versions 15, narrow 11.

Write allow-list: every write in every file is to book_aplus or book_aplus_history. Every rpc is a read from the
READS list. It passed in all 7 files.

Counts before → after:
| | Before (HEAD) | After |
|---|---|---|
| publish + metadata + qc/t-steps + cover/t-shell | 1,347 pass, 1 err | 1,347 pass, 1 err |
| aplus t-page* | 0 (none) | 136/0 |
| Deno tests/ | 2,785/0 | 2,785/0 |
| generate | 590/0 | 590/0 |

- The 1 err is publish/t-zip-same.js: a 20 s timeout at step 9. It fails the same way when run alone on code equal
  to HEAD.
- qc/t-steps.js takes 37 s before and 38 s after, over the 30 s limit in both.
- One thing to know: I added the supabase.js functions while the baseline sweep was in the metadata suite. The
  publish suite had already run. The additions are new functions only.
- t-shots-p5 is not in any sweep. No tracked PNG changed, so there was nothing to restore for T8.

## Choices the plan does not cover
- Text under the picture: the headline caps at 160 and the body at 1,000, as 99d card 6. 0043 allows more (500 and
  10,000).
- Alt text: a 500 character box, red over 100. Prompt: 1,000, as CAPS.
- Snapshot actions (Remove, Remake, Restore, conflict) are refused offline, with words. Typing still works and
  waits to save.
- The icon set (about 540 KB) loads with the read on every A+ visit, because the templates need it.
- Pictures are drawn one at a time, at 0.74 × min(2, devicePixelRatio). Failed ones are drawn again at the end.
- 03 is used only when it is locked. Only chapters of kind "chapter" count.

## 0044
Nothing new from this Part. The decided item stays: text per picture, before Part 9.

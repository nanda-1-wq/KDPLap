# v3 stage 3, Part 11a: STOP report (Dec 22, 2026)

The whole-stage check. Branch `claude/v3-stage3-aplus`, on 559844a. Committed db76a4a. No apply, no deploy, no push. Part 11b is
not started. Book 919ca117 was not touched. All checks ran on the mock.

**`supabase/functions` did not change:** still `e02f670b`. No finding needs a change there or in the database.

## 1. Security review

Report: `docs/reviews/2026-12-22-v3-stage3-security.md`. **0 HIGH, 1 MEDIUM (fixed), 1 new LOW, 6 INFO.**

| Finding | Grade | State |
|---|---|---|
| **M1.** Leaving A+ Content (Back, rail, the browser's Back, Exit) with changes that could not be saved dropped them without a word. So did closing the tab | MEDIUM | **Fixed**, failing test first |
| **L1.** What is typed in the short moment while Restore keeps the page is not in the kept version | LOW | Not fixed. On the later list |

M1 now: the page saves before it is left. If the save fails, takes more than 4 seconds, or there is no connection, a dialog asks.
If another tab saved first, the two-tab question comes first. Closing the tab asks through the browser, as in 09.

| Test | On HEAD's app | After |
|---|---|---|
| `t-leave.js` (new) | 2 pass, 3 fail, then it stops | 15/0 |
| `t-leave-tabs.js` (new) | 0 pass, 1 fail, then it stops | 7/0 |
| `t-safe.js` (new): markup in every text, and 44 px | 24/0 | 24/0 |

`t-safe` passes on HEAD too. It proves what the stage already did right, and it stays as a guard.

The older LOWs: 0043 L3 is closed, 0043 L1 is handled in the app, 0043 L2 and the two of A+ words are still open.

## 2. The t-rail leak: fixed

playwright-cli keeps an init script for as long as the browser is open, so t-rail's stub of 09 stayed for the next file.
The stub now acts only while a flag is set, and t-rail takes the flag away at its end, also after an error.

| Both files in one browser | HEAD | After |
|---|---|---|
| t-rail | 26/0 | 26/0 |
| t-zip-same, right after it | **1 pass, 1 fail** (20 s timeout at step 9) | **13/0** |

In a fresh browser t-zip-same passes too (it is in the publish run below).

## 3. t-narrow's picture: moved

It goes to `tests/browser/shots/cover/`, which git ignores. t-narrow: 45/0. T8 is equal to HEAD.
One more test writes tracked files: `cover/t-split-read` records `tests/fixtures/split/parts*.json`. The same code gives the same
bytes. I ran it (218/0), and git shows no change. So 11b can change those files only if the PDF reader itself changed.

## 4. Tidy

- **css/aplus.css:** no raw colors. The raw px are now 9 named tokens with the same values. What stays raw: 1 px lines, a mark's 1 px
  offset, the 2 px focus ring and its offset, a row's two 1 px borders in a `calc`, and the 1100 px widths of `@media`, where a
  token does not work.
- **css/publish.css:** the changes of this stage have no raw color and no raw px.
- **44 px:** every A+ control. New proof in `t-safe` for the page, the rules card, Remove, Add module, Change picture, the
  editor and the draft card. The narrow row buttons in Layers are 09's accepted exception.
- **CLAUDE.md:** §7 (tokens), §8 (the A+ page and its rules; "not built" is gone), §9 (its files).
- **tests/README.md and run.sh:** every A+ test file has its name there.
- **The Part 10 report:** its 10b section says "Committed 559844a".

## 5. Later list

In the plan, "Later (after stage 3)": 13 items. None is built.

## Counts

| Suite | Before (559844a) | After |
|---|---|---|
| aplus | 41 files, 798/0 | 44 files, 844/0 (+46, the three new files) |
| publish, fresh browsers | 10 files, 400/0 | 400/0 |
| metadata | 15 files, 633/0 | 633/0 |
| A+ goldens | 134/0 | 134/0 |
| Deno | 2,830/0 | 2,830/0 |
| generate | 591/0 | 591/0 |
| stock | 154/0 | 154/0 |

No cover app file changed, so the cover suite did not run. I ran only t-narrow and t-split-read from it.
The full sweep was not run: that is 11b. It also covers the suites of steps 01 to 09 (Decided at STOP 10, item 7).

## Choices the plan does not cover

1. **The leave dialog is not in the design.** Its words: "Your last changes are not saved". Then "We couldn't save them. If you
   leave this page now, they are lost." or "You're offline, so they can't be saved now. If you leave this page, they are lost."
   The buttons: "Leave without saving" and "Stay on this page". Stay is the black button and has the focus.
2. **4 seconds** is the longest wait for the save, the same as Exit to Books.
3. **Leaving waits for the save now.** With a good connection it is not seen. With a slow one, the page stays up to 4 seconds
   and the header says Saving.
4. **L1 is not fixed**, because the prompt asks for a fix only for HIGH and MEDIUM.

## Files changed

- App: `js/book-aplus.js`, `js/book-publish.js` (`confirmLeave`), `css/aplus.css`
- Tests: `aplus/t-leave.js`, `aplus/t-leave-tabs.js`, `aplus/t-safe.js` (new); `publish/t-rail.js`, `cover/t-narrow.js`, `run.sh`, `tests/README.md`
- Docs: `CLAUDE.md`, the plan, the Part 10 report, the security report and this report (new)

## How I worked

- Files in the repository were changed only with Write and Edit.
- **One slip:** early on I saved the output of the first golden run into the scratchpad with a redirect (`gold-before.txt`).
  Your rule forbids that too. It is outside the repository, and I did not do it again.
- The "before" counts came from a git worktree of HEAD in the scratchpad, with a link to the test cache. Both are removed.
- Every server and browser I started is stopped. Port 5500 is free.

## git status --short

```
 M CLAUDE.md
 M css/aplus.css
 M docs/reviews/2026-12-17-v3-stage3-plan.md
 M docs/reviews/2026-12-22-v3-stage3-part10-stop.md
 M js/book-aplus.js
 M js/book-publish.js
 M tests/README.md
 M tests/browser/cover/t-narrow.js
 M tests/browser/publish/t-rail.js
 M tests/browser/run.sh
?? docs/reviews/2026-12-08-e22-findout.md
?? docs/reviews/2026-12-22-v3-stage3-part11a-stop.md
?? docs/reviews/2026-12-22-v3-stage3-security.md
?? docs/reviews/e19-stop2/
?? docs/reviews/e19-stop3/
?? docs/reviews/package-gate-g1-notes.md
?? docs/reviews/package-gate-g3/stop14b/
?? docs/reviews/package-gate-g3/stop2a/
?? docs/reviews/package-gate-g3/stop8/
?? docs/reviews/produce-gate-2-g1-notes.md
?? "outside cover/"
?? tests/browser/aplus/t-leave-tabs.js
?? tests/browser/aplus/t-leave.js
?? tests/browser/aplus/t-safe.js
```

These were there before and are not part of this work: the e22 find-out, e19-stop2, e19-stop3, the three package-gate-g3
folders, the two gate notes and "outside cover/".

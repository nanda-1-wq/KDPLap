# PRODUCE gate 2, G5: the owner's notes (rail on every step, Topic Lab number, Books covers)

Status: final (STOP G5-7, Dec 14, 2026). Branch `claude/produce-gate-2-g5` from main `b3ca1fe`, 5 commits (`c6a00f0` to `4a6bde8`) and
this report. Not merged: the changes go live with the merge, on the owner's word.

## 1. Summary

- 3 of the owner's 4 walk-through notes are built, and so is the Topic Lab item that was waiting since fix batch 2. The 4th note
  (type filters) is on the later list, on the owner's word.
- **Front end only.** No migration and no Edge Function change since `b3ca1fe`: `git diff b3ca1fe..HEAD -- supabase` is empty and the
  functions tree is still `cf3b53be`. There is nothing to apply or deploy.
- **Final proof set S on `4a6bde8`:** every count is the G3 count plus the new tests of the Parts. The print fingerprints, the 76 hashes
  and the recorded split reads are byte-equal.
- **No live check and no separate security review were done in G5.** Every browser check here is against the mock.

## 2. The owner's notes (G4 walk-through, Dec 13 and 14)

| Note | What the owner asked for | Result |
|---|---|---|
| 1 | The narrow steps rail on every step, not only on 06, 08 and 09 | Parts 1 and 2 (design 95) |
| 2 and 4 | Books cards: show the book's cover, and make the cards bigger | Parts 5 and 6 (design 96) |
| 3 | Type filters on the Books page | Later, v4 with the low-content books (section 6) |
| Roadmap item | Topic Lab: keep the imported number next to a manual one (fix batch 2 item 3, postponed on Oct 27) | Part 3 |

## 3. Per Part

There is no commit named Part 4. "Sweep" is the browser total after the Part.

| Part | Commit | What changed | New tests | Sweep |
|---|---|---|---|---|
| 1 | `c6a00f0` | Design 95 (HTML and 7 PNG), rules 1 to 7 | | 6,002 |
| 2 | `f3756a3` | Design 95 in the app, with rule 8 (4 more PNG) | `qc/t-steps.js` 277 (new), `brief/t-rail.js` 12 (new), `cover/t-shell.js` +6, and +1 in each of `qc/t-marks.js`, `brief/t-missing.js`, `title/t1.js`, `outline/t-generate.js` | 6,301 |
| 3 | `c4a8659` | Topic Lab: the imported number next to a manual count | `topic/t-import-said.js` 32 (new file, new suite) | 6,333 |
| 5 | `5c30167` | Design 96 (HTML and 3 PNG) | | 6,333 |
| 6 | `4a6bde8` | Design 96 in the app | `books/t-badge.js` +29, `cover/t-export.js` +7 | 6,369 |

**Part 2, the rail (`js/book.js`, `css/app.css`, one line of `CLAUDE.md` §7)**
- Steps 01 to 09 all open with the 76 px rail. The steps button is on every step. Open or closed is one choice for all steps and books,
  kept on this computer. With no choice yet, or with storage blocked, it is the rail.
- The rail has no words, so each row says its name, note and state on hover and to screen readers.
- "Needs review" on 04, 05 and 06 is an amber dot in the rail. `CLAUDE.md` §7 now names this exception.
- Exit to Books and the steps button are pinned at the top and the Saved line at the bottom. The steps scroll between them, and the
  row of the open step is always in view when a step opens.

**Part 3, Topic Lab (`js/topic.js`)**
- A count typed by hand that differs from the last import also shows the import: "Manual · edited Today · Import said 0 (Oct 20)".
  Nothing is added when the two numbers are the same or when no import is saved. It is worked out from the saved page 1 books.
- The owner chose the number only. The "Why did you change it?" field of the old plan is not built, so no migration was needed.

**Part 6, Books cards (`app/dashboard.html`, `css/app.css`, `js/cover/export-dialog.js`)**
- The card shows the front of the last exported cover. With no export, or an export with no picture, it keeps the plain title box.
  The cover box is 120 x 180 (was 92 x 138) and the card is at least 222 px high (was 176).
- New mark "Cover" or "Cover changed", always the same as the 09 mark in the steps. The cover export counts in "Exported <date>".
- New exports save the card picture 360 px high (was 180), inside the same 20,000 characters limit. If it is too big, the quality goes
  down first and then the size. A picture that cannot be made never stops an export. My layouts stays at 180 px.
- The date on a card stays on one line.

## 4. Final proof set S, once, on `4a6bde8`

| # | Check | `b3ca1fe` (G3 final) | G5 | Difference |
|---|---|---|---|---|
| 1 | `deno test --allow-read tests/` | 2,487 | 2,487 pass, 0 fail | none |
| 2 | generate | 524 | 524 pass, 0 fail | none |
| 3 | SQL (new local cluster, port 55434) | 3,772 | 3,772 pass, 0 fail | none |
| 4 | Browser sweep (`t*.js`, no `t-shots*`) | 142 files, 6,002 | 145 files, 6,369 pass, 0 fail | +3 files, +367 |
| 5 | `tools/print-fingerprint.mjs` | `6c329ff7`, `5979bce3`, `818d16ad` | the same | none, whole output byte-equal |
| 6 | `hashes.mjs` | 76 lines | 76 lines | none, byte-equal |
| 7 | `make-split-fixtures.mjs --check` | 24 files equal | 24 files equal | none |
| 8 | sha256 of the 3 recorded split reads | `split-reads-baseline.txt` | all 3 equal, before and after the sweep | none |

The G3 counts were measured on `74c7bbf`. `b3ca1fe` adds only the G3 report on top of it.

Browser by suite:

| Suite | Files | `b3ca1fe` | G5 | Difference |
|---|---|---|---|---|
| books | 3 | 84 | 113 | +29 |
| brief | 10 | 175 | 188 | +13, 1 new file |
| cover | 43 | 2,548 | 2,561 | +13 |
| delete | 1 | 1 | 1 | none |
| export | 3 | 103 | 103 | none |
| format | 19 | 630 | 630 | none |
| outline | 7 | 235 | 236 | +1 |
| pen | 1 | 9 | 9 | none |
| positioning | 6 | 159 | 159 | none |
| qc | 13 | 548 | 826 | +278, 1 new file |
| research | 4 | 77 | 77 | none |
| settings | 2 | 91 | 91 | none |
| title | 4 | 75 | 76 | +1 |
| topic | 1 | 0 | 32 | +32, new suite |
| write | 28 | 1,267 | 1,267 | none |
| **all** | **145** | **6,002** | **6,369** | **+367** |

No flake and no rerun. `delete/t-dialog.js` prints one line that starts with `FAIL:`. It is the name of its "counts failed to load" case,
not a failed check. The sweep rewrites the tracked screenshot T8 (`docs/reviews/e16-stop9/73-locked-1024.png`); it was put back with
`git restore`. No `git stash`. The browser sessions and the SQL cluster of this run were closed.

## 5. Notes on the pictures

- `stop2/` is from before the top was pinned: no thin line under the steps button, and at 1287 x 728 the top of 09 scrolls partly off.
  `stop2c/` shows the final rail and panel (rule 8).
- `stop5/` compares the 180 px and 360 px card pictures. The final design 96 pictures are in `design/screens/`.
- `stop4/` was taken without the web fonts, so the small source lines show a fallback font.

## 6. Later list

| # | Item | Where |
|---|---|---|
| 1 | Type filters on the Books page. Owner: later, in v4, when the low-content books come back | `app/dashboard.html` |
| 2 | The 7 first design 95 PNGs (Part 1) do not show rule 8's thin line. The 4 `95c` PNGs do | `design/screens/95-rail-every-step-01*`, `-07*`, `-95b*` |
| 3 | G5 was checked in Chromium only, not in Safari or Firefox | the rail and the Books cards |
| 4 | A cover exported before G5 keeps its 180 px picture, a little soft on the bigger card, until it is exported again | `cover_exports.thumb` |
| 5 | Near 1110 px wide, the word count on a Books card takes 3 lines | `css/app.css`, `.book-meta` |

Items 1 to 9 of the G3 later list (`docs/reviews/produce-gate-2-g3.md` §8) are unchanged. The roadmap still lists the Topic Lab note as
open; its tick comes after the merge.

## 7. Files committed with this report

`docs/reviews/produce-gate-2-g5.md` (this file) and 31 PNG in `docs/reviews/produce-gate-2-g5/`: `stop2/` 18, `stop2c/` 4, `stop4/` 2,
`stop5/` 1, `stop6/` 6. Every PNG was opened: test data only, no email.

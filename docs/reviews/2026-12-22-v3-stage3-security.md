# v3 stage 3 (A+ Content): security review of the whole stage

Date: Dec 22, 2026. Part 11a.
Scope: `git diff 8fea2c9..559844a` for `js/`, `css/` and `app/`, plus the uncommitted Part 11a changes. For the Edge Functions:
`git diff 44cb4c72 e02f670b`, and what `aplus_words` sends. The line numbers are those after Part 11a.
Method: the code was read by hand, and the mocked browser tests and Deno were run. No live database, no AI, no deploy.
The migrations 0043 and 0044 and the `aplus_words` stage had their own reviews. Here their LOWs are checked again.

## Result

| Grade | Count |
|---|---|
| HIGH | 0 |
| MEDIUM | 1, fixed in this Part (M1) |
| LOW | 1 new (L1). 4 older ones are still open |
| INFO | 6 |

Rule F1 (no commit with an open HIGH): passed. No finding needs a change in `supabase/functions` or the database.

## MEDIUM

**M1. FIXED. Leaving A+ Content could drop the writer's last changes without a word.**
`js/book-aplus.js`, `js/book-publish.js:634` (`confirmLeave`).
The page saves about 0.7 seconds after the last key. Before the fix, Back, a link in the rail, the browser's Back and Exit to
Books left the page at once and sent the last save in the background. The changes were lost, and nothing said so, when:
- the save had failed ("Not saved"),
- the writer was offline,
- another tab had saved first (the `rev` did not match, and the question "Which version do you want to keep?" had no page to show on).

Closing the tab with such changes gave no warning either. 09 Cover warns, and 10 Metadata keeps a copy on the computer.

The fix: `mayLeave()` (`js/book-aplus.js:475`) saves first. If that works, the page is left. If another tab saved first, the
two-tab question comes before leaving. If the save fails, takes more than 4 seconds, or there is no connection, a dialog
asks: "Stay on this page" or "Leave without saving". Closing the tab asks through the browser, as in 09.
Proof: `t-leave.js` and `t-leave-tabs.js`. On the old code 2 checks passed and 4 failed. Now 15/0 and 7/0.

## LOW

**L1. Restore: what is typed while it keeps the page is not in the kept version.**
`js/book-aplus.js`, `restore()`. Restore reads the old version, keeps the page of now as a new version, then puts the old
version in its place. The fields stay open during those two or three short calls. A word typed in that moment is replaced
and is not in the kept version.
What limits it: the time is short, the writer has just pressed Restore, and everything typed before the press is kept.
Not fixed: it is on the plan's later list (item 8).

## INFO

- **I1. Remove can close the two-tab question.** If another tab saved first at the same moment, the next save meets the other
  tab's `rev` again and asks again. Nothing is lost.
- **I2. No size limit of our own on the zip.** The files, the zip and its Blob are in memory together. At most 15 pictures of
  under 2 MB each, so about 30 MB of files. Only the writer's own tab can run out.
- **I3. The prompt line of Part 9 is not live.** `generate` 45 was built from 44cb4c72. Until the deploy, the server does not drop
  "certified", "Kindle Unlimited" and the like from an AI answer. The page's own rules mark them red.
- **I4. The rules read words, not pictures.** On the writer's own picture they rely on the "no words" tick. A tick is the
  writer's word (0043 I5, 0044 I3).
- **I5. `_debug()` is on the live page.** It shows only what the signed-in writer already sees, and it changes nothing.
- **I6. Two files are recorded by a test.** `cover/t-split-read.js:248` writes `tests/fixtures/split/parts*.json`. The same code gives the
  same bytes: run in this Part, git showed no change.

## The older LOWs, checked again

| From | What it says | Status |
|---|---|---|
| 0043 L1 | The database cannot tell a `book` page picture from an upload | **Handled in the app** (Part 7). Page pictures get their rights time when they are made (`change-picture.js:181`, `t-own-page`). A direct caller of the API can still store any picture as `book`, seen only by that user |
| 0043 L2 | Files without a row are not counted in the 600 | **Still open.** The storage rule did not change. On the later list (item 10). The app itself removes a file when its row is refused (`js/supabase.js:1834-1837`, `t-own-fail`) |
| 0043 L3 | A user with 600 pictures gets a general error | **Closed.** A+, 09 and Split cover say "You have 600 pictures, the most you can keep." (`js/cover/images.js`, `stock` 6 answers `assets_full`; `t-own-fail`, `cover/t-assets-full`) |
| A+ words L1 | Some lines KDP may refuse still pass the word rules | **Still open, smaller.** Part 9 added the certification words and Kindle Unlimited on both sides. "Join 10,000 happy readers", "Doctors agree" and "A cure for insomnia" still pass. The writer reads every line, and KDP reviews the page |
| A+ words L2 | The image prompt is checked for words, not for meaning | **Still open.** Nothing changed. The writer reads the prompt before using it outside NicheInk |
| 0044 | 0 LOW | Nothing to check again |

## What was checked

### Text never becomes markup

| Check | Result | Where | Proof |
|---|---|---|---|
| Every `innerHTML` is escaped text, a fixed text, or 09's own HTML | Yes | `js/book-aplus.js`, `js/aplus/{editor,change-picture,draft-card,rules-card,download-card,own}.js`, `js/book-publish.js:213` | read by hand |
| Hostile markup in the book, 03, 05, a competitor, module words, alt texts, a text layer, an upload's name, the AI's words, angles and an error code | No tag, no handler, nothing ran | the page, KDP's A+ rules, Remove, Add module, Change picture, the editor (Layers, Book), the draft card | `t-safe.js` (new, 24/0) |
| The places that test does not open: the two-tab question, the crop, Download's lines | Escaped | same files | read by hand only |
| Text on a picture | Drawn on a canvas, so it cannot be markup | `js/aplus/export.js`, 09's `render` | code |
| Colors, fonts, ids and kinds from the database | Only values on the model's lists are used | `js/aplus/model.js` | `aplus-model.test.js` |
| `eval`, `new Function`, `window.open`, `localStorage`, `console` in the A+ files | None | `js/book-aplus.js`, `js/aplus/*`, `js/aplus-rules.js` | search |

### Addresses and links

| Check | Result | Where |
|---|---|---|
| `&view=` and `&module=` | Only `aplus`, and only `A-Z a-z 0-9 _ -` up to 64 characters. An id that is not on the page opens no picture | `js/book.js:130` |
| Links | Only inside the app: a step of this book (its id is encoded), and the sign-in page. No link out in A+ | `js/book-aplus.js:808`, `js/aplus/draft-card.js:70-82` |
| Pixabay and Unsplash pictures | Fetched with no cookies and no referrer | `js/aplus/change-picture.js:285`, `js/cover/images.js:130` |

### Uploads

| Check | Result | Where | Proof |
|---|---|---|---|
| Type | JPG or PNG by the file's own first bytes, then decoded. The name's ending is not trusted | `js/cover/image-prep.js:99`, `249-255` | `t-own-upload`, `t-own-editor` |
| Size | 10 MB. A crop that becomes bigger is refused | `js/aplus/change-picture.js:201` | `t-own-upload` |
| Both ticks before a file | Yes, in the dialog and in the editor | `change-picture.js:163`, `editor.js:509` | same |
| Folder | `<the user's id>/assets/<new id>.png or .jpg`. The user's id comes from the session, the file's name is never in the path | `js/supabase.js:1827-1830` | `AP.allowList` in every test |
| A failed row | Its file is removed | `js/supabase.js:1835-1836` | `t-own-fail` |

### The zip

| Check | Result | Where | Proof |
|---|---|---|---|
| Names inside | A number, a fixed word and `.png` or `.jpg`, and `a-plus-text.txt`. No text of the writer | `js/aplus-rules.js:530` | `t-download` |
| The zip's own name | The title as small letters, numbers and hyphens, 80 at most, `book` when nothing is left | `js/aplus/download.js:58`, `js/cover/names.js:26` | same |
| Nothing written, nothing uploaded | Yes. Unsaved changes are saved first, by the page's own save | `js/aplus/download.js` | `t-download`, `t-download-net` |
| Something moved while it worked | The book and the page are read before the work and again before the save. A change stops it | `js/aplus/download.js:66-95` | `t-download-stop` |
| The text file | Plain text. Control characters are removed, a headline and an alt text are one line | `js/aplus-rules.js:533-555` | `aplus-rules.test.js` |

### Saving, two tabs, offline

| Check | Result | Where | Proof |
|---|---|---|---|
| A save goes only on the `rev` it read | Yes. 0 rows is a conflict, never a success | `js/supabase.js` `saveAplus` | `t-page-save`, `t-editor-save` |
| A two-tab choice loses nothing | The version that is not kept becomes a snapshot first. If that fails, nothing changes | `js/book-aplus.js` | `t-page-save`, `t-leave-tabs` |
| Leaving | Saves first or asks (M1) | `js/book-aplus.js:475` | `t-leave`, `t-leave-tabs` |
| A late answer after leaving | It opens no dialog on the next page and does not touch a page opened again | `js/book-aplus.js` `conflict()`, the save | `t-leave-tabs` |
| Marks | They belong to this book's row, name the module and a hash of the text, and are not used when the text changes. The text is not in them | `js/aplus-rules.js:508-514` | `t-rules`, `t-rules-mark` |
| Offline | Typing works and waits. Remove, Remake, Restore, Draft, uploads and Download are refused in words | `js/book-aplus.js` | `t-page-save`, `t-own-fail`, `t-download-net` |
| Another user's book | `aplus_json` returns null, and RLS refuses the write | 0043 | `t0043.sql` (Part 1) |

### The AI call

| Check | Result | Where | Proof |
|---|---|---|---|
| What the browser sends | Exactly `{ stage, bookId }`, once for each press | `js/aplus/draft-card.js` | `AP.gens` in `t-draft-*` |
| What the prompt has | The title and subtitle, the Brief, the locked Positioning, the outline. Each is marked as data | `lib/aplus_ai.ts:100-111` | the snapshot test |
| What it never has | Source texts, competitors, reviews, chapter text, the pen name, the bio. Some are read on the server, for the checks only | `lib/aplus_ai.ts:7-10`, `index.ts` `getAplusContext` | `lib.aplus_words.test.ts` |
| The log | Fixed words and counts, no text of the book | `lib/aplus_ai.ts`, `APLUS_DROPS` | code |
| 44cb4c72 → e02f670b | 4 files: one prompt line, 3 word patterns (certification words, Kindle Unlimited, Kindle+), a test, the snapshot. No new input, read or right | the diff | generate 591/0 |

### 11 Publish and 09 Cover

| Check | Result |
|---|---|
| 11's A+ card | It reads once and writes nothing. The book's id in its link is encoded and escaped |
| 09's files | A+ options are extra inputs. Without them 09's HTML is the same (Part 6 proof, same hashes) |
| Removing a picture that A+ uses | 09 names every place first. A read that fails says so (`cover/t-aplus-use`) |

## Checks run

A+ 844/0, publish, metadata, the goldens, Deno and generate: see the Part 11a STOP report.

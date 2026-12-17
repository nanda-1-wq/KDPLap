# v3 stage 2 (11 Publish): security review

Date: Dec 17, 2026. Part 8a.
Scope: `git diff 191a5d0..450e853`, plus the uncommitted Part 8a changes. The line numbers are those after Part 8a.
Method: the code was read by hand, and the mocked browser tests and Deno were run. No live database, no AI and no deploy were used.

## Result

| Grade | Count |
|---|---|
| HIGH | 0 |
| MEDIUM | 0 |
| LOW | 0 new |
| INFO | 6 (I1 is fixed) |

Rule F1 (no commit with an open HIGH): passed.

The 2 LOWs of stage 1 (L1 and L2) still stand. They are listed below and are not counted above.
This stage changes nothing under `supabase/`: no migration, no Edge Function.

## INFO

- **I1. FIXED in Part 8a. Finish used the errors of 11's last read.** If the cover went out of date in another tab after 11 was read, Finish book still worked: the server checks only the rules of 0026. Now Finish reads the book right before `complete_book` (`js/book-publish.js:511-517`). An error of 11's own stops it: `complete_book` is not called, the dialog lists the error with its Open link, and the kit shows the new read. A read that fails also stops it. Proof: `t-finish.js:174-175` (out of date, no call) and `225` (the read fails, no call). What is left: a change in the moment between that read and the call still passes, because 0026 does not know 11's rules. The read after Finish then shows it, as `t-finish.js:252-253` does for 10 unlocked at that moment. No stale file leaves 11 this way, because the zip makes its own reads.
- **I2. A text changed and changed back during one zip run.** `js/publish-zip.js:75-77`, `119`. The text of the book is read between the two checks. Two saves by the same author, there and back within that time, could pass both. A single change is always caught (`t-zip-stop.js:43`). Found by reading the code.
- **I3. No size limit of our own on the zip.** The files, the zip and its Blob are in memory together, so about 3 times the size of the files. Only the author's own tab can run out. What keeps it small: one file at a time, the pictures are closed after the last cover file and the engine ends after the cover PDF (`js/publish-zip.js:116-117`), an upload is at most 10 MB (25 MB for a PDF), and the zip writer refuses 4 GB (`js/shared/zip.js:54`). The largest possible book was not measured.
- **I4. Copied text and the sheet can hold invisible format characters** the author typed, such as a zero width space. Line ends and control characters are removed (`js/publish-rules.js:60`). File names cannot hold either.
- **I5. `getPublish` is six reads, not one snapshot** (`js/supabase.js:2127-2136`). A change between them is caught by the next read of the zip.
- **I6. The mock has a made-up address**, `adnan@example.com` (`tests/browser/publish/mock.js:243`). example.com is a reserved domain. It is the same one the older suites use.

## Stage 1 LOWs, checked again

| Stage 1 | What it says | Status |
|---|---|---|
| L1 | Unsaved 10 fields stay on the computer after log out | **Still true.** The copy is written at `js/metadata-keep.js:84`, and `signOut` does not remove it (`js/supabase.js:149-151`). `metadata-keep.js` did not change in stage 2. 11 keeps nothing on the computer, so it adds nothing to this |
| L2 | The server does not check the 10 lock for `title_ideas` | **Still true.** `supabase/functions/generate/lib/stages.ts:193` checks only the Positioning lock. The check for 10 is in the browser (`js/book-title.js:429-432`). Neither file changed in stage 2 |

## What was checked

### The author's text on the page

| Check | Result | Where | Proof |
|---|---|---|---|
| Every `innerHTML` is safe | Yes. It is escaped text, fixed text or `cleanHtml` output | `js/book-publish.js:150`, `256`, `273`, `343`, `364`, `429`; `js/publish-finish.js:53`, `72`, `94` | `t-kit.js`, section J |
| Hostile HTML in every field, in a section's id and title | No tag drawn, no handler, no script ran | same | `t-kit.js:298` (new in 8a) |
| The Finish dialogs | The reasons are fixed words with numbers, and escaped. No title of the author is in them | `js/publish-finish.js:72`, `94` | `t-finish.js:99-100`. Hostile text was not tried in the dialogs |
| The Files card and its boxes | Labels are fixed words, names are plain slugs, the rest is escaped | `js/book-publish.js` `filesHtml`, `progressHtml` | `t-kit.js:298-299` |
| `eval`, `fetch`, `window.open`, localStorage, `console` in the new files | None | `js/book-publish.js`, `js/publish-*.js` | search |

### Copy

| Check | Result | Where | Proof |
|---|---|---|---|
| `text/html` goes only with the description, from `cleanHtml` | Yes | `js/book-publish.js:457-458` | `t-kit.js:284` (new): an image, a script and a `javascript:` link are gone from the copied HTML |
| Every other row copies plain text | Yes, the exact text | `js/book-publish.js:460` | `t-kit.js:279` |
| Control characters | Removed. Every row is one line | `js/publish-rules.js:60` | Deno `publish-rules.test.js:628`, `650`, `673` |

### Links

| Check | Result | Where | Proof |
|---|---|---|---|
| Open links | `?id=…&step=…`, with the section id encoded and escaped. The step is a fixed number | `js/book-publish.js:127` | `t-kit.js:298` (new), with a hostile section id |
| Open KDP Bookshelf | A fixed address, new tab, `noopener noreferrer` | `js/book-publish.js:86`, `240` | `t-zip.js:30` |
| Nothing of the book in a URL | Yes. Only its id and a section id, inside our own app | `js/book-publish.js:127` | `t-kit.js:298` |

### The zip

| Check | Result | Where | Proof |
|---|---|---|---|
| Names | ASCII letters, numbers, `-`, `_` and `.` only. The title part is at most 80 characters, `book` when nothing is left. No path, no control character | `js/cover/names.js:26-28`, `js/format-rules.js:386-389`, `js/format/epub.js:644-647` | `t-kit.js:299` (new), Deno `publish-rules.test.js:673` |
| Two files with one name | Refused | `js/shared/zip.js:51` | code |
| No stale file | The book is read before the work and again before the save. A moved key, record or word of 10 stops it, with no download | `js/publish-zip.js:75-76`, `119-120`; `js/publish-rules.js:445` | `t-zip-stop.js:27`, `43`, `55` |
| The pages match the export's record | Checked | `js/publish-zip.js:87-92` | `t-zip-stop.js:103` |
| The same bytes as 08 and 09 | Yes for the Print PDF, EPUB and Kindle JPG. The cover PDF holds its own time and id, so size and pages are compared | `js/format/build.js`, `js/cover/build.js` | `t-zip-same.js` |
| Writes nothing | Yes. No table, no storage, no export record | `js/publish-zip.js` | `t-zip.js:56`, `t-zip-stop.js:120`, `t-finish-done.js:34` |
| Stop, or leaving 11 | Nothing is kept, and nothing more is read | `js/publish-zip.js:125` | `t-zip-stop.js:65-70` |

### What 11 writes

| Check | Result | Where | Proof |
|---|---|---|---|
| Mark as OK | One insert, for this book. RLS: own rows, and the book must be the user's. A trigger checks the owner and that the section is in the book, and stops at 500 rows | `js/book-publish.js:474-487`, `js/supabase.js:1592`, `0028:496-513`, `518-564` | `t-offline-ok.js:112-114` |
| Finish book | One `complete_book` call with this book's id, however often it is pressed, and none when the read before it finds an error of 11's own or fails. The function runs as the user, so RLS decides. `anon` may not run it | `js/book-publish.js:511-518`, `js/supabase.js:237`, `0026:77`, `157-158` | `t-finish.js:78`, `174`, `225` |
| Anything else | Nothing. `getPublish` only reads | `js/supabase.js:2127-2136` | `t-finish.js:78`, `t-zip.js:56` |

RLS itself was read in the migrations. It was not run in this review: that is the live check, Part 9.

### Offline

| Check | Result | Proof |
|---|---|---|
| Run again, Retry, Mark as OK, Finish and Download send nothing while offline | Yes. Each one says so | `t-offline-ok.js:50`, `76`, `94`; `t-finish.js:238`; `t-zip.js:108` |
| The connection drops at the zip's last read | No zip is saved | `t-zip-stop.js:114` |
| A lost reply to Finish | The message does not say that nothing changed. Try again finds it finished | `t-finish.js:204-207` |

### Keys and emails

| Check | Result |
|---|---|
| Keys in the stage diff | None. The mock uses a made-up token |
| Real emails in code and tests | None. See I6 |
| Pictures of the tests | `tests/browser/shots/` is ignored by git, and 0 of its files are tracked. They show the mock book only |

### Part 8a changes

- The zip holds the files the page named, not the newest list (`js/publish-zip.js:78`). Before, an export made in another tab meanwhile made the zip fail. It never shipped a wrong file.
- Finish reads the book right before `complete_book` and stops on an error of 11's own (I1). It is one more read of the same six, and no new write.
- The "Coming in" placeholder and the inert Export button are gone from `js/book.js`: no step used them. No data path.
- The words for 500 marks as OK (`js/book-publish.js:79`, `486`): fixed words. The server's message is only compared, never shown.
- The focus after a read that waited for the connection, and the space between two links: no data path.

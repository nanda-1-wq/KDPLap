# v3 stage 1 (10 Metadata): security review

Date: Dec 15, 2026. Part 8a, D. Read only.
Scope: `git diff c4d5071..565e6c3`, plus the uncommitted Part 8a changes.
Method: the code was read by hand. `cleanHtml` was also run on 200,000 hostile texts. No live database and no AI were used.

## Result

| Grade | Count |
|---|---|
| HIGH | 0 |
| MEDIUM | 0 |
| LOW | 2 |
| INFO | 3 |

Rule F1 (no commit with an open HIGH): passed.

This review grades the whole stage again. The counts above do not include the 3 LOWs of the Part 1 check of 0042, which were accepted at STOP 1. They are listed and checked again below.

## LOW

**L1. Unsaved 10 fields stay on the computer after log out.**
`js/metadata-keep.js:81-87`, `js/supabase.js:149`.
When a save fails or the user is offline, the unsaved fields are kept in localStorage. Log out does not remove them. On a shared computer, the next person could read them with the browser's developer tools. The app itself does not show them to another user, because the key holds the user id. The 09 cover copy works the same way (`js/cover/offline.js:65`).
Possible fix later: ask at log out, or remove the copies then. Removing them without asking would lose writing (CLAUDE.md §6), so this is an owner decision.

**L2. The server does not check the 10 lock for `title_ideas`.**
`supabase/functions/generate/lib/stages.ts:193` checks only the Positioning lock. The check for 10 is in the browser: `js/book-title.js:417-432`.
A user who calls the function directly can still pay for title ideas while 10 is locked. The same can happen from 04 if 10 was locked in another tab and the fresh read of the lock fails. The user spends only their own AI allowance. The title still cannot change, because the database refuses it (`0042:638-658`).
Possible fix later: one check in the stage, with its own error code. It needs a deploy.

## INFO

- **I1.** The description checks in 0042 run on up to 12,000 characters. A slow text would only slow the caller's own save.
- **I2.** The test hook warns about "eval()" in the browser tests. It is Playwright's `page.$eval`. No app code uses `eval`.
- **I3.** The kept copy can be changed by hand in the browser. `read()` checks the shape of every field, and the database checks every value again on save.

## Part 1 LOWs (0042 check, Dec 15, accepted)

Checked again against `supabase/migrations/0042_book_metadata.sql` at STOP 8a. These numbers are the Part 1 numbers, not L1 and L2 above.

| Part 1 | What it says | Status |
|---|---|---|
| L1 | The lock and review columns open with the flag `kdp.metadata_write`. Setting it by hand needs direct database access (as in 0017 and 0026) | **Still true.** The guard reads the flag (315). Only `finish_metadata`, `unlock_metadata`, `mark_metadata_reviewed` and the two review triggers set it, for one transaction, and clear it again (573-576, 594-596, 619-621, 690-695, 751-760). The API gives a signed-in user no way to set it |
| L2 | Finish on a book that is already locked returns `missing: []`, even if something is missing now | **Still true** (562-565). The screen does not rely on it: the Done box reads the Ready list, and says when something is missing since Finish (`js/book-metadata.js:944`). Stage 2 must read `metadata_json.missing` |
| L3 | The blurb history keeps the newest 20, so an old AI blurb can drop out of the AI hint | **Still true.** `back_cover_ai` looks at every kept blurb (528-529), and 0029 removes the oldest past 20. After 20 newer blurbs of the author's own, the hint no longer names the back cover. It is only a hint: the author gives the answer |

## Later list

Not fixed in stage 1. The finding numbers are those of the STOP 8a report, part B.

- **Finding 1:** the cover placeholder in the listing preview has 9 px and 6 px text. It is decoration.
- **Finding 2:** some links inside sentences are under 44 px high, such as "Edit in 01 Brief".
- **Finding 3:** the lock icon is defined twice (`js/book-metadata.js` and `js/ui.js`).
- **Finding 5:** raw 6, 7, 10 and 14 px values have no matching token.
- **Live region:** `app/book.html:51` makes the whole step a live region, so a screen reader may read too much. It was there before this stage.
- **L2, the server lock check for `title_ideas`:** do it together with o19. It needs a deploy.

## What was checked

### Database: `supabase/migrations/0042_book_metadata.sql`

| Check | Result | Where |
|---|---|---|
| RLS on both new tables | Yes | 241-242 |
| A user reads and writes only their own rows | Yes. Insert and update also check that the book is theirs | 244-285 |
| Grants | All taken away first, then only what is needed. `anon` gets nothing. No delete on `book_metadata`, no update on versions | 287-289 |
| Functions | No security definer. All have `search_path = ''` | 40-768 |
| Who may run them | Taken from public and anon. Trigger functions are also taken from signed-in users | 777-790 |
| Limits as inputs | None. The functions a user calls take only the book id | 544, 584, 609 |
| Lock and review columns | Can change only inside the database's own functions (`kdp.metadata_write`, set for one transaction). The browser cannot set it | 294-362, 573-576 |
| A locked save cannot change a name | Title, subtitle and pen name on the book, the pen name itself, and the KDP first and last name are all refused | 638-658, 708-739, 294-362 |
| Kept versions | Only versions past the newest 20 can be deleted | 221-239, 278-283 |

### Edge Function: `supabase/functions/generate/lib/`

| Check | Result | Where |
|---|---|---|
| The body holds only `{ stage, bookId }` | Yes. Exact keys, a real UUID, at most 2,048 bytes | `limits.ts:43`, `466`, `572-578` |
| Reads as the user, through RLS | Yes | `context.ts` |
| No source texts in the prompts | Yes. Only citations go in. The source texts are read only to check numbers | `context.ts:86-91`, `119-134` |
| User text is marked as data | Yes, all through `asData` | `context.ts:86-150` |
| The AI never writes HTML | Yes. Our code builds the tags and escapes the text | `metadata_ai.ts:276` |
| A reply with the wrong form | Refused as `ai_bad_shape`, not counted, not cut | `metadata_ai.ts:352`, `380-387` |
| Logs hold no book text | Yes. Only the stage name, fixed words and counts | `stages.ts:756-764` |

### Browser

| Check | Result | Where |
|---|---|---|
| Every `innerHTML` is safe | Yes. It is `cleanHtml` output, escaped text, or fixed text | `js/book-metadata.js:486-494`, `994-1289`; `js/metadata-editor.js:52-63`, `156-163` |
| `cleanHtml` on hostile text | 200,000 texts: no forbidden tag, no open tag, same result on a second run. The slowest text of 200,000 characters took 73 ms | `js/metadata-rules.js:363` |
| Keywords, angles and category words | Shown as text only | `js/book-metadata.js` |
| Cover picture in the preview | Only a base64 JPEG, PNG or WebP | `js/book-metadata.js:97`, `1780` |
| The "Open 10 Metadata" link | The book id is encoded and escaped | `js/ui.js:41` |
| Columns the page may write | A fixed list. Anything else is left out | `js/supabase.js:56`, `2057` |
| The kept copy holds no token | Yes. Only the book id, times and the 10 fields | `js/metadata-keep.js:84` |
| The kept copy stays with its user and book | Yes. The key holds both ids. No user id means no copy. The book id is checked again on read | `js/metadata-keep.js:59`, `71-87` |

### Part 8a changes

- A1 (`js/book-actions.js:290-296`): fixed words plus the safe link. Nothing new from the server is shown.
- Finding 4, the Rename dialog's line (`js/book-actions.js`, `app/dashboard.html`): fixed words plus the same link. The Books list now also reads `book_metadata.locked_at`, under the same RLS (own rows only).
- A2 (`js/book-title.js:417-432`): the lock is read again just before the paid call. See L2 for what this does not cover.
- The other changes are styles, ARIA attributes and keyboard handling. They add no new data path.

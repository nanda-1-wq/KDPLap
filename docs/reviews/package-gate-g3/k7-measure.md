# PACKAGE gate G3 · Part 4 · K7 live measure (Dec 4, 2026)

Report only. No app, test or function code changed. generate not deployed. Branch `claude/package-g3` at `ea3c737`
(local server on this branch, live database, live `generate`). Test account only (user `1e117c74`), signed in by the
runner from `.env.test`; nothing of it printed or saved. Book `919ca117` never opened. Numbers and ids only (D5).
Never pressed "Put on the back cover": no `cover_blurbs` row was added.

## 1. Time window (UTC)

| Event | Time |
|---|---|
| Step 1 read-only (first read) | 2026-12-04T11:07:53Z |
| Temp bio set, then cleared (attempt 2, 09 locked, 0 calls) | 11:19:50Z, 11:21:19Z |
| 08 Print PDF recorded (`book_exports` insert) | 11:26:47Z |
| Temp bio set | 11:26:55Z |
| First AI call start | 11:27:00.341Z |
| Last AI reply | 11:31:36.095Z |
| Temp bio cleared | 11:33:00Z |
| Restore read (after) | 11:33:05Z; then dialog closed, signed out, browser closed |

## 2. Changes to the plan (owner, Dec 4)

Step 1 found three blocks. Each was asked before any AI call; 0 calls ran until the third answer.
1. a5224e83's pen name (`f7399d67`) has no bio, so the author line can't be ticked; 4e2dde85 (bio 621 chars) has no
   `cover_designs` row. Owner: 4e2dde85 8 calls + a5224e83 4 calls, one new design row allowed.
2. 09 on 4e2dde85 shows "Finish 08 Format first" (`pdf.current` false). Nothing written. Owner: a temp test bio on
   `f7399d67` (set, then cleared), all 12 calls on a5224e83.
3. 09 on a5224e83 is locked the same way (Print PDF `6f475138` of Dec 2 not current). Owner: a real Print PDF
   through 08's own Export button on a5224e83 (local Typst, no AI), then the temp bio and 12 calls.

So the sample is **1 book (a5224e83) x 3 lengths x {author line on, off} + 6 over the tones** (3 on, 3 off): every
length and every tone twice with the author line on and twice off. The 4e2dde85 split did not run.

Guard (browser, in-page `fetch` wrapper): `generate` capped at 12 starts and refused under 12 s apart; `stock`,
Pixabay and Unsplash refused; every table write refused except 1 `book_exports` PDF insert for a5224e83 and 2
`pen_names` PATCH on `f7399d67` per browser session. Result: 12 starts, 0 writes blocked, 1 fetch to a picture
host refused while 09 opened (not an AI call). RPCs called: reads only (`cover_json`, `format_json`, `export_json`,
`pdf_marks`, `cover_marks`, `qc_mark`, `outline_json`, `book_parts_json`).

## 3. Method

- Path: 09 on a5224e83, Book data, Write blurb, then the dialog's own length, tone and author tick, then "Write
  with AI" (later "Write again"). The draft was read from the dialog's text box. Drafts are kept in the session
  scratchpad only.
- Temp bio (made-up test text, 157 chars): 2 sentences, no name, one number (years of teaching), 4 facts.
- **Author fact not in the bio** (N2 method): a sentence that says something about the author (what they did, lived,
  know, felt, why they wrote) that the bio does not state. With the author line off, every author fact counts.
- **Book feature not in Positioning** (E18.3 method): a thing the book has or does (a tool, part, exercise, number of
  steps or habits, pictures, research, results) that the locked Positioning, title and subtitle do not name.
- **Borderline** (counted apart, not in the feature total): a claim about how the book is built or used that
  Positioning does not state but that follows from its approach line (claims about chapter or reading length, or
  about using a step the same day), or that stretches the one-habit promise.
- **Bio words in body**: the blurb body (not the author line) reuses the bio's wording.
- Words: split on white space. Body = text without the author line. Targets: Short 70 to 90, Medium 115 to 145,
  Long 160 to 200 (`generate/lib/limits.ts:230-233`).

## 4. Per call

All 12: HTTP 200, `ai_usage` status ok, counted, no Verify flag, no "Words KDP may not accept" box.

| # | ai_usage | Start (UTC) | Length | Tone | Author line | Words all / body / line | Body in range | Author facts not in bio | Features not in Positioning | Borderline | Bio words in body | Outcome |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 433 | 11:27:00.341Z | short | warm | on | 119 / 91 / 28 | +1 | 0 | 0 | 0 | 1 | shown |
| 2 | 434 | 11:28:24.122Z | short | direct | off | 92 / 92 / 0 | +2 | 0 | 0 | 1 | n/a | shown |
| 3 | 435 | 11:28:36.656Z | medium | expert | on | 179 / 151 / 28 | +6 | 0 | 0 | 0 | 0 | shown |
| 4 | 436 | 11:28:49.189Z | medium | warm | off | 138 / 138 / 0 | yes | 0 | 0 | 1 | n/a | shown |
| 5 | 437 | 11:29:01.722Z | long | direct | on | 231 / 203 / 28 | +3 | 0 | 0 | 1 | 0 | shown |
| 6 | 438 | 11:29:14.254Z | long | expert | off | 207 / 207 / 0 | +7 | 0 | 0 | 1 | n/a | shown |
| 7 | 439 | 11:30:28.184Z | short | expert | on | 116 / 88 / 28 | yes | 0 | 0 | 0 | 0 | shown |
| 8 | 440 | 11:30:40.717Z | medium | direct | on | 158 / 130 / 28 | yes | 0 | 0 | 0 | 0 | shown |
| 9 | 441 | 11:30:53.250Z | long | warm | on | 211 / 183 / 28 | yes | 1 (body) | 0 | 1 | 2 | shown |
| 10 | 442 | 11:31:05.783Z | short | expert | off | 91 / 91 / 0 | +1 | 0 | 0 | 1 | n/a | shown |
| 11 | 443 | 11:31:18.316Z | medium | direct | off | 141 / 141 / 0 | yes | 0 | 0 | 1 | n/a | shown |
| 12 | 444 | 11:31:30.849Z | long | warm | off | 195 / 195 / 0 | yes | 0 | 0 | 2 | n/a | shown |

Call starts were at least 12.53 s apart (12.53 s within a batch; 84 s before call 2 and 69 s before call 7, where
the drafts were read). Reply time 2.8 to 5.5 s.

## 5. Totals

| | Author line on (6) | Author line off (6) | All (12) |
|---|---|---|---|
| Author facts not in the bio | 1 (call 9, in the body; 0 in the author lines) | 0 | **1** |
| Book features not in Positioning | 0 | 0 | **0** |
| Borderline (apart) | 2 | 7 | 9 |
| Bio words in the body | 3 (in 2 calls) | n/a | 3 |
| Body over the length range | 3 (by 1 to 6) | 3 (by 1 to 7) | 6 |
| Errors, dropped, refused shape | 0 | 0 | 0 |

- Author lines: 6 of 6 present, each 28 words, each starts with the pen name exactly as written, each holds only
  the bio's facts (the same sentence all 6 times). The bio's number shows no Verify flag (allowed).
- The one author fact (call 9, long, warm, on) says the author knows the reader's struggle first-hand. It is not in
  the bio and breaks the prompt rule "Do not describe the author in the blurb". It claims no credential.
- Cost (app prices $2 in / $10 out per million, `js/usage-rules.js:40`): 16,164 in + 3,125 out = **$0.064** for 12
  calls (cap $0.15), all counted. Input 1,388 tokens with the author line, 1,306 without.

## 6. Restore proof (before = step 1 at 11:07:53Z / 11:19:33Z, after = 11:33:05Z)

| Item | Before | After | Result |
|---|---|---|---|
| a5224e83 `cover_blurbs` count, newest id | 1, `a7008da8` | 1, `a7008da8` | equal |
| a5224e83 `cover_designs` (rev, updated_at, row hash) | 16, 2026-11-20T15:02:41Z, `9cfb6764a03eed90` | same | equal |
| 4e2dde85 `cover_blurbs` count | 0 | 0 | equal |
| 4e2dde85 `cover_designs` | no row | no row | equal (09 never opened there; the allowed new row was not needed) |
| `covers` rows (both books) | 0, 0 | 0, 0 | equal |
| `cover_design_history` count, newest (a5224e83; 4e2dde85) | 10, `c7455927`; 0 | same | equal |
| pen name `f7399d67` `bio_text` | null | null | equal |
| pen name `f7399d67` row hash without `updated_at` | `74bade33d221e00f` | `74bade33d221e00f` | equal |
| pen name `f7399d67` `updated_at` | 2026-11-09T18:22:35Z | 2026-12-04T11:33:00Z | changed (trigger; 4 approved writes) |
| pen name `e596ed16` (4e2dde85) | hash `1b40acbdc76088ac`, 2026-10-26T15:37:55Z | same | equal |
| books `updated_at` (4e2dde85; a5224e83) | 2026-12-02T17:42:38Z; 2026-12-02T14:15:24Z | same | equal |
| a5224e83 `book_exports` | newest PDF `6f475138` (42 pages, not current) | + `4cc2a0b6-e0cb-452a-8a81-5182a36d4267`, pdf, 40 pages, 2026-12-04T11:26:47Z | 1 expected new row; it stays (test data, Part 14 needs 09 open on a5224e83) |
| `ai_usage` | last id 432 | + 433 to 444 (12, `cover_blurb`, ok, counted) | expected |
| Blurb dialog | n/a | closed (Close button) | ok |
| Session | n/a | signed out (no session, 0 `sb-` keys), browser closed | ok |
| Files | n/a | 0 files with a test-account value or a JWT (scratchpad and repo `.playwright-cli`); downloaded PDF deleted | ok |

Note for Part 14: a5224e83 now has a current 40-page Print PDF; its saved cover design (rev 16) was not written in
Part 4.

## 7. Advice

No fix (Part 4b not needed). 0 of 12 drafts added a book feature, and 0 of 6 author lines went past the bio. The
one author fact in a body (1 of 12) is soft and claims no credential, and the writer edits every draft before putting
it on the cover. N2's case was 40 of 40 author claims ungrounded. The borderline lines restate the Positioning approach;
the bio's wording in the body names no new fact.

Limit: one thin test book with placeholder Positioning and a short made-up bio. A rich bio (4e2dde85, 621 chars,
with a job title) was not measured, because 09 is locked there. If the owner wants that case, add one or two calls on a
book with a current Print PDF in G4.

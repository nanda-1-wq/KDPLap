# v4 Create image, Part 10: live check (test account) · STOP 10

**Result: the app passes steps A to J. One AI answer of the five was wrong: the Venn (§4, F1).** It is a gap in the prompt, not in the app's code. F1 and F2 were fixed after this check, in Part 10b.
Step J, the server log, was read by Claude chat. No file of the app was changed in this check. 5 paid AI calls, $0.0264. Not committed.

- Branch `claude/v4-create-image`, HEAD 8020a49, run locally at `127.0.0.1:5500` against live (database 0001 to 0045, generate platform 52).
- Playwright Chromium 154.0.8037.0, headless, 1440 x 900 and 1287 x 728. No Safari.
- Test account only: user `1e117c74`. `.env.test` was read by the script and never printed. Test book 4e2dde85 only. No request named book 919ca117.
- **Window (Dec 26, 2026, UTC): 07:32:06 (guard test) to 07:48:04 (browser closed).** Two sign-ins: the browser was started again at 07:34:26 with a stricter guard, before the first write.
- The server on port 5500 was already running and serves this repository. It was left as it was.

## 1. Before the check

| | |
|---|---|
| Section | d55ba964, 6.3 "When your mind keeps racing in bed" |
| Status | Draft, no review mark, no draft kept |
| Current version | v1, 344 words, md5 `ed1457360287e1a3895cc5fa2a50980c` |
| `ai_usage` | 300 rows of this user, last id 489 |
| Figures | none in 179 versions, none in a draft |
| 08 settings | noted, and not touched |
| Book part Preface | off |

## 2. Steps

| Step | Result | What was seen |
|---|---|---|
| A Free checks | PASS | 5 refusals, 0 new usage rows (table below) |
| B Passages | PASS | 7 paragraphs typed in 06, saved as v2. After a reload the same. The Verify mark shows as a mark. |
| C The 5 calls | 4 good, 1 wrong | §3 |
| D End to end | PASS | One label changed, Insert, one Undo, one Redo. Edit with Save, Remove, and one Undo for each. The text was the same to the letter every time. A sixth figure was refused with a clear reason. With 4 figures the copy went in at the end. Saved, reloaded, Compare, Restore. |
| E 07 | PASS, with a note | The row "Figure 6.2 has no alt text" came, with no Mark as OK. Open in 06 selected that figure, in view. After the fix the row was gone. Note: O1. |
| F Files | PASS | §5 |
| G 10 and 11 | PASS | 10: "AI wrote a first draft in 22 of 23 sections and the words of 5 figures", and the line that says why. 11: the kit opens, no code in it. No AI call. |
| H Two sizes, console, requests | PASS | 06, 07, 10 and 11 at 1287: no sideways scroll (measured). 08 was looked at in both sizes. The card fits in 1287 x 728. §6. |
| I Put back | PASS | §7 |
| J Server log | PASS | Read by Claude chat on Dec 26: 5 refusals and 5 answers, no error, no text of the book. (Function `generate`, 07:34:50 to 07:37:10 UTC. It cannot be read from here.) |

**A, the refusals:**

| Request | Answer |
|---|---|
| figure_suggest, one sentence | 422 `selection_too_short` |
| figure_suggest, a passage that is not in the saved text | 409 `selection_not_in_text` |
| figure_suggest, a figure in the passage | 422 `selection_has_figure` |
| section_improve, a figure in the passage | 422 `selection_has_figure` |
| part_improve, a figure in the passage | 422 `selection_has_figure` |

The server refuses a book part that is off before it looks at the passage. So Preface was put on in the menu of 06 for 11 seconds, then off again.

## 3. The 5 calls

All with `claude-sonnet-5-5`. The cost is tokens x price ($2 in, $10 out for a million).

| # | Asked | Usage row | Seconds | Tokens in / out | Cost | Verdict |
|---|---|---|---|---|---|---|
| 1 | Matrix | 491 | 5.0 | 1,653 / 194 | $0.0052 | Good. All four things are in the right box. Labels are long (O2). |
| 2 | Pyramid | 492 | 3.6 | 1,628 / 133 | $0.0046 | Good. 4 levels, the base at the bottom. |
| 3 | Venn | 493 | 3.8 | 1,597 / 134 | $0.0045 | **Wrong.** "Both" is a third circle (F1). |
| 4 | Bars | 494 | 3.8 | 1,774 / 188 | $0.0054 | Good. 5 amounts, one unit. "twenty" became 20 and has a source. No total was added. |
| 5 | Let AI pick | 495 | 4.0 | 2,241 / 209 | $0.0066 | Good. It picked Steps, 5 in order. 4 and 8 are "Verify: no source", as they must be. |
| | **Total** | | **20.2** | **8,893 / 858** | **$0.0264** | |

No label names a fact, a number or a total that is not in its passage. No number is missing. Captions and alt texts are true, and the alt text of the Venn is better than its picture.
The caption of the matrix is a little stiff.

**The answers** (each also had `"v":1,"kind":"drawing"` and `"fits":true`):

```json
{"type":"matrix","items":["Calms body, a lot of effort: slow stretch class","Calms body, little effort: warm bath","Keeps body awake, a lot of effort: answering work mail","Keeps body awake, little effort: scrolling on your phone"],"caption":"Judging an evening by calm for the body and effort asked of you","alt":"Matrix of calm versus effort. Top left: slow stretch class. Top right: warm bath. Bottom left: answering work mail. Bottom right: scrolling on your phone.","numbers":[]}
{"type":"pyramid","items":["A quiet mind","Slow breath","Loose muscles","Feeling safe"],"caption":"A quiet mind rests on three layers below it","alt":"Pyramid with four levels, from top to base: a quiet mind, slow breath, loose muscles, feeling safe. Each level rests on the one below it.","numbers":[]}
{"type":"venn","items":["Worry","Both","Tiredness"],"caption":"Worry and tiredness share some signs but differ in others","alt":"Venn diagram of worry and tiredness. Worry: fast thoughts and a tight chest. Tiredness: heavy eyes and slow steps. Both: a short temper and trouble focusing.","numbers":[]}
{"type":"bars","items":{"unit":"min","bars":[{"label":"Monday","value":45},{"label":"Tuesday","value":30},{"label":"Wednesday","value":20},{"label":"Thursday","value":35},{"label":"Friday","value":10}]},"caption":"Minutes one reader lay awake each night","alt":"Bar chart of minutes spent lying awake: Monday 45, Tuesday 30, Wednesday 20, Thursday 35, Friday 10.","numbers":[]}
{"type":"steps","items":["Keep the lamp off and stay put","Put one hand on your belly","Breathe in 4 counts, out 8 counts","Press your feet into the mattress and let go","Turn on your side and close your eyes"],"caption":"What to do when you wake at night","alt":"Steps diagram with five steps in order: keep the lamp off and stay put; put one hand on your belly; breathe in 4 counts and out 8 counts; press your feet into the mattress and let go; turn on your side and close your eyes.","numbers":["4 in items 2","8 in items 2","4 in alt","8 in alt"]}
```

**The passages** (made up, saved in the section as v2):

- Matrix: "You can judge any evening by two questions. Does it calm your body? Does it ask much effort of you? A warm bath calms your body and asks little effort. A slow stretch class calms your body but asks a lot of effort. Scrolling on your phone asks little effort, but it keeps your body awake. Answering work mail asks a lot of effort and keeps your body awake too."
- Pyramid: "Good sleep needs firm ground. That ground is feeling safe: the door is locked and the room is dark. Loose muscles rest on it, because a body that feels safe stops bracing. Slow breath rests on loose muscles. A quiet mind comes last, and it only stays when the other three are in place."
- Venn: "Worry and tiredness are easy to mix up. Worry brings fast thoughts and a tight chest. Tiredness brings heavy eyes and slow steps. Both of them give you a short temper, and both make it hard to focus."
- Bars: "One reader wrote down how long she lay awake each night. On Monday it was 45 minutes. On Tuesday it was 30 minutes, and on Wednesday it was twenty minutes. On Thursday she lay awake for 35 minutes. On Friday it was only 10 minutes."
- Steps: "When you wake at night, keep the lamp off and stay where you are. Put one hand on your belly and feel it rise. Breathe in for 4 counts and out for 8 counts. [Verify: no source] Then press your feet into the mattress and let them go. After that, turn on your side and close your eyes."

## 4. Findings

**F1 · Medium · The AI can draw "Both" as a third circle of a Venn.** The picture then says that worry, tiredness and "both" are three things that overlap. That is wrong.
- **To see it:** select the Venn passage above, Improve, Create image, Diagram, Venn, Suggest. Seen in 1 of 1 call; how often it happens is not known.
- **Cause, as far as the code shows:** the prompt says only "labels: 2 or 3 circles" (`FIELD.venn` in `supabase/functions/generate/lib/figure_suggest.ts`). It never says that each circle is one thing, and that what they share gets no label.
- **What limits it:** the author sees the picture before Insert, and two clicks mend it (done in step D). Nothing is lost, and the text is not touched.
- **Smallest fix:** one line in the prompt, new snapshots, a deploy of generate, and one Venn call.
- **Does it stop the merge?** No, not by itself. It is better to fix it first, because it is one line and a book could be printed with it.
- **Fixed in Part 10b:** the prompt says that the overlap is never a circle, and our code takes out a third circle that is only a word for the shared part ("Both", "Shared"). Not deployed yet, and no new Venn call was made.

**F2 · Small · The card says that a number is "not in your selected text" when it is.** For 4 and 8 in Steps the card reads "4 · Step 3 · not in your selected text or 02 Research". The number is there, in the sentence marked Verify.
The mark itself is right (plan, Part 4: such a number is no source). Only the words are wrong. It does not stop the merge.
**Fixed in Part 10b:** the line now reads "no source in your selected text or 02 Research" (or "in this section"), at its one place in `js/figures/card-rules.js`.

**Observations, not faults:**
- **O1.** The card does not let an author save an empty alt text: Save is off, and it says why. So the empty one for step E was saved by the app's own save function, not on the screen. The row in 07 is a second net, for texts that come another way.
- **O2.** The AI goes over 40 characters: 3 of 4 labels of the matrix (47, 54 and 56) and 1 of 5 steps (44). They were drawn well in print, but 07 then warns about words the app itself suggested.
- **O3.** The export dialog still says "Google Drive · Coming in v3". v3 is out. This is older than v4.
- **O4.** The prompt says "Do not count the entries", but 2 of 5 alt texts do ("four levels", "five steps"). They are true now, and wrong when the author later removes one.
- **O5.** In Markdown the alt text has `\.` for each period and the text around it has not. Every reader shows it right.

## 5. The files

The section was set to Final for them. It was Draft.

| File | Result |
|---|---|
| 08 print preview | Figures 6.1 to 6.5 on pages 42 to 44 of 52 |
| Print PDF | 5 figures with alt texts in the tag tree. Labels, numbers and captions on the right page. All KDP rules of our check hold: fonts inside, black and gray, no picture, nothing see-through. |
| EPUB | 5 PNGs of 1,440 px with captions and alt texts. **EPUBCheck 5.4.0: 0 fatal, 0 errors, 0 warnings.** |
| 08 Kindle preview | The 5 figures on screens 69 to 73 of 87, each loaded, each with an alt text |
| Word, from 08 | 5 pictures with alt texts, captions 6.1 to 6.5 |
| Markdown, from 08 | Number, caption and alt text of each figure, as planned |
| Books page: Word and Markdown | Word the same in every check, Markdown the same file |

In no file: a code of a figure, a user id, a book or section id, an e-mail address. The files were read by scripts. Microsoft Word and a real Kindle were not used.

## 6. Guard, console and requests

- **Guard:** deny by default. The test before the sign-in: 3 of 3 forbidden calls stopped in the browser, and 164 of 164 in the full list. A paid call passed only with the exact passage and type of the plan. Paid 5 of 5, refused 5 of 5.
- **Writes that passed:** `section_drafts` 12, `save_version` 5, `restore_version` 2, section status 2, book part on and off 2, `qc_runs` 3, `book_exports` 8. Nothing else.
- **Console:** no error of the app's code. The only lines are the browser's own for the requests below.

| Request that failed | Times | Why |
|---|---|---|
| POST generate, 422 | 4 | step A, wanted |
| POST generate, 409 | 1 | step A, wanted |
| GET a Source Serif 4 font file at Google | 1 | the connection closed. The page used its second font for that visit. |
| POST generate, DELETE books, GET example.com, GET books | 4 | stopped by my guard: 3 for its test, 1 a read of my script |
| GET `part_drafts`, 404 | 2 | my script used a wrong table name |
| HEAD count requests, aborted | 6 | my script's counts, a habit of Playwright |

The script made 67 checks: 60 passed and 7 did not. None of the 7 is a fault of the app. I expected 422 and not 409; a click on the Save that is off (O1); Export looked for on 05 and 06, where it is hidden by design (2); the Kindle frame not opened; a folded group in 07 (2).
Each of these was then done the right way, but for the last one: the row about 4 and 8 was read in 07 at 1440 only.

## 7. Put back, and how it is proved

- **Text:** Restore of v1 in 06. v8 is current, and its md5 is `ed1457360287e1a3895cc5fa2a50980c`, the same as before.
- **Status:** Draft again, no review mark, no draft kept. Preface is off, with the same version as before.
- **Figures:** none in a current version and none in a draft of the test user (71 sections, 72 parts, 186 versions read). No other section of the book has a new current version.
- **08 settings:** the same row. **Book:** in progress, step 6, not completed.
- **Tables:** 37 tables were compared by hash. 7 changed: `section_versions`, `book_exports`, `qc_runs`, `ai_usage` (new rows), and `sections`, `books`, `book_parts` (their dates).
- 07 was run again and the Print PDF and EPUB were exported again after the put back, so 07, 08 and 11 do not speak of the text with figures.

**What stays behind** (the app has no button to remove it):
- 7 versions of the section, v2 to v8. **5 of them hold figures: v3 to v7.** None is current.
- 8 rows in `book_exports`. The last Print PDF row says 48 pages. The one of Dec 1 said 50, from an older text. The book has no exported cover, so nothing else changes.
- 3 runs of 07. The app keeps the newest 5, so its 2 oldest runs of this book are gone.
- 5 rows in `ai_usage`, ids 491 to 495. Id 490 is not a row of this user.

## 8. Screenshots

In `docs/reviews/v4-create-image/part10/`. Each was opened: no e-mail address, no account name. "Elena Vance" is the made-up pen name of the test book.

| File | Shows |
|---|---|
| 01-choose-type.png | Improve, Create image, the 8 diagrams |
| 02-card-matrix.png, 03-card-pyramid.png | The cards of calls 1 and 2 |
| 04-card-venn-wrong.png | F1 |
| 05-card-bars.png | Every number with its source |
| 06-card-steps-no-source.png | 4 and 8 with no source, and F2 |
| 07-sixth-figure-refused.png | The most is 5 |
| 08-compare.png | Compare names the figures that changed |
| 09-07-rows.png, 10-open-in-06.png | The row in 07, and the figure it opens (second font, see §6) |
| 11-08-print.png, 12-08-kindle.png | Print and Kindle preview. The Venn is the mended one. |
| 13-10-ai-answer.png | 10 counts the 5 figures |
| 14-edit-card-1287.png | The card at 1287 x 728 |

## 9. Not checked live

- Done later the same day, in Part 10c (§10): the new Venn prompt of Part 10b with 3 real calls, and the Safari list that STOP 9b asked for.
- **An input method** (Japanese, Arabic) in Safari: 7 cases that the driver cannot run.
- Comparison, Cycle, Timeline, Tree, Key numbers and Icon list with real calls in this part. A number whose source is only in 02 Research. A passage that does not fit its type.

**STOP 10.** Waiting for review.

## 10. After Part 10b: 3 Venn calls and the full Safari list (Part 10c, Dec 26)

**Result: the 3 Venn answers are right, and the Safari list has no failed case.** Code c638b61, generate platform 53 (deployed from c638b61), database 0001 to 0045. No file of the app or of the tests was changed. This section is newer than the words "Not deployed yet" in §4.

### The 3 Venn calls

Test account and test book 4e2dde85 only, section d55ba964, hidden Chromium. The guard: at most 3 paid calls, only `figure_suggest` with type venn, only with these 3 passages, and no save with a figure in it.
**Window (UTC):** 09:33:55 to 09:36:25, the paid calls 09:34:30 to 09:35:58. 3 calls, **$0.0139**, all with `claude-sonnet-5-5`.

| # | Circles | Usage row | Seconds | Tokens in / out | Cost | Verdict |
|---|---|---|---|---|---|---|
| V1 | Worry, Tiredness | 496 | 3.1 | 1,656 / 127 | $0.0046 | Right. This passage went wrong in §3. The shared part is in the alt text. |
| V2 | A walk, A warm bath | 497 | 3.2 | 1,655 / 145 | $0.0048 | Right. The shared part is in the alt text. |
| V3 | Good sleep, Gentle movement, Regular meals | 498 | 4.2 | 1,652 / 130 | $0.0046 | Right: three real things stay three circles. The shared part is in the caption and the alt text. |

No circle is a word for the shared part, and no fact was invented. Claude chat read the server log for 09:33 to 09:37 UTC: 3 answers, no error, and our guard took no circle out. So the prompt alone was enough. The alt texts of V1, V2 and V3 still count the circles (O4).

**The answers** (each also had `"v":1,"kind":"drawing"` and `"fits":true`):

```json
{"type":"venn","items":["Worry","Tiredness"],"caption":"Worry and tiredness are easy to mix up","alt":"Venn diagram with two circles: Worry (fast thoughts, tight chest) and Tiredness (heavy eyes, slow steps). The overlap is a short temper and trouble focusing.","numbers":[]}
{"type":"venn","items":["A walk","A warm bath"],"caption":"A walk and a warm bath calm you in different ways, yet share some benefits","alt":"Venn diagram with two circles: a walk, which uses up restless energy and gives daylight, and a warm bath, which loosens tight muscles and slows you down. The overlap: both lower stress and give time away from your phone.","numbers":[]}
{"type":"venn","items":["Good sleep","Gentle movement","Regular meals"],"caption":"Sleep, movement and meals support each other and keep your mood calm","alt":"Venn diagram with three overlapping circles: good sleep, gentle movement and regular meals. Where all three overlap, they keep your mood calm through the day.","numbers":[]}
```

**The passages** (made up; V1 is the Venn passage of §3):

- V2: "A walk and a warm bath calm you in different ways. A walk uses up restless energy and gives you daylight. A warm bath loosens tight muscles and slows you down. Both lower your stress, and both give you time away from your phone."
- V3: "Good sleep, gentle movement and regular meals support each other. Sleep gives your body time to repair. Movement eases stiff muscles. Meals keep your energy steady. All three together keep your mood calm through the day."

**Put back:** every card was cancelled, nothing was inserted. Restore of v8 in 06: v10 is current, md5 `ed1457360287e1a3895cc5fa2a50980c`, Draft, no draft kept. No figure in a current text or a draft of the test user. Claude chat saw the same in the database.

**What stays behind:** 2 versions of the section, v9 (the 3 passages, no figure) and v10 (the old text), and 3 rows in `ai_usage`, 496 to 498. 07 of the test book says that its check is out of date, because the text changed and came back. It was not run again. The 08 exports still count as current.

**The script:** 31 of 32 checks passed. The one that did not was my script's own: it selected too much text for V2. It stopped before anything was sent, so it cost no call.

**Pictures**, in `docs/reviews/v4-create-image/part10c/`, each opened, no e-mail address and no account name: `01-v1-worry-tiredness.png`, `02-v2-walk-bath.png`, `03-v3-sleep-movement-meals.png`.

### The full Safari list

Safari 27.3, 225 cases: **218 pass, 0 fail, 7 not run.** It was not one single run:

1. **First run, 09:40:44 to 09:44:22 UTC.** The guard stopped it because someone touched the Mac. Up to then 86 cases had passed, 0 failed, and 6 were not run. Groups 1 to 8 were complete and count. Group 9 was cut and does not count.
2. **Groups 9 to 25, one by one, 10:33:39 to 10:42:23 UTC,** on the same commit. Each came to its end with the right number of cases. No case had to be repeated.

| Group | Pass | Fail | Not run |
|---|---|---|---|
| 1 Insert | 18 | 0 | 0 |
| 2 Undo and Redo | 7 | 0 | 0 |
| 3 Keys | 13 | 0 | 0 |
| 4 Clipboard | 9 | 0 | 0 |
| 5 Mouse | 11 | 0 | 0 |
| 6 Around it | 14 | 0 | 0 |
| 7 Input method | 0 | 0 | 6 |
| 8 Autosave | 1 | 0 | 0 |
| 9 Insert from the card | 17 | 0 | 0 |
| 10 Insert is refused | 8 | 0 | 0 |
| 11 The three holes | 7 | 0 | 0 |
| 12 Old bugs | 10 | 0 | 0 |
| 13 The steps start new | 3 | 0 | 0 |
| 14 Numbers | 3 | 0 | 0 |
| 15 Hostile text | 1 | 0 | 0 |
| 16 Over a Verify mark | 23 | 0 | 1 |
| 17 Toolbar and a mark | 15 | 0 | 0 |
| 18 Edit from the card | 11 | 0 | 0 |
| 19 Save is refused | 13 | 0 | 0 |
| 20 Edit, small rules | 12 | 0 | 0 |
| 21 Up and Down | 8 | 0 | 0 |
| 22 A refusal is heard | 4 | 0 | 0 |
| 23 Improve is off | 3 | 0 | 0 |
| 24 Open in 06 | 5 | 0 | 0 |
| 25 Kindle and EPUB | 2 | 0 | 0 |
| **All 225** | **218** | **0** | **7** |

**Not run**, because the driver has no input method: Japanese right before a figure, Arabic right before a figure, Japanese right after a figure, Arabic right after a figure, Japanese while a figure is selected, Japanese over a selection that holds a figure (group 7), and an input method over a Verify mark (group 16).

**STOP 10c.** Waiting for review.

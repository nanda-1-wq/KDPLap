# v4 Create image: early live test of figure_suggest (Dec 23, 2026)

`generate` platform 50, from commit 2bbd4a3. Test account, book 4e2dde85 only. No app code was changed.
Pictures: `docs/reviews/v4-figure-early-test/sheet.png` (each saved passage beside our print 6 x 9 and narrow Kindle drawing).

## Result in short
- **5 of 5 calls answered** (HTTP 200), in 2.3 to 5.0 seconds. Total cost **$0.0266**, about half a cent each.
- **No invented fact or name.** Every label is under 40 characters (longest 36). The wrong type was refused as it should be.
- **4 problems to fix:** wrong icons, stray `]}` in an alt text, a false "no source" on "4 / 6", and key numbers that lose "about" and "or more".
- Five calls are a small sample. They show problems, not how often they happen.

## Free refusals: no usage row, no cost
| | Request | Answer |
|---|---|---|
| a | figure_suggest, passage with `{{figure:a.eyJ2IjoxfQ}}` | 422 `selection_has_figure` |
| b | figure_suggest, one sentence | 422 `selection_too_short`, sentences 1 |
| c | section_improve, right base version, passage with the same code | 422 `selection_has_figure` |

**One mistake of the test script:** the first request c got 400 `bad_request`, because the script sent `instruction: null`. That key is allowed only with a custom edit. The script stopped there. Request c was sent once more with the right keys. So 4 free requests were sent, not 3. None of their texts is in a section, so none could have become a paid call.

## Paid calls: one try each
| # | Asked | Answer | Seconds | Tokens in / out | Cost |
|---|---|---|---|---|---|
| 1 | steps, 27f81798 | steps, 5 entries | 3.5 | 1,789 / 139 | $0.0050 |
| 2 | diagram auto, c6149b5c | cycle, 5 entries | 3.6 | 2,158 / 175 | $0.0061 |
| 3 | bars, 003e6400 | fits false: icons, steps | 2.3 | 1,751 / 49 | $0.0040 |
| 4 | numbers, e72ceeae | numbers, 4 entries | 5.0 | 1,844 / 225 | $0.0059 |
| 5 | icons, 5114620c | icons, 3 entries | 3.3 | 2,111 / 141 | $0.0056 |

Input is about 700 tokens more than the STOP 4 estimate, which counted the prompt text only and not the schema. A normal call on 1,500 words is then about 1 cent, as the design says.

### 1. Steps: good
```json
{"stage":"figure_suggest","fits":true,"figure":{"v":1,"kind":"drawing","type":"steps","items":["Pause and breathe normally","Scan from the top down","Name what you find","Rate the whole picture","Write it down"],"caption":"A two-minute check-in to read your body in five steps","alt":"Steps showing a body check-in in order: pause and breathe normally, scan from the top down, name what you find, rate the whole picture, write it down."},"numbers":[]}
```
- **Labels:** all true, the author's own words, in order. Over 40 characters: 0.
- **Numbers:** none reported, and that is right. "Two minutes" stands in a sentence with no mark, and "five steps" is the figure's own count.
- **Caption:** useful, but close to the section title. **Alt text:** right.
- **Not tested here:** the AI used no number from a marked sentence. Offline, a label "Rate it from 0 to 10" on this passage reports the 0 and misses the 10, because "about 10 seconds" stands in a sentence with no mark and units are not compared.

### 2. Diagram, auto: good
```json
{"stage":"figure_suggest","fits":true,"figure":{"v":1,"kind":"drawing","type":"cycle","items":["Body feels tense","Mind asks what is wrong","Mind finds worries","Danger signal reaches body","Body tightens more"],"caption":"How tension and worry feed each other","alt":"Cycle of five stages: the body feels tense, the mind asks what is wrong, the mind finds worries, each worry sends a danger signal to the body, and the body tightens more. This leads back to the start."},"numbers":[]}
```
- **Type:** Cycle is the right choice. The author's next sentence, which the AI did not see, says "This is a loop".
- **Labels:** all true. Over 40 characters: 0. Small weakness: the last stage ("Body tightens more") is nearly the first one ("Body feels tense").
- **Numbers:** none reported, right. The alt text counts the stages although the prompt says not to. The count is right, so our rule lets it pass.
- **Caption:** the best of the five. **Alt text:** right, and it says that the loop closes.

### 3. Bars: right answer
```json
{"stage":"figure_suggest","fits":false,"others":["icons","steps"]}
```
- The passage has no amounts, and the AI invented none. Counted, as decided.
- "icons" is a good hint. "steps" is weak: these things happen together, not in an order.

### 4. Key numbers: usable, needs the author's hand
```json
{"stage":"figure_suggest","fits":true,"figure":{"v":1,"kind":"drawing","type":"numbers","items":[{"value":"3 min","label":"Total wind-down routine"},{"value":"1 min","label":"Time for each of the three parts"},{"value":"3 times","label":"Shoulder lifts in minute one"},{"value":"4 / 6","label":"Count in and count out in minute two"}],"caption":"The wind-down routine in numbers: three parts of about one minute each.","alt":"Key numbers: 3 min total wind-down routine, 1 min for each of the three parts, 3 times shoulder lifts in minute one, and 4 / 6 as the in and out counts in minute two."},"numbers":[{"text":"4 / 6","place":["items",3,"value"]},{"text":"4 / 6","place":["alt"]}]}
```
- **Labels:** true. Over 40 characters: 0.
- **Two values are more exact than the passage:** "about one minute" became "1 min", and "six or more" became "6".
- **False alarm (1 number, 2 places):** "4 / 6" is reported, but four and six are both in the passage. Our rule reads it as the fraction 4/6.
- **Miss (1):** "3 min" is not in the passage. It says three parts of about one minute, so the AI added them up or took it from the section title. Both are against the prompt. Our rule lets it pass because "three parts" gives a 3 and units are not compared. The statement itself is true.
- **Caption:** correct but dull, and it ends with a period. **Alt text:** complete, hard to listen to.

### 5. Icon list: not good enough
```json
{"stage":"figure_suggest","fits":true,"figure":{"v":1,"kind":"drawing","type":"icons","items":[{"icon":"coin","label":"Slow exhale"},{"icon":"eye","label":"Jaw release"},{"icon":"bed","label":"Belly hold"}],"caption":"Maya's three calm practices","alt":"Icon list of Maya's three calm practices in order: slow exhale, jaw release and belly hold.]}"},"numbers":[]}
```
- **Icons:** a dollar coin for "Slow exhale" is wrong. An eye for "Jaw release" is wrong. A bed for "Belly hold" fits only because she does it in bed. No dot: all 3 names are in our list. The list also has "lungs", "mug" and "mail", which would fit.
- **Alt text:** it ends with `]}`, two stray characters of the reply's own code. Our checks let them pass. In a book a screen reader would read them out.
- **Labels:** true, over 40 characters: 0. But the point of the passage is lost: when she does each one (coffee, inbox, bed).
- **Numbers:** none reported, right. **Caption:** fine.

## The drawings
All 4 figures fit in both layouts at the largest label size (9 pt in print, 16 units in the narrow one). Nothing is cut and no word is broken. Style: Modern.

## After the test
- `ai_usage`: 5 new rows, all `figure_suggest`, ok, counted, of the test user and this book. None from the refusals.
- The 5 sections with their versions (26), drafts (none), runs and suggestions, and the book row: the same SHA-256 before and after.

## What I would change (nothing is changed yet)
| | Problem | Change | Why |
|---|---|---|---|
| 1 | Wrong icons | In the schema, put `label` before `icon`. In the prompt: the icon must show what the label means, and "" is better than a poor match | The AI writes the fields in order, so today it picks the icon before it has written the label. This is my likely cause, not proven |
| 2 | `]}` at the end of an alt text | Our code takes off closing brackets at the end of a text when nothing opened them | It is code of the reply, never words of the figure. A refusal would cost the author a good figure |
| 3 | False alarm on "4 / 6" | A slash with spaces means two numbers. "4/6" without spaces stays a fraction. In both number files. In the prompt: one number for each value | A false alarm teaches the author to ignore the mark |
| 4 | "about" and "or more" are lost, and a total was made | In the prompt: keep "about" and "or more" with the number. Give no total the passage does not give | "Do not round" and "do not add up" are there, but were not enough |
| 5 | Icon labels lose the point | In the prompt: when the passage gives each thing a time or a reason, keep it in the label | "Exhale while the coffee brews" is 29 characters |

**Leave as it is for now:** units are not compared. Change 4 goes at the cause of the "3 min" miss, and Part 10 can measure it again.

**Not covered by this test:** the other 7 types, a number from a marked sentence, a number only in Research, a refused reply shape, and a long passage.

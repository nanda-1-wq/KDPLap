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

---

# Second test (platform 51)

Dec 23, 2026. `generate` platform 51, from commit 3031d99 (the 6 fixes of Part 4b). Same account, same book, no app code changed.
Pictures: `docs/reviews/v4-figure-early-test/sheet-2.png`.

## Result in short
- **6 of 6 calls answered** (HTTP 200), in 2.5 to 4.4 seconds. Total cost **$0.0341**.
- **Better than the first test.** Icons, icon labels, stray code, the "4 / 6" alarm and the period in the caption are all right now. Each was seen in one or a few replies, so this is a good sign and no proof.
- **Marked sentences work.** All 3 numbers of call 6 are reported, and none is missed.
- **Still wrong:** the total "3 min" is back, and nothing reports it.
- **New:** a loose box in the Tree, a false alarm on "three calming techniques", and labels over 40 characters (5 of 40 texts).
- Nothing here stops Part 5.

## Paid calls: one try each
| # | Asked | Answer | Seconds | Tokens in / out | Cost | Labels over 40 |
|---|---|---|---|---|---|---|
| 1 | icons, 5114620c | icons, 3 entries | 4.1 | 2,161 / 206 | $0.0064 | 2 of 3 (48, 41) |
| 2 | numbers, e72ceeae | numbers, 4 entries | 3.7 | 1,897 / 203 | $0.0058 | 0 |
| 3 | comparison, e240b582 | comparison, 3 rows | 3.4 | 1,708 / 227 | $0.0057 | 3 of 8 (69, 67, 71) |
| 4 | timeline, e72ceeae | timeline, 3 points | 3.8 | 1,845 / 178 | $0.0055 | 0 |
| 5 | tree, 99836a37 | tree, 4 boxes with 7 children | 4.4 | 1,772 / 256 | $0.0061 | 0 |
| 6 | steps, 02ffa47f | steps, 4 entries | 2.5 | 1,573 / 153 | $0.0047 | 0 |

No caption ends with a period. No text holds stray code. No label is over 80.

### 1. Icon list: good
```json
{"stage":"figure_suggest","fits":true,"figure":{"v":1,"kind":"drawing","type":"icons","items":[{"icon":"mug","label":"Slow exhale: while the coffee brews each morning"},{"icon":"mail","label":"Jaw release: whenever she opens her inbox"},{"icon":"bed","label":"Belly hold: in bed, just before sleep"}],"caption":"Maya anchors each calm practice to a moment already in her day","alt":"Icon list of three practices and their anchors: slow exhale while the coffee brews each morning, jaw release whenever she opens her inbox, and belly hold in bed just before sleep."},"numbers":[]}
```
| | First test | Now | |
|---|---|---|---|
| Entry 1 | coin, "Slow exhale" | mug, "Slow exhale: while the coffee brews each morning" | Better |
| Entry 2 | eye, "Jaw release" | mail, "Jaw release: whenever she opens her inbox" | Better |
| Entry 3 | bed, "Belly hold" | bed, "Belly hold: in bed, just before sleep" | Better |
| Caption | "Maya's three calm practices" | "Maya anchors each calm practice to a moment already in her day" | Better: it says the point |
| Alt text | ended with `]}` | clean, with the when of each entry | Better |
| Label length | 0 over 40 | 2 over 40 | Worse |

- **Icons:** each one shows the when (coffee, inbox, bed), and the label holds that when. Right.
- **Labels:** all true. 48 and 41 characters are over the 40 where 07 warns. They fit on one line in print and take two on Kindle.
- **Numbers:** none reported, right.

### 2. Key numbers: about the same, still needs the author's hand
```json
{"stage":"figure_suggest","fits":true,"figure":{"v":1,"kind":"drawing","type":"numbers","items":[{"value":"3 min","label":"Whole wind-down routine"},{"value":"3","label":"Parts, each about one minute"},{"value":"3 times","label":"Shoulder lifts and drops"},{"value":"4","label":"Count for the in-breath"}],"caption":"The three-minute wind-down routine in key numbers","alt":"Key numbers: a 3 minute routine, 3 parts of about one minute each, 3 shoulder lifts and drops, and a count of 4 for the in-breath."},"numbers":[]}
```
| | First test | Now | |
|---|---|---|---|
| Entry 1 | "3 min", Total wind-down routine | "3 min", Whole wind-down routine | Same: a total the passage does not give |
| Entry 2 | "1 min", Time for each of the three parts | "3", Parts, each about one minute | Better: "about" is kept |
| Entry 3 | "3 times", Shoulder lifts in minute one | "3 times", Shoulder lifts and drops | Same |
| Entry 4 | "4 / 6", Count in and count out | "4", Count for the in-breath | Mixed: one number, but the out-breath is gone |
| Caption | three parts of about one minute each, with a period | "The three-minute wind-down routine in key numbers", no period | Mixed: form better, but the total is in it |
| No source | false alarm on "4 / 6" | none | Better |

- **"about"** is kept. **"or more"** cannot be judged: the AI left out "six or more", and that is the main number of "the long exhale".
- **Miss (1 number, 3 places):** the total of three minutes, in the value, the caption and the alt text. It is in the section title, so the AI took it from there or added it up. Both are against the prompt. Our rule lets it pass because "three parts" gives a 3 and units are not compared. The passage says "about one minute" each, so it is a little too exact.
- **False alarms:** 0. **Alt text:** complete.

### 3. Comparison: good words, long cells
```json
{"stage":"figure_suggest","fits":true,"figure":{"v":1,"kind":"drawing","type":"comparison","items":[["Technique","How it works"],["Long exhale","Gives your body a steady, slow rhythm to follow instead of a fast one"],["Feet on the floor","Moves attention from the swirl in your head to the ground under you"],["Looking around the room","Slow, wide eye movements tell your body that no threat is hiding nearby"]],"caption":"Three ways to calm your body and why each one works","alt":"Comparison of three calming techniques and how each works: the long exhale gives a steady, slow rhythm; feet on the floor moves attention to the ground; looking around the room signals that no threat is nearby."},"numbers":[{"text":"three","place":["alt"]}]}
```
- **Labels:** all true, close to the author's sentences. Nothing invented. The table does not say that the out-breath is the longer one.
- **Length:** all 3 body cells are over 40 (69, 67, 71). They look fine in the table, but 07 would warn about each.
- **False alarm (1):** "three" in "three calming techniques". It is the figure's own count of rows. Our rule knows "three ways" (the caption passes), but "techniques" is not in its list of nouns. The prompt also says not to count the entries.
- **Caption:** useful, near the section title. **Alt text:** right.

### 4. Timeline: good
```json
{"stage":"figure_suggest","fits":true,"figure":{"v":1,"kind":"drawing","type":"timeline","items":[{"when":"Minute one","label":"Soften jaw, drop shoulders"},{"when":"Minute two","label":"Long exhale"},{"when":"Minute three","label":"Warm belly hold"}],"caption":"A three-minute wind-down routine before sleep","alt":"Timeline of a three-minute wind-down routine: minute one soften the jaw and drop the shoulders, minute two the long exhale, minute three the warm belly hold."},"numbers":[]}
```
- **Type:** the AI took the three minutes as times. That is right, and it made up no date.
- **Labels:** all true, the author's own headings. **Numbers:** none reported. Right: minute one to minute three carries "three-minute".
- **Small slip:** "wind-down" and "before sleep" in the caption are not in the passage. They come from the two titles. True for the book, but the prompt says to take no fact from the titles.
- **Alt text:** right.

### 5. Tree: right groups, one loose box
```json
{"stage":"figure_suggest","fits":true,"figure":{"v":1,"kind":"drawing","type":"tree","items":[{"label":"Pick three practices","children":[]},{"label":"One to sense","children":["Quick body scan","Check of jaw, shoulders and breath"]},{"label":"One to settle","children":["Long exhale","Feet pressing into the floor"]},{"label":"One to release","children":["Jaw softening","Shoulder drop","Belly breath"]}],"caption":"Pick three practices, one from each kind","alt":"Tree with the root Pick three practices and three groups. One to sense: quick body scan, check of jaw, shoulders and breath. One to settle: long exhale, feet pressing into the floor. One to release: jaw softening, shoulder drop, belly breath."},"numbers":[]}
```
- **Labels:** all true, and each practice is in its right group. Nothing invented.
- **Problem:** the AI wanted one box above the three groups. Our tree has two levels and no root, so "Pick three practices" stands first as a loose box with no line to anything. It says the same as the caption.
- **Alt text:** complete, but it names a "root" the drawing does not show.
- **Numbers:** none reported, right. **Caption:** useful.
- The author can delete the loose box, then correct the alt text.

### 6. Steps from marked sentences: good
```json
{"stage":"figure_suggest","fits":true,"figure":{"v":1,"kind":"drawing","type":"steps","items":["Feet on floor, hand on belly","Breathe in through nose for 4","Breathe out through mouth for 6","Repeat for six rounds"],"caption":"A slow breathing practice to calm your body","alt":"Steps in order: feet on the floor with a hand on the belly; breathe in through the nose for four; breathe out through the mouth for six; repeat for six rounds."},"numbers":[{"text":"4","place":["items",1]},{"text":"6","place":["items",2]},{"text":"six","place":["items",3]},{"text":"four","place":["alt"]},{"text":"six","place":["alt"]}]}
```
- **Numbers:** all right. "4", "6" and "six" in the labels, "four" and "six" in the alt text. Misses: 0. False alarms: 0. The two sixes of the alt text (the count and the rounds) share one report, by design.
- **Labels:** all true, in order. Small weakness: "for 4" lost "a count of", so a reader may think of seconds. "4" and "six" are also written in two ways.
- **Caption:** useful. **Alt text:** right.

## The drawings
The 5 types with a Kindle picture fit in both layouts, and Comparison fits in print. All use the largest label size. Nothing is cut and no word is broken. Style: Modern. Comparison has no Kindle picture by design (a real table in the EPUB), so its Kindle side on the sheet is a plain stand-in, not our painter.

## After the test
- `ai_usage`: 6 new rows, 484 to 489, all `figure_suggest`, ok, counted, of the test user and this book.
- The 5 sections used with their versions (11), drafts (none), runs and suggestions, and the book row: the same SHA-256 before and after.
- The browser's number rule gives the same marks as the server on all 6 replies.

## What I would change (nothing is changed yet)
| | Problem | Change | Can it wait for Part 10? |
|---|---|---|---|
| 1 | False alarm on "three calming techniques" | Add nouns such as techniques, practices, methods, exercises, habits, tips to the count rule, in both number files. It stays safe: the number must still equal the figure's own count | Yes. Best in Part 5, because the browser file is used there first |
| 2 | Loose first box in a Tree | In the prompt: every top box is a group with its parts, there is no root, and the idea that joins the groups goes in the caption | Yes |
| 3 | The total "3 min" | Asking in the prompt failed twice. Either accept it (the author reads the figure first), or compare units for times only: "3 min" needs a source with a 3 and a time. The second needs its own measuring, because it can bring false alarms | Yes. The owner decides |
| 4 | Cells and icon labels over 40 | For Comparison: warn in 07 only above a higher length, because a table holds a full phrase well. For icons: in the prompt, shorten the words around the time | Yes. The 07 part belongs to Part 7 |
| 5 | "for 4" with no unit, and "six or more" left out | In the prompt: keep what a number counts, and do not leave out a main number to make room for a total | Yes |
| 6 | "before sleep" from the title | Nothing. It is true and harmless | - |

**Still not covered:** matrix, pyramid, venn, bars with real amounts, a number only in Research, a refused reply shape, and a long passage.

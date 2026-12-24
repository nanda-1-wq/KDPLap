# v4 Create image, Part 6a: can a figure live in the 06 editor, with Undo?

Trial, Dec 24, 2026. Branch `claude/v4-create-image`, HEAD 9129558. No app code, test or css was changed.

**Answer: yes, with a third way (way C).** In every case that ran, in Chromium 154 and in Safari 27.3, way C kept the saved text right, and one Undo took back one figure step.
What could not be tested: an input method (Arabic, Japanese) in Safari.

## 1. For the owner

This is how it works with way C.

| | Chrome | Safari |
|---|---|---|
| Insert | Works, at every place of table 4b | Works, the same |
| Edit | Works | Works |
| Remove | Works. Backspace first selects the figure, a second one removes it | Works, the same |
| Undo | One press for each figure step. Also from the Edit menu | The same. The menu was tested by script |
| Redo | Works, all the way | Works, all the way |
| Copy and paste | Works. Another app gets the caption as plain text | Works, the same |
| Mouse | Works. A drag of the figure does nothing | Works, the same |
| Arabic, Japanese | Works beside a figure | **Not tested.** The test driver cannot do it |

## 2. How it was tested

- The app's real 06 page with the write mock. The trial code was added on the way out of a small local server. Every Supabase call was answered in the page; no call to Supabase left it.
- Playwright's Chromium 154.0.8037.0 (it stands for Chrome) and the real Safari 27.3 with safaridriver.
- 79 cases. After every action: the text of `fromDom` is exactly the expected text, each figure line is whole and alone, no figure is lost or doubled, no empty paragraph too many, the drawing is there, `fromDomMap` agrees with `fromDom`, and the draft that is sent is that text (Improve saves a version, not a draft).
- A random test: real keys in a random order, then Undo all the way back and Redo all the way.

**"By script", not by a real key or mouse:**
- Safari, Undo and Redo: a real Cmd+Z is pressed and our code sees it. But the driver's key never reaches Safari's own Undo, so that part is `execCommand('undo')`. So Safari's Edit menu was not clicked either.
- Chromium, the Edit menu: the browser's own editing command, sent without a key.
- Both: the drop of text, the hostile token, the answer of Improve. Chromium: the input method (the browser's own composition commands).
- Copy, cut and paste are real key presses in both browsers.

**The ways**
- **A:** each figure step is one `execCommand`. The browser keeps the history.
- **B:** we change the blocks ourselves and keep our own list. Cmd+Z reaches our key handler first. It compares the text with the text around our last step and decides whose step is next. In Chromium `beforeinput` with `historyUndo` and `historyRedo` reaches us from the Edit menu too. In Safari it must never be stopped: Safari has already taken the step off its list, and the text breaks. So in Safari the menu does not reach way B.
- **C, the third way:** the same block change as B. But for each figure step we also type a number into a small hidden box beside the editor. That typing is a real step in the browser's own history, so **the browser keeps the order**. When an Undo or Redo changes the number, we take our step back or do it again. It does not matter if the Undo came from a key or the menu.
- **The browser's history after we change the DOM ourselves:** it stays good, in both browsers, if whole blocks go out and in and the untouched blocks stay the same nodes.

## 3. All cases

"No Undo" = the Undo press does nothing. "Text wrong" = the saved text is not what it must be.

| Case | Chromium A | Chromium B | Safari A | Safari B | Chromium C | Safari C |
|---|---|---|---|---|---|---|
| **1. Insert** | | | | | | |
| Paragraph, cursor | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Paragraph, from selected text | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Cursor in the middle of a word | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Last paragraph | PASS | PASS | PASS | PASS | PASS | PASS |
| Bulleted list, first item | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Bulleted list, middle item | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Bulleted list, last item | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Numbered list, first item | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Numbered list, middle item | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Numbered list, last item, at the end of the section | PARTLY, figure inside the list | PASS | PARTLY, figure inside a block | PASS | PASS | PASS |
| Under a heading | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Above a heading, text and heading selected | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Only headings selected | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Right before a figure | PASS | PASS | FAIL, three figures go in | PASS | PASS | PASS |
| A figure is selected | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Empty line | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Empty section | PASS | PASS | PASS | PASS | PASS | PASS |
| No cursor (end of the section) | PASS | PASS | PASS | PASS | PASS | PASS |
| **2. Undo and Redo** | | | | | | |
| Edit | PASS | PASS | FAIL, the old figure stays | PASS | PASS | PASS |
| Remove | PASS | PASS | PARTLY, figure stays | PASS | PASS | PASS |
| Remove, the figure is all there is | PASS | PASS | PARTLY, figure stays | PASS | PASS | PASS |
| Mix of six steps, all back, all again | PASS | PASS | PARTLY, text wrong | PASS | PASS | PASS |
| Type in the new line, then all back | PASS | PASS | PARTLY, no Undo | PASS | PASS | PASS |
| Undo from the menu (Safari: by script) | PASS | PARTLY, no Redo of the figure | PARTLY, no Undo | PARTLY, not reached | PASS | PASS |
| The same, nothing typed before | PASS | FAIL, not reached | FAIL, no Undo | FAIL, not reached | PASS | PASS |
| **3. Keys** | | | | | | |
| Backspace right after a figure, twice | PASS | PASS | PARTLY, joins the paragraphs | PASS | PASS | PASS |
| Delete right before a figure, twice | PASS | PASS | PARTLY, eats a letter, figure stays | PASS | PASS | PASS |
| Backspace in the first list item under a figure | PASS | PASS | PASS | PASS | PASS | PASS |
| Delete at the end of a list above a figure | PASS | PASS | PASS | PASS | PASS | PASS |
| Backspace in the empty line under a figure | PASS | PASS | PASS | PASS | PASS | PASS |
| Enter before and after a figure | PASS | PASS | PASS | PASS | PASS | PASS |
| Enter on a selected figure | PASS | PASS | PASS | PASS | PASS | PASS |
| Type over a selection with a figure | PASS | PASS | PASS | PASS | PASS | PASS |
| Delete from a list, over a figure, into a heading | PASS | PASS | PASS | PASS | PASS | PASS |
| Enter over a selection with a figure | PASS | PASS | PASS | PASS | PASS | PASS |
| Select all and type | PASS | PASS | PASS | PASS | PASS | PASS |
| Select all and Delete | PASS | PASS | PASS | PASS | PASS | PASS |
| The same, a figure first and last | PASS | PASS | PARTLY, both figures stay | PASS | PASS | PASS |
| **4. Clipboard** | | | | | | |
| Cut and paste a figure alone | PASS | PASS | PARTLY, joins paragraphs, wrong place | PASS | PASS | PASS |
| Copy a figure, paste it twice | PASS | PASS | PARTLY, second paste is ignored | PARTLY, second paste is ignored | PASS | PASS |
| Cut and paste text with a figure inside | PASS | PASS | PARTLY, Undo wrong | PASS | PASS | PASS |
| Text, list and figure into a list | PARTLY, list items lost | PASS | FAIL, list items lost | PASS | PASS | PASS |
| Into another section | PASS | PASS | PARTLY, joins paragraphs, no Undo | PASS | PASS | PASS |
| Into another app, as plain text (gets the caption) | PASS | PASS | PASS | PASS | PASS | PASS |
| From another app | PASS | PASS | PASS | PASS | PASS | PASS |
| Hostile token in our own type (by script) | PASS, refused | PASS, refused | PASS, refused | PASS, refused | PASS, refused | PASS, refused |
| A sixth figure in a section | PASS, refused | PASS, refused | PASS, refused | PASS, refused | PASS, refused | PASS, refused |
| **5. Mouse** | | | | | | |
| Click selects, Backspace removes | PASS | PASS | PARTLY, joins the paragraphs | PASS | PASS | PASS |
| The Remove button | PASS | PASS | PARTLY, figure stays | PASS | PASS | PASS |
| Drag a selection across, from above | PASS | PASS | PASS | PASS | PASS | PASS |
| Drag a selection across, from below | PASS | PASS | PASS | PASS | PASS | PASS |
| Double click a word beside it | PASS | PASS | PASS | PASS | PASS | PASS |
| Triple click the paragraph above | PASS | PASS | PASS | PASS | PASS | PASS |
| Triple click the paragraph below | PASS | PASS | PASS | PASS | PASS | PASS |
| Shift and arrows across it | PASS | PASS | PASS | PASS | PASS | PASS |
| Arrows past it | PASS | PASS | PASS | PASS | PASS | PASS |
| Drag the figure (nothing happens) | PASS | PASS | PASS | PASS | PASS | PASS |
| Drop text on it and beside it (by script) | PASS | PASS | PASS | PASS | PASS | PASS |
| **6. Around it** | | | | | | |
| Bold | PASS | PASS | PASS | PASS | PASS | PASS |
| Heading | PASS | PASS | PASS | PASS | PASS | PASS |
| List | PASS | PASS | PARTLY, the figure's line moves | PASS | PASS | PASS |
| Clear | PASS | PASS | PASS | PASS | PASS | PASS |
| Improve, the paragraph above | PASS | PASS | PASS | PASS | PASS | PASS |
| Improve, the paragraph below | PASS | PASS | PASS | PASS | PASS | PASS |
| Improve gives two paragraphs (today's code) | PASS, text only | PASS, text only | PASS, text only | PASS, text only | PASS, text only | PASS, text only |
| The same, as our own step | PARTLY, text wrong | PASS | PARTLY, text wrong | PASS | PASS | PASS |
| A Verify pill beside a figure | PASS | PASS | PARTLY, text wrong | PASS | PASS | PASS |
| Two figures one after the other | PASS | PASS | PARTLY, wrong place, both removed | PASS | PASS | PASS |
| A figure first: type above | PASS | PASS | PASS | PASS | PASS | PASS |
| A figure last: type below | PASS | PASS | PASS | PASS | PASS | PASS |
| Only a figure: click below, type | PASS | PASS | PASS | PASS | PASS | PASS |
| List off, then Enter in that line, above a figure | FAIL, figure inside a block | PARTLY, see below | PARTLY, figure inside a block | PASS | PARTLY, see below | PASS |
| **7. Input method** | | | | | | |
| Japanese right before a figure | PASS | PASS | not run | not run | PASS | not run |
| Arabic right before a figure | PASS | PASS | not run | not run | PASS | not run |
| Japanese right after a figure | PASS | PASS | not run | not run | PASS | not run |
| Arabic right after a figure | PASS | PASS | not run | not run | PASS | not run |
| Japanese while a figure is selected | FAIL, the figure is lost | PASS | not run | not run | PASS | not run |
| Japanese over a selection with a figure | PASS | PASS | not run | not run | PASS | not run |
| **8. Autosave** | | | | | | |
| The draft after each action | PASS | PASS | PARTLY, sent text = wrong text | PASS | PASS | PASS |
| **PASS of 79** | **74** | **76** | **35** (6 not run) | **70** (6 not run) | **78** | **73** (6 not run) |

- **The one PARTLY of way C:** the text and the figure are right, and so are Undo and Redo of the Enter. But today's List button (off) leaves the words without a paragraph in Chromium, as it does today without a figure (section 8, bug 4).
- "Improve gives two paragraphs (today's code)": the text is right, but the older figure steps can no longer be undone. "As our own step" is what 6b must build.

### 9. A long section (about 99,000 characters, 5 figures), in ms: middle value / slowest

| | Chromium A | Chromium B | Chromium C | Safari A | Safari B | Safari C |
|---|---|---|---|---|---|---|
| Insert | 31 / 37 | 38 / 42 | 35 / 38 | 25 / 54 | 52 / 58 | 50 / 54 |
| Undo | 23 / 25 | 24 / 26 | 24 / 24 | 16 / 29 | 48 / 56 | 43 / 59 |
| Redo | 28 / 31 | 33 / 35 | 32 / 33 | 11 / 29 | 43 / 52 | 49 / 52 |
| One key press | 8 / 39 | 9 / 40 | 10 / 40 | 9 / 21 | 8 / 40 | 9 / 50 |

One key press today, without figures: Chromium 9 / 27, Safari 8 / 43. So a figure does not make typing slower in a way the author can feel.
These times were measured before the last small rule changes in section 5. Those changes only run on Enter, Backspace and Delete, and when a block is copied.

### The random test, on the final code

| | Actions | Wrong text | Undo not all the way back | Redo not all the way |
|---|---|---|---|---|
| Chromium C | 3,000 | 0 | 0 of 150 rounds | 0 of 150 |
| Chromium B | 500 | 0 | 1 of 25 | 1 of 25 |
| Chromium A | 487 | 1 | 0 | 0 |
| Safari C | 140 | 0 | 0 of 10 | 0 of 10 |

## 4. What each browser does by itself

37 of the cases also ran with none of our rules: Chromium passes 19, Safari 14 (6 not run). What we must add:

- **Backspace and Delete beside a figure.** Neither browser selects it first. A Delete before it removes it at once, or eats a letter as well. Ours: the first press selects, the second removes.
- **A click** does not select the figure.
- **A figure first or last:** the author cannot type above or below it. Ours: a click or an arrow key gives a line.
- **Heading and List** over a selection with a figure put the figure in a block or move its line. Ours: block by block.
- **Triple click** above a figure runs over it. The next letter deletes it.
- **Select all** in Safari leaves out a first or last figure. Ours works for Cmd+A, not for the Edit menu's Select All.
- **A drop** on a figure puts the words somewhere else. Ours: refused.
- **An input method over a selected figure** in Chromium: the figure is lost.
- **Mouse drag from below:** the trial code has a small rule for Chromium, because an early probe saw the selection stop at the figure. In the final runs the case passes in both browsers without it. 6b should try to leave it out.
- **Paste in Safari:** if the text changes inside the paste event, Safari ignores the next Cmd+V. We change it right after the event. Way C then pastes twice, in 5 of 5 tries; way B still does not, in 5 of 5.

## 5. What the random test found that the cases did not

Both are fixed in the trial code. 6b must keep them, with a test for each.

1. **Enter in text without a paragraph** (List off leaves it): Chromium put all that follows, a figure too, in one paragraph. Now our own step.
2. **Backspace after a space that is not shown,** in front of a Verify pill under a figure: Chromium took the block apart, and its own Undo did not bring it back. So our older steps could not be undone. Now such a space counts as the start of the line.

## 6. The way I advise: C

- **The saved text comes first.** C had no wrong text in any case that ran, in both browsers. A did, in both: in Safari it put three figures in for one, and it did not take out the old figure on Edit. A is out.
- **Undo comes second.** C is the only way where the Edit menu works in both browsers. B loses it in Safari, and in part in Chromium. B also has to guess whose step is next, and it guessed wrong in the random test.
- **Simple code comes third.** C is B plus the hidden box, minus the guessing. The rules (section 4) are the same for all three ways and are most of the code.

**The limit of this advice:** "100% in both browsers" is proven for all that ran. The input method in Safari did not run. Before Part 6 is called done, a person must type Arabic and Japanese beside a figure in Safari. It is a check of about 5 minutes by hand.

## 7. What 6b must build

| File | What |
|---|---|
| `js/figures/editor-figure.js` (new) | The figure element with its shadow root, the drawing, the number and caption, the selected look with Edit and Remove. From the trial's `figure.js` |
| `js/figures/editor-steps.js` (new) | Way C: the block change, the list of steps, the hidden box, Insert, Edit, Remove, replace, paste, format. From the trial's `ways.js`, without ways A, B and N |
| `js/figures/editor-rules.js` (new) | Keys, mouse, clipboard and drop (section 4), and the check of a pasted token (whitelist, at most 5 in a section) |
| `js/markdown-lite.js` | `figureHtml`: no caption text in the element any more, only the token |
| `js/book-write.js` | `bindEditor`: start the rules, and clear the steps when another section opens. The paste handler: ours first, only when a figure is in it. `format`: ours when the selection holds a figure. `replacePassage`: an answer with more than one paragraph is our own step in place of `innerHTML =` |
| `js/write-improve.js` | Line 553 looks for `.md-figure`: check that it still holds |
| `css/app.css`, `css/figures.css` | Take out the gray box of Part 5a (`.md-figure`). The S7 look, with tokens |
| `app/book.html` | The new script tags |
| Tests | The 79 cases for Chromium and for the real Safari, and the random test with a fixed seed. `t-fig-block.js`, `t-fig-suggest.js` and `figures-text.test.js` know today's box and must follow |

**Risks**
1. **The input method in Safari** is not proven (section 6).
2. **The hidden box takes the focus for a moment** at each figure step. It is hidden from screen readers, and the scroll place stays. Not tested with VoiceOver.
3. **A native change that takes apart a block our step made** can still stop an old Undo. The text stays right; only Undo stops early. The one known case is fixed (section 5, point 2), and only the random test found it. So that test must stay in the suite.
4. **Anything that writes `ed.innerHTML`** while a section is open ends the figure steps. Today: Improve with more than one paragraph, and the epigraph limit.
5. **A new browser version** can change these habits. The Safari test must run before each release.
6. **Epigraph and other book parts** were not tested with a figure.

**S7, trial.png:** both browsers look like the design. Two differences for 6b to settle:
- The buttons are 44 px high (CLAUDE.md section 7). The design has 36 px.
- The drawing is narrower than in the design, because it is drawn at its book size.
- As in the design, the button row pushes the figure down when it is selected.

![S7 in both browsers](v4-create-image/part6a/trial.png)

## What an author will still notice

- Undo of typing goes letter by letter in Chrome, as today. In Safari one press takes back the whole run.
- A figure pasted into another app is only its caption.
- In Safari, Select All from the Edit menu can leave out a figure at the very start or end. Cmd+A is right.
- The text under a figure moves down when the figure is selected.
- A sixth figure in a section is not pasted.

## 8. Bugs in today's editor, without any figure (not fixed)

1. **Safari, text is lost:** Backspace at the start of a paragraph that begins with a "Verify" pill deletes the whole paragraph, not only the line break. Seen with no trial rule loaded and the cursor placed by a real arrow key. Undo brings it back. Under a list and under a heading it does the same.
2. **Chromium, the warning is lost:** the same Backspace under a list turns the pill into the plain words "Verify: no source". The mark is gone from the saved text.
3. **Undo is lost** after an Improve answer with more than one paragraph (`replacePassage` writes `innerHTML`).
4. **List pressed on a list:** the items become words without a paragraph, in both browsers. In Chromium three items become one paragraph with three lines. Clear on a whole list gives paragraphs that begin with "- ".
5. **Backspace at the start of the first list item** joins it to the paragraph above, with no space, in both browsers.
6. **At 1440 px** the toolbar loses a line as soon as text is selected, because the hint "Select text to improve it." goes away. The text jumps up 21 px under the mouse, and the selection ends in the wrong place (`write-improve.js:279`). Not at 1600 or 1920 px.
7. **Undo goes letter by letter in Chromium,** because the word count and the footer are written again at every key press.
8. **Safari:** when two paragraphs are joined by Backspace, a pill in the second one can be typed in.

Bugs 1 and 2 change what the author wrote. I advise fixing them before or with 6b.

## 9. Where the trial code is

`~/Desktop/nicheink-trial-6a/` (61 files, outside the repo, never in git). It is a copy of the first place, `/private/tmp/claude-501/s/779931411785/scratchpad/trial/`.

Claude chat ran way C again in Chromium: 78 of 79 PASS, and the random test with seeds 101 and 202: 1,600 actions, 0 wrong.

- `ways.js` (the ways and the rules), `figure.js` (the element), `cases.mjs` (79 cases), `run.mjs` (runs them), `fuzz.mjs` (random test), `time.mjs`, `shot.mjs`, `table.mjs`, and `out/` (all results).
- `node run.mjs chromium C`, `node run.mjs safari C`, `node fuzz.mjs chromium C 25 20 7`.
- A restart of the Mac can clear the first place. 6b uses the copy.

**Also good to know:** the Safari runs brought Safari to the front many times and put test sentences on the Mac's clipboard. Nothing that was on the clipboard before was read.

# tests/safari: figures in real Safari (the 06 editor, Open in 06, the Kindle preview, the EPUB)

**Before you start it: Safari comes to the front, and your clipboard is written over.** Leave the mouse and the keyboard
alone while it runs. A run is never part of a sweep and never starts by itself: `tests/browser/run.sh` does not know this
folder.

**The guard (`guard.mjs`):** a run begins when nobody has touched the mouse or the keyboard for 10 seconds, and it stops at
once when somebody does, so that nothing you type or paste for another app gets into the test page or into its output.

Why it is here: Undo, the clipboard and the cursor around a figure are not the same in Safari and in Chromium, and
`tests/browser` runs in Chromium only.

## Run

| Command | What it does | Time |
|---|---|---|
| `node tests/safari/run.mjs safari` | all 225 cases: the 79 of the Part 6a trial and the newer ones | about 11 minutes on a quiet Mac |
| `node tests/safari/run.mjs safari "9 Insert"` | only the cases with these words in the group or the name | |
| `node tests/safari/run.mjs safari "24 Open"`, `"25 Kindle"` | Open in 06 from 07 and from 08's Ready box; the Kindle preview and the EPUB of 08 | about 1 minute |
| `node tests/safari/random.mjs safari 10 14` | 10 rounds of 14 random actions with fixed seeds, then Undo and Redo all the way | about 4 minutes |
| `node tests/safari/speed.mjs safari` | a key press, Insert, Undo and Redo in 99,000 characters | about 1 minute |

`run.mjs safari all out.txt` and a last word on `random.mjs` also write the lines to a file. In place of `safari`, the word
`chromium` runs the same in Playwright's Chromium without a window: for runs longer than the 30 seconds of a file in
`tests/browser`. `APP_ROOT=/path/to/copy` serves another copy of the app, to see that a test fails without its fix.

## What it needs

- **Quit Safari (Cmd+Q) before a run, and do not open it yourself.** `safaridriver` must start Safari. A Safari that was
  opened the normal way refuses every test ("Safari was not launched for automation"), so the run checks this first and
  stops. The Safari of a test may stay open after a run: the next run uses it. Quit it before you use Safari yourself.
- The screen is on and unlocked. `caffeinate -d node tests/safari/run.mjs safari` keeps it on while the run goes on.
- Safari › Settings › Developer › "Allow remote automation" is on (once for each Mac; quit Safari after it).
- When Safari gives no test session ("Finding or launching … timed out"): try 3 times with 20 seconds between, then restart
  the Mac.
- Node, and for `chromium` the Playwright of `tests/README.md`.

## What it touches

- **No account, no network, no AI.** `server.mjs` serves the repo on 127.0.0.1 and puts a suite's own `mock.js` in
  front of the app: write, or qc and format for `pages.mjs`. A rule of the page (CSP) blocks every call to Supabase. The
  pinned files of 08 come from the cache of `tests/browser` (run one format test there first), still checked by their hash.
- **No file in Downloads.** The EPUB case stops the download and reads the file in the page.
- **The clipboard.** A test pastes only what it copied itself. It looks at the number of changes of the clipboard, never at
  its content: if someone else copied something meanwhile, the case stops and does not paste.
- **Safari.** `safaridriver` opens a window of its own with its own empty session, and closes it at the end.

## Files

| File | Contents |
|---|---|
| `server.mjs` | the page server and the mock inside the page |
| `guard.mjs` | nobody uses the Mac meanwhile: `drivers.mjs` puts it on every run that opens Safari |
| `drivers.mjs` | Safari (`safaridriver`) and Chromium behind the same few functions: keys, mouse, a script in the page |
| `env.mjs` | what the cases need of a home: open a section, Undo, the clipboard, what is saved |
| `run.mjs`, `random.mjs`, `speed.mjs` | the three runs |
| `pages.mjs` | the cases outside the editor (groups 24 and 25), with their books. `run.mjs` plays them last |
| `pictures.mjs` | pictures of a figure in the editor, and one sheet of them beside design 100c. `pictures.mjs safari <work folder>` also opens Safari |
| `../browser/write/fixture-fig-editor.js`, `fixture-fig-more.js`, `fixture-fig-edit.js` | the cases themselves, the same for both browsers. The last one is Edit from the real card (Part 6b2), with the figures of `fixture-figures.js` |

## What it cannot do

- **An input method** (Japanese, Arabic): the driver has none. Those cases say "not run". They are in the owner's hand test.
- **The scroll bar case of group 24** says "not run" in Chromium: Playwright hides the scroll bars there.
  `tests/browser/write/t-fig-hold-author.js` drags it in a second Chromium that shows them.
- **Cmd+Z by the driver** reaches the page but not Safari's own Undo. The test sends the real key, and when the page let it
  through, it gives the same command by script. The Edit menu itself is in the hand test.
- When Safari is not in front, the mouse and the Cmd keys reach nothing. `run.mjs` brings it back and runs the case again.
  `random.mjs` checks it before each action. It plays a failed round again only when Safari lost the front in it, and says
  so. Quit apps that come to the front by themselves, such as a video player.
- **A mouse press can get lost** also when Safari is in front. The driver looks if the page got it. Only a press that the page
  never got is pressed again, and `run.mjs` says how many there were. A press that the page got is never pressed again, so
  this hides no fault of the app.
- **Safari gives a button no focus when the mouse presses it** (Chromium does). That is Safari's way, not the driver's: the app
  must put the focus where it belongs. Look for it first when a case fails only here.

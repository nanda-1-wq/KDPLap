# Hand test: a figure in the 06 editor, in Safari (about 5 minutes)

These are the things a script cannot press in Safari. Test account only, never your real book. No AI call: the figure is
made with **Start empty**.

**Open the app**
1. In Terminal: `cd ~/Desktop/KDPLap && python3 tests/browser/serve.py` (if it says the address is in use, it already runs).
2. If a Safari of the automatic tests is still open, quit it (Cmd+Q). Then open Safari as always and go to
   `http://127.0.0.1:5500/login.html`. Sign in with the test account.
3. Open a test book, step **06 Write**, and a section that is **Not started**. Your typing is saved as a draft there.
4. Type three short lines, each in its own paragraph: `One.` `Two.` `Three.`

| # | Do this | This must happen |
|---|---|---|
| 1 | Click at the end of `Two.` Press **Insert figure**, Diagram, Steps, **Start empty**. Fill in the steps, the caption and the alt text. Press **Insert**. | The card closes with no question. The figure stands under `Two.` with "Figure" and its number. The cursor blinks at the start of `Three.` |
| 2 | Switch the keyboard to **Japanese**. Type a word at the end of `Two.` and one at the start of `Three.`, and accept each with Return. | Both words are there once. The figure did not move or change. |
| 3 | The same with the **Arabic** keyboard. | The same. |
| 4 | Click the figure: it gets a dark frame. Type one **Japanese** word. Then click the figure again, type one **Arabic** letter, and press **Cmd+Z** once. | Japanese: the figure stays and the word goes in the text under it. Arabic: the letter takes the place of the figure, as in any text program, and Cmd+Z brings the figure back. |
| 5 | Click the figure and press **Remove**. In the menu bar: **Edit › Undo**, then **Edit › Redo**, then **Edit › Undo**. | One Undo brings the figure back, one Redo takes it out, one Undo brings it back. The other words stay as they are. |
| 6 | Click the figure and press **Cmd+C**. Open another section that is Not started, type `Four.` and press Return, then **Cmd+V**. | The same figure is there, with the number of its new place. |
| 7 | Turn on **VoiceOver** (Cmd+F5). Click at the end of the text above the figure. Press the **right arrow** until the figure has its dark frame, then once more. Press **Cmd+Z** once. Turn VoiceOver off (Cmd+F5). (The up and down arrows go past the figure without a word.) | It says "Selected: Figure …" with the caption. It never says a single number such as "3" by itself, and never reads a long code. |
| 8 | Reload the page. | Both sections look as you left them. |

**If something is wrong,** write down the step number, what you saw, and the words around the figure. Then stop: do not
press Undo many times, because the text at that moment helps to find the cause.

**After the test:** take the lines and figures out of the two sections, so the test book is as before.

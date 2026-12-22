# v3 stage 3, Part 8: STOP 8 report (Dec 22, 2026)

Draft A+ words (design 99 intro card; 99d cards 10, 11 and 12). Branch `claude/v3-stage3-aplus`, on 4e55a08 (Part 7).
Not committed, not pushed. No apply, no deploy. Book 919ca117 not touched. Part 9 not started. Repository files were
changed with the Write and Edit tools only. All checks ran on the mock; no live AI call was made.

## Files

New:
- `js/aplus/draft.js`: the pure rules (read the answer, which pictures get words, what counts as edited, place, errors).
- `js/aplus/draft-card.js`: the button, its card and the flow.
- `tests/aplus-draft.test.js` (13), `tests/browser/aplus/t-draft-{run,confirm,notes,errors,save,a11y}.js` (124).
- `tests/browser/aplus/t-shots-p8.js` (pictures only, never in a sweep).

Changed:
- `js/book-aplus.js`: the button and card on the page, the 'draft' snapshot, placing, saving.
- `css/aplus.css` (tokens only), `app/book.html` (2 script tags), `js/supabase.js` (one comment line).
- `tests/lib/aplus-load.js`, `tests/browser/aplus/mock.js` (the generate answer), a comment in `tests/browser/run.sh`.

No server change is needed.

## How it works

Press, then the question if a picture was edited, then one call, then the result card. **Nothing is written before
"Use these".** Use these keeps the 'draft' snapshot, places the words, and saves with the rev.

## Screenshots and their designs

In `tests/browser/shots/aplus/` (gitignored), each as `-1440.png` and `-900.png`. I opened all 50.
The designs are `design/screens/99-aplus-content-1440.png` and `99d-aplus-states-2-1440.png`.

| Shot | Design |
|---|---|
| p8-page, p8-button | 99, the intro card |
| p8-button-offline, p8-button-none | not drawn: off, with the reason |
| p8-confirm, p8-confirm-page | 99d card 10, the question |
| p8-confirm-old, p8-confirm-use | not drawn: words from an earlier draft; an edit made after the call |
| p8-drafting | 99d card 10, drafting |
| p8-result, p8-result-2 | 99d card 11, the result, Verify, new angles |
| p8-result-left, p8-result-err | not drawn: a role left out; the snapshot failed |
| p8-done, p8-done-page, p8-versions | not drawn: after Use these; 99d card 7, Earlier versions |
| p8-err-not-locked, -brief, -outline, -month, -rate | 99d card 12 |
| p8-err-shape, -ai, -session, -network | not drawn: made in the style of card 12 |

Fixed after looking: the question on Use these said "writes new ones", but no new call happens there; one word stood
alone on a line in the Verify box.

## Differences from the design

1. The cost is $0.02 everywhere (owner, Dec 22). 99d says $0.03.
2. The question names the pictures, and says they are laid out again (99d: "You edited the words on 3 pictures").
3. The result, Verify and New angles are one card, one picture at a time, with Previous and Next (99d: two cards, and
   only the line "Showing 1 of 5").
4. 01 Brief: "Add the topic, the target reader and the reader problem in 01 Brief." 99d says "Approve your Brief", but
   the server checks these three fields, not an approval. Brief and outline have one card each, each with its own link.
5. New angles: "Ideas in these words that are not in your Brief or 03 Positioning. Keep them only if your book covers
   them." 99d says they are not used on the pictures, but the server names ideas the words **did** use.
6. "Open 03 Positioning" stands under New angles (your item 5). 99d has no button there.
7. After Use these there is a card "New words on 5 pictures", with the same notes and how to undo.

## Tests

Failing first: the 6 t-draft files gave 0 PASS and an ERR each against the HEAD app (no button). They were run after the
app code was written, against a worktree of HEAD, not before it.

| | Before (HEAD) | After |
|---|---|---|
| aplus, old files (23) | 441 + 1 fail | 442/0 |
| aplus, t-draft (6 files) | all fail | 124/0 |
| publish (9 files, fresh browser for t-zip-same) | 387/0 | 387/0 |
| metadata (15 files) | 633/0 | 633/0 |
| Deno tests/ | 2,795/0 | 2,808/0 (13 new) |
| generate | 590/0 | 590/0 |
| A+ goldens | 134/0 | 134/0 |

- The one fail before is the known unstable check in `t-page-first` ("11 draws its own page again"). Run alone on HEAD
  three times, it failed twice and passed once. In the after-sweep it passed. It can fail again; I did not look for the cause.
- Cover not run: `js/cover` was not touched. T8 was not changed. No pick-retry NOTE lines.

**Write allow-list: held.** All 6 t-draft files check every write: only book_aplus, book_aplus_history and generate.
**Generate calls:** one per press, body exactly `{stage, bookId}`; none on a refused question, on a second press while
one runs, or on Use these.

## Choices the plan does not cover

- What counts as edited: a picture that is not the same as what the book alone makes. After an earlier draft, or when the
  book changed, the page cannot tell an edit from a draft. The question then says so, and names those pictures.
- If a picture is edited while the result card is open, Use these asks again. No new call.
- Only pictures made by one of the 5 story roles get words. With none on the page, the button is off.
- An empty alt text or prompt in the answer keeps the old one. Texts cut to fit are named in the last card.
- Stop drops the late answer, but the call cannot be taken back: "The call can still count in Settings."
- The unused answer stays when you leave the step and come back. It is lost on a reload.
- An ended session shows a card with Sign in. 10 sends the user to the sign-in page without words.
- The two limit cards have no button of their own (as in 99d).
- The answer's key is `angles`. The prompt says `new_angles`, but that is only the model's own output.
- Verify covers the words on the picture, not the alt text or the prompt. That is what the server marks.

## 0044 (nothing needed for this Part)

One wish: a mark of what a draft placed. Then the question can name only the pictures the author really edited.

## Later list (add)

- `t-page-first.js`: find the cause of the unstable check.
- `tests/README.md` does not list the A+ browser suite yet (Parts 5 to 8).

## Shell use beyond tests and git status/diff

In the session scratchpad only: a temporary git worktree of HEAD with the test cache copied into it, now removed, and
folders for logs. The test server and browsers I started are stopped.

## git status --short (this Part's lines)

```
 M app/book.html
 M css/aplus.css
 M js/book-aplus.js
 M js/supabase.js
 M tests/browser/aplus/mock.js
 M tests/browser/run.sh
 M tests/lib/aplus-load.js
?? docs/reviews/2026-12-22-v3-stage3-part8-stop.md
?? js/aplus/draft-card.js
?? js/aplus/draft.js
?? tests/aplus-draft.test.js
?? tests/browser/aplus/t-draft-a11y.js
?? tests/browser/aplus/t-draft-confirm.js
?? tests/browser/aplus/t-draft-errors.js
?? tests/browser/aplus/t-draft-notes.js
?? tests/browser/aplus/t-draft-run.js
?? tests/browser/aplus/t-draft-save.js
?? tests/browser/aplus/t-shots-p8.js
```

# v3 stage 3 (A+ Content): security review of aplus_words and the stock words

Date: Dec 17, 2026. Parts 3 and 3b (the word gaps of L1), before the commit and the deploy.
Scope: the new stage `aplus_words` in `supabase/functions/generate` (`lib/aplus_ai.ts`, `lib/aplus_words.ts` and the seams in `limits.ts`, `stages.ts`, `index.ts`, `context.ts`, `outline_check.ts`, `metadata_ai.ts`, `metadata_words.ts`), and `assets_full` in `supabase/functions/stock`.
Method: read by hand, then tests with fakes: hostile requests, hostile replies, 302 corpus lines (148 must drop, 154 must pass), more lines written to get past the rules, and timing on 4,000-character texts. No live database, no AI call, no deploy.
Functions tree: `44cb4c7292de67da8642b40bbbbb4c2b36a404be` (after Part 3: `fc9836170214369980f1f55826408cc9710c2afd`; on HEAD: `7c3832976cb2a865e9b65f6b880f64b6b32cbe56`).

## Result

| Grade | Count |
|---|---|
| HIGH | 0 |
| MEDIUM | 0 |
| LOW | 2 |
| INFO | 7 |

No open HIGH or MEDIUM.

## What was checked

| Question | Answer |
|---|---|
| Can the request set a limit, a model, a prompt or a role? | No. `parseInput` takes exactly `{ stage, bookId }`, at most 2,048 bytes. One more key is `bad_request`. |
| Can a user read another user's book? | No. Every read goes through the caller's own client and RLS. Another user's id is `not_found`. `outline_json` runs under the caller's RLS too. |
| Is money spent before the checks? | No. Sign-in, input, `not_found`, `positioning_not_locked`, `not_enough_facts`, the monthly limit and the minute limit all come before the call. A refusal writes no usage row. |
| What goes to the AI? | Title, subtitle, Brief, locked Positioning, chapter titles with objectives, section titles. Tested as absent: source texts, citations, competitors, review insights, voice, pen name. |
| Can the book's text give the AI orders? | It is escaped (`asData`) inside tags and named as data. If an order still works, the reply can only be short texts that pass the rules. The stage has no tools and saves nothing but `ai_usage`. |
| Can a reply put HTML or a script on the page? | A text with a tag is dropped. The rest is plain text. The page must still write it with `textContent` (Part 7 and 8). |
| What does the log show? | The stage, fixed reason words and counts. Tested: no book text, no reply text, no key. |
| Is a bad reply counted? | No. Fewer than 3 usable pictures is `ai_bad_shape`, with one usage row that is not counted. |
| Can a hostile reply make the rules slow? | A field over 4,000 characters is not read. 36 hostile patterns of 4,000 characters are held under 500 ms each by a test. Part 3b's first pattern for "50 percent off" was slow on a long row of digits on the page (4.5 s). The page's test found it, and it is fixed. |
| Does stock show the database's words? | No. `assets_full` needs the code P0001 and exactly that message. The answer is fixed text. Any other error stays `server_error`. |

## LOW

**L1. Some lines that KDP may refuse still pass the word rules, on the server and on the page.**
The two sides are equal, held by `tests/aplus-parity.test.js`, so the gaps are equal too.

Closed in Part 3b, on both sides:
- discounts in words: "50 percent off", "Half off", "Save 30 percent"
- health: "No more insomnia", "Anxiety relief in minutes", "Say goodbye to back pain"
- proof, as a boast: "Proven by science", "Science-backed". "Clinically proven" stays a health claim
- readers: "Students love this plan", "Readers love it"
- boasts: "The only plan that works", "The only method you need"
- a web address with a part in front: "shop.corven-habits.com" (`DOMAIN` in `metadata_words.ts` and `js/metadata-rules.js`, held equal by `tests/limits-parity.test.js`)

Still open, found with more lines written to get past the rules:
- readers and proof: "Join 10,000 happy readers", "Doctors agree", "Based on proven science", "Everybody swears by it"
- health: "A cure for insomnia", "Sleep without insomnia"
- boasts and hurry: "Nothing else comes close", "Get it before it is gone"
- "Learn on our site", with no address
- letters apart or with other marks: "B e s t s e l l e r", "Bestsëller"

What limits it: the prompt forbids all of these, nothing is published by the app, and the author reads every line before the upload. KDP reviews the page.

The address rule also makes 10 Metadata stricter. A description with such an address is now red in 10, so Finish in 10 waits for it. A book already finished in 10 shows 10 as not finished in 11 until the address is out. On the server, the description, keyword and category stages drop a text with one, and Shorten keeps an address the author's own description already has.

**L2. The image prompt is checked for words, not for meaning.**
The prompt for an outside image AI is dropped when it has a tag, a red word, another author's name, the book's title or the pen name, and it always ends with "No text, no letters, no logos." Our code cannot know other names: a brand, a famous person or a real place can pass. The system prompt forbids them. The author reads the prompt before using it, and the A+ picture needs the "no words" tick (0043).

## INFO

- **I1.** "Brief approved" is the 3 required fields of 01 filled. The database has no approved mark for the Brief. `positioning_not_locked` is the real gate.
- **I2.** Numbers in `alt` and `prompt` are not marked "Verify: no source". They are checked on the headline, the line and the cards. The alt text repeats those words.
- **I3.** A number counts as known when the Brief, 02 or the outline has it. The Positioning does not count as a source, the same as in the outline check.
- **I4.** A false drop is possible: "Learn the latest you can start and still finish" is dropped for "latest", and "Readers love a good villain" for "Readers love" (a rule of Part 2). The book's own text stays, so nothing is lost.
- **I5.** At 600 pictures each refused pick still downloads the picture, and then gives its minute slot back. 0032 limits that to 5 in an hour. It was the same before, as `server_error`.
- **I6.** The app does not show the new stock words yet. `invokeStock` in `js/supabase.js` reads only `error` and `retry_after_s`. Part 7 must show `message` or its own words for `assets_full`.
- **I7.** The new read in `index.ts` (`getAplusContext`) passed the type check only. It uses the same embed as `getWriteContext`, which is live. The live check is its first real run.

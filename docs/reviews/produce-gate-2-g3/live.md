# PRODUCE gate 2 · G3 · Part 12 · live check

Dec 13, 2026. **Result: all 5 checks PASS, nothing to fix in this branch.** AI calls that reached the model: **1**
(cap 3). Requests that named book `919ca117`: **0**.

- Branch `claude/produce-gate-2-g3` at `74c7bbf` (not pushed), functions tree `cf3b53be`. The front end was served
  locally (`tests/browser/serve.py`, port 5500) against the live project: database 0001 to 0041, generate v42, stock
  v5. nicheink.com still served main `be4ad72`.
- Test account only (user `1e117c74`), signed in by a script that reads `.env.test` and prints nothing. Book
  `a5224e83` only. Every table read has `user_id = 1e117c74…`.
- Live window 11:09:22Z to 11:18:39Z. Headless Chrome, 1440 × 900, one session in memory, closed at the end.
- Order run: 5, 1, 4, 2, 3, then the restore. Check 5 went first because 09 locks when the Print PDF is not current,
  and any new section version (check 1) makes it not current.

## Checks

| # | Check | Result |
|---|---|---|
| 1 | K2, section 4.1: tab A saves a version, tab B's draft is kept | **PASS** |
| 1 | K2, part About the author: the same | **PASS** |
| 1 | K2, a blank draft is still removed (section and part) | **PASS** |
| 2 | K1: pen name changed, the 07 key changes and 07 shows Out of date | **PASS** |
| 2 | K1: pen name put back, the key equals the first one | **PASS** |
| 3 | K5: one Promise check, a section rename shows Out of date, the rename back is current again | **PASS** |
| 3 | K6: the log line | Claude chat's job. The call: sent **11:17:16.698Z**, checked 11:17:19.180Z, `ai_usage` row 463 at 11:17:23.196Z |
| 4 | K7: part off, Improve: the amber words, no AI call, no `ai_usage` row | **PASS** |
| 5 | Split cover `smask.pdf`: the fade shows, the found line, Undo | **PASS** (raw `cover_json` md5 differs, only by `rev` and `updated_at`; proof below) |

## 1 · K2 (0041), two tabs

| Step | Section 4.1 (`e8c00ae2`) | About the author (`a5e9386f`) |
|---|---|---|
| Start | current `10e81f23`, 3 versions, no draft | current `c8dbef07`, 1 version, no draft |
| Tab A types, then tab B types | the draft row holds tab B's text | the same |
| Tab A: Save version | `48571494`; **draft row still tab B's text**, base `10e81f23` | `ff6a783e`; **draft row still tab B's text** |
| Tab B opened again | "This section changed in another tab. …", tab B's text in the editor | "This part changed in another tab. …", the same |
| Tab B: Keep saved version | tab B's text is version 5, draft gone, `48571494` stays current | version 3, draft gone |
| Tab B clears all text, tab A saves | the blank draft row is removed (`c2c2e1cd`) | removed (`7acc3cdd`) |
| Restore the first text | `a6fc06ee`, text md5 equal, Final | `386613fe`, text md5 equal, Final |

A part that is off cannot be opened in 06, so About the author was turned on first and turned off again at the end.

## 2 · K1 (0041), pen name

The newest run (Dec 6) was already out of date, so one free 07 run (no AI) was made first: `e70be30c`, current.

| | `qc_inputs_key` | Run | 07 |
|---|---|---|---|
| Before | `4e1dd0bcee76e0566f0d3790bcb40df1` | current | Ready for Format, with 23 warnings |
| Pen name + " Test" | `cf8a23499d0c3450dea91d80af0d6561` | not current | Out of date, also in the rail |
| Pen name put back | `4e1dd0bcee76e0566f0d3790bcb40df1` | current | Ready for Format, with 23 warnings |

## 3 · K5 and K6 (generate v42), Promise check

One call for chapter 2 (`12eea9f2`): `claude-sonnet-5-5`, 4,417 in / 83 out, ok, counted, $0.0097, verdict "keeps".

"Check the promise" in 07 queues every chapter with no result (5 here), so the call was made with the app's own
`kdp.promiseCheck` for one chapter, and the result was read in the 07 card. The button itself was not pressed.

| | Key saved by v42 | Key made in the browser | 07 row |
|---|---|---|---|
| After the check | `dc125a7361b2839e` | `dc125a7361b2839e` | Keeps it |
| 2.1 title + " Test" (in 05) | `dc125a7361b2839e` | `835cc8d66c8ebb41` | Out of date, Check again |
| 2.1 title put back | `dc125a7361b2839e` | `dc125a7361b2839e` | Keeps it |

K6 itself (a reply with a blank reason) cannot be forced live. This call had a good reply. The deno tests cover K6.

## 4 · K7 (generate v42), Improve on a part that is off

Tab A had About the author open with its text selected and the Improve menu open. Tab B turned the part off in Book
parts. Tab A pressed Improve at 11:15:32Z: reply **422 `part_off`**. The amber card: "This part is off. Turn it on in
Book parts to use Improve. Your text is safe. This attempt was not counted in your usage." Only Close is offered.
`ai_usage` 282 = 282, `part_suggestions` 47 = 47. The part was then turned back on.

## 5 · 09 Split cover (9a, 9b, 9c)

- Found line: "Found 1 picture and 1 shape. 1 part was kept as a picture because 09 can't edit it." It matches the 2
  layers Import made. Done line: "Cover imported: 1 picture and 1 shape. See them in Layers."
- Note: "This PDF is 12.38 × 9.25 in. Your cover is 16.34 × 10.25 in. We fitted it. Check the edges and the spine."
- The fade: 1,330 × 997 px picture, alpha along the middle row at 5 / 25 / 50 / 75 / 95 %: 242 / 191 / 128 / 64 / 13.
- Undo: layers, bg, fmt and layout equal to before.

| `cover_json` md5 (without `now`) | |
|---|---|
| Start | `65368dee07cfaa825e367969c9a3d5f1` |
| After Undo | `cd9300eb38c8f91f54f4b420ebf02a12` (every save moves `design.rev` 39 → 41 and `design.updated_at`) |
| After Undo, with the first `rev` and `updated_at` put back in | `65368dee07cfaa825e367969c9a3d5f1`, **equal to the start** |

9c (the caps) has no live step: `smask.pdf` has no picture in its mask. Its tests cover it. Uploads row left:
`71d94bff`, "smask.pdf part 1", 1,366,310 bytes.

## AI and guard

| | |
|---|---|
| Requests to generate | 2 of 3: `part_improve` (refused before the model), `promise_check` (1 model call) |
| stock calls | 0 |
| Table, RPC and storage writes | 31, each allowed only in its own step and only for the named row |
| Refused | 1 write (the 09 leftover-file check asks for the storage list), 1 read (the old cover's Unsplash photo, so "The picture did not load" in shots 5a and 5c) |
| Self-test before sign-in | 17 of 17 refused, 0 reached the network |

The sign-out step at the end did not run (wrong page address). The browser was in memory and was closed, so no
sign-in is left on this Mac. Secret scan of the scratch folder, this folder and `.playwright-cli`: the password is in
0 files, the email only in 52 old `.playwright-cli` logs.

## New rows (test user only, read by SQL)

| Table | Before → after | New rows |
|---|---|---|
| `ai_usage` | 282 → 283 | 463 |
| `section_versions` | 136 → 140 | `48571494`, `6112d762`, `c2c2e1cd`, `a6fc06ee` (restore) |
| `book_part_versions` | 35 → 39 | `ff6a783e`, `2335c1cb`, `7acc3cdd`, `386613fe` (restore) |
| `book_checks` | 9 → 10 | chapter 2, "keeps" |
| `qc_runs` | 9 → 9 | `e70be30c` in; the oldest of this book, `75e41bfa`, out (the newest 5 are kept) |
| `book_exports` | 31 → 32 | `4e992aca`, Print PDF, 40 pages |
| `cover_design_history` | 19 → 20 | `74b786ea`, visit |
| `cover_assets` and 1 stored file | 24 → 25 | `71d94bff` |
| `section_drafts`, `book_part_drafts` | 0 → 0, 0 → 0 | none |

## Restore

| Value (md5 unless said) | Start | End | |
|---|---|---|---|
| `qc_inputs_key` | `4e1dd0bcee76e0566f0d3790bcb40df1` | the same | equal |
| Section 4.1 text | `035ed275d314b0042e7e3b62a8924fde` | the same | equal, version `10e81f23` → `a6fc06ee` |
| 4.1 tab A / tab B / blank-step versions | none | `8276155f…` / `d07dd613…` / `22575069…` | kept as old versions |
| About the author text | `e47bb5aec830533f0d85985c7ac61b1d` | the same | equal, version `c8dbef07` → `386613fe`, off again |
| About the author tab A / tab B / blank-step versions | none | `974522b5…` / `3568d29e…` / `5285f412…` | kept as old versions |
| All section rows (title, status, target, flags) | `d1b5c753e455efb2bd5b6872ca398b81` | the same | equal |
| Chapters | `df172f525eb94cf1c1c60bbf1e36a125` | the same | equal |
| Pen name row (name only) | `dec265338ec6662fee7b962933fe519e` (`f09d98218c7fe885073622022f97d8fe`) | the same | equal |
| Book row | `81efc0c24d94f1bac9ef8f389aeec24e` | the same | equal |
| Cover: layers, bg, fmt, layout | `fd5811b85e3aeb471801251545989052` | the same | equal, `rev` 39 → 41 |
| `cover_json` without `now` | `65368dee07cfaa825e367969c9a3d5f1` | `d7814141a0eb4f83726e9798d7b8d60d` | differs: `rev`, `updated_at`, and the newer Print PDF |
| Print PDF mark | current (Dec 6, 40 pages) | current (Dec 13, 40 pages) | made again, or 08 and 09 would stay locked |

`updated_at` moved on the book, cover, pen name, 2.1, 4.1 and the part. The EPUB row in 08 now reads "Changed since
export". Its state at the start was not recorded. No new EPUB was made.

## Screenshots (all opened and checked; `live/`)

`1a-section-conflict.png`, `1b-part-conflict.png`, `2a-07-current.png`, `2b-07-out-of-date.png`,
`3a-promise-current.png`, `3b-promise-out-of-date.png`, `4-part-off.png`, `5a-split-found.png`,
`5b-split-imported.png` (the fade), `5c-split-undone.png`. No email in any of them.

## Found, not fixed (low, for the later list)

1. After a pen name change, the 07 "Out of date" line says "Your outline, Brief, Research, a section's status, a book
   part or 08 settings changed". It does not name the pen name (`js/book-qc.js`, `staleText`).
2. After Undo of an import, the green "Cover imported" note stays in the Split cover panel (shot 5c).

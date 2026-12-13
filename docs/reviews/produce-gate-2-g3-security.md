# PRODUCE gate 2, G3, Part 10: security review (Dec 12, 2026)

Range `be4ad72..63fad4e` (11 commits), branch `claude/produce-gate-2-g3`. Read only: no code changed, nothing applied,
nothing deployed. Reviewed functions tree: `cf3b53be3241d4bd5b9092cb013932ce14477358`.

## Result: 0 high, 0 medium, 2 low
Nothing here stops the apply of 0041 or the deploy of `generate`. Both lows are in the front end (Split cover).

| # | Grade | Where | Finding | Failure scenario | Advice |
|---|---|---|---|---|---|
| L1 | Low, new in 9a | `js/cover/import-pdf.js:441` | A soft mask's group is skipped whole, so the pictures inside it no longer count to the 150 million pixel cap (`:362`) or the 12,000 px side check (`:356`). | The user opens a made-up PDF of 188 KB with 3 pictures of 8,000 x 8,000 inside a mask (192 million pixels). `be4ad72` refuses it ("over 12,000 px"); now it imports, and the bake draws the pictures. Only the user's own tab is at risk, from a file they chose. Measured: 1.7 GB peak, against 1.5 GB for the old refusal (pdf.js decodes before our cap runs), 0.7 s, Cancel works. | Later list. The fix is a few lines: in the skip loop, add each picture's width x height to the same pixel count. |
| L2 | Low, not new | `js/cover/split-panel.js:281` | The bake runs every group and mask of the page, with no cap on how many. | A 4 KB PDF with masks that call masks (11 levels, two calls each) takes 10 to 16 s and 4.4 to 5 GB in the bake. The old reader allows the same load when the masks paint nothing (4.4 GB, 10.6 s), so 9a did not open it. Longest page freeze 0.13 s, Cancel works. | Later list, with L1: a cap on masks and groups before the bake. |

**L1: Fixed in 9c** (Dec 12, after this review; owner decision). The reader now checks the pictures inside a soft mask with
the same helper as the pictures on the page (`weigh()` in `js/cover/import-pdf.js`): the 12,000 px side and one shared count
to 150 million pixels, also in a mask inside a mask. The 188 KB file is refused again with the same words as on `be4ad72`.
Tests: 3 in `tests/cover-import-pdf.test.js`, 2 checks in `tests/browser/cover/t-split-smask.js`.
**L2: later list** (owner decision). The line numbers and sections 1 to 5 describe `63fad4e`, before 9c.

## 1. Migration 0041
| Check | Result |
|---|---|
| Only the G3 lines differ from the latest bodies (0019, 0035) | Yes: 2 lines in `save_version`, 2 in `save_part_version`, 2 in `qc_inputs_key` |
| Security mode, `search_path` | All 3 stay security invoker; `search_path = ''`; every name has its schema |
| Ownership | No `auth.uid()` in the bodies, as before. They run under the caller's RLS: `section_drafts`, `book_part_drafts`, `books` and `pen_names` all have `user_id = auth.uid()` policies. `t0041.sql` section 4: B cannot save on A's rows, A's drafts stay, B's key for A's book is null |
| Pen name leak | None. The `books` policies refuse another user's pen name. Planted past the policy (scratch test), B's key equals the key with no pen name. `qc_runs_guard` is security definer and does see the name, but it only answers `qc_stale`, with no name in the error |
| Grants | Revoke from `public` and `anon`, grant to `authenticated`: the same 3 as before, no wider |
| Drop, begin, commit, limit as an input | None. The 4 `delete` lines are narrower than before |
| Applied twice in a row | Works, same md5 |
| `0041-readback.sql` | Expects `0040` on all 3 rows before. Run on a local database: `0040` x 3 before, `0041` x 3 after, R3 all true both times. File sha256 `053ab416...` matches its header. R1 needs the live migrations table, so it was not run. The live md5 values were not read here |

## 2. Functions (`ebb84a6`)
| Check | Result |
|---|---|
| Log line (`lib/stages.ts:641`) | Prints `verdict` or `reason` only, a fixed word by type. No book text, title or user data |
| `part_off` (`lib/stages.ts:421`) | Refused in `check()`: before the limits, the AI call and the usage row |
| `ai_bad_shape` | **Not before the AI call.** It judges the AI's reply, so it can only come after. It is `failed`, `counted: false`: the user is not charged. The call and its tokens are still logged, and it counts to the calls-per-minute limit. The same as the old `ai_unavailable` |
| Client input | No change in the input parser or `handler.ts`. `enabled` and the section titles are read by the server under RLS. The server makes the promise key itself |
| Secrets | None in the diff. `stock` is unchanged |

## 3. Front end
| New string | Result |
|---|---|
| Sources card (`js/book-qc.js`) | Citation escaped in the text and in `title`; places escaped; counts are numbers. Hostile citation tested in `qc/t-run.js` |
| Mark as OK counts and `aria-label` | Numbers and fixed words. The label and the id are escaped, as before |
| 500-mark words | Fixed text, escaped where it is shown |
| Also by note and button (`js/write-also-by.js`) | Fixed text and numbers, escaped |
| Draft card blanks (`js/write-part-draft.js`) | `toHtml` escapes the text. The marks move nodes already drawn and build no HTML. Hostile text tested in `write/t-e18-draft.js` |
| Split panel lines (`js/cover/split-panel.js`) | All go through `ln()` or `box()`, which escape. Numbers and fixed words only |
| `eval`, fetch targets, storage, RPC calls | None added. The source citations were already in `qc_runs.results` (E14); the card only shows them |

## 4. Cover reader (9a), hostile PDFs
Made by a scratch script, read by the `be4ad72` reader and by today's.

| File | `be4ad72` | Today |
|---|---|---|
| 1 mask of 900 paths over 1,990 parts (1.8 million indices) | refused, `parts` | refused, `ops` (the new 1,000,000 cap) |
| Just under it: 500 paths, 1,900 joined texts (961,400 indices) | refused, `parts` | read in 0.3 s, import 0.13 s |
| 300 masks nested in each other | refused, `caps` (layers) | 1 part, import 2.3 s, 1.9 GB |
| Masks that call masks, 11 levels | refused, `parts` | 1 part, import 16 s, 5 GB (L2) |
| 3 big pictures inside a mask | refused, `side` | **read and imported (L1)** |
| The same 3 pictures on the page | refused, `side` | refused, `side` |
| 100,500 paths in a mask | refused, `ops` | refused, `ops` |
| 2,100 parts, no mask | refused, `parts` | refused, `parts` |
| A mask cut short with junk; a mask that calls itself | read | read, no hang |

The skip loop reads each op once and stops at the end of the list, so a group that never closes cannot hang it.
Cancel during the bake: back to the summary in about 0.1 s, cover unchanged.

## 5. Proof set S, once, on `63fad4e`
| Check | STOP 9b | Part 10 | Equal |
|---|---|---|---|
| Deno `tests/` | 2,484 | 2,484 pass, 0 fail | yes |
| generate | 524 | 524 pass, 0 fail | yes |
| SQL | 3,772 | 3,772 pass, 0 fail | yes |
| Browser sweep | 142 files, 6,000 (see note) | 142 files, 6,000 pass, 0 fail, no flake | yes |
| Fingerprints | baseline | byte-equal | yes |
| Hashes | 76 lines | 76 lines, equal | yes |
| Split fixtures `--check` | 24 files | 24 files equal | yes |
| 3 recorded split reads | baseline sha256 | equal | yes |

Note: 6,000 was the count expected after STOP 9b; its own full sweep ran before the last 10 checks (5,989 and 1 flake).
T8 (`docs/reviews/e16-stop9/73-locked-1024.png`) was restored with `git restore`. No `git stash`.
SQL ran on a new cluster in the session scratchpad (port 55433), stopped after use.

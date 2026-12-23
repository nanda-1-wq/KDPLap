# v4 Create image, Part 1: security review of 0045

Date: Dec 23, 2026. Before the apply.
Scope: `supabase/migrations/0045_figures.sql` (215 lines, sha256 `5bd62d97…a637a145`), and the functions that call its six functions.
Method: read by hand, then attacked with tests on a local Postgres 18 (0001 to 0045). No live database, no AI.

## Result

| Grade | Count |
|---|---|
| HIGH | 0 |
| MEDIUM | 0 |
| LOW | 0 |
| INFO | 6 |

No open HIGH or MEDIUM. 0045 can be applied after Claude chat's review, when the owner says apply.

## Mark as OK (owner Q4): where it is enforced

In SQL, by the check `qc_dismissed_rule_check`. The browser is not asked.

- A direct call can mark `figure_no_source`, `figure_label_long` and `figure_many`, on the caller's own book only (RLS), as with every rule before.
- A direct call with `figure_empty_label`, `figure_alt` or `figure_unreadable` is refused with 23514. A saved mark cannot be changed into one of them: nobody has the update right (42501).
- What a direct call can still do: mark one of the three allowed rules with any key and any label text, also for a figure that does not exist. It changes only what that user sees in 07 of that user's own book. This is so for every rule since 0028.

## INFO

- **I1.** The origin letter is in the writer's own text. A user can change `a` to `m` and so lower `figures_ai`. It is a hint for the user's own answer to KDP, not proof. The same is true of the other AI facts in 10.
- **I2.** SQL reads the line and the letter, never the JSON. A figure line with broken data is counted as a figure and has no words. Rule `figure_unreadable` reports it in 07, and it cannot be marked as OK.
- **I3.** A text of figure lines only counts as writing with 0 words. So a section can be Final with 0 words. That is right for a figure, and it only touches the user's own book.
- **I4.** `md_word_count` can be run by everyone, as since 0018. It reads only its input. 0045 does not change that. `md_figure_count` is stricter: signed-in users and the service role only.
- **I5.** `outline_json` now reads the text of each current version, not only its saved count. RLS is the same (security invoker). Its cost grows with the user's own book: see the time below.
- **I6.** `write_cut` (0023) cuts a too long AI text at a space. A figure line has no space, so a cut inside one drops the whole line. It never leaves half a token, unless the text has no space at all.

## What was checked

| Check | Where | Result |
|---|---|---|
| The five bodies start from the newest ones: 0020, 0020, 0018, 0042, 0040. No later file creates, alters or drops them | limits-parity, by grep over all migrations | Pass |
| Only the planned lines differ from those bodies | limits-parity | Pass |
| All six are SECURITY INVOKER with an empty `search_path`; volatility as before | t0045, readback B3 and A3 | Pass |
| Definers: 10 before, the same 10 after | t0045, t0045_up | Pass |
| `create or replace` kept the rights and the comments of the five | t0045_up, readback | Pass |
| `md_figure_count`: anon and public cannot run it, also on a database without Supabase's default grants | t0045, t0045_f8_nofn | Pass, 42501 |
| No table, policy, trigger, definer, insert, update or delete in the file | limits-parity | Pass |
| No dynamic SQL. The origin is compared as a value, never used as a pattern | t0045: `.`, `[a-z]`, `a\|m`, `%`, `\w`, `(a)()` | Pass, 0 rows |
| User B cannot read the counts of user A's book (`outline_json`, `metadata_json`, the tables) | t0045, rls_cross_user | Pass, empty |
| A slow pattern (ReDoS): 13 hostile texts of 100,000 characters, both counters | t0045 | Pass, each under 1 second |
| A token inside a sentence, a list item or a heading is a word, and no figure | t0045, 28 cases | Pass |
| The refused marks, by a direct call | t0045 | Pass, 23514 |
| Generate cannot glue text onto a figure | t0045, 10,000 made-up joins | Pass |
| The apply changes no row, key or date | t0045_up | Pass, 43 tables byte-equal |
| Wrong versions of the migration are found by the tests | 21 mutants | Pass, 21 caught |
| Cost of `outline_json`, 360 sections and 360,000 words | local measure | 12 to 23 ms; with a draft on every section 135 to 165 ms |
| Cost of `metadata_json`, the same book | local measure | 1 to 12 ms |

## For the next Parts

1. **Line ends (Part 2).** Postgres ends a line at `\n` only. The `m` flag of JavaScript also ends it at `\r`, U+2028 and U+2029. The counters in the browser and in Generate must use `(?<![^\n])` and `(?![^\n])`, or a text with such a character gets two different counts.
2. **Numbers (Parts 2 and 6).** SQL counts a figure line it cannot read. If the files leave that figure out, the numbers in 06 and in the files must still agree.
3. **Book parts.** `figures_ai` and the outline counts read chapters, the Introduction and the Conclusion only, as the plan says. If a figure can get into a book part (About the author and so on), 10 will not count it.

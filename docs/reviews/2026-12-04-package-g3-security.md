# PACKAGE gate G3 · Part 13 security review (Dec 4, 2026)

Scope: `git diff 5969dba..d8bef4d` on `claude/package-g3` (12 commits, 50 files, +1,941 / -92). Read only: no code
changed, nothing run against Supabase. Plan Part 13 and `docs/reviews/package-gate-g3/baseline.md`.

## Counts

| HIGH | MEDIUM | LOW | INFO |
|---|---|---|---|
| 0 | 0 | 3 | 10 |

## Findings

| # | Sev | Where | Risk | Suggested fix |
|---|---|---|---|---|
| L1 | LOW | `js/cover/typst.js:46` (`col`) | `col()` writes any string into `rgb("…")` in the cover's Typst source. K23 closed the one known raw path (My layout `bg`, now `layouts.js:140` normalize); every other path today goes through `model.normalize` (`editor.js:201`, `layouts.js:140`) or the UI pickers. A future path that skips normalize could put Typst code in the source. Own data only, inside the engine worker. | `col()` checks `^#[0-9A-F]{6}$` itself and falls back to `#000000` (or throws), plus a test with a hostile `bg` and layer `color`. |
| L2 | LOW | `js/shared/md-grammar.js:50` (`REAL_MAIL`), used at `js/export-build.js:177` | `REAL_MAIL` takes any query after the address. G3 K19 makes such a link a live Word hyperlink (EPUB has done so since E13.3). Some older mail clients honored `?attach=<path>` (attach a local file). The link comes from the author's own text or an AI draft the author kept. | Accept only `subject`, `body`, `cc`, `bcc` in a mailto query for EPUB and DOCX, else keep the link as text. One rule in md-grammar so both stay equal. |
| L3 | LOW | `supabase/functions/generate/index.ts:51`, `supabase/functions/stock/index.ts:35` | K3 pins `jsr:@supabase/supabase-js@2.117.2` exactly (JSR versions are immutable), but there is no `deno.lock`, so supabase-js's own npm dependencies (auth-js, postgrest-js, …) can still resolve to newer builds at deploy time. | Later: commit a `deno.lock` per function (or a shared import map) and test it, as the K3 pin test does. |
| I1 | INFO | `supabase/migrations/0039_cover_key_words.sql:30-48` | PASS. `security invoker`, `search_path = ''`, one `uuid` input (no limit or budget input), every name schema-qualified. Grants written again: `revoke … from public, anon`, `grant … to authenticated` (t0039:114-119). Under invoker, RLS on `books` and `pen_names` applies: another user's book gives null (t0039:185-188). `books` insert and update policies require the caller's own pen name (`0001:442`, `0001:459`), so invoker (`cover_json`) and definer (guard) see the same words for the owner. The definer guard (`0030:516-519`) returns before `cover_key` for another user's book: no key oracle. | None. |
| I2 | INFO | `js/export-build.js:170-182`, `:217-220` | PASS. A DOCX link needs `SAFE_URL` (http, https, mailto; no `"`, `\`, white space) and `REAL_WEB` or `REAL_MAIL`; `javascript:`, `data:`, `vbscript:`, `file:` stay text (tests `export-build.test.js:406-414`). `&` is written `&amp;` in `document.xml.rels`; `<`, `>`, `'` give well-formed XML (test `:417-426`). The URL and the label come from the line after `xmlSafe` (`prep`); the label goes through `Run` (xmlSafe, then docx 9.5.1 escapes text), so it cannot add XML. `SAFE_URL`, `REAL_WEB`, `REAL_MAIL` have no `/g`, so `.test()` keeps no `lastIndex` state; `LINK` (`/g`) is only used with `matchAll`. | None. |
| I3 | INFO | `js/export-build.js:45`, `:210-212`, `:137` | PASS (K18). Only the Word file is cleaned: `b` is a copy of `m.book`, every text goes through `Run` or `prep`; the model, the Markdown and the saved text are not written. No save call in the diff. | None. |
| I4 | INFO | `js/export-build.js:80` (`mdText`) | PASS (K21): typed titles, subtitle, pen name (also in the copyright line), chapter, part and contents titles are escaped, `<` and `>` included (hostile golden lines 50, 52). Note: a line break is not escaped. Titles and pen names have length checks only (`0003`, `0011`, `0005:29`), so a title with a line break and `===` could make a setext heading in the `.md`. The UI fields are single line; it is the author's own file. | Optional, later: `mdText` turns a line break into a space. |
| I5 | INFO | `js/cover/layouts.js:140`, `:153` | PASS (K23): a My layout row takes `model.normalize` (hex colors, sizes in range, unknown sources dropped) before remap; `bg` comes from the normalized row. Text reaches Typst only through `str()` (`typst.js:31-44`, escapes `\`, `"`, controls). `bookWordsFix` writes only `text`. | See L1. |
| I6 | INFO | `js/cover/stock.js:284` | PASS (K5): one Uploads reload per failed pick, on `network` only; `loadUploads` checks `live()` after the await (`images.js:187`); nothing retries, so no loop. The promise is not awaited: an error in a thumbnail load would only be an unhandled rejection in the console. | None needed. |
| I7 | INFO | `js/format/engine.js:178`, `js/cover/editor.js:840-841`, `:869-876` | PASS (K11, K32): `restartWorker` runs once per failed load (the worker `error` listener only rejects, it does not restart), the next worker starts only on the next build: bounded. `withFace` and `useBookWords` write only to this visit's editor. K34 (other writes after leaving 09) stays open as in the baseline note, not in G3. | None in G3. |
| I8 | INFO | `js/cover/checks-drawer.js:57`, `js/cover/checks.js:96`, `js/cover/bookdata.js:33`, `js/cover/text.js:59` | PASS (C1b): the detail line holds the book's and the cover's words and is written with `esc()` (`& < > " '`). The "Differs from your book" rows hold only fixed strings, the fixed warn icon and constant labels; `data-ck-code` is a fixed code. | None. |
| I9 | INFO | `tests/browser/cover/mock.js`, `tests/**`, `docs/reviews/package-gate-g3/*` | No app page loads a test file or `hashes.mjs` (grep of `app/*.html` and root pages: 0); `pickLost` and `assetGets` appear in no `js/` file. The files are public on Pages like every tracked file, and hold no secret. | None. |
| I10 | INFO | whole diff (1,991 added lines) | Secret sweep: 0 JWT, 0 Anthropic or other API keys, 0 `.env.test` values (compared, never printed), 0 home paths, 0 project URLs. 2 `service_role` hits are the role name in the t0039 grant check; 2 e-mail hits are `example.com` fixtures. Docs: one full UUID (`k7-measure.md:112`), a test-account export row id (ids allowed). | None. |

## Not changed by this review

No code, no commit. 0039 is still not applied; generate and stock (K3) are still not deployed (Part 14).

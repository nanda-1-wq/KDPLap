# Notes and references · Step A · find out only (Dec 5, 2026)

State: branch `claude/roadmap-n3-package`, HEAD `74296c8` (= `main` = `origin/main`).
Untracked before this file: `docs/reviews/package-gate-g1-notes.md`, `package-gate-g3/stop14b/`, `stop2a/`, `stop8/`.
No code changed. Probe script (scratch only): `(session scratchpad)`.

## 1. Sources today
**`research_sources` table** (created 0001, rules 0008):
- Columns: `id`, `user_id`, `book_id`, `kind` (`source` | `note`), `body` (1 to 2,000 characters),
  `citation` (null or 1 to 500 characters), `created_at`. A `source` row must have a citation.
- No structured fields: no author, year, URL, publisher or page column. The citation is one free-text line.
- RLS: own rows on all four actions; insert and update also check that the book is the user's.
- Written only by the browser in 02 (`js/supabase.js:478-505`). No AI stage and no import writes it.
  The 02 form labels are "Fact" and "Where it comes from".
- Per book: no database cap (competitors have 10; sources have none). Each AI prompt caps at
  20 sources and 12,000 characters (`generate/lib/limits.ts:89-90`).
- Read by `generate/index.ts:73` and the SQL functions `export_json`, `qc_json`, `qc_inputs_key` (last in 0035).

**Brief References**: `book_briefs.options.references`, free text, at most 2,000 characters (0007).
Filled by hand or with "Copy from 02 Research", which adds one citation per line, no AI
(`book-brief.js:390-455`). The AI reads it only as number-source text (`context.ts:170`,
`brief_help.ts`, `part_draft.ts`). **No builder prints it.**

**08 stub row already exists**: `format-rules.js:97`
`{ key: 'notes', name: 'Notes and references', later: 'Comes later' }`, between Acknowledgments and
About the author (design 83). Design 41 once drew it as "[N] sources named in the text (approximate)".
The roadmap "Next" lists it as one of the owner's options.

## 2. "Verify: no source" and how claims link to sources
- One rule, for numbers only: `generate/lib/numbers.ts` (copy in `js/text-checks.js`).
  - `markUnsourced` adds ` [Verify: no source]` after a sentence whose number is not in the
    Brief, Research or outline (section_write, section_improve, part_improve).
  - `unsourcedNumbers` makes the "Verify" lists for the other stages.
  - 0023: the SQL text cut keeps the marker whole; section findings may carry `unsourced` (1 to 10 numbers).
- **Nothing ties a claim to a source.** No source id is stored in the text or in any table. A number
  counts as sourced if it appears anywhere in the joined Brief + Research text (`knownText`).
- Source naming is approximate:
  - `section_write` tells the AI to name a source "the way its `<citation>` does".
  - `namedSources` (`section_write.ts:291`) matches the citation lead or its surname in the text.
  - 07 `sourcesNamed` (`qc-rules.js:397`) matches surnames or 3-word title runs (approximate on
    purpose). It drives the "N sources named" chip and "SOURCES NAMED IN THE TEXT".
- `[S3]`-style labels are stripped everywhere: `SOURCE_LABEL` (`section_write.ts:449`,
  `text-checks.js:222`), and Export strips them too (`export-rules.js:117`).

## 3. The text format
No note syntax anywhere. `md-grammar.js` knows headings, lists, quotes, `[text](url)`, bold, italic.
One sample through the real builders:

```
input : Habits stick after 66 days[^1], says Lally [1] and ^[Lally 2010, p. 3].
Print : Habits stick after 66 days\[^1\], says Lally \[1\] and ^\[Lally 2010, p. 3\].   (escaped, prints as typed)
EPUB  : …days[^1], says Lally [1] and ^[Lally 2010, p. 3].                               (text as typed)
DOCX  : one plain TextRun with the same characters
MD    : unchanged (strip removes only Verify marks and [S#] labels)
Editor: <p>…[^1]…</p><p>[^1]: Lally, P. (2010).</p>   (a definition line is a normal paragraph)
06 checks: only the "number" row (66), no note awareness
```

The Print fixture `typst-cases.js:31` "footnote brackets" pins `[1]` → `\[1\]` (part of the fingerprint).

## 4. Engines
- **Typst**: `#footnote[...]` with `numbering` and `footnote.entry` (separator, gap, indent).
  Context7 served the current Typst docs, not 0.14.2-specific ones. No built-in endnote found:
  a notes list at the end of a chapter or the book would be built by hand (counter + state).
  Not checked: a short probe through our pinned typst.ts 0.7.0 would confirm.
- **docx 9.5.1**: footnotes supported (`new Document({ footnotes: { 1: { children: [...] } } })` +
  `new FootnoteReferenceRun(1)`). Confirmed `FootnoteReferenceRun` and `Footnotes` in the cached
  9.5.1 bundle (`tests/browser/.cache/docx-9.5.1.js`).
- **EPUB 3**: `<a epub:type="noteref">` and `<aside epub:type="footnote|endnote">`. Our docs record one
  KDP rule: "Footnote links bi-directional" (GQ6JQ7FM6C72HE4X, `2026-11-23-e13-3-plan.md:76`).
  Kindle pop-up note behavior is not confirmed in our docs.
- **`epub-check.js`**: the `contents` check already requires every internal `<a href>` in the book's
  files to land on a file and an id (`:309-311`), so a broken note or back link fails the export.
  It does not check `epub:type` values for notes; the EPUBCheck 5.4.0 test runner would.

## 5. Book parts slot
- None. `book_parts.kind` allows exactly 8 kinds (0035 `book_parts_kind_check`, `part_kind_ord`).
  Notes is only the 08 `later` stub.
- Adding it needs migration 0040:
  - the new kind and `part_kind_ord`;
  - the new-book parts trigger and a backfill;
  - `part_file_list`;
  - `format_key` and `epub_key`: **they do not include `research_sources` today**, so a citation edit
    would not mark the Print PDF or EPUB as changed until they do;
  - `export_json`, `format_json`;
  - `qc_rule_ok` for any new 07 rule (must equal `RULES` in `qc-rules.js`, `limits-parity.test.js`).
- `qc_inputs_key` already hashes the sources.
- Print fingerprint: `FINGERPRINT` holds if the part is off by default and old text is untouched.
  `FINGERPRINT_PARTS` covers "every part on", so it is rebased on purpose. Any inline `[^n]` syntax
  changes `blocks()`; `[1]` must stay literal.

## 6. 07 Quality Control
Group 2 "Sources" (`qc-rules.js:616-632`): `verify_mark`, `number_no_source`, `source_not_named`,
plus the `sourcesNamed` list. New checks fit there (note marker with no note, unused note, a named
citation missing from References). Group 1 already handles parts that are on but empty or not Final
(`part_empty`, `part_not_final`).

## 7. AI stages that write text
None produce or keep citations.
- **section_write** (`section_write.ts:193-196`): "Never invent a study, a statistic, a quote, a name…";
  "name it the way its `<citation>` does"; **"Never write a reference mark such as [S3] or [1]."**
- **section_improve**: keeps Verify marks; never adds a number, study, quote or name.
- **part_draft**: Brief, positioning, voice and chapters only; new names or numbers are dropped
  (draftNewFacts drop rule).
- **part_improve**: reads Research only as the known numbers, never as prompt text.

## 8. KDP rules our docs confirm
- Kindle: footnote links both ways; no links to other ebook stores (Hyperlink Guidelines, read Nov 23).
  `kindle-warnings.js` already warns about store links.
- Print: no KDP footnote rule in our docs. Our own 07 rule `web_link` ("Paperback readers cannot
  click it") matters for URLs in a References list.
- Still to read from KDP: pop-up notes, and print rules on notes and URLs.

## 9. Risks and size
**Cheap: Option A, a References part at the back built from 02 sources.**
- Prints `citation` as typed, for the named sources (reuse `sourcesNamed`) or all sources.
- No new syntax, no AI change; fingerprint safe while the part is off.
- Touches: migration 0040 (kind, keys with sources, JSON readers, trigger or backfill);
  `format-rules.js` (the row); `book.typ` + `md2typst.js`; `epub.js` (one more file, nav and NCX entries);
  `export-build.js` (DOCX) and the Markdown export; tests `part-cases`, `typst-cases`, epub and
  epubcheck, limits-parity; one design (live 08 row and the page look).
- Size: about one E17-sized Part set, much smaller than E17.

**Costly: Option B, real inline notes (`[^n]` or footnotes tied to a source).**
- New grammar in all 4 builders and the editor (`markdown-lite.js`); `blocks()` change, fingerprint risk.
- section_write and improve prompts (they forbid `[1]` today), `SOURCE_LABEL` change, deno tests,
  generate redeploy.
- A claim-to-source link that does not exist yet (ids in the text or a new table).
- New 07 rules, maybe 06 Checks rows, new designs for 06 and 08.
- Hand-built Typst endnotes; EPUB note and back-link pairs; the DOCX `footnotes` map.

**Costly either way:** proper bibliography fields (author, year, publisher, URL) mean a migration on
`research_sources` and a 02 form redesign; today it is one free-text citation.

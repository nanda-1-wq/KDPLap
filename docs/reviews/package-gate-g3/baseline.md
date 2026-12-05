# PACKAGE gate G3 · Part 0 baseline (Dec 3, 2026)

Branch `claude/package-g3` from main `5969dba`. No app code change. Every later Part compares to this file.
The check set S, its commands and the G2 notes 1 to 12 stay as in `docs/reviews/package-gate-g2/baseline.md`.

## 1. Check set S (vs G2 Part 6)

| Check | G2 Part 6 | G3 Part 0 |
|---|---|---|
| stock (Deno, + `deno check`) | 150 | 150, check exit 0 |
| cover helpers + golden | 1,824 + golden ok | 1,824 + "cover-golden.json matches the design" |
| format helpers (+ md-grammar) | 139 | 139 |
| epub helpers | 66 | 66 |
| export helpers | 39 | 39 |
| generate (Deno, + `deno check`) | 468 | 468, check exit 0 |
| SQL (port 55433) | 3,494 | 3,494 pass, 0 fail |
| print fingerprint | `6c329ff7…` = baseline | same, = baseline |
| parts fingerprint | `5979bce3…` = saved | same, = saved; file list 9 changed (8/17 unchanged) |
| hashes lines 1-67 | total `200fbb6c…bf8e3` | byte-equal (`cmp`, lines 1-68) |
| EPUBCheck 5.4.0, 24 golden | 0/0/0/0/0 | 0/0/0/0/0; our 3 checks pass on all 24 |
| browser sweep | 134 files, 5,331 | 134 files, 5,331, 0 real fail (per suite = G2 Part 6; only the known `delete/t-dialog.js` FAIL label, note 1); no flake |

## 2. G3 hash tool (`hashes.mjs`)

`deno run --allow-read docs/reviews/package-gate-g3/hashes.mjs` = the G2 tool unchanged for sections 1 to 3,
plus section 4 from `tests/fixtures/export-g3-cases.js` (include "final", every part). Output: lines 1-67 = G2,
line 68 = the G2 total line (both byte-equal to the G2 output), lines 69-74 = section 4, then `total g3` and
`total all`. Two runs (minutes apart): byte-identical (76 lines). Compare a later Part with
`head -68 | cmp` against G2 and `sed -n 69,74p` against section 4 below.

```
b6ca4fdad7a846e66e8aa734564d5482b2aedbf717e657487a55baf85fb711ef  g3/control-chars.docx (24 entries)
0f14f1229488a8276e42890079f8db58c4fc18f420f52c9e53f633ce6ac9242e  g3/control-chars.md
6e4061b9e4e872016a2d9a575f0a9897430c5c186388a706e57940b1a0ae718b  g3/quotes-links.docx (24 entries)
d4ea5bdc23f7b2bd676514ab6834217a5bf8167593281ee0c082b0f267bee36a  g3/quotes-links.md
543b6d607d0adb10c50ffe8d2a60c8ed8367e209287b2c255063fb478a016384  g3/md-titles.docx (24 entries)
17cb4bafecb0e5f6be2759dd902677dc804dc3876223f375d609af76aba0a2e3  g3/md-titles.md
total g3 711fcd5f18e584de3ae270de2d90e98f64c8eb9a39a443432d930df6d5fb203d  (6 files)
total all c68b901a8cab20ef82624d2eac71defd5daf86055d6ee43541f83a7d2ee92675  (73 files)
```

## 3. Allowed-change lists (scratch `scan.mjs`, Part 0)

Method: the 67 builds re-made one by one (every hash = its G2 line), then per line (a) K18: a string `toDocx`
writes holds a CONTROL or XML_BAD character, plus a simulation (every model string cleaned: hash changes?);
(b) K19: a body text holds a QUOTE line or a LINK match with SAFE_URL; (c) K21: a title the Markdown prints
holds an `mdText` character, plus a simulation (`toMarkdown` patched with `mdText`). EPUB lines: in no list.

| Part | Allowed to change (of 67) | Section 4 |
|---|---|---|
| 1 · K18 | **2**: 37 `docx/unicode-emoji-all.docx`, 39 `docx/unicode-emoji-final.docx` (plan expected none: see note 1) | `g3/control-chars.docx` |
| 3 · K19 | **11**: 25, 27 `docx/classic-chapter-all/final`, 29, 31 `docx/no-pen-no-subtitle-all/final`, 33, 35 `docx/print-options-all/final`, 41, 43 `docx/links-all/final`, 45, 47 `docx/lists-quotes-all/final`, 66 `all-parts/all-parts.docx` | `g3/quotes-links.docx` |
| 7 · K21 | **4**: 38, 40 `md/unicode-emoji-all/final.md` (pen name "-"), 50, 52 `md/hostile-all/final.md` (title, subtitle, pen name, chapter 1) | `g3/md-titles.md` |
| all others | none of 67 | none |

The three lists do not overlap. `g3/md-titles.docx`, `g3/control-chars.md`, `g3/quotes-links.md` are in no
list: they stay equal in every Part.

Notes:
1. K18: the golden book `unicode-emoji` already carries `U+0001 U+0007 U+0085 U+009F U+D800 U+FFFF` in one
   section text. Today `word/document.xml` of both DOCX lines holds `U+0001 U+0007 U+0085 U+009F U+FFFF` raw
   (the lone surrogate comes out as U+FFFD). So the golden DOCX is itself one Word calls corrupt, and K18
   changes lines 37 and 39 (simulation: both change).
2. K19: SAFE_URL (as Print, `md2typst.js:79`) accepts 5 links the EPUB refuses (REAL_WEB, REAL_MAIL):
   `https:///nohost`, `https://exa<mple.com`, `https://.com`, `mailto:nobody`, `mailto:a@b` (in `links`). The
   list is the same either way (lines 41, 43 have other safe links). The Part 3 plan says SAFE_URL.
3. K21: the pen name also prints in the copyright line (`R.copyright`), raw, in `unicode-emoji`, `hostile`,
   `md-titles`. Not in the plan's K21 field list. The line list is the same either way.
4. `tests/fixtures/export-g3-cases.js` also holds U+0000 (the DOCX STAR placeholder) in the title and the
   text: the plan's K18 rule "strip before the STAR step" needs it. Plan list: U+000B, U+0001, U+007F, U+0085,
   U+FFFE, lone surrogate; added U+0000, U+FFFF, a lone low surrogate.

## 4. Owner answers to STOP 0 (Dec 3, 2026)

1. K18 (Part 1) may change lines 37 and 39 (`docx/unicode-emoji-all.docx`, `docx/unicode-emoji-final.docx`:
   the golden DOCX is corrupt today) plus `g3/control-chars.docx`. Every other line of the 76 stays byte-equal.
2. K19 (Part 3): DOCX links use the EPUB rule (SAFE_URL plus REAL_WEB / REAL_MAIL). In Part 3, REAL_WEB,
   REAL_MAIL and LABEL move into `js/shared/md-grammar.js` as is; EPUB hashes and EPUBCheck stay equal;
   the names in `md-grammar.test.js` are updated.
3. K21 (Part 7): the pen name in the Markdown copyright line is escaped too.
4. The extra K18 fixture characters (note 4: U+0000, U+FFFF, a lone low surrogate) stay.

## 5. Notes for later Parts

- Part 3: export-build.js runs on app/dashboard.html too; if the DOCX reads kdpMdGrammar, dashboard.html must load js/shared/md-grammar.js (C5 grep).
- Part 2b: 0039 sha256 8dbb2695c193249d53d42118fff3838a71927bb3147c0a13636fe0cd7e4de20f; not applied (Part 14). Later client Part: supabase.js:1978 comment '(0030 cover_key)' -> 0039.
- Part 3: K33 (later, low): DOCX bold holding an *italic* span shows its stars (inlineRuns bold rule); named difference in tests/docx-parity.test.js. G2 hashes.mjs kept as the G2 record (not updated).
- Part 4: K7 measured, no fix (owner). 12 calls rows 433-444, $0.064, 0 features, 1 soft author fact (in the blurb body; author lines clean). Kept: export 4cc2a0b6 on a5224e83 (Part 14). Later low item: 6/12 blurbs 1-7 words over the length range. G4: read a blurb on a book with a real bio.
- Part 11: K34 (later, low): writes to a left 09 editor with no live check, no throw: editor.js:165 start() (E.uid after getSession), images.js takePdf :289-292, placePdf :314-315, pasteNow :338/343/347. Same guard pattern as K32 (save the editor, check live()).
- Part 13 (later, low; owner Dec 5, not fixed in G3, L2 first): Security L1 col() #RRGGBB check · L2 mailto query allowlist (subject, body, cc, bcc) for EPUB + DOCX · L3 deno.lock per function

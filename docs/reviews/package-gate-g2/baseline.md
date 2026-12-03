# PACKAGE gate G2 · Part 0 baseline (Dec 3, 2026)

Branch `claude/package-g2` from main `1f5d3a2`. No code change. Every later Part compares to this file:
every count and hash equal, or each difference named and shown to be test-only.

Tools: Deno 2.9.7, Node 25.1.0, OpenJDK 21.0.12.1, playwright-cli 0.1.21, Postgres 18 (port 55433).

## 1. Check set S

| # | Check | Command | Result |
|---|---|---|---|
| 1 | stock (Deno) | `deno check supabase/functions/stock/index.ts && deno test --allow-read=supabase/functions supabase/functions/stock/` | 150 pass, 0 fail |
| 1 | cover helpers | `deno test --allow-read tests/cover-*.test.js` | 1,826 pass, 0 fail |
| 1 | cover golden | `deno run --allow-read tools/cover-golden.mjs --check` | "cover-golden.json matches the design" |
| 1 | format helpers | `deno test --allow-read tests/format-typst.test.js tests/font-cmap.test.js tests/pdf-check.test.js tests/format-rules.test.js` | 135 pass, 0 fail |
| 1 | epub helpers | `deno test --allow-read tests/epub-check.test.js tests/epub-parity.test.js tests/format-epub.test.js` | 66 pass, 0 fail |
| 1 | export helpers | `deno test --allow-read tests/export-rules.test.js tests/export-build.test.js` | 39 pass, 0 fail |
| 1 | generate (Deno) | `deno check supabase/functions/generate/index.ts && deno test --allow-read=supabase/functions/generate supabase/functions/generate/` | 468 pass, 0 fail (new count, first taken here) |
| 2 | SQL | `KDP_PG_PORT=55433 KDP_PG_DATA=<scratch>/kdplab-pg supabase/tests/sql/run.sh` | 3,494 pass, 0 fail |
| 3 | print proof | `deno run --allow-read tools/print-fingerprint.mjs` | both fingerprints equal (§2) |
| 4 | output hashes | `deno run --allow-read docs/reviews/package-gate-g2/hashes.mjs` | 67 files, total `200fbb6c…bf8e3` (§3) |
| 5 | EPUBCheck 5.4.0 | `EPUB_OUT=<scratch> node tools/epubcheck.mjs --golden` | 24 files: 0 fatal, 0 errors, 0 warnings, 0 infos, 0 usages; our 3 checks pass on all 24 |
| 6 | browser sweep | `tests/browser/run.sh <suite> <t*.js>`, 134 files, two lanes (cover / the rest) | 5,320 pass, 0 real fail (§4) |

All Deno and SQL counts equal the G1 baseline (`docs/reviews/package-gate-g1.md` §2).

## 2. Print fingerprints

- fingerprint: `6c329ff722167bd4fa4d89f9061a12c89b3e71360b6f160b950269e4a6044cdd` (242,300 chars) = baseline
- parts fingerprint: `5979bce35dd32a70bb104f201e62a8ab497cb22fb00038b52b2da1f07bd78d17` (2,594,448 chars,
  9 part sets x 96 builds) = saved value
- File list: 10/17 unchanged vs `docs/reviews/e17-print-before.sha`. The 7 changed (on purpose since E17, as in G1):
  `js/format/md2typst.js`, `js/format/book.typ`, `js/format/font-cmap.js`, `js/format-rules.js`, `js/export-rules.js`,
  `js/export-build.js`, `tools/print-fingerprint.mjs`. Unchanged: `droplet.typ`, `files.js`, `engine.js`,
  `engine-worker.js`, `typst-run.js`, `pdf-check.js`, `markdown-lite.js`, `js/cover/zip.js`,
  `tests/browser/format/golden-group-a.json`, `tests/fixtures/typst-cases.js`.
  Later Parts will add `droplet.typ` (Part 1), `md2typst.js` (3b) and the tool (3a, 3b) to this list: each one named.

## 3. Output hashes (`hashes.mjs`)

What it builds, in memory, with the app's own code (writes nothing):
- the 24 golden EPUBs of `tests/fixtures/epub-books.js` (fixed `now`), as `tools/epubcheck.mjs golden()`;
- the DOCX and the Markdown of each of the 10 distinct fixture books of the golden set, include "all" and "final";
- the all-parts book (`tests/fixtures/part-cases.js`), EPUB, DOCX and Markdown, as `tools/e17-samples.mjs`.

24 + 1 EPUB, 21 DOCX, 21 Markdown = 67 files. A DOCX is hashed per zip entry (24 entries each, name + text),
with the `dcterms:created` and `dcterms:modified` values in `docProps/core.xml` masked.

Proofs:
- **Two runs, same hashes.** Run 1 and run 2 (3 s apart) gave byte-identical output (`cmp`), total
  `200fbb6c31acf433bbeb54e35a7f79c80929445c0b8e56581b0ee04cd80bf8e3`.
- **The mask is needed.** A probe built the same DOCX twice, 2 s apart: raw `core.xml` dates were
  `2026-12-03T08:31:49.409Z` then `2026-12-03T08:31:51.536Z`. Masked, the hashes match.
- **Cross-check, EPUB.** The 24 `.epub` files EPUBCheck built (`tools/epubcheck.mjs --golden`) have the same
  sha256 as the 24 `epub/` lines below.
- **Cross-check, all parts.** `all-parts.epub` and `all-parts.md` equal the tracked
  `docs/reviews/e17-part2/e17-all-parts.epub` and `.md` (fa5b4ed).

Equal hashes in the list are expected, not a fault: the EPUB ignores print-only settings (`print-options` =
`sections-off`) and `classic-chapter` = `sections-on` (same settings); fixtures with no draft section give the same
file for "all" and "final"; the Markdown has no page size (`print-options` = `classic-chapter`).

```
3e0f84acb30c43e2b4e504f3c377a40a0e3804cdc7ccfd2102ada5c8f415f848  epub/classic-chapter.epub
9f68e372e62a61988cd5b2b19efad1885909e683e94d7e46cf7b578111dc9f25  epub/classic-number.epub
eb313f146d62fdb122ad557a64984e30f14d124fbcf624586929085da7160201  epub/classic-none.epub
525b5f1c444442eadc3b2ea29c81c1eb2f98c4015ad2ab31921705c374774dc7  epub/modern-chapter.epub
36bccbb69d4e7c5cad4ec4942356b0a1fe32dafe28810a37ce07612a2de3d156  epub/modern-number.epub
d00dec3e800cd41dadf7dd718d2a96b39bfea398cebe4cc48bc6a7a804988e53  epub/modern-none.epub
d63a446ca07a90f083a06b74012e633a4a532674ba5c90699174ee20df479373  epub/clean-chapter.epub
62f15bc4eb076affdf593776a08f07582625ff3c38cb933bac4fa5be05572094  epub/clean-number.epub
520716be0cd86e2bb3f366361cc8bf5a71843cdf9603326ed96b1f1d9c8f9379  epub/clean-none.epub
de6f67cdf98b082b9f145ec74ac63e76f7c883361c2569d3965ce88234d854d2  epub/warm-chapter.epub
6b4e2f448038195f88de50ed300d804173d92ced3b35c9e6327cc22217dd41b4  epub/warm-number.epub
dff29003cd82b4ac2e25288a682193bd57763ba12c7bf350632f873f2be0a249  epub/warm-none.epub
3e0f84acb30c43e2b4e504f3c377a40a0e3804cdc7ccfd2102ada5c8f415f848  epub/sections-on.epub
42abab163a9ee49d566aa5a4274c6e9dd87cd43f0fac3df80ceb91d0736b707d  epub/sections-off.epub
f85a8b2acb2d378bbd85071df05117e66a82b09f8e9c6e4480d9d4adeea45bb5  epub/parts-off.epub
d93f6ad92be9b0360f79438d485ec7681014fbed0ec18037b8908060d5e3bcba  epub/no-pen-no-subtitle.epub
42abab163a9ee49d566aa5a4274c6e9dd87cd43f0fac3df80ceb91d0736b707d  epub/print-options.epub
813eb5952b4bd39366b75642ab0b6696c4bed0f3179019f76b8c485fc896b4bd  epub/unicode-emoji.epub
534687755af510a6b8c508e675688737e7786a9eca9befd98dcc44f70c6b8531  epub/links.epub
be0e9ac4292437c7bbffaa45032e6abd97757efb29ba18ac9725f1b1e3a5d8af  epub/lists-quotes.epub
bc1b0c9289067e0ce91e771c490e2af676dee5db238bf2b67258408794577c7e  epub/hostile.epub
e25f7c082701dd27f568645f2be63b3f69a6d979409725812105506fcc9105a6  epub/headings-untitled.epub
1fbc81524f1d143e1ba5aed7080eed836d989e367a804cf969602cff8088da20  epub/format-chars.epub
644d41faaf8044f0ad37cb4898314a0323819645130f282d2f5723e3156ccc52  epub/long-200.epub
63ea7431b1e863ac2851405c0b3a1121ebc0d20fcf43aeb92549480741b0483e  docx/classic-chapter-all.docx (24 entries)
abccf8c0c5a7de61f115d4cb9ede5e6f0ecca58e199d7c995ae75319d5593e33  md/classic-chapter-all.md
db7846a8f94f52697e64710121fd7da00b6965e1230294f379c08333eda57582  docx/classic-chapter-final.docx (24 entries)
07f999474fc82cb9410efe41bc184db8472581ab93474e9f2f9410096679ff81  md/classic-chapter-final.md
614ccb09a3c3050a7d8ec7f19c7a0aba17d83bf49371a139dac18a59b176d0c6  docx/no-pen-no-subtitle-all.docx (24 entries)
c7b090a39583fe4ba9e60e63374bdb16cd47fa4a7c3e6b5745e7bc8106bca385  md/no-pen-no-subtitle-all.md
8cf3622eefc7670c312160861638d083e9c94c0cc85f4d147ea7116c89a50390  docx/no-pen-no-subtitle-final.docx (24 entries)
8a23da87ed78bb16cd997b06793a4cbc54b68d3be53ad1ca4591edb31309688e  md/no-pen-no-subtitle-final.md
3ee68ceba399fa978de4f7e03499e1ef0b8c699d1cbc29695f0c5299826df714  docx/print-options-all.docx (24 entries)
abccf8c0c5a7de61f115d4cb9ede5e6f0ecca58e199d7c995ae75319d5593e33  md/print-options-all.md
15c27b4e755903eb738e99173699a284cbcebcabc3e354815494fe8ab1bc4aad  docx/print-options-final.docx (24 entries)
07f999474fc82cb9410efe41bc184db8472581ab93474e9f2f9410096679ff81  md/print-options-final.md
3099ea0f60f9dc85554722ce7a2be408fef92e884a09aa2a7eae74afd774ec3a  docx/unicode-emoji-all.docx (24 entries)
24ec992186814fc91fe7e24cff3685a3d0876ee69d41e2a0878f8adbe58e96fc  md/unicode-emoji-all.md
3099ea0f60f9dc85554722ce7a2be408fef92e884a09aa2a7eae74afd774ec3a  docx/unicode-emoji-final.docx (24 entries)
24ec992186814fc91fe7e24cff3685a3d0876ee69d41e2a0878f8adbe58e96fc  md/unicode-emoji-final.md
657cd4ad030e01331cf07e8418b2c0b43c6c75ab5ec039be1bb099fd82c89553  docx/links-all.docx (24 entries)
c1ba7f7a8d9e10b0a76a6cec9666d020a368b2cae6fec9c3677df7f99f26d87b  md/links-all.md
657cd4ad030e01331cf07e8418b2c0b43c6c75ab5ec039be1bb099fd82c89553  docx/links-final.docx (24 entries)
c1ba7f7a8d9e10b0a76a6cec9666d020a368b2cae6fec9c3677df7f99f26d87b  md/links-final.md
8c4604784afec7465da52db48c8b18297a745f1c142d31f83b6ef9bd2145f536  docx/lists-quotes-all.docx (24 entries)
a2a72a0b7e68dac3fb68ece4fa2063abaf7eb89e7a2f8686ea0d47482c884b4b  md/lists-quotes-all.md
8c4604784afec7465da52db48c8b18297a745f1c142d31f83b6ef9bd2145f536  docx/lists-quotes-final.docx (24 entries)
a2a72a0b7e68dac3fb68ece4fa2063abaf7eb89e7a2f8686ea0d47482c884b4b  md/lists-quotes-final.md
6bc4b5df26e7366cd4c9a99fcbdd625e87c9e34eb9ae9e891f74ac1b92661421  docx/hostile-all.docx (24 entries)
b829a7914d63652e960b96ab94c771ad67d36c0086a2b74bf08c9937c22daa48  md/hostile-all.md
6bc4b5df26e7366cd4c9a99fcbdd625e87c9e34eb9ae9e891f74ac1b92661421  docx/hostile-final.docx (24 entries)
b829a7914d63652e960b96ab94c771ad67d36c0086a2b74bf08c9937c22daa48  md/hostile-final.md
4c00ceb25c1e2cc7f293acb4cdc23758e4a2e56a4dd4b17db56c16ee92365af7  docx/headings-untitled-all.docx (24 entries)
b5300408726cc6f6d9beaf066179a2a0f169a4f29d6162b3f938c45f1052312c  md/headings-untitled-all.md
4c00ceb25c1e2cc7f293acb4cdc23758e4a2e56a4dd4b17db56c16ee92365af7  docx/headings-untitled-final.docx (24 entries)
b5300408726cc6f6d9beaf066179a2a0f169a4f29d6162b3f938c45f1052312c  md/headings-untitled-final.md
ee9c02123d71cfc25a05c3251775777c9bfa8530c755f3ac4fc261cd4cc90922  docx/format-chars-all.docx (24 entries)
90963b81318fc2370c254c6545d7a95683a70f81b96caee6ebebd885c5c7d0c3  md/format-chars-all.md
ee9c02123d71cfc25a05c3251775777c9bfa8530c755f3ac4fc261cd4cc90922  docx/format-chars-final.docx (24 entries)
90963b81318fc2370c254c6545d7a95683a70f81b96caee6ebebd885c5c7d0c3  md/format-chars-final.md
25eb646692edada1c47a64a0dd7c5cfb57b7c700538506f4b6ddf21983f2822d  docx/long-200-all.docx (24 entries)
f6249e43107cb31182baee9755b6b8a3b6a28547a844e067325b0d3340ff7cb3  md/long-200-all.md
25eb646692edada1c47a64a0dd7c5cfb57b7c700538506f4b6ddf21983f2822d  docx/long-200-final.docx (24 entries)
f6249e43107cb31182baee9755b6b8a3b6a28547a844e067325b0d3340ff7cb3  md/long-200-final.md
37386837672bc66a88602a23d297b27a4bf35ca20969c09d7be3c62443fd7982  all-parts/all-parts.epub
d5dc7d854e1329573a3d3e31f624ab08fcb057af6df083a3f5bfe85e3792dd79  all-parts/all-parts.docx (24 entries)
68c009112315612f0e70ad7e041ebde4ef7ed15413d20dd031ef9727eb541238  all-parts/all-parts.md
total 200fbb6c31acf433bbeb54e35a7f79c80929445c0b8e56581b0ee04cd80bf8e3  (67 files)
```

## 4. Browser sweep

Every `tests/browser/<suite>/t*.js` through `run.sh`. Not run, by decision (plan): `t-shots*`, `t-safari*`, every
`.mjs` (`*-real.mjs`, `t-cdn`, `t-fallback`, `t-parts`, `t-safari`). `cover/t-export-real.js` **runs**: it is mocked
through `run.sh` (no network) and the G1 baseline counted it (39 cover files, 1,935).
Counted: lines starting `PASS`; bad = `FAIL`, `ERR` or `PAGEERR` lines, or no PASS line.

| Suite | Files | Pass | Fail |
|---|---|---|---|
| books | 3 | 84 | 0 |
| brief | 9 | 175 | 0 |
| cover | 39 | 1,935 | 0 |
| delete | 1 | 1 | 0 (see note 1) |
| export | 3 | 101 | 0 |
| format | 17 | 601 | 0 |
| outline | 7 | 235 | 0 |
| pen | 1 | 9 | 0 |
| positioning | 6 | 159 | 0 |
| qc | 11 | 524 | 0 |
| research | 4 | 77 | 0 |
| settings | 2 | 91 | 0 |
| title | 4 | 75 | 0 |
| write | 27 | 1,253 | 0 (see note 2) |
| **all** | **134** | **5,320** | **0** |

Package total: format 601 + export 101 + cover 1,935 = **2,637**, equal to G1.

1. `delete/t-dialog.js` prints a case named `FAIL: [...]` (the dialog's list when the count read fails), then
   `PASS delete dialog list`. The counter's FAIL pattern catches the label; it is not a failure. Expect it in
   every sweep.
2. **Flaky:** `write/t-e18-draft.js`, check "Use this: the editor shows the line" (`:363`) failed once in the
   sweep (84 pass, 1 fail; it runs beside the cover lane). Alone, rerun twice: 85 pass, 0 fail both times. The
   check reads `[data-editor]` right after the card closes, with no wait. Counted as 85 above. Test-only; not
   in G2 scope.
3. Part 2: makeCanvas OffscreenCanvas path no longer reached (all callers pass true); later low item.
4. Part 3a: the K30 spy block is copied in 3 browser tests; later: one shared test helper.
5. Part 3b: edit tools can decode `\u` escapes into raw characters; check code lines stay ASCII after each edit.
6. Part 4a: screenshot noise = 2 anti-aliasing spots (dialog backdrop corner, dark Print segment) + Settings mock
   clock; setupE11() overrides an earlier route. Probe hashes (box + spacing) are the reliable compare. Later (v3):
   design pass to snap off-scale spacing to the scale.
7. Part 4b: K27 limited to the 26 on-scale values (owner, option A). 205 off-scale px stay raw in cover.css; they
   go to the v3 design pass (snap to scale) with note 6. 2 of the 26 are popover positions (`.cv-pop-shape` left,
   `.cv-pop-more` right, 16 px): they stay raw too (popover positions out), so 24 changed.
8. Part 4b: test-only page error (1 of 6 runs): CV.quiet() sets E.saver = null, a later online event reaches
   E.saver.retry() at js/cover/editor.js:745. Later: make the test helper safe (or guard the online handler).
9. Part 5a: K15 limited to the Kindle warnings (owner, B1). Kindle build/paint (33 shared names) and full screen
   (12, writes full) not split: they share live state (kb, kp, full, mode). Real split = v3 state refactor.
10. Part 5a: cover/t-palettes.js:15 'Forest's swatches' failed once in the two-lane sweep (colors read empty), 19/19
    alone twice; test-only, reads computed style right after the click with no wait (like note 2).
11. Part 5b: K29 limited to the blurb dialog (owner A). Keys (26 names, page-level listeners read live E) not split;
    v3 state refactor.
12. Part 5b found K32 (G3): withFace (js/cover/editor.js:831-838) sets E.fontBusy after its await with no live check;
    leaving 09 during a font load throws (old code too). G3: guard with E.live() or a saved editor.

After the cover lane: `git restore docs/reviews/e16-stop9/73-locked-1024.png` (T8). Then `git status`:
only `docs/reviews/package-gate-g1-notes.md` and `docs/reviews/package-gate-g2/` untracked, nothing modified.

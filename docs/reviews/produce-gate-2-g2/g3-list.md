# PRODUCE gate 2 G2: new items for G3 (collected for the Part 6 report)

The Part 6 report also carries the 3 E21 words/behavior items from the plan's sort table.

## From Part 5b (Dec 11, 2026)
- **I2 soft-mask bake blank (medium):** the mask group ops (beginGroup, shadingFill, endGroup) come before setGState;
  the bake keeps only the part's own paint, so the masked part bakes blank; the mask's gradient is also read as its
  own part (a blank 3713 x 2775 layer, uploaded). Fix in js/cover/import-pdf.js; t-split-smask.js.txt is its test.
  - Measured: both baked layers 0 painted pixels. Scratch diagnostic (same render as bakeOf): own op only 0 painted;
    own op + the mask's shadingFill 1,077,750 painted, alpha 243/128/13 along the middle row (the fade).
  - Fixture `tests/fixtures/split/smask.pdf` lands in G2; the test waits here as
    `docs/reviews/produce-gate-2-g2/t-split-smask.js.txt` (9 PASS, 2 FAIL today: the two I2 checks).
- **Plan count note:** the plan said 25 old PDFs in tests/fixtures/split; there are 21 (`--check` compared 23 files
  before 5b: 21 PDFs + expected.json + fixtures.sha256; 24 after). The 3 parts*.json are recorded by
  t-split-read.js, not by the fixture tool.

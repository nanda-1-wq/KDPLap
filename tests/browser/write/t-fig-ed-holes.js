// Step 06 Write (v4 Create image, Part 6b1): the three holes of STOP 6a (docs/reviews/2026-12-24-v4-figure-editor-trial.md).
//   a  the number does not go into the hidden box: the step does not happen, and the author is told
//   b  our change fails after the number went in: the box and the list agree, and older steps still undo
//   c  Undo or Redo in a held or read only section: the text does not change, and the steps work after it
// Run: tests/browser/run.sh write t-fig-ed-holes.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => c.group === '11 The three holes', log, figMore());
  return log.join('\n');
};

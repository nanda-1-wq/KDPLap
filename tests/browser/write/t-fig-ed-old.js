// Step 06 Write (v4 Create image, Part 6b1): three old bugs of the editor (the trial report, section 8), most of them in a
// section with no figure: Backspace or Delete that joins a paragraph with a Verify mark keeps every word and the mark,
// and one Undo after an answer of Improve with more than one paragraph.
// Run: tests/browser/run.sh write t-fig-ed-old.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => c.group === '12 Old bugs', log, figMore());
  return log.join('\n');
};

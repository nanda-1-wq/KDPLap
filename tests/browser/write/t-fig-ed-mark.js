// Step 06 Write (v4 Create image, Part 6b1, second round): Backspace, Delete, cut, typing, Enter and paste over a selection
// that starts in another line and ends right before a Verify mark. Both browsers lost the mark or their Undo list there,
// also in a section with no figure.
// Run: tests/browser/run.sh write t-fig-ed-mark.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => c.group === '16 Over a Verify mark', log, figMore());
  return log.join('\n');
};

// Step 06 Write (v4 Create image, Part 6b2): Save checks everything again at the press (the cases are in
// fixture-fig-edit.js). The figure was removed, undone or changed, or another one has the same words: the card stays open
// with everything in it and says why, no other figure is touched, and Save works when Undo brought the figure back.
// Run: tests/browser/run.sh write t-fig-ed-save-no-1.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c, i, all) => c.group === '19 Save is refused' && all.filter((q) => q.group === c.group).indexOf(c) < 5, log, figEdit());
  return log.join('\n');
};

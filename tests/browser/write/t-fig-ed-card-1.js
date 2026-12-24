// Step 06 Write (v4 Create image, Part 6b1): Insert from the real card, table 4b of the plan: a cursor or selected text in
// a paragraph, a list and a heading (the cases are in fixture-fig-more.js). After each Insert: one figure in the right
// place, the card closed with no question, the figure on the screen, the cursor under it, a line for the screen reader,
// the origin (AI or by hand), a draft and no new version, one Undo and one Redo.
// Run: tests/browser/run.sh write t-fig-ed-card-1.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c, i, all) => c.group === '9 Insert from the card' && all.filter((q) => q.group === c.group).indexOf(c) < 9, log, figMore());
  return log.join('\n');
};

// Step 06 Write (v4 Create image, Part 6b2): the small rules of Edit (the cases are in fixture-fig-edit.js): nothing
// changed makes no step, "made by hand" stays, 5 figures, positioning not locked, typing while the card is open, the keys
// Tab, Enter and Escape, Cancel, a figure that cannot be read, Save off without an alt text, and the numbers.
// Run: tests/browser/run.sh write t-fig-ed-small.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => c.group === '20 Edit, small rules', log, figEdit());
  return log.join('\n');
};

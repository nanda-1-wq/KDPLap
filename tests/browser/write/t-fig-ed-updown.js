// Step 06 Write (v4 Create image, Part 6b2): the Up and Down keys select a figure on their way, as Left and Right do, and
// the voice says it. In a paragraph of some lines they go through each line first (the cases are in fixture-fig-edit.js).
// Run: tests/browser/run.sh write t-fig-ed-updown.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => c.group === '21 Up and Down', log, figEdit());
  return log.join('\n');
};

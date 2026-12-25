// Step 06 Write (v4 Create image, Part 6b2): Edit through the real card, part 2 of 3 (what is checked: t-fig-ed-edit-1.js):
// timeline, tree, matrix and pyramid.
// Run: tests/browser/run.sh write t-fig-ed-edit-2.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => /^18 (timeline|tree|matrix|pyramid)$/.test(c.id), log, figEdit());
  return log.join('\n');
};

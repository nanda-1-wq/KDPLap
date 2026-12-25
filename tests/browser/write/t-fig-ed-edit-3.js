// Step 06 Write (v4 Create image, Part 6b2): Edit through the real card, part 3 of 3 (what is checked: t-fig-ed-edit-1.js):
// venn and the three infographics (bars, numbers, icons), which have no type row.
// Run: tests/browser/run.sh write t-fig-ed-edit-3.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => /^18 (venn|bars|numbers|icons)$/.test(c.id), log, figEdit());
  return log.join('\n');
};

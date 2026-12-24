// Step 06 Write (v4 Create image, Part 6b1): Backspace, Delete, Enter, typing and Select all beside and over a figure
// (fixture-fig-editor.js has the cases).
// Run: tests/browser/run.sh write t-fig-ed-keys.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => c.group === '3 Keys', log);
  return log.join('\n');
};

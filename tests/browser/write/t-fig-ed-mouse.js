// Step 06 Write (v4 Create image, Part 6b1): click, drag, double and triple click, arrows and drop around a figure
// (fixture-fig-editor.js has the cases).
// Run: tests/browser/run.sh write t-fig-ed-mouse.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => c.group === '5 Mouse', log);
  return log.join('\n');
};

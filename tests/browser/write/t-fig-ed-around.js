// Step 06 Write (v4 Create image, Part 6b1): the toolbar, Improve, a Verify mark, a second figure and an input method
// (Japanese, Arabic) around a figure (fixture-fig-editor.js has the cases).
// Run: tests/browser/run.sh write t-fig-ed-around.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => c.group === '6 Around it' || c.group === '7 Input method', log);
  return log.join('\n');
};

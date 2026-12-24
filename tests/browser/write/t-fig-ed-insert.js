// Step 06 Write (v4 Create image, Part 6b1): a figure goes into the text at every place of table 4b.
// Each case: Insert, one Undo, one Redo, a letter typed where the cursor stands. The text, the drawing, the numbers and
// the offsets are read after every action, and what is saved at the end (fixture-fig-editor.js has the cases).
// Run: tests/browser/run.sh write t-fig-ed-insert.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => c.group === '1 Insert', log);
  return log.join('\n');
};

// Step 06 Write (v4 Create image, Part 6b1): Undo and Redo of a figure between the author's own typing, from the keys and
// from the Edit menu, and autosave after every action (fixture-fig-editor.js has the cases).
// Run: tests/browser/run.sh write t-fig-ed-undo.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => c.group === '2 Undo and Redo' || c.group === '8 Autosave', log);
  return log.join('\n');
};

// Step 06 Write (v4 Create image, Part 6b2): Edit through the real card, for all 11 types (the cases are in
// fixture-fig-edit.js). A label, the caption, the alt text and the type are changed, each with Save, one Undo and one Redo.
// After each Save: only that is different, the figure still comes from the AI, the card closed with no question, the
// figure is selected and on the screen, the editor has the focus, a line for the screen reader, a draft, no new version.
// Three files, because one must end within 30 s: this one has steps, cycle and comparison.
// Run: tests/browser/run.sh write t-fig-ed-edit-1.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => /^18 (steps|cycle|comparison)$/.test(c.id), log, figEdit());
  return log.join('\n');
};

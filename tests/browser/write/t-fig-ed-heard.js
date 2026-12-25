// Step 06 Write (v4 Create image, Part 6b2): two small points (the cases are in fixture-fig-edit.js).
// A refused Insert or Save is always the last thing that a screen reader hears, also right after a number with no source
// was typed and when 02 Research comes late. And the menu's Improve actions are off on a selection with a figure.
// Run: tests/browser/run.sh write t-fig-ed-heard.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => /^(22|23) /.test(c.group), log, figEdit());
  return log.join('\n');
};

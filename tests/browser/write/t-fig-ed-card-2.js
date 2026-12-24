// Step 06 Write (v4 Create image, Part 6b1): Insert from the real card, the rest of table 4b: a selected figure, an empty
// line, an empty section, no cursor. And a double click, Enter on Insert, and typing in the text while the card is open.
// Run: tests/browser/run.sh write t-fig-ed-card-2.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c, i, all) => c.group === '9 Insert from the card' && all.filter((q) => q.group === c.group).indexOf(c) >= 9, log, figMore());
  return log.join('\n');
};

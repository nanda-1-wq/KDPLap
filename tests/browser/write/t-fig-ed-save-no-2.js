// Step 06 Write (v4 Create image, Part 6b2): Save is refused, part 2 (see t-fig-ed-save-no-1.js): the section is locked in
// one of five ways or read only, the Undo step fails, or another tab saved another text while the card was open.
// Run: tests/browser/run.sh write t-fig-ed-save-no-2.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c, i, all) => c.group === '19 Save is refused' && all.filter((q) => q.group === c.group).indexOf(c) >= 5, log, figEdit());
  return log.join('\n');
};

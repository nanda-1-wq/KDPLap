// Step 06 Write (v4 Create image, Part 6b1): Insert checks everything again at the press. Each reason that refuses it: the
// card stays open with everything in it and says why, the text does not change, and Insert works when the reason is gone.
// Run: tests/browser/run.sh write t-fig-ed-refuse.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => c.group === '10 Insert is refused', log, figMore());
  return log.join('\n');
};

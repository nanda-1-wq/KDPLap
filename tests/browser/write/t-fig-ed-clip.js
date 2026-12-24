// Step 06 Write (v4 Create image, Part 6b1): cut, copy and paste of a figure, inside NicheInk, into another section and
// into another app; a hostile text in our clipboard type; a sixth figure (fixture-fig-editor.js has the cases).
// Run: tests/browser/run.sh write t-fig-ed-clip.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => c.group === '4 Clipboard', log);
  return log.join('\n');
};

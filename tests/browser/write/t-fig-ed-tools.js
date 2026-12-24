// Step 06 Write (v4 Create image, Part 6b1, second round): List and Heading over lines with a Verify mark. In Safari the
// browser's own List deleted words or the mark, and its Undo could not repair it, also in a section with no figure.
// Run: tests/browser/run.sh write t-fig-ed-tools.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => c.group === '17 Toolbar and a mark', log, figMore());
  return log.join('\n');
};

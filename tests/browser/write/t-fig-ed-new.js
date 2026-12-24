// Step 06 Write (v4 Create image, Part 6b1): the Undo steps start new when the text of the editor is another one (another
// section, Restore, the fallback of Improve), the numbers of the figures in chapters and in Introduction and Conclusion,
// and a figure whose words are markup.
// Run: tests/browser/run.sh write t-fig-ed-new.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  await T.cases((c) => /^1[345] /.test(c.group), log, figMore());
  return log.join('\n');
};

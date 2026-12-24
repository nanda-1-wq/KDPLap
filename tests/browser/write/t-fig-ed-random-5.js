// Step 06 Write (v4 Create image, Part 6b1): random actions with a fixed seed, rounds 20 to 24 (t-fig-ed-random-1.js says how).
// Run: tests/browser/run.sh write t-fig-ed-random-5.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  const t = await T.random({ rounds: 5, steps: 20, seed: 1, from: 20 });
  log.push(`${t.actions === 100 && !t.wrongText ? 'PASS' : 'FAIL'} ${t.actions} random actions, the text is right after each one`);
  log.push(`${!t.undo ? 'PASS' : 'FAIL'} Undo all the way back gives the first text (${t.presses.undo} presses)`);
  log.push(`${!t.redo ? 'PASS' : 'FAIL'} Redo all the way gives the last text (${t.presses.redo} presses)`);
  log.push(`${!t.saved ? 'PASS' : 'FAIL'} what is saved is what the editor shows`);
  return [...log, ...t.first].join('\n');
};

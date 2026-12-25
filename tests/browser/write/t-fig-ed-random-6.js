// Step 06 Write (v4 Create image, Part 6b1, second round): the random round that found the Undo that stops early (seed 7,
// round 14, 20 actions): a Backspace from a list to a paragraph with only a Verify mark in it. What is checked: see
// t-fig-ed-random-1.js. card: false keeps the list of actions of that day, so it is still the same round.
// Run: tests/browser/run.sh write t-fig-ed-random-6.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  const t = await T.random({ rounds: 1, steps: 20, seed: 7, from: 14, card: false });
  log.push(`${t.actions === 20 && !t.wrongText ? 'PASS' : 'FAIL'} seed 7, round 14: ${t.actions} random actions, the text is right after each one`);
  log.push(`${!t.undo ? 'PASS' : 'FAIL'} Undo all the way back gives the first text (${t.presses.undo} presses)`);
  log.push(`${!t.redo ? 'PASS' : 'FAIL'} Redo all the way gives the last text (${t.presses.redo} presses)`);
  log.push(`${!t.saved ? 'PASS' : 'FAIL'} what is saved is what the editor shows`);
  return [...log, ...t.first].join('\n');
};

// Step 06 Write (v4 Create image, Part 6b1): random actions with a fixed seed, then Redo all, Undo all and Redo all.
// After every action the text, the figures, the numbers and the offsets must be right, and an action that is not about
// words changes no letter. At the end Undo reaches the first text and Redo the last one, and what is saved is what the
// editor shows. The actions: typing, Enter, Backspace, Delete, over a selection, Insert, Insert from the card, Edit,
// Remove, the toolbar, Improve with two paragraphs, and Undo and Redo while the text is read only.
// Five files, 5 rounds of 20 actions each (one file must end within 30 s). A long run: tests/safari/random.mjs.
// Run: tests/browser/run.sh write t-fig-ed-random-1.js
const test = async page => {
  const log = globalThis.__log = [], T = await FIG_EDITOR.suite(page);
  const t = await T.random({ rounds: 5, steps: 20, seed: 1, from: 0 });
  log.push(`${t.actions === 100 && !t.wrongText ? 'PASS' : 'FAIL'} ${t.actions} random actions, the text is right after each one`);
  log.push(`${!t.undo ? 'PASS' : 'FAIL'} Undo all the way back gives the first text (${t.presses.undo} presses)`);
  log.push(`${!t.redo ? 'PASS' : 'FAIL'} Redo all the way gives the last text (${t.presses.redo} presses)`);
  log.push(`${!t.saved ? 'PASS' : 'FAIL'} what is saved is what the editor shows`);
  return [...log, ...t.first].join('\n');
};

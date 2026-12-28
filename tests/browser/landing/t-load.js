// The hero book of the landing page: its pictures come in groups, it moves only with the sheets it needs, and the
// first opening waits 4.5 seconds. (t-load-fail.js: failed pictures, reduced motion, the hero out of view.)
// Run: tests/browser/run.sh landing t-load.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => LP.check(out, name, !!cond, got);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const G = ['O', 'F0', 'F1', 'F2', 'C'], g = Object.fromEntries(['end', ...G].map((n) => [n, LP.group(n)]));
  let o, b;

  // 1. The order of the groups, and the times of the first and the second opening
  o = await LP.open(page, { hold: G.map((n) => g[n][0]) });
  await o.settle();
  ok('first: the 5 stills and the 6 sheets of O, nothing else of the book', same(o.asked.filter((f) => !/^app-/.test(f)).filter((f, i, a) => a.indexOf(f) === i).sort(), [...g.end, ...g.O].sort()), o.asked);
  for (const [i, n] of G.entries()) {
    const next = G[i + 1];
    ok(`${n} is held back: ${next ? next + ' does not start' : 'it is the last one'}`, !next || !g[next].some((f) => o.count(f)), o.asked);
    o.release([g[n][0]]); await o.has(n); await o.settle();
    if (next) ok(`${n} is there: ${next} starts`, g[next].every((f) => o.count(f) === 1), o.asked);
  }
  ok('no sheet is asked for twice', G.every((n) => g[n].every((f) => o.count(f) === 1)), o.asked);
  await o.run(4300); b = await o.book();
  ok('4.3 s: still closed, the button says Open the book', b.phase === 'closed' && b.label === 'Open the book' && b.light === 0, b);
  await o.run(300); b = await o.book();
  ok('4.6 s: it opens by itself', b.phase === 'O' && b.label === 'Close the book' && b.light === 1, b);
  await o.reach('closed', 24000);
  await o.run(1100); const early = await o.phase(); await o.run(300);
  ok('second round: closed for 1.3 s, as in the design', early === 'closed' && (await o.phase()) === 'O', [early, await o.phase()]);
  ok('no error on the page', !o.errs.length, o.errs);
  await o.close();

  // 2. A click before 4.5 s; pause before 4.5 s
  o = await LP.open(page); await o.has('C');
  await o.run(1000); await o.click(); await o.run(48); b = await o.book();
  ok('a click after 1 s opens it at once', b.phase === 'O' && b.label === 'Close the book', b);
  await o.close();
  o = await LP.open(page); await o.has('C');
  await o.run(3000); await o.pause(); await o.run(9000);
  ok('Pause after 3 s: it stays closed', (await o.phase()) === 'closed');
  await o.pause(); await o.run(1300); const wait = await o.phase(); await o.run(300);
  ok('Play: the other 1.5 s, then it opens', wait === 'closed' && (await o.phase()) === 'O', [wait, await o.phase()]);
  await o.close();

  // 3. Late opening pictures
  o = await LP.open(page, { hold: [g.O[5]] }); await o.settle();
  await o.run(7000); b = await o.book();
  ok('O is late: after 7 s the book is closed, whole and quiet', b.phase === 'closed' && b.whole && b.label === 'Open the book', b);
  o.release(); await o.has('O'); await o.run(48);
  ok('it opens as soon as they are there', (await o.phase()) === 'O', await o.phase());
  await o.close();
  o = await LP.open(page, { hold: [g.O[5]] }); await o.settle();
  await o.run(500); await o.click(); await o.run(32); b = await o.book();
  ok('a click while O is missing: the button and the light answer at once, the book is whole', b.label === 'Close the book' && b.light === 1 && b.phase === 'closed' && b.whole, b);
  o.release(); await o.has('O'); await o.run(48);
  ok('it opens as soon as they are there, before 4.5 s', (await o.phase()) === 'O', await o.phase());
  await o.close();
  o = await LP.open(page, { hold: [g.O[5]] }); await o.settle();
  await o.run(500); await o.click(); await o.run(500); await o.click(); await o.run(32); const off = (await o.book()).label;
  await o.click(); await o.run(32); await o.pause(); b = await o.book();
  o.release(); await o.has('O'); await o.run(6000);
  ok('two clicks take it back; Pause takes a waiting click back too', off === 'Open the book' && b.label === 'Open the book' && (await o.phase()) === 'closed', [off, b]);
  await o.close();

  // 4. F1 is held back: the book stays open and still, then goes on
  o = await LP.open(page, { hold: [g.F1[2]] }); await o.has('F0');
  ok('F1 is held: it goes on to pages 3 and 4', (await o.reach('spread1', 15000)) >= 0, await o.phase());
  await o.run(3000); b = await o.book(); await o.run(5000); const later = await o.book();
  ok('it stays open there, whole, with no change in the picture', later.phase === 'spread' && later.pages === 1 && later.whole && later.px === b.px && later.label === 'Close the book', later);
  ok('F2 and C did not start', ![...g.F2, ...g.C].some((f) => o.count(f)), o.asked);
  o.release(); await o.has('F1'); await o.run(48);
  ok('F1 is there: the page turns', (await o.phase()) === 'F1', await o.phase());
  await o.close();

  // 5. A click to close after 3 turns while C is missing
  o = await LP.open(page, { hold: [g.C[1]] }); await o.has('F2');
  await o.reach('spread3', 24000); await o.run(6000); b = await o.book();
  ok('C is held: after 3 turns it stays open and whole', b.phase === 'spread' && b.pages === 3 && b.whole, b);
  await o.click(); b = await o.book();
  ok('a click: the button says Open the book at once', b.label === 'Open the book' && b.light === 0, b);
  const way = []; let empty = 0;
  for (let i = 0; i < 160; i++) { await o.run(32); b = await o.book(); const n = b.phase === 'F' || b.phase === 'spread' ? b.phase + b.pages : b.phase; if (way[way.length - 1] !== n) way.push(n); if (!b.whole) empty++; if (n === 'closed') break; }
  ok('the pages turn back one by one, then the cover closes; never an empty frame', same(way.filter((n) => !/^spread/.test(n)), ['F2', 'F1', 'F0', 'O', 'closed']) && !empty, [way, empty]);
  ok('no error on the page', !o.errs.length, o.errs);
  await o.close();
  return out.join('\n');
};

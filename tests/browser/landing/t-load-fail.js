// The hero book of the landing page when a picture fails, with reduced motion, and while the hero is out of view.
// Run: tests/browser/run.sh landing t-load-fail.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => LP.check(out, name, !!cond, got);
  const G = ['O', 'F0', 'F1', 'F2', 'C'], g = Object.fromEntries(['end', ...G].map((n) => [n, LP.group(n)]));
  const none = (o, ...n) => !n.flatMap((x) => g[x]).some((f) => o.count(f));
  let o, b;

  // 1. One sheet of F0 fails one time
  o = await LP.open(page, { fail: { [g.F0[1]]: 1 } }); await o.has('O'); await o.settle();
  ok('F0 fails: F1 does not start', o.count(g.F0[1]) === 1 && none(o, 'F1'), o.asked);
  await o.run(7800); b = await o.book();
  ok('the book opens, then stays open and whole; it is not asked for again yet', b.phase === 'spread' && b.pages === 0 && b.whole && o.count(g.F0[1]) === 1, b);
  await o.run(400); await o.has('F0');
  ok('8 s later: only the failed sheet is asked for again', o.count(g.F0[1]) === 2 && o.count(g.F0[0]) === 1 && o.count(g.F0[2]) === 1, o.asked);
  await o.run(2600);
  ok('and the book goes on', /^(F0|spread1)$/.test(await o.phase()), await o.phase());
  await o.close();

  // 2. A sheet of F0 fails for good
  o = await LP.open(page, { fail: { [g.F0[1]]: 9 } }); await o.has('O'); await o.settle();
  await o.run(7600); await o.skip(1000); await o.settle(); await o.run(3000); await o.skip(20000); await o.settle(); await o.run(1000); b = await o.book();
  ok('it fails two times: no third time, open, whole, still', o.count(g.F0[1]) === 2 && none(o, 'F1') && b.phase === 'spread' && b.whole, [o.count(g.F0[1]), b]);
  await o.click(); await o.run(2600); b = await o.book();
  ok('a click still closes it', b.phase === 'closed' && b.label === 'Open the book' && b.whole, b);
  await o.close();

  // 3. O fails for good; one still fails for good
  o = await LP.open(page, { fail: { [g.O[2]]: 9 } }); await o.until(() => window.__book().end && window.__book().failed.O); await o.run(6000); b = await o.book();
  ok('O fails: the book stays closed and whole', b.phase === 'closed' && b.whole && b.label === 'Open the book', b);
  await o.click(); await o.run(32); b = await o.book(); await o.click(); await o.run(32); const shut = await o.book();
  ok('a click opens it without motion, the next one closes it', b.phase === 'spread' && b.whole && b.label === 'Close the book' && shut.phase === 'closed' && shut.whole && shut.label === 'Open the book', [b, shut]);
  await o.close();
  o = await LP.open(page, { fail: { [g.end[1]]: 9 } }); await o.has('O'); await o.until(() => window.__book().failed.end); await o.run(1000);
  await o.click(); await o.run(500); await o.skip(8000); await o.settle(); await o.skip(20000); await o.settle(); await o.run(500); b = await o.book();
  ok('a still fails two times: the closed book stays, the button says so', o.count(g.end[1]) === 2 && b.phase === 'closed' && b.whole && b.label === 'Open the book' && !o.errs.length, [o.count(g.end[1]), b, o.errs]);
  await o.close();

  // 4. Reduced motion, and a change of the setting while the page is open
  o = await LP.open(page, { reduced: true }); await o.has('end'); await o.settle(); await o.run(6000); b = await o.book();
  ok('reduced motion: the stills only, the book is open', none(o, ...G) && b.phase === 'spread' && b.whole && b.label === 'Close the book', [o.asked, b]);
  await o.click(); await o.run(32); const c1 = await o.book(); await o.click(); await o.run(32);
  ok('a click closes and opens it without motion', c1.phase === 'closed' && c1.whole && (await o.phase()) === 'spread0', c1);
  o.hold([g.O[3]]); await o.p.emulateMedia({ reducedMotion: 'no-preference' }); await o.settle(); await o.run(3000); b = await o.book();
  ok('motion goes on: O is asked for, the book stays whole', g.O.every((f) => o.count(f) === 1) && none(o, 'F0') && b.phase === 'spread' && b.whole, b);
  o.release(); await o.has('F0'); await o.run(100);
  ok('the pages turn when they are there', (await o.phase()) === 'F0', await o.phase());
  await o.p.emulateMedia({ reducedMotion: 'reduce' }); await o.run(100); b = await o.book();
  ok('motion goes off again: open and still', b.phase === 'spread' && b.whole && !o.errs.length, [b, o.errs]);
  await o.close();

  // 5. The book's pictures come 3 at a time; the ones that wait stay behind while the hero is out of view
  o = await LP.open(page, { hold: [...g.end.slice(1), ...g.O] }); await o.settle();
  const on = () => [...g.end.slice(1), ...g.O].filter((f) => o.count(f)); // the first still is the poster too
  const first = on().length;
  ok('3 at a time, the stills before the opening', first >= 2 && first <= 3 && !g.O.some((f) => o.count(f)), on());
  await o.scroll('#pricing'); o.release(on()); await o.settle();
  ok('out of view: the ones that wait do not start', on().length === first, on());
  await o.scroll(null, 0); await o.settle();
  ok('back in view: the next 3', on().length === first + 3, on());
  o.release(); await o.has('O');
  ok('all are there in the end, each asked for once', on().length === 10 && on().every((f) => o.count(f) === 1), o.asked);
  await o.close();

  // 6. The hero is out of view between two groups
  o = await LP.open(page, { hold: [g.F0[0]] }); await o.has('O'); await o.settle();
  await o.scroll('#pricing'); o.release([g.F0[0]]); await o.has('F0'); await o.settle(); await o.run(5000); await o.settle();
  ok('out of view: F0 comes to its end, F1 does not start', none(o, 'F1'), o.asked);
  await o.scroll(null, 0); await o.has('F1');
  ok('back in view: F1 starts', g.F1.every((f) => o.count(f) === 1), o.asked);
  await o.close();
  return out.join('\n');
};

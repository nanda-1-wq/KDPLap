// PACKAGE G3 Part 5 (K11): a print engine worker that dies while the engine loads. load() ends the
// dead worker (as buildSource does), so Try again starts a new one and builds. The first worker
// script is a stand-in (route, first request only); every later worker gets the real engine.
const test = async page => {
  const { log, ok } = FM.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 1100 });
  const D = () => page.evaluate(() => { const x = window.kdpBookSteps[8]._debug(); return { eng: x.eng.state, build: x.build.state, starts: x.engine ? x.engine.stats.workerStarts : -1, crashes: x.engine ? x.engine.stats.crashes : -1 }; });
  // After Try again: the pages, or the error box again. Neither in 20 s = it hangs.
  const settle = () => page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return (x.build.state === 'ready' && !!document.querySelector('.fmt-page canvas')) || x.eng.state === 'error'; }, null, { timeout: 20000 }).then(() => true, () => false);

  const CASES = [
    // Dies before ready: it stops as it starts, so 'ready' is never posted.
    ['dies before ready', 'self.close(); throw new Error("test: the engine died before ready");'],
    // Dies after ready: 'ready' is posted, the first call (load) kills it; it never answers again.
    ['dies after ready', 'self.postMessage({ type: "ready" }); self.onmessage = () => { self.onmessage = null; self.close(); throw new Error("test: the engine died after ready"); };']
  ];
  for (const [name, body] of CASES) {
    let served = 0;
    await page.route('**/js/format/engine-worker.js', (r) => (++served === 1 ? r.fulfill({ body, contentType: 'application/javascript' }) : r.fallback()));
    await FM.open(page);
    await page.waitForSelector('[data-fmt-state].is-danger', { timeout: 15000 });
    let d = await D();
    ok(d.eng === 'error' && d.starts === 1, `${name}: the engine error box (${JSON.stringify(d)})`);
    await page.click('[data-fmt-retry-engine]');
    const settled = await settle();
    d = await D();
    ok(settled, `${name}: Try again does not hang (${JSON.stringify(d)})`);
    ok(d.build === 'ready' && d.eng === 'ready', `${name}: Try again builds the pages (${JSON.stringify(d)})`);
    ok(d.starts === 2 && served === 2, `${name}: Try again starts a new worker (starts ${d.starts}, worker script served ${served})`);
    await page.unroute('**/js/format/engine-worker.js');
  }
  if (st.calls.some((c) => c.startsWith('ERR'))) log.push('FAIL mock error: ' + st.calls.filter((c) => c.startsWith('ERR')).join(' | '));
  return log.join('\n');
};

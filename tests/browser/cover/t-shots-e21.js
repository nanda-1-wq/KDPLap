// E21 STOP 5 compare shots (designs 93, 93b, 93c): the Split cover panel at 1287 × 728 and at 900 × 728: A idle,
// C the summary (ticked), D imported (the green line and the toast), and each 93c state: 1 reading, 2 before the tick,
// 3, 7, 8 the errors (4-6 gone in E21.1), 9 making, 10 the confirm, 11 picture not saved. Each shot checks that the step is one screen high
// (no page scroll, no sideways scroll). Files go to docs/reviews/e21-stop5/. Never in a sweep: it writes images.
globalThis.__withFonts = true;
const test = async page => {
  const { log, ok } = CV.log();
  const st = globalThis.__store;
  const OUT = SHOTS.replace(/tests\/browser\/shots\/cover$/, 'docs/reviews/e21-stop5');
  const E = (f, a) => page.evaluate(f, a);
  const settle = () => page.waitForFunction(() => { const S = window.kdpBookSteps[9]._debug().split; return S.st !== 'reading' && S.st !== 'making'; }, null, { timeout: 40000 });
  const give = (n) => E(async (n) => {
    const f = new File([await (await fetch(`/tests/fixtures/split/${n}`, { cache: 'no-store' })).arrayBuffer()], n === 'A.pdf' ? 'cover.pdf' : n, { type: 'application/pdf' });
    const dt = new DataTransfer(); dt.items.add(f);
    const i = document.querySelector('[data-split-file]'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true }));
  }, n);
  const blur = () => E(() => document.activeElement && document.activeElement.blur());
  let W = 1287, H = 728;
  const shot = async (name, keepFocus) => {
    await E(() => document.fonts.ready);
    if (!keepFocus) await blur();
    await page.waitForTimeout(500);
    const one = await E(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, ih: innerHeight, iw: innerWidth }));
    ok(one.h === H && one.w <= W, `${name}: one screen high (${one.w} × ${one.h} in ${one.iw} × ${one.ih})`);
    await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 30000 });
    log.push(`SHOT ${OUT}/${name}.png`);
  };
  const open = async (design) => {
    globalThis.__modes = {};
    await CV.open(page, { design });
    await page.click('[data-tool="split"]');
    await page.waitForSelector('[data-split-choose]');
  };
  const hold = () => E(() => {
    const T = window.kdpTypstRun, real = window.__realLoad || T.loadPdfjs;
    window.__realLoad = real;
    T.loadPdfjs = async () => {
      const lib = await real(), o = Object.create(lib);
      Object.defineProperty(o, 'getDocument', { value: (opts) => { const t = lib.getDocument(opts), p = t.promise; Object.defineProperty(t, 'promise', { value: new Promise((res, rej) => { p.then(() => {}, rej); }), configurable: true }); return t; } });
      return o;
    };
  });
  const unhold = () => E(() => { if (window.__realLoad) window.kdpTypstRun.loadPdfjs = window.__realLoad; });

  for (const [w, tag] of [[1287, '1287'], [900, '900']]) {
    W = w;
    await page.setViewportSize({ width: W, height: H });
    // A · idle
    await open('band');
    await shot(`93-A-idle-${tag}`);
    // 1 · reading
    await hold();
    await give('A.pdf');
    await page.waitForFunction(() => window.kdpBookSteps[9]._debug().split.st === 'reading');
    await shot(`93c-1-reading-${tag}`);
    await page.click('[data-split-cancel]');
    await unhold();
    // 2 · before the tick, C · ticked
    await give('A.pdf'); await settle();
    await shot(`93c-2-before-tick-${tag}`);
    await page.click('[data-split-rights]');
    await shot(`93b-C-summary-${tag}`);
    await E(() => { const p = document.querySelector('[data-panel]'); p.scrollTop = 0; });
    await shot(`93b-C-summary-top-${tag}`);
    // 10 · confirm
    await page.click('[data-split-import]');
    await shot(`93c-10-confirm-${tag}`, true);
    // 9 · making (the uploads held)
    globalThis.__modes.uploadSlow = 3000;
    await page.click('[data-split-ask-go]');
    await page.waitForFunction(() => window.kdpBookSteps[9]._debug().split.st === 'making');
    await shot(`93c-9-making-${tag}`);
    await settle();
    globalThis.__modes.uploadSlow = 0;
    // D · imported (the toast shows 6 s)
    await shot(`93b-D-imported-${tag}`);
    // 11 · picture not saved
    await open('band');
    await give('A.pdf'); await settle();
    await page.click('[data-split-rights]');
    globalThis.__modes.uploadFail = 1;
    await page.click('[data-split-import]');
    await page.click('[data-split-ask-go]');
    await settle();
    await shot(`93c-11-picture-${tag}`);
    globalThis.__modes.uploadFail = 0;
    // 3, 7, 8 · errors (at 1287 only; E21.1 Part 2: errors 4 pages, 5 trim and 6 bleed are notes now, design 93d,
    // shot by t-shots-e21-1.js; their old PNGs stay in e21-stop5 as history)
    const errs = tag === '1287' ? [['3-not-pdf', 'neg-not-pdf.pdf'], ['7-broken', 'neg-broken.pdf'], ['8-empty', 'neg-empty.pdf']] : [];
    await open('band');
    for (const [k, f] of errs) { await give(f); await settle(); await shot(`93c-${k}-${tag}`); }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  ok(CV.mockErrors().length === 0, `no mock errors${CV.mockErrors().length ? ': ' + CV.mockErrors().join(' | ') : ''}`);
  return log.join('\n');
};

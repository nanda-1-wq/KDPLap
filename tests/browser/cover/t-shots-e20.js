// E20 STOP 3 compare shots (designs 92 and 92b): the Layouts panel at 1287 × 728 with Suggest a cover idle, with 3
// ideas (top, and scrolled to Try again), and each 92b state: 1 loading, 2 not locked, 3 offline, 4 fewer than 3,
// 5 none left, 6 wrong form, 7 AI down, 8 the confirm, 9 the applied toast. Each shot checks that the step is one
// screen high (no page scroll, no sideways scroll). Files go to docs/reviews/e20-stop3/. Never in a sweep: it
// writes tracked images.
globalThis.__withFonts = true;
const test = async page => {
  const { log, ok } = CV.log();
  const W = 1287, H = 728;
  await page.setViewportSize({ width: W, height: H });
  const st = globalThis.__store;
  const ctx = page.context();
  await ctx.setOffline(false);
  const OUT = SHOTS.replace(/tests\/browser\/shots\/cover$/, 'docs/reviews/e20-stop3');
  const E = (f, a) => page.evaluate(f, a);
  const done = (want) => page.waitForFunction((w) => window.kdpBookSteps[9]._debug().sug.st === w, want, { timeout: 15000 });
  const blur = () => E(() => document.activeElement && document.activeElement.blur());
  const fresh = () => { globalThis.__modes = {}; st.gen = []; st.sug = null; st.book.unlocked = false; st.assets = []; st.files = {}; };
  const open = async () => {
    await CV.open(page, { design: 'band' });
    await page.click('[data-tool="layouts"]');
    await page.waitForFunction(() => window.kdpBookSteps[9]._debug().lay.fonts === true, null, { timeout: 20000 });
  };
  const shot = async (name, keepFocus) => {
    await E(() => document.fonts.ready);
    await page.waitForFunction(() => [...document.querySelectorAll('canvas[data-sug-mini]')].every((c) => c.dataset.drawn === '1'), null, { timeout: 15000 });
    if (!keepFocus) await blur();
    await page.waitForTimeout(500);
    const one = await E(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, ih: innerHeight, iw: innerWidth }));
    ok(one.h === H && one.w <= W, `${name}: one screen high (${one.w} × ${one.h} in ${one.iw} × ${one.ih})`);
    await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 30000 });
    log.push(`SHOT ${OUT}/${name}.png`);
  };
  // A real uploaded photo (PIC, as t-my), so the cover draws it: a second copy of it and the spine text are added.
  const addOwn = async () => {
    await PIC.make(page, 'p', { w: 1600, h: 1200 });
    await PIC.ready(page);
    await PIC.pick(page, 'p');
    await PIC.idle(page);
    await E(() => {
      const x = window.kdpBookSteps[9]._debug(), C = window.kdpCover;
      const pic = x.cover.layers.find((l) => l.type === 'image');
      let id = C.model.nextId(x.cover.layers);
      x.cover.layers = x.cover.layers.concat([Object.assign({}, pic, { id: id++, x: pic.x + 40, y: pic.y + 40, w: pic.w / 2, h: pic.h / 2 })],
        [C.model.textLayer(id++, { src: 'spine', text: 'MICRO STUDY HABITS', x: 380, y: 100, w: 300, size: 8 })]);
      x.view_.sync();
    });
    await page.click('[data-tool="layouts"]');
    await page.waitForFunction(() => window.kdpBookSteps[9]._debug().lay.fonts === true, null, { timeout: 20000 });
  };

  // 92 A · idle.
  fresh(); await open();
  await shot('92a-idle-1287');
  // 92b 1 · loading.
  globalThis.__modes.genSlow = 4000;
  await page.click('[data-sug-go]');
  await page.waitForSelector('[data-sug-skel]');
  await shot('92b-1-loading-1287', true);
  await done('ok');
  globalThis.__modes.genSlow = 0;
  // 92 B · 3 ideas (the top), and the panel scrolled to Try again.
  await shot('92b-ideas-1287');
  await page.$eval('[data-panel]', (p) => { p.scrollTop = p.querySelector('.cv-sug-foot').offsetTop - 420; });
  await shot('92b-ideas-scrolled-1287');
  await page.$eval('[data-panel]', (p) => { p.scrollTop = 0; });
  // 92b 4 · fewer than 3.
  st.sug = [FIX.ideas[0], FIX.ideas[1], Object.assign({}, FIX.ideas[2], { font: 'Comic Sans' })];
  await page.click('[data-sug-go]'); await done('ok');
  await page.$eval('[data-panel]', (p) => { p.scrollTop = p.querySelector('.cv-sug-foot').offsetTop - 420; });
  await shot('92b-4-fewer-1287');
  await page.$eval('[data-panel]', (p) => { p.scrollTop = 0; });
  // 92b 5 · none left.
  st.sug = FIX.ideas.map((x) => Object.assign({}, x, { font: 'Comic Sans' }));
  await page.click('[data-sug-go]'); await done('none');
  await shot('92b-5-none-1287');
  // 92b 6 · wrong form; 7 · AI down.
  st.sug = null;
  Object.assign(globalThis.__modes, { genFail: 1, genCode: 'ai_bad_shape' });
  await page.click('[data-sug-btn]'); await done('shape');
  await shot('92b-6-wrong-form-1287');
  Object.assign(globalThis.__modes, { genFail: 1, genCode: 'ai_unavailable' });
  await page.click('[data-sug-btn]'); await done('down');
  await shot('92b-7-ai-down-1287');
  // 92b 8 · the confirm; 9 · the applied toast.
  st.assets = []; st.files = {};
  await addOwn();
  await page.click('[data-sug-btn]'); await done('ok');
  await page.click('[data-sug-use="0"]');
  await page.waitForSelector('[data-sug-ask]');
  await shot('92b-8-confirm-1287', true);
  await page.click('[data-sug-ask-go]');
  await page.waitForFunction(() => window.kdpBookSteps[9]._debug().cover.layout === 'stack', null, { timeout: 10000 });
  await shot('92b-9-applied-1287');
  await CV.settled(page);
  // 92b 3 · offline.
  fresh(); await open();
  await ctx.setOffline(true);
  await page.waitForFunction(() => /You are offline\. Ideas need a connection\./.test(document.querySelector('[data-sug]').innerText), null, { timeout: 5000 });
  await shot('92b-3-offline-1287');
  await ctx.setOffline(false);
  await page.waitForTimeout(500);
  // 92b 2 · not locked.
  st.book.unlocked = true;
  await open();
  await shot('92b-2-not-locked-1287');
  st.book.unlocked = false;

  await CV.quiet(page);
  return log.join('\n');
};

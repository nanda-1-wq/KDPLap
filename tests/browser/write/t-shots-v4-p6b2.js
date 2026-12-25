// v4 Create image, Part 6b2 (pictures, never in a sweep): one sheet, docs/reviews/v4-create-image/part6b2/sheet.png.
// S8 beside design 100b at 1440, 1287 x 728 and 900, Compare with a new alt text and a new type, the Improve menu on a
// selection with a figure, and the toolbar at 1440 before and after a selection. The book is made up (the suite's mock).
// Run: tests/browser/run.sh write t-shots-v4-p6b2.js
const test = async page => {
  const log = globalThis.__log = [];
  const OUT = SHOTS.replace(/tests\/browser\/shots\/write$/, 'docs/reviews/v4-create-image/part6b2');
  const st = globalThis.__store, h = figHelpers(page), { g } = h, pic = {};
  const shot = async (name, o = {}) => { pic[name] = (await page.screenshot({ type: 'jpeg', quality: 90, ...o })).toString('base64'); };
  await page.setViewportSize({ width: 1440, height: 900 });
  await h.open(W1, st.s42);
  const enc = (f, o = {}) => g(([x, y]) => kdpFigures.encode({ ...x, ...y }, 'a'), [f, o]);
  const steps = await enc(FIG_STEPS), bars = await enc(FIG_TYPES.bars);
  const [a, b, ...rest] = FIG_TEXT.split('\n\n'), T = (...x) => [a, b, ...x, ...rest].join('\n\n');

  for (const [w, ht] of [[1440, 900], [1287, 728], [900, 900]]) {
    await page.setViewportSize({ width: w, height: ht });
    await h.text(T(steps));
    await g(() => { const f = document.querySelector('[data-editor] [data-fig]'); f.scrollIntoView({ block: 'center' }); kdpFigureElement.selectFigure(f); f.shadowRoot.querySelector('[data-act="edit"]').click(); });
    await h.waitState('card');
    await h.drawn();
    await page.fill(h.at('items', 0), 'Sit up tall');
    await h.settle();
    await shot(`s8-${w}`);
    await page.click('[data-fig-cancel]');
    await h.answer('Close');
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  st.addVersion(st.s42, T(steps, bars), 'manual');
  await h.text(T(await enc(FIG_STEPS, { type: 'cycle' }), await enc(FIG_TYPES.bars, { alt: 'Bars for three weeks: 5, 10 and 15 minutes a day.' })));
  await page.click('[data-tab="versions"]');
  await page.click('[data-compare]');
  await h.until(() => document.querySelector('[data-cmp-figs]'));
  await shot('compare');
  await page.click('.wr-cmp [data-close]');

  await h.text(T(steps));
  await h.select('First you sit', 'Turn it around');
  await page.click('[data-imp-open]');
  await page.waitForSelector('[data-imp-menu]');
  await shot('menu');
  await page.keyboard.press('Escape');

  await h.text(FIG_TEXT);
  const clip = await g(() => { const r = document.querySelector('.wr-card').getBoundingClientRect(); return { x: r.left, y: r.top - 8, width: r.width, height: 240 }; });
  await shot('bar-before', { clip });
  await h.select('First you sit');
  await shot('bar-after', { clip });

  await page.goto('http://127.0.0.1:5500/design/screens/100b-06-create-image-result.html', { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const el = await page.evaluateHandle(() => { const k = [...document.querySelectorAll('.k')].find((e) => e.textContent.includes('S8')); return k ? k.closest('.card') || k.parentElement : null; });
  pic.design = (await el.asElement().screenshot({ type: 'jpeg', quality: 90 })).toString('base64');

  const img = (n, t) => `<div><p>${t}</p><img src="data:image/jpeg;base64,${pic[n]}"></div>`;
  await page.setViewportSize({ width: 2008, height: 1000 });
  await page.setContent(`<style>body{margin:0;padding:24px;width:1960px;font:15px "IBM Plex Sans",sans-serif;background:#fff}h1{font-size:22px;margin:0}h2{font-size:18px;margin:26px 0 8px}.r{display:grid;gap:16px;align-items:start}img{max-width:100%;border:1px solid #bbb}p{margin:0 0 4px;color:#555}</style>
    <h1>v4 Create image, Part 6b2</h1>
    <h2>1 Edit a figure (S8)</h2><div class="r" style="grid-template-columns:400px 560px 540px 412px">${img('design', 'Design 100b S8')}${img('s8-1440', 'App 1440')}${img('s8-1287', 'App 1287 x 728')}${img('s8-900', 'App 900')}</div>
    <div class="r" style="grid-template-columns:1fr 1fr"><div><h2>2 Compare: a new type and a new alt text</h2>${img('compare', '1440')}</div><div><h2>3 Improve is off on a selection with a figure</h2>${img('menu', '1440')}</div></div>
    <h2>4 The toolbar keeps its height (1440)</h2><div class="r" style="grid-template-columns:1fr 1fr">${img('bar-before', 'No selection')}${img('bar-after', 'Text is selected')}</div>`);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 15000 });
  const bad = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).length);
  const all = await page.screenshot({ path: `${OUT}/sheet.png`, fullPage: true });
  log.push(`${bad ? 'FAIL' : 'PASS'} sheet: ${all.length} bytes, ${bad} pictures missing`);
  return log.join('\n');
};

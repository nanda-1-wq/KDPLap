// v4 Create image, Part 8b (never in a sweep; not a check): the real screens of 08's Kindle preview with figures, for the
// owner, and the times. Mock data only (the made-up book of design 41), real fonts. The files go to
// docs/reviews/v4-create-image/part8b/:
//   1-kindle-types.png    every screen that holds a figure, all 11 types, text size M
//   2-comparison-sml.png  a Comparison of 4 columns and 6 rows with long real words, at S, M and L
//   5-kindle-*.png        08 in Kindle mode at 1440, 1287 x 728 and 900
//   INFO                  the first and the repeated preview with 50 and 200 figures (no two the same), and what is kept
// Run: tests/browser/run.sh format t-shots-v4-p8b.js
globalThis.__withFonts = true;
const test = async page => {
  const { log, ok } = FM.log();
  const st = globalThis.__store, s21 = st.chapters[2].sections[0];
  const OUT = SHOTS.replace(/tests\/browser\/shots\/format$/, 'docs/reviews/v4-create-image/part8b');
  st.book.pen_name = 'Sample Author';
  const ready = () => page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return x.kb.state === 'ready' && x.kp && x.kp.state().ready && !document.querySelector('.kp-frame.is-next'); }, null, { timeout: 25000 });
  const fonts = async () => {
    await page.evaluate(async () => { await document.fonts.ready; for (const f of document.querySelectorAll('.kp-frame')) { try { await f.contentDocument.fonts.ready; } catch (e) { /* loading again */ } } });
    await page.waitForTimeout(400);
  };
  const kindle = async () => { await FM.open(page); await page.click('[data-fmt-mode="kindle"]'); await ready(); await fonts(); };
  /** The screens of the shown frame that hold a part of a figure. */
  const screens = () => page.evaluate(() => {
    const f = document.querySelector('.kp-frame:not(.is-next)'), d = f.contentDocument, W = f.contentWindow.innerWidth, left = d.scrollingElement.scrollLeft, out = new Set();
    for (const g of d.querySelectorAll('figure')) for (const r of g.getClientRects()) out.add(Math.floor((r.left + left + 1) / W));
    return [...out].sort((a, b) => a - b);
  });
  const go = async (n) => { await page.evaluate((i) => window.kdpBookSteps[8]._debug().kp.goTo(i), n); await page.waitForTimeout(150); };
  const device = async () => (await (await page.$('[data-kp-dev]')).screenshot({ timeout: 20000 })).toString('base64');
  async function sheet(name, title, rows, width) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://127.0.0.1:5500/robots.txt');
    await page.evaluate(({ title, rows }) => {
      document.documentElement.style.background = '#ececea';
      document.body.style.cssText = 'margin:24px;font:14px/1.4 system-ui,sans-serif;color:#222';
      document.body.replaceChildren(Object.assign(document.createElement('h1'), { textContent: title, style: 'font-size:18px;margin:0 0 16px' }));
      for (const r of rows) {
        document.body.append(Object.assign(document.createElement('p'), { textContent: r.name, style: 'margin:16px 0 8px' }));
        const row = Object.assign(document.createElement('div'), { style: 'display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start' });
        for (const b of r.shots) row.append(Object.assign(document.createElement('img'), { src: `data:image/png;base64,${b}` }));
        document.body.append(row);
      }
      return Promise.all([...document.images].map((i) => i.decode()));
    }, { title, rows });
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true, timeout: 30000 });
    log.push(`PASS ${name}: ${rows.map((r) => r.shots.length).join(' + ')} screens`);
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await FM.open(page);
  await page.addScriptTag({ url: '/tests/fixtures/figure-sheet.js' });
  const made = await page.evaluate(() => {
    const L = figureSheet.LONG, enc = (f) => kdpFigures.encode(f, 'm'), of = (t) => figureSheet.NORMAL.find((f) => f.type === t);
    const head = ['', 'Your old plan', 'Your new evening plan', 'What changes for you'];
    const side = ['When you study', 'Where you study', 'How long it takes', 'After a bad week', 'Who keeps you going'];
    return { all: figureSheet.NORMAL.map(enc), wide: enc({ ...of('comparison'), items: [head, ...side.map((s, r) => [s, L[r], L[r + 4], L[r + 7]])], caption: 'Your old plan and your new evening plan', alt: 'A table of two plans.' }),
      n50: figureSheet.many(50).map(enc), n200: figureSheet.many(200).map(enc) };
  });

  /* 5 and 1. */
  FIG.put(s21, ...made.all);
  for (const [w, h] of [[900, 900], [1287, 728], [1440, 1000]]) {
    await page.setViewportSize({ width: w, height: h });
    await kindle();
    await go((await screens())[0]);
    await page.mouse.move(5, 5);
    await fonts();
    if (w === 900) await page.evaluate(() => document.querySelector('[data-kp-dev]').scrollIntoView({ block: 'center' }));   // one column: the preview is under the settings
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${OUT}/5-kindle-${w}${h === 728 ? 'x728' : ''}.png`, timeout: 30000 });
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `5-kindle ${w} x ${h}: no sideways scroll`);
  }
  const types = [];
  for (const n of await screens()) { await go(n); types.push(await device()); }

  /* 2. */
  FIG.put(s21, made.wide);
  await kindle();
  const rows = [];
  for (const size of ['s', 'm', 'l']) {
    await page.click(`[data-kp-sizes] [data-kp-size="${size}"]`);
    await page.waitForTimeout(300);
    const shots = [];
    for (const n of await screens()) { await go(n); shots.push(await device()); }
    const t = await page.evaluate(() => {
      const f = document.querySelector('.kp-frame:not(.is-next)'), d = f.contentDocument, x = d.querySelector('table'), cells = [...x.querySelectorAll('th,td')];
      const col = Math.min(...[...x.querySelectorAll('tr:first-child > *')].map((c) => c.getBoundingClientRect().width));
      return { screen: f.contentWindow.innerWidth, table: Math.round(Math.max(...[...x.getClientRects()].map((r) => r.width))), narrowest: Math.round(col), over: cells.filter((c) => c.scrollWidth > c.clientWidth + 1).length, font: d.defaultView.getComputedStyle(cells[5]).fontSize };
    });
    rows.push({ name: `${size.toUpperCase()}: ${shots.length} screens. The table is ${t.table} px wide on a screen of ${t.screen} px; the narrowest column ${t.narrowest} px; letters ${t.font}; cells with words that stick out: ${t.over}`, shots });
    log.push(`INFO ${rows[rows.length - 1].name}`);
  }

  /* The times: the first preview, another style and back (nothing drawn again). */
  for (const n of ['n50', 'n200']) {
    FIG.put(s21, ...made[n]);
    await kindle();
    const ms = () => page.evaluate(() => { const x = window.kdpBookSteps[8]._debug(), r = (v) => Math.round(v); return { pictures: r(x.kb.ms.pictures), made: x.kb.ms.made, build: r(x.kb.ms.build), all: r(x.kb.ms.first), screens: x.kp.state().screens, kept: kdpFigurePictures.kept() }; });
    const first = await ms();
    await page.click('.fmt-style:has(input[value="modern"])'); await page.waitForTimeout(500); await ready();
    const other = await ms();
    await page.click('.fmt-style:has(input[value="classic"])'); await page.waitForTimeout(500); await ready();
    log.push(`INFO ${n}: first ${JSON.stringify(first)}; another style ${JSON.stringify(other)}; back ${JSON.stringify(await ms())}`);
  }
  await sheet('1-kindle-types', "1. All 11 types in 08's Kindle preview, a phone, text size M, Classic", [{ name: 'Real screens', shots: types }], 1500);
  await sheet('2-comparison-sml', '2. A Comparison of 4 columns and 6 rows with long words, at S, M and L', rows, 1500);
  return log.join('\n');
};

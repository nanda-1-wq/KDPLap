// v4 Create image, Part 7 (pictures, never in a sweep): one sheet, docs/reviews/v4-create-image/part7/sheet.png.
// The rows of 07 beside design 100c S12 at 1440, 1287 x 728 and 900, a row marked as OK, 06 after "Open in 06", and the
// AI question of 10 with its hint. The book is made up (the suite's mock).
// Run: tests/browser/run.sh metadata t-shots-v4-p7.js, then tests/browser/run.sh qc t-shots-v4-p7.js
const test = async page => {
  const { log } = QC.log();
  const OUT = SHOTS.replace(/tests\/browser\/shots\/qc$/, 'docs/reviews/v4-create-image/part7');
  const st = globalThis.__store, pic = {};
  const shot = async (name, o = {}) => { pic[name] = `data:image/jpeg;base64,${(await page.screenshot({ type: 'jpeg', quality: 90, ...o })).toString('base64')}`; };
  await page.setViewportSize({ width: 1440, height: 900 });
  st.clean();
  st.book.pen_name = 'Ana Example';
  await QC.open7(page);
  const T = (o) => QC.token(page, o);
  const good = await T({ items: ['Sit tall', 'Lift your shoulders', 'Roll them back'], caption: 'Shoulder rolls in three steps' });
  const add = (n, ...tokens) => { const s = st.section(n), l = s.version.content.split('\n\n'); tokens.forEach((t, i) => l.splice(2 + i * 2, 0, t)); st.edit(s, l.join('\n\n')); };
  add('1.1', good, await T({ type: 'numbers', items: [{ value: '412', label: 'People asked' }, { value: '80%', label: 'Felt better' }, { value: '6 weeks', label: 'How long' }], caption: 'Shoulder rolls in numbers' }));
  add('2.1', good, await T({ type: 'cycle', items: ['Breathe in', 'Lift', '', 'Lower'], caption: 'One round' }));
  add('2.3', await T({ items: ['Sit tall', 'Breathe out'], alt: '' }));
  add('3.2', '{{figure:a.bm90IGEgZmlndXJl}}');
  add('4.1', await T({ items: ['Sit tall', 'Lift both of your shoulders up to the ears'], caption: 'Up and down' }));
  add('5.1', good, good, good);
  st.edit(st.section('5.2'), `${st.section('5.2').version.content}\n\n${Array(6).fill(good).join('\n\n')}`);
  add('6.1', await T({ items: ['Sit tall 🙂', 'Breathe out'] }));
  await QC.open7(page);
  await QC.run(page);
  const items = st.runs[0].results.items;
  const groups = async () => { for (const g of [1, 2, 7]) if ((await page.$eval(`[data-group="${g}"]`, (b) => b.getAttribute('aria-expanded'))) !== 'true') await page.click(`[data-group="${g}"]`); };
  for (const [w, h] of [[1440, 900], [1287, 728], [900, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    await groups();
    await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement.blur(); });
    await page.waitForTimeout(200);
    await shot(`rows-${w}`, { fullPage: true });
    if (w === 1440) pic.near = `data:image/jpeg;base64,${(await (await page.$('.qc-groups')).screenshot({ type: 'jpeg', quality: 90 })).toString('base64')}`;
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const src = items.find((x) => x.rule === 'figure_no_source');

  // 06 after "Open in 06".
  for (const [w, h] of [[1440, 900], [900, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    await groups();
    await page.click(`[data-item="${items.indexOf(src)}"] [data-open]`);
    await page.waitForFunction(() => { const ed = document.querySelector('[data-editor]'); return ed && document.activeElement === ed && kdpFigureElement.picked(ed); }, null, { timeout: 6000 });
    await page.waitForTimeout(600);
    await shot(`open-${w}`);
    await page.click('[data-qc-back]');
    await page.waitForSelector('.qc-groups', { timeout: 6000 });
  }

  // Marked as OK.
  await page.setViewportSize({ width: 1440, height: 900 });
  await groups();
  await page.click(`[data-item="${items.indexOf(src)}"] [data-ok]`);
  await page.waitForFunction(() => { const b = document.querySelector('[data-justok] [data-undo]'); return b && !b.disabled; }, null, { timeout: 3000 });
  await page.$eval('[data-group="2"]', (e) => e.scrollIntoView({ block: 'center' }));
  await shot('ok');

  await page.goto('http://127.0.0.1:5500/design/screens/100c-06-create-image-figure.html', { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const el = await page.evaluateHandle(() => { const k = [...document.querySelectorAll('.k')].find((e) => e.textContent.includes('S12')); return k.closest('.card') || k.parentElement; });
  pic.design = `data:image/jpeg;base64,${(await el.asElement().screenshot({ type: 'jpeg', quality: 90 })).toString('base64')}`;
  for (const w of [1440, 900]) pic[`ai-${w}`] = `/tests/browser/shots/metadata/v4-p7-ai-${w}.png?${Date.now()}`;

  const img = (n, t) => `<div><p>${t}</p><img src="${pic[n]}"></div>`;
  await page.goto('http://127.0.0.1:5500/robots.txt');
  await page.setViewportSize({ width: 2008, height: 1000 });
  await page.evaluate((html) => { document.documentElement.innerHTML = html; }, `<head><style>body{margin:0;padding:24px;width:1960px;font:15px "IBM Plex Sans",sans-serif;background:#fff}h1{font-size:22px;margin:0}h2{font-size:18px;margin:26px 0 8px}p{margin:0 0 6px;color:#444}.r{display:grid;gap:16px;align-items:start}img{max-width:100%;border:1px solid #ccc}</style></head><body>
    <h1>v4 Create image, Part 7</h1>
    <h2>1 The rows of 07 (S12)</h2><div class="r" style="grid-template-columns:520px 1fr">${img('design', 'Design 100c S12')}${img('near', 'App 1440, the rows')}</div>
    <div class="r" style="grid-template-columns:720px 720px 1fr;margin-top:16px">${img('rows-1440', 'App 1440')}${img('rows-1287', 'App 1287 x 728')}${img('rows-900', 'App 900')}</div>
    <div class="r" style="grid-template-columns:1fr 1fr"><div><h2>2 A row marked as OK</h2>${img('ok', '1440')}</div><div><h2>3 06 after "Open in 06"</h2>${img('open-1440', '1440')}</div></div>
    <div class="r" style="grid-template-columns:700px 1fr"><div><h2>4 06 at 900</h2>${img('open-900', '900')}</div><div><h2>5 The AI question of 10</h2>${img('ai-1440', '1440')}${img('ai-900', '900')}</div></div></body>`);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 15000 });
  const bad = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).length);
  const all = await page.screenshot({ path: `${OUT}/sheet.png`, fullPage: true });
  log.push(`${bad ? 'FAIL' : 'PASS'} sheet: ${all.length} bytes, ${bad} pictures missing`);
  return log.join('\n');
};

// E19 STOP 3 (never in a sweep; not a check): 08 Format with the References row (design 89), mock data, real
// fonts. State B (on, 12 sources) and state C (on, no sources, with the Ready box), each at 1440 and at
// 1287 x 728. At 1287 x 728 the document is exactly one screen high (scrollHeight = innerHeight, E17.1).
// Then the sheets: the built crops next to the design PNGs 89 (08) and 91 (07; run qc t-shots-e19-3.js first).
// All go to docs/reviews/e19-stop3/ (untracked).
// Run: tests/browser/run.sh format t-shots-e19-3.js
globalThis.__withFonts = true;
const test = async page => {
  const { log } = FM.log();
  const st = globalThis.__store;
  const OUT = SHOTS.replace(/tests\/browser\/shots\/format$/, 'docs/reviews/e19-stop3');
  const REL = 'docs/reviews/e19-stop3';
  const base = 'http://127.0.0.1:5500';
  st.parts.splice(st.parts.findIndex((p) => p.kind === 'acknowledgments') + 1, 0,
    { id: '99999999-0000-4000-8000-000000000019', kind: 'references', enabled: true, status: null, version: null });
  // The design's other rows: Also by on with 1 book (89 shows "1 book · Open in 06").
  Object.assign(st.parts.find((p) => p.kind === 'also_by'), { enabled: true });
  st.alsoBy = [{ book_id: st.candidates[0].id, title: 'Worry Less Workbook', valid: true }];
  st.lastPdf = { created_at: new Date().toISOString(), page_count: 48 };
  st.changed = false;
  const TWELVE = Array.from({ length: 12 }, (_, i) => `Author ${String.fromCharCode(65 + i)}. (2020). A source.`);
  const open = async (w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await FM.open(page);
    await page.waitForSelector('[data-fmt-bp-row="references"] [data-fmt-refs-count]', { timeout: 10000 });
    await page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return x.build.state === 'ready'; }, null, { timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(400);
  };
  const crop = async (sel, name) => {
    const el = await page.$(sel);
    await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(200);
    await el.screenshot({ path: `${OUT}/${name}.png`, timeout: 30000 });
    log.push(`PASS ${REL}/${name}.png`);
  };
  const oneScreen = async (label) => {
    const f = await page.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight]);
    log.push(`${f[0] === f[1] ? 'PASS' : 'FAIL'} 08 at 1287 x 728, ${label}: scrollHeight ${f[0]}, innerHeight ${f[1]}`);
  };

  for (const [state, refs] of [['b', TWELVE], ['c', []]]) {
    st.refs = refs;
    await open(1440, 1000);
    await crop('.fmt-parts', `built-89-08-parts-${state}-1440`);
    if (state === 'c') await crop('[data-fmt-ready]', 'built-89-08-ready-c-1440');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `${OUT}/built-08-${state}-1440.png`, timeout: 30000 });
    log.push(`PASS ${REL}/built-08-${state}-1440.png`);
    await open(1287, 728);
    await oneScreen(`state ${state.toUpperCase()}`);
    // The settings column with the References row in view, then (C) the Ready box at the end of the preview column.
    await page.evaluate(() => document.querySelector('[data-fmt-bp-row="references"]').scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/built-08-${state}-1287x728.png`, timeout: 30000 });
    log.push(`PASS ${REL}/built-08-${state}-1287x728.png`);
    if (state === 'c') {
      await page.evaluate(() => { const c = document.querySelector('.fmt-preview'); c.scrollTop = c.scrollHeight; });
      await page.waitForTimeout(300);
      await oneScreen('state C, Ready box scrolled into view');
      await page.screenshot({ path: `${OUT}/built-08-c-1287x728-ready.png`, timeout: 30000 });
      log.push(`PASS ${REL}/built-08-c-1287x728-ready.png`);
    }
  }

  /** One sheet: the built crops on the left, the design PNG on the right. */
  async function compare(name, built, design, title, width) {
    await page.setViewportSize({ width: width * 2 + 120, height: 900 });
    await page.goto(`${base}/robots.txt`);
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      body{margin:0;padding:20px;background:#fff;font:600 22px system-ui,sans-serif;color:#1C1C1A;display:flex;gap:40px;align-items:flex-start}
      figure{margin:0}figcaption{padding:0 0 12px}img{display:block;max-width:100%;border:1px solid #B8B8B3}
      .sheet{display:flex;flex-direction:column;gap:20px}small{font:500 14px system-ui;color:#55554F}</style>
      <figure style="width:${width}px"><figcaption>BUILT · ${title}</figcaption><div class="sheet">${built.map(([b, cap]) => `<div><small>${cap}</small><img src="${base}/${REL}/${b}.png?${Date.now()}"></div>`).join('')}</div></figure>
      <figure style="width:${width}px"><figcaption>DESIGN · ${design}</figcaption><img src="${base}/design/screens/${design}.png"></figure>`);
    await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth), null, { timeout: 15000 });
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true, timeout: 30000 });
    log.push(`PASS ${REL}/${name}.png`);
  }
  await compare('sheet-89-1440', [['built-89-08-parts-b-1440', 'B · on, 12 sources'], ['built-89-08-parts-c-1440', 'C · on, no sources'], ['built-89-08-ready-c-1440', 'C · Ready box']],
    '89-step08-references-row-1440', '89 · 08 References row · 1440', 1440);
  await compare('sheet-91-1440', [['built-91-07-alone-1440', '07 · References alone'], ['built-91-07-dedication-1440', '07 · with Dedication']],
    '91-step07-references-item-1440', '91 · 07 References item · 1440', 1440);
  return log.join('\n');
};

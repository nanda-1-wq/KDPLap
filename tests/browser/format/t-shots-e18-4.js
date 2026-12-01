// E18 STOP 4 (never in a sweep; not a check): the 08 Ready box with a book part that has [ ] blanks (design 88,
// right card), Print at 1440 and 900 and Kindle at 1440, real fonts. Plus 08 at 1287 x 728 with the box (the
// document never scrolls, E17.1). Then the 88 sheets: the 07 crop (tests/browser/qc/t-shots-e18-4.js, run it
// first) and the 08 crop next to the design. All go to docs/reviews/e18-stop4/.
// Run: tests/browser/run.sh format t-shots-e18-4.js
globalThis.__withFonts = true;
const test = async page => {
  const { log } = FM.log();
  const st = globalThis.__store;
  const OUT = SHOTS.replace(/tests\/browser\/shots\/format$/, 'docs/reviews/e18-stop4');
  const REL = 'docs/reviews/e18-stop4';
  const base = 'http://127.0.0.1:5500';
  const part = (k) => st.parts.find((p) => p.kind === k);
  const ACK = 'Thank you to [name], who [what they did].\n\nThank you to [group] and to [name].';
  Object.assign(part('acknowledgments'), { enabled: true, status: 'final', version: { id: '9e180000-0000-4000-8000-000000000009', content: ACK, word_count: 14 } });
  st.lastPdf = { created_at: new Date().toISOString(), page_count: 48 };
  st.changed = false;
  const open = async (w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await FM.open(page);
    await page.waitForSelector('[data-fmt-bp-row="dedication"]', { timeout: 10000 });
    await page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return x.build.state === 'ready'; }, null, { timeout: 30000 });
    await page.waitForSelector('[data-fmt-blanks]', { timeout: 5000 });
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(400);
  };
  const crop = async (name) => {
    await page.evaluate(() => document.querySelector('[data-fmt-ready]').scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(200);
    await (await page.$('[data-fmt-ready]')).screenshot({ path: `${OUT}/${name}.png`, timeout: 30000 });
    log.push(`PASS ${REL}/${name}.png`);
  };

  for (const w of [1440, 900]) {
    await open(w, 1000);
    await crop(`built-88-08-${w}`);
  }
  await open(1440, 1000);
  await page.click('[data-fmt-mode="kindle"]');
  await page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return x.kb.state === 'ready' && x.kp && x.kp.state().ready; }, null, { timeout: 15000 });
  await page.waitForSelector('[data-fmt-blanks]', { timeout: 5000 });
  await crop('built-88-08-kindle-1440');
  await page.click('[data-fmt-mode="print"]');

  /* 08 at 1287 x 728 with the box. */
  await open(1287, 728);
  const f = await page.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight]);
  log.push(`${f[0] === f[1] ? 'PASS' : 'FAIL'} 08 at 1287 x 728 with the box: scrollHeight ${f[0]}, innerHeight ${f[1]}`);
  await page.evaluate(() => { const c = document.querySelector('.fmt-preview'); c.scrollTop = c.scrollHeight; });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/built-08-1287x728-ready.png`, timeout: 30000 });
  log.push(`PASS ${REL}/built-08-1287x728-ready.png`);

  /** One sheet: the built crops on the left (07 over 08), the design PNG on the right. */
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
  for (const w of [1440, 900]) {
    await compare(`sheet-88-${w}`, [[`built-88-07-${w}`, '07 group 4'], [`built-88-08-${w}`, '08 Ready box, Print'], ...(w === 1440 ? [['built-88-08-kindle-1440', '08 Ready box, Kindle']] : [])],
      `88-step07-08-part-blanks-${w}`, `88 · 07 group 4 and the 08 Ready box · ${w}`, w);
  }
  return log.join('\n');
};

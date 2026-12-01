// E18 STOP 4 (never in a sweep; not a check): 06 Write with the [ ] blanks of a book part, next to design 87
// (Acknowledgments after Accept: the marks, the amber bar, the foot "Saved as v1 · AI draft", the Versions panel
// with the AI DRAFT tag), at 1440 and 900, real fonts. Plus 06 at 1287 x 728 with the bar (no page scroll).
// Mock data: the chair yoga book (the design shows a study book).
// Built images and the side-by-side sheets go to docs/reviews/e18-stop4/.
// Run: tests/browser/run.sh write t-shots-e18-4.js
globalThis.__withFonts = true;
globalThis.__panelFresh = true;
const test = async page => {
  const log = globalThis.__log = [];
  const st = globalThis.__store;
  const W1 = 'e1e1e1e1-0000-4000-8000-000000000001';
  const OUT = SHOTS.replace(/tests\/browser\/shots\/write$/, 'docs/reviews/e18-stop4');
  const REL = 'docs/reviews/e18-stop4';
  const base = 'http://127.0.0.1:5500';
  globalThis.__modes.parts = 1;
  const part = (k) => st.partOf(W1, k);
  const ACK = 'Thank you to [name], who [what they did]. Your support made this book possible.\n\nThank you to [group] for sharing your study struggles and your small wins with me.\n\nThank you to [name] for reading early drafts and telling me the truth.\n\nAnd thank you, the reader, for giving these habits a try.';
  const row = part('acknowledgments');
  row.enabled = true;
  const v = { id: '8e184000-0000-4000-8000-000000000001', part_id: row.id, version_no: 1, content: ACK, word_count: st.count(ACK), source: 'ai_draft', label: null, partial: false, created_at: new Date().toISOString() };
  st.parts.versions.push(v);
  row.current_version_id = v.id;
  const size = (w, h) => page.setViewportSize({ width: w, height: h });
  const open = async () => {
    await page.goto(`${base}/app/book.html?id=${W1}&step=6&part=${row.id}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-editor]', { timeout: 10000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    await page.mouse.move(5, 5);
  };
  const panel = async () => {
    if (!(await page.evaluate(() => getComputedStyle(document.querySelector('.wr-side')).display !== 'none'))) await page.click('[data-panel-toggle]');
    await page.click('[data-tab="versions"]');
    await page.waitForTimeout(300);
    await page.mouse.move(5, 5);
  };
  const shot = async (name, full = false) => { await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full, timeout: 30000 }); return name; };

  for (const w of [1440, 900]) {
    await size(w, 900);
    await open();
    await panel();
    await shot(`built-87-${w}`, w === 900);
    log.push(`PASS ${REL}/built-87-${w}.png`);
  }

  /* 06 at 1287 x 728 with the bar: no page scroll. */
  await size(1287, 728);
  await open();
  const f = await page.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight, !document.querySelector('[data-blank-bar]').hidden]);
  log.push(`${f[0] === f[1] && f[2] ? 'PASS' : 'FAIL'} 1287 x 728 with the bar: scrollHeight ${f[0]}, innerHeight ${f[1]}, bar shown ${f[2]}`);
  await shot('built-1287x728-bar');

  /** One sheet: the built image on the left, the design PNG on the right, each at its own width. */
  async function compare(name, built, design, title, width) {
    await size(width * 2 + 120, 900);
    await page.goto(`${base}/robots.txt`);
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      body{margin:0;padding:20px;background:#fff;font:600 22px system-ui,sans-serif;color:#1C1C1A;display:flex;gap:40px;align-items:flex-start}
      figure{margin:0}figcaption{padding:0 0 12px}img{display:block;max-width:100%;border:1px solid #B8B8B3}</style>
      <figure style="width:${width}px"><figcaption>BUILT · ${title}</figcaption><img src="${base}/${REL}/${built}.png?${Date.now()}"></figure>
      <figure style="width:${width}px"><figcaption>DESIGN · ${design}</figcaption><img src="${base}/design/screens/${design}.png"></figure>`);
    await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth), null, { timeout: 15000 });
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true, timeout: 30000 });
    log.push(`PASS ${REL}/${name}.png`);
  }
  for (const w of [1440, 900]) await compare(`sheet-87-${w}`, `built-87-${w}`, `87-step06-acknowledgments-frame-${w}`, `87 · Acknowledgments with blanks, bar, AI DRAFT · ${w}`, w);
  return log.join('\n');
};

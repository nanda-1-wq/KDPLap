// v3 stage 3 Part 7: the 600 picture limit in 09 (design 99e card 17; 0043 cover_assets_cap and stock's assets_full). One
// sentence in Uploads (a file and a PDF page) and on a stock pick; Split cover counts first and refuses before it draws,
// with how many it needs and how many fit; a limit met in the middle of an import says the sentence. Other errors keep
// their words.
const test = async page => {
  const { log, ok } = CV.log();
  const st = globalThis.__store;
  const FULL = 'You have 600 pictures, the most you can keep. Remove some in Uploads, then try again.';
  await page.setViewportSize({ width: 1440, height: 900 });
  await CV.open(page, { design: 'band' });
  await PIC.ready(page);
  const n0 = (await CV.state(page)).layers.length;
  const err = () => CV.txt(page, '[data-panel] .cv-uperr');
  const cards = () => page.evaluate(() => window.kdpBookSteps[9]._debug().cover.layers.length);

  await PIC.make(page, 'a', { w: 900, h: 600, type: 'image/jpeg', name: 'desk.jpg' });
  globalThis.__modes.assetsFull = true;
  await PIC.pick(page, 'a'); await PIC.idle(page);
  ok((await err()) === FULL, `Upload image (${await err()})`);
  ok((await cards()) === n0 && !st.assets.length && !Object.keys(st.files).length, 'nothing is added, and its file is taken away again');
  await PIC.raw(page, 'p', { text: PIC.pdf(1), name: 'art.pdf', type: 'application/pdf' });
  await PIC.pick(page, 'p', 'pdf');
  await page.waitForSelector('[data-pdf-place]', { timeout: 15000 });
  await page.click('[data-pdf-place]'); await PIC.idle(page);
  await page.waitForFunction((t) => { const e = document.querySelector('[data-panel] .cv-uperr'); return e && e.innerText.trim() === t; }, FULL, { timeout: 8000 }).catch(() => {});
  ok((await page.$('[data-panel] .cv-uperr')) && (await err()) === FULL, 'a PDF page');
  globalThis.__modes = { rowFail: 1 };
  await PIC.pick(page, 'a'); await PIC.idle(page);
  ok(!(await err()).includes('600'), `another failure keeps its words (${await err()})`);

  // A stock pick: the server's own code.
  ok(await page.evaluate((t) => kdpCover.stock.errText('assets_full', 'pixabay', true) === t && kdpCover.stock.errText('assets_full', 'unsplash', true) === t, FULL), 'the stock words, both sources');
  await page.click('[data-srctab="pixabay"]');
  await page.waitForSelector('[data-stock-add]', { timeout: 10000 });
  globalThis.__modes = { pickFail: 1, pickCode: 'assets_full' };
  await page.click('[data-stock-add]');
  await page.waitForFunction((t) => document.querySelector('[data-panel]').innerText.replace(/\s+/g, ' ').includes(t), FULL, { timeout: 8000 }).catch(() => {});
  ok((await CV.txt(page, '[data-panel]')).includes(FULL) && (await cards()) === n0, 'a Pixabay pick says it too');
  globalThis.__modes = {};

  // Split cover: counted before anything is drawn.
  const give = () => page.evaluate(async () => { const f = new File([await (await fetch('/tests/fixtures/split/A.pdf', { cache: 'no-store' })).arrayBuffer()], 'A.pdf', { type: 'application/pdf' });
    const dt = new DataTransfer(); dt.items.add(f); const i = document.querySelector('[data-split-file]'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true })); });
  const settle = () => page.waitForFunction(() => { const S = window.kdpBookSteps[9]._debug().split; return S.st !== 'reading' && S.st !== 'making'; }, null, { timeout: 20000 });
  const importIt = async () => { await page.click('[data-split-import]'); await page.click('[data-split-ask] button:text("Replace cover")'); await settle(); };
  await page.click('[data-tool="split"]');
  await give(); await settle();
  await page.click('[data-split-rights]');
  const jobs = await page.evaluate(() => { const r = window.kdpBookSteps[9]._debug().split.res; return r.jobs.pics.length + r.jobs.bake.length; });
  const row = (i) => ({ id: `f${String(i).padStart(7, '0')}-0000-4000-8000-000000000000`, source: 'upload', mime: 'image/png', path: null, remote: null, width: 10, height: 10, bytes: 10, transparent: false, name: `p${i}`, created_at: '2026-12-01T00:00:00Z' });
  st.assets = Array.from({ length: 598 }, (_, i) => row(i));
  const cover0 = await page.evaluate(() => JSON.stringify(window.kdpBookSteps[9]._debug().cover.layers));
  const w0 = st.writes.length, u0 = st.uploads.length;
  await importIt();
  const e1 = await CV.txt(page, '[data-split-err]');
  ok(jobs > 2 && e1 === `This cover needs ${jobs} new pictures, and you have room for 2. Remove some in Uploads, then import again. Nothing was imported.`, `Split counts first (${e1})`);
  ok(st.writes.length === w0 && st.uploads.length === u0 && (await page.evaluate(() => JSON.stringify(window.kdpBookSteps[9]._debug().cover.layers))) === cover0, 'nothing is drawn, stored or replaced');
  ok(await page.$eval('[data-split-err]', (e) => e.getAttribute('role') === 'alert' && !!e.querySelector('svg')) && !!(await page.$('[data-split-retry]')), 'an alert with its icon, and Try again');

  // Room on the count, but the limit is met on the way (another tab): the sentence of the limit.
  st.assets = [];
  globalThis.__modes.assetsFull = true;
  await page.click('[data-split-retry]'); await settle();
  ok((await CV.txt(page, '[data-split-err]')) === FULL, `met on the way (${await CV.txt(page, '[data-split-err]')})`);
  globalThis.__modes = {};
  // Exactly enough room: it imports.
  st.assets = Array.from({ length: 600 - jobs }, (_, i) => row(i));
  await page.click('[data-split-retry]'); await settle();
  ok((await page.evaluate(() => window.kdpBookSteps[9]._debug().split.st)) === 'done' && st.assets.length === 600, `exactly enough room: imported (${st.assets.length})`);
  return log.join('\n');
};

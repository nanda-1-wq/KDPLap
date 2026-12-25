// v4 Create image, Part 8b: the EPUB export of 08 with figures, and what stops the preview and the export. The downloaded
// file is opened again: 10 pictures, 1 table, the numbers of the print, no code; its 3 checks pass. A font, the icon set
// or a picture that fails: the reason in the preview and in the export, no file, no record, and Try again works.
const test = async page => {
  const { log, ok } = FM.log();
  const st = globalThis.__store, panel = '.fmt-exp[open]', s21 = st.chapters[2].sections[0];
  let downloads = 0;
  page.on('download', () => { downloads++; });
  const records = () => st.writes.filter((w) => w.table === 'book_exports').length;
  const ready = () => page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return x.kb.state === 'ready' && x.kp && x.kp.state().ready; }, null, { timeout: 20000 });
  const failed = () => page.waitForSelector('[data-kp-retry]', { timeout: 15000 });
  const openPanel = async () => { await page.click('[data-export]'); await page.waitForSelector(`${panel} [data-epub]`, { timeout: 10000 }); };
  const kindle = async () => { await FM.open(page); await page.click('[data-fmt-mode="kindle"]'); };
  /** The preview says why, the export says why, nothing is downloaded or recorded; heal() and Try again bring both back. */
  async function stops(name, why, heal) {
    const was = downloads, rec = records();
    await kindle();
    await failed();
    const box = await FM.txt(page, '[data-kp-msg]').catch(() => FM.txt(page, '[data-kp-wrap]'));
    ok(box.includes(`The Kindle preview could not be built ${why} Nothing in your book changed. Try again.`) && !(await page.$('.kp-frame')), `${name}: the preview says why: ${box.slice(0, 220)}`);
    await openPanel();
    await page.click(`${panel} [data-epub]`);
    await page.waitForSelector(`${panel} [role="alert"]`, { timeout: 15000 });
    const text = await FM.txt(page, `${panel} .fmt-exp-rows`);
    ok(text.includes(why) && downloads === was && records() === rec, `${name}: the export says why, no file and no record: ${(/(The EPUB.{0,240})/.exec(text) || [text])[0].slice(0, 260)}`);
    await heal();
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click(`${panel} [data-epub]`)]);
    await page.waitForSelector(`${panel} .fmt-pill-ok`, { timeout: 10000 });
    ok(!!file && records() === rec + 1, `${name}: Try again in the export makes the file`);
    await page.click(`${panel} [data-close]`);
    await page.click('[data-kp-retry]');
    await ready();
    ok(!!(await page.$('.kp-frame')), `${name}: Try again in the preview works`);
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await FM.open(page);
  await page.addScriptTag({ url: '/tests/fixtures/figure-sheet.js' });
  const all = await page.evaluate(() => figureSheet.NORMAL.map((f) => kdpFigures.encode(f, 'm')));

  /* 1. The real download. */
  FIG.put(s21, ...all);
  await FM.open(page);
  await openPanel();
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click(`${panel} [data-epub]`)]);
  await page.waitForSelector(`${panel} .fmt-pill-ok`, { timeout: 10000 });
  const made = await page.evaluate(async () => {
    const info = kdpEpubCheck.read(new Uint8Array(await window.__blobs[window.__blobs.length - 1].arrayBuffer()));
    const text = [...info.files.values()].filter(Boolean).join('\n');
    return { pics: info.entries.filter((e) => e.name.endsWith('.png')).map((e) => [e.name, e.data.length]), tables: text.split('<table>').length - 1, caps: [...text.matchAll(/<figcaption>(Figure [\d.]+)/g)].map((m) => m[1]),
      code: /\{\{figure/.test(text), ids: /[0-9a-f]{8}-[0-9a-f]{4}-/.test(text.replace(/<dc:identifier[^>]*>[^<]*<|dtb:uid" content="[^"]*"/g, '')) };
  });
  ok(!!file && made.pics.length === 10 && made.pics.every(([n, b], i) => n === `OEBPS/images/figure-${String(i + 1).padStart(3, '0')}.png` && b > 5000), `10 pictures with names of our own (${made.pics.length})`);
  ok(made.tables === 1 && made.caps.join() === Array.from({ length: 11 }, (_, i) => `Figure 2.${i + 1}`).join() && !made.code && !made.ids, `1 table, Figure 2.1 to 2.11, no code, no id of the book but in its identifier (${made.caps.length}, ${made.tables}, ${made.code}, ${made.ids})`);
  await page.click(`${panel} [data-close]`);

  /* 2. The font (a style whose files are not there yet: the page is new each time). */
  const FONT = /\.ttf(\?|$)/;
  const noFont = (r) => r.abort();
  await page.context().route(FONT, noFont);
  await stops('no font', 'The font of the figures did not load. Check your connection.', () => page.context().unroute(FONT, noFont));

  /* 3. The icon set. */
  const noIcons = (r) => r.abort();
  await page.context().route('**/js/cover/icon-set.js*', noIcons);
  await stops('no icon set', 'The icons of a figure did not load. Check your connection.', () => page.context().unroute('**/js/cover/icon-set.js*', noIcons));

  /* 4. A picture that cannot be drawn: the browser gives no canvas. (The test browser keeps its session storage.) */
  await page.evaluate(() => sessionStorage.removeItem('canvas'));
  await page.addInitScript(() => { const was = HTMLCanvasElement.prototype.getContext; window.__noCanvas = !sessionStorage.getItem('canvas'); HTMLCanvasElement.prototype.getContext = function (...a) { return window.__noCanvas ? null : was.apply(this, a); }; });
  await stops('no canvas', 'The picture of Figure 2.1 could not be made.', () => page.evaluate(() => { window.__noCanvas = false; sessionStorage.setItem('canvas', '1'); }));
  if (st.calls.some((c) => c.startsWith('ERR'))) log.push('FAIL mock error: ' + st.calls.filter((c) => c.startsWith('ERR')).join(' | '));
  return log.join('\n');
};

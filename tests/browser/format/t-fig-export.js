// v4 Create image, Part 8a: the Print PDF export with figures. The downloaded file has the drawings, their numbers and
// alt texts and no code; its page count is the one recorded. Too tall: the export says which figure, and nothing is
// downloaded or recorded. The icon set does not load: the preview says so, Try again makes the pages, never holes.
const test = async page => {
  const { log, ok } = FM.log();
  const st = globalThis.__store, panel = '.fmt-exp[open]';
  await page.setViewportSize({ width: 1440, height: 1000 });
  await FM.open(page);
  const s21 = st.chapters[2].sections[0], records = () => st.writes.filter((w) => w.table === 'book_exports').length;
  const openPanel = async () => { await page.click('[data-export]'); await page.waitForSelector(`${panel} [data-pdf]`, { timeout: 10000 }); };
  let downloads = 0;
  page.on('download', () => { downloads++; });

  /* A good book. */
  FIG.put(s21, await FIG.token(page), await FIG.token(page, { type: 'numbers', items: [{ value: '10 min', label: 'A day' }], caption: '', alt: 'Ten minutes a day.' }));
  await FM.open(page);
  await FIG.pages(page);
  await openPanel();
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click(`${panel} [data-pdf]`)]);
  await page.waitForSelector(`${panel} .fmt-pill-ok`, { timeout: 10000 });
  const made = await page.evaluate(async () => {
    const blob = window.__blobs[window.__blobs.length - 1], bytes = new Uint8Array(await blob.arrayBuffer());
    const info = await kdpPdfCheck.read(bytes, { inflate: kdpPdfCheck.inflate });
    return { pages: info.pageCount.tree, raw: new TextDecoder('latin1').decode(bytes) };
  });
  const rec = st.writes.filter((w) => w.table === 'book_exports').pop().body;
  ok(!!file && made.pages === rec.page_count && rec.page_count % 2 === 0, `the file has the pages of its record (${made.pages})`);
  ok(!/figure:m\./.test(made.raw) && !/\/Subtype\s*\/Image/.test(made.raw), 'no code and no image in the file');
  await page.click(`${panel} [data-close]`);

  /* Too tall: asked for anyway. */
  const n = records(), was = downloads, blobs = await page.evaluate(() => window.__blobs.length);
  FIG.put(s21, await FIG.token(page), await FIG.token(page, FIG.tall()));
  await FM.open(page);
  await page.waitForSelector('[data-fmt-tall]', { timeout: 10000 });
  await openPanel();
  ok(!(await page.$eval(`${panel} [data-pdf]`, (b) => b.disabled)), 'Export can be pressed');
  await page.click(`${panel} [data-pdf]`);
  await page.waitForSelector(`${panel} .alert-error, ${panel} [role="alert"]`, { timeout: 15000 });
  const text = await FM.txt(page, `${panel} .fmt-exp-rows`);
  ok(/Print PDF could not be built/.test(text) && text.includes('Figure 2.2 is taller than a page. Make its words shorter, or remove one entry. Nothing was downloaded.'), `the words: ${text.slice(0, 260)}`);
  await page.waitForTimeout(300);
  ok(downloads === was && records() === n, `no download and no record (${downloads - was}, ${records() - n}; ${blobs} blobs before)`);
  await page.click(`${panel} [data-close]`);

  /* The icon set does not load. */
  FIG.put(s21, await FIG.token(page, { type: 'icons', items: [{ icon: 'clock', label: 'Ten minutes' }, { icon: 'book', label: 'One page' }], caption: 'Small' }));
  let down = true, asked = 0;
  await page.context().route('**/js/cover/icon-set.js*', (r) => { asked++; return down ? r.abort() : r.fallback(); });
  await FM.open(page);
  await page.waitForFunction(() => /icons of a figure did not load/.test(document.querySelector('[data-fmt-state]').textContent), null, { timeout: 20000 });
  const why = await FM.txt(page, '[data-fmt-state]');
  ok(why === 'The icons of a figure did not load Check your connection. Your settings are saved. Try again' && !(await FM.has(page, '.fmt-page canvas')), `the preview place: ${why}`);
  await openPanel();
  await page.click(`${panel} [data-pdf]`);
  await page.waitForSelector(`${panel} .alert-error, ${panel} [role="alert"]`, { timeout: 15000 });
  const t2 = await FM.txt(page, `${panel} .fmt-exp-rows`);
  ok(t2.includes('The icons of a figure did not load. Check your connection. Nothing was downloaded.') && downloads === was, `the export: ${t2.slice(0, 200)}`);
  await page.click(`${panel} [data-close]`);
  down = false;
  await page.click('[data-fmt-retry-build]');
  await FIG.pages(page);
  ok(asked > 1 && await page.evaluate(() => kdpFigureIcons.ready()), `Try again: the set is there and so are the pages (asked ${asked})`);

  /* A book with no icon never asks for the set. */
  FIG.put(s21, await FIG.token(page));
  asked = 0;
  await FM.open(page);
  await FIG.pages(page);
  ok(asked === 0, 'a book with no icon does not load the icon set');
  if (st.calls.some((c) => c.startsWith('ERR'))) log.push('FAIL mock error: ' + st.calls.filter((c) => c.startsWith('ERR')).join(' | '));
  return log.join('\n');
};

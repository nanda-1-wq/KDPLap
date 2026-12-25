// v4 Create image, Part 8b: 11's zip of a book with figures. The Print PDF and the EPUB in the zip are the bytes of 08's
// own exports, and the EPUB holds the pictures and the table. A font that does not load: no zip, the reason in words,
// and the next press makes it. The zip writes nothing.
const test = async page => {
  const { log, ok } = PU.log(), st = globalThis.__store, d = st.d;
  const FILES = { pdf: 'application/pdf', epub: 'application/epub+zip' };
  await BUILD.book(page);
  await page.setViewportSize({ width: 1440, height: 900 });

  // Three figures in place of the last paragraph of three sections, so the book keeps its 48 pages.
  d.format.last_pdf = null; d.format.last_epub = null;
  await PU.open(page, 8, 'Format');
  await page.addScriptTag({ url: '/tests/fixtures/figure-sheet.js' });
  const lines = await page.evaluate(() => ['numbers', 'icons', 'comparison'].map((t) => kdpFigures.encode(figureSheet.NORMAL.find((f) => f.type === t), 'm')));
  lines.forEach((l, i) => { const v = st.exp.chapters[i + 1].sections[0].version; v.content = v.content.split('\n\n').slice(0, -1).concat(l).join('\n\n'); });

  await PU.open(page, 8, 'Format');
  await page.waitForFunction(() => window.kdpBookSteps[8]._debug().build.state === 'ready', null, { timeout: 25000 });
  await ZIP.install(page);
  await page.click('[data-export]');
  const grab = async (press, type) => { await Promise.all([page.waitForEvent('download', { timeout: 25000 }), page.click(press)]); return ZIP.made(page, type); };
  const pdf = await grab('.fmt-exp[open] [data-pdf]', FILES.pdf);
  await page.waitForSelector('.fmt-exp[open] [data-epub]:not([disabled]):not([aria-disabled="true"])', { timeout: 10000 });
  const epub = await grab('.fmt-exp[open] [data-epub]', FILES.epub);
  ok(d.format.last_pdf && d.format.last_pdf.page_count === BUILD.PAGES, `08 made the Print PDF: ${d.format.last_pdf && d.format.last_pdf.page_count} pages, as the cover design says`);

  const writes = st.writes.length;
  await PU.open(page);
  await PU.state(page);
  await ZIP.install(page);
  /* The font of the pictures does not load. */
  let downloads = 0;
  page.on('download', () => { downloads++; });
  const noFont = (r) => r.abort();
  await page.context().route(/\.ttf(\?|$)/, noFont);
  await page.click('[data-zip="start"]');
  await page.waitForFunction(() => /could not be|did not load|Try again/.test(document.querySelector('.pub-files, [data-files], main').innerText) && !document.querySelector('[data-zip="cancel"]'), null, { timeout: 25000 });
  ok(downloads === 0, 'a font that does not load: no zip');
  await page.context().unroute(/\.ttf(\?|$)/, noFont);

  /* The zip. */
  const press = await page.$('[data-zip="start"]') ? '[data-zip="start"]' : '[data-zip="retry"]';
  const [z] = await Promise.all([page.waitForEvent('download', { timeout: 25000 }), page.click(press)]);
  const list = await ZIP.read(page), by = (re) => list.find((f) => re.test(f.name)) || {};
  const same = (a, b) => a.sha === b.sha && a.size === b.size && a.size > 1000;
  const zp = by(/print-6x9\.pdf$/), ze = by(/\.epub$/);
  ok(z.suggestedFilename().endsWith('-kdp-files.zip') && list.length === 5, `the zip: ${z.suggestedFilename()}, ${list.length} files`);
  ok(same(zp, pdf), `Print PDF: the bytes of 08 (${zp.size} and ${pdf.size} B)`);
  ok(same(ze, epub), `EPUB: the bytes of 08 (${ze.size} and ${epub.size} B)`);
  const inside = await page.evaluate(async () => {
    const e = (await kdpFormatBuild.epub({ fmt: (await kdp.getFormat(kdpBookSteps[11]._debug().data.book.id)).data, exp: (await kdp.getExportData(kdpBookSteps[11]._debug().data.book.id)).data, bookId: kdpBookSteps[11]._debug().data.book.id, year: new Date().getFullYear(), onStep() {}, wellFormed: kdpEpubCheck.domWellFormed })).bytes;
    const i = kdpEpubCheck.read(new Uint8Array(e)), t = [...i.files.values()].filter(Boolean).join('');
    return { pics: i.entries.filter((x) => x.name.endsWith('.png')).length, tables: t.split('<table>').length - 1, size: e.length };
  }).catch((e) => ({ error: e.message }));
  ok(inside.pics === 2 && inside.tables === 1, `the EPUB of this book holds 2 pictures and 1 table: ${JSON.stringify(inside).slice(0, 300)}`);
  ok(inside.size === ze.size, 'and it is as long as the one in the zip');
  ok(st.writes.length === writes, 'the zip writes nothing');
  const errs = PU.mockErrors();
  if (errs.length) log.push(`FAIL mock errors: ${errs.join(', ')}`);
  return log.join('\n');
};

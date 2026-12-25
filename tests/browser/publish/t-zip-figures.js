// v4 Create image, Part 8a: the zip of 11 and a book with figures. A figure that is taller than a page ends the zip with
// its name and "Open 08 Format"; nothing is downloaded. When it fits, the PDF in the zip has the figures and no code.
// (08 never exports such a book, so the first case needs a change of the rules after the export. The words must be clear.)
const test = async page => {
  const { log, ok } = PU.log(), st = globalThis.__store, d = st.d;
  const BOX = '[data-zip-box]', START = '[data-zip="start"]';
  const box = () => page.evaluate(() => { const b = document.querySelector('[data-zip-box]'); return b && { phase: b.dataset.zipBox, title: b.querySelector('.pub-ban-title').textContent, text: b.innerText.replace(/\s+/g, ' ').trim(),
    buttons: [...b.querySelectorAll('.btn')].map((e) => e.textContent.trim()).join(' | ') }; });
  const open = async () => { globalThis.__modes = {}; st.hook = null; await PU.open(page); await PU.state(page); await ZIP.install(page); };
  let downloads = 0;
  page.on('download', () => { downloads++; });
  await page.setViewportSize({ width: 1440, height: 900 });
  await BUILD.book(page);
  await open();
  const token = (f) => page.evaluate((x) => kdpFigures.encode({ v: 1, kind: 'drawing', ...x }, 'm'), f);
  const s = st.exp.chapters[2].sections[0], plain = s.version.content;
  s.version.content = `${plain}\n\n${await token({ type: 'comparison', caption: 'W'.repeat(200), alt: 'Large.', items: Array.from({ length: 6 }, () => Array(4).fill('W'.repeat(80))) })}`;
  await open();
  await page.click(START);
  await page.waitForSelector(BOX, { timeout: 20000 });
  const b = await box();
  ok(b.phase === 'failed' || /could not|not be/.test(b.title), `the red box: ${b.phase}, ${b.title}`);
  ok(b.text.includes('Figure 2.1 is taller than a page. Make its words shorter, or remove one entry. Nothing was downloaded.'), `its words: ${b.text}`);
  ok(/Open 08 Format/.test(b.buttons), `its buttons: ${b.buttons}`);
  await page.waitForTimeout(200);
  ok(downloads === 0 && !(await page.evaluate(() => window.__blobs.some((x) => x.type === 'application/zip'))), 'no download, no zip was made');
  await page.click(`${BOX} [data-go="8"]`);
  await PU.title(page, 'Format');
  ok(true, 'its link opens 08');

  /* It fits: the figure takes the place of a paragraph, so the book keeps its 48 pages. */
  s.version.content = plain.replace(/\n\n[^\n]+$/, `\n\n${await token({ type: 'steps', caption: 'Your evening', alt: 'Two steps.', items: ['Plan', 'Study'] })}`);
  await open();
  await page.click(START);
  await page.waitForFunction(() => document.querySelector('[data-zip-box]') || window.__blobs.some((x) => x.type === 'application/zip'), null, { timeout: 25000 });
  const bad = await box(), z = await ZIP.read(page);
  const pdf = z && z.find((f) => /\.pdf$/.test(f.name) && f.pages > 1);
  ok(!!pdf && pdf.pages === BUILD.PAGES, `the zip has the Print PDF of ${pdf ? pdf.pages : '?'} pages (${bad ? bad.text : 'no box'})`);
  return log.join('\n');
};

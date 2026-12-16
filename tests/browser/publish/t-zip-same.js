// 11 Publish, Part 6: the files in the zip are the files of 08 and 09. The same mock book is exported by the real 08 panel
// (Print PDF, EPUB) and the real 09 dialog (cover PDF, Kindle JPG), then 11 makes the zip.
// Print PDF, EPUB and Kindle JPG: the same bytes (SHA-256). The cover PDF holds its own time and ID, so its size
// and page count are compared. The copyright year is the year of each export, not today's.
const test = async page => {
  const { log, ok } = PU.log(), st = globalThis.__store, d = st.d;
  const at = Date.now(), took = (m) => log.push(`INFO ${m}: ${((Date.now() - at) / 1000).toFixed(1)} s`);
  const FILES = { pdf: 'application/pdf', epub: 'application/epub+zip', jpg: 'image/jpeg' };
  await BUILD.book(page);
  await page.setViewportSize({ width: 1440, height: 900 });

  /* 08 exports */
  d.format.last_pdf = null; d.format.last_epub = null;
  await PU.open(page, 8, 'Format');
  await page.waitForFunction(() => window.kdpBookSteps[8]._debug().build.state === 'ready', null, { timeout: 25000 });
  await ZIP.install(page);
  await page.click('[data-export]');
  const grab = async (press, type) => { await Promise.all([page.waitForEvent('download', { timeout: 25000 }), page.click(press)]); return ZIP.made(page, type); };
  const pdf = await grab('.fmt-exp[open] [data-pdf]', FILES.pdf);
  await page.waitForSelector('.fmt-exp[open] [data-epub]:not([disabled]):not([aria-disabled="true"])', { timeout: 10000 });
  const epub = await grab('.fmt-exp[open] [data-epub]', FILES.epub);
  ok(d.format.last_pdf && d.format.last_pdf.page_count === BUILD.PAGES, `08 made the Print PDF: ${d.format.last_pdf && d.format.last_pdf.page_count} pages, as the cover design says`);
  took('08 done');

  /* 09 exports */
  await PU.open(page, 9, 'Cover');
  await page.waitForFunction(() => { const E = window.kdpBookSteps[9]._debug(); return E && E.status === 'ready' && E.painted > 0; }, null, { timeout: 20000 });
  await ZIP.install(page);
  await page.click('[data-export]');
  await page.waitForSelector('[data-exdlg]');
  await page.click('label.cv-ex-box:has([data-ex-img])');   // no full image: it is not in the zip
  await page.click('[data-ex-go]');
  await page.waitForFunction(() => { const e = document.querySelector('[data-exdlg] .cv-ex'); return e && /done|failed/.test(e.dataset.exPhase); }, null, { timeout: 25000 });
  if (await page.$('[data-ex-failed]')) { ok(false, `09 export failed: ${await PU.txt(page, '[data-ex-failed]')} ${PU.mockErrors().join(', ')}`); return log.join('\n'); }
  const cover = await grab('[data-ex-file="print"] [data-ex-dl]', FILES.pdf);
  const kindle = await grab('[data-ex-file="kindle"] [data-ex-dl]', FILES.jpg);
  took('09 done');

  /* 11 makes the zip */
  const writes = st.writes.length, from = st.calls.length;
  await PU.open(page);
  await PU.state(page);
  await ZIP.install(page);
  const [z] = await Promise.all([page.waitForEvent('download', { timeout: 25000 }), page.click('[data-zip="start"]')]);
  const list = await ZIP.read(page), by = (re) => list.find((f) => re.test(f.name)) || {};
  const slug = 'micro-study-habits-for-busy-adult-learners';
  ok(z.suggestedFilename() === `${slug}-kdp-files.zip`, `the zip: ${z.suggestedFilename()}`);
  ok(JSON.stringify(list.map((f) => f.name)) === JSON.stringify([`${slug}-print-6x9.pdf`, `${slug}_6x9_48p_white_cover.pdf`, `${slug}-ebook.epub`, `${slug}_6x9_48p_white_kindle.jpg`, `${slug}-metadata.txt`]), `5 files in order: ${list.map((f) => f.name).join(', ')}`);
  const same = (a, b) => a.sha === b.sha && a.size === b.size && a.size > 1000;
  const zp = by(/print-6x9\.pdf$/), zc = by(/_cover\.pdf$/), ze = by(/\.epub$/), zk = by(/\.jpg$/);
  ok(same(zp, pdf), `Print PDF: the bytes of 08 (${zp.size} and ${pdf.size} B, ${String(zp.sha).slice(0, 12)} and ${pdf.sha.slice(0, 12)})`);
  ok(same(ze, epub), `EPUB: the bytes of 08 (${ze.size} and ${epub.size} B, ${String(ze.sha).slice(0, 12)} and ${epub.sha.slice(0, 12)})`);
  ok(same(zk, kindle), `Kindle JPG: the bytes of 09 (${zk.size} and ${kindle.size} B, ${String(zk.sha).slice(0, 12)} and ${kindle.sha.slice(0, 12)})`);
  ok(zc.size === cover.size && zc.size > 1000 && zc.pages === 1 && zc.head === '%PDF-', `cover PDF: the size of 09 (${zc.size} and ${cover.size} B), ${zc.pages} page`);
  ok(zp.pages === BUILD.PAGES, `Print PDF: ${zp.pages} pages`);
  const sheet = await page.evaluate(() => kdpPublishRules.metadataSheet(kdpBookSteps[11]._debug().data));
  ok(by(/\.txt$/).text === sheet && sheet.length > 500, `the metadata sheet is metadataSheet() (${sheet.length} characters)`);
  ok(st.writes.length === writes, 'the zip writes nothing');
  ok(st.calls.slice(from).filter((c) => /storage.*desk\.jpg/.test(c)).length === 1, 'the full-size cover picture is read once, for both covers');
  const year = new Date().getFullYear();
  ok(new RegExp(`${year}`).test(ze.copyright), `the copyright page: ${year}, the year of the export`);
  took('zip done');

  ok(PU.mockErrors().length === 0, `mock: no unknown call ${PU.mockErrors().join(', ')}`);
  return log.join('\n');
};

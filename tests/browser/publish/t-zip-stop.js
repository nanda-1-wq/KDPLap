// 11 Publish, Part 6: what ends a zip (98c "Zip stopped"), and that nothing is downloaded then.
// The book changes while it works (before the first file, and just before the zip is saved): the amber box names the file
// and has its Open link. Stop, and leaving 11. A file that cannot be made (the page engine, a cover picture, other pages
// than the record): the red box with the builder's own words. The connection goes. Try again after each.
const test = async page => {
  const { log, ok } = PU.log(), st = globalThis.__store, d = st.d;
  const say = () => page.$eval('[data-step-status]', (e) => e.textContent).catch(() => null);
  const open = async () => { globalThis.__modes = {}; st.hook = null; await PU.open(page); await PU.state(page); await ZIP.install(page); };
  const START = '[data-zip="start"]', BOX = '[data-zip-box]';
  await BUILD.book(page);
  const keep = JSON.stringify(d), reset = () => { const x = JSON.parse(keep); for (const k of Object.keys(x)) d[k] = x[k]; };
  let downloads = 0;
  page.on('download', () => { downloads++; });
  const none = async (m) => { await page.waitForTimeout(200); ok(downloads === 0 && !(await page.evaluate(() => window.__blobs.some((b) => b.type === 'application/zip'))), `${m}: no download, no zip was made`); };
  const box = () => page.evaluate(() => { const b = document.querySelector('[data-zip-box]'); return b && { phase: b.dataset.zipBox, title: b.querySelector('.pub-ban-title').textContent, text: [...b.querySelectorAll('.pub-ban-text')].map((e) => e.textContent).join(' / '),
    buttons: [...b.querySelectorAll('.btn')].map((e) => e.textContent.trim()).join(' | '), bg: getComputedStyle(b).backgroundColor }; });
  const runTo = async (id) => { await PU.hold(page, id); await page.click(START); await PU.held(page, id); };
  await page.setViewportSize({ width: 1440, height: 900 });

  /* ── A. The cover is exported again in another tab while it works ── */
  await open();
  await runTo('kindle');
  d.cover.key = '4'.repeat(32); d.cover.last.print = { ...d.cover.last.print, id: 'c9' };
  await PU.release(page);
  await PU.zipEnd(page, 'changed');
  let b = await box();
  ok(b.title === 'Your book changed while we worked' && b.text === 'The cover changed during the download, so we stopped. Try again for files that match.' && b.bg === 'rgb(253, 243, 220)', `changed: the amber box of 98c (${JSON.stringify(b)})`);
  ok(b.buttons === 'Try again | Open 09 Cover | Close', `its buttons: ${b.buttons}`);
  ok(await say() === 'Your book changed while we worked. The cover changed during the download, so we stopped. Try again for files that match.', 'the status line says it');
  ok(await page.evaluate(() => document.activeElement.dataset.zip === 'start'), 'focus: Try again');
  await none('changed');
  const [z] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click(START)]);
  ok(!!z && !(await page.$(BOX)), 'Try again makes the zip from the new read');
  downloads = 0;

  /* ── B. The text changed and is not exported again: just before the zip is saved ── */
  reset(); await open();
  let n = 0;
  st.hook = (name) => { if (name === 'format_json' && ++n === 2) { d.format.key = '5'.repeat(32); d.format.changed = true; } };   // the first read starts the zip, the second one ends it
  await page.click(START);
  await PU.zipEnd(page, 'changed');
  b = await box();
  ok(n === 2 && b.text === 'The Print PDF changed during the download, so we stopped. Export the Print PDF again in 08, then download.' && b.buttons === 'Open 08 Format | Close', `a key that moved at the last read stops it: ${b.text} (${b.buttons})`);
  ok((await PU.rows(page))[0].state.startsWith('Out of date: ') && (await PU.head(page)).off, 'the page shows the new read: Print PDF out of date, Finish book off');
  await none('moved at the last read');
  await page.click('[data-zip="close"]');
  ok(!(await page.$(BOX)) && (await PU.button(page)).off, 'Close: the button of the card is back, and waits for 08');

  /* ── C. Changed before the first file ── */
  reset(); await open();
  d.meta.keywords = ['other words'];
  await page.click(START);
  await PU.zipEnd(page, 'changed');
  b = await box();
  ok(b.text === '10 Metadata changed during the download, so we stopped. Try again for files that match.' && b.buttons === 'Try again | Open 10 Metadata | Close', `10 moved since the page was read: ${b.text}`);
  await none('10 moved');
  await page.click(`${BOX} [data-go="10"]`);
  await PU.title(page, 'Metadata');
  ok(true, 'its Open link opens 10');

  /* ── D. Stop, and leaving 11 ── */
  reset(); await open();
  await runTo('cover');
  await page.click('[data-zip="stop"]');
  ok(await say() === 'Stopped. No zip was saved.' && !!(await page.$(START)) && !(await page.$('.pub-steps')), `Stop: the rows and the button are back (${await say()})`);
  ok(await page.evaluate(() => document.activeElement.dataset.zip === 'start'), 'focus: Download');
  const calls = st.calls.length;
  await PU.release(page);
  await page.waitForTimeout(500);
  ok(st.calls.length === calls, 'nothing is read after Stop');
  await none('Stop');
  await runTo('epub');
  await page.evaluate(() => document.querySelector('.book-nav a[data-step="8"]').click());
  await PU.title(page, 'Format');
  await PU.release(page);
  await page.waitForTimeout(500);
  await none('leaving 11');

  /* ── E. A file that cannot be made ── */
  reset(); await open();
  globalThis.__modes = { pictureDown: true };
  await page.click(START);
  await PU.zipEnd(page, 'failed');
  b = await box();
  ok(b.title === 'The cover PDF could not be made' && /Desk photo/.test(b.text) && b.text.endsWith('No zip was saved. Your files in 08 and 09 are not changed.') && b.buttons === 'Try again | Close' && b.bg === 'rgb(253, 236, 234)', `a cover picture that does not load: ${JSON.stringify(b)}`);
  await none('a picture failed');
  globalThis.__modes = {};
  await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click(START)]);
  ok(true, 'Try again works when the picture is back');
  downloads = 0;
  await open();
  await page.evaluate(() => { kdpPublishZip.test.fail = (id) => (id === 'pdf' ? { kind: 'check', check: 'Fonts' } : null); });
  await page.click(START);
  await PU.zipEnd(page, 'failed');
  b = await box();
  ok(b.title === 'The Print PDF could not be made' && b.text.startsWith('The PDF failed a check: Fonts. Nothing was downloaded.'), `the words of 08 for a failed check: ${b.text}`);
  await page.evaluate(() => { kdpPublishZip.test.fail = null; });
  d.format.last_pdf.page_count = 50;   // the record says 50, the text makes 48
  await open();
  await page.click(START);
  await PU.zipEnd(page, 'failed');
  b = await box();
  ok(b.text.startsWith('It has 48 pages now, and your last export has 50. Export it again in 08, then download.') && b.buttons === 'Try again | Open 08 Format | Close', `other pages than the record: ${b.text} (${b.buttons})`);
  await none('a file failed');

  /* ── F. The connection goes while it works ── */
  reset(); await open();
  await runTo('sheet');
  await page.context().setOffline(true);
  globalThis.__modes = { fail: 'cover_json' };   // a mocked route answers offline too, so the read fails here by hand
  await PU.release(page);
  await PU.zipEnd(page, 'failed');
  b = await box();
  ok(b.title === 'We couldn’t read your book' && b.text.startsWith('Check your connection, then try again.') && await page.$eval(START, (e) => e.disabled), `offline at the last read: ${b.text}, Try again waits`);
  await page.context().setOffline(false);
  await page.waitForTimeout(200);
  ok(!(await page.$eval(START, (e) => e.disabled)), 'back online: Try again is on');
  await none('offline');

  ok(st.writes.length === 0, `nothing is written (${st.writes.map((w) => w.name).join()})`);
  ok(PU.mockErrors().length === 0, `mock: no unknown call ${PU.mockErrors().join(', ')}`);
  return log.join('\n');
};

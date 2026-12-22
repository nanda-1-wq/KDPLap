// v3 stage 3 Part 10: what ends an A+ zip (99d card 9). Stop; a picture that could not be made, and one that is too big;
// another tab changed the page or the book while it worked (read again right before the save); an edit here; leaving the
// page; offline. In every case no zip is downloaded and nothing is written.
const test = async page => {
  const { log, ok } = AP.log(), st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.context().setOffline(false);   // a test that stopped while offline leaves the browser so
  let downloads = 0;
  page.on('download', () => { downloads++; });
  const mods = [AP.mod('single_left', 1, { text: { heading: 'Start Tonight', body: 'One small block.' } }, [AP.good(600, 600)]), AP.mod('single_right', 2, { text: { heading: 'Keep Going', body: 'One more.' } }, [AP.good(600, 600)])];
  const F1 = '01-left-image', F2 = '02-right-image';
  await AP.mods(page, mods);
  const none = async (m) => { await page.waitForTimeout(150); return ok(downloads === 0 && st.writes.length === 0, `${m}: no zip, nothing written (${downloads}, ${st.writes.length})`); };
  const run = async (id) => { await AP.hold(page, id); await page.focus('[data-ap-dl-start]'); await page.keyboard.press('Enter'); await AP.held(page, id); };

  /* ── A. Stop ── */
  await run(F2);
  await page.focus('[data-ap-dl-stop]');
  await page.keyboard.press('Enter');
  ok((await AP.dl(page)).state === '' && await AP.focused(page) === 'data-ap-dl-start' && await AP.status(page) === 'Stopped. No zip was saved.', 'Stop: the button is back with the focus, and the status line says it');
  await AP.release(page);
  await none('after Stop');

  /* ── B. A picture that could not be made ── */
  const fail = (id, e) => page.evaluate(([id, e]) => { window.kdpAplus.download.test.fail = (f) => (f === id ? Object.assign(new Error('mock'), e) : null); }, [id, e]);
  await fail(F2, { code: 'file_size' });
  await page.click('[data-ap-dl-start]');
  await AP.zipEnd(page, 'failed');
  let d = await AP.dl(page);
  ok(d.box.startsWith('The zip could not be made Picture 02 is over 2 MB even as a JPG. Make it simpler, then try again. No zip was saved.') && d.buttons.join() === 'Try again,Edit picture 02,Close', `too big: its words, Edit picture 02 (${d.box})`);
  ok(await AP.focused(page) === 'data-ap-dl-start' && /The zip could not be made\. Picture 02 is over/.test(await AP.status(page)), 'the focus is on Try again; the status line says it');
  await none('a failed picture');
  await page.click('[data-ap-dl-edit]');
  await AP.edReady(page);
  ok((await AP.ed(page)).module === 'mod-2', 'Edit picture 02 opens that picture');
  await page.click('[data-ape-done]');
  await AP.drawn(page);
  await fail(F1, {});
  if ((await AP.dl(page)).state === 'failed') await page.click('[data-ap-dl-close]');
  await page.click('[data-ap-dl-start]');
  await AP.zipEnd(page, 'failed');
  d = await AP.dl(page);
  ok(/Picture 01 could not be made\. Check your connection, then try again\. No zip was saved\./.test(d.box) && !/Edit picture/.test(d.box), 'another error: Try again, no Edit picture');
  await page.click('[data-ap-dl-close]');
  ok((await AP.dl(page)).state === '' && await AP.focused(page) === 'data-ap-dl-start', 'Close takes the box away');
  await page.evaluate(() => { window.kdpAplus.download.test.fail = null; });
  st.writes.length = 0;

  /* ── C. The page changed in another tab during the work ── */
  await run(F2);
  st.d.row.modules[1].text.heading = 'Keep It Up';
  st.d.row.rev += 1;
  await AP.release(page);
  await AP.zipEnd(page, 'changed');
  d = await AP.dl(page);
  ok(d.box === 'Your book changed while we worked Module 02 was edited in another tab, so we stopped. Try again for files that match. Try again Close', `the page changed: 99d’s words (${d.box})`);
  ok(await page.$eval('[data-ap-module="mod-2"] [data-ap-heading]', (e) => e.value) === 'Keep It Up' && await AP.focused(page) === 'data-ap-dl-start', 'the page shows the other tab’s words; the focus is on Try again');
  await none('a changed page');
  await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('[data-ap-dl-start]')]);
  await AP.zipEnd(page, 'done');
  ok(downloads === 1 && /Keep It Up/.test((await AZIP.read(page))[2].text), 'Try again makes a zip that matches');
  downloads = 0;

  /* ── D. The book changed, at the same rev ── */
  await run(F1);
  st.d.book.subtitle = 'Another subtitle';
  await AP.release(page);
  await AP.zipEnd(page, 'changed');
  ok(/Your title changed in another tab, so we stopped\. Look at your pictures, then try again\./.test((await AP.dl(page)).box), 'the book changed: it says what');
  await none('a changed book');
  await page.click('[data-ap-dl-close]');

  /* ── E. An edit here while it works ── */
  await run(F2);
  await page.fill('[data-ap-module="mod-1"] [data-ap-heading]', 'Start Now and Then');
  await AP.release(page);
  await AP.zipEnd(page, 'changed');
  ok(/You changed the page while we worked, so we stopped\. Try again for files that match\./.test((await AP.dl(page)).box) && await page.$eval('[data-ap-module="mod-1"] [data-ap-heading]', (e) => e.value) === 'Start Now and Then', 'an edit here: it stops, and the edit stays');
  ok(await page.evaluate(() => document.activeElement.matches('[data-ap-heading]')), 'the focus stays in the field');
  await AP.saved(page);
  ok(downloads === 0 && st.writes.every((w) => w.name === 'book_aplus'), 'no zip; only the edit is saved');
  return log.join('\n');
};

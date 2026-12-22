// v3 stage 3 Part 10: Download without a connection (99c), with a save that fails, with another tab's save, when the page
// is left, and with a picture whose PNG would be 2 MB or more (it goes in as a JPG).
const test = async page => {
  const { log, ok } = AP.log(), st = globalThis.__store;
  AP.ALLOWED = ['book_aplus', 'book_aplus_history', 'cover_assets'];
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.context().setOffline(false);
  let downloads = 0;
  page.on('download', () => { downloads++; });
  const one = () => [AP.mod('single_left', 1, { text: { heading: 'Start Tonight', body: 'One small block.' } }, [AP.good(600, 600)]), AP.mod('image_overlay', 2, {}, [AP.good(1940, 600)])];
  await AP.mods(page, one());

  /* ── A. Offline ── */
  const net = async (on) => { await page.context().setOffline(!on); await page.waitForTimeout(150); };
  await net(false);
  let d = await AP.dl(page);
  ok(!d.on && d.wait === 'You’re offline. Download waits until you are back online.', `offline: off, and it says why (${d.wait})`);
  await page.click('[data-ap-dl-start]', { force: true });
  ok(downloads === 0 && (await AP.dl(page)).state === '', 'a press makes nothing');
  await net(true);
  d = await AP.dl(page);
  ok(d.on && !d.wait, 'back online: on again');

  /* ── B. The connection goes during the work ── */
  await AP.hold(page, '02-image-overlay');
  await page.click('[data-ap-dl-start]');
  await AP.held(page, '02-image-overlay');
  await net(false);
  globalThis.__modes.fail = 'aplus_json';   // the mock answers without a network: it has to fail by itself
  await AP.release(page);
  await AP.zipEnd(page, 'failed');
  d = await AP.dl(page);
  ok(downloads === 0 && /No zip was saved\./.test(d.box) && !/Try again Close/.test(d.box) && /offline/.test(d.wait), `the last read fails: no zip, no Try again while offline (${d.box} | ${d.wait})`);
  globalThis.__modes = {};
  await net(true);
  ok((await AP.dl(page)).buttons.includes('Try again'), 'back online: Try again is there');
  await page.click('[data-ap-dl-close]');

  /* ── C. The page could not be saved first ── */
  globalThis.__modes.saveFail = 1;
  await page.fill('[data-ap-module="mod-1"] [data-ap-heading]', 'Start This Week');
  await page.click('[data-ap-dl-start]');
  await AP.zipEnd(page, 'failed');
  ok(/^Your page is not saved yet The zip is made from the saved page\. Press Retry next to “Not saved”, then try again\. No zip was saved\./.test((await AP.dl(page)).box) && downloads === 0, `a save that failed: no zip (${(await AP.dl(page)).box})`);
  await page.click('[data-view-save] button');
  await AP.saved(page);

  /* ── D. Another tab saved: the question comes first ── */
  st.d.row.rev += 1;
  await page.fill('[data-ap-module="mod-1"] [data-ap-heading]', 'Start Today');
  await page.click('[data-ap-dl-start]');
  await AP.dialog(page, 'conflict');
  ok(downloads === 0 && (await AP.dl(page)).state !== 'run', 'another tab’s save: which version to keep, and no zip');
  await page.click('dialog[data-ap-dialog="conflict"] [data-ap-keep-mine]');
  await AP.gone(page);
  await AP.saved(page);

  /* ── E. Leaving the page ends the zip ── */
  await AP.hold(page, '02-image-overlay');
  await page.click('[data-ap-dl-start]');
  await AP.held(page, '02-image-overlay');
  await page.click('[data-back]');
  await AP.title(page, 'Publish');
  await AP.release(page);
  await page.waitForTimeout(300);
  ok(downloads === 0 && !(await page.evaluate(() => window.kdpAplusPage._debug().download.making)), 'leaving the page: nothing goes on, nothing is downloaded');
  await AP.open(page);
  ok((await AP.dl(page)).state === '', 'and the page opens with the button');

  /* ── F. A PNG of 2 MB or more: a JPG ── */
  await AP.change(page, 2);
  await AP.ticks(page);
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 1940; c.height = 600;
    const g = c.getContext('2d'), im = g.createImageData(1940, 600), n = im.data;
    let s = 7;
    for (let i = 0; i < n.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; n[i] = i % 4 === 3 ? 255 : 90 + ((s >>> 8) % 80); }
    g.putImageData(im, 0, 0);
    const b = await new Promise((f) => c.toBlob(f, 'image/png')), dt = new DataTransfer();
    dt.items.add(new File([b], 'noise.png', { type: 'image/png' }));
    const i = document.querySelector('[data-apc-file]'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForSelector('[data-apc-use]:not([aria-disabled="true"])', { timeout: 8000 });
  await page.click('[data-apc-use]');
  await AP.gone(page);
  await AP.saved(page);
  await AP.drawn(page);
  if (await page.$eval('[data-ap-module]:nth-child(2) [data-ap-alt]', (e) => !e.value)) { await page.fill('[data-ap-module]:nth-child(2) [data-ap-alt]', 'A gray grain'); await AP.saved(page); }
  await page.waitForSelector('[data-ap-dl-start]:not([aria-disabled="true"])', { timeout: 4000 });
  await page.click('[data-ap-dl-start]');
  await AP.zipEnd(page, 'done');
  const z = await AZIP.read(page), f = z[1];
  ok(f.name === '02-image-overlay.jpg' && f.kind === 'jpg' && f.rgb && f.w === 1940 && f.h === 600 && f.size < 2e6, `the grain is a JPG, RGB, 1940 × 600, under 2 MB (${JSON.stringify(f)})`);
  ok(/02-image-overlay\.jpg/.test(z[2].text) && !/02-image-overlay\.png/.test(z[2].text), 'the text file names the JPG');
  AP.allowList(ok);
  return log.join('\n');
};

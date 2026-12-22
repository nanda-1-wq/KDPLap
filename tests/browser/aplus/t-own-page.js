// v3 stage 3 Part 7: a page picture (99e cards 16 and 17): the Print PDF is made in the browser when the picture is picked,
// its page is drawn, and the picture is kept with source 'book' and its rights time (security L1 of Part 1). It is a
// picture layer: a page carries the book's own words, so no "no words" tick is claimed for it. Reads export_json and
// format_json; writes the row, the snapshot and the page. A build that fails changes nothing.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  AP.ALLOWED = ['book_aplus', 'book_aplus_history', 'cover_assets'];
  await page.setViewportSize({ width: 1440, height: 900 });
  AP.buildBook();
  st.d.pictures = 20;
  await AP.prep(page);
  st.writes.length = 0; st.storage.length = 0;

  const make = async (n, kind, words) => {
    await AP.change(page, n, 'book');
    await page.click(`[data-apc-kind="${kind}"]`);
    await page.click('[data-apc-use]');
    await page.waitForSelector('[data-apc-busy]', { timeout: 3000 });
    const busy = await AP.txt(page, '[data-apc]');
    ok(busy.includes(words) && busy.includes('This takes a moment. The picture is kept with its date and counts in your 600 pictures.'), `${kind}: the being-made words (${busy})`);
    await page.waitForFunction(() => !document.querySelector('dialog[data-ap-dialog]') || document.querySelector('[data-apc-err]'), null, { timeout: 20000 });
    const e = await page.$('[data-apc-err]');
    if (e) { ok(false, `${kind} failed: ${await AP.txt(page, '[data-apc-err]')}`); await page.click('[data-ap-dlg-cancel]'); return null; }
    await AP.saved(page);
    return AP.pic(n - 1);
  };
  const a = await make(4, 'page_spread', 'Building the page spread from your Print PDF…');
  const row = st.d.uploads[0];
  ok(row && row.source === 'book' && !!row.rights_at && row.name === 'Page spread' && row.width === 1940 && row.height === 1200, `kept with source 'book', its rights time and its name (${row && `${row.source} ${row.name} ${row.width} × ${row.height}`})`);
  ok(a && a.own === null && a.made.template === 'page_spread' && a.layers.length === 1 && a.layers[0].type === 'image' && a.layers[0].asset === row.id && a.layers[0].w === 970 && a.layers[0].h === 600, 'one picture layer over the whole picture, no "own" and no tick claimed');
  ok(st.writes.map((w) => `${w.method} ${w.name}`).join() === 'POST cover_assets,POST book_aplus_history,PATCH book_aplus', `the row, the snapshot, the page (${st.writes.map((w) => w.name)})`);
  ok(!(await AP.rules(page, 3)).some((r) => ['no_words', 'picture_missing', 'book_changed'].includes(r)), 'the rules ask no tick for a page of the book');
  ok((await AP.txt(page, '[data-ap-module]:nth-child(4)')).includes('From your Print PDF'), 'the card says where it comes from');

  await make(5, 'page_contents', 'Building the contents page from your Print PDF…');
  await make(5, 'page_chapter', 'Building the chapter’s first page from your Print PDF…');
  const pages = await page.evaluate(() => window.kdpAplus.pagePicture.last);
  ok(pages && pages.contents > 1 && pages.contents < pages.chapter && pages.spread[1] === pages.spread[0] + 1 && pages.spread[0] % 2 === 0, `the pages it found (${JSON.stringify(pages)})`);
  ok(/Contents/.test(pages.words.contents) && /The Ten-Minute Block/i.test(pages.words.chapter), `they are the contents page and the first chapter (${pages.words.contents.slice(0, 40)} | ${pages.words.chapter.slice(0, 60)})`);
  ok(st.d.uploads.length === 3 && st.d.pictures === 23, 'three pictures more, each counted');

  // The book cannot be read: 08's words, nothing changed, Try again.
  const n = st.writes.length, was = JSON.stringify(AP.pic(0));
  await page.route('**/rest/v1/rpc/export_json*', (r) => r.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"message":"down"}' }));
  await AP.change(page, 1, 'book');
  await page.click('[data-apc-kind="page_spread"]'); await page.click('[data-apc-use]');
  await page.waitForSelector('[data-apc-err]', { timeout: 10000 });
  const er = await AP.txt(page, '[data-apc-err]');
  ok(er.includes('The picture could not be made') && er.includes('Nothing was saved.') && er.includes('Try again') && st.writes.length === n && JSON.stringify(AP.pic(0)) === was, `the words, and nothing changed (${er})`);
  await page.unroute('**/rest/v1/rpc/export_json*');
  await page.click('[data-ap-dlg-cancel]');
  AP.allowList(ok);
  return log.join('\n');
};

// v3 stage 3 Part 7: Change picture, Upload your own (99e cards 13 and 14's crop). The 2 ticks come first; each upload
// error in 99e's words; the crop at the module's 970 × 600; then the file and its row, a 'remake' snapshot of the page as
// it was, and the module with own set, its layers empty and its alt text empty (Decided at STOP 2, Q6). The "no words"
// time is the server's and keeps its first value (0043 aplus_stamp).
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  AP.ALLOWED = ['book_aplus', 'book_aplus_history', 'cover_assets'];
  await page.setViewportSize({ width: 1440, height: 900 });
  st.d.pictures = 37;
  await AP.prep(page, (m) => { m[0].pics[0].alt = 'The old alt text'; m[0].pics[0].prompt = 'A desk at dawn'; });
  const old = JSON.parse(JSON.stringify(AP.pic(0)));
  st.writes.length = 0; st.d.history = [];

  await AP.change(page, 1, 'own');
  ok((await AP.txt(page, '#ap-dlg-title')) === 'Change picture of module 01', `the dialog names the module (${await AP.txt(page, '#ap-dlg-title')})`);
  const words = await AP.txt(page, '[data-apc]');
  for (const w of ['Drop a JPG or PNG here', 'At least 970 × 600 for this module. Up to 10 MB.', 'Choose a file', 'I own this picture or have the right to use it.',
    'There are no words on this picture. NicheInk can’t read them, and KDP checks them.', 'Both ticks are needed.']) ok(words.includes(w), `99e card 13 says: ${w}`);
  ok((await page.getAttribute('[data-apc-choose]', 'aria-disabled')) === 'true', 'Choose a file is off before the ticks');
  await AP.give(page, '[data-apc-file]', { w: 1200, h: 900 });
  ok((await page.getAttribute('[data-apc]', 'data-apc-step')) === 'pick' && (await AP.status(page)).includes('Both ticks are needed.'), 'a file without the ticks is not read, and the status line says why');
  await page.check('[data-apc-rights]');
  ok((await page.getAttribute('[data-apc-choose]', 'aria-disabled')) === 'true', 'one tick is not enough');
  await page.check('[data-apc-nowords]');
  ok((await page.getAttribute('[data-apc-choose]', 'aria-disabled')) === null, 'both ticks: Choose a file is on');

  // Each error of 99e, with its title and its text; nothing is sent.
  const err = async (o, title, text) => {
    await AP.give(page, '[data-apc-file]', o);
    await page.waitForFunction((t) => { const e = document.querySelector('[data-apc-err]'); return e && e.innerText.includes(t); }, title, { timeout: 8000 }).catch(() => {});
    const e = (await page.$('[data-apc-err]')) ? await AP.txt(page, '[data-apc-err]') : '';
    ok(e.includes(title) && e.includes(text), `${title}: ${text} (${e})`);
  };
  await err({ w: 640, h: 400 }, 'This picture is too small', 'It is 640 × 400. This module needs at least 970 × 600.');
  await err({ raw: 'not a picture', name: 'notes.txt' }, 'This file type can’t be used', 'Use a JPG or PNG.');
  await err({ w: 1200, h: 900, pad: 10485760 }, 'This file is over 10 MB', 'Make it smaller, then try again.');
  ok(await page.$eval('[data-apc-err]', (e) => e.getAttribute('role') === 'alert' && !!e.querySelector('svg')), 'an error is an alert with an icon');
  ok(!st.writes.length && !st.storage.length, 'no error wrote anything');

  // The crop: the frame, Zoom, the drag. Then Use this picture.
  await AP.give(page, '[data-apc-file]', { w: 2400, h: 1600 });
  await AP.step(page, 'crop');
  const crop = await AP.txt(page, '[data-apc]');
  ok(crop.includes('Drag to place it. The frame is 970 × 600.') && crop.includes('Zoom'), `the crop step (${crop})`);
  const box = await page.$eval('[data-apc-frame]', (c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  ok(Math.abs(box.w / box.h - 970 / 600) < 0.02, `the frame has the module's shape (${(box.w / box.h).toFixed(3)})`);
  await page.$eval('[data-apc-zoom]', (i) => { i.value = i.max; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.mouse.move(box.x + box.w / 2, box.y + box.h / 2);
  await page.mouse.down(); await page.mouse.move(box.x + box.w / 2 + 3000, box.y + box.h / 2, { steps: 4 }); await page.mouse.up();
  await page.click('[data-apc-use]');
  await AP.gone(page);
  await AP.saved(page);

  const order = st.writes.map((w) => `${w.method} ${w.name}`);
  ok(order.join() === 'POST cover_assets,POST book_aplus_history,PATCH book_aplus', `the row, the snapshot, then the page (${order})`);
  const row = st.d.uploads[0], pic = AP.pic(0);
  ok(row && row.source === 'upload' && !!row.rights_at && row.name === 'my-desk-photo.jpg', `the row: an upload with its rights time and its name (${row && row.name})`);
  ok(row && row.width >= 970 && row.height >= 600 && Math.abs(row.width / row.height - 970 / 600) < 0.01, `the kept file is the chosen area, big enough (${row && row.width} × ${row && row.height})`);
  const px = await page.evaluate(async (id) => { const r = window.kdpAplusPage._debug().assets.find((a) => a.id === id); const f = await kdp.downloadCoverAsset(r.path); const b = await createImageBitmap(f.data);
    const c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d'); g.drawImage(b, 0, 0); return [...g.getImageData(b.width - 5, 20, 1, 1).data.slice(0, 3)]; }, row.id);
  ok(px[2] > px[0], `dragged to the right at full zoom: only the left half (blue) is in it (${px})`);
  ok(pic.id === old.id && pic.own && pic.own.asset === row.id && !!pic.own.no_words_at, 'the picture keeps its id; own holds the file and its "no words" time');
  ok(Array.isArray(pic.layers) && pic.layers.length === 0 && pic.made === null, 'its layers are empty and it is not "made from your book"');
  ok(pic.alt === '' && pic.prompt === old.prompt, 'the alt text waits for the writer; the prompt stays');
  const snap = st.d.history.at(-1);
  ok(snap.reason === 'remake' && JSON.stringify(snap.modules[0].pics[0]) === JSON.stringify(old), "the 'remake' snapshot holds the old picture, layers and all");
  ok((await AP.rules(page, 0)).includes('alt_missing') && !(await AP.rules(page, 0)).includes('no_words'), 'the rules: alt_missing, not no_words');
  const card = await AP.txt(page, '[data-ap-module]:first-child');
  ok(card.includes('Your picture') && card.includes('You confirmed: no words on it') && card.includes('You confirmed: you own it') && card.includes('Say what the picture shows.') && !card.includes('Made from your book'), 'the card says what you confirmed and asks for the alt text');
  await AP.drawn(page);
  const shown = await page.evaluate(() => { const c = document.querySelector('[data-ap-module] canvas.ap-canvas'), g = c.getContext('2d'); return [...g.getImageData(c.width / 2, c.height / 2, 1, 1).data.slice(0, 3)]; });
  ok(shown[2] > shown[0], `the card shows the picture (${shown})`);
  ok(await page.evaluate(() => document.activeElement && document.activeElement.matches('[data-ap-module]:first-child h2')), 'the focus is on the module');
  const ready = () => page.evaluate(() => !!document.querySelector('[data-ap-module]:first-child [data-ap-chip][data-level="ok"]'));
  ok(!(await ready()), 'no alt text yet: the module is not Ready');

  // The tick keeps its first time over later saves.
  const first = pic.own.no_words_at;
  await page.fill('[data-ap-module]:first-child [data-ap-alt]', 'A desk by a window');
  await AP.saved(page, 'saving').catch(() => {});
  await AP.saved(page);
  ok(AP.pic(0).alt === 'A desk by a window' && AP.pic(0).own.no_words_at === first, 'a later save keeps the first "no words" time');
  ok(!(await AP.rules(page, 0)).includes('alt_missing'), 'alt text typed: alt_missing goes');
  ok(await ready(), 'and the module is Ready');
  ok(st.d.pictures === 38, 'one more picture is kept');
  AP.allowList(ok);
  return log.join('\n');
};

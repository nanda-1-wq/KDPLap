// v3 stage 3 Part 5: "Your book changed since" (99d card 4): made.key differs → the chip, the words, Keep this picture
// (the new key, no snapshot) and Remake from the book (the confirm, a 'remake' snapshot first, the new picture keeps
// its id and its alt text). A picture that could not be made (99d card 3): the cover picture does not load; Retry.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  await AP.saved(page);
  await page.fill('[data-ap-module]:nth-child(4) [data-ap-alt]', 'A list of the six chapters');
  await AP.saved(page);
  const chips = () => page.$$eval('[data-ap-module]', (a) => a.map((c) => (c.querySelector('[data-ap-chip]') ? c.querySelector('[data-ap-chip]').innerText.trim() : '')));
  ok((await chips()).every((c) => c === 'Ready'), 'all 5 Ready');

  // A chapter is renamed in 05: only the chapters picture changed.
  st.d.chapters[2].title = 'Map Your Energy';
  await AP.open(page);
  const c1 = await chips();
  ok(c1.join() === 'Ready,Ready,Ready,Book changed,Ready', `only module 04 says Book changed (${c1})`);
  const ch = await page.evaluate(() => { const c = document.querySelector('[data-ap-module]:nth-child(4) [data-ap-changed]'); return c && c.innerText.replace(/\s+/g, ' ').trim(); });
  ok(ch === 'Your chapters or cover changed after this picture was made. The picture still shows the old ones. Remake from the book Keep this picture', `the words of 99d card 4 (${ch})`);
  const chipLook = await page.$eval('[data-ap-module]:nth-child(4) [data-ap-chip]', (e) => ({ svg: !!e.querySelector('svg'), level: e.dataset.level }));
  ok(chipLook.svg && chipLook.level === 'warn', 'the chip has an icon and a word, in the warning color');

  // Keep this picture: the new key is saved, no snapshot, the chip is Ready again.
  st.writes.length = 0;
  await page.click('[data-ap-module]:nth-child(4) [data-ap-keep]');
  await AP.saved(page);
  ok(!AP.writes('book_aplus_history').length && AP.writes('book_aplus', 'PATCH').length === 1, `Keep saves, with no snapshot (${st.writes.map((x) => x.name)})`);
  ok((await chips())[3] === 'Ready', 'Ready again');
  await AP.open(page);
  ok((await chips())[3] === 'Ready', 'opened again: still Ready (the key was saved)');
  const oldText = JSON.stringify(st.d.row.modules[3].pics[0].layers);
  ok(!oldText.includes('Map Your Energy'), 'the kept picture still shows the old chapter');

  // Remake: the confirm (Cancel writes nothing), then the 'remake' snapshot and the new picture.
  st.d.chapters[4].title = 'When a Week Falls Apart';
  await AP.open(page);
  st.writes.length = 0;
  await page.click('[data-ap-module]:nth-child(4) [data-ap-remake]');
  await AP.dialog(page, 'remake');
  const d = await page.evaluate(() => { const g = document.querySelector('dialog[data-ap-dialog]'); return { t: g.querySelector('h2').textContent, x: g.querySelector('#ap-dlg-text').textContent, b: [...g.querySelectorAll('.dialog-foot button')].map((b) => b.textContent.trim()) }; });
  ok(d.t === 'Remake this picture from your book?' && d.x === 'Your edits on this picture are replaced. The old picture is kept in Earlier versions, so you can get it back.' && d.b.join() === 'Cancel,Remake', `the confirm (${JSON.stringify(d)})`);
  await page.click('[data-ap-dlg-cancel]');
  await AP.gone(page);
  ok(!st.writes.length, 'Cancel writes nothing');
  const before = st.d.row.modules[3].pics[0];
  await page.click('[data-ap-module]:nth-child(4) [data-ap-remake]');
  await AP.dialog(page, 'remake');
  await page.click('[data-ap-dlg-go]');
  await AP.gone(page);
  await AP.saved(page);
  await AP.drawn(page);
  const w = st.writes.map((x) => `${x.method} ${x.name}${x.body.reason ? ' ' + x.body.reason : ''}`);
  ok(w[0] === 'POST book_aplus_history remake' && w[1] === 'PATCH book_aplus' && JSON.stringify(st.writes[0].body.modules[3].pics[0].layers) === JSON.stringify(before.layers), `the old page is kept first (${w})`);
  const now = st.d.row.modules[3].pics[0];
  ok(JSON.stringify(now.layers).includes('Map Your Energy') && JSON.stringify(now.layers).includes('When a Week Falls Apart'), 'the new picture shows the chapters of today');
  ok(now.id === before.id && now.alt === 'A list of the six chapters' && now.made.key !== before.made.key, `same picture id, the alt text kept, a new key (${now.id === before.id}, ${now.alt})`);
  ok((await chips())[3] === 'Ready' && (await AP.status(page)) === 'Picture 04 remade from your book.', `Ready, and the status line says it (${await AP.status(page)})`);

  // A picture that could not be made (99d card 3): the cover has a picture, and its file does not load.
  st.d.cover.layers.push({ id: 9, type: 'image', name: 'Photo', asset: 'aset-1', natW: 1200, natH: 1800, x: 380, y: 80, w: 300, h: 450 });
  st.d.assets = [{ id: 'aset-1', path: `${'00000000-0000-4000-8000-000000000001'}/aset-1.png`, width: 1200, height: 1800, name: 'photo.png' }];
  globalThis.__modes = { picDown: true };
  await AP.open(page);
  const failed = await page.$$eval('[data-ap-failed]', (a) => a.map((e) => ({ t: e.querySelector('.ap-ban-title').textContent, x: e.querySelector('.ap-ban-text').textContent.trim(), role: e.getAttribute('role'), retry: !!e.querySelector('[data-ap-redraw]') })));
  ok(failed.length >= 1 && failed.every((f) => /^Picture 0\d could not be made$/.test(f.t) && f.role === 'alert' && f.retry), `99d card 3 on each picture with the cover (${JSON.stringify(failed)})`);
  const n = failed.length;
  ok(failed[0].x === `The cover picture did not load. The other ${5 - n === 1 ? 'picture is' : `${5 - n} pictures are`} ready.`, `the others are ready (${failed[0].x})`);
  ok((await page.$$('[data-ap-pic] canvas')).length === 5 - n, `the other pictures are drawn (${(await page.$$('[data-ap-pic] canvas')).length})`);
  ok(/could not be made\. The cover picture did not load\./.test(await AP.status(page)), `the status line says it (${await AP.status(page)})`);
  globalThis.__modes = {};
  await page.click('[data-ap-failed] [data-ap-redraw]');
  await AP.drawn(page);
  ok(!(await page.$('[data-ap-failed]')) && (await page.$$('[data-ap-pic] canvas')).length === 5, `Retry draws them (${JSON.stringify((await AP.dbg(page)).drawn)}, ${await AP.status(page)}, ${st.calls.filter((c) => /storage|ERR/.test(c)).slice(-4)})`);

  AP.allowList(ok);
  return log.join('\n');
};

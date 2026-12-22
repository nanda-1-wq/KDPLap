// v3 stage 3 Part 7: the remove question of 09's Uploads when A+ Content uses the picture too (design 99e), as an own
// picture or as a picture layer, in this book or another one; the old question, word for word, when A+ does not; a read
// that fails says so. Removing works as before (the row, then the file) and writes nothing to book_aplus.
const test = async page => {
  const { log, ok } = CV.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await CV.open(page, { design: 'band' });
  await PIC.ready(page);
  for (const [k, name] of [['a', 'desk.jpg'], ['b', 'notebook.jpg']]) { await PIC.make(page, k, { w: 900, h: 600, type: 'image/jpeg', name }); await PIC.pick(page, k); await PIC.idle(page); }
  await PIC.drawn(page);
  await page.evaluate(() => { const E = window.kdpBookSteps[9]._debug(); E.removeIds([E.cover.layers.find((l) => l.name === 'notebook.jpg').id]); });
  await CV.settled(page, 'saved');
  const desk = st.assets.find((a) => a.name === 'desk.jpg'), note = st.assets.find((a) => a.name === 'notebook.jpg');
  const own = (id) => ({ own: { asset: id, no_words_at: '2026-12-01T00:00:00Z' }, layers: [] }), layer = (id) => ({ own: null, layers: [{ id: 1, type: 'image', asset: id }] }), none = { own: null, layers: [] };
  const OTHER = 'b0000002-0000-4000-8000-000000000002', END = ' The file is deleted. This cannot be undone.';
  const ask = async (id) => { await page.click(`[data-up-x="${id}"]`); await page.waitForSelector('[data-uprm-go]'); return { t: await CV.txt(page, '.cv-uprm-t'), p: await CV.txt(page, '.cv-uprm-p'), go: await CV.txt(page, '[data-uprm-go]') }; };
  const cancel = async () => { await page.click('[data-uprm-cancel]'); await page.waitForFunction(() => !document.querySelector('[data-uprm]')); };

  // This cover and module 02 of this book: 99e's words.
  st.aplus = [{ book_id: FIX.BOOK, modules: [{ pics: [none] }, { pics: [own(desk.id)] }] }];
  let q = await ask(desk.id);
  ok(q.t === 'Remove this picture from Uploads?', `the title (${q.t})`);
  ok(q.p === `It is used on your cover and in A+ Content module 02. Both keep its place and show “Picture missing” until you choose another picture.${END}`, `99e's words (${q.p})`);
  ok(q.go === 'Remove picture', `the button (${q.go})`);
  ok(await page.$eval('[data-uprm]', (e) => e.getAttribute('role') === 'alertdialog' && !!e.querySelector('.cv-uprm-w svg') && document.activeElement.matches('[data-uprm-go]')), 'an alertdialog with its warning icon, the focus on Remove picture');
  await cancel();
  ok(await page.evaluate((id) => document.activeElement.matches(`[data-up-x="${id}"]`), desk.id), 'Cancel: the focus is back on its ×');

  // A+ only, one module and then three (a layer counts too; one module says it once).
  st.aplus = [{ book_id: FIX.BOOK, modules: [{ pics: [layer(note.id)] }] }];
  q = await ask(note.id);
  ok(q.p === `It is used in A+ Content module 01. It keeps its place and shows “Picture missing” until you choose another picture.${END}`, `A+ only (${q.p})`);
  await cancel();
  st.aplus = [{ book_id: FIX.BOOK, modules: [{ pics: [layer(note.id)] }, { pics: [none] }, { pics: [own(note.id), layer(note.id), none] }] }];
  q = await ask(note.id);
  ok(q.p === `It is used in A+ Content modules 01 and 03. They keep its place and show “Picture missing” until you choose another picture.${END}`, `two modules (${q.p})`);
  await cancel();
  // Another book's cover, one of My layouts and another book's A+.
  st.otherDesigns.push({ book_id: OTHER, layers: [{ id: 1, type: 'image', asset: note.id }] });
  st.my.push({ id: 'm1', name: 'Series', from_book_id: OTHER, from_title: 'Two', fmt: { ...FIX.fmt }, bg: '#FFFFFF', layers: [{ id: 1, type: 'image', asset: note.id }], thumb: null, exported_at: new Date().toISOString() });
  st.aplus.push({ book_id: OTHER, modules: [{ pics: [own(note.id)] }] });
  q = await ask(note.id);
  ok(q.p === `It is used on another book’s cover, in A+ Content modules 01 and 03, in the A+ Content of another book and in 1 of My layouts. They keep its place and show “Picture missing” until you choose another picture.${END}`, `every place is named (${q.p})`);
  await cancel();

  // A+ does not use it: today's question, word for word.
  st.aplus = [{ book_id: FIX.BOOK, modules: [{ pics: [none] }] }]; st.otherDesigns = []; st.my = [];
  q = await ask(desk.id);
  ok(q.t === 'Remove desk.jpg from Uploads?' && q.go === 'Remove' && q.p === `Used on 1 cover (this one). Those covers will show “Picture missing” and need a new picture before you export.${END}`, `the old question stays (${q.t} | ${q.p})`);
  await cancel();
  q = await ask(note.id);
  ok(q.p === `It is not used on any cover.${END}`, 'an unused picture: as before');
  await cancel();

  // The A+ read fails: it says it could not check.
  globalThis.__modes.aplusUseFail = 1;
  q = await ask(note.id);
  ok(q.p.startsWith('We couldn’t check which covers use this picture.'), `A+ could not be read (${q.p})`);
  await cancel();

  // Remove picture: the row, then the file; A+ is only read.
  st.aplus = [{ book_id: FIX.BOOK, modules: [{ pics: [own(desk.id)] }] }];
  await ask(desk.id);
  await page.click('[data-uprm-go]');
  await page.waitForFunction(() => !document.querySelector('[data-uprm]'));
  ok(!st.assets.some((a) => a.id === desk.id) && st.removed.includes(desk.path) && (await CV.txt(page, '[data-up-note]')) === 'desk.jpg was removed from Uploads.', 'removed: the row and the file, and the status line');
  ok(await page.evaluate((id) => { const E = window.kdpBookSteps[9]._debug(); return kdpCover.images.state(E, E.cover.layers.find((l) => l.asset === id)) === 'missing'; }, desk.id), 'the cover shows Picture missing');
  ok(!st.writes.some((w) => String(w.table).startsWith('book_aplus')) && !st.calls.some((c) => /^(POST|PATCH|DELETE) .*book_aplus/.test(String(c))), 'nothing is written to A+ Content');
  return log.join('\n');
};

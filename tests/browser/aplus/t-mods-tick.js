// v3 stage 3 Part 9: the "no words" tick of an upload used as a layer (0044, no_words_at). It is kept on the layer, so a
// reload does not ask again; the server keeps its first time; Replace takes the new file's tick; a page of the book has
// none. Then the tick of a picture uploaded in the editor.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  AP.ALLOWED = ['book_aplus', 'book_aplus_history', 'cover_assets'];
  await page.setViewportSize({ width: 1440, height: 900 });
  const desk = AP.asset(1, 'upload', 'Desk.png'), mug = AP.asset(2, 'upload', 'Mug.png'), pg = AP.asset(4, 'book', 'Page spread');
  st.d.uploads = [desk, mug, pg];
  await AP.mods(page, [AP.mod('single_left', 1), AP.mod('image_overlay', 2)]);
  const P = '[data-ape-panel]', layers = (i) => st.d.row.modules[i].pics[0].layers;
  const upload = async () => { await AP.tool(page, 'upload'); await page.waitForSelector(`${P} [data-add-asset="${desk.id}"]`, { timeout: 5000 }); };
  const save = async () => { await AP.saved(page, 'idle').catch(() => {}); await AP.saved(page); };

  await AP.edit(page, 1);
  await upload();
  await page.click(`${P} [data-add-asset="${desk.id}"]`);
  await page.waitForSelector('[data-ape-ask]');
  await page.check('[data-ape-ask-words]');
  await page.click('[data-ape-ask-go]');
  await save();
  const first = layers(0)[0].no_words_at;
  ok(layers(0)[0].asset === desk.id && typeof first === 'string', `the tick is saved on the layer (${first})`);
  ok(await AP.storedOk(page), 'the database takes it');

  // A reload forgets this visit's ticks: the page's own tick answers.
  await AP.open(page);
  await AP.edit(page, 1);
  await upload();
  await page.click(`${P} [data-add-asset="${desk.id}"]`);
  ok(!(await page.$('[data-ape-ask]')) && (await AP.ed(page)).layers.length === 2, 'after a reload it is not asked again');
  await save();
  ok(layers(0)[0].no_words_at === first && typeof layers(0)[1].no_words_at === 'string', 'the first layer keeps its first time, the second has a tick too');

  // Another picture of the page: the tick of the same file counts there.
  await page.click('[data-ape-done]');
  await AP.edit(page, 2);
  await upload();
  await page.click(`${P} [data-add-asset="${desk.id}"]`);
  ok(!(await page.$('[data-ape-ask]')), 'the same file on another module: not asked');
  // A page of the book: never asked, no tick.
  await page.click(`${P} [data-add-asset="${pg.id}"]`);
  await save();
  ok(layers(1)[1].asset === pg.id && !('no_words_at' in layers(1)[1]), 'a page of the book has no tick');

  // An edit of the layer keeps its tick. Replace: the new file's own tick, asked for first.
  const id = layers(1)[0].id, was = layers(1)[0].no_words_at;
  await AP.row(page, id);
  await page.keyboard.press('ArrowRight');
  await save();
  ok(layers(1)[0].no_words_at === was, 'moving it keeps the tick');
  await page.click('[data-ape-bar] [data-k="replace"]');
  await page.waitForSelector(`${P} [data-add-asset="${mug.id}"]`);
  await page.click(`${P} [data-add-asset="${mug.id}"]`);
  await page.waitForSelector('[data-ape-ask]');
  await page.check('[data-ape-ask-words]');
  await page.click('[data-ape-ask-go]');
  await save();
  const now = layers(1).find((l) => l.id === id);
  ok(now.asset === mug.id && typeof now.no_words_at === 'string' && now.no_words_at !== was, 'Replace: the new file has its own tick');
  await page.click('[data-ape-bar] [data-k="replace"]');
  await page.click(`${P} [data-add-asset="${pg.id}"]`);
  await save();
  const book = layers(1).find((l) => l.id === id);
  ok(book.asset === pg.id && !('no_words_at' in book), 'replaced by a page of the book: the old tick is gone');
  await page.click('[data-ape-undo]');
  await save();
  ok(layers(1).find((l) => l.id === id).asset === mug.id && typeof layers(1).find((l) => l.id === id).no_words_at === 'string', 'Undo brings the picture and its tick back');

  // Upload image: both ticks were given, so the new layer has one, and the reload does not ask.
  await AP.tool(page, 'upload');
  await page.check(`${P} [data-ape-rights]`);
  await page.check(`${P} [data-ape-nowords]`);
  const n = (await AP.ed(page)).layers.length;
  await AP.give(page, `${P} [data-ape-file]`, { w: 700, h: 500, name: 'lamp.jpg' });
  await page.waitForFunction((k) => window.kdpAplusPage._debug().editor.layers.length === k + 1, n, { timeout: 6000 });
  await save();
  const lamp = layers(1).at(-1);
  ok(lamp.name === 'lamp.jpg' && typeof lamp.no_words_at === 'string', 'an upload in the editor keeps its tick');
  await AP.open(page);
  await AP.edit(page, 1);
  await upload();
  await page.click(`${P} [data-add-asset="${lamp.asset}"]`);
  ok(!(await page.$('[data-ape-ask]')), 'and is not asked about after a reload');
  await save();
  ok(await AP.storedOk(page), 'the database takes the page');
  AP.allowList(ok);
  return log.join('\n');
};

// v3 stage 3 Part 7: Upload image in the picture editor (99e card 13 in the Upload panel). The 2 ticks, 09's upload path
// and 99e's words for its errors, Try again, the 600 words, the count that stays true; a picture picked from the list asks
// for the "no words" tick once; a page of the book asks nothing. Then text on an own picture: it is drawn under the
// layers, and the rules read every layer that shows. And the "09 Cover" words of Part 6's leftover.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  AP.ALLOWED = ['book_aplus', 'book_aplus_history', 'cover_assets'];
  await page.setViewportSize({ width: 1440, height: 900 });
  const desk = Object.assign(AP.asset(1, 'upload', 'Desk.png'), { width: 1940, height: 1200 }), pg = AP.asset(4, 'book', 'Page spread');
  st.d.uploads = [desk, pg];
  st.d.pictures = 598;
  await AP.prep(page, (m) => { Object.assign(m[1].pics[0], { layers: [], made: null, own: { asset: desk.id, no_words_at: '2026-12-01T00:00:00Z' } }); });
  await AP.edit(page, 1);
  st.writes.length = 0;
  await AP.tool(page, 'upload');
  await page.waitForSelector('[data-ape-panel] [data-add-asset]', { timeout: 5000 });
  const P = '[data-ape-panel]';
  const n0 = (await AP.ed(page)).layers.length;

  ok(!(await page.$('[data-ape-upload-soon]')) && !(await AP.txt(page, P)).includes('Coming next.'), 'Upload image is on');
  ok((await page.getAttribute(`${P} [data-ape-upload]`, 'aria-disabled')) === 'true' && (await AP.txt(page, P)).includes('Both ticks are needed.'), 'off until both ticks');
  await AP.give(page, `${P} [data-ape-file]`, { w: 400, h: 300, name: 'mug.jpg' });
  ok((await AP.ed(page)).layers.length === n0 && !st.storage.length, 'no ticks, no upload');
  await page.check(`${P} [data-ape-rights]`); await page.check(`${P} [data-ape-nowords]`);
  ok((await page.getAttribute(`${P} [data-ape-upload]`, 'aria-disabled')) === null, 'both ticks: on');
  const err = async (o, a, b) => { await AP.give(page, `${P} [data-ape-file]`, o); await page.waitForFunction((t) => { const e = document.querySelector('[data-ape-up-err]'); return e && e.innerText.includes(t); }, a, { timeout: 6000 }).catch(() => {});
    const e = (await page.$('[data-ape-up-err]')) ? await AP.txt(page, '[data-ape-up-err]') : ''; ok(e.includes(a) && e.includes(b), `${a} / ${b} (${e})`); };
  await err({ raw: 'x', name: 'a.txt' }, 'This file type can’t be used', 'Use a JPG or PNG.');
  await err({ w: 400, h: 300, pad: 10485760 }, 'This file is over 10 MB', 'Make it smaller, then try again.');
  globalThis.__modes = { uploadFail: 1 };
  await err({ w: 400, h: 300, name: 'mug.jpg' }, 'The upload failed', 'Check your connection, then try again. Nothing was saved.');
  await page.click('[data-ape-up-again]');
  await page.waitForFunction((n) => window.kdpAplusPage._debug().editor.layers.length === n + 1, n0, { timeout: 6000 });
  let e = await AP.ed(page);
  ok(e.layers.at(-1).name === 'mug.jpg' && e.sel === e.layers.at(-1).id, 'Try again adds the picture, selected');
  ok((await AP.txt(page, '[data-ape-count]')) === '599 of 600 pictures', `the count goes up (${await AP.txt(page, '[data-ape-count]')})`);
  await AP.give(page, `${P} [data-ape-file]`, { w: 500, h: 300, name: 'cup.jpg' });
  await page.waitForFunction((n) => window.kdpAplusPage._debug().editor.layers.length === n + 2, n0, { timeout: 6000 });
  ok((await AP.txt(page, '[data-ape-count]')) === '600 of 600 pictures', 'and again: 600 of 600');
  await err({ w: 400, h: 300 }, 'You have 600 pictures, the most you can keep', 'Remove some in Uploads, then try again.');
  ok(!!(await page.$('[data-ape-up-err] [data-ape-open-uploads]')), 'with Open Uploads');

  // A pick from the list: this page has Desk.png's tick already (module 02); the page of the book needs none.
  await page.click(`${P} [data-add-asset="${desk.id}"]`);
  ok((await AP.ed(page)).layers.at(-1).asset === desk.id, 'ticked on this page already: added at once');
  await page.click(`${P} [data-add-asset="${pg.id}"]`);
  ok((await AP.ed(page)).layers.at(-1).asset === pg.id, 'a page of your book: no tick');
  await AP.saved(page);
  st.d.uploads.push(Object.assign(AP.asset(7, 'pixabay', null), { rights_at: null, credit: { author: 'Ana P', url: 'https://pixabay.com/' } }));
  await page.click('[data-ape-done]');
  await AP.drawn(page);
  ok(!(await page.$('[data-ap-gone], [data-ap-failed]')), 'the cards draw with the added pictures');
  await AP.open(page);
  await AP.edit(page, 3);
  await AP.tool(page, 'upload');
  const pix = 'e7e7e7e7-0000-4000-8000-000000000007';
  await page.waitForSelector(`${P} [data-add-asset="${pix}"]`, { timeout: 5000 });
  const n1 = (await AP.ed(page)).layers.length;
  await page.click(`${P} [data-add-asset="${pix}"]`);
  await page.waitForSelector('[data-ape-ask]');
  ok((await AP.ed(page)).layers.length === n1 && (await AP.txt(page, '[data-ape-ask]')).includes('There are no words on this picture.') && !(await AP.txt(page, '[data-ape-ask]')).includes('I own'), 'a pick with no tick asks only for "no words"');
  ok((await page.getAttribute('[data-ape-ask-go]', 'aria-disabled')) === 'true', 'Add picture waits for it');
  await page.check('[data-ape-ask-words]'); await page.click('[data-ape-ask-go]');
  ok((await AP.ed(page)).layers.length === n1 + 1, 'then it is added');
  await page.click(`${P} [data-add-asset="${pix}"]`);
  ok((await AP.ed(page)).layers.length === n1 + 2, 'and not asked twice');
  await AP.saved(page);

  // An own picture in the editor: it is under the layers; a text on it is checked.
  await page.click('[data-ape-done]');
  await AP.edit(page, 2);
  await page.waitForFunction(() => window.kdpAplusPage._debug().editor.ownState === 'ready', null, { timeout: 8000 });
  ok((await AP.ed(page)).layers.length === 0, 'the own picture has no layers');
  await AP.tool(page, 'text'); await page.click('[data-add-text="heading"]');
  await page.waitForFunction(() => window.kdpAplusPage._debug().editor.layers.length === 1);
  await AP.saved(page, 'saving').catch(() => {}); await AP.saved(page);
  ok(AP.pic(1).own.asset === desk.id && AP.pic(1).layers.length === 1 && AP.pic(1).own.no_words_at === '2026-12-01T00:00:00Z', 'a text goes on top; own and its first time stay');
  const ruled = await page.evaluate(() => { const d = window.kdpAplusPage._debug(), m = JSON.parse(JSON.stringify(d.page.modules[1])); m.type = 'image_overlay'; const f = (x) => window.kdpAplusRules.check([x], {}).map((r) => r.rule);
    const a = f(m); m.pics[0].layers[0].hidden = true; const b = f(m); m.pics[0].own.no_words_at = null; return { a, b, c: f(m) }; });
  ok(ruled.a.includes('text_on_picture') && !ruled.b.includes('text_on_picture') && !ruled.b.includes('no_words') && ruled.c.includes('no_words'), `the rules read a layer that shows, not a hidden one, and the tick (${JSON.stringify(ruled)})`);

  // Part 6's leftover: "09 Cover", never "09" alone.
  await AP.tool(page, 'shapes');
  ok((await AP.txt(page, P)).includes('The same 27 shapes as 09 Cover.'), 'the Shapes help says 09 Cover');
  await AP.tool(page, 'icons');
  ok((await AP.txt(page, P)).includes('The same icon set as 09 Cover: Tabler Icons'), 'the Icons help says 09 Cover');
  await page.click('[data-ape-done]');
  await AP.edit(page, 1);
  const mk = (await AP.ed(page)).layers.find((l) => l.part === 'cover');
  await AP.row(page, mk.id);
  ok((await page.getAttribute('[data-ape-bar] .cv-shname', 'title')) === 'The cover, drawn from 09 Cover', 'the cover marker says 09 Cover');
  AP.allowList(ok);
  return log.join('\n');
};

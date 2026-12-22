// v3 stage 3 Part 7: Change picture, From your book (99e card 16): Cover flat, Cover standing, About the author (made of
// layers, no file). About the author is the pen name and the bio as written in Pen Names. What the book lacks turns a tile
// off with its reason. A changed bio shows "Your book changed since", and Remake makes it again.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.prep(page, (m) => { m[3].pics[0].alt = 'Old alt'; });
  st.writes.length = 0;

  await AP.change(page, 4, 'book');
  const tabs = await page.$$eval('[data-apc-tab]', (a) => a.map((b) => `${b.innerText.trim()}:${b.getAttribute('aria-pressed')}`));
  ok(tabs.join() === 'From your book:true,Upload your own:false', `the two choices (${tabs})`);
  const tiles = await page.$$eval('[data-apc-kind]', (a) => a.map((b) => b.innerText.trim()));
  ok(tiles.join(' | ') === 'Cover, flat | Cover, standing | Page spread | Contents page | A chapter’s first page | About the author', `the six pictures (${tiles.join(' | ')})`);
  ok((await AP.txt(page, '[data-apc]')).includes('About the author uses your Pen Names bio as you wrote it.'), 'the hint');
  ok((await page.getAttribute('[data-apc-use]', 'aria-disabled')) === 'true', 'nothing picked: Use this picture is off');
  await page.click('[data-apc-kind="author"]');
  ok((await page.getAttribute('[data-apc-kind="author"]', 'aria-pressed')) === 'true' && (await page.getAttribute('[data-apc-use]', 'aria-disabled')) === null, 'a pick is marked and turns Use on');
  await page.click('[data-apc-use]');
  await AP.gone(page); await AP.saved(page);
  const pic = AP.pic(3), texts = pic.layers.filter((l) => l.type === 'text').map((l) => l.text);
  ok(texts.join(' | ') === 'Sam Rivers | Sam teaches adults who study after work.', `the pen name and the bio as written (${texts.join(' | ')})`);
  ok(pic.own === null && pic.made && pic.made.template === 'author' && pic.alt === '', 'made from the book, no file, its alt text empty');
  ok(st.writes.map((w) => `${w.method} ${w.name}`).join() === 'POST book_aplus_history,PATCH book_aplus' && st.d.history.at(-1).reason === 'remake', "a 'remake' snapshot first, then the page");
  ok(!(await AP.rules(page, 3)).some((r) => ['text_small', 'contrast', 'picture_missing'].includes(r)), 'its words pass the rules on the picture');

  await AP.change(page, 4, 'book');
  await page.click('[data-apc-kind="cover_standing"]'); await page.click('[data-apc-use]');
  await AP.gone(page); await AP.saved(page); await AP.drawn(page);
  const m = AP.pic(3).layers.filter((l) => l.part === 'cover');
  ok(m.length === 1 && m[0].look === 'standing' && AP.pic(3).made.template === 'cover_standing', 'Cover, standing: the live cover by its marker');
  await AP.change(page, 4, 'book');
  await page.click('[data-apc-kind="cover_flat"]'); await page.click('[data-apc-use]');
  await AP.gone(page); await AP.saved(page);
  ok(AP.pic(3).layers.some((l) => l.part === 'cover' && l.look === 'flat'), 'Cover, flat');

  // The bio changes: the author picture says so, and Remake makes it from the new bio.
  await AP.change(page, 4, 'book');
  await page.click('[data-apc-kind="author"]'); await page.click('[data-apc-use]');
  await AP.gone(page); await AP.saved(page);
  st.d.book.bio_text = 'Sam runs a night school.';
  await AP.open(page);
  const c = await AP.txt(page, '[data-ap-module]:nth-child(4)');
  ok(c.includes('Book changed') && c.includes('Your pen name or bio changed after this picture was made.'), 'a changed bio is said');
  await page.click('[data-ap-module]:nth-child(4) [data-ap-remake]');
  await AP.dialog(page, 'remake');
  await page.click('[data-ap-dlg-go]');
  await AP.gone(page); await AP.saved(page);
  ok(AP.pic(3).layers.some((l) => l.text === 'Sam runs a night school.'), 'Remake uses the new bio');

  // No cover, no bio, no pages: each tile off with its reason.
  st.d.cover = null; st.d.book.bio_text = '';
  await AP.open(page, { drawn: false });
  await AP.change(page, 1, 'book');
  const off = await page.$$eval('[data-apc-kind]', (a) => a.map((b) => `${b.dataset.apcKind}:${b.getAttribute('aria-disabled') === 'true' ? document.getElementById(b.getAttribute('aria-describedby')).innerText.trim() : 'on'}`));
  ok(off[0] === 'cover_flat:No cover yet. Make one in 09 Cover.' && off[1] === 'cover_standing:No cover yet. Make one in 09 Cover.' && off[5] === 'author:Add a bio in Pen Names first.', `off with the reason (${off.join(' | ')})`);
  AP.allowList(ok);
  return log.join('\n');
};

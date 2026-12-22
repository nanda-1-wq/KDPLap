// v3 stage 3 Part 9: Three Images (99e card 15). Three pictures, each with its own headline, text, alt text and prompt
// (0044); Edit picture and Change picture on one of them leave the other two alone; the address names the picture;
// the words on a picture are refused in the editor (99e card 18) and by the rules; a picture that is gone.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  AP.ALLOWED = ['book_aplus', 'book_aplus_history', 'cover_assets'];
  await page.setViewportSize({ width: 1440, height: 900 });
  const F = () => ({ layers: [AP.fill(600, 600)] });
  await AP.mods(page, [AP.mod('three_images', 1, {}, [F(), F(), F()]), AP.mod('standard_text', 2)]);
  const P = (n) => `[data-ap-picture="pic-1-${n}"]`, saved = () => st.d.row.modules[0];

  const cols = await page.$$eval('[data-ap-picture]', (a) => a.map((e) => { const r = e.getBoundingClientRect(); return { h: e.querySelector('h3').textContent, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width) }; }));
  ok(cols.map((c) => c.h).join() === 'Picture 1,Picture 2,Picture 3' && new Set(cols.map((c) => c.y)).size === 1 && new Set(cols.map((c) => c.w)).size === 1 && cols[0].x < cols[1].x && cols[1].x < cols[2].x, `three equal columns (${JSON.stringify(cols)})`);
  ok((await AP.txt(page, '[data-ap-module]')).includes('No words on these pictures. Each has its own caption and alt text.'), 'the design’s line');
  ok((await page.$$eval('[data-ap-picture] [data-ap-pic] canvas', (a) => a.map((c) => +(c.width / c.height).toFixed(2)).join())) === '1,1,1', 'each is drawn, square');

  // Words under each picture, saved on that picture.
  await page.fill(`${P(1)} [data-ap-heading]`, 'Pick a block');
  await page.fill(`${P(3)} [data-ap-body]`, 'Ten minutes at your best hour.');
  await page.fill(`${P(2)} [data-ap-alt]`, 'A clock beside a notebook');
  await page.fill(`${P(2)} [data-ap-prompt]`, 'A clock on a desk');
  ok((await AP.txt(page, `${P(1)} [data-ap-heading-count]`)) === 'optional · 12 / 160' && (await AP.txt(page, `${P(2)} [data-ap-heading-count]`)) === 'optional · 0 / 160', 'the count is that picture’s');
  await AP.saved(page, 'idle').catch(() => {});
  await AP.saved(page);
  let m = saved();
  ok(m.pics[0].text.heading === 'Pick a block' && m.pics[2].text.body === 'Ten minutes at your best hour.' && m.pics[1].text.heading === '' && !m.text.heading && !m.text.body, `the words are each picture's own (${JSON.stringify(m.pics.map((p) => p.text))})`);
  ok(m.pics.map((p) => p.alt).join('|') === '|A clock beside a notebook|' && m.pics[1].prompt === 'A clock on a desk', 'so are the alt text and the prompt');
  ok(await AP.storedOk(page), 'the database takes it');
  ok((await page.$$eval('[data-ap-picture]', (a) => a.map((e) => e.querySelector('[data-ap-alt-need]').hidden).join())) === 'false,true,false', 'the two with no alt text are asked for it');
  const labels = await page.$$eval('[data-ap-picture] button', (a) => a.map((b) => b.getAttribute('aria-label') || (b.getAttribute('aria-describedby') ? `${b.textContent.trim()} ${document.getElementById(b.getAttribute('aria-describedby')).textContent}` : '')).filter(Boolean));
  ok(new Set(labels).size === labels.length && labels.includes('Edit picture Picture 2') && labels.includes('Copy the alt text of module 01, picture 3'), 'every button says which picture it is for');

  // Edit picture 2 at 600 × 600: the address, the header, only that picture changes.
  await page.click(`${P(2)} [data-ap-edit]`);
  await AP.edReady(page);
  let e = await AP.ed(page);
  ok(e.pic === 'pic-1-2' && page.url().endsWith('&module=pic-1-2'), `the address names the picture (${page.url().split('?')[1]})`);
  ok(/^600 × 600 · \d+%$/.test(await AP.txt(page, '[data-ape-zoom]')) &&(await page.$eval('body', (b) => b.innerText)).includes('A+ CONTENT · MODULE 01, PICTURE 2 · 600 × 600'), 'the board is 600 × 600, the header says picture 2');
  await AP.tool(page, 'text');
  await page.click('[data-add-text="heading"]');
  await page.waitForSelector('[data-ape-banner="nowords"]');
  e = await AP.ed(page);
  const t = e.layers.at(-1);
  ok(t.x >= 0 && t.x + t.w <= 600 && Math.abs(t.x + t.w / 2 - 300) < 1, `a new text is in the middle and inside the board (${t.x}, ${t.w})`);
  ok((await AP.txt(page, '[data-ape-banner="nowords"]')) === 'No words on this picture KDP does not allow text on Three Images or Overlay pictures. Put the words in the caption or the overlay box.', 'the red box of 99e card 18');
  const cut = () => page.evaluate(() => { const v = window.kdpAplusPage._debug().editor.view, w = document.querySelector('[data-wswrap]'); return { z: +v.z.toFixed(2), top: Math.round(v.py), rest: Math.round(w.clientHeight - v.py - 600 * v.z) }; });
  await page.evaluate(() => new Promise((go) => requestAnimationFrame(() => requestAnimationFrame(go))));
  const c1 = await cut();
  ok(c1.top >= 0 && c1.rest >= 0, `with the box and the bar the whole picture is still in view (${JSON.stringify(c1)})`);
  await page.click('[data-ape-undo]');
  ok(!(await page.$('[data-ape-banner="nowords"]')), 'Undo takes the text and the box away');
  await page.click('[data-ape-redo]');
  await AP.saved(page);
  await page.click('[data-ape-done]');
  await AP.drawn(page);
  ok(saved().pics.map((p) => p.layers.length).join() === '1,2,1', `only picture 2 changed (${saved().pics.map((p) => p.layers.length)})`);
  ok((await page.evaluate(() => document.activeElement.closest('[data-ap-picture]').dataset.apPicture)) === 'pic-1-2', 'Done gives the focus back to picture 2');
  ok((await AP.rules(page, 0)).includes('text_on_picture'), 'the rules: no text on these pictures');

  // Change picture 3: its headline and text stay, the others stay.
  await page.click(`${P(3)} [data-ap-change]`);
  await AP.dialog(page, 'change');
  ok((await AP.txt(page, '#ap-dlg-title')) === 'Change picture 3 of module 01', 'the dialog names the picture');
  await page.click('[data-apc-tab="own"]');
  await AP.ticks(page);
  await AP.give(page, '[data-apc] input[type="file"]', { w: 500, h: 700, name: 'small.jpg' });
  await page.waitForFunction(() => document.querySelector('[data-apc]').innerText.includes('This module needs at least 600 × 600'), null, { timeout: 6000 });
  ok(true, 'a picture under 600 × 600 is refused with this module’s size');
  await AP.give(page, '[data-apc] input[type="file"]', { w: 900, h: 700, name: 'desk.jpg' });
  await AP.step(page, 'crop');
  ok((await AP.txt(page, '[data-apc]')).includes('The frame is 600 × 600.'), 'the crop frame is 600 × 600');
  await page.click('[data-apc-use]');
  await AP.gone(page);
  await AP.saved(page);
  await AP.drawn(page);
  m = saved();
  ok(m.pics[2].own && m.pics[2].own.no_words_at && m.pics[2].id === 'pic-1-3' && m.pics[2].text.body === 'Ten minutes at your best hour.', 'picture 3 is the upload, its id and its words stay');
  ok(!m.pics[0].own && m.pics[1].layers.length === 2 && m.pics[1].alt === 'A clock beside a notebook', 'pictures 1 and 2 are as they were');
  ok(st.d.history[0].reason === 'remake' || st.d.history.some((h) => h.reason === 'remake'), 'the old page was kept first');
  ok((await AP.txt(page, `${P(3)} [data-ap-own]`)).includes('cropped to 600 × 600'), 'its column says what it is');

  // Its file is removed in Uploads: only that column says so.
  st.d.uploads = st.d.uploads.filter((u) => u.id !== m.pics[2].own.asset);
  st.d.assets = st.d.assets.filter((u) => u.id !== m.pics[2].own.asset);
  await AP.open(page);
  ok((await page.$$('[data-ap-gone]')).length === 1 && !!(await page.$(`${P(3)} [data-ap-gone]`)) && (await page.$$('[data-ap-picture] canvas')).length === 2, 'Picture missing in its own column, the other two are drawn');

  // An old address with the module's id opens the first picture.
  await AP.open(page, { module: 'mod-1' });
  ok((await AP.ed(page)).pic === 'pic-1-1', '&module=<the module> opens picture 1');
  AP.allowList(ok);
  return log.join('\n');
};

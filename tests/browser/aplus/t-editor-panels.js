// v3 stage 3 Part 6: the panels of 99f. Shapes (09's 27, dropped in the middle of the picture), Icons (09's set,
// search, Show more, no match, the load error with Retry), Book (the cover flat or standing; title, subtitle, pen name,
// the promise of 03, the chapter titles of 05 and the author bio as copied text layers), Colors (09's picker card
// without ready-made swatches or CMYK; with nothing selected it is "Background color").
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.prep(page);
  await AP.edit(page, 2);
  const n0 = (await AP.ed(page)).layers.length;
  const mid = (l) => [Math.round(l.x + l.w / 2), Math.round(l.y + l.h / 2)];
  const last = async () => (await AP.ed(page)).layers.at(-1);

  // Shapes: 27 tiles; Rectangle drops in the middle of the 970 x 600 picture, selected, with the shape bar.
  await AP.tool(page, 'shapes');
  const sh = await page.evaluate(() => ({ n: document.querySelectorAll('[data-ape-panel] [data-add-shape]').length, help: [...document.querySelectorAll('[data-ape-panel] .cv-help')].map((p) => p.textContent).join(' '),
    icons: !!document.querySelector('[data-ape-panel] [data-icon-q]'), label: document.querySelector('[data-ape-panel]').getAttribute('aria-label') }));
  ok(sh.n === 27 && !sh.icons && sh.label === 'Shapes' && /The same 27 shapes as 09 Cover\. A shape drops in the middle of the picture\./.test(sh.help), `Shapes: 27 tiles, its own words, no icons here (${JSON.stringify(sh)})`);
  await page.click('[data-ape-panel] [data-add-shape="rect"]');
  let l = await last(), e = await AP.ed(page);
  ok(l.type === 'shape' && l.kind === 'rect' && mid(l).join() === '485,300' && e.sel === l.id && e.layers.length === n0 + 1, `Rectangle in the middle (${mid(l)})`);
  ok(await page.evaluate((id) => document.activeElement && document.activeElement.dataset.hit === String(id), l.id), 'the focus is on the new layer');

  // Icons: search over the whole set, Show more, no match; an icon drops in the middle too.
  await AP.tool(page, 'icons');
  const ic = await page.evaluate(() => ({ ph: document.querySelector('[data-ape-panel] [data-icon-q]').placeholder, n: document.querySelectorAll('[data-ape-panel] [data-add-icon]').length,
    more: (document.querySelector('[data-ape-panel] [data-icons-more]') || {}).textContent || '', shapes: !!document.querySelector('[data-ape-panel] [data-add-shape]'), all: window.kdpCover.iconSet.rows.length }));
  ok(ic.ph === `Search ${ic.all.toLocaleString('en-US')} icons` && ic.n === 48 && /^Show more \([\d,]+ more\)$/.test(ic.more) && !ic.shapes, `Icons: search, 48, Show more (${ic.ph}, ${ic.more})`);
  await page.click('[data-ape-panel] [data-icons-more]');
  ok((await page.$$('[data-ape-panel] [data-add-icon]')).length === 144, 'Show more adds 96');
  await page.fill('[data-ape-panel] [data-icon-q]', 'xyzq');
  ok((await AP.txt(page, '[data-ape-panel]')).includes('No icon matches "xyzq".'), 'no match: the words');
  await page.fill('[data-ape-panel] [data-icon-q]', 'heart');
  await page.click('[data-ape-panel] [data-add-icon]');
  l = await last();
  ok(l.type === 'shape' && l.kind === 'icon' && mid(l).join() === '485,300', `an icon in the middle (${l.icon})`);

  // The icon set does not load: the words and Retry; Retry after the connection is back shows the grid.
  await page.evaluate(() => { window.kdpCover.iconSet = null; document.querySelectorAll('script[src*="icon-set.js"]').forEach((s) => s.remove()); });
  globalThis.__modes = { iconsDown: true };
  await AP.tool(page, 'layers');
  await AP.tool(page, 'icons');
  await page.waitForSelector('[data-ape-panel] [data-icons-retry]', { timeout: 5000 });
  ok((await AP.txt(page, '[data-ape-panel] .cv-iconerr')).startsWith('We couldn’t load the icons. Check your connection, then try again.'), 'the load error and Retry');
  globalThis.__modes = {};
  await page.click('[data-ape-panel] [data-icons-retry]');
  await page.waitForSelector('[data-ape-panel] [data-add-icon]', { timeout: 8000 });
  ok(true, 'Retry loads the icons');

  // Book: the two cover pictures and the words from the book, each a copied text layer.
  await AP.tool(page, 'book');
  const bk = await page.evaluate(() => ({ tiles: [...document.querySelectorAll('[data-ape-panel] [data-ape-cover]')].map((b) => b.textContent.trim()),
    rows: [...document.querySelectorAll('[data-ape-panel] [data-ape-words]')].map((b) => b.closest('.ape-bookrow').querySelector('.ape-bookrow-t').textContent.replace(/\s+/g, ' ').trim()) }));
  ok(bk.tiles.join() === 'Cover, flat,Cover, standing', `the cover pictures (${bk.tiles})`);
  // Part 6b: each tile draws the live cover in its look (js/aplus/cover-part.js): many inked pixels, several colors.
  await page.waitForFunction(() => [...document.querySelectorAll('[data-ape-panel] [data-ape-cover]')].every((b) => b.dataset.drawn === 'ok'), null, { timeout: 5000 }).catch(() => {});
  const drawn = await page.$$eval('[data-ape-panel] [data-ape-cover]', (a) => a.map((b) => {
    const c = b.querySelector('canvas'); if (!c || !c.width) return `${b.dataset.apeCover}:no canvas`;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, colors = new Set(); let ink = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) { ink++; colors.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`); }
    return `${b.dataset.apeCover}:${b.dataset.drawn}:${Math.round(100 * ink / (c.width * c.height))}%:${colors.size}`;
  }));
  ok(drawn.length === 2 && drawn.every((s) => { const [, st0, pct, n] = s.split(':'); return st0 === 'ok' && parseInt(pct, 10) >= 10 && Number(n) >= 3; }), `the tiles draw the cover, flat and standing (${drawn})`);
  ok(bk.rows.join(' | ') === 'Title · Micro Study Habits for Busy Adult Learners | Subtitle · Ten-minute routines that fit a full workday | Pen name · Sam Rivers | Promise · from 03 Positioning | Chapter titles · from 05 Outline | Author bio · from Pen Names', `the words of 99f (${bk.rows.join(' | ')})`);
  await page.click('[data-ape-panel] [data-ape-cover="flat"]');
  l = await last();
  ok(l.type === 'image' && l.part === 'cover' && l.look === 'flat', 'Cover, flat adds the cover marker');
  const words = {};
  for (const k of ['title', 'promise', 'chapters', 'bio']) { await AP.tool(page, 'book'); await page.click(`[data-ape-panel] [data-ape-words="${k}"]`); words[k] = await last(); }
  ok(words.title.type === 'text' && words.title.text === 'Micro Study Habits for Busy Adult Learners' && !words.title.src, `Title: a copied text layer (${words.title.text})`);
  ok(words.promise.text === st.d.positioning.reader_promise, 'Promise: the reader promise of 03');
  ok(words.chapters.text.split('\n').join('|') === 'The Ten-Minute Block|Reviews That Stick|Your Energy Map|Study Around a Full Shift|When a Week Goes Wrong|Keep What You Learn', `Chapter titles: one line each, 05's chapters (${words.chapters.text.split('\n').length})`);
  ok(words.bio.text === 'Sam teaches adults who study after work.', 'Author bio: as the pen name has it');
  ok([words.title, words.promise, words.chapters, words.bio].every((t) => t.size * 70 / 72 >= 28), 'every copied text starts at 28 px or more');

  // Colors with nothing selected: "Background color"; the picker card has no ready-made swatches and no CMYK.
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.click('[data-ape] [data-ws]', { position: { x: 6, y: 6 } });
  await AP.tool(page, 'colors');
  const pk = await page.evaluate(() => { const p = document.querySelector('[data-ape-panel]'); return { h: (p.querySelector('h2') || {}).textContent, sv: !!p.querySelector('[data-pk-sv]'), hue: !!p.querySelector('[data-pk-hue]'),
    hex: !!p.querySelector('[data-pk-hex]'), drop: !!p.querySelector('[data-pk-drop]'), rgb: /RGB \d+, \d+, \d+/.test(p.textContent), cmyk: /CMYK/.test(p.textContent), presets: p.querySelectorAll('.cv-sws [data-hex]').length,
    preview: !!p.querySelector('[data-ape-preview]'), note: p.textContent.includes('With nothing selected, the picker colors the picture’s background.') }; });
  ok(pk.h === 'Background color' && pk.sv && pk.hue && pk.hex && pk.drop && pk.rgb && pk.preview && pk.note, `Background color: square, Hue, Hex, pick from the screen, preview, RGB (${JSON.stringify(pk)})`);
  ok(!pk.cmyk && !pk.presets, 'no CMYK and no ready-made swatches');
  const pkHelp = await page.$$eval('[data-ape-panel] .cv-help', (a) => a.map((p) => p.textContent.replace(/\s+/g, ' ').trim()));
  ok(pkHelp.includes('Drag in the square, set the hue, type a hex, or pick a color from the screen. Recent keeps the colors you used, so the five pictures look like one set.') && !pkHelp.some((t) => /\b09\b/.test(t)),
    `the Colors words are plain, with no step number (${JSON.stringify(pkHelp)})`);
  const fit = await page.evaluate(() => { const c = document.querySelector('[data-ape-panel] .ape-pk').getBoundingClientRect();
    const hex = document.querySelector('[data-ape-panel] [data-pk-hex]');
    return ['[data-pk-hex]', '[data-pk-drop]', '[data-ape-preview]'].map((s) => { const r = document.querySelector(`[data-ape-panel] ${s}`).getBoundingClientRect(); return r.left >= c.left && r.right <= c.right; })
      .concat(hex.scrollWidth <= hex.clientWidth); });
  ok(fit.every(Boolean), `the Hex box (its whole value shows), the eyedropper and the preview stay inside the picker card (${fit})`);
  await page.fill('[data-ape-panel] [data-pk-hex]', '#C8553D');
  await page.press('[data-ape-panel] [data-pk-hex]', 'Enter');
  e = await AP.ed(page);
  ok(e.bg === '#C8553D' && (await page.$$('[data-ape-panel] .cv-recent [data-hex]')).length === 1, `the background is #C8553D, and Recent keeps it (${e.bg})`);

  // A shape selected: the same card titled "Fill color" colors the shape.
  const rect = e.layers.find((x) => x.kind === 'rect');
  await page.click(`[data-ape-panel] [data-hex="#C8553D"]`).catch(() => {});
  await AP.tool(page, 'layers');   // the cover picture lies over the rectangle now: its row selects it
  await page.click(`[data-ape-panel] [data-pick="${rect.id}"]`);
  await AP.tool(page, 'colors');
  ok((await page.textContent('[data-ape-panel] h2')) === 'Fill color', 'a shape selected: Fill color');
  await page.fill('[data-ape-panel] [data-pk-hex]', '#2F4A3A');
  await page.press('[data-ape-panel] [data-pk-hex]', 'Enter');
  ok((await AP.ed(page)).layers.find((x) => x.id === rect.id).fill === '#2F4A3A', 'the fill changes');

  await AP.saved(page);
  ok(AP.pic(1).bg === '#C8553D' && AP.pic(1).layers.some((x) => x.part === 'cover' && x.look === 'flat'), 'saved: the background and the cover marker');

  // Part 6b: no cover yet: the two tiles are off, with their words and no drawing.
  st.d.cover = null;
  await AP.open(page);
  await AP.edit(page, 2);
  await AP.tool(page, 'book');
  const none = await page.evaluate(() => ({ tiles: [...document.querySelectorAll('[data-ape-panel] [data-ape-cover]')].map((b) => `${b.textContent.trim()}:${b.getAttribute('aria-disabled')}:${!!b.querySelector('canvas')}`),
    why: (document.querySelector('[data-ape-panel] #ape-nocover') || {}).textContent }));
  ok(none.tiles.join() === 'Cover, flat:true:false,Cover, standing:true:false' && none.why === 'No cover yet. Make one in 09 Cover.', `no cover: the tiles are off with their words (${JSON.stringify(none)})`);
  AP.allowList(ok);
  return log.join('\n');
};

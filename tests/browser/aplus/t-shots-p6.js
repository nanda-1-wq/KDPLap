// STOP 6 pictures of the A+ picture editor (v3 stage 3 Part 6). Not checks; never in a sweep.
// Needs SHOTS (run.sh sets it): tests/browser/shots/aplus/p6-*.png
//   p6-99b-1440.png, p6-99b-900.png     design 99b (module 03, a 22 px card line selected), and 99e card 20 at 900
//   p6-99f-shapes.png, p6-99f-icons.png, p6-99f-icons-error.png, p6-99f-icons-none.png, p6-99f-book.png,
//   p6-99f-upload.png, p6-99f-colors.png (Fill color), p6-99f-bg.png (nothing selected: Background color)
//   p6-99e-17-picture.png, p6-99e-17-shape.png, p6-99e-17-icon.png, p6-99e-17-several.png   the bars
//   p6-99e-18-loading.png, p6-99e-18-notsaved.png, p6-99e-18-offline.png                      the editor states
// The cover is 09's Band layout of the test book, made in the page.
const test = async page => {
  const out = [], st = globalThis.__store, d = st.d;
  globalThis.__withFonts = true;
  await page.context().unroute('**/fonts.googleapis.com/**');
  const shot = async (name, el) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    if (el) await (await page.$(el)).screenshot({ path: `${SHOTS}/${name}.png`, animations: 'disabled' });
    else await page.screenshot({ path: `${SHOTS}/${name}.png`, animations: 'disabled' });
    out.push(`${name}.png`);
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  d.cover = await page.evaluate(() => {
    const C = window.kdpCover, fmt = { trim: '6x9', pages: 120, paper: 'white' };
    const b = C.layouts.build('band', { title: 'Micro Study Habits for Busy Adult Learners', subtitle: 'Ten-minute routines that fit a full workday', pen: 'Sam Rivers' }, fmt, 1, '');
    return { fmt, bg: b.bg, layers: b.layers, rev: 4, key: 'k' };
  });
  const desk = AP.asset(1, 'upload', 'Desk.png');
  d.uploads = [desk, AP.asset(2, 'upload', 'Notebook.png'), AP.asset(3, 'pdf', null), Object.assign(AP.asset(4, 'pixabay', null), { rights_at: null, credit: { author: 'Ana P', url: 'https://pixabay.com/' } }),
    Object.assign(AP.asset(5, 'book', 'Page 12'), { rights_at: null })];
  d.pictures = 214;
  d.row = null; d.history = [];
  let line = null;
  await AP.prep(page, (mods) => { const t = mods[2].pics[0].layers.filter((l) => l.type === 'text'); line = t[4] || t[1]; line.size = 22.63; });

  // 99b
  await AP.edit(page, 3);
  await AP.pick(page, `[data-hit="${line.id}"]`);
  await page.mouse.move(5, 895);
  out.push(`selected ${(await AP.ed(page)).sel} (the line is ${line.id})`);
  await shot('p6-99b-1440');
  out.push(`selected after the shot ${(await AP.ed(page)).sel}`);
  await page.setViewportSize({ width: 900, height: 900 });
  await page.waitForTimeout(250);
  const h = await page.evaluate(() => Math.ceil(document.querySelector('.book-main').scrollHeight));
  await page.setViewportSize({ width: 900, height: Math.min(h + 20, 4000) });
  await shot('p6-99b-900');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  // 99f
  const panel = async (k, name) => { await AP.tool(page, k); await page.mouse.move(5, 895); await shot(name, '[data-ape-panel]'); };
  await panel('shapes', 'p6-99f-shapes');
  await panel('icons', 'p6-99f-icons');
  await page.fill('[data-ape-panel] [data-icon-q]', 'xyz');
  await shot('p6-99f-icons-none', '[data-ape-panel]');
  await page.fill('[data-ape-panel] [data-icon-q]', '');
  await page.evaluate(() => { window.kdpCover.iconSet = null; document.querySelectorAll('script[src*="icon-set.js"]').forEach((s) => s.remove()); });
  globalThis.__modes = { iconsDown: true };
  await AP.tool(page, 'layers');
  await AP.tool(page, 'icons');
  await page.waitForSelector('[data-ape-panel] [data-icons-retry]', { timeout: 5000 });
  await shot('p6-99f-icons-error', '[data-ape-panel]');
  globalThis.__modes = {};
  await page.click('[data-ape-panel] [data-icons-retry]');
  await page.waitForSelector('[data-ape-panel] [data-add-icon]', { timeout: 8000 });
  await panel('book', 'p6-99f-book');
  await AP.tool(page, 'upload');
  await page.waitForSelector('[data-ape-panel] [data-add-asset]', { timeout: 5000 });
  await page.waitForTimeout(600);
  await shot('p6-99f-upload', '[data-ape-panel]');
  const e = await AP.ed(page), card = e.layers.find((x) => x.type === 'shape' && x.kind !== 'icon'), icon = e.layers.find((x) => x.kind === 'icon');
  await AP.pick(page, `[data-hit="${card.id}"]`);
  await panel('colors', 'p6-99f-colors');
  await page.keyboard.press('Escape');
  await page.click('[data-ape] [data-ws]', { position: { x: 6, y: 6 } });
  await panel('colors', 'p6-99f-bg');

  // 99e card 17: the bars
  await AP.tool(page, 'upload');
  await page.click(`[data-ape-panel] [data-add-asset="${desk.id}"]`);
  await page.waitForTimeout(600);
  await shot('p6-99e-17-picture', '[data-ape-bar]');
  await AP.pick(page, `[data-hit="${card.id}"]`);
  await shot('p6-99e-17-shape', '[data-ape-bar]');
  await AP.pick(page, `[data-hit="${icon.id}"]`);
  await shot('p6-99e-17-icon', '[data-ape-bar]');
  await AP.pick(page, `[data-hit="${card.id}"]`, { modifiers: ['Shift'] });
  await AP.pick(page, `[data-hit="${line.id}"]`, { modifiers: ['Shift'] });
  await shot('p6-99e-17-several', '[data-ape-bar]');
  await page.keyboard.press('Escape');

  // 99e card 18: the states
  globalThis.__modes = { saveFail: 1 };
  await AP.row(page, card.id);
  await AP.tool(page, 'upload');
  await page.focus(`[data-hit="${card.id}"]`);
  out.push(`card selected ${(await AP.ed(page)).sel === card.id}`);
  await page.keyboard.press('ArrowRight');
  await AP.saved(page, 'error');
  await page.mouse.move(5, 895);
  await shot('p6-99e-18-notsaved');
  globalThis.__modes = {};
  await page.click('[data-ape-banner="error"] [data-ape-retry]');
  await AP.saved(page);
  await page.context().setOffline(true);
  await page.keyboard.press('ArrowRight');
  await AP.saved(page, 'offline');
  await shot('p6-99e-18-offline');
  await page.context().setOffline(false);
  await AP.saved(page);
  // The editor's own loading (99e card 18, "Opening the picture…"): the page is read, the picture's fonts (pinned font
  // files on the CDN, which the mock serves from the cache) are held back for a moment, then go on to the mock.
  const FONTS = /@expo-google-fonts\//;
  const hold = async (r) => { await page.waitForTimeout(4000).catch(() => {}); await r.fallback().catch(() => {}); };
  await page.route(FONTS, hold);
  await page.goto(`${AP.base}/app/book.html?id=${AP.ABK}&step=11&view=aplus&module=${d.row.modules[2].id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-ape][data-ape-state="loading"]', { timeout: 8000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/p6-99e-18-loading.png`, animations: 'disabled' });
  out.push('p6-99e-18-loading.png');
  await page.unroute(FONTS, hold);
  return out.join('\n');
};

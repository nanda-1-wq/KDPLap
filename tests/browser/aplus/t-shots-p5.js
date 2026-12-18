// STOP 5 pictures of the A+ page (v3 stage 3 Part 5). Not checks; never in a sweep.
// Needs SHOTS (run.sh sets it): tests/browser/shots/aplus/p5-*.png
//   p5-99-1440.png, p5-99-900.png       design 99 at 1440, and 99e card 20 at 900 (the full page)
//   p5-d1-loading.png, p5-d1-error.png  99d card 1
//   p5-d2-missing.png                   99d card 2 (no cover, 03 not locked, no chapters)
//   p5-d3-failed.png                    99d card 3 (the cover picture did not load), the window and p5-d3-card.png
//   p5-d4-changed.png, p5-d4-remake.png 99d card 4: the card, then the Remake confirm
//   p5-d5-remove.png, p5-d5-empty.png, p5-d5-full.png   99d card 5: the confirm, No modules yet, 5 of 5
//   p5-d6-text.png                      99d card 6: Text under the picture, open
//   p5-d7-conflict.png, p5-d7-versions.png  99d card 7: the two-tabs question, Earlier versions
// The cover is 09's Band layout of the test book, made in the page.
const test = async page => {
  const out = [], st = globalThis.__store, d = st.d;
  globalThis.__withFonts = true;
  await page.context().unroute('**/fonts.googleapis.com/**');
  const shot = async (name, el) => {
    await page.evaluate(() => { if (document.activeElement && document.activeElement.matches('input, textarea')) document.activeElement.blur(); return document.fonts.ready; });
    await page.mouse.move(5, 895);
    await page.waitForTimeout(150);
    if (el) await (await page.$(el)).screenshot({ path: `${SHOTS}/${name}.png`, animations: 'disabled' });
    else await page.screenshot({ path: `${SHOTS}/${name}.png`, animations: 'disabled' });
    out.push(`${name}.png`);
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  const band = await page.evaluate(() => {
    const C = window.kdpCover, fmt = { trim: '6x9', pages: 120, paper: 'white' };
    const b = C.layouts.build('band', { title: 'Micro Study Habits for Busy Adult Learners', subtitle: 'Ten-minute routines that fit a full workday', pen: 'Sam Rivers' }, fmt, 1, '');
    return { fmt, bg: b.bg, layers: b.layers, rev: 4, key: 'k' };
  });
  const base = JSON.parse(JSON.stringify({ cover: band, positioning: d.positioning, chapters: d.chapters }));
  const fresh = async (o = {}) => {
    globalThis.__modes = {};
    st.hook = null;
    Object.assign(d, JSON.parse(JSON.stringify(base)), { row: null, history: [], assets: [] }, o);
    await AP.open(page);
    await AP.saved(page);
  };
  // The full page: tall enough to hold it all, as design 99 shows it.
  const full = async (w, name) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(200);
    const h = await page.evaluate(() => Math.ceil(document.querySelector('.book-main').scrollHeight));
    await page.setViewportSize({ width: w, height: Math.min(h + 20, 8000) });
    await shot(name);
    await page.setViewportSize({ width: w, height: 900 });
  };

  await fresh();
  for (const [i, a] of ['The book cover beside the words Study in ten minutes a day, even after a full shift', 'Three steps: small blocks, short reviews, your energy',
    'Two benefits: a routine built around a full-time job, one-page plans', 'The six chapters of the book', 'The cover on a phone and a tablet'].entries()) await page.fill(`[data-ap-module]:nth-child(${i + 1}) [data-ap-alt]`, a);
  await page.fill('[data-ap-module]:nth-child(1) [data-ap-prompt]', 'An adult reading a small book on a quiet train at sunset, seen from behind, warm light. No text, no letters, no logos.');
  await AP.saved(page);
  await full(1440, 'p5-99-1440');
  await full(900, 'p5-99-900');
  await page.setViewportSize({ width: 1440, height: 900 });

  // 99d card 1
  globalThis.__modes = { slow: 4000 };
  await AP.open(page, { wait: 'loading' });
  await shot('p5-d1-loading');
  globalThis.__modes = { fail: 'aplus_json' };
  await AP.open(page, { wait: 'error' });
  await shot('p5-d1-error');

  // 99d card 2
  await fresh({ cover: null, chapters: [], positioning: Object.assign({}, base.positioning, { locked_at: null }) });
  await shot('p5-d2-missing');

  // 99d card 3
  await fresh();
  d.cover.layers.push({ id: 90, type: 'image', name: 'Photo', asset: 'aset-1', natW: 1200, natH: 1800, x: 0, y: 0, w: 10, h: 15 });
  d.assets = [{ id: 'aset-1', path: '00000000-0000-4000-8000-000000000001/aset-1.png', width: 1200, height: 1800, name: 'photo.png' }];
  globalThis.__modes = { picDown: true };
  await AP.open(page);
  await page.$eval('[data-ap-failed]', (e) => e.closest('[data-ap-module]').scrollIntoView({ block: 'start' }));
  await shot('p5-d3-failed');
  await shot('p5-d3-card', '[data-ap-module]:has([data-ap-failed])');

  // 99d card 4
  await fresh();
  d.chapters[3].title = 'Study Around Any Shift';
  await AP.open(page);
  await shot('p5-d4-changed', '[data-ap-module]:nth-child(4)');
  await page.click('[data-ap-module]:nth-child(4) [data-ap-remake]');
  await AP.dialog(page, 'remake');
  await shot('p5-d4-remake');
  await page.keyboard.press('Escape');

  // 99d card 5
  await fresh();
  await shot('p5-d5-full', '.ap-foot');
  await page.click('[data-ap-module]:nth-child(5) [data-ap-remove]');
  await AP.dialog(page, 'remove');
  await shot('p5-d5-remove');
  await page.keyboard.press('Escape');
  d.row.modules = [];
  await AP.open(page);
  await shot('p5-d5-empty');

  // 99d card 6
  await fresh();
  await page.click('[data-ap-module]:nth-child(1) [data-ap-text-open]');
  await page.fill('[data-ap-module]:nth-child(1) [data-ap-heading]', 'Study in ten minutes a day');
  await page.fill('[data-ap-module]:nth-child(1) [data-ap-body]', 'Short blocks you can keep, even after a full shift, and reviews that make it stick.');
  await AP.saved(page);
  await shot('p5-d6-text', '[data-ap-module]:nth-child(1) .ap-mod-body');

  // 99d card 7
  await fresh();
  let once = true;
  st.hook = async (name) => { if (name === 'save' && once) { once = false; d.row.rev += 1; d.row.updated_at = new Date(Date.now() - 120e3).toISOString(); } };
  await page.fill('[data-ap-module]:nth-child(1) [data-ap-alt]', 'Mine');
  await AP.dialog(page, 'conflict');
  await shot('p5-d7-conflict');
  await page.click('[data-ap-keep-mine]');
  await AP.saved(page);
  await page.click('[data-ap-module]:nth-child(4) [data-ap-remove]');
  await AP.dialog(page, 'remove');
  await page.click('[data-ap-dlg-go]');
  await AP.saved(page);
  await shot('p5-d7-versions', '[data-ap-versions]');

  globalThis.__modes = {};
  return out.join('\n');
};

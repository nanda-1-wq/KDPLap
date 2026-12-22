// STOP 12b pictures (v3 stage 3 Part 12b). Not checks; never in a sweep. Needs SHOTS (run.sh sets it):
// tests/browser/shots/aplus/p12b-<name>-1440.png and -900.png
//   nocover        a book with no cover and all 5 pictures made: the note above them (the window)
//   nocover-rules  the rules card of that page: "Ready to download" with the amber note
//   reason         a book with a cover and 1 selling point: why "The major benefits" is not there (the window)
//   both           no cover and 1 selling point: the two cards
// The cover is 09's Band layout of the test book, made in the page.
const test = async page => {
  const out = [], st = globalThis.__store, d = st.d;
  globalThis.__withFonts = true;
  await page.context().unroute('**/fonts.googleapis.com/**');
  let W = 1440;
  const shot = async (name, el) => {
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(5, 895);
    await page.waitForTimeout(150);
    const path = `${SHOTS}/p12b-${name}-${W}.png`;
    if (el) await (await page.$(el)).screenshot({ path, animations: 'disabled' }); else await page.screenshot({ path, animations: 'disabled' });
    out.push(`p12b-${name}-${W}.png`);
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  const band = await page.evaluate(() => {
    const C = window.kdpCover, fmt = { trim: '6x9', pages: 120, paper: 'white' };
    const b = C.layouts.build('band', { title: 'Micro Study Habits for Busy Adult Learners', subtitle: 'Ten-minute routines that fit a full workday', pen: 'Sam Rivers' }, fmt, 1, '');
    return { fmt, bg: b.bg, layers: b.layers, rev: 4, key: 'k' };
  });
  const points = d.positioning.selling_points;
  const fresh = async (cover, n) => {
    d.cover = cover; d.positioning.selling_points = points.slice(0, n); d.row = null; d.history = [];
    await AP.open(page);
    await AP.saved(page);
    d.row.modules.forEach((m, i) => { m.pics[0].alt = `Words on a plain picture, number ${['one', 'two', 'three', 'four', 'five'][i]} of the page`; });
    await AP.open(page);
  };
  for (W of [1440, 900]) {
    await page.setViewportSize({ width: W, height: 900 });
    await fresh(null, 5);
    await shot('nocover');
    await shot('nocover-rules', '[data-ap-rules]');
    await fresh(band, 1);
    await shot('reason');
    await fresh(null, 1);
    await shot('both');
  }
  return out.join('\n');
};

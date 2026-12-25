// v4 Create image, Part 8a (never in a sweep; not a check): 08 with a figure that is taller than a page, at 1440,
// 1287 x 728 and 900, for the owner. Mock data only (the made-up book of design 41), real fonts. The Ready box is
// scrolled into view where it is below the fold. All go to docs/reviews/v4-create-image/part8a/.
// Run: tests/browser/run.sh format t-shots-v4-p8a.js
globalThis.__withFonts = true;
const test = async page => {
  const { log } = FM.log();
  const st = globalThis.__store;
  const REL = 'docs/reviews/v4-create-image/part8a', OUT = SHOTS.replace(/tests\/browser\/shots\/format$/, REL);
  st.book.pen_name = 'Sample Author';
  await FM.open(page);
  const good = await FIG.token(page), words = ['Plan one small block', 'Study for ten minutes', 'Review the next morning', 'Ask a friend to join you'];
  const cell = (r, c) => `${words[(r + c) % 4]} WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW`.slice(0, 80);
  const big = await FIG.token(page, FIG.tall({ items: Array.from({ length: 6 }, (_, r) => [0, 1, 2, 3].map((c) => cell(r, c))) }));
  st.brief.trim_size = '5x8';
  FIG.put(st.chapters[2].sections[0], good, good, big);
  for (const [w, h] of [[1440, 1000], [1287, 728], [900, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    await FM.open(page);
    await page.waitForSelector('[data-fmt-tall]', { timeout: 10000 });
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector('[data-fmt-tall]').scrollIntoView({ block: 'nearest' }));
    await page.waitForTimeout(200);
    const at = await page.evaluate(() => { const r = document.querySelector('[data-fmt-tall]').getBoundingClientRect(), a = document.querySelector('[data-fmt-tall] a').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), link: Math.round(a.height), wide: document.documentElement.scrollWidth <= innerWidth }; });
    await page.screenshot({ path: `${OUT}/5-ready-box-${w}${h === 728 ? 'x728' : ''}.png`, timeout: 30000 });
    log.push(`${at.wide && at.bottom <= h + 1 && at.top >= 0 ? 'PASS' : 'FAIL'} ${w} x ${h}: ${JSON.stringify(at)}`);
  }
  return log.join('\n');
};

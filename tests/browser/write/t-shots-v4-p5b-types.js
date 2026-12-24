// v4 Create image, Part 5b (pictures, never in a sweep): the card of each of the 11 types, whole, at 1440 px wide.
// The window is high here so that every field shows. Out: docs/reviews/v4-create-image/part5b/type-<type>-1440.png.
// Run: tests/browser/run.sh write t-shots-v4-p5b-types.js
globalThis.__withFonts = true;
const test = async page => {
  const log = globalThis.__log = [];
  const st = globalThis.__store, h = figHelpers(page);
  const OUT = SHOTS.replace(/tests\/browser\/shots\/write$/, 'docs/reviews/v4-create-image/part5b');
  st.usage = { month_start: '2026-12-01', resets: '2027-01-01T00:00:00+00:00', limit: 2000000, tokens: 5, by_stage: [] };
  await page.setViewportSize({ width: 1440, height: 1500 });
  await h.text(FIG_TEXT);
  await page.evaluate(() => document.fonts.ready);
  for (const [type, figure] of Object.entries(FIG_TYPES)) {
    await h.card(figure);
    await h.settle();
    await page.mouse.move(2, 2);
    await (await page.$('[data-fig-panel]')).screenshot({ path: `${OUT}/type-${type}-1440.png` });
    await page.click('[data-fig-cancel]');
    await h.answer('Close');
  }
  log.push(`${Object.keys(FIG_TYPES).length} types`);
  return log.join('\n');
};

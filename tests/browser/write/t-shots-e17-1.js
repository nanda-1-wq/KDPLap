// E17.1 STOP 1 (never in a sweep; not a check): 06 Write with mock text and real fonts at 1440 x 900 and
// 1287 x 728, panel hidden. The name says the text column width read from --app-wr-measure (680 before, 760 after).
// Run: tests/browser/run.sh write t-shots-e17-1.js
globalThis.__withFonts = true;
globalThis.__panelFresh = true;
const test = async page => {
  const log = globalThis.__log = [];
  const st = globalThis.__store;
  const W1 = 'e1e1e1e1-0000-4000-8000-000000000001';
  const OUT = SHOTS.replace(/tests\/browser\/shots\/write$/, 'docs/reviews/e17-1');
  const s41 = st.outline[W1][4].sections[0].id;
  st.addVersion(s41, [
    'Most neck pain at our age does not come from one big strain. It comes from many small hours spent looking down: at a phone, a book, a sink full of dishes.',
    'You do not need a gym to undo those hours. You need a sturdy chair, a few quiet minutes, and moves that ask your neck to turn the way it was built to turn.',
    '## Start with the smallest turn',
    'Sit tall with both feet flat. Turn your head slowly to the right, only as far as feels easy. Pause for one breath. Come back to the middle, then turn to the left.',
    'Keep your shoulders still and low. If you feel them rise, the turn is too big. Make it smaller, and let the breath do the work.',
    'Do five turns each way. Most people feel the first one is stiff and the fifth one is smooth. That change is the point of this section.'
  ].join('\n\n'), 'manual');
  const open = async () => {
    await page.goto(`http://127.0.0.1:5500/app/book.html?id=${W1}&step=6&section=${s41}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.wr-editor', { timeout: 10000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
  };
  await open();
  await page.evaluate(() => localStorage.setItem('nicheink.write.panel', 'closed'));
  for (const [w, h] of [[1440, 900], [1287, 728]]) {
    await page.setViewportSize({ width: w, height: h });
    await open();
    const m = await page.evaluate(() => {
      const ed = document.querySelector('.wr-editor'); const cs = getComputedStyle(ed);
      return { measure: getComputedStyle(document.documentElement).getPropertyValue('--app-wr-measure').trim(),
        text: Math.round(ed.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) };
    });
    const name = `06-${m.measure}-${w}x${h}.png`;
    await page.screenshot({ path: `${OUT}/${name}`, timeout: 30000 });
    log.push(`${name} text column ${m.text} px`);
  }
  return log.join('\n');
};

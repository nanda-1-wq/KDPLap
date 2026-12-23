// v4 Create image, Part 2 (pictures, never in a sweep): 06 Write with a figure we can read, a broken one, and one
// next to a list. 1440 and 900 px, real fonts, test data only. The pictures go to docs/reviews/v4-create-image/part2/.
// Run: tests/browser/run.sh write t-shots-v4-p2.js
globalThis.__withFonts = true;
const test = async page => {
  const log = globalThis.__log = [];
  const st = globalThis.__store;
  const OUT = SHOTS.replace(/tests\/browser\/shots\/write$/, 'docs/reviews/v4-create-image/part2');
  const open = async (section) => {
    await page.goto(`http://127.0.0.1:5500/app/book.html?id=${W1}&step=6&section=${section}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.wr-editor', { timeout: 10000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(st.s43);
  const good = await page.evaluate(() => window.kdpFigures.encode({ v: 1, kind: 'drawing', type: 'steps',
    items: ['Sit tall', 'Drop your shoulders', 'Turn your head', 'Come back slowly'], caption: 'Four moves for a stiff neck', alt: 'Four steps in a row: sit tall, drop your shoulders, turn your head, come back slowly.' }, 'a'));
  const TEXTS = {
    readable: `Turn your head slowly to the right, then to the left. Keep your shoulders still, and stop if it hurts.\n\n${good}\n\nDo the four moves once in the morning and once before bed. Rest between the rounds.`,
    broken: 'Turn your head slowly to the right, then to the left. Keep your shoulders still, and stop if it hurts.\n\n{{figure:a.bm90LWpzb24}}\n\nDo the four moves once in the morning and once before bed. Rest between the rounds.',
    list: `Before you start, check three things:\n\n- The chair does not slide\n- Your feet are flat on the floor\n- Your back does not touch the chair\n\n${good}\n\n1. Sit tall and breathe out\n2. Turn your head to the right\n3. Come back to the middle`
  };
  for (const [name, md] of Object.entries(TEXTS)) {
    st.addVersion(st.s43, md, 'manual');
    for (const w of [1440, 900]) {
      await page.setViewportSize({ width: w, height: 900 });
      await open(st.s43);
      if (w === 900) await page.evaluate(() => document.querySelector('.md-figure').scrollIntoView({ block: 'center' }));
      await page.mouse.move(2, 2);
      const f = await page.evaluate(() => ({ n: document.querySelectorAll('.md-figure').length, text: document.querySelector('.md-figure').textContent, side: document.documentElement.scrollWidth > innerWidth }));
      log.push(`${f.n === 1 && !f.side ? 'PASS' : 'FAIL'} ${name} ${w}: "${f.text}", sideways scroll ${f.side}`);
      await page.screenshot({ path: `${OUT}/06-figure-${name}-${w}.png`, timeout: 30000 });
    }
  }
  return log.join('\n');
};

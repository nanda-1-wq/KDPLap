// v4 Create image, Part 7 (pictures, never in a sweep): the AI question of 10 with the figures in it, at 1440 and 900.
// They go to tests/browser/shots/metadata/ (not in git), and qc/t-shots-v4-p7.js puts them on its sheet.
// Run this one first: tests/browser/run.sh metadata t-shots-v4-p7.js
const test = async page => {
  const { log } = MD.log();
  const st = globalThis.__store;
  st.book.pen = 'Ana Example';
  st.ai = { sections: 12, sections_ai: 3, parts_ai: 0, back_cover_ai: false, figures_ai: 2 };
  st.meta = null;
  for (const w of [1440, 900]) {
    await page.setViewportSize({ width: w, height: 900 });
    await MD.open(page);
    await MD.ready(page);
    const card = await page.$('.meta-main > section[aria-labelledby="meta-h-ai"]');
    await page.click('input[name="meta-ai_used"][value="yes"]');
    await page.waitForSelector('[data-ai-suggest-text]');
    await page.waitForTimeout(500);
    await card.screenshot({ path: `${SHOTS}/v4-p7-ai-${w}.png` });
    log.push(`PASS ${w}`);
  }
  return log.join('\n');
};

// E18 STOP 4 (never in a sweep; not a check): 07 group 4 with a part_blanks row (design 88, left card), at 1440
// and 900, real fonts. The crop goes to docs/reviews/e18-stop4/built-88-07-<w>.png; the 88 sheets are made by
// tests/browser/format/t-shots-e18-4.js (run this one first).
// Run: tests/browser/run.sh qc t-shots-e18-4.js
globalThis.__withFonts = true;
const test = async page => {
  const { log } = QC.log();
  const st = globalThis.__store;
  const OUT = SHOTS.replace(/tests\/browser\/shots\/qc$/, 'docs/reviews/e18-stop4');
  st.clean();
  const ACK = 'Thank you to [name], who [what they did]. Your support made this book possible.\n\nThank you to [group] for sharing your stories.\n\nThank you to [name] for reading early drafts.';
  Object.assign(st.part('acknowledgments'), { enabled: true, status: 'final', version: { id: '8e000000-0000-4000-8000-000000000009', content: ACK, word_count: 24 } });
  for (const w of [1440, 900]) {
    await page.setViewportSize({ width: w, height: 1000 });
    await QC.open7(page);
    await QC.run(page);
    if (await page.evaluate(() => document.querySelector('[data-group="4"]').getAttribute('aria-expanded') !== 'true')) await page.click('[data-group="4"]');
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(400);
    const card = await page.evaluate(() => { const h = document.querySelector('[data-group="4"]'); const c = h.closest('section, .qc-group, li, div'); c.scrollIntoView({ block: 'center' }); return !!c; });
    await page.waitForTimeout(200);
    const el = await page.evaluateHandle(() => document.querySelector('[data-group="4"]').closest('section, .qc-group, li, div'));
    await el.screenshot({ path: `${OUT}/built-88-07-${w}.png`, timeout: 30000 });
    log.push(`${card ? 'PASS' : 'FAIL'} docs/reviews/e18-stop4/built-88-07-${w}.png`);
  }
  return log.join('\n');
};

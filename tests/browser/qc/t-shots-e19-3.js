// E19 STOP 3 (never in a sweep; not a check): 07 group 1 with the References item (design 91), alone and with
// Dedication, at 1440 and at 1287 x 728, real fonts, mock data. Crops go to docs/reviews/e19-stop3/ (untracked);
// the 91 sheets are made by tests/browser/format/t-shots-e19-3.js (run this one first).
// Run: tests/browser/run.sh qc t-shots-e19-3.js
globalThis.__withFonts = true;
const test = async page => {
  const { log } = QC.log();
  const st = globalThis.__store;
  const OUT = SHOTS.replace(/tests\/browser\/shots\/qc$/, 'docs/reviews/e19-stop3');
  const REL = 'docs/reviews/e19-stop3';
  st.clean();
  st.parts.splice(st.parts.findIndex((p) => p.kind === 'acknowledgments') + 1, 0,
    { id: '99999999-0000-4000-8000-000000000019', kind: 'references', enabled: true, status: null, version: null });
  st.refs = [];
  const shot = async (name, w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await QC.open7(page);
    await QC.run(page);
    if (await page.evaluate(() => document.querySelector('[data-group="1"]').getAttribute('aria-expanded') !== 'true')) await page.click('[data-group="1"]');
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(400);
    const el = await page.evaluateHandle(() => document.querySelector('[data-group="1"]').closest('section, .qc-group, li, div'));
    await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(200);
    await el.screenshot({ path: `${OUT}/${name}.png`, timeout: 30000 });
    log.push(`PASS ${REL}/${name}.png`);
  };
  await shot('built-91-07-alone-1440', 1440, 1000);
  await shot('built-91-07-alone-1287', 1287, 728);
  st.part('dedication').enabled = true;
  await shot('built-91-07-dedication-1440', 1440, 1000);
  await shot('built-91-07-dedication-1287', 1287, 728);
  // The whole 07 screen at 1287 x 728 (both items).
  await page.screenshot({ path: `${OUT}/built-07-1287x728.png`, timeout: 30000 });
  log.push(`PASS ${REL}/built-07-1287x728.png`);
  return log.join('\n');
};

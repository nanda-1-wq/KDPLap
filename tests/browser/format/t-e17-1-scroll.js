// E17.1 fix 1: in the wide 08 layout the document never scrolls; only the settings column and the preview
// area scroll. Owner screenshot (Nov 29, 1287 x 728): the page scrolled up and left an empty band under the
// rail and the settings column. Cause: the .sr-only ": Name" of every "Open in 06" link (settings rows and
// the Ready box) is position: absolute, and neither scrolling column was positioned, so the spans escaped
// both columns and made the document 273 px taller than the screen; a wheel at the end of the settings
// column then scrolled the page. Fixed by css/app.css .fmt-settings, .fmt-preview { position: relative }.
// The narrow layout (≤ 1000 px) still scrolls the page, as designed.
// Run: tests/browser/run.sh format t-e17-1-scroll.js
const test = async page => {
  const { log, ok } = FM.log();
  const st = globalThis.__store;
  for (const p of st.parts) p.enabled = true;   // every part on: 7 "Open in 06" links in the rows, 7 in the Ready box
  st.lastPdf = { created_at: new Date().toISOString(), page_count: 48 };
  const g = (fn, arg) => page.evaluate(fn, arg);
  const state = () => g(() => ({ y: window.scrollY, se: document.scrollingElement.scrollTop, docH: document.scrollingElement.scrollHeight, vh: innerHeight,
    nav: Math.round(document.querySelector('.book-nav').getBoundingClientRect().bottom),
    col: Math.round(document.querySelector('.fmt-settings').getBoundingClientRect().bottom) }));
  const still = (s) => s.y === 0 && s.se === 0 && s.nav === s.vh && s.col === s.vh;
  const reset = () => g(() => { window.scrollTo(0, 0); document.querySelector('.fmt-settings').scrollTop = 0; document.querySelector('.fmt-preview').scrollTop = 0; });

  for (const [w, h] of [[1287, 728], [1280, 720], [1440, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    await FM.open(page);
    await page.waitForSelector('[data-fmt-bp-row="preface"]', { timeout: 10000 });
    await page.waitForSelector('[data-fmt-ready] .fmt-ready-link', { timeout: 10000 });
    let s = await state();
    ok(s.docH === s.vh && still(s), `${w}: the document is exactly one screen high (${JSON.stringify(s)})`);
    const esc = await g(() => [...document.querySelectorAll('.fmt .sr-only')].filter((e) => !e.parentElement.closest('.fmt-settings, .fmt-preview') || getComputedStyle(e).position !== 'absolute' || !e.offsetParent || !e.offsetParent.closest('.fmt-settings, .fmt-preview')).length);
    const n = await g(() => document.querySelectorAll('.fmt .sr-only').length);
    ok(n >= 14 && esc === 0, `${w}: every .sr-only in 08 (${n}) is held by its scrolling column (escaped: ${esc})`);

    /* Every BOOK PARTS box: focus (as Tab does) and click (the label). */
    const parts = await page.$$eval('[data-fmt-bp]', (a) => a.map((x) => x.dataset.fmtBp));
    ok(parts.length === 8, `${w}: 8 BOOK PARTS boxes (${parts})`);
    const moved = [];
    for (const k of parts) {
      await reset();
      await page.focus(`[data-fmt-bp="${k}"]`);
      s = await state(); if (!still(s)) moved.push(`focus ${k} ${JSON.stringify(s)}`);
    }
    ok(moved.length === 0, `${w}: focusing each BOOK PARTS box keeps the page still (${moved.join(' | ') || 'scrollY 0, rail to the bottom'})`);

    /* Every other control in the settings column, by Tab from the first. */
    await reset();
    await g(() => document.querySelector('.fmt-settings').querySelector('input, select, button, a, [tabindex="0"]').focus());
    const tabMoved = []; let count = 0;
    for (let i = 0; i < 120; i++) {
      await page.keyboard.press('Tab');
      const r = await g(() => ({ inCol: !!document.activeElement.closest('.fmt-settings'), y: window.scrollY, nav: Math.round(document.querySelector('.book-nav').getBoundingClientRect().bottom), vh: innerHeight,
        what: document.activeElement.dataset.fmtBp || document.activeElement.id || document.activeElement.tagName }));
      if (!r.inCol) break;
      count++;
      if (r.y !== 0 || r.nav !== r.vh) tabMoved.push(`${r.what}:${r.y}`);
    }
    ok(count >= 20 && tabMoved.length === 0, `${w}: Tab through ${count} settings controls, the page never moves (${tabMoved.join(' ') || 'ok'})`);

    /* The owner's case: Preface clicked, then a wheel over the settings column past its end. */
    await reset();
    await page.click('[data-fmt-bp-row="preface"] .fmt-bp-name');
    await page.waitForTimeout(200);
    await page.mouse.move(200, h - 150);
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 600); await page.waitForTimeout(80); }
    await page.waitForTimeout(300);
    s = await state();
    const colEnd = await g(() => { const c = document.querySelector('.fmt-settings'); return c.scrollTop > 0 && Math.abs(c.scrollTop + c.clientHeight - c.scrollHeight) < 2; });
    ok(still(s) && colEnd, `${w}: Preface clicked, wheel past the end of the settings column: only the column scrolls (${JSON.stringify(s)}, column at its end ${colEnd})`);
    await page.mouse.move(Math.round(w * 0.7), h - 150);
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 600); await page.waitForTimeout(80); }
    await page.waitForTimeout(300);
    s = await state();
    ok(still(s), `${w}: wheel over the preview area: the page stays (${JSON.stringify(s)})`);
    // The Ready box link and the "check" chip (scrollIntoView + focus in the preview area).
    await reset();
    await page.focus('[data-fmt-ready] .fmt-ready-link');
    s = await state();
    ok(still(s), `${w}: focus on an "Open in 06" in the Ready box keeps the page still (${JSON.stringify(s)})`);
    // Undo the click on Preface (it turned the part off) for the next size.
    await page.click('[data-fmt-bp-row="preface"] .fmt-bp-name');
    await page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return !Object.keys(x.bpSave).some((k) => x.bpSave[k].state === 'saving'); }, null, { timeout: 8000 });
  }

  /* Narrow (≤ 1000 px): one column, the page scrolls as before. */
  await page.setViewportSize({ width: 900, height: 700 });
  await FM.open(page);
  await page.waitForSelector('[data-fmt-bp-row="preface"]', { timeout: 10000 });
  let s = await state();
  ok(s.docH > s.vh + 300, `900: the page is taller than the screen (${s.docH} > ${s.vh})`);
  await page.focus('[data-fmt-bp="also_by"]');
  await page.waitForTimeout(200);
  s = await state();
  ok(s.y > 0, `900: focusing Also by scrolls the page to it (scrollY ${s.y})`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(450, 500);
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(80); }
  await page.waitForTimeout(300);
  ok((await state()).y > 0, '900: the wheel scrolls the page');
  return log.join('\n');
};

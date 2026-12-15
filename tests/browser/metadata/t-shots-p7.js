// v3 stage 1 Part 7 evidence: the states of 97b at 1440 × 900 and 1287 × 728. One window a shot, as the author sees it:
// Finish off with what is left, the lock dialog, the refused Finish, Done, Needs review, Save failed, Offline, the
// keep-which question, and "Locked in 10 Metadata" on 04, 01, the pen name page and its Rename dialog.
globalThis.__withFonts = true;   // the real fonts, for the side-by-side with 97b (set before setup)
const test = async page => {
  const { log, ok } = MD.log();
  const st = globalThis.__store, modes = globalThis.__modes;
  const at = (min) => new Date(Date.now() - min * 60e3).toISOString();
  const seed = (c) => page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [MD.KEEP, { v: 1, bookId: MB, from: {}, base: null, ...c }]);
  const RESET = { ...MD.FULL, edition: '', locked_at: null, needs_review: false, review_reasons: [] };
  const net = async (off) => {
    await page.context().setOffline(off);
    await page.evaluate((e) => window.dispatchEvent(new Event(e)), off ? 'offline' : 'online');
  };
  const shot = async (name, sel) => {
    if (sel) await page.$eval(sel, (e) => e.scrollIntoView({ block: 'center' }));
    else await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const path = `${SHOTS}/${name}.png`;
    await page.screenshot({ path, timeout: 60000 }).then(() => log.push(`SHOT ${path}`), () => log.push('shot timeout ' + name));
    // Nothing runs out of its own box: buttons, notes and banners.
    const cut = await page.$$eval('.meta-notice, .meta-finish, .meta-lock-body, .lock-note, dialog[open] .btn, .meta-notice .btn, .meta-finish .btn', (a) => a.filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.className));
    ok(cut.length === 0 && await MD.noScroll(page), `${name}: the text fits, no sideways scroll ${cut}`);
  };

  // One size a run: playwright-cli ends a run after 30 s. 1440 × 900, or 1287 × 728 when the window has that size:
  //   playwright-cli -s=kdp-metadata resize 1287 728
  const now = page.viewportSize();
  for (const [w, h] of [now && now.width === 1287 ? [1287, 728] : [1440, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    const n = (name) => `p7-${w}-${name}`;

    await MD.with(page, { ...RESET, keywords: ['study habits book bestseller', '', '', '', '', '', ''], categories: [], ai_used: null });
    await shot(n('01-finish-off'), '[data-finish]');

    await MD.with(page, RESET);
    await page.click('[data-finish]');
    await MD.until(page, 'dialog[open]');
    await shot(n('02-lock-dialog'));
    modes.finishMissing = ['categories', 'ai_tools'];
    await page.click('[data-lock-go]');
    await MD.until(page, '[data-finish-refused]');
    await shot(n('03-finish-refused'), '[data-finish-refused]');
    modes.finishMissing = null;

    await MD.with(page, { ...RESET, locked_at: at(3) });
    await shot(n('04-done'), '[data-done-box]');
    await shot(n('05-done-top'));

    await MD.with(page, { ...RESET, needs_review: true, review_reasons: ['subtitle'] });
    await shot(n('06-needs-review'));
    await MD.with(page, { ...RESET, needs_review: true, review_reasons: ['title', 'pen_name'] });
    await shot(n('07-needs-review-two'));

    await MD.with(page, RESET);
    modes.patchFail = 99;
    await page.fill('#meta-edition', 'Second');
    await MD.until(page, '[data-save-failed]');
    await shot(n('08-save-failed'));
    modes.patchFail = 0;
    await page.click('[data-save-failed] [data-top-retry]');
    await MD.calm(page);

    await net(true);
    await page.fill('#meta-edition', 'Third');
    await page.waitForTimeout(1000);
    await shot(n('09-offline'));
    await net(false);
    await MD.calm(page);

    st.meta.updated_at = at(1);
    await seed({ at: at(30), base: at(90), fields: { description: '<p>My words from this computer.</p>', edition: 'Mine' } });
    await MD.open(page);
    await MD.until(page, '[data-kept-ask]');
    await shot(n('10-keep-which'));
    await page.click('[data-kept-saved]');
    await MD.ready(page);
    await MD.calm(page);

    await MD.with(page, { ...RESET, locked_at: at(3) });
    await MD.open(page, 4, 'Title');
    await MD.until(page, '[data-your] [data-locked-10]');
    await shot(n('11-title-locked'));
    await MD.open(page, 1, 'Brief');
    await MD.until(page, '[data-pen-field] [data-locked-10]');
    await shot(n('12-brief-locked'), '[data-pen-field]');

    st.moreLocked = 2;
    const pen = async () => {
      await page.goto(`${MD.base}/app/pen-name.html?id=${PA}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#f-name', { timeout: 8000 });
    };
    await pen();
    await shot(n('13-pen-locked'));
    await page.click('[data-pen-menu]');
    await page.click('[role="menu"]:not([hidden]) [role="menuitem"]:has-text("Rename")');
    await page.fill('#pnRnInput', 'Another Name');
    await page.click('dialog[open] [data-save]');
    await MD.until(page, 'dialog[open] [data-error]:not([hidden])');
    await shot(n('14-pen-rename-refused'));

    // The refused save: the lock came from another tab while the page was open.
    st.moreLocked = 0;
    st.meta.locked_at = null;
    await pen();
    st.meta.locked_at = at(0);
    await page.fill('#f-name', 'Another Name');
    await MD.until(page, '[data-name-refused]');
    await shot(n('15-pen-refused'));
    st.meta.locked_at = null;
    await MD.open(page, 4, 'Title');
    await page.waitForSelector('#ttlTitle');
    st.meta.locked_at = at(0);
    await page.fill('#ttlTitle', 'A Title Nobody Locked');
    await page.click('[data-use]');
    await MD.until(page, '[data-your] [data-locked-10]');
    await shot(n('16-title-refused'));
    st.meta.locked_at = null;
  }
  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

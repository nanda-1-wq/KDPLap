// v3 stage 1 Part 8a: accessibility of step 10, at 1440 × 900 and 1287 × 728. Every state is audited the same way:
// each control has a name, no id is there twice, every aria-describedby points at something, every red note is tied
// to its field, 44 px targets, 12 px text, no sideways scroll. Then the keyboard: a real Tab through the step with a
// focus ring on every stop, the toolbar, the lock dialog (trap, Escape, focus back), the keep-which question, and what
// a screen reader is told.
// The lines INFO are findings for the owner, not checks.
// Run: tests/browser/run.sh metadata t-a11y.js
const test = async page => {
  const { log, ok } = MD.log();
  await page.setViewportSize({ width: 1440, height: 900 });
  await setup(page);
  const st = globalThis.__store, modes = globalThis.__modes;
  const at = (min) => new Date(Date.now() - min * 60e3).toISOString();
  const seed = (c) => page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [MD.KEEP, { v: 1, bookId: MB, from: {}, base: null, ...c }]);
  const BAD = { ...MD.FULL, author_last: null, description: `<p>${'Long words here. '.repeat(260)}Call 555-123-4567.</p>`, keywords: ['bestseller study book', 'x'.repeat(60), '', '', '', '', ''],
    ai_used: 'yes', ai_text: 'none', ai_images: 'none', ai_translations: 'none', ai_tools: 'Claude' };

  /** The whole audit of what is on the screen now. → a list of problems. */
  const audit = (root) => page.evaluate((sel) => {
    const out = [], box = document.querySelector(sel);
    const seen = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[aria-hidden="true"]');
    const what = (e) => e.id || e.getAttributeNames().filter((n) => n.startsWith('data-')).map((n) => `${n}=${e.getAttribute(n)}`).join(' ') || e.className || e.tagName;
    const words = (ids) => (ids || '').split(/\s+/).filter(Boolean).map((id) => document.getElementById(id)).filter(Boolean).map((e) => e.textContent.trim()).join(' ').trim();
    // ids, and what they are used for
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
    ids.filter((id, i) => ids.indexOf(id) !== i).forEach((id) => out.push(`twice: #${id}`));
    box.querySelectorAll('[aria-describedby], [aria-labelledby]').forEach((e) => ['aria-describedby', 'aria-labelledby'].forEach((a) => (e.getAttribute(a) || '').split(/\s+/).filter(Boolean)
      .forEach((id) => { if (!document.getElementById(id)) out.push(`${what(e)} ${a} → no #${id}`); })));
    box.querySelectorAll('label[for]').forEach((l) => { if (!document.getElementById(l.htmlFor)) out.push(`label for → no #${l.htmlFor}`); });
    // controls: a name, a label tied to a field, the size
    [...box.querySelectorAll('button, a[href], input, select, textarea, [contenteditable="true"]')].filter(seen).forEach((e) => {
      const field = e.matches('input, select, textarea, [contenteditable]');
      const label = field ? [...(e.labels || [])].map((l) => l.textContent.trim()).join(' ') : e.textContent.trim();
      if (!(e.getAttribute('aria-label') || words(e.getAttribute('aria-labelledby')) || label)) out.push(`no name: ${what(e)}`);
      const hit = e.type === 'radio' ? e.closest('label') : e;
      const r = hit.getBoundingClientRect();
      if (r.height < 43.5 || r.width < 43.5) out.push(`under 44 px: ${what(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);
      if (e.type === 'radio' && !(e.closest('fieldset') && e.closest('fieldset').querySelector('legend').textContent.trim())) out.push(`radio with no question: ${what(e)}`);
    });
    // a red note belongs to a field (aria-describedby), or is read out when it comes (alert, status, aria-live)
    const tied = new Set([...box.querySelectorAll('[aria-describedby]')].flatMap((e) => e.getAttribute('aria-describedby').split(/\s+/)));
    [...box.querySelectorAll('.field-error, .meta-fnote[data-level="red"]')].filter(seen).forEach((n) => {
      let p = n, by = false;
      while (p && p !== document.body) { if (p.id && tied.has(p.id)) by = true; p = p.parentElement; }
      const live = !!n.closest('[role="alert"], [role="status"], [aria-live]');
      if (!by) out.push(`${live ? 'read out, but ' : ''}not tied to a field: “${n.textContent.trim().slice(0, 60)}”`);
    });
    box.querySelectorAll('[aria-invalid="true"]').forEach((e) => { if (!words(e.getAttribute('aria-describedby'))) out.push(`aria-invalid with no words: ${what(e)}`); });
    // text: 12 px at least (the little cover is a picture of the book)
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    const small = new Set();
    while (walk.nextNode()) {
      const p = walk.currentNode.parentElement;
      if (walk.currentNode.textContent.trim() && p.getClientRects().length && !p.closest('.cover-ph, .sr-only') && parseFloat(getComputedStyle(p).fontSize) < 12) small.add(p.className || p.tagName);
    }
    small.forEach((s) => out.push(`text under 12 px: ${s}`));
    if (document.documentElement.scrollWidth > innerWidth) out.push(`sideways scroll ${document.documentElement.scrollWidth} > ${innerWidth}`);
    return out;
  }, root || '[data-meta]');
  const check = async (name, root) => {
    const bad = await audit(root);
    ok(bad.length === 0, `${name}: names, labels, notes, 44 px, 12 px, no sideways scroll ${bad.length ? JSON.stringify(bad) : ''}`);
  };
  /** The names as the browser's accessibility tree has them: a control line without "…" has none. */
  const nameless = async (sel) => (await page.locator(sel).ariaSnapshot()).split('\n').map((l) => l.trim())
    .filter((l) => /^- (button|link|textbox|combobox|radio|spinbutton|checkbox)\b/.test(l) && !/^- \w+ "/.test(l) && !/^- \w+ \/.+\//.test(l));

  for (const [w, h] of [[1440, 900], [1287, 728]]) {
    const S = `${w} × ${h}`;
    await page.setViewportSize({ width: w, height: h });

    /* ── The states ── */
    await MD.with(page, { ...MD.FULL, description: '', keywords: [], categories: [], explicit: null, rights: null, ai_used: null, isbn_choice: null, locked_at: null, needs_review: false, review_reasons: [] });
    await check(`${S} empty`);
    const none = await nameless('[data-meta]');
    ok(none.length === 0, `${S} empty: the accessibility tree has a name for every control ${none.join(' | ')}`);

    await MD.with(page, BAD);
    await page.click('[data-series-add]').catch(() => {});
    await page.fill('#meta-series_number', '0').catch(() => {});
    await page.click('[data-contrib-add]');
    await page.selectOption('#meta-age_min', '12');
    await page.selectOption('#meta-age_max', '5');
    await page.click('[data-cat-add]');
    await page.waitForTimeout(150);
    await check(`${S} with errors`);
    ok((await page.$$('[aria-invalid="true"]')).length >= 6, `${S}: the fields with an error say so (${(await page.$$('[aria-invalid="true"]')).length})`);
    await page.fill('#meta-series_number', '');
    await page.selectOption('#meta-age_max', '');
    await MD.calm(page);

    await MD.with(page, { ...MD.FULL, age_min: null, age_max: null, ai_text: null, ai_images: null, ai_translations: null, ai_tools: null });
    for (const k of ['draft', 'keywords', 'categories']) {
      await page.click(`[data-ai-btn="${k}"]`);
      await page.waitForSelector(`[data-ai-result="${{ draft: 'desc', keywords: 'kw', categories: 'cat' }[k]}"]`);
    }
    await check(`${S} AI results`);

    await MD.with(page, { locked_at: at(3) });
    await check(`${S} locked`);
    await MD.with(page, { locked_at: null, needs_review: true, review_reasons: ['title', 'pen_name'] });
    await check(`${S} needs review`);
    await MD.with(page, { needs_review: false, review_reasons: [] });

    /* ── The keep-which question ── */
    st.meta.updated_at = at(1);
    await seed({ at: at(30), base: at(90), fields: { edition: 'Mine' } });
    await MD.open(page);
    await page.waitForSelector('[data-kept-ask]');
    await check(`${S} keep-which`);
    ok(await page.evaluate(() => { const a = document.activeElement, q = a.closest('[role="alertdialog"]'); return a.matches('[data-kept-mine]') && q.getAttribute('aria-labelledby') === 'mkTitle' && q.getAttribute('aria-describedby') === 'mkDesc'; }), `${S} keep-which: the focus is on Keep mine, inside a named alertdialog`);
    await page.keyboard.press('Tab');
    ok(await MD.focused(page) === 'data-kept-saved', `${S} keep-which: Tab goes to Use the saved one`);
    await page.keyboard.press('Tab');
    const last = await MD.focused(page).catch(() => '');
    await page.keyboard.press('Shift+Tab');
    ok(last === 'data-kept-mine' && await MD.focused(page).catch(() => '') === 'data-kept-saved', `${S} keep-which: Tab and Shift+Tab stay on its two buttons (${last || 'it left the question'})`);
    await page.focus('[data-kept-saved]');
    await page.keyboard.press('Enter');
    await MD.ready(page);
    ok(await page.evaluate(() => document.activeElement.id) === 'meta-h-det', `${S} keep-which: after the answer the focus is on the first heading of 10`);

    /* ── The lock dialog ── */
    await page.focus('[data-finish]');
    await page.keyboard.press('Enter');
    await page.waitForSelector('[data-lock-dialog][open]');
    await check(`${S} lock dialog`, '[data-lock-dialog]');
    ok(await page.$eval('[data-lock-dialog]', (d) => d.matches(':modal') && document.activeElement.matches('[data-lock-keep]')), `${S} lock dialog: modal, the focus starts on Keep editing`);
    const ring = [];
    for (let i = 0; i < 4; i++) { await page.keyboard.press(i === 3 ? 'Shift+Tab' : 'Tab'); ring.push(await MD.focused(page)); }
    ok(ring.join() === 'data-lock-go,data-lock-keep,data-lock-go,data-lock-keep', `${S} lock dialog: Tab and Shift+Tab stay inside (${ring.join()})`);
    await page.keyboard.press('Escape');
    ok(await page.evaluate(() => !document.querySelector('[data-lock-dialog][open]') && document.activeElement.matches('[data-finish]')) && st.meta.locked_at === null, `${S} lock dialog: Escape closes it, nothing locks, the focus is back on Finish`);
  }

  /* ── The toolbar by keyboard ── */
  await MD.with(page, { ...MD.FULL, description: '<p>Plain words.</p>' });
  await page.focus('#meta-edition');
  let hops = 0;
  while (hops++ < 25 && !(await page.evaluate(() => !!document.activeElement.closest('[role="toolbar"]')))) await page.keyboard.press('Tab');
  ok(await MD.focused(page) === 'data-cmd' && await page.evaluate(() => document.activeElement.dataset.cmd) === 'bold', 'Tab reaches the toolbar (Bold)');
  const keys = [];
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'End', 'Home', 'ArrowLeft']) { await page.keyboard.press(k); keys.push(await page.evaluate(() => document.activeElement.dataset.cmd)); }
  ok(keys.join() === 'italic,list,heading,bold,heading,bold,heading', `the arrows, Home and End move between its buttons (${keys.join()})`);
  await page.keyboard.press('Enter');
  ok(await MD.html(page) === '<h4>Plain words.</h4>' && await page.$eval('[data-cmd="heading"]', (b) => b.getAttribute('aria-pressed')) === 'true', `Enter on Heading works and says pressed (${await MD.html(page)})`);
  ok(await page.evaluate((s) => document.activeElement.matches(s), MD.ED), 'and the caret is back in the text');
  await page.keyboard.press('Shift+Tab');
  ok(await MD.focused(page) === 'data-cmd', 'Shift+Tab goes from the text to the toolbar: one stop');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  ok(await page.evaluate((s) => !document.activeElement.matches(s) && !!document.activeElement.closest('[data-meta]'), MD.ED), 'Tab leaves the text: no keyboard trap');
  await MD.calm(page);

  /* ── A real Tab through the whole step: every stop is seen ── */
  await page.evaluate(() => { const h = document.querySelector('#meta-h-det'); h.focus(); });
  const stops = [];
  for (let i = 0; i < 70; i++) {
    await page.keyboard.press('Tab');
    const s = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e.closest('[data-meta]')) return null;
      const ringOn = e.matches('[contenteditable]') ? e.closest('[data-ed]') : e, c = getComputedStyle(ringOn), r = e.getBoundingClientRect();
      const INK = 'rgb(28, 28, 26)';
      // A text field has the app's own ring: its border is 2 px ink (.text-input:focus-visible in app.css).
      const ring = e.matches('.text-input') ? c.borderTopStyle === 'solid' && c.borderTopWidth === '2px' && c.borderTopColor === INK
        : c.outlineStyle === 'solid' && c.outlineWidth === '2px' && c.outlineOffset === '2px' && c.outlineColor === INK;
      return { id: e.id || e.name || e.dataset.cmd || e.dataset.jump || e.className, ring, is: `${c.outline} / ${c.border}`, seen: r.bottom > 0 && r.top < innerHeight };
    });
    if (!s) break;
    stops.push(s);
  }
  ok(stops.length > 30 && stops.every((s) => s.seen), `Tab walks ${stops.length} stops, each one on the screen ${JSON.stringify(stops.filter((s) => !s.seen).map((s) => s.id))}`);
  ok(stops.every((s) => s.ring), `each has the 2 px ink ring (a text field: the 2 px ink border) ${JSON.stringify(stops.filter((s) => !s.ring).map((s) => `${s.id}: ${s.is}`))}`);

  /* ── What a screen reader is told ── */
  const said = async (sel) => page.$eval(sel, (e) => { const l = e.closest('[role="status"], [role="alert"], [aria-live]'); return l ? (l.getAttribute('role') || l.getAttribute('aria-live')) : ''; }).catch(() => 'missing');
  modes.genSlow = 500;
  await page.click('[data-ai-btn="keywords"]');
  ok(await said('[data-ai-slot="kw"] [data-ai-say]') === 'status' && /Reading your Research/.test(await page.$eval('[data-ai-slot="kw"] [data-ai-say]', (e) => e.textContent)), 'the AI at work is announced');
  await page.waitForSelector('[data-ai-result="kw"]');
  ok(await page.evaluate(() => document.activeElement.id) === 'meta-res-kw', 'the result takes the focus on its heading');
  delete modes.genSlow;
  await page.click('[data-add]');
  ok(await said('[data-kw-said]') === 'status' && /Added to keyword 2/.test(await page.$eval('[data-kw-said]', (e) => e.textContent)), 'an added keyword is announced');
  await MD.calm(page);
  modes.patchFail = 99;
  await page.fill('#meta-edition', 'Second');
  ok(await MD.until(page, '[data-save-failed]') && await said('[data-save-failed]') === 'alert', 'a failed save is an alert');
  modes.patchFail = 0;
  await page.click('[data-top-retry]');
  await MD.calm(page);
  log.push(`INFO the Saved line: ${JSON.stringify(await page.$eval('[data-saved-line]', (e) => ({ role: e.getAttribute('role'), live: e.getAttribute('aria-live') })))}`);
  await page.focus('[data-finish]');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-lock-dialog][open]');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  ok(await MD.until(page, '[data-done-box]') && await page.waitForFunction(() => document.activeElement.matches('[data-done-box]') && /Metadata done/.test(document.activeElement.textContent), null, { timeout: 3000 }).then(() => true, () => false), 'locked by keyboard alone: the focus goes to "Metadata done"');
  ok(/done/.test(await page.$eval('[data-step="10"]', (a) => a.getAttribute('aria-label') || a.textContent)), 'the rail says 10 is done');

  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

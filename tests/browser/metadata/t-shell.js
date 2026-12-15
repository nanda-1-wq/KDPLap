// v3 stage 1 Part 4 (designs 97, 97b): the shell opens step 10. Header, Next, Export, the rail and the panel
// (RELEASE "n of 2 done", 10 a link with its check and its amber dot, 11 a disabled "Coming in v3" row),
// the first open (one insert, book_id only), the page frame, loading, error with Retry, not found, the scroll.
const test = async page => {
  const { log, ok } = MD.log();
  const st = globalThis.__store;
  const inserts = () => st.writes.filter((w) => w.table === 'book_metadata' && w.insert);
  const nextState = () => page.$eval('[data-next]', (b) => ({ dis: b.disabled, aria: b.getAttribute('aria-disabled'), tip: !!b.querySelector('.tip'), by: b.getAttribute('aria-describedby'), note: document.querySelector('[data-next-note]').textContent, hidden: document.querySelector('[data-next-note]').hidden }));
  const row10 = () => page.$eval('[data-step="10"]', (a) => ({
    tag: a.tagName, label: a.getAttribute('aria-label'), title: a.getAttribute('title'), current: a.getAttribute('aria-current'),
    check: !!a.querySelector('.step-mark svg') && !/<rect/.test(a.querySelector('.step-mark').innerHTML), done: a.classList.contains('is-done'),
    dot: (() => { const d = a.querySelector('.step-dot'); return !!d && getComputedStyle(d).display !== 'none'; })(),
    flag: (() => { const f = a.querySelector('.step-flag'); return f && getComputedStyle(f).display !== 'none' ? f.innerText.trim() + (f.querySelector('svg') ? '+icon' : '') : ''; })(),
    text: a.innerText.replace(/\s+/g, ' ').trim()
  }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel')).catch(() => {});

  /* ── A. First open of 10: one insert with book_id only, then the frame ── */
  await MD.open(page);
  await MD.ready(page);
  ok(inserts().length === 1 && JSON.stringify(inserts()[0].insert) === JSON.stringify({ book_id: MD.MB }), `first open: one book_metadata insert, book_id only (${JSON.stringify(inserts().map((w) => w.insert))})`);
  ok(st.meta && st.meta.author_first === 'Adnan' && st.meta.author_last === 'Haroun', 'the database filled the KDP names from the pen name');
  ok(st.reads === 2, `metadata_json read before and after the insert (${st.reads})`);
  ok(/step=10/.test(page.url()), 'the URL keeps step=10');
  ok((await MD.txt(page, '[data-step-label]')) === 'RELEASE · STEP 10 OF 11', `header: RELEASE · STEP 10 OF 11 (${await MD.txt(page, '[data-step-label]')})`);
  ok((await MD.txt(page, '[data-step-title]')) === 'Metadata', 'header: Metadata');
  ok(await page.title() === 'Metadata · Micro Study Habits for Busy Adult Learners · NicheInk', `tab title (${await page.title()})`);

  /* Export only on 08 and 09: hidden on 10. */
  ok(await page.evaluate(() => { const b = document.querySelector('[data-export]'); return b.hidden && !b.getClientRects().length; }), '10: no header Export');

  /* Next is off, with "11 Publish comes next". A press stays on 10 and writes nothing. */
  let nx = await nextState();
  ok(nx.aria === 'true' && !nx.tip && nx.by === 'nextNote' && nx.note === '11 Publish comes next' && !nx.hidden, `Next: off, "11 Publish comes next" (${JSON.stringify(nx)})`);
  const w0 = st.writes.length;
  await page.click('[data-next]', { force: true });   // aria-disabled: Playwright clicks only when forced
  await page.waitForTimeout(300);
  ok(/step=10/.test(page.url()) && st.writes.length === w0, 'a press on Next stays on 10 and writes nothing');

  /* The page frame of 97: 7 section cards in the main column, the Ready card in the side. */
  const heads = await page.$$eval('.meta-main > section > h2, .meta-main > section > .meta-head > h2', (a) => a.map((h) => h.textContent.trim()));
  ok(heads.join('|') === 'Book details|Description|Keywords · 7 boxes|Categories · up to 3|Audience and rights|AI-generated content|Print details · from 08 Format', `main sections: ${heads.join('|')}`);
  const side = await page.$$eval('.meta-side > section h2', (a) => a.map((h) => h.textContent.trim()));
  ok(side.join('|') === 'Ready for 11 Publish|Listing preview', `side: ${side.join('|')}`);   // Part 5 adds the preview
  ok(await page.$$eval('.meta section[aria-labelledby]', (a) => a.every((s) => document.getElementById(s.getAttribute('aria-labelledby')))), 'every section is named by its heading');
  ok(await page.$eval('.meta-main > section h2', (h) => { const c = getComputedStyle(h); return c.textTransform === 'uppercase' && /Plex Mono/.test(c.fontFamily) && c.fontSize === '12px' && c.color === 'rgb(85, 85, 79)'; }), 'section titles: the mono label (12 px, uppercase, graphite)');
  ok(await page.$eval('.meta-main > section', (s) => { const c = getComputedStyle(s); return c.borderRadius === '12px' && c.backgroundColor === 'rgb(255, 255, 255)' && c.paddingTop === '24px'; }), 'cards: white, 12 px radius, 24 px padding');
  // Part 6: the description box, 7 keyword boxes and one category field, all empty on the first open.
  ok(await page.$$eval('section[aria-labelledby="meta-h-desc"] [contenteditable], section[aria-labelledby="meta-h-kw"] input, section[aria-labelledby="meta-h-cat"] input', (a) => a.length === 9 && a.every((e) => !(e.value || e.textContent.trim()))), 'description, 7 keywords and the category field, empty (Part 6)');

  /* A second open makes no second row. */
  await page.click('[data-step="9"]');
  await page.waitForFunction(() => document.querySelector('[data-step-title]').textContent === 'Cover', null, { timeout: 5000 });
  ok(await page.evaluate(() => !document.querySelector('[data-export]').hidden), '09: the header Export shows');
  await page.click('[data-step="10"]');
  await MD.ready(page);
  ok(inserts().length === 1 && st.reads === 3, `second open: no second insert, one read (${inserts().length}, ${st.reads})`);

  /* ── B. The rail (97): 01 to 10 links, 10 current, 11 a hollow circle, not a link ── */
  ok(await page.$eval('.book-layout', (e) => e.classList.contains('is-rail')), '10 opens with the rail');
  const rail = await page.$$eval('.book-nav a[data-step]', (a) => a.map((x) => x.querySelector('.step-num').textContent));
  ok(rail.join() === '01,02,03,04,05,06,07,08,09,10', `rail links 01 to 10: ${rail}`);
  let r = await row10();
  ok(r.tag === 'A' && r.current === 'step' && r.label === '10 Metadata' && r.title === '10 Metadata' && !r.check, `rail 10: a link, current, no check (${JSON.stringify(r)})`);
  const f11 = await page.$eval('[data-future="11"]', (x) => { const b = x.getBoundingClientRect(); return { tag: x.tagName, label: x.getAttribute('aria-label'), title: x.title, lock: !!x.querySelector('.step-mark svg'), ring: getComputedStyle(x.querySelector('.step-mark'), '::before').borderTopStyle, w: Math.round(b.width), h: Math.round(b.height), shown: getComputedStyle(x).display !== 'none' }; });
  ok(f11.tag === 'DIV' && f11.label === '11 Publish, coming in v3' && f11.title === f11.label && !f11.lock && f11.ring === 'solid' && f11.w === 52 && f11.h === 52 && f11.shown, `rail 11: not a link, the hollow circle (97), 52 × 52 (${JSON.stringify(f11)})`);
  ok(!(await page.$('[data-future="10"]')), 'no "coming" row for 10 any more');
  const order = await page.evaluate(() => { const a = (s) => document.querySelector(s).getBoundingClientRect(); return a('[data-step="10"]').top > a('[data-step="9"]').bottom && a('[data-future="11"]').top > a('[data-step="10"]').bottom; });
  ok(order, '10 under 09, 11 under 10');
  const gaps = await page.$$eval('.book-nav [data-step], .book-nav [data-future]', (a) => a.slice(1).map((x, i) => Math.round(x.getBoundingClientRect().top - a[i].getBoundingClientRect().bottom)));
  ok(gaps.length === 10 && gaps.every((g) => g === 8), `rail rows 8 px apart (${gaps})`);

  /* ── C. The panel: RELEASE "0 of 2 done", 10 Metadata, 11 Publish disabled with "Coming in v3" ── */
  await page.click('[data-rail-toggle]');
  ok(await page.$eval('.book-nav', (n) => n.getBoundingClientRect().width === 280), 'the button opens the panel');
  const groups = await page.$$eval('.step-group-head', (a) => a.map((h) => h.innerText.replace(/\s+/g, ' ').trim()));
  ok(groups[3] === 'RELEASE 0 of 2 done', `RELEASE head: ${groups[3]}`);
  ok(!(await page.$('.group-row')), 'no "RELEASE · Coming in v3" row any more');
  r = await row10();
  ok(r.text === '10 Metadata' && r.current === 'step' && !r.label, `panel 10: ${JSON.stringify(r)}`);
  const p11 = await page.$eval('[data-future="11"]', (x) => ({ tag: x.tagName, text: x.innerText.replace(/\s+/g, ' ').trim(), tagShown: getComputedStyle(x.querySelector('.version-tag')).display !== 'none', focus: x.tabIndex, label: x.getAttribute('aria-label'), shown: getComputedStyle(x).display !== 'none', h: Math.round(x.getBoundingClientRect().height) }));
  ok(p11.tag === 'DIV' && p11.text === '11 Publish Coming in v3' && p11.tagShown && p11.focus === -1 && p11.label === null && p11.shown && p11.h === 44, `panel 11: not a link, not focusable, its words read, "Coming in v3" (${JSON.stringify(p11)})`);
  ok(await page.$eval('.book-nav', (n) => n.scrollWidth <= n.clientWidth), 'the panel does not scroll sideways');
  await page.click('[data-future="11"]');
  await page.waitForTimeout(200);
  ok(/step=10/.test(page.url()), 'a click on 11 does nothing');
  await page.click('[data-rail-toggle]');

  /* ── D. Done: locked_at set. The check, "1 of 2 done"; read with the book on any step ── */
  st.meta.locked_at = new Date().toISOString();
  await MD.open(page, 1, 'Brief');
  r = await row10();
  ok(r.check && r.done && r.label === '10 Metadata, done' && !r.dot, `on 01, rail 10 done: the check (${JSON.stringify(r)})`);
  await page.click('[data-rail-toggle]');
  ok((await page.$$eval('.step-group-head', (a) => a[3].innerText.replace(/\s+/g, ' ').trim())) === 'RELEASE 1 of 2 done', 'panel: RELEASE 1 of 2 done');
  r = await row10();
  ok(r.check && r.text === '10 Metadata , done' && !r.label, `panel 10 done: the check, ", done" for screen readers (${JSON.stringify(r)})`);
  await page.click('[data-step="10"]');
  await MD.ready(page);
  r = await row10();
  ok(r.check && r.current === 'step', `10 open and done: the check, as 07 and 08 (${JSON.stringify(r)})`);
  ok((await nextState()).note === '11 Publish comes next', 'done: Next still off (D4), "11 Publish comes next"');
  await page.click('[data-rail-toggle]');

  /* The mark follows metadata_json when 10 opens (another tab unlocked it). */
  st.meta.locked_at = null;
  await page.click('[data-step="1"]');
  await page.waitForFunction(() => document.querySelector('[data-step-title]').textContent === 'Brief', null, { timeout: 5000 });
  ok((await row10()).check, 'the book row still says done (read at load)');
  await page.click('[data-step="10"]');
  await MD.ready(page);
  await page.waitForFunction(() => !document.querySelector('[data-step="10"] .step-mark svg'), null, { timeout: 3000 }).catch(() => {});
  r = await row10();
  ok(!r.check && !r.done, `10 read again: not done any more (${JSON.stringify(r)})`);

  /* ── E. Needs review: the amber dot in the rail (97b), the flag with an icon and a word in the panel ── */
  st.meta.needs_review = true;
  st.meta.review_reasons = ['subtitle'];
  await MD.open(page, 1, 'Brief');
  r = await row10();
  ok(r.dot && !r.check && r.label === '10 Metadata, needs review' && r.title === r.label, `rail 10 needs review: the amber dot (${JSON.stringify(r)})`);
  // One call finds and measures it: $eval is two, and a rail drawn again between them gives a detached dot (0 px).
  const dot = await page.evaluate(() => { const d = document.querySelector('[data-step="10"] .step-dot'); return { w: d.getBoundingClientRect().width, bg: getComputedStyle(d).backgroundColor }; });
  ok(dot.bg === 'rgb(138, 90, 0)' && Math.round(dot.w) === 8, `the dot: 8 px, --warning (${JSON.stringify(dot)})`);
  ok(await page.$eval('[data-step="10"]', (a) => { const b = a.getBoundingClientRect(); return Math.round(b.width) === 52 && Math.round(b.height) === 52; }), 'the rail row stays 52 × 52');
  await page.click('[data-rail-toggle]');
  r = await row10();
  ok(r.flag === 'Needs review+icon' && !r.dot, `panel 10: "Needs review" with its icon (${JSON.stringify(r)})`);
  await page.click('[data-rail-toggle]');
  st.meta.needs_review = false;
  st.meta.review_reasons = [];

  /* ── F. Loading, error with Retry, not found ── */
  globalThis.__modes.metaSlow = 900;
  await MD.open(page);
  await MD.ready(page, '[data-meta-state="loading"]');
  const ld = await page.evaluate(() => ({ status: (document.querySelector('.meta [role="status"]') || {}).textContent, skel: document.querySelectorAll('.meta .skel').length, hidden: [...document.querySelectorAll('.meta-main > section')].every((s) => s.getAttribute('aria-hidden') === 'true') }));
  ok(ld.status === 'Loading Metadata…' && ld.skel >= 7 && ld.hidden, `loading: the frame with skeleton lines, "Loading Metadata…" (${JSON.stringify(ld)})`);
  await MD.shot(page, 'p4-10-loading-1440', log);
  await MD.ready(page);
  globalThis.__modes.metaSlow = 0;

  globalThis.__modes.metaFail = 2;
  await MD.open(page);
  await MD.ready(page, '[data-meta-state="error"]');
  ok((await MD.txt(page, '.meta [role="alert"] h2')) === "We couldn't load Metadata", 'error: "We couldn\'t load Metadata"');
  ok((await MD.txt(page, '.meta [role="alert"] p')) === 'Check your connection, then try again.', 'error: what to do');
  await MD.shot(page, 'p4-10-error-1440', log);
  const r0 = st.reads;
  await page.click('.meta [data-meta-retry]');
  for (let i = 0; i < 80 && st.reads === r0; i++) await page.waitForTimeout(25);
  await MD.ready(page, '[data-meta-state="error"]');
  ok(st.reads === r0 + 1 && globalThis.__modes.metaFail === 0, `Retry read again (failed once more) (${st.reads - r0})`);
  await page.click('.meta [data-meta-retry]');
  await MD.ready(page);
  ok(await page.evaluate(() => document.activeElement === document.querySelector('[data-step-title]') || document.activeElement === document.body || !!document.activeElement.closest('.meta')), 'after Retry the focus stays on the page');
  ok((await row10()).current === 'step', 'Retry draws the frame');

  globalThis.__modes.metaGone = true;
  await MD.open(page);
  await page.waitForFunction(() => /Book not found/.test(document.body.innerText), null, { timeout: 5000 });
  ok(true, 'metadata_json null: "Book not found"');
  globalThis.__modes.metaGone = false;

  /* An insert refused by anything but 23505 is the error state. */
  st.meta = null;
  globalThis.__modes.insertFail = { status: 403, code: '42501' };
  await MD.open(page);
  await MD.ready(page, '[data-meta-state="error"]');
  ok(!st.meta, 'a refused insert: the error state');
  globalThis.__modes.insertFail = null;
  await page.click('.meta [data-meta-retry]');
  await MD.ready(page);
  ok(!!st.meta, 'Retry makes the row');

  /* ── G. URL, Back, the steps around 10 ── */
  await page.goto(`${MD.base}/app/book.html?id=${MD.MB}&step=11`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('[data-step-title]').textContent === 'Brief', null, { timeout: 8000 });
  ok(/step=1$/.test(page.url()), '?step=11 opens 01 (11 has no screen)');
  await MD.open(page);
  await MD.ready(page);
  await page.click('[data-back]');
  await page.waitForFunction(() => document.querySelector('[data-step-title]').textContent === 'Cover', null, { timeout: 5000 });
  ok(/step=9/.test(page.url()), 'Back on 10 opens 09');
  await page.click('[data-step="8"]');
  await page.waitForFunction(() => document.querySelector('[data-step-title]').textContent === 'Format', null, { timeout: 5000 });
  ok(await page.evaluate(() => !document.querySelector('[data-export]').hidden), '08: the header Export shows');
  await page.click('[data-step="7"]');
  await page.waitForFunction(() => document.querySelector('[data-step-title]').textContent === 'Quality Control', null, { timeout: 5000 });
  ok(await page.evaluate(() => document.querySelector('[data-export]').hidden), '07: no header Export');
  await page.goBack();
  await page.waitForFunction(() => document.querySelector('[data-step-title]').textContent === 'Format', null, { timeout: 5000 });
  await page.goBack(); await page.goBack();
  await page.waitForFunction(() => document.querySelector('[data-step-title]').textContent === 'Metadata', null, { timeout: 5000 });
  await MD.ready(page);
  ok(/step=10/.test(page.url()), 'browser Back returns to 10');

  /* ── H. 10 scrolls like 07; no sideways scroll at 1440 and 1287 × 728, rail and panel ── */
  for (const [w, h] of [[1440, 900], [1287, 728]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const shape of ['rail', 'panel']) {
      if (shape === 'panel') await page.click('[data-rail-toggle]');
      await page.waitForTimeout(200);
      const z = await page.evaluate(() => {
        const b = (s) => document.querySelector(s).getBoundingClientRect();
        // 10 is not a one-screen step: a tall card makes the page scroll (Parts 5 to 7 fill the cards).
        document.querySelector('.meta-main > section:last-child').insertAdjacentHTML('beforeend', '<div data-tall style="height: 1600px"></div>');
        window.scrollTo(0, 1e6);
        const last = b('.meta-main > section:last-child'), head = b('.book-head'), side = b('.meta-side'), main = b('.meta-main');
        const out = { sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, nav: Math.round(b('.book-nav').width),
          lastIn: Math.round(last.bottom) <= window.innerHeight, sideW: Math.round(side.width), mainW: Math.round(main.width), sideRight: Math.round(side.right), next: Math.round(b('[data-next]').right), headTop: Math.round(head.top), y: Math.round(window.scrollY), navTop: Math.round(b('.book-nav').top), navBottom: Math.round(b('.book-nav').bottom) };
        document.querySelector('[data-tall]').remove();
        window.scrollTo(0, 0);
        return out;
      });
      ok(z.sw === w && z.sh > h + 1000 && z.y > 1000 && z.lastIn && z.nav === (shape === 'rail' ? 76 : 280) && z.sideW === 340 && z.mainW >= 480 && z.sideRight <= w && z.next <= w && z.navTop === 0 && z.navBottom === h,
        `10 ${w} × ${h}, ${shape}: the page scrolls (the steps stay in view), no sideways scroll, the side 340 px (${JSON.stringify(z)})`);
    }
    await page.click('[data-rail-toggle]');
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel'));

  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

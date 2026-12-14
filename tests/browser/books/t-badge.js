// E11 Books page (design 24b, 10 and 11): the export badge (fresh, changed,
// none), "Exported <date>" in the meta line, a failed badge read (no badges,
// no error), the card menu's Export, a DOCX export refreshes the badge and a
// Markdown export does not; the AI usage stat from usage_month. Screenshots.
// E13.2: the Print PDF mark. E13.3 Part 4 (design 50): the EPUB mark ("EPUB" /
// "EPUB changed"), one epub_marks read, "Exported <date>" = the newest of three.
// PRODUCE gate 2 G5 Part 6 (design 96): the card shows the last exported cover (cover_marks, one read for all
// books), the mark "Cover" / "Cover changed", the gray box while it is read, the plain box, the bigger cards.
// Run: tests/browser/run.sh books t-badge.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => E11.check(out, name, !!cond, got);
  const S = () => globalThis.__store;
  const card = (id) => page.locator('.book-card', { has: page.locator(`[data-book-menu="${id}"]`) });
  const T = async (loc) => (await loc.innerText()).replace(/\s+/g, ' ').trim();
  const day = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  async function open(modes = {}, badges) {
    globalThis.__modes = modes;
    await setupE11(page);
    if (badges) S().badges = badges;
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${E11.base}/app/dashboard.html`, { waitUntil: 'domcontentloaded' });
    await page.locator('.stat .bar').waitFor({ timeout: 10000 });
  }

  const t1 = '2026-10-25T09:00:00Z', t2 = '2026-10-20T09:00:00Z';
  await open({}, [{ book_id: E11.B1, exported_at: t1, changed: false }, { book_id: E11.B2, exported_at: t2, changed: true }]);
  const c1 = await T(card(E11.B1)), c2 = await T(card(E11.B2)), c3 = await T(card(E11.B3));
  ok('10 fresh: "DOCX exported", success style with an icon', c1.includes('DOCX exported') && (await card(E11.B1).locator('.badge-success svg').count()) === 1, c1);
  ok('10 fresh: the meta line says "Exported <date>"', c1.includes(`Exported ${day(t1)}`) && !c1.includes('Edited'), c1);
  ok('10 changed: "Changed since export", neutral (not a warning), an info icon', c2.includes('Changed since export') && (await card(E11.B2).locator('.badge-neutral svg').count()) === 1
    && (await card(E11.B2).locator('.badge-warning').count()) === 0 && c2.includes(`Exported ${day(t2)}`), c2);
  ok('10 never exported: no badge, "Edited …"', !c3.includes('export') && c3.includes('Edited'), c3);
  ok('usage stat: 21% from usage_month, resets Nov 1', (await T(page.locator('.stat').nth(2))).includes('21%') && (await T(page.locator('.stat').nth(2))).includes('Resets Nov 1'));
  await page.locator('.book-grid').screenshot({ path: `${SHOTS}/books-badges-1440.png`, timeout: 10000 }).catch(() => out.push('shot timeout'));
  await page.setViewportSize({ width: 900, height: 900 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${SHOTS}/books-badges-900.png`, fullPage: true, timeout: 10000 }).catch(() => out.push('shot timeout'));
  await page.setViewportSize({ width: 1440, height: 900 });

  // 11. The card menu: Export after Rename, before the separator and Delete.
  await page.locator(`[data-book-menu="${E11.B2}"]`).click();
  const items = await page.locator('#bookMenu [role="menuitem"]').allInnerTexts();
  ok('11 card menu: Open, Rename, Export, Delete', JSON.stringify(items.map((x) => x.trim())) === JSON.stringify(['Open', 'Rename', 'Export', 'Delete']), items);
  await page.locator('#bookMenu').screenshot({ path: `${SHOTS}/books-menu.png`, timeout: 8000 }).catch(() => {});
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  ok('11 the menu reaches Export by keyboard', await page.evaluate(() => document.activeElement.dataset.action === 'export'));
  await page.keyboard.press('Enter');
  await page.locator('.exp-dialog [data-exp-go]').waitFor({ timeout: 10000 });
  ok('11 opens the dialog for that book', (await T(page.locator('[data-exp-sub]'))).startsWith('Chair Yoga for Seniors Over 60'));

  // A Markdown export does not read the badges again; a DOCX export does, and book 2 turns fresh.
  await page.locator('[data-exp-ack]').check();
  await page.locator('input[value="md"]').check();
  let reads = S().calls.filter((c) => c.includes('export_badges')).length;
  let dl = page.waitForEvent('download', { timeout: 15000 });
  await page.locator('[data-exp-go]').click();
  await dl;
  await page.locator('[data-exp-done]').waitFor({ timeout: 10000 });
  await page.waitForTimeout(300);
  ok('Markdown: the badges are not read again; still "Changed since export"', S().calls.filter((c) => c.includes('export_badges')).length === reads && (await T(card(E11.B2))).includes('Changed since export'));
  await page.locator('[data-exp-again]').click();
  await page.locator('.exp-dialog [data-exp-go]').waitFor({ timeout: 10000 });
  await page.locator('input[value="docx"]').check();
  await page.locator('[data-exp-ack]').check();
  dl = page.waitForEvent('download', { timeout: 15000 });
  await page.locator('[data-exp-go]').click();
  await dl;
  await page.locator('[data-exp-done]').waitFor({ timeout: 10000 });
  await page.waitForFunction((id) => document.querySelector(`[data-book-menu="${id}"]`).closest('.book-card').innerText.includes('DOCX exported'), E11.B2, { timeout: 5000 });
  ok('DOCX: the badges are read again; book 2 is "DOCX exported" now', S().calls.filter((c) => c.includes('export_badges')).length === reads + 1);
  await page.locator('[data-exp-done]').click();
  await page.waitForTimeout(200);
  ok('Done: focus back on the card menu button (the card was redrawn)', await page.evaluate((id) => document.activeElement.matches(`[data-book-menu="${id}"]`), E11.B2));

  // The badge read fails: no badges, no error, the books still show.
  await open({ badgesFail: true }, [{ book_id: E11.B1, exported_at: t1, changed: false }]);
  ok('badge read failed: no badges and no error', (await page.locator('.book-card').count()) === 3 && !(await T(page.locator('.book-grid'))).includes('export')
    && (await page.locator('[role="alert"]').count()) === 0);

  // E13.2 (design 50): the Print PDF mark next to the DOCX one. Fresh: "Print PDF" (success, check).
  // Out of date: "Print PDF changed" (warning, icon and word). The meta line shows the newest export.
  const t3 = '2026-11-08T09:00:00Z';
  globalThis.__modes = {};
  await setupE11(page);
  S().badges = [{ book_id: E11.B1, exported_at: t1, changed: false }];
  S().pdfMarks = [{ book_id: E11.B1, exported_at: t3, page_count: 48, changed: false }, { book_id: E11.B2, exported_at: t2, page_count: 40, changed: true }];
  await page.goto(`${E11.base}/app/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await page.locator('.stat .bar').waitFor({ timeout: 10000 });
  await page.waitForFunction((id) => document.querySelector(`[data-book-menu="${id}"]`).closest('.book-card').innerText.includes('Print PDF'), E11.B1, { timeout: 5000 });
  const p1 = await T(card(E11.B1)), p2 = await T(card(E11.B2)), p3 = await T(card(E11.B3));
  ok('E13.2 fresh Print PDF: "Print PDF", success, with a check, after the DOCX badge', /DOCX exported Print PDF/.test(p1) && (await card(E11.B1).locator('.badge-success svg').count()) === 2, p1);
  ok('E13.2 the meta line shows the newest export (the PDF)', p1.includes(`Exported ${day(t3)}`), p1);
  ok('E13.2 out of date: "Print PDF changed", warning with an icon', p2.includes('Print PDF changed') && (await card(E11.B2).locator('.badge-warning svg').count()) >= 1, p2);
  ok('E13.2 no Print PDF: no mark', !p3.includes('Print PDF'), p3);
  await page.locator('.book-grid').screenshot({ path: `${SHOTS}/books-pdf-marks-1440.png`, timeout: 10000 }).catch(() => out.push('shot timeout'));
  // A failed pdf_marks read: no mark, no error, the DOCX badge stays.
  globalThis.__modes = { pdfMarksFail: true };
  await page.goto(`${E11.base}/app/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await page.locator('.stat .bar').waitFor({ timeout: 10000 });
  await page.waitForTimeout(300);
  ok('E13.2 pdf_marks failed: no Print PDF mark, no error, DOCX stays', !(await T(page.locator('.book-grid'))).includes('Print PDF') && (await T(card(E11.B1))).includes('DOCX exported')
    && (await page.locator('[role="alert"]').count()) === 0);

  // E13.3 (design 50): the EPUB mark after the Print PDF one. Fresh: "EPUB" (success, check).
  // Out of date: "EPUB changed" (warning, icon and word). "Exported <date>": the newest of the three.
  const t4 = '2026-11-20T09:00:00Z';
  globalThis.__modes = {};
  await setupE11(page);
  S().badges = [{ book_id: E11.B1, exported_at: t1, changed: false }];
  S().pdfMarks = [{ book_id: E11.B1, exported_at: t3, page_count: 48, changed: false }, { book_id: E11.B2, exported_at: t4, page_count: 40, changed: false }];
  S().epubMarks = [{ book_id: E11.B1, exported_at: t4, changed: false }, { book_id: E11.B2, exported_at: t2, changed: true }];
  await page.goto(`${E11.base}/app/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await page.locator('.stat .bar').waitFor({ timeout: 10000 });
  await page.waitForFunction((id) => document.querySelector(`[data-book-menu="${id}"]`).closest('.book-card').innerText.includes('EPUB'), E11.B1, { timeout: 5000 });
  const e1 = await T(card(E11.B1)), e2 = await T(card(E11.B2)), e3 = await T(card(E11.B3));
  const tags1 = await card(E11.B1).locator('.book-tags .badge').allInnerTexts();
  ok('E13.3 fresh EPUB: "EPUB", success, with a check, after the Print PDF mark', tags1.map((x) => x.trim()).join('|') === 'DOCX exported|Print PDF|EPUB' && (await card(E11.B1).locator('.badge-success svg').count()) === 3, tags1.join('|'));
  ok('E13.3 the meta line shows the newest export (the EPUB)', e1.includes(`Exported ${day(t4)}`), e1);
  const tags2 = await card(E11.B2).locator('.book-tags .badge').allInnerTexts();
  ok('E13.3 out of date: "EPUB changed", warning with an icon and the word', tags2.map((x) => x.trim()).includes('EPUB changed') && (await card(E11.B2).locator('.badge-warning:has-text("EPUB changed") svg').count()) === 1, tags2.join('|'));
  ok('E13.3 the meta line takes the newest of three (the PDF, newer than the EPUB)', e2.includes(`Exported ${day(t4)}`), e2);
  ok('E13.3 no EPUB: no mark', !e3.includes('EPUB'), e3);
  ok('E13.3 one epub_marks read for the page', S().calls.filter((c) => c.includes('/rpc/epub_marks')).length === 1, S().calls.filter((c) => c.includes('rpc/')).join(', '));
  await page.locator('.book-grid').screenshot({ path: `${SHOTS}/books-epub-marks-1440.png`, timeout: 10000 }).catch(() => out.push('shot timeout'));
  // A failed epub_marks read: no mark, no error, the other marks stay.
  for (const m of [{ epubMarksFail: true }, { pre0034: true }]) {
    globalThis.__modes = m;
    await page.goto(`${E11.base}/app/dashboard.html`, { waitUntil: 'domcontentloaded' });
    await page.locator('.stat .bar').waitFor({ timeout: 10000 });
    await page.waitForFunction((id) => document.querySelector(`[data-book-menu="${id}"]`).closest('.book-card').innerText.includes('Print PDF'), E11.B1, { timeout: 5000 });
    const g = await T(page.locator('.book-grid'));
    ok(`E13.3 epub_marks ${m.pre0034 ? '404 (before 0034)' : 'failed'}: no EPUB mark, no error, DOCX and Print PDF stay`, !g.includes('EPUB') && (await T(card(E11.B1))).includes('DOCX exported Print PDF')
      && (await page.locator('[role="alert"]').count()) === 0, g.slice(0, 120));
  }

  /* ── PRODUCE gate 2 G5 Part 6, design 96: the exported cover on the card ── */
  const t5 = '2026-12-05T09:00:00Z';
  // Stand-in covers, the sizes an export saves: 360 px high (new), 180 px high (before G5 Part 6).
  const pics = await page.evaluate(() => {
    const draw = (w, h, bg) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = '#FFFFFF'; g.fillRect(w * 0.1, h * 0.1, w * 0.8, h * 0.2); return c.toDataURL('image/jpeg', 0.8); };
    return { p6: draw(240, 360, '#1F3A5F'), p8: draw(288, 360, '#7A2E2E'), p85: draw(278, 360, '#2F5D50'), old6: draw(120, 180, '#5B4A8A') };
  });
  const cov = (id, o) => ({ book_id: id, pdf_current: true, print_at: t5, print_changed: false, image_at: null, image_changed: null, kindle_at: null, kindle_changed: null, thumb: null, ...o });
  async function books96(modes, rows, more) {
    globalThis.__modes = modes;
    await setupE11(page);
    S().coverMarks = rows;
    if (more) more(S());
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${E11.base}/app/dashboard.html`, { waitUntil: 'domcontentloaded' });
    await page.locator('.stat .bar').waitFor({ timeout: 10000 });
  }
  /** What one card shows: its cover box or picture (its size on screen, and where), its marks, its words. */
  const look = (id) => page.evaluate((id) => {
    const card = document.querySelector(`[data-book-menu="${id}"]`).closest('.book-card');
    const box = card.firstElementChild, img = card.querySelector('img'), r = (e) => { const q = e.getBoundingClientRect(); return { x: Math.round(q.x * 10) / 10, y: Math.round(q.y * 10) / 10, w: Math.round(q.width * 10) / 10, h: Math.round(q.height * 10) / 10 }; };
    return { kind: img ? 'picture' : box.classList.contains('skel') ? 'gray' : box.classList.contains('cover-ph') ? 'box' : 'none', hidden: box.getAttribute('aria-hidden'),
      src: img && img.getAttribute('src'), alt: img && img.getAttribute('alt'), nat: img && `${img.naturalWidth}x${img.naturalHeight}`, img: img && r(img), box: r(box), card: r(card),
      h2: r(card.querySelector('h2')), boxText: box.textContent.replace(/\s+/g, ' ').trim(),
      marks: [...card.querySelectorAll('.book-tags .badge')].map((b) => b.textContent.trim()), when: card.querySelector('.book-meta').lastElementChild.textContent,
      warn: [...card.querySelectorAll('.badge-warning')].filter((b) => b.querySelector('svg')).map((b) => b.textContent.trim()),
      good: [...card.querySelectorAll('.badge-success')].filter((b) => b.querySelector('svg')).map((b) => b.textContent.trim()) };
  }, id);
  const shown = (id, kind) => page.waitForFunction(([id, kind]) => { const c = document.querySelector(`[data-book-menu="${id}"]`).closest('.book-card'); const i = c.querySelector('img');
    return kind === 'picture' ? !!(i && i.complete && i.naturalWidth) : !c.firstElementChild.classList.contains('skel'); }, [id, kind], { timeout: 4000 }).catch(() => {});

  // Rules 1, 3, 7, 10: current, changed (also by an out of date Print PDF, Q2), no export.
  await books96({}, [cov(E11.B1, { thumb: pics.p6 }), cov(E11.B2, { thumb: pics.old6, print_at: t2, print_changed: true, pdf_current: false })], (st) => {
    st.badges = [{ book_id: E11.B1, exported_at: t1, changed: false }];
    st.pdfMarks = [{ book_id: E11.B1, exported_at: t3, page_count: 48, changed: false }, { book_id: E11.B2, exported_at: t1, page_count: 40, changed: true }];
    st.epubMarks = [{ book_id: E11.B1, exported_at: t4, changed: false }];
  });
  await shown(E11.B1, 'picture'); await shown(E11.B2, 'picture');
  let a = await look(E11.B1), b = await look(E11.B2), c = await look(E11.B3);
  ok('96 current: the card shows the exported picture itself', a.kind === 'picture' && a.src === pics.p6, `${a.kind}, ${a.nat}`);
  ok('96 current: the green mark "Cover" with a check, after EPUB', a.marks.join('|') === 'DOCX exported|Print PDF|EPUB|Cover' && a.good.includes('Cover'), a.marks.join('|'));
  ok('96 rule 7: "Exported <date>" counts the cover export (the newest of four)', a.when === `Exported ${day(t5)}`, a.when);
  ok('96 changed: the last exported cover stays', b.kind === 'picture' && b.src === pics.old6, b.kind);
  ok('96 changed: the amber mark "Cover changed", an icon and words', b.warn.includes('Cover changed') && !b.marks.includes('Cover'), b.marks.join('|'));
  ok('96 rule 10 (Q2): a text edit puts the Print PDF out of date: "Print PDF changed" and "Cover changed" together', b.marks.join('|') === 'Print PDF changed|Cover changed', b.marks.join('|'));
  ok('96 no export: the plain title box, no cover mark', c.kind === 'box' && c.boxText.startsWith('Sleep Better After 50') && !c.marks.some((m) => m.includes('Cover')), `${c.kind}, ${c.marks.join('|')}`);
  ok('96 rule 8: the cover is hidden for screen readers, its alt is empty', a.hidden === 'true' && a.alt === '' && c.hidden === 'true', `${a.hidden}, ${JSON.stringify(a.alt)}`);
  await page.locator('.book-grid').screenshot({ path: `${SHOTS}/books-cover-1440.png`, timeout: 10000 }).catch(() => out.push('shot timeout'));

  // The new sizes.
  const px = await page.evaluate(([i1, i3]) => {
    const at = (id) => document.querySelector(`[data-book-menu="${id}"]`).closest('.book-card');
    const f = (e) => (e ? getComputedStyle(e).fontSize : null), s = getComputedStyle(at(i1));
    return { pad: s.paddingTop, gap: s.columnGap, title: f(at(i1).querySelector('h2')), pen: f(at(i3).querySelector('.cover-ph-pen')), grid: getComputedStyle(at(i1).parentElement).columnGap };
  }, [E11.B1, E11.B3]);
  ok('96 sizes: a 6 x 9 cover is 120 x 180, sharp (360 px high) or from before (180 px high)', a.img && b.img && a.img.w === 120 && a.img.h === 180 && b.img.w === 120 && b.img.h === 180, JSON.stringify([a.img, b.img]));
  ok('96 sizes: the title box is 120 x 180', c.box.w === 120 && c.box.h === 180, JSON.stringify(c.box));
  ok('96 sizes: a card is at least 222 high', a.card.h >= 222 && b.card.h >= 222 && c.card.h >= 222, [a.card.h, b.card.h, c.card.h].join(', '));
  ok('96 sizes: card padding 20, gap 20, title 18; pen name in the box 9; 20 between the cards', JSON.stringify(px) === JSON.stringify({ pad: '20px', gap: '20px', title: '18px', pen: '9px', grid: '20px' }), JSON.stringify(px));

  // Rule 6: other shapes.
  await books96({}, [cov(E11.B1, { thumb: pics.p8 }), cov(E11.B2, { thumb: pics.p85 })]);
  await shown(E11.B1, 'picture'); await shown(E11.B2, 'picture');
  a = await look(E11.B1); b = await look(E11.B2);
  ok('96 rule 6: an 8 x 10 book keeps its shape (120 x 150), at the top', a.img && a.img.w === 120 && a.img.h === 150 && a.img.y === a.card.y + 21 && a.box.w === 120 && a.box.h === 180, JSON.stringify([a.img, a.box, a.card]));
  ok('96 rule 6: 8.5 x 11 is 120 x 155', b.img && b.img.w === 120 && Math.round(b.img.h) === 155, JSON.stringify(b.img));

  // Rule 5: an export without a picture keeps its mark and its date, as 09 does (owner, Dec 14); a Print PDF without
  // a cover export; a failed read. No error.
  await books96({}, [cov(E11.B1, { thumb: null }), cov(E11.B2, { print_at: null, print_changed: null }), cov(E11.B3, { thumb: null, print_at: t4, print_changed: true })], (st) => { st.badges = [{ book_id: E11.B1, exported_at: t1, changed: false }]; });
  await shown(E11.B1, 'box');
  a = await look(E11.B1); b = await look(E11.B2); c = await look(E11.B3);
  ok('96 no picture, current: the plain title box and the green mark "Cover"', a.kind === 'box' && a.boxText.startsWith('Chair Yoga') && a.marks.join('|') === 'DOCX exported|Cover' && a.good.includes('Cover'), `${a.kind}, ${a.marks.join('|')}`);
  ok('96 no picture, changed: the plain title box and the amber mark "Cover changed"', c.kind === 'box' && c.marks.join('|') === 'Cover changed' && c.warn.includes('Cover changed'), `${c.kind}, ${c.marks.join('|')}`);
  ok('96 no picture: its date counts in "Exported <date>"', a.when === `Exported ${day(t5)}` && c.when === `Exported ${day(t4)}`, `${a.when}, ${c.when}`);
  ok('96 a Print PDF and no cover export: the plain box, no cover mark, "Edited …"', b.kind === 'box' && !b.marks.some((m) => m.includes('Cover')) && b.when.startsWith('Edited'), `${b.kind}, ${b.when}`);
  ok('96 no picture: no error on the page', (await page.locator('[role="alert"]').count()) === 0);
  for (const m of ['coverMarksFail', 'coverMarksCut']) {
    await books96({ [m]: true }, [cov(E11.B1, { thumb: pics.p6 })], (st) => { st.badges = [{ book_id: E11.B1, exported_at: t1, changed: false }]; st.books[2].title = 'Mindfulness for Beginners'; });
    await page.waitForFunction(() => document.querySelector('.book-grid').innerText.includes('DOCX exported') && !document.querySelector('.book-grid .skel'), null, { timeout: 8000 }).catch(() => {});
    const all = []; for (const id of [E11.B1, E11.B2, E11.B3]) all.push(await look(id));
    ok(`96 the cover read ${m === 'coverMarksFail' ? 'failed' : 'lost its connection'}: plain boxes, no cover mark, no error, the other marks stay`, S().coverReads && S().coverReads.length >= 1 && all.every((x) => x.kind === 'box' && !x.marks.some((y) => y.includes('Cover')))
      && all[0].marks.join('|') === 'DOCX exported' && (await page.locator('[role="alert"]').count()) === 0, all.map((x) => `${x.kind} ${x.marks.join('|')}`).join('; '));
  }

  const boxPx = await page.evaluate(() => [...document.querySelectorAll('.cover-ph-title')].map((t) => `${t.classList.contains('long') ? 'long' : 'short'} ${getComputedStyle(t).fontSize}`));
  ok('96 sizes: the title in the box is 15 px, 13 px with a long word', boxPx.join() === 'short 15px,short 15px,long 13px', boxPx.join(', '));

  // Rule 4: the gray box until the cover read answers, the same size; nothing moves. The other marks do not wait.
  await books96({ coverMarksSlow: 2500 }, [cov(E11.B1, { thumb: pics.p6 }), cov(E11.B2, { thumb: pics.p8 })], (st) => { st.badges = [{ book_id: E11.B1, exported_at: t1, changed: false }]; });
  await page.waitForFunction(() => document.querySelector('.book-grid').innerText.includes('DOCX exported'), null, { timeout: 5000 });
  const before = []; for (const id of [E11.B1, E11.B2, E11.B3]) before.push(await look(id));
  ok('96 loading: a gray box of 120 x 180 on every card, no title in it', before.every((x) => x.kind === 'gray' && x.box.w === 120 && x.box.h === 180 && x.boxText === ''), before.map((x) => `${x.kind} ${x.box.w}x${x.box.h}`).join(', '));
  ok('96 loading: the other marks and the stats do not wait for the covers', before[0].marks.join('|') === 'DOCX exported' && (await page.locator('.stat .bar').count()) === 1, before[0].marks.join('|'));
  await shown(E11.B1, 'picture'); await shown(E11.B3, 'box');
  const after = []; for (const id of [E11.B1, E11.B2, E11.B3]) after.push(await look(id));
  ok('96 loading ends: the cover, or the title box', after.map((x) => x.kind).join() === 'picture,picture,box' && before.map((x) => x.kind).join() === 'gray,gray,gray', after.map((x) => x.kind).join());
  const spot = (l) => JSON.stringify(l.map((x) => [x.card, x.box, x.h2]));
  ok('96 no layout jump: the cards, the cover boxes and the titles stay where they were', before[0].kind === 'gray' && spot(before) === spot(after), `${spot(before)} → ${spot(after)}`);

  // The date stays on one line; a long word count wraps (owner, Dec 14). 1287 is the owner's window, 1110 the narrowest with two cards in a row.
  await books96({}, [cov(E11.B3, { thumb: pics.p6 })], (st) => { st.books[2].book_briefs.length_range = '20-30k'; });
  await shown(E11.B3, 'picture');
  for (const w of [1287, 1110]) {
    await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(150);
    const m = await page.evaluate((id) => { const q = document.querySelector(`[data-book-menu="${id}"]`).closest('.book-card').querySelector('.book-meta');
      const lines = (e) => { const g = document.createRange(); g.selectNodeContents(e); return new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size; };
      return { words: q.firstElementChild.textContent, wl: lines(q.firstElementChild), date: q.lastElementChild.textContent, dl: lines(q.lastElementChild), over: q.scrollWidth - q.clientWidth }; }, E11.B3);
    ok(`96 at ${w}: the date is on one line, the long word count wraps, nothing sticks out`, m.dl === 1 && m.over <= 0 && m.date === `Exported ${day(t5)}` && m.wl >= 2, JSON.stringify(m));
  }

  // One extra read, whatever the number of books. No file is read.
  await books96({}, [], (st) => {
    st.books = Array.from({ length: 30 }, (_, i) => ({ ...st.books[0], id: `b9b9b9b9-0000-4000-8000-0000000000${String(i).padStart(2, '0')}`, title: `Book ${i}` }));
    st.coverMarks = st.books.map((x) => cov(x.id, { thumb: pics.p6 }));
  });
  await page.waitForFunction(() => document.querySelectorAll('.book-card img').length === 30, null, { timeout: 4000 }).catch(() => {});
  const reads96 = S().calls.filter((x) => x.includes('/rpc/cover_marks') && x.startsWith('POST')).length;
  ok('96 one cover read for 30 books, for all books at once, and no file read', reads96 === 1 && JSON.stringify(S().coverReads) === '[{}]' && !S().calls.some((x) => x.includes('/storage/')) && (await page.locator('.book-card img').count()) === 30,
    `${reads96} reads, ${JSON.stringify(S().coverReads)}, ${await page.locator('.book-card img').count()} pictures`);

  return out.join('\n');
};

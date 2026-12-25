// v4 Create image, Part 8b: the figures in the Kindle preview of 08. The preview shows the pictures and the table of the
// built EPUB at S, M and L, from addresses of this page only, in a frame with no scripts. A figure that is too tall for a
// printed page stops nothing. The addresses are freed when a frame goes away. An older build never replaces a newer one
// (B after A, and back to A while B is drawn). A font, the icon set or a picture that fails: the reason and Try again.
const test = async page => {
  const { log, ok } = FM.log();
  const st = globalThis.__store, s21 = st.chapters[2].sections[0];
  await page.addInitScript(() => {
    // The addresses of the pictures that are not freed yet, and the hosts asked.
    window.__pics = new Set();
    const make = URL.createObjectURL.bind(URL), free = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (b) => { const u = make(b); if (b instanceof Blob && b.type === 'image/png') window.__pics.add(u); return u; };
    URL.revokeObjectURL = (u) => { window.__pics.delete(u); free(u); };
  });
  const dbg = () => page.evaluate(() => { const x = window.kdpBookSteps[8]._debug(); return { state: x.kb.state, key: x.kb.key, made: x.kb.ms && x.kb.ms.made, style: x.settings.style, screens: x.kp ? x.kp.state().screens : 0, screen: x.kp ? x.kp.state().screen : 0 }; });
  const ready = () => page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return x.kb.state === 'ready' && x.kp && x.kp.state().ready && !document.querySelector('.kp-frame.is-next'); }, null, { timeout: 20000 });
  const style = (s) => page.click(`.fmt-style:has(input[value="${s}"])`);
  /** The figures in the shown frame. */
  const figs = () => page.evaluate(() => {
    const f = document.querySelector('.kp-frame:not(.is-next)'), d = f.contentDocument, W = f.contentWindow.innerWidth, H = f.contentWindow.innerHeight, left = d.scrollingElement.scrollLeft;
    const at = (e) => Math.floor((e.getBoundingClientRect().left + left + 1) / W);
    return [...d.querySelectorAll('figure')].map((g) => {
      const img = g.querySelector('img'), r = img && img.getBoundingClientRect(), cap = g.querySelector('figcaption'), t = g.querySelector('table');
      return { cap: cap.textContent, italic: d.defaultView.getComputedStyle(cap).fontStyle === 'italic' && d.defaultView.getComputedStyle(cap).textAlign === 'center',
        img: img && { ok: img.complete && img.naturalWidth === 1440, blob: img.src.startsWith('blob:http://127.0.0.1:5500/'), alt: img.alt, fits: r.width <= W && r.height <= H, shape: Math.abs(r.width / r.height - img.naturalWidth / img.naturalHeight) / (r.width / r.height), w: Math.round(r.width) },
        table: t && { wide: Math.round(Math.max(...[...t.getClientRects()].map((b) => b.width))) - W, out: [...t.querySelectorAll('th,td')].filter((c) => c.scrollWidth > c.clientWidth + 1).length, heads: t.querySelectorAll('th[scope="col"]').length, rows: t.querySelectorAll('th[scope="row"]').length }, together: at(g) === at(cap) || !img || at(img) === at(cap) };
    });
  });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await FM.open(page);
  await page.addScriptTag({ url: '/tests/fixtures/figure-sheet.js' });
  const all = await page.evaluate(() => figureSheet.NORMAL.map((f) => kdpFigures.encode(f, 'm')));

  /* 1. All 11 types, and one that is too tall for a page, at S, M and L. */
  FIG.put(s21, ...all, await FIG.token(page, FIG.tall()));
  const hosts = new Set();
  page.on('request', (r) => { const h = /^https?:\/\/([^/]+)/.exec(r.url()); if (h) hosts.add(h[1]); });   // there is no URL here
  await FM.open(page);
  await page.click('[data-fmt-mode="kindle"]');
  await ready();
  const count = {};
  for (const size of ['s', 'm', 'l']) {
    await page.click(`[data-kp-sizes] [data-kp-size="${size}"]`);
    await page.waitForTimeout(250);
    const f = await figs(), im = f.filter((x) => x.img), bad = im.filter((x) => !x.img.ok || !x.img.blob || !x.img.alt || !x.img.fits || x.img.shape > 0.02 || !x.together);
    count[size] = (await dbg()).screens;
    ok(f.length === 12 && im.length === 10 && !bad.length, `${size}: 10 pictures with their size, inside the screen, with their shape, alt text and caption (${JSON.stringify(bad).slice(0, 300)})`);
    // The second table has 4 columns of 80 letters with no space in them: the widest a table can ask to be.
    ok(f.every((x) => !x.table || (x.table.wide <= 0 && !x.table.out)), `${size}: no table is wider than the screen, and no word leaves its cell (${JSON.stringify(f.map((x) => x.table).filter(Boolean))})`);
    ok(f.filter((x) => x.table).length === 2 && f.every((x) => x.italic) && f[0].cap.startsWith('Figure 2.1') && f[11].cap.startsWith('Figure 2.12'), `${size}: 2 tables, the numbers of the print, captions centered and italic`);
  }
  ok(count.s < count.l, `the screens change with the text size: ${JSON.stringify(count)}`);
  ok(await page.$$eval('iframe', (x) => x.every((f) => f.getAttribute('sandbox') === 'allow-same-origin')), 'the frame stays without scripts');
  ok(!(await page.$eval('[data-fmt-mode="print"]', (b) => b.disabled)) && !/taller|too tall/i.test(await FM.txt(page, '[data-kp-wrap]')), 'a figure that is too tall for a page says nothing in the Kindle side');
  ok([...hosts].every((h) => /127\.0\.0\.1|jsdelivr|unpkg|supabase|fonts\.(googleapis|gstatic)/.test(h)), `the hosts asked: ${[...hosts].join(' ')}`);
  // The last screen is reached by the pager: the count is right with the pictures in place.
  await page.evaluate(() => window.kdpBookSteps[8]._debug().kp.goTo(1e6));
  const last = await page.evaluate(() => { const f = document.querySelector('.kp-frame'), s = f.contentDocument.scrollingElement; return { at: Math.round(s.scrollLeft / f.contentWindow.innerWidth), max: Math.round((s.scrollWidth - s.clientWidth) / f.contentWindow.innerWidth) }; });
  ok(last.at === count.l - 1 && last.max === last.at, `the last screen is the last of the text: ${JSON.stringify(last)} of ${count.l}`);

  /* 2. The addresses, and what is drawn again. */
  const live = () => page.evaluate(() => window.__pics.size);
  ok(await live() === 10, `10 addresses for 10 pictures (${await live()})`);
  await style('modern'); await ready();
  const d1 = await dbg();
  ok(await live() === 10 && d1.made === 10, `another style: 10 new pictures, and the addresses of the old frame are free (${await live()}, ${d1.made} made)`);
  await style('classic'); await ready();
  ok((await dbg()).made === 0 && await live() === 10, 'back to the first style: nothing is drawn again');
  await page.click('[data-fmt-mode="print"]');
  await page.waitForTimeout(200);

  /* 3. The race: a style whose font comes late. */
  let hold = null;
  const slow = async (r) => { if (hold) await hold; return r.fallback(); };
  let free;
  const lock = () => { hold = new Promise((r) => { free = () => { hold = null; r(); }; }); };
  await page.context().route(/\.ttf(\?|$)/, slow);
  await page.click('[data-fmt-mode="kindle"]'); await ready();
  const seen = () => page.evaluate(() => document.querySelector('.kp-frame:not(.is-next)').contentDocument.documentElement.innerHTML.replace(/blob:[^"]+/g, 'picture').replace(/ tabindex="[^"]*"/g, ''));   // only the links of the shown screen are in the Tab order
  const classic = await dbg(), before = await seen();
  // B, and back to A while B waits for its font: A stays, and B never comes.
  lock();
  await style('warm');
  await page.waitForFunction(() => window.kdpBookSteps[8]._debug().kb.state === 'building', null, { timeout: 5000 });
  await style('classic');
  await page.waitForTimeout(900);
  const held = await dbg();
  free();
  await page.waitForTimeout(700);
  await ready();
  const after = await dbg();
  ok(after.key === classic.key && after.style === 'classic' && await seen() === before, `back to the first style while the second is drawn: the first is shown (${held.state} while the font waits, then ${after.state}; key ${after.key === classic.key}, ${after.style}, ${before.length} and ${(await seen()).length} characters)`);
  // B then C: C is shown, though B's font comes after.
  lock();
  await style('clean');
  await page.waitForFunction(() => window.kdpBookSteps[8]._debug().kb.state === 'building', null, { timeout: 5000 });
  await style('modern');
  await page.waitForTimeout(400);
  free();
  await page.waitForTimeout(600);
  await ready();
  const end = await dbg(), fontOf = await page.evaluate(() => [...document.querySelectorAll('.kp-frame')].length);
  ok(end.style === 'modern' && end.state === 'ready' && end.key !== classic.key && fontOf === 1 && await live() === 10, `two changes in a row: the last is shown, in one frame, with 10 addresses (${fontOf} frame, ${await live()})`);
  if (st.calls.some((c) => c.startsWith('ERR'))) log.push('FAIL mock error: ' + st.calls.filter((c) => c.startsWith('ERR')).join(' | '));
  return log.join('\n');
};

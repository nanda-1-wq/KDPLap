// E20 Part 3: "Suggest a cover" in the Layouts panel (designs 92 and 92b, plan §5). The button and its line under the
// LAYOUTS help; the request is { stage: 'cover_suggest', bookId } only; Making 3 ideas… with 3 gray cards; 3 IDEAS:
// each card's small front (drawn by our code), "Idea N", "Layout · Palette · Font", the picture idea with Search
// Pixabay on a photo layout (the wide picker with those words: one search, no pick); Try again is a new call; the
// cover is unchanged until Use this; Use this at once (no own picture, no spine) or after the confirm (the 4 word
// variants; Cancel and Escape keep everything; the cover's keys rest); one Undo step, the 6 s toast with Undo, layout
// key = the ready layout's; the states: not locked (book row, and a 409 positioning_not_locked mapped by its code)
// with Open in 03, offline (back on its own), fewer than 3 (1 and 2 left out), none left, wrong form (amber, not
// counted), AI down (red), the limits; leaving 09 clears the cards.
const test = async page => {
  const { log, ok } = CV.log();
  await page.setViewportSize({ width: 1440, height: 900 });
  const st = globalThis.__store;
  const E = (f, a) => page.evaluate(f, a);
  const ctx = page.context();
  await ctx.setOffline(false);   // a run that stopped while offline leaves the session offline
  const dbg = () => E(() => { const x = window.kdpBookSteps[9]._debug(); return { st: x.sug.st, n: x.sug.kept.length, note: x.sug.note, ask: x.sug.ask, layout: x.cover.layout }; });
  const toast = () => page.$eval('[data-toast-host]', (h) => h.innerText.replace(/\s+/g, ' ').trim());
  const sig = () => E(() => JSON.stringify(window.kdpBookSteps[9]._debug().cover.layers));
  const done = (want) => page.waitForFunction((w) => { const x = window.kdpBookSteps[9]._debug(); return x && x.sug.st === w; }, want, { timeout: 15000 });
  const sugTxt = () => CV.txt(page, '[data-sug]');
  const go = async () => { await page.click('[data-sug-go]'); };
  // The panel draws again once the 12 layouts' fonts are in: wait for that, so no check reads a node about to go.
  const openLayouts = async () => { await page.click('[data-tool="layouts"]'); await page.waitForSelector('[data-sug]'); await page.waitForFunction(() => window.kdpBookSteps[9]._debug().lay.fonts === true, null, { timeout: 20000 }); await page.waitForTimeout(50); };
  const btn = () => page.$eval('[data-sug-btn]', (b) => { const r = b.getBoundingClientRect(); const s = getComputedStyle(b); return { t: b.textContent.trim(), off: b.getAttribute('aria-disabled') === 'true', busy: b.getAttribute('aria-busy') === 'true', h: Math.round(r.height), w: Math.round(r.width), bg: s.backgroundColor, fg: s.color }; });
  const press = (sel) => page.$eval(sel, (b) => b.click());   // an aria-disabled button (Playwright will not click one)
  const words = (t) => String(t).replace(/\s+/g, ' ').toLowerCase();
  const fresh = () => { globalThis.__modes = {}; st.gen = []; st.sug = null; st.book.unlocked = false; };

  /* ── Idle: the button and its line, under the LAYOUTS help, above MY LAYOUTS (design 92 A). ── */
  fresh();
  await CV.open(page, { design: 'band' });
  await openLayouts();
  const order = await E(() => [...document.querySelectorAll('[data-panel] > *')].map((n) => n.matches('[data-sug]') ? 'SUG' : n.matches('.cv-cap') ? n.textContent : n.matches('.cv-help') ? 'help' : n.tagName).slice(0, 4).join(' | '));
  ok(order === 'LAYOUTS | help | SUG | MY LAYOUTS', `the place: ${order}`);
  let b = await btn();
  ok(b.t === 'Suggest a cover' && !b.off && b.h === 44, `"Suggest a cover", on, ${b.h} px high`);
  const pw = await page.$eval('[data-sug]', (n) => Math.round(n.getBoundingClientRect().width));
  ok(b.w === pw && b.bg === 'rgb(28, 28, 26)' && b.fg === 'rgb(255, 255, 255)', `full width (${b.w} of ${pw}), ink filled (${b.bg} / ${b.fg})`);
  ok(await page.$eval('[data-sug-btn] svg', (s) => s.getAttribute('aria-hidden') === 'true'), 'its icon is hidden from screen readers');
  ok((await sugTxt()) === 'Suggest a cover 3 ideas from your title and Positioning. Counted in your usage.', `the line: ${JSON.stringify(await sugTxt())}`);
  ok(st.gen.length === 0, 'opening the panel makes no call');

  /* ── Loading (92b 1), then 3 ideas (92 B). ── */
  const before = await sig();
  globalThis.__modes.genSlow = 1500;
  await go();
  await page.waitForSelector('[data-sug-skel]', { timeout: 5000 });
  b = await btn();
  ok(b.t === 'Making 3 ideas…' && b.off && b.busy && await CV.has(page, '[data-sug-btn] .cv-sug-spin'), 'Making 3 ideas…: off, busy, a spinner');
  ok((await page.$$('[data-sug-skel]')).length === 3 && await page.$eval('.cv-sug-skels', (n) => n.getAttribute('aria-hidden') === 'true'), '3 gray placeholder cards (hidden from screen readers)');
  await press('[data-sug-btn]');
  await done('ok');
  globalThis.__modes.genSlow = 0;
  await page.waitForTimeout(300);
  ok(st.gen.length === 1, `a click while it works makes no second call (${st.gen.length} calls)`);
  ok(JSON.stringify(st.gen[0]) === JSON.stringify({ stage: 'cover_suggest', bookId: FIX.BOOK }), `the request is ids only: ${JSON.stringify(st.gen[0])}`);
  ok((await CV.txt(page, '[data-sug-head]')) === '3 IDEAS', '3 IDEAS');
  const cards = await page.$$eval('[data-sug-card]', (a) => a.map((c) => ({ t: c.querySelector('.cv-sug-t').textContent, m: c.querySelector('.cv-sug-m').textContent, pic: c.querySelector('.cv-sug-pic') ? c.querySelector('.cv-sug-pic').innerText.replace(/\s+/g, ' ').trim() : null, use: c.querySelector('[data-sug-use]').textContent.trim() })));
  ok(cards.map((c) => c.t).join('|') === 'Idea 1|Idea 2|Idea 3', 'Idea 1, 2, 3');
  ok(cards.map((c) => c.m).join('|') === 'Stack · Navy and coral · Bebas Neue|Band · Forest · Lora|Picture full · Charcoal · Montserrat', `Layout · Palette · Font: ${cards.map((c) => c.m).join(' / ')}`);
  ok(cards[0].pic === null && cards[1].pic === null && cards[2].pic === 'Picture idea: calm desk with open notebook Search Pixabay', `the picture idea on the photo layout only: ${cards[2].pic}`);
  ok(cards.every((c) => c.use === 'Use this'), 'Use this on each card');
  const sizes = await page.$$eval('[data-sug-card] [data-sug-use], [data-sug-card] [data-sug-pix]', (a) => a.map((x) => Math.round(x.getBoundingClientRect().height)));
  ok(sizes.join(',') === '44,44,44,44', `Use this and Search Pixabay 44 px (Q3: CLAUDE.md over design 92): ${sizes}`);
  ok((await CV.txt(page, '.cv-sug-foot')) === 'Try again Counted in your usage.', 'Try again + Counted in your usage.');
  ok((await sig()) === before, 'the cover is unchanged until Use this');
  await page.waitForFunction(() => [...document.querySelectorAll('canvas[data-sug-mini]')].every((c) => c.dataset.drawn === '1'), null, { timeout: 15000 });
  const mini = await E(() => [...document.querySelectorAll('canvas[data-sug-mini]')].map((c) => { const r = c.getBoundingClientRect(), g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data; const seen = new Set(); for (let i = 0; i < d.length; i += 16) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return { w: Math.round(r.width), h: Math.round(r.height), colors: seen.size }; }));
  ok(mini.every((m) => m.w === 64 && m.h === 96 && m.colors > 8), `3 small fronts, 64 × 96, drawn: ${JSON.stringify(mini)}`);
  // The small front of Idea 1 is Stack in Navy and coral with Bebas Neue (our build, not a picture from anywhere).
  const f1 = await E(() => { const x = window.kdpBookSteps[9]._debug().sug.kept[0].cover; const t = x.layers.find((l) => l.src === 'title'); return { bg: x.bg, font: t.font, text: t.text, rest: (x.layers.find((l) => l.src === 'titlerest') || {}).text }; });
  ok(f1.font === 'Bebas Neue' && words(f1.text) === 'micro study habits' && f1.rest === 'for Busy Adult Learners', `Idea 1's title: ${JSON.stringify(f1)}`);
  ok(await page.$eval('[data-sug-head]', (h) => document.activeElement === h), 'the result takes the focus to 3 IDEAS (the button was off)');

  /* ── Search Pixabay: the wide picker on Pixabay with the picture words; one search, no pick. ── */
  const calls0 = st.stock.calls.length, writes0 = st.writes.length;
  await page.click('[data-sug-pix="2"]');
  await page.waitForFunction(() => { const S = window.kdpBookSteps[9]._debug().stock; return S && S.open && S.res.pixabay && S.res.pixabay.st === 'ok'; }, null, { timeout: 10000 });
  const S = await E(() => { const S = window.kdpBookSteps[9]._debug().stock; return { src: S.src, q: S.q, box: document.querySelector('[data-sd-q]').value }; });
  ok(S.src === 'pixabay' && S.q === 'calm desk with open notebook' && S.box === 'calm desk with open notebook', `the picker: ${JSON.stringify(S)}`);
  const sc = st.stock.calls.slice(calls0);
  ok(sc.length === 1 && /calm desk with open notebook/.test(JSON.stringify(sc[0])), `one search with the words: ${JSON.stringify(sc)}`);
  ok(st.writes.length === writes0 && (await sig()) === before, 'no pick, no write, the cover unchanged');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.kdpBookSteps[9]._debug().stock.open, null, { timeout: 5000 });
  ok(await E(() => document.activeElement && document.activeElement.matches('[data-sug-pix="2"]')), 'Escape closes it; the focus is back on Search Pixabay');
  ok((await dbg()).n === 3, 'the cards stay');

  /* ── Use this, nothing to lose: at once; one Undo step; the 6 s toast; layout key "stack". ── */
  await page.click('[data-sug-use="0"]');
  await page.waitForFunction(() => window.kdpBookSteps[9]._debug().cover.layout === 'stack', null, { timeout: 10000 });
  let s = await CV.state(page);
  const T = s.layers.find((l) => l.src === 'title'), R = s.layers.find((l) => l.src === 'titlerest');
  ok(T.font === 'Bebas Neue' && words(T.text + ' ' + R.text) === words(FIX.title) && s.layers.find((l) => l.src === 'pen').text === FIX.pen, 'Idea 1 on the cover: Bebas Neue, the book\'s own words');
  ok(s.layers.find((l) => l.src === 'blurb').text === FIX.blurbWarm, 'the back keeps the book\'s blurb');
  ok((await toast()) === 'Idea applied. Undo ×', `the toast: ${await toast()}`);
  ok((await dbg()).n === 3 && !(await dbg()).ask, 'no question; the cards stay');
  // E20 Part 3b F3: with the editor's own options (opt.book: the book's words), so C1b really runs; a planted wrong
  // pen name proves it can fail.
  const c1b = (plant) => E((plant) => {
    const x = window.kdpBookSteps[9]._debug(), cover = JSON.parse(JSON.stringify(x.cover));
    if (plant) cover.layers.find((l) => l.src === 'pen').text = plant;
    return window.kdpCover.checks.run(cover, x.checkOpt()).filter((i) => i.code === 'C1b').map((i) => i.id === cover.layers.find((l) => l.src === 'pen').id ? 'pen' : 'other');
  }, plant);
  ok((await c1b(null)).length === 0, 'C1b clear: the words are the book\'s (checked against the book)');
  ok(JSON.stringify(await c1b('Nora Hale')) === '["pen"]', `a planted wrong pen name: one C1b on the pen name (${JSON.stringify(await c1b('Nora Hale'))})`);
  await CV.settled(page, 'saved');
  ok(CV.lastSave().body.layout === 'stack', 'the save carries layout "stack" (a ready layout key)');
  await page.click('[data-toast-undo]');
  ok((await sig()) === before && (await dbg()).layout === 'band' && (await toast()) === '', 'Undo in the toast: Band is back, layout "band", the toast gone');
  await page.keyboard.press('Meta+Shift+z');
  ok((await dbg()).layout === 'stack' && (await CV.state(page)).layers.some((l) => l.font === 'Bebas Neue'), 'Redo brings Idea 1 back (one step), layout "stack"');
  await page.keyboard.press('Meta+z');
  ok((await sig()) === before && (await dbg()).layout === 'band', 'and one Undo takes it away again, layout "band"');
  // E20 Part 3b F1: the toolbar Undo and Redo after Use this take the layout key too, and the save follows.
  await page.click('[data-sug-use="0"]');
  await page.waitForFunction(() => window.kdpBookSteps[9]._debug().cover.layout === 'stack', null, { timeout: 10000 });
  await page.click('[data-k="undo"]');
  ok((await sig()) === before && (await dbg()).layout === 'band' && (await toast()) === '', 'toolbar Undo after Use this: Band, layout "band", the toast gone');
  await CV.settled(page, 'saved');
  ok(CV.lastSave().body.layout === 'band', 'the save carries layout "band"');
  await page.click('[data-k="redo"]');
  ok((await dbg()).layout === 'stack' && (await CV.state(page)).layers.some((l) => l.font === 'Bebas Neue'), 'toolbar Redo: Idea 1, layout "stack"');
  await CV.settled(page, 'saved');
  ok(CV.lastSave().body.layout === 'stack', 'the save carries layout "stack"');
  await page.click('[data-k="undo"]');
  ok((await sig()) === before && (await dbg()).layout === 'band', 'toolbar Undo again: Band');
  // The toast goes after 6 s.
  await page.click('[data-sug-use="1"]');
  await page.waitForFunction(() => window.kdpBookSteps[9]._debug().cover.layout === 'band' && window.kdpBookSteps[9]._debug().cover.layers.find((l) => l.src === 'title').font === 'Lora', null, { timeout: 10000 });
  ok((await toast()).startsWith('Idea applied.'), 'Idea 2 applied (layout "band", Lora)');
  await page.waitForTimeout(6300);
  ok((await toast()) === '', 'the toast is gone after 6 s');
  await page.keyboard.press('Meta+z');
  ok((await sig()) === before, 'Undo: the old Band again');

  /* ── Use this with own pictures and spine text: the confirm (92b 8) and its variants. ── */
  const addOwn = (n, spine) => E(([n, spine]) => {
    const x = window.kdpBookSteps[9]._debug(), C = window.kdpCover;
    let id = C.model.nextId(x.cover.layers);
    const add = [];
    for (let i = 0; i < n; i++) add.push(Object.assign(C.model.imageLayer(id++, { x: 500 + i * 40, y: 420, w: 60, h: 60 }), { asset: 'a' + i }));
    if (spine) add.push(C.model.textLayer(id++, { src: 'spine', text: 'MICRO STUDY HABITS', x: 380, y: 100, w: 300, size: 8 }));
    x.cover.layers = x.cover.layers.concat(add);
    window.kdpBookSteps[9]._debug().view_.sync();
  }, [n, spine]);
  const askOf = () => page.$eval('[data-sug-ask]', (d) => ({ role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'), h: d.querySelector('#cv-sug-ask-h').textContent, p: d.querySelector('#cv-sug-ask-p').textContent, btns: [...d.querySelectorAll('button')].map((x) => x.textContent.trim()), heights: [...d.querySelectorAll('button')].map((x) => Math.round(x.getBoundingClientRect().height)) }));
  await addOwn(2, true);
  const withOwn = await sig();
  await page.click('[data-sug-use="0"]');
  await page.waitForSelector('[data-sug-ask]', { timeout: 5000 });
  let a = await askOf();
  ok(a.role === 'alertdialog' && a.modal === 'true' && a.h === 'Use this idea?', 'a modal question: Use this idea?');
  ok(a.p === 'Your 2 own pictures and the spine text leave the cover. Undo brings them back.', `the words: ${a.p}`);
  ok(a.btns.join('|') === 'Cancel|Use this idea' && a.heights.every((h) => h >= 44), `Cancel / Use this idea, 44 px: ${a.heights}`);
  ok(await E(() => document.activeElement && document.activeElement.matches('[data-sug-ask-no]')), 'the focus starts on Cancel');
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
  ok(await E(() => !!document.activeElement.closest('[data-sug-ask]')), 'Tab stays in the question');
  await E(() => { const x = window.kdpBookSteps[9]._debug(); x.sel = x.cover.layers[1].id; });
  await page.keyboard.press('Delete'); await page.keyboard.press('Meta+z');
  ok((await sig()) === withOwn, 'the cover\'s keys rest (Delete, Undo)');
  await page.keyboard.press('Escape');
  ok(!(await CV.has(page, '[data-sug-ask]')) && (await sig()) === withOwn, 'Escape: no question, the cover kept');
  ok(await E(() => document.activeElement && document.activeElement.matches('[data-sug-use="0"]')), 'the focus is back on Use this');
  await page.click('[data-sug-use="0"]'); await page.waitForSelector('[data-sug-ask]');
  await page.click('[data-sug-ask-no]');
  ok(!(await CV.has(page, '[data-sug-ask]')) && (await sig()) === withOwn && (await dbg()).layout === 'band', 'Cancel keeps everything');
  await page.click('[data-sug-use="0"]'); await page.waitForSelector('[data-sug-ask]');
  await page.click('[data-sug-ask-go]');
  await page.waitForFunction(() => window.kdpBookSteps[9]._debug().cover.layout === 'stack', null, { timeout: 10000 });
  s = await CV.state(page);
  ok(!s.layers.some((l) => l.asset || l.src === 'spine') && (await toast()).startsWith('Idea applied.'), 'Use this idea: the pictures and the spine text leave; the toast');
  await page.click('[data-toast-undo]');
  ok((await sig()) === withOwn, 'Undo brings them back');
  // The other words: one picture; pictures only; the spine only.
  const variant = async (n, spine) => {
    await E(() => { const x = window.kdpBookSteps[9]._debug(); x.cover.layers = x.cover.layers.filter((l) => !l.asset && l.src !== 'spine'); });
    await addOwn(n, spine);
    await page.click('[data-sug-use="0"]'); await page.waitForSelector('[data-sug-ask]');
    const p = (await askOf()).p;
    await page.keyboard.press('Escape');
    return p;
  };
  ok((await variant(1, false)) === 'Your own picture leaves the cover. Undo brings it back.', 'one picture: "Your own picture leaves the cover."');
  ok((await variant(3, false)) === 'Your 3 own pictures leave the cover. Undo brings them back.', 'pictures only');
  ok((await variant(1, true)) === 'Your own picture and the spine text leave the cover. Undo brings them back.', 'one picture and the spine');
  ok((await variant(0, true)) === 'The spine text leaves the cover. Undo brings it back.', 'the spine only: "The spine text leaves the cover."');

  /* ── Try again: a new call; the cards are replaced. ── */
  st.sug = [FIX.ideas[1], FIX.ideas[2]];
  const n0 = st.gen.length;
  await page.click('[data-sug-go]');
  await done('ok');
  ok(st.gen.length === n0 + 1 && (await CV.txt(page, '[data-sug-head]')) === '2 IDEAS', 'Try again: a new call; 2 IDEAS (the server kept 2)');
  ok(!(await CV.has(page, '.cv-sug-note')), 'the server kept 2: no "left out" line (none was dropped here)');

  /* ── Fewer than 3 (92b 4): our code drops a recipe it cannot build (counted as hard to read). ── */
  const bad = (i) => Object.assign({}, FIX.ideas[i], { font: 'Comic Sans' });
  st.sug = [FIX.ideas[0], bad(1), FIX.ideas[2]];
  await go(); await done('ok');
  ok((await CV.txt(page, '[data-sug-head]')) === '2 IDEAS' && (await CV.txt(page, '.cv-sug-note')) === '1 idea was left out because its title was hard to read.', '1 left out: 2 IDEAS + the line');
  ok((await page.$$eval('[data-sug-card] .cv-sug-t', (a) => a.map((x) => x.textContent))).join('|') === 'Idea 1|Idea 2', 'the kept ones are Idea 1 and Idea 2');
  st.sug = [bad(0), bad(1), FIX.ideas[2]];
  await go(); await done('ok');
  ok((await CV.txt(page, '[data-sug-head]')) === '1 IDEA' && (await CV.txt(page, '.cv-sug-note')) === '2 ideas were left out because their titles were hard to read.', '2 left out: 1 IDEA + the plural line');

  /* ── None left (92b 5). ── */
  st.sug = [bad(0), bad(1), bad(2)];
  await go(); await done('none');
  ok((await sugTxt()) === 'Suggest a cover No idea was easy to read. Try again Counted in your usage.', `none left: ${await sugTxt()}`);
  ok(await page.$eval('[data-sug] .cv-sug-box', (n) => n.classList.contains('is-info') && !!n.querySelector('svg')), 'an info box with its icon (gray)');
  st.sug = null;
  await page.click('.cv-sug-box [data-sug-go]'); await done('ok');
  ok((await dbg()).n === 3, 'its Try again: 3 ideas');

  /* ── Wrong form (92b 6, amber, not counted) and AI down (92b 7, red). ── */
  const box = () => page.$eval('[data-sug] .cv-sug-box', (n) => ({ cls: [...n.classList].join(' '), role: n.getAttribute('role'), icon: !!n.querySelector('svg'), t: n.innerText.replace(/\s+/g, ' ').trim(), bg: getComputedStyle(n).backgroundColor }));
  Object.assign(globalThis.__modes, { genFail: 1, genCode: 'ai_bad_shape' });
  await go(); await done('shape');
  let x = await box();
  ok(x.cls.includes('is-warn') && x.role === 'alert' && x.icon && x.bg === 'rgb(253, 243, 220)', `amber with its icon: ${x.cls} ${x.bg}`);
  ok(x.t === 'The ideas came back in the wrong form, so we didn’t show them. Your cover is safe. This attempt was not counted in your usage.', `the words: ${x.t}`);
  ok((await CV.all(page, '[data-sug] .cv-sug-row button')).join('|') === 'Try again|Close', 'Try again, Close');
  ok((await dbg()).n === 0, 'no cards');
  await page.click('[data-sug-close]');
  ok((await dbg()).st === 'idle' && (await sugTxt()).endsWith('3 ideas from your title and Positioning. Counted in your usage.'), 'Close: back to the button and its line');
  ok(await E(() => document.activeElement && document.activeElement.matches('[data-sug-btn]')), 'the focus goes to Suggest a cover');
  Object.assign(globalThis.__modes, { genFail: 1, genCode: 'ai_unavailable' });
  await go(); await done('down');
  x = await box();
  ok(x.cls.includes('is-err') && x.role === 'alert' && x.icon && x.bg === 'rgb(253, 236, 234)' && x.t === 'The AI service did not respond. Your cover is safe.', `red: ${x.t} (${x.bg})`);
  ok((await CV.all(page, '[data-sug] .cv-sug-row button')).join('|') === 'Try again|Close', 'Try again, Close');
  await page.click('.cv-sug-row [data-sug-go]'); await done('ok');
  ok((await dbg()).n === 3, 'its Try again: 3 ideas');
  globalThis.__modes.genNet = 1;
  await go(); await done('down');
  ok((await box()).t === 'The AI service did not respond. Your cover is safe.', 'the function not reached (online): the same red box');
  // The limits: the app's own AI words (kdpUi.aiMessage), amber.
  Object.assign(globalThis.__modes, { genFail: 1, genCode: 'rate_limited' });
  await go(); await done('limit');
  x = await box();
  ok(x.cls.includes('is-warn') && x.t === 'Too many requests. Wait a minute, then try again.' && (await CV.all(page, '[data-sug] .cv-sug-row button')).join('|') === 'Try again|Close', `rate limited: ${x.t}`);
  Object.assign(globalThis.__modes, { genFail: 1, genCode: 'monthly_limit' });
  await go(); await done('limit');
  x = await box();
  ok(/^You have used this month’s AI allowance\. It resets on /.test(x.t) && (await CV.all(page, '[data-sug] .cv-sug-row button')).join('|') === 'Close', `monthly limit: ${x.t} (Close only)`);
  await page.click('[data-sug-close]');

  /* ── 409 positioning_not_locked, mapped by its code: the not-locked state (92b 2). ── */
  Object.assign(globalThis.__modes, { genFail: 1, genCode: 'positioning_not_locked' });
  await go(); await done('locked');
  b = await btn();
  ok(b.off && (await sugTxt()) === 'Suggest a cover Lock your Positioning in 03 first. Open in 03', `409 → not locked: ${await sugTxt()}`);

  /* ── Offline (92b 3): the button off; back on its own. ── */
  globalThis.__modes = {};
  await CV.open(page, { design: 'band' });
  await openLayouts();
  await ctx.setOffline(true);
  await page.waitForFunction(() => /You are offline\. Ideas need a connection\./.test(document.querySelector('[data-sug]').innerText), null, { timeout: 5000 });
  b = await btn();
  ok(b.off && (await sugTxt()) === 'Suggest a cover You are offline. Ideas need a connection.', `offline: ${await sugTxt()}`);
  const g0 = st.gen.length;
  await press('[data-sug-btn]');
  ok(st.gen.length === g0, 'offline: a click makes no call');
  await ctx.setOffline(false);
  await page.waitForFunction(() => document.querySelector('[data-sug-btn]').getAttribute('aria-disabled') !== 'true', null, { timeout: 5000 });
  ok((await sugTxt()).endsWith('3 ideas from your title and Positioning. Counted in your usage.'), 'online again: the button is back on its own');

  /* ── Leaving 09 clears the cards. ── */
  await go(); await done('ok');
  await CV.settled(page);
  await page.evaluate(() => document.querySelector('a[data-step="8"]').click());
  await page.waitForFunction(() => /step=8/.test(location.href), null, { timeout: 15000 });
  await page.evaluate(() => document.querySelector('a[data-step="9"]').click());
  await page.waitForFunction(() => /step=9/.test(location.href), null, { timeout: 15000 });
  await CV.ready(page);
  await openLayouts();
  ok((await dbg()).st === 'idle' && !(await CV.has(page, '[data-sug-card]')), 'back in 09: no cards, the button and its line');

  /* ── Real fonts (STOP 2 point 3): every layout × every allowed font (stack and bold: the Condensed 4, F2) × every
     break, with a 12-word title and with one very long word, on the real font files (the editor's measure). The
     table lists the builds that return null (dropped, counted as hard to read); every kept title's ink must stay
     inside its band, circle or ribbon, and no title word may be wider than its box. ── */
  const real = await E(async ([sub, pen]) => {
    const C = window.kdpCover, TL = C.textlayout, S = C.suggest, Mo = C.model;
    const fmt = { trim: '6x9', pages: 54, paper: 'white' };
    const TITLES = [['12 words', 'How Busy Adult Learners Can Build Small Daily Study Habits That Last'], ['long word', 'Supercalifragilisticexpialidocious']];
    const cases = [];
    for (const key of C.layouts.KEYS.filter((k) => k !== 'blank')) {
      const big = S.BREAK_LAYOUTS.includes(key);
      for (const font of big ? S.CONDENSED : S.FONTS) for (const [kind, title] of TITLES) {
        const max = Math.min(S.MAX_BREAK, title.split(' ').length);
        for (const br of big ? Array.from({ length: max }, (_, i) => i + 1) : [null]) cases.push({ kind, book: { title, subtitle: sub, pen }, idea: { layout: key, palette: 'Navy and coral', font, break: br, picture: null } });
      }
    }
    // The faces: each layout's own, and each font at the layout's title weight (snapped to a file).
    const want = new Map();
    for (const c of cases) for (const l of C.layouts.build(c.idea.layout, c.book, fmt, 1, null, c.idea.break ? { split: c.idea.break } : undefined).layers) {
      if (l.type !== 'text') continue;
      want.set(l.font + '|' + C.fonts.snap(l.font, l.weight), [l.font, C.fonts.snap(l.font, l.weight)]);
      if (l.src === 'title') want.set(c.idea.font + '|' + C.fonts.snap(c.idea.font, l.weight), [c.idea.font, C.fonts.snap(c.idea.font, l.weight)]);
    }
    await Promise.all([...want.values()].map(([f, w]) => C.fonts.load(f, w)));
    const SHAPE = { band: (l) => l.type === 'shape' && (!l.kind || l.kind === 'rect'), circle: (l) => l.kind === 'ellipse', ribbon: (l) => l.kind === 'ribbon' };
    /** '' when every line's ink is inside the shape the title sits on, else the first line that is not. */
    function leaves(key, layers) {
      const t = layers.find((l) => l.src === 'title'), sh = layers.find(SHAPE[key]);
      const lh = TL.lineH(t), ink = TL.inkBand(t), lines = TL.lines(t);
      let bad = '';
      lines.forEach((ln, i) => {
        // inkBand is the block's: its bottom is the last line's; one line's ink is top..bottom − (n − 1) lines.
        const top = t.y + i * lh + ink.top, bot = t.y + i * lh + ink.bottom - (lines.length - 1) * lh;
        const x0 = t.align === 'left' ? t.x : t.align === 'right' ? t.x + t.w - ln.width : t.x + (t.w - ln.width) / 2, x1 = x0 + ln.width;
        if (key === 'circle') {
          const cx = sh.x + sh.w / 2, cy = sh.y + sh.h / 2, rx = sh.w / 2, ry = sh.h / 2;
          const inside = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 + 1e-6;
          if (![[x0, top], [x1, top], [x0, bot], [x1, bot]].every(([x, y]) => inside(x, y))) bad = bad || `line ${i + 1} "${ln.text}"`;
        } else if (top < sh.y - 0.5 || bot > sh.y + sh.h + 0.5 || x0 < sh.x - 0.5 || x1 > sh.x + sh.w + 0.5) bad = bad || `line ${i + 1} "${ln.text}" ${top.toFixed(1)}..${bot.toFixed(1)} vs ${sh.y}..${sh.y + sh.h}`;
      });
      return bad;
    }
    // The controls (the measure must see a title that is out): the ready Band's title moved to 5 px above the band's
    // bottom edge, and the ready Circle's moved 200 px right. (A word wider than its box is cut into pieces by
    // textlayout, so even the unfitted long word stays inside these shapes: no ready layout makes a control.)
    const moved = (key, f) => { const L = C.layouts.build(key, cases[0].book, fmt, 1, null).layers.map((l) => Object.assign({}, l)); f(L.find((l) => l.src === 'title'), L.find(SHAPE[key])); return L; };
    const control = [leaves('band', moved('band', (t, sh) => { t.y = sh.y + sh.h - 5; })), leaves('circle', moved('circle', (t) => { t.x += 200; }))];
    const rows = new Map(), out = [], wide = [];
    for (const c of cases) {
      const key = c.idea.layout, r = S.build(c.idea, c.book, fmt, 1, null);
      const id = `${key}|${c.kind}`;
      const row = rows.get(id) || rows.set(id, { key, kind: c.kind, n: 0, nul: [], kept: 0, minPct: 100 }).get(id);
      row.n++;
      const fb = c.idea.font + (c.idea.break ? ' b' + c.idea.break : '');
      if (!r) { row.nul.push(fb); continue; }
      row.kept++;
      const t = r.layers.find((l) => l.src === 'title');
      const t0 = C.layouts.build(key, c.book, fmt, 1, null, c.idea.break ? { split: c.idea.break } : undefined).layers.find((l) => l.src === 'title');
      row.minPct = Math.min(row.minPct, Math.round(100 * t.size / t0.size));
      for (const L of [t, r.layers.find((l) => l.src === 'titlerest')].filter(Boolean)) for (const ln of TL.lines(L)) if (ln.width > L.w + 0.5) wide.push(`${key} ${c.kind} ${fb}: "${ln.text}" ${ln.width.toFixed(1)} > ${L.w}`);
      if (!SHAPE[key]) continue;
      const bad = leaves(key, r.layers);
      if (bad) out.push(`${key} ${c.kind} ${fb}: ${bad}`);
    }
    return { faces: want.size, rows: [...rows.values()], out, wide, control };
  }, [FIX.subtitle, FIX.pen]);
  log.push(`INFO real fonts: ${real.faces} faces loaded; layout | title | builds | null (dropped) | kept | smallest kept title size`);
  for (const r of real.rows) log.push(`INFO   ${r.key} | ${r.kind} | ${r.n} | ${r.nul.length}${r.nul.length ? ' (' + r.nul.join(', ') + ')' : ''} | ${r.kept} | ${r.kept ? r.minPct + '%' : '-'}`);
  ok(real.rows.length === 24 && real.rows.reduce((a, r) => a + r.n, 0) === 10 * 20 * 2 + 2 * 4 * (4 + 1), `${real.rows.reduce((a, r) => a + r.n, 0)} builds (10 layouts × 20 fonts × 2 titles + stack and bold × 4 fonts × 5 breaks)`);
  ok(real.wide.length === 0, `no kept title word wider than its box${real.wide.length ? ': ' + real.wide.slice(0, 5).join(' / ') : ''}`);
  ok(real.control.every((x) => x !== ''), `the measure works: a Band title moved onto the band's edge and a Circle title moved right are out (${real.control.join(' / ')})`);
  ok(real.out.length === 0, `no kept title leaves its band, circle or ribbon${real.out.length ? ` (${real.out.length}): ` + real.out.slice(0, 8).join(' / ') : ''}`);

  /* ── Not locked (92b 2) from the book row: no call; Open in 03. ── */
  st.book.unlocked = true;
  await CV.open(page, { design: 'band' });
  await openLayouts();
  b = await btn();
  ok(b.off && (await sugTxt()) === 'Suggest a cover Lock your Positioning in 03 first. Open in 03', `not locked: ${await sugTxt()}`);
  ok(await page.$eval('[data-sug] .cv-sug-box', (n) => n.classList.contains('is-info') && !!n.querySelector('svg')), 'an info box with its icon');
  const g1 = st.gen.length;
  await press('[data-sug-btn]');
  ok(st.gen.length === g1, 'no call is made');
  const o3 = await page.$eval('[data-sug-03]', (a) => { const s = getComputedStyle(a, '::after'); return { href: a.getAttribute('href'), h: s.height, pos: s.position, content: s.content, disp: getComputedStyle(a).display }; });
  ok(o3.href === `?id=${FIX.BOOK}&step=3` && o3.h === '44px', `Open in 03: ${JSON.stringify(o3)}`);
  await page.click('[data-sug-03]');
  await page.waitForFunction(() => /step=3/.test(location.href), null, { timeout: 15000 });
  ok(/step=3/.test(page.url()), 'Open in 03 opens 03');
  st.book.unlocked = false;

  await CV.quiet(page);
  return log.join('\n');
};

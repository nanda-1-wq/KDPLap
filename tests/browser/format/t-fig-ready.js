// v4 Create image, Part 8a: 08 with figures. The Ready box names a figure that is taller than a page, and there is no
// preview; the box follows the trim and the style, and the pages come back by themselves; 1, 5 and 7 figures; no build
// is started while one is too tall. The real page engine. The link to 06: t-fig-open.js. The export: t-fig-export.js.
const test = async page => {
  const { log, ok } = FM.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 1000 });
  await FM.open(page);
  const good = await FIG.token(page), big = await FIG.token(page, FIG.tall()), least = await FIG.token(page, { type: 'steps', items: ['a', 'b'] });
  const S = (n) => st.chapters[2].sections[n - 1];   // chapter 2
  const dbg = () => page.evaluate(() => { const x = window.kdpBookSteps[8]._debug(); return { tall: x.figs.tall.map((f) => f.label), build: x.build.state, pages: x.build.pages, eng: x.eng.state, timer: !!x.pv }; });
  const state = () => page.$eval('[data-fmt-state]', (e) => (e.hidden ? null : e.innerText.replace(/\s+/g, ' ').trim()));
  const shown = () => page.evaluate(() => [...document.querySelectorAll('.fmt-page canvas')].some((c) => c.offsetParent));   // pages the author sees
  const ready = () => FM.txt(page, '[data-fmt-ready]');
  const chip = () => page.evaluate(() => [...document.querySelectorAll('.fmt-tocheck, [data-fmt-tocheck], .fmt-chip')].map((e) => e.innerText.trim()).join('|'));

  const trim = async (t) => {   // 08 asks first
    await page.selectOption('[data-fmt-trim]', t);
    await page.click('dialog[open] .dialog-foot .btn:last-child');
    await page.waitForFunction((x) => !document.querySelector('dialog[open]') && document.querySelector('[data-fmt-trim]').value === x, t, { timeout: 5000 });
  };

  /* A book with a good figure and an empty one: pages, the green box, nothing about figures. */
  FIG.put(S(1), good, await FIG.token(page, { items: ['', ''], caption: '' }));
  await FM.open(page);
  await FIG.pages(page);
  await page.waitForFunction(() => /Ready to export/.test(document.querySelector('[data-fmt-ready]').textContent), null, { timeout: 5000 });
  ok(!(await FIG.box(page)) && (await state()) === null, 'a figure and an empty one: pages and "Ready to export", nothing stops');

  /* One too tall. */
  FIG.put(S(1), good, good, big);
  await FM.open(page);
  await page.waitForSelector('[data-fmt-tall]', { timeout: 10000 });
  let b = await FIG.box(page);
  ok(b.lines.length === 1 && b.lines[0] === 'Figure 2.3 is taller than a page. Make its words shorter, or remove one entry. Open in 06', `the line: ${b.lines.join(' | ')}`);
  ok(b.title === '1 figure does not fit on a page. The Print PDF waits for it.' && b.red && b.icon && b.role === 'alert', `the box: ${b.title}`);
  ok(b.links.join() === 'Open in 06: Figure 2.3', 'a screen reader hears which figure the link opens');
  let s = await state();
  ok(s === 'No preview: a figure is taller than a page The book is made when every figure fits on one page. The box below names it. Another trim size or text style can help too.', `the preview place: ${s}`);
  ok(!/still export|Ready to export/.test(await ready()), 'no "You can still export" and no green box');
  ok(/1 thing to check/.test(await chip()), `the chip: ${await chip()}`);
  await page.waitForTimeout(1200);
  let d = await dbg();
  ok(d.build === 'idle' && d.pages === 0 && !(await shown()), `no build is started (${JSON.stringify(d)})`);
  ok(await page.$eval('[data-fmt-full]', (x) => x.disabled), 'Full screen is off');
  ok(await FM.noScroll(page), 'no sideways scroll');

  /* Another trim makes it fit, and back. */
  await trim('8.5x11');
  await FIG.pages(page);
  ok(!(await FIG.box(page)) && (await state()) === null && await shown(), '8.5 x 11: it fits, the box is gone and the pages come by themselves');
  await trim('5x8');
  await page.waitForSelector('[data-fmt-tall]', { timeout: 10000 });
  ok(!(await shown()) && /^No preview/.test(await state()), '5 x 8: too tall again, and the old pages are gone');
  await FM.saved(page);

  /* A style changes it too, when one style fits and the other does not. */
  const near = await page.evaluate(async () => {
    const model = window.kdpBookSteps[8]._debug().model, P = kdpFigurePrint, words = 'WWWWWWWWW '.repeat(8);
    for (let k = 10; k <= 80; k += 5) for (const n of [0, 25, 60]) {
      const f = { v: 1, kind: 'drawing', type: 'comparison', caption: words.slice(0, n).trim(), alt: 'x', items: Array.from({ length: 6 }, (_, r) => Array.from({ length: 4 }, (_, c) => words.slice(0, (r + c) % 2 ? k : 10).trim())) };
      const t = kdpFigures.encode(f, 'm'), m = { ...model, chapters: [{ kind: 'chapter', fileNumber: 1, sections: [{ id: 'a', content: t }] }] };
      const no = {}; for (const style of ['classic', 'modern']) no[style] = (await P.prepare({ model: m, style, trim: '5.25x8' })).tall.length;
      if (!no.classic && no.modern) return t;
    }
    return null;
  });
  ok(!!near, 'there is a figure that fits in Classic and not in Modern on 5.25 x 8');
  st.brief.trim_size = '5.25x8';
  FIG.put(S(1), near);
  await FM.open(page);
  await FIG.pages(page);
  ok(!(await FIG.box(page)), 'Classic: it fits');
  await page.click('.fmt-style:has(input[value="modern"])');
  await page.waitForSelector('[data-fmt-tall]', { timeout: 10000 });
  ok(/^No preview/.test(await state()), 'Modern: too tall, no preview');
  await page.click('.fmt-style:has(input[value="classic"])');
  await FIG.pages(page);
  ok(!(await FIG.box(page)) && (await state()) === null, 'Classic again: the pages are back');
  await FM.saved(page);
  st.brief.trim_size = '6x9';

  /* Quick changes: the last one wins. */
  FIG.put(S(1), good, good, big);
  await FM.open(page);
  await page.waitForSelector('[data-fmt-tall]', { timeout: 10000 });
  for (const t of ['8.5x11', '5x8', '8.5x11', '6x9']) await trim(t);
  await page.waitForTimeout(1500);
  d = await dbg();
  ok(d.tall.join() === 'Figure 2.3' && d.build === 'idle' && !!(await FIG.box(page)) && !(await shown()), `four quick changes: the answer is the last trim's (${JSON.stringify(d)})`);
  await FM.saved(page);

  /* Five, then seven. */
  FIG.put(S(1), big, big, big, big, big);
  await FM.open(page);
  await page.waitForSelector('[data-fmt-tall]', { timeout: 10000 });
  b = await FIG.box(page);
  ok(b.lines.length === 5 && !b.lines.some((x) => /more/.test(x)) && b.title === '5 figures do not fit on a page. The Print PDF waits for them.', `five: 5 lines, ${b.title}`);
  FIG.put(S(2), big, big);
  await FM.open(page);
  await page.waitForSelector('[data-fmt-tall]', { timeout: 10000 });
  b = await FIG.box(page);
  ok(b.lines.length === 6 && b.lines[5] === 'And 2 more.' && b.links.length === 5, `seven: 5 lines, then "${b.lines[5]}"`);
  ok(/^No preview: 7 figures are taller than a page/.test(await state()), 'the preview place counts 7');

  /* The Kindle side is not stopped (its figures are Part 8b). */
  await page.click('[data-fmt-mode="kindle"]');
  await page.waitForTimeout(400);
  ok(!(await FIG.box(page)), 'Kindle: no red box');
  if (st.calls.some((c) => c.startsWith('ERR'))) log.push('FAIL mock error: ' + st.calls.filter((c) => c.startsWith('ERR')).join(' | '));
  return log.join('\n');
};

// v4 Create image, Part 8a: "Open in 06" from 08's Ready box. 06 opens with that figure selected, as from 07, but with
// no Quality Control bar: a figure that is too tall, the second of two equal ones, a missing letter in a figure. The
// text stays, nothing is saved. A shorter figure there: 08 has its pages again. A text that moved: 06 says so.
const test = async page => {
  const { log, ok } = FM.log();
  const st = globalThis.__store;
  await FIG.write(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await FM.open(page);
  const good = await FIG.token(page), big = await FIG.token(page, FIG.tall()), cjk = await FIG.token(page, { items: ['One', '\u8A9E two'], caption: 'Letters' });
  const s21 = st.chapters[2].sections[0], s31 = st.chapters[3].sections[0];
  FIG.put(s21, good, big, 'Some words between.', big);
  FIG.put(s31, good, cjk);
  const text = s21.version.content;
  const saves = () => st.writes.filter((w) => w.fn === 'save_version' || w.table === 'section_drafts').length;
  const picked = () => page.evaluate(() => {
    const ed = document.querySelector('[data-editor]');
    if (!ed) return null;
    const all = kdpFigureElement.all(ed), el = kdpFigureElement.picked(ed), r = el && el.getBoundingClientRect(), b = ed.getBoundingClientRect();
    return { n: all.length, at: all.indexOf(el), focus: document.activeElement === ed, seen: !!r && r.bottom > Math.max(b.top, 0) && r.top < Math.min(b.bottom, innerHeight),
      live: document.querySelector('[data-live]').textContent, bar: [...document.querySelectorAll('[data-qc-back]')].some((e) => e.offsetParent) };
  });
  const until = (at) => page.waitForFunction((i) => { const ed = document.querySelector('[data-editor]'); return ed && kdpFigureElement.all(ed).indexOf(kdpFigureElement.picked(ed)) === i && document.activeElement === ed; }, at, { timeout: 6000 }).catch(() => {});
  const box = async () => { await FM.open(page); await page.waitForSelector('[data-fmt-tall]', { timeout: 10000 }); };

  /* The two equal figures: each link opens its own. */
  for (const [label, at] of [['Figure 2.2', 1], ['Figure 2.3', 2]]) {
    await box();
    const link = `[data-fmt-fig="${label}"]`;
    ok((await page.getAttribute(link, 'href')).includes(`step=6`) && (await page.getAttribute(link, 'href')).includes(s21.id), `${label}: a real link to its section in 06`);
    await page.click(link);
    await until(at);
    await page.waitForTimeout(300);
    const p = await picked();
    ok(p && p.at === at && p.n === 3 && p.focus && p.seen, `${label}: figure ${at + 1} of 3 is selected, seen, the editor has the focus (${JSON.stringify(p)})`);
    ok(p && !p.bar && p.live.includes(`Selected: ${label}`) && !/Quality Control/.test(p.live), `${label}: no Quality Control bar; said: ${p && p.live}`);
    ok(page.url().includes('step=6'), 'the address is 06');
  }
  ok(saves() === 0 && s21.version.content === text, 'opening changed no text and saved nothing');

  /* The solo spot ends at the first key: opening another section and back selects nothing. */
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(150);
  ok((await picked()).at !== 2, 'an arrow key goes on from the figure');

  /* The fix: a shorter one, and 08 has pages again. */
  FIG.put(s21, good, good);
  await FM.open(page);
  await FIG.pages(page);
  ok(!(await FIG.box(page)), 'after the fix: no red box, the pages are back');

  /* A missing letter in a figure. */
  await page.waitForFunction(() => /Figure 3\.2/.test(document.querySelector('[data-fmt-ready]').textContent), null, { timeout: 6000 });
  const line = await FM.txt(page, '[data-fmt-ready]');
  ok(/U\+8A9E/.test(line) && /in Figure 3\.2/.test(line) && /You can still export/.test(line), `a missing letter: ${line.slice(0, 190)}`);
  await page.click('[data-fmt-fig="Figure 3.2"]');
  await until(1);
  await page.waitForTimeout(300);
  const q = await picked();
  ok(q && q.at === 1 && q.n === 2 && q.live.includes('Selected: Figure 3.2'), `its link opens the figure (${JSON.stringify(q)})`);

  /* The figure was taken out meanwhile (another tab): nothing is selected, and 06 says why. */
  FIG.put(s21, good, big);
  await box();
  FIG.put(s21, good);
  await page.click('[data-fmt-fig="Figure 2.2"]');
  await page.waitForSelector('[data-editor]', { timeout: 6000 });
  await page.waitForTimeout(700);
  const g = await picked();
  ok(g && g.at === -1 && g.live.length > 0 && !/Selected/.test(g.live), `gone meanwhile: nothing is selected; said: ${g && g.live}`);
  ok(saves() === 0, 'nothing was saved');
  if (st.calls.some((c) => c.startsWith('ERR'))) log.push('FAIL mock error: ' + st.calls.filter((c) => c.startsWith('ERR')).join(' | '));
  return log.join('\n');
};

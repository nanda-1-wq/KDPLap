// v3 stage 3 Part 12b (live check F1 and O1). A book with no cover: the amber note above the pictures, though all 5 were
// made, and the same note in the rules card; Download stays on and 11's card says what it said. The numbers follow the
// page. A story picture the book cannot make yet: the card "A few things come first" says why, with the step that fixes it.
const test = async page => {
  const { log, ok } = AP.log(), st = globalThis.__store;
  const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}${JSON.stringify(a) === JSON.stringify(b) ? '' : ` (${JSON.stringify(a)})`}`);
  const NOTE = 'Pictures 01 and 05 show words in place of the cover. Make one in 09 Cover, then Remake from the book.';
  const cover = st.d.cover, points = st.d.positioning.selling_points, chapters = st.d.chapters;
  /** The page's cards above the pictures: the note about the cover, and the list of what comes first. */
  const top = () => page.evaluate(() => {
    const t = (e, s) => { const x = e && e.querySelector(s); return x ? x.textContent.replace(/\s+/g, ' ').trim() : ''; };
    const n = document.querySelector('[data-ap-nocover]'), m = document.querySelector('[data-ap-missing]');
    const link = (a) => ({ words: a.textContent, step: new URL(a.href).searchParams.get('step'), h: Math.round(a.getBoundingClientRect().height), by: !!document.getElementById(a.getAttribute('aria-describedby')) });
    return {
      note: n && { title: t(n, '.ap-ban-title'), text: t(n, '.ap-ban-text'), level: n.dataset.level, icon: !!n.querySelector('.ap-ban-icon svg'), link: link(n.querySelector('a')) },
      rows: m && [...m.querySelectorAll('[data-ap-need]')].map((r) => t(r, 'span')), links: m && [...m.querySelectorAll('a')].map(link)
    };
  });
  const fresh = async () => { st.d.row = null; st.d.history = []; await AP.open(page); await AP.saved(page); };
  await page.setViewportSize({ width: 1440, height: 900 });

  /* ── A. No cover, and every story picture was made ── */
  st.d.cover = null;
  await fresh();
  ok((await AP.names(page)).length === 5, 'all 5 story pictures are made without a cover');
  let t = await top();
  same(t.note, { title: 'Your book has no cover yet', text: NOTE, level: 'warn', icon: true, link: { words: 'Open 09 Cover', step: '9', h: 44, by: true } }, 'the amber note, with its icon and a 44 px link to 09');
  same(t.rows, null, 'nothing else comes first');

  /* ── B. The rules card says it too, and Download stays on ── */
  st.d.row.modules.forEach((m, i) => { m.pics[0].alt = `Words on a dark picture, number ${['one', 'two', 'three', 'four', 'five'][i]} of the page`; });
  await AP.open(page);
  same(await AP.verdict(page), 'ok: Ready to download', 'no rule is broken');
  const rows = (await AP.found(page)).filter((r) => r[2].includes('no cover'));
  same(rows.map((r) => r.slice(0, 3)), [['note', 'Your cover on the pictures', `Your book has no cover yet. ${NOTE}`]], 'under "Ready to download" the rules card has the amber note');
  const row = await page.$eval('[data-ap-rule="no_cover"]', (e) => ({ links: [...e.querySelectorAll('a')].map((a) => `${a.textContent}:${new URL(a.href).searchParams.get('step')}:${Math.round(a.getBoundingClientRect().height)}`), buttons: e.querySelectorAll('button').length, chip: e.querySelector('.ap-chip').textContent }));
  same(row, { links: ['Open 09 Cover:9:44'], buttons: 0, chip: 'Note' }, 'its link opens 09; a note has no Mark as OK');
  ok(await page.$eval('[data-ap-dl-start]', (e) => !e.hasAttribute('aria-disabled')), 'Download stays on');

  /* ── C. The numbers follow the page ── */
  await page.click('[data-ap-module]:nth-child(1) [data-ap-down]');
  await AP.saved(page);
  t = await top();
  ok(t.note && t.note.text.startsWith('Pictures 02 and 05 show '), `after Move down: 02 and 05 (${t.note && t.note.text})`);
  await page.click('[data-ap-module]:nth-child(5) [data-ap-remove]');
  await AP.dialog(page, 'remove');
  await page.click('[data-ap-dlg-go]');
  await AP.gone(page); await AP.saved(page);
  t = await top();
  ok(t.note && t.note.text.startsWith('Picture 02 shows ') && t.rows === null, `one of them left: Picture 02 shows (${JSON.stringify(t)})`);

  /* ── D. 11's card is the same, the link opens 09, and a cover brings Remake ── */
  await page.click('[data-back]');
  await AP.title(page, 'Publish');
  await page.waitForSelector('[data-aplus-state="ready"]', { timeout: 8000 }).catch(() => {});
  ok(/Ready to download/.test(await AP.txt(page, '.pub-card:has(#pub-h-aplus)')) && !/cover/.test(await AP.txt(page, '.pub-card:has(#pub-h-aplus)')), "11's A+ card says Ready to download, as before");
  await AP.open(page);
  await page.click('[data-ap-nocover] a');
  await page.waitForFunction(() => /[?&]step=9(?:&|$)/.test(location.search), null, { timeout: 5000 });
  ok(!(await page.$('[data-ap-nocover]')), 'Open 09 Cover opens 09');
  st.d.cover = cover;
  await AP.open(page);
  t = await top();
  const card = await AP.txt(page, '[data-ap-module]:nth-child(2)');
  ok(!t.note && !(await page.$('[data-ap-rule="no_cover"]')) && card.includes('Book changed') && card.includes('Remake from the book'), 'with a cover the note goes, and the picture has Remake from the book');

  /* ── E. A story picture the book cannot make says why ── */
  st.d.positioning.selling_points = points.slice(0, 1);
  await fresh();
  t = await top();
  ok(!(await AP.names(page)).includes('The major benefits') && !t.note, '1 selling point: no "The major benefits"');
  same([t.rows, t.links], [['“The major benefits” needs at least 2 selling points from 4 to 7. You have 1 selling point.'], [{ words: 'Open 03 Positioning', step: '3', h: 44, by: true }]], 'the card says why, with the link to 03');
  st.d.positioning.selling_points = points.slice(0, 4);
  await AP.open(page);
  same((await top()).rows, ['“The major benefits” needs at least 2 selling points from 4 to 7. You have 4 selling points.'], 'with 4 it is still 1 short');
  st.d.positioning.selling_points = points;
  await AP.open(page);
  same((await top()).rows, null, 'with 5 the book can make it: Add module has it, and nothing comes first');

  // The other roles: no chapter title, no reader promise.
  st.d.chapters = chapters.map((c) => ({ ...c, title: '' }));
  st.d.positioning.reader_promise = '';
  await fresh();
  t = await top();
  same([t.rows, t.links.map((l) => l.step)], [['“What’s inside the book” needs chapter titles.', '“The transformation” needs your reader promise.'], ['5', '3']], 'chapters without titles, and no reader promise');
  st.d.chapters = chapters;
  st.d.positioning.reader_promise = 'Study in ten minutes a day.';

  /* ── F. Both at once, at 900 px ── */
  st.d.cover = null;
  st.d.positioning.selling_points = points.slice(0, 1);
  await page.setViewportSize({ width: 900, height: 900 });
  await fresh();
  t = await top();
  same([t.note && t.note.text.slice(0, 21), t.rows], ['Pictures 01 and 04 sh', ['“The major benefits” needs at least 2 selling points from 4 to 7. You have 1 selling point.']], 'the note and the reason, each once');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '900 px: no sideways scroll');

  AP.allowList(ok);
  return log.join('\n');
};

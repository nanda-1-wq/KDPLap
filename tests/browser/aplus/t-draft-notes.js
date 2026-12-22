// v3 stage 3 Part 8: what the words are put on, and the notes. Own, author and page pictures are not touched; a role the
// answer left out keeps its picture; no alt text in the answer keeps the old one; the words can be changed before Use
// these. "Verify: no source" and the new angles with Open 03 Positioning, before and after placing. The A+ rules agree.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });

  // Verify and the new angles.
  await AP.open(page);
  await AP.saved(page);
  await AP.draft(page);
  const box = () => page.$eval('[data-ap-draft-verify]', (e) => ({ t: e.innerText.replace(/\s+/g, ' ').trim(), svg: !!e.querySelector('svg'), level: e.dataset.level })).catch(() => null);
  const v = await box();
  ok(v && v.svg && v.level === 'warn' && v.t === 'Verify: no source 02 The method: “Readers keep 80% more with short reviews.” has no source in 02 Research. Check it or remove it before you use it. 03 The major benefits: “It works for 3 in 4 readers.” has no source in 02 Research. Check it or remove it before you use it.', `both marked texts, an icon and words, in the warning color (${v && v.t})`);
  const a = await AP.txt(page, '[data-ap-draft-angles]');
  ok(a === 'New angles Ideas in these words that are not in your Brief or 03 Positioning. Keep them only if your book covers them. A morning routine before work Open 03 Positioning', `the new angles (${a})`);
  const link = await page.$eval('[data-ap-draft-angles] a', (e) => [e.getAttribute('href'), e.dataset.go]);
  ok(/step=3$/.test(link[0]) && link[1] === '3', `Open 03 Positioning goes to step 3 (${link})`);

  // The writer takes the number out of 02: that note goes, the other stays. The text typed is the text placed.
  await page.click('[data-ap-draft-page="1"]');
  await page.fill('[data-ap-dw="line"]', 'Readers keep more with short reviews.');
  ok((await box()).t.includes('3 in 4') && !(await box()).t.includes('80%'), 'the number is gone from 02: its note is gone');
  ok((await AP.txt(page, 'label[for="ap-dw-line"]')) === 'Line 37 / 90', `the counter follows (${await AP.txt(page, 'label[for="ap-dw-line"]')})`);
  await page.fill('[data-ap-dw="0.title"]', '<b>Pick</b> & keep');
  await page.click('[data-ap-draft-page="1"]');
  await page.click('[data-ap-draft-page="-1"]');
  ok((await page.inputValue('[data-ap-dw="0.title"]')) === '<b>Pick</b> & keep', 'the typed words stay while paging, as text');
  await AP.useWords(page);
  const flat = AP.words(1).replace(/\s+/g, ' ');
  ok(flat.includes('Readers keep more with short reviews.') && flat.includes('<b>Pick</b> & keep') && !flat.includes('80%'), `module 02 has the typed words (${flat})`);
  const after = await box();
  ok(after && after.t === 'Verify: no source 03 The major benefits: “It works for 3 in 4 readers.” has no source in 02 Research. Check it, or press Edit picture and remove it.', `after placing the note says where to fix it (${after && after.t})`);
  ok((await AP.rules(page, 2)).includes('unsourced') && !(await AP.rules(page, 1)).includes('unsourced'), `the A+ rules mark the same picture (${await AP.rules(page, 2)} / ${await AP.rules(page, 1)})`);

  // Another page: 02 is the writer's own picture, 03 About the author, 05 a page picture; 04 has the writer's alt text.
  st.d.history = [];
  st.d.uploads = [AP.asset(1, 'upload', 'Desk.png')];
  st.d.row = null;
  await AP.prep(page, (m) => {
    Object.assign(m[1].pics[0], { layers: [], made: null, own: { asset: st.d.uploads[0].id, no_words_at: '2026-12-01T00:00:00Z' }, alt: 'My desk' });
    Object.assign(m[2].pics[0], { made: { template: 'author', key: 'k' }, alt: 'My photo' });
    Object.assign(m[4].pics[0], { made: { template: 'page_spread', key: 'k' }, alt: 'Two pages' });
    m[3].pics[0].alt = 'My chapters';
  });
  // The answer has nothing for 01, and no alt text for 04.
  st.reply = AP.genReply();
  st.reply.angles = [];
  st.reply.roles.promise = { headline: null, line: null, items: [], alt: null, prompt: null, unsourced: [] };
  st.reply.roles.inside.alt = null;
  const old = JSON.parse(AP.pageJson());
  await page.click('[data-ap-draft]');
  await AP.dialog(page, 'draft');
  ok(/^You edited 1 picture: 04 What’s inside the book\. Draft A\+ words writes new ones for all 2 /.test(await AP.txt(page, '#ap-dlg-text')), `only story pictures are in the question (${await AP.txt(page, '#ap-dlg-text')})`);
  await page.click('[data-ap-dlg-go]');
  await page.waitForSelector('[data-ap-draft-result]', { timeout: 8000 });
  ok((await AP.txt(page, '[data-ap-draft-left]')) === 'The answer has no words for this picture. It stays as it is.' && (await AP.txt(page, '.ap-draft-pager .hint')) === 'Showing 1 of 2 · next: 04 What’s inside the book', 'the left-out picture says so; only the 2 story pictures are shown');
  ok(!(await page.$('[data-ap-draft-angles]')) && !(await page.$('[data-ap-draft-verify]')), 'no new angles and nothing marked on these two: no notes');
  st.writes.length = 0;
  await AP.useWords(page);
  const now = st.d.row.modules;
  const same = [0, 1, 2, 4].map((i) => JSON.stringify(now[i]) === JSON.stringify(old[i]));
  ok(same.every(Boolean), `01 (left out), 02 (own), 03 (author) and 05 (page picture) are the same (${same})`);
  ok(AP.words(3).replace(/\s+/g, ' ').includes('Choose a block you can keep.') && now[3].pics[0].alt === 'My chapters' && now[3].pics[0].prompt === st.reply.roles.inside.prompt, '04 has the new words and prompt, and keeps its alt text');
  ok(/New words on 1 picture .* The answer had no words for 01 The core promise, so that picture stays as it was\./.test(await AP.txt(page, '[data-ap-draft-done]')), `the card says it (${await AP.txt(page, '[data-ap-draft-done]')})`);

  // No story picture on the page: the button is off and says why.
  await AP.prep(page, (m) => { for (const x of m) if (x.pics[0].made) x.pics[0].made = { template: 'author', key: 'k' }; });
  const n = st.gen.length;
  ok((await page.getAttribute('[data-ap-draft]', 'aria-disabled')) === 'true' && (await AP.txt(page, '[data-ap-draft-why]')) === 'This page has no picture made from your book, so there is nothing to write for.', 'no story picture: off, with the reason');
  await page.click('[data-ap-draft]', { force: true });
  ok(st.gen.length === n, 'and a press makes no call');
  AP.allowList(ok);
  return log.join('\n');
};

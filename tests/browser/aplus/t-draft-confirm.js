// v3 stage 3 Part 8: "Replace your edited words?" (99d card 10). Changed words, an edited layer and an own alt text each
// bring the question and their module's name; Cancel, Escape and a click outside make no call and no write; yes makes one
// call. A picture changed after the first yes: asked again before anything is placed. A draft from an earlier visit.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.prep(page, (m) => {
    m[0].pics[0].layers.find((l) => l.type === 'text').text = 'My own headline';   // the words
    m[2].pics[0].layers[0].x += 12;                                                // a layer moved in the editor
    m[4].pics[0].alt = 'My own alt text';
  });
  const before = AP.pageJson();
  st.writes.length = 0;
  const read = () => page.evaluate(() => { const g = document.querySelector('dialog[data-ap-dialog]'); return { t: g.querySelector('h2').textContent, x: g.querySelector('#ap-dlg-text').textContent, h: (g.querySelector('.hint') || {}).textContent, b: [...g.querySelectorAll('.dialog-foot button')].map((b) => b.textContent.trim()), f: document.activeElement.textContent.trim() }; });
  await page.click('[data-ap-draft]');
  await AP.dialog(page, 'draft');
  const d = await read();
  ok(d.t === 'Replace your edited words?' && d.x === 'You edited 3 pictures: 01 The core promise, 03 The major benefits and 05 The transformation. Draft A+ words writes new ones for all 5 and lays them out again. Your pictures are kept in Earlier versions.', `the question names the 3 modules (${d.x})`);
  ok(d.h === '1 AI call, about $0.02, counted in Settings.' && d.b.join() === 'Cancel,Draft A+ words' && d.f === 'Cancel', `the cost, the buttons, the focus on Cancel (${JSON.stringify([d.h, d.b, d.f])})`);

  // The keyboard stays inside; no is no.
  const at = () => page.evaluate(() => document.activeElement.textContent.trim());
  await page.keyboard.press('Tab');
  const t1 = await at();
  await page.keyboard.press('Tab');
  const t2 = await at();
  await page.keyboard.press('Shift+Tab');
  ok([t1, t2, await at()].join() === 'Draft A+ words,Cancel,Draft A+ words', `Tab stays in the dialog (${[t1, t2]})`);
  const refused = async (how, act) => {
    await act();
    await AP.gone(page);
    ok(!st.gen.length && !st.writes.length && AP.pageJson() === before && (await page.evaluate(() => document.activeElement.hasAttribute('data-ap-draft'))), `${how}: no call, no write, the focus is back on the button`);
  };
  await refused('Escape', () => page.keyboard.press('Escape'));
  await page.click('[data-ap-draft]'); await AP.dialog(page, 'draft');
  await refused('Cancel', () => page.click('[data-ap-dlg-cancel]'));
  await page.click('[data-ap-draft]'); await AP.dialog(page, 'draft');
  await refused('a click outside', () => page.mouse.click(5, 5));

  // Yes: one call. Use these asks nothing again.
  await page.click('[data-ap-draft]'); await AP.dialog(page, 'draft');
  await page.click('[data-ap-dlg-go]');
  await page.waitForSelector('[data-ap-draft-result]', { timeout: 8000 });
  AP.gens(ok, 1, 'yes');
  ok(!st.writes.length, 'nothing written yet');

  // Module 02 gets an alt text now: it was not in the question.
  await page.fill('[data-ap-module]:nth-child(2) [data-ap-alt]', 'Written while the words waited');
  await AP.saved(page);
  st.writes.length = 0;
  await page.click('[data-ap-draft-use]');
  await AP.dialog(page, 'draft-use');
  const d2 = await read();
  ok(d2.x === 'You edited 1 picture: 02 The method. Use these puts the new words on all 5 and lays them out again. Your pictures are kept in Earlier versions.' &&!d2.h && d2.b.join() === 'Cancel,Use these', `asked again, only about 02, with no new cost (${JSON.stringify(d2)})`);
  await page.click('[data-ap-dlg-cancel]');
  await AP.gone(page);
  ok(!st.writes.length && !!(await page.$('[data-ap-draft-result]')), 'Cancel: nothing placed, the words are still there');
  await page.click('[data-ap-draft-use]');
  await AP.dialog(page, 'draft-use');
  await page.click('[data-ap-dlg-go]');
  await page.waitForSelector('[data-ap-draft-done]', { timeout: 8000 });
  await AP.saved(page);
  AP.gens(ok, 1, 'Use these makes no call');
  const snap = st.writes.find((w) => w.name === 'book_aplus_history');
  ok(snap && snap.body.reason === 'draft' && snap.body.modules[0].pics[0].layers.some((l) => l.text === 'My own headline') && snap.body.modules[1].pics[0].alt === 'Written while the words waited', 'the kept page has every edit');
  ok(st.d.row.modules[4].pics[0].alt === st.reply.roles.change.alt && !AP.words(0).includes('My own headline'), 'the new words replaced the edited ones');

  // The next visit: a drafted picture and an edited one look the same to the page, and it says so.
  await AP.open(page);
  await page.click('[data-ap-draft]');
  await AP.dialog(page, 'draft');
  const d3 = await read();
  ok(d3.x.startsWith('01 The core promise, 02 The method, 03 The major benefits, 04 What’s inside the book and 05 The transformation have words from an earlier draft or from before your book changed. If you edited them, those edits are replaced too. '), `an earlier draft: it does not claim an edit (${d3.x})`);
  await page.click('[data-ap-dlg-cancel]');
  await AP.gone(page);
  AP.gens(ok, 1, 'a refused question');
  AP.allowList(ok);
  return log.join('\n');
};

// v3 stage 3 Part 8: Draft A+ words from the press to the saved page (99; 99d cards 10 and 11). The button and its cost
// line, one call of exactly { stage, bookId }, drafting, the result, Use these: the 'draft' snapshot first, then the
// words on the 5 pictures with the same ids, alt text and prompt filled, one save with the rev; undo = Restore.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  await AP.saved(page);
  const foot = await AP.txt(page, '[data-ap-intro] [data-ap-draft-foot]');
  ok(/Draft A\+ words writes the short lines on the pictures, the alt text, and a prompt for each picture that you can use in an outside AI tool\. From your Brief and 03 Positioning\. 1 AI call, about \$0\.02, counted in Settings\./.test(foot), `the words and the cost line in the intro card (${foot})`);
  const btn = await page.$eval('[data-ap-draft]', (b) => ({ t: b.innerText.replace(/\s+/g, ' ').trim(), off: b.getAttribute('aria-disabled'), h: b.getBoundingClientRect().height, by: b.getAttribute('aria-describedby').split(' ').every((i) => document.getElementById(i)) }));
  ok(btn.t === 'Draft A+ words AI' && !btn.off && btn.h >= 44 && btn.by, `the button is on, 44 px, described by the cost line (${JSON.stringify(btn)})`);
  ok(!(await page.$('[data-ap-draft-box] *')), 'no card before the press');

  // The press: no question (nothing was edited), drafting, the button off, nothing written.
  const before = AP.pageJson(), ids = st.d.row.modules.map((m) => m.pics[0].id), rev = st.d.row.rev;
  st.writes.length = 0;
  globalThis.__modes = { genSlow: 900 };
  await AP.draft(page, 'working');
  ok(!(await page.$('dialog[data-ap-dialog]')), 'pictures as the book made them: no question');
  const work = await AP.txt(page, '[data-ap-drafting]');
  ok(work === 'Writing short lines, alt text and picture prompts… From your Brief and 03 Positioning. Your pictures stay as they are until you press Use these. Stop', `drafting, 99d card 11 (${work})`);
  ok((await page.getAttribute('[data-ap-draft]', 'aria-disabled')) === 'true' && /^Writing short lines/.test(await AP.status(page)), 'the button is off while it runs, and a screen reader hears it');
  await page.click('[data-ap-draft]', { force: true });
  await page.waitForSelector('[data-ap-draft-result]', { timeout: 8000 });
  AP.gens(ok, 1, 'a second press while it runs does nothing');
  ok(!st.writes.length && AP.pageJson() === before, 'the answer writes nothing: the page is as it was');
  ok((await page.evaluate(() => document.activeElement.id)) === 'ap-draft-h' && /new words are ready/.test(await AP.status(page)), `the focus and the status line go to the result (${await AP.status(page)})`);

  // The result: one picture at a time, with counters.
  const first = await page.evaluate(() => ({ role: document.querySelector('.ap-draft-role').textContent, f: [...document.querySelectorAll('[data-ap-dw]')].map((t) => [t.closest('.ap-field').querySelector('label').innerText.replace(/\s+/g, ' ').trim(), t.value.length, t.maxLength]) }));
  ok(first.role === '01 The core promise' && JSON.stringify(first.f.map((x) => x[0])) === JSON.stringify(['Headline 21 / 60', 'Line 60 / 90', 'Alt text 53 / 100', 'Prompt for an outside AI 109 / 600']) && first.f.map((x) => x[2]).join() === '60,90,100,600', `module 01's four fields with counters and limits (${JSON.stringify(first)})`);
  const pager = () => AP.txt(page, '.ap-draft-pager .hint');
  ok((await pager()) === 'Showing 1 of 5 · next: 02 The method', `99d's pager (${await pager()})`);
  await page.click('[data-ap-draft-page="1"]');
  ok((await pager()) === 'Showing 2 of 5 · next: 03 The major benefits' && (await AP.txt(page, '.ap-draft-role')) === '02 The method' && (await page.$$('[data-ap-dw]')).length === 10, 'Next shows 02 with its 3 cards');
  for (let i = 0; i < 3; i++) await page.click('[data-ap-draft-page="1"]');
  ok((await pager()) === 'Showing 5 of 5' && (await page.getAttribute('[data-ap-draft-page="1"]', 'aria-disabled')) === 'true', 'the last one: Next is off');
  const undo = await AP.txt(page, '[data-ap-draft-result] > .hint');
  ok(undo === 'Nothing changes until you press Use these. The page you have now is kept first: to undo the draft, press Restore next to “before Draft A+ words” in Earlier versions.', `the result says how to undo (${undo})`);
  ok(!st.writes.length, 'looking at it writes nothing');

  // Use these: the snapshot of the old page, then the page.
  await AP.useWords(page);
  const w = st.writes.map((x) => `${x.method} ${x.name}${x.body.reason ? ' ' + x.body.reason : ''}`);
  ok(w[0] === 'POST book_aplus_history draft' && w.slice(1).join() === 'PATCH book_aplus' && JSON.stringify(st.writes[0].body.modules) === before, `the old page is kept first, then one save (${w})`);
  ok(st.writes[1].query.includes(`rev=eq.${rev}`) && st.d.row.rev === rev + 1, `saved with the rev it read (${st.writes[1].query})`);
  const now = st.d.row.modules, R0 = st.reply.roles;
  ok(now.map((m) => m.pics[0].id).join() === ids.join(), 'the 5 pictures keep their ids');
  const flat = (i) => AP.words(i).replace(/\s+/g, ' ');
  const heads = now.map((m, i) => flat(i).includes(R0[m.role].headline));
  ok(heads.every(Boolean), `each picture has its new headline (${heads})`);
  ok(now.every((m) => m.pics[0].alt === R0[m.role].alt && m.pics[0].prompt === R0[m.role].prompt), 'alt text and prompt are the answer’s');
  ok(flat(1).includes('Pick One Small Block') && flat(3).includes('Keep it for good.'), 'the cards of 02 and the chapter lines of 04 are there');
  const shown = await page.$$eval('[data-ap-alt]', (a) => a.map((x) => x.value));
  ok(shown.join() === now.map((m) => m.pics[0].alt).join() && (await page.$$('[data-ap-pic] canvas')).length === 5, 'the cards show the new alt texts, and the pictures are drawn again');
  const done = await AP.txt(page, '[data-ap-draft-done]');
  ok(/^New words on 5 pictures Check each picture, its alt text and its prompt\. To undo the draft, press Restore next to “before Draft A\+ words” in Earlier versions\./.test(done) && /^New words on 5 pictures\. To undo/.test(await AP.status(page)), `the card and the status line say it, with the undo (${done.slice(0, 160)})`);
  const v = (await AP.all(page, '[data-ap-version]'))[0];
  ok(/before Draft A\+ words Restore$/.test(v), `Earlier versions has it (${v})`);
  await page.click('[data-ap-draft-close]');
  ok(!(await page.$('[data-ap-draft-box] *')) && (await page.evaluate(() => document.activeElement.hasAttribute('data-ap-draft'))), 'Close: the card is gone, the focus is on the button');

  // A second draft right away: the words are the last draft's own, so no question. Cancel drops them.
  globalThis.__modes = {};
  await AP.draft(page);
  AP.gens(ok, 2, 'not edited since the draft: no question');
  st.writes.length = 0;
  await page.click('[data-ap-draft-cancel]');
  ok(!st.writes.length && !(await page.$('[data-ap-draft-result]')) && (await AP.status(page)) === 'The new words are gone. Nothing was changed.', 'Cancel writes nothing and says so');

  // Undo.
  await page.click('[data-ap-version]:nth-child(1) [data-ap-restore]');
  await page.waitForFunction(() => /^Restored the version/.test(document.querySelector('[data-step-status]').textContent), null, { timeout: 5000 });
  await AP.saved(page);
  ok(AP.pageJson() === before, 'Restore brings the old page back');
  AP.allowList(ok);
  return log.join('\n');
};

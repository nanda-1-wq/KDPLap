// v3 stage 3 Part 5: Remove (99d card 5: the confirm, a 'remove' snapshot first, Escape and Tab in the dialog), Add
// module (off at 5 of 5 with its words; in this Part only the story pictures that are not on the page, put back at
// their story place), "No modules yet" with "Make the 5 story pictures", and a snapshot that fails (nothing removed).
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  await AP.saved(page);

  // 5 of 5: Add module is off, says why, and opens nothing.
  const foot = await page.evaluate(() => ({ count: document.querySelector('[data-ap-count]').textContent, off: document.querySelector('[data-ap-add]').getAttribute('aria-disabled'),
    why: document.getElementById(document.querySelector('[data-ap-add]').getAttribute('aria-describedby')).textContent }));
  ok(foot.count === '5 of 5 modules. KDP allows up to five on a page.' && foot.off === 'true' && foot.why === 'A page holds 5 modules, KDP’s limit. Remove one to add another.', `5 of 5: Add module off, with its words (${JSON.stringify(foot)})`);
  await page.click('[data-ap-add]', { force: true });
  await page.waitForTimeout(150);
  ok(!(await page.$('dialog[data-ap-dialog]')) && (await AP.status(page)) === 'A page holds 5 modules, KDP’s limit. Remove one to add another.', 'pressed anyway: no dialog, the status line says why');

  // The Remove confirm: its words, the focus on Cancel, Tab stays inside, Escape closes and gives the focus back.
  st.writes.length = 0;
  await page.click('[data-ap-module]:nth-child(3) [data-ap-remove]');
  await AP.dialog(page, 'remove');
  const d = await page.evaluate(() => { const g = document.querySelector('dialog[data-ap-dialog]'); return { title: g.querySelector('h2').textContent, text: g.querySelector('#ap-dlg-text').textContent,
    buttons: [...g.querySelectorAll('.dialog-foot button')].map((b) => `${b.textContent.trim()}:${b.className.includes('btn-primary') ? 'primary' : 'secondary'}`), focus: document.activeElement.textContent.trim(),
    label: g.getAttribute('aria-labelledby'), desc: g.getAttribute('aria-describedby') }; });
  ok(d.title === 'Remove module 03?' && d.text === 'Its picture, words and alt text leave this page. You can get it back from Earlier versions.', `the confirm's words (${d.title} ${d.text})`);
  ok(d.buttons.join() === 'Cancel:secondary,Remove module:primary' && d.focus === 'Cancel' && d.label === 'ap-dlg-title' && d.desc === 'ap-dlg-text', `Cancel, then the ink Remove module; the focus on Cancel (${JSON.stringify(d)})`);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  ok((await page.evaluate(() => document.activeElement.textContent.trim())) === 'Cancel', 'Tab stays inside the dialog');
  await page.keyboard.press('Shift+Tab');
  ok((await page.evaluate(() => document.activeElement.textContent.trim())) === 'Remove module', 'Shift+Tab goes round the other way');
  await page.keyboard.press('Escape');
  await AP.gone(page);
  const back = await page.evaluate(() => document.activeElement.getAttribute('aria-label'));
  ok(back === 'Remove module 03' && !st.writes.length, `Escape closes it, gives the focus back, writes nothing (${back})`);

  // A snapshot that fails: nothing is removed, the dialog says so.
  globalThis.__modes = { histFail: 1 };
  await page.click('[data-ap-module]:nth-child(3) [data-ap-remove]');
  await AP.dialog(page, 'remove');
  await page.click('[data-ap-dlg-go]');
  await page.waitForSelector('[data-ap-dlg-error]:not([hidden])', { timeout: 5000 });
  const err = await AP.txt(page, '[data-ap-dlg-error]');
  ok(/^We couldn’t keep a copy in Earlier versions, so nothing was changed\./.test(err) && st.d.row.modules.length === 5 && !AP.writes('book_aplus', 'PATCH').length, `the snapshot failed: nothing removed (${err})`);
  globalThis.__modes = {};

  // Remove: the 'remove' snapshot of the whole page first, then the page without it; the focus on the next card.
  st.writes.length = 0;
  await page.click('[data-ap-dlg-go]');
  await AP.gone(page);
  await AP.saved(page);
  const w = st.writes.map((x) => `${x.method} ${x.name}${x.body.reason ? ' ' + x.body.reason : ''}`);
  ok(w[0] === 'POST book_aplus_history remove' && w[1] === 'PATCH book_aplus' && st.writes[0].body.modules.length === 5, `the snapshot first, then the save (${w})`);
  ok(AP.roles().join() === 'promise,method,inside,change', `module 03 is gone (${AP.roles()})`);
  const f = await page.evaluate(() => ({ focus: document.activeElement.textContent, say: document.querySelector('[data-step-status]').textContent }));
  ok(f.focus === 'Module 03, What’s inside the book' && f.say === 'Module 03 removed. You can get it back from Earlier versions.', `the focus on the next card (${JSON.stringify(f)})`);

  // 4 of 5: Add module offers only the story picture that is not on the page; it goes back to its story place.
  const add = await page.evaluate(() => ({ count: document.querySelector('[data-ap-count]').textContent, off: document.querySelector('[data-ap-add]').getAttribute('aria-disabled') }));
  ok(add.count === '4 of 5 modules. KDP allows up to five on a page.' && add.off === null, `4 of 5: Add module is on (${JSON.stringify(add)})`);
  await page.click('[data-ap-add]');
  await AP.dialog(page, 'add');
  const rows = await page.$$eval('[data-ap-add-role]', (a) => a.map((b) => b.dataset.apAddRole));
  ok(rows.join() === 'benefits', `only the missing story picture is offered (${rows})`);
  await page.click('[data-ap-add-role="benefits"]');
  await AP.gone(page);
  await AP.saved(page);
  ok(AP.roles().join() === 'promise,method,benefits,inside,change', `put back at its story place (${AP.roles()})`);
  await AP.drawn(page);
  ok((await page.$$('[data-ap-pic] canvas')).length === 5, 'its picture is drawn');

  // Remove them all: "No modules yet", then "Make the 5 story pictures".
  for (let i = 0; i < 5; i++) {
    await page.click('[data-ap-module]:first-child [data-ap-remove]');
    await AP.dialog(page, 'remove');
    await page.click('[data-ap-dlg-go]');
    await AP.gone(page);
  }
  await AP.saved(page);
  const empty = await page.evaluate(() => { const e = document.querySelector('[data-ap-empty]'); return e && { text: e.innerText.replace(/\s+/g, ' ').trim(), focus: document.activeElement.textContent, foot: !!document.querySelector('[data-ap-count]') }; });
  ok(empty && empty.text === 'No modules yet Make the five story pictures from your book, or add one module. Make the 5 story pictures Add module' && !empty.foot, `No modules yet (${JSON.stringify(empty)})`);
  ok(empty && empty.focus === 'No modules yet' && st.d.row.modules.length === 0, 'the focus on its title; the empty page is saved');
  ok(st.d.history.map((h) => h.reason).join() === 'visit,remove,remove,remove,remove,remove,remove', `each remove kept a snapshot; the failed one none (${st.d.history.map((h) => h.reason)})`);
  await page.click('[data-ap-make]');
  await AP.saved(page);
  ok(AP.roles().join() === 'promise,method,benefits,inside,change', `Make the 5 story pictures (${AP.roles()})`);

  AP.allowList(ok);
  return log.join('\n');
};

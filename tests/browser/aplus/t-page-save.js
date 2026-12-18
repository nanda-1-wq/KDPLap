// v3 stage 3 Part 5: the save states, as stage 2 (Saving, Saved, Not saved + Retry, Offline: editing works, the save
// waits), and two tabs (99d card 7): "Which version do you want to keep?", Keep mine (the saved one becomes a
// 'conflict' snapshot, mine is saved on its rev) and Use the saved one (mine becomes the 'conflict' snapshot).
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  await AP.saved(page);
  const line = () => page.$eval('[data-view-save]', (e) => e.innerText.replace(/\s+/g, ' ').trim());
  const alt = (n) => `[data-ap-module]:nth-child(${n}) [data-ap-alt]`;

  // Saving, then Saved.
  globalThis.__modes = { saveSlow: 900 };
  await page.fill(alt(1), 'One');
  await AP.saved(page, 'saving');
  ok((await line()) === 'Saving…', `Saving… (${await line()})`);
  await AP.saved(page);
  ok((await line()) === 'Saved' && st.d.row.modules[0].pics[0].alt === 'One', 'Saved');

  // Not saved, then Retry.
  globalThis.__modes = { saveFail: 1 };
  await page.fill(alt(1), 'Two');
  await AP.saved(page, 'error');
  const e = await page.evaluate(() => ({ line: document.querySelector('[data-view-save]').innerText.replace(/\s+/g, ' ').trim(), say: document.querySelector('[data-step-status]').textContent,
    icon: !!document.querySelector('[data-view-save] svg'), h: document.querySelector('[data-ap-save-retry]').getBoundingClientRect().height }));
  ok(e.line === 'Not saved Retry' && e.icon && e.say === 'Not saved. Check your connection, then press Retry.' && e.h >= 44, `Not saved, an icon and Retry (${JSON.stringify(e)})`);
  await page.click('[data-ap-save-retry]');
  await AP.saved(page);
  ok(st.d.row.modules[0].pics[0].alt === 'Two', 'Retry saves it');
  globalThis.__modes = {};

  // Offline: editing works, the save waits; back online it saves.
  st.writes.length = 0;
  await page.context().setOffline(true);
  await page.waitForTimeout(100);
  await page.fill(alt(1), 'Three');
  await page.click('[data-ap-module]:nth-child(1) [data-ap-down]');
  await AP.saved(page, 'offline');
  const off = await page.evaluate(() => ({ line: document.querySelector('[data-view-save]').innerText.replace(/\s+/g, ' ').trim(), say: document.querySelector('[data-step-status]').textContent }));
  ok(off.line === 'Offline. Saves when you are back online.' && !st.writes.length, `Offline: nothing sent (${JSON.stringify(off)}, ${st.writes.length})`);
  const moved = await AP.names(page);
  ok(moved[0] === 'The method' && moved[1] === 'The core promise', `editing works offline (${moved.slice(0, 2)})`);
  // What needs a snapshot first waits too: Remove says so and changes nothing.
  await page.click('[data-ap-module]:nth-child(1) [data-ap-remove]');
  await AP.dialog(page, 'remove');
  await page.click('[data-ap-dlg-go]');
  await page.waitForSelector('[data-ap-dlg-error]:not([hidden])', { timeout: 5000 });
  ok((await AP.txt(page, '[data-ap-dlg-error]')) === 'You’re offline. Try again when you are back online.' && (await AP.names(page)).length === 5, 'Remove offline: says why, removes nothing');
  await page.keyboard.press('Escape');
  await AP.gone(page);
  await page.context().setOffline(false);
  await AP.saved(page);
  ok(AP.roles().join() === 'method,promise,benefits,inside,change' && st.d.row.modules[1].pics[0].alt === 'Three', `back online: saved (${AP.roles()})`);
  ok(/back online/.test(await AP.status(page)), `the status line says it (${await AP.status(page)})`);

  // Two tabs: another tab saves first. The save gets 0 rows, the page reads again and asks.
  const theirs = () => {
    let once = true;
    st.hook = async (name) => {
      if (name !== 'save' || !once) return;
      once = false;
      const row = st.d.row;
      row.modules = JSON.parse(JSON.stringify(row.modules));
      row.modules[0].pics[0].alt = 'Saved in the other tab';
      row.rev += 1;
      row.updated_at = new Date(Date.now() - 60e3).toISOString();
    };
  };
  theirs();
  st.writes.length = 0;
  await page.fill(alt(1), 'Mine');
  await AP.dialog(page, 'conflict');
  const d = await page.evaluate(() => { const g = document.querySelector('dialog[data-ap-dialog]'); return { t: g.querySelector('h2').textContent, x: g.querySelector('#ap-dlg-text').textContent, hint: g.querySelector('.hint').textContent,
    b: [...g.querySelectorAll('.dialog-foot button')].map((b) => `${b.textContent.trim()}:${b.className.includes('btn-primary') ? 'primary' : 'secondary'}`), focus: document.activeElement.textContent.trim() }; });
  ok(d.t === 'Which version do you want to keep?' && /^A\+ Content was saved in another tab at \d{1,2}:\d\d [AP]M\. Your changes here are newer on this computer\.$/.test(d.x) && d.hint === 'The one you do not keep goes to Earlier versions.', `the words of 99d card 7 (${d.x})`);
  ok(d.b.join() === 'Use the saved one:secondary,Keep mine:primary' && d.focus === 'Keep mine', `Use the saved one, Keep mine; the focus on Keep mine (${JSON.stringify(d.b)}, ${d.focus})`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  ok(!!(await page.$('dialog[data-ap-dialog="conflict"][open]')), 'Escape does not skip the choice');
  await page.click('[data-ap-keep-mine]');
  await AP.gone(page);
  await AP.saved(page);
  const k = st.writes.filter((w) => w.method !== 'GET').map((x) => `${x.method} ${x.name}${x.body.reason ? ' ' + x.body.reason : ''}`);
  ok(k.join() === 'PATCH book_aplus,POST book_aplus_history conflict,PATCH book_aplus', `the refused save, the saved one kept as 'conflict', then mine (${k})`);
  const hist = st.d.history.at(-1);
  ok(hist.reason === 'conflict' && hist.modules[0].pics[0].alt === 'Saved in the other tab' && st.d.row.modules[0].pics[0].alt === 'Mine', 'Keep mine: theirs in Earlier versions, mine saved');
  ok((await page.$$('[data-ap-version]')).length === st.d.history.length, 'Earlier versions shows the new snapshot');

  // Use the saved one: mine goes to Earlier versions, the page shows theirs, nothing more is saved.
  theirs();
  st.writes.length = 0;
  await page.fill(alt(1), 'Mine again');
  await AP.dialog(page, 'conflict');
  await page.click('[data-ap-use-saved]');
  await AP.gone(page);
  await page.waitForTimeout(900);
  const u = st.writes.map((x) => `${x.method} ${x.name}${x.body.reason ? ' ' + x.body.reason : ''}`);
  ok(u.join() === 'PATCH book_aplus,POST book_aplus_history conflict', `the refused save, then mine kept as 'conflict' (${u})`);
  ok(st.d.history.at(-1).modules[0].pics[0].alt === 'Mine again' && (await page.$eval(alt(1), (e) => e.value)) === 'Saved in the other tab', 'Use the saved one: the page shows theirs');
  ok((await line()) === 'Saved' && (await AP.status(page)) === 'The saved version is open. Yours is in Earlier versions.', `Saved, and the status line says it (${await line()})`);
  await page.fill(alt(1), 'After');
  await AP.saved(page);
  ok(st.d.row.modules[0].pics[0].alt === 'After', 'the next save goes on the saved rev');

  AP.allowList(ok);
  return log.join('\n');
};

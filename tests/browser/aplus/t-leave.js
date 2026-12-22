// v3 stage 3 Part 11a (security M1): leaving A+ Content with changes that are not saved. They are saved first. What cannot
// be saved (the save fails, offline) is asked about: Stay on this page, or Leave without saving. By Back, by a rail link,
// by the browser's Back and by Exit to Books. Closing the tab asks while a change is not saved, and only then.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.context().setOffline(false);
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  await AP.saved(page);
  const alt = '[data-ap-module]:nth-child(1) [data-ap-alt]', saved = () => st.d.row.modules[0].pics[0].alt;
  const at = () => page.evaluate(() => ({ url: location.search, title: document.querySelector('[data-step-title]').textContent }));
  const isAp = (p) => p.title === 'A+ Content' && /&view=aplus$/.test(p.url);
  /** What closing the tab would do now: true when the browser would ask. */
  const asks = () => page.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
  const box = () => page.evaluate(() => { const g = document.querySelector('dialog[data-ap-dialog="leave"]'); return { t: g.querySelector('h2').textContent, x: g.querySelector('#ap-dlg-text').textContent,
    b: [...g.querySelectorAll('.dialog-foot button')].map((b) => `${b.textContent.trim()}:${b.className.includes('btn-primary') ? 'primary' : 'secondary'}`).join(), focus: document.activeElement.textContent.trim(),
    h: Math.min(...[...g.querySelectorAll('.dialog-foot button')].map((b) => b.getBoundingClientRect().height)) }; });
  // By 11's own button, not the browser's Back: 11 is then the step before, and Back stays inside the app. A Back out of
  // the app would open the browser's real question, which stops playwright-cli.
  const back = async () => { await page.click('[data-aplus]'); await AP.title(page, 'A+ Content'); await AP.state(page, 'ready'); await AP.drawn(page); };

  ok(!(await asks()), 'all saved: closing the tab does not ask');

  // A change not sent yet: Back saves it, then leaves, with no question.
  await page.fill(alt, 'Typed, then Back');
  ok(await asks(), 'a change not sent yet: closing the tab asks');
  await page.click('[data-back]');
  await AP.title(page, 'Publish');
  ok(saved() === 'Typed, then Back' && !(await page.$('dialog[data-ap-dialog]')), `Back saves the last change first (${saved()})`);
  ok(!(await asks()), 'on 11: closing the tab does not ask');
  await back();

  // The save fails: Back asks, nothing is lost. Stay keeps the page, its words and Retry.
  globalThis.__modes = { saveFail: 9 };
  await page.fill(alt, 'Not saved yet');
  await AP.saved(page, 'error');
  await page.click('[data-back]');
  const asked = await AP.dialog(page, 'leave').then(() => true, () => false);
  ok(asked && isAp(await at()), `the save fails: Back asks and the page stays (${JSON.stringify(await at())})`);
  if (!asked) { globalThis.__modes = {}; return log.join('\n'); }
  const b = await box();
  ok(b.t === 'Your last changes are not saved' && b.x === 'We couldn’t save them. If you leave this page now, they are lost.', `its words (${b.t} / ${b.x})`);
  ok(b.b === 'Leave without saving:secondary,Stay on this page:primary' && b.focus === 'Stay on this page' && b.h >= 44, `its buttons, 44 px, the focus on Stay (${JSON.stringify(b)})`);
  await page.click('[data-ap-dlg-cancel]');
  await AP.gone(page);
  ok(isAp(await at()) && (await page.inputValue(alt)) === 'Not saved yet' && !!(await page.$('[data-ap-save-retry]')), 'Stay: the page, the words and Retry are there');
  ok(await asks(), 'not saved: closing the tab asks');

  // Escape is Stay. The rail and the browser's Back ask too, and the address stays right.
  await page.click('a[data-step="10"]');
  await AP.dialog(page, 'leave');
  await page.keyboard.press('Escape');
  await AP.gone(page);
  ok(isAp(await at()), 'a rail link asks; Escape stays');
  await page.evaluate(() => history.back());
  await AP.dialog(page, 'leave');
  await page.click('[data-ap-dlg-cancel]');
  await AP.gone(page);
  await page.waitForTimeout(100);
  ok(isAp(await at()), `the browser's Back asks; Stay keeps the address (${JSON.stringify(await at())})`);

  // Offline: the same question with its own words.
  await page.context().setOffline(true);
  await AP.saved(page, 'offline');
  await page.click('.exit-link');
  await AP.dialog(page, 'leave');
  const o = await box();
  ok(o.x === 'You’re offline, so they can’t be saved now. If you leave this page, they are lost.' && isAp(await at()), `offline, Exit to Books: asks with the offline words (${o.x})`);
  await page.click('[data-ap-dlg-cancel]');
  await AP.gone(page);
  await page.context().setOffline(false);
  await AP.saved(page, 'error');

  // The connection is back: leaving saves, with no question.
  globalThis.__modes = {};
  await page.click('[data-back]');
  await AP.title(page, 'Publish');
  ok(saved() === 'Not saved yet' && !(await page.$('dialog[data-ap-dialog]')), `the save works again: Back saves and leaves (${saved()})`);
  await back();

  // Leave without saving: it leaves, and nothing is sent after.
  globalThis.__modes = { saveFail: 9 };
  await page.fill(alt, 'Thrown away');
  await AP.saved(page, 'error');
  await page.click('[data-back]');
  await AP.dialog(page, 'leave');
  globalThis.__modes = {};
  st.writes.length = 0;
  await page.click('[data-ap-dlg-go]');
  await AP.title(page, 'Publish');
  await page.waitForTimeout(900);
  ok(!st.writes.length && saved() === 'Not saved yet' && !(await asks()), `Leave without saving: 11 opens, nothing is sent (${st.writes.length}, ${saved()})`);

  AP.allowList(ok);
  return log.join('\n');
};

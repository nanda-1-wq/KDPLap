// v3 stage 3 Part 11a (security M1): leaving A+ Content when another tab saved first, and while a save is slow. Another tab:
// the question of 99d card 7 comes before the page is left, so "mine" is never lost. A save that takes more than 4 seconds:
// Leave without saving is offered, and what the late answer says never opens a dialog over the next page.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.context().setOffline(false);
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  await AP.saved(page);
  const alt = '[data-ap-module]:nth-child(1) [data-ap-alt]', saved = () => st.d.row.modules[0].pics[0].alt;
  const title = () => page.$eval('[data-step-title]', (e) => e.textContent);
  /** The other tab saves right before this tab's next save. */
  const theirs = (words) => {
    let once = true;
    st.hook = async (name) => {
      if (name !== 'save' || !once) return;
      once = false;
      const row = st.d.row;
      row.modules = JSON.parse(JSON.stringify(row.modules));
      row.modules[0].pics[0].alt = words;
      row.rev += 1;
      row.updated_at = new Date().toISOString();
    };
  };

  // In by 11's own button: the browser's Back below then stays inside the app (see t-leave.js).
  const enter = async () => { await page.click('[data-aplus]'); await AP.title(page, 'A+ Content'); await AP.state(page, 'ready'); await AP.drawn(page); };
  await page.click('[data-back]');
  await AP.title(page, 'Publish');
  await enter();

  // Typed, then Back at once: the save on leaving meets the other tab's.
  theirs('Theirs');
  await page.fill(alt, 'Mine');
  await page.click('[data-back]');
  const asked = await AP.dialog(page, 'conflict').then(() => true, () => false);
  ok(asked && (await title()) === 'A+ Content', `another tab saved first: the page stays and asks which version to keep (${await title()})`);
  if (!asked) return log.join('\n');
  // The browser's Back does not skip the choice.
  await page.evaluate(() => history.back());
  await page.waitForTimeout(300);
  ok((await title()) === 'A+ Content' && !!(await page.$('dialog[data-ap-dialog="conflict"][open]')) && /&view=aplus$/.test(await page.evaluate(() => location.search)), 'the browser’s Back does not skip the choice');
  await page.click('[data-ap-keep-mine]');
  await AP.gone(page);
  await AP.saved(page);
  ok(saved() === 'Mine' && st.d.history.at(-1).modules[0].pics[0].alt === 'Theirs', `Keep mine: mine is saved, theirs is in Earlier versions (${saved()})`);
  await page.click('[data-back]');
  await AP.title(page, 'Publish');
  ok(!(await page.$('dialog[data-ap-dialog]')), 'then Back leaves');
  await enter();

  // A save that hangs: after 4 seconds the writer can leave. Its late answer (the other tab's) opens nothing on 11.
  globalThis.__modes = { saveSlow: 7000 };
  theirs('Theirs again');
  await page.fill(alt, 'Slow');
  await AP.saved(page, 'saving');
  const t0 = Date.now();
  await page.click('[data-back]');
  await AP.dialog(page, 'leave');
  ok(Date.now() - t0 > 3000 && Date.now() - t0 < 5500, `a save that hangs: asked after about 4 s (${Date.now() - t0} ms)`);
  await page.click('[data-ap-dlg-go]');
  await AP.title(page, 'Publish');
  await page.waitForFunction(() => window.kdpAplusPage._debug().save === 'error' || document.querySelector('dialog[open]'), null, { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(400);
  ok(!(await page.$('dialog[open]')) && (await title()) === 'Publish' && saved() === 'Theirs again', `the late answer opens no dialog over 11 (${saved()})`);
  globalThis.__modes = {};
  st.hook = null;

  AP.allowList(ok);
  return log.join('\n');
};

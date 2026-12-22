// STOP 8 pictures of Draft A+ words (v3 stage 3 Part 8; designs 99 and 99d cards 10 to 12, 99c for the wrong form). Not
// checks; never in a sweep. Needs SHOTS (run.sh sets it): tests/browser/shots/aplus/p8-<name>-1440.png and -900.png:
//   99: page (the whole window), button, button-offline, button-none (no story picture)
//   card 10: confirm, confirm-old (an earlier draft), confirm-use (changed while the words waited)
//   card 11: drafting, result (01, all notes), result-2 (02 with its cards), result-left (no words for it), result-err
//            (the snapshot failed), done, versions
//   card 12 and 99c: err-<name>, one per error
const test = async page => {
  const out = [], st = globalThis.__store;
  globalThis.__withFonts = true;
  await page.context().unroute('**/fonts.googleapis.com/**');
  let W = 1440;
  const shot = async (name, el) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(120);
    const path = `${SHOTS}/p8-${name}-${W}.png`;
    if (el) await (await page.$(el)).screenshot({ path, animations: 'disabled' }); else await page.screenshot({ path, animations: 'disabled' });
    out.push(`p8-${name}-${W}.png`);
  };
  const INTRO = '[data-ap-intro]', BOX = '[data-ap-draft-box]', DLG = 'dialog[data-ap-dialog]';
  const good = st.reply;
  for (W of [1440, 900]) {
    globalThis.__modes = {};
    st.reply = good;
    st.d.row = null; st.d.history = [];
    await page.setViewportSize({ width: W, height: 900 });
    await AP.open(page);
    await AP.saved(page);
    await shot('page');
    await shot('button', INTRO);
    await page.context().setOffline(true);
    await page.waitForSelector('[data-ap-draft-why]');
    await shot('button-offline', INTRO);
    await page.context().setOffline(false);
    await page.waitForFunction(() => !document.querySelector('[data-ap-draft-why]'));

    for (const [name, m] of [['not-locked', { status: 409, error: 'positioning_not_locked' }], ['brief', { status: 422, error: 'not_enough_facts', missing: 'brief' }], ['outline', { status: 422, error: 'not_enough_facts', missing: 'outline' }],
      ['month', { status: 429, error: 'monthly_limit' }], ['rate', { status: 429, error: 'rate_limited' }], ['shape', { status: 502, error: 'ai_bad_shape' }], ['ai', { status: 502, error: 'ai_unavailable' }], ['session', { status: 401, error: 'unauthorized' }], ['network', null]]) {
      globalThis.__modes = m ? { genError: m } : { genDown: true };
      await page.click('[data-ap-draft]');
      await page.waitForSelector(`[data-ap-draft-error="${m ? m.error : 'network'}"]`, { timeout: 8000 });
      await page.waitForFunction(() => document.querySelector('[data-ap-draft]').getAttribute('aria-disabled') !== 'true');
      await shot(`err-${name}`, BOX);
    }

    globalThis.__modes = { genSlow: 900 };
    await AP.draft(page, 'working');
    await shot('drafting', BOX);
    await page.waitForSelector('[data-ap-draft-result]');
    globalThis.__modes = { histFail: 1 };
    await shot('result', BOX);
    await page.click('[data-ap-draft-page="1"]');
    await shot('result-2', BOX);
    await page.click('[data-ap-draft-use]');
    await page.waitForSelector('[data-ap-draft-err]:not([hidden])');
    await shot('result-err', BOX);
    await page.fill('[data-ap-module]:nth-child(2) [data-ap-alt]', 'My own alt text');
    await page.click('[data-ap-draft-use]');
    await AP.dialog(page, 'draft-use');
    await shot('confirm-use', DLG);
    await page.click('[data-ap-dlg-go]');
    await page.waitForSelector('[data-ap-draft-done]');
    await AP.saved(page); await AP.drawn(page);
    await shot('done', BOX);
    await shot('done-page');
    await shot('versions', '[data-ap-versions]');
    await page.fill('[data-ap-module]:nth-child(1) [data-ap-alt]', 'Mine');
    await AP.saved(page);
    await AP.open(page);
    await page.click('[data-ap-draft]'); await AP.dialog(page, 'draft');
    await shot('confirm-old', DLG);

    st.d.row = null; st.d.history = [];
    await AP.prep(page, (m) => { m[0].pics[0].alt = 'Mine'; m[2].pics[0].alt = 'Mine'; m[4].pics[0].alt = 'Mine'; });
    st.reply = AP.genReply();
    st.reply.roles.promise = { headline: null, line: null, items: [], alt: null, prompt: null, unsourced: [] };
    await page.click('[data-ap-draft]'); await AP.dialog(page, 'draft');
    await shot('confirm', DLG);
    await shot('confirm-page');
    await page.click('[data-ap-dlg-go]');
    await page.waitForSelector('[data-ap-draft-result]');
    await shot('result-left', BOX);
    await AP.prep(page, (m) => { for (const x of m) x.pics[0].made = { template: 'author', key: 'k' }; });
    await shot('button-none', INTRO);
  }
  return out.join('\n');
};

// v3 stage 1 Part 6 (designs 97, 97b): "Draft from Positioning", "Shorten to 4,000", the kept versions and every AI
// state. An AI text is shown first and placed only with "Use this"; the open text is kept as a version before that,
// and a text that can't be kept means nothing is placed (CLAUDE.md §6).
const test = async page => {
  const { log, ok } = MD.log();
  const st = globalThis.__store, modes = globalThis.__modes;
  const ED = MD.ED, SLOT = '[data-ai-slot="desc"]';
  const inserts = () => st.writes.filter((w) => w.table === 'book_description_versions').map((w) => w.insert);
  const settle = (ms = 1200) => page.waitForTimeout(ms);
  const until = (sel) => page.waitForSelector(sel, { timeout: 4000 }).then(() => true, () => false);
  const draft = async () => { await page.click('[data-ai-btn="draft"]', { force: true }); };   // forced: also pressed while aria-disabled
  const notice = () => MD.txt(page, `${SLOT} [data-ai-notice]`).catch(() => '');
  const level = () => page.$eval(`${SLOT} [data-ai-notice]`, (e) => `${e.dataset.level}:${!!e.querySelector('svg')}`).catch(() => '');
  const MINE = '<p>My own words.</p>';
  await page.setViewportSize({ width: 1440, height: 900 });

  /* ── A. The button, the cost line, working ── */
  await MD.with(page, { description: MINE });
  ok(/^Draft from Positioning AI$/.test(await MD.txt(page, '[data-ai-btn="draft"]').catch(() => '')), 'the button: Draft from Positioning AI');
  const costs = await MD.all(page, '[data-ai-cost]').catch(() => []);
  ok(costs.length === 3 && costs.every((c) => c === '1 AI call, about $0.01, counted in Settings'), `the cost line under each button: ${costs.join(' | ')}`);
  modes.genSlow = 900;
  await draft();
  ok(await page.$eval('[data-ai-btn="draft"]', (b) => b.getAttribute('aria-disabled') === 'true' && b.getAttribute('aria-busy') === 'true' && /Writing/.test(b.textContent)).catch(() => false), 'working: the button says so and is off');
  ok(/Writing/.test(await page.$eval(`${SLOT}`, (e) => e.textContent).catch(() => '')), 'working: said to a screen reader');
  await draft();
  await page.click(ED);
  await MD.toEnd(page);
  await page.keyboard.type(' And more.');
  ok(await until('[data-ai-result="desc"]'), 'the result card');
  ok(st.gen.length === 1 && JSON.stringify(st.gen[0]) === JSON.stringify({ stage: 'meta_description', bookId: MD.MB }), `one call, only stage and bookId: ${JSON.stringify(st.gen)}`);
  ok(await page.evaluate(() => document.activeElement.dataset.f) === 'description', 'the author was typing: the focus stays');
  modes.genSlow = 0;

  /* ── B. The result: nothing is placed on its own ── */
  ok(/My own words\. And more\./.test(await page.$eval(ED, (e) => e.textContent)) && inserts().length === 0, 'the box did not change, no version yet');
  ok(await page.$eval('[data-ai-html]', (e) => !!e.querySelector('h4') && e.querySelectorAll('li').length === 2 && !e.isContentEditable).catch(() => false), 'the draft is shown with its form');
  ok(/Verify: no source/.test(await MD.txt(page, '[data-ai-unsourced]').catch(() => '')) && /70/.test(await MD.txt(page, '[data-ai-unsourced]').catch(() => '')), 'its numbers with no source');
  const angles = await MD.all(page, '[data-ai-angles] li');
  ok(/New ideas to check/.test(await MD.txt(page, '[data-ai-angles]').catch(() => '')) && angles.join('|') === 'A plan for parents of small children|Study on the train to work', `New ideas to check: ${angles}`);
  ok(await page.$('[data-ai-angles] button') === null, 'the ideas are text, no buttons');
  ok((await MD.all(page, '[data-ai-result="desc"] button')).join('|') === 'Use this|Try again|Close', 'Use this, Try again, Close');

  /* ── C. Use this: the open text first, then the AI text, then the box ── */
  await page.click('[data-ai-use]');
  ok(await until('[data-kept]'), '"Your earlier text is kept"');
  let v = inserts();
  ok(v.length === 2 && v[0].source === 'manual' && v[0].body === '<p>My own words. And more.</p>' && v[1].source === 'ai_draft' && v[1].body === st.ai6.meta_description.html, `versions: ${v.map((x) => x.source)}`);
  ok(await page.$eval(ED, (e) => /Study in ten minutes a day/.test(e.textContent) && e.contentEditable === 'true').catch(() => false), 'the draft is in the box');
  ok(await page.$('[data-ai-result="desc"]') === null, 'the result card closed');
  ok(/^Your earlier text is kept\.? Put it back$/.test(await MD.txt(page, '[data-kept]').catch(() => '')), `strip: "${await MD.txt(page, '[data-kept]').catch(() => '')}"`);
  ok(await page.evaluate(() => document.activeElement.dataset.f) === 'description', 'the focus is in the box');
  await settle();
  ok(st.meta.description === st.ai6.meta_description.html && JSON.stringify(st.meta.unsourced) === '["70"]', 'saved: the draft and its unsourced numbers');
  ok(/70/.test(await MD.txt(page, '[data-unsourced]')), 'Verify: no source under the box');

  /* ── D. Put it back, after an edit: the edited text is kept too ── */
  await page.click(ED);
  await MD.toEnd(page);
  await page.keyboard.type(' edited');
  await page.click('[data-put-back]');
  await page.waitForFunction(() => /My own words\. And more\./.test(document.querySelector('[data-f="description"]').textContent), null, { timeout: 3000 }).catch(() => {});
  ok(await page.$eval(ED, (e) => e.textContent === 'My own words. And more.').catch(() => false), 'Put it back: the earlier text');
  v = inserts();
  ok(v.length === 3 && v[2].source === 'manual' && /edited/.test(v[2].body), 'the text it replaced is kept first');
  await settle();
  ok(st.meta.description === '<p>My own words. And more.</p>' && st.meta.unsourced.length === 0, 'saved; its own numbers list');
  ok(await page.$('[data-kept]') !== null, 'the replaced text can be put back too');
  await page.click('[data-put-back]');
  await page.waitForFunction(() => /edited/.test(document.querySelector('[data-f="description"]').textContent), null, { timeout: 3000 }).catch(() => {});
  ok(/edited/.test(await page.$eval(ED, (e) => e.textContent)) && /70/.test(await MD.txt(page, '[data-unsourced]')), 'and back again, with its numbers');

  /* ── E. A version that can't be saved: nothing is placed ── */
  st.versions = []; st.writes = [];
  await MD.with(page, { description: MINE, unsourced: [] });
  await draft(); await until('[data-ai-result="desc"]');
  modes.verFail = 1;
  await page.click('[data-ai-use]');
  await settle(500);
  ok(await page.$eval(ED, (e) => e.textContent === 'My own words.' && e.contentEditable === 'true').catch(() => false) && await page.$('[data-ai-result="desc"]') !== null, 'the open text could not be kept: the box is as it was');
  ok(/We couldn.t keep your text, so nothing changed/.test(await MD.txt(page, '[data-ai-result="desc"] [role="alert"]').catch(() => '')), 'and it says so');
  await page.click('[data-ai-use]');
  ok(await until('[data-kept]'), 'again: placed');
  ok(st.versions.map((x) => x.source).join() === 'manual,ai_draft', `kept once each: ${st.versions.map((x) => x.source)}`);

  /* ── F. An empty box: nothing to keep, no strip. The same text is not kept twice ── */
  st.versions = []; st.writes = [];
  await MD.with(page, { description: '', unsourced: [] });
  await draft(); await until('[data-ai-result="desc"]');
  await page.click('[data-ai-use]');
  await page.waitForFunction(() => /Study in ten/.test(document.querySelector('[data-f="description"]').textContent), null, { timeout: 3000 }).catch(() => {});
  ok(inserts().map((x) => x.source).join() === 'ai_draft' && await page.$('[data-kept]') === null, 'an empty box: only the AI version, no strip');

  /* ── G. Leaving 10 keeps a changed text as a manual version, once ── */
  await settle();
  await page.click('[data-step="9"]');
  await settle(600);
  ok(inserts().length === 1, 'not changed since the last version: leaving adds none');
  await MD.open(page); await MD.ready(page); await settle(200);
  await page.click(ED);
  await MD.toEnd(page);
  await page.keyboard.type(' mine');
  await page.click('[data-step="9"]');
  await settle(800);
  ok(inserts().length === 2 && inserts()[1].source === 'manual' && / mine/.test(inserts()[1].body) && / mine/.test(st.meta.description), 'changed: leaving saves it and keeps it as manual');

  /* ── H. After a reload the earlier text is still offered, until the text is changed ── */
  st.writes = [];
  st.versions = [{ id: 'v1', body: MINE, source: 'manual', created_at: new Date(Date.now() - 5000).toISOString() }, { id: 'v2', body: '<p>AI text</p>', source: 'ai_draft', created_at: new Date().toISOString() }];
  await MD.with(page, { description: '<p>AI text</p>' });
  ok(await page.$('[data-kept]') !== null, 'reload right after a draft: the strip is there');
  await page.click('[data-put-back]');
  await page.waitForFunction(() => /My own/.test(document.querySelector('[data-f="description"]').textContent), null, { timeout: 3000 }).catch(() => {});
  ok(await page.$eval(ED, (e) => e.textContent) === 'My own words.' && inserts().length === 0, 'put back; the AI text was a version already');

  /* ── I. Shorten: only over 4,000, from the saved text ── */
  st.versions = []; st.writes = []; st.gen = [];
  const long = `<p>${'abcd '.repeat(850)}</p>`.replace(' </p>', '</p>');
  await MD.with(page, { description: long });
  await page.click(ED);
  await MD.toEnd(page);
  await page.keyboard.type(' last');
  await page.click('[data-ai-btn="shorten"]');
  ok(await until('[data-ai-result="desc"]'), 'the shorter text is shown');
  ok(st.gen.length === 1 && st.gen[0].stage === 'meta_shorten' && Object.keys(st.gen[0]).length === 2, 'meta_shorten, only the bookId');
  ok(/ last<\/p>$/.test(st.meta.description), 'the open text was saved before the call');
  ok(await page.$('[data-ai-angles]') === null, 'no New ideas for Shorten');
  await page.click('[data-ai-use]');
  await until('[data-kept]');
  ok(st.versions.map((x) => x.source).join() === 'manual,ai_shorten' && await page.$('[data-ai-btn="shorten"]') === null, 'kept, placed as ai_shorten, the Shorten button is gone');
  // Edit myself: the box
  await MD.with(page, { description: long });
  await page.click('[data-edit-myself]');
  ok(await page.evaluate(() => document.activeElement.dataset.f) === 'description', 'Edit myself goes to the box');
  // a save that failed: no call, and it says why
  st.gen = []; modes.patchFail = 5;
  await page.keyboard.type('y');
  await page.click('[data-ai-btn="shorten"]');
  await settle(600);
  ok(st.gen.length === 0 && /not saved yet/.test(await notice()), `not saved: no AI call (${await notice()})`);
  modes.patchFail = 0;
  await page.evaluate(() => window.kdpBookSteps[10].retrySave());
  await settle(500);

  /* ── J. Every error: what happened, what to do ── */
  st.versions = [];
  await MD.with(page, { description: MINE });
  const fails = [
    [{ code: 'not_enough_facts', missing: 'brief' }, 'amber', /01 Brief/, '1', 'Open 01'],
    [{ code: 'not_enough_facts', missing: 'research' }, 'amber', /02 Research/, '2', 'Open 02'],
    [{ code: 'positioning_not_locked' }, 'amber', /[Ll]ock your Positioning/, '3', 'Open 03'],
    [{ code: 'ai_bad_shape' }, 'amber', /The AI answer came back in the wrong form Nothing was changed and the call was not counted\./, null, 'Try again'],
    [{ code: 'ai_unavailable' }, 'red', /The AI service is not answering Nothing was counted\. Try again in a few minutes, or write it yourself\./, null, 'Try again'],
    [{ code: 'ai_declined' }, 'red', /The AI service is not answering/, null, 'Try again'],
    [{ code: 'rate_limited' }, 'amber', /Wait a minute/, null, 'Try again'],
    [{ code: 'monthly_limit' }, 'amber', /You have used this month’s AI allowance\. It resets on \w+ 1\./, null, null],
  ];
  for (const [f, lv, words, go, btn] of fails) {
    modes.genFail = f;
    await page.click('[data-ai-btn="draft"]');
    await until(`${SLOT} [data-ai-notice][data-code="${f.code}"]`);
    const t = await notice(), b = await MD.all(page, `${SLOT} [data-ai-notice] button`);
    const goes = await page.$$eval(`${SLOT} [data-ai-notice] [data-go]`, (a) => a.map((x) => x.dataset.go)).catch(() => []);
    ok(words.test(t) && await level() === `${lv}:true` && b.join() === (btn || '') && goes.join() === (go || ''), `${f.code} ${f.missing || ''}: ${await level()} "${t}"`);
    await page.evaluate(() => document.querySelector('[data-ai-slot="desc"] [data-ai-notice]').remove());
  }
  ok(await page.$eval(ED, (e) => e.textContent) === 'My own words.' && st.versions.length === 0, 'no error changed the text');
  modes.genFail = null; modes.genNet = true;
  await draft(); await until(`${SLOT} [data-code="network"]`);
  ok(/We couldn.t reach NicheInk/.test(await notice()), `no connection: ${await notice()}`);
  modes.genNet = false;
  await page.click(`${SLOT} [data-ai-notice] button`);
  ok(await until('[data-ai-result="desc"]') && await page.$(`${SLOT} [data-ai-notice]`) === null, 'Try again: the result, the error is gone');
  ok(await page.evaluate(() => !!document.activeElement.closest('[data-ai-result="desc"]')), 'and the focus is on the result');
  await page.click('[data-ai-close]');
  ok(await page.$('[data-ai-result="desc"]') === null && await page.evaluate(() => document.activeElement.dataset.aiBtn) === 'draft', 'Close: the card is gone, the focus is on the button');
  // a reply of the wrong form that passed the server: not drawn
  st.ai6.meta_description = { html: '<img src=x onerror="window.__xss=1">', unsourced: 'x', angles: [{}] };
  await draft();
  ok(await until(`${SLOT} [data-code="ai_bad_shape"]`) && !(await page.evaluate(() => window.__xss)), 'an empty or wrong reply: the wrong form');
  // L2: a hostile angle is words
  st.ai6.meta_description = { html: '<p>Fine</p>', unsourced: [], angles: ['<img src=x onerror="window.__xss=1">'] };
  await draft(); await until('[data-ai-result="desc"]');
  ok((await MD.all(page, '[data-ai-angles] li'))[0] === '<img src=x onerror="window.__xss=1">' && await page.$('[data-ai-angles] img') === null, 'an angle is drawn as text only');
  await page.click('[data-ai-close]');

  /* ── K. Offline: the three buttons are off, and back ── */
  st.gen = [];
  await page.context().setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  ok(await page.$$eval('[data-ai-btn]', (a) => a.length === 3 && a.every((b) => b.getAttribute('aria-disabled') === 'true')), 'offline: all three buttons are off');
  ok((await MD.all(page, '[data-ai-offline]')).every((t) => /You are offline/.test(t)) && (await page.$$('[data-ai-offline] svg')).length === 3, 'and each says why');
  await draft();
  ok(st.gen.length === 0 && await page.$eval('[data-ai-btn="draft"]', (b) => b.getAttribute('aria-busy') !== 'true'), 'no call');
  await page.context().setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  ok(await page.$$eval('[data-ai-btn]', (a) => a.every((b) => b.getAttribute('aria-disabled') !== 'true')) && await page.$('[data-ai-offline]') === null, 'online: on again');

  /* ── L. The step left while the AI writes: the result waits there ── */
  st.ai6.meta_description = { html: '<p>Late</p>', unsourced: [], angles: [] };
  modes.genSlow = 700;
  await draft();
  await page.click('[data-step="9"]');
  await settle(1000);
  await page.click('[data-step="10"]');
  await MD.ready(page);
  ok(await until('[data-ai-result="desc"]') && st.gen.length === 1, 'the paid answer is still there on coming back');
  modes.genSlow = 0;

  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

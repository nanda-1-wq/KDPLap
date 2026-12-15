// v3 stage 1 Part 8a (A2): 04 Title while 10 Metadata is locked. "Generate 10 options" and "More ideas" are
// off (disabled, not hidden) with the lock note beside them, and no AI call can start from 04: not by the
// button, not by "Try again", not when 10 was locked in another tab after 04 opened.
// Run: tests/browser/run.sh metadata t-title-ai.js
const test = async page => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { log, ok } = MD.log();
  await setup(page);
  const st = globalThis.__store;
  const GEN = '[data-generate]', NOTE = '[data-gen] [data-locked-10]';
  const WORDS = 'Locked in 10 Metadata. Unlock it there to change the title or subtitle. Open 10 Metadata';
  // title_options GET: the shared mock answers []; options are added here when a run needs them.
  let options = [];
  await page.context().route('**/rest/v1/title_options?*', (r) => r.fulfill({ status: 200, contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(options) }));
  const gens = () => st.gen.filter((g) => g && g.stage === 'title_ideas').length;
  const lock = (on) => { st.meta.locked_at = on ? new Date().toISOString() : null; };
  const open4 = async () => {
    await MD.open(page, 4, 'Title');
    await page.waitForSelector('.ttl-empty, .ttl-options', { timeout: 8000 });
  };

  await MD.with(page, { ...MD.FULL });

  /* ── Not locked: as before ── */
  await open4();
  ok(await page.$eval(GEN, (b) => !b.disabled && b.innerText.trim() === 'Generate 10 options') && !(await page.$(NOTE)), 'not locked: Generate 10 options is on, no lock note');

  /* ── Locked in another tab while 04 is open ── */
  lock(true);
  await page.click(GEN);
  ok(await MD.until(page, NOTE), 'locked in another tab: pressing Generate shows the lock');
  await page.waitForTimeout(300);
  ok(gens() === 0, `and no AI call goes out (${gens()})`);
  ok(await page.$eval(GEN, (b) => b.disabled) && !(await page.$('.ttl-working')), 'the button is off, nothing is "working"');
  ok(await page.$('[data-your] [data-locked-10]') !== null && await page.$eval('#ttlTitle', (e) => e.readOnly), 'and "Your title" shows the lock too');
  ok((await MD.focused(page)) !== 'BODY', `the focus is not lost (${await MD.focused(page)})`);

  /* ── Opened while locked, no options yet ── */
  await open4();
  ok(await page.$eval(GEN, (b) => b.disabled && b.offsetParent !== null && b.innerText.trim() === 'Generate 10 options'), 'opened locked: the button is there, and off');
  ok((await MD.txt(page, NOTE).catch(() => '')) === WORDS, `the lock note of "Your title" beside it (${await MD.txt(page, NOTE).catch(() => '')})`);
  ok((await MD.txt(page, '[data-your] [data-locked-10]')) === WORDS, 'the two notes use the same words');
  ok(((await page.$eval(`${NOTE} a`, (a) => a.getAttribute('href')).catch(() => '')) || '').endsWith(`?id=${MB}&step=10`), 'with the link to 10 of this book');
  ok(await page.$eval(GEN, (b) => (b.getAttribute('aria-describedby') || '').split(' ').some((id) => /Locked in 10 Metadata/.test((document.getElementById(id) || {}).innerText || ''))), 'the button is described by the note');
  ok(await page.evaluate(() => { const ids = [...document.querySelectorAll('[id]')].map((e) => e.id); return new Set(ids).size === ids.length; }), 'no id twice on the page');
  ok(!/Generate 10 options, or type your own title/.test(await MD.txt(page, '[data-options]')), `the empty state does not send you to a button that is off (${await MD.txt(page, '[data-options]')})`);
  await MD.shot(page, 'p8-04-locked-1440', log);
  ok(await MD.noScroll(page), 'no sideways scroll');
  await page.$eval(GEN, (b) => { b.disabled = false; b.click(); });
  await page.waitForTimeout(300);
  ok(gens() === 0, 'a click that gets through still sends nothing');

  /* ── "Try again" after a failed call, then locked ── */
  lock(false);
  await open4();
  globalThis.__modes.genFail = { code: 'ai_unavailable' };
  await page.click(GEN);
  ok(await MD.until(page, '[data-generate-retry]'), 'not locked: a failed call offers Try again');
  const before = gens();
  lock(true);
  await page.click('[data-generate-retry]');
  ok(await MD.until(page, NOTE), 'Try again after the lock: shows the lock');
  await page.waitForTimeout(300);
  ok(gens() === before && !(await page.$('[data-generate-retry]')), `no second call, and no Try again that can never work (${gens()})`);
  delete globalThis.__modes.genFail;

  /* ── With options: "More ideas" ── */
  options = [1, 2].map((n) => ({ id: `0000000${n}-0000-4000-8000-000000000000`, title: `Study Idea ${n}`, subtitle: 'Small steps', keywords: [], unsourced: [], reason: null, shortlisted: false, created_at: new Date().toISOString() }));
  await open4();
  ok(await page.$eval(GEN, (b) => b.disabled && b.innerText.trim() === 'More ideas') && (await MD.txt(page, NOTE).catch(() => '')) === WORDS, 'with options: More ideas is off, with the note');

  /* ── Unlocked again ── */
  lock(false);
  await open4();
  ok(await page.$eval(GEN, (b) => !b.disabled) && !(await page.$(NOTE)), 'unlocked: on again, no note');
  ok(MD.mockErrors().filter((c) => !/ERR generate body/.test(c)).length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

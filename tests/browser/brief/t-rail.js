// PRODUCE gate 2 G5 (design 95, rules 2 and 4): 01 with the rail. The notes of 01 to 05 on hover and for screen
// readers, the hover title follows a save, and the rail or panel choice is one choice for every book.
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (cond, msg) => log.push(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
  const KEY = 'nicheink.steps.panel';
  const open = async (book, step) => {
    await page.goto(`http://127.0.0.1:5500/app/book.html?id=${book}&step=${step}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('a[data-step="5"]', { timeout: 10000 });
    await page.waitForTimeout(150);
  };
  const row = (n) => page.$eval(`a[data-step="${n}"]`, (a) => [a.getAttribute('title'), a.getAttribute('aria-label')]);
  const same = async (n, want) => { const r = await row(n); ok(r[0] === want && r[1] === want, `rail: "${want}" (${JSON.stringify(r)})`); };
  const rail = () => page.$eval('.book-layout', (e) => e.classList.contains('is-rail'));
  const press = async () => { if (await page.isVisible('[data-rail-toggle]')) await page.click('[data-rail-toggle]'); };
  await page.setViewportSize({ width: 1287, height: 728 });
  await open(B3, 1);
  await page.evaluate((k) => localStorage.removeItem(k), KEY);
  await open(B3, 1);

  ok(await rail(), '01 opens with the rail');
  await same(1, '01 Brief, fill the target reader and the reader problem');
  await same(2, '02 Research, needs 3 competitors and 1 source');
  await same(3, '03 Positioning, add 5 required cards');
  await same(4, '04 Title, pick a title');
  await same(5, '05 Outline, make an outline');
  ok((await page.$eval('[data-next-note]', (e) => e.textContent)) === 'Fill the target reader and the reader problem', 'the note of the open step stays next to Next (rule 3)');
  await page.fill('#bf-target_reader', READER);
  await page.fill('#bf-reader_problem', PROBLEM);
  await page.waitForTimeout(1300);
  await same(1, '01 Brief, done');

  /* One choice for every book. */
  await press();
  ok(!(await rail()), 'the button opens the panel on 01');
  ok((await page.$eval('a[data-step="2"]', (a) => a.innerText)).includes('Needs 3 competitors and 1 source'), 'the panel shows the note in words');
  await open(B1, 2);
  ok(!(await rail()), 'another book, another step: the panel is open');
  await press();
  await open(B2, 1);
  ok(await rail(), 'folded there: a third book opens with the rail');
  await page.evaluate((k) => localStorage.removeItem(k), KEY);
  const bad = globalThis.__store.calls.filter((c) => c.startsWith('ERR'));
  if (bad.length) log.push('FAIL mock error: ' + bad.join(' | '));
  return log.join('\n');
};

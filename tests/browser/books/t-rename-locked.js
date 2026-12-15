// v3 stage 1 Part 8a (A1): "Rename book" on the Books page while 10 Metadata of that book is locked.
// The database refuses the new title (0042: P0001 metadata_locked, the hint is the book id). The dialog
// says why, in the words of the 04 lock note, with the link to 10. Any other failure keeps its own words.
// Run: tests/browser/run.sh books t-rename-locked.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => E11.check(out, name, !!cond, got);
  await page.setViewportSize({ width: 1440, height: 900 });
  const S = () => globalThis.__store;
  const ERR = 'dialog[open] [data-error]';
  const T = (sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
  // The refusal as PostgREST sends it, the 500 and the plain save; every other call goes to the shared mock.
  let answer = 'locked';
  const patches = [];
  await page.context().route('**/rest/v1/books?*', (r) => {
    if (r.request().method() !== 'PATCH') return r.fallback();
    const b = JSON.parse(r.request().postData());
    patches.push(b);
    const json = (status, body) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (answer === 'locked') return json(400, { code: 'P0001', message: 'metadata_locked', details: 'The title, subtitle and pen name of "Chair Yoga for Seniors Over 60" are locked in 10 Metadata. Unlock them there first.', hint: E11.B1 });
    if (answer === 'down') return json(500, { message: 'mock: books down' });
    return json(200, [{ id: E11.B1, title: b.title, updated_at: new Date().toISOString() }]);
  });
  const openRename = async () => {
    await page.click(`[data-book-menu="${E11.B1}"]`);
    await page.click('#bookMenu [data-action="rename"]');
    await page.waitForSelector('dialog[open] #rnInput');
  };
  const save = async (title) => {
    await page.fill('#rnInput', title);
    await page.click('dialog[open] [data-save]');
  };

  await page.goto(`${E11.base}/app/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(`[data-book-menu="${E11.B1}"]`, { timeout: 8000 });

  // STOP 8a, finding 4: the line under the heading never promises step 04 while 10 is locked.
  const HEAD = 'dialog[open] .dialog-head';
  const STEP04 = 'You can change it again in step 04';
  const LOCKED = 'Locked in 10 Metadata. Unlock it there to change the title or subtitle. Open 10 Metadata';
  await openRename();
  ok('not locked as far as the page knows: the line about step 04', (await T(HEAD)).includes(STEP04), await T(HEAD));
  await save('A Title Nobody Locked');
  await page.waitForSelector(`${ERR}:not([hidden])`, { timeout: 5000 });
  const said = await T(ERR);
  ok('the real reason: the title is locked in 10 Metadata', /^The title is locked in 10 Metadata, so your change was not saved\./.test(said), said);
  ok('the words of the 04 lock note', said.includes('Unlock it there to change the title or subtitle. Open 10 Metadata'), said);
  ok('not "Check your connection"', !/connection/.test(said), said);
  const headSays = await T(HEAD);
  ok('after the refusal the line shows the lock words, not step 04', headSays.includes(LOCKED) && !headSays.includes(STEP04), headSays);
  const href = await page.$eval(`${ERR} a`, (a) => a.getAttribute('href')).catch(() => '');
  ok('the link opens 10 of this book', href === `book.html?id=${E11.B1}&step=10`, href);
  ok('it is an alert with an icon', await page.$eval(ERR, (e) => e.getAttribute('role') === 'alert' && !!e.querySelector('svg')));
  ok('the link has the size of the other alert links and a 44 px high target', await page.$eval(`${ERR} a`, (a) => a.getBoundingClientRect().height >= 44).catch(() => false), await page.$eval(`${ERR} a`, (a) => a.getBoundingClientRect().height).catch(() => 0));
  ok('the dialog stays, the typed title too, the field has the focus', await page.inputValue('#rnInput') === 'A Title Nobody Locked' && await page.evaluate(() => document.activeElement.id === 'rnInput'));
  await page.screenshot({ path: `${SHOTS}/p8-rename-locked-1440.png`, timeout: 10000 }).catch(() => out.push('shot timeout'));

  // The keyboard: Tab from the field reaches the link, Escape closes, the focus goes back to the card's button.
  await page.keyboard.press('Tab');
  ok('Tab goes from the field to the link', await page.evaluate(() => document.activeElement.textContent === 'Open 10 Metadata'));
  await page.keyboard.press('Escape');
  ok('Escape closes, the focus is back on the menu button', await page.waitForFunction((id) => !document.querySelector('dialog[open]') && document.activeElement.dataset.bookMenu === id, E11.B1, { timeout: 3000 }).then(() => true, () => false));
  ok('the card keeps the saved title', (await T(`.book-card:has([data-book-menu="${E11.B1}"]) .book-title`)).startsWith('Chair Yoga for Seniors Over 60'));

  // Another failure, then a save that works.
  answer = 'down';
  await openRename();
  ok('opened again: no old message', await page.$eval(ERR, (e) => e.hidden));
  ok('opened again: the lock words stay', (await T(HEAD)).includes(LOCKED) && !(await T(HEAD)).includes(STEP04), await T(HEAD));
  await save('Another Title');
  await page.waitForSelector(`${ERR}:not([hidden])`, { timeout: 5000 });
  ok('a server failure keeps "Check your connection", with no link', /Check your connection/.test(await T(ERR)) && !(await page.$(`${ERR} a`)), await T(ERR));
  answer = 'ok';
  await page.click('dialog[open] [data-save]');
  ok('an unlocked book still renames', await page.waitForFunction((id) => !document.querySelector('dialog[open]') && document.querySelector(`.book-card:has([data-book-menu="${id}"]) .book-title`).textContent.includes('Another Title'), E11.B1, { timeout: 4000 }).then(() => true, () => false));
  ok('each try sent the title only', patches.length === 3 && patches.every((p) => Object.keys(p).join() === 'title'), patches);
  await openRename();
  ok('a rename that worked means 10 is open: the line about step 04 is back', (await T(HEAD)).includes(STEP04) && !(await T(HEAD)).includes('Locked'), await T(HEAD));
  await page.keyboard.press('Escape');

  // The Books list says 10 is locked: the lock words are there from the start, before any save.
  const asked = page.waitForRequest((r) => r.method() === 'GET' && r.url().includes('/rest/v1/books?'), { timeout: 8000 });
  S().books.find((b) => b.id === E11.B1).book_metadata = { locked_at: '2026-12-15T10:00:00Z' };
  await page.reload({ waitUntil: 'domcontentloaded' });
  ok('the Books list reads the lock', /book_metadata\(locked_at\)/.test(decodeURIComponent((await asked).url()).replace(/\s+/g, '')), (await asked).url().slice(-160));
  await page.waitForSelector(`[data-book-menu="${E11.B1}"]`, { timeout: 8000 });
  await openRename();
  ok('locked from the start: the lock words, not step 04', (await T(HEAD)).includes(LOCKED) && !(await T(HEAD)).includes(STEP04), await T(HEAD));
  ok('the field is described by the lock words', await page.$eval('#rnInput', (i) => (i.getAttribute('aria-describedby') || '').split(' ').some((id) => /Locked in 10 Metadata/.test((document.getElementById(id) || {}).textContent || ''))));
  ok('its link opens 10 and is 44 px high', await page.$eval(`${HEAD} a`, (a, want) => a.getAttribute('href') === want && a.getBoundingClientRect().height >= 44, `book.html?id=${E11.B1}&step=10`).catch(() => false));
  await page.screenshot({ path: `${SHOTS}/p8-rename-known-locked-1440.png`, timeout: 10000 }).catch(() => out.push('shot timeout'));
  await page.keyboard.press('Escape');
  return out.join('\n');
};

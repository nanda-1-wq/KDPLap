// v3 stage 1 Part 7: Finish Metadata, the lock dialog, the Done state and Unlock (plan D1 to D4, design 97b).
const test = async page => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { log, ok } = MD.log();
  await setup(page);
  const st = globalThis.__store, modes = globalThis.__modes;
  const RD = '.meta-side [aria-labelledby="meta-h-rd"]';
  const DLG = '[data-lock-dialog]';
  const finishes = () => st.calls.filter((c) => c === 'POST /rest/v1/rpc/finish_metadata').length;
  const left = () => MD.all(page, '[data-finish-left] [data-left]').catch(() => []);
  const off = () => page.$eval('[data-finish]', (b) => b.getAttribute('aria-disabled') === 'true').catch(() => null);

  /* ── A. Off, and it names what is left ── */
  await MD.open(page);
  await MD.ready(page);
  ok(await page.$(`${RD} [data-finish]`) !== null, 'Finish Metadata is in the Ready card');
  ok(await page.$eval(`${RD}`, (c) => { const b = c.querySelector('[data-finish]'), l = c.querySelector('[data-ready]'); return !!(l.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); }).catch(() => false), 'under the list');
  ok((await MD.txt(page, '[data-finish]').catch(() => '')) === 'Finish Metadata', 'its words');
  ok(await off() === true && await page.$eval('[data-finish]', (b) => !b.disabled), 'off, but it can have the focus');
  const a = await left();
  ok(JSON.stringify(a) === JSON.stringify(['Write the description', 'Add at least 1 category', 'Answer the question about explicit images or title', 'Choose the publishing rights', 'Answer the AI question', 'Choose the ISBN for the paperback']), `what is left (${JSON.stringify(a)})`);
  ok(await page.$eval('[data-finish]', (b) => document.getElementById(b.getAttribute('aria-describedby')) === document.querySelector('[data-finish-left]')).catch(() => false), 'the button is described by that list');
  await page.click('[data-finish]', { force: true });
  ok(!(await page.$(`${DLG}[open]`)) && finishes() === 0, 'pressing it does nothing');
  const jumps = { description_empty: 'description', categories: 'meta-cat', explicit: 'meta-explicit', rights: 'meta-rights', ai_used: 'meta-ai_used', isbn_choice: 'meta-isbn_choice' };
  for (const [code, want] of Object.entries(jumps)) {
    await page.click(`[data-left="${code}"]`).catch(() => {});
    const got = await page.evaluate(() => { const e = document.activeElement; return e.name || e.id || e.dataset.f; });
    ok(got === want, `"${code}" goes to its field (${got})`);
  }
  ok(await page.$$eval('[data-left]', (l) => l.length && l.every((b) => b.getBoundingClientRect().height >= 44)).catch(() => false), 'each is 44 px high');

  /* Several things in one row of the list: each has its own line and its own field. */
  await MD.with(page, { ...MD.FULL, author_last: null, ai_used: 'yes', ai_text: 'some', ai_images: null, ai_translations: 'none', ai_tools: null });
  ok(JSON.stringify(await left()) === JSON.stringify(['Add the last name of the author', 'Answer the AI question for images', 'Name the AI tools you used']), `two missing in one row are two lines (${JSON.stringify(await left())})`);
  await page.click('[data-left="ai_tools"]').catch(() => {});
  ok(await MD.focused(page) === 'meta-ai_tools', 'the second one goes to its own field');

  /* Stricter than SQL: a sales word is red here, and 0042 can't see it. */
  await MD.with(page, { ...MD.FULL, ai_text: null, ai_translations: null, keywords: ['bestseller study book', '', '', '', '', '', ''] });
  ok(await off() === true, 'a red keyword keeps it off');
  const red = await left();
  ok(red.length === 1 && /^Keywords: /.test(red[0]), `and it is named (${JSON.stringify(red)})`);
  await page.click('[data-left]').catch(() => {});
  ok(await MD.focused(page) === 'meta-kw-0', 'and goes to the box to fix');

  /* ── B. On ── */
  await MD.with(page, { ...MD.FULL });
  ok(await off() === false && (await left()).length === 0, 'everything done: on, no list');
  await page.evaluate(() => { const e = document.querySelector('[data-f="description"]'); e.focus(); });
  await MD.toEnd(page);
  await page.keyboard.type(' Start tonight.');
  ok(await off() === false, 'still on while a change waits');

  /* ── C. The lock dialog (97b, D4) ── */
  const before = st.versions.length;   // the first Lock and continue keeps the waiting text as a version, also when the lock fails
  // The closed rail: 10 says ", done" and has its check (the panel's "1 of 2 done" is in t-shell.js).
  const railDone = () => page.$eval('[data-step="10"]', (a) => a.getAttribute('aria-label') === '10 Metadata, done' && a.classList.contains('is-done') && !!a.querySelector('.step-mark svg')).catch(() => false);
  await page.click('[data-finish]');
  ok(await MD.until(page, `${DLG}[open]`), 'the lock dialog opens');
  const d = await MD.txt(page, DLG).catch(() => '');
  ok(/^Lock the title and finish Metadata\?/.test(d), `its title (${d.slice(0, 60)})`);
  ok(d.includes('Title: Micro Study Habits for Busy Adult Learners') && d.includes('Subtitle: Ten-minute routines that fit a full workday') && d.includes('Author: Adnan Haroun'), 'what it locks');
  ok(d.includes('KDP checks these against your cover and title page. If you unlock and change them later, the cover and Print PDF go out of date and need exporting again.'), 'the D4 words');
  ok(!/unlock them later/.test(d), 'not the 97b words that D4 replaced');
  ok(/Keep editing Lock and continue$/.test(d) && await page.$(`${DLG} [data-lock-go] svg`) !== null, 'Keep editing, Lock and continue with its lock');
  ok(await MD.focused(page) === 'data-lock-keep', `the focus starts on Keep editing (${await MD.focused(page)})`);
  ok(await page.$eval(DLG, (e) => e.getAttribute('aria-labelledby') === 'mlTitle' && e.getAttribute('aria-describedby') === 'mlDesc').catch(() => false), 'named and described for a screen reader');
  await page.keyboard.press('Shift+Tab');
  ok(await MD.focused(page) === 'data-lock-go', 'Tab stays in the dialog');
  await page.keyboard.press('Escape');
  ok(!(await page.$(`${DLG}[open]`)) && await MD.focused(page) === 'data-finish' && finishes() === 0, 'Esc closes it, nothing locked, the focus is back');

  /* A failed lock says so, and stays open. */
  await page.click('[data-finish]');
  modes.finishFail = 1;
  await page.click('[data-lock-go]');
  ok(await MD.until(page, `${DLG} [data-error]:not([hidden])`) && /couldn’t finish Metadata/.test(await MD.txt(page, `${DLG} [data-error]`)), 'a failed call: the words in the dialog');
  ok(st.meta.locked_at === null && await page.$(`${DLG}[open]`) !== null, 'nothing locked, the dialog stays');

  /* ── D. Missing codes: the server saw something else (another tab) ── */
  modes.finishMissing = ['categories', 'ai_tools'];
  await page.click('[data-lock-go]');
  ok(await MD.until(page, '[data-finish-refused]') && !(await page.$(`${DLG}[open]`)), 'missing codes: the dialog closes');
  const ref = await MD.txt(page, '[data-finish-refused]').catch(() => '');
  ok(/Nothing was locked/.test(ref) && ref.includes('Add at least 1 category') && ref.includes('Name the AI tools you used'), `and the MISSING words show (${ref})`);
  ok(st.meta.locked_at === null && !(await page.$('[data-done-box]')), 'nothing locks');
  ok(await page.$eval('[data-finish-refused]', (e) => e.getAttribute('role') === 'alert').catch(() => false), 'read out as an alert');
  modes.finishMissing = null;

  /* ── E. Done ── */
  await page.click('[data-finish]');
  await page.click('[data-lock-go]');
  ok(await MD.until(page, '[data-done-box]'), 'Done');
  const done = await MD.txt(page, '[data-done-box]').catch(() => '');
  ok(/^Metadata done\. Everything KDP asks for is saved\. 11 Publish checks your files against it\./.test(done), `the 97b words (${done})`);
  ok(/Locked [A-Z][a-z]{2} \d{1,2}, \d{1,2}:\d\d [AP]M/.test(done.replace(/ /g, ' ')), 'with the lock time');
  ok(st.meta.description.includes('Start tonight.'), 'the change that waited was saved first');
  ok(st.versions.length > before && st.versions.at(-1).body.includes('Start tonight.'), 'and the description was kept as a version');
  ok(!(await page.$('[data-finish]')) && !(await page.$('[data-finish-refused]')), 'the button is gone');
  ok(await page.$('[data-done-box] [data-unlock]') !== null && await page.$('[data-lock-note] [data-unlock]') !== null, 'Unlock on the Done line and in the Book details note (D3)');
  for (const [sel, what] of [['#meta-title', 'title'], ['#meta-subtitle', 'subtitle'], ['#meta-pen', 'pen name'], ['#meta-first', 'first name'], ['#meta-last', 'last name']]) {
    ok(await page.$eval(sel, (e) => e.readOnly).catch(() => false), `${what} is read-only`);
  }
  const txt = await page.$eval('[aria-labelledby="meta-h-det"]', (e) => e.innerText);
  ok((txt.match(/Locked when you finished this step/g) || []).length === 3 && !/They lock when you finish/.test(txt), '"Locked when you finished this step" at the title, the pen name and the KDP names');
  ok(await railDone(), 'the rail: 10 has its check');
  ok(await page.$eval('[data-next]', (b) => !b.hidden && !b.disabled && !b.hasAttribute('aria-disabled')), 'Next is on: 11 Publish comes next (stage 2)');

  /* The rest of 10 stays editable and saves. */
  await page.fill('#meta-edition', 'Second');
  await page.click('input[name="meta-isbn_choice"][value="own"]');
  await MD.calm(page);
  ok(st.meta.edition === 'Second' && st.meta.isbn_choice === 'own' && st.meta.locked_at !== null, 'the rest of 10 is still editable and saves');

  /* A change that breaks a row says so on the Done line. */
  await page.click('[data-cat-remove]');
  ok(await MD.until(page, '[data-done-box][data-level="amber"]') && /Add at least 1 category/.test(await MD.txt(page, '[data-done-box]')) && !/Everything KDP asks for is saved/.test(await MD.txt(page, '[data-done-box]')), 'taking the category out: the Done line no longer says everything is saved');
  await page.fill('#meta-cat', 'Books › Reference');
  await page.click('[data-cat-add]');
  ok(await MD.until(page, '[data-done-box]:not([data-level="amber"])'), 'and is green again after it is back');
  await MD.calm(page);

  /* After a reload it is the same. */
  await MD.open(page);
  await MD.ready(page);
  ok(await page.$('[data-done-box]') !== null && await page.$eval('#meta-first', (e) => e.readOnly), 'the same after a reload');

  /* ── F. Unlock ── */
  modes.unlockFail = 1;
  await page.click('[data-done-box] [data-unlock]');
  ok(await MD.until(page, '[data-done-box] [data-unlock-error]') && /couldn’t unlock/.test(await MD.txt(page, '[data-done-box]')) && st.meta.locked_at !== null, 'a failed unlock says so, still locked');
  const keep = JSON.stringify({ ...st.meta, locked_at: 0, updated_at: 0 }), bk = JSON.stringify({ ...st.book });
  const writes = st.writes.length;
  await page.click('[data-lock-note] [data-unlock]');
  ok(await MD.until(page, '[data-finish]') && !(await page.$('[data-done-box]')), 'Unlock: Finish is back');
  ok(JSON.stringify({ ...st.meta, locked_at: 0, updated_at: 0 }) === keep && JSON.stringify({ ...st.book }) === bk && st.writes.length === writes && st.meta.locked_at === null, 'and nothing else changed');
  ok(await page.$eval('#meta-first', (e) => !e.readOnly) && (await MD.txt(page, '[data-lock-note]')).startsWith('Title and subtitle lock when you finish this step.'), 'the KDP names are open again, the first words are back');
  ok(!(await railDone()), 'the rail check is gone');
  ok(await MD.focused(page) === 'data-finish', `the focus is on Finish (${await MD.focused(page)})`);

  /* ── G. The title changed in another tab while the dialog was open ── */
  await page.click('[data-finish]');
  st.book.title = 'A New Title From Another Tab';
  await page.click('[data-lock-go]');
  ok(await MD.until(page, `${DLG} [data-error]:not([hidden])`) && /changed/.test(await MD.txt(page, `${DLG} [data-error]`)), 'a title changed elsewhere is not locked unseen');
  ok((await MD.txt(page, DLG)).includes('Title: A New Title From Another Tab') && st.meta.locked_at === null, 'the dialog shows the new one');
  await page.click('[data-lock-go]');
  ok(await MD.until(page, '[data-done-box]') && await page.$eval('#meta-title', (e) => e.value) === 'A New Title From Another Tab', 'then it locks');

  /* ── H. Finish while a save fails: nothing locks ── */
  await page.click('[data-done-box] [data-unlock]');
  await MD.until(page, '[data-finish]');
  modes.patchFail = 2;
  const n = finishes();
  await page.fill('#meta-edition', 'Third');
  await page.click('[data-finish]');
  await page.click('[data-lock-go]');
  ok(await MD.until(page, `${DLG} [data-error]:not([hidden])`) && /not saved/.test(await MD.txt(page, `${DLG} [data-error]`)) && finishes() === n && st.meta.locked_at === null, 'a change that could not be saved: Finish waits and says why');
  modes.patchFail = 0;
  await page.click('[data-lock-keep]');
  await page.click('[data-top-retry]').catch(() => {});
  await MD.calm(page);

  ok(await MD.noScroll(page), 'no sideways scroll');
  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

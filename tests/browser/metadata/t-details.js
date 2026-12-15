// v3 stage 1 Part 5 (design 97): the Book details card. Lock note, Language fixed (plan D7), Edition, Title and
// Subtitle read-only from 04, Author · pen name read-only (owner) with "First name (KDP)" and "Last name (KDP)"
// under it (plan D3), Series through updateBook (the same books fields as 01), Contributors (max 10).
// The KDP names go out in their own updateMetadata call. Every value from the book is drawn as text.
const test = async page => {
  const { log, ok } = MD.log();
  const st = globalThis.__store;
  const patches = () => st.writes.filter((w) => w.table === 'book_metadata' && w.update).map((w) => w.update);
  const bookPatches = () => st.writes.filter((w) => w.table === 'books').map((w) => w.body);
  const settle = async (ms = 1200) => { await page.waitForTimeout(ms); };
  const val = (sel) => page.$eval(sel, (e) => e.value);
  const card = '.meta-main > section[aria-labelledby="meta-h-det"]';
  await page.setViewportSize({ width: 1440, height: 900 });

  /* ── A. First visit: the row is made, the card is drawn in 97's order and words ── */
  await MD.open(page);
  await MD.ready(page);
  const note = await MD.txt(page, `${card} [data-lock-note]`).catch(() => '');
  ok(note === 'Title and subtitle lock when you finish this step. KDP checks that they match the cover word for word.', `lock note: "${note}"`);
  ok(await page.$eval(`${card} [data-lock-note] b`, (b) => b.textContent === 'Title and subtitle lock when you finish this step.').catch(() => false), 'the first sentence of the lock note is bold');
  const labels = await page.$$eval(`${card} .meta-lb`, (a) => a.map((l) => l.textContent.replace(/\s+/g, ' ').trim()));
  ok(labels.slice(0, 9).join('|') === 'Language|Edition optional|Title from 04 Title|Subtitle from 04 Title|Author · pen name|Series optional|First name (KDP)|Last name (KDP)|Contributors optional: editor, illustrator, translator',
    `labels in order: ${labels.join('|')}`);
  ok(await page.$eval('#meta-lang', (e) => e.value === 'English' && e.readOnly).catch(() => false), 'Language: English, read-only (plan D7)');
  ok(await page.$eval('#meta-title', (e) => e.readOnly && e.value === 'Micro Study Habits for Busy Adult Learners').catch(() => false), 'Title: read-only, the 04 title');
  ok(await page.$eval('#meta-subtitle', (e) => e.readOnly && e.value === 'Ten-minute routines that fit a full workday').catch(() => false), 'Subtitle: read-only, the 04 subtitle');
  const tHint = await MD.txt(page, '[data-hint="title"]').catch(() => '');
  ok(tHint === 'Change the title and subtitle in 04 Title. They lock when you finish this step.', `title hint: "${tHint}"`);
  ok(await page.$eval('#meta-pen', (e) => e.readOnly && e.value === 'Adnan Haroun').catch(() => false), 'Author · pen name: read-only, the pen name');
  const pHint = await MD.txt(page, '[data-hint="pen"]').catch(() => '');
  ok(pHint === 'Change it in 01 Brief', `pen name hint: "${pHint}"`);
  ok(await val('[data-f="author_first"]').catch(() => null) === 'Adnan' && await val('[data-f="author_last"]').catch(() => null) === 'Haroun', 'First and last name: filled once from the pen name by the database');
  ok(await page.$eval('[data-f="edition"]', (e) => e.value === '' && e.maxLength === 50).catch(() => false), 'Edition: empty, at most 50');
  ok(await page.$eval('[data-f="author_first"]', (e) => e.maxLength === 100).catch(() => false) && await page.$eval('[data-f="author_last"]', (e) => e.maxLength === 100).catch(() => false), 'names: at most 100 (0042)');
  ok(await page.$('[data-series-add]') !== null && await page.$('[data-f="series_name"]') === null, 'no series: "Add to a series", the fields hidden');
  ok(await MD.txt(page, '[data-series-add]').catch(() => '') === 'Add to a series', 'series button words');
  ok(await MD.txt(page, '[data-contrib-add]').catch(() => '') === 'Add a contributor', 'contributors: "Add a contributor"');
  ok((await page.$$('[data-contribs] li')).length === 0, 'no contributors at first');
  const reads0 = patches().length;
  ok(reads0 === 0 && bookPatches().length === 0, 'opening 10 writes nothing but the new row');

  /* ── B. The links open 04 and 01 ── */
  await page.click('[data-hint="title"] [data-go="4"]');
  await page.waitForFunction(() => /step=4/.test(location.search), null, { timeout: 5000 }).catch(() => {});
  ok(/step=4/.test(page.url()), '"04 Title" opens 04');
  await MD.open(page);
  await MD.ready(page);
  await page.click('[data-hint="pen"] [data-go="1"]');
  await page.waitForFunction(() => /step=1/.test(location.search), null, { timeout: 5000 }).catch(() => {});
  ok(/step=1/.test(page.url()), '"Change it in 01 Brief" opens 01');
  await MD.open(page);
  await MD.ready(page);

  /* ── C. Edition saves (trimmed; empty is null) ── */
  await page.fill('[data-f="edition"]', '  Second edition ');
  await settle();
  let p = patches().at(-1) || {};
  ok(p.edition === 'Second edition' && Object.keys(p).join() === 'edition', `edition saved trimmed, alone: ${JSON.stringify(p)}`);
  await page.fill('[data-f="edition"]', '   ');
  await settle();
  p = patches().at(-1) || {};
  ok(p.edition === null, `a blank edition saves null: ${JSON.stringify(p)}`);
  ok(/Saved/.test(await MD.txt(page, '[data-saved-line]')), 'the Saved line after a save');

  /* ── D. The KDP names: their own call; notes from checkName ── */
  const before = patches().length;
  await page.fill('[data-f="author_first"]', 'A.');
  await page.fill('[data-f="edition"]', '2nd');
  await settle();
  const two = patches().slice(before);
  ok(two.length === 2 && two.some((x) => Object.keys(x).sort().join() === 'author_first,author_last') && two.some((x) => Object.keys(x).join() === 'edition'),
    `names and other fields go out in separate calls: ${JSON.stringify(two)}`);
  const amber = await page.$$eval('[data-notes="author"] .meta-fnote', (a) => a.map((n) => `${n.dataset.level}:${n.textContent.trim()}`)).catch(() => []);
  ok(amber.length === 1 && amber[0] === 'amber:The cover says “Adnan Haroun”. KDP checks that the author matches the cover.', `amber cover note: ${amber}`);
  ok(await page.$eval('[data-notes="author"] .meta-fnote svg', () => true).catch(() => false), 'the note has an icon');
  await page.fill('[data-f="author_last"]', '');
  await settle();
  const red = await page.$$eval('[data-notes="author"] .meta-fnote', (a) => a.map((n) => `${n.dataset.level}:${n.textContent.trim()}`)).catch(() => []);
  ok(red[0] === 'red:Add a last name. KDP needs it. A one-word name goes here.', `red last-name note: ${red}`);
  ok(await page.$eval('[data-f="author_last"]', (e) => e.getAttribute('aria-invalid') === 'true' && !!e.getAttribute('aria-describedby')).catch(() => false), 'the empty last name is marked invalid and described');
  ok(st.meta.author_last === null, `an empty last name saves null: ${st.meta.author_last}`);
  await page.fill('[data-f="author_first"]', 'Adnan');
  await page.fill('[data-f="author_last"]', 'Haroun');
  await settle();
  ok((await page.$$('[data-notes="author"] .meta-fnote')).length === 0 && st.meta.author_first === 'Adnan' && st.meta.author_last === 'Haroun', 'matching names: no note, saved');

  /* ── E. Series: the books fields of 01, through updateBook ── */
  await page.click('[data-series-add]');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.dataset.f === 'series_name'), '"Add to a series" shows the fields and focuses the name');
  ok(await page.$eval('[data-f="series_name"]', (e) => e.maxLength === 200).catch(() => false) && await page.$('[data-f="series_number"]') !== null, 'series name (200) and book number');
  await page.fill('[data-f="series_name"]', 'Small Habits');
  await page.fill('[data-f="series_number"]', '2');
  await settle();
  const bp = bookPatches();
  ok(bp.length >= 1 && bp.every((x) => Object.keys(x).every((k) => ['series_name', 'series_number'].includes(k))) && st.book.series_name === 'Small Habits' && st.book.series_number === 2,
    `series saved on books: ${JSON.stringify(bp)}`);
  ok(patches().every((x) => !('series_name' in x) && !('series_number' in x)), 'never in book_metadata');
  const nBook = bookPatches().length;
  await page.fill('[data-f="series_number"]', '0');
  await settle();
  ok(bookPatches().length === nBook && /whole number from 1 to 999/.test(await MD.txt(page, '#meta-series_number-error').catch(() => '')), 'book number 0: the error, not saved');
  await page.fill('[data-f="series_number"]', '3');
  await settle();
  ok(st.book.series_number === 3 && await page.$eval('#meta-series_number-error', (e) => e.hidden).catch(() => false), 'a good number saves and clears the error');
  await MD.open(page);
  await MD.ready(page);
  ok(await val('[data-f="series_name"]').catch(() => '') === 'Small Habits' && await val('[data-f="series_number"]').catch(() => '') === '3', 'a saved series opens with its fields');

  /* ── F. Contributors: add, role, names, remove; max 10; a row without a last name is not saved ── */
  await page.click('[data-contrib-add]');
  let rows = await page.$$('[data-contribs] li');
  ok(rows.length === 1, 'Add a contributor: a row');
  const roles = await page.$$eval('[data-contribs] li [data-c="role"] option', (a) => a.map((o) => `${o.value}=${o.textContent}`));
  ok(roles.join('|') === '=Choose a role|editor=Editor|illustrator=Illustrator|translator=Translator', `roles: ${roles.join('|')}`);
  ok(await page.evaluate(() => document.activeElement && document.activeElement.dataset.c === 'role'), 'the new row\'s role is focused');
  await page.selectOption('[data-contribs] li [data-c="role"]', 'editor');
  await page.fill('[data-contribs] li [data-c="first"]', 'Mira');
  await settle();
  ok(!patches().some((x) => 'contributors' in x && x.contributors.length), 'no last name: the contributor is not saved yet');
  ok(/Choose a role and add a last name to save this contributor\.|Add a last name to save this contributor\./.test(await MD.txt(page, '[data-contribs] li .meta-fnote').catch(() => '')), 'the row says what it needs');
  await page.fill('[data-contribs] li [data-c="last"]', ' Stone ');
  await settle();
  ok(JSON.stringify(st.meta.contributors) === JSON.stringify([{ role: 'editor', first: 'Mira', last: 'Stone' }]), `saved: ${JSON.stringify(st.meta.contributors)}`);
  ok(!(await page.$('[data-contribs] li .meta-fnote')), 'a complete row has no note');
  for (let i = 0; i < 9; i++) await page.click('[data-contrib-add]');
  rows = await page.$$('[data-contribs] li');
  ok(rows.length === 10 && await page.$('[data-contrib-add]') === null, '10 rows: Add is gone');
  ok(/10 contributors at most/.test(await MD.txt(page, '[data-contrib-max]').catch(() => '')), 'the limit is said');
  await page.click('[data-contribs] li:last-child [data-contrib-remove]');
  ok((await page.$$('[data-contribs] li')).length === 9 && await page.$('[data-contrib-add]') !== null, 'Remove: 9 rows, Add is back');
  ok(await page.$$eval('[data-contrib-remove]', (a) => a.every((b) => /^Remove contributor \d+$/.test(b.getAttribute('aria-label')) && b.getBoundingClientRect().height >= 44)), 'Remove buttons: named, 44 px');
  while ((await page.$$('[data-contribs] li')).length > 1) await page.click('[data-contribs] li:last-child [data-contrib-remove]');
  await page.click('[data-contribs] li [data-contrib-remove]');
  await settle();
  ok(JSON.stringify(st.meta.contributors) === '[]', `removing the last one saves []: ${JSON.stringify(st.meta.contributors)}`);

  /* ── G. Values are text, never HTML ── */
  st.book.title = '<img src=x onerror="window.__xss=1">Tricky';
  st.book.pen = 'Ann <b>Bold</b>';
  await MD.open(page);
  await MD.ready(page);
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => !window.__xss && !document.querySelector('.meta img[src="x"]') && !document.querySelector('.meta b b')), 'a title or pen name with tags is drawn as text');
  ok(await val('#meta-title') === '<img src=x onerror="window.__xss=1">Tricky', 'the title field shows the tags as text');
  st.book.title = 'Micro Study Habits for Busy Adult Learners';
  st.book.pen = 'Adnan Haroun';

  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

// v3 stage 2 Part 5 (designs 98, 98b, 98c; 98c wins): the upload kit. The 3 cards with every row of the mock in KDP's order
// and its kind (Copy, Pick on KDP, Upload, Empty); Copy writes the exact text, and the description as HTML and text;
// "Copied" for 2 s, said once by the status line; a refused or missing clipboard selects the text and says so; the banner
// (ready, notes, errors, 10 not finished, a file out of date, a match problem); each note under its own row and tied to it;
// every Open link goes to its step; escaping; no sideways scroll at 1440, 1287 x 728 (rail and panel) and 900; at 900 the
// side cards stack under the kit.
const test = async page => {
  const { log, ok } = PU.log();
  const st = globalThis.__store, d = st.d;
  const say = () => page.$eval('[data-step-status]', (e) => e.textContent).catch(() => null);
  const open = async (state = 'ready') => { await PU.open(page); await PU.state(page, state); };
  const keep = JSON.stringify(d);
  const reset = () => { const x = JSON.parse(keep); for (const k of Object.keys(x)) d[k] = x[k]; };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel')).catch(() => {});

  // The rows as drawn: card, id, kind, label, value, what stands on the right (Copy, a chip, or nothing).
  const drawn = () => page.$$eval('.pub-main [data-row]', (a) => a.map((r) => {
    const btn = r.querySelector('.pub-act button'), chip = r.querySelector('.pub-act .pub-chip');
    return { card: r.closest('section').getAttribute('aria-labelledby').replace('pub-h-', ''), id: r.dataset.row, kind: r.dataset.kind,
      label: r.querySelector('.pub-key').textContent.trim(), value: r.querySelector('[data-value]').innerText.trim(),
      act: btn ? btn.textContent.replace(/\s+/g, ' ').trim() : chip ? chip.textContent.trim() : '', empty: r.querySelector('[data-value]').classList.contains('is-empty') };
  }));
  // A test clipboard: ok (keeps what is written), refused (NotAllowedError) or none (no navigator.clipboard at all).
  const clip = (mode) => page.evaluate((m) => {
    window.__clip = [];
    const no = () => Promise.reject(new DOMException('Write permission denied.', 'NotAllowedError'));
    const c = m === 'none' ? undefined : {
      writeText: m === 'ok' ? async (t) => { window.__clip.push({ 'text/plain': t, how: 'writeText' }); } : no,
      write: m === 'ok' ? async (items) => { for (const it of items) { const o = { how: 'write' }; for (const t of it.types) o[t] = await (await it.getType(t)).text(); window.__clip.push(o); } } : no
    };
    Object.defineProperty(navigator, 'clipboard', { value: c, configurable: true });
  }, mode);
  const copyBtn = (id) => `.pub-main [data-row="${id}"] .pub-act button`;
  const word = (id) => page.$eval(copyBtn(id), (b) => b.querySelector('[data-copy-word]').textContent);
  const focused = (id) => page.evaluate((s) => document.activeElement === document.querySelector(s), copyBtn(id));
  // The notes under each row, and whether each is tied to its row (and to the row's Copy button) by aria-describedby.
  const notesOf = () => page.$$eval('.pub-main [data-row] .pub-note', (a) => a.map((n) => {
    const r = n.closest('[data-row]'), b = r.querySelector('.pub-act button'), by = (e) => (e && e.getAttribute('aria-describedby') || '').split(' ');
    return { row: r.dataset.row, level: n.dataset.level, text: n.querySelector('.pub-note-text').textContent.replace(/\s+/g, ' ').trim(),
      links: [...n.querySelectorAll('a, button')].map((l) => l.textContent.trim()), tied: !!n.id && by(r).includes(n.id) && (!b || by(b).includes(n.id)) };
  }));
  const ban = () => page.evaluate(() => {
    const b = document.querySelector('.pub-main [data-pub-banner]');
    if (!b) return null;
    const btn = b.querySelector('a, button');
    return { level: b.dataset.level, title: b.querySelector('.pub-ban-title').textContent.trim(), text: b.querySelector('.pub-ban-text').textContent.trim(),
      btn: btn ? btn.textContent.trim() : '', go: btn ? btn.dataset.go || '' : '', primary: !!btn && btn.classList.contains('btn-primary'), icon: !!b.querySelector('svg'),
      live: b.hasAttribute('aria-live') || ['alert', 'status', 'log'].includes(b.getAttribute('role')), first: b === document.querySelector('.pub-main').firstElementChild };
  });

  /* ── A. The ready book of 98: 3 cards, every row in KDP's order, with its kind ── */
  await open();
  const want = [
    ['details', 'language:copy:Copy', 'title:copy:Copy', 'subtitle:copy:Copy', 'series:copy:', 'edition:copy:', 'author_first:copy:Copy', 'author_last:copy:Copy',
      'contributors:copy:', 'description:copy:Copy', 'rights:pick:Pick on KDP', 'explicit:pick:Pick on KDP', 'age:pick:', 'category1:copy:Copy', 'category2:copy:',
      'category3:copy:', ...[1, 2, 3, 4, 5, 6, 7].map((i) => `keyword${i}:copy:Copy`), 'publication_date:pick:Pick on KDP', 'release_date:pick:Pick on KDP'],
    ['content', 'isbn:pick:Pick on KDP', 'ink:pick:Pick on KDP', 'trim:pick:Pick on KDP', 'bleed:pick:Pick on KDP', 'finish:pick:Pick on KDP', 'manuscript:upload:Upload',
      'cover:upload:Upload', 'ai_used:pick:Pick on KDP', 'ai_text:pick:Pick on KDP', 'ai_images:pick:Pick on KDP', 'ai_translations:pick:Pick on KDP', 'ai_tools:copy:Copy'],
    ['pricing', 'price:pick:Pick on KDP']
  ].flatMap(([card, ...rows]) => rows.map((r) => `${card}:${r}`));
  let rows = await drawn();
  const got = rows.map((r) => `${r.card}:${r.id}:${r.kind}:${r.act.replace(/^Copy .*/, 'Copy')}`);
  ok(got.join('|') === want.join('|'), `37 rows in KDP's order with their kind: ${got.length} (${got.filter((g, i) => g !== want[i]).slice(0, 3).join(' | ')})`);
  const rules = await page.evaluate(() => kdpPublishRules.kitRows(kdpBookSteps[11]._debug().data).flatMap((c) => c.rows));
  ok(rules.every((r, i) => rows[i] && rows[i].label === r.label && (r.id === 'description' || rows[i].value === r.value) && rows[i].empty === r.empty),
    `every label and value is the one of kdpPublishRules.kitRows (${rules.filter((r, i) => !rows[i] || rows[i].label !== r.label || (r.id !== 'description' && rows[i].value !== r.value)).map((r) => r.id)})`);
  const by = Object.fromEntries(rows.map((r) => [r.id, r]));
  ok(by.title.value === d.book.title && by.subtitle.value === d.book.subtitle && by.trim.value === '6 × 9 in' && by.cover.value === 'Print cover PDF, 12.358 × 9.25 in' && by.manuscript.value === 'Print PDF, 48 pages'
    && by.rights.value === 'I own the copyright and I hold the publishing rights' && by.category1.value === 'Study Skills' && by.ai_text.value === 'Some sections, with extensive editing', `the words of 98; the AI answer in KDP's words, as 10 (${by.ai_text.value})`);
  ok(by.series.value === 'None' && by.edition.value === 'None' && by.contributors.value === 'None' && by.age.value === 'Not set (optional)' && by.category2.value === 'Not chosen (optional)'
    && ['series', 'edition', 'contributors', 'age', 'category2', 'category3'].every((k) => by[k].empty && by[k].act === ''), 'optional empty rows: their words, no Copy, no chip (98)');
  ok(by.publication_date.value === 'Leave it blank for a first publication' && by.release_date.value === 'Release now, or choose a later date on KDP' && by.price.value === 'You set your list price on KDP', 'dates and price: "Pick on KDP" rows (98c)');
  ok(!(await page.$('.pub-main input, .pub-main textarea, .pub-main select, .pub-main [contenteditable]')), 'no input anywhere in the kit: nothing is stored');
  const sub = await page.$$eval('.pub-main [data-row] .pub-sub', (a) => Object.fromEntries(a.map((s) => [s.closest('[data-row]').dataset.row, s.textContent.trim()])));
  ok(sub.title === 'Locked in 10 Metadata' && sub.subtitle === 'Locked in 10 Metadata' && sub.description === `${(await page.evaluate(() => kdpMetadataRules.descriptionLength(kdpMetadataRules.cleanHtml(kdpBookSteps[11]._debug().data.metadata.metadata.description)))).toLocaleString('en-US')} characters. Copy keeps bold, italic and lists for KDP’s editor.`
    && sub.category1 === 'Books › Education & Teaching › Studying & Workbooks › Study Skills. Paste it in KDP’s category search.', `the lines under the values (${JSON.stringify(sub)})`);
  const desc = await page.$eval('.pub-main [data-row="description"] [data-value]', (e) => ({ b: e.querySelectorAll('b').length, p: e.querySelectorAll('p').length, text: e.innerText.trim() }));
  ok(desc.b === 1 && desc.p === 2 && desc.text.startsWith('Study in ten minutes a day.'), `the description shows its bold and its paragraphs (${JSON.stringify(desc)})`);
  const heads = await page.$$eval('.pub-main > section', (a) => a.map((s) => [s.querySelector('h2').textContent, (s.querySelector('.pub-hint') || {}).textContent || '', (s.querySelector('.pub-foot') || {}).textContent || '']));
  ok(heads[0][1] === 'Copy each field into KDP in this order. Rows marked Pick on KDP are choices you click there.' && heads[0][2] === 'NicheInk does not ask for these dates or keep them. You choose them on KDP.'
    && heads[2][2] === 'KDP shows your print cost and royalty for each price on that page.', `card hints and feet (${JSON.stringify(heads.map((h) => h.slice(1)))})`);
  ok(/^Kindle eBook uses the same details\. Its content page takes the EPUB and the Kindle cover from Files\.$/.test(await PU.txt(page, '.pub-main > .pub-kindle')), 'the Kindle line under the kit (98)');
  const isbn = await page.$eval('.pub-main [data-row="isbn"]', (r) => { const a = r.querySelector('a'); return a && [a.textContent.trim(), a.dataset.go]; });
  ok(isbn && isbn[0] === 'Open 08' && isbn[1] === '8', `ISBN: shown with a link to 08, never edited here (${isbn})`);

  /* ── B. The banner: ready (98b "All clear") ── */
  let b = await ban();
  ok(b && b.level === 'ok' && b.title === 'Ready to upload' && /^Your 4 book files match 10 Metadata and KDP’s rules · \d{1,2}:\d\d [AP]M$/.test(b.text) && b.btn === '' && b.icon && b.first,
    `ready: "Ready to upload" with the time, first in the kit (${JSON.stringify(b)})`);
  ok(!b.live && !(await page.$('.pub-main [aria-live], .pub-main [role="alert"], .pub-main [role="status"]')), 'the banner and the kit are not live regions: only the status line speaks');
  ok((await notesOf()).length === 0, 'all clear: no note under any row');
  const bg = await page.$eval('[data-pub-banner]', (e) => { const c = getComputedStyle(e); return [c.backgroundColor, c.borderTopColor]; });
  ok(bg[0] === 'rgb(231, 244, 236)' && bg[1] === 'rgb(30, 122, 70)', `ready: green box (${bg})`);

  /* ── C. Copy: the exact text, "Copied" for 2 s, said once, the focus stays ── */
  await clip('ok');
  ok((await page.$eval(copyBtn('title'), (b) => b.textContent.replace(/\s+/g, ' ').trim())) === 'Copy Book title', 'each Copy button names its row ("Copy Book title")');
  const names = await page.$$eval('.pub-main [data-row] .pub-act button', (a) => a.map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
  ok(names.length === 15 && new Set(names).size === 15 && names.includes('Copy Author first name') && names.includes('Copy Keyword 7') && names.includes('Copy AI tools used'), `15 Copy buttons, each with its own name (${names.slice(0, 4)})`);
  await page.click(copyBtn('title'));
  await page.waitForTimeout(150);
  let c = await page.evaluate(() => window.__clip);
  ok(c.length === 1 && c[0]['text/plain'] === d.book.title && c[0].how === 'writeText', `Copy Book title writes the title, as text only (${JSON.stringify(c)})`);
  ok(await word('title') === 'Copied' && await focused('title') && await say() === 'Book title copied.', `"Copied", the focus stays, the status line says it (${await say()})`);
  await page.waitForTimeout(1500);
  ok(await word('title') === 'Copied', 'still "Copied" at 1.6 s');
  await page.waitForTimeout(700);
  ok(await word('title') === 'Copy' && await focused('title'), 'back to "Copy" after 2 s; the focus is still on the button');
  await page.click(copyBtn('category1'));
  await page.waitForTimeout(150);
  c = await page.evaluate(() => window.__clip);
  ok(c[1]['text/plain'] === 'Study Skills', `Category 1 copies the last part only, for KDP's search (${c[1]['text/plain']})`);
  await page.click(copyBtn('description'));
  await page.waitForTimeout(150);
  c = await page.evaluate(() => window.__clip);
  const plainWant = 'Study in ten minutes a day.\n\nYou want to learn, but work takes the hours.';
  const htmlWant = await page.evaluate(() => kdpMetadataRules.cleanHtml(kdpBookSteps[11]._debug().data.metadata.metadata.description));
  ok(c.length === 3 && c[2].how === 'write' && c[2]['text/html'] === htmlWant && c[2]['text/plain'] === plainWant && /<b>Study in ten minutes a day\.<\/b>/.test(c[2]['text/html']),
    `Description: one item, text/html from cleanHtml and text/plain (${JSON.stringify(c[2])})`);
  ok(await say() === 'Description copied with its bold and lists. Paste it into KDP’s description box.', `the description's words (98b): ${await say()}`);
  // The real clipboard of the browser, once: the item it takes is the one KDP's editor pastes.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: PU.base });
  await open();
  await page.click(copyBtn('description'));
  await page.waitForTimeout(300);
  const real = await page.evaluate(async () => {
    try { const [it] = await navigator.clipboard.read(); const o = { types: [...it.types].sort().join() }; for (const t of it.types) o[t] = await (await it.getType(t)).text(); return o; } catch (e) { return { err: e.message }; }
  });
  ok(real.types === 'text/html,text/plain' && real['text/plain'] === plainWant && /<b>Study in ten minutes a day\.<\/b>/.test(real['text/html']), `the browser's clipboard holds the HTML and the text (${JSON.stringify(real).slice(0, 160)})`);
  await page.context().clearPermissions();

  /* ── D. No clipboard: a plain message under the row, the text selected, never silent ── */
  const BLOCKED = 'Your browser blocked copying. The text is selected: press Cmd+C (Ctrl+C on Windows).';
  for (const mode of ['refused', 'none']) {
    await open();
    await clip(mode);
    await page.click(copyBtn('subtitle'));
    await page.waitForTimeout(150);
    const n = (await notesOf()).filter((x) => x.row === 'subtitle');
    const sel = await page.evaluate(() => String(getSelection()));
    ok(n.length === 1 && n[0].text === BLOCKED && n[0].level === 'error' && n[0].tied, `${mode}: the message under Subtitle, tied to it (${JSON.stringify(n)})`);
    ok(sel === d.book.subtitle && await word('subtitle') === 'Copy' && await focused('subtitle') && await say() === BLOCKED, `${mode}: the subtitle is selected, no "Copied", the focus stays, the status line says it (${sel})`);
  }
  await page.click(copyBtn('description'));
  await page.waitForTimeout(150);
  let n = await notesOf();
  const dsel = await page.evaluate(() => String(getSelection()).replace(/\s+/g, ' ').trim());
  ok(n.length === 1 && n[0].row === 'description' && dsel === 'Study in ten minutes a day. You want to learn, but work takes the hours.', `the description: its text is selected, the message moves to its row (${JSON.stringify(n.map((x) => x.row))}, ${dsel})`);
  // A value that is not the text to copy: the text to copy is shown and selected.
  d.book10.series_name = 'Busy Learners'; d.book10.series_number = 2;
  await open();
  await clip('refused');
  ok((await drawn()).find((r) => r.id === 'series').value === 'Busy Learners, book 2', 'Series reads "Busy Learners, book 2"');
  await page.click(copyBtn('series'));
  await page.waitForTimeout(150);
  ok(await page.evaluate(() => String(getSelection())) === 'Busy Learners', 'refused: the selection is the series name, the text KDP takes');
  await clip('ok');
  await page.click(copyBtn('series'));
  await page.waitForTimeout(150);
  ok((await page.evaluate(() => window.__clip))[0]['text/plain'] === 'Busy Learners' && (await notesOf()).length === 0, 'the next Copy works and the message goes away');
  reset();

  /* ── E. Notes: each under its own row, tied to it; the banner counts them ── */
  d.meta.keywords = d.meta.keywords.slice(0, 5);
  const web = d.qc.data.chapters[1].sections[0];
  web.version.content = 'Read more at https://example.com today.';
  d.meta.description = '<p><b>Study in ten minutes a day.</b></p><p>Most adults forget 40 percent in a week.</p>';
  d.meta.unsourced = ['40'];
  await open();
  b = await ban();
  ok(b.level === 'note' && b.title === 'Ready to upload, with 3 notes' && /^Checked your files and 10 Metadata · \d{1,2}:\d\d [AP]M · Notes show under their rows and never block\.$/.test(b.text) && b.btn === 'Run again' && !b.primary,
    `notes: "Ready to upload, with 3 notes" and Run again (${JSON.stringify(b)})`);
  n = await notesOf();
  const at = Object.fromEntries(n.map((x) => [x.row, x]));
  ok(n.length === 3 && at.keyword7 && at.keyword7.text === '5 of 7 boxes filled. Empty boxes are allowed, but more phrases help readers find the book.' && at.keyword7.links.join() === 'Open 10' && at.keyword7.level === 'note',
    `keywords: under Keyword 7, with Open 10 (98) (${JSON.stringify(at.keyword7)})`);
  ok(at.manuscript && at.manuscript.text === '2.1 Section title 2.1: a web link in print text. Paperback readers can’t click it.' && at.manuscript.links[0] === 'Open in 06', `web link: under Manuscript, named "2.1 Title" as 07 names it (98) (${JSON.stringify(at.manuscript)})`);
  ok(at.description && at.description.text === '1 number in the description has no source: “40”. Check it in 10 before you paste.' && at.description.links.join() === 'Open 10 Metadata', `no source: under Description (98c) (${JSON.stringify(at.description)})`);
  ok(n.every((x) => x.tied), 'every note is tied to its row and its Copy button (aria-describedby)');
  const k6 = (await drawn()).filter((r) => /^keyword[67]$/.test(r.id)).map((r) => `${r.value}:${r.act}`);
  ok(k6.join() === 'Empty:,Empty:', `Keyword 6 and 7: "Empty", no Copy (${k6})`);
  const color = await page.$eval('.pub-main [data-row="keyword7"] .pub-note', (e) => getComputedStyle(e).color);
  ok(color === 'rgb(138, 90, 0)' && await page.$eval('.pub-main [data-row="keyword7"] .pub-note', (e) => !!e.querySelector('svg')), `a note is amber, with its icon (${color})`);
  const wl = await page.$eval('.pub-main [data-row="manuscript"] .pub-note a', (a) => [a.getAttribute('href'), a.dataset.go || '']);
  ok(wl[0] === `?id=${PU.PBK}&step=6&section=${web.id}` && wl[1] === '', `Open in 06 opens the section (${wl})`);
  ok(!(await PU.head(page)).off, 'notes never turn Finish book off');
  // Run again reads the book again.
  st.calls.length = 0;
  d.meta.keywords.push('k six', 'k seven');
  await page.click('[data-pub-banner] [data-pub-run]');
  await PU.state(page);
  await page.waitForFunction(() => document.querySelector('[data-pub-banner]') && /with 2 notes/.test(document.querySelector('[data-pub-banner]').textContent), null, { timeout: 5000 });
  ok(st.calls.includes('POST metadata_json') && (await notesOf()).length === 2, 'Run again reads again: the keyword note is gone');
  ok(await page.evaluate(() => document.activeElement === document.querySelector('[data-step-title]')), 'after Run again the focus is on the title');
  reset();

  /* ── F. Errors: a file out of date (98b), with its button; the note under its row too ── */
  d.marks.print_changed = true; d.cover.last.print.snapshot.subtitle = 'Ten-minute routines for a full workday';
  await open();
  b = await ban();
  ok(b.level === 'error' && b.title === 'Not ready to upload' && b.text === 'The subtitle changed after the cover was exported. The cover on KDP would not match the listing.'
    && b.btn === 'Export the cover again' && b.go === '9' && b.primary && !b.live, `cover out of date: the banner of 98b (${JSON.stringify(b)})`);
  n = await notesOf();
  ok(n.length === 1 && n[0].row === 'cover' && n[0].level === 'error' && n[0].text === b.text && n[0].links.join() === 'Export the cover again' && n[0].tied, `the error sits under Book cover too (${JSON.stringify(n)})`);
  ok(await page.$eval('[data-pub-banner]', (e) => getComputedStyle(e).backgroundColor) === 'rgb(253, 236, 234)', 'error: the red box');
  ok((await PU.head(page)).note === 'Not done yet: 1 error', 'the header counts it (98b)');
  reset();
  d.format.changed = true;
  await open();
  b = await ban();
  ok(b.level === 'error' && b.btn === 'Export the Print PDF again' && b.go === '8' && b.text === 'The book or a setting in 08 changed after the Print PDF was exported. The manuscript on KDP would not match your book.', `Print PDF out of date: Open 08 (${JSON.stringify(b)})`);
  ok((await notesOf()).map((x) => x.row).join() === 'manuscript', 'its note under Manuscript');
  reset();

  /* ── G. 10 is not finished (98c) ── */
  d.meta.locked_at = null; d.meta.categories = []; d.meta.ai_used = null; d.missing = ['categories', 'ai_used'];
  await open();
  b = await ban();
  ok(b.level === 'error' && b.title === '10 Metadata is not finished' && b.text === 'Finish it in 10 first. Still needed there: Categories, AI-generated content.' && b.btn === 'Open 10 Metadata' && b.go === '10' && b.primary,
    `10 not finished: its banner and Open 10 Metadata (${JSON.stringify(b)})`);
  ok((await PU.txt(page, '.pub-main [data-pub-saved]')) === 'Kit rows show what 10 has saved so far. Empty rows read Empty. Changes kept on this computer and not saved in 10 are not shown here.', 'it says the kit shows saved values only');
  rows = await drawn();
  const emp = ['category1', 'category2', 'ai_used', 'ai_text', 'series', 'age'].map((k) => rows.find((r) => r.id === k)).map((r) => `${r.id}:${r.value}:${r.act}`);
  ok(emp.every((x) => /:Empty:$/.test(x)), `every empty row reads "Empty" while 10 is not finished (${emp})`);
  ok(!rows.find((r) => r.id === 'title').value.includes('Locked') && !(await page.$('.pub-main [data-row="title"] .pub-sub')), 'no "Locked in 10 Metadata" while 10 is open');
  // Open 10 Metadata goes to 10.
  await page.click('[data-pub-banner] a');
  await PU.title(page, 'Metadata');
  ok(/step=10$/.test(page.url()), 'Open 10 Metadata opens 10');
  reset();

  /* ── H. A match problem: both texts, the words that differ marked, only "Open 09 Cover" (98b, 98c) ── */
  d.cover.design.layers[1].text = 'Ten-minute routines that fit a full work day';
  await open();
  b = await ban();
  ok(b.level === 'error' && b.text === 'KDP asks for the subtitle to match the cover word for word, spaces included.' && b.btn === 'Open 09 Cover' && b.go === '9', `match: the banner (${JSON.stringify(b)})`);
  const mt = await page.$eval('.pub-main [data-row="cover"] .pub-note', (n) => ({
    sides: [...n.querySelectorAll('[data-side]')].map((s) => [s.querySelector('.pub-side-label').textContent, s.querySelector('.pub-side-text').textContent, [...s.querySelectorAll('.pub-diff')].map((x) => x.textContent).join('|')]),
    links: [...n.querySelectorAll('a, button')].map((a) => a.textContent.trim()), text: n.querySelector('.pub-note-text').textContent
  }));
  ok(JSON.stringify(mt.sides) === JSON.stringify([['10 Metadata', 'Ten-minute routines that fit a full workday', 'workday'], ['Cover', 'Ten-minute routines that fit a full work day', 'work day']]),
    `both texts, the differing words marked (${JSON.stringify(mt.sides)})`);
  ok(mt.links.join() === 'Open 09 Cover' && !/Use “/.test(await page.$eval('.pub-main', (e) => e.innerText)), `only "Open 09 Cover", no "Use …" button (98c) (${mt.links})`);
  const mk = await page.$eval('.pub-main [data-side="1"] .pub-diff', (e) => { const c = getComputedStyle(e); return [c.backgroundColor, c.color, c.fontWeight]; });
  ok(mk[0] === 'rgb(253, 236, 234)' && mk[1] === 'rgb(180, 35, 24)' && Number(mk[2]) >= 600, `the cover's words in red on pink, bold (${mk})`);
  reset();

  /* ── I. Every Open link goes to its step ── */
  d.format.changed = true; d.meta.keywords = d.meta.keywords.slice(0, 6);
  await open();
  const links = await page.$$eval('.pub-main a[data-go]', (a) => a.map((l) => [l.textContent.trim(), l.dataset.go, l.getAttribute('href')]));
  ok(links.length >= 4 && links.every(([, go, href]) => href === `?id=${'e1e1e1e1-0000-4000-8000-000000000001'}&step=${go}`), `every Open link has the href of its step (${JSON.stringify(links)})`);
  for (const [label, go] of [['Export the Print PDF again', 8], ['Open 08', 8], ['Open 10', 10]]) {
    await open();
    // 08 has its own suite: here only the shell's move is checked, so 08 draws a stub.
    await page.evaluate(() => { kdpBookSteps[8].render = (root) => { root.innerHTML = '<p data-stub>08</p>'; }; });
    await page.click(`.pub-main a[data-go="${go}"]:text-is("${label}")`);
    await page.waitForFunction((n) => new URLSearchParams(location.search).get('step') === String(n), go, { timeout: 5000 });
    ok(await page.$eval('[data-step-title]', (h) => h.textContent) === (go === 8 ? 'Format' : 'Metadata'), `"${label}" opens ${go}`);
  }
  reset();

  /* ── J. Nothing typed by the author becomes HTML ── */
  d.meta.keywords = ['<img src=x onerror="window.__x=1">', '<b>bold</b>', ...d.meta.keywords.slice(2)];
  d.meta.author_first = '<script>window.__y=1</script>Adnan';
  d.meta.description = '<p>Hi <img src=x onerror="window.__z=1"><script>window.__z=1</script><a href="javascript:alert(1)">there</a></p>';
  d.book10.series_name = '"><svg onload=window.__w=1>';
  await open();
  await page.waitForTimeout(200);
  const xss = await page.evaluate(() => ({ img: document.querySelectorAll('.pub img, .pub script, .pub a[href^="javascript"]').length, set: [window.__x, window.__y, window.__z, window.__w].filter(Boolean).length,
    svg: [...document.querySelectorAll('.pub svg')].every((s) => s.closest('.pub-act button, .pub-note-icon, .pub-ban-icon, .pub-link, .pub-file-icon, .pub-wide')) }));   // the last two: Part 6, the Files card
  rows = await drawn();
  ok(xss.img === 0 && xss.set === 0 && xss.svg, `no tag of the author is drawn, nothing runs (${JSON.stringify(xss)})`);
  ok(rows.find((r) => r.id === 'keyword2').value === '<b>bold</b>' && rows.find((r) => r.id === 'author_first').value === '<script>window.__y=1</script>Adnan', 'they show as the text they are');
  await clip('ok');
  await page.click(copyBtn('keyword2'));
  await page.waitForTimeout(150);
  ok((await page.evaluate(() => window.__clip))[0]['text/plain'] === '<b>bold</b>', 'and copy as that text');
  await clip('ok');
  await page.click(copyBtn('description'));
  await page.waitForTimeout(150);
  const html = (await page.evaluate(() => window.__clip))[0]['text/html'];
  ok(/there/.test(html) && !/img|script|href|onerror/i.test(html), `the description copies without them (${html})`);
  reset();
  // The same words in every other field, in a section's id and in the file names.
  const bad = '"><img src=x onerror="window.__v=1"><script>window.__v=2</script>\'&';
  const s0 = d.qc.data.chapters[0].sections[0];
  Object.assign(d.book10, { title: bad, subtitle: bad, series_name: bad, pen_name: bad }); d.book.title = bad; d.book.subtitle = bad;
  Object.assign(d.meta, { author_first: bad, author_last: bad, edition: bad, contributors: [{ first: bad, last: bad, role: 'editor' }], categories: [`Books › ${bad}`], ai_tools: bad, ai_used: 'yes', unsourced: [bad], isbn_choice: 'own' });
  d.print.isbn = bad;
  Object.assign(s0, { id: bad, title: bad }); s0.version.content = 'Read more at https://example.com/<img> today.';
  await open();
  await page.waitForTimeout(200);
  const all = await page.evaluate(() => ({ v: window.__v, tags: document.querySelectorAll('.pub img, .pub script, .pub [onerror], .pub [onclick]').length,
    href: [...document.querySelectorAll('.pub a')].map((a) => a.getAttribute('href')).filter((x) => !/^\?id=[0-9a-f-]{36}&step=\d+(&section=[^"<>&]+)?$/.test(x) && !/^\?id=[0-9a-f-]{36}&step=11&view=aplus$/.test(x) && x !=='https://kdp.amazon.com/en_US/bookshelf'),
    names: (() => { const z = kdpPublishRules.zipPlan(kdpBookSteps[11]._debug().data); return [z.name, ...z.files.map((f) => f.name)]; })() }));
  ok(!all.v && !all.tags && !all.href.length, `hostile words in every field: no tag, no handler, only step links and the KDP address (${JSON.stringify({ v: all.v, tags: all.tags, href: all.href })})`);
  ok(all.names.length === 6 && all.names.every((n) => /^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(n)), `and plain file names (${all.names})`);
  reset();

  /* ── K. Widths: no sideways scroll, text never cut, 44 px; at 900 the side cards stack under the kit ── */
  d.book10.title = `${'A long title that keeps going '.repeat(6)}Supercalifragilisticexpialidociousandmorewordswithoutanyspace`;
  d.meta.keywords[0] = 'k'.repeat(50);
  d.meta.keywords = d.meta.keywords.slice(0, 6);
  d.cover.design.layers[0].text = d.book10.title;
  d.qc.data.chapters[1].sections[0].version.content = 'Read more at https://example.com today.';   // a note with two links
  for (const [w, hh, shapes] of [[1440, 900, ['rail']], [1287, 728, ['rail', 'panel']], [900, 800, ['rail', 'panel']]]) {
    await page.setViewportSize({ width: w, height: hh });
    for (const shape of shapes) {
      await open();
      await PU.shape(page, shape);
      const z = await page.evaluate(() => {
        const r = (e) => e.getBoundingClientRect(), main = r(document.querySelector('.pub-main')), side = r(document.querySelector('.pub-side'));
        const cut = [...document.querySelectorAll('.pub [data-value], .pub .pub-key, .pub .pub-sub, .pub .pub-note-text, .pub .pub-ban-text, .pub .pub-chip')].filter((e) => e.scrollWidth > e.clientWidth + 1 || r(e).right > innerWidth).map((e) => e.className);
        const small = [...document.querySelectorAll('.pub-main button, .pub-main a')].filter((e) => r(e).height < 44 || r(e).width < 44).map((e) => e.textContent.trim());
        // Two targets never share more than a border line.
        const hit = [...document.querySelectorAll('.pub button, .pub a')], over = [];
        hit.forEach((a, i) => hit.slice(i + 1).forEach((b) => {
          const p = r(a), q = r(b), x = Math.min(p.right, q.right) - Math.max(p.left, q.left), y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
          if (x > 1 && y > 1) over.push(`${a.textContent.trim()} + ${b.textContent.trim()}: ${Math.round(x)} x ${Math.round(y)}`);
        }));
        return { sw: document.documentElement.scrollWidth, cut, small, over, ok: !!document.querySelector('.pub-main [data-ok]'), stacked: side.top >= main.bottom, beside: Math.round(side.top) === Math.round(main.top), left: Math.round(side.left - main.left), sideW: Math.round(side.width), mainW: Math.round(main.width) };
      });
      const under = w === 900 || (w === 1287 && shape === 'panel');
      ok(z.sw === w && !z.cut.length && !z.small.length && (under ? z.stacked && z.left === 0 && z.sideW === z.mainW : z.beside),
        `${w} × ${hh}, ${shape}: no sideways scroll, nothing cut, 44 px, ${under ? 'side cards under the kit' : 'two columns'} (${JSON.stringify(z)})`);
      ok(z.ok && !z.over.length, `${w} × ${hh}, ${shape}: no link or button lies over another (${z.over.join(', ')})`);
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.removeItem('nicheink.steps.panel'));
  reset();

  ok(PU.mockErrors().length === 0, `no mock errors (${PU.mockErrors().join(' | ')})`);
  return log.join('\n');
};

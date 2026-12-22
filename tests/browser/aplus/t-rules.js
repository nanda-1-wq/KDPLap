// v3 stage 3 Part 10: the card KDP's A+ rules (99; 99d card 8). The rows and their order (to fix, marked, notes, all
// clear), the words, the place each one names, the count in the head. Mark as OK on red rules that can be marked, saved
// with the rev; Undo; a changed text brings the rule back; must-fix rules and notes have no button; the page-picture note.
const test = async page => {
  const { log, ok } = AP.log(), st = globalThis.__store;
  const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}${JSON.stringify(a) === JSON.stringify(b) ? '' : ` (${JSON.stringify(a)})`}`);
  await page.setViewportSize({ width: 1440, height: 900 });

  /* ── A. Nothing to say, and an empty page ── */
  await AP.mods(page, [AP.mod('single_left', 1, { text: { heading: 'Start Tonight', body: 'Pick one small block of time.' } }, [AP.good(600, 600)])]);
  ok(await AP.verdict(page) === 'ok: Ready to download' && !(await page.$('[data-ap-found]')), `all clear: the head says so, no row to fix (${await AP.verdict(page)})`);
  same(await AP.all(page, '.ap-side h2'), ['DOWNLOAD', 'KDP’S A+ RULES', 'ADD IT ON KDP', 'EARLIER VERSIONS'], 'the side cards in 99’s order');
  same((await AP.all(page, '.ap-rules-h')), ['Words, on pictures and in text', 'Pictures'], '99’s two groups');
  ok((await page.$$('[data-ap-kind="clear"]')).length === 13 && (await AP.txt(page, '[data-ap-rule="alt_missing"]')).endsWith('1 of 1'), 'its 13 rules are all clear, "1 of 1" for the alt texts');
  ok((await AP.txt(page, '[data-ap-rules]')).endsWith('NicheInk reads the words on pictures it made. For your own pictures, you confirm. Notes never stop Download. A changed text brings a marked rule back.'), 'the lines of 99 and 99d');
  st.d.row.modules = [];
  await AP.open(page);
  ok(await AP.verdict(page) === '' && /No modules yet/.test(await AP.txt(page, '[data-ap-rules]')) && !(await page.$('[data-ap-rule]')), 'an empty page: no verdict, no row');

  /* ── B. The rows: red, marked, amber, then clear ── */
  const T = (id, text) => ({ id, type: 'text', src: null, text, x: 40, y: 40 + id * 90, w: 500, size: 40, color: '#FFFFFF', font: 'Inter', weight: 600 });
  await AP.mods(page, [
    AP.mod('single_left', 1, { text: { heading: 'Get Your Copy <img src=x onerror=alert(1)>', body: 'Start in 5 minutes.' } }, [AP.good(600, 600, { alt: '' })]),
    AP.mod('three_images', 2, {}, [AP.good(300, 300), AP.good(300, 300, { alt: 'A free bonus card' }), AP.good(300, 300)]),
    AP.mod('standard_text', 3, { text: { heading: 'A Bestselling Method', body: 'Plain words.' } })
  ]);
  const rows = await AP.found(page);
  same(rows.map((r) => r[0]).join(), 'red,red,red,red,note,note', 'red first, then amber');
  same(rows.map((r) => [r[3], r[4]]), [
    ['Go to Standard Single Left Image', ''], ['Go to Standard Single Left Image', 'Mark as OK'], ['Go to Standard Three Images & Text, picture 2', 'Mark as OK'],
    ['Go to Standard Text', 'Mark as OK'], ['Go to Standard Single Left Image', ''], ['Go to Standard Single Left Image', '']
  ],'each names its module, and the picture in Three Images; Mark as OK only on the rules that can be marked');
  ok(!(await page.$('[data-ap-rules] img')) && /get your copy/i.test(rows[1][2]), `a text of the writer is text, never a tag (${rows[1][2]})`);
  ok(await AP.verdict(page) === 'error: 4 rules to fix', `the head counts the rules (${await AP.verdict(page)})`);
  same(await page.$$eval('[data-ap-kind="note"] .ap-chip', (a) => a.map((e) => e.textContent)), ['Note', 'Note'], 'an amber row has the chip Note (a digit, and a number with no source in 02)');
  const kinds = await page.$$eval('[data-ap-rule]', (a) => a.map((e) => e.dataset.apKind));
  ok(kinds.indexOf('clear') === 6 && !(await page.$('[data-ap-kind="clear"][data-ap-rule="buy"]')) && !(await page.$('[data-ap-kind="clear"][data-ap-rule="alt_missing"]')), 'the clear rules come last, without the ones that found something');
  ok(await page.$$eval('[data-ap-found] > li', (a) => a.every((e) => { const b = [...e.querySelectorAll('button')], id = e.querySelector('.ap-rule-w').id; return e.querySelector('.ap-rule-icon svg') && b.every((x) => x.getAttribute('aria-describedby') === id); })), 'every row has an icon, and its buttons are tied to its words');

  /* ── C. Mark as OK: saved with the rev, a gray row with Undo ── */
  const rev = st.d.row.rev;
  await page.click('[data-ap-rule="buy"] [data-ap-mark]');
  await AP.saved(page);
  const w = AP.writes('book_aplus', 'PATCH');
  ok(w.length === 1 && w[0].query.includes(`rev=eq.${rev}`) && st.d.row.rev === rev + 1, `one save, where rev = ${rev}`);
  same(st.d.row.marks.map((m) => [m.rule, m.module, typeof m.hash]), [['buy', 'mod-1', 'string']], 'the mark is kept with its rule, its module and a hash of the text');
  ok(!/Get Your Copy/i.test(JSON.stringify(st.d.row.marks)), 'the text itself is not in it');
  const now = await AP.found(page);
  same([now.map((r) => r[0]).join(), now[3][1], now[3][4]], ['red,red,red,marked,note,note', rows[1][1], 'Undo'], 'the row goes under the open ones: marked, with Undo');
  ok((await AP.txt(page, '[data-ap-kind="marked"]')).includes('Marked as OK') && await AP.verdict(page) === 'error: 3 rules to fix', 'it says "Marked as OK"; the head counts one less');
  ok(/^data-ap-unmark=/.test(await AP.focused(page)) && /Marked as OK\. 3 rules to fix\./.test(await AP.status(page)), `the focus is on Undo, the status line says both (${await AP.focused(page)}; ${await AP.status(page)})`);
  await AP.open(page);
  ok((await AP.found(page)).filter((r) => r[0] === 'marked').length === 1, 'after a reload it is still marked');

  /* ── D. Undo ── */
  await page.click('[data-ap-unmark]');
  await AP.saved(page);
  ok(st.d.row.marks.length === 0 && (await AP.found(page))[0][0] === 'red' && await AP.focused(page) === `data-ap-mark=${await page.$eval('[data-ap-rule="buy"] [data-ap-mark]', (e) => e.dataset.apMark)}`, 'Undo: the rule is open again, saved, the focus on Mark as OK');

  /* ── E. A changed text brings the rule back ── */
  await page.click('[data-ap-rule="boast"] [data-ap-mark]');
  await AP.saved(page);
  const H = '[data-ap-module]:nth-child(3) [data-ap-heading]';
  await page.fill(H, 'The Bestselling Study Method');
  await page.waitForFunction(() => { const e = document.querySelector('[data-ap-rule="boast"]'); return e && e.dataset.apKind === 'red'; }, null, { timeout: 3000 });
  ok(true, 'another text with the same word: the rule is back');
  await AP.saved(page);
  ok(st.d.row.marks.length === 0, 'and the old mark is gone from the save');
  await page.fill(H, 'The Study Method');
  await page.waitForSelector('[data-ap-rule="boast"][data-ap-kind="clear"]', { timeout: 3000 });
  ok(await AP.verdict(page) === 'error: 3 rules to fix', 'without the word it is all clear');
  await AP.saved(page);
  ok(await AP.storedOk(page), 'the database takes the page');
  AP.allowList(ok);
  return log.join('\n');
};

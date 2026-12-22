// v3 stage 3 Part 9: Add module (99e card 16). KDP's 17 modules by KDP's names, 7 with Add and 10 with "Make this one on
// KDP"; the dialog's keyboard; each new module empty, at its size, stored as 0044 takes it; no AI; 5 at most.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.mods(page, []);

  const ON = ['Standard Image Header With Text', 'Standard Single Left Image', 'Standard Single Right Image', 'Standard Three Images & Text', 'Standard Image & Dark Text Overlay', 'Standard Image & Light Text Overlay', 'Standard Text'];
  const OFF = ['Standard Company Logo', 'Standard Comparison Chart', 'Standard Four Image & Text', 'Standard Four Image/Text Quadrant', 'Standard Multiple Image Module A', 'Standard Product Description Text',
    'Standard Single Image & Highlights', 'Standard Single Image & Sidebar', 'Standard Single Image & Specs Detail', 'Standard Technical Specifications'];

  await page.click('[data-ap-add]');
  await AP.dialog(page, 'add');
  const rows = await page.$$eval('[data-ap-kdp-row]', (a) => a.map((r) => { const b = r.querySelector('button'), off = r.querySelector('.ap-kdp-off'); return { name: r.querySelector('[data-ap-kdp-name]').textContent,
    what: r.querySelector('.ap-kdp-name .hint').textContent, add: b && b.getAttribute('aria-label'), h: b && Math.round(b.getBoundingClientRect().height), off: off && off.textContent }; }));
  ok(rows.length === 17 && new Set(rows.map((r) => r.name)).size === 17, `17 rows, each once (${rows.length})`);
  ok(rows.filter((r) => r.add).map((r) => r.name).join('|') === ON.join('|'), `7 with Add, by KDP's names (${rows.filter((r) => r.add).map((r) => r.name).join(', ')})`);
  ok(rows.filter((r) => r.off).map((r) => r.name).join('|') === OFF.join('|') && rows.filter((r) => r.off).every((r) => r.off.startsWith('Make this one on KDP') && !r.add), `10 with "Make this one on KDP" and no button (${rows.filter((r) => r.off).length})`);
  ok(rows.find((r) => r.name === 'Standard Comparison Chart').off === 'Make this one on KDP. It needs your books’ ASINs, and KDP has them.', 'the comparison chart says why');
  ok(rows.every((r) => r.what.length > 10 && r.what.length < 90 && !r.what.includes('—')), 'each row says in a short line what the module is');
  const lineOf = (n) => rows.find((r) => r.name === n).what;
  ok(lineOf('Standard Image & Dark Text Overlay') === 'One very wide picture with your words in dark letters on a light box. 1940 × 600.' && lineOf('Standard Image & Light Text Overlay') === 'One very wide picture with your words in light letters on a dark box. 1940 × 600.', 'the overlay lines: dark letters on a light box, light letters on a dark box');
  ok(rows.filter((r) => r.add).every((r) => r.add === `Add ${r.name}` && r.h >= 44), 'each Add names its module and is 44 px high');
  ok((await AP.txt(page, 'dialog[data-ap-dialog]')).includes('NicheInk makes 7 of KDP’s 17 modules. Add the others in your A+ manager on KDP.'), 'the line under the list');
  ok((await page.$$('[data-ap-add-role]')).length === 5, 'the 5 story pictures are still offered');

  // Keyboard: the focus starts inside, Tab goes round, Escape closes and gives the focus back; nothing is written.
  const at = () => page.evaluate(() => ({ inside: !!document.activeElement.closest('dialog'), t: document.activeElement.textContent.trim(), role: document.activeElement.hasAttribute('data-ap-add-role'), add: document.activeElement.hasAttribute('data-ap-add') }));
  ok((await at()).role, 'the focus starts on the first choice');
  await page.keyboard.press('Shift+Tab');
  ok((await at()).t === 'Close', 'Shift+Tab goes to Close, the last one');
  await page.keyboard.press('Tab');
  ok((await at()).role, 'Tab goes back to the first');
  await page.keyboard.press('Escape');
  await AP.gone(page);
  ok((await at()).add && !st.writes.length, 'Escape closes it, the focus is on Add module again, nothing was written');

  // The keyboard adds one too.
  await page.click('[data-ap-add]');
  await AP.dialog(page, 'add');
  await page.focus('[data-ap-add-type="single_left"]');
  await page.keyboard.press('Enter');
  await AP.gone(page);
  await AP.saved(page);
  const one = await page.evaluate(() => ({ focus: document.activeElement.textContent, say: document.querySelector('[data-step-status]').textContent, count: document.querySelector('[data-ap-count]').textContent }));
  ok(one.focus === 'Module 01, Standard Single Left Image' && one.say === 'Standard Single Left Image added as module 01. Its picture is empty.' && one.count.startsWith('1 of 5'), `the new card has the focus and the status line says it (${JSON.stringify(one)})`);

  // Each type, empty and at its size.
  await AP.addType(page, 'three_images');
  await AP.addType(page, 'image_overlay', 'light');
  await AP.addType(page, 'standard_text');
  await AP.addType(page, 'image_header');
  const m = st.d.row.modules;
  ok(m.map((x) => x.type).join() === 'single_left,three_images,image_overlay,standard_text,image_header', `each goes to the end (${m.map((x) => x.type)})`);
  ok(m.map((x) => x.pics.length).join() === '1,3,1,0,1' && m.every((x) => x.role === null && !x.text.heading && !x.text.body), `1, 3, 1, 0 and 1 pictures, no words (${m.map((x) => x.pics.length)})`);
  ok(m.every((x) => x.pics.every((p) => !p.layers.length && !p.made && !p.own && !p.alt && !p.prompt)), 'every picture is empty');
  ok(m[1].pics.every((p) => p.text && p.text.heading === '' && p.text.body === '') && !m[0].pics[0].text, 'only Three Images has a text per picture');
  ok(m[2].look === 'light' && m.filter((x) => 'look' in x).length === 1, 'the overlay keeps its look, no other module has one');
  ok(await AP.storedOk(page), 'the database takes the page');
  const what = await AP.all(page, '[data-ap-module] .ap-mod-title .hint');
  ok(what[0].endsWith('picture 600 × 600') && what[1].endsWith('3 pictures, 600 × 600 each') && what[2].endsWith('picture 1940 × 600') && what[3].endsWith('no picture') && what[4].endsWith('picture 970 × 600'), `each card says its size (${what.join(' / ')})`);
  const none = await page.$$eval('[data-ap-drawn="empty"]', (a) => a.map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent, ratio: +(r.width / r.height).toFixed(2) }; }));
  ok(none.length === 6 && none.every((e) => e.t === 'No picture yet') && none.map((e) => e.ratio).join() === '1,1,1,1,3.23,1.62', `6 empty places in the picture's own shape (${JSON.stringify(none)})`);
  ok(!(await page.$('[data-ap-chip][data-level="ok"]')) && !(await page.$('[data-ap-alt-need]:not([hidden])')), 'an empty module is not Ready, and does not ask for alt text yet');
  ok(!st.gen.length, 'no AI call');

  // 5 of 5.
  ok((await page.getAttribute('[data-ap-add]', 'aria-disabled')) === 'true' && (await AP.txt(page, '#ap-add-full')).startsWith('A page holds 5 modules'), '5 of 5: Add module is off, with its words');
  await page.click('[data-ap-add]', { force: true });
  ok(!(await page.$('dialog[data-ap-dialog]')), 'pressed anyway: nothing opens');
  await AP.open(page);
  ok((await AP.names(page)).join('|') === ['Standard Single Left Image', 'Standard Three Images & Text', 'Standard Image & Light Text Overlay', 'Standard Text', 'Standard Image Header With Text'].join('|'), 'after a reload the 5 cards are there');
  AP.allowList(ok);
  return log.join('\n');
};

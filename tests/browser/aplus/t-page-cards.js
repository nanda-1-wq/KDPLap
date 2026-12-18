// v3 stage 3 Part 5: the module cards (design 99): name, what it is, the KDP module and its size, Ready, the alt
// text and its counter (red over 100, kdpAplusRules.LIMITS.alt), the prompt, Copy, "Text under the picture" (99d
// card 6), Move up and Move down (aria-disabled at the ends), each change saved. Edit picture is on from Part 6;
// Change picture is off until Part 7. Missing facts (99d card 2): the Open links, fewer modules.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.open(page);
  await AP.saved(page);

  const first = await page.evaluate(() => {
    const c = document.querySelector('[data-ap-module]');
    const b = (s) => c.querySelector(s);
    return {
      label: c.getAttribute('aria-labelledby') && document.getElementById(c.getAttribute('aria-labelledby')).textContent,
      hint: b('.ap-mod-title .hint').textContent, chip: b('[data-ap-chip]') && b('[data-ap-chip]').innerText.trim(),
      up: b('[data-ap-up]').getAttribute('aria-disabled'), down: b('[data-ap-down]').getAttribute('aria-disabled'),
      edit: [...c.querySelectorAll('.ap-mod-acts button')].map((x) => `${x.innerText.trim()}:${x.disabled}`),
      alt: b('[data-ap-alt-count]').innerText.trim(), altLabel: b('label[for^="ap-alt-"]').textContent,
      under: b('.ap-under').innerText.replace(/\s+/g, ' ').trim(),
      sizes: [...c.querySelectorAll('button')].map((x) => ({ t: x.getAttribute('aria-label') || x.innerText.trim(), h: x.getBoundingClientRect().height })).filter((x) => x.h < 44).map((x) => `${x.t}: ${x.h}`)
    };
  });
  ok(first.label === 'Module 01, The core promise', `the card is named for a screen reader (${first.label})`);
  ok(first.hint === 'Introduces the book and who it’s for · KDP module: Standard Image Header With Text · picture 970 × 600', `what it is, its KDP module and size (${first.hint})`);
  ok(first.chip === 'Ready', `the chip says Ready (${first.chip})`);
  ok(first.up === 'true' && first.down === null, `Move up is off on the first card only (${first.up}, ${first.down})`);
  // Part 6: Edit picture is on (the editor, t-editor-*.js); Change picture stays off until Part 7.
  ok(first.edit.join() === 'Edit picture:false,Change picture:true', `Edit picture on, Change picture off (${first.edit})`);
  ok(/^\d+ characters$/.test(first.alt) && first.altLabel === 'Alt text for the picture', `the alt counter (${first.alt})`);
  ok(/Add text under the picture$/.test(first.under), `the text under the picture starts closed (${first.under})`);
  ok(!first.sizes.length, `every button is 44 px high at least (${first.sizes})`);

  // The alt text: the counter counts as you type, red with an icon and a word over 100; the change is saved.
  const alt = '[data-ap-module]:first-child [data-ap-alt]';
  await page.fill(alt, 'x'.repeat(101));
  const over = await page.evaluate(() => {
    const n = document.querySelector('[data-ap-module] [data-ap-alt-count]');
    return { text: n.innerText.trim(), level: n.dataset.level, svg: !!n.querySelector('svg'), color: getComputedStyle(n).color };
  });
  const danger = await page.evaluate(() => { const p = document.createElement('p'); p.style.color = 'var(--danger)'; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; });
  ok(over.text === '101 characters, 100 at most' && over.level === 'over' && over.svg && over.color === danger, `over 100: red, an icon and the limit (${JSON.stringify(over)})`);
  await page.fill(alt, 'x'.repeat(100));
  const at = await page.$eval('[data-ap-module] [data-ap-alt-count]', (n) => ({ t: n.innerText.trim(), l: n.dataset.level || '' }));
  ok(at.t === '100 characters' && !at.l, `at 100: plain (${JSON.stringify(at)})`);
  await page.fill(alt, 'The cover of Micro Study Habits beside the words Study in ten minutes a day');
  await AP.saved(page, 'saving').catch(() => {});
  await AP.saved(page);
  ok(st.d.row.modules[0].pics[0].alt === 'The cover of Micro Study Habits beside the words Study in ten minutes a day', 'the alt text is saved');
  const aria = await page.$eval('[data-ap-module] [data-ap-pic]', (e) => e.getAttribute('aria-label'));
  ok(aria === 'Picture 01: The cover of Micro Study Habits beside the words Study in ten minutes a day', `the picture's name follows the alt text (${aria})`);

  // The prompt: a counter with no limit color; saved.
  await page.fill('[data-ap-module] [data-ap-prompt]', 'A desk by a window at dawn. No text.');
  await AP.saved(page);
  ok(st.d.row.modules[0].pics[0].prompt === 'A desk by a window at dawn. No text.', 'the prompt is saved');

  // Copy: the alt text goes to the clipboard.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: AP.base });
  await page.click('[data-ap-module] [data-ap-copy="alt"]');
  await page.waitForTimeout(150);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  ok(clip === 'The cover of Micro Study Habits beside the words Study in ten minutes a day' && (await AP.status(page)) === 'Alt text copied.', `Copy (${clip.slice(0, 20)}…, ${await AP.status(page)})`);

  // Text under the picture (99d card 6): opens with the focus in Headline, counts, saves, Remove text empties it.
  await page.click('[data-ap-module] [data-ap-text-open]');
  const focus = await page.evaluate(() => document.activeElement.matches('[data-ap-heading]'));
  ok(focus, 'Add text under the picture puts the focus in Headline');
  await page.fill('[data-ap-module] [data-ap-heading]', 'Ten minutes, every day');
  await page.fill('[data-ap-module] [data-ap-body]', 'Short blocks you can keep, even after a full shift.');
  const counts = await page.evaluate(() => [...document.querySelectorAll('[data-ap-module]:first-child [data-ap-heading-count], [data-ap-module]:first-child [data-ap-body-count]')].map((e) => e.textContent));
  ok(counts.join('|') === 'optional · 22 / 160|optional · 51 / 1,000', `Headline and Body text count (${counts.join('|')})`);
  await AP.saved(page);
  ok(JSON.stringify(st.d.row.modules[0].text) === JSON.stringify({ heading: 'Ten minutes, every day', body: 'Short blocks you can keep, even after a full shift.' }), 'the text under the picture is saved');
  await AP.open(page);
  const kept = await page.$eval('[data-ap-module] [data-ap-heading]', (e) => e.value).catch(() => null);
  ok(kept === 'Ten minutes, every day', 'opened again, the text under the picture shows open');
  await page.click('[data-ap-module] [data-ap-text-remove]');
  await AP.saved(page);
  ok(!st.d.row.modules[0].text.heading && !st.d.row.modules[0].text.body && !!(await page.$('[data-ap-module] [data-ap-text-open]')), 'Remove text empties it and closes it');

  // Move down and Move up: the order is saved at once, the focus stays on the button, the status line says where.
  await page.click('[data-ap-module]:nth-child(1) [data-ap-down]');
  await AP.saved(page);
  ok(AP.roles().join() === 'method,promise,benefits,inside,change', `Move down saves the new order (${AP.roles()})`);
  const after = await page.evaluate(() => ({ focus: document.activeElement.matches('[data-ap-down]') && document.activeElement.closest('[data-ap-module]').querySelector('h2').textContent, say: document.querySelector('[data-step-status]').textContent }));
  ok(after.focus === 'Module 02, The core promise' && after.say === 'Module 01 moved down. It is module 02 now.', `the focus moves with the card (${JSON.stringify(after)})`);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await AP.saved(page);
  ok(AP.roles().join() === 'promise,method,benefits,inside,change', `Move up with the keyboard (${AP.roles()})`);
  await page.click('[data-ap-module]:last-child [data-ap-down]', { force: true });
  await page.waitForTimeout(200);
  ok(AP.roles().join() === 'promise,method,benefits,inside,change', 'Move down on the last card does nothing');
  const names = await AP.names(page);
  ok(names[0] === 'The core promise' && names[4] === 'The transformation', 'the numbers follow the order');

  // Missing facts (99d card 2): no cover, 03 not locked, no chapters → the list with its Open links, fewer modules.
  st.d.cover = null;
  st.d.positioning.locked_at = null;
  st.d.chapters = [];
  st.d.row = null;
  st.d.history = [];
  st.writes.length = 0;
  await AP.open(page);
  const miss = await page.evaluate(() => {
    const m = document.querySelector('[data-ap-missing]');
    return m && { title: m.querySelector('.ap-ban-title').textContent, rows: [...m.querySelectorAll('[data-ap-need]')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()),
      hrefs: [...m.querySelectorAll('a')].map((a) => a.getAttribute('href').replace(/^.*step=/, '')) };
  });
  ok(miss && miss.title === 'A few things come first' && miss.rows.join('|') === 'No cover yet · Open 09 Cover|03 Positioning is not locked · Open 03 Positioning|No chapters in the outline · Open 05 Outline' && miss.hrefs.join() === '9,3,5',
    `what is missing, with its Open link (${JSON.stringify(miss)})`);
  const thin = await AP.names(page);
  ok(thin.length < 5, `fewer facts, fewer modules (${thin.join('|') || 'none'})`);
  ok(!JSON.stringify(st.d.row.modules).includes('ten minutes a day, even after a full shift'), 'nothing of an unlocked 03 is on the page');
  await page.click('[data-ap-missing] a[data-go="3"]');
  await AP.title(page, 'Positioning');
  ok(/step=3/.test(await page.evaluate(() => location.search)), 'Open 03 Positioning opens 03');

  AP.allowList(ok);
  return log.join('\n');
};

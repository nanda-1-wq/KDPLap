// v3 stage 1 Part 6 (designs 97, 97b): the Description card. The editor (B, I, list, H as h4), every paste and every
// save through cleanHtml, the counter with the tags, the notes of checkDescription, "Verify: no source" under the box,
// the Ready row and the Listing preview. Nothing the user pastes can run or reach the save as more than the 8 tags.
const test = async page => {
  const { log, ok } = MD.log();
  const st = globalThis.__store;
  const ED = MD.ED;
  const patches = () => st.writes.filter((w) => w.table === 'book_metadata' && w.update).map((w) => w.update);
  const settle = (ms = 1200) => page.waitForTimeout(ms);
  const count = () => MD.txt(page, '[data-desc-count]').catch(() => '');
  const clear = async () => { await page.click(ED); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.press('Delete'); };
  await page.setViewportSize({ width: 1440, height: 900 });

  /* ── A. Empty ── */
  await MD.open(page);
  await MD.ready(page);
  ok(await page.$eval(ED, (e) => e.isContentEditable && e.getAttribute('role') === 'textbox' && e.getAttribute('aria-multiline') === 'true').catch(() => false), 'the box is a multiline text box');
  ok(await page.$eval(ED, (e) => (e.getAttribute('aria-labelledby') || '').split(' ').some((i) => document.getElementById(i))).catch(() => false), 'the box is named by the card title');
  const bar = await page.$$eval('[role="toolbar"][aria-label="Formatting"] button', (a) => a.map((b) => `${b.getAttribute('aria-label')}:${b.getAttribute('aria-pressed')}`)).catch(() => []);
  ok(bar.join() === 'Bold:false,Italic:false,Bulleted list:false,Heading:false', `toolbar: ${bar}`);
  ok((await page.$$eval('[role="toolbar"] button', (a) => a.every((b) => b.getBoundingClientRect().width >= 44 && b.getBoundingClientRect().height >= 44)).catch(() => false)), 'toolbar buttons are 44 px');
  ok(await count() === '0 of 4,000 characters', `counter: "${await count()}"`);
  ok(/KDP counts the HTML tags too\./.test(await MD.txt(page, '[data-desc-hint]').catch(() => '')), 'the hint says that tags count');
  ok(await page.$('[data-ai-btn="shorten"]') === null, 'no Shorten button at 0 characters');
  ok(patches().length === 0, 'opening saves nothing');

  /* ── B. Typing, B and I, H, the list ── */
  await page.click(ED);
  await page.keyboard.type('Study in ten ');
  await page.click('[data-cmd="bold"]');
  await page.keyboard.type('minutes');
  ok(await page.$eval('[data-cmd="bold"]', (b) => b.getAttribute('aria-pressed') === 'true').catch(() => false), 'Bold is pressed while the caret is in bold');
  await page.click('[data-cmd="bold"]');
  await page.keyboard.press('ControlOrMeta+I');
  await page.keyboard.type(' a day');
  await page.keyboard.press('ControlOrMeta+I');
  await page.keyboard.press('Enter');
  await page.click('[data-cmd="heading"]');
  await page.keyboard.type('Inside');
  await page.keyboard.press('Enter');
  await page.click('[data-cmd="list"]');
  await page.keyboard.type('One');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Two');
  await settle();
  const typed = st.meta.description;
  ok(typed === '<p>Study in ten <b>minutes</b><i> a day</i></p><h4>Inside</h4><ul><li>One</li><li>Two</li></ul>'
    || typed === '<p>Study in ten <b>minutes</b> <i>a day</i></p><h4>Inside</h4><ul><li>One</li><li>Two</li></ul>', `saved: ${typed}`);
  ok(await count() === `${typed.length} of 4,000 characters`, `the counter counts the tags: ${await count()} (${typed.length})`);
  ok(Object.keys(patches().at(-1)).every((k) => ['description', 'unsourced'].includes(k)), `the description goes out alone: ${Object.keys(patches().at(-1))}`);
  ok(/Saved/.test(await MD.txt(page, '[data-saved-line]')), 'the Saved line');
  // Cmd/Ctrl+U and strikethrough are not tags KDP takes
  await page.keyboard.press('ControlOrMeta+U');
  await page.keyboard.type('x');
  ok(await page.$(`${ED} u`) === null, 'underline does nothing');
  // the heading button takes the heading away again
  await clear();
  await page.click('[data-cmd="heading"]');
  await page.keyboard.type('Title');
  await page.click('[data-cmd="heading"]');
  await settle();
  ok(!/h4/.test(st.meta.description) && /Title/.test(st.meta.description), `H twice: plain again (${st.meta.description})`);
  // the toolbar with the keyboard: one tab stop, arrow keys
  await page.focus('[data-cmd="bold"]');
  await page.keyboard.press('ArrowRight');
  ok(await page.evaluate(() => document.activeElement.dataset.cmd) === 'italic', 'arrow right moves in the toolbar');
  ok(await page.$$eval('[role="toolbar"] button', (a) => a.filter((b) => b.tabIndex === 0).length) === 1, 'one tab stop in the toolbar');

  /* ── C. Paste: cleaned, nothing runs ── */
  await clear();
  await page.evaluate(() => { window.__xss = 0; });
  await MD.paste(page, { 'text/html': '<meta charset="utf-8"><h1 style="color:red" onclick="window.__xss=1">Big</h1><p class="MsoNormal"><strong>Bold</strong> and <em>soft</em> <a href="javascript:window.__xss=1">link</a></p>'
    + '<img src=x onerror="window.__xss=1"><svg onload="window.__xss=1"></svg><script>window.__xss=1</script><iframe srcdoc="<script>parent.__xss=1</script>"></iframe><ul><li>One<ul><li>Deep</li></ul></li></ul><table><tr><td>A</td><td>B</td></tr></table>',
  'text/plain': 'no' });
  await settle();
  ok(await page.evaluate(() => window.__xss) === 0, 'pasted code does not run');
  const dom = await page.$eval(ED, (e) => [...e.querySelectorAll('*')].filter((n) => !['P', 'BR', 'B', 'I', 'H4', 'UL', 'OL', 'LI', 'SPAN'].includes(n.tagName) || [...n.attributes].some((a) => a.name !== 'style')).map((n) => n.outerHTML));
  ok(dom.length === 0, `nothing but our tags in the box: ${dom.join(' ').slice(0, 200)}`);
  ok(/<h4>Big<\/h4>/.test(st.meta.description) && /<b>Bold<\/b> and <i>soft<\/i> link/.test(st.meta.description) && /Deep/.test(st.meta.description) && !/script|onerror|href|class|style/.test(st.meta.description), `saved clean: ${st.meta.description}`);
  await clear();
  await MD.paste(page, { 'text/plain': 'First <b>line</b>\nsame paragraph\n\nSecond & last' });
  await settle();
  ok(st.meta.description === '<p>First &lt;b&gt;line&lt;/b&gt;<br>same paragraph</p><p>Second &amp; last</p>', `plain text: lines and paragraphs, tags as words (${st.meta.description})`);
  // dropped from another page: cleaned too
  await clear();
  await page.evaluate((sel) => {
    const el = document.querySelector(sel), b = el.getBoundingClientRect(), d = new DataTransfer();
    d.setData('text/html', '<img src=x onerror="window.__xss=1"><b>Dropped</b>');
    el.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true, clientX: b.x + 20, clientY: b.y + 20 }));
  }, ED);
  await settle();
  ok(/Dropped/.test(st.meta.description) && !/img/.test(st.meta.description) && await page.evaluate(() => window.__xss) === 0 && await page.$(`${ED} img`) === null, `a drop is cleaned (${st.meta.description})`);

  /* ── D. A hostile saved value is cleaned before it is drawn ── */
  await MD.with(page, { description: '<p>Saved</p>' });
  await page.evaluate(() => { window.__xss = 0; });
  st.meta.description = '<p>Saved<img src=x onerror="window.__xss=1"></p>';
  await MD.open(page); await MD.ready(page); await page.waitForTimeout(300);
  ok(await page.$(`${ED} img`) === null && await page.$('[data-lp-desc] img') === null && !(await page.evaluate(() => window.__xss)), 'a saved value is cleaned before innerHTML');

  /* ── E. Notes, red and amber ── */
  await MD.with(page, { description: '<p>See www.mysite.com today. Only $5 on sale.</p>' });
  let n = await MD.notes(page, '[data-notes="description"]');
  ok(n[0] === 'red:Remove the web address. KDP does not allow links in the description.' && n.some((x) => /^amber:This looks like a price/.test(x)), `notes: ${n.join(' | ')}`);
  ok(await page.$eval(ED, (e) => e.getAttribute('aria-invalid') === 'true' && (e.getAttribute('aria-describedby') || '').split(' ').every((i) => document.getElementById(i))).catch(() => false), 'red: invalid and described');
  ok(/1 to fix/.test(await MD.txt(page, '[data-desc-chip]').catch(() => '')), 'chip: 1 to fix');

  /* ── F. Over 4,000: red, the text is kept and saved ── */
  const exact = `<p>${'abcd '.repeat(840)}abcde</p>`;        // 4,205 characters and 7 of the tags: 4,212 (97b)
  await MD.with(page, { description: exact });
  ok(await count() === '4,212 of 4,000 characters', `counter: ${await count()}`);
  ok(await page.$eval('[data-desc-count]', (e) => getComputedStyle(e).color === 'rgb(180, 35, 24)').catch(() => false), 'the counter is red');
  n = await MD.notes(page, '[data-notes="description"]');
  ok(n[0] === 'red:212 characters over. KDP stops the description at 4,000, so the end would be cut.', `note: ${n[0]}`);
  ok(await page.$eval('[data-ed]', (e) => getComputedStyle(e).borderTopColor === 'rgb(180, 35, 24)').catch(() => false), 'the box border is red');
  ok(/Shorten to 4,000/.test(await MD.txt(page, '[data-ai-btn="shorten"]').catch(() => '')), 'the Shorten to 4,000 button');
  await page.click(ED);
  await MD.toEnd(page);
  await page.keyboard.type(' more');
  await settle();
  ok(st.meta.description.length >= 4216 && / more<\/p>$/.test(st.meta.description), `over the limit is kept and saved (${st.meta.description.length})`);
  // a paste that would pass what NicheInk can keep (12,000) is refused with words, the text stays
  const was = await MD.html(page);
  await MD.paste(page, { 'text/plain': 'x '.repeat(4500) });
  ok(await MD.html(page) === was && (await MD.notes(page, '[data-notes="description"]')).some((x) => /red:That paste is too long/.test(x)), 'a paste over 12,000 in all is not put in, and says so');

  // typed past 12,000: the database would refuse it, so it is not sent, and the other fields still save
  await MD.with(page, { description: `<p>${'abcd '.repeat(2397)}abcde</p>` });   // 11,997
  await page.click(ED);
  await MD.toEnd(page);
  await page.keyboard.type(' too long');
  await page.fill('[data-f="edition"]', '2nd');
  await settle();
  ok(st.meta.description.length === 11997 && st.meta.edition === '2nd' && (await MD.notes(page, '[data-notes="description"]')).some((x) => /red:NicheInk can save 12,000 characters\. Your last changes are not saved/.test(x)), 'over 12,000: not sent, said, the edition still saves');
  await MD.toEnd(page);
  for (let i = 0; i < ' too long'.length; i++) await page.keyboard.press('Backspace');
  await page.keyboard.type('f');
  await settle();
  ok(/abcdef<\/p>$/.test(st.meta.description) && !(await MD.notes(page, '[data-notes="description"]')).some((x) => /not saved/.test(x)), 'shorter again: it saves');

  /* ── G. Verify: no source: under the box, never in the text; it goes when the number goes ── */
  await MD.with(page, { description: '<p>About 70% of adults stop. 1,200 readers.</p>', unsourced: ['70', '1200'] });
  const un = () => MD.txt(page, '[data-unsourced]').catch(() => '');
  ok(/Verify: no source/.test(await un()) && /70/.test(await un()) && /1200|1,200/.test(await un()), `the list: "${await un()}"`);
  ok(!/Verify/.test(await page.$eval(ED, (e) => e.textContent)), 'not in the text');
  await page.click(ED);
  await MD.toEnd(page);
  for (let i = 0; i < ' 1,200 readers.'.length; i++) await page.keyboard.press('Backspace');
  ok(/70/.test(await un()) && !/200/.test(await un()), 'the number left the text: it left the list');
  await settle();
  ok(JSON.stringify(st.meta.unsourced) === '["70"]', `saved list: ${JSON.stringify(st.meta.unsourced)}`);
  await page.keyboard.type(' 1,200 readers.');
  ok(/1,?200/.test(await un()), 'typed back (or undone): it is on the list again');
  await clear();
  await settle();
  ok(await page.$eval('[data-unsourced]', (e) => !e.textContent.trim()) && st.meta.unsourced.length === 0 && st.meta.description === '', 'an empty box: no list, saved empty');

  /* ── H. Ready row, chip and preview ── */
  await MD.with(page, { unsourced: [], description: `<p><b>Study in ten minutes a day, even after a full shift.</b></p><p>You want to learn &amp; rest. ${'small habits '.repeat(20)}end</p><ul><li>One</li></ul>` });
  const len = st.meta.description.length;
  ok(await MD.txt(page, 'button[data-jump="description"] .meta-rd-text') === `${len} characters`, 'Ready row: the characters');
  ok(await MD.txt(page, '[data-desc-chip]').catch(() => '') === 'Ready', 'chip: Ready');
  let lp = await MD.txt(page, '[data-lp-desc]').catch(() => '');
  ok(/^Study in ten minutes a day, even after a full shift\. You want to learn & rest\./.test(lp) && /…$/.test(lp) && lp.length <= 201 && lp.length > 170, `preview: about 200 plain characters (${lp.length})`);
  ok(await MD.txt(page, '[data-lp-more]').catch(() => '') === 'Read more', '"Read more"');
  await page.click('[data-lp-more]').catch(() => {});
  ok(await page.$eval('[data-lp-desc] li', (e) => e.textContent === 'One').catch(() => false) && await MD.txt(page, '[data-lp-more]') === 'Read less', 'Read more shows the whole description');
  await page.click('[data-jump="description"]');
  ok(await page.evaluate(() => document.activeElement.dataset.f) === 'description', 'the Ready row jumps into the box');
  await clear();
  lp = await MD.txt(page, '[data-lp-desc]').catch(() => '');
  ok(lp === 'No description yet' && await page.$('[data-lp-more]') === null, 'empty: "No description yet", no Read more');
  await settle();   // an unsaved edit would ask before the next test opens its page

  /* ── The space between two paragraphs (97) ── */
  await MD.with(page, { description: '<p>One.</p><p>Two.</p><ul><li>a</li></ul>' });
  ok((await page.$$eval(`${ED} > *`, (a) => a.map((e) => getComputedStyle(e).marginTop).join())) === '0px,12px,12px', 'paragraphs and lists stand apart in the box (97)');
  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

// v3 stage 1 Part 5 (design 97): Print details from 08, the ISBN choice, "Ready for 11 Publish" (readyRows, each row
// jumps to its field, no Finish yet, nothing said about Next) and the Listing preview (the exported cover as Books
// draws it, design 96, else the placeholder). Plus today's autosave behavior: a failed save shows Retry.
const test = async page => {
  const { log, ok } = MD.log();
  const st = globalThis.__store;
  const patches = () => st.writes.filter((w) => w.table === 'book_metadata' && w.update).map((w) => w.update);
  const settle = async (ms = 400) => { await page.waitForTimeout(ms); };
  const prt = '.meta-main > section[aria-labelledby="meta-h-prt"]';
  const rd = '.meta-side > section[aria-labelledby="meta-h-rd"]';
  const lp = '.meta-side > section[aria-labelledby="meta-h-lp"]';
  const rows = () => page.$$eval(`${rd} [data-ready] li`, (a) => a.map((l) => {
    const b = l.querySelector('button[data-jump]');
    return { jump: b && b.dataset.jump, label: (l.querySelector('.meta-rd-label') || {}).textContent, text: (l.querySelector('.meta-rd-text') || {}).textContent, done: b && b.dataset.done, level: b && b.dataset.level };
  }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await MD.open(page);
  await MD.ready(page);

  /* ── A. Print details: 08's values, fixed words, Open 08 ── */
  const pr = await page.$$eval(`${prt} [data-print] > div`, (a) => a.map((d) => [...d.children].map((c) => c.textContent.trim()).join('=')));
  ok(pr.join('|') === 'Ink and paper=Black and white on white paper|Trim size=6 × 9 in|Bleed=No bleed|Pages=48|Cover finish=You choose matte or glossy on KDP', `print rows: ${pr.join('|')}`);
  ok(await MD.txt(page, `${prt} [data-go="8"]`).catch(() => '') === 'Open 08', '"Open 08" in the card head');
  const isbn = await page.$$eval('input[name="meta-isbn_choice"]', (a) => a.map((x) => `${x.value}:${x.checked}`));
  ok(isbn.join('|') === 'kdp:false|own:false', `ISBN: nothing preselected (${isbn.join('|')})`);
  ok(await MD.txt(page, `${prt} legend`).catch(() => '') === 'ISBN for the paperback', 'ISBN legend');
  ok(/KDP gives it when you set up the paperback\. Add it in 08 Format, then export the Print PDF again\./.test(await MD.txt(page, `${prt} label:has(input[value="kdp"])`).catch(() => '')), 'the KDP ISBN hint');
  await page.check('input[name="meta-isbn_choice"][value="own"]');
  await settle();
  ok(st.meta.isbn_choice === 'own', 'own: saved');
  ok(/Add your ISBN in 08/.test(await MD.txt(page, '[data-isbn-note]').catch(() => '')), 'own and no ISBN in 08: "Add your ISBN in 08"');
  await page.check('input[name="meta-isbn_choice"][value="kdp"]');
  await settle();
  ok(st.meta.isbn_choice === 'kdp' && await page.$('[data-isbn-note]') === null, 'kdp: saved, no note');
  st.print = { trim: '5.5x8.5', paper: 'cream', isbn: '978-1-234567-89-7', pdf: null };
  st.meta.isbn_choice = 'own';
  await MD.open(page);
  await MD.ready(page);
  const pr2 = await page.$$eval(`${prt} [data-print] > div`, (a) => a.map((d) => [...d.children].map((c) => c.textContent.trim()).join('=')));
  ok(pr2[0] === 'Ink and paper=Black and white on cream paper' && pr2[1] === 'Trim size=5.5 × 8.5 in' && pr2[3] === 'Pages=No Print PDF yet', `cream, 5.5 × 8.5, no PDF: ${pr2.join('|')}`);
  ok(await page.$('[data-isbn-note]') === null && /978-1-234567-89-7/.test(await MD.txt(page, '[data-isbn-own]').catch(() => '')), 'own with an ISBN in 08: the number, read-only');
  await page.click(`${prt} [data-go="8"]`);
  await page.waitForFunction(() => /step=8/.test(location.search), null, { timeout: 5000 }).catch(() => {});
  ok(/step=8/.test(page.url()), '"Open 08" opens 08');
  st.print = { trim: '6x9', paper: 'white', isbn: null, pdf: { pages: 48, created_at: new Date().toISOString(), current: true } };
  st.meta.isbn_choice = null;

  /* ── B. Ready for 11 Publish: the 7 rows of readyRows, the hint, no Finish ── */
  await MD.open(page);
  await MD.ready(page);
  let r = await rows();
  ok(r.map((x) => x.label).join('|') === 'Title, subtitle, author|Description|Keywords|Categories|Audience and rights|AI-generated content|Print details and ISBN', `row labels: ${r.map((x) => x.label).join('|')}`);
  ok(r.map((x) => x.jump).join() === 'title,description,keywords,categories,audience,ai,print', 'every row is a button that jumps');
  ok(r[0].done === 'true' && r[0].text === 'Done', `title row: ${JSON.stringify(r[0])}`);
  ok(r[1].done === 'false' && r[1].text === 'Not written' && r[1].level === 'amber', `description row: ${JSON.stringify(r[1])}`);
  ok(r[4].text === 'Not answered' && r[5].text === 'Not answered' && r[6].text === 'Choose the ISBN', `audience, ai, print: ${r[4].text}, ${r[5].text}, ${r[6].text}`);
  // Part 7: an open row now keeps Finish off, so the Part 5 hint ("Nothing here blocks") is gone.
  ok(!/Nothing here blocks/.test(await MD.txt(page, rd)), 'the Ready card does not say that nothing blocks');
  ok(!/Next/.test(await MD.txt(page, rd)), 'the Ready card says nothing about Next');
  ok(await page.$eval(`${rd} [data-finish]`, (b) => b.disabled || b.getAttribute('aria-disabled') === 'true').catch(() => false), 'Finish Metadata is there and off (Part 7)');
  ok(await page.$$eval(`${rd} button[data-jump]`, (a) => a.every((b) => b.getBoundingClientRect().height >= 44 && !!b.querySelector('svg, .meta-rd-dot'))), 'rows: 44 px, each with its mark');
  ok(await page.$eval(`${rd} button[data-jump="ai"] .meta-rd-label`, (e) => getComputedStyle(e).fontWeight === '600').catch(() => false), 'an amber row label is bold (97)');

  /* A row jumps to its field. */
  const jump = async (code) => { await page.click(`${rd} button[data-jump="${code}"]`); await page.waitForTimeout(250); return page.evaluate(() => { const a = document.activeElement; return a ? (a.dataset.f || a.name || a.id || a.tagName) : ''; }); };
  ok(await jump('audience') === 'meta-explicit', 'Audience: the explicit question');
  ok(await jump('ai') === 'meta-ai_used', 'AI: the yes/no');
  ok(await jump('print') === 'meta-isbn_choice', 'Print: the ISBN choice');
  ok(await jump('title') === 'meta-title', 'Title: the title field');
  ok(await jump('description') === 'description', 'Description: the box (Part 6)');
  st.meta.author_last = null;
  await MD.open(page);
  await MD.ready(page);
  ok((await rows())[0].text === 'Add the last name' && await jump('title') === 'author_last', 'no last name: the row says so and jumps to it');
  st.meta.author_last = 'Haroun';

  /* The rows follow the fields without a reload. */
  await page.check('input[name="meta-explicit"][value="no"]');
  await page.check('input[name="meta-rights"][value="own"]');
  await page.check('input[name="meta-isbn_choice"][value="kdp"]');
  await settle();
  r = await rows();
  ok(r[4].done === 'true' && r[4].text === 'Done' && r[6].done === 'true' && r[6].text === 'Done', `audience and print done: ${r[4].text}, ${r[6].text}`);
  await page.check('input[name="meta-ai_used"][value="yes"]');
  for (const f of ['ai_text', 'ai_images', 'ai_translations']) await page.selectOption(`[data-f="${f}"]`, 'none');
  await settle();
  r = await rows();
  ok(r[5].level === 'red' && r[5].text === 'Answers do not agree', `AI conflict row: ${JSON.stringify(r[5])}`);
  ok(await jump('ai') === 'ai_text', 'the conflict jumps to Text');

  /* ── C. Listing preview: placeholder, then the exported cover ── */
  ok(await page.$eval(`${lp} h2`, (h) => h.textContent).catch(() => '') === 'Listing preview', 'Listing preview card');
  ok(await page.$(`${lp} [data-lp-cover] .cover-ph`) !== null && await page.$(`${lp} [data-lp-cover] img`) === null, 'no cover export: the placeholder');
  ok(await MD.txt(page, `${lp} [data-lp-title]`) === 'Micro Study Habits for Busy Adult Learners' && await MD.txt(page, `${lp} [data-lp-sub]`) === 'Ten-minute routines that fit a full workday', 'title and subtitle');
  ok(await MD.txt(page, `${lp} [data-lp-by]`) === 'by Adnan Haroun' && await MD.txt(page, `${lp} [data-lp-formats]`) === 'Paperback · Kindle', '"by" the pen name, "Paperback · Kindle"');
  ok(await MD.txt(page, `${lp} [data-lp-desc]`) === 'No description yet', '"No description yet" (Part 6)');
  ok(/Keywords and categories never show to readers\./.test(await MD.txt(page, lp)), 'the preview hint');
  const thumb = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
  st.coverMark = { book_id: MD.MB, pdf_current: true, print_at: new Date().toISOString(), print_changed: false, image_at: null, image_changed: false, kindle_at: null, kindle_changed: false, thumb };
  await MD.open(page);
  await MD.ready(page);
  await page.waitForSelector(`${lp} [data-lp-cover] img`, { timeout: 4000 }).catch(() => {});
  ok(await page.$eval(`${lp} [data-lp-cover] img`, (i) => i.getAttribute('src').startsWith('data:image/jpeg;base64,') && i.alt === '').catch(() => false), 'a cover export: its thumbnail');
  st.coverMark.thumb = 'javascript:alert(1)';
  await MD.open(page);
  await MD.ready(page);
  await page.waitForTimeout(300);
  ok(await page.$(`${lp} [data-lp-cover] img`) === null && await page.$(`${lp} [data-lp-cover] .cover-ph`) !== null, 'a thumb that is not a picture: the placeholder');
  st.coverMark = null;
  globalThis.__modes.marksFail = true;
  await MD.open(page);
  await MD.ready(page);
  await page.waitForTimeout(300);
  ok(await page.$(`${lp} [data-lp-cover] .cover-ph`) !== null && !(await page.$('.meta [role="alert"]')), 'a failed cover read: the placeholder, no error');
  globalThis.__modes.marksFail = false;

  /* ── D. Today's autosave: a failed save says "Couldn't save." with Retry, and Retry sends it ── */
  globalThis.__modes.patchFail = 1;
  await page.fill('[data-f="edition"]', 'Third');
  await page.waitForTimeout(1300);
  ok(/Couldn't save\./.test(await MD.txt(page, '[data-saved-line]')) && await page.$('[data-saved-line] [data-retry-save]') !== null, 'a failed save: "Couldn\'t save." and Retry');
  await page.click('[data-saved-line] [data-retry-save]');
  await page.waitForTimeout(500);
  ok(st.meta.edition === 'Third' && /Saved/.test(await MD.txt(page, '[data-saved-line]')), 'Retry saves it');
  /* Leaving the step sends what is waiting. */
  await page.fill('[data-f="edition"]', 'Fourth');
  await page.click('[data-step="9"]').catch(() => {});
  await page.waitForTimeout(600);
  ok(st.meta.edition === 'Fourth', 'opening another step sends the waiting edit');

  ok(MD.mockErrors().length === 0, `no mock errors (${MD.mockErrors().join(' | ')})`);
  return log.join('\n');
};

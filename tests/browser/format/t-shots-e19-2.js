// E19 STOP 2 (never in a sweep; not a check): the Kindle preview of a book with References on, mock data.
// The design 90 sample list (tests/fixtures/part-cases.js) as the 0040 reference_list; the References part on.
// The 08 screen has no References row yet (Part 3): the part reaches the preview through export_json only.
// Shots go to docs/reviews/e19-stop2/ (untracked): the last screen of References at 1440 (design 90 right),
// and its first screen with the heading.
globalThis.__withFonts = true;
const test = async page => {
  const { log, ok } = FM.log();
  const st = globalThis.__store;
  const OUT = SHOTS.replace(/tests\/browser\/shots\/format$/, 'docs/reviews/e19-stop2');
  const REL = 'docs/reviews/e19-stop2';
  const fonts = async () => {
    await page.evaluate(async () => {
      await document.fonts.ready;
      for (const f of document.querySelectorAll('.kp-frame')) { try { await f.contentDocument.fonts.ready; } catch (e) { /* loading again */ } }
    });
    await page.waitForTimeout(500);
  };
  const kready = (t = 15000) => page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return x.kb.state === 'ready' && x.kp && x.kp.state().ready; }, null, { timeout: t });
  const go = async (n) => { await page.evaluate((i) => window.kdpBookSteps[8]._debug().kp.goTo(i), n); await page.waitForTimeout(200); };
  const screenOf = (id) => page.evaluate((i) => window.kdpBookSteps[8]._debug().kp.screenOf(i), id);

  // The sample list, read from the shared fixture in a blank page.
  await page.goto('http://127.0.0.1:5500/robots.txt');
  const refs = await page.evaluate(() => new Promise((done) => {
    const s = document.createElement('script');
    s.src = '/tests/fixtures/part-cases.js';
    s.onload = () => done(window.kdpPartCases.references);
    document.head.appendChild(s);
  }));
  ok(refs.length === 6, `the design 90 list: ${refs.length} entries`);
  st.refs = refs;
  st.parts.push({ id: '99999999-0000-4000-8000-000000000019', kind: 'references', enabled: true, status: null, version: null });

  await page.setViewportSize({ width: 1440, height: 1151 });
  await FM.open(page);
  await page.click('[data-fmt-mode="kindle"]');
  await kready();
  await fonts();
  const first = await screenOf('references');
  const screens = (await page.evaluate(() => window.kdpBookSteps[8]._debug().kp.state())).screens;
  // About, the review and Also by are off in the mock book: References is the last part.
  ok(first >= 0 && first < screens, `References has screens in the preview (first ${first} of ${screens})`);
  await go(first);
  await fonts();
  const head = await page.evaluate(() => window.kdpBookSteps[8]._debug().kp.state());
  ok(head.part === 'references', `the preview is in the references part: ${head.part}`);
  await (await page.$('.fmt-view')).screenshot({ path: `${OUT}/e19-kindle-references-first.png`, timeout: 30000 });
  log.push(`PASS ${REL}/e19-kindle-references-first.png`);
  await go(screens - 1);
  await fonts();
  await (await page.$('.fmt-view')).screenshot({ path: `${OUT}/e19-kindle-references-end.png`, timeout: 30000 });
  log.push(`PASS ${REL}/e19-kindle-references-end.png`);
  const text = await page.evaluate(() => [...document.querySelectorAll('.kp-frame')].map((f) => { try { return f.contentDocument.body.innerText; } catch (e) { return ''; } }).join('\n'));
  ok(text.includes('The Learning Scientists'), 'the last entry is in the preview');
  // The EPUB link is kept as <a>; the preview takes every external href off (E13.3: it never navigates).
  const links = await page.evaluate(() => [...document.querySelectorAll('.kp-frame')].flatMap((f) => { try { return [...f.contentDocument.querySelectorAll('p.ref a')].map((a) => `${a.textContent}|${a.hasAttribute('href')}`); } catch (e) { return []; } }));
  ok(links.includes('https://www.learningscientists.org/downloadable-materials|false'), `the URL is an <a> with no href in the preview: ${links.join(', ')}`);
  return log.join('\n');
};

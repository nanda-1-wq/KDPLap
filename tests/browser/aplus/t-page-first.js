// v3 stage 3 Part 5: the A+ page opens at &step=11&view=aplus in the book shell (design 99): the header (RELEASE ·
// STEP 11 PUBLISH, A+ Content, Back to 11 Publish), the rail with 11 open, Back to 11, 11's A+ button still off.
// The first visit: the row is made, a 'visit' snapshot of the empty page is kept, then the 5 story pictures are
// made in the browser and saved (no AI: no generate call). Loading, Could not load and Retry (99d card 1).
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });

  // Loading (99d card 1), then the first visit.
  globalThis.__modes = { slow: 900 };
  await AP.open(page, { wait: 'loading' });
  const load = await page.evaluate(() => ({ text: document.querySelector('[data-ap-loading]').innerText.trim(), status: document.querySelector('[data-step-status]').textContent }));
  ok(/^Reading your book and its A\+ page…/.test(load.text) && load.status === 'Reading your book and its A+ page…', `Loading says what it reads, also to a screen reader (${JSON.stringify(load)})`);
  await AP.state(page, 'ready');
  await AP.drawn(page);
  await AP.saved(page);
  globalThis.__modes = {};

  const head = await page.evaluate(() => ({
    label: document.querySelector('[data-step-label]').textContent, title: document.querySelector('[data-step-title]').textContent,
    back: document.querySelector('[data-back]').innerText.trim(), next: !document.querySelector('[data-next]').offsetParent,
    finish: !document.querySelector('[data-finish-book]') || !document.querySelector('[data-finish-book]').offsetParent,
    save: document.querySelector('[data-view-save]').innerText.trim(), doc: document.title,
    row: document.querySelector('.book-nav a[aria-current="step"]') && document.querySelector('.book-nav a[aria-current="step"]').dataset.step
  }));
  ok(head.label === 'RELEASE · STEP 11 PUBLISH' && head.title === 'A+ Content' && head.back === 'Back to 11 Publish', `the header of design 99 (${JSON.stringify(head)})`);
  ok(head.next && head.finish && head.save === 'Saved', `no Next and no Finish here; the save state in their place (${JSON.stringify(head)})`);
  ok(head.row === '11' && /A\+ Content/.test(head.doc), `the rail has 11 open; the tab says A+ Content (${head.row}, ${head.doc})`);

  // The first visit's writes: the row, the 'visit' snapshot of the empty page, then the page with 5 modules.
  const w = st.writes.map((x) => `${x.method} ${x.name}${x.body && x.body.reason ? ' ' + x.body.reason : ''}`);
  ok(w[0] === 'POST book_aplus' && w[1] === 'POST book_aplus_history visit' && w[2] === 'PATCH book_aplus', `row, visit snapshot, then the page (${w.join(', ')})`);
  const visit = st.writes[1].body;
  ok(Array.isArray(visit.modules) && visit.modules.length === 0, `the visit snapshot keeps the page as it was: empty (${JSON.stringify(visit.modules)})`);
  const saved = st.d.row.modules;
  ok(saved.length === 5 && saved.map((m) => m.role).join() === 'promise,method,benefits,inside,change', `5 story modules saved in story order (${saved.map((m) => m.role)})`);
  ok(saved.every((m) => m.type === 'image_header' && m.pics.length === 1 && m.pics[0].made && m.pics[0].made.key), `each one a Standard Image Header with a picture made from the book`);
  ok(st.writes[2].query.includes('rev=eq.1'), `the save names the rev it read (${st.writes[2].query})`);
  ok(!st.calls.some((c) => /generate|functions\/v1/.test(c)), `no AI: nothing calls an Edge Function (${st.calls.filter((c) => /functions/.test(c))})`);
  const names = await AP.names(page);
  ok(names.join('|') === 'The core promise|The method|The major benefits|What’s inside the book|The transformation', `the cards in order (${names.join('|')})`);
  const pix = await page.evaluate(() => [...document.querySelectorAll('[data-ap-pic] canvas')].map((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 0; i < d.length; i += 400) if (d[i] !== d[0] || d[i + 1] !== d[1]) n++;
    return { w: c.width, h: c.height, mixed: n };
  }));
  ok(pix.length === 5 && pix.every((p) => p.mixed > 20 && Math.abs(p.w / p.h - 970 / 600) < 0.01), `5 pictures drawn at 970 × 600 (${JSON.stringify(pix)})`);
  const missing = await page.$('[data-ap-missing]');
  ok(!missing, 'a full book lists nothing missing');

  // Opened again: one read, nothing written (the row is there).
  st.writes.length = 0;
  await AP.open(page);
  await page.waitForTimeout(900);
  ok(!st.writes.length, `opening again writes nothing (${st.writes.map((x) => x.method + ' ' + x.name)})`);

  // Back to 11 Publish: step 11, with its A+ card button still off.
  await page.click('[data-back]');
  await AP.title(page, 'Publish');
  const back = await page.evaluate(() => ({ url: location.search, label: document.querySelector('[data-back]').innerText.trim(), save: document.querySelector('[data-view-save]').hidden }));
  ok(!/view=/.test(back.url) && /step=11/.test(back.url) && back.label === 'Back' && back.save, `Back to 11 opens 11 and drops the view (${JSON.stringify(back)})`);
  // 11 itself draws (this mock answers its reads with nothing; publish/t-finish-done checks its A+ card, still off).
  const pub = await page.waitForSelector('[data-pub]', { timeout: 8000 }).then(() => true, () => false);
  ok(pub && !(await page.$('[data-ap]')), '11 draws its own page again');
  const off = await page.evaluate(() => /disabled aria-describedby="pub-aplus-next">Make A\+ Content<\/button>\s*<p class="pub-hint" id="pub-aplus-next">Coming next\.<\/p>/.test(document.documentElement.outerHTML)
    || fetch('../js/book-publish.js').then((r) => r.text()).then((t) => /disabled aria-describedby="pub-aplus-next">Make A\+ Content<\/button>\s*<p class="pub-hint" id="pub-aplus-next">Coming next\.<\/p>/.test(t)));
  ok(off, "11's A+ button stays off in this Part (Make A+ Content, disabled, Coming next.)");
  // The browser's Back goes to the A+ page again.
  await page.goBack();
  await AP.title(page, 'A+ Content');
  await AP.state(page, 'ready');
  ok(/view=aplus/.test(await page.evaluate(() => location.search)), 'the browser Back opens the A+ page again');

  // Could not load (99d card 1), then Retry.
  globalThis.__modes = { fail: 'aplus_json', failTimes: 1 };
  await AP.open(page, { wait: 'error' });
  const err = await page.evaluate(() => ({ text: document.querySelector('[data-ap-error]').innerText.replace(/\s+/g, ' ').trim(), role: document.querySelector('[data-ap-error]').getAttribute('role') }));
  ok(err.text === 'We couldn’t load A+ Content Check your connection, then try again. Nothing was changed. Retry' && err.role === 'alert', `Could not load (${JSON.stringify(err)})`);
  await page.click('[data-ap-retry]');
  await AP.state(page, 'ready');
  ok(true, 'Retry reads again and opens the page');
  globalThis.__modes = {};

  AP.allowList(ok);
  return log.join('\n');
};

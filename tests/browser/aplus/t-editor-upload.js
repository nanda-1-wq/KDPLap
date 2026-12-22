// v3 stage 3 Part 6: the Upload panel (99f). It lists the user's pictures from 09's uploads (a read of cover_assets):
// "Your uploads" (uploads, PDF pages, Pixabay and Unsplash pictures) and "From your book" (the page pictures, source
// 'book'), with the count of 600. Picking one adds it as a picture layer in the middle; Replace on a picture's bar
// swaps it. Part 7: "Upload image" is off until its 2 ticks, and a pick asks for the "no words" tick once (uploading
// itself is t-own-editor.js). Picking writes only book_aplus.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  const desk = AP.asset(1, 'upload', 'Desk.png'), pdf = AP.asset(2, 'pdf', null), pix = Object.assign(AP.asset(3, 'pixabay', null), { rights_at: null, credit: { author: 'Ana P', url: 'https://pixabay.com/' } });
  const pg = Object.assign(AP.asset(4, 'book', 'Page 12'), { rights_at: null });
  st.d.uploads = [desk, pdf, pix, pg];
  st.d.pictures = 37;
  await AP.prep(page);
  await AP.edit(page, 3);
  const n0 = (await AP.ed(page)).layers.length;
  st.writes.length = 0;

  await AP.tool(page, 'upload');
  await page.waitForSelector('[data-ape-panel] [data-add-asset]', { timeout: 5000 });
  const up = await page.evaluate(() => { const p = document.querySelector('[data-ape-panel]');
    return { label: p.getAttribute('aria-label'), groups: [...p.querySelectorAll('[data-ape-group]')].map((g) => `${g.querySelector('h3').textContent}:${[...g.querySelectorAll('[data-add-asset]')].map((b) => b.getAttribute('aria-label')).join('/')}`),
      count: (p.querySelector('[data-ape-count]') || {}).textContent, why: (document.getElementById(p.querySelector('[data-ape-upload]').getAttribute('aria-describedby')) || {}).textContent }; });
  ok(up.label === 'Upload' && up.groups.join(' | ') === 'Your uploads:Add Desk.png/Add PDF page/Add Pixabay picture | From your book:Add Page 12', `the two groups (${up.groups.join(' | ')})`);
  ok(up.count === '37 of 600 pictures', `the count (${up.count})`);
  const btn = await page.$eval('[data-ape-panel] [data-ape-upload]', (b) => ({ off: b.disabled || b.getAttribute('aria-disabled') === 'true', d: b.getAttribute('aria-describedby') }));
  ok(btn.off && up.why === 'Both ticks are needed.' && !!btn.d, `Upload image is off until both ticks (${JSON.stringify(btn)}, ${up.why})`);
  ok(st.calls.includes('GET cover_assets'), 'the list is a read of cover_assets');
  // Part 6b: the help names the step as people see it, "09 Cover".
  const upHelp = await page.$$eval('[data-ape-panel] .cv-help', (a) => a.map((p) => p.textContent.replace(/\s+/g, ' ').trim()).join(' '));
  ok(upHelp.includes('The same uploads as 09 Cover: one list for your covers and A+. Pixabay and Unsplash pictures you saved in 09 Cover are here too. Searching for them stays in 09 Cover.')
    && !/\b09\b(?! Cover)/.test(upHelp), `Upload says "09 Cover" (${upHelp})`);

  // Picking Desk.png asks for its "no words" tick (Part 7), then adds a picture layer in the middle, selected, with its
  // bar; the file is drawn.
  await page.click(`[data-ape-panel] [data-add-asset="${desk.id}"]`);
  ok((await AP.ed(page)).layers.length === n0 && !!(await page.$('[data-ape-ask]')), 'the pick waits for its "no words" tick');
  await page.check('[data-ape-ask-words]'); await page.click('[data-ape-ask-go]');
  let e = await AP.ed(page), l = e.layers.at(-1);
  ok(e.layers.length === n0 + 1 && l.type === 'image' && l.asset === desk.id && l.name === 'Desk.png' && e.sel === l.id, `Desk.png is a new layer (${l.name})`);
  ok(Math.round(l.x + l.w / 2) === 485 && Math.round(l.y + l.h / 2) === 300 && Math.round(l.w) === 300, `in the middle, 300 px wide (${Math.round(l.x)}, ${Math.round(l.y)}, ${Math.round(l.w)})`);
  await page.waitForFunction((id) => window.kdpAplusPage._debug().editor.imgState[id] === 'ready', l.id, { timeout: 8000 });
  ok(true, 'the picture loads');

  // Replace: the bar's Replace opens Upload; the next pick swaps the picture and keeps the layer.
  await page.click('[data-ape-bar] [data-k="replace"]');
  ok((await page.getAttribute('[data-ape-tool="upload"]', 'aria-pressed')) === 'true' && (await page.evaluate(() => document.activeElement.matches('[data-ape-panel] [data-add-asset]'))), 'Replace opens Upload with the focus on the first picture');
  await page.click(`[data-ape-panel] [data-add-asset="${pg.id}"]`);
  e = await AP.ed(page);
  const r = e.layers.find((x) => x.id === l.id);
  ok(e.layers.length === n0 + 1 && r.asset === pg.id && r.name === 'Page 12', `Replace swaps it (${r.name})`);

  // The list does not load: words and Retry.
  await AP.tool(page, 'layers');
  await page.evaluate(() => { window.kdpAplusPage._debug().editor.forgetUploads(); });
  await page.route('**/rest/v1/cover_assets*', (rt) => rt.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"down"}' }));
  await AP.tool(page, 'upload');
  await page.waitForSelector('[data-ape-panel] [data-ape-up-retry]', { timeout: 5000 });
  ok((await AP.txt(page, '[data-ape-panel]')).includes('We couldn’t load your pictures. Check your connection, then try again.'), 'the load error and Retry');
  await page.unroute('**/rest/v1/cover_assets*');
  await page.click('[data-ape-panel] [data-ape-up-retry]');
  await page.waitForSelector('[data-ape-panel] [data-add-asset]', { timeout: 5000 });
  ok(true, 'Retry lists them');

  // No pictures yet: the empty words.
  st.d.uploads = [];
  await page.evaluate(() => { window.kdpAplusPage._debug().editor.forgetUploads(); });
  await AP.tool(page, 'layers');
  await AP.tool(page, 'upload');
  await page.waitForSelector('[data-ape-panel] [data-ape-up-empty]', { timeout: 5000 });
  ok((await AP.txt(page, '[data-ape-panel] [data-ape-up-empty]')) === 'No pictures yet. Pictures you add to your cover show here.', 'the empty words');

  await AP.saved(page);
  const saved = AP.pic(2).layers.find((x) => x.id === l.id);
  ok(saved && saved.asset === pg.id && saved.type === 'image', 'saved with the picked picture');
  ok(st.writes.every((w) => w.name === 'book_aplus'), `picking writes only book_aplus (${st.writes.map((w) => w.method + ' ' + w.name)})`);
  AP.allowList(ok);
  return log.join('\n');
};

// v3 stage 3 Part 6: the picture editor (design 99b) opens from a card's Edit picture at &module=<id>. Its frame: the
// header (Back to A+ Content, the module, Undo, Redo, Done), the 7 tools, the panel, the 970 x 600 picture, the right
// panel with the phone view. Back and Done return to the page with the focus on that card's Edit picture. The address
// opens the editor too; an unknown module opens the page. Opening and going back writes nothing.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.prep(page);
  const mods = (await AP.dbg(page)).page.modules, m3 = mods[2];
  st.writes.length = 0;

  // Edit picture is on now; Change picture stays off with its own words.
  const card = await page.evaluate(() => {
    const c = document.querySelectorAll('[data-ap-module]')[2], e = c.querySelector('[data-ap-edit]');
    const s = [...c.querySelectorAll('.ap-mod-acts button')].find((x) => /Change picture/.test(x.textContent));
    const d = s && document.getElementById(s.getAttribute('aria-describedby'));
    return { edit: !!e && !e.disabled && e.getAttribute('aria-disabled') !== 'true' && e.textContent.trim(), change: !!s && s.disabled, later: d ? d.textContent : '' };
  });
  ok(card.edit === 'Edit picture' && card.change && card.later === 'Change picture comes in a later update.', `Edit picture on, Change picture off with its words (${JSON.stringify(card)})`);

  // Opening shows "Opening the picture…" first, then the editor.
  await page.evaluate(() => {
    window.__apeStates = [];
    new MutationObserver((list) => { for (const r of list) { const t = r.type === 'attributes' ? r.target : null; if (t) window.__apeStates.push(r.oldValue + '>' + t.getAttribute('data-ape-state')); for (const n of r.addedNodes || []) if (n.querySelector) { const x = n.matches && n.matches('[data-ape]') ? n : n.querySelector('[data-ape]'); if (x) window.__apeStates.push('+' + x.getAttribute('data-ape-state') + ':' + (x.querySelector('[data-ape-loading]') || {}).textContent); } } })
      .observe(document.querySelector('[data-book-content]') || document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-ape-state'], attributeOldValue: true });
  });
  await AP.edit(page, 3);
  const seen = await page.evaluate(() => window.__apeStates);
  ok(seen.some((s) => /^\+loading:.*Opening the picture…/.test(s)) && seen.includes('loading>ready'), `loading first, then ready (${seen.join(' | ')})`);

  // The address, the header and the frame of 99b.
  const url = await page.evaluate(() => location.search);
  ok(url === `?id=${AP.ABK}&step=11&view=aplus&module=${m3.id}`, `the address names the module (${url})`);
  const head = await page.evaluate(() => ({
    back: document.querySelector('[data-back]').getAttribute('aria-label'), label: document.querySelector('[data-step-label]').textContent,
    title: document.querySelector('[data-step-title]').textContent, doc: document.title,
    btns: [...document.querySelectorAll('[data-view-save] button')].map((b) => `${b.getAttribute('aria-label') || b.textContent.trim()}${b.getAttribute('aria-disabled') === 'true' ? ':off' : ''}`)
  }));
  ok(head.back === 'Back to A+ Content' && head.label === 'A+ CONTENT · MODULE 03 · 970 × 600' && head.title === 'The major benefits', `the header of 99b (${JSON.stringify(head)})`);
  ok(head.btns.join() === 'Undo:off,Redo:off,Done' && /^The major benefits · /.test(head.doc), `Undo and Redo off, Done; the tab title (${head.btns}, ${head.doc})`);
  const tools = await page.$$eval('[data-ape-tool]', (a) => a.map((b) => `${b.textContent.trim()}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`));
  ok(tools.join() === 'Layers*,Text,Shapes,Icons,Book,Upload,Colors', `the 7 tools, Layers open (${tools})`);
  const frame = await page.evaluate(() => {
    const cv = document.querySelector('[data-ape] [data-canvas]'), ws = document.querySelector('[data-ape] [data-ws]');
    return { label: cv.getAttribute('aria-label'), chips: [...document.querySelectorAll('[data-ape-chip]')].map((c) => c.textContent.trim()),
      panel: document.querySelector('[data-ape-panel]').getAttribute('aria-label'), aside: !!document.querySelector('[data-ape-aside] [data-ape-phone]'),
      rows: document.querySelectorAll('[data-ape-panel] [data-row]').length, ws: Math.round(ws.getBoundingClientRect().width) };
  });
  const ed = await AP.ed(page);
  ok(/^Picture, 970 × 600 px\. Nothing selected\./.test(frame.label) && frame.panel === 'Layers' && frame.rows === ed.layers.length, `the picture, the Layers panel with every layer (${frame.label}; ${frame.rows} of ${ed.layers.length})`);
  ok(/^970 × 600 · \d+%$/.test(frame.chips[0]) && frame.chips[1] === 'Standard Image Header With Text' && frame.aside, `the size and module chips, the phone view (${frame.chips})`);
  ok(ed.module === m3.id && ed.pic === m3.pics[0].id && ed.layers.length === m3.pics[0].layers.length && ed.bg === m3.pics[0].bg, 'the editor holds that picture');
  ok(/Editing the picture of module 03/.test(await AP.status(page)), `the status line says it (${await AP.status(page)})`);

  // Back: the page again, the focus on that card's Edit picture; nothing was written.
  await page.click('[data-back]');
  await AP.title(page, 'A+ Content');
  await AP.state(page, 'ready');
  const back = await page.evaluate(() => ({ url: location.search, focus: document.activeElement.matches('[data-ap-module]:nth-child(3) [data-ap-edit]'), ape: !!document.querySelector('[data-ape]') }));
  ok(back.url === `?id=${AP.ABK}&step=11&view=aplus` && back.focus && !back.ape, `Back: the page, the focus on Edit picture of card 03 (${JSON.stringify(back)})`);

  // Done does the same.
  await AP.edit(page, 2);
  await page.click('[data-view-save] [data-ape-done]');
  await AP.title(page, 'A+ Content');
  ok(await page.evaluate(() => document.activeElement.matches('[data-ap-module]:nth-child(2) [data-ap-edit]')), 'Done: back to the page, the focus on Edit picture of card 02');

  // The browser's Back and Forward.
  await AP.edit(page, 1);
  await page.goBack();
  await AP.title(page, 'A+ Content');
  ok(!(await page.$('[data-ape]')), 'the browser Back closes the editor');
  await page.goForward();
  await AP.edReady(page);
  ok((await AP.ed(page)).module === mods[0].id, 'Forward opens it again');

  // The address alone opens the editor; an unknown module opens the page without it.
  await AP.open(page, { module: m3.id });
  ok((await AP.ed(page)).module === m3.id && (await page.textContent('[data-step-title]')) === 'The major benefits', 'the address opens module 03');
  await page.goto(`${AP.base}/app/book.html?id=${AP.ABK}&step=11&view=aplus&module=nope-123`, { waitUntil: 'domcontentloaded' });
  await AP.title(page, 'A+ Content');
  await AP.state(page, 'ready');
  ok((await page.evaluate(() => location.search)) === `?id=${AP.ABK}&step=11&view=aplus` && !(await page.$('[data-ape]')), 'an unknown module: the page, and the address drops it');

  // The rail's 11 leaves the editor for 11 itself.
  await AP.edit(page, 1);
  await page.click('a.step-link[data-step="11"]');
  await page.waitForFunction(() => document.querySelector('[data-step-title]').textContent === 'Publish', null, { timeout: 8000 });
  ok((await page.evaluate(() => location.search)) === `?id=${AP.ABK}&step=11`, 'the rail’s 11 opens 11');

  ok(!st.writes.length, `opening and leaving the editor writes nothing (${st.writes.map((w) => w.method + ' ' + w.name)})`);
  AP.allowList(ok);
  return log.join('\n');
};

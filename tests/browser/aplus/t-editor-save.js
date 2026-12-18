// v3 stage 3 Part 6: saving from the editor goes through Part 5's save path: the rev, the save states in the header,
// Offline (editing works, saving waits; a banner says it), Not saved + Retry (a banner too), and two tabs. An edited
// picture keeps made.key, so "Book changed" still shows, and Remake still keeps a 'remake' snapshot first. Back shows
// the edited picture on the page card. A picture or a font that does not load says so.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  await AP.prep(page);
  await AP.edit(page, 4);
  const line = () => page.$eval('[data-view-save] [data-ape-saveline]', (e) => e.innerText.replace(/\s+/g, ' ').trim());
  const e0 = await AP.ed(page), card = e0.layers.find((x) => x.type === 'shape' && x.kind !== 'icon'), key0 = AP.pic(3).made.key;
  const nudge = async (n = 1) => { await AP.pick(page, `[data-hit="${card.id}"]`); for (let i = 0; i < n; i++) await page.keyboard.press('ArrowRight'); };
  const X = () => AP.pic(3).layers.find((x) => x.id === card.id).x;

  // Saving, then Saved, in the header next to Undo and Redo.
  globalThis.__modes = { saveSlow: 900 };
  st.writes.length = 0;
  await nudge();
  await AP.saved(page, 'saving');
  ok((await line()) === 'Saving…', `Saving… (${await line()})`);
  await AP.saved(page);
  ok((await line()) === 'Saved' && X() === card.x + 1, 'Saved');
  ok(AP.writes('book_aplus', 'PATCH').length === 1, 'one PATCH for the change');

  // Not saved: the banner and Retry (header and banner).
  globalThis.__modes = { saveFail: 1 };
  await nudge();
  await AP.saved(page, 'error');
  const bad = await page.evaluate(() => ({ line: document.querySelector('[data-view-save] [data-ape-saveline]').innerText.replace(/\s+/g, ' ').trim(),
    banner: (document.querySelector('[data-ape-banner="error"]') || {}).innerText || '', icon: !!document.querySelector('[data-ape-banner="error"] svg') }));
  ok(bad.line === 'Not saved Retry' && /^Not saved\s+Your last change is not saved yet\. Check your connection, then press Retry\.\s+Retry$/.test(bad.banner) && bad.icon, `Not saved, the banner (${JSON.stringify(bad)})`);
  globalThis.__modes = {};
  await page.click('[data-ape-banner="error"] [data-ape-retry]');
  await AP.saved(page);
  ok(X() === card.x + 2 && !(await page.$('[data-ape-banner]')), 'Retry saves it, the banner goes');

  // Offline: editing works, the save waits, the banner says it; back online it saves.
  st.writes.length = 0;
  await page.context().setOffline(true);
  await page.waitForTimeout(100);
  await nudge(3);
  await AP.saved(page, 'offline');
  const off = await page.evaluate(() => ({ line: document.querySelector('[data-view-save] [data-ape-saveline]').innerText.replace(/\s+/g, ' ').trim(), banner: (document.querySelector('[data-ape-banner="offline"]') || {}).innerText || '' }));
  ok(off.line === 'Offline. Saves when you are back online.' && /^You are offline\s+Editing works\. Saving waits until you are back online\.$/.test(off.banner) && !st.writes.length, `Offline (${JSON.stringify(off)})`);
  ok((await AP.ed(page)).layers.find((x) => x.id === card.id).x === card.x + 5, 'editing works offline');
  // Back to the page while offline: the change is still there, and the card shows it.
  await page.click('[data-back]');
  await AP.title(page, 'A+ Content');
  ok((await AP.dbg(page)).page.modules[3].pics[0].layers.find((x) => x.id === card.id).x === card.x + 5, 'Back keeps the offline change');
  await page.context().setOffline(false);
  await AP.saved(page);
  ok(X() === card.x + 5, 'back online: saved');

  // Back redraws the card with the edited picture.
  const redrawn = await page.evaluate(() => window.kdpAplusPage._debug().drawn);
  ok(Object.values(redrawn).every((v) => v === 'ok'), `the cards are drawn again (${JSON.stringify(redrawn)})`);

  // made.key is kept: a chapter renamed in 05 still shows "Book changed" on the edited picture.
  ok(AP.pic(3).made.key === key0, 'made.key kept after edits');
  st.d.chapters[2].title = 'Map Your Energy';
  await AP.open(page);
  const chip = await page.$eval('[data-ap-module]:nth-child(4) [data-ap-chip]', (e) => e.innerText.trim());
  ok(chip === 'Book changed', `the edited picture: Book changed (${chip})`);
  // Remake keeps the edited picture as a 'remake' snapshot first.
  st.writes.length = 0;
  await page.click('[data-ap-module]:nth-child(4) [data-ap-remake]');
  await AP.dialog(page, 'remake');
  await page.click('[data-ap-dlg-go]');
  await AP.gone(page);
  await AP.saved(page);
  const w = st.writes.map((x) => `${x.method} ${x.name}${x.body.reason ? ' ' + x.body.reason : ''}`);
  ok(w[0] === 'POST book_aplus_history remake' && st.writes[0].body.modules[3].pics[0].layers.find((x) => x.id === card.id).x === card.x + 5, `Remake keeps the edited picture first (${w})`);

  // Two tabs while in the editor: Use the saved one opens the saved picture in the editor.
  await AP.edit(page, 4);
  const card2 = (await AP.ed(page)).layers.find((x) => x.type === 'shape' && x.kind !== 'icon');
  let once = true;
  st.hook = async (name) => {
    if (name !== 'save' || !once) return;
    once = false;
    const row = st.d.row;
    row.modules = JSON.parse(JSON.stringify(row.modules));
    row.modules[3].pics[0].layers.find((x) => x.id === card2.id).y = 7;
    row.rev += 1;
    row.updated_at = new Date(Date.now() - 60e3).toISOString();
  };
  await AP.row(page, card2.id);
  ok((await AP.ed(page)).sel === card2.id, 'the card is selected (from its Layers row)');
  await page.focus(`[data-hit="${card2.id}"]`);
  await page.keyboard.press('ArrowLeft');
  await AP.dialog(page, 'conflict');
  await page.click('[data-ap-use-saved]');
  await AP.gone(page);
  await AP.edReady(page);
  const after = (await AP.ed(page)).layers.find((x) => x.id === card2.id);
  ok(after.y === 7 && after.x === card2.x, `Use the saved one: the editor shows the saved picture (${after.x}, ${after.y})`);
  ok(st.d.history.at(-1).reason === 'conflict', 'mine went to Earlier versions');

  // A picture that does not load: the editor opens and says so on the layer; a font that does not load says so.
  globalThis.__modes = { picDown: true };
  st.d.assets = [AP.asset(1, 'upload', 'Desk.png')];
  st.d.row.modules[1].pics[0].layers.push({ id: 9001, type: 'image', name: 'Desk.png', asset: st.d.assets[0].id, natW: 600, natH: 400, transparent: false, x: 600, y: 300, w: 300, h: 200, px: 0, py: 0, pw: 300, ph: 200,
    flipH: false, flipV: false, bri: 100, con: 100, sat: 100, blur: 0, dark: 0, look: 'none', bw: 0, bcolor: '#1C1C1A', mask: 'none', rot: 0, op: 100, lock: false, noExport: false, hidden: false });
  st.d.row.modules[1].pics[0].layers.find((x) => x.type === 'text').font = 'Nosuch Font';
  await AP.open(page, { module: st.d.row.modules[1].id });
  const errs = await page.evaluate(() => ({ note: (document.querySelector('[data-ape-banner="load"]') || {}).innerText || '' }));
  ok(/The picture did not load\./.test(errs.note) && /A font did not load: Nosuch Font\. The text shows in a stand-in font\./.test(errs.note), `load errors say so (${errs.note})`);
  globalThis.__modes = {};
  ok(!!(await page.$('[data-ape-banner="load"] [data-ape-reload]')), 'with Try again');

  AP.allowList(ok);
  return log.join('\n');
};

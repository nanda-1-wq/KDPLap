// v3 stage 3 Part 6: the selection bars, named as 09's, in 99e card 17's order: picture Crop, Replace, Adjust,
// Opacity, Border, Order, Remove; shape Shape, Fill, Border, Opacity, Order, Remove; icon Fill, Border, Opacity, Order,
// Remove; the cover picture Opacity, Order, Remove; several layers: Align left, center, right, Space evenly, Remove,
// Done. Each control works as 09's. A cover picture cannot be cropped.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  // Module 01 keeps its standing cover; a picture layer from an upload is added to module 02 before the visit.
  st.d.assets = [AP.asset(1, 'upload', 'Desk.png')];
  await AP.prep(page, (mods) => {
    const p = mods[1].pics[0];
    p.layers.push({ id: 9001, type: 'image', name: 'Desk.png', asset: st.d.assets[0].id, natW: 600, natH: 400, transparent: false, x: 600, y: 300, w: 300, h: 200, px: 0, py: 0, pw: 300, ph: 200,
      flipH: false, flipV: false, bri: 100, con: 100, sat: 100, blur: 0, dark: 0, look: 'none', bw: 0, bcolor: '#1C1C1A', mask: 'none', rot: 0, op: 100, lock: false, noExport: false, hidden: false });
  });
  await AP.edit(page, 2);
  let e = await AP.ed(page);
  const card = e.layers.find((x) => x.type === 'shape' && x.kind !== 'icon'), icon = e.layers.find((x) => x.kind === 'icon'), text = e.layers.find((x) => x.type === 'text');
  const L = async (id) => (await AP.ed(page)).layers.find((x) => x.id === id);

  // The picture's bar.
  await AP.pick(page, '[data-hit="9001"]');
  let bar = await AP.bar(page);
  ok(bar.join() === 'Crop,Replace,Adjust,Opacity,Border,Order,Remove', `picture bar, in 99e card 17's order (${bar})`);
  await page.click('[data-ape-bar] [data-k="iadjust"]');
  await page.fill('[data-ape-bar] .cv-pop-iadjust [data-ik="bri"]', '130');
  await page.dispatchEvent('[data-ape-bar] .cv-pop-iadjust [data-ik="bri"]', 'input');
  ok((await L(9001)).bri === 130, 'Adjust: brightness');
  await page.keyboard.press('Escape');
  await page.click('[data-ape-bar] [data-k="crop"]');
  ok((await AP.ed(page)).cropping === 9001 && !!(await page.$('[data-ape-bar] [data-k="crop-done"]')), 'Crop starts the crop (09’s crop bar)');
  await page.keyboard.press('Escape');
  ok(!(await AP.ed(page)).cropping, 'Escape ends it');

  // The shape's bar; Shape changes the kind, Fill opens the color picker, Order moves it, Remove.
  await AP.pick(page, `[data-hit="${card.id}"]`);
  bar = await AP.bar(page);
  ok(bar.join() === 'Shape,Fill,Border,Opacity,Order,Remove', `shape bar (${bar})`);
  await page.click('[data-ape-bar] [data-k="shape"]');
  await page.click('[data-ape-bar] .cv-pop-shape [data-swap="ellipse"]');
  ok((await L(card.id)).kind === 'ellipse', 'Shape: ellipse');
  await page.click('[data-ape-bar] [data-k="sfill"]');
  ok(!!(await page.$('[data-ape-bar] .cv-pop-sfill [data-picker]')), 'Fill opens its menu with the picker');
  await page.keyboard.press('Escape');
  await page.click('[data-ape-bar] [data-k="op"]');
  await page.fill('[data-ape-bar] [data-k="op-range"]', '40');
  await page.dispatchEvent('[data-ape-bar] [data-k="op-range"]', 'input');
  ok((await L(card.id)).op === 40, 'Opacity: 40');
  await page.keyboard.press('Escape');
  const i0 = (await AP.ed(page)).layers.findIndex((x) => x.id === card.id);
  await page.click('[data-ape-bar] [data-k="arr"]');
  await page.click('[data-ape-bar] [data-k="a-front"]');
  e = await AP.ed(page);
  ok(e.layers.at(-1).id === card.id && i0 < e.layers.length - 1, 'Order: Bring to front');

  // The icon's bar (the card in front covers it now: its Layers row selects it).
  await AP.row(page, icon.id);
  bar = await AP.bar(page);
  ok(bar.join() === 'Fill,Border,Opacity,Order,Remove', `icon bar (${bar})`);
  await page.click('[data-ape-bar] [data-k="del"]');
  ok(!(await AP.ed(page)).layers.some((x) => x.id === icon.id), 'Remove takes the icon away');

  // A text has a short bar: Edit, align, Opacity, Order, Remove (the rest is in the text panel).
  await AP.pick(page, `[data-hit="${text.id}"]`);
  bar = await AP.bar(page);
  ok(bar.join() === 'Edit text,Align left,Align center,Align right,Opacity,Order,Remove', `text bar (${bar})`);

  // Several layers (99e card 17): Align left, center or right, Space evenly, Remove; and 09's Done. No Duplicate, no
  // Lock all, no "to".
  await AP.pick(page, `[data-hit="${text.id}"]`);
  await AP.pick(page, '[data-hit="9001"]', { modifiers: ['Shift'] });
  const mb = await page.evaluate(() => ({ t: document.querySelector('[data-ape-bar] .cv-multi-n').textContent, b: [...document.querySelectorAll('[data-ape-bar] button')].map((b) => b.getAttribute('aria-label') || b.textContent.trim()), to: !!document.querySelector('[data-ape-bar] .cv-multi-to') }));
  ok(mb.t === '2 layers selected' && mb.b.join() === 'Align left,Align center,Align right,Space evenly,Remove,Done' && !mb.to, `multi bar (${mb.b})`);
  await page.click('[data-ape-bar] [aria-label="Align left"]');
  e = await AP.ed(page);
  ok(Math.round(e.layers.find((x) => x.id === text.id).x) === Math.round(e.layers.find((x) => x.id === 9001).x), 'Align left lines them up');
  await page.click('[data-ape-bar] [data-k="m-done"]');
  ok((await AP.ed(page)).multi.length === 0, 'Done clears the selection');

  // The cover picture of module 01: Opacity, Order, Remove; no crop on double-click.
  await page.click('[data-back]');
  await AP.title(page, 'A+ Content');
  await AP.edit(page, 1);
  const mk = (await AP.ed(page)).layers.find((x) => x.part === 'cover');
  await AP.pick(page, `[data-hit="${mk.id}"]`);
  bar = await AP.bar(page);
  ok(bar.join() === 'Your cover,Opacity,Order,Remove', `cover picture bar (${bar})`);
  await AP.pick2(page, `[data-hit="${mk.id}"]`);
  ok(!(await AP.ed(page)).cropping, 'a cover picture has no crop');
  await page.click('[data-ape-bar] [data-k="op"]');
  await page.fill('[data-ape-bar] [data-k="op-range"]', '70');
  await page.dispatchEvent('[data-ape-bar] [data-k="op-range"]', 'input');
  await page.keyboard.press('Escape');
  await AP.saved(page);
  const m = AP.pic(0).layers.find((x) => x.part === 'cover');
  ok(m && m.op === 70 && m.look === 'standing' && Object.keys(m).sort().join() === 'h,hidden,id,lock,look,name,noExport,op,part,rot,type,w,x,y', `saved as a marker, only its keys (${m && Object.keys(m).sort()})`);
  ok(AP.pic(1).layers.find((x) => x.id === card.id).kind === 'ellipse' && AP.pic(1).layers.find((x) => x.id === 9001).bri === 130, 'module 02 saved with the shape and the picture changes');
  AP.allowList(ok);
  return log.join('\n');
};

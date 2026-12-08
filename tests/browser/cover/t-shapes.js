// E16 Part 5: shapes (design 64): the Shapes panel (27 tiles, the design's addShape), the shape bar (Change shape
// with the per-shape settings, Fill solid / gradient / none with start, end and angle, Border width, dash and
// color, Line for a line, opacity, flip, size, Arrange, duplicate, lock, More: rotation, flip top to bottom,
// exclude from export, delete), saved and drawn.
const test = async page => {
  const { log, ok } = CV.log();
  await page.setViewportSize({ width: 1440, height: 900 });
  await CV.open(page, { design: 'empty' });
  const last = async () => { const s = await CV.state(page); return s.layers[s.layers.length - 1]; };
  const sel = async () => { const s = await CV.state(page); return s.layers.find((l) => l.id === s.sel); };

  /* The panel. */
  await page.click('[data-tool="shapes"]');
  ok(await page.$eval('[data-panel]', (p) => p.getAttribute('aria-label') === 'Shapes'), 'Shapes opens the Shapes panel');
  ok(await page.$eval('[data-tool="shapes"]', (b) => b.getAttribute('aria-pressed') === 'true' && b.classList.contains('is-on')), 'the Shapes tool is on');
  const tiles = await page.$$eval('[data-add-shape]', (a) => a.map((b) => b.innerText.trim()));
  ok(tiles.length === 27 && tiles.join('|') === 'Rectangle|Rounded|Circle|Half circle|Triangle|Diamond|Pentagon|Hexagon|Octagon|Slant|Trapezoid|Heart|Star|Badge|Seal|Shield|Moon|Cloud|Frame|Ring|Speech|Plus|Cross|Chevron|Arrow|Ribbon|Line', `27 tiles in the design order: ${tiles.length}`);
  ok((await CV.txt(page, '[data-panel] .cv-help')) === 'The shape drops in the middle of the front. Use shapes for color bands, frames behind the title, badges and dividers.', 'the panel help');

  /* Every tile adds the design's shape, centered on the front, selected. */
  const kinds = await page.$$eval('[data-add-shape]', (a) => a.map((b) => b.dataset.addShape));
  let bad = [];
  for (const k of kinds) {
    await page.click(`[data-add-shape="${k}"]`);
    const l = await last();
    const want = await page.evaluate((k) => { const E = window.kdpBookSteps[9]._debug(); return kdpCover.shapes.defaults(k, kdpCover.geo.geo(E.cover.fmt)); }, k);
    const same = ['kind', 'x', 'y', 'w', 'h', 'fillMode', 'fill', 'sw', 'radius', 'points', 'depth'].every((f) => l[f] === want[f]);
    if (!same || (await CV.state(page)).sel !== l.id) bad.push(k);
  }
  ok(bad.length === 0, `each tile adds its shape with the design's fields, selected${bad.length ? ': ' + bad.join(', ') : ''}`);
  ok((await CV.state(page)).layers.length === 27, '27 layers');
  ok(await page.$eval('[data-textbar]', (b) => !b.hidden && b.getAttribute('aria-label') === 'Selected shape'), 'the shape bar shows');

  /* A rectangle: the bar of design 64. */
  await CV.open(page, { design: 'empty' });
  await page.click('[data-tool="shapes"]');
  await page.click('[data-add-shape="rect"]');
  let bar = await CV.txt(page, '[data-textbar]');
  ok(/^Rectangle ▾ Fill Border 100% /.test(bar) && /2\.29 × 2\.29 in/.test(bar) && /Arrange ▾/.test(bar), `shape bar: ${bar}`);
  const labels = await page.$$eval('[data-textbar] [aria-label]', (a) => a.map((b) => b.getAttribute('aria-label')));
  ok(['Shape: Rectangle', 'Opacity 100%', 'Flip left to right', 'Duplicate', 'Lock', 'More', 'Delete'].every((x) => labels.includes(x)), `labels: ${labels.join(', ')}`);

  /* Change shape: 27 small tiles, the design's swap, and the settings of each kind. */
  await page.click('[data-k="shape"]');
  ok((await page.$$('[data-swap]')).length === 27, 'Change shape: 27 tiles');
  ok((await CV.txt(page, '.cv-pop-shape .cv-pop-p')) === 'Corner handles keep the shape. Side handles stretch it.', 'the shape note');
  ok((await page.$$eval('.cv-pop-shape [data-sk]', (a) => a.map((r) => r.dataset.sk))).join() === 'radius', 'Rectangle: Corners');
  await page.$eval('[data-sk="radius"]', (r) => { r.value = 30; r.dispatchEvent(new Event('input', { bubbles: true })); });
  ok((await sel()).radius === 30 && (await CV.txt(page, '[data-sv="radius"]')) === '30', 'Corners 30');
  for (const [k, sk] of [['star', 'points,depth'], ['frame', 'thick'], ['arrow', 'head'], ['heart', '']]) {
    await page.click(`[data-swap="${k}"]`);
    const l = await sel();
    ok(l.kind === k, `swap to ${k}`);
    ok((await page.$$eval('.cv-pop-shape [data-sk]', (a) => a.map((r) => r.dataset.sk))).join() === sk, `${k}: settings ${sk || 'none'}`);
  }
  await page.click('[data-swap="star"]');
  let l = await sel();
  ok(l.points === 5 && l.depth === 45, 'Star: 5 points, inner 45 (the design swap)');
  await page.$eval('[data-sk="points"]', (r) => { r.value = 8; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
  ok((await sel()).points === 8, 'Points 8');
  await page.click('[data-swap="rect"]');
  await page.keyboard.press('Escape');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.dataset.k === 'shape'), 'Escape: focus back on the shape button');

  /* Fill. */
  await page.click('[data-k="sfill"]');
  ok((await page.$$eval('[data-fmode]', (a) => a.map((b) => b.innerText.trim()))).join('|') === 'Solid|Gradient|No fill', 'Fill: Solid, Gradient, No fill');
  ok(await CV.has(page, '.cv-pop-sfill [data-picker]'), 'Solid: the picker');
  await page.click('.cv-pop-sfill [data-hex="#7A2E2E"]');
  ok((await sel()).fill === '#7A2E2E', 'a swatch sets the fill');
  ok(await page.$eval('[data-k="sfill"] .cv-swatch', (s) => s.style.getPropertyValue('--sw') === '#7A2E2E'), 'the Fill button shows it');
  await page.click('[data-fmode="grad"]');
  l = await sel();
  ok(l.fillMode === 'grad', 'Gradient');
  ok((await page.$$eval('[data-gstop]', (a) => a.map((b) => [b.innerText.trim(), b.getAttribute('aria-pressed')]))).join() === 'Start color,true,End color,false', 'Start color on, End color');
  await page.click('[data-gstop="fill2"]');
  await page.click('.cv-pop-sfill [data-hex="#F2C14E"]');
  l = await sel();
  ok(l.fill2 === '#F2C14E' && l.fill === '#7A2E2E', 'End color sets fill2 only');
  await page.click('[data-gstop="fill"]');
  await page.fill('.cv-pop-sfill [data-pk-hex]', '#2E5E7E'); await page.press('.cv-pop-sfill [data-pk-hex]', 'Enter');
  ok((await sel()).fill === '#2E5E7E', 'Start color by hex');
  await page.$eval('[data-sk="gAngle"]', (r) => { r.value = 135; r.dispatchEvent(new Event('input', { bubbles: true })); });
  ok((await sel()).gAngle === 135 && (await CV.txt(page, '[data-sv="gAngle"]')) === '135°', 'Angle 135°');
  ok(/300 DPI picture/.test(await CV.txt(page, '.cv-pop-sfill')), 'the gradient note');
  await page.click('[data-fmode="none"]');
  ok((await sel()).fillMode === 'none' && !(await CV.has(page, '.cv-pop-sfill [data-picker]')), 'No fill: no picker');
  await page.click('[data-fmode="solid"]');
  await page.keyboard.press('Escape');

  /* Border. */
  await page.click('[data-k="stroke"]');
  ok(await page.$eval('.cv-pop-stroke', (p) => p.getAttribute('aria-label') === 'Border'), 'Border dialog');
  await page.$eval('[data-sk="sw"]', (r) => { r.value = 6; r.dispatchEvent(new Event('input', { bubbles: true })); });
  ok((await sel()).sw === 6 && (await CV.txt(page, '[data-sv="sw"]')) === '6 pt', 'Width 6 pt');
  ok((await page.$$eval('[data-dash]', (a) => a.map((b) => b.innerText.trim()))).join('|') === 'Solid|Dashed|Dotted', 'Solid, Dashed, Dotted');
  await page.click('[data-dash="dash"]');
  ok((await sel()).dash === 'dash', 'Dashed');
  await page.click('.cv-pop-stroke [data-hex="#E07A5F"]');
  ok((await sel()).scolor === '#E07A5F' && (await sel()).fill === '#2E5E7E', 'a swatch sets the border color only');
  await page.focus('.cv-pop-stroke [data-hex="#2F4A3A"]'); await page.keyboard.press('Enter');
  ok((await sel()).scolor === '#2F4A3A' && await page.evaluate(() => document.activeElement && document.activeElement.dataset.hex === '#2F4A3A'), 'a swatch picked with the keyboard keeps the focus');
  await page.keyboard.press('Escape');

  /* Opacity, flip, size, More. */
  await page.click('[data-k="op"]');
  await page.$eval('[data-sk="op"]', (r) => { r.value = 70; r.dispatchEvent(new Event('input', { bubbles: true })); });
  ok((await sel()).op === 70 && (await page.$eval('[data-k="op"]', (b) => b.getAttribute('aria-label'))) === 'Opacity 70%', 'Opacity 70%');
  await page.keyboard.press('Escape');
  await page.click('[data-k="flipH"]');
  ok((await sel()).flipH === true && await page.$eval('[data-k="flipH"]', (b) => b.getAttribute('aria-pressed') === 'true'), 'Flip left to right');
  await page.click('[data-k="more"]');
  ok((await CV.txt(page, '.cv-pop-more')).includes('Exclude from export') && (await CV.txt(page, '.cv-pop-more')).includes('Flip top to bottom'), 'More: rotation, flip top to bottom, exclude from export');
  await page.fill('[data-srot]', '30'); await page.press('[data-srot]', 'Tab');
  ok((await sel()).rot === 30, 'Rotation 30°');
  await page.click('[data-sact="rot-reset"]');
  ok((await sel()).rot === 0, 'Rotation Reset');
  await page.check('[data-scheck="flipV"]');
  await page.check('[data-scheck="noExport"]');
  l = await sel();
  ok(l.flipV === true && l.noExport === true, 'flip top to bottom; excluded from export');
  await page.keyboard.press('Escape');

  /* Size text follows a resize (side handle stretches). */
  const hd = await page.$eval('[data-handle="box"][data-c="e"]', (h) => { const r = h.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.mouse.move(hd[0], hd[1]); await page.mouse.down(); await page.mouse.move(hd[0] + 70, hd[1], { steps: 5 }); await page.mouse.up();
  l = await sel();
  const z = (await CV.state(page)).z;
  ok(Math.abs(l.w - (160 + 70 / z)) < 1 && l.h === 160, `the side handle stretches (${l.w.toFixed(1)} × ${l.h})`);
  ok((await CV.txt(page, '[data-sizetext]')) === `${(l.w / 70).toFixed(2)} × 2.29 in`, `size text: ${await CV.txt(page, '[data-sizetext]')}`);

  /* Arrange, duplicate, lock, delete. */
  await page.click('[data-k="dup"]');
  let s = await CV.state(page);
  ok(s.layers.length === 2 && s.sel === s.layers[1].id && s.layers[1].x === s.layers[0].x + 14, 'Duplicate: the copy 14 px down and right, selected');
  await page.click('[data-k="arr"]'); await page.click('[data-sarr="back"]');
  s = await CV.state(page);
  ok(s.layers[0].id === s.sel, 'Send to back');
  await page.click('[data-k="lock"]');
  ok((await sel()).lock === true && !(await CV.has(page, '[data-handle]')), 'Lock: no handles');
  await page.click('[data-k="lock"]');
  await page.click('[data-k="del"]');
  ok((await CV.state(page)).layers.length === 1, 'Delete');

  /* A line: no Fill; "Line". */
  await page.click('[data-add-shape="line"]');
  bar = await CV.txt(page, '[data-textbar]');
  ok(!(await CV.has(page, '[data-k="sfill"]')) && /Line ▾ Line 100%/.test(bar), `line bar: ${bar.slice(0, 40)}`);
  ok((await page.$$('[data-handle="box"]')).length === 2, 'a line has 2 ends');

  /* Drawn on the canvas; saved. */
  await CV.open(page, { design: 'empty' });
  await page.click('[data-tool="shapes"]');
  await page.click('[data-add-shape="ellipse"]');
  await page.waitForTimeout(150);   // the canvas paints on the next frame
  const c = await CV.center(page, (await last()).id);
  const px = await CV.px(page, c[0], c[1]);
  ok(Math.abs(px[0] - 0x1F) < 6 && Math.abs(px[1] - 0x3A) < 6 && Math.abs(px[2] - 0x5F) < 6 && px[3] === 255, `the circle is drawn in its fill (${px})`);
  await CV.settled(page, 'saved');
  const saved = CV.lastSave().body.layers;
  ok(saved.length === 1 && saved[0].kind === 'ellipse' && saved[0].fill === '#1F3A5F', 'saved');

  /* E21 Part 1: a free shape (kind 'path'; only the Split cover import makes one). A square with a square hole:
     even-odd leaves the hole empty; drawn, selected, moved, resized, named "Free shape", its bar has no Change shape. */
  const geo = await page.evaluate(() => { const g = kdpCover.geo.geo(window.kdpBookSteps[9]._debug().cover.fmt); return { cx: g.frontCX, H: g.H }; });
  const DONUT = ['M0 0 L24 0 L24 24 L0 24 Z M6 6 L18 6 L18 18 L6 18 Z'];
  const free = { id: 1, type: 'shape', kind: 'path', rule: 'eo', paths: DONUT, x: geo.cx - 120, y: geo.H / 2 - 120, w: 240, h: 240, fillMode: 'solid', fill: '#7A2E2E', fill2: '#E07A5F', gAngle: 90,
    sw: 0, scolor: '#1C1C1A', dash: 'solid', radius: 0, points: 5, depth: 45, head: 40, thick: 18, flipH: false, flipV: false, name: 'path', rot: 0, op: 100, lock: false, noExport: false, hidden: false };
  globalThis.__store.design.layers = [free];
  await CV.open(page);
  await page.waitForTimeout(150);
  s = await CV.state(page);
  ok(s.layers.length === 1 && s.layers[0].kind === 'path' && s.layers[0].rule === 'eo' && s.layers[0].paths.join() === DONUT.join(), 'a saved free shape opens as it is');
  const fp = async (fx, fy) => { const L = (await CV.state(page)).layers[0]; const [x, y] = await CV.pt(page, L.x + L.w * fx, L.y + L.h * fy); return CV.px(page, x, y); };
  const isFill = (p, hex, a = 255) => [1, 3, 5].every((i, j) => Math.abs(p[j] - parseInt(hex.slice(i, i + 2), 16)) < 6) && Math.abs(p[3] - a) < 4;
  let ring = await fp(0.12, 0.5), hole = await fp(0.5, 0.5);
  ok(isFill(ring, '#7A2E2E') && !isFill(hole, '#7A2E2E'), `drawn even-odd: the ring in its fill (${ring}), the hole empty (${hole})`);
  /* Select it: the bar names it, no Change shape; Fill, Border, opacity, flip are there. */
  let [cx, cy] = await CV.pt(page, free.x + 20, free.y + free.h / 2);
  await page.mouse.click(cx, cy);
  ok((await CV.state(page)).sel === 1, 'a click on the ring selects it');
  bar = await CV.txt(page, '[data-textbar]');
  ok(/^Free shape Fill Border 100% /.test(bar) && !(await CV.has(page, '[data-k="shape"]')) && (await CV.txt(page, '.cv-shname')) === 'Free shape', `free shape bar, no Change shape: ${bar.slice(0, 40)}`);
  ok((await page.$$eval('[data-textbar] [data-k]', (a) => a.map((b) => b.dataset.k))).join() === 'sfill,stroke,op,flipH,arr,dup,lock,more,del', 'its bar: Fill, Border, opacity, flip, Arrange, duplicate, lock, More, delete');
  await page.click('[data-k="sfill"]'); await page.click('.cv-pop-sfill [data-hex="#2F4A3A"]'); await page.keyboard.press('Escape');
  await page.click('[data-k="stroke"]'); await page.$eval('[data-sk="sw"]', (r) => { r.value = 3; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }); await page.keyboard.press('Escape');
  await page.click('[data-k="op"]'); await page.$eval('[data-sk="op"]', (r) => { r.value = 80; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }); await page.keyboard.press('Escape');
  await page.click('[data-k="flipH"]');
  l = await sel();
  ok(l.fill === '#2F4A3A' && l.sw === 3 && l.op === 80 && l.flipH === true && l.kind === 'path' && l.paths.join() === DONUT.join(), 'fill, border, opacity and flip set; the paths stay');
  await page.click('[data-k="flipH"]');
  /* Move (drag the ring) and resize (a corner handle): the box changes, the paths do not. */
  const z2 = (await CV.state(page)).z;
  [cx, cy] = await CV.pt(page, l.x + 30, l.y + 70);   // on the ring, clear of the 44 px handles
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 40 * z2, cy + 30 * z2, { steps: 6 }); await page.mouse.up();
  let m = await sel();
  ok(Math.abs(m.x - (l.x + 40)) < 1.5 && Math.abs(m.y - (l.y + 30)) < 1.5 && m.w === 240, `moved by 40, 30 (${(m.x - l.x).toFixed(1)}, ${(m.y - l.y).toFixed(1)})`);
  const se = await page.$eval('[data-handle="box"][data-c="se"]', (h) => { const r = h.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.mouse.move(se[0], se[1]); await page.mouse.down(); await page.mouse.move(se[0] + 60 * z2, se[1] + 60 * z2, { steps: 6 }); await page.mouse.up();
  const rz = await sel();
  ok(rz.w > m.w + 30 && rz.h > m.h + 30 && Math.abs(rz.w / rz.h - 1) < 0.02 && rz.paths.join() === DONUT.join(), `a corner handle resizes, the shape kept (${rz.w.toFixed(1)} × ${rz.h.toFixed(1)})`);
  ok((await page.$$('[data-handle="box"]')).length === 8, '8 handles, as a shape');
  await page.waitForTimeout(150);
  ring = await fp(0.12, 0.5); hole = await fp(0.5, 0.5);
  ok(isFill(ring, '#2F4A3A', 204) && hole[3] === 0, `redrawn at the new size at 80% opacity (${ring}), the hole still empty (${hole})`);
  /* Layers: named "Free shape", its own drawing with its rule. */
  await page.click('[data-tool="layers"]');
  ok((await CV.all(page, '.cv-lr-name')).join() === 'Free shape', 'Layers: "Free shape"');
  ok(await page.$eval('.cv-lr-sh svg', (v) => v.querySelectorAll('path').length === 1 && v.querySelector('path').getAttribute('fill-rule') === 'evenodd' && v.querySelector('path').getAttribute('fill') === '#2F4A3A'), 'Layers: its thumbnail draws its paths even-odd in its fill');
  await page.evaluate(() => window.kdpBookSteps[9]._debug().patchLayer(1, { w: 600, h: 150 }));
  await page.waitForTimeout(100);
  const th = await page.$eval('.cv-lr-sh svg', (v) => [v.getAttribute('width'), v.getAttribute('height'), v.getAttribute('viewBox')].join(' '));
  ok(th === '28 11 -2 -2 32 11', `Layers: a wide free shape (600 × 150) gives a wide thumbnail, its true proportions (${th})`);
  await CV.settled(page, 'saved');
  const fs = CV.lastSave().body.layers;
  ok(fs.length === 1 && fs[0].kind === 'path' && fs[0].rule === 'eo' && fs[0].paths.join() === DONUT.join() && fs[0].fill === '#2F4A3A', 'saved with its paths and rule');
  ok(CV.mockErrors().length === 0, 'no mock errors');
  return log.join('\n');
};

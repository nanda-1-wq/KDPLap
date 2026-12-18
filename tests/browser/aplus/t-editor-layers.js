// v3 stage 3 Part 6: layers in the editor, as 09: the Layers panel (a small text marked "Too small on phones"),
// select, move (drag and arrows), resize (a handle with the keyboard), remove, several selected move together (no
// groups), Cmd+A, Undo and Redo (the header buttons and the keys). The change saves into book_aplus with the rev, and
// the picture keeps made.key.
const test = async page => {
  const { log, ok } = AP.log();
  const st = globalThis.__store;
  await page.setViewportSize({ width: 1440, height: 900 });
  // Module 03: its heading at 22 px (22.63 pt), so the Layers row warns.
  await AP.prep(page, (mods) => { const t = mods[2].pics[0].layers.find((l) => l.type === 'text'); t.size = 22.63; });
  await AP.edit(page, 3);
  const e0 = await AP.ed(page), key0 = AP.pic(2).made.key, rev0 = st.d.row.rev;
  const head = e0.layers.find((l) => l.type === 'text'), card = e0.layers.find((l) => l.type === 'shape' && l.kind !== 'icon');
  st.writes.length = 0;

  // The Layers panel: front first, a warning on the small text, its words in the name for a screen reader.
  const rows = await page.$$eval('[data-ape-panel] [data-row]', (a) => a.map((r) => ({ id: r.dataset.row, warn: r.querySelector('[data-ape-warn]') ? r.querySelector('[data-ape-warn]').getAttribute('title') : null,
    label: r.querySelector('[data-pick]').getAttribute('aria-label') })));
  ok(rows.length === e0.layers.length && rows[0].id === String(e0.layers.at(-1).id), `one row a layer, front first (${rows.length})`);
  const warned = rows.filter((r) => r.warn);
  ok(warned.length === 1 && warned[0].id === String(head.id) && warned[0].warn === 'Too small on phones' && /Too small on phones/.test(warned[0].label), `the 22 px heading is marked (${JSON.stringify(warned)})`);
  // Part 6b (99b): a layer's name wraps to 2 lines at most, then ends with "…"; a short one stays on 1 line.
  const names = await page.$$eval('[data-ape-panel] [data-row] [data-pick]', (a) => a.map((b) => {
    const t = b.firstElementChild || b, cs = getComputedStyle(t), lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
    return { name: b.textContent.trim(), lines: Math.round(t.clientHeight / lh), cut: t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1,
      inRow: b.getBoundingClientRect().bottom <= b.closest('[data-row]').getBoundingClientRect().bottom + 0.5 };
  }));
  // No word is cut in two across the lines ("Roun / ded").
  const split = await page.$$eval('[data-ape-panel] [data-row] [data-pick]', (a) => a.flatMap((b) => {
    const t = (b.firstElementChild || b).firstChild; if (!t || t.nodeType !== 3) return [];
    const out = [], re = /[^\s-]+/g; let m;   // a break after a hyphen ("One- / page") is a normal line break
    while ((m = re.exec(t.data))) { const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length);
      const tops = new Set([...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))); if (tops.size > 1) out.push(m[0]); }
    return out;
  }));
  ok(!split.length, `no word is cut across two lines (${split.join(', ')})`);
  const long = names.find((x) => x.name.startsWith('One-page plans at the end')), short = names.find((x) => x.name === 'Heart');
  ok(!!long && long.lines === 2 && long.cut && !!short && short.lines === 1 && !short.cut && names.every((x) => x.lines <= 2 && x.inRow),
    `names wrap to 2 lines, then "…" (${JSON.stringify(names.map((x) => `${x.name.slice(0, 14)}:${x.lines}${x.cut ? '…' : ''}${x.inRow ? '' : ' OUT'}`))})`);

  // Select from the panel; the arrows move it (1 px, Shift 10 px).
  await page.click(`[data-ape-panel] [data-pick="${head.id}"]`);
  ok((await AP.ed(page)).sel === head.id, 'a row selects its layer');
  await page.focus(`[data-hit="${head.id}"]`);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  let l = (await AP.ed(page)).layers.find((x) => x.id === head.id);
  ok(l.x === head.x + 1 && l.y === head.y + 10, `arrows move it (${l.x - head.x}, ${l.y - head.y})`);

  // Drag on the picture moves it by the pointer over the zoom.
  const z = await page.evaluate(() => window.kdpAplusPage._debug().editor.view.z);
  const p = await AP.at(page, card.id);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + 40, p.y + 20, { steps: 4 });
  await page.mouse.up();
  l = (await AP.ed(page)).layers.find((x) => x.id === card.id);
  ok(Math.abs((l.x - card.x) - 40 / z) < 7 && Math.abs((l.y - card.y) - 20 / z) < 7 && (await AP.ed(page)).sel === card.id, `a drag moves the card (${(l.x - card.x).toFixed(1)}, ${(l.y - card.y).toFixed(1)} at ${z.toFixed(2)})`);

  // A handle with the keyboard resizes (the card's right side: 10 px with Shift).
  await page.focus('[data-ape] [data-handle="box"][data-c="e"]');
  await page.keyboard.press('Shift+ArrowRight');
  const w1 = (await AP.ed(page)).layers.find((x) => x.id === card.id).w;
  ok(w1 === card.w + 10, `the right handle widens it (${w1 - card.w})`);

  // Several selected: Shift-click a second layer; a drag moves both; no group field anywhere.
  const icon = e0.layers.find((x) => x.type === 'shape' && x.kind === 'icon');
  const p0 = await AP.at(page, card.id);
  await page.mouse.click(p0.x, p0.y);
  const q = await AP.at(page, icon.id);
  await page.keyboard.down('Shift');
  await page.mouse.click(q.x, q.y);
  await page.keyboard.up('Shift');
  let e = await AP.ed(page);
  ok(e.multi.length === 2 && e.multi.includes(card.id) && e.multi.includes(icon.id), `Shift-click: 2 selected (${e.multi})`);
  const before = Object.fromEntries(e.layers.filter((x) => e.multi.includes(x.id)).map((x) => [x.id, [x.x, x.y]]));
  const c = await AP.at(page, icon.id);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(c.x - 30, c.y + 30, { steps: 4 });
  await page.mouse.up();
  e = await AP.ed(page);
  const d = e.layers.filter((x) => before[x.id]).map((x) => [Math.round((x.x - before[x.id][0]) * 10) / 10, Math.round((x.y - before[x.id][1]) * 10) / 10]);
  ok(d.length === 2 && d[0][0] === d[1][0] && d[0][1] === d[1][1] && d[0][0] < 0 && d[0][1] > 0, `they move together (${JSON.stringify(d)})`);
  ok(!(await page.$('[data-ape] [data-selbox]')) && !!(await page.$('[data-ape] .cv-group')), 'one dashed box, no handles while several are selected');

  // Cmd+A selects every layer that is not locked or hidden; Escape clears it.
  await page.focus(`[data-hit="${icon.id}"]`);
  await page.keyboard.press('ControlOrMeta+a');
  e = await AP.ed(page);
  ok(e.multi.length === e.layers.filter((x) => !x.lock && !x.hidden).length, `Cmd+A selects all (${e.multi.length})`);
  await page.keyboard.press('Escape');
  ok((await AP.ed(page)).multi.length === 0, 'Escape clears the selection');

  // Remove with the Delete key; Undo brings it back (Cmd+Z), Redo takes it away again (the header's Redo).
  const n0 = (await AP.ed(page)).layers.length;
  await AP.pick(page, `[data-hit="${icon.id}"]`);
  await page.keyboard.press('Delete');
  e = await AP.ed(page);
  ok(e.layers.length === n0 - 1 && !e.layers.some((x) => x.id === icon.id) && (await page.$$('[data-ape-panel] [data-row]')).length === n0 - 1, 'Delete removes the layer and its row');
  const undo = await page.$eval('[data-view-save] [data-ape-undo]', (b) => b.getAttribute('aria-disabled'));
  ok(undo !== 'true' && e.canUndo, 'Undo is on in the header');
  await page.keyboard.press('ControlOrMeta+z');
  e = await AP.ed(page);
  ok(e.layers.length === n0 && e.layers.some((x) => x.id === icon.id) && e.canRedo, 'Cmd+Z brings it back');
  await page.click('[data-view-save] [data-ape-redo]');
  e = await AP.ed(page);
  ok(e.layers.length === n0 - 1 && !e.layers.some((x) => x.id === icon.id), 'Redo removes it again');
  await page.click('[data-view-save] [data-ape-undo]');
  ok((await AP.ed(page)).layers.length === n0, 'the header’s Undo');

  // Saved: the edited layers on the rev, made.key kept, no group field, 0043's shape.
  await AP.saved(page);
  const pic = AP.pic(2), sent = AP.writes('book_aplus', 'PATCH');
  const now = (await AP.ed(page)).layers;
  ok(sent.length >= 1 && sent[0].query.includes(`rev=eq.${rev0}`) && st.d.row.rev > rev0, `PATCH on the rev (${sent.length} saves, rev ${rev0} → ${st.d.row.rev})`);
  ok(JSON.stringify(pic.layers.map((x) => [x.id, x.x, x.y, x.w])) === JSON.stringify(now.map((x) => [x.id, x.x, x.y, x.w])), 'the saved layers are the edited ones');
  ok(pic.made && pic.made.key === key0, `made.key kept (${pic.made && pic.made.key})`);
  ok(!JSON.stringify(st.d.row.modules).match(/"group|"layers":\[\{[^\]]*"layers"/), 'no group field, no layers inside a layer');
  ok(await page.evaluate((m) => window.kdpAplus.model.pageOk(m), st.d.row.modules), 'the saved page passes 0043’s check (pageOk)');
  AP.allowList(ok);
  return log.join('\n');
};

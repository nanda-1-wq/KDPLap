// PRODUCE gate 2 G5 (design 95, rules 1 to 8): every step 01 to 09 has the same steps sidebar.
// One test opens each of the 9 steps twice (the rail, then the panel open). Then: the choice is remembered
// ("nicheink.steps.panel", on this computer), blocked storage, the labels, the Needs review dot on 06, keyboard
// focus never under the Saved line or the pinned top (rule 8, STOP G5-2c), and the sizes at 1287 x 728 and 1440 x 900 (09's editor: cover/t-shell.js).
const test = async page => {
  const { log, ok } = QC.log();
  const st = globalThis.__store;
  const KEY = 'nicheink.steps.panel';
  const NAMES = ['Brief', 'Research', 'Positioning', 'Title', 'Outline', 'Write', 'Quality Control', 'Format', 'Cover', 'Metadata', 'Publish'];   // v3: 10 and 11
  const g = (fn, arg) => page.evaluate(fn, arg);
  const forget = () => g((k) => localStorage.removeItem(k), KEY);
  const stored = () => g((k) => localStorage.getItem(k), KEY);
  const J = JSON.stringify;

  // 09 needs a cover: no Print PDF yet, so it opens Locked (a real state of 09).
  const coverRoute = async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fallback();
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: J({
      book: { id: QB, title: st.book.title, subtitle: st.book.subtitle, pen_name_id: PA, pen_name: st.book.pen_name, bio_text: '', trim: '6x9', paper: 'white' },
      fmt: { trim: '6x9', pages: null, paper: 'white' }, pdf: null, design: null, assets: [], blurb: null, my_layouts: [], key: '0'.repeat(32),
      last: { print: null, image: null, kindle: null }, now: new Date().toISOString() }) });
  };
  await page.route('**/rest/v1/rpc/cover_json', coverRoute);

  const drawn = async (n) => {
    await page.waitForFunction((t) => document.querySelector('[data-step-title]').textContent === t, NAMES[n - 1], { timeout: 10000 });
    await page.waitForSelector({ 6: '.wr-editor', 7: '[data-qc]', 8: '.fmt', 9: '.cv-locked-card' }[n] || '[data-book-content] > *', { timeout: 10000 });
    await page.waitForTimeout(120);
  };
  const open = async (n) => { await QC.open(page, n); await drawn(n); };
  const visit = async (n) => { await page.click(`a[data-step="${n}"]`); await drawn(n); };
  // The steps button. A hidden one (the old 01 to 05 and 07) is not pressed: the checks then fail.
  const press = async () => { if (await page.isVisible('[data-rail-toggle]')) await page.click('[data-rail-toggle]'); };
  const bar = () => g(() => {
    const nav = document.querySelector('.book-nav');
    const box = (s) => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((v) => Math.round(v)); };   // the place on the screen (rule 8)
    const s = document.querySelector('[data-saved-line]');
    const t = document.querySelector('[data-rail-toggle]');
    return {
      rail: document.querySelector('.book-layout').classList.contains('is-rail'), w: Math.round(nav.getBoundingClientRect().width),
      btn: box('[data-rail-toggle]'), exit: box('.exit-link'), id: ((v) => v && [v[0], v[1] + Math.round(nav.scrollTop), v[2], v[3]])(box('.book-id')),   // the cover scrolls with the steps: its place in the list
      expanded: t && t.getAttribute('aria-expanded'), label: t && t.getAttribute('aria-label'), tip: t && t.title,
      pinned: !!s && getComputedStyle(s).position === 'sticky' && Math.abs(s.getBoundingClientRect().bottom - innerHeight) < 1,
      side: nav.scrollWidth <= nav.clientWidth
    };
  });

  await page.setViewportSize({ width: 1287, height: 728 });
  await QC.open(page, 1);
  await forget();

  /* ══ 1b: each of the 9 steps twice, the rail and the panel open ══ */
  const first = {};
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    await open(n);
    const b = await bar();
    if (n === 1) first.rail = b;
    const id = `0${n} rail`;
    ok(b.rail && b.w === 76, `${id}: opens with the rail, 76 px (${b.w})`);
    ok(!!b.btn && b.btn[2] === 44 && b.btn[3] === 44 && J(b.btn) === J(first.rail.btn), `${id}: the steps button, 44 x 44, in the same place (${J(b.btn)})`);
    ok(b.expanded === 'false' && b.label === 'Open the steps sidebar' && b.tip === b.label, `${id}: the button says Open, also on hover (${b.tip})`);
    ok(b.pinned, `${id}: the Saved line is pinned to the window bottom`);
  }
  ok(await stored() === null, 'no press yet: nothing stored');
  await press();
  for (const n of [9, 8, 7, 6, 5, 4, 3, 2, 1]) {
    if (n !== 9) await visit(n);   // in the same visit: the choice comes along
    const b = await bar();
    if (n === 9) first.open = b;
    const id = `0${n} panel`;
    ok(!b.rail && b.w === 280, `${id}: the choice came along, 280 px (${b.w})`);
    ok(!!b.btn && !!b.exit && b.btn[2] === 44 && b.btn[3] === 44 && b.exit[3] === 44 && b.exit[1] === b.btn[1] && b.exit[0] + b.exit[2] <= b.btn[0] && b.id[1] >= b.exit[1] + 44,
      `${id}: the first row is Exit and the button, 44 px each (exit ${J(b.exit)}, button ${J(b.btn)})`);
    ok(J(b.btn) === J(first.open.btn) && J(b.exit) === J(first.open.exit), `${id}: both in the same place`);
    ok(b.expanded === 'true' && b.label === 'Fold the steps sidebar' && b.tip === b.label, `${id}: the button says Fold (${b.tip})`);
    ok(b.pinned && b.side, `${id}: the Saved line is pinned, no sideways scroll in the panel`);
  }
  ok(Math.abs(first.rail.exit[0] - first.open.exit[0]) <= 1 && first.rail.exit[1] === first.open.exit[1] && first.rail.exit[3] === 44, `Exit has the same place in the rail and the panel (${J(first.rail.exit)}, ${J(first.open.exit)})`);

  /* ══ Rule 2: remembered over reloads, until the button is pressed again ══ */
  ok(await stored() === 'open', `one press: "open" is stored (${await stored()})`);
  for (const n of [3, 7, 8]) { await open(n); ok(!(await bar()).rail, `0${n}: still open after a reload`); }
  await press();
  ok((await bar()).rail && await stored() === 'closed', `pressed again: the rail, "closed" is stored (${await stored()})`);
  for (const n of [8, 2]) { await open(n); ok((await bar()).rail, `0${n}: still the rail after a reload`); }
  await g((k) => localStorage.setItem(k, 'nonsense'), KEY);
  await open(1);
  ok((await bar()).rail, 'a stored value the app does not know: the rail');

  /* While the book loads: already the remembered shape, so nothing jumps. */
  const slow = async (r) => { await page.waitForTimeout(700); return r.fallback(); };
  for (const [v, w] of [['closed', 76], ['open', 280]]) {
    await g(([k, x]) => localStorage.setItem(k, x), [KEY, v]);
    await page.route('**/rest/v1/books?**', slow);
    await page.goto(QC.url(1), { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.book-nav .skel', { timeout: 5000 });
    const lw = await g(() => Math.round(document.querySelector('.book-nav').getBoundingClientRect().width));
    ok(lw === w, `loading with "${v}": ${w} px already (${lw})`);
    await drawn(1);
    await page.unroute('**/rest/v1/books?**', slow);
  }

  /* Blocked storage: the rail on every visit; the button still works for this visit, no page error. */
  await page.context().addInitScript((k) => {   // init scripts stay in the session: on only with the flag
    let on = false;
    try { on = sessionStorage.getItem('__blockSteps') === '1'; } catch (e) {}
    if (!on) return;
    const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
    Storage.prototype.getItem = function (x) { if (x === k) throw new DOMException('blocked', 'SecurityError'); return get.call(this, x); };
    Storage.prototype.setItem = function (x, v) { if (x === k) throw new DOMException('blocked', 'SecurityError'); return set.call(this, x, v); };
  }, KEY);
  const errs = [];
  const onErr = (e) => errs.push(e.message);
  page.on('pageerror', onErr);
  await g(() => sessionStorage.setItem('__blockSteps', '1'));   // "open" is still stored from above
  await open(2);
  ok(await g((k) => { try { localStorage.getItem(k); return false; } catch (e) { return true; } }, KEY), 'blocked storage: reading the key throws (the block is on)');
  ok((await bar()).rail, 'blocked storage: the rail (even with "open" stored before)');
  await press();
  ok(!(await bar()).rail, 'blocked storage: the button still opens the panel');
  await visit(3);
  ok(!(await bar()).rail, 'blocked storage: open on the next step of this visit');
  page.off('pageerror', onErr);
  ok(errs.length === 0, `blocked storage: no page error (${errs.join(' | ')})`);
  await g(() => sessionStorage.removeItem('__blockSteps'));
  await open(1);
  await forget();

  /* ══ STOP G5-2 Q1 (owner): a step that opens has its own row in view, clear of the Saved line; the focus does not move ══ */
  const own = () => g(() => {
    const a = document.querySelector('.book-nav a[aria-current="step"]'), b = a.getBoundingClientRect(), l = document.querySelector('[data-saved-line]').getBoundingClientRect(), f = document.activeElement;
    return { n: a.dataset.step, top: Math.round(b.top), bottom: Math.round(b.bottom), line: Math.round(l.top), seen: b.top >= 0 && b.bottom <= l.top, focus: f === document.body ? 'body' : f.tagName, y: scrollY };
  });
  await page.setViewportSize({ width: 1287, height: 728 });
  for (const [shape, name] of [['closed', 'rail'], ['open', 'panel']]) {
    await g(([k, v]) => localStorage.setItem(k, v), [KEY, shape]);
    await open(9);
    let o = await own();
    ok(o.n === '9' && o.seen, `09 1287 x 728, ${name}: its row is fully above the Saved line (${J(o)})`);
    ok(o.focus === 'body' && o.y === 0, `09 ${name}: the keyboard focus and the page did not move (${o.focus}, ${o.y})`);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await drawn(9);
    ok((await own()).seen, `09 ${name}: the same after a reload`);
    await open(8);
    await page.click('[data-next]');
    await drawn(9);
    o = await own();
    ok(o.n === '9' && o.seen && o.focus === 'H1', `09 ${name}, from 08 with Next: in view, the focus is on the title as before (${J(o)})`);
    await open(1);
    ok((await own()).seen && await g(() => document.querySelector('.book-nav').scrollTop) === 0, `01 ${name}: in view already, the sidebar does not scroll`);
    // The writer scrolled the sidebar away from 06: an autosave redraws it and must not pull it back.
    await page.setViewportSize({ width: 1287, height: 420 });
    await open(6);
    ok((await own()).seen, `06 ${name}, 420 px high: in view`);
    await g(() => { document.querySelector('.book-nav').scrollTop = 0; });
    const d0 = st.writes.filter((w) => w.table === 'section_drafts').length;
    await page.click('[data-editor]');
    await page.keyboard.type(' y');
    for (let i = 0; i < 100 && st.writes.filter((w) => w.table === 'section_drafts').length === d0; i++) await page.waitForTimeout(50);
    await page.waitForTimeout(400);
    ok(st.writes.filter((w) => w.table === 'section_drafts').length > d0 && await g(() => document.querySelector('.book-nav').scrollTop) === 0, `06 ${name}: a save does not scroll the sidebar back`);
    await page.setViewportSize({ width: 1287, height: 728 });
  }
  await open(1);
  await forget();

  /* ══ Rules 4 and 5: the hover title and aria-label of every row; the dot for Needs review on 06 ══ */
  const rows = () => page.$$eval('a[data-step]', (as) => as.map((a) => { const d = a.querySelector('.step-dot'); return { n: a.dataset.step, label: a.getAttribute('aria-label'), title: a.getAttribute('title'), dot: !!d && getComputedStyle(d).display !== 'none', flag: a.innerText.includes('Needs review') }; }));
  const sec = st.sections().find((s) => s.version);
  const was = sec.status;
  sec.needs_review = true;
  sec.status = 'draft';
  st.book.subtitle = '';
  await open(6);
  await page.waitForFunction(() => /not final|Needs review/.test(document.querySelector('a[data-step="6"]').textContent), null, { timeout: 5000 }).catch(() => {});
  let r = await rows();
  ok(r.every((x) => !!x.title && x.title === x.label && x.title.startsWith(`${String(x.n).padStart(2, '0')} ${NAMES[x.n - 1]}`)), `rail: every row has its name on hover and for screen readers (${J(r.map((x) => x.title))})`);
  const by = (n) => r.find((x) => x.n === String(n));
  ok(by(1).title === '01 Brief, done' && by(2).title === '02 Research, done' && by(3).title === '03 Positioning, locked', `01 done, 02 done, 03 locked (${by(1).title} | ${by(2).title} | ${by(3).title})`);
  ok(by(4).title === '04 Title, add a subtitle' && by(7).title === '07 Quality Control, not run' && by(8).title === '08 Format, export the Print PDF' && by(9).title === '09 Cover', `04 its note, 07 not run, 08 its note, 09 (${by(4).title} | ${by(7).title} | ${by(8).title} | ${by(9).title})`);
  ok(by(6).title === '06 Write, 1 section not final, needs review', `06: its note and needs review (${by(6).title})`);
  ok(r.filter((x) => x.dot).map((x) => x.n).join() === '6', `the dot is on 06 only (${r.filter((x) => x.dot).map((x) => x.n)})`);
  const dot = await g(() => { const a = document.querySelector('a[data-step="6"]'), d = a.querySelector('.step-dot'); if (!d) return null; const x = d.getBoundingClientRect(), y = a.getBoundingClientRect(); return { c: getComputedStyle(d).backgroundColor, w: Math.round(x.width), h: Math.round(x.height), top: Math.round(x.top - y.top), right: Math.round(y.right - x.right), row: [Math.round(y.width), Math.round(y.height)], hid: d.getAttribute('aria-hidden') }; });
  ok(J(dot) === J({ c: 'rgb(138, 90, 0)', w: 8, h: 8, top: 6, right: 8, row: [52, 52], hid: 'true' }), `06: the same 8 px amber dot as 07, top right, the row stays 52 x 52 (${J(dot)})`);
  ok(await g(() => document.querySelector('.exit-link').title === 'Exit to Books'), 'rail: Exit to Books on hover');
  await press();
  r = await rows();
  ok(r.every((x) => !x.title && !x.dot) && by(6).flag, `panel: the words again, no dot, no hover titles (${J(r.map((x) => x.title))})`);
  ok(r.every((x) => (x.n === '7' ? x.label === '07 Quality Control, not run' : x.label === null)), 'panel: screen readers read the words on the row, 07 keeps its label');
  ok(await g(() => !document.querySelector('.exit-link').title), 'panel: Exit has its words, no title');
  ok(!(await page.$('a[data-step="5"] .step-flag, a[data-step="5"] .step-dot')), 'a step with nothing to review has no mark');
  sec.needs_review = false;
  sec.status = was;
  st.book.subtitle = 'A 10-minute plan';

  /* 95b: the steps button's keyboard ring, whole, in both shapes. */
  for (const shape of ['closed', 'open']) {
    await g(([k, v]) => localStorage.setItem(k, v), [KEY, shape]);
    await open(1);
    await page.focus('.exit-link');
    await page.keyboard.press('Tab');
    const f = await g(() => { const b = document.activeElement, c = getComputedStyle(b), x = b.getBoundingClientRect(), n = document.querySelector('.book-nav').getBoundingClientRect(); return { on: b.matches('[data-rail-toggle]'), ring: `${c.outlineStyle} ${c.outlineWidth} ${c.outlineOffset} ${c.outlineColor}`, fits: x.left - 4 >= n.left && x.right + 4 <= n.right && x.top - 4 >= 0 }; });
    ok(f.on && f.ring === 'solid 2px 2px rgb(28, 28, 26)' && f.fits, `${shape}: Tab after Exit is the steps button, with the 2 px ink ring (${J(f)})`);
  }

  /* ══ Rule 7: Tab and Shift+Tab never stop under the Saved line, saved or with an error ══ */
  const tabs = async (w, h, back) => {
    await page.setViewportSize({ width: w, height: h });
    await page.focus(back ? '[data-back]:not(:disabled), [data-step-title]' : '.exit-link');
    const bad = []; let seen = 0;
    for (let i = 0; i < 16; i++) {
      const f = await g(() => {
        const a = document.activeElement, nav = document.querySelector('.book-nav'), s = document.querySelector('[data-saved-line]');
        if (!a || !nav.contains(a)) return null;
        const b = a.getBoundingClientRect(), line = s.contains(a) ? innerHeight + 4 : s.getBoundingClientRect().top;
        const head = ['.exit-link', '[data-rail-toggle]'].map((q) => document.querySelector(q)), top = head.includes(a) || s.contains(a) ? 4 : Math.max(...head.map((x) => x.getBoundingClientRect().bottom));
        // 4 px: the 2 px ring and its 2 px offset. The same at the top, under Exit and the button (rule 8).
        return { what: a.dataset.step || a.className, ok: b.bottom + 4 <= line + 0.5 && b.top - 4 >= top - 0.5 && head.every((x) => x.getBoundingClientRect().top >= 4), t: Math.round(b.top), b: Math.round(b.bottom), top: Math.round(top), line: Math.round(line) };
      });
      if (f) { seen++; if (!f.ok) bad.push(f); }
      await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
    }
    return { seen, bad };
  };
  for (const shape of ['closed', 'open']) {
    await g(([k, v]) => localStorage.setItem(k, v), [KEY, shape]);
    globalThis.__modes.draftFail = false;
    await open(6);
    for (const [w, h] of [[1287, 728], [1287, 520]]) for (const back of [false, true]) {
      const t = await tabs(w, h, back);
      ok(t.seen >= 11 && !t.bad.length, `${shape} ${w} x ${h} ${back ? 'Shift+Tab' : 'Tab'}: ${t.seen} stops, none under the Saved line or the top ${J(t.bad)}`);
    }
    globalThis.__modes.draftFail = true;
    await page.click('[data-editor]');
    await page.keyboard.type(' x');
    await page.waitForFunction(() => document.querySelector('[data-saved-line]').dataset.state === 'error', null, { timeout: 8000 });
    for (const back of [false, true]) {
      const t = await tabs(1287, 520, back);
      ok(t.seen >= 12 && !t.bad.length, `${shape}, save error, ${back ? 'Shift+Tab' : 'Tab'}: ${t.seen} stops with Retry, none under the line ${J(t.bad)}`);
    }
    ok((await bar()).pinned, `${shape}, save error: the line stays pinned`);
    const still = await g(() => { const n = document.querySelector('.book-nav'); n.scrollTop = 0; document.querySelector('[data-retry-save]').focus(); return n.scrollTop; });
    ok(still === 0, `${shape}, save error: the focus on Retry does not scroll the list (${still})`);
    globalThis.__modes.draftFail = false;
    await page.click('[data-retry-save]');
    await page.waitForFunction(() => document.querySelector('[data-saved-line]').dataset.state !== 'error', null, { timeout: 8000 });
    await page.waitForTimeout(300);
  }
  // The end of a short panel: the last group is above the line, not behind it.
  await page.setViewportSize({ width: 1287, height: 520 });
  const end = await g(() => { const n = document.querySelector('.book-nav'); n.scrollTop = n.scrollHeight; const groups = document.querySelectorAll('.step-group'); return [Math.round(groups[groups.length - 1].getBoundingClientRect().bottom), Math.round(document.querySelector('[data-saved-line]').getBoundingClientRect().top), n.scrollTop > 0]; });
  ok(end[2] && end[0] <= end[1], `a short window: the steps scroll, RELEASE ends above the Saved line (${end})`);

  /* ══ Rule 8 (STOP G5-2c): the top is pinned like the Saved line, on every step, in both shapes and sizes ══ */
  // What the writer sees: the box on the screen, and what a click in its middle would hit.
  const pins = () => g(() => {
    const box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); };
    const hit = (e, y) => { const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, y === undefined ? b.top + b.height / 2 : y); return !!t && e.contains(t); };
    const x = document.querySelector('.exit-link'), t = document.querySelector('[data-rail-toggle]'), a = document.querySelector('.book-nav a[aria-current="step"]'), b = a.getBoundingClientRect();
    const top = Math.max(x.getBoundingClientRect().bottom, t.getBoundingClientRect().bottom), line = document.querySelector('[data-saved-line]').getBoundingClientRect().top;
    return { exit: box(x), btn: box(t), free: hit(x) && hit(t), row: [Math.round(b.top), Math.round(b.bottom)], top: Math.round(top), line: Math.round(line), seen: top > 0 && b.top >= top && b.bottom <= line && hit(a, b.top + 2) && hit(a, b.bottom - 2), scrolled: document.querySelector('.book-nav').scrollTop };
  });
  for (const [w, h] of [[1287, 728], [1440, 900]]) for (const [shape, name] of [['closed', 'rail'], ['open', 'panel']]) {
    await page.setViewportSize({ width: w, height: h });
    await g(([k, v]) => localStorage.setItem(k, v), [KEY, shape]);
    const want = shape === 'closed' ? { exit: [16, 20, 44], btn: [16, 72, 44, 44] } : { exit: [16, 20, 44], btn: [219, 20, 44, 44] };   // design 95, rule 8; Exit: left, top, height (its width is its words')
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      await open(n);
      const id = `rule 8, 0${n} ${w} x ${h}, ${name}`;
      const p = await pins();
      await g(() => { const s = document.querySelector('.book-nav'); s.scrollTop = s.scrollHeight; });
      const e = await pins();   // the list at its end
      const at = (q) => J([q.exit[0], q.exit[1], q.exit[3]]) === J(want.exit) && J(q.btn) === J(want.btn) && q.free;
      ok(at(p) && at(e), `${id}: Exit and the button at their place, also with the list scrolled (${J(p.exit)} ${J(p.btn)}; scrolled ${e.scrolled}: ${J(e.exit)} ${J(e.btn)})`);
      ok(p.seen, `${id}: its row is between the pinned top and the Saved line (top ${p.top}, row ${p.row}, line ${p.line})`);
      const f = await tabs(w, h, false), b = await tabs(w, h, true);
      ok(f.seen >= 11 && b.seen >= 11 && !f.bad.length && !b.bad.length, `${id}: Tab and Shift+Tab, ${f.seen} and ${b.seen} stops, none under a pinned part ${J([...f.bad, ...b.bad].slice(0, 3))}`);
    }
    // Focus on a pinned part leaves the list where it is: Exit and the button are never out of view.
    await open(9);
    const y0 = (await pins()).scrolled;
    await page.focus('.exit-link');
    const y1 = (await pins()).scrolled;
    await page.keyboard.press('Tab');
    const k = await pins();
    ok(y1 === y0 && k.scrolled === y0 && k.seen, `rule 8, 09 ${w} x ${h}, ${name}: the focus on Exit, then on the button, does not scroll the list (${y0}, ${y1}, ${k.scrolled})`);
    await page.keyboard.press('Enter');
    const v = await pins();
    ok(v.seen, `rule 8, 09 ${w} x ${h}, ${name}, Enter on the button: its row is still in view (top ${v.top}, row ${v.row}, line ${v.line})`);
    await page.keyboard.press('Enter');
    // The button changes the shape under the writer: 09's row stays in view, the button keeps the focus.
    await open(9);
    await page.click('[data-rail-toggle]');
    const o = await pins();
    ok(o.seen && await g(() => document.activeElement.matches('[data-rail-toggle]')), `rule 8, 09 ${w} x ${h}, ${name}, the button pressed: its row is still in view (top ${o.top}, row ${o.row}, line ${o.line})`);
  }
  // A click on a pinned part never opens the row that scrolls behind it.
  await page.setViewportSize({ width: 1287, height: 520 });
  for (const shape of ['closed', 'open']) {
    await g(([k, v]) => localStorage.setItem(k, v), [KEY, shape]);
    await open(6);
    const through = await g(() => {
      const nav = document.querySelector('.book-nav'), n = nav.getBoundingClientRect(), bad = [];
      const btn = document.querySelector('[data-rail-toggle]'), line = document.querySelector('[data-saved-line]');
      for (let y = 0; y <= nav.scrollHeight; y += 7) {
        nav.scrollTop = y;
        for (let py = 2; py < btn.getBoundingClientRect().bottom; py += 6) for (const px of [n.left + 20, n.left + n.width / 2, n.right - 24]) { const t = document.elementFromPoint(px, py); if (t && t.closest('a[data-step], .book-id, .step-group')) bad.push([y, Math.round(px), py]); }
        if (line.getBoundingClientRect().bottom !== innerHeight) bad.push(['line', y]);
      }
      return bad;
    });
    ok(!through.length, `rule 8, ${shape}, 1287 x 520: nothing of the list shows through the pinned top (${through.length} points ${J(through.slice(0, 3))})`);
  }
  await page.setViewportSize({ width: 1287, height: 728 });

  /* ══ Sizes: 06 and 08 one screen high, no sideways scroll on any step, both ways ══ */
  const heights = {};
  for (const [w, h] of [[1287, 728], [1440, 900]]) for (const shape of ['closed', 'open']) {
    await page.setViewportSize({ width: w, height: h });
    await g(([k, v]) => localStorage.setItem(k, v), [KEY, shape]);
    const wide = [];
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
      await open(n);
      if (n === 7) await page.waitForFunction(() => !document.querySelector('[data-qc] .skel'), null, { timeout: 5000 });
      const z = await g(() => [document.documentElement.scrollWidth, innerWidth, document.documentElement.scrollHeight, innerHeight, document.querySelector('.book-layout').classList.contains('is-rail')]);
      if (z[0] > z[1] || z[4] !== (shape === 'closed')) wide.push([n, z[0], z[4]]);
      if (n === 6 || n === 8) ok(z[2] === z[3], `0${n} ${w} x ${h}, ${shape}: one screen high (${z[2]})`);
      if (n === 7) heights[`${w} ${shape}`] = z[2];
    }
    ok(!wide.length, `${w} x ${h}, ${shape}: 01 to 08 in that shape, no sideways scroll ${J(wide)}`);
  }
  ok(heights['1287 closed'] < heights['1287 open'] && heights['1440 closed'] <= heights['1440 open'], `07 is not taller with the rail (${J(heights)})`);

  await g((k) => localStorage.removeItem(k), KEY);
  await page.unroute('**/rest/v1/rpc/cover_json', coverRoute);
  if (st.calls.some((c) => c.startsWith('ERR'))) log.push('FAIL mock error: ' + st.calls.filter((c) => c.startsWith('ERR')).join(' | '));
  return log.join('\n');
};

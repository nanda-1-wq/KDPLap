// Scrolling on the landing page: the wheel is the browser's own (owner, Dec 28), a menu link glides to its section and
// a visitor who scrolls by hand ends the glide.
// The clock of the page stands still (LP.run moves it); the browser's own scrolling needs a moment of real time.
// Run: tests/browser/run.sh landing t-scroll.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => LP.check(out, name, !!cond, got);
  const y = (o) => o.p.evaluate(() => Math.round(scrollY));
  /** Until the page stands still, for a scroll of the browser and for one of the page's own code. */
  const rest = async (o) => { let a = -1, b = await y(o), same = 0; for (let i = 0; i < 40 && same < 2; i++) { await o.run(150); await o.p.waitForTimeout(60); a = b; b = await y(o); same = a === b ? same + 1 : 0; } return b; };
  const open = async (opt) => {
    const o = await LP.open(page, opt); await o.has('C'); await o.settle();
    await o.until(() => document.fonts.status === 'loaded');
    await o.p.evaluate(() => { // added after the page's own listeners, so it sees what they did
      window.__wheel = []; addEventListener('wheel', (e) => window.__wheel.push(e.defaultPrevented), { passive: true });
      const real = window.scrollTo.bind(window); window.__put = [];
      window.scrollTo = (a) => { window.__put.push([performance.now(), a.top]); real(a); };
    });
    await o.p.mouse.move(opt && opt.w ? opt.w / 2 : 720, 450);
    return o;
  };
  const press = (o, sel) => o.p.evaluate((s) => { const a = document.querySelector(s), el = document.getElementById(a.getAttribute('href').slice(1)); window.__put = []; window.__t0 = performance.now(); window.__from = scrollY; window.__to = Math.min(document.documentElement.scrollHeight - innerHeight, el.getBoundingClientRect().top + scrollY); a.click(); }, sel);
  const at = (o, id) => o.p.evaluate((i) => ({ top: Math.round(document.getElementById(i).getBoundingClientRect().top), focus: document.activeElement.id }), id);
  let o, a, b;

  // 1. The wheel
  o = await open();
  for (let i = 0; i < 10; i++) { await o.p.mouse.wheel(0, 100); await o.run(16); }
  b = await rest(o); a = await o.p.evaluate(() => window.__wheel);
  out.push(`INFO 10 wheel events of 100 px move the page ${b} px; defaultPrevented on ${a.filter(Boolean).length} of ${a.length}`);
  ok('1440: 10 wheel events of 100 px move the page 1,000 px', Math.abs(b - 1000) <= 1, b);
  ok('1440: the wheel events are the browser\'s (not defaultPrevented)', a.length > 0 && !a.some(Boolean), a);
  await o.p.mouse.wheel(0, -400); b = await rest(o);
  ok('1440: and 400 px back up', Math.abs(b - 600) <= 1, b);
  ok('1440: the page itself moved nothing', !(await o.p.evaluate(() => window.__put.length)), await o.p.evaluate(() => window.__put.length));

  // 2. Menu links
  const ids = await o.p.evaluate(() => [...document.querySelectorAll('.nb a[href^="#"]')].map((e) => e.getAttribute('href').slice(1)).filter((i) => i && i !== 'top' && document.getElementById(i)));
  ok('1440: the header has links to sections', ids.length >= 3, ids);
  for (const id of [...new Set(ids)]) {
    await press(o, `.nb a[href="#${id}"]`); await o.run(2300); a = await at(o, id);
    ok(`1440: the link to #${id} lands on its section, the focus is there`, Math.abs(a.top) <= 2 && a.focus === id, a);
    b = await o.p.evaluate(() => { // every step of the glide against the curve and the time of the design
      const f = window.__from, d = window.__to - f, dur = Math.min(2200, 900 + Math.abs(d) * .16), s = window.__put;
      const off = Math.max(...s.map(([t, top]) => { const p = Math.min(1, (t - window.__t0) / dur), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; return Math.abs(top - (f + d * e)); }));
      return { steps: s.length, off: Math.round(off * 10) / 10, late: Math.round(s[s.length - 1][0] - window.__t0 - dur) };
    });
    ok(`1440: #${id}: the same curve and the same time as the design`, b.steps > 30 && b.off <= 2 && b.late >= 0 && b.late <= 34, b);
  }

  // 3. A hand ends the glide
  const far = ids[ids.length - 1];
  for (const how of ['wheel', 'a wheel event that moves nothing', 'touchstart']) { // the second: only the listener can end it, not the check of the place
    await o.p.evaluate(() => { document.activeElement.blur(); scrollTo({ top: 0, behavior: 'instant' }); }); await rest(o);
    await press(o, `.nb a[href="#${far}"]`); await o.run(700); const mid = await y(o);
    if (how === 'wheel') await o.p.mouse.wheel(0, 100); else await o.p.evaluate((t) => document.body.dispatchEvent(new Event(t, { bubbles: true })), how === 'touchstart' ? how : 'wheel');
    await o.p.waitForTimeout(150); b = await rest(o); a = await at(o, far); const want = mid + (how === 'wheel' ? 100 : 0);
    ok(`1440: ${how} during a glide ends it, the page does not go on to the section`, mid > 50 && Math.abs(b - want) <= 60 && a.top > 300 && a.focus !== far, { mid, b, ...a });
  }
  await press(o, `.nb a[href="#${far}"]`); await o.run(2300); a = await at(o, far);
  ok('1440: the next press of the link glides there again', Math.abs(a.top) <= 2 && a.focus === far, a);
  ok('1440: no error', !o.errs.length, o.errs);
  await o.close();

  // 4. Reduced motion
  o = await open({ reduced: true }); await press(o, `.nb a[href="#${far}"]`); a = await at(o, far);
  ok('reduced motion: the link jumps to its section, the focus is there', Math.abs(a.top) <= 2 && a.focus === far && (await o.p.evaluate(() => window.__put.length)) === 1, a);
  await o.close();

  // 5. The phone menu
  o = await open({ w: 390, h: 844 });
  await o.p.mouse.wheel(0, 300); const y0 = await rest(o);
  ok('390: the menu is closed, the wheel moves the page', Math.abs(y0 - 300) <= 1, y0);
  await o.p.evaluate(() => document.querySelector('.nb-burger').click()); await o.run(600);
  ok('390: the menu is open', await o.p.evaluate(() => document.querySelector('.nb-burger').getAttribute('aria-expanded') === 'true'));
  const seen = [];
  for (const py of [200, 820]) { await o.p.mouse.move(195, py); for (let i = 0; i < 5; i++) await o.p.mouse.wheel(0, 200); seen.push(await rest(o)); } // on the card, and under it
  ok('390: the page behind the menu does not scroll', seen.every((v) => v === y0), [y0, seen]);
  await o.p.keyboard.press('Escape'); await o.run(600); await o.p.mouse.wheel(0, 200); b = await rest(o);
  ok('390: the menu is closed again, the wheel moves the page', Math.abs(b - y0 - 200) <= 1, [y0, b]);
  ok('390: no error', !o.errs.length, o.errs);
  await o.close();
  return out.join('\n');
};

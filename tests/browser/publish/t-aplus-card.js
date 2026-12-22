// v3 stage 3 Part 10: 11's A+ Content card (99d card 19): no page yet, pictures left to make, rules to fix, ready to
// download; its button opens the A+ page (&step=11&view=aplus) in every state. Its read is its own: 11 does not wait for
// it, and when it fails only the card says so. It writes nothing.
const test = async page => {
  const { log, ok } = PU.log(), st = globalThis.__store, d = st.d;
  await page.setViewportSize({ width: 1440, height: 900 });
  const card = async (s) => {
    await page.waitForSelector(`[data-aplus-state="${s}"]`, { timeout: 8000 });
    return page.$eval('.pub-card:has(#pub-h-aplus)', (e) => {
      const c = e.querySelector('.pub-chip'), a = e.querySelector('[data-aplus]'), by = a.getAttribute('aria-describedby'), r = a.getBoundingClientRect(), l = e.querySelector('[data-aplus-line]');
      return { chip: c.textContent.trim(), level: c.dataset.level || '', icon: !!c.querySelector('svg'), button: a.textContent.trim(), href: a.getAttribute('href'), by: by ? document.getElementById(by).textContent.trim() : '', h: Math.round(r.height), line: l ? l.textContent : '', fits: c.getBoundingClientRect().right <= e.getBoundingClientRect().right && e.scrollWidth <= e.clientWidth };
    });
  };
  const HREF = `?id=${PBK}&step=11&view=aplus`;
  const pic = (id, more) => ({ id, bg: '#FFFFFF', layers: [{ id: 1, type: 'shape', kind: 'rect', x: 0, y: 0, w: 600, h: 600, fill: '#335577', rot: 0, op: 100 }], made: null, own: null, alt: 'A plain blue square', prompt: '', ...more });
  const mod = (n, heading, more) => ({ id: `mod-${n}`, type: 'single_left', role: null, text: { heading, body: 'One small block.' }, pics: [pic(`pic-${n}`, more)] });
  const open = async (modules, marks = []) => { d.aplus = modules && { modules, marks, rev: 3 }; await PU.open(page); await PU.state(page); };

  await open(null);
  let c = await card('none');
  ok(c.chip === 'Optional' && c.button === 'Make A+ Content' && c.href === HREF && c.h === 44 && !c.line, `no page yet: Optional, Make A+ Content (${JSON.stringify(c)})`);
  await open([]);
  c = await card('none');
  ok(c.button === 'Make A+ Content', 'a page without modules is the same');

  await open([mod(1, 'Start Tonight'), mod(2, 'Keep Going', { layers: [] }), mod(3, 'Last', { layers: [] })]);
  c = await card('started');
  ok(c.chip === '1 of 3 pictures' && c.level === 'none' && c.button === 'Open A+ Content' && c.by === '1 of 3 pictures', `started: gray, "1 of 3 pictures" (${JSON.stringify(c)})`);

  await open([mod(1, 'Get Your Copy'), mod(2, 'Keep Going', { alt: '' })]);
  c = await card('fix');
  ok(c.chip === '2 rules to fix' && c.level === 'error' && c.icon && c.button === 'Open A+ Content' && c.fits, `rules to fix: red with an icon (${JSON.stringify(c)})`);

  await open([mod(1, 'Start Tonight'), mod(2, 'Keep Going')]);
  c = await card('ready');
  ok(c.chip === 'Ready to download' && c.level === 'ok' && c.icon && c.fits && c.href === HREF, `ready: green with a check (${JSON.stringify(c)})`);

  /* ── One read, no write; it does not stop 11 ── */
  st.calls.length = 0;
  globalThis.__modes.aplusSlow = 1500;
  await PU.open(page); await PU.state(page);
  c = await card('reading');
  ok(c.line === 'Reading its state…' && c.href === HREF && (await page.$$('.pub-row')).length > 10 && (await PU.button(page)), '11 is ready while the card still reads');
  await page.focus('[data-aplus]');
  await page.evaluate(() => { document.querySelector('.pub-main').dataset.same = '1'; });
  await card('ready');
  ok(await page.evaluate(() => document.activeElement.matches('[data-aplus]') && document.querySelector('.pub-main').dataset.same === '1'), 'then only the card is drawn again, and the focus stays on its button');
  ok(st.calls.filter((x) => x === 'POST aplus_json').length === 1 && st.writes.length === 0, 'one read, no write');
  globalThis.__modes = { fail: 'aplus_json' };
  await PU.open(page); await PU.state(page);
  c = await card('failed');
  ok(c.line === 'We couldn’t read its state. Open it to see your page.' && c.button === 'Open A+ Content' && !(await page.$('[role="alert"]')) && (await page.$('[data-pub-banner]')), `a read that failed: only the card says it (${c.line})`);
  globalThis.__modes = {};

  /* ── The button opens the page, by keyboard too; Back comes back ── */
  await PU.open(page); await PU.state(page);
  await card('ready');
  await page.focus('[data-aplus]');
  await page.keyboard.press('Enter');
  await PU.title(page, 'A+ Content');
  await page.waitForSelector('[data-ap-state="ready"]', { timeout: 8000 });
  const at = await page.evaluate(() => location.search);
  ok(at === HREF && (await page.$$('[data-ap-module]')).length === 2 && await page.$('[data-ap-rules]'), `it opens the A+ page at ${at}`);
  await page.click('[data-back]');
  await PU.title(page, 'Publish');
  await card('ready');
  ok(st.writes.filter((w) => w.name !== 'book_aplus').length === 0, `nothing else is written (${st.writes.map((w) => w.name)})`);
  await page.setViewportSize({ width: 900, height: 900 });
  await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '900: no sideways scroll');
  ok(PU.mockErrors().length === 0, `no request the mock does not know (${PU.mockErrors()})`);
  return log.join('\n');
};

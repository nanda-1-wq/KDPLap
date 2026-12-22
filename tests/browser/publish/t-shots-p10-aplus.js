// STOP 10 pictures of 11's A+ Content card (v3 stage 3 Part 10; design 99d card 19). Not checks; never in a sweep.
// tests/browser/shots/publish/p10-aplus-<state>-1440.png and -900.png: none, started, fix, ready, failed; p10-11-<w>.png is 11 with it.
const test = async page => {
  const out = [], st = globalThis.__store;
  globalThis.__withFonts = true;
  await page.context().unroute('**/fonts.googleapis.com/**');
  const pic = (id, more) => ({ id, bg: '#FFFFFF', layers: [{ id: 1, type: 'shape', kind: 'rect', x: 0, y: 0, w: 600, h: 600, fill: '#335577', rot: 0, op: 100 }], made: null, own: null, alt: 'A plain blue square', prompt: '', ...more });
  const mod = (n, heading, more) => ({ id: `mod-${n}`, type: 'single_left', role: null, text: { heading, body: '' }, pics: [pic(`pic-${n}`, more)] });
  const five = (h, blank = 0, more) => [1, 2, 3, 4, 5].map((n) => mod(n, n === 1 ? h : 'Keep Going', n > 5 - blank ? { layers: [] } : n === 2 ? more : {}));
  const STATES = { none: null, started: five('Start Tonight', 2), fix: five('Get Your Copy', 0, { alt: '' }), ready: five('Start Tonight') };
  for (const W of [1440, 900]) {
    await page.setViewportSize({ width: W, height: 900 });
    for (const s of ['none', 'started', 'fix', 'ready', 'failed']) {
      globalThis.__modes = s === 'failed' ? { fail: 'aplus_json' } : {};
      st.d.aplus = STATES[s] ? { modules: STATES[s], marks: [], rev: 2 } : null;
      await PU.open(page); await PU.state(page);
      await page.waitForSelector(`[data-aplus-state="${s}"]`, { timeout: 8000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(120);
      await (await page.$('.pub-card:has(#pub-h-aplus)')).screenshot({ path: `${SHOTS}/p10-aplus-${s}-${W}.png`, animations: 'disabled' });
      out.push(`p10-aplus-${s}-${W}.png`);
      if (s === 'ready') { await page.screenshot({ path: `${SHOTS}/p10-11-${W}.png`, animations: 'disabled', fullPage: true }); out.push(`p10-11-${W}.png`); }
    }
  }
  return out.join('\n');
};

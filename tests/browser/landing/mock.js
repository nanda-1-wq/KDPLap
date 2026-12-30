// The landing page (design 104): when its pictures load, and what the book does while they are on their way.
// Every scene opens in a browser context of its own, with a stopped clock (LP.run moves it) and with every picture
// going through a route, so a test holds a picture back or lets it fail. Nothing waits for real time to pass.
const LP = {
  base: 'http://127.0.0.1:5500',
  cfg: null, // the book's own list: end (5 stills) and seq (O, F0, F1, F2, C)
  file: (src) => src.split('/').pop(),
  fonts: Array.from({ length: 10 }, (_, i) => `${i + 1}.woff2`), // every font file of the page, for hold
  group: (n) => (n === 'end' ? LP.cfg.end : LP.cfg.seq[n].sheets).map(LP.file),
  check(out, name, ok, got) { out.push(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `  got: ${JSON.stringify(got)}`}`); return ok; },

  /** opt: w, h, hold (pictures or font files that wait for release), fail { file: how many times }, reduced, hash, y (where the page starts) */
  async open(page, opt = {}) {
    const w = opt.w || 1440, h = opt.h || 900;
    const ctx = await page.context().browser().newContext({ viewport: { width: w, height: h }, reducedMotion: opt.reduced ? 'reduce' : 'no-preference', hasTouch: w <= 900, isMobile: w <= 900 });
    const p = await ctx.newPage();
    const o = { p, ctx, asked: [], errs: [], held: new Map(), fail: { ...(opt.fail || {}) } };
    const wait = (f) => { let go; const gate = new Promise((r) => { go = r; }); o.held.set(f, { gate, go }); };
    (opt.hold || []).forEach(wait);
    o.hold = (list) => list.forEach(wait);
    o.release = (list) => (list || [...o.held.keys()]).forEach((f) => { const x = o.held.get(f); if (x) { o.held.delete(f); x.go(); } });
    p.on('pageerror', (e) => o.errs.push(e.message));
    await ctx.route((u) => u.hostname !== '127.0.0.1', (r) => r.abort());
    await ctx.route('**/landing/**', async (r) => {
      const f = decodeURIComponent(LP.file(r.request().url().split('?')[0]));
      if (/\.woff2$/.test(f) && o.held.has(f)) { await o.held.get(f).gate; return r.continue().catch(() => {}); }
      if (!/\.webp$|\{\{/.test(f)) return r.continue();
      o.asked.push(f);
      if (o.held.has(f)) await o.held.get(f).gate;
      if (o.fail[f] > 0) { o.fail[f]--; return r.abort('failed').catch(() => {}); }
      return r.continue().catch(() => {}); // the scene may be closed by now
    });
    // The page's own component, found from the canvas React drew
    await ctx.addInitScript(() => {
      window.__book = () => { const cv = document.querySelector('.bk-btn canvas'); if (!cv) return null; let f = cv[Object.keys(cv).find((k) => k.startsWith('__reactFiber'))]; while (f && !(f.stateNode && f.stateNode.logic)) f = f.return; return f && f.stateNode.logic; };
    });
    await p.clock.install({ time: new Date('2026-12-27T10:00:00Z') });
    await p.clock.pauseAt(new Date('2026-12-27T10:00:01Z'));
    await p.goto(`${LP.base}/landing/index.html${opt.hash || ''}`, { waitUntil: 'domcontentloaded' });
    o.run = (ms) => p.clock.runFor(ms);
    /** Real loading: wait until fn is true in the page (its clock does not move). */
    o.until = async (fn, arg) => { for (let i = 0; i < 160; i++) { if (await p.evaluate(fn, arg)) return true; await p.waitForTimeout(25); } return false; };
    o.has = (n) => o.until((k) => { const c = window.__book(); return !!(c && c.sheets[k]); }, n);
    o.got = (f) => o.until((k) => { const c = window.__book(); return !!(c && c.got['./assets/' + k]); }, f);
    o.count = (f) => o.asked.filter((x) => x === f).length;
    o.settle = async () => { let n = -1; for (let i = 0; i < 40 && n !== o.asked.length; i++) { n = o.asked.length; await p.waitForTimeout(120); } return n; }; // no new request for a moment
    /** What the visitor sees of the book, and the phase it is in. */
    o.book = () => p.evaluate(async () => {
      const c = window.__book(), cv = c.cv, d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      const poster = document.querySelector('.bk-btn img'), sum = await crypto.subtle.digest('SHA-1', d); let ink = 0;
      for (let i = 3; i < d.length; i += 4000) if (d[i] > 8) ink++;
      return { phase: c.phase, pages: c.pages, dir: c.dir, label: document.querySelector('.bk-btn').getAttribute('aria-label'), light: +getComputedStyle(document.querySelector('.hp')).getPropertyValue('--open'),
        whole: ink > 100 || (poster.style.opacity === '1' && poster.naturalWidth > 0), px: [...new Uint8Array(sum)].join('.') };
    });
    o.phase = () => p.evaluate(() => { const c = window.__book(); return c.phase === 'F' || c.phase === 'spread' ? c.phase + c.pages : c.phase; });
    o.skip = (ms) => p.clock.fastForward(ms); // timers only, no frames: for a book that stands still
    o.click = () => p.evaluate(() => document.querySelector('.bk-btn').click());
    o.pause = () => p.evaluate(() => document.querySelector('.hp-play .pp').click());
    /** Move the clock in frames until the book is in this phase; says how long it took, in ms, or -1. */
    o.reach = async (name, max = 9000) => { for (let t = 0; t <= max; t += 48) { if ((await o.phase()) === name) return t; await o.run(48); } return -1; };
    o.scroll = async (sel, dy = 0) => { await p.evaluate(([s, d]) => scrollTo({ top: s ? document.querySelector(s).getBoundingClientRect().top + scrollY + d : d, behavior: 'instant' }), [sel, dy]); await p.waitForTimeout(80); };
    /** A menu link and its glide: press it, move the clock in steps with a moment of real time (the browser draws, and may move the scroll place itself), and see where it landed. */
    o.press = (sel) => p.evaluate((s) => { document.activeElement.blur(); document.querySelector(s).click(); }, sel);
    o.glide = async (ms) => { for (let t = 0; t < ms; t += 50) { await o.run(50); await p.waitForTimeout(12); } };
    o.at = (sel) => p.evaluate((s) => { const e = document.querySelector(s); return { top: Math.round(e.getBoundingClientRect().top * 10) / 10, focus: document.activeElement === e }; }, sel);
    o.tall = () => p.evaluate(() => document.documentElement.scrollHeight);
    o.close = async () => { o.release(); await ctx.close(); };
    return o;
  }
};

const setup = async (page) => {
  const s = await (await page.request.get(`${LP.base}/landing/index.html`)).text();
  LP.cfg = JSON.parse(s.match(/this\.cfg = (\{.*?\});\n/s)[1]);
};

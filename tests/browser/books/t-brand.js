// Rename to NicheInk (design 40): the sidebar wordmark, its label, colors and
// focus ring, "PUZZLE TOOLS", the page title, the wordmark on one line at 200%
// text; the name on Log in (signed out, design 105) and on the landing page (design 104), at 1440
// and 390; the root page still sends you to the landing page.
// 40c: the sidebar wordmark is 22 px. The mark
// never shrinks; at 200% text the sidebar logo wraps, the wordmark under the mark.
// Real fonts for this test only (the route is removed at the end).
// Run: tests/browser/run.sh books t-brand.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => E11.check(out, name, !!cond, got);
  const T = async (loc) => (await loc.innerText()).replace(/\s+/g, ' ').trim();
  const ctx = page.context();
  // Google Fonts can be slow from the test browser: wait 8 s at most, then use the fallback font.
  const fonts = async (r) => { try { await r.fulfill({ response: await r.fetch({ timeout: 8000 }) }); } catch (e) { await r.abort().catch(() => {}); } };
  await ctx.route('**/fonts.googleapis.com/**', fonts);
  await ctx.route('**/fonts.gstatic.com/**', fonts);
  // Pages opened with ?brand=signedout see no session (the mock sets one on every page).
  await ctx.addInitScript(() => {
    if (/[?&]brand=signedout\b/.test(location.search)) { try { localStorage.removeItem('sb-hmtxnbgfzwqawfulwwrg-auth-token'); } catch (e) {} }
  });
  const ready = () => page.evaluate(() => Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 5000))])).catch(() => {});
  const shot = async (name, loc) => {
    await page.waitForTimeout(150);
    await (loc || page).screenshot({ path: `${SHOTS}/${name}.png`, fullPage: !loc, timeout: 15000 }).catch(() => out.push('shot timeout ' + name));
  };
  /** The element's width if it sits on one line, else false. */
  const oneLine = (sel) => page.evaluate((s) => {
    const e = document.querySelector(s); const r = e.getBoundingClientRect();
    return e.getClientRects().length === 1 && r.height < parseFloat(getComputedStyle(e).fontSize) * 1.6 ? Math.round(r.width) : false;
  }, sel);
  const color = (sel) => page.evaluate((s) => getComputedStyle(document.querySelector(s)).color, sel);
  /** 40b: a 2 px margin before "Ink", no space character, so the text (and the accessible name) stays "NicheInk". */
  const gap = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return getComputedStyle(e).marginLeft === '2px' && !/\s/.test(e.parentElement.textContent); }, sel);
  const markW = (sel) => page.evaluate((s) => Math.round(document.querySelector(s).getBoundingClientRect().width), sel);
  /** 40c: the row may wrap and the mark never shrinks. */
  const wrapRule = (row, mark) => page.evaluate(([r, m]) => getComputedStyle(document.querySelector(r)).flexWrap === 'wrap' && getComputedStyle(document.querySelector(m)).flexShrink === '0', [row, mark]);
  /** True if the wordmark sits under the mark (the row wrapped). */
  const under = (mark, wm) => page.evaluate(([m, w]) => document.querySelector(w).getBoundingClientRect().top >= document.querySelector(m).getBoundingClientRect().bottom - 1, [mark, wm]);
  const NAVY = 'rgb(20, 33, 61)', BLUE = 'rgb(46, 106, 230)', LIGHT_BLUE = 'rgb(127, 166, 242)';

  try {
    // 1. Books: the sidebar.
    await page.emulateMedia({ colorScheme: 'light' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${E11.base}/app/dashboard.html`, { waitUntil: 'domcontentloaded' });
    await page.locator('.stat .bar').waitFor({ timeout: 10000 });
    await ready();
    const logo = page.locator('.sidebar-logo');
    ok('sidebar: the wordmark reads "NicheInk"', (await T(page.locator('.sidebar-logo-text'))) === 'NicheInk', await T(page.locator('.sidebar-logo-text')));
    ok('sidebar: the link reads "NicheInk, go to Books"', (await logo.getAttribute('aria-label')) === 'NicheInk, go to Books', await logo.getAttribute('aria-label'));
    ok('sidebar: "Niche" brand navy, "Ink" brand blue', (await color('.sidebar-logo-text .niche')) === NAVY && (await color('.sidebar-logo-text .ink')) === BLUE,
      [await color('.sidebar-logo-text .niche'), await color('.sidebar-logo-text .ink')]);
    ok('sidebar: "PUZZLE TOOLS" labels Word Search and Sudoku', (await T(page.locator('#navToolsLabel'))) === 'PUZZLE TOOLS'
      && (await T(page.locator('[aria-labelledby="navToolsLabel"]'))) === 'PUZZLE TOOLS Word Search Sudoku', await T(page.locator('[aria-labelledby="navToolsLabel"]')));
    ok('title: "Books · NicheInk"', (await page.title()) === 'Books · NicheInk', await page.title());
    const w = await oneLine('.sidebar-logo-text');
    ok('sidebar: the wordmark is one line, 22 px, nowrap, beside the mark (40c)', w && !(await under('.sidebar-logo svg', '.sidebar-logo-text'))
      && (await page.evaluate(() => { const s = getComputedStyle(document.querySelector('.sidebar-logo-text')); return s.fontSize === '22px' && s.whiteSpace === 'nowrap'; })), w);
    ok('sidebar: the logo row may wrap; the mark never shrinks (40c)', await wrapRule('.sidebar-logo', '.sidebar-logo svg'));
    ok('sidebar: 2 px gap before "Ink", no space character (40b)', await gap('.sidebar-logo-text .ink'));
    await shot('brand-sidebar-1440', page.locator('aside.sidebar'));
    await shot('brand-logo-sidebar', logo);
    await shot('brand-books-1440');
    await logo.focus();
    const ring = await logo.evaluate((e) => { const s = getComputedStyle(e); return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineOffset}`; });
    ok('sidebar: the logo link shows the 2 px ink ring, 2 px offset', ring === 'solid 2px 2px', ring);
    await shot('brand-sidebar-focus', logo);
    // 200% text: the wordmark at 44 px in the real 260 px sidebar. The row has no room, so it wraps (40c).
    await page.addStyleTag({ content: '.sidebar-logo-text { font-size: 44px; }' });
    const w2 = await oneLine('.sidebar-logo-text');
    const fits = await logo.evaluate((e) => e.scrollWidth <= e.clientWidth && e.closest('aside').scrollWidth <= e.closest('aside').clientWidth);
    const mk2 = await markW('.sidebar-logo svg');
    const wr2 = await under('.sidebar-logo svg', '.sidebar-logo-text');
    ok('200% text: the sidebar logo wraps, the wordmark on one line under the mark; the mark keeps 30 px; no sideways scroll (40c)', w2 && fits && mk2 === 30 && wr2, { w2, fits, mk2, wr2 });
    await shot('brand-sidebar-200', page.locator('aside.sidebar'));

    // 2. Log in, signed out (design 105: one look, no dark mode).
    await page.goto(`${E11.base}/login.html?brand=signedout`, { waitUntil: 'domcontentloaded' });
    await page.locator('.au-form').waitFor({ state: 'visible', timeout: 10000 });
    await page.waitForFunction(() => !document.documentElement.classList.contains('auth-checking'), null, { timeout: 5000 });
    await ready();
    ok('sign in: title "Sign in · NicheInk"', (await page.title()) === 'Sign in · NicheInk', await page.title());
    ok('sign in: wordmark "NicheInk", link "NicheInk home"', (await T(page.locator('.au-brand > span').last())) === 'NicheInk' && (await page.locator('.au-brand').getAttribute('aria-label')) === 'NicheInk home', await T(page.locator('.au-brand')));
    ok('sign in: "New to NicheInk? Create an account"', (await T(page.locator('.au-foot'))) === 'New to NicheInk? Create an account', await T(page.locator('.au-foot')));
    ok('sign in: 2 px gap before "Ink", no space character (40b)', await gap('.au-brand > span:last-child > span'));
    await shot('brand-signin-1440');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    ok('sign in 390: the wordmark on one line, no sideways scroll', (await oneLine('.au-brand > span:last-child')) && (await page.evaluate(() => document.documentElement.scrollWidth)) <= 390);
    await shot('brand-signin-390');
    await page.setViewportSize({ width: 1440, height: 900 });

    // 3. Landing (design 104: one look, no dark mode): 1440, then 390.
    await page.goto(`${E11.base}/landing/index.html`, { waitUntil: 'domcontentloaded' });
    await page.locator('.nb').waitFor({ state: 'visible', timeout: 10000 });
    await ready();
    ok('landing: title and description', (await page.title()) === 'NicheInk · An AI studio for nonfiction books'
      && (await page.locator('meta[name="description"]').getAttribute('content')) === 'NicheInk is an AI studio that helps you validate a topic, plan the book, and write nonfiction chapter by chapter, in your own voice.');
    const lw = '.nb a[aria-label="NicheInk home"] > span';
    ok('landing: wordmark, logo label', (await T(page.locator(lw))) === 'NicheInk', await T(page.locator(lw)));
    ok('landing: the footer and its disclaimer', (await T(page.locator('footer'))).includes('© 2026 NicheInk. All rights reserved. NicheInk is not affiliated with Amazon. Amazon KDP is a trademark of its owner.'), await T(page.locator('footer')));
    ok('landing: "Ink" light blue, one line', (await color(lw + ' > span')) === LIGHT_BLUE && (await oneLine(lw)));
    await shot('brand-landing-1440');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    ok('landing 390: the wordmark on one line, no sideways scroll', (await page.evaluate(() => document.documentElement.scrollWidth)) <= 390 && (await oneLine(lw)));
    await shot('brand-landing-390');

    // 4. The root page still sends you to the landing page (relative refresh).
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${E11.base}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/landing\/index\.html$/, { timeout: 5000 }).catch(() => {});
    ok('root: index.html redirects to landing/index.html', /\/landing\/index\.html$/.test(page.url()), page.url());
  } finally {
    // Back to Playwright's default (light). null would drop the override and follow the OS.
    await page.emulateMedia({ colorScheme: 'light' }).catch(() => {});
    await page.setViewportSize({ width: 1440, height: 900 }).catch(() => {});
    await ctx.unroute('**/fonts.googleapis.com/**', fonts).catch(() => {});
    await ctx.unroute('**/fonts.gstatic.com/**', fonts).catch(() => {});
  }
  return out.join('\n');
};

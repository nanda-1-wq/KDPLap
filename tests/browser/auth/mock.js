// The log in pages (design 105): login.html, signup.html, forgot-password.html, reset-password.html.
// Every Supabase call is answered here. The dashboard and Google are one-line pages. Nobody is signed in,
// except when a test puts AU.session() in the storage.
//   AU.modes: password, signup, recover, verify, update, user, resend, refresh, authorize
//     each is null (the call works) or { status, body } or 'down' (no network) or { slow: ms, ... }
const AU = {
  base: 'http://127.0.0.1:5500',
  KEY: 'sb-hmtxnbgfzwqawfulwwrg-auth-token',
  JWT: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEiLCJyb2xlIjoiYXV0aGVudGljYXRlZCIsImV4cCI6NDEwMjQ0NDgwMH0.bW9jaw',
  EMAIL: 'reader@example.com',
  PASS: 'green-Balcony-77',
  calls: [], says: [], modes: {},
  user: () => ({ id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: AU.EMAIL, user_metadata: {}, app_metadata: { provider: 'email' }, created_at: '2026-01-01T00:00:00Z' }),
  session: () => ({ access_token: AU.JWT, refresh_token: 'refresh-mock', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user: AU.user() }),
  hits: (name) => AU.calls.filter((c) => c.name === name),
  /** Open a page fresh, as an email link does, and wait until it shows. (Only a new # would not load it again.) */
  async open(page, file) {
    await page.goto(`${AU.base}/robots.txt`);
    await page.goto(`${AU.base}/${file}`, { waitUntil: 'domcontentloaded' });
    await AU.shown(page);
  },
  async shown(page) {
    await page.waitForFunction(() => document.querySelector('.au-title') && !document.documentElement.classList.contains('auth-checking'), null, { timeout: 8000 });
  },
  title: (page) => page.locator('.au-title').innerText(),
  errs: (page) => page.locator('.au-err').allInnerTexts(),
  btn: (page, name) => page.getByRole('button', { name, exact: true }),
  file: (page) => page.url().replace(AU.base + '/', ''),
  /** Wait for an error line with these words. */
  err: (page, words) => page.locator('.au-err', { hasText: words }).waitFor({ timeout: 5000 }).then(() => true, () => false),
  /** All storage of this page, as text. */
  stored: (page) => page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage), document.cookie])),
  async clean(page) {
    if (!page.url().startsWith(AU.base)) await page.goto(`${AU.base}/robots.txt`);
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    AU.calls.length = 0; AU.says.length = 0; AU.modes = {};
  },
  check(out, name, ok, got) { out.push(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `  got: ${JSON.stringify(got)}`}`); return ok; }
};

const setup = async (page) => {
  const ctx = page.context();
  await ctx.unrouteAll();
  page.removeAllListeners('console');
  page.on('console', (m) => AU.says.push(`${m.type()} ${m.text()}`));
  const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const json = (r, status, body) => r.fulfill({ status, headers: H, contentType: 'application/json', body: JSON.stringify(body) });
  await ctx.route((u) => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), (r) => r.abort());
  await ctx.route('**/supabase-js@2.49.4/dist/umd/supabase.js', (r) => r.fulfill({ path: `${CACHE}/supabase-2.49.4.js`, contentType: 'application/javascript', headers: H }));
  await ctx.route('**/app/dashboard.html*', (r) => (AU.modes.realDashboard ? r.continue() : r.fulfill({ contentType: 'text/html', body: '<title>Books</title><h1>Books</h1>' })));
  await ctx.route('https://hmtxnbgfzwqawfulwwrg.supabase.co/**', async (r) => {
    const q = r.request(), url = q.url(), path = url.split('/auth/v1/')[1] || '';
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: H });
    const name = path.startsWith('token?grant_type=password') ? 'password' : path.startsWith('token?grant_type=refresh') ? 'refresh'
      : path.startsWith('user') && q.method() === 'PUT' ? 'update' : path.split(/[?/]/)[0];
    let body = null; try { body = JSON.parse(q.postData() || 'null'); } catch (e) {}
    AU.calls.push({ name, body, url });
    let m = AU.modes[name];
    if (m && m.slow) { await page.waitForTimeout(m.slow); m = m.status ? m : null; }
    if (m === 'down') return r.abort('internetdisconnected');
    if (m) return json(r, m.status, m.body);
    if (name === 'authorize') return r.fulfill({ contentType: 'text/html', body: '<title>Google</title>' });
    if (name === 'password' || name === 'verify' || name === 'refresh') return json(r, 200, AU.session());
    if (name === 'user' || name === 'update') return json(r, 200, AU.user());
    if (name === 'signup') return json(r, 200, { ...AU.user(), identities: [], confirmation_sent_at: '2026-01-01T00:00:00Z' });
    return json(r, 200, {});
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await AU.clean(page);
};

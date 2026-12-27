// Log in (design 105): the words for each answer, one call for a double click, the dashboard, Google,
// Facebook, Keep me logged in, and the keyboard.
// Run: tests/browser/run.sh auth t-login.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => AU.check(out, name, !!cond, got);
  const email = page.locator('#au-email'), pw = page.locator('#au-password');
  const login = AU.btn(page, 'Log in');
  const bad = (loc) => loc.getAttribute('aria-invalid');
  const answer = (status, code, msg) => ({ status, body: { code: status, error_code: code, msg: msg || code } });

  await AU.open(page, 'login.html');
  ok('opens on "Log in"', (await AU.title(page)) === 'Log in' && (await page.title()) === 'Sign in · NicheInk', await page.title());
  ok('no preview bar, no error line', !(await page.locator('.au-preview').count()) && !(await page.locator('.au-err').count()));

  await login.click();
  ok('empty: the design\'s own two lines, no call', JSON.stringify(await AU.errs(page)) === JSON.stringify(['Enter a valid email address.', 'Enter your password.']) && !AU.calls.length, await AU.errs(page));

  await email.fill(AU.EMAIL); await pw.fill('wrong-pass-1');
  AU.modes.password = answer(400, 'invalid_credentials', 'Invalid login credentials');
  await login.click();
  ok('wrong password: today\'s words on the password line', await AU.err(page, "That email and password don't match. Try again or reset your password."), await AU.errs(page));
  ok('wrong password: the field is marked, the other is not', (await bad(pw)) === 'true' && (await bad(email)) !== 'true', [await bad(pw), await bad(email)]);
  ok('wrong password: sent once, as typed', AU.hits('password').length === 1 && AU.hits('password')[0].body.email === AU.EMAIL && AU.hits('password')[0].body.password === 'wrong-pass-1', AU.calls);
  await pw.fill('x');
  ok('typing takes the line away', !(await page.locator('.au-err').count()));

  for (const [name, mode, words] of [
    ['no network', 'down', "We couldn't reach the server. Check your connection and try again."],
    ['too many tries', answer(429, 'over_request_rate_limit'), 'Too many tries. Wait a minute, then try again.'],
    ['email not confirmed', answer(400, 'email_not_confirmed', 'Email not confirmed'), `Confirm your email first. Open the link we sent to ${AU.EMAIL}.`]
  ]) {
    AU.modes.password = mode;
    await login.click();
    ok(`${name}: the words, and the field is not marked`, (await AU.err(page, words)) && (await bad(pw)) !== 'true', await AU.errs(page));
  }

  const keep = page.locator('.au-check3 input');
  await keep.click();
  ok('Keep me logged in stays ticked', await keep.isChecked());

  let n = AU.calls.length;
  await AU.btn(page, 'Log in with Facebook').click();
  ok('Facebook: a small line, not an error, no request', (await page.locator('.au-social + .au-hint').innerText()) === 'Facebook login is coming later.' && AU.calls.length === n && !(await page.locator('.au-err').count()));

  // Double click with a slow answer: one call, then the dashboard.
  AU.modes.password = { slow: 400 }; n = AU.hits('password').length;
  await pw.fill(AU.PASS);
  await login.dblclick();
  await page.waitForURL('**/app/dashboard.html', { timeout: 5000 });
  ok('right password: the dashboard; a double click sends one call', AU.hits('password').length === n + 1, AU.hits('password').length - n);
  const s = await AU.stored(page);
  ok('the password is not in the storage; only Supabase\'s session is', !s.includes(AU.PASS) && (await page.evaluate(() => Object.keys(localStorage).join())) === AU.KEY, await page.evaluate(() => Object.keys(localStorage)));
  ok('no password in the console', !AU.says.some((l) => l.includes(AU.PASS) || l.includes('wrong-pass-1') || l.includes(AU.JWT)), AU.says);

  await page.goto(`${AU.base}/login.html`, { waitUntil: 'domcontentloaded' });
  ok('already signed in: the dashboard', await page.waitForURL('**/app/dashboard.html', { timeout: 5000 }).then(() => true, () => false), page.url());

  // Keyboard only.
  await AU.clean(page);
  await AU.open(page, 'login.html');
  await email.focus();
  await page.keyboard.type(AU.EMAIL); await page.keyboard.press('Tab'); await page.keyboard.type(AU.PASS);
  await page.keyboard.press('Tab');
  ok('keyboard: after the password comes "Show password"', (await page.evaluate(() => document.activeElement.getAttribute('aria-label'))) === 'Show password');
  await page.keyboard.press('Space');
  ok('keyboard: Space shows the password', (await pw.getAttribute('type')) === 'text');
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Enter');
  ok('keyboard: Enter logs in', await page.waitForURL('**/app/dashboard.html', { timeout: 5000 }).then(() => true, () => false), page.url());
  return out.join('\n');
};

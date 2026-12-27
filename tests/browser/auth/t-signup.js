// Sign up and Google (design 105): sign-ups closed, open, the confirmation screen, Google there and back.
// Run: tests/browser/run.sh auth t-signup.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => AU.check(out, name, !!cond, got);
  const answer = (status, code, msg) => ({ status, body: { code: status, error_code: code, msg: msg || code } });
  const create = AU.btn(page, 'Create account');
  const terms = page.locator('.au-check3 input').nth(1);
  const fill = async () => {
    await page.locator('#au-first').fill('Mara'); await page.locator('#au-last').fill('Lind');
    await page.locator('#au-email').fill(AU.EMAIL); await page.locator('#au-password').fill(AU.PASS);
    if (!(await terms.isChecked())) await terms.click();
  };

  await AU.open(page, 'signup.html');
  ok('opens on "Create an account"', (await AU.title(page)) === 'Create an account' && (await page.title()) === 'Create account · NicheInk', await page.title());
  await create.click();
  ok('empty: the design\'s five lines, no call', (await page.locator('.au-err').count()) === 5 && !AU.calls.length, await AU.errs(page));

  await fill();
  AU.modes.signup = answer(422, 'signup_disabled', 'Signups not allowed for this instance');
  await create.dblclick();
  ok('sign-ups closed: "Sign-ups are not open yet.", one call', (await AU.err(page, 'Sign-ups are not open yet.')) && AU.hits('signup').length === 1, [await AU.errs(page), AU.hits('signup').length]);
  ok('sign-ups closed: the screen and the fields stay', (await AU.title(page)) === 'Create an account' && (await page.locator('#au-first').inputValue()) === 'Mara');
  ok('sign-ups closed: the tick is not marked as wrong', (await terms.getAttribute('aria-invalid')) !== 'true' && (await terms.isChecked()));
  ok('the call: the name, the email', AU.hits('signup')[0].body.data.full_name === 'Mara Lind' && AU.hits('signup')[0].body.email === AU.EMAIL, AU.hits('signup')[0].body);

  AU.modes.signup = answer(422, 'weak_password');
  await create.click();
  ok('weak password: the password line', (await AU.err(page, 'This password is too easy to guess. Try a longer phrase.')) && (await page.locator('#au-password').getAttribute('aria-invalid')) === 'true');
  AU.modes.signup = 'down';
  await create.click();
  ok('no network: today\'s words', await AU.err(page, "We couldn't reach the server."), await AU.errs(page));
  AU.modes.signup = answer(422, 'user_already_exists');
  await create.click();
  ok('any other error does not say that the email exists', await AU.err(page, "We couldn't create the account. If you already have one, sign in or reset your password."), await AU.errs(page));

  // The day sign-ups are on: the confirmation screen.
  AU.modes.signup = null;
  await create.click();
  await page.locator('.au-title', { hasText: 'Check your email' }).waitFor({ timeout: 5000 });
  ok('open: "Check your email" with the address, still signup.html', (await page.locator('.au-sub b').innerText()) === AU.EMAIL && AU.file(page) === 'signup.html', page.url());
  await AU.btn(page, 'Resend email').click();
  ok('Resend email: one call, "Sent again"', (await AU.btn(page, 'Sent again').waitFor({ timeout: 4000 }).then(() => true, () => false)) && AU.hits('resend').length === 1, AU.calls.map((c) => c.name));
  AU.modes.resend = answer(429, 'over_email_send_rate_limit');
  await AU.btn(page, 'Sent again').click();
  await page.waitForTimeout(400);
  ok('Resend email: the mail limit does not tell that the account exists', (await AU.btn(page, 'Sent again').count()) === 1);
  AU.modes.resend = 'down';
  await AU.btn(page, 'Sent again').click();
  ok('Resend email, no network: "Not sent. Try again"', await AU.btn(page, 'Not sent. Try again').waitFor({ timeout: 4000 }).then(() => true, () => false));
  await AU.btn(page, 'Back to log in').click();
  ok('Back to log in: login.html, the password is gone', (await AU.title(page)) === 'Log in' && AU.file(page) === 'login.html' && (await page.locator('#au-password').inputValue()) === '', page.url());

  // Google, there.
  await AU.btn(page, 'Log in with Google').dblclick();
  await page.waitForFunction(() => document.title === 'Google', null, { timeout: 5000 }).catch(() => {});
  const g = AU.hits('authorize');
  ok('Google: one visit to Supabase, back to the dashboard', g.length === 1 && /provider=google/.test(g[0].url) && /redirect_to=http%3A%2F%2F127\.0\.0\.1%3A5500%2Fapp%2Fdashboard\.html/.test(g[0].url), g.map((c) => c.url));

  // Google, back, for a new person while sign-ups are closed. The real dashboard page sends them to Log in.
  AU.modes = { realDashboard: true };
  await page.goto(`${AU.base}/app/dashboard.html#error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed+for+this+instance`, { waitUntil: 'domcontentloaded' });
  await page.waitForURL(/\/login\.html/, { timeout: 8000 }).catch(() => {});
  await AU.shown(page);
  ok('back from Google, sign-ups closed: the small red line', (await page.locator('.au-social + .au-err').innerText()) === 'Sign-ups are not open yet.', await AU.errs(page));
  ok('and a clean address', page.url() === `${AU.base}/login.html`, page.url());
  await page.goto(`${AU.base}/login.html?error=access_denied&error_code=%3Cimg%20src%3Dx%3E`, { waitUntil: 'domcontentloaded' });
  await AU.shown(page);
  ok('an unknown code in the address shows nothing', !(await page.locator('.au-err').count()) && page.url() === `${AU.base}/login.html`);
  return out.join('\n');
};

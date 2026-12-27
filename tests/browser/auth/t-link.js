// The link in today's reset email, also from "Change password" in Settings, and the address of each screen:
// reload, Back and Forward; an email with code in it is only text.
// Run: tests/browser/run.sh auth t-link.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => AU.check(out, name, !!cond, got);
  const at = (words) => page.locator('.au-title', { hasText: words }).waitFor({ timeout: 5000 }).then(() => true, () => false);
  const tokens = `access_token=${AU.JWT}&expires_at=4102444800&expires_in=3600&refresh_token=refresh-secret&token_type=bearer&type=recovery`;
  const p1 = page.locator('#au-pw1'), p2 = page.locator('#au-pw2'), save = AU.btn(page, 'Save new password');

  await AU.open(page, `reset-password.html#${tokens}`);
  ok('the email link: "Choose a new password"', (await at('Choose a new password')) && !(await page.locator('.au-err').count()), await AU.errs(page));
  ok('the token is out of the address', page.url() === `${AU.base}/reset-password.html`, page.url());
  ok('the token is not in the console', !AU.says.some((l) => l.includes(AU.JWT) || l.includes('refresh-secret')));
  await p1.fill(AU.PASS); await p2.fill(AU.PASS); await save.click();
  ok('the new password is saved with that session', (await at('Password updated')) && AU.hits('update').length === 1);
  await page.goBack({ waitUntil: 'domcontentloaded' }).catch(() => {});
  ok('Back never shows the token', !page.url().includes('access_token'), page.url());

  await AU.clean(page);
  AU.modes.user = 'down';
  await AU.open(page, `reset-password.html#${tokens}`);
  ok('the link, no network: the words, and the link is kept', await AU.err(page, "We couldn't reach the server."), await AU.errs(page));
  AU.modes.user = null;
  await p1.fill(AU.PASS); await p2.fill(AU.PASS); await save.click();
  ok('and Save works when the network is back', (await at('Password updated')) && AU.hits('update').length === 1);

  const OLD = 'This link has expired. Reset links work once and for 1 hour. Ask for a new one.';
  await AU.clean(page);
  await AU.open(page, 'reset-password.html#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
  ok('an old link: the Forgot screen with today\'s words, clean address', (await at('Forgot your password?')) && (await AU.err(page, OLD)) && page.url() === `${AU.base}/forgot-password.html`, [await AU.errs(page), page.url()]);
  ok('the words are not about the email field', (await page.locator('#au-email').getAttribute('aria-invalid')) !== 'true');
  await AU.open(page, 'reset-password.html');
  ok('no link and not signed in: the New password screen says so', (await at('Choose a new password')) && (await AU.err(page, OLD)), await AU.errs(page));
  await p1.fill(AU.PASS); await p2.fill(AU.PASS); await save.click();
  ok('and Save leads to Forgot', (await at('Forgot your password?')) && (await AU.err(page, OLD)), await AU.errs(page));

  // The address follows the screen.
  await AU.clean(page);
  await AU.open(page, 'login.html');
  await AU.btn(page, 'Create an account').click();
  ok('Create an account: signup.html', (await at('Create an account')) && AU.file(page) === 'signup.html', page.url());
  await page.reload({ waitUntil: 'domcontentloaded' }); await AU.shown(page);
  ok('reload keeps Sign up', (await AU.title(page)) === 'Create an account');
  await AU.btn(page, 'Log in').click();
  ok('Log in: login.html', (await at('Log in')) && AU.file(page) === 'login.html' && (await page.title()) === 'Sign in · NicheInk', page.url());
  await page.goBack();
  ok('Back: Sign up again', (await at('Create an account')) && AU.file(page) === 'signup.html' && (await page.title()) === 'Create account · NicheInk', page.url());
  await page.goForward();
  ok('Forward: Log in again', (await at('Log in')) && AU.file(page) === 'login.html', page.url());

  // Signed in already (the way from Settings): the New password screen, not the dashboard.
  await AU.clean(page);
  await page.evaluate(([k, s]) => localStorage.setItem(k, s), [AU.KEY, JSON.stringify(AU.session())]);
  await AU.open(page, 'reset-password.html');
  ok('signed in: reset-password.html stays, with no error', (await at('Choose a new password')) && AU.file(page) === 'reset-password.html' && !(await page.locator('.au-err').count()), page.url());
  await p1.fill(AU.PASS); await p2.fill(AU.PASS); await save.click();
  ok('signed in: the new password is saved once', (await at('Password updated')) && AU.hits('update').length === 1);
  await AU.clean(page);
  await AU.open(page, 'login.html');

  // An email is text, never code.
  const evil = '"><img/src=x/onerror=window.__hit=1>{{e.email}}<script>window.__hit=1</script>@example.com';
  await AU.btn(page, 'Forgot password?').click();
  await page.locator('#au-email').evaluate((e) => { e.type = 'text'; });
  await page.locator('#au-email').fill(evil);
  await AU.btn(page, 'Send code').click();
  await at('Enter your code');
  ok('an email with HTML and {{ }} is shown as text', (await page.locator('.au-sub b').innerText()) === evil && !(await page.locator('.au-sub img, .au-sub script').count()) && !(await page.evaluate(() => window.__hit)), await page.locator('.au-sub').innerHTML());
  ok('the email is not in the address or the storage', AU.file(page) === 'forgot-password.html' && !(await AU.stored(page)).includes('onerror'), page.url());
  return out.join('\n');
};

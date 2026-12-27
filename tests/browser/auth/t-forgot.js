// Forgot password (design 105): the email, the 6-digit code, the new password, all in one page.
// Run: tests/browser/run.sh auth t-forgot.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => AU.check(out, name, !!cond, got);
  const answer = (status, code, msg) => ({ status, body: { code: status, error_code: code, msg: msg || code } });
  const at = (words) => page.locator('.au-title', { hasText: words }).waitFor({ timeout: 5000 }).then(() => true, () => false);
  const email = page.locator('#au-email'), code = page.locator('#au-code');
  const send = AU.btn(page, 'Send code'), verify = AU.btn(page, 'Verify code'), save = AU.btn(page, 'Save new password');

  await AU.open(page, 'login.html');
  await email.fill(AU.EMAIL);
  await AU.btn(page, 'Forgot password?').click();
  ok('Forgot password?: forgot-password.html, the email comes along', (await at('Forgot your password?')) && AU.file(page) === 'forgot-password.html' && (await email.inputValue()) === AU.EMAIL && (await page.title()) === 'Reset password · NicheInk', page.url());
  await email.fill('nope');
  await send.click();
  ok('a bad email: the design\'s line, no call', (await AU.err(page, 'Enter a valid email address.')) && !AU.calls.length);

  await email.fill(AU.EMAIL);
  AU.modes.recover = 'down';
  await send.click();
  ok('no network: today\'s words', (await AU.err(page, "We couldn't reach the server.")) && (await AU.title(page)) === 'Forgot your password?', await AU.errs(page));

  // Supabase only tries to send when the account exists: these answers would say so.
  for (const m of [answer(429, 'over_email_send_rate_limit'), answer(400, 'email_address_not_authorized'), answer(500, 'unexpected_failure')]) {
    AU.modes.recover = m;
    await send.click();
    const same = (await at('Enter your code')) && !(await page.locator('.au-err').count());
    ok(`the answer ${m.body.error_code} looks like any other email`, same, await AU.errs(page));
    await AU.btn(page, 'Use a different email').click();
    await at('Forgot your password?');
  }

  AU.modes.recover = null; AU.calls.length = 0;
  await send.dblclick();
  ok('the code screen, one call, the address, still forgot-password.html', (await at('Enter your code')) && AU.hits('recover').length === 1 && (await page.locator('.au-sub b').innerText()) === AU.EMAIL && AU.file(page) === 'forgot-password.html', AU.calls);
  ok('the email link goes to reset-password.html', /redirect_to=http%3A%2F%2F127\.0\.0\.1%3A5500%2Freset-password\.html/.test(AU.hits('recover')[0].url), AU.hits('recover')[0].url);
  ok('"It expires soon.", no number of minutes', (await page.locator('.au-sub').innerText()) === `We sent a 6-digit code to ${AU.EMAIL}. It expires soon.`, await page.locator('.au-sub').innerText());
  ok('"Resend in" counts from 60 seconds, as Supabase does', /Resend in (1:00|0:5[5-9])/.test(await page.locator('.au-form').innerText()), await page.locator('.au-form').innerText());

  await code.fill('12ab3');
  await verify.click();
  ok('too short: the design\'s line, letters are dropped, no call', (await AU.err(page, 'Enter all 6 digits of the code.')) && (await code.inputValue()) === '123' && !AU.hits('verify').length);
  await code.fill('111111');
  AU.modes.verify = answer(403, 'otp_expired', 'Token has expired or is invalid');
  await verify.click();
  ok('a wrong or old code: one line for both, the boxes are marked', (await AU.err(page, 'That code is wrong or too old. Check it, or ask for a new one.')) && (await page.locator('.au-otp-box').first().getAttribute('data-bad')) === 'true', await AU.errs(page));
  AU.modes.verify = 'down';
  await verify.click();
  ok('no network: today\'s words, the boxes are not marked', (await AU.err(page, "We couldn't reach the server.")) && (await page.locator('.au-otp-box').first().getAttribute('data-bad')) !== 'true');
  AU.modes.verify = null; AU.calls.length = 0;
  await code.fill('482913');
  await verify.dblclick();
  ok('the right code: the new password screen, reset-password.html', (await at('Choose a new password')) && AU.file(page) === 'reset-password.html', page.url());
  const v = AU.hits('verify');
  ok('the call: email, code, type recovery, once', v.length === 1 && v[0].body.email === AU.EMAIL && v[0].body.token === '482913' && v[0].body.type === 'recovery', v);
  ok('the code is not in the address, the storage or the console', !page.url().includes('482913') && !(await AU.stored(page)).includes('482913') && !AU.says.some((l) => l.includes('482913')));

  const p1 = page.locator('#au-pw1'), p2 = page.locator('#au-pw2');
  await p1.fill('short'); await p2.fill('other');
  await save.click();
  ok('the design\'s two lines, no call', JSON.stringify(await AU.errs(page)) === JSON.stringify(['Use at least 8 characters, with one number.', 'The passwords do not match.']) && !AU.hits('update').length, await AU.errs(page));
  await p1.fill(AU.PASS); await p2.fill(AU.PASS);
  AU.modes.update = answer(422, 'same_password');
  await save.click();
  ok('the old password again: its line', await AU.err(page, 'Choose a password that is different from your old one.'));
  AU.modes.update = 'down';
  await save.click();
  ok('no network: today\'s words', await AU.err(page, "We couldn't reach the server."), await AU.errs(page));
  AU.modes.update = null; AU.calls.length = 0;
  await save.dblclick();
  ok('saved: "Password updated", one call', (await at('Password updated')) && AU.hits('update').length === 1 && AU.hits('update')[0].body.password === AU.PASS, AU.calls);
  ok('the password is not in the storage, the address or the console', !(await AU.stored(page)).includes(AU.PASS) && !page.url().includes(AU.PASS) && !AU.says.some((l) => l.includes(AU.PASS)));
  await AU.btn(page, 'Log in').click();
  ok('Log in: signed in already, so the dashboard', await page.waitForURL('**/app/dashboard.html', { timeout: 5000 }).then(() => true, () => false), page.url());
  return out.join('\n');
};

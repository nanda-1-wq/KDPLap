/* ═══════════════════════════════════════════════════
   NicheInk: the real calls behind the log in pages (design 105)
   /js/auth.js

   login.html, signup.html, forgot-password.html and reset-password.html are the owner's design file.
   Its script keeps the screens and the fields. This file does what the demo did not: it calls
   window.kdp (js/supabase.js), and says in one answer what the screen shows next.

   Load BEFORE js/supabase.js: it takes the tokens of an email link out of the address first, so they
   are never in the address bar or in the browser history.

   An answer is a plain object:
     s        the next screen (login, signup, verify, forgot, code, reset, done)
     e        words for the design's own error lines, by field. social is the line under Google and Facebook
     soft     the words are not about that field, so the field does not turn red
     leave    go to this page (the dashboard)
     replace  do not add a step to Back
     cd       start the "Resend in" clock
     clear    empty the password and code fields
     resent   'yes' or 'no', for the Resend email button
     wait     the browser is on its way to Google
═══════════════════════════════════════════════════ */

(function () {
  const DASHBOARD = 'app/dashboard.html';

  const FILE = {
    login: 'login.html', signup: 'signup.html', verify: 'signup.html',
    forgot: 'forgot-password.html', code: 'forgot-password.html',
    reset: 'reset-password.html', done: 'reset-password.html'
  };
  const TITLE = {
    'login.html': 'Sign in · NicheInk', 'signup.html': 'Create account · NicheInk',
    'forgot-password.html': 'Reset password · NicheInk', 'reset-password.html': 'Set a new password · NicheInk'
  };

  const SAY = {
    match: "That email and password don't match. Try again or reset your password.",
    tries: 'Too many tries. Wait a minute, then try again.',
    network: "We couldn't reach the server. Check your connection and try again.",
    confirm: (email) => `Confirm your email first. Open the link we sent to ${email}.`,
    closed: 'Sign-ups are not open yet.',
    account: "We couldn't create the account. If you already have one, sign in or reset your password.",
    weak: 'This password is too easy to guess. Try a longer phrase.',
    same: 'Choose a password that is different from your old one.',
    save: "We couldn't save your password. Try again.",
    google: "Google sign-in didn't start. Try again.",
    facebook: 'Facebook login is coming later.',
    code: 'That code is wrong or too old. Check it, or ask for a new one.',
    oldLink: 'This link has expired. Reset links work once and for 1 hour. Ask for a new one.'
  };

  /* ── The address ──────────────────────────────── */

  // GitHub Pages also serves login.html as /login, so the ending does not count.
  const fileNow = () => {
    const name = location.pathname.split('/').pop().replace(/\.html$/, '') + '.html';
    return TITLE[name] ? name : 'login.html';
  };
  const screen = () => ({ 'signup.html': 'signup', 'forgot-password.html': 'forgot', 'reset-password.html': 'reset' })[fileNow()] || 'login';

  let link = null;      // { access, refresh, recovery } from an email link, until it is used
  let problem = '';     // the error code Supabase put in the address

  (function takeAddress() {
    const q = new URLSearchParams(location.hash.slice(1) + '&' + location.search.slice(1));
    if (!['access_token', 'refresh_token', 'error', 'error_code', 'error_description'].some((k) => q.has(k))) return;
    if (q.get('access_token') && q.get('refresh_token')) {
      link = { access: q.get('access_token'), refresh: q.get('refresh_token'), recovery: q.get('type') === 'recovery' };
    } else {
      problem = q.get('error_code') || q.get('error') || 'unknown';
    }
    history.replaceState(null, '', location.pathname);
  })();

  /** The address and the title follow the screen, so reload and Back work. */
  function address(s, replace) {
    const file = FILE[s];
    if (fileNow() !== file) history[replace ? 'replaceState' : 'pushState'](null, '', file);
    document.title = TITLE[file];
  }

  /* ── Calls ────────────────────────────────────── */

  /** Every call ends in { data, error }, also when the network or the library is gone. */
  async function call(fn) {
    try {
      return await fn(window.kdp);
    } catch (err) {
      return { data: null, error: { name: 'AuthRetryableFetchError', status: 0 } };
    }
  }

  const isTries = (error) => error.status === 429 || /rate_limit/.test(error.code || '');
  const isNetwork = (error) => error.name === 'AuthRetryableFetchError' || error.status === 0 || error.status >= 500;

  /** Words for errors that are not about what the user typed, or null. */
  function general(error) {
    if (isTries(error)) return SAY.tries;
    if (isNetwork(error)) return SAY.network;
    return null;
  }

  /**
   * The same for a call that sends an email. Supabase only tries to send when the account exists, so
   * "too many emails" or a failed send would say that it does. Only errors that every email gets are told.
   */
  function generalForEmail(error) {
    if (error.code === 'over_request_rate_limit') return SAY.tries;
    if (error.name === 'AuthRetryableFetchError' || error.status === 0) return SAY.network;
    return null;
  }

  const isClosed = (error) => error.code === 'signup_disabled' || /sign-?ups not allowed/i.test(error.message || '');

  async function session() {
    try { return await window.kdp.getSession(); } catch (err) { return null; }
  }

  /** What the page shows first. again: the page came back from the browser's memory (Back). */
  async function start(again) {
    const s = screen();
    if (again) return s !== 'reset' && await session() ? { leave: DASHBOARD, replace: true } : null;

    if (link) {
      const recovery = link.recovery || s === 'reset';
      const error = await useLink();
      if (!error) return recovery ? { s: 'reset', replace: true } : { leave: DASHBOARD, replace: true };
      if (s === 'reset') return general(error) ? { e: { pw2: general(error) }, soft: true } : oldLink();
      return null;
    }
    if (s === 'reset') {
      if (problem) return oldLink();
      return await session() ? null : { e: { pw1: SAY.oldLink }, soft: true };
    }
    if (problem === 'signup_disabled') return { e: { social: SAY.closed } };
    return await session() ? { leave: DASHBOARD, replace: true } : null;
  }

  /** The tokens of the link become a session. A lost connection keeps them for the next try. */
  async function useLink() {
    const { error } = await call((k) => k.startSession(link.access, link.refresh));
    if (!error || !general(error)) link = null;
    return error;
  }

  /** An old or used link: the screen where a new one is asked for. */
  const oldLink = () => ({ s: 'forgot', replace: true, e: { email: SAY.oldLink }, soft: true, clear: true });

  async function logIn(v) {
    const email = v.email.trim();
    const { error } = await call((k) => k.signIn(email, v.password));
    if (!error) return { leave: DASHBOARD, clear: true };
    if (error.code === 'email_not_confirmed') return { e: { password: SAY.confirm(email) }, soft: true };
    const words = general(error);
    // One message for a wrong email or a wrong password. Never say which.
    return words ? { e: { password: words }, soft: true } : { e: { password: SAY.match } };
  }

  async function signUp(v) {
    const name = `${v.first.trim()} ${v.last.trim()}`;
    const { data, error } = await call((k) => k.signUp(name, v.email.trim(), v.password));
    if (error) {
      if (isClosed(error)) return { e: { terms: SAY.closed }, soft: true };
      if (error.code === 'weak_password') return { e: { password: SAY.weak } };
      return { e: { terms: general(error) || SAY.account }, soft: true };
    }
    // Email confirmation turned off in Supabase: the user is signed in already.
    if (data.session) return { leave: DASHBOARD, clear: true };
    // Supabase answers the same for an email that has an account, so nobody can tell.
    return { s: 'verify', clear: true };
  }

  async function google() {
    const { error } = await call((k) => k.signInWithGoogle(new URL(DASHBOARD, location.href).href));
    return error ? { e: { social: general(error) || SAY.google } } : { wait: true };
  }

  /** No request. The line is a hint, not an error. */
  const facebook = () => ({ e: { social: SAY.facebook, hint: true } });

  async function resendLink(email) {
    const { error } = await call((k) => k.resendConfirmation(email.trim()));
    return { resent: error && generalForEmail(error) ? 'no' : 'yes' };
  }

  /** Never says if an account exists: the same screen for every email. */
  async function askCode(email) {
    const { error } = await call((k) => k.resetPassword(email.trim()));
    return error ? generalForEmail(error) : null;
  }
  async function sendCode(v) {
    const words = await askCode(v.email);
    return words ? { e: { email: words }, soft: true } : { s: 'code', cd: true, clear: true };
  }
  async function resendCode(v) {
    const words = await askCode(v.email);
    return words ? { e: { code: words }, soft: true } : { cd: true };
  }

  async function checkCode(v) {
    const { error } = await call((k) => k.verifyResetCode(v.email.trim(), v.code));
    if (!error) return { s: 'reset', replace: true, clear: true };
    const words = general(error);
    return words ? { e: { code: words }, soft: true } : { e: { code: SAY.code } };
  }

  async function savePassword(v) {
    if (link) {
      const problemNow = await useLink();
      if (problemNow) return general(problemNow) ? { e: { pw2: general(problemNow) }, soft: true } : oldLink();
    }
    const { error } = await call((k) => k.updatePassword(v.pw1));
    if (!error) return { s: 'done', clear: true };
    if (error.code === 'same_password') return { e: { pw1: SAY.same } };
    if (error.code === 'weak_password') return { e: { pw1: SAY.weak } };
    if (error.status === 401 || error.name === 'AuthSessionMissingError') return oldLink();
    return { e: { pw2: general(error) || SAY.save }, soft: true };
  }

  window.kdpAuth = {
    DASHBOARD, SAY, screen, address, start,
    file: (s) => FILE[s],
    show: () => document.documentElement.classList.remove('auth-checking'),
    logIn, signUp, google, facebook, resendLink, sendCode, resendCode, checkCode, savePassword
  };
})();

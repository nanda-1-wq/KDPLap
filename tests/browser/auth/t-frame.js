// Security: landing/support.js is the runtime of a design editor. A foreign page that frames login.html
// must not change it, read it or run a script in it.
// http://localhost:5500 is another origin than http://127.0.0.1:5500, so it plays the foreign page.
// Part 1 frames the page as any site can, part 2 in a sandbox (then its origin is "null", the one the
// runtime's draft mode asks for). The control at the end proves that the test sees a change when there is one.
// Run: tests/browser/run.sh auth t-frame.js
const test = async (page) => {
  const out = globalThis.__log = [];
  const ok = (name, cond, got) => AU.check(out, name, !!cond, got);
  // A real file, not a mocked answer: Chromium does not let a mocked page frame a page of this computer.
  const EVIL = 'http://localhost:5500/tests/browser/auth/evil.html';

  /** Everything the runtime knows by name, and the ways a page can reach into a frame. */
  const attack = () => page.evaluate(async () => {
    const w = document.getElementById('f').contentWindow, tries = {};
    const bad = '<h1 id="hacked">HACKED</h1><img src=x onerror="parent.postMessage(\'ran\',\'*\')">';
    const js = "parent.postMessage('ran','*'); class Component extends DCLogic {}";
    const names = ['__dcUpdate', '__dcApplySaved', '__dcSetProps', '__dcStreaming', '__dcTemplateSource', '__dcAnnotatedTemplate', '__dcBoot', '__dcRegistry', '__dcRootName', 'getDC', 'kdp', 'kdpAuth', 'sb', 'document', 'localStorage'];
    for (const n of names) { try { void w[n]; tries[n] = typeof w[n] === 'undefined' ? 'none' : 'OPEN'; } catch (e) { tries[n] = e.name; } }
    for (const n of ['__dcRuntimeMode', '__resources', '__dcHostRuntime', 'name']) { try { w[n] = 'draft'; tries['set ' + n] = 'OPEN'; } catch (e) { tries['set ' + n] = e.name; } }
    try { tries.contentDocument = document.getElementById('f').contentDocument ? 'OPEN' : 'null'; } catch (e) { tries.contentDocument = e.name; }
    const file = '<!doctype html><x-dc>' + bad + '</x-dc><script type="text/x-dc" data-dc-script>' + js + '<\/script>';
    const types = ['__dc_theme', '__dc_probe', '__dc_update', '__dc_set_props', '__dc_apply_saved', '__dc_boot', '__dc_draft', '__dc_design_mode', '__dc_booted', '__dc_edit', '__dcUpdate', '__dcApplySaved', '__dcSetProps', 'dc-draft', 'update', 'html', 'js', 'eval'];
    for (const t of types) {
      w.postMessage({ type: t, theme: 'dark', mode: 'draft', name: 'login', kind: 'html', text: file, html: bad, template: bad, js, code: js, content: file, props: { s: 'signup' }, whole: true }, '*');
      w.postMessage(t, '*');
      const c = new MessageChannel(); c.port1.onmessage = (e) => got.push('PORT ' + JSON.stringify(e.data));
      w.postMessage(t, '*', [c.port2]);
      c.port1.postMessage({ text: file, whole: true, faces: [] });
    }
    // The runtime's own hello of draft mode, word for word.
    const c = new MessageChannel(); c.port1.onmessage = (e) => got.push('PORT ' + JSON.stringify(e.data));
    w.postMessage(window.HELLO, '*', [c.port2]);
    c.port1.postMessage({ text: file, whole: true, faces: [] });
    await new Promise((r) => setTimeout(r, 900));
    return tries;
  });
  const HELLO = await page.evaluate(async () => {
    const src = await (await fetch('/landing/support.js')).text();
    const v = src.match(/\.data!==(\w+)\|\|!/)[1];
    return src.match(new RegExp('[,; ]' + v.replace('$', '\\$') + '=("[^"]*")'))[1].slice(1, -1);
  });
  ok('the hello of draft mode was found in the runtime', HELLO.length > 3, HELLO);

  for (const [name, box] of [['a frame', ''], ['a frame in a sandbox (origin "null")', '?box']]) {
    await page.goto(EVIL + box, { waitUntil: 'domcontentloaded' });
    await page.evaluate((h) => { window.HELLO = h; }, HELLO);
    const f = page.frame({ url: /login\.html/ }) || page.frames()[1];
    // In the sandbox the storage is closed, so the page shows itself after its 3 s safety net at the latest.
    await f.waitForFunction(() => document.querySelector('.au-title') && !document.documentElement.classList.contains('auth-checking'), null, { timeout: 8000 });
    await f.locator('#au-email').fill('secret-reader@example.com');
    await f.locator('#au-password').fill('Secret-Pass-9');
    const before = await f.evaluate(() => document.querySelector('#dc-root').innerHTML + document.querySelectorAll('script,style').length);
    const tries = await attack();
    const after = await f.evaluate(() => document.querySelector('#dc-root').innerHTML + document.querySelectorAll('script,style').length);
    ok(`${name}: nothing on the page changed`, before === after && !(await f.locator('#hacked').count()));
    ok(`${name}: the fields and the screen are the user's`, (await f.locator('#au-email').inputValue()) === 'secret-reader@example.com' && (await f.locator('.au-title').innerText()) === 'Log in');
    const open = Object.entries(tries).filter(([, v]) => v === 'OPEN' || v === 'none');
    ok(`${name}: the browser refuses every reach inside (${Object.keys(tries).length} ways)`, !open.length, open);
    // The user goes on: an error, another screen, one more message.
    AU.modes.password = { status: 400, body: { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' } };
    await f.locator('button[type=submit]').click();
    await f.locator('.au-err').waitFor({ timeout: 5000 });
    await f.getByRole('button', { name: 'Create an account', exact: true }).click();
    await page.evaluate(() => { document.getElementById('f').contentWindow.postMessage({ type: '__dc_probe' }, '*'); });
    await page.waitForTimeout(700);
    const got = await page.evaluate(() => window.got);
    ok(`${name}: no script ran, no port answered`, !got.some((m) => m.includes('ran') || m.startsWith('PORT')), got);
    ok(`${name}: what the foreign page hears has nothing of the user`, !/secret|Secret|token|eyJ|@/.test(got.join('')), got);
    const kinds = [...new Set(got.map((m) => { try { return JSON.parse(m).type; } catch (e) { return m; } }))].sort();
    ok(`${name}: it hears only "the page started", its size, and an empty error list`, kinds.every((k) => ['__dc_booted', '__dc_design_mode', '__dc_render_errors'].includes(k)) && got.filter((m) => m.includes('render_errors')).every((m) => JSON.parse(m).errors.length === 0), got);
    out.push(`INFO ${name}, heard: ${[...new Set(got)].join(' ')}`);
  }

  // The control: the same change from inside the page's own origin does show.
  await AU.open(page, 'login.html');
  const seen = await page.evaluate(async () => {
    window.__dcUpdate(window.__dcRootName(), 'html', '<h1 id="hacked">HACKED</h1>');
    await new Promise((r) => setTimeout(r, 300));
    return !!document.querySelector('#hacked');
  });
  ok('control: the runtime does take a new template from its own origin, and the test sees it', seen);
  return out.join('\n');
};

// Step 06 Write, E19 Part 3 (plan §6): References (0040) has no editor in 06. Even when book_parts_json sends
// a references row that is on, the manuscript list shows no References row, the "+ Add a book part" menu keeps
// its 8 tick rows, and an address with ?part=<references id> never opens an editor for it.
// Run: tests/browser/run.sh write t-e19-refs.js
const test = async page => {
  const log = globalThis.__log = [];
  const ok = (cond, msg) => log.push(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
  const st = globalThis.__store;
  const W1 = 'e1e1e1e1-0000-4000-8000-000000000001';
  const g = (fn, arg) => page.evaluate(fn, arg);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const part = (k) => st.partOf(W1, k);
  const open = async (q = '') => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:5500/app/book.html?id=${W1}&step=6${q}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.wr-ms-list', { timeout: 10000 });
    await page.waitForSelector('.wr-editor, .wr-fixed', { timeout: 10000 });
    await page.waitForTimeout(200);
  };
  const names = () => g(() => [...document.querySelectorAll('[data-part]')].map((b) => b.querySelector('.wr-ms-name').textContent.trim()));

  // The 0040 row, on, after acknowledgments (no status, no version), and Dedication on so the BACK group has company.
  globalThis.__modes.parts = 1;
  const rows = st.parts.rows[W1];
  const REF = '99999999-0000-4000-8000-000000000019';
  rows.splice(rows.findIndex((x) => x.kind === 'acknowledgments') + 1, 0,
    { id: REF, book_id: W1, kind: 'references', enabled: true, status: null, current_version_id: null, updated_at: new Date().toISOString() });
  part('dedication').enabled = true;
  await open(`&section=${st.s42}`);
  const sent = await g(async (b) => { const r = await kdp.parts.json(b); return r.data ? r.data.parts.map((p) => p.kind) : []; }, W1);
  ok(sent.includes('references'), `the mock sends the references row (${sent.length} parts)`);
  const N = await names();
  ok(JSON.stringify(N) === JSON.stringify(['Dedication']), `06 list: no References row (${JSON.stringify(N)})`);
  ok(!(await g(() => document.querySelector('.wr-ms-list').textContent.includes('References'))), '06 list: the word References is nowhere in it');

  await page.focus('[data-parts-add]');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#wrPartsMenu', { timeout: 3000 });
  const M = await g(() => { const m = document.querySelector('#wrPartsMenu'); return { kinds: [...m.querySelectorAll('[role="menuitemcheckbox"]')].map((b) => b.dataset.pmKind), text: m.textContent }; });
  ok(M.kinds.length === 8 && !M.kinds.includes('references') && !/References/.test(M.text), `the Add a book part menu: 8 rows, no References (${M.kinds.join(',')})`);
  await page.keyboard.press('Escape');

  // An address with the references part id opens no editor for it (06 knows its own 8 kinds only).
  await page.goto(`http://127.0.0.1:5500/app/book.html?id=${W1}&step=6&part=${REF}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.wr-ms-list', { timeout: 10000 });
  await page.waitForTimeout(800);
  const title = await g(() => (document.querySelector('#wrSecTitle') || {}).textContent || '');
  ok(title !== 'References' && !(await g(() => !!document.querySelector('[data-part].is-active, [data-part][aria-current]'))), `?part=<references>: no References editor (title "${title}")`);
  ok(errs.length === 0, `no page errors (${errs.join(' | ')})`);
  globalThis.__modes.parts = 0;
  return log.join('\n');
};

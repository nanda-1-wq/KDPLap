// Mock for the aplus suite (A+ Content, the page; v3 stage 3 Part 5). Nothing reaches Supabase.
// The book is the full test book of tests/fixtures/aplus-books.js (its words, 6 chapters, a locked 03), with a small
// navy cover of 3 text layers. The page reads one rpc, aplus_json (0043); store.d holds its parts, so a test changes
// one value and opens the page again:
//   d.book (book: id, title, subtitle, pen_name_id, pen_name, bio_text), d.row (book_aplus, or null before the first
//   visit), d.history (book_aplus_history rows with their pages), d.positioning, d.chapters, d.competitors, d.cover
//   (or null), d.assets.
// Writes (store.writes, each { method, name, body, query }): POST book_aplus (the first visit; 23505 when the row is
// there), PATCH book_aplus (only "where rev = <rev>": 0 rows when another tab saved first), POST book_aplus_history
// (the newest 10 kept). GET book_aplus_history (one snapshot with its page).
// __modes: slow (ms, aplus_json), fail ('aplus_json' answers 500; failTimes: how often), saveFail (how often the PATCH
//   answers 500), saveSlow (ms, the PATCH), histFail (how often the history POST answers 500), snapFail (the GET of a
//   snapshot answers 500), picDown (the cover picture's file answers 500), insertExists (the POST answers 23505 and
//   the other tab's row is there).
// store.hook(name): called before aplus_json or the PATCH answers (another tab, a changed book).
// Part 6 (the picture editor): d.uploads (the rows GET cover_assets lists: Uploads), d.pictures (how many the user
// has, else d.assets.length), __modes.iconsDown (the icon set's file answers 500).
const U = '00000000-0000-4000-8000-000000000001';
const PA = 'aaaaaaaa-0000-4000-8000-00000000000a';
const ABK = 'a1a1a1a1-0000-4000-8000-000000000001';

async function setup(page) {
  const ctx = page.context();
  await ctx.unrouteAll();
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const ago = (d) => new Date(Date.now() - d * 86400e3).toISOString();
  const uid = (a, n) => `${a}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const W = { title: 'Micro Study Habits for Busy Adult Learners', subtitle: 'Ten-minute routines that fit a full workday', pen: 'Sam Rivers' };
  const CHAPTERS = ['The Ten-Minute Block', 'Reviews That Stick', 'Your Energy Map', 'Study Around a Full Shift', 'When a Week Goes Wrong', 'Keep What You Learn'];
  const text = (id, src, t, y, size) => ({ id, type: 'text', src, text: t, x: 470, y, w: 360, size, color: '#FFFFFF', font: 'Source Serif 4', weight: 600 });
  const fmt = { trim: '6x9', pages: 120, paper: 'white' };
  const store = globalThis.__store = {
    d: {
      book: { id: ABK, title: W.title, subtitle: W.subtitle, pen_name_id: PA, pen_name: W.pen, bio_text: 'Sam teaches adults who study after work.' },
      row: null,
      history: [],
      positioning: { one_sentence: 'Study habits for busy adults.', reader_promise: 'Study in ten minutes a day, even after a full shift, and keep what you learn.',
        approach: 'Small blocks you can keep, short reviews that make it stick, and a study time matched to your energy. Each chapter ends with a one-page plan.',
        lacks: [], selling_points: ['Ten-minute blocks you can keep on busy days', 'Short reviews that make learning stick', 'Study times matched to your energy',
          'A routine built around a full-time job', 'One-page plans at the end of each chapter'],
        focus_tags: ['adult learners', 'study skills', 'time management'], locked_at: ago(8) },
      chapters: [{ id: uid('c', 99), position: 0, kind: 'intro', title: 'Introduction' }, ...CHAPTERS.map((t, i) => ({ id: uid('c', i + 1), position: i + 1, kind: 'chapter', title: t }))],
      competitors: [{ title: 'Make It Stick', author: 'Peter Brown' }],
      cover: { fmt, bg: '#14213D', rev: 4, key: 'k', layers: [text(1, 'title', W.title, 120, 30), text(2, 'subtitle', W.subtitle, 330, 14), text(3, 'pen', W.pen.toUpperCase(), 560, 12)] },
      assets: [], uploads: [], pictures: null
    },
    calls: [], writes: [], rpcs: [], seq: 0
  };
  globalThis.__modes = globalThis.__modes || {};
  const mode = (k) => globalThis.__modes[k];
  const times = (k) => { const v = mode(k); if (!v) return false; if (v === true) return true; globalThis.__modes[k] = v - 1; return true; };
  const cors = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' };
  const json = (r, status, body) => r.fulfill({ status, contentType: 'application/json', headers: cors, body: body === undefined ? '' : JSON.stringify(body) });
  const stamp = () => new Date(Date.now() + (++store.seq)).toISOString();
  const bookRow = () => ({
    id: ABK, title: W.title, subtitle: W.subtitle, status: 'in_progress', completed_at: null, current_step: 11, updated_at: ago(1), outline_approved_at: ago(30),
    topic_id: null, pen_name_id: PA, series_name: null, series_number: null, title_needs_review: false, title_examples: [],
    pen_names: { id: PA, name: W.pen, voice: {} }, topics: null,
    book_briefs: { topic_text: 'Study habits for adults', target_reader: 'Busy adults who study around a full-time job.', reader_problem: 'No time to study.', promise_draft: 'Study in ten minutes a day.', book_type: 'how_to', book_type_label: null,
      trim_size: '6x9', length_range: null, target_words: 20000, chapter_count: 6, options: {}, updated_at: ago(9) },
    competitors: [{ count: 1 }], real_sources: [{ count: 2 }], chapters: [{ count: 6 }], review_chapters: [{ count: 0 }],
    positioning: { ...copy(store.d.positioning), drift_flags: [], drift_checked_at: null, updated_at: ago(8) },
    book_metadata: { locked_at: ago(1), needs_review: false, review_reasons: [], updated_at: ago(1) }
  });
  const aplusJson = () => {
    const d = store.d;
    return {
      book: copy(d.book),
      aplus: d.row && { book_id: ABK, modules: copy(d.row.modules), marks: copy(d.row.marks), rev: d.row.rev, created_at: d.row.created_at, updated_at: d.row.updated_at },
      history: d.history.slice().sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).map((h) => ({ id: h.id, reason: h.reason, created_at: h.created_at })),
      positioning: copy(d.positioning), chapters: copy(d.chapters), competitors: copy(d.competitors), cover: copy(d.cover), assets: copy(d.assets),
      pictures: d.pictures == null ? d.assets.length : d.pictures, now: new Date().toISOString()
    };
  };

  await ctx.route('https://hmtxnbgfzwqawfulwwrg.supabase.co/**', async (r) => {
    try { return await handle(r); } catch (e) { store.calls.push('ERR ' + e.message); return r.fulfill({ status: 599, body: String(e) }).catch(() => {}); }
  });
  async function handle(r) {
    const req = r.request(), method = req.method();
    const path = req.url().replace(/^https:\/\/[^/]+/, '').split('?')[0], query = decodeURIComponent(req.url().split('?')[1] || '');
    const one = /vnd\.pgrst\.object/.test(req.headers()['accept'] || '');
    const body = () => JSON.parse(req.postData() || 'null');
    const name = path.replace(/^\/rest\/v1\/(rpc\/)?/, '');
    if (method === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    store.calls.push(`${method} ${name}`);
    if (path.startsWith('/rest/v1/') && method !== 'GET' && !path.startsWith('/rest/v1/rpc/')) store.writes.push({ method, name, body: body(), query });
    if (path.startsWith('/rest/v1/rpc/')) store.rpcs.push(name);
    if (path === '/rest/v1/books' && method === 'GET') {
      const mine = query.includes(`id=eq.${ABK}`);
      return json(r, 200, one ? (mine ? bookRow() : null) : (mine ? [bookRow()] : []));
    }
    if (path === '/rest/v1/rpc/aplus_json' && method === 'POST') {
      if (mode('slow')) await page.waitForTimeout(mode('slow'));
      if (mode('fail') === 'aplus_json' && (mode('failTimes') === undefined || times('failTimes'))) return json(r, 500, { message: 'mock: aplus_json down' });
      if (body().p_book_id !== ABK) return json(r, 200, null);
      if (store.hook) await store.hook('aplus_json');
      return json(r, 200, aplusJson());
    }
    if (path === '/rest/v1/book_aplus' && method === 'POST') {
      const b = body();
      if (mode('insertExists') && !store.d.row) store.d.row = { modules: [], marks: [], rev: 3, created_at: ago(0.01), updated_at: ago(0.01) };
      if (store.d.row) return json(r, 409, { code: '23505', message: 'duplicate key value violates unique constraint "book_aplus_pkey"' });
      if (b.book_id !== ABK) return json(r, 403, { code: '42501', message: 'mock: not your book' });
      const at = stamp();
      store.d.row = { modules: copy(b.modules || []), marks: copy(b.marks || []), rev: 1, created_at: at, updated_at: at };
      return json(r, 201, [{ rev: 1, updated_at: at }]);
    }
    if (path === '/rest/v1/book_aplus' && method === 'PATCH') {
      if (mode('saveSlow')) await page.waitForTimeout(mode('saveSlow'));
      if (times('saveFail')) return json(r, 500, { message: 'mock: save down' });
      if (store.hook) await store.hook('save');
      const rev = Number((query.match(/rev=eq\.(\d+)/) || [])[1]), row = store.d.row;
      if (!row || !query.includes(`book_id=eq.${ABK}`) || row.rev !== rev) return json(r, 200, []);
      const b = body();
      if (b.modules) row.modules = copy(b.modules);
      if (b.marks) row.marks = copy(b.marks);
      row.rev += 1;
      row.updated_at = stamp();
      return json(r, 200, [{ rev: row.rev, updated_at: row.updated_at }]);
    }
    if (path === '/rest/v1/book_aplus_history' && method === 'POST') {
      if (times('histFail')) return json(r, 500, { message: 'mock: history down' });
      const b = body(), row = { id: uid('d', ++store.seq), reason: b.reason, modules: copy(b.modules), created_at: stamp() };
      if (b.book_id !== ABK || !['visit', 'draft', 'remake', 'remove', 'conflict', 'restore'].includes(b.reason)) return json(r, 400, { code: '23514', message: 'mock: bad snapshot' });
      store.d.history.push(row);
      store.d.history = store.d.history.slice(-10);
      return json(r, 201, [{ id: row.id, reason: row.reason, created_at: row.created_at }]);
    }
    if (path === '/rest/v1/book_aplus_history' && method === 'GET') {
      if (mode('snapFail')) return json(r, 500, { message: 'mock: snapshot down' });
      const id = (query.match(/id=eq\.([0-9a-f-]+)/) || [])[1], h = store.d.history.find((x) => x.id === id);
      return json(r, 200, h ? [copy(h)] : []);
    }
    // Part 6: Uploads (kdp.listCoverAssets, a read).
    if (path === '/rest/v1/cover_assets' && method === 'GET') return json(r, 200, copy(store.d.uploads));
    const file = method === 'GET' && path.match(/^\/storage\/v1\/object\/(?:authenticated\/)?covers\/(.+)$/);
    if (file) {
      if (mode('picDown')) return json(r, 500, { statusCode: '500', error: 'mock', message: 'mock: storage down' });
      // A real PNG of the app (no Buffer in run-code): 08's style picture stands in for the cover's photo.
      return r.fulfill({ status: 200, contentType: 'image/png', headers: cors, path: `${CACHE}/../../../app/format/style-classic.png` });
    }
    if (path.startsWith('/rest/v1/') && method === 'GET') return json(r, 200, one ? null : []);
    if (path.startsWith('/rest/v1/rpc/')) return json(r, 200, null);
    if (path.startsWith('/auth/')) return json(r, 401, { msg: 'mocked: no auth calls' });
    store.calls.push(`ERR unknown ${method} ${path}`);
    return json(r, 404, { message: 'mock: unknown' });
  }

  // The cover fonts, real files from the checked cache (run.sh), as the publish suite serves them.
  const pinned = /^https:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/((?:@myriaddreamin|@expo-google-fonts)\/[^/]+|pdfjs-dist@[^/]+)\/(.+)$/;
  const TYPES = { js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', ttf: 'font/ttf' };
  await ctx.route(/^https:\/\/(cdn\.jsdelivr\.net|unpkg\.com)\//, async (r) => {
    const m = r.request().url().match(pinned);
    if (!m) return r.fallback();
    const headers = { 'access-control-allow-origin': '*' }, contentType = TYPES[m[2].split('.').pop()] || 'application/octet-stream';
    try { return await r.fulfill({ path: `${CACHE}/cover-fonts/${m[1]}/${m[2]}`, contentType, headers }); } catch (e) { return r.fulfill({ path: `${CACHE}/format/${m[1]}/${m[2]}`, contentType, headers }); }
  });
  await ctx.route('**/js/cover/icon-set.js', (r) => (mode('iconsDown') ? r.fulfill({ status: 500, body: '' }) : r.fallback()));
  await ctx.route('**/supabase-js@2.49.4/dist/umd/supabase.js', (r) => r.fulfill({ path: `${CACHE}/supabase-2.49.4.js`, contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' } }));
  if (!globalThis.__withFonts) await ctx.route('**/fonts.googleapis.com/**', (r) => r.abort());
  const session = {
    access_token: 'mock.eyJzdWIiOiJtb2NrIn0.mock', refresh_token: 'mock', token_type: 'bearer',
    expires_in: 3600 * 24 * 365, expires_at: Math.floor(Date.now() / 1000) + 3600 * 24 * 365,
    user: { id: U, aud: 'authenticated', role: 'authenticated', email: 'adnan@example.com',
      user_metadata: { full_name: 'Adnan' }, app_metadata: { provider: 'email', providers: ['email'] }, created_at: ago(30) }
  };
  await ctx.addInitScript((s) => { try { localStorage.setItem('sb-hmtxnbgfzwqawfulwwrg-auth-token', s); } catch (e) {} }, JSON.stringify(session));
}

// Part 6: a point on a layer box where that box is the one on top (runs in the page).
const ON_TOP = (e) => {
  const r = e.getBoundingClientRect();
  for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85], [0.5, 0.1], [0.5, 0.9], [0.1, 0.5], [0.9, 0.5], [0.05, 0.05], [0.95, 0.95]]) {
    const x = r.left + r.width * fx, y = r.top + r.height * fy;
    if (document.elementFromPoint(x, y) === e) return { x, y };
  }
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

// Shared helpers for the aplus tests.
const AP = {
  ABK, base: 'http://localhost:5500',
  ALLOWED: ['book_aplus', 'book_aplus_history'],
  // The rpcs that only read: aplus_json (the page), the shell's own (the rail's marks, 05's outline, 06's parts) and
  // 11's (kdp.getPublish) when a test goes back to 11.
  READS: ['aplus_json', 'outline_json', 'book_parts_json', 'pdf_marks', 'cover_marks', 'qc_mark', 'metadata_json', 'format_json', 'cover_json', 'qc_json'],
  log() { const log = globalThis.__log = []; return { log, ok: (c, m) => { log.push(`${c ? 'PASS' : 'FAIL'} ${m}`); return c; } }; },
  /** Opens the A+ page by its address and waits for the title (and for 'ready' unless told otherwise). */
  async open(page, { wait = 'ready', drawn = true, module = null } = {}) {
    await page.goto(`${AP.base}/app/book.html?id=${ABK}&step=11&view=aplus${module ? `&module=${module}` : ''}`, { waitUntil: 'domcontentloaded' });
    if (module) { await AP.edReady(page); return; }   // Part 6: the address of one module's editor
    await AP.title(page, 'A+ Content');
    if (wait) await AP.state(page, wait);
    if (wait === 'ready' && drawn) await AP.drawn(page);
  },
  title: (page, t) => page.waitForFunction((x) => { const h = document.querySelector('[data-step-title]'); return h && h.textContent === x; }, t, { timeout: 8000 }),
  state: (page, s) => page.waitForSelector(`[data-ap-state="${s}"]`, { timeout: 8000 }),
  /** Every picture of the page drawn or failed. */
  drawn: (page) => page.waitForFunction(() => {
    const d = window.kdpBookSteps && window.kdpAplusPage && window.kdpAplusPage._debug();
    if (!d || d.state !== 'ready') return false;
    const ids = d.page.modules.flatMap((m) => m.pics.map((p) => p.id));
    return ids.every((id) => d.drawn[id] === 'ok' || d.drawn[id] === 'failed');
  }, null, { timeout: 15000 }),
  /** Waits until the save line says s ('saved', 'saving', 'error', 'offline'). */
  saved: (page, s = 'saved') => page.waitForSelector(`[data-view-save][data-ap-save="${s}"]`, { timeout: 8000 }),
  dbg: (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.kdpAplusPage._debug()))),
  txt: (page, sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()),
  all: (page, sel) => page.$$eval(sel, (a) => a.map((e) => e.innerText.replace(/\s+/g, ' ').trim())),
  names: (page) => page.$$eval('[data-ap-module] h2', (a) => a.map((e) => e.textContent.replace(/^Module \d\d, /, '').trim())),
  roles: () => globalThis.__store.d.row ? globalThis.__store.d.row.modules.map((m) => m.role) : null,
  status: (page) => page.$eval('[data-step-status]', (e) => e.textContent),
  dialog: (page, name) => page.waitForSelector(`dialog[data-ap-dialog="${name}"][open]`, { timeout: 5000 }),
  gone: (page) => page.waitForFunction(() => !document.querySelector('dialog[data-ap-dialog]'), null, { timeout: 5000 }),
  /** Every write went to book_aplus or book_aplus_history, and every rpc called only reads. */
  allowList(ok, label = '') {
    const st = globalThis.__store, bad = st.writes.filter((w) => !AP.ALLOWED.includes(w.name)), rpc = [...new Set(st.rpcs)].filter((n) => !AP.READS.includes(n));
    return ok(!bad.length && !rpc.length, `write allow-list${label}: only book_aplus and book_aplus_history (${st.writes.length} writes${bad.length ? `, outside: ${bad.map((w) => `${w.method} ${w.name}`).join(', ')}` : ''}; rpcs ${[...new Set(st.rpcs)].join(', ')}${rpc.length ? `; not a read: ${rpc}` : ''})`);
  },
  writes: (name, method) => globalThis.__store.writes.filter((w) => w.name === name && (!method || w.method === method)),
  /** A page row as 0043 keeps it, from the page's own templates (the test book in the browser). */
  reset() { globalThis.__modes = {}; const st = globalThis.__store; st.hook = null; st.writes.length = 0; },

  // ── Part 6: the picture editor (99b) ──
  /** Opens the page (the first visit saves the 5 pictures), lets fn change the saved modules, then opens it again. */
  async prep(page, fn) {
    await AP.open(page);
    await AP.saved(page);
    if (!fn) return;
    fn(globalThis.__store.d.row.modules);
    await AP.open(page);
  },
  /** Opens module n's editor with its card's Edit picture, and waits until it is ready. */
  async edit(page, n = 1) {
    await page.click(`[data-ap-module]:nth-child(${n}) [data-ap-edit]`);
    await AP.edReady(page);
  },
  edReady: (page) => page.waitForSelector('[data-ape][data-ape-state="ready"]', { timeout: 10000 }),
  /** The editor's state: { module, pic, panel, sel, multi, menu, bg, layers, canUndo, canRedo, state }. */
  ed: (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.kdpAplusPage._debug().editor))),
  tool: (page, k) => page.click(`[data-ape-tool="${k}"]`),
  /** A point on a layer's box where that layer is the one on top (its middle may be under an icon or a text). */
  /** Two frames: the selection bar that came or went has resized the board, and 09's ResizeObserver has moved the
      layer boxes (about 53 px), before a box is measured. */
  settle: (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))),
  async at(page, id) { await AP.settle(page); return page.$eval(`[data-hit="${id}"]`, ON_TOP); },
  /** Clicks a layer's box where it is on top (sel: its [data-hit] selector). o: { modifiers: ['Shift'] }, dbl. */
  async pick(page, sel, o = {}) {
    const shift = (o.modifiers || []).includes('Shift'), id = (/data-hit="([^"]+)"/.exec(sel) || [])[1];
    const picked = async () => { const e = await AP.ed(page); return [e.sel, ...e.multi].map(String).includes(id); };
    const before = shift && id ? await picked() : null;
    for (let tries = 0; tries < 2; tries++) {
      await AP.settle(page);
      const p = await page.$eval(sel, ON_TOP);
      if (shift) await page.keyboard.down('Shift');
      if (o.dbl) await page.mouse.dblclick(p.x, p.y); else await page.mouse.click(p.x, p.y);
      if (shift) await page.keyboard.up('Shift');
      // A plain click selects the layer; a Shift-click adds it or takes it away. If neither happened, the box moved
      // under the pointer (counted in __pickRetries for the report): measure again and click once more.
      if (!id || o.dbl || (shift ? (await picked()) !== before : await picked())) return;
      globalThis.__pickRetries = (globalThis.__pickRetries || 0) + 1;
      if (globalThis.__log) globalThis.__log.push(`NOTE pick retried: ${sel} was not picked by the first click`);
    }
  },
  pick2: (page, sel) => AP.pick(page, sel, { dbl: true }),
  /** Selects a layer from its Layers row (a layer under others). */
  async row(page, id) {
    if ((await page.getAttribute('[data-ape-tool="layers"]', 'aria-pressed')) !== 'true') await AP.tool(page, 'layers');
    await page.click(`[data-ape-panel] [data-pick="${id}"]`);
  },
  /** The bar's button names, as a person reads them: the aria-label, else the words ("Opacity 100%" reads "Opacity",
      "Shape: Circle" reads "Shape", "Order ▾" reads "Order"). */
  bar: (page) => page.$$eval('[data-ape-bar] > button, [data-ape-bar] > .cv-shname', (a) => a.map((b) => (b.getAttribute('aria-label') || b.innerText.trim()).replace(/\s*▾$/, '').replace(/ \d+%$/, '').replace(/: .*$/, ''))),
  /** A saved picture of module i (0 first), as the mock holds it. */
  pic: (i) => globalThis.__store.d.row.modules[i].pics[0],
  /** An upload row (0030 cover_assets) for d.uploads. */
  asset: (n, source, name) => ({ id: `e${n}e${n}e${n}e${n}-0000-4000-8000-00000000000${n}`, source, mime: 'image/png', path: `${U}/assets/e${n}.png`, remote: null, width: 600, height: 400,
    bytes: 4000, transparent: false, rights_at: new Date(Date.now() - 86400e3).toISOString(), credit: null, origin_book_id: ABK, name, created_at: new Date(Date.now() - n * 3600e3).toISOString() })
};

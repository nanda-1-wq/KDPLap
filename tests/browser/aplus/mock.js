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
// Part 7 (own pictures): POST cover_assets (0030's checks, the server's rights time, and 0043's cap: at 600 pictures or
// with __modes.assetsFull it answers P0001 "assets_full"), the bucket "covers" (store.files, store.storage: every write
// to it), rowFail and uploadFail (how often), uploadSlow (ms). A save stamps own.no_words_at as aplus_stamp does: the
// time kept for the same picture and file, else the server's. aplus_json's assets hold the rows the modules use.
// Part 8 (Draft A+ words): POST /functions/v1/generate. store.gen keeps every body as it was sent. The answer is
// store.reply (AP.genReply(): generate's shape { stage, roles, angles }), or __modes.genError { status, error, missing? },
// or __modes.genDown (the connection breaks); __modes.genSlow (ms) waits first.
// store.exp and store.fmt (AP.buildBook): export_json and format_json of a book the print engine can build.
// Part 10b: 11 has a book here too, so a test that goes back to 11 never meets "Book not found" by chance: store.d.pub
//   holds the replies of its reads (metadata_json, format_json, cover_json, cover_marks, qc_json), the ready book of
//   publish/mock.js with this book's words. __modes.gone: metadata_json answers null, so 10 and 11 say "Book not found".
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
    calls: [], writes: [], rpcs: [], seq: 0, files: {}, storage: [], exp: null, fmt: null, gen: [], reply: AP.genReply()
  };
  // Part 10b: the ready book of 11 (publish/mock.js): 10 locked, the Print PDF, the EPUB and both cover files current.
  const names = { title: W.title, subtitle: W.subtitle, pen_name: W.pen };
  const record = (id, more) => ({ id, created_at: ago(2), settings_key: 'k', snapshot: { ...names, trim: '6x9', paper: 'white', page_count: 120, layout: 'stack', rev: 4 }, ...more });
  const words11 = (id, src, t) => ({ id, type: 'text', src, text: t, x: 900, y: 100 + id * 60, w: 300, size: 20, color: '#000000' });
  store.d.pub = {
    metadata_json: {
      book: { id: ABK, ...names, series_name: null, series_number: null, pen_name_id: PA },
      metadata: { book_id: ABK, author_first: 'Sam', author_last: 'Rivers', language: 'en', edition: null, contributors: [], description: '<p><b>Study in ten minutes a day.</b></p>', unsourced: [],
        keywords: ['study habits for adults', 'learning while working full time', 'time management for students', 'adult education study skills', 'how to focus when studying', 'spaced repetition', 'night shift study'],
        categories: ['Books › Education & Teaching › Studying & Workbooks › Study Skills'], explicit: false, age_min: null, age_max: null, rights: 'own',
        ai_used: 'yes', ai_text: 'some_extensive', ai_images: 'none', ai_translations: 'none', ai_tools: 'Claude (Anthropic), inside NicheInk', isbn_choice: 'kdp',
        locked_at: ago(1), needs_review: false, review_reasons: [], created_at: ago(5), updated_at: ago(1) },
      print: { trim: '6x9', paper: 'white', isbn: null, pdf: { pages: 120, created_at: ago(2), current: true } },
      ai: { sections: 6, sections_ai: 2, parts_ai: 0, back_cover_ai: false }, missing: []
    },
    format_json: { book: { title: W.title, trim: '6x9' }, settings: {}, key: 'k', changed: false, epub_key: 'e', epub_changed: false, last_pdf: { id: 'e1', created_at: ago(2), page_count: 120 }, last_epub: { id: 'e2', created_at: ago(2), page_count: null } },
    cover_json: {
      book: { ...names }, fmt, key: 'c', assets: [], blurb: null, my_layouts: [],
      design: { fmt, bg: '#FFFFFF', rev: 4, layers: [words11(1, 'title', W.title), words11(2, 'subtitle', W.subtitle), words11(3, 'pen', W.pen)] },
      last: { print: record('c1', { page_count: 120, width_in: 12.52, height_in: 9.25, spine_in: 0.27 }), image: null, kindle: record('c2') }
    },
    cover_marks: [{ book_id: ABK, pdf_current: true, print_at: ago(2), print_changed: false, image_at: null, image_changed: null, kindle_at: ago(2), kindle_changed: false, thumb: null }],
    qc_json: {
      book: { id: ABK, title: W.title, subtitle: W.subtitle }, dismissed: [], last_run: null,
      data: { chapters: CHAPTERS.map((t, i) => ({ id: uid('c', i + 1), kind: 'chapter', title: t, needs_review: false,
        sections: [{ id: uid('a', i + 1), title: `Section ${i + 1}.1`, status: 'final', needs_review: false, version: { id: uid('b', i + 1), version_no: 1, content: `Plain words of section ${i + 1}.1.` } }] })) }
    }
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
  /** The picture files a page uses: own pictures and picture layers (0043 aplus_json). */
  const used = (modules) => new Set((modules || []).flatMap((m) => m.pics).flatMap((p) => [p.own && p.own.asset, ...p.layers.map((l) => l.asset)]).filter(Boolean));
  /** 0043 aplus_stamp: "no words" keeps its first time for the same picture and file; a new tick gets the server's. */
  const stampOwn = (next, old) => {
    const was = new Map((old || []).flatMap((m) => m.pics).filter((p) => p.own && p.own.no_words_at).map((p) => [`${p.id}|${p.own.asset}`, p.own.no_words_at]));
    for (const p of next.flatMap((m) => m.pics)) if (p.own && p.own.no_words_at) p.own.no_words_at = was.get(`${p.id}|${p.own.asset}`) || stamp();
    // 0044: a picture layer's tick, by its picture, the layer and the layer's file
    const ticks = (mods) => (mods || []).flatMap((m) => m.pics).flatMap((p) => p.layers.filter((l) => l.no_words_at).map((l) => [`${p.id}|${l.id}|${l.asset}`, l]));
    const had = new Map(ticks(old).map(([k, l]) => [k, l.no_words_at]));
    for (const [k, l] of ticks(next)) l.no_words_at = had.get(k) || stamp();
    return next;
  };
  const badAsset = (p) => (!['upload', 'pdf', 'book'].includes(p.source) ? 'source' : !['image/jpeg', 'image/png'].includes(p.mime) ? 'mime'
    : !new RegExp(`^${U}/assets/${p.id}\\.(jpg|png)$`).test(p.path || '') ? 'path' : !(p.bytes > 0 && p.bytes <= 10485760) ? 'bytes'
      : !(p.width >= 1 && p.width <= 12000 && p.height >= 1 && p.height <= 12000) ? 'size' : (p.source !== 'book' && !p.rights_at) ? 'rights' : p.credit ? 'credit' : null);
  const aplusJson = () => {
    const d = store.d;
    const ids = used(d.row && d.row.modules), have = new Set(d.assets.map((a) => a.id));
    const assets = d.assets.concat(d.uploads.filter((a) => ids.has(a.id) && !have.has(a.id)));
    return {
      book: copy(d.book),
      aplus: d.row && { book_id: ABK, modules: copy(d.row.modules), marks: copy(d.row.marks), rev: d.row.rev, created_at: d.row.created_at, updated_at: d.row.updated_at },
      history: d.history.slice().sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).map((h) => ({ id: h.id, reason: h.reason, created_at: h.created_at })),
      positioning: copy(d.positioning), chapters: copy(d.chapters), competitors: copy(d.competitors), cover: copy(d.cover), assets: copy(assets),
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
      if (b.modules) row.modules = stampOwn(copy(b.modules), row.modules);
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
    // Part 7: a new picture row, and the bucket.
    if (path === '/rest/v1/cover_assets' && method === 'POST') {
      const p = body();
      if (times('rowFail')) return json(r, 500, { message: 'mock: asset row down' });
      if (mode('assetsFull') || (store.d.pictures == null ? store.d.uploads.length : store.d.pictures) >= 600) return json(r, 400, { code: 'P0001', message: 'assets_full', details: null, hint: null });
      const bad = badAsset(p);
      if (bad) return json(r, 400, { code: '23514', message: `mock: cover_assets check: ${bad}` });
      const row = Object.assign({ remote: null, credit: null, name: null }, p, { rights_at: p.rights_at ? stamp() : null, created_at: stamp() });
      store.d.uploads.unshift(row);
      if (store.d.pictures != null) store.d.pictures += 1;
      return json(r, 201, [copy(row)]);
    }
    const put = path.match(/^\/storage\/v1\/object\/covers\/(.+)$/);
    if (put && method === 'POST') {
      const key = decodeURIComponent(put[1]);
      store.storage.push({ method, name: key });
      if (mode('uploadSlow')) await page.waitForTimeout(mode('uploadSlow'));
      if (times('uploadFail')) return json(r, 500, { statusCode: '500', error: 'mock', message: 'mock: storage down' });
      // supabase-js sends a Blob as multipart form data: the part with a file name is the file (as cover/mock.js).
      const buf = req.postDataBuffer(), bd = '--' + ((req.headers()['content-type'] || '').match(/boundary=([^;]+)/) || [])[1];
      let at = buf.indexOf(bd), got = null;
      while (at >= 0) {
        const next = buf.indexOf(bd, at + bd.length);
        if (next < 0) break;
        const part = buf.subarray(at + bd.length + 2, next - 2), he = part.indexOf('\r\n\r\n'), head = part.subarray(0, he).toString('latin1');
        if (/filename=/.test(head)) got = { type: ((head.match(/content-type:\s*([^\r\n;]+)/i) || [])[1] || '').trim(), buf: part.subarray(he + 4) };
        at = next;
      }
      if (!got) return json(r, 400, { statusCode: '400', error: 'mock', message: 'no file part' });
      if (!key.startsWith(`${U}/assets/`)) return json(r, 403, { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' });
      store.files[key] = got;
      return json(r, 200, { Key: `covers/${key}`, Id: uid('f', ++store.seq) });
    }
    if (path === '/storage/v1/object/covers' && method === 'DELETE') {
      const list = (body() || {}).prefixes || [];
      for (const n of list) { store.storage.push({ method, name: n }); delete store.files[n]; }
      return json(r, 200, list.map((n) => ({ name: n })));
    }
    if (path === '/rest/v1/rpc/export_json' && store.exp) return json(r, 200, copy(store.exp));
    if (path === '/rest/v1/rpc/format_json' && store.fmt) return json(r, 200, copy(store.fmt));
    // Part 10b: 10's description is kept as a version already, so leaving 10 writes nothing.
    if (path === '/rest/v1/book_description_versions' && method === 'GET') return json(r, 200, [{ id: uid('e', 1), book_id: ABK, body: store.d.pub.metadata_json.metadata.description, source: 'manual', created_at: ago(1) }]);
    // Part 10b: the reads of 11 (and of 10).
    if (path.startsWith('/rest/v1/rpc/') && store.d.pub[name]) {
      if (body().p_book_id !== ABK || (name === 'metadata_json' && mode('gone'))) return json(r, 200, null);
      const reply = copy(store.d.pub[name]);
      return json(r, 200, Array.isArray(reply) ? reply : { ...reply, now: new Date().toISOString() });
    }
    const file = method === 'GET' && path.match(/^\/storage\/v1\/object\/(?:authenticated\/)?covers\/(.+)$/);
    if (file) {
      if (mode('picDown')) return json(r, 500, { statusCode: '500', error: 'mock', message: 'mock: storage down' });
      const kept = store.files[decodeURIComponent(file[1])];
      if (kept) return r.fulfill({ status: 200, contentType: kept.type, headers: cors, body: kept.buf });
      // A real PNG of the app (no Buffer in run-code): 08's style picture stands in for the cover's photo.
      return r.fulfill({ status: 200, contentType: 'image/png', headers: cors, path: `${CACHE}/../../../app/format/style-classic.png` });
    }
    if (path.startsWith('/rest/v1/') && method === 'GET') return json(r, 200, one ? null : []);
    if (path.startsWith('/rest/v1/rpc/')) return json(r, 200, null);
    // Part 8: the one AI call (the reply is generate's, lib/aplus_ai.ts AplusWords with its stage).
    if (path === '/functions/v1/generate' && method === 'POST') {
      store.gen.push(body());
      if (mode('genSlow')) await page.waitForTimeout(mode('genSlow'));
      if (mode('genDown')) return r.abort('failed');
      const e = mode('genError');
      if (e) return json(r, e.status, Object.assign({ error: e.error }, e.missing ? { missing: e.missing } : {}));
      return json(r, 200, copy(store.reply));
    }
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
  // Part 10: every Blob the page makes a link for, so a test can read the zip (fixture-zip.js).
  await ctx.addInitScript(() => {
    if (window.__blobs) return;
    window.__blobs = [];
    const make = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b) => { if (b instanceof Blob && b.type === 'application/zip') window.__blobs.push(b); return make(b); };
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
  READS: ['aplus_json', 'outline_json', 'book_parts_json', 'pdf_marks', 'cover_marks', 'qc_mark', 'metadata_json', 'format_json', 'cover_json', 'qc_json', 'export_json'],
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
  /** Every picture of the page drawn, failed, or gone from Uploads (Part 7: "Picture missing"). */
  drawn: (page) => page.waitForFunction(() => {
    const d = window.kdpBookSteps && window.kdpAplusPage && window.kdpAplusPage._debug();
    if (!d || d.state !== 'ready') return false;
    const ids = d.page.modules.flatMap((m) => m.pics.map((p) => p.id));
    return ids.every((id) => ['ok', 'failed', 'gone'].includes(d.drawn[id]));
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
  /** Every write went to an allowed table (cover_assets, Part 7: inserts only), every file to the user's own folder, and
      every rpc called only reads. */
  allowList(ok, label = '') {
    const st = globalThis.__store, rpc = [...new Set(st.rpcs)].filter((n) => !AP.READS.includes(n));
    const bad = st.writes.filter((w) => !AP.ALLOWED.includes(w.name) || (w.name === 'cover_assets' && w.method !== 'POST'))
      .concat(st.storage.filter((w) => !w.name.startsWith(`${U}/assets/`)));
    return ok(!bad.length && !rpc.length, `write allow-list${label}: only ${AP.ALLOWED.join(', ')} (${st.writes.length} writes, ${st.storage.length} file calls${bad.length ? `, outside: ${bad.map((w) => `${w.method} ${w.name}`).join(', ')}` : ''}; rpcs ${[...new Set(st.rpcs)].join(', ')}${rpc.length ? `; not a read: ${rpc}` : ''})`);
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
  // ── Part 7: own pictures (99e cards 13 to 18) ──
  /** Opens module n's Change picture (tab: 'book' or 'own'). */
  async change(page, n = 1, tab = 'own') {
    await page.click(`[data-ap-module]:nth-child(${n}) [data-ap-change]`);
    await AP.dialog(page, 'change');
    if (tab === 'own') await page.click('[data-apc-tab="own"]');
  },
  /** Gives a file input a picture drawn in the page: a w × h picture, left half blue, right half yellow. raw: other
      bytes (a wrong kind), pad: that many bytes more. */
  give: (page, sel, o) => page.evaluate(async ({ sel, o }) => {
    let blob;
    if (o.raw) blob = new Blob([o.raw], { type: 'text/plain' });
    else {
      const c = document.createElement('canvas'); c.width = o.w; c.height = o.h;
      const g = c.getContext('2d');
      g.fillStyle = '#2255AA'; g.fillRect(0, 0, o.w, o.h); g.fillStyle = '#FFD966'; g.fillRect(o.w / 2, 0, o.w, o.h);
      if (o.clear) g.clearRect(0, 0, o.w, o.h / 4);
      blob = await new Promise((f) => c.toBlob(f, o.type || 'image/jpeg', 0.9));
    }
    if (o.pad) blob = new Blob([blob, new Uint8Array(o.pad)], { type: blob.type });
    const dt = new DataTransfer(); dt.items.add(new File([blob], o.name || 'my-desk-photo.jpg', { type: blob.type }));
    const i = document.querySelector(sel); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true }));
  }, { sel, o }),
  /** The two ticks of the dialog. */
  async ticks(page) { await page.check('[data-apc-rights]'); await page.check('[data-apc-nowords]'); },
  step: (page, s) => page.waitForSelector(`[data-apc][data-apc-step="${s}"]`, { timeout: 8000 }),
  /** A book the print engine can build (as publish/fixture-build.js): an introduction, 5 chapters of 3 sections, a conclusion. */
  buildBook() {
    const st = globalThis.__store, id = (a, n) => `${a}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`, day = (n) => new Date(Date.now() - n * 86400e3).toISOString();
    let seq = 100;
    const words = (n) => Array.from({ length: n }, (_, i) => ['study', 'small', 'daily', 'habit', 'focus', 'review', 'quiet', 'notes'][i % 8]).join(' ');
    const sec = (position, title) => { const content = Array.from({ length: 5 }, () => `${words(130)}.`).join('\n\n'); return { id: id('a', ++seq), position, title, status: 'final', needs_review: false, ai: 'draft', unsaved: false, run: null, word_target: 300,
      version: { id: id('b', seq), version_no: 1, content, partial: false, word_count: 650, source: 'manual', label: null, created_at: day(3) } }; };
    const chap = (position, kind, title, sections) => ({ id: id('c', ++seq), position, kind, title, objective: null, needs_review: false, sections });
    const b = st.d.book;
    st.exp = { book: { id: ABK, title: b.title, subtitle: b.subtitle, pen_name: b.pen_name, bio: b.bio_text, trim: '6x9', status: 'in_progress', updated_at: day(1) },
      known: { brief: { topic_text: 'Study habits', target_reader: 'Busy adults', reader_problem: 'No time', promise_draft: 'Study in ten minutes a day', trim_size: '6x9' } },
      chapters: [chap(0, 'intro', 'Introduction', [sec(1, '')]), ...['The Ten-Minute Block', 'Reviews That Stick', 'Your Energy Map'].map((t, i) => chap(i + 1, 'chapter', t, [1, 2].map((n) => sec(n, `${t} part ${n}`)))), chap(4, 'conclusion', 'Conclusion', [sec(1, '')])], book_parts: [] };
    st.fmt = { book: { id: ABK, title: b.title, subtitle: b.subtitle, pen_name_id: PA, pen_name: b.pen_name, trim: '6x9' }, book_parts: [], key: '1'.repeat(32), epub_key: '2'.repeat(32), last_pdf: null, last_epub: null, now: day(0),
      settings: { book_id: ABK, style: 'classic', parts: { title: true, copyright: true, contents: true, intro: true, conclusion: true }, contents_sections: false, chapter_label: 'chapter',
        drop_cap: false, recto_start: true, running_header: true, header_title: null, paper: 'white', isbn: null, created_at: day(5), updated_at: day(5) } };
  },
  // ── Part 8: Draft A+ words ──
  /** An answer in generate's shape for the test book (6 chapters). "80%" and "3 in 4" have no source: the server marked
      them (unsourced), and it named one idea the book does not have (angles). */
  genReply() {
    const role = (o) => Object.assign({ headline: null, line: null, items: [], alt: null, prompt: null, unsourced: [] }, o);
    return { stage: 'aplus_words', roles: {
      promise: role({ headline: 'Ten Minutes Is Enough', line: 'Small habits you can start tonight, even after a full shift.', alt: 'The book cover beside the words Ten Minutes Is Enough', prompt: 'A calm desk at night with an open notebook and a small clock, soft lamp light. No text, no letters, no logos.' }),
      method: role({ headline: 'The Micro Study Method', line: 'Readers keep 80% more with short reviews.', items: [{ title: 'Pick One Small Block', line: 'Ten minutes you can keep.' }, { title: 'Review in Short Sessions', line: 'Spaced over days.' }, { title: 'Study at Your Best Time', line: 'Match it to your energy.' }],
        alt: 'Three cards: pick a block, review, study at your best time', prompt: 'Three simple flat icons on a cream background: a clock, two arrows, a small sun. No text, no letters, no logos.', unsourced: ['Readers keep 80% more with short reviews.'] }),
      benefits: role({ headline: 'What This Book Helps You Do', items: [{ title: 'Start Tonight', line: 'No all-night sessions.' }, { title: 'Remember More', line: 'It works for 3 in 4 readers.' }, { title: 'Fit It Around Work', line: 'A routine for busy weeks.' }, { title: 'Learn Without Guilt', line: null }],
        alt: 'Four tiles: start tonight, remember more, fit it around work, learn without guilt', prompt: 'Four soft glowing circles in a row on a dark background. No text, no letters, no logos.', unsourced: ['It works for 3 in 4 readers.'] }),
      inside: role({ headline: 'What’s Inside the Book', line: 'Tools you can use the same day.', items: [{ chapter: 1, line: 'Choose a block you can keep.' }, { chapter: 2, line: 'Spaced reviews in ten minutes.' }, { chapter: 3, line: 'Find the hour that suits you.' }, { chapter: 6, line: 'Keep it for good.' }],
        alt: 'Four cards naming four chapters of the book', prompt: 'An open book on a cream table seen from above, a pencil beside it. No text, no letters, no logos.' }),
      change: role({ headline: 'Small Habits. Real Progress.', line: 'One small step at a time, built around a full workday.', alt: 'The book as a paperback, on a tablet and on a phone', prompt: 'An adult reading a small book on a quiet train at sunset, seen from behind. No text, no letters, no logos.' })
    }, angles: ['A morning routine before work'] };
  },
  /** Presses Draft A+ words. wait: 'result', 'error', 'working' or null. */
  async draft(page, wait = 'result') {
    await page.click('[data-ap-draft]');
    if (wait) await page.waitForSelector({ result: '[data-ap-draft-result]', error: '[data-ap-draft-error]', working: '[data-ap-drafting]' }[wait], { timeout: 8000 });
  },
  /** Presses Use these and waits until the new words are on the page and saved. */
  async useWords(page) {
    await page.click('[data-ap-draft-use]');
    await page.waitForSelector('[data-ap-draft-done]', { timeout: 8000 });
    await AP.saved(page);
    await AP.drawn(page);
  },
  /** The texts of a saved picture, one string. */
  words: (i) => globalThis.__store.d.row.modules[i].pics[0].layers.filter((l) => l.type === 'text').map((l) => l.text).join(' | '),
  /** What the 5 saved pictures are, to compare before and after. */
  pageJson: () => JSON.stringify(globalThis.__store.d.row.modules),
  /** Every generate body is exactly { stage: 'aplus_words', bookId }, and there were n calls. */
  gens(ok, n, label) {
    const g = globalThis.__store.gen, one = JSON.stringify({ stage: 'aplus_words', bookId: ABK });
    return ok(g.length === n && g.every((b) => JSON.stringify(b) === one), `${label}: ${n} generate call${n === 1 ? '' : 's'}, each exactly { stage, bookId } (${g.length}: ${[...new Set(g.map((b) => JSON.stringify(b)))].join(' ; ')})`);
  },
  // ── Part 9: the other modules (99e cards 15 and 16) ──
  /** A stored module (0044's shape) with empty pictures. o: more keys of the module; pics: more keys of each picture. */
  mod(type, n, o = {}, pics = []) {
    const many = type === 'three_images', count = type === 'standard_text' ? 0 : many ? 3 : 1;
    return Object.assign({ id: `mod-${n}`, type, role: null, text: { heading: '', body: '' },
      pics: Array.from({ length: count }, (_, j) => Object.assign({ id: `pic-${n}-${j + 1}`, bg: '#FFFFFF', layers: [], made: null, own: null, alt: '', prompt: '' }, many ? { text: { heading: '', body: '' } } : {}, pics[j])) },
    type === 'image_overlay' ? { look: 'dark' } : {}, o);
  },
  /** A shape layer that fills a w × h picture: a picture with something on it. */
  fill: (w, h, color = '#335577') => ({ id: 1, type: 'shape', kind: 'rect', x: 0, y: 0, w, h, fill: color, rot: 0, op: 100 }),
  /** Opens the page with these modules in place of the story pictures. */
  async mods(page, list) {
    await AP.prep(page, (m) => { m.splice(0, m.length, ...list); });
    globalThis.__store.writes.length = 0;
  },
  /** Opens Add module and presses the Add of one of KDP's modules. look: 'dark' or 'light' for the overlay. */
  async addType(page, type, look) {
    await page.click('[data-ap-add]');
    await AP.dialog(page, 'add');
    await page.click(`[data-ap-add-type="${type}"]${look ? `[data-ap-add-look="${look}"]` : ''}`);
    await AP.gone(page);
    await AP.saved(page);
  },
  /** The database's answer on the saved page (kdpAplus.model.pageOk, the same as 0044's aplus_modules_ok). */
  storedOk: (page) => page.evaluate((m) => window.kdpAplus.model.pageOk(m), globalThis.__store.d.row.modules),

  // ── Part 10: the rules card and Download (99; 99d cards 8 and 9) ──
  /** The rows with something to say, as drawn: [kind, rule title, words, link, button]. */
  found: (page) => page.$$eval('[data-ap-found] > li', (a) => a.map((e) => { const t = (s) => { const x = e.querySelector(s); return x ? x.textContent.trim() : ''; }; return [e.dataset.apKind, t('.ap-rule-t'), t('.ap-rule-w'), t('[data-ap-go]'), t('[data-ap-mark], [data-ap-unmark]')]; })),
  verdict: (page) => page.$eval('[data-ap-verdict]', (e) => `${e.dataset.level}: ${e.textContent.trim()}`).catch(() => ''),
  /** Waits until the rules card's head says t. */
  verdictIs: (page, t) => page.waitForFunction((x) => { const e = document.querySelector('[data-ap-verdict]'); return e && e.textContent.trim() === x; }, t, { timeout: 5000 }),
  /** The focus, as the data- attribute and its value (or the id, or the tag). */
  focused: (page) => page.evaluate(() => { const a = document.activeElement, d = [...a.attributes].find((x) => /^data-(ap|step)/.test(x.name)); return d ? `${d.name}${d.value ? `=${d.value}` : ''}` : a.id || a.tagName; }),
  /** A picture with something on it and an alt text: no rule has anything to say about it. */
  good: (w, h, more) => Object.assign({ bg: '#FFFFFF', layers: [AP.fill(w, h)], alt: 'A plain blue square' }, more),
  /** The Download card: its state, the button, why it is off, the links. */
  dl: (page) => page.evaluate(() => {
    const c = document.querySelector('[data-ap-dl]'), b = c.querySelector('[data-ap-dl-start]'), w = c.querySelector('#ap-dl-wait'), x = c.querySelector('[data-ap-dl-box]');
    const t = (e) => (e ? e.innerText.replace(/\s+/g, ' ').trim() : '');
    return { state: c.dataset.apDl, button: t(b), on: !!b && b.getAttribute('aria-disabled') !== 'true', wait: t(w), links: [...c.querySelectorAll('.ap-dl-links button')].map((e) => e.firstChild.textContent), files: [...c.querySelectorAll('.ap-dl-files li')].map(t), box: t(x), buttons: [...c.querySelectorAll('button')].map(t) };
  }),
  /** The zip waits before a file (kdpAplus.download.test.hold), until release. */
  hold: (page, id) => page.evaluate((id) => { window.__held = null; window.kdpAplus.download.test.hold = (f) => (f === id ? new Promise((r) => { window.__held = f; window.__rel = r; }) : null); }, id),
  held: (page, id) => page.waitForFunction((id) => window.__held === id, id, { timeout: 15000 }),
  release: (page) => page.evaluate(() => { window.kdpAplus.download.test.hold = null; if (window.__rel) window.__rel(); }),
  zipEnd: (page, s) => page.waitForSelector(`[data-ap-dl="${s}"]`, { timeout: 20000 }),

  /** What the A+ rules find for the page as it is (rule names of module i, 0 first). */
  rules: (page, i) => page.evaluate((n) => window.kdpAplusPage._debug().findings.filter((f) => f.module === window.kdpAplusPage._debug().page.modules[n].id).map((f) => f.rule), i),
  /** An upload row (0030 cover_assets) for d.uploads. */
  asset: (n, source, name) => ({ id: `e${n}e${n}e${n}e${n}-0000-4000-8000-00000000000${n}`, source, mime: 'image/png', path: `${U}/assets/e${n}.png`, remote: null, width: 600, height: 400,
    bytes: 4000, transparent: false, rights_at: new Date(Date.now() - 86400e3).toISOString(), credit: null, origin_book_id: ABK, name, created_at: new Date(Date.now() - n * 3600e3).toISOString() })
};

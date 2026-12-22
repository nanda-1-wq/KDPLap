// Mock for the publish suite (11 Publish, v3 stage 2 Part 4). Nothing reaches Supabase.
// The book is the one of design 98, with the replies in the shape of tests/publish-rules.test.js (its ready()):
//   GET books (the getBook row), rpc metadata_json (0042), format_json (0035), cover_json and cover_marks (0030),
//   qc_json and qc_mark (0028). store.d holds them, so a test changes one value and opens the page again.
// __modes: slow (ms, every read of 11), fail (the name of one read that answers 500: books, metadata_json, format_json,
//   cover_json, cover_marks, qc_json), failTimes (how often fail answers 500; none: always), gone (metadata_json answers
//   null), patchSlow (ms, book_metadata PATCH), okFail (Part 5b: the qc_dismissed insert of Mark as OK answers 500),
//   okLimit (the same insert answers as 0028 does at 500 marks).
// Part 5b: POST qc_dismissed (kdp.dismissQcIssue) adds the row to store.d.qc.dismissed, so the next qc_json has it;
//   POST book_description_versions answers the version 10 keeps when it is left.
// store.calls: every request; store.writes: every write. 08, 09 and 07 have their own suites: this one opens 08 and 09
// only for the files the zip must equal (t-zip-same); t-rail draws 09 as a stub, t-kit 08.
// Part 6 (the zip; BUILD.book in fixture-build.js makes the book one that builds): rpc export_json (store.exp), cover_key,
//   epub_marks, the picture files (store.files), the 08 and 09 records (book_exports, cover_exports, which become the
//   book's last records, and My layouts), and the pinned files of the page engine and the cover fonts (tests/browser/.cache).
//   store.now pins the server time. store.hook(name): called before each read answers, to change the book meanwhile.
//   Every Blob the page makes a link for is in window.__blobs.
// Part 7: rpc complete_book, with the rule and the first reason of 0026 (P0001, message, details), in store.writes. It calls
//   store.hook('complete_book') first, so a test can be the other tab. __modes: finishSlow (ms), finishFail (how often it
//   answers 500), finishLost (how often the book is completed but the reply never comes). A books PATCH that reopens clears
//   completed_at (the books guard of 0026).
// v3 stage 3 Part 10 (99d card 19): rpc aplus_json, the A+ card's own read, once each time 11 opens. store.d.aplus is the
//   page row ({ modules, marks, rev }) or null. __modes: fail 'aplus_json', aplusSlow (ms).
const U = '00000000-0000-4000-8000-000000000001';
const PA = 'aaaaaaaa-0000-4000-8000-00000000000a';
const PBK = 'e1e1e1e1-0000-4000-8000-000000000001';   // the book of design 98

async function setup(page) {
  const ctx = page.context();
  await ctx.unrouteAll();
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const now = () => new Date().toISOString();
  const ago = (d) => new Date(Date.now() - d * 86400e3).toISOString();
  const words = { title: 'Micro Study Habits for Busy Adult Learners', subtitle: 'Ten-minute routines that fit a full workday', pen_name: 'Adnan Haroun' };
  const fmt = { trim: '6x9', pages: 48, paper: 'white' };
  const record = (id, more) => ({ id, created_at: ago(2), settings_key: 'k', snapshot: { ...words, trim: '6x9', paper: 'white', page_count: 48, layout: 'stack', rev: 7 }, ...more });
  const layer = (id, src, text) => ({ id, type: 'text', src, text, x: 900, y: 100 + id * 60, w: 300, size: 20, color: '#000000' });
  const uid = (a, n) => `${a}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const store = globalThis.__store = {
    d: {
      book: { id: PBK, title: words.title, subtitle: words.subtitle, status: 'in_progress', completed_at: null, current_step: 10, updated_at: ago(1), outline_approved_at: ago(30) },
      book10: { id: PBK, ...words, series_name: null, series_number: null, pen_name_id: PA },
      meta: {   // the book_metadata row, or null (10 was never opened)
        book_id: PBK, author_first: 'Adnan', author_last: 'Haroun', language: 'en', edition: null, contributors: [],
        description: '<p><b>Study in ten minutes a day.</b></p><p>You want to learn, but work takes the hours.</p>', unsourced: [],
        keywords: ['study habits for adults', 'learning while working full time', 'time management for students', 'adult education study skills', 'how to focus when studying', 'spaced repetition', 'night shift study'],
        categories: ['Books › Education & Teaching › Studying & Workbooks › Study Skills'], explicit: false, age_min: null, age_max: null, rights: 'own',
        ai_used: 'yes', ai_text: 'some_extensive', ai_images: 'none', ai_translations: 'none', ai_tools: 'Claude (Anthropic), inside NicheInk', isbn_choice: 'kdp',
        locked_at: ago(1), needs_review: false, review_reasons: [], created_at: ago(5), updated_at: ago(1)
      },
      missing: [],
      print: { trim: '6x9', paper: 'white', isbn: null, pdf: { pages: 48, created_at: ago(2), current: true } },
      format: { book: { title: words.title, trim: '6x9' }, settings: {}, key: 'k', changed: false, epub_key: 'e', epub_changed: false, last_pdf: { id: 'e1', created_at: ago(2), page_count: 48 }, last_epub: { id: 'e2', created_at: ago(2), page_count: null } },
      cover: {
        book: { ...words }, fmt, key: 'c', assets: [], blurb: null, my_layouts: [],
        design: { fmt, bg: '#FFFFFF', rev: 7, layers: [layer(1, 'title', words.title), layer(2, 'subtitle', words.subtitle), layer(3, 'pen', words.pen_name)] },
        last: { print: record('c1', { page_count: 48, width_in: 12.358, height_in: 9.25, spine_in: 0.108 }), image: null, kindle: record('c2') }
      },
      marks: { book_id: PBK, pdf_current: true, print_at: ago(2), print_changed: false, image_at: null, image_changed: null, kindle_at: ago(2), kindle_changed: false, thumb: null },
      qc: {
        book: { id: PBK, title: words.title, subtitle: words.subtitle },
        data: { chapters: [1, 2].map((n) => ({ id: uid('c', n), kind: 'chapter', title: `Chapter title ${n}`, needs_review: false,
          sections: [1, 2].map((i) => ({ id: uid('a', n * 10 + i), title: `Section title ${n}.${i}`, status: 'final', needs_review: false, version: { id: uid('b', n * 10 + i), version_no: 1, content: `Plain words of section ${n}.${i}.` } })) })) },
        dismissed: [], last_run: null
      }
    },
    calls: [], writes: []
  };
  store.d.aplus = null;
  store.aplusReply = () => ({ book: { id: PBK, title: words.title, subtitle: words.subtitle, pen_name_id: PA, pen_name: words.pen_name, bio_text: null },
    aplus: store.d.aplus && { book_id: PBK, marks: [], rev: 1, created_at: ago(1), updated_at: ago(1), ...store.d.aplus },
    history: [], positioning: null, chapters: [], competitors: [], cover: null, assets: [], pictures: 0, now: now() });
  globalThis.__modes = globalThis.__modes || {};
  const mode = (k) => globalThis.__modes[k];
  const cors = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' };
  const json = (r, status, body) => r.fulfill({ status, contentType: 'application/json', headers: cors, body: body === undefined ? '' : JSON.stringify(body) });
  const mark10 = () => { const m = store.d.meta; return m && { locked_at: m.locked_at, needs_review: m.needs_review, review_reasons: copy(m.review_reasons), updated_at: m.updated_at }; };
  const bookRow = () => ({
    ...copy(store.d.book), topic_id: null, pen_name_id: PA, series_name: null, series_number: null, title_needs_review: false, title_examples: [],
    pen_names: { id: PA, name: store.d.book10.pen_name, voice: {} }, topics: null,
    book_briefs: { topic_text: 'Study habits for adults', target_reader: 'Busy adults who study around a full-time job.', reader_problem: 'No time to study.', promise_draft: 'Study in ten minutes a day.', book_type: 'how_to', book_type_label: null,
      trim_size: '6x9', length_range: null, target_words: 20000, chapter_count: 7, options: {}, updated_at: ago(9) },
    competitors: [{ count: 3 }], real_sources: [{ count: 2 }], chapters: [{ count: 2 }], review_chapters: [{ count: 0 }],
    positioning: { one_sentence: 'Study habits for busy adults.', reader_promise: 'Ten minutes a day.', approach: null, lacks: null, selling_points: [], focus_tags: [], drift_flags: [], drift_checked_at: null, locked_at: ago(8), updated_at: ago(8) },
    book_metadata: mark10()
  });
  const replies = {
    metadata_json: () => (mode('gone') ? null : { book: store.d.book10, metadata: store.d.meta, print: store.d.print, ai: { sections: 4, sections_ai: 2, parts_ai: 0, back_cover_ai: false }, missing: store.d.missing, now: now() }),
    format_json: () => ({ ...store.d.format, now: store.now || now() }),
    cover_json: () => ({ ...store.d.cover, now: store.now || now() }),
    export_json: () => (store.exp ? { ...store.exp, now: store.now } : null),
    cover_key: () => store.d.cover.key,
    epub_marks: () => [],
    cover_marks: () => (store.d.marks ? [store.d.marks] : []),
    qc_json: () => store.d.qc,
    qc_mark: () => [],
    // What 05, 06 and 08 read when the page loads, for their own rows in the sidebar. outline_json (0016) is made from
    // the chapters of qc_json, so 06's mark follows the same sections as 11 (all Final: 06 done).
    outline_json: () => store.d.qc.data.chapters.map((c, ci) => ({
      id: c.id, position: ci + 1, kind: c.kind, title: c.title, objective: null, needs_review: c.needs_review, include_examples: true, include_exercise: true, unsourced: [],
      sections: c.sections.map((s, si) => ({ id: s.id, position: si + 1, title: s.title, word_target: 500, status: s.status, needs_review: s.needs_review,
        current_version_id: s.version ? s.version.id : null, has_writing: !!s.version, words: s.version ? s.version.content.split(/\s+/).length : 0, version_at: s.version ? ago(3) : null,
        has_draft: false, draft_words: null, draft_at: null }))
    })),
    book_parts_json: () => ({ parts: [], also_by: [], candidates: [], now: now() }),
    pdf_marks: () => (store.d.format.last_pdf ? [{ book_id: PBK, exported_at: store.d.format.last_pdf.created_at, page_count: 48, changed: !!store.d.format.changed }] : [])
  };
  const OF_11 = ['metadata_json', 'format_json', 'cover_json', 'cover_marks', 'qc_json'];

  await ctx.route('https://hmtxnbgfzwqawfulwwrg.supabase.co/**', async (r) => {
    try { return await handle(r); } catch (e) { store.calls.push('ERR ' + e.message); return r.fulfill({ status: 599, body: String(e) }).catch(() => {}); }
  });
  async function handle(r) {
    const req = r.request(), method = req.method();
    const path = req.url().replace(/^https:\/\/[^/]+/, '').split('?')[0], query = req.url().split('?')[1] || '';
    const one = /vnd\.pgrst\.object/.test(req.headers()['accept'] || '');
    const body = () => JSON.parse(req.postData() || 'null');
    const name = path.replace(/^\/rest\/v1\/(rpc\/)?/, '');
    if (method === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    store.calls.push(`${method} ${name}`);
    const down = () => {
      if (mode('fail') !== name) return false;
      if (mode('failTimes') === undefined) return true;
      if (mode('failTimes') < 1) return false;
      globalThis.__modes.failTimes--;
      return true;
    };
    // v3 stage 3 Part 10: the A+ card's own read (0043 aplus_json). store.d.aplus: the row, or null before the first visit.
    if (path === '/rest/v1/rpc/aplus_json' && method === 'POST') {
      if (mode('aplusSlow')) await page.waitForTimeout(mode('aplusSlow'));
      if (down()) return json(r, 500, { message: 'mock: aplus_json down' });
      if (store.hook) await store.hook(name);
      return json(r, 200, copy(store.aplusReply()));
    }
    if (path === '/rest/v1/books' && method === 'GET') {
      if (down()) return json(r, 500, { message: 'mock: books down' });
      const mine = decodeURIComponent(query).includes(`id=eq.${PBK}`);
      return json(r, 200, one ? (mine ? bookRow() : null) : (mine ? [bookRow()] : []));
    }
    if (replies[name] && method === 'POST') {
      if (mode('slow') && OF_11.includes(name)) await page.waitForTimeout(mode('slow'));
      if (down()) return json(r, 500, { message: `mock: ${name} down` });
      const b = body();
      if (b.p_book_id !== PBK) { store.calls.push(`ERR ${name} without the book`); return json(r, 200, null); }
      if (store.hook) await store.hook(name);
      return json(r, 200, copy(replies[name]()));
    }
    const file = method === 'GET' && store.files && path.match(/^\/storage\/v1\/object\/(?:authenticated\/)?covers\/(.+)$/);
    if (file && store.files[decodeURIComponent(file[1])]) {
      if (mode('pictureDown')) return json(r, 500, { statusCode: '500', error: 'mock', message: 'mock: storage down' });
      return r.fulfill({ status: 200, contentType: 'image/jpeg', headers: cors, body: globalThis.__pics[store.files[decodeURIComponent(file[1])]] });
    }
    if (path === '/storage/v1/object/list/covers' && method === 'POST') return json(r, 200, []);   // 09's sweep for old files: there are none
    if (method !== 'GET') store.writes.push({ method, name, body: body() });
    if (path === '/rest/v1/rpc/complete_book' && method === 'POST') {
      if (mode('finishSlow')) await page.waitForTimeout(mode('finishSlow'));
      if (mode('finishFail') > 0) { globalThis.__modes.finishFail--; return json(r, 500, { code: 'XX000', message: 'mock: complete_book down' }); }
      if (store.hook) await store.hook(name);
      const b = store.d.book, no = (message, details) => json(r, 400, { code: 'P0001', message, details, hint: null });
      const count = (n, one, many) => (n === 1 ? `1 ${one}` : `${n} ${many}`);
      if (body().p_book_id !== PBK) return json(r, 400, { code: 'P0002', message: 'book_not_found', details: null, hint: null });
      if (b.status !== 'completed') {
        const chapters = store.d.qc.data.chapters, s = chapters.flatMap((c) => c.sections);
        const draft = s.filter((x) => x.status !== 'final').length, blank = s.filter((x) => !x.version || !x.version.content.trim()).length, review = s.filter((x) => x.needs_review).length;
        if (!b.outline_approved_at) return no('outline_not_approved', 'Approve the outline in 05 first.');
        if (!s.length) return no('book_empty', 'The book has no sections yet.');
        if (draft) return no('section_not_final', count(draft, 'section is not Final.', 'sections are not Final.'));
        if (blank) return no('section_no_text', count(blank, 'section has no text.', 'sections have no text.'));
        if (review) return no('needs_review', count(review, 'section needs review.', 'sections need review.'));
        if (chapters.some((c) => c.needs_review)) return no('needs_review', 'Approve the outline in 05 to clear the chapter marks.');
        Object.assign(b, { status: 'completed', completed_at: now(), updated_at: now() });
      }
      if (mode('finishLost') > 0) { globalThis.__modes.finishLost--; return r.abort(); }
      return json(r, 200, b.completed_at);
    }
    // Part 6: 08 and 09 record what they exported; the record is the book's last one from then on (0027, 0034, 0030).
    if (path === '/rest/v1/book_exports' && method === 'POST') {
      const b = body(), rec = { id: uid('e', store.writes.length + 10), created_at: now(), page_count: b.page_count || null };
      Object.assign(store.d.format, b.format === 'pdf' ? { last_pdf: rec, changed: false } : { last_epub: rec, epub_changed: false });
      return json(r, 201, [rec]);
    }
    if (path === '/rest/v1/cover_exports' && method === 'POST') {
      const rows = [].concat(body()).map((b, i) => ({ ...b, id: uid('e', store.writes.length * 10 + i), created_at: now() }));
      for (const x of rows) store.d.cover.last[x.kind] = { ...record(x.id, x), created_at: x.created_at };
      return json(r, 201, rows.map(({ id, kind, created_at }) => ({ id, kind, created_at })));
    }
    if (path === '/rest/v1/cover_my_layouts' && method === 'POST') return json(r, 201, one ? { id: uid('f', 1), exported_at: now() } : [{ id: uid('f', 1), exported_at: now() }]);
    if (path === '/rest/v1/cover_design_history' && method === 'POST') return json(r, 201, []);
    if (path === '/rest/v1/cover_designs' && method === 'PATCH') { Object.assign(store.d.cover.design, body()); return json(r, 200, [{ rev: store.d.cover.design.rev, updated_at: now() }]); }
    if (path === '/rest/v1/qc_dismissed' && method === 'POST') {
      if (mode('okFail')) return json(r, 500, { message: 'mock: qc_dismissed down' });
      if (mode('okLimit')) return json(r, 400, { code: 'P0001', message: 'qc_dismissed_limit' });
      const b = body(), row = { id: uid('d', store.d.qc.dismissed.length + 1), section_id: b.section_id, rule: b.rule, issue_key: b.issue_key, label: b.label, created_at: now() };
      store.d.qc.dismissed.push(row);
      return json(r, 201, [row]);
    }
    // Leaving 10 keeps a changed description as a version (0042); t-rail goes 10 → 11 by Next.
    if (path === '/rest/v1/book_description_versions' && method === 'POST') {
      const b = body(), row = { id: uid('e', store.writes.length), book_id: PBK, body: b.body, source: b.source, created_at: now() };
      return json(r, 201, one ? row : [row]);
    }
    if (path === '/rest/v1/books' && method === 'PATCH') {
      const b = Object.assign(store.d.book, body());
      if (b.status !== 'completed') b.completed_at = null;
      return json(r, 200, [{ id: PBK, status: b.status, completed_at: b.completed_at, updated_at: now() }]);
    }
    if (path === '/rest/v1/book_metadata' && method === 'PATCH') {
      if (mode('patchSlow')) await page.waitForTimeout(mode('patchSlow'));
      Object.assign(store.d.meta, body(), { updated_at: now() });
      store.calls.push('SAVED book_metadata');
      return json(r, 200, [{ updated_at: store.d.meta.updated_at, locked_at: store.d.meta.locked_at, needs_review: store.d.meta.needs_review }]);
    }
    // Part 7: 06 reads its open section and that version (Reopen book, Open in 06). No row would make it read the outline again and again.
    if ((path === '/rest/v1/sections' || path === '/rest/v1/section_versions') && method === 'GET') {
      const all = store.d.qc.data.chapters.flatMap((c) => c.sections), id = (query.match(/(?:^|&)id=eq\.([0-9a-f-]+)/) || [])[1];
      const s = all.find((x) => x.id === id), v = all.map((x) => x.version).find((x) => x && x.id === id);
      const row = path.endsWith('sections') ? s && { id, current_version_id: s.version ? s.version.id : null }
        : v && { id, version_no: v.version_no, content: v.content, word_count: v.content.split(/\s+/).length, source: 'manual', label: null, partial: false, created_at: ago(3) };
      return json(r, 200, one ? row || null : row ? [row] : []);
    }
    if (path.startsWith('/rest/v1/') && method === 'GET') return json(r, 200, one ? null : []);
    if (path.startsWith('/auth/')) return json(r, 401, { msg: 'mocked: no auth calls' });
    store.calls.push(`ERR unknown ${method} ${path}`);
    return json(r, 404, { message: 'mock: unknown' });
  }

  // Part 6: fixture-build.js posts the picture it drew; the storage route gives it back.
  await ctx.route('https://cover-files.test/**', (r) => {
    const q = r.request();
    if (q.method() === 'POST') (globalThis.__pics = globalThis.__pics || {})[q.url().split('/').pop()] = q.postDataBuffer();
    return r.fulfill({ status: 200, headers: { ...cors, 'access-control-allow-headers': '*' }, body: '' });
  });
  // Part 6: the page engine and the cover fonts, real files from the checked caches (run.sh), for both servers alike.
  const pinned = /^https:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/((?:@myriaddreamin|@expo-google-fonts)\/[^/]+|pdfjs-dist@[^/]+)\/(.+)$/;
  const TYPES = { js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', ttf: 'font/ttf' };
  await ctx.route(/^https:\/\/(cdn\.jsdelivr\.net|unpkg\.com)\//, async (r) => {
    const m = r.request().url().match(pinned);
    if (!m) return r.fallback();
    if (mode('engineDown') && /^@myriad/.test(m[1])) return r.abort();
    const headers = { 'access-control-allow-origin': '*' }, contentType = TYPES[m[2].split('.').pop()] || 'application/octet-stream';
    // 08's text fonts are in both caches; 09 has every cover font in its own.
    try { return await r.fulfill({ path: `${CACHE}/format/${m[1]}/${m[2]}`, contentType, headers }); } catch (e) { return r.fulfill({ path: `${CACHE}/cover-fonts/${m[1]}/${m[2]}`, contentType, headers }); }
  });
  await ctx.addInitScript(() => {
    if (window.__blobs) return;
    window.__blobs = [];
    const make = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b) => { if (b instanceof Blob) window.__blobs.push(b); return make(b); };
  });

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

// Shared helpers for the publish tests.
const PU = {
  PBK, base: 'http://localhost:5500',
  READS: ['GET books', 'POST metadata_json', 'POST format_json', 'POST cover_json', 'POST cover_marks', 'POST qc_json'],
  log() { const log = globalThis.__log = []; return { log, ok: (c, m) => { log.push(`${c ? 'PASS' : 'FAIL'} ${m}`); return c; } }; },
  /** Opens a step and waits for its title. */
  async open(page, step = 11, title = 'Publish') {
    await page.goto(`${PU.base}/app/book.html?id=${PBK}&step=${step}`, { waitUntil: 'domcontentloaded' });
    await PU.title(page, title);
  },
  title: (page, title) => page.waitForFunction((t) => { const h = document.querySelector('[data-step-title]'); return h && h.textContent === t; }, title, { timeout: 8000 }),
  /** 11 drawn: 'ready', 'loading' or 'error'. */
  state: (page, s = 'ready') => page.waitForSelector(`[data-pub-state="${s}"]`, { timeout: 8000 }),
  txt: (page, sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()),
  all: (page, sel) => page.$$eval(sel, (a) => a.map((e) => e.innerText.replace(/\s+/g, ' ').trim())),
  /** The right side of the header. */
  head: (page) => page.evaluate(() => {
    const q = (s) => document.querySelector(s), seen = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
    const f = q('[data-finish-book]'), n = q('[data-next-note]');
    return { next: seen(q('[data-next]')), exp: seen(q('[data-export]')), finish: seen(f), off: !!f && f.disabled, text: f ? f.innerText.trim() : '', icon: !!f && !!f.querySelector('svg'), by: f && f.getAttribute('aria-describedby'), note: seen(n) ? n.textContent : '' };
  }),
  /** A step's row in the rail or the panel. */
  row: (page, n) => page.evaluate((k) => {
    const a = document.querySelector(`.book-nav [data-step="${k}"]`);
    if (!a) return { none: true };
    const b = a.getBoundingClientRect(), mk = a.querySelector('.step-mark');
    return { tag: a.tagName, label: a.getAttribute('aria-label'), title: a.getAttribute('title'), current: a.getAttribute('aria-current'), done: a.classList.contains('is-done'), check: !!mk.querySelector('svg path'),
      ring: getComputedStyle(mk, '::before').borderTopStyle, w: Math.round(b.width), h: Math.round(b.height), text: a.innerText.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href') };
  }, n),
  group: (page) => page.$$eval('.step-group-head', (a) => a.pop().textContent.replace(/\s+/g, ' ').trim()),
  async shape(page, want) {
    const open = await page.$eval('.book-nav', (n) => n.getBoundingClientRect().width === 280);
    if (open !== (want === 'panel')) await page.click('[data-rail-toggle]');
    await page.waitForTimeout(250);
    return page.$eval('.book-nav', (n) => Math.round(n.getBoundingClientRect().width));
  },
  /* Part 6: the Files card */
  FILES: '.pub-card:has([data-files])',
  rows: (page) => page.$$eval('[data-files] .pub-file', (a) => a.map((e) => ({ id: e.dataset.file, level: e.dataset.level, icon: !!e.querySelector('svg'),
    label: e.querySelector('.pub-file-label').textContent, name: (e.querySelector('.pub-file-name') || {}).textContent || '', state: e.querySelector('.pub-file-state').textContent, go: (e.querySelector('[data-go]') || {}).textContent || '' }))),
  button: (page) => page.evaluate(() => { const b = document.querySelector('[data-zip="start"]'), w = document.querySelector('#pub-zip-wait'); return b ? { text: b.textContent.trim(), off: b.disabled, wait: w ? w.textContent.trim() : '' } : null; }),
  steps: (page) => page.$$eval('.pub-step', (a) => a.map((e) => `${e.querySelector('.pub-step-name').textContent}: ${e.querySelector('.pub-step-word').textContent}`)),
  said: (page) => page.evaluate(() => [...document.querySelectorAll('[role="status"], [aria-live="polite"]')].map((e) => e.textContent.trim()).filter(Boolean).join(' | ')),
  /** The zip waits before a file (kdpPublishZip.test.hold), until release. */
  hold: (page, id) => page.evaluate((id) => { window.__held = null; kdpPublishZip.test.hold = (f) => (f === id ? new Promise((r) => { window.__held = f; window.__rel = r; }) : null); }, id),
  held: (page, id) => page.waitForFunction((id) => window.__held === id, id, { timeout: 20000 }),
  release: (page) => page.evaluate(() => { kdpPublishZip.test.hold = null; if (window.__rel) window.__rel(); }),
  /** The zip ended: 'done', 'failed' or 'changed'. */
  zipEnd: (page, phase) => page.waitForFunction((p) => { const z = kdpBookSteps[11]._debug().zip; return z && z.phase === p; }, phase, { timeout: 25000 }),
  /* Part 7: the Finish dialogs */
  /** The open dialog of 11 ('finish' or 'refuse') as it is drawn, or null. */
  dlg: (page) => page.evaluate(() => {
    const all = [...document.querySelectorAll('dialog[open]')], d = all[0];
    if (!d) return null;
    const t = (e) => (e ? e.innerText.replace(/\s+/g, ' ').trim() : ''), by = (a) => (d.getAttribute(a) || '').split(' ').filter(Boolean).map((id) => t(document.getElementById(id))).join(' ');
    const err = d.querySelector('[data-fin-error]'), a = document.activeElement;
    return { n: all.length, name: d.dataset.pubDialog, title: by('aria-labelledby'), text: by('aria-describedby'), h2: t(d.querySelector('h2')),
      rows: [...d.querySelectorAll('li')].map((e) => [t(e.querySelector('p')), t(e.querySelector('a')), !!e.querySelector('svg[aria-hidden="true"]')]),
      buttons: [...d.querySelectorAll('button')].map((b) => t(b)), error: err && !err.hidden ? t(err) : '',
      focus: d.contains(a) ? t(a) : null, w: Math.round(d.getBoundingClientRect().width), small: [...d.querySelectorAll('a, button')].filter((e) => { const r = e.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).length };
  }),
  dlgOpen: (page, name) => page.waitForSelector(`dialog[open][data-pub-dialog="${name}"]`, { timeout: 5000 }),
  dlgGone: (page) => page.waitForFunction(() => !document.querySelector('dialog'), null, { timeout: 5000 }),
  /** Where the focus is, for the page behind a dialog. */
  at: (page) => page.evaluate(() => { const a = document.activeElement; return a.matches('[data-finish-book]') ? 'Finish book' : a.matches('[data-step-title]') ? 'title' : a.tagName; }),
  /** The boxes over the kit, in their order. */
  boxes: (page) => page.$$eval('.pub-main > .pub-ban', (a) => a.map((e) => ({ level: e.dataset.level, title: e.querySelector('.pub-ban-title').textContent, text: e.querySelector('.pub-ban-text').textContent }))),
  mockErrors: () => globalThis.__store.calls.filter((c) => c.startsWith('ERR'))
};

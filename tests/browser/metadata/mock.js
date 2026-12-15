// Mock for the metadata suite (10 Metadata, v3 stage 1 Part 4). Nothing reaches Supabase.
// It answers as 0042 does:
//   rpc metadata_json: { book, metadata (null before the first open, then the row without user_id), print (trim, paper,
//     isbn, pdf), ai (sections, sections_ai, parts_ai, back_cover_ai), missing (metadata_missing codes), now }.
//   book_metadata POST: one row per book (23505 for a second); the guard fills author_first and author_last from the
//     pen name (last word = last name) when the insert names neither; a lock or review value is refused (P0001 metadata_rpc).
//   book_metadata PATCH: P0001 metadata_rpc for locked_at, needs_review or review_reasons; P0001 metadata_locked for a
//     changed KDP name while locked (the hint is the book id).
//   rpc finish_metadata, unlock_metadata, mark_metadata_reviewed: the 0042 replies (P0002 without a row).
// The book page reads the 10 mark with the book: books.book_metadata = { locked_at, needs_review, review_reasons } or null.
// 09 and 08 answer with an error here (their own suites draw them): the shell around them is what this suite checks.
// Tests change globalThis.__store and globalThis.__modes.
//   __modes: metaFail (n reads fail), metaSlow (ms), metaGone (metadata_json answers null), insertFail ({ status, code }),
//     patchFail (n book_metadata PATCHes answer 500), marksFail (cover_marks answers 500)
const U = '00000000-0000-4000-8000-000000000001';
const PA = 'aaaaaaaa-0000-4000-8000-00000000000a';
const MB = 'd1d1d1d1-0000-4000-8000-000000000001';   // the book of design 97

async function setupMeta(page) {
  const ctx = page.context();
  await ctx.unrouteAll();
  const ago = (d) => new Date(Date.now() - d * 86400e3).toISOString();
  const now = () => new Date().toISOString();
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const store = globalThis.__store = {
    book: { id: MB, title: 'Micro Study Habits for Busy Adult Learners', subtitle: 'Ten-minute routines that fit a full workday', status: 'in_progress',
      current_step: 10, updated_at: ago(1), pen: 'Adnan Haroun', series_name: null, series_number: null },
    meta: null,                     // the book_metadata row (0042 columns, user_id kept out of every reply)
    print: { trim: '6x9', paper: 'white', isbn: null, pdf: { pages: 48, created_at: ago(1), current: true } },
    ai: { sections: 30, sections_ai: 12, parts_ai: 0, back_cover_ai: false },
    coverMark: null,                // Part 5: { book_id, print_at, thumb, … } of 0030 cover_marks, or null (no export)
    writes: [], calls: [], reads: 0
  };
  /** 0042 metadata_missing, the codes this suite needs (the SQL test proves the rest). */
  const missing = () => {
    const m = store.meta || {};
    const words = String(m.description || '').replace(/<[^>]*>/g, '').trim();
    return [
      !store.book.title && 'title', !store.book.pen && 'pen_name', !m.author_last && 'author_last', !words && 'description_empty',
      !(m.categories || []).length && 'categories', m.explicit == null && 'explicit', m.rights == null && 'rights',
      m.ai_used == null && 'ai_used', m.isbn_choice == null && 'isbn_choice', m.needs_review && 'needs_review'
    ].filter(Boolean);
  };
  const row = (book_id) => {
    const name = store.book.pen ? store.book.pen.trim().replace(/\s+/g, ' ') : '';
    const last = name ? name.split(' ').pop() : null;
    return {
      book_id, author_first: name ? (name.slice(0, -last.length).trim() || null) : null, author_last: last, language: 'en', edition: null,
      contributors: [], description: '', unsourced: [], keywords: [], categories: [], explicit: null, age_min: null, age_max: null,
      rights: null, ai_used: null, ai_text: null, ai_images: null, ai_translations: null, ai_tools: null, isbn_choice: null,
      locked_at: null, needs_review: false, review_reasons: [], created_at: now(), updated_at: now()
    };
  };
  const json5 = () => ({
    book: { id: MB, title: store.book.title, subtitle: store.book.subtitle, series_name: store.book.series_name, series_number: store.book.series_number,
      pen_name_id: store.book.pen ? PA : null, pen_name: store.book.pen },
    metadata: store.meta ? copy(store.meta) : null,
    print: { trim: store.print.trim, paper: store.print.paper, isbn: store.print.isbn, pdf: store.print.pdf ? copy(store.print.pdf) : null },
    ai: copy(store.ai),
    missing: missing(),
    now: now()
  });
  const bookView = () => {
    const b = store.book;
    return {
      id: b.id, title: b.title, subtitle: b.subtitle, status: b.status, completed_at: null, current_step: b.current_step, updated_at: b.updated_at, topic_id: null,
      pen_name_id: b.pen ? PA : null, series_name: b.series_name, series_number: b.series_number, title_needs_review: false, title_examples: [], outline_approved_at: ago(3),
      pen_names: b.pen ? { id: PA, name: b.pen, voice: {} } : null, topics: null,
      book_briefs: { topic_text: 'Study habits for adults', target_reader: 'Busy adults who study around a full-time job.', reader_problem: 'No time to study, and long sessions do not stick.',
        promise_draft: 'Study in ten minutes a day.', book_type: 'how_to', book_type_label: null, trim_size: '6x9', length_range: null, target_words: 20000, chapter_count: 7, options: {}, updated_at: b.updated_at },
      competitors: [{ count: 3 }], real_sources: [{ count: 2 }], chapters: [{ count: 9 }], review_chapters: [{ count: 0 }],
      positioning: { one_sentence: 'Study habits for busy adults.', reader_promise: 'Ten minutes a day.', approach: null, lacks: null, selling_points: [], focus_tags: [], drift_flags: [], drift_checked_at: null, locked_at: ago(4), updated_at: ago(4) },
      // 0042: book_id is the primary key, so PostgREST embeds one object (or null).
      book_metadata: store.meta ? { locked_at: store.meta.locked_at, needs_review: store.meta.needs_review, review_reasons: copy(store.meta.review_reasons) } : null
    };
  };
  globalThis.__modes = globalThis.__modes || {};
  const mode = (k) => globalThis.__modes[k];
  const wait = (ms) => page.waitForTimeout(ms);
  const cors = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' };
  const json = (r, status, body) => r.fulfill({ status, contentType: 'application/json', headers: cors, body: body === undefined ? '' : JSON.stringify(body) });
  const pg = (r, status, code, message, extra = {}) => json(r, status, { code, message, details: extra.details || '', hint: extra.hint || null });

  await ctx.route('https://hmtxnbgfzwqawfulwwrg.supabase.co/**', async (r) => {
    try { return await handle(r); } catch (e) { store.calls.push('ERR ' + e.stack); return r.fulfill({ status: 599, body: String(e.stack) }); }
  });
  async function handle(r) {
    const req = r.request();
    const full = req.url().replace(/^https:\/\/[^/]+/, '');
    const qi = full.indexOf('?');
    const path = qi < 0 ? full : full.slice(0, qi);
    const query = qi < 0 ? '' : full.slice(qi + 1);
    const param = (k) => { const m = query.split('&').map((x) => x.split('=')).find((x) => decodeURIComponent(x[0]) === k); return m ? decodeURIComponent(m[1]) : null; };
    const eq = (k) => (param(k) || '').replace(/^eq\./, '');
    const method = req.method();
    const one = /vnd\.pgrst\.object/.test(req.headers()['accept'] || '');
    const body = () => JSON.parse(req.postData() || 'null');
    store.calls.push(`${method} ${path}`);
    if (method === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (path.startsWith('/auth/')) return json(r, 401, { msg: 'mocked: no auth calls' });

    if (path === '/rest/v1/books' && method === 'GET') {
      if (eq('id') !== MB) return json(r, 200, one ? null : []);
      return json(r, 200, one ? bookView() : [bookView()]);
    }
    if (path === '/rest/v1/books' && method === 'PATCH') {
      store.writes.push({ table: 'books', body: body() });
      Object.assign(store.book, body(), { updated_at: now() });
      return json(r, 200, [{ id: MB, current_step: store.book.current_step, status: store.book.status, completed_at: null, updated_at: store.book.updated_at }]);
    }
    if (path === '/rest/v1/pen_names' && method === 'GET') return json(r, 200, [{ id: PA, name: store.book.pen, bio: 'A teacher.', voice: {}, created_at: ago(9), updated_at: ago(9) }]);

    /* ── 0042 ── */
    if (path === '/rest/v1/rpc/metadata_json') {
      store.reads++;
      if (mode('metaSlow')) await wait(mode('metaSlow'));
      if (mode('metaFail') > 0) { globalThis.__modes.metaFail--; return json(r, 500, { message: 'mock: metadata down' }); }
      if (mode('metaGone')) return json(r, 200, null);
      if (body().p_book_id !== MB) return json(r, 200, null);
      return json(r, 200, json5());
    }
    if (path === '/rest/v1/book_metadata' && method === 'POST') {
      const b = body();
      store.writes.push({ table: 'book_metadata', insert: b });
      const f = mode('insertFail');
      if (f) return pg(r, f.status, f.code, 'mock: insert refused');
      if (b.book_id !== MB) return pg(r, 403, '42501', 'new row violates row-level security policy for table "book_metadata"');
      if (store.meta) return pg(r, 409, '23505', 'duplicate key value violates unique constraint "book_metadata_pkey"');
      if (['locked_at', 'needs_review', 'review_reasons'].some((k) => k in b)) return pg(r, 400, 'P0001', 'metadata_rpc');
      store.meta = Object.assign(row(MB), b.author_first !== undefined || b.author_last !== undefined ? { author_first: b.author_first || null, author_last: b.author_last || null } : {});
      return json(r, 201, '');
    }
    if (path === '/rest/v1/book_metadata' && method === 'PATCH') {
      const b = body();
      store.writes.push({ table: 'book_metadata', update: b });
      if (mode('patchFail') > 0) { globalThis.__modes.patchFail--; return json(r, 500, { message: 'mock: save down' }); }
      if (!store.meta || eq('book_id') !== MB) return json(r, 200, []);
      if (['locked_at', 'needs_review', 'review_reasons'].some((k) => k in b)) return pg(r, 400, 'P0001', 'metadata_rpc', { details: 'Use finish_metadata(), unlock_metadata() or mark_metadata_reviewed().' });
      if (store.meta.locked_at && (('author_first' in b && b.author_first !== store.meta.author_first) || ('author_last' in b && b.author_last !== store.meta.author_last))) {
        return pg(r, 400, 'P0001', 'metadata_locked', { details: `The first and last name of "${store.book.title}" are locked in 10 Metadata. Unlock them there first.`, hint: MB });
      }
      Object.assign(store.meta, b, { updated_at: now() });
      return json(r, 200, [{ updated_at: store.meta.updated_at, locked_at: store.meta.locked_at, needs_review: store.meta.needs_review }]);
    }
    if (path === '/rest/v1/rpc/finish_metadata') {
      if (!store.meta) return json(r, 200, { locked_at: null, updated_at: null, missing: missing() });
      const m = missing();
      if (!store.meta.locked_at && !m.length) store.meta.locked_at = now();
      return json(r, 200, { locked_at: store.meta.locked_at, updated_at: store.meta.updated_at, missing: store.meta.locked_at ? [] : m });
    }
    if (path === '/rest/v1/rpc/unlock_metadata' || path === '/rest/v1/rpc/mark_metadata_reviewed') {
      if (!store.meta) return pg(r, 404, 'P0002', 'metadata_not_found', { details: 'This book has no Metadata yet.' });
      if (path.endsWith('unlock_metadata')) store.meta.locked_at = null; else { store.meta.needs_review = false; store.meta.review_reasons = []; }
      return json(r, 200, { locked_at: store.meta.locked_at, needs_review: store.meta.needs_review, updated_at: store.meta.updated_at });
    }

    /* Part 5: the listing preview reads the last cover export (0030 cover_marks), as Books does (design 96). */
    if (path === '/rest/v1/rpc/cover_marks') {
      if (mode('marksFail')) return json(r, 500, { message: 'mock: marks down' });
      return json(r, 200, store.coverMark ? [copy(store.coverMark)] : []);
    }
    /* 09 and 08 are drawn by their own suites: here they show their load error. */
    if (path === '/rest/v1/rpc/cover_json' || path === '/rest/v1/rpc/format_json') return json(r, 500, { message: 'mock: not in this suite' });
    if (path === '/rest/v1/rpc/qc_mark') return json(r, 200, []);
    if (path.startsWith('/rest/v1/')) return json(r, 200, one ? null : []);
    return json(r, 404, { message: 'mock: unknown' });
  }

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
const setup = (page) => setupMeta(page);

// Shared helpers for the metadata tests.
const MD = {
  MB, base: 'http://localhost:5500',
  log() { const log = globalThis.__log = []; return { log, ok: (c, m) => { log.push(`${c ? 'PASS' : 'FAIL'} ${m}`); return c; } }; },
  /** Opens a step of the book and waits for its title. */
  async open(page, step = 10, title = 'Metadata') {
    await page.goto(`${MD.base}/app/book.html?id=${MB}&step=${step}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction((t) => { const h = document.querySelector('[data-step-title]'); return h && h.textContent === t; }, title, { timeout: 10000 });
  },
  /** 10 drawn: the frame, the loading state or the error state. */
  ready: (page, sel = '[data-meta-state="ready"]') => page.waitForSelector(sel, { timeout: 8000 }),
  txt: (page, sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()),
  all: (page, sel) => page.$$eval(sel, (a) => a.map((e) => e.innerText.replace(/\s+/g, ' ').trim())),
  noScroll: (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  mockErrors: () => globalThis.__store.calls.filter((c) => c.startsWith('ERR')),
  async shot(page, name, out) {
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true, timeout: 15000 }).catch(() => out.push('shot timeout ' + name));
    out.push(`SHOT ${SHOTS}/${name}.png`);
  }
};

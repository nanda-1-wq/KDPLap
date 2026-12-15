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
// Part 6:
//   book_description_versions GET (newest first) and POST: the 0042 checks (only its tags, words, 12,000, the source),
//     a server clock, the newest 20 kept. book_metadata PATCH refuses (23514) what 0042 refuses in description,
//     unsourced, keywords and categories.
//   competitors GET: store.comps ({ title, author }), the names of 02 Research.
//   generate, stages meta_description, meta_shorten, meta_keywords, meta_categories: the body is { stage, bookId } only
//     (400 else); meta_shorten reads the SAVED description (422 nothing_to_shorten at 4,000 or less); the replies are
//     store.ai6[stage] (a value or a function). store.gen: the bodies sent.
//   __modes: genFail { code, missing } (every call, until it is taken away), genNet (the call is aborted), genSlow (ms),
//     verFail (n version POSTs answer 500), verSlow (ms), verListFail (the GET answers 500), compsFail
// Part 7, as the 0042 triggers do it:
//   books PATCH: while 10 is locked a CHANGED title, subtitle or pen name is refused (P0001 metadata_locked, the hint is
//     the book id) and nothing of that PATCH is saved; the same value passes. Unlocked, a change marks 10 for review
//     when 10 has text. pen_names PATCH: the same for a changed name (pen_name_renamed).
//   finish, unlock and mark reviewed move updated_at. store.pens: the two pen names. store.moreLocked: how many other
//     locked books use the pen name ("and N more"). store.penPatches: the pen_names bodies.
//   __modes: patchNet (book_metadata PATCHes are aborted), booksFail (n books PATCHes answer 500), finishFail, unlockFail,
//     reviewFail (n answers 500), finishMissing (codes finish_metadata answers with, nothing locked)
const U = '00000000-0000-4000-8000-000000000001';
const PA = 'aaaaaaaa-0000-4000-8000-00000000000a';
const PB = 'bbbbbbbb-0000-4000-8000-00000000000b';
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
    versions: [],                   // Part 6: book_description_versions rows, oldest first
    comps: [{ title: 'Atomic Habits: An Easy Way', author: 'James Clear' }, { title: 'Deep Work', author: 'Cal Newport' }, { title: 'Make It Stick', author: 'Peter Brown and Mark McDaniel' }],
    ai6: null,
    gen: [],
    pen2: 'Nora Hale', penMore: {}, penPatches: [], moreLocked: 0,   // Part 7
    writes: [], calls: [], reads: 0
  };
  /* ── Part 7: the lock and review triggers of 0042 ── */
  const pens = () => [{ id: PA, name: store.book.pen && store.book.pen !== store.pen2 ? store.book.pen : (store.pen1 || 'Adnan Haroun') }, { id: PB, name: store.pen2 }];
  const penId = () => { const p = pens().find((x) => x.name === store.book.pen); return p ? p.id : null; };
  const has10Text = (names) => !!store.meta && (hasWords(store.meta.description || '') || (store.meta.keywords || []).some((k) => k.trim()) || (names && !!(store.meta.author_first || store.meta.author_last)));
  const review = (reason, names) => {
    if (!store.meta || store.meta.locked_at || !has10Text(names)) return;
    store.meta.needs_review = true;
    store.meta.review_reasons = [...new Set([...store.meta.review_reasons, reason])];
    store.meta.updated_at = now();
  };
  const DRAFT = '<p><b>Study in ten minutes a day, even after a full shift.</b></p><p>You want to learn, but work, family and errands take the hours. About 70% of adults stop in the first month.</p>'
    + '<h4>Inside</h4><ul><li>Build a ten-minute routine that survives busy weeks</li><li>Remember more with short reviews</li></ul>';
  store.ai6 = {
    meta_description: { html: DRAFT, unsourced: ['70'], angles: ['A plan for parents of small children', 'Study on the train to work'] },
    meta_shorten: { html: '<p><b>Study in ten minutes a day.</b></p><p>Small habits that fit a full workday.</p>', unsourced: [] },
    meta_keywords: { keywords: ['study tips for working adults', 'short study sessions', 'learn faster with spaced repetition', 'study routine for night shift workers', 'back to school as an adult'].map((text) => ({ text, flags: [] })).concat([{ text: 'stress free study', flags: ['free_word'] }]) },
    meta_categories: { words: ['study skills', 'adult continuing education', 'time management', 'test preparation', 'study guides'] }
  };
  /** 0042 metadata_html_ok and metadata_plain. */
  const htmlOk = (p) => typeof p === 'string' && !/[<>]/.test(p.replace(/<\/?(p|b|i|h4|ul|ol|li)>|<br>/g, ''));
  const hasWords = (p) => !!String(p).replace(/<[^>]*>|&nbsp;|\u00a0/g, ' ').trim();
  const size = (x) => [...x].length;
  const items = (a, n, max) => Array.isArray(a) && a.length <= n && a.every((x) => typeof x === 'string' && x.trim() && size(x) <= max);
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
      pen_name_id: penId(), pen_name: store.book.pen },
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
      pen_name_id: penId(), series_name: b.series_name, series_number: b.series_number, title_needs_review: !!b.title_needs_review, title_examples: [], outline_approved_at: ago(3),
      pen_names: b.pen ? { id: penId(), name: b.pen, voice: {} } : null, topics: null,
      book_briefs: { topic_text: 'Study habits for adults', target_reader: 'Busy adults who study around a full-time job.', reader_problem: 'No time to study, and long sessions do not stick.',
        promise_draft: 'Study in ten minutes a day.', book_type: 'how_to', book_type_label: null, trim_size: '6x9', length_range: null, target_words: 20000, chapter_count: 7, options: {}, updated_at: b.updated_at },
      competitors: [{ count: 3 }], real_sources: [{ count: 2 }], chapters: [{ count: 9 }], review_chapters: [{ count: 0 }],
      positioning: { one_sentence: 'Study habits for busy adults.', reader_promise: 'Ten minutes a day.', approach: null, lacks: null, selling_points: [], focus_tags: [], drift_flags: [], drift_checked_at: null, locked_at: ago(4), updated_at: ago(4) },
      // 0042: book_id is the primary key, so PostgREST embeds one object (or null).
      book_metadata: store.meta ? { locked_at: store.meta.locked_at, needs_review: store.meta.needs_review, review_reasons: copy(store.meta.review_reasons), updated_at: store.meta.updated_at } : null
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
      const b = body();
      store.writes.push({ table: 'books', body: b });
      if (mode('booksFail') > 0) { globalThis.__modes.booksFail--; return json(r, 500, { message: 'mock: books down' }); }
      const changed = (k, was) => k in b && (b[k] === undefined ? null : b[k]) !== was;
      const title = changed('title', store.book.title), subtitle = changed('subtitle', store.book.subtitle), pen = changed('pen_name_id', penId());
      if (store.meta && store.meta.locked_at && (title || subtitle || pen)) {
        return pg(r, 400, 'P0001', 'metadata_locked', { details: `The title, subtitle and pen name of "${store.book.title}" are locked in 10 Metadata. Unlock them there first.`, hint: MB });
      }
      const { pen_name_id, ...rest } = b;
      if (pen) store.book.pen = (pens().find((p) => p.id === pen_name_id) || { name: null }).name;
      Object.assign(store.book, rest, { updated_at: now() });
      if (title) review('title');
      if (subtitle) review('subtitle');
      if (pen) review('pen_name', true);
      return json(r, 200, [{ id: MB, title: store.book.title, subtitle: store.book.subtitle, title_needs_review: !!store.book.title_needs_review,
        current_step: store.book.current_step, status: store.book.status, completed_at: null, updated_at: store.book.updated_at }]);
    }
    if (path === '/rest/v1/pen_names' && (method === 'GET' || method === 'PATCH')) {
      const id = eq('id');
      const full = (p) => ({ id: p.id, name: p.name, niche: null, bio: 'A teacher.', bio_text: null, bio_facts: {}, voice: {}, created_at: ago(9), updated_at: ago(9), ...(p.id === PA ? store.penMore : {}) });
      const p = pens().find((x) => x.id === id);
      if (method === 'GET') {
        if (!id) return json(r, 200, pens().map((x) => ({ ...full(x), books: [{ count: store.book.pen === x.name ? 1 : 0 }] })));
        if (!p) return json(r, 200, one ? null : []);
        const mine = penId() === p.id ? [{ id: MB, title: store.book.title, current_step: 10, created_at: ago(40), updated_at: store.book.updated_at, book_briefs: { topic_text: 'Study habits' }, chapters: [], book_metadata: store.meta ? { locked_at: store.meta.locked_at } : null }] : [];
        const v = { ...full(p), books: mine.concat(Array.from({ length: mine.length ? store.moreLocked : 0 }, (_, i) => ({ id: `d2d2d2d2-0000-4000-8000-00000000000${i}`, title: `Other book ${i + 1}`, current_step: 10, created_at: ago(30 - i), updated_at: ago(20 + i), book_briefs: null, chapters: [], book_metadata: { locked_at: ago(5) } }))) };
        return json(r, 200, one ? v : [v]);
      }
      const b = body();
      store.penPatches.push(b);
      const renamed = 'name' in b && b.name !== p.name;
      if (renamed && penId() === p.id && store.meta && store.meta.locked_at) {
        return pg(r, 400, 'P0001', 'metadata_locked', { details: `This pen name is locked in 10 Metadata of "${store.book.title}"${store.moreLocked ? ` and ${store.moreLocked} more` : ''}. Unlock it there first.`, hint: MB });
      }
      if (renamed) { if (penId() === p.id) { store.book.pen = b.name; review('pen_name_renamed', true); } else store.pen1 = b.name; }
      const { name, ...rest } = b;
      Object.assign(store.penMore, rest);
      return json(r, 200, [{ id: p.id, name: renamed ? name : p.name, updated_at: now() }]);
    }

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
      if (mode('patchNet')) return r.abort();
      if (mode('patchFail') > 0) { globalThis.__modes.patchFail--; return json(r, 500, { message: 'mock: save down' }); }
      if (!store.meta || eq('book_id') !== MB) return json(r, 200, []);
      if (['locked_at', 'needs_review', 'review_reasons'].some((k) => k in b)) return pg(r, 400, 'P0001', 'metadata_rpc', { details: 'Use finish_metadata(), unlock_metadata() or mark_metadata_reviewed().' });
      if (store.meta.locked_at && (('author_first' in b && b.author_first !== store.meta.author_first) || ('author_last' in b && b.author_last !== store.meta.author_last))) {
        return pg(r, 400, 'P0001', 'metadata_locked', { details: `The first and last name of "${store.book.title}" are locked in 10 Metadata. Unlock them there first.`, hint: MB });
      }
      const bad = 'description' in b && !(htmlOk(b.description) && size(b.description) <= 12000) ? 'book_metadata_description_html_check'
        : 'unsourced' in b && !items(b.unsourced, 10, 20) ? 'book_metadata_unsourced_check'
          : 'keywords' in b && !(Array.isArray(b.keywords) && b.keywords.length <= 7 && b.keywords.every((x) => typeof x === 'string' && size(x) <= 100)) ? 'book_metadata_keywords_check'
            : 'categories' in b && !items(b.categories, 3, 250) ? 'book_metadata_categories_check' : '';
      if (bad) { store.calls.push(`ERR 23514 ${bad}`); return pg(r, 400, '23514', `new row for relation "book_metadata" violates check constraint "${bad}"`); }
      Object.assign(store.meta, b, { updated_at: now() });
      return json(r, 200, [{ updated_at: store.meta.updated_at, locked_at: store.meta.locked_at, needs_review: store.meta.needs_review }]);
    }
    if (path === '/rest/v1/rpc/finish_metadata') {
      if (mode('finishFail') > 0) { globalThis.__modes.finishFail--; return json(r, 500, { message: 'mock: finish down' }); }
      if (!store.meta) return json(r, 200, { locked_at: null, updated_at: null, missing: missing() });
      const m = mode('finishMissing') || missing();
      if (!store.meta.locked_at && !m.length) { store.meta.locked_at = now(); store.meta.updated_at = now(); }
      return json(r, 200, { locked_at: store.meta.locked_at, updated_at: store.meta.updated_at, missing: store.meta.locked_at ? [] : m });
    }
    if (path === '/rest/v1/rpc/unlock_metadata' || path === '/rest/v1/rpc/mark_metadata_reviewed') {
      const down = path.endsWith('unlock_metadata') ? 'unlockFail' : 'reviewFail';
      if (mode(down) > 0) { globalThis.__modes[down]--; return json(r, 500, { message: 'mock: down' }); }
      if (!store.meta) return pg(r, 404, 'P0002', 'metadata_not_found', { details: 'This book has no Metadata yet.' });
      store.meta.updated_at = now();
      if (path.endsWith('unlock_metadata')) store.meta.locked_at = null; else { store.meta.needs_review = false; store.meta.review_reasons = []; }
      return json(r, 200, { locked_at: store.meta.locked_at, needs_review: store.meta.needs_review, updated_at: store.meta.updated_at });
    }

    /* ── Part 6: the description versions, the Research names, the AI ── */
    if (path === '/rest/v1/book_description_versions' && method === 'GET') {
      if (mode('verListFail')) return json(r, 500, { message: 'mock: versions down' });
      return json(r, 200, eq('book_id') === MB ? copy(store.versions).reverse() : []);
    }
    if (path === '/rest/v1/book_description_versions' && method === 'POST') {
      const b = body();
      store.writes.push({ table: 'book_description_versions', insert: copy(b) });
      if (mode('verSlow')) await wait(mode('verSlow'));
      if (mode('verFail') > 0) { globalThis.__modes.verFail--; return json(r, 500, { message: 'mock: versions down' }); }
      if (Object.keys(b).sort().join() !== 'body,book_id,source') { store.calls.push('ERR version columns'); return pg(r, 400, '42703', 'mock: columns'); }
      if (b.book_id !== MB) return pg(r, 403, '42501', 'new row violates row-level security policy');
      if (!htmlOk(b.body) || !hasWords(b.body) || size(b.body) > 12000 || !['manual', 'ai_draft', 'ai_shorten'].includes(b.source)) {
        store.calls.push('ERR 23514 version');
        return pg(r, 400, '23514', 'mock: book_description_versions check');
      }
      const v = { id: `e6e6e6e6-0000-4000-8000-${String(store.writes.length).padStart(12, '0')}`, body: b.body, source: b.source, created_at: now() };
      store.versions = [...store.versions, v].slice(-20);
      return json(r, 201, [copy(v)]);
    }
    if (path === '/rest/v1/competitors' && method === 'GET') return mode('compsFail') ? json(r, 500, { message: 'mock: research down' }) : json(r, 200, copy(store.comps));
    if (path === '/functions/v1/generate' && method === 'POST') {
      const p = body();
      store.gen.push(copy(p));
      if (mode('genNet')) return r.abort();
      if (mode('genSlow')) await wait(mode('genSlow'));
      if (!p || Object.keys(p).sort().join() !== 'bookId,stage' || !Object.hasOwn(store.ai6, p.stage)) { store.calls.push('ERR generate body'); return json(r, 400, { error: 'bad_request' }); }
      if (p.bookId !== MB) return json(r, 404, { error: 'not_found' });
      const f = mode('genFail');
      if (f) return json(r, { monthly_limit: 429, rate_limited: 429, positioning_not_locked: 409, not_enough_facts: 422, nothing_to_shorten: 422 }[f.code] || 502, { error: f.code, ...(f.missing ? { missing: f.missing } : {}) });
      if (p.stage === 'meta_shorten' && size((store.meta && store.meta.description) || '') <= 4000) return json(r, 422, { error: 'nothing_to_shorten' });
      const a = store.ai6[p.stage], out = copy(typeof a === 'function' ? a(store) : a);
      return json(r, 200, { stage: p.stage, ...out, ...(out.html ? { characters: size(out.html) } : {}) });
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
  /* Part 6 */
  ED: '[data-f="description"]',
  /** The caret at the end of the description (the End keys differ between systems). */
  toEnd: (page) => page.evaluate((sel) => {
    const el = document.querySelector(sel), s = getSelection();
    el.focus();
    s.selectAllChildren(el.lastElementChild || el);
    s.collapseToEnd();
  }, MD.ED),
  html: (page) => page.evaluate(() => window.kdpBookSteps[10]._debug().fields.description),
  notes: (page, sel) => page.$$eval(`${sel} .meta-fnote`, (a) => a.map((n) => `${n.dataset.level}:${n.textContent.trim()}`)).catch(() => []),
  /** Pastes into the focused element as a browser does: the given types in one DataTransfer. */
  paste: (page, types) => page.evaluate((t) => {
    const d = new DataTransfer();
    for (const k of Object.keys(t)) d.setData(k, t[k]);
    document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
  }, types),
  /** Opens 10 with these fields already saved. */
  async with(page, fields = {}) {
    const st = globalThis.__store;
    // An unsaved edit would open the browser's "leave?" dialog and stop the run.
    await page.waitForFunction(() => { const s = window.kdpBookSteps && window.kdpBookSteps[10]; return !s || !s.hasUnsaved(); }, null, { timeout: 4000 }).catch(() => {});
    if (!st.meta) { await MD.open(page); await MD.ready(page); }
    Object.assign(st.meta, fields);
    await MD.open(page);
    await MD.ready(page);
    await page.waitForTimeout(150);
  },
  /* Part 7 */
  /** Every row of the Ready list done: what Finish needs. */
  FULL: { author_first: 'Adnan', author_last: 'Haroun', description: '<p><b>Study in ten minutes a day.</b></p><p>Small habits that fit a full workday.</p>', keywords: ['study routine for night shift workers', '', '', '', '', '', ''],
    categories: ['Books › Education & Teaching › Studying & Workbooks › Study Skills'], explicit: false, rights: 'own', ai_used: 'no', isbn_choice: 'kdp' },
  KEEP: `nicheink.metadata.v1.${U}.${MB}`,
  kept: (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), `nicheink.metadata.v1.${U}.${MB}`),
  /** Waits until a selector is there (or gone). */
  until: (page, sel, gone) => page.waitForSelector(sel, { timeout: 5000, state: gone ? 'detached' : 'attached' }).then(() => true, () => false),
  /** The element with the focus, as its first data- attribute, its id or its tag. */
  focused: (page) => page.evaluate(() => { const a = document.activeElement; return a.id || (a.getAttributeNames().find((n) => n.startsWith('data-') && n !== 'data-k') || a.tagName); }),
  /** Waits until nothing is unsaved, so the next open has no "leave?" dialog. */
  calm: (page) => page.waitForFunction(() => { const s = window.kdpBookSteps && window.kdpBookSteps[10]; return !s || !s.hasUnsaved(); }, null, { timeout: 5000 }).then(() => true, () => false),
  mockErrors: () => globalThis.__store.calls.filter((c) => c.startsWith('ERR')),
  async shot(page, name, out) {
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true, timeout: 15000 }).catch(() => out.push('shot timeout ' + name));
    out.push(`SHOT ${SHOTS}/${name}.png`);
  }
};

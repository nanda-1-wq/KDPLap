const U = '00000000-0000-4000-8000-000000000001';
const W1 = 'e1e1e1e1-0000-4000-8000-000000000001';   // approved, design 22 outline, some writing
const W2 = 'e2e2e2e2-0000-4000-8000-000000000002';   // outline not approved, no writing (gate closed)
const W3 = 'e3e3e3e3-0000-4000-8000-000000000003';   // no outline
const W4 = 'e4e4e4e4-0000-4000-8000-000000000004';   // approval removed by a 05 edit, writing exists
const W5 = 'e5e5e5e5-0000-4000-8000-000000000005';   // a draft from an older version (another tab saved)
const W6 = 'e6e6e6e6-0000-4000-8000-000000000006';   // unlocked after writing: sections "Needs review"
const W7 = 'e7e7e7e7-0000-4000-8000-000000000007';   // a 1,200-word section (scrolling)
const PA = 'aaaaaaaa-0000-4000-8000-00000000000a';

// Design 20 / 22, real length: [title, objective, [[section title, words], ...]]
const DESIGN = [
  ['Why Chair Yoga Works After 60', 'Reader can explain why seated yoga is safe for stiff joints', [['What changes in our joints after 60', 400], ['Why a chair makes yoga safer', 350], ['What 15 minutes a day can do', 350]]],
  ['Setting Up: Chair, Space, Safety', 'Reader can set up a safe spot in under 5 minutes', [['Choosing a sturdy chair with no wheels', 350], ['Clearing a safe space at home', 300], ['Five safety checks before every session', 350]]],
  ['Breathing and Posture Basics', 'Reader can sit tall and breathe with each move', [['Sitting tall without strain', 400], ['Breathing in time with a move', 400], ['A two-minute check-in to start', 300]]],
  ['Upper Body: Neck, Shoulders, Arms', 'Reader can do 6 upper-body moves, none overhead', [['Neck turns and tilts', 450], ['Shoulder rolls, both ways', 450], ['Arm circles below the shoulder', 500]]],
  ['Lower Body: Hips, Knees, Ankles', 'Reader can do 6 lower-body moves without pain', [['Seated hip openers', 450], ['Knee lifts and slow leg extensions', 500], ['Ankle circles and toe taps', 450]]],
  ['Breathing for Calm and Sleep', 'Reader can use 3 breathing patterns before bed', [['The long out-breath', 350], ['Box breathing in a chair', 350], ['A wind-down routine for the evening', 300]]],
  ['Your 4-Week Plan', 'Reader can follow the plan day by day', [['Week 1 and 2: five gentle minutes', 500], ['Week 3: ten minutes with new moves', 500], ['Week 4: your full 15-minute routine', 500]]],
  ['Staying With It', 'Reader can keep going on hard days', [['What to do on a stiff or tired day', 300], ['Tracking how you feel each week', 300], ['Moving with a friend or a group', 300]]]
];

// Design 22, 4.2 Shoulder rolls: v1 First draft, v2 Expanded, v3 Humanized (current).
const V1 = '## Shoulder rolls, both ways\n\nShoulder rolls ease the stiffness that builds up after long hours of sitting.\n\nLift your shoulders up toward your ears, then roll them back and down in a slow circle. Keep your neck long and your chin level.';
const V2 = '## Shoulder rolls, both ways\n\nShoulder rolls ease the stiffness that builds up after long hours of sitting. Studies show shoulder rolls cut neck pain by 40%.\n\nNow lift your shoulders up toward your ears, then roll them back and down in a slow circle. This gentle yet powerful movement serves as a wonderful foundation for Keep your neck long and your chin level.';
const V3 = '## Shoulder rolls, both ways\n\nShoulder rolls ease the stiffness that builds up after long hours of sitting. Studies show shoulder rolls cut neck pain by 40%.\n\nNow lift your shoulders up toward your ears, then roll them back and down in a slow circle. Do this **five times**. Keep your neck long and your *chin* level. If anything pinches, make the circle smaller.\n\n- Sit near the front of your chair\n- Keep both feet flat on the floor';
const INTRO = 'Most yoga books start on the floor. This one starts in your chair, because that is where your day already happens.';

const setup = async page => {
  const ctx = page.context();
  await ctx.unrouteAll();
  const ago = (d) => new Date(Date.now() - d * 86400e3).toISOString();
  const minsAgo = (m) => new Date(Date.now() - m * 60e3).toISOString();
  let seq = 0;
  const uid = (p) => `${p}${String(++seq).padStart(7, '0')}-0000-4000-8000-000000000000`;
  // The 0018 word rule (same as js/word-budget.js count and md_word_count). 0045: a figure line is no words.
  const FIGURE = /(?<![^\n])[ \t]*\{\{figure:[a-z]\.[A-Za-z0-9_-]+\}\}[ \t]*(?![^\n])/g;
  const count = (md) => String(md || '').replace(FIGURE, ' ').replace(/^[ \t]*(#{1,6}|[-+]|[0-9]{1,9}[.)])[ \t]+/gm, '').replace(/\*/g, '').split(/[ \t\n\r\f\v]+/).filter(Boolean).length;
  const brief = () => ({ topic_text: 'Chair yoga for seniors with stiff joints', target_reader: 'Adults over 60 with stiff knees, hips or shoulders', reader_problem: 'Floor poses hurt and classes move too fast.', promise_draft: 'After this book, the reader can follow a safe 15-minute chair routine at home.', book_type: 'beginner_guide',
    trim_size: '6x9', length_range: '8-12k', target_words: null, chapter_count: 8, options: {}, updated_at: ago(3) });
  const pos = (locked) => ({ one_sentence: 'A chair yoga guide for adults over 60 with stiff joints.', reader_promise: 'After finishing this book, you can follow a safe 15-minute chair routine at home, every day, without help.', approach: 'Seated poses.', lacks: ['Too hard'], selling_points: ['Safe'], focus_tags: [], drift_flags: [], drift_checked_at: ago(1), locked_at: locked ? ago(1) : null, updated_at: ago(1) });
  const sec = (title, words, extra = {}) => ({ id: uid('5'), position: 0, title, word_target: words, status: 'not_started', needs_review: false, current_version_id: null, ...extra });
  const chap = (kind, title, objective, sections, extra = {}) => ({ id: uid('c'), position: 0, kind, title, objective, include_examples: true, include_exercise: true, needs_review: false, unsourced: [], sections, ...extra });
  const outline = (plan) => {
    const rows = [
      chap('intro', null, null, [sec(null, 1000)]),
      ...plan.map(([t, o, s]) => chap('chapter', t, o, s.map(([st, w]) => sec(st, w)))),
      chap('conclusion', null, null, [sec(null, 700)])
    ];
    rows.forEach((c, i) => { c.position = i; c.sections.forEach((s, j) => { s.position = j + 1; }); });
    return rows;
  };
  const versions = [];   // every section_versions row (0018: insert-only)
  const drafts = {};     // section id → { content, base_version_id, saved_at }
  const addVersion = (s, content, source, extra = {}) => {
    const v = { id: uid('7'), section_id: s.id, version_no: versions.filter((x) => x.section_id === s.id).length + 1, content, word_count: count(content), source, label: null, partial: false, created_at: minsAgo(60), ...extra };
    versions.push(v);
    s.current_version_id = v.id;
    return v;
  };

  // W1: Introduction Final, 1.1 Final, 4.2 three versions (design 22), 4.1 Final.
  const w1 = outline(DESIGN);
  addVersion(w1[0].sections[0], INTRO, 'manual', { created_at: ago(2) }); w1[0].sections[0].status = 'final';
  addVersion(w1[1].sections[0], 'Our joints change as we age. Cartilage gets thinner, and a chair makes the moves safe.', 'manual', { created_at: ago(2) }); w1[1].sections[0].status = 'final';
  addVersion(w1[4].sections[0], 'Turn your head slowly to the right, then to the left. Keep your shoulders still.', 'manual', { created_at: ago(1) }); w1[4].sections[0].status = 'final';
  const s42 = w1[4].sections[1];
  addVersion(s42, V1, 'generate', { created_at: minsAgo(9 * 60) });
  addVersion(s42, V2, 'expand', { created_at: minsAgo(60) });
  addVersion(s42, V3, 'humanize', { created_at: minsAgo(2) });
  s42.status = 'draft';

  // W4: one written section, approval gone.
  const w4 = outline(DESIGN.slice(0, 3));
  addVersion(w4[1].sections[0], 'Our joints change as we age.', 'manual');
  w4[1].sections[0].status = 'draft';

  // W5: section 1.1 has v1, v2 (current, saved in another tab) and a draft from v1.
  const w5 = outline(DESIGN.slice(0, 3));
  const c11 = w5[1].sections[0];
  const v51 = addVersion(c11, 'Our joints change as we age.', 'manual', { created_at: ago(1) });
  addVersion(c11, 'Our joints change as we age. Saved in the other tab.', 'manual', { created_at: minsAgo(5) });
  c11.status = 'draft';
  drafts[c11.id] = { content: 'Our joints change as we age. Typed here, in this tab, before the other tab saved.', base_version_id: v51.id, saved_at: minsAgo(20) };
  // W5 section 1.2: a draft on top of its current version (unsaved changes, no conflict).
  const c12 = w5[1].sections[1];
  const v52 = addVersion(c12, 'A chair makes yoga safer.', 'manual', { created_at: ago(1) });
  c12.status = 'draft';
  drafts[c12.id] = { content: 'A chair makes yoga safer. It holds you steady.', base_version_id: v52.id, saved_at: minsAgo(3) };

  // W6: unlocked after writing.
  const w6 = outline(DESIGN.slice(0, 3));
  addVersion(w6[1].sections[0], 'Our joints change as we age.', 'manual');
  w6[1].sections[0].status = 'reviewed';
  w6[1].sections[0].needs_review = true;
  w6.forEach((c) => { c.needs_review = true; });

  // W7: section 1.1 holds about 1,200 words (headings, lists, paragraphs).
  const w7 = outline(DESIGN.slice(0, 2));
  const para = 'Shoulder rolls ease the stiffness that builds up after long hours of sitting. Lift your shoulders up toward your ears, then roll them back and down in a slow circle. Do this **five times**, and keep your neck long.';
  const long = Array.from({ length: 12 }, (_, i) => `## Part ${i + 1}\n\n${para}\n\n${para}\n\n- Sit near the front of your chair\n- Keep both feet flat on the floor`).join('\n\n');
  addVersion(w7[1].sections[0], long, 'manual');
  w7[1].sections[0].status = 'draft';
  w7[1].sections[0].word_target = 1200;

  const book = (id, o) => ({ id, title: 'Chair Yoga for Seniors Over 60', subtitle: 'Gentle 15-Minute Routines', title_needs_review: false, title_examples: [], current_step: 6, updated_at: ago(2), pen_name_id: PA, series_name: null, series_number: null, outline_approved_at: null, brief: brief(), pos: pos(true), ...o });
  const store = globalThis.__store = {
    books: {
      [W1]: book(W1, { outline_approved_at: ago(1) }),
      [W2]: book(W2, {}),
      [W3]: book(W3, {}),
      [W4]: book(W4, {}),
      [W5]: book(W5, { outline_approved_at: ago(1) }),
      [W6]: book(W6, { pos: pos(false) }),
      [W7]: book(W7, { outline_approved_at: ago(1) })
    },
    outline: { [W1]: w1, [W2]: outline(DESIGN), [W3]: [], [W4]: w4, [W5]: w5, [W6]: w6, [W7]: w7 },
    versions, drafts, s42: s42.id, s43: w1[4].sections[2].id, s51: w1[5].sections[0].id, s52: w1[5].sections[1].id, w6s: w6[1].sections[0].id, c11: c11.id, c12: c12.id, long: w7[1].sections[0].id, count,
    calls: [], writes: [],
    // E10.2: section_runs rows by section id (what Write reads), and helpers for the tests.
    runs: {},
    // E10.3: section_suggestions rows by id (the test adds one with each suggestion it sends).
    suggestions: {},
    // E10.4: section_checks rows by section id; Research rows for the number check; the pen voice;
    // timeline: [what, ms] for order checks (save_version, draft writes; the page logs the check call).
    checks: {}, research: { competitors: [], sources: [], insights: null }, penVoice: {}, timeline: [],
    // G5: 0024 kept_findings rows by section id (newest first, as listKeptFindings reads them).
    kept: {},
    addVersion: (sid, content, source, extra) => addVersion(sectionOf(sid).s, content, source, { created_at: now(), ...extra }),
    sectionOf: (sid) => sectionOf(sid)
  };
  // E17 Part 4: 0035 book_parts rows (the books trigger: 8 per book, off; text parts 'draft').
  const KINDS = ['dedication', 'epigraph', 'foreword', 'preface', 'acknowledgments', 'about_author', 'review_request', 'also_by'];
  store.parts = { rows: {}, versions: [], drafts: {}, alsoBy: {}, others: {}, suggestions: {} };   // suggestions: E17 Part 6, put there by the test (as store.suggestions)
  // E17 Part 5: the pen name bio (copy_bio_to_about) and the other books with the same pen name (candidates).
  store.penBio = 'Nora Hale teaches chair yoga to adults over 60. She lives in Ohio with her two dogs.';
  for (const bid of Object.keys(store.books)) {
    store.parts.rows[bid] = KINDS.map((kind) => ({ id: uid('9'), book_id: bid, kind, enabled: false,
      status: kind === 'review_request' || kind === 'also_by' ? null : 'draft', current_version_id: null, updated_at: ago(1) }));
  }
  store.partOf = (bid, kind) => store.parts.rows[bid].find((x) => x.kind === kind);
  globalThis.__modes = globalThis.__modes || {};
  const mode = (k) => globalThis.__modes[k];
  const cors = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' };
  const json = (r, status, body, headers = {}) => r.fulfill({ status, contentType: 'application/json', headers: { ...cors, ...headers }, body: body === undefined ? '' : JSON.stringify(body) });
  const delay = (ms) => page.waitForTimeout(ms);
  const now = () => new Date().toISOString();
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const ordered = (bid) => store.outline[bid].sort((a, b) => a.position - b.position);
  const sectionOf = (id) => { for (const bid of Object.keys(store.outline)) for (const c of store.outline[bid]) { const s = c.sections.find((x) => x.id === id); if (s) return { bid, c, s }; } return null; };
  const versionOf = (id) => versions.find((v) => v.id === id) || null;
  // outline_json as 0018 returns it (the words written keys).
  const outlineJson = (bid) => ordered(bid).map((c) => ({
    ...c, sections: c.sections.map((s) => {
      const v = versionOf(s.current_version_id);
      const d = drafts[s.id];
      // 0019: only versions and drafts with text count as writing.
      return { ...s, has_writing: versions.some((x) => x.section_id === s.id && x.content.trim()) || !!(d && d.content.trim()), words: v ? v.word_count : 0, version_at: v ? v.created_at : null,
        has_draft: !!d, draft_words: d ? count(d.content) : null, draft_at: d ? d.saved_at : null };
    })
  }));
  const view = (b) => ({
    id: b.id, title: b.title, subtitle: b.subtitle, status: b.status || 'in_progress', completed_at: b.completed_at || null, current_step: b.current_step, updated_at: b.updated_at, topic_id: null,
    pen_name_id: b.pen_name_id, series_name: b.series_name, series_number: b.series_number, title_needs_review: b.title_needs_review, title_examples: b.title_examples,
    outline_approved_at: b.outline_approved_at,
    pen_names: { id: PA, name: 'Nora Hale', voice: store.penVoice }, topics: null,
    book_briefs: { ...b.brief }, competitors: [{ count: 3 }], real_sources: [{ count: 1 }],
    chapters: [{ count: store.outline[b.id].length }], review_chapters: [{ count: store.outline[b.id].filter((c) => c.needs_review).length }],
    positioning: b.pos ? { ...b.pos } : null
  });
  const fail = (r, code, message) => json(r, 400, { code, message, details: '' });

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
    const method = req.method();
    const eq = (k) => (param(k) || '').replace(/^eq\./, '');
    const body = () => JSON.parse(req.postData() || 'null');
    store.calls.push(`${method} ${path}?${decodeURIComponent(query)}`);
    if (method === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (path.startsWith('/auth/')) return json(r, 401, { msg: 'mocked: no auth calls' });

    // E12 fix batch 3: Mark book as completed (0026 complete_book) and Reopen.
    if (path === '/rest/v1/rpc/complete_book') {
      const id = body().p_book_id;
      store.writes.push({ table: 'complete_book', id });
      if (mode('completeSlow')) await delay(mode('completeSlow'));
      if (mode('completeError')) { globalThis.__modes.completeError--; return json(r, 500, { message: 'mock' }); }
      if (mode('completeRefuse')) return json(r, 400, { code: 'P0001', message: 'section_not_final', details: '1 section is not Final.' });
      const b = store.books[id];
      if (b.status !== 'completed') Object.assign(b, { status: 'completed', completed_at: now() });
      return json(r, 200, b.completed_at);
    }
    if (path === '/rest/v1/books' && method === 'PATCH') {
      const p = body();
      store.writes.push({ table: 'books', id: eq('id'), body: p });
      if (mode('reopenSlow')) await delay(mode('reopenSlow'));
      if (mode('reopenError')) { globalThis.__modes.reopenError--; return json(r, 500, { message: 'mock' }); }
      const b = store.books[eq('id')];
      if (!b) return json(r, 200, []);
      Object.assign(b, p, p.status === 'in_progress' ? { completed_at: null } : {}, { updated_at: now() });
      return json(r, 200, [{ id: b.id, status: b.status, completed_at: b.completed_at || null, updated_at: b.updated_at }]);
    }
    if (path === '/rest/v1/books' && method === 'GET') { const b = store.books[eq('id')]; return json(r, 200, b ? [view(b)] : []); }
    if (path === '/rest/v1/rpc/outline_json') {
      if (mode('outlineError')) return json(r, 500, { message: 'mock' });
      return json(r, 200, copy(outlineJson(body().p_book_id)));
    }
    if (path === '/rest/v1/sections' && method === 'GET') {
      if (mode('sectionError')) return json(r, 500, { message: 'mock' });
      const hit = sectionOf(eq('id'));
      return json(r, 200, hit ? [{ id: hit.s.id, current_version_id: hit.s.current_version_id }] : []);
    }
    // E12 fix batch 3: Mark all as reviewed (chapter_id=in.(…)&needs_review=eq.true), one update.
    if (path === '/rest/v1/sections' && method === 'PATCH' && param('chapter_id')) {
      const p = body();
      const ids = param('chapter_id').replace(/^in\.\(|\)$/g, '').split(',').map((x) => x.replace(/"/g, ''));
      store.writes.push({ table: 'sections', bulk: ids, filter: param('needs_review'), body: p });
      if (mode('reviewSlow')) await delay(mode('reviewSlow'));
      if (mode('reviewError')) { globalThis.__modes.reviewError--; return json(r, 500, { message: 'mock' }); }
      const rows = [];
      for (const bid of Object.keys(store.outline)) for (const c of store.outline[bid]) {
        if (!ids.includes(c.id)) continue;
        for (const x of c.sections) if (x.needs_review) { Object.assign(x, p); rows.push({ id: x.id, updated_at: now() }); }
      }
      return json(r, 200, rows);
    }
    if (path === '/rest/v1/sections' && method === 'PATCH') {
      const p = body();
      store.writes.push({ table: 'sections', id: eq('id'), body: p });
      if (mode('statusError')) return json(r, 500, { message: 'mock' });
      const hit = sectionOf(eq('id'));
      if (!hit) return json(r, 200, []);
      Object.assign(hit.s, p);
      return json(r, 200, [{ id: hit.s.id, updated_at: now() }]);
    }
    if (path === '/rest/v1/section_versions' && method === 'GET') {
      // Several texts by id (getSectionTexts, E12 fix batch 2: "Also in another section").
      if (/^in\.\(/.test(param('id') || '')) {
        store.textReads = (store.textReads || 0) + 1;
        if (mode('textsError')) return json(r, 500, { message: 'mock' });
        const ids = param('id').slice(4, -1).split(',').map((x) => x.replace(/"/g, ''));
        return json(r, 200, copy(versions.filter((v) => ids.includes(v.id)).map((v) => ({ id: v.id, content: v.content }))));
      }
      if (param('id')) { const v = versionOf(eq('id')); return json(r, 200, v ? [copy(v)] : []); }
      if (mode('versionsError')) return json(r, 500, { message: 'mock' });
      const list = versions.filter((v) => v.section_id === eq('section_id')).sort((a, b) => b.version_no - a.version_no)
        .map(({ content, ...rest }) => rest);
      return json(r, 200, copy(list));
    }
    if (path === '/rest/v1/section_drafts' && method === 'GET') {
      const d = drafts[eq('section_id')];
      return json(r, 200, d ? [copy(d)] : []);
    }
    if (path === '/rest/v1/section_drafts' && method === 'POST') {
      const p = body();
      store.writes.push({ table: 'section_drafts', body: p });
      store.timeline.push(['draft', Date.now()]);
      if (mode('draftDelay')) await delay(mode('draftDelay'));
      if (mode('draftError')) return json(r, 500, { message: 'mock' });
      if (!sectionOf(p.section_id)) return json(r, 403, { code: '42501', message: 'draft_owner' });
      if (p.content.length > 100000) return json(r, 400, { code: '23514', message: 'violates check constraint' });
      drafts[p.section_id] = { content: p.content, base_version_id: p.base_version_id, saved_at: now() };
      return json(r, 201, [{ section_id: p.section_id, saved_at: drafts[p.section_id].saved_at }]);
    }
    if (path === '/rest/v1/rpc/save_version') {
      const p = body();
      store.writes.push({ table: 'rpc', fn: 'save_version', body: p });
      store.timeline.push(['save_version', Date.now()]);
      if (mode('versionDelay')) await delay(mode('versionDelay'));
      if (mode('versionError')) return json(r, 500, { message: 'mock' });
      const hit = sectionOf(p.p_section_id);
      if (!hit) return json(r, 400, { code: 'P0002', message: 'section_not_found' });
      const s = hit.s;
      if (p.p_content.length > 100000) return fail(r, 'P0001', 'section_too_long');
      // 0019: no blank first version.
      if (!s.current_version_id && !p.p_content.trim()) return fail(r, 'P0001', 'empty_first_version');
      if (p.p_make_current) {
        if ((s.current_version_id || null) !== (p.p_base_version_id || null)) return fail(r, 'P0001', 'version_conflict');
        const curV = versionOf(s.current_version_id);
        if (curV && curV.content === p.p_content) { delete drafts[s.id]; return json(r, 200, { id: curV.id, version_no: curV.version_no, word_count: curV.word_count, created_at: curV.created_at, created: false }); }
      }
      const keep = s.current_version_id;
      const v = addVersion(s, p.p_content, 'manual', { created_at: now() });
      if (!p.p_make_current) s.current_version_id = keep;
      else if (s.status === 'not_started') s.status = 'draft';
      delete drafts[s.id];
      return json(r, 200, { id: v.id, version_no: v.version_no, word_count: v.word_count, created_at: v.created_at, created: true });
    }
    if (path === '/rest/v1/rpc/restore_version') {
      const p = body();
      store.writes.push({ table: 'rpc', fn: 'restore_version', body: p });
      if (mode('restoreError')) return json(r, 500, { message: 'mock' });
      const hit = sectionOf(p.p_section_id);
      if (!hit) return json(r, 400, { code: 'P0002', message: 'section_not_found' });
      const s = hit.s;
      if ((s.current_version_id || null) !== (p.p_base_version_id || null)) return fail(r, 'P0001', 'version_conflict');
      const old = versionOf(p.p_version_id);
      if (!old || old.section_id !== s.id) return json(r, 400, { code: 'P0002', message: 'version_not_found' });
      const curV = versionOf(s.current_version_id);
      if (drafts[s.id] && drafts[s.id].content !== (curV ? curV.content : '')) return fail(r, 'P0001', 'unsaved_draft');
      delete drafts[s.id];
      // 0020: restoring a partial version is "Kept partial text from vN".
      const v = addVersion(s, old.content, 'restore', { label: `${old.partial ? 'Kept partial text from v' : 'Restored from v'}${old.version_no}`, created_at: now() });
      return json(r, 200, { id: v.id, version_no: v.version_no, word_count: v.word_count, created_at: v.created_at, created: true });
    }
    // E10.2: the run row (0020 section_runs) and Stop (request_section_stop, not an AI call).
    if (path === '/rest/v1/section_runs' && method === 'GET') {
      const run = store.runs[eq('section_id')];
      return json(r, 200, run ? [copy(run)] : []);
    }
    if (path === '/rest/v1/rpc/request_section_stop') {
      const p = body();
      store.writes.push({ table: 'rpc', fn: 'request_section_stop', body: p });
      if (mode('stopError')) return json(r, 500, { message: 'mock' });
      const run = Object.values(store.runs).find((x) => x.run_id === p.p_run_id && x.state === 'running');
      if (run) run.stop_requested_at = now();
      return json(r, 200, !!run);
    }
    // E10.3: apply_suggestion, with the checks of 0021.
    if (path === '/rest/v1/rpc/apply_suggestion') {
      const p = body();
      store.writes.push({ table: 'rpc', fn: 'apply_suggestion', body: p });
      if (mode('applyDelay')) await delay(mode('applyDelay'));
      if (mode('applyError')) return json(r, 500, { message: 'mock' });
      const sg = store.suggestions[p.p_suggestion_id];
      if (!sg) return json(r, 400, { code: 'P0002', message: 'suggestion_not_found' });
      const hit = sectionOf(sg.section_id);
      if (!hit) return json(r, 400, { code: 'P0002', message: 'section_not_found' });
      const s = hit.s;
      if (sg.used_at) return fail(r, 'P0001', 'suggestion_used');
      if (mode('expired') || Date.now() - Date.parse(sg.created_at) > 3600e3) return fail(r, 'P0001', 'suggestion_expired');
      const base = versionOf(p.p_base_version_id);
      const sgBase = versionOf(sg.base_version_id);
      if (!base || base.section_id !== s.id || (sgBase && base.version_no < sgBase.version_no)) return fail(r, 'P0001', 'version_conflict');
      if (s.current_version_id !== base.id) return fail(r, 'P0001', 'version_conflict');
      if (drafts[s.id] && drafts[s.id].content !== base.content) return fail(r, 'P0001', 'unsaved_draft');
      const run = store.runs[s.id];
      if (run && run.state === 'running' && Date.now() - Date.parse(run.heartbeat_at) < 20000 && Date.now() - Date.parse(run.started_at) < 160000) return fail(r, 'P0001', 'run_in_progress');
      // Only the passage changed: the text before the output + the selection + the text after it = the base text.
      const full = p.p_full_text;
      let okText = false;
      for (let i = full.indexOf(sg.output); i >= 0 && !okText; i = full.indexOf(sg.output, i + 1)) {
        okText = full.slice(0, i) + sg.selection + full.slice(i + sg.output.length) === base.content;
      }
      if (!okText) return fail(r, 'P0001', 'suggestion_mismatch');
      if (full.length > 100000) return fail(r, 'P0001', 'section_too_long');
      const v = addVersion(s, full, sg.action, { created_at: now() });
      if (s.status === 'not_started') s.status = 'draft';
      if (!store.books[hit.bid].pos || !store.books[hit.bid].pos.locked_at) s.needs_review = true;
      delete drafts[s.id];
      sg.used_at = now();
      sg.version_id = v.id;
      return json(r, 200, { id: v.id, version_no: v.version_no, word_count: v.word_count, created_at: v.created_at, source: v.source });
    }
    // E12 fix batch 2: a book's last Write calls' input (listBookWriteInputs), newest first.
    if (path === '/rest/v1/ai_usage' && method === 'GET') return json(r, 200, copy((store.bookWrites || []).map((x) => ({ input_tokens: x }))));
    // E12 fix batch 2 (23b): this month's usage for the Generate chapter cost line (0025 usage_month).
    if (path === '/rest/v1/rpc/usage_month') {
      store.usageReads = (store.usageReads || 0) + 1;
      if (mode('usageError')) return json(r, 500, { message: 'mock' });
      return json(r, 200, copy(store.usage || { month_start: '2026-10-01T00:00:00+00:00', resets: '2026-11-01T00:00:00+00:00', limit: 2000000, tokens: 790000,
        by_stage: [{ stage: 'section_write', model: 'claude-sonnet-5-5', calls: 10, input: 84000, output: 6000 }] }));
    }
    // E12 fix batch 2 (22e): a section's used suggestions (listUsedSuggestions).
    if (path === '/rest/v1/section_suggestions' && method === 'GET') {
      store.sugReads = (store.sugReads || 0) + 1;
      if (mode('sugError')) return json(r, 500, { message: 'mock' });
      const sid = eq('section_id');
      const list = Object.values(store.suggestions).filter((x) => x.section_id === sid && x.version_id)
        .map((x) => ({ id: x.id, action: x.action, selection: x.selection, output: x.output, version_id: x.version_id, used_at: x.used_at }));
      return json(r, 200, copy(list));
    }
    // E10.4: the last AI check of a section (0022) and the Research rows (listResearch).
    if (path === '/rest/v1/section_checks' && method === 'GET') {
      if (mode('checkLoadError')) return json(r, 500, { message: 'mock' });
      const row = store.checks[eq('section_id')];
      return json(r, 200, row ? [copy(row)] : []);
    }
    // G5: Keep as is (0024 kept_findings), with the checks of its guard.
    if (path === '/rest/v1/kept_findings' && method === 'GET') {
      if (mode('keptLoadError')) return json(r, 500, { message: 'mock' });
      return json(r, 200, copy(store.kept[eq('section_id')] || []));
    }
    if (path === '/rest/v1/kept_findings' && method === 'POST') {
      const p = body();
      store.writes.push({ table: 'kept_findings', body: p });
      if (mode('keepDelay')) await delay(mode('keepDelay'));
      if (mode('keepError')) return json(r, 500, { message: 'mock' });
      const list = store.kept[p.section_id] = store.kept[p.section_id] || [];
      if (list.length >= 50 || mode('keptLimit')) return fail(r, 'P0001', 'kept_limit');
      const chkRow = store.checks[p.section_id];
      if (!p.quote) {
        // The guard compares the timestamps in Postgres: here the exact string the page read stands for it.
        if (!chkRow || p.check_at !== chkRow.checked_at || !chkRow.findings.some((f) => f.quote === '' && f.message === p.message)) return fail(r, 'P0001', 'kept_gap_not_in_check');
        store.kept[p.section_id] = list.filter((k) => k.quote || k.check_at === p.check_at);
      }
      const dup = store.kept[p.section_id].some((k) => (p.quote ? k.quote === p.quote && k.type === p.type : !k.quote && k.check_at === p.check_at && k.message === p.message));
      if (dup) return json(r, 409, { code: '23505', message: 'duplicate key value violates unique constraint "kept_findings_quote_key"', details: '' });
      const row = { id: uid('9'), type: p.type, message: p.message, quote: p.quote, check_at: p.quote ? null : p.check_at, created_at: now() };
      store.kept[p.section_id].unshift(row);
      const single = /vnd\.pgrst\.object/.test(req.headers()['accept'] || '');
      return json(r, 201, single ? copy(row) : [copy(row)]);
    }
    if (path === '/rest/v1/kept_findings' && method === 'DELETE') {
      store.writes.push({ table: 'kept_findings', del: eq('id') });
      if (mode('undoError')) return json(r, 500, { message: 'mock' });
      for (const sid of Object.keys(store.kept)) store.kept[sid] = store.kept[sid].filter((k) => k.id !== eq('id'));
      return json(r, 204);
    }
    if (path === '/rest/v1/competitors' && method === 'GET') return json(r, 200, copy(store.research.competitors));
    if (path === '/rest/v1/research_sources' && method === 'GET') return json(r, 200, copy(store.research.sources));
    if (path === '/rest/v1/research_insights' && method === 'GET') return json(r, 200, store.research.insights ? [copy(store.research.insights)] : []);
    if (path === '/functions/v1/generate') {
      // Generate streams through the page's fetch (see the init script below), never through here.
      store.calls.push('ERR generate reached the route');
      return json(r, 500, { error: 'server_error' });
    }
    if (path === '/rest/v1/pen_names' && method === 'GET') return json(r, 200, [{ id: PA, name: 'Nora Hale', voice: {} }]);
    // E17 Part 4: book parts (0035), only with globalThis.__modes.parts (other tests see no parts, as before 0035).
    if (mode('parts') && /^\/rest\/v1\/(rpc\/(book_parts_json|save_part_version|restore_part_version|apply_part_suggestion|apply_part_draft|copy_bio_to_about|set_also_by)|book_parts|book_part_versions|book_part_drafts)$/.test(path)) {
      const P = store.parts;
      const partById = (id) => { for (const bid of Object.keys(P.rows)) { const x = P.rows[bid].find((y) => y.id === id); if (x) return x; } return null; };
      const pv = (id) => P.versions.find((v) => v.id === id) || null;
      const addPv = (row, content, source, extra = {}) => {
        const v = { id: uid('8'), part_id: row.id, version_no: P.versions.filter((x) => x.part_id === row.id).length + 1, content, word_count: count(content), source, label: null, partial: false, created_at: now(), ...extra };
        P.versions.push(v);
        row.current_version_id = v.id;
        return v;
      };
      if (path === '/rest/v1/rpc/book_parts_json') {
        if (mode('partsError')) { globalThis.__modes.partsError--; return json(r, 500, { message: 'mock' }); }
        const bid = body().p_book_id;
        const rows = P.rows[bid] || [];
        return json(r, 200, {
          parts: rows.map((x) => { const v = pv(x.current_version_id); const d = P.drafts[x.id];
            return { id: x.id, kind: x.kind, enabled: x.enabled, status: x.status, version_id: x.current_version_id, version_no: v ? v.version_no : null, words: v ? v.word_count : 0,
              has_draft: !!d && d.content.trim() !== (v ? v.content : '').trim() }; }),
          also_by: copy(P.alsoBy[bid] || []), now: now(),
          candidates: copy((P.others[bid] || []).filter((o) => !(P.alsoBy[bid] || []).some((e) => e.book_id === o.id)).map(({ id, title, subtitle }) => ({ id, title, subtitle }))) });
      }
      // 0035 copy_bio_to_about: typed draft text first becomes a version (not current), then the bio is the new current one.
      if (path === '/rest/v1/rpc/copy_bio_to_about') {
        const f = body();
        store.writes.push({ table: 'rpc', fn: 'copy_bio_to_about', body: f });
        if (mode('copyError')) { globalThis.__modes.copyError--; return json(r, 500, { message: 'mock' }); }
        const x = (P.rows[f.p_book_id] || []).find((y) => y.kind === 'about_author');
        if (!x) return json(r, 400, { code: 'P0002', message: 'part_not_found' });
        if ((x.current_version_id || null) !== (f.p_base_version_id || null)) return fail(r, 'P0001', 'version_conflict');
        const bio = store.penBio;
        if (!bio || !bio.trim()) return fail(r, 'P0001', 'bio_empty');
        const c = pv(x.current_version_id);
        const d = P.drafts[x.id];
        if (d && d.content.trim() && d.content !== (c ? c.content : '')) { const keep = x.current_version_id; addPv(x, d.content, 'manual'); x.current_version_id = keep; }
        delete P.drafts[x.id];
        if (c && c.content === bio) return json(r, 200, { id: c.id, version_no: c.version_no, word_count: c.word_count, created_at: c.created_at, created: false });
        const v = addPv(x, bio, 'bio_copy');
        return json(r, 200, { id: v.id, version_no: v.version_no, word_count: v.word_count, created_at: v.created_at, created: true });
      }
      // 0035 set_also_by: the whole list in one call, the same checks and messages as the SQL.
      if (path === '/rest/v1/rpc/set_also_by') {
        const f = body();
        store.writes.push({ table: 'rpc', fn: 'set_also_by', body: f });
        if (mode('alsoByError')) { globalThis.__modes.alsoByError--; return json(r, 500, { message: 'mock' }); }
        const bid = f.p_book_id;
        const bad = (details) => json(r, 400, { code: '22023', message: 'also_by_bad', details });
        if (!P.rows[bid]) return json(r, 400, { code: 'P0002', message: 'book_not_found' });
        const list = f.p_entries;
        if (!Array.isArray(list)) return bad('Send the list of books.');
        if (list.length > 20) return bad('Also by lists at most 20 books.');
        const out = [];
        const seen = new Set();
        const old = (P.alsoBy[bid] || []);
        for (const e of list) {
          if (!e || typeof e !== 'object' || Array.isArray(e)) return bad('Each entry is a book or a typed title.');
          if ('book_id' in e) {
            if (Object.keys(e).length !== 1) return bad('A ticked entry has a book only.');
            if (seen.has(e.book_id)) return bad('A book is listed once.');
            seen.add(e.book_id);
            const o = (P.others[bid] || []).find((y) => y.id === e.book_id);
            const was = old.find((y) => y.book_id === e.book_id);
            if (!o && !was) return fail(r, 'P0001', 'also_by_not_allowed');
            out.push({ position: out.length + 1, book_id: e.book_id, title: o ? o.title : was.title, subtitle: o ? o.subtitle : was.subtitle, valid: o ? true : was.valid });
          } else {
            if (Object.keys(e).some((k) => k !== 'title' && k !== 'subtitle') || typeof e.title !== 'string' || !(e.subtitle === undefined || e.subtitle === null || typeof e.subtitle === 'string')) return bad('A typed entry has a title and can have a subtitle.');
            const t = e.title.replace(/^[ \t\n\r\f\v]+|[ \t\n\r\f\v]+$/g, '');
            const sub = (e.subtitle || '').replace(/^[ \t\n\r\f\v]+|[ \t\n\r\f\v]+$/g, '') || null;
            if ([...t].length < 1 || [...t].length > 200) return bad('A title has 1 to 200 characters.');
            if (sub && [...sub].length > 200) return bad('A subtitle has at most 200 characters.');
            out.push({ position: out.length + 1, book_id: null, title: t, subtitle: sub, valid: true });
          }
        }
        P.alsoBy[bid] = out;
        return json(r, 200, copy(out));
      }
      if (path === '/rest/v1/book_parts' && method === 'GET') {
        // E17 Part 8: partTextSlow (ms) holds the part read, so the 84 loading lines show.
        if (mode('partTextSlow')) await delay(mode('partTextSlow'));
        const x = partById(eq('id')); return json(r, 200, x ? [{ id: x.id, current_version_id: x.current_version_id }] : []);
      }
      if (path === '/rest/v1/book_parts' && method === 'PATCH') {
        const x = partById(eq('id'));
        const f = body();
        store.writes.push({ table: 'book_parts', id: eq('id'), body: f });
        if (mode('partSetError')) { globalThis.__modes.partSetError--; return json(r, 500, { message: 'mock' }); }
        if (!x) return json(r, 200, []);
        if (Object.keys(f).some((k) => k !== 'enabled' && k !== 'status')) return fail(r, 'P0001', 'part_fixed');
        Object.assign(x, f, { updated_at: now() });
        return json(r, 200, [{ id: x.id, enabled: x.enabled, status: x.status, updated_at: x.updated_at }]);
      }
      if (path === '/rest/v1/book_part_versions' && method === 'GET') {
        if (param('id')) { const v = pv(eq('id')); return json(r, 200, v ? [copy(v)] : []); }
        return json(r, 200, copy(P.versions.filter((v) => v.part_id === eq('part_id')).sort((a, b) => b.version_no - a.version_no).map(({ content, ...rest }) => rest)));
      }
      if (path === '/rest/v1/book_part_drafts' && method === 'GET') { const d = P.drafts[eq('part_id')]; return json(r, 200, d ? [copy(d)] : []); }
      if (path === '/rest/v1/book_part_drafts' && method === 'POST') {
        const f = body();
        store.writes.push({ table: 'book_part_drafts', body: f });
        // E17 Part 8: partDraftError (n) fails, partDraftOffline (n) drops the connection.
        if (mode('partDraftOffline') > 0) { globalThis.__modes.partDraftOffline--; return r.abort('internetdisconnected'); }
        if (mode('partDraftError') > 0) { globalThis.__modes.partDraftError--; return json(r, 500, { message: 'mock' }); }
        const x = partById(f.part_id);
        if (!x) return json(r, 403, { code: '42501', message: 'draft_owner' });
        if (x.kind === 'epigraph' && f.content.length > 1000) return fail(r, 'P0001', 'part_too_long');
        P.drafts[x.id] = { content: f.content, base_version_id: f.base_version_id, saved_at: now() };
        return json(r, 201, [{ part_id: x.id, saved_at: P.drafts[x.id].saved_at }]);
      }
      if (path === '/rest/v1/rpc/save_part_version') {
        const f = body();
        store.writes.push({ table: 'rpc', fn: 'save_part_version', body: f });
        const x = partById(f.p_part_id);
        if (!x) return json(r, 400, { code: 'P0002', message: 'part_not_found' });
        if (x.kind === 'epigraph' && f.p_content.length > 1000) return fail(r, 'P0001', 'part_too_long');
        if (!x.current_version_id && !f.p_content.trim()) return fail(r, 'P0001', 'empty_first_version');
        if (f.p_make_current) {
          if ((x.current_version_id || null) !== (f.p_base_version_id || null)) return fail(r, 'P0001', 'version_conflict');
          const c = pv(x.current_version_id);
          if (c && c.content === f.p_content) { delete P.drafts[x.id]; return json(r, 200, { id: c.id, version_no: c.version_no, word_count: c.word_count, created_at: c.created_at, created: false }); }
        }
        const keep = x.current_version_id;
        const v = addPv(x, f.p_content, 'manual');
        if (!f.p_make_current) x.current_version_id = keep;
        delete P.drafts[x.id];
        return json(r, 200, { id: v.id, version_no: v.version_no, word_count: v.word_count, created_at: v.created_at, created: true });
      }
      // E17 Part 6: apply_part_suggestion, with the checks of 0035 in its order.
      if (path === '/rest/v1/rpc/apply_part_suggestion') {
        const f = body();
        store.writes.push({ table: 'rpc', fn: 'apply_part_suggestion', body: f });
        if (mode('applyError')) return json(r, 500, { message: 'mock' });
        if (f.p_full_text == null) return fail(r, '22023', 'bad_content');
        const sg = P.suggestions[f.p_suggestion_id];
        if (!sg) return json(r, 400, { code: 'P0002', message: 'suggestion_not_found' });
        const x = partById(sg.part_id);
        if (!x) return json(r, 400, { code: 'P0002', message: 'part_not_found' });
        if (sg.used_at) return fail(r, 'P0001', 'suggestion_used');
        if (mode('expired') || Date.now() - Date.parse(sg.created_at) > 3600e3) return fail(r, 'P0001', 'suggestion_expired');
        const base = pv(f.p_base_version_id), sgBase = pv(sg.base_version_id);
        if (!base || base.part_id !== x.id || (sgBase && base.version_no < sgBase.version_no) || x.current_version_id !== base.id) return fail(r, 'P0001', 'version_conflict');
        if (P.drafts[x.id] && P.drafts[x.id].content.trim() && P.drafts[x.id].content !== base.content) return fail(r, 'P0001', 'unsaved_draft');
        const full = f.p_full_text;
        let okText = false;
        for (let i = full.indexOf(sg.output); i >= 0 && !okText; i = full.indexOf(sg.output, i + 1)) {
          okText = full.slice(0, i) + sg.selection + full.slice(i + sg.output.length) === base.content;
        }
        if (!okText) return fail(r, 'P0001', 'suggestion_mismatch');
        if (full.length > 20000) return fail(r, 'P0001', 'part_too_long');
        const v = addPv(x, full, sg.action);
        delete P.drafts[x.id];
        sg.used_at = now();
        sg.version_id = v.id;
        return json(r, 200, { id: v.id, version_no: v.version_no, word_count: v.word_count, created_at: v.created_at, source: v.source });
      }
      // E18 (0036 apply_part_draft): a first draft on an empty part, with the checks of 0036 in its order.
      // The test puts the row in store.parts.suggestions: { id, part_id, action: 'ai_draft', output, notes, used_at, created_at }.
      if (path === '/rest/v1/rpc/apply_part_draft') {
        const f = body();
        store.writes.push({ table: 'rpc', fn: 'apply_part_draft', body: f });
        if (mode('applyDraftError')) { globalThis.__modes.applyDraftError--; return json(r, 500, { message: 'mock' }); }
        if (mode('applyDraftDelay')) await delay(mode('applyDraftDelay'));
        const sg = P.suggestions[f.p_suggestion_id];
        if (!sg) return json(r, 400, { code: 'P0002', message: 'suggestion_not_found' });
        const x = partById(sg.part_id);
        if (!x) return json(r, 400, { code: 'P0002', message: 'part_not_found' });
        if (sg.action !== 'ai_draft') return fail(r, 'P0001', 'suggestion_mismatch');
        if (sg.used_at) return fail(r, 'P0001', 'suggestion_used');
        if (Date.now() - Date.parse(sg.created_at) > 3600e3) return fail(r, 'P0001', 'suggestion_expired');
        if (!x.enabled) return fail(r, 'P0001', 'part_off');
        const c = pv(x.current_version_id);
        const d = P.drafts[x.id];
        if ((c && c.content.trim()) || (d && d.content.trim())) return fail(r, 'P0001', 'part_not_empty');
        let t;
        if (x.kind === 'dedication') {
          if (!Number.isInteger(f.p_pick) || f.p_pick < 1 || f.p_pick > 3) return json(r, 400, { code: '22023', message: 'bad_pick' });
          t = sg.notes.ideas[f.p_pick - 1];
        } else {
          if (f.p_pick != null) return json(r, 400, { code: '22023', message: 'bad_pick' });
          t = sg.output;
        }
        const v = addPv(x, t, 'ai_draft');
        if (x.status === 'final') x.status = 'draft';
        delete P.drafts[x.id];
        sg.used_at = now();
        sg.version_id = v.id;
        return json(r, 200, { id: v.id, version_no: v.version_no, word_count: v.word_count, source: v.source });
      }
      if (path === '/rest/v1/rpc/restore_part_version') {
        const f = body();
        store.writes.push({ table: 'rpc', fn: 'restore_part_version', body: f });
        const x = partById(f.p_part_id);
        if (!x) return json(r, 400, { code: 'P0002', message: 'part_not_found' });
        if ((x.current_version_id || null) !== (f.p_base_version_id || null)) return fail(r, 'P0001', 'version_conflict');
        const old = pv(f.p_version_id);
        if (!old || old.part_id !== x.id) return json(r, 400, { code: 'P0002', message: 'version_not_found' });
        delete P.drafts[x.id];
        const v = addPv(x, old.content, 'restore', { label: `Restored from v${old.version_no}` });
        return json(r, 200, { id: v.id, version_no: v.version_no, word_count: v.word_count, created_at: v.created_at, created: true });
      }
      return json(r, 404, { code: 'PGRST202', message: 'mock: not here' });
    }
    if (path.startsWith('/rest/v1/')) return json(r, 200, []);
    return json(r, 404, { message: 'mock: unknown' });
  }

  await ctx.route('**/supabase-js@2.49.4/dist/umd/supabase.js', (r) => r.fulfill({ path: `${CACHE}/supabase-2.49.4.js`, contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' } }));
  if (!globalThis.__withFonts) await ctx.route('**/fonts.googleapis.com/**', (r) => r.abort());
  const session = {
    access_token: 'mock.eyJzdWIiOiJtb2NrIn0.mock', refresh_token: 'mock', token_type: 'bearer',
    expires_in: 3600 * 24 * 365, expires_at: Math.floor(Date.now() / 1000) + 3600 * 24 * 365,
    user: { id: U, aud: 'authenticated', role: 'authenticated', email: 'adnan@example.com',
      user_metadata: { full_name: 'Adnan' }, app_metadata: {}, created_at: ago(30) }
  };
  await ctx.addInitScript((s) => { try { localStorage.setItem('sb-hmtxnbgfzwqawfulwwrg-auth-token', s); } catch (e) {} }, JSON.stringify(session));
  // E17 N1: the right panel is hidden by default. The older tests use it, so they start with it open
  // (as a writer who opened it once). A test sets globalThis.__panelFresh = true to start with no key.
  // Set once per run on the site's origin (init scripts stay in the session, so no init script here).
  await page.goto('http://127.0.0.1:5500/robots.txt');
  await page.evaluate((fresh) => {
    try { sessionStorage.removeItem('__blockPanel'); } catch (e) {}
    try { if (fresh) localStorage.removeItem('nicheink.write.panel'); else localStorage.setItem('nicheink.write.panel', 'open'); } catch (e) {}
  }, !!globalThis.__panelFresh);
  // E10.2: Generate streams, and route.fulfill sends a body all at once. So the page's fetch
  // answers /functions/v1/generate itself, with a stream the test drives step by step:
  //   window.__gen.send(event, data), .close(), .fail(); .refuse = { status, body } answers JSON.
  //   .requests: what Write sent (body, headers); .aborted / .cancelled: the browser closed it.
  await ctx.addInitScript(() => {
    const enc = new TextEncoder();
    const g = window.__gen = { requests: [], refuse: null, ctrl: null, aborted: false, cancelled: false, open: false,
      send(event, data) { if (g.ctrl && g.open) g.ctrl.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)); },
      ping() { if (g.ctrl && g.open) g.ctrl.enqueue(enc.encode(': ping\n\n')); },
      close() { if (g.ctrl && g.open) { g.open = false; g.ctrl.close(); } },
      fail() { if (g.ctrl && g.open) { g.open = false; g.ctrl.error(new TypeError('network')); } } };
    // E10.3: Improve (not streamed). The test answers each request: window.__imp.reply(status, body);
    // .requests: what Write sent; .aborted: Cancel closed the request.
    const imp = window.__imp = { requests: [], pending: [], aborted: 0,
      reply(status, body) {
        const p = imp.pending.shift();
        if (p) p.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
        return !!p;
      },
      // G3 P8: the connection is lost (fetch rejects with a TypeError, as a browser does).
      fail() {
        const p = imp.pending.shift();
        if (p) p.reject(new TypeError('Failed to fetch'));
        return !!p;
      } };
    // E10.4: the AI section check (not streamed). The test answers: window.__chk.reply(status, body);
    // .requests: [{ body, at }] (at: Date.now() when the page sent it).
    const chk = window.__chk = { requests: [], pending: [],
      reply(status, body) {
        const p = chk.pending.shift();
        if (p) p.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
        return !!p;
      },
      // G3 P8: the connection is lost.
      fail() {
        const p = chk.pending.shift();
        if (p) p.reject(new TypeError('Failed to fetch'));
        return !!p;
      } };
    // E18: part_draft. .requests: what Write sent; .reply(status, body); .fail(): the connection is lost.
    const drf = window.__drf = { requests: [], pending: [],
      reply(status, body) {
        const p = drf.pending.shift();
        if (p) p.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
        return !!p;
      },
      fail() {
        const p = drf.pending.shift();
        if (p) p.reject(new TypeError('Failed to fetch'));
        return !!p;
      } };
    // v4 Part 5a: figure_suggest (not streamed). .requests: what the page sent (body); .reply(status, body);
    // .fail(): the connection is lost; .aborted: how many calls the page closed.
    const fig = window.__fig = { requests: [], pending: [], aborted: 0,
      reply(status, body) {
        const p = fig.pending.shift();
        if (p) p.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
        return !!p;
      },
      fail() {
        const p = fig.pending.shift();
        if (p) p.reject(new TypeError('Failed to fetch'));
        return !!p;
      } };
    const orig = window.fetch;
    window.fetch = function (url, init) {
      if (!/\/functions\/v1\/generate$/.test(String(url))) return orig.apply(this, arguments);
      const sent = JSON.parse(init.body);
      if (sent.stage === 'section_check') {
        chk.requests.push({ body: sent, at: Date.now() });
        return new Promise((resolve, reject) => chk.pending.push({ resolve, reject }));
      }
      if (sent.stage === 'figure_suggest') {
        fig.requests.push(sent);
        return new Promise((resolve, reject) => {
          const entry = { resolve, reject };
          fig.pending.push(entry);
          if (init.signal) init.signal.addEventListener('abort', () => {
            fig.aborted++;
            fig.pending = fig.pending.filter((x) => x !== entry);
            reject(new DOMException('aborted', 'AbortError'));
          });
        });
      }
      // E18: a part's first draft (not streamed). The test answers: window.__drf.reply(status, body) or .fail().
      if (sent.stage === 'part_draft') {
        drf.requests.push({ body: sent, headers: init.headers });
        return new Promise((resolve, reject) => drf.pending.push({ resolve, reject }));
      }
      if (sent.stage === 'section_improve' || sent.stage === 'part_improve') {   // E17: part_improve answers the same way
        imp.requests.push({ body: sent, headers: init.headers });
        return new Promise((resolve, reject) => {
          const entry = { resolve, reject };
          imp.pending.push(entry);
          if (init.signal) init.signal.addEventListener('abort', () => {
            imp.aborted++;
            imp.pending = imp.pending.filter((x) => x !== entry);
            reject(new DOMException('aborted', 'AbortError'));
          });
        });
      }
      g.requests.push({ body: sent, headers: init.headers });
      if (g.refuse) {
        const { status, body } = g.refuse;
        g.refuse = null;
        return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
      }
      g.aborted = false; g.cancelled = false;
      const body = new ReadableStream({ start(c) { g.ctrl = c; g.open = true; }, cancel() { g.cancelled = true; g.open = false; } });
      if (init.signal) init.signal.addEventListener('abort', () => { g.aborted = true; if (g.open) { g.open = false; try { g.ctrl.error(new DOMException('aborted', 'AbortError')); } catch (e) { /* closed */ } } });
      return Promise.resolve(new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream; charset=utf-8' } }));
    };
  });
};

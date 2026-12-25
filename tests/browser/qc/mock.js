// Mock for the qc suite (07 Quality Control, E14.3). Nothing reaches Supabase.
// It answers as 0028 does: qc_runs refuses a stale run (P0001 qc_stale) and a bad
// results shape, qc_dismissed is unique per (book, rule, issue_key) (23505).
// Tests change globalThis.__store and globalThis.__modes.
//   __modes: qcFail (n calls), qcSlow (ms), markFail, runFail ({ status, code, message }, n in runFailN),
//   runSlow (ms), stale (n saves), okFail (n calls), okLimit, okSlow (ms), undoFail (n calls), versionSlow (ms),
//   versionFail, draftFail (06 cannot save)
//   08 Format (E13.2): format_json and book_formats answer from store.format, so 07's links open 08.
//   Promise check (generate v26, stage promise_check): store.checks holds book_checks. store.plan[n] sets chapter n's
//   answer ({ verdict, reason, quote, section_id, unsourced }; default keeps). __modes.prFail { n: code } fails chapter n
//   once; code 'network' drops the connection, 'saved' saves the check and then drops it. prSlow (ms), prHold (a chapter
//   number waits until the test clears it), usage (usage_month reply), usageFail, usageSlow (ms).
//   E17 Part 8 (0035): store.parts (8 rows, all off), store.alsoBy. qc_json has book_parts and data.book_parts (a mirror
//   of part_file_list, mock only); the key adds [kind, status, version] of every part that is on (qc_inputs_key);
//   qc_dismissed refuses part_empty and part_not_final (23514, as 0035), and E18 part_blanks (as 0036). __modes.parts
//   answers the 06 part reads.
//   v4 Part 7 (0045): the 6 figure rules, 3 of them refused by qc_dismissed; outline_json has figures and draft_figures.
//   QC.token(page, figure) makes a figure line with the page's own code (07 open).
// E18.2: __modes.s0038 serves format_json as after 0038 (5 parts keys, no also_by column, no also_by_valid or
//   candidates); the default is the live shape (7 keys, the column, both keys).
const U = '00000000-0000-4000-8000-000000000001';
const PA = 'aaaaaaaa-0000-4000-8000-00000000000a';
const QB = 'c1c1c1c1-0000-4000-8000-000000000001';   // the book of design 52, 53

const SYL = ['ba', 'ko', 'li', 'mu', 'ne', 'ro', 'si', 'ta', 'vu', 'za'];
let nonce = 0;
/** A made-up word, never twice in a row: sentences of 6 words are under the repeat rule (8 words). */
const word = () => { let i = ++nonce % 9000, w = ''; for (let k = 0; k < 4; k++) { w += SYL[i % 10]; i = Math.floor(i / 10); } return w; };
const sentence = () => { const s = Array.from({ length: 6 }, word).join(' '); return `${s.charAt(0).toUpperCase()}${s.slice(1)}.`; };
const para = (n) => Array.from({ length: n }, sentence).join(' ');
const text = (paras = 8) => Array.from({ length: paras }, () => para(8)).join('\n\n');

const uid = (p, n) => `${p}${String(n).padStart(7, '0')}-0000-4000-8000-000000000000`;

async function setupQc(page) {
  const ctx = page.context();
  await ctx.unrouteAll();
  const ago = (d) => new Date(Date.now() - d * 86400e3).toISOString();
  const now = () => new Date().toISOString();
  const copy = (x) => JSON.parse(JSON.stringify(x));
  let seq = 0;
  const count = (md) => String(md || '').split(/\s+/).filter(Boolean).length;

  const version = (content) => ({ id: uid('7', ++seq), version_no: 1, content, partial: false, word_count: count(content), source: 'manual', label: null, created_at: ago(1) });
  const sec = (position, title, extra = {}) => ({ id: uid('5', ++seq), position, title, status: 'final', needs_review: false, ai: 'draft', unsaved: false, run: null, word_target: 300,
    version: version(text()), ...extra });
  const chap = (position, kind, title, sections) => ({ id: uid('c', ++seq), position, kind, title, objective: kind === 'chapter' ? 'Reader can do this.' : null, needs_review: false, include_examples: true, include_exercise: true, unsourced: [], sections });

  const chapters = [
    chap(0, 'intro', 'Introduction', [sec(1, 'Why small habits win')]),
    ...['Start small', 'Five minute reviews', 'Spaced practice', 'Quiet corners', 'Busy weeks', 'Habit stacks', 'Long term'].map((t, i) =>
      chap(i + 1, 'chapter', t, [1, 2, 3, 4].map((n) => sec(n, `${t} part ${n}`)))),
    chap(8, 'conclusion', 'Conclusion', [sec(1, 'Keep going')])
  ];

  const store = globalThis.__store = {
    book: { id: QB, title: 'Micro Study Habits for Busy Adult Learners', subtitle: 'Ten minutes a day', status: 'in_progress', current_step: 7, updated_at: ago(1), pen_name: 'Adnan Haroun', bio: 'A teacher.', trim: '6x9' },
    brief: { topic_text: 'Study habits for adults', target_reader: 'Busy adult learners', reader_problem: 'No time to study', promise_draft: 'Study in ten minutes a day', trim_size: '6x9' },
    research: { insights: null, competitors: [{ title: 'One' }, { title: 'Two' }, { title: 'Three' }], sources: [{ kind: 'source', body: 'A review of retrieval practice.', citation: 'Roediger, H. Test-enhanced learning.' }] },
    chapters,
    format: null,
    pos: { locked_at: ago(2), one_sentence: 'Study habits for busy adults.', reader_promise: 'You can study ten minutes a day.', approach: null, lacks: null, selling_points: [], focus_tags: [] },
    key: '0'.repeat(31) + '1',
    // E17 (0035): the 8 book parts, all off (the other tests see no parts). version: { id, content, word_count } or null.
    parts: ['dedication', 'epigraph', 'foreword', 'preface', 'acknowledgments', 'about_author', 'review_request', 'also_by']
      .map((kind, i) => ({ id: uid('9', i + 1), kind, enabled: false, status: ['review_request', 'also_by'].includes(kind) ? null : 'draft', version: null })),
    alsoBy: [],                      // [{ title, valid }]
    part: (kind) => store.parts.find((p) => p.kind === kind),
    runs: [], dismissed: [], writes: [], calls: [], drafts: {}, marks: 0, qcReads: 0, nextId: 1,
    checks: [], plan: {}, posts: [], usage: { limit: 2000000, tokens: 400000, resets: '2026-12-01T00:00:00+00:00', by_stage: [] },
    chapter: (n) => chapters.filter((x) => x.kind === 'chapter')[n - 1],
    sections: () => chapters.flatMap((c) => c.sections),
    section: (n) => {
      // "3.2" = chapter 3, section 2.
      const [c, s] = n.split('.').map(Number);
      return chapters.filter((x) => x.kind === 'chapter')[c - 1].sections[s - 1];
    },
    /** Saves new text as a new current version, as save_version does. */
    edit(sectionRow, content) { sectionRow.version = version(content); return sectionRow.version; },
    /** Every section Final and on target: 55 E. */
    clean() { for (const s of store.sections()) { s.status = 'final'; s.needs_review = false; } },
    /** The sample of design 53: 3 + 1 + 2 + 0 + 1 + 2 issues, and 2 marked as OK. */
    sample() {
      store.section('3.2').status = 'draft';
      store.section('5.1').needs_review = true;
      store.section('7.3').word_target = 900;
      store.section('1.2').word_target = 900;
      store.section('2.1').version = version(`${para(8)} Studies back this idea strongly. [Verify: no source]\n\n${text(7)}`);
      const same = 'Short daily reviews beat one long weekend session almost every time.';
      store.section('2.2').version = version(`${same} ${text()}`);
      store.section('6.1').version = version(`${same} ${text()}`);
      store.section('4.1').version = version(`Send an email to your tutor. Save each email you get. ${text()}`);
      store.section('6.2').version = version(`Send an e-mail each week. ${text()}`);
      store.section('3.4').version = version(`${text()}\n\nRead more at https://example.com/study-tips today.`);
      store.section('1.1').version = version(`Roediger found this first. ${'Keep your focus. '.repeat(40)}${text()}`);
      store.brief.topic_text = 'Study habits for better health';
      store.format = { style: 'classic', parts: { copyright: false }, chapter_label: 'number' };
    },
    /** Marks one issue as OK, as the page would have. */
    dismiss(rule, issue_key, label, section_id = null) { store.dismissed.unshift({ id: uid('d', store.nextId++), section_id, rule, issue_key, label, created_at: now() }); },
    /** An old run: the run of today's book, then its key moved. */
    addRun(results, extra = {}) {
      const r = { id: uid('e', store.nextId++), created_at: ago(1), versions: versions(), inputs_key: keyNow(), results, sections: 30, words: 9000, style: 'classic', ...extra };
      store.runs.unshift(r);
      return r;
    }
  };

  const versions = () => chapters.flatMap((c) => c.sections).filter((s) => s.version && s.version.content.trim()).map((s) => s.version.id);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  /** 32 hex, the same for the same text (stands in for md5; mock only). */
  const hex32 = (s) => [1, 2, 3, 4].map((k) => { let h = 2166136261 ^ k; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); }).join('');
  /** 0035 qc_inputs_key: [kind, status, current version] of every part that is on; no key part when none is (owner option 2). */
  const keyNow = () => {
    const on = store.parts.filter((p) => p.enabled).map((p) => [p.kind, p.status, p.version ? p.version.id : null]);
    return on.length ? hex32(`${store.key}${JSON.stringify(on)}`) : store.key;
  };
  /** 0035 part_file_list + book_parts_files (mock mirror; the real rule is SQL only). */
  const partsFiles = () => store.parts.filter((p) => p.enabled && (
    (p.status === 'final' && p.version && p.version.content.trim()) || p.kind === 'review_request' || (p.kind === 'also_by' && store.alsoBy.some((e) => e.valid))
    // E19 (0040): References while reference_list is not empty (store.refs, the cleaned list; tests add the row).
    || (p.kind === 'references' && (store.refs || []).length)))
    .map((p) => ({ kind: p.kind, version_id: p.version ? p.version.id : null, content: p.version ? p.version.content : null,
      ...(p.kind === 'references' ? { entries: [...store.refs] } : {}) }));
  /** 0035 book_parts_json -> parts. */
  const partsList = () => store.parts.map((p) => ({ id: p.id, kind: p.kind, enabled: p.enabled, status: p.status, version_id: p.version ? p.version.id : null,
    version_no: p.version ? 1 : null, words: p.version ? p.version.word_count : 0, has_draft: false }));
  const data = () => ({
    book: copy(store.book),
    known: { brief: copy(store.brief), research: copy(store.research) },
    chapters: copy(chapters).map(({ include_examples, include_exercise, unsourced, ...c }) => c),
    book_parts: partsFiles(),
    now: now()
  });
  const qcJson = () => {
    const last = store.runs[0] || null;
    return {
      data: data(), versions: versions(), inputs_key: keyNow(), format: copy(store.format), positioning: copy(store.pos),
      last_run: last ? copy(last) : null,
      current: !!last && same(last.versions, versions()) && last.inputs_key === keyNow(),
      dismissed: copy(store.dismissed), promise: copy(store.checks), book_parts: partsList(), now: now()
    };
  };
  const qcMark = () => {
    const last = store.runs[0];
    return last ? [{ checked_at: last.created_at, current: same(last.versions, versions()) && last.inputs_key === keyNow() }] : [];
  };
  const outlineJson = () => chapters.map((c) => ({
    id: c.id, position: c.position, kind: c.kind, title: c.kind === 'chapter' ? c.title : null, objective: c.objective, needs_review: c.needs_review,
    include_examples: true, include_exercise: true, unsourced: [],
    sections: c.sections.map((s) => ({ id: s.id, position: s.position, title: c.kind === 'chapter' ? s.title : null, word_target: s.word_target, status: s.status, needs_review: s.needs_review,
      current_version_id: s.version ? s.version.id : null, has_writing: !!s.version, words: s.version ? s.version.word_count : 0, version_at: s.version ? s.version.created_at : null,
      has_draft: !!store.drafts[s.id], draft_words: null, draft_at: null,
      figures: figureCount(s.version && s.version.content), draft_figures: store.drafts[s.id] ? figureCount(store.drafts[s.id].content) : null }))   // 0045 (v4)
  }));
  /** 0045 md_figure_count (mock mirror). */
  const figureCount = (md) => String(md || '').split('\n').filter((l) => /^[ \t]*\{\{figure:[a-z]\.[A-Za-z0-9_-]+\}\}[ \t]*$/.test(l)).length;
  const view = () => ({
    id: QB, title: store.book.title, subtitle: store.book.subtitle, status: store.book.status, completed_at: null, current_step: store.book.current_step, updated_at: store.book.updated_at, topic_id: null,
    pen_name_id: PA, series_name: null, series_number: null, title_needs_review: false, title_examples: [], outline_approved_at: ago(2),
    pen_names: { id: PA, name: store.book.pen_name, voice: {} }, topics: null,
    book_briefs: { ...store.brief, book_type: 'how_to', book_type_label: null, length_range: '8-12k', target_words: null, chapter_count: 7, options: {}, updated_at: ago(2) },
    competitors: [{ count: 3 }], real_sources: [{ count: 1 }], chapters: [{ count: chapters.length }], review_chapters: [{ count: 0 }], positioning: { ...store.pos, drift_flags: [], drift_checked_at: null, updated_at: ago(2) }
  });

  globalThis.__modes = globalThis.__modes || {};
  const mode = (k) => globalThis.__modes[k];
  const wait = (ms) => page.waitForTimeout(ms);   // the run-code sandbox has no setTimeout
  const cors = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' };
  const json = (r, status, body) => r.fulfill({ status, contentType: 'application/json', headers: cors, body: body === undefined ? '' : JSON.stringify(body) });
  const fail = (r, status, code, message) => json(r, status, { code, message, details: '', hint: null });

  const RULES = ['not_final', 'no_text', 'needs_review', 'chapter_review', 'under_target', 'stopped_run', 'cut_off', 'verify_mark', 'number_no_source', 'source_not_named',
    'same_sentence', 'same_sentence_here', 'same_paragraph', 'overused_word', 'chapter_missing', 'section_number', 'preview', 'leftover', 'two_spellings', 'us_uk', 'web_link', 'emoji', 'missing_char', 'length', 'disclaimer',
    'part_empty', 'part_not_final', 'part_blanks', 'part_no_sources',   // 0040 qc_rule_ok (E18: part_blanks, E19: part_no_sources)
    'figure_no_source', 'figure_empty_label', 'figure_alt', 'figure_label_long', 'figure_many', 'figure_unreadable'];   // 0045 (v4)
  /** The 0028 shape checks that a page can break. */
  function badRun(p) {
    if (!/^[0-9a-f]{32}$/.test(p.inputs_key)) return 'inputs_key';
    if (!Array.isArray(p.versions) || !p.versions.length) return 'versions';
    if (!(p.sections >= 1 && p.sections <= 2000) || !(p.words >= 0 && p.words <= 1000000)) return 'counts';
    if (!['classic', 'modern', 'clean', 'warm'].includes(p.style)) return 'style';
    const r = p.results;
    if (!r || !Array.isArray(r.items) || r.items.length > 400 || typeof r.more !== 'object' || !Array.isArray(r.sources) || typeof r.notes !== 'object') return 'results';
    for (const x of r.items) {
      if (![1, 2, 3, 4, 5, 7].includes(x.g) || !RULES.includes(x.rule) || !x.key || x.key.length > 300 || !x.message || x.message.length > 300 || typeof x.quote !== 'string') return `item ${JSON.stringify(x)}`;
    }
    return '';
  }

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
      if (eq('id') !== QB) return json(r, 200, one ? null : []);
      return json(r, 200, one ? view() : [view()]);
    }
    if (path === '/rest/v1/books' && method === 'PATCH') {
      store.writes.push({ table: 'books', body: body() });
      Object.assign(store.book, body());
      return json(r, 200, [{ id: QB, current_step: store.book.current_step, updated_at: now() }]);
    }
    if (path === '/rest/v1/rpc/qc_json') {
      store.qcReads++;
      if (mode('qcSlow')) await wait(mode('qcSlow'));
      if (mode('qcFail') > 0) { globalThis.__modes.qcFail--; return json(r, 500, { message: 'mock: qc read down' }); }
      return json(r, 200, body().p_book_id === QB ? qcJson() : null);
    }
    if (path === '/rest/v1/rpc/qc_mark') {
      store.marks++;
      if (mode('markFail')) return json(r, 500, { message: 'mock: mark down' });
      return json(r, 200, qcMark());
    }
    if (path === '/rest/v1/qc_runs' && method === 'POST') {
      const p = body();
      store.writes.push({ table: 'qc_runs', body: p });
      if (mode('runSlow')) await wait(mode('runSlow'));
      if (mode('runFailN') > 0) {
        globalThis.__modes.runFailN--;
        const f = mode('runFail') || { status: 500, code: '500', message: 'mock: run down' };
        return fail(r, f.status, f.code, f.message);
      }
      if (mode('stale') > 0) { globalThis.__modes.stale--; return fail(r, 400, 'P0001', 'qc_stale'); }
      const bad = badRun(p);
      if (bad) return fail(r, 400, '23514', `mock: bad run: ${bad}`);
      if (!same(p.versions, versions()) || p.inputs_key !== keyNow()) return fail(r, 400, 'P0001', 'qc_stale');
      const row = { ...p, id: uid('e', store.nextId++), created_at: now() };
      store.runs.unshift(row);
      store.runs.length = Math.min(store.runs.length, 5);
      return json(r, 201, [{ id: row.id, created_at: row.created_at }]);
    }
    if (path === '/rest/v1/qc_dismissed' && method === 'POST') {
      const p = body();
      store.writes.push({ table: 'qc_dismissed', body: p });
      if (mode('okSlow')) await wait(mode('okSlow'));
      if (mode('okFail') > 0) { globalThis.__modes.okFail--; return json(r, 500, { message: 'mock: dismiss down' }); }
      if (mode('okLimit')) return fail(r, 400, 'P0001', 'qc_dismissed_limit');
      // 0035 qc_dismissed_rule_check: a book part item has no Mark as OK (Q-P3). E19: 0040 adds part_no_sources. v4: 0045 adds three figure rules.
      if (['part_empty', 'part_not_final', 'part_blanks', 'part_no_sources', 'figure_empty_label', 'figure_alt', 'figure_unreadable'].includes(p.rule)) return fail(r, 400, '23514', 'new row for relation "qc_dismissed" violates check constraint "qc_dismissed_rule_check"');
      if (mode('okRace')) {
        // Another tab marked it first.
        globalThis.__modes.okRace = false;
        store.dismiss(p.rule, p.issue_key, p.label, p.section_id);
      }
      if (store.dismissed.some((d) => d.rule === p.rule && d.issue_key === p.issue_key)) return json(r, 409, { code: '23505', message: 'duplicate key value violates unique constraint "qc_dismissed_issue_key"', details: '' });
      if (p.section_id && !store.sections().some((s) => s.id === p.section_id)) return fail(r, 400, 'P0001', 'qc_dismissed_section');
      const row = { id: uid('d', store.nextId++), section_id: p.section_id || null, rule: p.rule, issue_key: p.issue_key, label: p.label, created_at: now() };
      store.dismissed.unshift(row);
      return json(r, 201, [copy(row)]);
    }
    if (path === '/rest/v1/qc_dismissed' && method === 'GET') {
      const row = store.dismissed.find((d) => d.rule === eq('rule') && d.issue_key === eq('issue_key')) || null;
      return json(r, 200, one ? row : row ? [row] : []);
    }
    if (path === '/rest/v1/qc_dismissed' && method === 'DELETE') {
      store.writes.push({ table: 'qc_dismissed', del: eq('id') });
      if (mode('undoFail') > 0) { globalThis.__modes.undoFail--; return json(r, 500, { message: 'mock: undo down' }); }
      store.dismissed = store.dismissed.filter((d) => d.id !== eq('id'));
      return json(r, 204);
    }

    if (path === '/rest/v1/rpc/usage_month') {
      if (mode('usageSlow')) await wait(mode('usageSlow'));
      if (mode('usageFail')) return json(r, 500, { message: 'mock: usage down' });
      return json(r, 200, copy(store.usage));
    }
    if (path === '/functions/v1/generate') return promiseCheck(r, body());

    // 06 Write.
    if (path === '/rest/v1/rpc/outline_json') return json(r, 200, outlineJson());
    if (path === '/rest/v1/sections' && method === 'GET') {
      const s = store.sections().find((x) => x.id === eq('id'));
      const row = s ? { id: s.id, current_version_id: s.version ? s.version.id : null } : null;
      return json(r, 200, one ? row : row ? [row] : []);
    }
    if (path === '/rest/v1/section_versions' && method === 'GET') {
      if (param('id')) {
        const s = store.sections().find((x) => x.version && x.version.id === eq('id'));
        const v = s ? { ...s.version, section_id: s.id } : null;
        return json(r, 200, one ? v : v ? [v] : []);
      }
      const s = store.sections().find((x) => x.id === eq('section_id'));
      return json(r, 200, s && s.version ? [(({ content, ...v }) => ({ ...v, section_id: s.id }))(s.version)] : []);
    }
    if (path === '/rest/v1/section_drafts' && method === 'GET') {
      const d = store.drafts[eq('section_id')];
      return json(r, 200, one ? d || null : d ? [d] : []);
    }
    if (path === '/rest/v1/section_drafts' && method === 'POST') {
      const p = body();
      store.writes.push({ table: 'section_drafts', body: p });
      if (mode('draftFail')) return json(r, 500, { message: 'mock: draft down' });
      store.drafts[p.section_id] = { content: p.content, base_version_id: p.base_version_id, saved_at: now() };
      return json(r, 201, [{ section_id: p.section_id, saved_at: now() }]);
    }
    if (path === '/rest/v1/rpc/save_version') {
      const p = body();
      store.writes.push({ table: 'rpc', fn: 'save_version', body: p });
      if (mode('versionSlow')) await wait(mode('versionSlow'));
      if (mode('versionFail')) return json(r, 500, { message: 'mock: version down' });
      const s = store.sections().find((x) => x.id === p.p_section_id);
      const v = store.edit(s, p.p_content);
      delete store.drafts[s.id];
      return json(r, 200, { id: v.id, version_no: 2, word_count: v.word_count, created_at: now(), created: true });
    }
    if (path === '/rest/v1/section_runs' && method === 'GET') return json(r, 200, one ? null : []);
    // E17: the part reads 06 makes when 07 "Open in 06" lands on a part (only with __modes.parts, as the write mock).
    if (mode('parts') && path === '/rest/v1/rpc/book_parts_json') return json(r, 200, body().p_book_id === QB ? { parts: partsList(), also_by: [], candidates: [], now: now() } : null);
    if (mode('parts') && path === '/rest/v1/book_parts' && method === 'GET') {
      const x = store.parts.find((y) => y.id === eq('id'));
      const out = x ? { id: x.id, current_version_id: x.version ? x.version.id : null } : null;
      return json(r, 200, one ? out : (out ? [out] : []));
    }
    if (mode('parts') && path === '/rest/v1/book_part_versions' && method === 'GET') {
      const x = store.parts.find((y) => y.version && (y.version.id === eq('id') || y.id === eq('part_id')));
      const v = x ? { id: x.version.id, part_id: x.id, version_no: 1, content: x.version.content, word_count: x.version.word_count, source: 'manual', label: null, partial: false, created_at: ago(1) } : null;
      return json(r, 200, one ? v : (v ? [v] : []));
    }
    if (mode('parts') && path === '/rest/v1/book_part_drafts' && method === 'GET') return json(r, 200, one ? null : []);

    // 02 Research: the counts its sidebar mark reads.
    if (path === '/rest/v1/competitors' && method === 'GET') return json(r, 200, store.research.competitors.map((c, i) => ({ id: uid('b', i + 1), asin: null, ...c })));
    if (path === '/rest/v1/research_sources' && method === 'GET') return json(r, 200, store.research.sources.map((c, i) => ({ id: uid('a', i + 1), ...c })));

    // 08 Format (E13.2): what "Go to 08 Format" and "How to add one" open.
    if (path === '/rest/v1/rpc/format_json') {
      if (body().p_book_id !== QB) return json(r, 200, null);
      // E18.2: __modes.s0038 = the row after 0038 (5 parts keys, no also_by column, no also_by_valid or candidates).
      const s38 = mode('s0038');
      const parts = { title: true, copyright: true, contents: true, intro: true, conclusion: true, ...(s38 ? {} : { about: false, also_by: false }), ...((store.format && store.format.parts) || {}) };
      return json(r, 200, {
        book: { id: QB, title: store.book.title, subtitle: store.book.subtitle, pen_name_id: PA, pen_name: store.book.pen_name, trim: store.brief.trim_size },
        settings: store.format ? { book_id: QB, ...copy(store.format), parts, ...(s38 ? {} : { also_by: [] }) } : null,
        ...(s38 ? {} : { also_by_valid: [], candidates: [] }), key: store.key, last_pdf: null, changed: false, now: now()
      });
    }
    if (path === '/rest/v1/book_formats' && method === 'POST') {
      store.writes.push({ table: 'book_formats', insert: body() });
      if (store.format) return json(r, 409, { code: '23505', message: 'duplicate key value violates unique constraint "book_formats_pkey"', details: '' });
      store.format = { style: 'classic' };
      return json(r, 201, '');
    }
    if (path === '/rest/v1/book_formats' && method === 'PATCH') {
      store.writes.push({ table: 'book_formats', body: body() });
      store.format = { ...(store.format || {}), ...body() };
      return json(r, 200, [{ book_id: QB, updated_at: now() }]);
    }

    // The Export dialog.
    if (path === '/rest/v1/rpc/export_json') return json(r, 200, data());
    if (path === '/rest/v1/pen_names' && method === 'GET') return json(r, 200, [{ id: PA, name: store.book.pen_name, voice: {} }]);
    if (path.startsWith('/rest/v1/')) return json(r, 200, one ? null : []);
    return json(r, 404, { message: 'mock: unknown' });
  }

  /** generate v26: the checks in plan 4.3, in order, then the answer of store.plan. */
  async function promiseCheck(r, input) {
    store.posts.push(input);
    const refuse = (status, error, extra = {}) => r.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify({ error, ...extra }) });
    const keys = Object.keys(input).sort().join();
    if (keys !== 'bookId,chapterId,stage' || input.stage !== 'promise_check') return refuse(400, 'bad_input');
    const list = chapters.filter((c) => c.kind === 'chapter');
    const c = list.find((x) => x.id === input.chapterId);
    if (input.bookId !== QB || !c) return refuse(404, 'not_found');
    const n = list.indexOf(c) + 1;
    while (mode('prHold') === n) await wait(30);
    if (mode('prSlow')) await wait(mode('prSlow'));
    const fails = mode('prFail') || {};
    const code = fails[n];
    if (code) delete fails[n];
    if (code === 'network') return r.abort('connectionreset');
    if (code && code !== 'saved') return refuse(code === 'rate_limited' ? 429 : code === 'monthly_limit' ? 402 : code === 'positioning_not_locked' ? 409 : code === 'run_in_progress' ? 409 : code === 'nothing_to_check' ? 409 : /too_/.test(code) ? 400 : 502, code, /too_/.test(code) ? { words: 12 } : {});
    if (!store.pos.locked_at) return refuse(409, 'positioning_not_locked');
    const secs = c.sections.filter((s) => s.version && s.version.content.trim());
    if (!secs.length) return refuse(409, 'nothing_to_check');
    const words = secs.reduce((a, s) => a + count(s.version.content), 0);
    if (words < 50) return refuse(400, 'check_too_short', { words });
    if (words > 6000) return refuse(400, 'check_too_long', { words });
    const plan = store.plan[n] || {};
    const verdict = plan.verdict || 'keeps';
    const inputs_key = await page.evaluate(([ch, pos]) => kdpQcPromiseKey.ofChapter(ch, pos), [copy(c), copy(store.pos)]);
    const row = {
      chapter_id: c.id, book_id: QB, verdict, reason: plan.reason || 'The chapter serves the reader promise.', quote: verdict === 'drifts' ? plan.quote || '' : '',
      section_id: verdict === 'drifts' ? plan.section_id || null : null, unsourced: plan.unsourced || [], words, versions: secs.map((s) => s.version.id), inputs_key, checked_at: now()
    };
    store.checks = store.checks.filter((x) => x.chapter_id !== c.id).concat(row);
    if (code === 'saved') return r.abort('connectionreset');
    const { book_id, ...reply } = row;
    return r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ stage: 'promise_check', ...reply }) });
  }

  await ctx.route('**/supabase-js@2.49.4/dist/umd/supabase.js', (r) => r.fulfill({ path: `${CACHE}/supabase-2.49.4.js`, contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' } }));
  if (!globalThis.__withFonts) await ctx.route('**/fonts.googleapis.com/**', (r) => r.abort());
  const session = {
    access_token: 'mock.eyJzdWIiOiJtb2NrIn0.mock', refresh_token: 'mock', token_type: 'bearer',
    expires_in: 3600 * 24 * 365, expires_at: Math.floor(Date.now() / 1000) + 3600 * 24 * 365,
    user: { id: U, aud: 'authenticated', role: 'authenticated', email: 'adnan@example.com', user_metadata: { full_name: 'Adnan' }, app_metadata: {}, created_at: ago(30) }
  };
  await ctx.addInitScript((s) => { try { localStorage.setItem('sb-hmtxnbgfzwqawfulwwrg-auth-token', s); } catch (e) {} }, JSON.stringify(session));
}

const setup = (page) => setupQc(page);

// Shared helpers for the qc tests.
const QC = {
  url: (step, extra = '') => `http://127.0.0.1:5500/app/book.html?id=${QB}&step=${step}${extra}`,
  async open(page, step = 7, extra = '') {
    await page.goto(QC.url(step, extra), { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-step-title]:not(:empty)', { timeout: 10000 });
  },
  /** Open 07 and wait until the screen is past loading. */
  async open7(page) {
    await QC.open(page, 7);
    await page.waitForFunction(() => { const q = document.querySelector('[data-qc]'); return q && !q.querySelector('.skel'); }, null, { timeout: 10000 });
  },
  async run(page) {
    const n = globalThis.__store.writes.filter((w) => w.table === 'qc_runs').length;
    await page.click('[data-run]');
    for (let i = 0; i < 80 && globalThis.__store.writes.filter((w) => w.table === 'qc_runs').length === n; i++) await page.waitForTimeout(50);
    await page.waitForFunction(() => { const b = document.querySelector('[data-run]'); return !document.querySelector('[data-running]') && (!b || !b.disabled); }, null, { timeout: 5000 });
  },
  log() {
    const log = globalThis.__log = [];
    return { log, ok: (cond, msg) => log.push(`${cond ? 'PASS' : 'FAIL'} ${msg}`) };
  },
  /** v4: the token of a made-up figure. o: { type, items, caption, alt }, steps by default. */
  token: (page, o, origin = 'a') => page.evaluate(([f, l]) => kdpFigures.encode(f, l), [{ v: 1, kind: 'drawing', type: 'steps', caption: '', alt: 'What it shows.', ...o }, origin]),
  /** v4: which figure of the editor is selected (its place, from 0), and what stands around it. */
  picked: (page) => page.evaluate(() => {
    const ed = document.querySelector('[data-editor]');
    if (!ed) return null;
    const all = kdpFigureElement.all(ed), el = kdpFigureElement.picked(ed), r = el && el.getBoundingClientRect(), b = ed.getBoundingClientRect();
    const row = el && el.shadowRoot && el.shadowRoot.querySelector('[part~="row"]');
    return { n: all.length, at: all.indexOf(el), focus: document.activeElement === ed, look: !!(row && row.getAttribute('part').includes('row-on')),
      seen: !!r && r.height > 0 && r.top >= Math.max(b.top, 0) - 1 && r.bottom <= Math.min(b.bottom, innerHeight) + 1, live: document.querySelector('[data-live]').textContent };
  }),
  txt: (page, sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()),
  all: (page, sel) => page.$$eval(sel, (es) => es.map((e) => e.innerText.replace(/\s+/g, ' ').trim())),
  has: async (page, sel) => !!(await page.$(sel)),
  noScroll: (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
};

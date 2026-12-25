// v4 Create image, Part 8a: figures for the format suite. Made-up words only. run.sh puts this file before the mock.
//   FIG.token(page, o)       a figure line, made by the page's own code (steps by default)
//   FIG.tall(extra)          a comparison that is taller than a page on 5 x 8 to 6 x 9 in Classic, and fits on 8.5 x 11
//   FIG.put(section, …lines) the section's text: its first two paragraphs, the lines, the rest. A new version
//   FIG.write(page)          06 can read and save too (the mock of 08 has no section text for it), as tests/browser/qc/mock.js
//   FIG.idle(page), FIG.pages(page)   the figures were asked; the preview shows pages
//   FIG.box(page)            the red box of the figures: { title, lines, links }, or null
const FIG = {
  token: (page, o = {}) => page.evaluate((f) => kdpFigures.encode(f, 'm'), { v: 1, kind: 'drawing', type: 'steps', items: ['Plan one small block', 'Study ten minutes', 'Review next morning'], caption: 'Your evening', alt: 'Three steps.', ...o }),
  tall: (extra = {}) => ({ type: 'comparison', caption: 'W'.repeat(200), alt: 'A large table.', items: Array.from({ length: 6 }, () => Array.from({ length: 4 }, () => 'W'.repeat(80))), ...extra }),
  put(s, ...lines) {
    const paras = (s.plain = s.plain || s.version.content).split('\n\n');
    const content = [...paras.slice(0, 2), ...lines, ...paras.slice(2)].join('\n\n');
    s.version = { ...s.version, id: s.version.id.replace(/^./, (c) => (c === '7' ? '6' : '7')), content };
    return s.version;
  },
  idle: (page) => page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return !!x.model && x.figs.model === x.model; }, null, { timeout: 10000 }),
  pages: (page) => page.waitForFunction(() => { const x = window.kdpBookSteps[8]._debug(); return x.build.state === 'ready' && x.build.pages > 0 && document.querySelector('.fmt-page canvas'); }, null, { timeout: 25000 }),
  box: (page) => page.evaluate(() => {
    const b = document.querySelector('[data-fmt-tall]'), t = (e) => e.innerText.replace(/\s+/g, ' ').trim();
    return b && { title: t(b.querySelector('.fmt-alert-body > span')), role: b.getAttribute('role'), red: b.classList.contains('alert-error') && getComputedStyle(b.querySelector('strong')).color === getComputedStyle(b).color, icon: !!b.querySelector('svg'),
      lines: [...b.querySelectorAll('.fmt-parts-line')].map((e) => { const c = e.cloneNode(true); c.querySelectorAll('.sr-only').forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); }), links: [...b.querySelectorAll('[data-fmt-fig]')].map((e) => e.textContent) };
  }),
  async write(page) {
    const st = globalThis.__store, drafts = {}, saved = (s) => s && s.version;
    const count = (md) => String(md || '').split('\n').filter((l) => /^[ \t]*\{\{figure:[a-z]\.[A-Za-z0-9_-]+\}\}[ \t]*$/.test(l)).length;
    await page.context().route(/^https:\/\/hmtxnbgfzwqawfulwwrg\.supabase\.co\/rest\/v1\/(rpc\/outline_json|sections|section_versions|section_drafts|rpc\/save_version)(\?|$)/, async (r) => {
      const req = r.request(), [path, query = ''] = req.url().split('/rest/v1/')[1].split('?'), one = /vnd\.pgrst\.object/.test(req.headers().accept || '');
      const eq = (k) => { const m = query.split('&').map((x) => x.split('=')).find((x) => x[0] === k); return m ? decodeURIComponent(m[1]).replace(/^eq\./, '') : ''; };
      const json = (b) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
      const row = (x) => json(one ? x || null : x ? [x] : []);
      if (req.method() === 'OPTIONS') return r.fallback();
      const s = st.sections().find((x) => x.id === (path === 'sections' ? eq('id') : eq('section_id')));
      if (path === 'rpc/outline_json') return json(st.chapters.map((c) => ({ id: c.id, position: c.position, kind: c.kind, title: c.kind === 'chapter' ? c.title : null, objective: c.objective, needs_review: false, include_examples: true, include_exercise: true, unsourced: [],
        sections: c.sections.map((x) => ({ id: x.id, position: x.position, title: c.kind === 'chapter' ? x.title : null, word_target: x.word_target, status: x.status, needs_review: false, current_version_id: x.version.id, has_writing: true,
          words: x.version.word_count, version_at: x.version.created_at, has_draft: false, draft_words: null, draft_at: null, figures: count(x.version.content), draft_figures: null })) })));
      if (path === 'sections' && req.method() === 'GET') return row(s && { id: s.id, current_version_id: s.version.id });
      if (path === 'section_versions') {
        if (eq('id')) { const x = st.sections().find((y) => y.version.id === eq('id')); return row(x && { ...x.version, section_id: x.id }); }
        return json(saved(s) ? [{ ...s.version, section_id: s.id }] : []);
      }
      if (path === 'section_drafts' && req.method() === 'GET') return row(drafts[eq('section_id')]);
      if (path === 'section_drafts') { const p = JSON.parse(req.postData()); st.writes.push({ table: 'section_drafts', body: p }); drafts[p.section_id] = { content: p.content, base_version_id: p.base_version_id, saved_at: new Date().toISOString() }; return json([{ section_id: p.section_id, saved_at: new Date().toISOString() }]); }
      if (path === 'rpc/save_version') {
        const p = JSON.parse(req.postData()), x = st.sections().find((y) => y.id === p.p_section_id);
        st.writes.push({ table: 'rpc', fn: 'save_version', body: p });
        x.version = { ...x.version, id: x.version.id.replace(/^./, (c) => (c === '7' ? '6' : '7')), version_no: 2, content: p.p_content };
        return json({ id: x.version.id, version_no: 2, word_count: x.version.word_count, created_at: new Date().toISOString(), created: true });
      }
      return r.fallback();
    });
  }
};

// shared: e11
// Topic detail (fix batch 2 item 3): the shared E11 mock, plus one topic with
// its saved page 1 books. PATCH acts like the 0006 trigger (an edited count is
// Manual), save_topic_import like the 0006 function, with the limits written
// out again here, so a changed limit in js/topics.js shows as a difference.
// Tests change globalThis.__store.topic and globalThis.__now (the day it is).
const T = 'c1c1c1c1-0000-4000-8000-000000000001';
const IMPORTED_AT = '2026-10-20T12:00:00+00:00';
const NOW = '2026-12-14T12:00:00+00:00';
const pageBook = (title, bsr, reviews, included = true) => ({ title, author: 'A. Writer', bsr, reviews, rating: 4.4, sponsored: !included, included });
const many = (n, title, bsr, reviews) => Array.from({ length: n }, (_, i) => pageBook(`${title} ${i + 1}`, bsr, reviews));
const savedBooks = (books, at) => books.map((b, i) => ({ ...b, position: i + 1, created_at: at }));
// 0 winning (the one that would count is not used), 9 low-traction, 5 authority.
const IMPORT_A = [pageBook('Sponsored winner', 900, 12, false), ...many(9, 'Slow book', 400000, 45), ...many(5, 'Big name', 60000, 2400)];
// 2 winning, 1 low-traction, 3 authority.
const IMPORT_B = [...many(2, 'New winner', 8000, 90), pageBook('Slow again', 700000, 31), ...many(3, 'Big name', 60000, 1800)];
const sqlCounts = (books) => {
  const used = books.filter((b) => b.included);
  const both = used.filter((b) => b.bsr !== null && b.reviews !== null);
  return {
    winning: both.filter((b) => b.bsr <= 30000 && b.reviews <= 250).length,
    dead: both.filter((b) => b.bsr >= 150000 && b.reviews >= 30).length,
    authority: used.filter((b) => b.reviews !== null && b.reviews >= 500).length
  };
};
const KEYS3 = ['winning', 'dead', 'authority'];
/** counts: { winning: [3, 'manual'] | [0, 'imported'] | null, ... }; books: IMPORT_A or []. */
const topicWith = (counts, books = IMPORT_A) => {
  const t = { id: T, name: 'Meal prep for night-shift nurses', status: 'researching', monthly_searches: null, results_match: true, is_specific: true,
    excitement: 8, author_fit: 7, notes: null, checks_passed: 3, updated_at: NOW, books: [], topic_page_books: savedBooks(books, IMPORTED_AT) };
  KEYS3.forEach((k) => {
    const c = counts[k];
    t[`${k}_count`] = c ? c[0] : null;
    t[`${k}_source`] = c ? c[1] : null;
    t[`${k}_set_at`] = c ? (c[1] === 'imported' ? IMPORTED_AT : globalThis.__now) : null;
  });
  return t;
};
const setup = async (page) => {
  await setupE11(page);
  globalThis.__now = NOW;
  const store = globalThis.__store;
  Object.assign(store, { topic: null, patches: [], imports: [], aiBooks: IMPORT_B });
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': 'content-range' };
  const json = (r, body) => r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
  const api = 'https://hmtxnbgfzwqawfulwwrg.supabase.co';
  // Registered after the shared mock, so these answer first.
  await page.context().route(`${api}/rest/v1/topics**`, async (r) => {
    const req = r.request();
    const t = store.topic;
    if (req.method() === 'GET') return json(r, /vnd\.pgrst\.object/.test(req.headers()['accept'] || '') ? t : [t]);
    if (req.method() !== 'PATCH') return r.fallback();
    const patch = JSON.parse(req.postData() || '{}');
    store.patches.push(patch);
    KEYS3.forEach((k) => {
      const f = `${k}_count`;
      if (!(f in patch) || patch[f] === t[f]) return;
      t[`${k}_source`] = patch[f] === null ? null : 'manual';
      t[`${k}_set_at`] = patch[f] === null ? null : globalThis.__now;
    });
    Object.assign(t, patch);
    return json(r, [t]);
  });
  await page.context().route(`${api}/rest/v1/rpc/save_topic_import`, async (r) => {
    if (r.request().method() !== 'POST') return r.fallback();
    const b = JSON.parse(r.request().postData());
    store.imports.push(b);
    const t = store.topic;
    const n = sqlCounts(b.p_books);
    KEYS3.forEach((k) => {
      if (t[`${k}_source`] === 'manual' && !b.p_replace_manual) return;
      Object.assign(t, { [`${k}_count`]: n[k], [`${k}_source`]: 'imported', [`${k}_set_at`]: globalThis.__now });
    });
    t.topic_page_books = savedBooks(b.p_books, globalThis.__now);
    const { topic_page_books: _p, books: _b, ...row } = t;
    return json(r, row);
  });
  await page.context().route(`${api}/functions/v1/generate`, async (r) => (r.request().method() === 'POST' ? json(r, { books: store.aiBooks }) : r.fallback()));
};

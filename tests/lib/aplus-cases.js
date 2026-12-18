// The A+ page cases that both sides judge (v3 stage 3, Part 4): tests/aplus-model.test.js checks
// kdpAplus.model.pageOk, and supabase/tests/sql/t0043_model.sql checks public.aplus_modules_ok (0043),
// through tools/aplus-page.mjs, which prints these cases as JSON. ok: what both must answer.
// The first cases are pages the templates write (full, thin, empty, long book; with and without words).
import { A, BOOKS, K } from "./aplus-load.js";

const clone = (v) => JSON.parse(JSON.stringify(v));
/** Fixed ids: m1, m2, ... for modules and p1, p2, ... for pictures, so the JSON is the same on every run. */
export function ids() {
  let m = 0, p = 0;
  return { module: () => `m${++m}`, picture: () => `p${++p}` };
}

export function made() {
  const cover = BOOKS.cover(K);
  return [
    ['made: full book with words', A.templates.page(BOOKS.full(cover), BOOKS.words(), { ids: ids() }).modules],
    ['made: full book, book only', A.templates.page(BOOKS.full(cover), null, { ids: ids() }).modules],
    ['made: thin book', A.templates.page(BOOKS.thin(), null, { ids: ids() }).modules],
    ['made: empty book', A.templates.page(BOOKS.empty(), null, { ids: ids() }).modules],
    ['made: long texts', A.templates.page(BOOKS.long(cover), BOOKS.words(), { ids: ids() }).modules],
  ];
}

export function cases() {
  const out = made().map(([name, page]) => ({ name, ok: true, page }));
  const base = out[0].page;
  const one = (name, ok, edit) => { const page = clone(base); edit(page); out.push({ name, ok, page }); };
  const pic = (page) => page[0].pics[0];
  const marker = (page) => pic(page).layers.find((l) => l.part === 'cover');
  const text = (page) => pic(page).layers.find((l) => l.type === 'text');

  // edges that pass
  one('5 modules', true, (p) => { while (p.length < 5) p.push(Object.assign(clone(p[0]), { id: `x${p.length}`, pics: [] })); p.length = 5; });
  one('3 pictures in a module', true, (p) => { p[0].pics = [0, 1, 2].map((i) => Object.assign(clone(p[0].pics[0]), { id: `q${i}` })); });
  one('60 layers', true, (p) => { const l = pic(p).layers; while (l.length < 60) l.push(Object.assign(clone(text(p)), { id: 1000 + l.length })); });
  one('alt of 500 characters', true, (p) => { pic(p).alt = 'a'.repeat(500); });
  one('alt of 500 emoji (characters, not bytes)', true, (p) => { pic(p).alt = '\u{1F600}'.repeat(500); });
  one('prompt of 1000 characters', true, (p) => { pic(p).prompt = 'b'.repeat(1000); });
  one('heading of 500, body of 10000', true, (p) => { p[0].text = { heading: 'h'.repeat(500), body: 'b'.repeat(10000) }; });
  one('a role of null and no pictures', true, (p) => { p[0].role = null; p[0].pics = []; });
  one('own picture with a tick time', true, (p) => { pic(p).own = { asset: 'ac000000-0000-4000-8000-000000000001', no_words_at: '2026-12-18T10:00:00.000Z' }; });
  one('own picture without a tick', true, (p) => { pic(p).own = { asset: 'ac000000-0000-4000-8000-000000000001', no_words_at: null }; });
  one('made null', true, (p) => { pic(p).made = null; });
  one('marker look flat', true, (p) => { marker(p).look = 'flat'; });
  one('a text layer of 2000 characters', true, (p) => { text(p).text = 't'.repeat(2000); });
  one('a layer id that is a string', true, (p) => { text(p).id = 'a1'; });

  // what 0043 refuses
  one('6 modules', false, (p) => { while (p.length < 6) p.push(Object.assign(clone(p[0]), { id: `x${p.length}`, pics: [] })); });
  one('4 pictures in a module', false, (p) => { p[0].pics = [0, 1, 2, 3].map((i) => Object.assign(clone(p[0].pics[0]), { id: `q${i}` })); });
  one('61 layers', false, (p) => { const l = pic(p).layers; while (l.length < 61) l.push(Object.assign(clone(text(p)), { id: 1000 + l.length })); });
  one('an unknown key on a picture', false, (p) => { pic(p).note = 'x'; });
  one('a picture without prompt', false, (p) => { delete pic(p).prompt; });
  one('an unknown key on a module', false, (p) => { p[0].extra = 1; });
  one('a module type 0043 does not know', false, (p) => { p[0].type = 'comparison_chart'; });
  one('a role 0043 does not know', false, (p) => { p[0].role = 'story'; });
  one('a role that is not a string', false, (p) => { p[0].role = 3; });
  one('a heading of 501', false, (p) => { p[0].text.heading = 'h'.repeat(501); });
  one('a body of 10001', false, (p) => { p[0].text.body = 'b'.repeat(10001); });
  one('text with a third key', false, (p) => { p[0].text.note = ''; });
  one('alt of 501', false, (p) => { pic(p).alt = 'a'.repeat(501); });
  one('prompt of 1001', false, (p) => { pic(p).prompt = 'b'.repeat(1001); });
  one('a lower-case color', false, (p) => { pic(p).bg = '#abcdef'; });
  one('a color without #', false, (p) => { pic(p).bg = 'FFFFFF'; });
  one('a group key on a layer', false, (p) => { text(p).group = 'g1'; });
  one('a groupId key on a layer', false, (p) => { text(p).GroupId = 'g1'; });
  one('layers inside a layer', false, (p) => { text(p).layers = []; });
  one('a marker on a text layer', false, (p) => { text(p).part = 'cover'; text(p).look = 'flat'; });
  one('a marker part that is not cover', false, (p) => { marker(p).part = 'back'; });
  one('a marker look in capitals', false, (p) => { marker(p).look = 'Flat'; });
  one('a marker look of 21 characters', false, (p) => { marker(p).look = 'a'.repeat(21); });
  one('a marker without look', false, (p) => { delete marker(p).look; });
  one('a layer type 0030 does not know', false, (p) => { text(p).type = 'group'; });
  one('a layer id that is true', false, (p) => { text(p).id = true; });
  one('a text layer of 2001 characters', false, (p) => { text(p).text = 't'.repeat(2001); });
  one('made with a third key', false, (p) => { pic(p).made.at = 'x'; });
  one('made key with a space', false, (p) => { pic(p).made.key = 'a b'; });
  one('own with a short asset id', false, (p) => { pic(p).own = { asset: 'ac000000', no_words_at: null }; });
  one('own tick time of 41 characters', false, (p) => { pic(p).own = { asset: 'ac000000-0000-4000-8000-000000000001', no_words_at: 'x'.repeat(41) }; });
  one('two modules with one id', false, (p) => { p[1].id = p[0].id; });
  one('one picture id in two modules', false, (p) => { p[1].pics[0].id = p[0].pics[0].id; });
  // 15 pictures of 20 layers of 2,000 characters: each picture is under 0030's 512 KB, the page is not
  const big = (p) => {
    const t = text(p);
    p.forEach((m, i) => { m.pics = [0, 1, 2].map((j) => ({ ...clone(m.pics[0] || pic(p)), id: `big${i}${j}`, layers: Array.from({ length: 20 }, (_, k) => ({ ...clone(t), id: 5000 + k, text: 'w'.repeat(2000) })) })); });
  };
  one('a page over 512 KB', false, big);
  one('the same page with 1,000 characters a text (under 512 KB)', true, (p) => { big(p); for (const m of p) for (const x of m.pics) for (const l of x.layers) l.text = 'w'.repeat(1000); });
  out.push({ name: 'not an array', ok: false, page: { modules: [] } });
  out.push({ name: 'null', ok: false, page: null });
  return out;
}

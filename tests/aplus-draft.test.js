// v3 stage 3, Part 8: the rules of Draft A+ words (js/aplus/draft.js): reading generate's answer, which pictures get
// words, which ones the writer changed, placing, "Verify: no source" and the words of each error. The card and the
// page are tests/browser/aplus/t-draft-*.js.
//   deno test --allow-read tests/aplus-draft.test.js
import { assert, assertEquals } from "jsr:@std/assert@1";
import { A, BOOKS, K } from "./lib/aplus-load.js";

const D = A.draft, T = A.templates, M = A.model;
const facts = BOOKS.full(BOOKS.cover(K));
const page = () => T.page(facts, null).modules;
const answer = (more) => Object.assign({ stage: "aplus_words", roles: BOOKS.words(), angles: [] }, more);
const copy = (x) => JSON.parse(JSON.stringify(x));
const words = (pic) => pic.layers.filter((l) => l.type === "text").map((l) => l.text).join(" ").replace(/\s+/g, " ");
/** As the database gives it back: every object's keys in another order. */
const shuffled = (v) => (Array.isArray(v) ? v.map(shuffled) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, shuffled(x)])) : v);

Deno.test("draft read: generate's shape, and the wrong forms are null", () => {
  const r = D.read(answer({ angles: ["A morning routine", "", 3] }));
  assertEquals(Object.keys(r.roles), [...M.ROLES]);
  assertEquals(r.angles, ["A morning routine"]);
  assertEquals(r.roles.inside.items[0], { chapter: 3, line: "Choose a block you can keep." });
  for (const bad of [null, "text", {}, { roles: null }, { roles: [] }, { roles: {} }, { roles: { promise: "x", method: { headline: 4 } } }]) assertEquals(D.read(bad), null, JSON.stringify(bad));
});

Deno.test("draft read: more cards than a picture holds are left out, a null card keeps its place", () => {
  const roles = BOOKS.words();
  roles.method.items = [null, { title: "B", line: null }, { title: "", line: "x" }, { title: "D", line: "d" }];
  assertEquals(D.read(answer({ roles })).roles.method.items, [null, { title: "B", line: null }, null]);
});

Deno.test("draft: the caps are the server's (generate lib/limits.ts APLUS)", async () => {
  const src = await Deno.readTextFile(new URL("../supabase/functions/generate/lib/limits.ts", import.meta.url));
  const block = src.slice(src.indexOf("export const APLUS"));
  const n = (k) => Number(new RegExp(`\\b${k}:\\s*(\\d+)`).exec(block)[1]);
  assertEquals({ ...D.CAPS }, { headline: n("headline"), line: n("line"), title: n("itemTitle"), card: n("itemLine"), alt: n("alt"), prompt: n("prompt") });
});

Deno.test("draft fields: every text of a role can be changed, with its limit", () => {
  const w = D.read(answer()).roles.inside;
  const f = D.fields("inside", w, facts.chapters);
  assertEquals(f.map((x) => x.path), ["headline", "line", "0.line", "1.line", "2.line", "3.line", "alt", "prompt"]);
  assertEquals(f[2].label, "Chapter 3 · Pick One Small Block");
  D.set(w, "1.line", "New line.");
  assertEquals([w.items[1].line, D.get(w, "1.line"), D.get(w, "9.line")], ["New line.", "New line.", ""]);
});

Deno.test("draft targets: only the story pictures; own, author, cover and page pictures are not", () => {
  const mods = page();
  assertEquals(D.targets(mods).map((t) => t.role), [...M.ROLES]);
  mods[0].pics[0].own = { asset: "x", no_words_at: null };
  mods[1].pics[0].made = { template: "author", key: "k" };
  mods[2].pics[0].made = { template: "page_spread", key: "k" };
  mods[3].pics[0].made = null;
  assertEquals(D.targets(mods).map((t) => t.index), [4]);
});

Deno.test("draft touched: a page as the book makes it is not touched, also after the database", () => {
  const t = D.touched(shuffled(copy(page())), facts, {});
  assertEquals([t.edited.length, t.unsure.length], [0, 0]);
});

Deno.test("draft touched: words, layers, background, alt text and prompt each count as edited", () => {
  const change = [(p) => { p.layers.find((l) => l.type === "text").text = "Mine"; }, (p) => { p.layers[0].x += 5; }, (p) => { p.bg = "#112233"; }, (p) => { p.alt = "Mine"; }, (p) => { p.prompt = "Mine"; }];
  change.forEach((fn, i) => {
    const mods = page();
    fn(mods[i].pics[0]);
    assertEquals(D.touched(mods, facts, {}).edited.map((t) => t.index), [i], `change ${i}`);
  });
});

Deno.test("draft touched: what this visit's draft made is known; after an older draft or a changed book nobody can say", () => {
  const r = D.place(page(), D.read(answer()).roles, facts);
  const placed = new Map(r.modules.map((m) => [m.pics[0].id, D.content(m.pics[0])]));
  const none = D.touched(copy(r.modules), facts, { placed, drafts: true });
  assertEquals([none.edited.length, none.unsure.length], [0, 0]);
  r.modules[2].pics[0].alt = "Mine";
  assertEquals(D.touched(r.modules, facts, { placed, drafts: true }).unsure.map((t) => t.index), [2]);
  const later = D.touched(copy(r.modules), facts, { drafts: true });
  assertEquals([later.edited.length, later.unsure.length], [0, 5]);
  const book = Object.assign({}, facts, { title: "Another Title" });
  assertEquals(D.touched(page(), book, {}).edited.length, 0);
  assert(D.touched(page(), book, {}).unsure.length > 0);
});

Deno.test("draft place: the same ids, the words, alt and prompt; the input is not changed", () => {
  const mods = page(), was = copy(mods), roles = D.read(answer()).roles;
  const r = D.place(mods, roles, facts);
  assertEquals(mods, was);
  assertEquals([r.done.length, r.kept.length], [5, 0]);
  r.modules.forEach((m, i) => {
    const w = roles[m.role], p = m.pics[0];
    assertEquals([m.id, p.id, p.alt, p.prompt, p.made.template], [mods[i].id, mods[i].pics[0].id, w.alt, w.prompt, m.role]);
    assert(words(p).includes(w.headline), m.role);
  });
});

Deno.test("draft place: a role left out keeps its picture; no alt text or prompt keeps the old one", () => {
  const mods = page();
  mods[1].pics[0].alt = "My alt";
  mods[2].pics[0].alt = "My other alt";
  mods[2].pics[0].prompt = "My prompt";
  const roles = BOOKS.words();
  roles.method = { headline: null, line: null, items: [null], alt: "Lost", prompt: "Lost", unsourced: [] };
  Object.assign(roles.benefits, { alt: null, prompt: null });
  const r = D.place(mods, D.read(answer({ roles })).roles, facts);
  assertEquals(r.kept.map((t) => t.role), ["method"]);
  assertEquals(r.modules[1], mods[1]);
  assertEquals([r.modules[2].pics[0].alt, r.modules[2].pics[0].prompt], ["My other alt", "My prompt"]);
});

Deno.test("draft place: an own picture is the same object", () => {
  const mods = page();
  Object.assign(mods[3].pics[0], { layers: [], made: null, own: { asset: "x", no_words_at: null }, alt: "Mine" });
  const r = D.place(mods, D.read(answer()).roles, facts);
  assert(r.modules[3] === mods[3]);
  assertEquals(r.done.length, 4);
});

Deno.test("draft verify: a marked text stays until its number is gone", () => {
  const roles = BOOKS.words();
  roles.promise.line = "Readers keep 80% more, and 1,200 tried it.";
  roles.promise.unsourced = [roles.promise.line, "Not in the answer"];
  roles.change.line = "Three in four readers finish.";
  roles.change.unsourced = [roles.change.line];
  const r = D.read(answer({ roles })).roles;
  const seen = (w) => (p) => D.get(w, p);
  assertEquals(r.promise.marks.length, 1);
  assertEquals(D.verify(r.promise, seen(r.promise)), [roles.promise.line]);
  D.set(r.promise, "line", "Readers keep more, and 1,200 tried it.");
  assertEquals(D.verify(r.promise, seen(r.promise)).length, 1);
  D.set(r.promise, "line", "Readers keep 180 pages.");
  assertEquals(D.verify(r.promise, seen(r.promise)).length, 0);
  assertEquals(D.verify(r.change, seen(r.change)).length, 1);
  D.set(r.change, "line", "");
  assertEquals(D.verify(r.change, seen(r.change)).length, 0);
});

Deno.test("draft problem: every code has its words and one next step, in plain words", () => {
  globalThis.kdpUi = globalThis.kdpUi || { nextMonthUtc: () => "Jan 1" };
  const go = (c, m) => D.problem(c, m).go;
  assertEquals([go("positioning_not_locked")[0], go("not_enough_facts", "brief")[0], go("not_enough_facts", "outline")[0]], [3, 1, 5]);
  assertEquals(D.problem("ai_bad_shape").text, "Nothing was changed and the call was not counted.");
  assert(D.problem("unauthorized").signIn);
  // Nobody knows if a call that never answered was counted, and a good answer this page cannot read was.
  for (const c of ["network", "unreadable", "offline"]) assert(!/not counted/.test(D.problem(c).text), c);
  for (const c of ["positioning_not_locked", "not_enough_facts", "monthly_limit", "rate_limited", "ai_bad_shape", "unreadable", "offline", "network", "unauthorized", "ai_unavailable", "ai_stopped", "ai_declined", "server_error", "bad_request"]) {
    const p = D.problem(c);
    assert(p.title && /\.$/.test(p.text) && ["warn", "error"].includes(p.level), c);
    assert(!/—|PMA|_/.test(p.title + p.text), c);
    assert([p.go, p.retry, p.signIn].filter(Boolean).length <= 1, c);
  }
});

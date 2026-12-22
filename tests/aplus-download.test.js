// v3 stage 3, Part 10: what the A+ zip holds, what stops it and the words of its errors (js/aplus/download.js). The
// browser half (the files, Stop, the read before the save) is tests/browser/aplus/t-download*.js.
//   deno test --allow-read tests/aplus-download.test.js
import { assert, assertEquals } from "jsr:@std/assert@1";
import { A, BOOKS, K } from "./lib/aplus-load.js";
import { ids } from "./lib/aplus-cases.js";

const D = A.download;
const clone = (v) => JSON.parse(JSON.stringify(v));
const PAGE = A.templates.page(BOOKS.full(BOOKS.cover(K)), null, { ids: ids() }).modules;
const three = (n) => ({ id: `t${n}`, type: "three_images", role: null, text: { heading: "", body: "" }, pics: [1, 2, 3].map((j) => ({ id: `t${n}p${j}`, bg: "#FFFFFF", layers: [], made: null, own: null, alt: "", prompt: "", text: { heading: "", body: "" } })) });
const asset = (id) => `${id.repeat(8)}-0000-4000-8000-000000000001`;
/** A kdp.getAplus reply. */
const reply = (o) => ({
  book: { id: "b", title: "Small Habits", subtitle: "For busy people", pen_name: "Sam Lee", bio_text: "Teaches." },
  aplus: { modules: clone(PAGE), marks: [], rev: 4 }, positioning: { reader_promise: "Study." }, chapters: [{ id: "c1", kind: "chapter", title: "One" }],
  cover: { layers: [{ id: 1 }], bg: "#000000", fmt: { trim: "6x9" }, rev: 1, key: "k" }, competitors: [{ title: "Other", author: "Ann" }], assets: [], now: "2026-12-22T10:00:00Z", ...o,
});
const edit = (fn) => { const r = reply(); fn(r); return r; };

Deno.test("plan: a file for each picture in page order, then the text; the zip has the book's name", () => {
  const p = D.plan([PAGE[0], three(1), { id: "s", type: "standard_text", role: null, text: {}, pics: [] }], "Small Habits: 10 Minutes");
  assertEquals(p.name, "small-habits-10-minutes-a-plus-content.zip");
  assertEquals(p.files.map((f) => [f.id, f.name, f.i, f.j]), [
    ["01-core-promise", "01-core-promise.png", 0, 0], ["02-three-images-1", "02-three-images-1.png", 1, 0], ["02-three-images-2", "02-three-images-2.png", 1, 1],
    ["02-three-images-3", "02-three-images-3.png", 1, 2], ["text", "a-plus-text.txt", null, null],
  ]);
  assertEquals(D.plan(PAGE, "X").files.length, PAGE.length + 1);
});

Deno.test("moved: the same page and book is null; the clock, the history and the key order do not count", () => {
  assertEquals(D.moved(reply(), reply()), null);
  assertEquals(D.moved(reply(), reply({ now: "2027-01-01T00:00:00Z", history: [{ id: "h" }], pictures: 9 })), null);
  // the database puts its own time on a tick, at the same rev: no change
  const own = (at) => edit((r) => { r.aplus.modules[0].pics[0].own = { asset: asset("a"), no_words_at: at }; });
  assertEquals(D.moved(own("2026-12-22T10:00:00Z"), own("2026-12-22T10:00:01Z")), null);
});

Deno.test("moved: what another tab changed on the page, in words (99d card 9)", () => {
  const at = (fn) => D.moved(reply(), edit((r) => { r.aplus.rev = 5; fn(r.aplus); }));
  assertEquals(at((a) => { a.modules[1].pics[0].alt = "Other"; }), "Module 02 was edited in another tab, so we stopped. Try again for files that match.");
  assertEquals(at((a) => { a.modules[1].text.body = "x"; a.modules[3].pics[0].bg = "#111111"; }), "Modules 02 and 04 were edited in another tab, so we stopped. Try again for files that match.");
  assertEquals(at((a) => { a.modules.reverse(); }), "The modules were moved, added or removed in another tab, so we stopped. Try again for files that match.");
  assertEquals(at((a) => { a.modules.pop(); }), "The modules were moved, added or removed in another tab, so we stopped. Try again for files that match.");
  assertEquals(at((a) => { a.marks = [{ rule: "buy", module: "m1", hash: "h" }]; }), "The marks as OK changed in another tab, so we stopped. Look at KDP’s A+ rules, then try again.");
  assertEquals(at(() => {}), null);   // saved again with nothing new
  assertEquals(D.moved(reply(), reply({ aplus: null })), "The page is gone. It was removed in another tab, so we stopped.");
  // the keys of a module in another order, and the time of a tick, do not name a module
  const turned = (o) => (Array.isArray(o) ? o.map(turned) : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).reverse().map(([k, v]) => [k, turned(v)])) : o);
  assertEquals(at((a) => { a.modules = turned(a.modules); }), null);
});

Deno.test("moved: what changed in the book, at the same rev", () => {
  const at = (fn) => D.moved(reply(), edit(fn)), says = (what) => `Your ${what} changed in another tab, so we stopped. Look at your pictures, then try again.`;
  assertEquals(at((r) => { r.book.title = "New"; }), says("title"));
  assertEquals(at((r) => { r.book.subtitle = "New"; }), says("title"));
  assertEquals(at((r) => { r.book.pen_name = "Other"; }), says("pen name"));
  assertEquals(at((r) => { r.positioning.reader_promise = "x"; }), says("positioning"));
  assertEquals(at((r) => { r.chapters[0].title = "Two"; }), says("chapters"));
  assertEquals(at((r) => { r.cover.bg = "#FFFFFF"; }), says("cover"));
  assertEquals(at((r) => { r.cover = null; }), says("cover"));
  assertEquals(at((r) => { r.competitors = []; }), says("books in 02 Research"));
  assertEquals(at((r) => { r.book.title = "New"; r.chapters = []; r.cover = null; }), says("title, chapters and cover"));
  assertEquals(at((r) => { r.cover.rev = 9; r.cover.key = "z"; }), null);   // saved again, the same cover
});

Deno.test("moved: a picture of the page that was removed from Uploads; one the page does not show is nothing", () => {
  const with2 = (letters) => edit((r) => {
    r.aplus.modules[0].pics[0].own = { asset: asset("a"), no_words_at: "t" };
    r.assets = [...letters].map((id) => ({ id: asset(id) }));
  });
  assertEquals(D.moved(with2("ab"), with2("b")), "A picture was removed from Uploads, so we stopped. Choose another picture, then try again.");
  assertEquals(D.moved(with2("ab"), with2("a")), null);
});

Deno.test("errors: each names its picture; only a file that is too big has Edit picture", () => {
  const m = PAGE[3], w = (e, mod = m, i = 3, j = 0) => D.wordsFor(e, mod, i, j);
  assertEquals(w({ code: "file_size" }), { title: "The zip could not be made", text: "Picture 04 is over 2 MB even as a JPG. Make it simpler, then try again.", picture: { key: m.id, name: "Picture 04" } });
  assertEquals(w({ code: "file_size" }, three(1), 1, 2).picture, { key: "t1p3", name: "Picture 3 of module 02" });
  assertEquals([w({ exKind: "picture", name: "x" }).text, w({ exKind: "picture" }).picture], ["Picture 04 needs a file that did not load. Check your connection, then try again.", null]);
  assertEquals(w(new Error("canvas")).text, "Picture 04 could not be made. Check your connection, then try again.");
  assertEquals(D.wordsFor(new Error("x"), null, null, null).text, "Try again. If it happens again, reload the page.");
  for (const e of [{ code: "file_size" }, { exKind: "picture" }, new Error("x")]) assert(!/—|undefined/.test(w(e).text));
});

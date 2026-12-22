// v3 stage 3, Part 7: own pictures (js/aplus/own.js), the Change picture templates (author, the two covers; js/aplus/
// templates.js) and the pages a page picture shows (js/aplus/page-picture.js find). The browser half (upload, crop by
// hand, the dialog) is tests/browser/aplus/t-own-*.js.
//   deno test --allow-read tests/aplus-own.test.js
import { assert, assertEquals } from "jsr:@std/assert@1";
import { A, BOOKS, K, R } from "./lib/aplus-load.js";
import { ids } from "./lib/aplus-cases.js";

const O = A.own, T = A.templates, M = A.model;
const COVER = BOOKS.cover(K);
const SIZE = M.SIZES.image_header;
const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;

Deno.test("aplus own: 0043's 600 limit and 99e's words, one title and one text for each error", () => {
  assertEquals(O.errorOf("small", { size: SIZE, w: 600, h: 400 }), { title: "This picture is too small", text: "It is 600 × 400. This module needs at least 970 × 600.", uploads: false });
  assertEquals(O.errorOf("full"), { title: "You have 600 pictures, the most you can keep", text: "Remove some in Uploads, then try again.", uploads: true });
  assertEquals(O.errorOf("upload").title, "The upload failed");
  assertEquals(O.errorOf("something new").title, "The upload failed");
  for (const code of ["small", "type", "bytes", "side", "unreadable", "rights", "full", "upload"]) {
    const e = O.errorOf(code, { size: SIZE, w: 1, h: 1 });
    assert(e.title && /[.]$/.test(e.text), code);
    assert(!/—|PMA/.test(e.title + e.text), code);
  }
});

Deno.test("aplus own: too small is one px under the module, on either side", () => {
  assertEquals([[970, 600], [969, 600], [970, 599], [4000, 3000]].map(([w, h]) => O.tooSmall(SIZE, w, h)), [false, true, true, false]);
  assertEquals(O.tooSmall(SIZE, NaN, 600), true);
});

Deno.test("aplus own: the crop keeps the module's shape, stays inside the picture and is never made larger", () => {
  for (const [w, h] of [[970, 600], [1000, 4000], [4000, 700], [2400, 1600], [12000, 12000], [971, 601]]) {
    let c = O.crop(SIZE, w, h);
    for (const step of [(x) => x, (x) => O.zoomTo(x, 99), (x) => O.move(x, 1e6, -1e6), (x) => O.move(x, -1e6, 1e6), (x) => O.zoomTo(x, 1), (x) => O.zoomTo(x, "no")]) {
      c = step(c);
      const a = O.area(c), o = O.outSize(c), at = `${w} × ${h} zoom ${c.zoom}`;
      assert(near(a.w / a.h, SIZE.w / SIZE.h, 0.001), `shape ${at}`);
      assert(a.x >= -0.01 && a.y >= -0.01 && a.x + a.w <= w + 0.01 && a.y + a.h <= h + 0.01, `inside ${at}`);
      assert(a.w >= SIZE.w - 0.01 && a.h >= SIZE.h - 0.01, `enough px ${at}`);
      assert(o.w >= SIZE.w && o.h >= SIZE.h && o.w <= 2 * SIZE.w && o.w <= Math.ceil(a.w), `kept file ${o.w} × ${o.h} ${at}`);
      assert(c.zoom >= 1 && c.zoom <= c.max && c.max <= 3, at);
    }
  }
});

Deno.test("aplus own: moving goes the way the picture moves, by the px of the frame", () => {
  const c = O.zoomTo(O.crop(SIZE, 3880, 2400), 2), a = O.area(c), b = O.area(O.move(c, 97, 60));
  assert(near(a.x - b.x, 194) && near(a.y - b.y, 120), JSON.stringify([a, b]));   // half of 3880 px shows: 2 px for one px of the frame
});

Deno.test("aplus own: the layer under the picture's layers fills the board; a row that is gone gives none", () => {
  const id = "e7e7e7e7-0000-4000-8000-000000000001", pic = M.picture({ id: "p1", bg: "#FFFFFF" });
  pic.own = { asset: id, no_words_at: "2026-12-01T00:00:00Z" };
  assert(M.pictureOk(pic));
  const l = O.layerOf(pic, SIZE, [{ id, width: 3000, height: 1000 }]);
  assertEquals([l.x, l.y, l.w, l.h, l.asset], [0, 0, 970, 600, id]);
  assert(near(l.pw / l.natW, l.ph / l.natH, 1e-6) && l.pw >= 970 - 0.01 && l.ph >= 600 - 0.01, "the shape is kept and nothing is empty");
  assertEquals(O.layerOf(pic, SIZE, []), null);
  assertEquals(O.layerOf(M.picture({ id: "p2" }), SIZE, [{ id, width: 3000, height: 1000 }]), null);
});

Deno.test("aplus own: names are escaped in the shared controls", () => {
  const h = O.errHtml("data-x", { title: "<b>a</b>", text: "\"&'" });
  assert(!h.includes("<b>a") && h.includes("&lt;b&gt;a") && h.includes("&quot;&amp;&#39;") && h.includes('role="alert"'));
  assert(O.tickHtml("data-x", "k", "<i>", false).includes("&lt;i&gt;") && !O.tickHtml("data-x", "k", "a", false).includes("checked"));
});

Deno.test("aplus own: About the author uses the pen name and the bio as written; its key reads only those", () => {
  const facts = Object.assign(BOOKS.full(COVER), { bio: "Sam Rivers teaches study skills. Sam lives in Leeds." });
  const r = T.make("author", facts, null, { ids: ids(), size: SIZE }), words = r.pic.layers.filter((l) => l.type === "text").map((l) => l.text);
  assertEquals(words, [facts.pen, facts.bio]);
  assertEquals([r.pic.made.template, r.pic.own, r.pic.alt, r.notes.length], ["author", null, "", 0]);
  assert(M.pictureOk(r.pic));
  const mod = { id: "m1", type: "image_header", role: "promise", text: { heading: "", body: "" }, pics: [r.pic] };
  const rules = R.check([mod], { book: { title: facts.title, pen: facts.pen } }).map((f) => f.rule);
  assert(!rules.includes("text_small") && !rules.includes("contrast") && rules.includes("alt_missing"), rules.join());
  assertEquals(T.key("author", facts), T.key("author", Object.assign({}, facts, { title: "Another", points: [] })));
  assert(T.key("author", facts) !== T.key("author", Object.assign({}, facts, { bio: "New." })));
  assert(T.key("author", facts) !== T.key("author", Object.assign({}, facts, { pen: "Alex" })));
});

Deno.test("aplus own: a long bio ends at a whole word with a note, at 28 px or more", () => {
  const bio = "Sam Rivers writes about study habits for busy adults. ".repeat(40).trim();
  const r = T.make("author", Object.assign(BOOKS.full(COVER), { bio }), null, { ids: ids(), size: SIZE }), t = r.pic.layers.filter((l) => l.type === "text");
  assert(t[1].text.endsWith("…") && bio.startsWith(t[1].text.slice(0, -1)) && r.notes.length > 0);
  for (const l of t) assert(Math.round(M.textPx(l) * 10) / 10 >= R.LIMITS.textPx, `${M.textPx(l)} px`);
});

Deno.test("aplus own: the covers are one marker on the board, for every module size, and never read as changed", () => {
  const facts = BOOKS.full(COVER);
  for (const [kind, look] of [["cover_flat", "flat"], ["cover_standing", "standing"]]) {
    for (const size of Object.values(M.SIZES).filter(Boolean)) {
      const { pic } = T.make(kind, facts, null, { ids: ids(), size }), l = pic.layers[0];
      assertEquals([pic.layers.length, M.isMarker(l), l.look, pic.made.template], [1, true, look, kind]);
      assert(l.x >= 0 && l.y >= 0 && l.x + l.w <= size.w && l.y + l.h <= size.h, `${kind} ${size.w} × ${size.h}`);
      assert(M.pictureOk(pic));
    }
    assertEquals(T.key(kind, facts), T.key(kind, Object.assign({}, facts, { title: "Other" })));
  }
});

Deno.test("Part 10: a text on a picture has no contrast, on a card over it it has", () => {
  const text = { id: "t", type: "text", text: "Words", x: 10, y: 10, w: 100, size: 20, color: "#FFFFFF", font: "Inter", weight: 400 };
  const photo = { id: "i", type: "image", asset: "a", x: 0, y: 0, w: 500, h: 500 }, card = { id: "c", type: "shape", kind: "rect", fillMode: "solid", fill: "#000000", x: 0, y: 0, w: 500, h: 500 };
  const of = (layers, more) => T.contrasts({ bg: "#FFFFFF", own: null, layers, ...more });
  assertEquals(of([text]), { t: 1 });
  assertEquals(of([photo, text]), {});
  assertEquals(of([{ ...photo, hidden: true }, text]), { t: 1 });
  assertEquals(of([{ ...photo, x: 300 }, text]), { t: 1 });
  assertEquals(of([photo, card, text]), { t: 21 });
  assertEquals(of([text], { own: { asset: "a", no_words_at: "t" } }), {});
  assertEquals(of([card, text], { own: { asset: "a", no_words_at: "t" } }), { t: 21 });
});

Deno.test("aplus page pictures: the contents, the first chapter, and two facing pages after it", async () => {
  const model = { chapters: [{ kind: "introduction" }, { kind: "chapter" }, { kind: "chapter" }] };
  const text = (n) => Promise.resolve(n === 5 ? "Contents Introduction 1" : `page ${n}`);
  const F = (meta) => A.pagePicture.find(model, meta, text);
  assertEquals(await F({ starts: [7, 11, 21], contentEnd: 30 }), { contents: 5, chapter: 11, spread: [12, 13] });
  assertEquals((await F({ starts: [7, 12, 21], contentEnd: 30 })).spread, [14, 15]);   // a left page is even
  assertEquals((await F({ starts: [7, 11, 21], contentEnd: 12 })).spread, null);
  assertEquals((await A.pagePicture.find(model, { starts: [7, 11], contentEnd: 30 }, () => Promise.resolve("x"))).contents, null);
  assertEquals(await A.pagePicture.find({ chapters: [{ kind: "introduction" }] }, { starts: [7], contentEnd: 9 }, () => Promise.resolve("")), { contents: null, chapter: null, spread: null });
});

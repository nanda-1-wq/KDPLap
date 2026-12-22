// v3 stage 3, Part 4: the A+ page model (js/aplus/model.js) and the export to size (js/aplus/export.js).
// The same cases go to the SQL side: supabase/tests/sql/t0043_model.sql reads them through tools/aplus-page.mjs.
//   deno test --allow-read tests/aplus-model.test.js
import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1";
import { A, BOOKS, K, R } from "./lib/aplus-load.js";
import { cases, ids, made } from "./lib/aplus-cases.js";

const M = A.model, X = A.export;
const clone = (v) => JSON.parse(JSON.stringify(v));
const KEYS = { module: ["id", "pics", "role", "text", "type"], picture: ["alt", "bg", "id", "layers", "made", "own", "prompt"] };
const keys = (o) => Object.keys(o).sort();

Deno.test("aplus model: the size table of the plan, one line a module type", () => {
  assertEquals(M.SIZES, {
    image_header: { w: 970, h: 600 }, single_left: { w: 600, h: 600 }, single_right: { w: 600, h: 600 },
    three_images: { w: 600, h: 600 }, image_overlay: { w: 1940, h: 600 }, standard_text: null,
  });
  // the same 6 types as 0043 and the rules, and the same picture counts as KDP's modules
  assertEquals(Object.keys(M.SIZES).sort(), Object.keys(R.MODULES).sort());
  for (const [type, m] of Object.entries(R.MODULES)) assertEquals(M.SIZES[type] === null, m.pics === 0, type);
  assertEquals(M.ROLES, ["promise", "method", "benefits", "inside", "change"]);
  assertEquals(M.LOOKS, ["flat", "standing", "devices"]);
});

Deno.test("aplus model: a module and a picture have exactly 0043's keys", () => {
  const m = M.module({ id: "m1", type: "image_header", role: "promise" });
  assertEquals(keys(m), KEYS.module);
  assertEquals(m.text, { heading: "", body: "" });
  const p = M.picture({ id: "p1", bg: "#1F3A5F" });
  assertEquals(keys(p), KEYS.picture);
  assertEquals([p.layers, p.made, p.own, p.alt, p.prompt], [[], null, null, "", ""]);
  m.pics.push(p);
  assert(M.pageOk([m]));
  assert(M.ID.test(M.newId()) && M.newId() !== M.newId());
});

Deno.test("aplus model: the cover marker is a picture layer that names the live cover, never a copy", () => {
  const l = M.marker(7, "standing", { x: 600, y: 60, w: 300, h: 480 });
  assertEquals([l.type, l.part, l.look, l.x, l.y, l.w, l.h], ["image", "cover", "standing", 600, 60, 300, 480]);
  assert(M.isMarker(l) && !M.isMarker({ type: "image", asset: null }));
  assertEquals("asset" in l || "layers" in l || "src" in l, false);   // nothing of the cover is in it
  // 09's own normalizer would make its look 'none' (09 knows none, bw, sepia): A+ reads a marker itself
  assertEquals(K.model.normalizeLayer(l).look, "none");
  assertEquals(M.readLayer(l), l);
  assertEquals(M.readLayer({ ...l, look: "Standing" }), null);
  assertEquals(M.readLayer({ ...l, part: "back" }), null);
  for (const look of M.LOOKS) assert(/^[a-z0-9_]{1,20}$/.test(look));
});

Deno.test("aplus model: pageOk answers as aplus_modules_ok (0043, 0044) on every shared case", () => {
  const list = cases();
  assert(list.length >= 50, `${list.length} cases`);
  for (const c of list) assertEquals(M.pageOk(c.page), c.ok, c.name);
  // every case that must fail breaks one rule only: it passes again with that one edit undone
  assertEquals(list.filter((c) => !c.ok).length >= 30, true);
});

Deno.test("aplus model: round trip, what the templates write is read back unchanged and passes 0043", () => {
  for (const [name, page] of made()) {
    assert(M.pageOk(page), name);
    assertEquals(M.readPage(clone(page)), page, name);
    assertEquals(M.fits(page).ok, true, name);
  }
});

Deno.test("aplus model: readPage keeps what 0043 takes and drops the rest, in place", () => {
  const page = clone(made()[0][1]);
  const p = page[0].pics[0];
  p.layers[1].group = "g";                    // a field 0043 refuses: 09's normalizer drops it
  p.layers.push({ id: 99, type: "image", part: "cover", look: "Bad" });   // a broken marker: dropped
  p.layers.push({ id: 98, type: "folder" });  // not a 09 type: dropped
  p.layers.push(clone(p.layers[1]));          // the same id again: dropped
  p.bg = "#1f3a5f"; p.extra = 1; p.alt = 42;
  page[1].text = { heading: "h".repeat(600), body: null, x: 1 };
  page[2].role = "story"; page[3].type = "comparison_chart";
  page.push({ id: "bad id", type: "image_header", role: null, text: {}, pics: [] });
  const out = M.readPage(page);
  assert(M.pageOk(out));
  assertEquals(out.map((m) => m.id), ["m1", "m2", "m3", "m5"]);   // the unknown type (m4) and the bad id are gone
  assertEquals(out[0].pics[0].bg, "#1F3A5F");
  assertEquals(out[0].pics[0].alt, "");
  assertEquals(out[0].pics[0].layers.length, page[0].pics[0].layers.length - 3);
  assertEquals("group" in out[0].pics[0].layers[1], false);
  assertEquals([[...out[1].text.heading].length, out[1].text.body], [500, ""]);
  assertEquals(out[2].role, null);
  assertEquals(M.readPage(null), []);
  assertEquals(M.readPage("x"), []);
});

Deno.test("aplus model: 0044, an overlay is made with a look, no other module has one", () => {
  const over = M.module({ id: "m1", type: "image_overlay" }), light = M.module({ id: "m2", type: "image_overlay", look: "light" });
  assertEquals([over.look, light.look], ["dark", "light"]);
  assert(M.pageOk([over, light]));
  assertEquals(M.OVERLAY_LOOKS, ["dark", "light"]);
  for (const type of M.TYPES.filter((t) => t !== "image_overlay")) assertEquals("look" in M.module({ id: "m1", type, look: "light" }), false, type);
});

Deno.test("aplus model: 0044, readPage keeps a picture's text, a layer's tick and an overlay's look, and drops them where they do not belong", () => {
  const AT = "2026-12-22T10:00:00.000Z", asset = "ac000000-0000-4000-8000-000000000001";
  const image = (id, more) => ({ ...K.model.normalizeLayer({ id, type: "image", asset, x: 0, y: 0, w: 100, h: 100 }), ...more });
  const pic = (id, more) => ({ ...M.picture({ id }), ...more });
  const good = [
    { ...M.module({ id: "m1", type: "three_images" }), pics: [pic("a", { text: { heading: "One", body: "First\nline" } }), pic("b"), pic("c", { layers: [image(1, { no_words_at: AT })] })] },
    { ...M.module({ id: "m2", type: "image_overlay", look: "light" }), pics: [pic("d", { layers: [image(1, { no_words_at: AT }), image(2)] })] },
  ];
  assert(M.pageOk(good));
  assertEquals(M.readPage(clone(good)), good);   // unchanged: a picture without a text gets no text key

  const bad = clone(good);
  bad[0].look = "dark";                                                  // a look on another type
  bad[0].pics[0].text = { heading: "h".repeat(600), body: 7, note: 1 };  // cut, emptied, the third key gone
  bad[0].pics[1].text = "Text";                                          // no text at all
  bad[0].pics[2].layers = [image(1, { no_words_at: 5 }), image(2, { no_words_at: null }), image(3, { no_words_at: "x".repeat(41) }),
    { ...M.marker(4, "flat", { x: 0, y: 0, w: 10, h: 10 }), no_words_at: AT }];
  bad[1].look = "blue";                                                  // 0044 knows dark and light: dark
  bad[1].pics[0].text = { heading: "H", body: "B" };                     // only Three Images has it
  const out = M.readPage(bad);
  assert(M.pageOk(out));
  assertEquals(["look" in out[0], out[1].look, "text" in out[1].pics[0], "text" in out[0].pics[1]], [false, "dark", false, false]);
  assertEquals([out[0].pics[0].text.heading.length, out[0].pics[0].text.body, keys(out[0].pics[0].text)], [500, "", ["body", "heading"]]);
  assertEquals(out[0].pics[2].layers.map((l) => "no_words_at" in l), [false, false, false, false]);
});

Deno.test("aplus model: readPage caps at 5 modules, 3 pictures and 60 layers, and one id once", () => {
  const page = clone(made()[0][1]);
  const extra = Array.from({ length: 4 }, (_, i) => ({ ...clone(page[0]), id: `e${i}`, pics: [] }));
  const p = page[0].pics[0], t = p.layers.find((l) => l.type === "text");
  for (let i = 0; p.layers.length < 70; i++) p.layers.push({ ...clone(t), id: 900 + i });
  page[0].pics = [p, ...[1, 2, 3].map((i) => ({ ...clone(p), id: `x${i}` }))];
  page[1].pics.push({ ...clone(page[1].pics[0]) });   // the same picture id twice on the page
  const out = M.readPage([...page, ...extra]);
  assertEquals(out.length, 5);
  assertEquals(out[0].pics.length, 3);
  assertEquals(out[0].pics[0].layers.length, 60);
  assertEquals(out[1].pics.length, 1);
  assert(M.pageOk(out));
});

Deno.test("aplus model: fits counts bytes as Postgres does (0030's pgBytes) and stops at 524,288", () => {
  const big = cases().find((c) => c.name === "a page over 512 KB").page;
  const r = M.fits(big);
  assertEquals([r.ok, r.reason], [false, "bytes"]);
  assert(r.bytes > 524288);
  assertEquals(M.fits(made()[0][1]).bytes, K.model.pgBytes(made()[0][1]));
});

Deno.test("aplus model: textPx is the size on the picture (pt at 70 px per inch), as the rules read it", () => {
  assertEquals(M.textPx({ size: 72 }), 70);
  assertEquals(Math.round(M.textPx({ size: M.MIN_PT }) * 10) / 10, R.LIMITS.textPx);
  assertEquals(M.MIN_PT, 28.8);
});

// ── Export to size ──

const encoder = (sizes) => {
  const asked = [];
  return { asked, encode: async (ext, q) => { asked.push(q == null ? ext : `${ext} ${q}`); return new Uint8Array(sizes[asked.length - 1]); } };
};

Deno.test("aplus export: PNG first; a PNG under 2,000,000 bytes is kept", async () => {
  const e = encoder([1999999]);
  const r = await X.fit(e.encode, "Module 01");
  assertEquals(e.asked, ["png"]);
  assertEquals([r.ext, r.quality, r.bytes.length], ["png", null, 1999999]);
  assertEquals(X.LIMIT, R.LIMITS.fileBytes);
});

Deno.test("aplus export: at 2,000,000 bytes or more, JPG at 0.92, then 0.85, then 0.8", async () => {
  let e = encoder([2000000, 1500000]);
  let r = await X.fit(e.encode, "Module 01");
  assertEquals(e.asked, ["png", "jpg 0.92"]);
  assertEquals([r.ext, r.quality], ["jpg", 0.92]);
  e = encoder([3e6, 2e6, 1999999]);
  r = await X.fit(e.encode, "Module 01");
  assertEquals(e.asked, ["png", "jpg 0.92", "jpg 0.85"]);
  assertEquals([r.ext, r.quality, r.tries.map((t) => t.bytes)], ["jpg", 0.85, [3e6, 2e6, 1999999]]);
  e = encoder([3e6, 2.5e6, 2.2e6, 1e6]);
  r = await X.fit(e.encode, "Module 01");
  assertEquals([r.ext, r.quality], ["jpg", 0.8]);
  assertEquals(X.STEPS, [["png", null], ["jpg", 0.92], ["jpg", 0.85], ["jpg", 0.8]]);
});

Deno.test("aplus export: still too big is an error that names the module", async () => {
  const e = encoder([5e6, 4e6, 3e6, 2e6]);
  const err = await assertRejects(() => X.fit(e.encode, "Module 03 picture 2"));
  assertEquals(e.asked.length, 4);
  assertEquals(err.code, "file_size");
  assertEquals(err.where, "Module 03 picture 2");
  assertEquals(err.message, "Module 03 picture 2 is 2 MB or more, also as a JPG. KDP takes files under 2 MB. Make the picture simpler, then try again.");
  assertEquals(err.tries.length, 4);
});

Deno.test("aplus export: where a picture is, in the words of the rules", () => {
  const page = made()[0][1];
  assertEquals(X.where(page[0], 0, 0), "Module 01");
  const three = M.module({ id: "t", type: "three_images", role: null });
  assertEquals(X.where(three, 3, 1), "Module 04 picture 2");
  assertEquals(X.name(page[0], 0, 0, "png"), R.fileName(page[0], 0, 0, "png"));
  assertEquals(X.name(page[0], 0, 0, "jpg"), "01-core-promise.jpg");
});

Deno.test("aplus export: the PNG is 09's writer: RGB, 8 bit, 300 DPI, the board's size", async () => {
  const w = 970, h = 600, rgba = new Uint8ClampedArray(w * h * 4).fill(200);
  const png = await X.pngOf(w, h, rgba);
  const dv = new DataView(png.buffer, png.byteOffset);
  assertEquals([...png.subarray(1, 4)].map((c) => String.fromCharCode(c)).join(""), "PNG");
  assertEquals([dv.getUint32(16), dv.getUint32(20), png[24], png[25]], [970, 600, 8, 2]);   // IHDR: width, height, 8 bit, RGB
  assertEquals(K.imagePrep.sniff(png), { type: "image/png", w: 970, h: 600, alpha: false });
});

Deno.test("aplus export: the 5 story pictures are header pictures of 970 x 600", () => {
  const page = A.templates.page(BOOKS.full(BOOKS.cover(K)), BOOKS.words(), { ids: ids() }).modules;
  assertEquals(page.map((m) => [m.type, X.size(m)]), Array(5).fill(["image_header", { w: 970, h: 600 }]));
  assertEquals(A.templates.BOARD, M.SIZES.image_header);
  assertEquals(X.size(M.module({ id: "s", type: "standard_text", role: null })), null);
});

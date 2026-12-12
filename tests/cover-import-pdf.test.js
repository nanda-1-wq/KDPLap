// deno test --allow-read tests/cover-import-pdf.test.js   (from the repo root)
// 09 Cover, E21 Part 2: the Split cover reader's pure parts (js/cover/import-pdf.js): the bounds-checked
// name-table parser (on hand-made fonts and on the 2 fonts inside fixture A), path geometry, the rect test,
// text axes, joining runs, the caps and getDocument options of plan §2, the refusals made before pdf.js,
// and the fixtures against their sha256 list. tests/browser/cover/t-split-read.js runs the reader on pdf.js.
import { assert, assertEquals } from "jsr:@std/assert@1";
import "../js/cover/import-pdf.js";

const R = globalThis.kdpCover.importPdf, U = R._pure;
const be16 = (v) => [(v >> 8) & 255, v & 255];
const be32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
const utf16 = (s) => [...s].flatMap((c) => be16(c.charCodeAt(0)));

/** An sfnt with one name table: recs = [[platform, encoding, language, nameID, bytes]]. */
function font(recs, { tag = 0x00010000, patch } = {}) {
  let so = 0;
  const strs = [], rows = [];
  for (const [p, e, l, id, b] of recs) { rows.push(...be16(p), ...be16(e), ...be16(l), ...be16(id), ...be16(b.length), ...be16(so)); strs.push(...b); so += b.length; }
  const name = [...be16(0), ...be16(recs.length), ...be16(6 + rows.length), ...rows, ...strs];
  const bytes = new Uint8Array([...be32(tag), ...be16(1), 0, 16, 0, 0, 0, 0, 0x6e, 0x61, 0x6d, 0x65, 0, 0, 0, 0, ...be32(28), ...be32(name.length), ...name]);
  if (patch) patch(new DataView(bytes.buffer));
  return bytes;
}
const win = (id, s) => [3, 1, 0x409, id, utf16(s)];
const mac = (id, s) => [1, 0, 0, id, [...s].map((c) => c.charCodeAt(0))];

Deno.test("plan §2: caps and getDocument options", () => {
  assertEquals(R.CAPS, { bytes: 25 * 1024 * 1024, ops: 100000, parts: 2000, side: 12000 });
  // E21 Part 8b L1: pdf.js never decodes a picture over the side cap (12,000²)
  assertEquals(R.OPTIONS, { verbosity: 0, isEvalSupported: false, fontExtraProperties: true, isOffscreenCanvasSupported: false, disableFontFace: true, maxImageSize: 144000000 });
  assertEquals(R.CAPS_PIXELS, 150000000);
});

Deno.test("fontNames: Windows names first, then Mac; IDs 1, 2, 4, 6, 16, 17", () => {
  const f = font([mac(1, "Mac Family"), win(1, "Splittest Serif Condensed"), win(2, "Bold"), win(4, "Splittest Serif Condensed Bold"), win(6, "SplittestSerifCondensed-Bold"), win(16, "Splittest Serif"), win(17, "Condensed Bold"), win(0, "Copyright")]);
  assertEquals(R.fontNames(f), { family: "Splittest Serif Condensed", sub: "Bold", full: "Splittest Serif Condensed Bold", ps: "SplittestSerifCondensed-Bold", tfamily: "Splittest Serif", tsub: "Condensed Bold" });
  assertEquals(R.fontNames(font([mac(1, "Only Mac"), mac(6, "OnlyMac-Regular")])), { family: "Only Mac", sub: null, full: null, ps: "OnlyMac-Regular", tfamily: null, tsub: null });
  assertEquals(R.fontNames(font([win(1, "Lora")], { tag: 0x4f54544f })).family, "Lora", "an OpenType CFF ('OTTO') file");
  assertEquals(R.fontNames(font([[1, 0, 0, 1, [76, 0xe9, 7, 97]]])).family, "L?a", "Mac bytes over 127 become ?, control characters go");
  assertEquals(R.fontNames(font([win(1, "x".repeat(300))])).family.length, 200, "a name is cut at 200 characters");
});

Deno.test("fontNames: untrusted bytes never read out of bounds", () => {
  const good = font([win(1, "Lora")]);
  assertEquals(R.fontNames(new Uint8Array(0)), null);
  assertEquals(R.fontNames(good.subarray(0, 11)), null, "shorter than the header");
  assertEquals(R.fontNames(good.subarray(0, 40)), null, "the name table runs past the end");
  assertEquals(R.fontNames(font([win(1, "Lora")], { tag: 0x74746366 })), null, "a collection ('ttcf') is not read");
  assertEquals(R.fontNames(font([win(1, "Lora")], { patch: (d) => d.setUint16(4, 65) })), null, "more than 64 tables");
  assertEquals(R.fontNames(font([win(1, "Lora")], { patch: (d) => d.setUint32(20, 0xfffffff0) })), null, "a table offset past the end");
  assertEquals(R.fontNames(font([win(1, "Lora")], { patch: (d) => d.setUint16(30, 2000) })), null, "a record count past the table");
  assertEquals(R.fontNames(font([win(1, "Lora")], { patch: (d) => d.setUint16(32, 9999) })), null, "a string area past the table");
  assertEquals(R.fontNames(font([win(1, "Lora"), win(4, "Lora Regular")], { patch: (d) => d.setUint16(28 + 6 + 12 + 10, 500) })).full, null, "one string past the table is skipped, the rest read");
  assertEquals(R.fontNames(font([[3, 1, 0x409, 1, [0, 76, 0]]])).family, "L", "an odd UTF-16 length stops at the last full character");
  assertEquals(R.fontNames(font([win(2, "Bold")])), null, "no family, full or PostScript name: null");
  assertEquals(R.fontNames("not bytes"), null);
});

Deno.test("fontNames on the 2 fonts inside fixture A (as subset and renamed by the builder)", async () => {
  const pdf = await Deno.readFile("tests/fixtures/split/A.pdf");
  const s = new TextDecoder("latin1").decode(pdf), names = [];
  for (const m of s.matchAll(/<< \/Length (\d+) \/Length1 \d+ \/Filter \/FlateDecode >>\nstream\n/g)) {
    const at = m.index + m[0].length, z = pdf.subarray(at, at + Number(m[1]));
    const raw = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
    names.push(R.fontNames(raw));
  }
  assertEquals(names.map((n) => `${n.family} | ${n.sub} | ${n.full} | ${n.ps}`).sort(), [
    "Lora | Regular | Lora Regular | Lora-Regular",
    "Splittest Serif Condensed | Bold | Splittest Serif Condensed Bold | SplittestSerifCondensed-Bold"]);
});

Deno.test("pathOf: DrawOPS through the page matrix, exact boxes, quads as cubics", () => {
  const flip = [1, 0, 0, -1, 0, 100];   // y up → y down, page 100 pt high
  const k = 0.5523, r = 10;
  const circle = new Float32Array([0, 20 + r, 50, 2, 20 + r, 50 + k * r, 20 + k * r, 50 + r, 20, 50 + r, 2, 20 - k * r, 50 + r, 20 - r, 50 + k * r, 20 - r, 50,
    2, 20 - r, 50 - k * r, 20 - k * r, 50 - r, 20, 50 - r, 2, 20 + k * r, 50 - r, 20 + r, 50 - k * r, 20 + r, 50, 4]);
  const c = U.pathOf(circle, flip);
  assertEquals(c.box, [10, 40, 30, 60]);
  assertEquals(c.subs, 1);
  assertEquals(c.d.split(" ").filter((t) => t === "C").length, 4);
  assert(c.d.startsWith("M 30 50 C 30 44.48"), c.d);
  const bump = U.pathOf(new Float32Array([0, 0, 0, 2, 0, 10, 10, 10, 10, 0]), [1, 0, 0, 1, 0, 0]);
  assertEquals(bump.box, [0, 0, 10, 7.5], "a cubic's box is its curve's, not its control points'");
  const q = U.pathOf(new Float32Array([0, 0, 0, 3, 5, 10, 10, 0]), [1, 0, 0, 1, 0, 0]);
  assertEquals(q.segs[1][0], "C");
  assertEquals(q.box, [0, 0, 10, 5]);
  assertEquals(U.pathOf(new Float32Array([0, 1, 1, 9, 5, 5]), [1, 0, 0, 1, 0, 0]).segs.length, 1, "an unknown op stops the path");
  assertEquals(U.pathOf(null, flip).box, null);
});

Deno.test("isRect: an axis-aligned rectangle only", () => {
  const P = (a) => U.pathOf(new Float32Array(a), [1, 0, 0, 1, 0, 0]).segs;
  assert(U.isRect(P([0, 0, 0, 1, 10, 0, 1, 10, 5, 1, 0, 5, 4])));
  assert(U.isRect(P([0, 0, 0, 1, 10, 0, 1, 10, 5, 1, 0, 5, 1, 0, 0])), "4 lines back to the start");
  assert(!U.isRect(P([0, 0, 0, 1, 10, 0, 1, 10, 5, 1, 0, 5])), "open");
  assert(!U.isRect(P([0, 5, 0, 1, 5, 0, 1, 10, 5, 1, 5, 10, 4])), "a diamond");
  assert(!U.isRect(P([0, 0, 0, 1, 10, 0, 1, 10, 5, 4, 0, 20, 20, 1, 30, 20, 1, 30, 30, 4])), "2 subpaths");
  assert(!U.isRect(P([0, 0, 0, 2, 3, 0, 7, 0, 10, 0, 1, 10, 5, 1, 0, 5, 4])), "a curve");
});

Deno.test("axes: size across the baseline, rotation clockwise, skew, mirror", () => {
  const flip = [1, 0, 0, -1, 0, 0];
  const up = U.axes(U.mul([12, 0, 0, 12, 0, 0], flip));
  assertEquals([up.h, up.rot, up.skew, up.mirror], [12, 0, false, false]);
  const sk = U.axes(U.mul([1, 0, 0.3, 1, 0, 0], flip));
  assertEquals([Math.round(sk.h * 1000) / 1000, sk.skew], [1, true], "a shear keeps the height");
  const down = U.axes(U.mul([0, -1, 1, 0, 0, 0], flip));
  assertEquals([down.rot, down.skew, down.mirror], [90, false, false], "spine text, top to bottom: 90");
  assertEquals(U.axes(U.mul([-1, 0, 0, 1, 0, 0], flip)).mirror, true);
});

Deno.test("joinRuns: touching runs on one line join, anything else stays", () => {
  const t = (str, x, x2, o = {}) => ({ kind: "text", str, font: "f1", size: 20, color: "#FFFFFF", mode: 0, rot: 0, skew: false, alpha: 1, clip: [], x, y: 100, x2, y2: 100, w: x2 - x, trail: 0, ops: 1, box: [x, 80, x2, 105], ...o });
  const j = U.joinRuns([t("WO", 10, 40), t("RKBOOK", 40.5, 120), { kind: "path", box: [0, 0, 1, 1] }, t("A", 0, 10), t("B", 20, 30)]);
  assertEquals(j.map((p) => p.str || p.kind), ["WORKBOOK", "path", "A", "B"], "a 10 pt gap (0.5 em) does not join");
  assertEquals([j[0].ops, j[0].x2, j[0].w, j[0].box], [2, 120, 110, [10, 80, 120, 105]]);
  assertEquals(j.map((p) => p.z), [0, 1, 2, 3]);
  assertEquals(U.joinRuns([t("A", 0, 10), t("B", 10, 20, { color: "#000000" })]).length, 2, "another color");
  assertEquals(U.joinRuns([t("A", 0, 10), t("B", 10, 20, { y: 120, y2: 120 })]).length, 2, "another line");
  assertEquals(U.joinRuns([t("A", 0, 10), t("B", 10, 20, { size: 19 })]).length, 2, "another size");
  assertEquals(U.joinRuns([t("A", 0, 10), t("B", 10, 20, { clip: [3] })]).length, 2, "another clip");
});

Deno.test("read: refusals made before pdf.js", async () => {
  const lib = { getDocument: () => { throw new Error("pdf.js must not be called"); } };
  assertEquals(await R.read(lib, new TextEncoder().encode("hello")), { ok: false, error: "notPdf" });
  assertEquals(await R.read(lib, "not bytes"), { ok: false, error: "notPdf" });
  const big = new Uint8Array(25 * 1024 * 1024 + 1); big.set([37, 80, 68, 70, 45]);
  assertEquals(await R.read(lib, big), { ok: false, error: "bytes" });
});

Deno.test("read: a document pdf.js cannot open is 'broken', a password one is 'broken' and locked", async () => {
  const task = (err) => ({ promise: Promise.reject(err), destroy: () => Promise.resolve() });
  const pdf = new TextEncoder().encode("%PDF-1.7\n");
  assertEquals(await R.read({ getDocument: () => task(new Error("Invalid PDF structure")) }, pdf), { ok: false, error: "broken", locked: false });
  assertEquals(await R.read({ getDocument: () => task(Object.assign(new Error("pw"), { name: "PasswordException" })) }, pdf), { ok: false, error: "broken", locked: true });
});

Deno.test("fixtures: every file matches tests/fixtures/split/fixtures.sha256", async () => {
  const list = (await Deno.readTextFile("tests/fixtures/split/fixtures.sha256")).trim().split("\n");
  assertEquals(list.length, 23, "E21 P2: 12 PDFs + expected.json; E21.1 P1: + 7 fit-* PDFs; E21.2 P1: + 2 lines PDFs; G2 5b: + smask.pdf");
  for (const line of list) {
    const [want, file] = line.split("  ");
    const got = [...new Uint8Array(await crypto.subtle.digest("SHA-256", await Deno.readFile(file)))].map((b) => b.toString(16).padStart(2, "0")).join("");
    assertEquals(got, want, file);
  }
});

/* ── E21 Part 8b: a hand-made operator list through read() (a fake pdf.js: 1 page, no fonts) ── */
const OPS = { save: 10, restore: 11, transform: 12, constructPath: 91, fill: 22, endPath: 28, setFillRGBColor: 59, setFillTransparent: 95,
  paintImageXObject: 85, paintImageXObjectRepeat: 88, paintInlineImageXObject: 86, beginText: 31, endText: 32, setFont: 37, setTextMatrix: 42, showText: 44,
  setGState: 9, shadingFill: 62, beginGroup: 76, endGroup: 77, paintImageMaskXObject: 83 };
const PW = 612, PH = 792;
function fakeLib(ops, objs = {}) {
  const fn = ops.map((o) => OPS[o[0]]), args = ops.map((o) => o.slice(1));
  const store = { get: (id, cb) => cb(objs[id] || {}) };
  const page = { view: [0, 0, PW, PH], rotate: 0, objs: store, commonObjs: store,
    getViewport: () => ({ transform: [1, 0, 0, -1, 0, PH], width: PW, height: PH }),
    getOperatorList: async () => ({ fnArray: fn, argsArray: args }) };
  return { OPS, getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => page }), destroy: () => Promise.resolve() }) };
}
const PDF = new TextEncoder().encode("%PDF-1.7\n");
const box = (x0, y0, x1, y1) => ["constructPath", OPS.fill, [new Float32Array([0, x0, y0, 1, x1, y0, 1, x1, y1, 1, x0, y1, 4])]];
const pic = (w, h, data) => ({ width: w, height: h, kind: 3, data });

Deno.test("L3: a part whose box or matrix is not finite is dropped and counted (2 nested 1e200 cm)", async () => {
  const r = await R.read(fakeLib([
    box(10, 10, 50, 50),
    ["save"], ["transform", 1e200, 0, 0, 1e200, 0, 0], ["transform", 1e200, 0, 0, 1e200, 0, 0], box(0, 0, 1, 1), ["restore"],
    ["save"], ["transform", 1e200, 0, 0, 1e200, 0, 0], ["transform", 1e200, 0, 0, 1e200, 0, 0], ["paintImageXObject", "img_inf"], ["restore"],
    ["save"], ["transform", 1e200, 1, 1, 1e200, 0, 0], ["transform", 1e200, 1, 1, 1e200, 0, 0], ["paintImageXObject", "img_inf"], ["restore"],
  ], { img_inf: pic(2, 2, new Uint8ClampedArray(16).fill(255)) }), PDF);
  assert(r.ok, JSON.stringify(r));
  assertEquals(r.parts.length, 1, "only the finite rectangle is kept");
  assertEquals(r.stats.skipped.nonFinite, 3);
  for (const p of r.parts) for (const v of [...p.box, ...(p.m || [])]) assert(Number.isFinite(v));
  // a clean page has no nonFinite count (parts.json stays as recorded)
  const c = await R.read(fakeLib([box(10, 10, 50, 50)]), PDF);
  assertEquals(c.stats.skipped, {});
});

Deno.test("L3: a text run after setFillTransparent keeps color null (the mapper then bakes it)", async () => {
  const run = [["beginText"], ["setFont", "g_f1", 12], ["setTextMatrix", 1, 0, 0, 1, 100, 100], ["showText", [{ unicode: "A", width: 600 }]], ["endText"]];
  const r = await R.read(fakeLib([["setFillRGBColor", 255, 0, 0], ...run, ["setFillTransparent"], ...run]), PDF);
  assert(r.ok, JSON.stringify(r));
  assertEquals(r.parts.filter((p) => p.kind === "text").map((p) => p.color), ["#FF0000", null]);
});

Deno.test("L1: a picture painted 50 times keeps 1 RGBA copy; every part points at it", async () => {
  const ops = [];
  for (let i = 0; i < 50; i++) ops.push(["save"], ["transform", 20, 0, 0, 20, 10 + i * 10, 10], [i % 2 ? "paintImageXObjectRepeat" : "paintImageXObject", "img_1"], ["restore"]);
  const r = await R.read(fakeLib(ops, { img_1: pic(2, 2, new Uint8ClampedArray(16).fill(200)) }), PDF);
  assert(r.ok, JSON.stringify(r));
  assertEquals(r.parts.length, 50);
  assertEquals(r.images.length, 1);
  assert(r.parts.every((p) => p.pix === 0));
});

Deno.test("L1: more than 150,000,000 picture pixels in all → 'side'; repeats cost nothing", async () => {
  const big = (w, h) => ({ width: w, height: h, kind: 3, data: null });   // no pixels needed: the budget is checked first
  const paint = (id) => [["save"], ["transform", 100, 0, 0, 100, 10, 10], ["paintImageXObject", id], ["restore"]];
  const objs = { a: big(12000, 12000), b: big(1000, 6000), c: big(1, 1) };
  // 144,000,000 + 6,000,000 = the budget exactly: ok, even with a painted 40 times
  const fits = await R.read(fakeLib([...Array(40).fill(0).flatMap(() => paint("a")), ...paint("b")], objs), PDF);
  assert(fits.ok, JSON.stringify(fits));
  // 1 pixel more: refused
  assertEquals(await R.read(fakeLib([...paint("a"), ...paint("b"), ...paint("c")], objs), PDF), { ok: false, error: "side" });
  // inline pictures have no id: each one counts
  const inl = [];
  for (let i = 0; i < 2; i++) inl.push(["save"], ["transform", 100, 0, 0, 100, 10, 10], ["paintInlineImageXObject", big(9000, 9000)], ["restore"]);
  assertEquals(await R.read(fakeLib(inl), PDF), { ok: false, error: "side" });
});

/* ── PRODUCE gate 2 G3 Part 9a (I2): a soft mask's group is no part; its ops go to the parts it masks ── */
const maskOn = ["setGState", [["SMask", true]]], maskOff = ["setGState", [["SMask", false]]];
const maskGroup = (...inner) => [["beginGroup", { smask: { subtype: "Luminosity" } }], ...inner, ["endGroup", { smask: { subtype: "Luminosity" } }]];

Deno.test("I2: the soft-mask group's ops are no part; only the parts under the mask get them in oi", async () => {
  const r = await R.read(fakeLib([
    box(10, 10, 50, 50),                                                   // 0: plain
    ["save"], ...maskGroup(["shadingFill", "sh"]), maskOn,                 // 1, 2 to 4, 5
    box(60, 10, 90, 50), box(100, 10, 140, 50),                            // 6, 7: both masked
    maskOff, box(150, 10, 190, 50), maskOn, box(200, 10, 240, 50),         // 8, 9: plain; 10, 11: a mask with no group
    ["restore"], box(250, 10, 290, 50),                                    // 12, 13: plain again
    ["save"], ...maskGroup(box(0, 0, 9, 9), ...maskGroup(["shadingFill", "sh"]), maskOn, box(0, 0, 5, 5)), maskOn, box(300, 10, 340, 50), ["restore"], // 14, 15 to 22, 23, 24: a mask in the mask
    ["beginGroup", {}], box(350, 10, 390, 50), ["endGroup", {}],           // 26, 27, 28: a plain group stays as before
  ]), PDF);
  assert(r.ok, JSON.stringify(r));
  assertEquals(r.parts.map((p) => [p.kind, p.smask, p.group, p.oi]), [
    ["path", false, false, [0]],
    ["path", true, false, [6, 2, 3, 4]], ["path", true, false, [7, 2, 3, 4]],
    ["path", false, false, [9]], ["path", true, false, [11]],
    ["path", false, false, [13]],
    ["path", true, false, [24, 15, 16, 17, 18, 19, 20, 21, 22]],
    ["path", false, true, [27]],
  ]);
});

Deno.test("I2: at most 1,000,000 mask op indices are handed out; over it 'ops'", async () => {
  // a mask of 1,000 ops (998 paints and its 2 group ops) over n parts
  const page = (n) => fakeLib([...maskGroup(...Array(998).fill(box(0, 0, 9, 9))), maskOn, ...Array(n).fill(box(10, 10, 50, 50))]);
  const fits = await R.read(page(1000), PDF);
  assert(fits.ok, JSON.stringify(fits).slice(0, 200));
  assertEquals(fits.parts.length, 1000);
  assertEquals(await R.read(page(1001), PDF), { ok: false, error: "ops" });
});

/* ── Part 9c (security review L1): a picture in a soft mask counts to the picture caps, as on the page ── */
const sized = (w, h) => ({ width: w, height: h, kind: 3, data: null });   // no pixels needed: the caps are checked first
const show = (op, x) => [["save"], ["transform", 100, 0, 0, 100, 10, 10], [op, x], ["restore"]];
const SIDE = { ok: false, error: "side" };
/** The same picture ops on the page, in a soft mask, and in a mask inside a mask (with 1 masked part). */
const PLACES = {
  "on the page": (ops) => ops,
  "in a mask": (ops) => [...maskGroup(...ops), maskOn, box(10, 10, 50, 50)],
  "in a mask in a mask": (ops) => [...maskGroup(...maskGroup(...ops), maskOn, box(0, 0, 5, 5)), maskOn, box(10, 10, 50, 50)],
};

Deno.test("L1 (9c): the 150,000,000 pixel cap is the same on the page, in a soft mask and in a nested one", async () => {
  const objs = { a: sized(12000, 12000), b: sized(1000, 6000), c: sized(1, 1) };
  const of = (...ids) => ids.flatMap((id) => show(id === "a" ? "paintImageXObject" : "paintImageXObjectRepeat", id));
  for (const [name, put] of Object.entries(PLACES)) {
    // the budget exactly, one picture painted 40 times: read
    const fits = await R.read(fakeLib(put(of(...Array(40).fill("a"), "b")), objs), PDF);
    assert(fits.ok, `${name}: ${JSON.stringify(fits)}`);
    assertEquals(await R.read(fakeLib(put(of("a", "b", "c")), objs), PDF), SIDE, `${name}: 1 pixel over`);
    // inline pictures and stencils have no id: each one counts
    for (const op of ["paintInlineImageXObject", "paintImageMaskXObject"]) {
      const two = [1, 2].flatMap(() => show(op, sized(9000, 9000)));
      assertEquals(await R.read(fakeLib(put(two)), PDF), SIDE, `${name}: 2 x ${op}`);
    }
  }
});

Deno.test("L1 (9c): the 12,000 px side cap is the same on the page, in a soft mask and in a nested one", async () => {
  for (const [name, put] of Object.entries(PLACES)) {
    for (const [w, h] of [[12001, 1], [1, 12001]]) {
      assertEquals(await R.read(fakeLib(put(show("paintImageXObject", "x")), { x: sized(w, h) }), PDF), SIDE, `${name}: ${w} x ${h}`);
      assertEquals(await R.read(fakeLib(put(show("paintImageMaskXObject", sized(w, h)))), PDF), SIDE, `${name}: a stencil, ${w} x ${h}`);
    }
    assert((await R.read(fakeLib(put(show("paintImageXObject", "x")), { x: sized(12000, 1) }), PDF)).ok, `${name}: 12,000 x 1 is read`);
  }
});

Deno.test("L1 (9c): the page and the mask share one pixel count; a picture in both counts once and keeps its pixels", async () => {
  const objs = { a: sized(12000, 12000), b: sized(1000, 6000), c: sized(1, 1) };
  const page = (inMask, onPage) => fakeLib([...maskGroup(...inMask.flatMap((id) => show("paintImageXObject", id))), maskOn, box(10, 10, 50, 50), maskOff,
    ...onPage.flatMap((id) => show("paintImageXObject", id))], objs);
  assert((await R.read(page(["a", "b"], ["a", "b"]), PDF)).ok, "the same 2 pictures in both: the budget exactly");
  assertEquals(await R.read(page(["a", "b"], ["c"]), PDF), SIDE);
  assertEquals(await R.read(page(["c"], ["a", "b"]), PDF), SIDE);
  // under the cap: the mask's picture is no part and no copy; the page's picture has its pixels
  const px = { m: pic(2, 2, new Uint8ClampedArray(16).fill(9)), p: pic(2, 2, new Uint8ClampedArray(16).fill(200)) };
  const r = await R.read(fakeLib([...maskGroup(...show("paintImageXObject", "m"), ...show("paintImageXObject", "p")), maskOn, box(10, 10, 50, 50), maskOff, ...show("paintImageXObject", "p")], px), PDF);
  assert(r.ok, JSON.stringify(r));
  assertEquals(r.parts.map((p) => [p.kind, p.smask, p.oi.length]), [["path", true, 11], ["image", false, 1]]);
  assertEquals(r.images.map((x) => [...x.slice(0, 4)]), [[200, 200, 200, 200]]);
  assertEquals([r.parts[1].pix, r.stats.images], [0, 1]);
});

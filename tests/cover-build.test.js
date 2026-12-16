// deno test --allow-read tests/cover-build.test.js   (from the repo root)
// v3 stage 2 Part 3: the shared 09 builder (js/cover/build.js, kdpCoverBuild). It was moved out of the
// 09 Export dialog (js/cover/export-dialog.js), so 09 and 11 Publish make the same files. Proved here:
// - Print cover PDF: the painter (kdpCover.export.print) gets the cover, the engine, the pictures and the
//   book id as given; its bytes come back untouched; the size for the record equals the dialog's numbers
//   before the move (oldSize below) on all 48 golden sizes.
// - Kindle JPG: the same read-back rules (1600 × 2560, plain sRGB) and the same errors.
// - The order of the steps, and a step that stops the run.
// The painters need a canvas and the Typst engine, so they are stand-ins here: the real ones run in
// tests/browser/cover/t-export.js and t-export-real.js through the dialog.
// The cover prints no year, so this builder has none.
import { assert, assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { K, GOLDEN, G6 } from "./lib/cover-load.js";
import "../js/cover/build.js";

const CB = globalThis.kdpCoverBuild;
const coverAt = (fmt) => ({ fmt, bg: "#FFFFFF", layers: [], layout: null });
const errOf = async (fn) => { try { await fn(); } catch (e) { return e; } return null; };

/** Run fn with stand-in painters, then take them away again. */
async function withPainters(p, fn) {
  const was = K.export;
  K.export = p;
  try { return await fn(); } finally { K.export = was; }
}
const STEPS = ["plan", "patches", "typst", "engine", "check"];
function painter({ ok = true, checks = [], err = null } = {}) {
  const calls = [], pdf = new Uint8Array([37, 80, 68, 70]);
  return { calls, pdf, print: async (cover, o) => {
    calls.push([cover, o]);
    for (const s of STEPS) { o.onStep(s); await null; }
    if (err) throw err;
    return { pdf, ok, checks };
  } };
}

/** The numbers of the 'print' row as run() worked them out before the move. */
function oldSize(fmt) {
  const round4 = (v) => Math.round(v * 10000) / 10000, g = K.geo.geo(fmt);
  return { widthIn: round4(g.W / g.I), heightIn: round4(g.H / g.I), spineIn: round4(g.sp) };
}

Deno.test("print: the painter's input and bytes, and the record's size on all 48 golden sizes", async () => {
  assertEquals(GOLDEN.geo.length, 48);
  for (const { fmt } of GOLDEN.geo) {
    const cover = coverAt(fmt), p = painter(), engine = {}, images = () => null;
    const r = await withPainters(p, () => CB.print({ cover, engine, images, bookId: "b1" }));
    const [gotCover, o] = p.calls[0];
    assertStrictEquals(gotCover, cover); assertStrictEquals(o.engine, engine); assertStrictEquals(o.images, images);
    assertEquals([p.calls.length, o.bookId, o.quality], [1, "b1", undefined]);
    assertStrictEquals(r.bytes, p.pdf);
    assertEquals({ widthIn: r.widthIn, heightIn: r.heightIn, spineIn: r.spineIn }, oldSize(fmt), JSON.stringify(fmt));
  }
});

Deno.test("print: the painter's steps, then 'checked' before the result is judged; a step can wait or stop the run", async () => {
  const seen = [];
  const bad = painter({ ok: false, checks: [{ key: "size", name: "Size", pass: true }, { key: "glyphs", name: "Every letter in its font", pass: false, detail: "x" }] });
  const e = await errOf(() => withPainters(bad, () => CB.print({ cover: coverAt(G6), onStep: (s) => (s === "checked" ? new Promise((r) => setTimeout(() => { seen.push(s); r(); }, 5)) : void seen.push(s)) })));
  assertEquals(seen, [...STEPS, "checked"]);
  assertEquals([e.exKind, e.checks.map((c) => c.key)], ["checks", ["glyphs"]]);
  const stop = { stopped: true };
  for (const at of ["plan", "check", "checked"]) {
    const got = await errOf(() => withPainters(painter(), () => CB.print({ cover: coverAt(G6), onStep: (s) => { if (s === at) throw stop; } })));
    assertStrictEquals(got, stop, at);
  }
});

Deno.test("print: the engine's own error comes out as it is", async () => {
  const own = Object.assign(new Error("gone"), { phase: "load" });
  assertStrictEquals(await errOf(() => withPainters(painter({ err: own }), () => CB.print({ cover: coverAt(G6) }))), own);
});

Deno.test("kindle: the bytes of the painter; a wrong size or color is refused", async () => {
  const bytes = new Uint8Array([255, 216]), images = () => null, cover = coverAt(G6);
  const good = { bytes, w: 1600, h: 2560, size: { w: 1600, h: 2560 }, color: { ok: true } };
  const run = (kd, calls = []) => withPainters({ kindle: (...a) => { calls.push(a); return Promise.resolve(kd); } }, () => CB.kindle({ cover, images }));
  const calls = [], r = await run(good, calls);
  assertStrictEquals(r.bytes, bytes); assertEquals([r.w, r.h], [1600, 2560]);
  assertStrictEquals(calls[0][0], cover); assertEquals(calls[0][1], { images });
  for (const [over, detail] of [[{ w: 1599 }, "size"], [{ size: null }, "size"], [{ size: { w: 1600, h: 2559 } }, "size"], [{ color: null }, "color"],
    [{ color: { ok: false, why: "4 colors" } }, "4 colors"]]) {
    const e = await errOf(() => run({ ...good, ...over }));
    assertEquals([e.exKind, e.detail], ["kindle", detail]);
  }
});

Deno.test("app/book.html loads the builder after the painters and before the 09 dialog", () => {
  const html = Deno.readTextFileSync(new URL("../app/book.html", import.meta.url));
  const at = (f) => { const i = html.indexOf(`src="../js/${f}"`); assert(i > 0, f); return i; };
  for (const f of ["cover/geo.js", "cover/typst.js", "cover/export.js"]) assert(at(f) < at("cover/build.js"), f);
  assert(at("cover/build.js") < at("cover/export-dialog.js"));
});

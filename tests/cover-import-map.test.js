// deno test --allow-read tests/cover-import-map.test.js   (from the repo root)
// 09 Cover, E21 Part 3: the Split cover mapper's geometry (js/cover/import-map.js) on the reader's
// output for every fixture (tests/fixtures/split/parts.json, recorded by t-split-read.js) and on
// hand-made parts: every refusal, the crop-mark cut (A-marks = A, no mark-line shape), the ring
// inset, the spine map (crop kept, spine text centered and never stretched, a crossing shape
// stretched), shadows (no false hit), baked parts, the Background color, z-order and the caps.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { K } from "./lib/cover-load.js";
import "../js/cover/font-catalog.js";
import "../js/cover/image-prep.js";
import "../js/cover/import-map.js";

const M = K.importMap, PT = 70 / 72;
const FIX = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/split/parts.json", import.meta.url))).fixtures;
const BOOK = { fmt: { trim: "6x9", pages: 56, paper: "white" } };
const book = (o) => ({ fmt: Object.assign({}, BOOK.fmt, o) });
const run = (name, b = BOOK, o) => M.map(FIX[name], b, o);
const near = (a, b, t = 0.01) => Math.abs(a - b) <= t;
const kindOf = (l) => (l.type === "text" ? "text" : l.type === "image" ? "image" : l.kind);
/** A layer without its id. */
const shape = (l) => JSON.parse(JSON.stringify(l, (k, v) => (k === "id" ? undefined : v)));
/** Two layers equal, numbers within 0.01 px (the crop-mark and spine copies are read 27 pt or 10.377 pt away). */
function same(a, b, path) {
  if (typeof b === "number") { if (!(typeof a === "number" && Math.abs(a - b) <= 0.01)) throw new Error(`${path}: ${a} ≠ ${b}`); return; }
  if (b === null || typeof b !== "object") { if (a !== b) throw new Error(`${path}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); return; }
  const ka = Object.keys(a).sort().join(), kb = Object.keys(b).sort().join();
  if (ka !== kb) throw new Error(`${path}: keys ${ka} ≠ ${kb}`);
  for (const k of Object.keys(b)) same(a[k], b[k], `${path}.${k}`);
}
const center = (l) => l.x + l.w / 2;

/* ── hand-made parts ── */
const W6 = 891.08, H6 = 666;   // 6 × 9, 56 pages white, with bleed
const page = (parts, w = W6, h = H6, clips = []) => ({ ok: true, page: { w, h, view: [0, 0, w, h], rotate: 0 }, fonts: { f1: { key: "f1", type: "TrueType", family: "Lora" } }, parts: parts.map((p, i) => Object.assign({ z: i }, p)), clips, stats: {} });
const base = { mcid: null, form: null, clip: [], alpha: 1, smask: false, group: false };
const rect = (x0, y0, x1, y1, o) => Object.assign({ kind: "path", d: `M ${x0} ${y0} L ${x1} ${y0} L ${x1} ${y1} L ${x0} ${y1} Z`, subs: 1, rule: "nz", fill: "#123456", stroke: null, pat: null, lw: 0, box: [x0, y0, x1, y1] }, base, o);
const text = (x, y, w, o) => Object.assign({ kind: "text", str: "HELLO", font: "f1", size: 12, hs: 1, color: "#000000", pat: null, mode: 0, x, y, x2: x + w, y2: y, w, trail: 0, rot: 0, skew: false, mirror: false, ops: 1, type3: false, box: [x, y - 10, x + w, y + 3] }, base, o);
const img = (x0, y0, x1, y1, o) => Object.assign({ kind: "image", w: Math.round((x1 - x0) * 96 / 72), h: Math.round((y1 - y0) * 96 / 72), m: [x1 - x0, 0, 0, -(y1 - y0), x0, y1], rot: 0, skew: false, mirror: false, ppi: 96, rgba: true, alphaMin: 0, alphaMax: 64, pix: 0, box: [x0, y0, x1, y1] }, base, o);

Deno.test("refusals: the reader's errors pass on; a page with no size; empty (E21.1: every size is fitted)", () => {
  assertEquals(run("neg-broken.pdf"), { ok: false, error: "broken" });
  assertEquals(run("neg-not-pdf.pdf"), { ok: false, error: "notPdf" });
  assertEquals(M.map(null, BOOK), { ok: false, error: "broken" });
  for (const e of ["bytes", "ops", "parts", "side", "cancel"]) assertEquals(M.map({ ok: false, error: e }, BOOK), { ok: false, error: e });
  assertEquals(run("neg-empty.pdf"), { ok: false, error: "empty" });
  assertEquals(M.map(page([text(10, 10, 20, { mode: 3 })]), BOOK), { ok: false, error: "empty" }, "only invisible text: nothing to import");
  // E21.1: a page with a side that is 0 or not a number has no size to fit: the "broken" words
  for (const [w, h] of [[0, H6], [W6, 0], [NaN, H6], [W6, Infinity], [-W6, H6]]) assertEquals(M.map(page([rect(0, 0, 10, 10)], w, h), BOOK), { ok: false, error: "broken" }, `page ${w} × ${h}`);
  // E21.1: what was refused is now fitted, with its notes (plan §2.4, §5 "tests that flip")
  const codes = (r) => (r.ok ? r.warn.map((x) => x.code) : r.error);
  assertEquals(codes(run("neg-5.5x8.5.pdf")), ["size"], "5.5 × 8.5 (mini scene): fitted, size note");
  assertEquals(codes(run("neg-trim-6.3x9.3.pdf")), ["size"], "6.3 × 9.3: fitted, size note");
  assertEquals(codes(run("neg-no-bleed.pdf")), ["bleed"], "the book's trim without bleed: the bleed note only");
  assertEquals(codes(run("A.pdf", book({ trim: "5.5x8.5" }))), ["size"], "the book's trim differs: fitted");
  assertEquals(codes(run("neg-5.5x8.5.pdf", book({ trim: "5.5x8.5" }))), [], "the same PDF on a 5.5 × 8.5 book: exact");
  assertEquals(codes(M.map(page([rect(0, 0, 10, 10)], 612 + 432 + 9.08, 648), BOOK)), ["size", "bleed"], "a 6 × 9 height without bleed, a wider page: size and bleed");
  assertEquals(codes(M.map(page([rect(0, 0, 10, 10)], 432 * 2 + 18 + 2000, H6), BOOK)), ["size"], "a spine wider than 828 pages: fitted");
  assertEquals(codes(M.map(page([rect(0, 0, 10, 10)], 432 * 2 + 18 - 5, H6), BOOK)), ["size"], "a negative spine: fitted");
});

Deno.test("the caps: 201 small parts → the net (E21.2: was refused); 200 pass; model.fits 512 KB", () => {
  const many = (n) => page(Array.from({ length: n }, (_, i) => rect(20 + (i % 20) * 20, 20 + Math.floor(i / 20) * 20, 30 + (i % 20) * 20, 30 + Math.floor(i / 20) * 20, { mcid: i })));
  // E21.2 (plan §4 "flips"): one MCID each, so no keyed run: the no-MCID fallback joins the 201 small parts into 1 picture
  const n201 = M.map(many(201), BOOK);
  assertEquals([n201.ok, n201.layers.length, n201.warn], [true, 1, [{ code: "net", n: 201, m: 1 }]]);
  const r = M.map(many(200), BOOK);
  assert(r.ok && r.layers.length === 200, "200 layers fit");
  // 120 free shapes of 2 long paths each (about 5,000 characters a layer): under 200 layers, over 512 KB
  const long = (i, k) => { let d = "M 0 0"; for (let s = 0; s < 60; s++) { const v = (n) => ((i * 7.31 + k * 3.17 + s * 0.4137 + n * 0.0191) % 30).toFixed(2); d += ` C ${v(1)} ${v(2)} ${v(3)} ${v(4)} ${v(5)} ${v(6)}`; } return d + " Z"; };
  const big = page(Array.from({ length: 120 }, (_, i) => [0, 1].map((k) => Object.assign(rect(0, 0, 1, 1), { d: long(i, k), mcid: i, box: [0, 0, 30, 30] }))).flat());
  const rb = M.map(big, BOOK);
  assertEquals([rb.ok, rb.error, rb.reason], [false, "caps", "bytes"]);
  assert(rb.bytes > 512 * 1024);
});

Deno.test("fixture A: layer counts by kind, bg, shadows, baked, z-order", () => {
  const r = run("A.pdf");
  assert(r.ok);
  const count = (k) => r.layers.filter((l) => kindOf(l) === k).length;
  assertEquals({ text: count("text"), image: count("image"), rect: count("rect"), ellipse: count("ellipse"), path: count("path") }, { text: 9, image: 4, rect: 2, ellipse: 6, path: 2 });
  assertEquals(r.summary, { text: 9, pictures: 1, shapes: 10, rect: 2, circle: 5, ring: 1, path: 2, baked: 3, shadows: 3, marks: 0, bg: "#FBF6EE",
    swaps: ["Splittest Serif Condensed Bold → Playfair Display Bold."], src: [], page: { pages: 1, w: 12.38, h: 9.25, bleed: true } }, "Part 4: the swap list (no measure: the first serif); no book words, no marks");
  assertEquals(r.bg, "#FBF6EE", "the full-page flat fill painted first is the Background color, not a layer");
  assertEquals(r.warn, []);
  assertEquals(r.layers.map((l) => l.id), r.layers.map((_, i) => i + 1), "ids from 1, in paint order");
  assertEquals(run("A.pdf", BOOK, { firstId: 40 }).layers[0].id, 40);
  // z-order: the reader's paint order, part by part
  const order = r.layers.map((l) => { const t = r.jobs.text.find((x) => x.id === l.id), b = r.jobs.bake.find((x) => x.id === l.id), p = r.jobs.pics.find((x) => x.id === l.id); return t ? t.part : b ? b.parts[0] : p ? FIX["A.pdf"].parts.findIndex((q) => q.pix === p.pix) : null; }).filter((x) => x != null);
  assertEquals(order, [...order].sort((a, b) => a - b), "text, pictures and baked parts keep the PDF's order");
  const kinds = r.layers.map(kindOf).join(" ");
  assertEquals(kinds, "rect rect ellipse ellipse image text ellipse text ellipse text ellipse text path path text image text text text image ellipse image text");
  // every layer survives 09's own normalize unchanged in count, and the shapes keep their fields
  const n = K.model.normalize({ fmt: BOOK.fmt, bg: r.bg, layers: r.layers });
  assertEquals(n.layers.length, r.layers.length);
  assert(K.model.fits({ layers: r.layers }).ok);
});

Deno.test("shapes: rect, circle, ring (half width, quarter inset, exact), flower (6 petals, 1 free shape), logo (even-odd)", () => {
  const r = run("A.pdf"), L = r.layers;
  const red = L.find((l) => l.kind === "rect" && l.fill === "#9D0004");
  assertEquals([red.x, red.y, red.w, red.h], [-3 * PT, -3 * PT, 451.54 * PT, 672 * PT].map((v) => Math.round(v * 1000) / 1000), "the back panel, its 3 pt past the page kept");
  const ring = L.find((l) => l.kind === "ellipse" && l.fillMode === "none");
  // the stroke (7.5 pt) clipped to its own circle (r 74 at 225, 170): an inside stroke
  assertEquals(ring.sw, 3.75, "sw = width / 2");
  const q = 7.5 / 4, ex = [(151 + q) * PT, (96 + q) * PT, (148 - 2 * q) * PT, (148 - 2 * q) * PT].map((v) => Math.round(v * 1000) / 1000);
  assertEquals([ring.x, ring.y, ring.w, ring.h], ex, "box inset by width / 4");
  // the painted band (09 strokes on the center) runs from r − 3.75 to r: exactly the clipped stroke
  assert(near((ring.w / PT) / 2 + ring.sw / 2, 74, 1e-3) && near((ring.w / PT) / 2 - ring.sw / 2, 74 - 3.75, 1e-3));
  assertEquals(ring.scolor, "#FFFFFF");
  const bullets = L.filter((l) => l.kind === "ellipse" && near(l.w, 6 * PT, 0.01));
  assertEquals(bullets.length, 3, "3 bullet dots, each its own MCID");
  const flower = L.find((l) => l.kind === "path" && l.fill === "#F2B705");
  assertEquals(flower.paths.length, 6, "6 petals (1 MCID, 1 form) → 1 free shape of 6 paths");
  assert(K.shapes.pathOk(flower.paths));
  const logo = L.find((l) => l.kind === "path" && l.fill === "#FFFFFF");
  assertEquals([logo.rule, logo.paths.length], ["eo", 1]);
  assert(near(logo.x, 49 * PT) && near(logo.w, 30 * PT) && near(logo.h, 25 * PT));
  // the free shape's paths are in 24 units of its box: every number within 0 to 24
  assert(flower.paths.every((d) => (d.match(/-?\d+(\.\d+)?/g) || []).every((n) => +n >= 0 && +n <= 24)));
});

Deno.test("pictures: circle clip → mask 'circle' + crop; star clip baked; gradient and skewed text baked", () => {
  const r = run("A.pdf"), A = FIX["A.pdf"];
  const photo = r.layers.find((l) => l.type === "image" && l.mask === "circle");
  // the clip: a circle r 110 at (666.08, 380); the picture 240 × 360 pt at (541.08, 210)
  const ex = { x: 556.08 * PT, y: 270 * PT, w: 220 * PT, h: 220 * PT, px: -15 * PT, py: -60 * PT, pw: 240 * PT, ph: 360 * PT };
  for (const k of Object.keys(ex)) assert(near(photo[k], ex[k], 0.001), `${k} ${photo[k]} ≠ ${ex[k]}`);
  assertEquals([photo.natW, photo.natH, photo.transparent, photo.asset], [360, 540, false, null]);
  const c = K.model.clampPic(photo);
  assert(near(c.px, photo.px, 0.002) && near(c.py, photo.py, 0.002), "the crop already covers its frame");
  assertEquals(r.jobs.pics, [{ id: photo.id, pix: 4 }]);
  const bakedParts = r.jobs.bake.map((b) => b.parts.join(","));
  assertEquals(bakedParts, ["5", "22", "28"], "the star picture, the gradient, the skewed text");
  const star = r.jobs.bake[0];
  assertEquals(star.box, A.clips[1].box.map((v) => Math.round(v * 1000) / 1000), "the star is baked in its clip's box");
  for (const b of r.jobs.bake) {
    const l = r.layers.find((x) => x.id === b.id);
    assert(l.type === "image" && l.transparent && l.asset === null && l.mask === "none" && l.pw === l.w && l.ph === l.h, "a baked part: a transparent picture filling its box");
    assert(near(l.natW, (b.box[2] - b.box[0]) / 72 * 300, 1) && near(l.natH, (b.box[3] - b.box[1]) / 72 * 300, 1), "at 300 ppi");
  }
  assert(!r.layers.some((l) => l.type === "text" && l.text === "NEW EDITION"), "the skewed text is not a text layer");
});

Deno.test("shadows: the 3 Canva shadow rasters go; no false hit on a real small transparent picture", () => {
  assertEquals(M.shadows(FIX["A.pdf"]), [6, 23, 25]);
  assertEquals(M.shadows(FIX["B.pdf"]).length, 3);
  // a small transparent 96 ppi picture painted after the text it covers: a real picture, kept
  const t = text(100, 100, 80), after = img(98, 88, 182, 106);
  let r = M.map(page([t, after]), BOOK);
  assertEquals([r.summary.shadows, r.summary.pictures, r.summary.text], [0, 1, 1]);
  // the same picture painted just before the text, but opaque (alpha 255): kept
  r = M.map(page([img(98, 88, 182, 106, { alphaMax: 255 }), t]), BOOK);
  assertEquals([r.summary.shadows, r.summary.pictures], [0, 1]);
  // painted before, but 300 ppi (a real cut-out picture): kept
  r = M.map(page([img(98, 88, 182, 106, { ppi: 300 }), t]), BOOK);
  assertEquals([r.summary.shadows, r.summary.pictures], [0, 1]);
  // painted before, covering only a corner of the run: kept
  r = M.map(page([img(170, 88, 200, 95), t]), BOOK);
  assertEquals([r.summary.shadows, r.summary.pictures], [0, 1]);
  // the real shadow: removed
  r = M.map(page([img(98, 88, 182, 106), t]), BOOK);
  assertEquals([r.summary.shadows, r.summary.pictures, r.layers.length], [1, 0, 1]);
});

Deno.test("crop marks: A-marks = A with no mark-line shape; the 12 marks dropped", () => {
  const a = run("A.pdf"), m = run("A-marks.pdf");
  assert(m.ok);
  assertEquals(m.summary.marks, 12);
  assertEquals(Object.assign({}, m.summary, { marks: 0 }), a.summary);
  assertEquals(m.layers.length, a.layers.length);
  m.layers.forEach((l, i) => same(shape(l), shape(a.layers[i]), `layer ${i + 1}`));
  assertEquals(m.jobs.bake.map((b) => b.box), a.jobs.bake.map((b) => b.box.map((v) => Math.round((v + 27) * 1000) / 1000)), "bake boxes stay in the PDF's own page (the 27 pt margin)");
  assert(!m.layers.some((l) => l.type === "shape" && (l.h < 1 || l.w < 1)), "no hairline shape");
  // a page 40 pt bigger each way (706 pt high: no KDP height) with no marks outside its bleed box is not cut (E21.1: fitted)
  const bigBg = page([rect(0, 0, W6 + 40, H6 + 40, { fill: "#FFFFFF" }), rect(100, 100, 200, 200)], W6 + 40, H6 + 40);
  const rb = M.map(bigBg, BOOK);
  assertEquals([rb.ok, rb.summary.marks, rb.warn.map((x) => x.code)], [true, 0, ["size"]]);
});

Deno.test("B (no MCIDs): form XObject fallback, else one layer per path: same layers as A", () => {
  const a = run("A.pdf"), b = run("B.pdf");
  assertEquals(b.summary, a.summary);
  b.layers.forEach((l, i) => assertEquals(shape(l), shape(a.layers[i]), `layer ${i + 1}`));
});

Deno.test("spine map: crop kept, spine text centered and never stretched, a crossing shape stretched, amber warning", () => {
  const a = run("A.pdf"), s = run("A-spine120.pdf");   // the PDF was made for 120 pages, the book has 56
  assert(s.ok);
  assertEquals(s.warn, [{ code: "spine", pdfPages: 120, bookPages: 56 }]);
  const g = K.geo.geo(BOOK.fmt);
  const sp = s.layers.find((l) => l.type === "text" && Math.abs(l.rot) === 90);
  const run120 = FIX["A-spine120.pdf"].parts.find((p) => p.kind === "text" && p.rot === 90);
  assert(near(center(sp), g.spineCX, 0.001), `the spine text is centered on the book's spine (${center(sp)} vs ${g.spineCX})`);
  assertEquals([sp.w, sp.size], [Math.round(run120.w * PT * 1000) / 1000, 9], "never stretched: its width and size are the PDF's");
  // every other layer: the same as A's, as the back stays and the front moves back by the spine difference;
  // but the back panel, which ends inside the spine (at its center + 3 pt in both PDFs), stretches with it
  const others = s.layers.filter((l) => l !== sp);
  assertEquals(others.length, a.layers.length);
  const P120 = FIX["A-spine120.pdf"].parts[1], foldL = 9 + 432, sp120 = 19.457, sp56 = g.spine / PT;
  const red = others[0], redA = a.layers[0];
  assertEquals([red.kind, red.fill, red.x, red.y, red.h], [redA.kind, redA.fill, redA.x, redA.y, redA.h]);
  const edge = (red.x + red.w) / PT, want = foldL + (P120.box[2] - foldL) * sp56 / sp120;
  assert(near(edge, want, 0.002) && edge > foldL && edge < foldL + sp56, `its right edge keeps its place in the spine, in proportion (${edge.toFixed(3)} pt, ${(P120.box[2] - foldL).toFixed(2)} of ${sp120} pt → ${(edge - foldL).toFixed(2)} of ${sp56.toFixed(2)} pt)`);
  others.forEach((l, i) => { if (i) same(shape(l), shape(a.layers[i]), `layer ${i + 1} (${kindOf(l)})`); });
  // so the photo keeps its crop, and the navy band crossing the spine stretches back to A's width
  const photo = others.find((l) => l.mask === "circle"), band = others.find((l) => l.kind === "rect" && l.fill === "#1F2A44");
  assert(near(band.w, a.layers.find((l) => l.kind === "rect" && l.fill === "#1F2A44").w, 0.01) && near(band.w, W6 * PT, 0.01), "the band crossing the spine: stretched to the book's width");
  assertEquals([photo.px, photo.py, photo.pw, photo.ph], (() => { const p = a.layers.find((l) => l.mask === "circle"); return [p.px, p.py, p.pw, p.ph]; })());
  // the other way: A on a 200-page book; the front moves right, the spine band (none in A) stretches, the crop is kept
  const big = run("A.pdf", book({ pages: 200 })), gb = K.geo.geo(book({ pages: 200 }).fmt), d = (gb.spine - g.spine);
  assertEquals(big.warn, [{ code: "spine", pdfPages: 56, bookPages: 200 }]);
  const p0 = a.layers.find((l) => l.mask === "circle"), p1 = big.layers.find((l) => l.mask === "circle");
  assert(near(p1.x, p0.x + d, 0.002) && p1.px === p0.px && p1.py === p0.py && p1.pw === p0.pw && p1.ph === p0.ph, "the photo moves with the front, its crop kept");
  const b0 = a.layers.find((l) => l.kind === "rect" && l.fill === "#1F2A44"), b1 = big.layers.find((l) => l.kind === "rect" && l.fill === "#1F2A44");
  assert(near(b1.w, b0.w + d, 0.002) && b1.x === b0.x, "the full-width band stretches by the spine difference");
  const red0 = a.layers.find((l) => l.fill === "#9D0004" && l.kind === "rect"), red1 = big.layers.find((l) => l.fill === "#9D0004" && l.kind === "rect");
  assert(red1.x === red0.x && red1.w > red0.w, "the back panel reaching into the spine stretches with it");
  const back0 = a.layers.find((l) => l.type === "text" && l.text === "Review before sleep"), back1 = big.layers.find((l) => l.type === "text" && l.text === "Review before sleep");
  assertEquals(shape(back1), shape(back0), "the back stays");
  const pen0 = a.layers.find((l) => l.type === "text" && l.text === "Adnan Haroun"), pen1 = big.layers.find((l) => l.type === "text" && l.text === "Adnan Haroun");
  assert(near(pen1.x, pen0.x + d, 0.002) && pen1.w === pen0.w, "front text moves, never stretched");
  // same pages: no map, no warning
  assertEquals(run("A-spine120.pdf", book({ pages: 120 })).warn, []);
});

Deno.test("text positions: baseline kept for the matched font; panel-centered text centered; rotation about the box center", () => {
  const r = run("A.pdf"), A = FIX["A.pdf"];
  for (const j of r.jobs.text) {
    const l = r.layers.find((x) => x.id === j.id), p = A.parts[j.part];
    assertEquals(l.font, A.fonts[p.font].family === "Lora" ? "Lora" : "Playfair Display", `${p.str}: the matched font (no measure: the first candidate), never the placeholder`);
    assertEquals([l.size, l.color, l.text, l.src, l.rot], [p.size, p.color, p.str, null, 0], "no measure: the size is the PDF's; no book words: no mark");
    assert(near(l.w, p.w * PT, 0.001));
    // the baseline: the box top + half-leading + ascender of the layer's font
    const m = K.textlayout.metricsOf(l.font, l.weight), px = l.size * PT, lh = px * 1.15;
    assert(near(l.y + (lh - (m.asc + m.desc) * px) / 2 + m.asc * px, p.y * PT, 0.002) && near(l.x, p.x * PT, 0.002), `${p.str}: baseline at the PDF's`);
  }
  const title = r.layers.find((l) => l.text === "MICRO STUDY HABITS"), bullet = r.layers.find((l) => l.text === "Learn in ten-minute blocks");
  assertEquals([title.align, bullet.align], ["center", "left"], "centered on the front panel → center; else left");
  // a run turned 90°: placeText puts its baseline start back where the PDF has it
  const L = K.model.textLayer(1, { text: "X", font: "Lora", size: 10, w: 50, rot: 90 });
  M.placeText(L, [300, 100]);
  const m = K.textlayout.metricsOf("Lora", 400), px = 10 * PT, lh = px * 1.15, off = (lh - (m.asc + m.desc) * px) / 2 + m.asc * px;
  // the box's baseline start (−w/2, off − h/2) from the center, turned 90° clockwise
  const cx = L.x + 25, cy = L.y + lh / 2;
  assert(near(cx - (off - lh / 2), 300, 0.002) && near(cy + (-25), 100, 0.002));
});

Deno.test("parts 09 can't hold are baked; hidden and invisible parts dropped; alpha → opacity", () => {
  const clips = [{ id: 0, d: "M 30 60 L 80 60 L 30 110 Z", rule: "nz", box: [30, 60, 80, 110], rect: false }];
  const parts = [
    rect(20, 20, 60, 60, { pat: "tiling" }),                    // pattern fill
    rect(20, 70, 60, 90, { clip: [0] }),                         // a clip that cuts a shape
    text(100, 300, 50, { hs: 0.8 }),                             // horizontal scale
    text(100, 330, 50, { size: 4 }),                             // under 6 pt
    text(100, 360, 50, { mode: 1 }),                             // outline text
    text(40, 100, 30, { clip: [0] }),                            // clipped text
    img(100, 100, 200, 200, { smask: true, ppi: 300 }),          // a soft mask
    rect(20, 120, 60, 160, { stroke: "#000000", fill: null, lw: 44 }),   // a stroke wider than 09's 20 pt
    rect(300, 300, 340, 340, { hidden: true }),                  // clipped away
    text(100, 420, 50, { mode: 3 }),                             // invisible
    rect(300, 400, 340, 440, { alpha: 0.4 }),                    // see-through
    text(500, 100, 60, { rot: -30 })                             // turned text: a text layer
  ];
  const r = M.map(page(parts, W6, H6, clips), BOOK);
  assertEquals(r.jobs.bake.map((b) => b.parts[0]), [0, 1, 2, 3, 4, 5, 6, 7]);
  assertEquals(r.jobs.bake[1].box, [30, 70, 60, 90], "a clipped shape is baked in its box cut by the clip's box");
  assertEquals(r.jobs.bake[5].box, [40, 90, 70, 103], "clipped text, likewise (its box already inside the clip's)");
  assertEquals(r.summary.baked, 8);
  assertEquals(r.layers.length, 10);
  assertEquals(r.layers[8].op, 40);
  assertEquals([r.layers[9].type, r.layers[9].rot], ["text", -30]);
});

Deno.test("shape grouping: only parts painted one after the other join; a free shape over the caps splits", () => {
  // 2 rects of one MCID with a text of another between them: 2 layers, the text stays between
  const r = M.map(page([rect(20, 20, 40, 40, { mcid: 1 }), text(100, 100, 40, { mcid: 2 }), rect(50, 20, 70, 40, { mcid: 1 })]), BOOK);
  assertEquals(r.layers.map(kindOf), ["rect", "text", "rect"]);
  // 2 rects of one MCID painted together: 1 free shape of 2 paths
  const j = M.map(page([rect(20, 20, 40, 40, { mcid: 1 }), rect(50, 20, 70, 40, { mcid: 1 })]), BOOK);
  assertEquals([j.layers.length, j.layers[0].kind, j.layers[0].paths.length], [1, "path", 2]);
  // same MCID, other fill: 2 layers
  const f = M.map(page([rect(20, 20, 40, 40, { mcid: 1 }), rect(50, 20, 70, 40, { mcid: 1, fill: "#FF0000" })]), BOOK);
  assertEquals(f.layers.map(kindOf), ["rect", "rect"]);
  // 20 paths in one group: over 16 paths → split into 2 free shapes (pathSplit)
  const s = M.map(page(Array.from({ length: 20 }, (_, i) => Object.assign(rect(0, 0, 1, 1), { d: `M ${20 + i * 10} 20 C ${22 + i * 10} 18 ${24 + i * 10} 22 ${26 + i * 10} 20 Z`, mcid: 5, box: [20 + i * 10, 18, 26 + i * 10, 22] }))), BOOK);
  assertEquals([s.summary.path, s.layers.every((l) => l.kind === "path" && K.shapes.pathOk(l.paths))], [2, true]);
  // the first part is not a full-page fill: no bg, it is a layer
  const nb = M.map(page([rect(20, 20, 40, 40)]), BOOK);
  assertEquals([nb.bg, nb.summary.bg, nb.layers.length], ["#FFFFFF", null, 1]);
});

Deno.test("fitOf (was sizeCheck): exact cases keep today's cut and spine, in pt", () => {
  const a = M.fitOf(FIX["A.pdf"].page, BOOK.fmt, FIX["A.pdf"].parts);
  assertEquals([a.mode, a.s, a.cut, a.pSp, a.fL, a.notes], ["exact", 1, [0, 0, W6, H6], W6 - 864 - 18, 441, []]);
  const m = M.fitOf(FIX["A-marks.pdf"].page, BOOK.fmt, FIX["A-marks.pdf"].parts);
  assertEquals([m.mode, m.cut], ["exact", [27, 27, 945.08 - 27, 720 - 27]]);
  assert(near(m.pSp, 9.08, 1e-6));
  const s120 = M.fitOf(FIX["A-spine120.pdf"].page, BOOK.fmt, []);
  assert(near(s120.pSp, 19.457, 1e-6));
  assertEquals(s120.notes, [{ code: "spine", pdfPages: 120, bookPages: 56 }]);
});

/* ── E21 Part 4: text (font match, size fit, swap list, marks) ── */
// Fixed widths: every character W em of its family (+5 % in Bold), so the tests know each run's width.
const WIDE = (W, dflt = 0.5) => (font, weight, sizePx, t) => Array.from(String(t)).length * sizePx * (W[font] ?? dflt) * (weight >= 700 ? 1.05 : 1);
const NARROW = WIDE({ "Lora": 0.45, "Playfair Display": 0.56, "Roboto Slab": 0.58, "Merriweather": 0.6, "Cormorant Garamond": 0.4, "Noto Serif": 0.55 });
const ALL_WIDE = WIDE({}, 0.8);
const SERIF5 = ["Playfair Display", "Roboto Slab", "Merriweather", "Lora", "Cormorant Garamond"];   // the first 5 Serif rows (popularity)
const textOf = (r, s) => r.layers.find((l) => l.type === "text" && l.text === s);
/** The run's measured width (pt) without its trailing spaces, at size pt. */
const widthPt = (m, l, size) => m(l.font, l.weight, size * PT, l.text.replace(/ +$/, "")) / PT;
const fontsPage = (fonts, parts) => Object.assign(page(parts), { fonts });
const F = (family, sub = "Regular", o) => Object.assign({ key: "f", type: "TrueType", family, sub, full: family + (sub === "Regular" ? "" : " " + sub), ps: String(family).replace(/ /g, "") + "-" + sub, bold: false, italic: false }, o);

Deno.test("font match: the exact family is kept; Splittest Serif Condensed → the serif of 5 closest to the PDF widths, named in the swap list", () => {
  const r = run("A.pdf", BOOK, { measure: NARROW }), A = FIX["A.pdf"];
  assert(r.ok);
  for (const j of r.jobs.text) {
    const l = r.layers.find((x) => x.id === j.id), p = A.parts[j.part], f = A.fonts[p.font];
    if (f.family === "Lora") assertEquals([l.font, l.weight, l.size, j.match], ["Lora", 400, p.size, "exact"], p.str);
    // the sum of |measured − PDF width| over its 3 runs: Merriweather (0.63 em in Bold) is closest to the PDF's 0.609, 0.631
    // and 0.638 em; it is 3.4 % wider on "SMALL STEPS, EVERY DAY", so that run gets smaller (18 → 17.3 pt)
    else assertEquals([l.font, l.weight, l.size, j.match], ["Merriweather", 700, p.str === "SMALL STEPS, EVERY DAY" ? 17.3 : p.size, "group"], `${p.str}: Bold from the name, the closest serif`);
    assertEquals(j.size0, p.size);
  }
  assertEquals(r.summary.swaps, ["Splittest Serif Condensed Bold → Merriweather Bold (smaller size to keep the width)."]);
  // the narrowest (Cormorant Garamond, 0.42 em) is not picked: it is the farthest from the PDF widths
  const sumOf = (fam) => r.jobs.text.filter((j) => A.fonts[A.parts[j.part].font].family !== "Lora").reduce((n, j) => { const p = A.parts[j.part]; return n + Math.abs(NARROW(fam, 700, p.size * PT, p.str) / PT - p.w); }, 0);
  assert(SERIF5.every((f) => sumOf("Merriweather") <= sumOf(f)), "Merriweather has the smallest sum of the 5");
  // the fonts to load before measuring: Lora once, the 5 serif candidates in Bold
  const key = (x) => x.family + " " + x.weight;
  assertEquals(M.fontsNeeded(A).map(key).sort(), [{ family: "Lora", weight: 400 }, ...SERIF5.map((family) => ({ family, weight: 700 }))].map(key).sort());
  // the baseline stays the PDF's with the matched font's metrics
  for (const j of r.jobs.text) {
    const l = r.layers.find((x) => x.id === j.id), p = A.parts[j.part];
    const m = K.textlayout.metricsOf(l.font, l.weight), px = l.size * PT, lh = px * 1.15;
    assert(near(l.y + (lh - (m.asc + m.desc) * px) / 2 + m.asc * px, p.y * PT, 0.002), `${p.str}: baseline at the PDF's after the swap`);
  }
});

Deno.test("font match: name stem (Condensed, Ethiopic, Pro…), then the group from the name, Sans when the name says nothing", () => {
  const t = (font, str = "Hello there") => text(100, 300, 80, { font, str, size: 12 });
  const fonts = {
    a: F("Noto Serif Ethiopic Condensed"), b: F("Merriweather Pro", "Bold"), c: F("Zzyzx Grotesk", "SemiBold"),
    d: F("Zzyzx"), e: F(null, "Bold", { full: null, ps: "NotoSerif-Bold" }), g: F("Fira Sans Condensed", "Medium"),
  };
  const r = M.map(fontsPage(fonts, [t("a"), t("b"), t("c"), t("d"), t("e"), t("g")]), BOOK, { measure: WIDE({}, 0.3) });
  assert(r.ok);
  const got = r.jobs.text.map((j) => { const l = r.layers.find((x) => x.id === j.id); return [l.font, l.weight, j.match]; });
  const sans = K.fontCatalog.filter((x) => x[1] === "Sans").slice(0, 5).map((x) => x[0]);
  assertEquals(got, [
    ["Noto Serif", 400, "stem"], ["Merriweather", 700, "stem"], [sans[0], 600, "group"], [sans[0], 400, "group"],
    ["Noto Serif", 700, "exact"], ["Fira Sans Condensed", 600, "exact"],
  ], "stems; equal widths: the first of the group; a PostScript name only: split at capitals; Medium snaps up to Semibold");
  assertEquals(r.summary.swaps, [
    "Noto Serif Ethiopic Condensed → Noto Serif.", "Merriweather Pro Bold → Merriweather Bold.",
    `Zzyzx Grotesk SemiBold → ${sans[0]} Semibold.`, `Zzyzx → ${sans[0]}.`,
  ], "one line per PDF font; an exact family is no swap");
});

Deno.test("size fit: lowered (never raised) so the measured run fits the PDF width; 7 pt floor widens the box; bracket only when smaller", () => {
  const A = FIX["A.pdf"];
  const wide = run("A.pdf", BOOK, { measure: ALL_WIDE });
  for (const j of wide.jobs.text) {
    const l = wide.layers.find((x) => x.id === j.id), p = A.parts[j.part], target = p.w - (p.trail || 0);
    assert(l.size < p.size, `${p.str}: smaller (${p.size} → ${l.size})`);
    assert(Math.round(l.size * 10) === l.size * 10, `${p.str}: 0.1 pt steps`);
    if (l.size > 7) {
      assert(widthPt(ALL_WIDE, l, l.size) <= target + 1e-6, `${p.str}: fits ${target} pt`);
      assert(widthPt(ALL_WIDE, l, l.size + 0.1) > target, `${p.str}: the largest 0.1 pt step that fits`);
      assert(near(l.w, p.w * PT, 0.001), `${p.str}: the box keeps the PDF width`);
    } else {
      assertEquals(l.size, 7, `${p.str}: never under 7 pt (KDP)`);
      assert(l.w >= widthPt(ALL_WIDE, l, 7) * PT - 1e-6, `${p.str}: the box widens so the run stays on one line`);
    }
  }
  assertEquals(textOf(wide, "MICRO STUDY HABITS").font, "Playfair Display", "equal widths: the first serif");
  assertEquals(textOf(wide, "MICRO STUDY HABITS").size, 22.5);
  assertEquals(wide.summary.swaps, ["Splittest Serif Condensed Bold → Playfair Display Bold (smaller size to keep the width)."], "Lora got smaller too, but kept its family: no swap line");
  // never raised: a narrow font keeps the PDF size
  const narrow = run("A.pdf", BOOK, { measure: WIDE({}, 0.2) });
  for (const j of narrow.jobs.text) assertEquals(narrow.layers.find((x) => x.id === j.id).size, A.parts[j.part].size);
  // within 0.5 %: the size stays, the box widens to the measured run (centered text keeps its center)
  const p = text(300, 300, 100, { str: "ABCDEFGHIJ", size: 10 }), m = (f, w, s, t) => t.length * s * 1.004;
  const one = M.map(fontsPage({ f1: F("Lora") }, [p]), BOOK, { measure: m }).layers[0];
  assertEquals(one.size, 10);
  assert(one.w >= 100.4 * PT - 1e-6 && one.w <= 100.4 * PT + 0.002, `the box is the measured width (${one.w})`);
});

Deno.test("marks: title, title + titlerest (2 adjacent runs), subtitle, pen; case and spaces folded as C1b; none when the words differ", () => {
  const words = { title: "Micro Study Habits for Busy Adult Learners", subtitle: "How to keep up with your course after work,  even on low-energy days", pen: "  adnan   HAROUN " };
  const W = (o) => Object.assign({}, BOOK, words, o);
  const srcOf = (r) => Object.fromEntries(r.layers.filter((l) => l.type === "text" && l.src).map((l) => [l.text, l.src]));
  const r = run("A.pdf", W(), { measure: NARROW });
  assertEquals(srcOf(r), { "MICRO STUDY HABITS": "title", "FOR BUSY ADULT LEARNERS": "titlerest", "How to Keep Up With Your Course After Work, Even on Low-Energy Days": "subtitle", "Adnan Haroun": "pen" });
  assertEquals(r.summary.src, ["title", "titlerest", "subtitle", "pen"]);
  assertEquals(r.layers.filter((l) => l.type === "text" && !l.src).length, 5, "the other 5 text layers: src null");
  // the C1b check passes on the marked layers (the same fold)
  assertEquals(K.checks.fold("  adnan   HAROUN "), K.checks.fold("Adnan Haroun"));
  // one run is the whole title
  assertEquals(srcOf(run("A.pdf", W({ title: "micro   STUDY habits" }), { measure: NARROW })), { "MICRO STUDY HABITS": "title", "How to Keep Up With Your Course After Work, Even on Low-Energy Days": "subtitle", "Adnan Haroun": "pen" });
  // the words differ: no mark
  assertEquals(srcOf(run("A.pdf", W({ title: "Micro Study Habits for Busy Adult Learner", subtitle: "How to Keep Up", pen: "Adnan Harun" }), { measure: NARROW })), {});
  assertEquals(run("A.pdf", W({ title: "", subtitle: "", pen: "" }), { measure: NARROW }).summary.src, []);
  // 2 runs join only when adjacent, same font and same color
  const two = (o2, between) => M.map(fontsPage({ f1: F("Lora"), f2: F("Noto Serif") }, [text(100, 200, 80, { str: "BIG" }), ...(between ? [text(100, 260, 80, { str: "OTHER" })] : []), text(100, 230, 80, Object.assign({ str: "WORDS" }, o2))]), W({ title: "Big Words" }), { measure: NARROW });
  assertEquals(srcOf(two({})), { BIG: "title", WORDS: "titlerest" });
  assertEquals(srcOf(two({ color: "#FF0000" })), {});
  assertEquals(srcOf(two({ font: "f2" })), {});
  assertEquals(srcOf(two({}, true)), {});
  // two runs with the pen name: the larger one gets it
  const pens = M.map(fontsPage({ f1: F("Lora") }, [text(100, 200, 80, { str: "Adnan Haroun", size: 9 }), text(500, 500, 80, { str: "ADNAN HAROUN", size: 16 })]), W(), { measure: NARROW });
  assertEquals(pens.layers.map((l) => l.src), [null, "pen"]);
});

/* ── E21 Part 8b: L3 (a text color that is not #RRGGBB is baked), L2 (the bake box in the bleed box, its area capped) ── */
Deno.test("L3: text with no #RRGGBB color (setFillTransparent gives null) is baked, never a text layer", () => {
  for (const color of [null, "#12345", "red", "#abcdef"]) {
    const r = M.map(page([text(100, 200, 80, { color })]), BOOK);
    assert(r.ok);
    assertEquals({ text: r.summary.text, baked: r.summary.baked }, { text: 0, baked: 1 }, `color ${color}`);
    assertEquals(r.layers.filter((l) => l.type === "text").length, 0);
  }
  const ok = M.map(page([text(100, 200, 80, { color: "#ABCDEF" })]), BOOK);
  assertEquals({ text: ok.summary.text, baked: ok.summary.baked, color: ok.layers[0].color }, { text: 1, baked: 0, color: "#ABCDEF" });
});

Deno.test("L2: a 50,000 pt wide part is baked inside the bleed box, its canvas under E16.pdfMaxArea", () => {
  const AREA = K.imagePrep.E16.pdfMaxArea;
  assertEquals(AREA, 16000000);
  const huge = rect(-25000, -25000, 25000, 25000, { pat: "pattern" });   // a pattern fill: not plain, so baked
  const r = M.map(page([rect(100, 100, 200, 200, { fill: "#FF0000" }), huge]), BOOK);
  assert(r.ok);
  const job = r.jobs.bake[0], L = r.layers.find((l) => l.id === job.id);
  assertEquals(r.summary.baked, 1);
  assertEquals(job.box, [0, 0, W6, H6], "the bake box is met with the bleed box");
  assert(L.natW * L.natH <= AREA, `area ${L.natW} × ${L.natH}`);
  assertEquals([L.x, L.y], [0, 0]);
  assert(Math.abs(L.w - W6 * PT) < 0.01 && Math.abs(L.h - H6 * PT) < 0.01, "the layer is the bleed box");
  // a big book: the bleed box alone is over 16 Mpx at 300 ppi, so the canvas scales down and keeps the box
  const big = { fmt: { trim: "8.5x11", pages: 800, paper: "white" } }, G = K.geo.geo(big.fmt), g = { W: G.W / G.I * 72, H: G.H / G.I * 72 };   // geo is in board px
  const rb = M.map(page([rect(100, 100, 200, 200, { fill: "#FF0000" }), huge], g.W, g.H), big);
  assert(rb.ok, JSON.stringify(rb.error));
  const jb = rb.jobs.bake[0], Lb = rb.layers.find((l) => l.id === jb.id);
  assert((g.W / 72 * 300) * (g.H / 72 * 300) > AREA, "the big book's bleed box is over the cap at 300 ppi");
  assert(Lb.natW * Lb.natH <= AREA && Lb.natW * Lb.natH > AREA * 0.99, `capped area ${Lb.natW} × ${Lb.natH}`);
  assert(Math.abs(Lb.natW / Lb.natH - g.W / g.H) < 0.001, "the aspect is kept");
  assert(Math.abs(Lb.w - g.W * PT) < 0.01 && Math.abs(Lb.h - g.H * PT) < 0.01, "the box is kept");
});

/* ── E21.1 Part 1: every size is fitted (plan §2, review F1, F2, F3, R1, N1) ── */
const FIT = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/split/parts-fit.json", import.meta.url))).fixtures;
const runF = (name, b = BOOK, o) => M.map(FIT[name], b, o);
const SP56 = 56 * 0.002252 * 72, WB = 864 + 18 + SP56, FOLDL = 441, FOLDR = FOLDL + SP56;   // the book: 6x9/56 white, pt
const codesOf = (r) => r.warn.map((x) => x.code);
const countsOf = (r) => { const s = r.summary; return [r.layers.length, s.text, s.pictures, s.shapes, s.rect, s.circle, s.ring, s.path, s.baked, s.shadows]; };
const sha256 = async (o) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(o))))].map((b) => b.toString(16).padStart(2, "0")).join("");
/** A read scaled by k about the page origin: every pt number (page, boxes, paths, runs, picture matrices, line widths, clips). */
function scaled(read, k) {
  const n = (v) => v * k, d = (s) => s.replace(/-?\d+(\.\d+)?/g, (x) => String(+x * k));
  const parts = read.parts.map((p) => {
    const q = Object.assign({}, p, { box: p.box.map(n) });
    if (q.d) q.d = d(q.d);
    if (q.lw) q.lw = n(q.lw);
    if (q.kind === "text") Object.assign(q, { x: n(q.x), y: n(q.y), x2: n(q.x2), y2: n(q.y2), w: n(q.w), size: n(q.size), trail: n(q.trail || 0) });
    if (q.kind === "image") q.m = q.m.map(n);
    return q;
  });
  const clips = Object.fromEntries(Object.entries(read.clips).map(([id, c]) => [id, Object.assign({}, c, { box: c.box.map(n), d: d(c.d) })]));
  return Object.assign({}, read, { page: Object.assign({}, read.page, { w: n(read.page.w), h: n(read.page.h), view: read.page.view.map(n) }), parts, clips });
}

Deno.test("E21.1 hash lock: map() output for A, A-marks, B, A-spine120 and A on 200 pages is the one taken before the change", async () => {
  // taken on f326a49 (= 3756f08's mapper) before any E21.1 code; summary.page is new in E21.1 and left out
  const want = [["A.pdf", 56, "0e668c4f4fd208728a77c19934cb5e60fc37c3bc1f775e80ce78c35c2476c435"], ["A-marks.pdf", 56, "b231861dab56d3b1a0c5093bd7022323ac13a7894812cca44939c01af09d33e7"],
    ["B.pdf", 56, "c570bb0e9bff93e7df552e499b08b408b6bd3f4b2c303d64ac33131781d08b3b"], ["A-spine120.pdf", 56, "bda9bd07043c6abc8d35343557e74db1717fec861b491c7844dc7a9a2e911923"],
    ["A.pdf", 200, "457cb3169c2ff632b95b43e466d1a4dd609abf9509346098cf47374d51f13bcc"]];
  for (const [name, pages, h] of want) {
    const r = run(name, book({ pages }));
    const lock = Object.assign({}, r, { summary: Object.assign({}, r.summary) });
    delete lock.summary.page;
    assertEquals(await sha256(lock), h, `${name} on ${pages} pages`);
  }
});

Deno.test("E21.1 fitOf: mode, s, fL, fR per fixture (hand numbers, pt)", () => {
  const f = (name) => M.fitOf(FIT[name].page, BOOK.fmt, FIT[name].parts);
  const n926 = f("fit-near-926.pdf");
  assertEquals([n926.mode, n926.s, n926.cut], ["exact", 1, [0, 0, 891.08, 666.72]], "N1: 9.26 in is inside ±1 pt");
  const ne = f("fit-near.pdf");   // 12.38 × 9.3: s = 666 / 669.6
  assertEquals(ne.mode, "wrap");
  assert(near(ne.s, 0.994624, 1e-6) && near(ne.fL, 441, 1e-6) && near(ne.fR, 445.2892, 1e-4) && near(ne.pSp, 4.2892, 1e-4), JSON.stringify(ne));
  const nb = f("fit-no-bleed.pdf");   // 12.13 × 9: s = 666 / 648, the spine 15.33 pt after scaling
  assert(nb.mode === "wrap" && near(nb.s, 1.027778, 1e-6) && near(nb.fL, 441, 1e-6) && near(nb.fR, 456.3322, 1e-4), JSON.stringify(nb));
  const lo = f("fit-5.5x8.5.pdf");   // 11.38 × 8.75: s = 666 / 630, narrower: pSp clamped to 0
  assert(lo.mode === "wrap" && near(lo.s, 1.057143, 1e-6) && lo.pSp === 0 && near(lo.fL, 432.9423, 1e-4) && lo.fR === lo.fL, JSON.stringify(lo));
  const hi = f("fit-8.5x11.pdf");   // 17.38 × 11.25: s = 666 / 810, wider: pSp clamped to bSp + 18 (F1)
  assert(hi.mode === "wrap" && near(hi.s, 0.822222, 1e-6) && near(hi.pSp, SP56 + 18, 1e-9) && near(hi.fL, 500.7929, 1e-4) && near(hi.fR, 527.8729, 1e-4), JSON.stringify(hi));
  const fr = f("fit-front.pdf");   // 6.25 × 9.25: the front panel
  assertEquals([fr.mode, fr.s, fr.notes.map((x) => x.code)], ["front", 1, ["front"]]);
  assertEquals(M.fitOf({ w: 0, h: 666 }, BOOK.fmt, []), { error: "broken" });
});

Deno.test("E21.1 the x map by hand: fit-near, fit-no-bleed, fit-5.5x8.5 (outer gaps), fit-8.5x11 (past the outer edges)", () => {
  const stripe = (r) => r.layers.find((l) => l.kind === "rect" && l.fill === "#1F2A44");   // the band across the whole page (x 0 to W)
  const ends = (l) => [l.x / PT, (l.x + l.w) / PT];
  // in range: the outer edges meet the book's exactly, only the spine stretches
  for (const name of ["fit-near.pdf", "fit-no-bleed.pdf"]) {
    const [a, b] = ends(stripe(runF(name)));
    assert(near(a, 0, 1e-3) && near(b, WB, 2e-3), `${name}: the band runs 0 to ${WB.toFixed(3)} pt (${a}, ${b})`);
  }
  // narrower (pSp 0): each half anchored at its fold, the outer gap 8.0577 pt each side shows the Background color
  const [a5, b5] = ends(stripe(runF("fit-5.5x8.5.pdf")));
  assert(near(a5, 8.0577, 1e-3) && near(b5, WB - 8.0577, 1e-3), `5.5 × 8.5: ${a5}, ${b5}`);
  // wider (pSp = bSp + 18): the extra 59.79 pt each side goes past the outer edges
  const [a8, b8] = ends(stripe(runF("fit-8.5x11.pdf")));
  assert(near(a8, -59.7929, 1e-3) && near(b8, WB + 59.7929, 1e-3), `8.5 × 11: ${a8}, ${b8}`);
  // a few X: the front title's center = (its PDF center × s) − fR + foldR
  const P = FIT["fit-near.pdf"], t = P.parts.find((p) => p.kind === "text" && p.str === "FOR BUSY ADULT LEARNERS");
  const L = runF("fit-near.pdf").layers.find((l) => l.text === "FOR BUSY ADULT LEARNERS");
  const want = ((t.box[0] + t.box[2]) / 2) * (666 / 669.6) - 445.2892 + FOLDR;
  assert(near(center(L) / PT, want, 0.01), `title line 2 center ${center(L) / PT} vs ${want}`);
});

Deno.test("E21.1 notes, their order, and the inch words", () => {
  const ne = runF("fit-near.pdf");
  assertEquals(ne.warn, [{ code: "size", pdf: { w: 12.38, h: 9.3 }, cover: { w: 12.38, h: 9.25 } }]);
  assertEquals(ne.summary.page, { pages: 1, w: 12.38, h: 9.3, bleed: true });
  assertEquals(codesOf(runF("fit-near-926.pdf")), [], "N1: inside ±1 pt, no note");
  assertEquals(codesOf(runF("fit-no-bleed.pdf")), ["bleed"], "the book's trim without bleed: bleed only (93d 4, 6)");
  assertEquals(runF("fit-no-bleed.pdf").summary.page, { pages: 1, w: 12.13, h: 9, bleed: false });
  assertEquals(codesOf(runF("fit-front.pdf")), ["front"]);
  assertEquals(codesOf(runF("fit-5.5x8.5.pdf")), ["size"]);
  assertEquals(codesOf(runF("fit-8.5x11.pdf")), ["size"]);
  assertEquals(runF("fit-8.5x11.pdf").warn[0], { code: "size", pdf: { w: 17.38, h: 11.25 }, cover: { w: 12.38, h: 9.25 } });
  // pages (Q4): the reader gives pages (Part 2); page 1 is mapped
  const a3 = M.map(Object.assign({}, FIX["A.pdf"], { pages: 3 }), BOOK);
  assertEquals(a3.warn, [{ code: "pages", n: 3 }]);
  assertEquals(a3.summary.page, { pages: 3, w: 12.38, h: 9.25, bleed: true });
  // order: pages, size, front, bleed, spine
  assertEquals(codesOf(M.map(Object.assign({}, FIT["fit-5.5x8.5.pdf"], { pages: 2 }), BOOK)), ["pages", "size"]);
  assertEquals(codesOf(M.map(Object.assign({}, FIX["A-spine120.pdf"], { pages: 2 }), BOOK)), ["pages", "spine"]);
  // F3: the front only, without bleed (the 6 × 9 trim page): front, s = 666 / 648, notes front then bleed
  const f3 = page([rect(0, 0, 432, 648, { fill: "#FFFFFF" }), rect(100, 100, 200, 200)], 432, 648);
  const ff = M.fitOf(f3.page, BOOK.fmt, f3.parts);
  assertEquals([ff.mode, ff.s, ff.notes.map((x) => x.code)], ["front", 666 / 648, ["front", "bleed"]]);
  assertEquals(codesOf(M.map(f3, BOOK)), ["front", "bleed"]);
  // the inch words: 2 decimals, a trailing zero dropped
  assertEquals([891.08, 666, 432, 873.08, 669.6, 890.756].map((v) => String(M.inches(v))), ["12.38", "9.25", "6", "12.13", "9.3", "12.37"]);
});

Deno.test("E21.1 counts: fit-near, fit-no-bleed, fit-5.5x8.5, fit-8.5x11 and A on 3 pages map to A's layers; fit-near-926 = A (N1)", () => {
  const a = run("A.pdf");
  for (const name of ["fit-near.pdf", "fit-no-bleed.pdf", "fit-5.5x8.5.pdf", "fit-8.5x11.pdf"]) {
    const r = runF(name);
    assert(r.ok, name);
    assertEquals(countsOf(r), countsOf(a), name);
    assertEquals(r.bg, a.bg, name);
    assertEquals(r.layers.map(kindOf), a.layers.map(kindOf), `${name}: the same kinds in the same order`);
  }
  const a3 = M.map(Object.assign({}, FIX["A.pdf"], { pages: 3 }), BOOK);
  assertEquals(a3.layers, a.layers, "page 1 of 3: A's layers");
  // N1: 9.26 in is read as exact; only the back panel (drawn to the page height + 3 pt) is 0.72 pt taller
  const n = runF("fit-near-926.pdf");
  assertEquals(n.layers.length, a.layers.length);
  n.layers.forEach((l, i) => same(shape(l), Object.assign(shape(a.layers[i]), i === 0 ? { h: Math.round((a.layers[0].h + 0.72 * PT) * 1000) / 1000 } : {}), `fit-near-926 layer ${i + 1}`));
});

Deno.test("E21.1 front: fit-front is A's scene moved by one dx (4.5 pt), the back's parts outside the page dropped", () => {
  const a = run("A.pdf"), r = runF("fit-front.pdf");
  assert(r.ok);
  assertEquals([r.bg, codesOf(r)], [a.bg, ["front"]]);
  const dx = 4.5 * PT;   // foldR + 441 / 2 + (x − 450 / 2) − (x + 441.08) = 4.5 pt (Canva's 6.25 in page, plan §2.3)
  // every layer of fit-front is a layer of A moved by dx (same kind, size, fields)
  const moved = (l) => Object.assign(shape(l), { x: Math.round((l.x - dx) * 1000) / 1000 });
  const front = r.layers.map((l) => { const m = moved(l), i = a.layers.findIndex((b) => { try { same(m, shape(b), ""); return true; } catch { return false; } }); return i; });
  assert(front.every((i) => i >= 0), `every layer matches one of A's moved by 4.5 pt (${front.join(" ")})`);
  for (const w of ["MICRO STUDY HABITS", "FOR BUSY ADULT LEARNERS", "Adnan Haroun"]) {
    const L = r.layers.find((l) => l.text === w), A = a.layers.find((l) => l.text === w);
    assert(near(L.x - A.x, dx, 0.002), `${w}: dx ${(L.x - A.x) / PT} pt`);
  }
  assert(!r.layers.some((l) => l.text === "SMALL STEPS, EVERY DAY"), "the back heading (off the page) is not imported");
});

Deno.test("E21.1 F2 8.5 × 11: the front title and pen name stay on the front; no layer that was on a panel lands on the spine", () => {
  const r = runF("fit-8.5x11.pdf"), R = FIT["fit-8.5x11.pdf"], s = 666 / 810;
  const pFoldL = 9 + 612, pFoldR = pFoldL + SP56;   // the PDF's own folds (8.5 × 11, 56 pages)
  for (const w of ["MICRO STUDY HABITS", "FOR BUSY ADULT LEARNERS", "Adnan Haroun"]) {
    const L = r.layers.find((l) => l.text === w);
    assert(L.x / PT > FOLDR && (L.x + L.w) / PT < WB - 9, `${w}: ${(L.x / PT).toFixed(2)} to ${((L.x + L.w) / PT).toFixed(2)} pt, inside the front trim ${FOLDR.toFixed(2)} to ${(WB - 9).toFixed(2)}`);
  }
  // each layer from a part that sits on one panel of the PDF: its center stays on that side of the book's spine
  const of = (l) => { const t = r.jobs.text.find((j) => j.id === l.id), p = r.jobs.pics.find((j) => j.id === l.id), b = r.jobs.bake.find((j) => j.id === l.id);
    return t ? R.parts[t.part].box : p ? R.parts.find((q) => q.pix === p.pix).box : b ? b.box : null; };
  let checked = 0;
  for (const l of r.layers) {
    const box = of(l);
    if (!box || (box[0] < pFoldR && box[2] > pFoldL)) continue;   // crossing the PDF's spine
    const c = (l.rot && Math.abs(l.rot) === 90 ? l.x + l.w / 2 : l.x + l.w / 2) / PT, back = box[2] <= pFoldL;
    assert(back ? c < FOLDL : c > FOLDR, `${l.type} ${l.text || l.id}: center ${c.toFixed(2)} pt on the ${back ? "back" : "front"}`);
    checked++;
  }
  assert(checked >= 12, `${checked} layers checked`);
  assert(near(s, r.layers.find((l) => l.text === "MICRO STUDY HABITS").size / 30, 1e-6), "text size × s");
});

Deno.test("E21.1 per item: circles stay round, a crossing rect stretches, spine text is centered, text under 7 pt keeps its size (Q5)", () => {
  // a wrap page 700 pt high whose spine is 20 pt after scaling: s = 666 / 700, fL = 441, fR = 461
  const s = 666 / 700, W = (882 + 20) / s, H = 700, at = (v) => v / s;
  const P = page([
    rect(0, 0, W, H, { fill: "#FFFFFF" }),
    rect(at(431), at(100), at(471), at(140), { mcid: 1 }),   // crosses the spine: X of both edges
    Object.assign(rect(0, 0, 1, 1), { d: `M ${at(471)} ${at(300)} C ${at(471)} ${at(311.04)} ${at(462.04)} ${at(320)} ${at(451)} ${at(320)} C ${at(439.96)} ${at(320)} ${at(431)} ${at(311.04)} ${at(431)} ${at(300)} C ${at(431)} ${at(288.96)} ${at(439.96)} ${at(280)} ${at(451)} ${at(280)} C ${at(462.04)} ${at(280)} ${at(471)} ${at(288.96)} ${at(471)} ${at(300)} Z`, box: [at(431), at(280), at(471), at(320)], mcid: 2 }),   // a circle r 20 on the spine center
    text(at(451) - 2, at(400) - 40, 80, { rot: 90, box: [at(451) - 5, at(400) - 40, at(451) + 5, at(400) + 40], str: "SPINE", mcid: 3 }),   // rotated, centered on the spine
    text(at(600), at(500), 60, { size: 8, mcid: 4 }),   // 8 pt × 0.951 = 7.61 pt
    text(at(600), at(540), 60, { size: 7.2, mcid: 5 }),   // 6.85 pt: under 7 pt, kept
    text(at(600), at(580), 60, { size: 6.2, mcid: 6 }),   // 5.9 pt: under 6, baked (09's range)
  ], W, H);
  const f = M.fitOf(P.page, BOOK.fmt, P.parts);
  assert(f.mode === "wrap" && near(f.fL, 441, 1e-6) && near(f.fR, 461, 1e-6), JSON.stringify(f));
  const WIDE9 = (font, weight, sizePx, t) => String(t).length * sizePx * 2;   // every run too wide: the size fit would lower it
  const r = M.map(P, BOOK, { measure: WIDE9 });
  assert(r.ok, r.error);
  const R = r.layers.find((l) => l.kind === "rect");
  assert(near(R.x / PT, 431, 1e-3) && near((R.x + R.w) / PT, 471 - 20 + SP56, 1e-3), `crossing rect: ${R.x / PT} to ${(R.x + R.w) / PT} (X(431) = 431, X(471) = 451 + 9.08)`);
  const C = r.layers.find((l) => l.kind === "ellipse");
  assert(near(C.w, C.h, 1e-3) && near(C.w / PT, 40, 1e-3), `circle stays round: ${C.w} × ${C.h}`);
  assert(near(center(C) / PT, FOLDL + SP56 / 2, 1e-3), "moved by its center (the spine center → the book's spine center)");
  const T = r.layers.find((l) => l.text === "SPINE");
  assert(near(center(T), K.geo.geo(BOOK.fmt).spineCX, 0.001), `spine text centered on the book's spine (${center(T)})`);
  const sizes = r.layers.filter((l) => l.type === "text" && l.text === "HELLO").map((l) => l.size);
  assertEquals(sizes.length, 2, "the 5.9 pt run is baked");
  assert(sizes[0] < 8 * s && sizes[0] >= 7, `8 pt × s = 7.61 is lowered by the size fit, never under 7 (${sizes[0]})`);
  assert(near(sizes[1], 7.2 * s, 1e-9), `7.2 pt × s = 6.85 keeps its size (${sizes[1]})`);
  assertEquals(r.summary.baked, 1);
});

Deno.test("E21.1 crop marks any size: A-marks × 1.02 is cut at its marks and fitted; unequal margins = A exactly (R1)", () => {
  const a = run("A.pdf");
  // R1: neg-unequal-margins (27/18/27/36) is cut at its marks: exact, A's layers; gate 2 G3: with the uneven-margins note
  const u = run("neg-unequal-margins.pdf");
  assert(u.ok);
  assertEquals([u.warn, u.summary.marks], [[{ code: "margins" }], 12]);
  assertEquals(u.layers.length, a.layers.length);
  u.layers.forEach((l, i) => same(shape(l), shape(a.layers[i]), `unequal margins layer ${i + 1}`));
  // A-marks × 1.02: the equal-margin rule alone would read a 34.2 pt margin (its marks say 27.54): the marks win
  const k = 1.02, big = scaled(FIX["A-marks.pdf"], k), f = M.fitOf(big.page, BOOK.fmt, big.parts);
  assertEquals(f.mode, "wrap");
  const c = 27 * k + 9 * k - 9;   // trim at the marks (36.72 pt in), then KDP's 9 pt bleed
  assert(f.cut.every((v, i) => near(v, [c, c, big.page.w - c, big.page.h - c][i], 1e-6)), `cut ${f.cut}`);
  assert(near(f.s, 666 / (big.page.h - 2 * c), 1e-9), `s ${f.s}`);
  const r = M.map(big, BOOK);
  assertEquals([r.summary.marks, codesOf(r)], [12, ["size"]]);
  assertEquals(r.layers.map(kindOf), a.layers.map(kindOf));
  // A × 1.02 × 666 / 678.96 = A × 1.00053, less the 0.18 pt of bleed cut: within 0.6 px of A
  r.layers.forEach((l, i) => { const b = a.layers[i]; for (const key of ["x", "y", "w", "h"].filter((k) => typeof b[k] === "number")) assert(Math.abs(l[key] - b[key]) < 0.6, `layer ${i + 1} ${key}: ${l[key]} vs ${b[key]}`); });
});

Deno.test("gate 2 G3 the margins note: only on a marks cut with uneven margins; after pages, before size and spine", () => {
  const u = FIX["neg-unequal-margins.pdf"], m = FIX["A-marks.pdf"];
  assertEquals(codesOf(run("neg-unequal-margins.pdf")), ["margins"]);
  assertEquals(codesOf(M.map(Object.assign({}, u, { pages: 2 }), book({ pages: 200 }))), ["pages", "margins", "spine"]);
  assertEquals(codesOf(M.map(scaled(u, 1.02), BOOK)), ["margins", "size"], "uneven marks of another size: cut, then fitted");
  // even margins and pages with no marks: no note
  for (const name of ["A.pdf", "A-marks.pdf", "B.pdf", "A-spine120.pdf", "neg-no-bleed.pdf"]) assert(!codesOf(run(name)).includes("margins"), name);
  assertEquals(codesOf(M.map(scaled(m, 1.02), BOOK)), ["size"], "even marks of another size");
  // the tolerance is 1 pt, as for every margin rule: a page 0.9 pt wider is even, 4 pt wider is not
  const wider = (d) => M.fitOf({ w: m.page.w + d, h: m.page.h }, BOOK.fmt, m.parts).notes.some((x) => x.code === "margins");
  assertEquals([wider(0), wider(0.9), wider(4)], [false, false, true]);
});

/* ── E21.1 Part 3b (S1): crop marks count only when their trim box is inside the page; a cut that is not a real box is refused ── */
const mline = (x0, y0, x1, y1) => Object.assign({ kind: "path", d: `M ${x0} ${y0} L ${x1} ${y1}`, subs: 1, rule: "nz", fill: null, stroke: "#000000", pat: null, lw: 0.5, box: [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)] }, base);
/** 8 crop marks, 2 per corner: up lines at x l and r (above y top0, below y b), level lines at y top and b (left of l, right of r). */
const marks8 = (l, top, r, b, top0 = top) => [mline(l, top0 - 80, l, top0 - 10), mline(40, top, 80, top), mline(r, top0 - 80, r, top0 - 10), mline(r + 20, top, r + 60, top),
  mline(l, b + 20, l, b + 60), mline(40, b, 80, b), mline(r, b + 20, r, b + 60), mline(r + 20, b, r + 60, b)];
const S1 = { w: 600, h: 400 };   // the page; book 6x9/56: a whole-page fit is wrap, s = 666 / 400
const wholePage = (f, why) => {
  assert(!f.error && Number.isFinite(f.s) && f.s > 0, `${why}: s ${f.s} (${f.error || f.mode})`);
  assertEquals([f.cut, f.mode, f.s], [[0, 0, 600, 400], "wrap", 666 / 400], why);
};

Deno.test("E21.1 3b S1: the inverted cut (top marks past the page bottom) is not a cut: the whole page is fitted, its parts kept", () => {
  const parts = [rect(100, 350, 300, 700), ...marks8(100, 410, 300, 700, 350)];
  wholePage(M.fitOf(S1, BOOK.fmt, parts), "inverted cut");
  const r = M.map(page(parts, 600, 400), BOOK);
  assert(r.ok && r.layers.length > 0, `map: ${r.ok ? r.layers.length + " layers" : r.error}`);
  assert(r.layers.every((l) => [l.x, l.y, l.w, l.h].every(Number.isFinite) && l.w > 0 && (l.h == null || l.h > 0)), "every layer box finite, sides > 0");
});

Deno.test("E21.1 3b S1: marks at the page edge (top marks on the bottom edge, a 0 pt cut) are not a cut", () => {
  const parts = [rect(100, 380, 300, 700), ...marks8(100, 400, 300, 700, 380)];
  wholePage(M.fitOf(S1, BOOK.fmt, parts), "marks at the edge");
});

Deno.test("E21.1 3b S1: marks and content past the page edge are not a cut; map says error 8 (empty)", () => {
  const parts = [rect(100, 500, 300, 700), ...marks8(100, 500, 300, 700)];
  wholePage(M.fitOf(S1, BOOK.fmt, parts), "marks past the edge");
  const r = M.map(page(parts, 600, 400), BOOK);
  assertEquals([r.ok, r.error], [false, "empty"]);
});

Deno.test("E21.1 3b S1 control: a trim box inside the page, touching its right edge, is still cut at its marks", () => {
  const parts = [rect(100, 100, 600, 300), ...marks8(100, 100, 600, 300)];
  const f = M.fitOf(S1, BOOK.fmt, parts);
  assertEquals(f.cut, [100, 100, 600, 300]);
  assert(Number.isFinite(f.s) && near(f.s, 666 / 200, 1e-9), `s ${f.s}`);
});

/* ── E21.2 Part 1: text lines, spaces, hidden parts, the safety net (plan docs/reviews/2026-12-09-e21-2-plan.md §2 to §4) ── */
const LN = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/split/parts-lines.json", import.meta.url))).fixtures;
const LEXP = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/split/expected.json", import.meta.url))).fixtures;
const B176 = { fmt: { trim: "8.5x11", pages: 176, paper: "white" } };
const fonts2 = { f1: { key: "f1", type: "TrueType", family: "Lora" }, f2: { key: "f2", type: "TrueType", family: "Lora" } };
const page2 = (parts, w, h) => Object.assign(page(parts, w, h), { fonts: fonts2 });
/** Words on one line at size 12 (y 100): [str, x, w] each; a space run is [" ", x, w] in font f2. */
const word = (str, x, w, o) => text(x, 100, w, Object.assign({ str, font: str.trim() ? "f1" : "f2" }, o));
const texts = (r) => r.layers.filter((l) => l.type === "text").map((l) => l.text);
const netOf = (r) => r.warn.find((x) => x.code === "net") || null;
/** n small 4 × 4 rects in a row from (x, y), 6 pt apart, alternating colors (so shape grouping keeps them apart). */
const dots = (n, x, y, o = {}, perRow = 60) => Array.from({ length: n }, (_, i) => rect(x + (i % perRow) * 6, y + Math.floor(i / perRow) * 6, x + (i % perRow) * 6 + 4, y + Math.floor(i / perRow) * 6 + 4, Object.assign({ fill: i % 2 ? "#123456" : "#654321" }, o)));

Deno.test("E21.2 hash lock: the whole map() output for every locked input is the one taken before the change (plain and measured)", async () => {
  // taken on 5bef5c1 (= 0e4033b's mapper) before any E21.2 code: the whole output JSON, no key left out
  const plain = [["A.pdf", FIX, 56, "591bf314d606e48b4098f3bed85033697b0bcac77b2688c1509114eb250d8f9b"], ["A-marks.pdf", FIX, 56, "f798ff1beefbd477d8b9afda14c11d1d1e68414b3163e723c0a14e1bdaad51dd"],
    ["B.pdf", FIX, 56, "f1e08948f2feba7f111cd374f16a45839e7a4aa1dba26f2e72985b72bd6e0939"], ["A-spine120.pdf", FIX, 56, "c0fc043dbd6402b343ec505fd24da6f56897ed64a89fccb3ebc0e0dd1e9b8646"],
    ["A.pdf", FIX, 200, "74a3e54079954277a6d7bbaa7d6e114473d0082aabf59dfd11d783576fd75f7c"], ["fit-near-926.pdf", FIT, 56, "9432f64a0fb80f19e7c07662e6a7669230be197c2c65e5a1431a84ceb721620a"],
    ["fit-near.pdf", FIT, 56, "4cc51ff4adbc33c875352f3a09b4884fca453cfa2f6738c2122b11c5cb40abe0"], ["fit-front.pdf", FIT, 56, "6b6e80510a5dbd9d044f1cd26d1df93e447deaeffe5f8b990d9c224e9e9857f4"],
    ["fit-no-bleed.pdf", FIT, 56, "d4b484c269c91083b6e7a244f32ac35c7ae4344a97c9331f946456502afba869"], ["fit-3pages.pdf", FIT, 56, "7c5069dd49897730d4ffa4b519594d9487d39d03eb1a4754595d26aea1c6a477"],
    ["fit-5.5x8.5.pdf", FIT, 56, "035b10651a0ca7a49fa91f249cd8906579e7990d720039ae23f9e57c43d83d70"], ["fit-8.5x11.pdf", FIT, 56, "e8b570c18527835bdcc170a43d2828a7a8e8b9bc86418c469b21aa531fd725ab"]];
  for (const [name, S, pages, h] of plain) assertEquals(await sha256(M.map(S[name], book({ pages }))), h, `${name} on ${pages} pages`);
  const measured = ["160deb41f8d38d6e17758c067af65d446720c31c845f5c3120310b105bc5afc4", "39c67000a4e26cb66b112da961592cd3646d4b1b401930a7d116036ab5e8ecd4", "b38e4dcf25f0cfc6875a7531a0c3ceae9fb0394ec03b2a09853a9180e75e1f51",
    "3dbac321c3640286284a85cb632d1a2d02c69b676db4b6436ca3b109aece1715", "d24c3e1e9c3ee531cdc571bdeac53e1d4a38003c3d6e620ac53509c67490899c", "d90057c426cd074a7f7c206561baacc4a3de7aece4acf84da13e428f2133a550",
    "a6855fd972ce3fcf191b0475beaa299b200457065b93bde34baa02e7fed955c3", "1c24cd8e058622031c63bb26d1dc6218d1d36046b22f1476b6ebeedd4a8d8ced", "1564eced8b4fe85e7bcb73dad268b3a58d3c1e2e44f906e538ee44ce2a541daa",
    "cbeab31e056004da3ca77dc6351cbbfc61fc8e50ed65fdb2e69c5bb6cb9666b9", "b85f3cdeef4f7ed0559011dcf7546ab443db7c2c26e4b73255fb21779b612645", "3c07bafc5f78498d1b21b8a91d4bb6f4b7de75024e12ab6f46bd2ca787315666"];
  const words = { title: "Micro Study Habits", subtitle: "Learn in ten-minute blocks", pen: "Split Press" };
  for (const [k, [name, S, pages]] of plain.entries()) {
    const r = M.map(S[name], Object.assign(book({ pages }), words), { firstId: 7, measure: NARROW });
    assertEquals(await sha256(r), measured[k], `${name} on ${pages} pages, measured, with the book's words`);
  }
});

Deno.test("E21.2 lines.pdf: word runs join into lines; spaces go; 36 digits apart; 2 hidden; no net", () => {
  const r = M.map(LN["lines.pdf"], B176), e = LEXP["lines.pdf"];
  assert(r.ok, JSON.stringify(r.error));
  assertEquals(texts(r).slice().sort(), e.text.lines.map((l) => l.text).sort(), "one text layer per builder line, its words joined with one space");
  assertEquals([r.layers.length, r.summary.text, r.summary.hidden, r.bg], [e.want.layers, e.want.text, e.want.hidden, "#FFFFFF"]);
  assertEquals(texts(r).filter((s) => /^\d$/.test(s)).length, 36, "the 6 × 6 digits stay apart (gaps ≥ 1 em, no space runs)");
  assertEquals(texts(r).filter((s) => !s.trim()).length, 0, "no space-only layer");
  assertEquals(texts(r).filter((s) => /^(Brin|Tarn|Lumi|Nore) /.test(s)).length, 4, "the back paragraph: 4 text layers");
  assertEquals(texts(r).filter((s) => /^(Kesta|Unta|Pemo) /.test(s)).length, 3, "the justified paragraph (gaps 2.5 × the space run): 1 layer per line");
  assert(texts(r).includes("•") && texts(r).includes("Calm grids nightly"), "the list row: the bullet (its own font) apart, the words joined");
  assertEquals([netOf(r), r.warn], [null, []], "under 200 layers: no net note");
  const j = r.jobs.text.find((x) => r.layers.find((l) => l.id === x.id).text === "Brin talo mesk vorun deli paske");
  assertEquals(j.parts.length, 6, "the line's members: its 6 word runs");
  assertEquals(j.part, j.parts[0], "the line lives at its first member");
  assert(j.parts.every((i) => LN["lines.pdf"].parts[i].str.trim()), "members are word runs, never space runs");
  assertEquals(r.jobs.text.filter((x) => x.parts).length, 2 + 4 + 3 + 1, "only joined lines carry parts");
});

Deno.test("E21.2 lines-net.pdf: the 160-dot MCID becomes 1 picture (F2: text-free first); the back paragraph stays text", () => {
  const r = M.map(LN["lines-net.pdf"], B176), e = LEXP["lines-net.pdf"];
  assert(r.ok, JSON.stringify(r.error));
  assertEquals(netOf(r), { code: "net", n: 160, m: 1 });
  assertEquals(r.warn[r.warn.length - 1].code, "net", "the net note is last");
  assert(r.layers.length <= 180 && r.layers.length === e.want.layers, `${r.layers.length} layers`);
  assertEquals([r.summary.text, r.summary.baked, r.summary.hidden, r.summary.shapes], [47, 0, 2, 30], "net pictures are not in summary.baked (R5); the 30 dots stay shapes");
  assertEquals(texts(r).filter((s) => /^(Brin|Tarn|Lumi|Nore) /.test(s)).length, 4, "the back paragraph stays text");
  assertEquals(r.jobs.bake.length, 1);
  assertEquals(r.jobs.bake[0].parts.length, 160);
  const img = r.layers.find((l) => l.id === r.jobs.bake[0].id);
  assert(img.type === "image" && img.natW * img.natH <= 16000000, `${img.natW} × ${img.natH}`);
});

Deno.test("E21.2 gap rule at the edges: 0.375 em default; 1.5 × a read space; 3 × the space run between", () => {
  const join = (parts, n) => { const r = M.map(page2(parts), BOOK); assert(r.ok); return texts(r).length === n; };
  // default (no space run anywhere on the line): 1.5 × 0.25 em = 4.5 pt at 12 pt
  assert(join([word("AB", 100, 20), word("CD", 120 + 0.374 * 12, 20)], 1), "0.374 em: joined");
  assert(join([word("AB", 100, 20), word("CD", 120 + 0.376 * 12, 20)], 2), "0.376 em: apart");
  // a space run read on the line (w 4 pt): with no space run between, < 1.5 × 4 = 6 pt
  assert(join([word("AB", 100, 20), word(" ", 120, 4), word("CD", 124, 20), word("EF", 144 + 5.99, 20)], 1), "1.5 × the read space − 0.01: joined");
  assert(join([word("AB", 100, 20), word(" ", 120, 4), word("CD", 124, 20), word("EF", 144 + 6.01, 20)], 2), "1.5 × the read space + 0.01: apart");
  // a space run between (w 3 pt): < 3 × 3 = 9 pt
  assert(join([word("AB", 100, 20), word(" ", 120, 3), word("CD", 120 + 8.99, 20)], 1), "3 × sw − 0.01: joined");
  assert(join([word("AB", 100, 20), word(" ", 120, 3), word("CD", 120 + 9.01, 20)], 2), "3 × sw + 0.01: apart");
  // justified: 2.5 × sw with a space run between joins; a space run of another size gives the 0.25 em default
  assert(join([word("AB", 100, 20), word(" ", 120, 3), word("CD", 127.5, 20)], 1), "2.5 × sw: joined");
  assert(join([word("AB", 100, 20), word(" ", 120, 3, { size: 20 }), word("CD", 120 + 3 * 3 - 0.01, 20)], 1), "space run of another size: sw = 0.25 em (3 pt), 3 × 3 − 0.01: joined");
  assert(join([word("AB", 100, 20), word(" ", 120, 3, { size: 20 }), word("CD", 120 + 3 * 3 + 0.01, 20)], 2), "… + 0.01: apart");
  assert(join([word("AB", 100, 20), word("CD", 120 - 0.15 * 12, 20)], 1) && join([word("AB", 100, 20), word("CD", 120 - 0.16 * 12, 20)], 2), "overlap: −0.15 em joins, −0.16 em does not");
  assert(join([word("AB", 100, 20), word("CD", 122, 20, { y: 100.5, y2: 100.5 })], 1) && join([word("AB", 100, 20), word("CD", 122, 20, { y: 100.6, y2: 100.6 })], 2), "baseline: 0.5 pt across joins, 0.6 does not");
});

Deno.test("E21.2 what stops a join: a kept part between, size, color, font, clip, mode, angle; the 2,000-character cap", () => {
  const n = (parts, clips) => { const r = M.map(Object.assign(page2(parts), clips ? { clips } : {}), BOOK); assert(r.ok); return r.layers.length; };
  assertEquals(n([word("AB", 100, 20), rect(400, 400, 410, 410), word("CD", 122, 20)]), 3, "a path painted between two words");
  assertEquals(n([word("AB", 100, 20), word("CD", 122, 20, { size: 12.02 })]), 2, "size");
  assertEquals(n([word("AB", 100, 20), word("CD", 122, 20, { size: 12.01 })]), 1, "size within ±0.01");
  assertEquals(n([word("AB", 100, 20), word("CD", 122, 20, { color: "#000001" })]), 2, "color");
  assertEquals(n([word("AB", 100, 20), word("CD", 122, 20, { font: "f2" })]), 2, "font");
  assertEquals(n([word("AB", 100, 20), word("CD", 122, 20, { alpha: 0.5 })]), 2, "alpha");
  assertEquals(n([word("AB", 100, 20), word("CD", 122, 20, { rot: 0.2 })]), 2, "angle over 0.1°");
  const clips = [{ id: 0, d: "M 0 0 L 500 0 L 500 500 L 0 500 Z", rule: "nz", box: [0, 0, 500, 500], rect: true }];
  assertEquals(n([word("AB", 100, 20), word("CD", 122, 20, { clip: [0] })], clips), 2, "clip list");
  // the joined text stays ≤ 2,000 characters (model CAPS.text)
  const long = "X".repeat(300), ws = Array.from({ length: 7 }, (_, i) => word(long, 100 + i * 22, 20));
  const r = M.map(page2(ws), BOOK);
  assertEquals(texts(r).map((s) => s.length), [6 * 300 + 5, 300], "6 words (1,805 characters), then a new line");
});

Deno.test("E21.2 the joined string: one space, never doubled; a rotated (90°) spine line joins; marks see whole lines", () => {
  const one = (parts, b = BOOK) => texts(M.map(page2(parts), b));
  assertEquals(one([word("AB", 100, 20), word(" ", 120, 3), word("CD", 123, 20)]), ["AB CD"], "a space run between: one space");
  assertEquals(one([word("AB ", 100, 20, { trail: 3 }), word(" ", 120, 3), word("CD", 123, 20)]), ["AB CD"], "the word ends with a space: not doubled");
  assertEquals(one([word("AB", 100, 20), word(" CD", 121, 20)]), ["AB CD"], "the word starts with a space: not doubled");
  assertEquals(one([word("AB", 100, 20), word("CD", 120 + 0.05 * 12, 20)]), ["ABCD"], "touching (≤ 0.1 em, no space run): no space");
  assertEquals(one([word("AB", 100, 20), word("CD", 120 + 0.2 * 12, 20)]), ["AB CD"], "over 0.1 em: a space");
  // spine: rot 90 reads top to bottom (x stays, y grows)
  const sp = (str, y, w) => text(445.54, y, w, { str, rot: 90, x2: 445.54, y2: y + w, box: [441.54, y, 449.54, y + w] });
  const r = M.map(page2([sp("TOSKA", 250, 40), sp(" ", 290, 3), sp("FELD", 293, 30)]), BOOK);
  assertEquals(texts(r), ["TOSKA FELD"], "the spine words join along their own direction");
  assertEquals(r.layers[0].rot, 90);
  const m = M.map(page2([word("CALM", 600, 40), word(" ", 640, 3), word("GRIDS", 643, 50)]), Object.assign({}, BOOK, { title: "Calm Grids" }));
  assertEquals([m.layers[0].text, m.layers[0].src, m.summary.src], ["CALM GRIDS", "title", ["title"]], "the title mark sees the whole line");
});

Deno.test("E21.2 members: jobs.text.parts only for a joined line; a joined line 09 cannot hold is baked whole", () => {
  const r = M.map(page2([word("AB", 100, 20), word(" ", 120, 3), word("CD", 123, 20), word("SOLO", 100, 30, { y: 300, y2: 300 })]), BOOK);
  assertEquals(r.jobs.text.map((j) => [j.part, j.parts]), [[0, [0, 2]], [3, undefined]]);
  assert(!("parts" in r.jobs.text[1]), "an unjoined run: no parts key (jobs as before)");
  const b = M.map(page2([word("AB", 100, 20, { hs: 0.8 }), word(" ", 120, 3), word("CD", 123, 20, { hs: 0.8 })]), BOOK);
  assertEquals([b.layers.length, b.summary.baked, b.jobs.bake[0].parts], [1, 1, [0, 2]], "horizontal scale 0.8: one baked picture with both words");
  assertEquals(b.jobs.bake[0].box, [100, 90, 143, 103], "its box: the union of the words");
});

Deno.test("E21.2 hidden: only alpha 0 is counted; earlier drops stay silent; spaces are not hidden; an alphaMax-0 picture is not hidden (R4)", () => {
  const parts = [
    word("AB", 100, 20, { alpha: 0 }),                                   // hidden
    rect(300, 300, 340, 340, { alpha: 0 }),                              // hidden
    rect(300, 400, 340, 440, { fill: null, stroke: "#000000", lw: 2, alpha: 0 }),   // a stroke-only path with CA 0: hidden
    rect(300, 500, 340, 540, { alpha: 0.001 }),                          // not hidden: a layer with opacity 0
    word("CD", 100, 20, { mode: 3, alpha: 0, y: 200, y2: 200 }),        // invisible text: silent, as before
    rect(200, 200, 240, 240, { hidden: true, alpha: 0 }),                // clipped away: silent
    rect(-50, -50, -10, -10, { alpha: 0 }),                              // outside the bleed box: silent
    word(" ", 100, 3, { y: 400, y2: 400 }),                              // a lone space run: dropped, not hidden
    img(500, 100, 600, 200, { rgba: true, alphaMin: 0, alphaMax: 0, ppi: 300 })   // all transparent pixels: kept as a picture
  ];
  const r = M.map(page2(parts), BOOK);
  assertEquals([r.summary.hidden, r.summary.pictures, r.summary.shapes, r.summary.text, r.layers.length], [3, 1, 1, 0, 2]);
  const none = M.map(page2([rect(300, 300, 340, 340)]), BOOK);
  assert(!("hidden" in none.summary), "no hidden part: no hidden key (the summary as before)");
});

Deno.test("E21.2 net order (F2): a text-free run first; a run with text only when none is left and still over 180; plural note", () => {
  // 60 small text items (MCID 1, apart: gaps 15 pt) and 150 small dots (MCID 2): 210 → the dots go, 61 left
  const t60 = Array.from({ length: 60 }, (_, i) => text(20 + (i % 19) * 22, 40 + Math.floor(i / 19) * 16, 7, { str: String(i % 10), mcid: 1 }));
  const r = M.map(page2([...t60, ...dots(150, 20, 300, { mcid: 2 })]), BOOK);
  assert(r.ok, r.error);
  assertEquals([netOf(r), r.layers.length, r.summary.text], [{ code: "net", n: 150, m: 1 }, 61, 60]);
  // 190 small text items (MCID 1) and 15 dots (MCID 2): 205 → the dots (191, still over 180) → then the text run
  const t190 = Array.from({ length: 190 }, (_, i) => text(20 + (i % 19) * 22, 40 + Math.floor(i / 19) * 16, 7, { str: String(i % 10), mcid: 1 }));
  const r2 = M.map(page2([...t190, ...dots(15, 20, 400, { mcid: 2 })]), BOOK);
  assert(r2.ok, r2.error);
  assertEquals([netOf(r2), r2.layers.length, r2.summary.text, r2.summary.baked], [{ code: "net", n: 205, m: 2 }, 2, 0, 0], "2 pictures: the plural note (m 2)");
  assertEquals(r2.jobs.bake.map((b) => b.parts.length), [190, 15], "paint order kept: the text picture first");
});

Deno.test("E21.2 net: a fold cuts a run; the no-MCID fallback (a big part cuts it); title and pictures never joined", () => {
  // MCID 1: 120 dots on the back, then 100 on the front (folds at 441 and 450.08): 2 runs; the back one goes
  const r = M.map(page2([...dots(120, 20, 40, { mcid: 1 }, 60), ...dots(100, 470, 40, { mcid: 1 }, 60)]), BOOK);
  assertEquals([netOf(r), r.layers.length], [{ code: "net", n: 120, m: 1 }, 101]);
  assert(r.jobs.bake[0].box[2] <= 441, `the picture stays on the back: ${r.jobs.bake[0].box}`);
  // no MCID, no form: runs of consecutive small parts; a big rect (over 1 % of the bleed box) cuts them
  const f = M.map(page2([...dots(100, 20, 40), rect(20, 400, 300, 600), ...dots(50, 20, 200), ...dots(60, 470, 40)]), BOOK);
  assertEquals([netOf(f), f.layers.length], [{ code: "net", n: 100, m: 1 }, 112]);
  // a picture and the title in the same MCID cut the run; they stay as they are
  const parts = [...dots(100, 20, 40, { mcid: 1 }), img(200, 300, 230, 330, { mcid: 1, rgba: false, alphaMin: 255, alphaMax: 255, ppi: 300 }), ...dots(100, 20, 400, { mcid: 1 }),
    text(500, 300, 60, { str: "CALM GRIDS", mcid: 1 })];
  const t = M.map(page2(parts), Object.assign({}, BOOK, { title: "Calm Grids" }));
  assertEquals([netOf(t), t.layers.length, t.summary.pictures, t.summary.src], [{ code: "net", n: 100, m: 1 }, 103, 1, ["title"]], "ties: the first painted run");
  assertEquals(t.jobs.bake[0].parts[0], 0);
});

Deno.test("E21.2 net limits: 201 pictures still refused; a net picture stays under 16 MP; the old 201-part case is now joined", () => {
  const pics = Array.from({ length: 201 }, (_, i) => img(20 + (i % 20) * 20, 20 + Math.floor(i / 20) * 20, 30 + (i % 20) * 20, 30 + Math.floor(i / 20) * 20, { rgba: false, alphaMin: 255, alphaMax: 255, ppi: 300, pix: i }));
  assertEquals(M.map(page2(pics), BOOK), { ok: false, error: "caps", reason: "layers", n: 201 });
  // 205 thin full-width lines (1 pt tall, small) on an 8.5 × 11 / 176 cover: one run across both folds → one picture
  const G = K.geo.geo(B176.fmt), W = G.W / PT, H = G.H / PT;
  const lines = Array.from({ length: 205 }, (_, i) => rect(0, 2 + i * 3.9, W, 3 + i * 3.9, { mcid: 1, fill: i % 2 ? "#123456" : "#654321" }));
  const r = M.map(page2(lines, W, H), B176);
  assert(r.ok, r.error);
  const img0 = r.layers.find((l) => l.id === r.jobs.bake[0].id);
  assertEquals(netOf(r), { code: "net", n: 205, m: 1 });
  assert(img0.natW * img0.natH <= 16000000 && img0.natW <= 12000 && img0.natH <= 12000, `${img0.natW} × ${img0.natH} = ${img0.natW * img0.natH}`);
});

Deno.test("E21.2 net: a path's split groups stay together and their reader parts are listed once in the bake job", () => {
  // 20 curves of one style in MCID 5 → 2 free shapes (pathSplit) sharing parts 0..19; then 199 dots in MCID 5: 201 items
  const curves = Array.from({ length: 20 }, (_, i) => Object.assign(rect(0, 0, 1, 1), { d: `M ${20 + i * 10} 20 C ${22 + i * 10} 18 ${24 + i * 10} 22 ${26 + i * 10} 20 Z`, mcid: 5, box: [20 + i * 10, 18, 26 + i * 10, 22] }));
  const r = M.map(page([...curves, ...dots(199, 20, 40, { mcid: 5 })]), BOOK);
  assert(r.ok, r.error);
  assertEquals([netOf(r), r.layers.length], [{ code: "net", n: 201, m: 1 }, 1]);
  const ps = r.jobs.bake[0].parts;
  assertEquals([ps.length, new Set(ps).size, ps[0], ps[ps.length - 1]], [219, 219, 0, 218], "each reader part once, in paint order");
});

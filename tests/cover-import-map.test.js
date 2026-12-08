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

Deno.test("refusals: the reader's errors pass on; wrong trim names both trims; no bleed; empty", () => {
  assertEquals(run("neg-2pages.pdf"), { ok: false, error: "pages", pages: 2 });
  assertEquals(run("neg-broken.pdf"), { ok: false, error: "broken" });
  assertEquals(run("neg-not-pdf.pdf"), { ok: false, error: "notPdf" });
  assertEquals(M.map(null, BOOK), { ok: false, error: "broken" });
  for (const e of ["bytes", "ops", "parts", "side", "cancel"]) assertEquals(M.map({ ok: false, error: e }, BOOK), { ok: false, error: e });
  assertEquals(run("neg-5.5x8.5.pdf"), { ok: false, error: "trim", pdf: "5.5 × 8.5", book: "6 × 9" }, "a KDP trim by its name");
  assertEquals(run("neg-trim-6.3x9.3.pdf"), { ok: false, error: "trim", pdf: "6.30 × 9.30", book: "6 × 9" }, "not a KDP trim: 2 decimals (and its bigger page is not taken for crop marks)");
  assertEquals(run("neg-no-bleed.pdf"), { ok: false, error: "bleed" });
  assertEquals(run("neg-unequal-margins.pdf").error, "trim", "unequal margins: no cut, the normal size checks");
  assertEquals(run("neg-empty.pdf"), { ok: false, error: "empty" });
  assertEquals(run("A.pdf", book({ trim: "5.5x8.5" })), { ok: false, error: "trim", pdf: "6 × 9", book: "5.5 × 8.5" }, "the book's trim differs");
  assertEquals(run("neg-5.5x8.5.pdf", book({ trim: "5.5x8.5" })).ok, true, "the same PDF on a 5.5 × 8.5 book");
  assertEquals(M.map(page([rect(0, 0, 10, 10)], 612 + 432 + 9.08, 648), BOOK), { ok: false, error: "bleed" }, "a 6 × 9 height without bleed, any width");
  assertEquals(M.map(page([rect(0, 0, 10, 10)], 432 * 2 + 18 + 2000, H6), BOOK).error, "trim", "a spine wider than 828 pages");
  assertEquals(M.map(page([rect(0, 0, 10, 10)], 432 * 2 + 18 - 5, H6), BOOK).error, "trim", "a negative spine");
  assertEquals(M.map(page([text(10, 10, 20, { mode: 3 })]), BOOK), { ok: false, error: "empty" }, "only invisible text: nothing to import");
});

Deno.test("the caps: 201 parts → 201 layers refused; 200 pass; model.fits 512 KB", () => {
  const many = (n) => page(Array.from({ length: n }, (_, i) => rect(20 + (i % 20) * 20, 20 + Math.floor(i / 20) * 20, 30 + (i % 20) * 20, 30 + Math.floor(i / 20) * 20, { mcid: i })));
  assertEquals(M.map(many(201), BOOK), { ok: false, error: "caps", reason: "layers", n: 201 });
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
    swaps: ["Splittest Serif Condensed Bold → Playfair Display Bold."], src: [] }, "Part 4: the swap list (no measure: the first serif); no book words, no marks");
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
  // a page 40 pt bigger each way (706 pt high: no KDP height) with no marks outside its bleed box is not cut
  const bigBg = page([rect(0, 0, W6 + 40, H6 + 40, { fill: "#FFFFFF" }), rect(100, 100, 200, 200)], W6 + 40, H6 + 40);
  assertEquals(M.map(bigBg, BOOK).error, "trim");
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

Deno.test("sizeCheck: cut and spine in pt", () => {
  assertEquals(M.sizeCheck(FIX["A.pdf"].page, BOOK.fmt, FIX["A.pdf"].parts), { cut: [0, 0], spine: W6 - 864 - 18 });
  const m = M.sizeCheck(FIX["A-marks.pdf"].page, BOOK.fmt, FIX["A-marks.pdf"].parts);
  assertEquals(m.cut, [27, 27]);
  assert(near(m.spine, 9.08, 1e-6));
  assert(near(M.sizeCheck(FIX["A-spine120.pdf"].page, BOOK.fmt, []).spine, 19.457, 1e-6));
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

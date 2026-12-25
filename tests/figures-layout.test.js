// deno test --allow-read tests/figures-layout.test.js   (from the repo root)
// v4 Create image, Part 3a: where everything in a figure goes (js/figures/layout.js) and the icons (icons.js).
// 11 types x 4 styles x 6 trims, and the narrow Kindle picture, with short, long, worst, empty and foreign labels.
// The widths are the real ones of the book fonts (tests/fixtures/font-widths.json, made by tools/figure-widths.mjs).
// The browser proves the same widths and the SVG: tests/browser/figures/t-widths.mjs and t-svg.mjs.
import { assert, assertEquals } from "jsr:@std/assert@1";
import "../js/format-rules.js";
import "../js/format/files.js";
import "../js/shared/figures.js";
import "../js/shared/md-grammar.js";
import "../js/figures/icons.js";
import "../js/figures/layout.js";
import "./fixtures/figure-sheet.js";
import { FONT_DATA, FONTS, STYLES } from "./lib/figure-fonts.js";
import { EMPTY, LABELS, types } from "./fixtures/figure-cases.js";

const L = globalThis.kdpFigureLayout, F = globalThis.kdpFigures, S = globalThis.figureSheet, R = globalThis.kdpFormatRules;
const TRIMS = R.TRIMS;                       // the app's own list, so a trim can never be missing here
const PLACES = [...TRIMS, "narrow"];
const worst = (_i, max) => "W".repeat(max);
const draw = (f, place, style) => L.layout(f, place === "narrow" ? { mode: "narrow", fonts: FONTS[style] } : { mode: "print", ...L.page(place), fonts: FONTS[style] });
const fig = (type, items) => ({ v: 1, kind: "drawing", type, items, caption: "", alt: "" });

/** The labels of a figure in reading order, as the layout numbers them. Each one with curly quotes (Part 8b). */
function texts(f) {
  const v = f.items, c = globalThis.kdpMdGrammar.curl;
  if (f.type === "comparison") return v.flat().map(c);
  if (f.type === "timeline") return v.map((x) => c(x.when) + c(x.label));
  if (f.type === "tree") return v.flatMap((x) => [x.label, ...x.children].map(c));
  if (f.type === "numbers") return v.map((x) => c(x.value) + c(x.label));
  if (f.type === "icons") return v.map((x) => c(x.label));
  if (f.type === "bars") return v.bars.map((x) => c(x.label) + F.valueText(x.value, c(`0${v.unit}`).slice(1)));
  return v.map(c);
}
const bare = (s) => s.replace(/\s+/g, "");
const sorted = (s) => [...bare(s)].sort().join("");

const hit = (a, b, e) => a.x < b.x + b.w - e && b.x < a.x + a.w - e && a.y < b.y + b.h - e && b.y < a.y + a.h - e;
const within = (a, b, e) => a.x >= b.x - e && a.y >= b.y - e && a.x + a.w <= b.x + b.w + e && a.y + a.h <= b.y + b.h + e;
/** Does the piece of line p to q go through the rectangle? (Liang and Barsky) */
function through(p, q, r) {
  let a = 0, b = 1;
  for (const [d, lo, hi, s] of [[q[0] - p[0], r.x, r.x + r.w, p[0]], [q[1] - p[1], r.y, r.y + r.h, p[1]]]) {
    if (Math.abs(d) < 1e-9) { if (s <= lo || s >= hi) return false; continue; }
    const [t0, t1] = [(lo - s) / d, (hi - s) / d].sort((x, y) => x - y);
    a = Math.max(a, t0); b = Math.min(b, t1);
    if (a >= b) return false;
  }
  return true;
}
const KEYS = { rect: "fill,h,ink,r,sw,t,w,x,y", line: "ink,pts,sw,t", polygon: "fill,ink,pts,sw,t", circle: "fill,ink,r,sw,t,x,y", icon: "fill,paths,s,t,x,y", text: "anchor,bold,entry,size,t,text,w,x,y" };

/** Everything that must be true of every drawing, also one that does not fit. A list of what is wrong. */
function problems(f, d) {
  const out = [], bad = (what, x) => out.push(`${what}: ${JSON.stringify(x).slice(0, 140)}`);
  const M = L.MODES[d.mode], page = { x: 0, y: 0, w: d.w, h: d.h };
  if (!(d.w > 0 && d.h > 0)) bad("no size", [d.w, d.h]);
  const T = d.shapes.filter((x) => x.t === "text").map((x) => ({ ...x, base: x.y, x0: x.x,
    x: x.anchor === "middle" ? x.x - x.w / 2 : x.x, y: x.y - 0.76 * x.size, h: 0.98 * x.size }));   // from the top of a capital to the foot of a g
  for (const x of d.shapes) {
    if (Object.keys(x).sort().join() !== KEYS[x.t]) bad("other keys", x);
    for (const v of Object.values(x).flat(2)) if (typeof v === "number" && !Number.isFinite(v)) bad("not a number", x);
    for (const k of ["fill", "ink"]) if (x[k] !== undefined && x[k] !== null && x[k] !== 0 && !(x[k] >= 10 && x[k] <= 100)) bad("a gray under 10%", x);
    if (x.ink !== undefined && x.ink !== null && !(x.sw >= 0.75)) bad("a line under 0.75", x);
    const e = x.ink === null || !x.sw ? 0 : x.sw / 2;
    const box = x.pts ? { x: Math.min(...x.pts.map((p) => p[0])), y: Math.min(...x.pts.map((p) => p[1])), w: 0, h: 0, x2: Math.max(...x.pts.map((p) => p[0])), y2: Math.max(...x.pts.map((p) => p[1])) }
      : x.t === "circle" ? { x: x.x - x.r, y: x.y - x.r, x2: x.x + x.r, y2: x.y + x.r } : x.t === "icon" ? { x: x.x, y: x.y, x2: x.x + x.s, y2: x.y + x.s } : x.t === "rect" ? { x: x.x, y: x.y, x2: x.x + x.w, y2: x.y + x.h } : null;
    // An axis of a matrix is 1.5 lines thick, so its edge may pass by a quarter of a line.
    if (box && (box.x - e < -0.5 || box.y - e < -0.5 || box.x2 + e > d.w + 0.5 || box.y2 + e > d.h + 0.5)) bad("out of the drawing", x);
  }
  for (const t of T) {
    if (t.size < M.sizes.at(-1)) bad("text under its floor", t);
    if (!within(t, page, 0.01)) bad("text out of the drawing", t);
    const b = d.boxes.find((x) => x.entry === t.entry);
    const key = f.type === "venn" && /^\d$/.test(t.text);
    if (!b) bad("no box", t);
    else if (!key && !within(t, b, 0.01)) bad("text out of its box", { t: t.text, x: t.x, w: t.w, b });
    if (d.shapes.some((x) => x.t === "line" && x.pts.slice(1).some((p, i) => through(x.pts[i], p, t)))) bad("a line through text", t);
    if (d.shapes.some((x) => x.t === "polygon" && x.ink !== null && x.pts.some((p, i) => through(p, x.pts[(i + 1) % x.pts.length], t)))) bad("an outline through text", t);
    if (d.shapes.some((x) => x.t === "polygon" && x.fill === 70 && x.pts.some((p, i) => through(p, x.pts[(i + 1) % x.pts.length], t)))) bad("an arrow on text", t);
    if (d.shapes.some((x) => x.t === "rect" && x.fill === 70 && hit(x, t, 0))) bad("a bar on text", t);
    if (d.shapes.some((x) => x.t === "icon" && hit({ x: x.x, y: x.y, w: x.s, h: x.s }, t, 0))) bad("an icon on text", t);
    if (f.type !== "venn" && d.shapes.some((x) => x.t === "circle" && hit({ x: x.x - x.r, y: x.y - x.r, w: 2 * x.r, h: 2 * x.r }, t, 0))) bad("a dot on text", t);
  }
  T.forEach((a, i) => T.slice(i + 1).forEach((b) => { if (hit(a, b, 0.01)) bad("text on text", [a.text, b.text]); }));
  d.boxes.forEach((a, i) => d.boxes.slice(i + 1).forEach((b) => { if (hit(a, b, 0.01)) bad("box on box", [a, b]); }));
  if (["steps", "cycle", "tree"].includes(f.type)) for (const x of d.shapes.filter((q) => q.t === "line" || (q.t === "polygon" && q.fill === 70))) for (const b of d.boxes) {
    if (x.pts.slice(1).some((p, i) => through(x.pts[i], p, { x: b.x + 0.01, y: b.y + 0.01, w: b.w - 0.02, h: b.h - 0.02 }))) bad("a line or an arrow through a box", b);
  }
  if (f.type === "venn") {
    const big = d.shapes.filter((x) => x.t === "circle" && x.ink !== null);
    for (const t of T) {
      if (big.every((c) => t.y > c.y + c.r)) continue;                       // the list under the circles
      const i = t.entry, far = (c) => Math.hypot(Math.max(Math.abs(t.x - c.x), Math.abs(t.x + t.w - c.x)), Math.max(Math.abs(t.y - c.y), Math.abs(t.y + t.h - c.y)));
      const near = (c) => Math.hypot(Math.max(0, t.x - c.x, c.x - t.x - t.w), Math.max(0, t.y - c.y, c.y - t.y - t.h));
      if (far(big[i]) > big[i].r || big.some((c, j) => j !== i && near(c) < c.r)) bad("text not in its own part of the circle", t.text);
    }
  }
  // Nothing is cut or hidden: every character of every label is there, in its own entry.
  const want = texts(f), n = want.length;
  want.forEach((w, i) => {
    const got = T.filter((t) => t.entry === i && !(f.type === "venn" && t.text === String(i + 1) && w !== t.text)).map((t) => t.text).join("");
    if (sorted(got) !== sorted(w)) bad("the words are not all there", { i, w, got });
  });
  if (d.boxes.length !== n) bad("not one box for each label", [d.boxes.length, n]);
  if (d.shapes.filter((x) => x.t === "icon").length !== (f.type === "icons" ? n : 0)) bad("icons", n);
  return out;
}

const all = (label) => Object.values(types(label));
const fewest = (label) => Object.entries(EMPTY).map(([type, items]) => {
  let i = 0;
  const fill = (v, k) => (typeof v === "string" ? label(i++, k === "when" ? 24 : k === "value" || k === "unit" ? 12 : 80)
    : Array.isArray(v) ? v.map((x) => fill(x, k)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([q, x]) => [q, q === "icon" ? "" : fill(x, q)])) : v);
  return fig(type, fill(items, ""));
});
const SETS = { real: LABELS.real, "long real": S.longReal, worst, "wide words": LABELS.longest, emoji: LABELS.emoji, code: LABELS.code, arabic: LABELS.arabic, marks: LABELS.marks, cjk: LABELS.cjk };

/* ── Every drawing ── */

for (const [name, label] of Object.entries(SETS)) {
  Deno.test(`every type, 4 styles, 6 trims and narrow, most and fewest entries: ${name} labels`, () => {
    let n = 0;
    for (const f of [...all(label), ...fewest(label)]) for (const style of STYLES) for (const place of PLACES) {
      const d = draw(f, place, style);
      if (f.type === "comparison" && place === "narrow") { assertEquals(d, null); continue; }
      assertEquals(problems(f, d), [], `${f.type} ${place} ${style} ${name}`);
      n++;
    }
    assertEquals(n, 2 * (11 * 4 * PLACES.length - 4));
  });
}

Deno.test("Start empty: every type with no words still draws its boxes, and it is small", () => {
  for (const [type, items] of Object.entries(EMPTY)) for (const style of STYLES) for (const place of PLACES) {
    const f = fig(type, items), d = draw(f, place, style);
    if (!d) continue;
    assertEquals(problems(f, d), [], `${type} ${place}`);
    assertEquals([d.room, d.fits, d.broken, d.size], ["half", true, false, L.MODES[d.mode].sizes[0]], `${type} ${place}`);
    if (type !== "venn") assert(d.boxes.every((b) => b.w > 10 && b.h > 8), `${type} ${place}: there is a place for the words`);   // a Venn's place is its circle
  }
});

Deno.test("the same input gives the same output, and the figure is not changed", () => {
  for (const f of all(S.longReal)) for (const place of ["5x8", "narrow"]) {
    const before = JSON.stringify(f), a = draw(f, place, "modern");
    Object.freeze(f); Object.freeze(f.items);
    assertEquals(draw(f, place, "modern"), a);
    assertEquals(JSON.stringify(f), before);
  }
});

/* ── The heights (owner Q5) ── */

Deno.test("long real: 8 mixes of 80-character sentences stay in one full page (5 x 8) and in 576 units", () => {
  const full = L.page("5x8").height - L.CAPTION;
  assertEquals([L.page("5x8"), full, L.NARROW], [{ width: 270, height: 468 }, 412, { width: 360, height: 576 }]);
  for (let k = 0; k < 8; k++) for (const f of all((i, max) => S.longReal(i * (k % 2 ? 5 : 1) + k, max))) for (const style of STYLES) {
    const p = draw(f, "5x8", style), n = draw(f, "narrow", style), at = `${f.type} ${style} ${k}`;
    assert(p.fits && p.h <= full && !p.broken, `${at}: print ${p.h}`);
    if (n) assert(n.fits && n.h <= 576 && !n.broken, `${at}: narrow ${n.h}`);
  }
});

// EXCEPTIONS, named: 80 wide letters with no space ("worst") at the full number of entries. Nothing is cut and nothing
// overlaps (tested above), but these are taller than the page or the picture may be. No floor, cap or limit was lowered.
// The tallest of the 4 styles, in pt (print, 5 x 8, at most 412) and in units (narrow, at most 576).
const TOO_TALL = {
  print: { comparison: 667, tree: 463 },
  narrow: { steps: 768, cycle: 677, timeline: 1097, tree: 1146, bars: 751 }
};
Deno.test("worst: the types that do not fit are these, with these heights, and no other", () => {
  const got = { print: {}, narrow: {} };
  for (const f of all(worst)) for (const mode of ["print", "narrow"]) for (const style of STYLES) {
    const d = draw(f, mode === "print" ? "5x8" : "narrow", style);
    if (!d) continue;
    assertEquals(d.fits, d.h <= (mode === "print" ? 412 : 576));
    if (!d.fits) got[mode][f.type] = Math.max(got[mode][f.type] || 0, Math.round(d.h));
  }
  assertEquals(got, TOO_TALL);
});

Deno.test("the order: rows wrap first, then the type gets smaller, then the figure may pass half a page", () => {
  const steps = (n, text) => draw(fig("steps", Array(n).fill(text)), "5x8", "modern");
  const rows = (d) => new Set(d.boxes.map((b) => b.y)).size;
  assertEquals([rows(steps(3, "Plan one small block")), steps(3, "Plan one small block").size], [1, 9]);
  assertEquals([rows(steps(8, "Plan one small block")) > 1, steps(8, "Plan one small block").size], [true, 9]);
  // 4 in a row would need a smaller type here: more rows keep 9 pt.
  assertEquals([rows(steps(4, "Comfortable progress")), steps(4, "Comfortable progress").size], [2, 9]);
  for (const f of [...all(LABELS.real), ...all(S.longReal), ...all(worst)]) for (const style of STYLES) for (const trim of TRIMS) {
    const d = draw(f, trim, style), H = L.page(trim).height;
    if (d.room === "half") assert(d.h <= H / 2 + 0.001);
    else assertEquals([d.size, d.room], [7, d.h <= H - 56 ? "page" : "over"], `${f.type} ${trim}: only the smallest type passes half a page`);
  }
});

Deno.test("the printed sizes are 9 to 7 pt on the large trims too, not 1.1 times that", () => {
  assertEquals(L.MODES.print.sizes, [9, 8.5, 8, 7.5, 7]);
  assertEquals(L.MODES.narrow.sizes, [16, 15, 14]);
  assertEquals(draw(fig("steps", ["a", "b"]), "8.5x11", "modern").shapes.find((x) => x.t === "text").size, 9);
  for (const t of TRIMS) { const { w } = R.trimSize(t), m = R.layout(t).margin; assertEquals(L.page(t).width, Math.round((w - m.inside - m.outside) * 72000) / 1000); }
});

/* ── The types ── */

Deno.test("narrow: Steps, Cycle and Timeline go down the page, Tree is an indented list, the rest keep their shape", () => {
  const F1 = types(LABELS.real), down = (d) => d.boxes.every((b, i) => !i || b.y >= d.boxes[i - 1].y + d.boxes[i - 1].h - 0.01);
  for (const t of ["steps", "cycle", "timeline", "tree"]) assert(down(draw(F1[t], "narrow", "modern")), t);
  const tree = draw(F1.tree, "narrow", "modern"), xs = [...new Set(tree.boxes.map((b) => b.x))];
  assertEquals([xs.length, tree.boxes[0].x < tree.boxes[1].x, tree.boxes[7].x === tree.boxes[0].x], [2, true, true]);
  assertEquals(new Set(draw(F1.matrix, "narrow", "modern").boxes.map((b) => b.x)).size, 2);
  assertEquals(draw(F1.venn, "narrow", "modern").shapes.filter((x) => x.t === "circle" && x.ink !== null).length, 3);
  assertEquals(draw(F1.pyramid, "narrow", "modern").shapes.filter((x) => x.t === "polygon" && x.ink !== null).length, 1);
});

Deno.test("Icon list and the Timeline down the page: in the middle with short words, the full width with long ones", () => {
  const icons = (labels) => fig("icons", labels.map((label) => ({ icon: "", label })));
  const time = (whens, labels) => fig("timeline", labels.map((label, i) => ({ when: whens[i % whens.length], label })));
  const short = ["Sleep", "Walk to work", "Read", "Call a friend", "Cook", "Rest"], long = S.LONG.slice(0, 6);
  const cases = [["icons", icons], ["times beside", (v) => time(["Day 1", "Day 30"], v)], ["times above", (v) => time(["The first week at home"], v)], ["no times", (v) => time([""], v)]];
  for (const [name, make] of cases) for (const style of STYLES) for (const place of PLACES) {
    const at = `${name} ${place} ${style}`;
    for (const words of [short, long]) {
      const d = draw(make(words), place, style), e = L.MODES[d.mode].line / 2;
      const T = d.shapes.filter((x) => x.t === "text"), marks = d.shapes.filter((x) => x.t === "icon" || x.t === "circle");
      // One column of icons, one line of dots, and the words of each kind start under each other.
      assertEquals([marks.length, new Set(marks.map((m) => m.x)).size], [6, 1], at);
      assertEquals(new Set(T.filter((t) => !t.bold).map((t) => t.x)).size, 1, at);
      const left = Math.min(...marks.map((m) => (m.t === "icon" ? m.x : m.x - m.r)), ...T.map((t) => t.x)), right = d.w - Math.max(...T.map((t) => t.x + t.w));
      // On a wide page a sentence of 80 characters can stand on one line. Then it is short too.
      const wraps = T.filter((t) => !t.bold).length > 6;
      if (words === short || place === "5x8" || place === "narrow") assertEquals(wraps, words === long, at);
      if (!wraps) {
        if (words === short) assert(left > 0.1 * d.w, `${at}: ${left} at the left`);
        assert(Math.abs(left - right) <= 0.021 * d.w, `${at}: ${left} at the left, ${right} at the right`);   // the 2% room of a line
      } else {
        assert(Math.abs(left - e) < 0.01, `${at}: long words start at the left edge, ${left}`);
        assert(d.boxes.every((b) => Math.abs(b.x + b.w - (d.w - e)) < 0.01), `${at}: and may use the full width`);
      }
    }
  }
});

Deno.test("bars: they start at zero, all zero divides by nothing, and 0 stands beside 1,000,000,000", () => {
  const chart = (values, label = "A", unit = "") => fig("bars", { unit, bars: values.map((value) => ({ label, value })) });
  const long = S.LONG[0];
  for (const place of PLACES) for (const label of ["A", long]) {
    const of = (d) => d.shapes.filter((x) => x.t === "rect" && x.fill === 70);
    assertEquals(of(draw(chart([0, 0, 0], label), place, "modern")), []);
    const d = draw(chart([0, 1e9, 12.5, 5e8], label), place, "modern"), b = of(d);
    assertEquals(b.length, 3);                                              // 0 has no bar
    const up = b[0].w === b[2].w, len = b.map((x) => (up ? x.h : x.w));
    assert(Math.abs(len[2] / len[0] - 0.5) < 0.001, "half the value, half the bar");
    assertEquals(len[1], 0.75);                                             // too small to see: as thin as a line may be
    assertEquals(new Set(b.map((x) => (up ? Math.round((x.y + x.h) * 100) : x.x))).size, 1);   // one line at zero
    const axis = d.shapes.filter((x) => x.t === "line").at(-1).pts;
    assert(Math.abs(up ? axis[0][1] - b[0].y - b[0].h : axis[0][0] - b[0].x) < 0.01, "and the axis is on it");
    const words = d.shapes.filter((x) => x.t === "text" && x.bold).map((x) => x.text);
    assertEquals(words, ["0", "1,000,000,000", "12.5", "500,000,000"]);
  }
});

Deno.test("Venn: the overlaps are solid shapes of their own, and long words go in a list with numbers", () => {
  const f = types(S.longReal).venn, inside = draw(f, "5x8", "modern"), key = draw(f, "narrow", "modern");
  assertEquals(inside.shapes.filter((x) => x.t === "polygon").map((x) => x.fill), [12, 12, 12, 30]);
  assertEquals(draw(fig("venn", ["a", "b"]), "5x8", "modern").shapes.filter((x) => x.t === "polygon").map((x) => x.fill), [12]);
  assertEquals(inside.shapes.filter((x) => /^\d$/.test(x.text)).length, 0);
  assertEquals(key.shapes.filter((x) => /^\d$/.test(x.text)).map((x) => x.text).join(""), "123123");   // in the circles, then in the list
});

Deno.test("a long word breaks inside its box: after - or /, then between characters, never inside an emoji", () => {
  const lines = (label) => draw(fig("pyramid", [label, "a"]), "narrow", "modern").shapes.filter((x) => x.t === "text" && x.entry === 0).map((x) => x.text);
  assert(lines("self-improvement/self-measurement-self-determination")[0].match(/[-/]$/));
  const family = "👩‍👩‍👧‍👦".repeat(12);
  assertEquals(lines(family).join(""), family);
  assert(lines(family).every((x) => x.length % "👩‍👩‍👧‍👦".length === 0));
  assertEquals(draw(fig("steps", ["W".repeat(80), "a"]), "5x8", "modern").broken, true);
  assertEquals(draw(fig("steps", [S.LONG[0], "a"]), "5x8", "modern").broken, false);
});

/* ── Wrong input ── */

Deno.test("no figure, an unknown type and names of Object give null; a missing font character has a width", () => {
  for (const f of [null, undefined, fig("pie", []), fig("constructor", []), fig("__proto__", []), fig("toString", [])]) assertEquals(draw(f, "5x8", "modern"), null);
  const face = FONTS.modern.regular;
  assertEquals([face.advance(0x627), face.advance(0x1F468), face.advance(0x8A08)], [null, null, null]);
  assert(L.measure("خطط", face) >= 3 && L.measure("👍", face) >= 1.25);
  assertEquals(L.measure("\u200D\uFE0F", face), 0);                          // joiners take no place
});

/* ── Curly quotes (Part 8b) ── */

Deno.test("curly quotes: every label, value, time, unit and cell, each one a paragraph of its own; the figure keeps them as typed", () => {
  const Q = `Don't say "no"`, C = "Don\u2019t say \u201Cno\u201D", H = `5'10"`;
  const got = (f, place = "5x8") => {
    const d = draw(f, place, "classic"), by = new Map();
    for (const t of d.shapes.filter((x) => x.t === "text")) by.set(t.entry, [...(by.get(t.entry) || []), t.text]);
    return [...by.keys()].sort((a, b) => a - b).map((k) => by.get(k).join(" "));
  };
  for (const place of ["5x8", "8.5x11", "narrow"]) {
    assertEquals(got(fig("steps", [Q, H, `"open`, `close"`]), place), [C, H, "\u201Copen", "close\u201C"], place);   // a mark never pairs with one of another label
    assertEquals(got(fig("timeline", [{ when: "The '90s", label: Q }, { when: H, label: H }]), place).map((s) => s.replace(/\s+/g, "")),
      ["The\u201890s" + C, H + H].map((s) => s.replace(/\s+/g, "")), place);
    assertEquals(got(fig("tree", [{ label: Q, children: [H, Q] }]), place), [C, H, C], place);
    assertEquals(got(fig("numbers", [{ value: H, label: Q }]), place), [`${H} ${C}`], place);
    assertEquals(got(fig("icons", [{ icon: "", label: Q }, { icon: "'", label: H }]), place), [C, H], place);
  }
  assertEquals(got(fig("comparison", [["Say", "Don't"], [Q, H]])), ["Say", "Don\u2019t", C, H]);
  // A unit is read after a digit: inches stay straight, a word gets its apostrophe.
  const bars = (unit) => got(fig("bars", { unit, bars: [{ label: "A", value: 12 }, { label: "B", value: 5 }] }));
  assertEquals([bars(`"`), bars("days'")], [[`12 " A`, `5 " B`], ["12 days\u2019 A", "5 days\u2019 B"]]);
  const f = fig("steps", [Q, H]), before = JSON.stringify(f);
  Object.freeze(f); Object.freeze(f.items);
  draw(f, "5x8", "classic");
  assertEquals(JSON.stringify(f), before);
});

/* ── Icons ── */

Deno.test("icons: 09's set by name; an unknown, empty or hostile name, or no set at all, gives the dot", async () => {
  const I = globalThis.kdpFigureIcons;
  assertEquals([I.ready(), I.get("alarm").dot, I.get("alarm").paths], [false, true, I.DOT]);   // the set is not loaded yet
  await import("../js/cover/icon-set.js");
  assertEquals([I.ready(), I.get("alarm").dot, I.get("alarm").paths.length > 0], [true, false, true]);
  for (const n of ["", "not-an-icon", "constructor", "__proto__", "ALARM", " alarm", "../alarm", null, undefined, 5, {}]) assertEquals(I.get(n), { paths: I.DOT, dot: true }, String(n));
  // Every path of the set is path data only: nothing else reaches the drawing.
  for (const [name] of globalThis.kdpCover.iconSet.rows) for (const p of I.get(name).paths) assert(/^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]+$/.test(p), name);
});

/* ── The width fixture ── */

Deno.test("the width fixture is of the font files js/format/files.js pins", () => {
  const { FONTS: files, STYLE_FAMILIES } = globalThis.kdpFormatFiles;
  assertEquals(STYLES, R.STYLES);
  for (const s of STYLES) for (const [key, face] of [["regular", "400Regular"], ["bold", "700Bold"]]) {
    const f = files[STYLE_FAMILIES[s][0]].find((x) => x.face === face);
    assertEquals([FONT_DATA[s][key].sri, f.path.endsWith(FONT_DATA[s][key].file.split("/").at(-1))], [f.sri, true], `${s} ${key}: node tools/figure-widths.mjs`);
  }
});

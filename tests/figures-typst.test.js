// deno test --allow-read tests/figures-typst.test.js   (from the repo root)
// v4 Create image, Part 3b: a figure as Typst source (js/figures/paint-typst.js, kdpFigureTypst).
// 11 types x 4 styles x 6 trims, and hostile labels. What the real engine makes of it, and the PDF's bytes:
// tests/browser/figures/t-pdf.mjs.
import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import "../js/format-rules.js";
import "../js/shared/figures.js";
import "../js/shared/md-grammar.js";
import "../js/format/md2typst.js";
import "../js/cover/shapes.js";
import "../js/cover/icon-set.js";
import "../js/figures/icons.js";
import "../js/figures/layout.js";
import "../js/figures/paint-typst.js";
import { LABELS, types } from "./fixtures/figure-cases.js";
import "./fixtures/figure-sheet.js";
import { FONTS, STYLES } from "./lib/figure-fonts.js";

const { kdpFigureTypst: T, kdpFigureLayout: L, kdpFigures: F, kdpFormatTypst: M, kdpFormatRules: R } = globalThis;
const TRIMS = ["5x8", "5.25x8", "5.5x8.5", "6x9", "8x10", "8.5x11"];
const draw = (f, style = "modern", trim = "5x8") => L.layout(f, { mode: "print", ...L.page(trim), fonts: FONTS[style] });
const texts = (d) => d.shapes.filter((x) => x.t === "text");

/** The source with every string literal taken out, and the literals, read as Typst reads them. */
function split(src) {
  const strings = [];
  const code = src.replace(/"((?:[^"\\]|\\.)*)"/g, (_, s) => { strings.push(s.replace(/\\(.)/g, (_, c) => (c === "n" ? "\n" : c))); return "§"; });
  return { code, strings };
}
// All the code there may be around the strings: our own words, numbers and marks.
const WORDS = new Set(("figure kind image supplement none numbering outlined false true alt set par justify first line indent hanging spacing leading 0pt text font fallback hyphenate " +
  "style weight fill luma size top bottom edge number type auto tracking baseline lang dir ltr stretch ligatures kerning features overhang slashed zero let mark x y it place left dx dy label side s box width " +
  "height align center block breakable rect radius stroke paint thickness join circle curve move cubic quad close mode rule above below pt if else inset outset clip smartquote enabled").split(" "));

Deno.test("11 types x 4 styles x 6 trims: every line of text once, in order, and only our own code around it", () => {
  let n = 0;
  for (const [set, figs] of [["real", Object.values(types(LABELS.real))], ["long real", Object.values(types(globalThis.figureSheet.longReal))]]) {
    for (const style of STYLES) for (const trim of TRIMS) for (const raw of figs) {
      const f = F.check(raw).figure, d = draw(f, style, trim), src = T.source(d, { style, alt: f.alt });
      const { code, strings } = split(src), at = `${set} ${f.type} ${style} ${trim}`;
      n++;
      assertEquals(T.source(draw(f, style, trim), { style, alt: f.alt }), src, `${at}: the same source twice`);
      assertEquals(strings.filter((s) => s === f.alt).length >= 1, true, `${at}: the alt text`);
      const want = texts(d).map((x) => x.text), body = strings.slice(strings.indexOf(f.alt) + 1);
      assertEquals(body.filter((s) => want.includes(s)), want, `${at}: the lines`);
      for (const w of code.match(/[A-Za-z][A-Za-z0-9]*/g)) assert(WORDS.has(w), `${at}: "${w}" is not our code`);
      assert(!/NaN|undefined|null|Infinity|e-\d/.test(code), at);
      for (const m of code.matchAll(/luma\((\d+)%\)/g)) assert(["0", "30", "70", "88", "100"].includes(m[1]), `${at}: luma ${m[1]}`);
    }
  }
  assertEquals(n, 2 * 4 * 6 * 11);
});

Deno.test("one shape of the layout is one mark in the source; an icon is one filled curve for each of its paths", () => {
  for (const raw of Object.values(types(LABELS.real)).concat(globalThis.figureSheet.NORMAL)) {
    const d = draw(F.check(raw).figure), src = T.source(d, { style: "modern", alt: "x" });
    const count = (re) => (src.match(re) || []).length;
    const by = (t) => d.shapes.filter((x) => x.t === t);
    assertEquals(count(/^\s*label\(/gm), by("text").length, d.type);
    assertEquals(count(/\brect\(/g), by("rect").length, d.type);
    assertEquals(count(/\bcircle\(/g), by("circle").length, d.type);
    const icons = by("icon").flatMap((x) => x.paths).length;
    assertEquals(count(/\bcurve\(/g), by("line").length + by("polygon").length + icons, d.type);
    assertEquals(count(/fill-rule: "non-zero", stroke: none/g), icons, d.type);
  }
});

Deno.test("no picture, no SVG, nothing see-through, and no colour but gray", () => {
  for (const f of globalThis.figureSheet.NORMAL) {
    const src = T.source(draw(f), { style: "modern", alt: f.alt });
    assert(!/image\(|\.svg|rgb\(|cmyk|oklab|transparen|opacif|gradient|tiling/.test(src), f.type);
  }
});

const EVIL = ['" ] } #panic("x") //', "\\", '\\"', '\\" #read("/book.typ")', "#set page(width: 1pt)", "$ x $ `raw` *b* _i_", "{{figure:a.eyJ2IjoxfQ}}", "<label> @ref /* c */ //",
  "one\ntwo\r\nthree\u2028four\u2029five\u0085six", "tab\there", "\u0000\u0001\u0007nul\u001F\u007F\u009F", "-- --- ... ~ \u00AD", "\u202Ertl\u202C", "ends with \\"];

Deno.test("hostile labels, alt text and icon names stay inside their string", () => {
  const clean = Object.values(types((i, max) => EVIL[i % EVIL.length].slice(0, max))).map((f) => F.check(f)).filter((r) => r.figure).map((r) => r.figure);
  assertEquals(clean.length, 11);
  for (const f of clean) {
    const d = draw(f), src = T.source(d, { style: "modern", alt: EVIL.join(" ") }), { code, strings } = split(src);
    for (const w of code.match(/[A-Za-z][A-Za-z0-9]*/g)) assert(WORDS.has(w), `${f.type}: "${w}"`);
    assert(!/[\\$@`<>/_*]/.test(code), f.type);
    const want = texts(d).map((x) => x.text);
    assertEquals(strings.filter((s) => want.includes(s)).length >= want.length, true, f.type);
  }
});

Deno.test("text goes in through md2typst's str(), and one line of the layout can never become two", () => {
  const d = { type: "steps", mode: "print", w: 100, h: 50, shapes: EVIL.map((text, i) => ({ t: "text", x: 1, y: i, text, size: 9, bold: false, anchor: "start", w: 10, entry: 0 })) };
  const src = T.source(d, { style: "warm", alt: "a" });
  const lines = src.split("\n").filter((l) => /^\s*label\(/.test(l));
  assertEquals(lines.length, EVIL.length);
  lines.forEach((l, i) => assert(l.includes(M.str(EVIL[i].replace(/\r\n|[\n\r\u0085\u2028\u2029]/g, " "))), JSON.stringify(EVIL[i])));
  assert(!split(src).strings.some((s) => /[\n\r\u0085\u2028\u2029]/.test(s)));
  assert(!/[\u0000-\u0008\u000B-\u001F\u007F]/.test(src));
  const code = Deno.readTextFileSync(new URL("../js/figures/paint-typst.js", import.meta.url));
  assert(/kdpFormatTypst\.str/.test(code) && !/replace\(\/\\\\/.test(code), "str() is shared, not copied");
});

Deno.test("the body font of each book style is the one of book.typ", () => {
  const typ = Deno.readTextFileSync(new URL("../js/format/book.typ", import.meta.url));
  assertEquals(Object.keys(T.FONTS).sort(), [...R.STYLES].sort());
  for (const [style, font] of Object.entries(T.FONTS)) assert(new RegExp(`${style}: \\(body: "${font}"`).test(typ), style);
  for (const style of R.STYLES) assert(T.source(draw(globalThis.figureSheet.NORMAL[0], style), { style, alt: "" }).includes(`font: "${T.FONTS[style]}", fallback: false, overhang: false`));   // overhang: a full stop at the end would push a centered line off its place
});

Deno.test("print only; an unknown style is refused; no alt text gives no alt", () => {
  const f = globalThis.figureSheet.NORMAL[0];
  assertThrows(() => T.source(L.layout(f, { mode: "narrow", fonts: FONTS.modern }), { style: "modern", alt: "" }));
  assertThrows(() => T.source(draw(f), { style: "nope", alt: "" }));
  assert(!/alt:/.test(T.source(draw(f), { style: "modern", alt: "" })));
  assert(!/alt:/.test(T.source(draw(f), { style: "modern", alt: " \n " })));
});

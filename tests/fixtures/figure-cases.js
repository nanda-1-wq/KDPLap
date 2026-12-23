// Figures for the tests of js/shared/figures.js (v4 Create image). Made-up words only.
//
// LIMITS is not read from the code: the numbers are written here by hand, so a changed limit fails a test.
// types(label) gives one figure of every type at its full size, with label(i, max) as its texts.

/** One figure of each type, at the most entries it takes. label(i, max): the text of place i, at most max characters. */
export function types(label) {
  const many = (n, max = 80) => Array.from({ length: n }, (_, i) => label(i, max));
  const fig = (type, items) => ({ v: 1, kind: "drawing", type, items, caption: label(50, 200), alt: label(51, 500) });
  return {
    steps: fig("steps", many(8)),
    cycle: fig("cycle", many(6)),
    comparison: fig("comparison", Array.from({ length: 6 }, (_, r) => Array.from({ length: 4 }, (_, c) => label(r * 4 + c, 80)))),
    timeline: fig("timeline", many(10).map((l, i) => ({ when: label(i, 24), label: l }))),
    tree: fig("tree", [{ label: label(0, 80), children: many(6) }, { label: label(7, 80), children: many(3) }, { label: label(11, 80), children: [] }]),
    matrix: fig("matrix", many(4)),
    pyramid: fig("pyramid", many(5)),
    venn: fig("venn", many(3)),
    bars: fig("bars", { unit: label(0, 12), bars: many(8).map((l, i) => ({ label: l, value: [0, 1e9, 12.5, 0.01, 80, 3, 999999999.99, 7][i] })) }),
    numbers: fig("numbers", many(4).map((l, i) => ({ value: label(i, 12), label: l }))),
    icons: fig("icons", many(6).map((l, i) => ({ icon: ["", "accessible", "clock-hour-3", "a", "x".repeat(40), "9"][i], label: l }))),
  };
}

/** The fewest entries of each type, every text empty: what "Start empty" may give. */
export const EMPTY = {
  steps: ["", ""], cycle: ["", ""], comparison: [["", ""], ["", ""]], timeline: [{ when: "", label: "" }, { when: "", label: "" }],
  tree: [{ label: "", children: [""] }], matrix: ["", "", "", ""], pyramid: ["", ""], venn: ["", ""],
  bars: { unit: "", bars: [{ label: "", value: 0 }, { label: "", value: 0 }] }, numbers: [{ value: "", label: "" }], icons: [{ icon: "", label: "" }, { icon: "", label: "" }],
};

/** Label makers: real words, the longest Latin ones, and other scripts. */
const REAL = ["Plan one small block", "Study for ten minutes", "Review the next morning", "Rest", "Ask a friend to join you", "Write it down"];
const cut = (s, max) => [...s].slice(0, max).join("").trim();
export const LABELS = {
  real: (i, max) => cut(REAL[i % REAL.length], max),
  longest: (i, max) => `${String.fromCharCode(65 + (i % 26))}${"wide words ".repeat(60)}`.slice(0, max - 1).replace(/ $/, "w") + "W",
  arabic: (i, max) => cut(["خطط لوقت قصير", "ادرس لمدة عشر دقائق", "راجع في الصباح", "\u200Fاسترح\u200F (5)"][i % 4], max),
  emoji: (i, max) => cut(["👩‍🍳 Cook", "🏳️‍🌈 Meet", "👍🏽 Done", "1️⃣ First"][i % 4], max),
  marks: (i, max) => cut(["Cafe\u0301 au lait", "Z\u0351\u0343a\u0328lgo", "n\u0303andu\u0301", "e\u0302\u0323 Vie\u0302\u0323t"][i % 4], max),
  cjk: (i, max) => cut(["計画を立てる", "十分間学ぶ", "翌朝に復習する", "休む"][i % 4], max),
  code: (i, max) => cut(["<img src=x onerror=alert(1)>", "\"></div><script>alert(1)</script>", "#image(\"/etc/passwd\") $x$ #{panic()}", "{{figure:a.x}} [Verify: no source] **b**"][i % 4], max),
};

/** Any JSON text as a token, also a bad one. Not the code's own encoder. */
export function raw(json, origin = "a") {
  const bytes = typeof json === "string" ? new TextEncoder().encode(json) : json;
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return `{{figure:${origin}.${btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")}}}`;
}
export const rawOf = (o, origin) => raw(JSON.stringify(o), origin);

const good = { v: 1, kind: "drawing", type: "steps", items: ["Sit tall", "Lift"], caption: "Two moves", alt: "Two steps" };
export const GOOD = good;

/** Tokens SQL counts as a figure line and we cannot read: [name, token]. */
export const UNREADABLE = [
  ["the fixture's short data", "{{figure:a.eyJ2IjoxfQ}}"],
  ["one letter", "{{figure:a.x}}"],
  ["version 2", rawOf({ ...good, v: 2 })],
  ["version as text", rawOf({ ...good, v: "1" })],
  ["another kind", rawOf({ ...good, kind: "picture" })],
  ["a picture of stage 2", rawOf({ v: 1, kind: "picture", asset: "a1", caption: "A", alt: "B" })],
  ["an unknown type", rawOf({ ...good, type: "pie" })],
  ["the type constructor", rawOf({ ...good, type: "constructor" })],
  ["the type __proto__", rawOf({ ...good, type: "__proto__" })],
  ["the type as a list", rawOf({ ...good, type: ["steps"] })],
  ["an extra key", rawOf({ ...good, html: "<b>x</b>" })],
  ["__proto__ as a key", raw(`{"v":1,"kind":"drawing","type":"steps","items":["a","b"],"caption":"","alt":"","__proto__":{"admin":true}}`)],
  ["__proto__ in place of alt", raw(`{"v":1,"kind":"drawing","type":"steps","items":["a","b"],"caption":"","__proto__":{"alt":"x"}}`)],
  ["__proto__ inside an entry", raw(`{"v":1,"kind":"drawing","type":"timeline","items":[{"when":"1","__proto__":{"label":"x"}},{"when":"1","label":"x"}],"caption":"","alt":""}`)],
  ["an extra key in an entry", rawOf({ ...good, type: "timeline", items: [{ when: "1", label: "a", href: "x" }, { when: "2", label: "b" }] })],
  ["no caption key", rawOf({ v: 1, kind: "drawing", type: "steps", items: ["a", "b"], alt: "" })],
  ["the caption as a number", rawOf({ ...good, caption: 5 })],
  ["the alt text null", rawOf({ ...good, alt: null })],
  ["a label as an object", rawOf({ ...good, items: ["a", { toString: "x" }] })],
  ["a label as a number", rawOf({ ...good, items: ["a", 2] })],
  ["items as an object", rawOf({ ...good, items: { 0: "a", 1: "b", length: 2 } })],
  ["items as text", rawOf({ ...good, items: "ab" })],
  ["one step", rawOf({ ...good, items: ["a"] })],
  ["nine steps", rawOf({ ...good, items: Array(9).fill("a") })],
  ["seven in a cycle", rawOf({ ...good, type: "cycle", items: Array(7).fill("a") })],
  ["three in a matrix", rawOf({ ...good, type: "matrix", items: ["a", "b", "c"] })],
  ["six levels", rawOf({ ...good, type: "pyramid", items: Array(6).fill("a") })],
  ["four circles", rawOf({ ...good, type: "venn", items: Array(4).fill("a") })],
  ["five columns", rawOf({ ...good, type: "comparison", items: Array(2).fill(Array(5).fill("a")) })],
  ["one column", rawOf({ ...good, type: "comparison", items: [["a"], ["b"]] })],
  ["seven rows", rawOf({ ...good, type: "comparison", items: Array(7).fill(["a", "b"]) })],
  ["a header and no row", rawOf({ ...good, type: "comparison", items: [["a", "b"]] })],
  ["rows of two lengths", rawOf({ ...good, type: "comparison", items: [["a", "b"], ["a", "b", "c"]] })],
  ["eleven points", rawOf({ ...good, type: "timeline", items: Array(11).fill({ when: "1", label: "a" }) })],
  ["thirteen boxes", rawOf({ ...good, type: "tree", items: [{ label: "a", children: Array(12).fill("b") }] })],
  ["one box", rawOf({ ...good, type: "tree", items: [{ label: "a", children: [] }] })],
  ["a third level", rawOf({ ...good, type: "tree", items: [{ label: "a", children: [{ label: "b", children: [] }] }] })],
  ["nine bars", rawOf({ ...good, type: "bars", items: { unit: "%", bars: Array(9).fill({ label: "a", value: 1 }) } })],
  ["bars with no unit key", rawOf({ ...good, type: "bars", items: { bars: Array(2).fill({ label: "a", value: 1 }) } })],
  ["a bar value as text", rawOf({ ...good, type: "bars", items: { unit: "%", bars: Array(2).fill({ label: "a", value: "80" }) } })],
  ["a bar below zero", rawOf({ ...good, type: "bars", items: { unit: "%", bars: Array(2).fill({ label: "a", value: -1 }) } })],
  ["a bar over a billion", rawOf({ ...good, type: "bars", items: { unit: "%", bars: Array(2).fill({ label: "a", value: 1000000001 }) } })],
  ["a bar of 1e400 (Infinity)", raw(`{"v":1,"kind":"drawing","type":"bars","items":{"unit":"","bars":[{"label":"a","value":1e400},{"label":"b","value":1}]},"caption":"","alt":""}`)],
  ["a bar with 3 decimals", rawOf({ ...good, type: "bars", items: { unit: "", bars: Array(2).fill({ label: "a", value: 0.125 }) } })],
  ["a bar of 1e-7", rawOf({ ...good, type: "bars", items: { unit: "", bars: Array(2).fill({ label: "a", value: 1e-7 }) } })],
  ["five key numbers", rawOf({ ...good, type: "numbers", items: Array(5).fill({ value: "1", label: "a" }) })],
  ["a key number of 13 characters", rawOf({ ...good, type: "numbers", items: [{ value: "1".repeat(13), label: "a" }] })],
  ["an icon that is a path", rawOf({ ...good, type: "icons", items: Array(2).fill({ icon: "../a", label: "a" }) })],
  ["an icon that is markup", rawOf({ ...good, type: "icons", items: Array(2).fill({ icon: "<svg>", label: "a" }) })],
  ["seven icons", rawOf({ ...good, type: "icons", items: Array(7).fill({ icon: "", label: "a" }) })],
  ["a label of 81 characters", rawOf({ ...good, items: ["a".repeat(81), "b"] })],
  ["a caption of 201 characters", rawOf({ ...good, caption: "a".repeat(201) })],
  ["an alt text of 501 characters", rawOf({ ...good, alt: "a".repeat(501) })],
  ["over 8,000 characters", rawOf({ ...good, alt: "a".repeat(9000) })],
  ["not JSON", raw("Sit tall")],
  ["JSON with a tail", raw(JSON.stringify(good) + "x")],
  ["a list", raw("[1]")], ["null", raw("null")], ["a number", raw("1")], ["text", raw('"x"')],
  ["2,900 open brackets", raw("[".repeat(2900))],
  ["a byte order mark first", raw("\uFEFF" + JSON.stringify(good))],
  ["bad base64 (a length no text has)", rawOf(good).replace("}}", "").replace(/.$/, "").slice(0, 45) + "}}"],
  ["base64 with loose end bits", "{{figure:a.eyJ2IjoxfR}}"],
  ["bad UTF-8 (a lone 0xFF)", raw(new Uint8Array([0x7b, 0x22, 0x76, 0xff, 0x22, 0x7d]))],
  ["bad UTF-8 (cut short)", raw(new Uint8Array([0x22, 0xf0, 0x9f, 0x91, 0x22]))],
  ["bad UTF-8 (a surrogate)", raw(new Uint8Array([0x22, 0xed, 0xa0, 0x80, 0x22]))],
];

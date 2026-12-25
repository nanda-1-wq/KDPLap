// deno test --allow-read tests/figure-compare.test.js   (from the repo root)
// v4 Create image, Part 6b2: what Compare says about figures (js/figures/compare.js).
import { assert, assertEquals } from "jsr:@std/assert@1";
import "../js/shared/figures.js";
import "../js/figures/compare.js";

const F = globalThis.kdpFigures, C = globalThis.kdpFigureCompare;
const enc = (type, items, caption, alt, origin = "a") => {
  const t = F.encode({ v: 1, kind: "drawing", type, items, caption, alt }, origin);
  assert(t, `${type} is a figure`);
  return t;
};
const A = (o = {}) => enc(o.type || "steps", o.items || ["Sit tall", "Lift your shoulders", "Rest"], o.caption ?? "Shoulder rolls", o.alt ?? "Three steps in a row", o.origin);
const B = (o = {}) => enc("bars", o.items || { unit: "min", bars: [{ label: "Morning", value: 5 }, { label: "Night", value: 12 }] }, "Time of day", o.alt ?? "Two bars");
const D = (alt = "Two circles") => enc("venn", ["Breath", "Focus"], "What they share", alt);
const T = (...x) => ["First words.", ...x, "Last words."].join("\n\n");
const N = (n, from = 1) => Array.from({ length: n }, (_, i) => `Figure 1.${from + i}`);
const say = (a, b, was = N(9), now = N(9)) => C.changes(a, b, { was, now });
const texts = (...x) => say(...x).map((c) => c.text);

Deno.test("no figure, and the same figures: nothing", () => {
  assertEquals(say("One two.", "One three."), []);
  assertEquals(say("", ""), []);
  assertEquals(say(T(A(), B()), T(A(), B())), []);
  assertEquals(say(T(A()), `Other words.\n\n${A()}`), [], "the words around it are not its business");
});

Deno.test("only the alt text: old and new, with the figure's name now", () => {
  assertEquals(say(T(B(), A()), T(B(), A({ alt: "New alt" }))), [{ text: "Figure 1.2: the alt text changed", old: "Three steps in a row", now: "New alt" }]);
});

Deno.test("only the type, and both", () => {
  assertEquals(say(T(B(), A()), T(B(), A({ type: "cycle" }))), [{ text: "Figure 1.2: Steps → Cycle" }]);
  assertEquals(texts(T(A()), T(A({ type: "pyramid", alt: "New" }))), ["Figure 1.1: Steps → Pyramid", "Figure 1.1: the alt text changed"]);
});

Deno.test("a caption or a label is in the word by word part, not here", () => {
  assertEquals(say(T(A()), T(A({ caption: "Rolls" }))), []);
  assertEquals(say(T(A()), T(A({ items: ["Sit tall", "Lift both shoulders", "Rest"] }))), []);
});

Deno.test("added and removed, by name", () => {
  assertEquals(texts(T(A()), T(A(), B())), ["Figure 1.2 was added: Bar chart, “Time of day”"]);
  assertEquals(texts(T(A(), B()), T(B())), ["Figure 1.1 of the old text was removed: Steps, “Shoulder rolls”"]);
  assertEquals(texts(T(A()), "Words."), ["Figure 1.1 of the old text was removed: Steps, “Shoulder rolls”"]);
  assertEquals(texts(T(A()), T(B())), ["Figure 1.1 was added: Bar chart, “Time of day”", "Figure 1.1 of the old text was removed: Steps, “Shoulder rolls”"], "nothing in common: not a change of one figure");
});

Deno.test("a figure before it was added: the change stays with the right figure", () => {
  assertEquals(texts(T(A()), T(D(), A({ alt: "New alt" }))), ["Figure 1.1 was added: Venn, “What they share”", "Figure 1.2: the alt text changed"]);
});

Deno.test("two figures with the same words: only the one that changed is named", () => {
  assertEquals(texts(T(A(), A()), T(A(), A({ alt: "New alt" }))), ["Figure 1.2: the alt text changed"]);
  assertEquals(texts(T(A(), A()), T(A({ alt: "New alt" }), A())), ["Figure 1.1: the alt text changed"]);
  assertEquals(texts(T(A(), A()), T(A())).length, 1, "one of two is gone");
});

Deno.test("two figures changed places", () => {
  const two = A({ alt: "Other alt" });
  const out = texts(T(A(), two), T(two, A()));
  assertEquals(out.length, 1);
  assert(/^Figure 1\.[12] has another place\. It was Figure 1\.[12]\.$/.test(out[0]), out[0]);
});

Deno.test("the drawing changed and no word did: it never says nothing", () => {
  const tree = (items) => enc("tree", items, "Kinds of rest", "A tree");
  const items = (icon) => enc("icons", [{ icon, label: "Sit" }, { icon: "clock", label: "Wait" }], "Two things", "Two icons");
  const x = tree([{ label: "Body", children: ["Sleep", "Walk"] }, { label: "Mind", children: [] }]), y = tree([{ label: "Body", children: ["Sleep"] }, { label: "Walk", children: [] }, { label: "Mind", children: [] }]);
  const own = F.words(x) === F.words(y);
  assertEquals(texts(T(x), T(y)).length, own ? 1 : 0, "a tree: here, or in the words");
  assertEquals(texts(T(items("heart")), T(items("leaf"))), ["Figure 1.1: the drawing changed, its words did not"]);
  assertEquals(texts(T(A()), T(A({ origin: "m" }))), ["Figure 1.1 changed, its words did not"]);
});

Deno.test("a figure that cannot be read", () => {
  const bad = "{{figure:a.AAAA}}", other = "{{figure:a.BBBB}}";
  assertEquals(say(T(bad), T(bad)), []);
  const out = texts(T(bad), T(other)).join(" ");
  assert(out.includes("can’t be read"), out);
});

Deno.test("never the code, and no names given", () => {
  for (const [a, b] of [[T(A()), T(B())], [T(A()), T(A({ alt: "x" }))], [T("{{figure:a.AAAA}}"), T(A())]]) {
    const out = JSON.stringify(C.changes(a, b));
    assert(!/\{\{figure|eyJ|AAAA/.test(out), out);
    assert(out.includes("Figure 1"), out);
  }
});

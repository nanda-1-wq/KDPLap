// deno test --allow-read tests/qc-figures.test.js   (from the repo root)
// v4 Create image, Part 7: what 07 says about a figure (js/figures/qc-figures.js inside js/qc-rules.js).
// Every run here is checked against the shape of qc_results_ok (tests/lib/qc-shape.js), and no run may
// hold the code of a figure. Made-up words only.
import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert@1";
import "../js/word-budget.js";
import "../js/shared/figures.js";
import "../js/sentences.js";
import "../js/text-checks.js";
import "../js/export-rules.js";
import "../js/section-check-key.js";
import "../js/qc-promise-key.js";
import "../js/qc-lists.js";
import "../js/qc-glyphs.js";
import "../js/format-rules.js";
import "../js/shared/figure-numbers.js";
import "../js/shared/md-grammar.js";
import "../js/figures/layout.js";
import "../js/figures/card-rules.js";
import "../js/figures/qc-figures.js";
import "../js/qc-rules.js";
import { book, chapter, section } from "./fixtures/qc-books.js";
import { EMPTY, GOOD, LABELS, rawOf, types, UNREADABLE } from "./fixtures/figure-cases.js";
import { resultsProblem } from "./lib/qc-shape.js";

const Q = globalThis.kdpQcRules, F = globalThis.kdpFigures, N = globalThis.kdpFigureNumbers, R = globalThis.kdpFigureCardRules, X = globalThis.kdpFigureQc, T = globalThis.kdpTextChecks;
const SIX = ["figure_no_source", "figure_empty_label", "figure_alt", "figure_label_long", "figure_many", "figure_unreadable"];
const ALL = [...F.TYPES.diagram, ...F.TYPES.infographic];

/** A run whose saved form the database takes, and that holds no code of a figure. */
function run(qc) {
  const r = Q.run(qc);
  assertEquals(resultsProblem(Q.results(r), Q.RULES), null);
  assert(!JSON.stringify(r).includes("{{figure"), "the code of a figure is in the run");
  return r;
}
const tok = (o, origin = "a") => {
  const t = F.encode({ ...GOOD, ...o }, origin);
  assert(t, "a bad figure in the test");
  return t;
};
const steps = (items, o = {}) => tok({ type: "steps", items, caption: "", alt: "What it shows", ...o });
const TEXT = "Plain words stand here.";
const md = (...tokens) => [TEXT, ...tokens, "More plain words."].join("\n\n");
const one = (text, o = {}) => run(book({ ...o, chapters: [chapter("Paths", [section(text)])] }));
const figs = (r) => r.items.filter((x) => X.refOf(x));
const says = (r, rule) => r.items.filter((x) => x.rule === rule && X.refOf(x)).map((x) => x.message);

/* ── The rules, for every type ── */

Deno.test("a good figure of every type gives no row, from the AI or by hand", () => {
  const items = {
    steps: ["Sit", "Lift"], cycle: ["Sit", "Lift"], comparison: [["", "Tea"], ["Calm", "Yes"]], timeline: [{ when: "Dawn", label: "Sit" }, { when: "Dusk", label: "Lift" }],
    tree: [{ label: "Sit", children: ["Lift"] }], matrix: ["Sit", "Lift", "Rest", "Walk"], pyramid: ["Sit", "Lift"], venn: ["Sit", "Lift"],
    bars: { unit: "", bars: [{ label: "Sit", value: 0 }, { label: "Lift", value: 0 }] }, numbers: [{ value: "Most", label: "Sit" }], icons: [{ icon: "", label: "Sit" }, { icon: "", label: "Lift" }],
  };
  assertEquals(Object.keys(items), ALL);
  for (const [type, x] of Object.entries(items)) {
    for (const origin of ["a", "m"]) {
      // A bar has the number 0, so the text brings it.
      const r = one(`${TEXT} We count 0 of them. [Verify: no source]\n\nThere are 0 here.\n\n${tok({ type, items: x, caption: "", alt: "Words" }, origin)}`);
      assertEquals(figs(r), [], type);
    }
  }
});

Deno.test("figure_empty_label: the first empty place and how many more, for all 11 types; group 1, no Mark as OK", () => {
  const first = {
    steps: ["Step 1", 1], cycle: ["Stage 1", 1], comparison: ["Header 2", 2], timeline: ["When 1", 3], tree: ["Box 1", 1], matrix: ["Top left", 3],
    pyramid: ["Level 1 (top)", 1], venn: ["Circle 1", 1], bars: ["Bar 1", 1], numbers: ["Value 1", 1], icons: ["Label 1", 1],
  };
  assertEquals(Object.keys(first), ALL);
  for (const [type, [name, more]] of Object.entries(first)) {
    const r = one(md(tok({ type, items: EMPTY[type], caption: "", alt: "Words" })));
    assertEquals(says(r, "figure_empty_label"), [`Figure 1.1: ${name} is empty, and ${more} more. Fill them in.`], type);
    const x = r.items.find((y) => y.rule === "figure_empty_label");
    assertEquals([x.g, x.quote, Q.NO_OK.includes(x.rule)], [1, "", true]);
  }
  assertEquals(says(one(md(steps(["Sit", ""]))), "figure_empty_label"), ["Figure 1.1: Step 2 is empty. Fill it in."]);
  // the first cell of the header may be empty, no other cell
  assertEquals(says(one(md(tok({ type: "comparison", items: [["", "Tea"], ["Calm", ""]], alt: "Words" }))), "figure_empty_label"), ["Figure 1.1: Row 1, column 2 is empty. Fill it in."]);
  // unit, icon and caption may be empty
  assertEquals(says(one(md(tok({ type: "icons", items: [{ icon: "", label: "a" }, { icon: "", label: "b" }], caption: "" }))), "figure_empty_label"), []);
});

Deno.test("figure_alt: group 1, no Mark as OK", () => {
  const r = one(md(steps(["Sit", "Lift"], { alt: "" })));
  assertEquals(figs(r).map((x) => [x.g, x.rule, x.message]), [[1, "figure_alt", "Figure 1.1 has no alt text. Write what it shows. It is read aloud on Kindle."]]);
  assert(Q.NO_OK.includes("figure_alt"));
});

Deno.test("figure_label_long: 40 and 41 characters, 75 and 76 in a Comparison, counted as figures.js counts; group 1", () => {
  const L = (n) => "é".repeat(n - 1) + "a";
  // our own limit, not KDP's (STOP 7)
  assertEquals(figs(one(md(steps(["Sit", L(41)])))).map((x) => [x.g, x.rule]), [[1, "figure_label_long"]]);
  const long = (type, items) => says(one(md(tok({ type, items, caption: "", alt: "Words" }))), "figure_label_long");
  for (const [type, make] of Object.entries({
    steps: (t) => [t, "b"], cycle: (t) => [t, "b"], timeline: (t) => [{ when: "Dawn", label: t }, { when: "Dusk", label: "b" }], tree: (t) => [{ label: "a", children: [t] }],
    matrix: (t) => ["a", t, "c", "d"], pyramid: (t) => [t, "b"], venn: (t) => [t, "b"], bars: (t) => ({ unit: "", bars: [{ label: t, value: 1 }, { label: "b", value: 1 }] }),
    numbers: (t) => [{ value: "a", label: t }], icons: (t) => [{ icon: "", label: t }, { icon: "", label: "b" }],
  })) {
    assertEquals(long(type, make(L(40))), [], type);
    assertEquals(long(type, make(L(41))).length, 1, type);
  }
  assertEquals(long("steps", ["a", L(41), L(80)]), ["Figure 1.1: Step 2 is over 40 characters, and 1 more. Make them shorter."]);
  assertEquals(long("comparison", [["", L(75)], ["b", L(75)]]), []);
  assertEquals(long("comparison", [["", "a"], ["b", L(76)]]), ["Figure 1.1: Row 1, column 2 is over 75 characters. Make it shorter."]);
  // an emoji of one code point is one character, as in figures.js
  assertEquals(long("steps", ["🙂".repeat(40), "b"]), []);
  assertEquals(long("steps", ["🙂".repeat(41), "b"]).length, 1);
  // one place holds the numbers, and the card's hint starts at the same ones
  for (const type of ALL) {
    const most = F.labelWarn(type);
    assertEquals(most, type === "comparison" ? 75 : 40);
    assertEquals([R.lengthWords(most, 80, "label", 0, type), R.lengthWords(most + 1, 80, "label", 0, type)], ["", `Long label: ${most + 1} of 80 characters.`]);
  }
  for (const f of ["js/figures/qc-figures.js", "js/figures/card-rules.js", "js/figures/card.js"]) {
    assert(!/> (40|75)\b|(40|75) characters/.test(Deno.readTextFileSync(f)), `${f} has its own number`);
  }
});

Deno.test("figure_many: 5 is fine, 6 is one row at the sixth figure; group 1", () => {
  const list = (n) => Array.from({ length: n }, (_, i) => steps([`Sit ${"abcdefgh"[i]}`, "Lift"]));
  assertEquals(says(one(md(...list(5))), "figure_many"), []);
  const text = md(...list(6)), r = one(text), x = r.items.find((y) => y.rule === "figure_many");
  assertEquals([x.g, x.message], [1, "This section has 6 figures. Keep 5 or fewer: move one to another section, or remove one."]);
  assertEquals(x.start, F.find(text)[5].start);
  assertEquals(X.refOf(x), { nth: 5 });
});

Deno.test("figure_unreadable: every token we cannot read is one row and nothing else; group 1, no Mark as OK", () => {
  for (const [name, t] of UNREADABLE) {
    const r = one(md(t));
    assertEquals(figs(r).map((x) => [x.g, x.rule, x.message]), [[1, "figure_unreadable", "Figure 1.1 can't be shown, so it does not print. Remove it, and make it again."]], name);
  }
  assert(Q.NO_OK.includes("figure_unreadable"));
});

Deno.test("figure_unreadable: a figure the layout cannot draw; no figure of ours is one, full or empty, in any script", () => {
  const real = globalThis.kdpFigureLayout, text = md(steps(["Sit", "Lift"]));
  try {
    for (const layout of [() => { throw new Error("x"); }, () => null]) {
      globalThis.kdpFigureLayout = { ...real, layout };
      assertEquals(figs(one(text)).map((x) => x.rule), ["figure_unreadable"]);
    }
  } finally { globalThis.kdpFigureLayout = real; }
  for (const label of Object.values(LABELS)) {
    for (const [type, f] of Object.entries(types(label))) {
      const t = F.encode(f, "a");
      if (t) assertEquals(says(one(md(t)), "figure_unreadable"), [], type);
    }
  }
  for (const [type, items] of Object.entries(EMPTY)) assertEquals(says(one(md(tok({ type, items, caption: "", alt: "" }))), "figure_unreadable"), [], type);
});

/* ── Numbers: 07 and the card say the same ── */

/** What check() of js/figures/card.js finds for a figure that is in the text (Edit). */
function cardSays(figure, text, research) {
  const plain = (t) => T.stripLabels(t), own = F.drop(text), f = F.check(R.figureOf(R.draftOf(figure))).figure;
  const need = N.unsourced(f, [plain(own)]);
  return need.length && research ? N.unsourced(f, [plain(own), research]) : need;
}
const NUMBERED = {
  steps: ["Sit 12 minutes", "Lift 30 times"], cycle: ["Sit 12 minutes", "Rest an hour and a half"], comparison: [["", "2,400 steps"], ["Day 9", "80%"]],
  timeline: [{ when: "9:30", label: "Sit" }, { when: "Day 14", label: "Lift 10k" }], tree: [{ label: "Three groups", children: ["45 people"] }], matrix: ["12", "80%", "half", "a dozen"],
  pyramid: ["2 of 3", "17"], venn: ["1/2", "two hundred"], bars: { unit: "%", bars: [{ label: "Sit", value: 80 }, { label: "Lift", value: 12.5 }] },
  numbers: [{ value: "3 in 4", label: "Sit" }, { value: "2 ½", label: "Lift 1,200" }], icons: [{ icon: "", label: "7 to 9 hours" }, { icon: "", label: "$5" }],
};

Deno.test("figure_no_source is the card's own check: the same numbers in the same places, for 11 types and many sources", () => {
  assertEquals(Object.keys(NUMBERED), ALL);
  const texts = ["No number here.", "Sit for 12 minutes, 80% of the time.", "It takes 12 minutes. [Verify: no source]", "Three of 4 people rest 90 minutes. [Example, A. (2020). 17 Calm Rooms. A Press.]", "A dozen people lift 1200 times at 9:30."];
  const research = [null, { insights: { loves: [{ text: "80% liked it" }], hates: null, gaps: [] }, competitors: [{ title: "17 Calm Rooms" }], sources: [] },
    { insights: null, competitors: [], sources: [{ kind: "source", body: "We saw 12.5% and 45 people. It was 30. [Verify: no source]", citation: "Example, A. (2,400)." }] }];
  let rows = 0, clean = 0;
  for (const type of ALL) for (const t of texts) for (const known of research) for (const [caption, alt] of [["", "Words"], ["Day 14 of 45", "It has 80% and 17"]]) {
    const token = tok({ type, items: NUMBERED[type], caption, alt }), text = `${t}\n\n${token}\n\nThe end.`;
    const b = book({ chapters: [chapter("Paths", [section(text)])] });
    if (known) b.data.known.research = known;
    const none = cardSays(F.decode(token), text, known ? R.researchText(known) : "");
    const got = run(b).items.filter((x) => x.rule === "figure_no_source");
    if (!none.length) { assertEquals(got, [], type); clean++; continue; }
    const place = R.nameOf(F.decode(token), none[0].place), at = { Caption: "the caption", "Alt text": "the alt text", Unit: "the unit" }[place] || place;
    assertEquals(got.map((x) => [x.g, x.message]), [[2, `Figure 1.1: no source for "${none[0].text}" in ${at}${none.length > 1 ? `, and ${none.length - 1} more` : ""}. Add a source in 02 Research, or change the number.`]], type);
    rows++;
  }
  assert(rows > 200 && clean > 5, `${rows} rows, ${clean} clean`);
});

Deno.test("the card's check stands in card.js as cardSays has it", () => {
  const card = Deno.readTextFileSync("js/figures/card.js");
  for (const line of ["F.drop(host.section())", "root.kdpTextChecks.stripLabels(t)", "R.researchText(r.data)", "[plain(own())]", "[plain(own()), C.sources.text]"]) assert(card.includes(line), line);
});

Deno.test("numbers: another figure of the section is no source, a [Verify: no source] sentence is none, other sections are none", () => {
  const f = steps(["Rest 45 minutes", "Lift"]), g = steps(["Walk 45 minutes", "Lift"]);
  assertEquals(says(one(md(f, g)), "figure_no_source").length, 2);
  assertEquals(says(one(`Rest 45 minutes. [Verify: no source]\n\n${f}`), "figure_no_source").length, 1);
  assertEquals(says(one(`Rest 45 minutes.\n\n${f}`), "figure_no_source").length, 0);
  const r = run(book({ chapters: [chapter("Paths", [section("Rest 45 minutes."), section(md(f))])] }));
  assertEquals(says(r, "figure_no_source").length, 1);
});

Deno.test("kdpFigureNumbers: a source read once (known) answers as its text does", () => {
  for (const s of ["", "12 minutes and 80%", "Half of them. 30 of them. [Verify: no source] 17 more.", null, undefined]) {
    for (const type of ALL) {
      const f = F.check({ ...GOOD, type, items: NUMBERED[type] }).figure;
      assertEquals(N.unsourced(f, [N.known(s)]), N.unsourced(f, [s]));
      assertEquals(N.unsourced(f, ["45 people", N.known(s)]), N.unsourced(f, ["45 people", s]));
    }
  }
});

/* ── Emoji and characters the font does not have ── */

Deno.test("emoji: one row for a figure, with its first place; labels and the caption, never the alt text or an icon's name", () => {
  const r = one(md(steps(["Sit", "Lift 🙂"], { caption: "Good 👍🏽 moves", alt: "A smile 😴" })));
  assertEquals(figs(r).map((x) => [x.g, x.rule, x.message]), [[7, "emoji", "Figure 1.1: an emoji in Step 2, and 1 more. They print as empty boxes. Use words."]]);
  assertEquals(says(one(md(steps(["Sit", "Lift"], { caption: "Move 🙂" }))), "emoji"), ["Figure 1.1: an emoji in the caption. It prints as an empty box. Use words."]);
  assertEquals(figs(one(md(steps(["Sit", "Lift"], { alt: "A smile 🙂 語" })))), []);
});

Deno.test("missing_char: by the font of the 08 style, an emoji is not listed twice, and another font is another mark", () => {
  const text = md(steps(["Sit 語 文", "Lift 語 🙂"], { caption: "" }));
  const r = one(text);
  assertEquals(says(r, "missing_char"), ['Figure 1.1: "語" (U+8A9E) in Step 1, and 2 more. Not in EB Garamond, the font of your 08 style, so they print as empty boxes.']);
  assertEquals(says(r, "emoji").length, 1);
  const modern = one(text, { format: { style: "modern", parts: {}, chapter_label: "chapter" } });
  assert(says(modern, "missing_char")[0].includes("Not in Source Serif 4 and Source Sans 3,"));
  const keyOf = (x) => x.items.find((y) => y.rule === "missing_char").key;
  assertNotEquals(keyOf(r), keyOf(modern));
  assertEquals(figs(one(md(steps(["Café", "naïve"], { caption: "“Quiet”" })))), []);
});

Deno.test("missing_char in the alt text: only what no reader can say; private use in a label is a print problem", () => {
  assertEquals(says(one(md(steps(["Sit", "Lift"], { alt: "It shows \uE000 two" }))), "missing_char"), ["Figure 1.1: the alt text has a character that cannot be read aloud (U+E000). Type it again."]);
  assertEquals(says(one(md(steps(["Sit", "Lift"], { alt: "It shows \uFFFD two" }))), "missing_char").length, 1);
  assertEquals(says(one(md(steps(["Sit \uE000", "Lift"]))), "missing_char").length, 1);
});

/* ── The names of the figures ── */

Deno.test("the row names the figure as it prints: chapters, the Introduction and the Conclusion, as 06 names them", () => {
  const bad = (s) => md(steps(["Sit", s], { alt: "" })), two = md(steps(["a", "b"], { alt: "" }), steps(["c", "d"], { alt: "" }));
  const chapters = [
    chapter("Introduction", [section(bad("a")), section(bad("b"))], { kind: "intro" }), chapter("One", [section(TEXT), section(two), section(bad("c"))]),
    chapter("Two", [section(null), section(bad("d"))]), chapter("Conclusion", [section(bad("e"))], { kind: "conclusion" }),
  ];
  const b = book({ chapters }), r = run(b);
  const names = r.items.filter((x) => x.rule === "figure_alt").map((x) => x.message.split(" has")[0]);
  assertEquals(names, ["Figure 1", "Figure 2", "Figure 1.1", "Figure 1.2", "Figure 1.3", "Figure 2.1", "Figure 3"]);
  const as06 = b.data.chapters.map((c) => ({ kind: c.kind, sections: c.sections.map((s) => ({ id: s.id, figures: F.count(s.version ? s.version.content : "") })) }));
  assertEquals(as06.flatMap((c) => c.sections.flatMap((s) => (s.figures ? R.sectionLabels(as06, s.id, s.figures) : []))), names);
  // a broken figure keeps its number
  assertEquals(says(one(md("{{figure:a.x}}", steps(["Sit", "Lift"], { alt: "" }))), "figure_alt"), ["Figure 1.2 has no alt text. Write what it shows. It is read aloud on Kindle."]);
});

/* ── Keys and marks ── */

const markOf = (x) => ({ rule: x.rule, issue_key: x.key });
const bookOf = (s, content, dismissed = []) => {
  const b = book({ chapters: [chapter("Paths", [s])], dismissed });
  b.data.chapters[0].sections[0].version.content = content;
  return b;
};

Deno.test("a mark holds when a figure is added above, and ends when the figure or the problem changes", () => {
  const s = section(TEXT), f = ["Rest 45 minutes", "L".repeat(41)], base = md(steps(f));
  const before = run(bookOf(s, base)), rows = figs(before);
  assertEquals(rows.map((x) => x.rule), ["figure_label_long", "figure_no_source"]);
  const marks = rows.map(markOf);
  const verdict = (text) => { const b = bookOf(s, text, marks), r = run(b); return [figs(r).map((x) => x.message.split(":")[0]), Q.verdict(Q.results(r), b).marked]; };
  assertEquals(verdict(base), [["Figure 1.1", "Figure 1.1"], 2]);
  // another number, moved down: still marked
  assertEquals(verdict(md(steps(["Sit", "Lift"]), steps(f))), [["Figure 1.2", "Figure 1.2"], 2]);
  assertEquals(verdict(`New words first. ${base}`), [["Figure 1.1", "Figure 1.1"], 2]);
  // any change of the figure brings both back
  for (const o of [{ caption: "New" }, { alt: "New" }]) assertEquals(verdict(md(steps(f, o)))[1], 0);
  assertEquals(verdict(md(steps(["Rest 46 minutes", f[1]])))[1], 0);
  // the figure is the same, but fewer of its numbers have a source than before: the number row is back, the other is not
  const g = ["Rest 45 minutes", `Lift 30 ${"L".repeat(40)}`], was = run(bookOf(s, `We lift 30.\n\n${steps(g)}`)), now = figs(was).map(markOf);
  const b = bookOf(s, steps(g), now);
  assertEquals(Q.verdict(Q.results(run(b)), b).marked, 1);
});

Deno.test("figure_many: the mark holds for this many figures; one more brings it back", () => {
  const s = section(TEXT), list = (n) => md(...Array.from({ length: n }, (_, i) => steps([`Sit ${"abcdefgh"[i]}`, "Lift"])));
  const mark = figs(run(bookOf(s, list(6)))).map(markOf);
  const marked = (n) => { const b = bookOf(s, list(n), mark); return Q.verdict(Q.results(run(b)), b).marked; };
  assertEquals([marked(6), marked(7)], [1, 0]);
});

Deno.test("two equal figures: two rows with their own names and places, one key, and one mark hides both", () => {
  const f = steps(["Rest 45 minutes", "Lift"]), text = md(f, f), s = section(TEXT), rows = figs(run(bookOf(s, text)));
  assertEquals(rows.map((x) => x.message.split(":")[0]), ["Figure 1.1", "Figure 1.2"]);
  assertEquals(rows.map((x) => x.start), F.find(text).map((x) => x.start));
  assertEquals(rows[0].key, rows[1].key);
  const b = bookOf(s, text, [markOf(rows[0])]);
  assertEquals(Q.verdict(Q.results(run(b)), b).marked, 2);
});

/* ── Which figure (Open in 06) ── */

Deno.test("refOf and pick: the figure of a row by its content, the nearest of two equal ones, the sixth, or none", () => {
  const f = steps(["Rest 45 minutes", "Lift"]), g = steps(["Walk", "Lift"], { alt: "" }), text = md(f, g, f);
  const r = one(text), at = F.find(text).map((x) => x.start);
  const [a, b] = figs(r).filter((x) => x.rule === "figure_no_source"), ref = X.refOf(a);
  assertEquals([X.pick(text, ref, a.start), X.pick(text, ref, b.start)], [0, 2]);
  assertEquals(at[2], b.start);
  assertEquals(X.pick(text, X.refOf(r.items.find((x) => x.rule === "figure_alt")), 0), 1);
  // the text above grew: the nearest with the same content
  assertEquals(X.pick(`${"Many new words. ".repeat(3)}\n\n${text}`, ref, a.start), 0);
  assertEquals(X.pick(md(g, f), ref, b.start), 1);
  assertEquals([X.pick(md(g), ref, 0), X.pick("", ref, 0), X.pick(md(g), { nth: 5 }, 0)], [-1, -1, -1]);
  // every row of a figure has a ref, no other row has one
  for (const x of r.items) assertEquals(!!X.refOf(x), SIX.includes(x.rule));
  const text2 = one(`An emoji 🙂 and 語 and 40% stand here. Visit www.example.com now. |fig:0123456789abcdef TODO: |many:6\n\n${md(steps(["🙂", "語"]))}`);
  assertEquals(text2.items.filter((x) => X.refOf(x)).map((x) => x.rule), ["emoji", "missing_char"]);
  assert(text2.items.filter((x) => ["emoji", "missing_char"].includes(x.rule)).length === 4);
  for (const bad of [null, {}, { key: 5 }, { rule: "emoji", key: "a|many:6" }]) assertEquals(X.refOf(bad), null);
});

/* ── Hostile text, the other checks, the caps ── */

Deno.test("hostile words in a figure: the rows are plain, whole and short, and the code is never in them", () => {
  for (const label of [LABELS.code, LABELS.marks, LABELS.arabic, LABELS.cjk, LABELS.emoji, LABELS.longest]) {
    for (const [type, f] of Object.entries(types(label))) {
      const t = F.encode(f, "a");
      if (!t) continue;
      const r = one(md(t));
      for (const x of figs(r)) {
        assertEquals(x.quote, "", type);
        assert([...x.message].length <= 300 && x.message.isWellFormed(), x.message);
        assert(!/<|onerror|script/.test(x.message), x.message);
      }
    }
  }
});

Deno.test("the words of a figure stay out of every other check", () => {
  const label = "Keep the curtains open a little so the morning light can reach you.", bad = ["Visit www.example.com now", "TODO: See Chapter 9 [TK]", label];
  const other = (r) => r.items.filter((x) => !X.refOf(x)).map((x) => [x.rule, x.message]);
  const with2 = one(md(steps(bad, { caption: label }), steps([...bad, "x"], { caption: label })));
  assertEquals(other(with2), other(one(md())));
  assertEquals(with2.words, one(md()).words);
});

Deno.test("200 figures with every problem: the caps hold, the rest is counted, and open rows go first", () => {
  const chapters = Array.from({ length: 10 }, (_, c) => chapter(`Chapter ${c}`, Array.from({ length: 4 }, (_, s) => section(md(...Array.from({ length: 5 }, (_, i) =>
    steps([`Rest ${c * 100 + s * 10 + i + 100} minutes 🙂 語`, "", "L".repeat(41)], { alt: "" })))))));
  const b = book({ chapters }), r = run(b);
  assert(r.items.length <= Q.CAPS.total);
  const count = (g) => r.items.filter((x) => x.g === g).length + (r.more[g] || 0);
  assertEquals(count(1) >= 600 && count(2) === 200 && count(7) >= 400, true, JSON.stringify(r.more));
  for (const g of [1, 2, 7]) assert(r.items.filter((x) => x.g === g).length <= Q.CAPS.perGroup);
});

Deno.test("a book with no figure, or a page without the figure files: the run is as before", () => {
  const b = book({ chapters: [chapter("Paths", [section("An emoji 🙂 and 40% of 語 {{figure:a.x}} in a line.")])] });
  const now = run2(b), all = md(steps(["Rest 45 minutes", ""], { alt: "" }));
  const keep = globalThis.kdpFigureQc;
  let without, plain;
  try {
    globalThis.kdpFigureQc = undefined;
    without = run2(b);
    plain = Q.run(book({ chapters: [chapter("Paths", [section(all)])] }));
  } finally { globalThis.kdpFigureQc = keep; }
  assertEquals(now, without);
  assertEquals(plain.items.filter((x) => X.refOf(x)), []);
});
/** The text above has a figure's code inside a line: it is words, not a figure. */
function run2(b) {
  const r = Q.run(b);
  assertEquals(resultsProblem(Q.results(r), Q.RULES), null);
  return r;
}

Deno.test("the pauses of steps() stay as they are, and a broken figure in every place never stops a run", () => {
  const b = book({ chapters: [chapter("Paths", UNREADABLE.slice(0, 12).map(([, t]) => section(md(t, rawOf({ ...GOOD, alt: "" })))))] });
  const groups = [...Q.steps(b)].map((x) => x.group);
  assertEquals([...new Set(groups)], [0, 1, 2, 3, 4, 5, 7]);
  assertEquals(says(run(b), "figure_unreadable").length, 12);
});

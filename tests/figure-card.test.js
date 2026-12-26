// deno test --allow-read tests/figure-card.test.js   (from the repo root)
// v4 Create image, Part 5b: the pure rules of the result card (js/figures/card-rules.js), their match with
// the server's Research text, and the real answers of the early test.
import { assert, assertEquals } from "jsr:@std/assert@1";
import "../js/shared/figures.js";
import "../js/sentences.js";
import "../js/shared/figure-numbers.js";
import "../js/figures/card-rules.js";
import { researchText } from "../supabase/functions/generate/lib/context.ts";
import { EMPTY, GOOD, LABELS, types } from "./fixtures/figure-cases.js";

const R = globalThis.kdpFigureCardRules, F = globalThis.kdpFigures, N = globalThis.kdpFigureNumbers;
const DIAGRAMS = F.TYPES.diagram, ALL = [...DIAGRAMS, ...F.TYPES.infographic];
const fig = (type, items, caption = "", alt = "What it shows") => {
  const c = F.check({ v: 1, kind: "drawing", type, items, caption, alt });
  assert(c.figure, `${type}: ${c.error}`);
  return c.figure;
};
const draft = (type, items, ...o) => R.draftOf(fig(type, items, ...o));
/** n labels as steps, however many a type takes: the start of every switch. */
const plain = (type, n) => {
  const names = Array.from({ length: n }, (_, i) => `Label ${i + 1}`);
  const items = { comparison: [["Head", "A", "B"], ...names.map((t, i) => [t, `a${i}`, `b${i}`])], timeline: names.map((label, i) => ({ when: `Day ${i + 1}`, label })),
    tree: names.reduce((out, t, i) => { if (i % 3 === 0) out.push({ label: t, children: [] }); else out.at(-1).children.push(t); return out; }, []) }[type] || names;
  return draft(type, items);
};
const names = (d) => R.fields(d).filter((f) => f.kind === "label" && f.path[0] === "items" && (d.type !== "comparison" || (f.path[1] > 0 && f.path[2] === 0))).map((f) => f.value);

Deno.test("the draft gives the same figure back, for every type at its full size and empty", () => {
  for (const label of Object.values(LABELS)) {
    for (const [type, f] of Object.entries(types(label))) {
      const { figure } = F.check(f);
      if (figure) assertEquals(R.figureOf(R.draftOf(figure)), figure, type);
    }
  }
  for (const [type, items] of Object.entries(EMPTY)) {
    const f = { ...GOOD, type, items, caption: "", alt: "" };
    assertEquals(R.figureOf(R.draftOf(f, true)), f, type);
  }
});

Deno.test("names: every field of every type has its own", () => {
  const all = types(LABELS.real);
  for (const type of ALL) {
    const list = R.fields(R.draftOf(all[type])).map((f) => f.name);
    assertEquals(new Set(list).size, list.length, `${type}: ${list}`);
    assertEquals(list.slice(-2), ["Caption", "Alt text"]);
  }
  const first = (type, n = 3) => R.fields(R.draftOf(all[type])).slice(0, n).map((f) => f.name);
  assertEquals(first("steps"), ["Step 1", "Step 2", "Step 3"]);
  assertEquals(first("cycle", 1), ["Stage 1"]);
  assertEquals(first("pyramid"), ["Level 1 (top)", "Level 2", "Level 3"]);
  assertEquals(first("matrix", 4), ["Top left", "Top right", "Bottom left", "Bottom right"]);
  assertEquals(first("venn", 1), ["Circle 1"]);
  assertEquals(first("timeline"), ["When 1", "Point 1", "When 2"]);
  assertEquals(first("tree"), ["Box 1", "Box 1.1", "Box 1.2"]);
  assertEquals(first("comparison", 5), ["Header 1", "Header 2", "Header 3", "Header 4", "Row 1, column 1"]);
  assertEquals(first("bars"), ["Unit", "Bar 1", "Number 1"]);
  assertEquals(first("numbers"), ["Value 1", "Label 1", "Value 2"]);
  assertEquals(first("icons"), ["Icon 1", "Label 1", "Icon 2"]);
});

Deno.test("the entry of a field is the box of the picture, for every type", async () => {
  globalThis.window ??= globalThis;
  await import("../js/format-rules.js");
  await import("../js/shared/md-grammar.js");
  await import("../js/figures/icons.js");
  await import("../js/figures/layout.js");
  const L =globalThis.kdpFigureLayout, face = { advance: () => 0.5 };
  for (const type of ALL) {
    const f = F.check(types((i, max) => `W${i}`.slice(0, max))[type]).figure;
    const d = R.draftOf(f);
    const out = L.layout(f, { mode: "print", ...L.page("6x9"), fonts: { regular: face, bold: face }, icon: globalThis.kdpFigureIcons.get });
    const entries = new Set(R.fields(d).map((x) => x.entry).filter((e) => e >= 0));
    assertEquals([...entries].sort((a, b) => a - b), [...new Set(out.boxes.map((b) => b.entry))].sort((a, b) => a - b), type);
  }
});

Deno.test("the count line", () => {
  assertEquals(R.countLine(plain("steps", 3)), "LABELS · 3 OF 8");
  assertEquals(R.countLine(plain("tree", 5)), "BOXES · 5 OF 12");
  assertEquals(R.countLine(plain("comparison", 3)), "ROWS · 3 OF 5 · COLUMNS · 3 OF 4");
});

/* ── Lengths ── */

Deno.test("a text that is too long keeps what fits: what stood there stays, the new part is cut", () => {
  const paste = (old, at, text, max = 80) => R.fit(old, old.slice(0, at) + text + old.slice(at), at + text.length, max);
  const big = "x".repeat(5000);
  assertEquals(paste("", 0, big), { value: "x".repeat(80), caret: 80, left: 4920 });
  assertEquals(paste("Sit tall", 4, big).value, `Sit ${"x".repeat(72)}tall`);
  assertEquals(paste("Sit tall", 4, big).caret, 76);
  assertEquals(paste("a".repeat(80), 40, "b"), { value: "a".repeat(80), caret: 40, left: 1 });
  assertEquals(paste("a".repeat(79), 79, "b"), { value: "a".repeat(79) + "b", caret: 80, left: 0 });
  // A selection is replaced by the paste.
  assertEquals(R.fit("Sit tall now", `Sit ${big} now`, 5004, 80).value, `Sit ${"x".repeat(72)} now`);
  // Code points, as figures.js counts; a joined emoji is never cut in half.
  assertEquals(R.size(paste("", 0, "😀".repeat(100)).value), 80);
  const cook = "👩‍🍳";
  const cut = paste("", 0, cook.repeat(40), 80).value;
  assertEquals(cut, cook.repeat(26));
  assertEquals(R.fit("😀a", "😀😁😂a", 6, 3), { value: "😀😁a", caret: 4, left: 1 });
  const arabic = "ادرس لمدة عشر دقائق ".repeat(20);
  assertEquals(paste("", 0, arabic).value, arabic.slice(0, 80));
  // Anything at all: never over the limit, and never a broken character.
  for (const label of Object.values(LABELS)) for (const max of [12, 24, 80]) for (const at of [0, 3]) {
    const r = paste("abcdef", at, label(1, 500).repeat(9), max);
    assert(R.size(r.value) <= max && r.value.isWellFormed() && r.caret <= r.value.length && r.value.startsWith("abcdef".slice(0, at)) && r.value.endsWith("abcdef".slice(at)));
  }
});

Deno.test("the line under a field: from 41 quiet, at 80 full, a cut paste says it", () => {
  assertEquals([40, 41, 79].map((n) => R.lengthWords(n, 80, "label", 0)), ["", "Long label: 41 of 80 characters.", "Long label: 79 of 80 characters."]);
  assertEquals(R.lengthWords(80, 80, "label", 0), "Full: 80 characters at most.");
  assertEquals(R.lengthWords(80, 80, "label", 4920), "Too long: 80 characters at most. The rest was left out.");
  assertEquals([R.lengthWords(100, 200, "caption", 0), R.lengthWords(200, 200, "caption", 0), R.lengthWords(12, 12, "unit", 0)], ["", "Full: 200 characters at most.", "Full: 12 characters at most."]);
  const max = Object.fromEntries(["timeline", "numbers", "bars"].flatMap((t) => R.fields(plain0(t)).map((f) => [f.kind, f.max])));
  assertEquals([max.when, max.value, max.unit, max.label, max.caption, max.alt], [24, 12, 12, 80, 200, 500]);
});
const plain0 = (type) => R.draftOf({ ...GOOD, type, items: EMPTY[type] }, true);

Deno.test("a number is read, never changed; what is wrong is said", () => {
  const good = { "0": 0, "12": 12, "12.5": 12.5, "0.01": 0.01, ".5": 0.5, "7.": 7, "1,200": 1200, "1,000,000,000": 1e9, "1000000000.00": 1e9, " 80 ": 80 };
  for (const [t, v] of Object.entries(good)) assertEquals(R.readNumber(t), { value: v, blank: false, error: "" }, t);
  assertEquals(R.readNumber(""), { value: 0, blank: true, error: "" });
  const bad = { "-3": "Use 0 or more.", "80%": "Use digits only. The sign goes in Unit.", "$5": "Use digits only. The sign goes in Unit.", "ten": "Use digits only, like 1200 or 12.5.", "1.234": "Use 2 decimals at most.",
    "1,20": "Use digits only, like 1200 or 12.5.", "1e9": "Use digits only, like 1200 or 12.5.", ".": "Use digits only, like 1200 or 12.5.", "1000000001": "The most is 1,000,000,000.", "1 200": "Use digits only, like 1200 or 12.5." };
  for (const [t, words] of Object.entries(bad)) assertEquals([R.readNumber(t).error, R.readNumber(t).value], [words, null], t);
  // Everything it accepts is a number the figure takes.
  for (const v of Object.values(good)) assert(F.check({ ...GOOD, type: "bars", items: { unit: "", bars: [{ label: "", value: v }, { label: "", value: 0 }] } }).figure);
});

/* ── Add and remove ── */

Deno.test("at the most: why Add is off, in the words of design 100d, for every type", () => {
  const all = types(LABELS.real);
  const say = Object.fromEntries(ALL.map((t) => [t, R.addOff(R.draftOf(all[t]), "entry")]));
  assertEquals(say, {
    steps: "Steps can have 8 boxes at most. Split it into two figures.",
    cycle: "Cycle can have 6 stages at most. Split it into two figures.",
    comparison: "Comparison can have 5 rows at most. Split it into two figures.",
    timeline: "Timeline can have 10 points at most. Split it into two figures.",
    tree: "Tree can have 12 boxes at most. Split it into two figures.",
    matrix: "Matrix has exactly 4 labels.",
    pyramid: "Pyramid can have 5 levels at most. Split it into two figures.",
    venn: "Venn can have 3 circles at most. Split it into two figures.",
    bars: "Bar chart can have 8 bars at most. Split it into two figures.",
    numbers: "Key numbers can have 4 numbers at most. Split it into two figures.",
    icons: "Icon list can have 6 points at most. Split it into two figures.",
  });
  assertEquals(R.addOff(R.draftOf(all.comparison), "col"), "Comparison can have 4 columns at most. Split it into two figures.");
  assertEquals(R.addOff(R.draftOf(all.tree), ["under", 0]), say.tree);
});

Deno.test("add up to the most, remove down to the fewest: always a figure that passes, and the ids follow", () => {
  for (const type of ALL.filter((t) => t !== "matrix")) {
    let d = plain0(type);
    const L = F.LIMITS[type];
    for (let i = 0; i < 20 && !R.addOff(d, "entry"); i++) {
      const r = R.add(d, "entry");
      assertEquals(R.count(r.draft), R.count(d) + 1);
      assert(R.fields(r.draft).some((f) => JSON.stringify(f.path) === JSON.stringify(r.focus) && f.value === ""), `${type}: the focus is an empty field`);
      d = r.draft;
      assert(F.check(R.figureOf(d)).figure, type);
    }
    assertEquals([R.count(d), new Set(d.ids).size, d.ids.length], [L.max, L.max, L.max], type);
    const last = () => (type === "bars" ? ["items", "bars", 0] : type === "comparison" ? ["row", 1] : ["items", 0]);
    for (let i = 0; i < 20 && !R.removeOff(d, last()); i++) {
      const r = R.remove(d, last());
      d = r.draft;
      assert(R.fields(d).some((f) => JSON.stringify(f.path) === JSON.stringify(r.focus)), `${type}: the focus is a field`);
      assert(F.check(R.figureOf(d)).figure, type);
      assertEquals(d.ids.length, R.count(d));
    }
    assertEquals(R.count(d), L.min, type);
    assert(/^Keep at least \d \w+\.$/.test(R.removeOff(d, last())), R.removeOff(d, last()));
  }
  assertEquals([R.removeOff(plain0("comparison"), ["row", 1]), R.removeOff(plain0("comparison"), ["col", 0]), R.removeOff(plain0("numbers"), ["items", 0]), R.removeOff(plain0("steps"), ["items", 0]), R.removeOff(plain0("tree"), ["items", 0])],
    ["Keep at least 1 row.", "Keep at least 2 columns.", "Keep at least 1 number.", "Keep at least 2 boxes.", "Keep at least 2 boxes."]);
});

Deno.test("remove names, and the entry that goes is the one that was named", () => {
  assertEquals([R.removeName(plain("steps", 3), ["items", 1]), R.removeName(plain("comparison", 3), ["row", 2]), R.removeName(plain("comparison", 3), ["col", 1]), R.removeName(plain0("bars"), ["items", "bars", 1])],
    ["Remove step 2", "Remove row 2", "Remove column 2", "Remove bar 2"]);
  const t = plain("tree", 8);   // 3, 3 and 2 boxes
  assertEquals([R.removeName(t, ["items", 0]), R.removeName(t, ["items", 2]), R.removeName(t, ["items", 1, "children", 0])], ["Remove box 1 and the 2 boxes under it", "Remove box 3 and the box under it", "Remove box 2.1"]);
  assertEquals(names(R.remove(plain("steps", 3), ["items", 1]).draft), ["Label 1", "Label 3"]);
  assertEquals(names(R.remove(t, ["items", 1]).draft), ["Label 1", "Label 2", "Label 3", "Label 7", "Label 8"]);
  assertEquals(names(R.remove(t, ["items", 1, "children", 1]).draft).includes("Label 6"), false);
  const c = R.remove(plain("comparison", 2), ["col", 0]).draft;
  assertEquals(c.items, [["A", "B"], ["a0", "b0"], ["a1", "b1"]]);
  assertEquals(R.remove(plain("comparison", 3), ["row", 2]).draft.items.map((r) => r[0]), ["Head", "Label 1", "Label 3"]);
});

/* ── The type row ── */

Deno.test("every pair of the 8 types, both ways: the labels move over, and the old words come back exactly", () => {
  let pairs = 0;
  for (const from of DIAGRAMS) for (const to of DIAGRAMS) {
    if (from === to) continue;
    let moved = 0;
    for (let n = F.LIMITS[from].min; n <= F.LIMITS[from].max; n++) {
      const d = plain(from, n), why = R.typeOff(d, to);
      assertEquals(why === "", F.fits(to, n), `${from} → ${to}, ${n}`);
      if (why) { assertEquals(R.switchTo(d, to), d); continue; }
      const there = R.switchTo(d, to);
      assertEquals([there.type, names(there), F.check(R.figureOf(there)).error], [to, names(d), null], `${from} → ${to}, ${n}`);
      const back = R.switchTo(there, from);
      assertEquals([back.items, back.ids], [d.items, d.ids], `${from} → ${to} → ${from}, ${n}`);
      assertEquals(R.changed(back, d), false);
      moved++;
    }
    // Matrix has 4 labels and Venn 3 at most: the one pair that can never move.
    assertEquals(moved > 0, ![from, to].every((t) => t === "matrix" || t === "venn"), `${from} → ${to}`);
    pairs++;
  }
  assertEquals(pairs, 56);
  // Through every type and home again.
  let d = plain("comparison", 4);
  const start = d;
  for (const t of ["tree", "matrix", "timeline", "cycle", "pyramid", "steps", "comparison"]) d = R.switchTo(d, t);
  assertEquals(d.items, start.items);
});

Deno.test("why a type is off, and the one line of design 100b", () => {
  const d = plain("steps", 3);
  assertEquals(DIAGRAMS.map((t) => R.typeOff(d, t)).filter(Boolean), ["Matrix needs 4 labels"]);
  assertEquals(R.typeLine(d), "Switching type keeps your labels. No new AI call. Matrix needs 4 labels, so it is off here.");
  assertEquals(R.typeLine(plain("steps", 4)), "Switching type keeps your labels. No new AI call. Venn takes 3 at most, so it is off here.");
  assertEquals(R.typeLine(plain("timeline", 9)), "Switching type keeps your labels. No new AI call. Off here: Steps takes 8 at most, Cycle takes 6 at most, Comparison takes 5 at most, Matrix needs 4 labels, Pyramid takes 5 at most, Venn takes 3 at most.");
  assertEquals(R.typeOff(plain("comparison", 1), "steps"), "Steps needs at least 2");
});

Deno.test("parts another type has no place for: said, kept, and back with a changed label", () => {
  let d = R.switchTo(plain("timeline", 3), "steps");
  assertEquals(R.hidden(d), "Steps does not show the times. They come back when you pick Timeline.");
  d = R.set(d, ["items", 1], "Changed since");
  d = R.remove(d, ["items", 0]).draft;
  d = R.add(d, "entry").draft;
  const back = R.switchTo(d, "timeline");
  assertEquals(back.items, [{ when: "Day 2", label: "Changed since" }, { when: "Day 3", label: "Label 3" }, { when: "", label: "" }]);
  assertEquals(R.hidden(back), "");
  const c = R.switchTo(plain("comparison", 3), "cycle");
  assertEquals(R.hidden(c), "Cycle does not show the header and the other columns. They come back when you pick Comparison.");
  const c2 = R.switchTo(R.remove(c, ["items", 1]).draft, "comparison");
  assertEquals(c2.items, [["Head", "A", "B"], ["Label 1", "a0", "b0"], ["Label 3", "a2", "b2"]]);
  assertEquals(R.hidden(R.switchTo(draft("timeline", [{ when: "", label: "a" }, { when: "", label: "b" }]), "steps")), "");
  // A group whose box is gone: its boxes stand on their own, and no word is lost.
  const t = R.switchTo(R.remove(R.switchTo(plain("tree", 6), "steps"), ["items", 0]).draft, "tree");
  assertEquals(t.items, [{ label: "Label 2", children: [] }, { label: "Label 3", children: [] }, { label: "Label 4", children: ["Label 5", "Label 6"] }]);
});

/* ── Insert, work, the alt text ── */

Deno.test("insertOff: no alt text, a number that is wrong or missing, the size; a draft or a figure", () => {
  assertEquals(R.insertOff(GOOD), "");
  for (const alt of ["", "  \n "]) assertEquals(R.insertOff({ ...GOOD, alt }), "Write the alt text first. It is read aloud on Kindle.");
  const bars = (value) => ({ ...GOOD, type: "bars", items: { unit: "", bars: [{ label: "", value: 1 }, { label: "", value }] } });
  assertEquals([R.insertOff(bars(5)), R.insertOff(bars("5")), R.insertOff(bars("")), R.insertOff(bars("5%"))],
    ["", "", "Type a number for bar 2. 0 is fine.", "Number 2: Use digits only. The sign goes in Unit."]);
  const big = { ...types((i, max) => "計".repeat(max)).comparison };
  assertEquals(F.check(big).error, "size");
  assertEquals(R.insertOff(big), "This figure has too many characters to save. Shorten the labels, the caption or the alt text.");
  assertEquals(R.insertOff(R.draftOf(big)), R.insertOff(big));
});

Deno.test("what counts as work", () => {
  const ai = R.draftOf(GOOD), empty = plain0("steps");
  const work = (origin, draft, start, mode) => R.isWork({ origin, mode, draft, start });
  assertEquals([work("a", ai, ai), work("m", empty, empty), work("m", ai, ai, "edit"), work("a", ai, ai, "edit")], [true, false, false, false]);
  for (const d of [R.set(empty, ["items", 0], "x"), R.set(empty, ["caption"], "x"), R.set(empty, ["alt"], "x"), R.add(empty, "entry").draft, R.switchTo(empty, "venn")]) assert(work("m", d, empty) && work("a", d, empty, "edit"));
  assertEquals(work("m", R.set(R.set(empty, ["items", 0], "x"), ["items", 0], ""), empty), false, "typed and taken away again");
});

Deno.test("the alt text may be out of date after a label, an entry or the type; not after an icon", () => {
  const d = draft("icons", [{ icon: "bed", label: "Sleep" }, { icon: "", label: "Rest" }]);
  assertEquals(R.altKey(R.set(d, ["items", 0, "icon"], "moon")), R.altKey(d));
  assert(R.altKey(R.set(d, ["items", 0, "label"], "Nap")) !== R.altKey(d));
  assert(R.altKey(R.switchTo(plain("steps", 3), "cycle")) !== R.altKey(plain("steps", 3)));
  assertEquals(R.altKey(R.set(plain("steps", 3), ["caption"], "x")), R.altKey(plain("steps", 3)));
});

/* ── Numbers and Research ── */

Deno.test("02 Research: the same text as the server builds, on the same rows", () => {
  const rows = [
    { competitors: [], sources: [], insights: null },
    { competitors: [{ title: " Calm in 10 Minutes " }, { title: null }, { title: "" }], sources: [{ body: "In 2021, 40% said so.\n", citation: "Hale (2021)" }, { body: "  ", citation: null }],
      insights: { loves: [{ text: " Short. " }, { text: "" }, { text: 7 }, null, "loose"], hates: "wrong", gaps: [{ text: "No plan for 5 days", source: "x" }] } },
    { competitors: [{ title: "٣ كتب" }], sources: [{ body: "Rates [Verify: no source] rose 12%.", citation: "" }], insights: { loves: null, hates: [{ text: "Too long" }], gaps: {} } },
  ];
  for (const r of rows) assertEquals(R.researchText(r), researchText(r));
  assert(R.researchText(rows[1]).split("\n").includes("Calm in 10 Minutes"));
});

const lines = (f, text, research = "", from = "your selected text") => {
  const both = [text, research];
  return R.numberLines(R.draftOf(f), { missing: N.unsourced(f, both), claims: N.unsourced(f, []), own: N.unsourced(f, [text]), from });
};
const short = (l) => l.map((x) => `${x.text} ${x.where}: ${x.ok ? "OK" : "Verify"}, ${x.line}${x.target ? ` ${JSON.stringify(x.target)}` : ""}`);

Deno.test("the lines of S10: OK with its source, Verify with its place, and which entry a button takes", () => {
  const f = fig("numbers", [{ value: "10 min", label: "a day" }, { value: "80%", label: "feel better" }, { value: "5", label: "days" }], "", "Three numbers about 80%");
  assertEquals(short(lines(f, "Study 10 minutes.", "It takes 5 days.")), [
    "10 Value 1: OK, from your selected text",
    '80% Value 2: Verify, no source in your selected text or 02 Research ["items",1]',
    "5 Value 3: OK, from 02 Research",
    "80% Alt text: Verify, no source in your selected text or 02 Research",
  ]);
  const b = fig("bars", { unit: "min", bars: [{ label: "Mon", value: 10 }, { label: "Tue", value: 25 }, { label: "Wed", value: 30 }] });
  assertEquals(short(lines(b, "10 and 30.", "", "this section")), ["10 min Number 1: OK, from this section", '25 min Number 2: Verify, no source in this section or 02 Research ["items","bars",1]', "30 min Number 3: OK, from this section"]);
  // OK only for a value. A number in a label shows only when it has no source, and so do the unit, the caption and the alt text.
  const w = { ...fig("bars", { unit: "per 7", bars: [{ label: "Week 1", value: 10 }, { label: "Week 2", value: 25 }] }), caption: "For 3 weeks", alt: "Bars for 4 weeks" };
  assertEquals(short(lines(w, "Week 1: 10. Week 2: 25. Per 7, 3, 4.")).map((x) => x.split(",")[0]), ["10 per 7 Number 1: OK", "25 per 7 Number 2: OK"]);
  const none = lines(w, "10 and 25.").filter((x) => !x.ok).map((x) => x.where);
  assertEquals(["Bar 1", "Bar 2", "Unit", "Caption", "Alt text"].filter((x) => !none.includes(x)), []);
  assertEquals(short(lines(fig("numbers", [{ value: "10", label: "in 6 weeks" }, { value: "5", label: "over 9 days" }]), "10, 5 and 6.")), ["10 Value 1: OK, from your selected text", "5 Value 2: OK, from your selected text", '9 Label 2: Verify, no source in your selected text or 02 Research ["items",1]']);
  assertEquals(short(lines(fig("icons", [{ icon: "", label: "Rest 8 hours" }, { icon: "", label: "Walk" }]), "Rest 8 hours.")), []);
  // At the fewest a number cannot go, so the button goes to its field.
  assertEquals(lines(fig("numbers", [{ value: "80%", label: "" }]), "")[0].target, null);
  // A diagram shows only what has no source, and never removes an entry for it.
  const s = fig("steps", ["Breathe in for 4", "Breathe out for 6"]);
  assertEquals(short(lines(s, "In for 4.")), ["6 Step 2: Verify, no source in your selected text or 02 Research"]);
});

Deno.test("a number in a sentence marked Verify: it is in the text, so the line says that it has no source there", () => {
  const f = fig("steps", ["Put one hand on your belly", "Breathe in 4 counts, out 8 counts"]), text = "Put one hand on your belly. Breathe in for 4 counts and out for 8 counts. [Verify: no source]";
  for (const [from, words] of [["your selected text", "no source in your selected text or 02 Research"], ["this section", "no source in this section or 02 Research"]]) {
    assertEquals(short(lines(f, text, "", from)), [`4 Step 2: Verify, ${words}`, `8 Step 2: Verify, ${words}`]);
  }
});

Deno.test("a third circle the author names Both is the author's own: it stays", () => {
  const d = R.set(R.add(draft("venn", ["Worry", "Tiredness"]), "entry").draft, ["items", 2], "Both"), f = R.figureOf({ ...d, alt: "x" });
  assertEquals([f.items, F.check(f).error, R.insertOff(f), F.find(F.encode(f, "m")).length], [["Worry", "Tiredness", "Both"], null, "", 1]);
});

/* ── Figure 1.1 ── */

Deno.test("the number a figure gets at its place", () => {
  const line = F.encode(GOOD, "a"), md = `One.\n\n${line}\n\nTwo.\n\n${line}\n\nThree.`;
  const book = [{ kind: "intro", sections: [{ id: "i", figures: 1, draft_figures: null }] }, { kind: "chapter", sections: [{ id: "a", figures: 2, draft_figures: 1 }, { id: "b", figures: 0 }] },
    { kind: "chapter", sections: [{ id: "c" }, { id: "d", figures: 9 }] }, { kind: "conclusion", sections: [{ id: "z", figures: 0 }] }];
  const at = (id, text, n) => R.placeLabel(book, id, text, n);
  assertEquals([at("a", "", 0), at("b", "", 0), at("b", md, 0), at("b", md, md.indexOf("Two")), at("b", md, null), at("c", "", 0), at("d", "", 0)],
    ["Figure 1.1", "Figure 1.2", "Figure 1.2", "Figure 1.3", "Figure 1.4", "Figure 2.1", "Figure 2.1"]);
  assertEquals([at("i", "", 0), at("z", "", 0), at("nowhere", "", 0)], ["Figure 1", "Figure 2", ""]);
});

/* ── The real answers of the early test ── */

const REAL = [...Deno.readTextFileSync(new URL("../docs/reviews/2026-12-23-v4-figure-early-test.md", import.meta.url)).matchAll(/^\{"stage":"figure_suggest".*$/gm)].map((m) => JSON.parse(m[0])).filter((x) => x.fits);

Deno.test("the real answers: each opens, keeps its words, and its numbers show at a place of the card", () => {
  assertEquals(REAL.length, 10);
  for (const { figure, numbers } of REAL) {
    const { figure: f, error } = F.check(figure);
    assertEquals(error, null);
    const d = R.draftOf(f), paths = new Set(R.fields(d).map((x) => JSON.stringify(x.path)));
    assertEquals(R.figureOf(d), f);
    assertEquals(R.insertOff(d), "");
    for (const x of numbers) assert(paths.has(JSON.stringify(x.place)), JSON.stringify(x));
    const l = R.numberLines(d, { missing: numbers, claims: N.unsourced(f, []), own: [], from: "your selected text" });
    assertEquals(l.filter((x) => !x.ok).length, numbers.length);
    if (F.TYPES.diagram.includes(f.type)) for (const t of DIAGRAMS) if (!R.typeOff(d, t)) assertEquals(R.switchTo(R.switchTo(d, t), f.type).items, f.items);
  }
});

Deno.test("the real tree with the loose box: one press takes it", () => {
  const tree = REAL.find((x) => x.figure.type === "tree").figure, d = R.draftOf(tree);
  assertEquals([R.count(d), R.removeName(d, ["items", 0]), R.removeOff(d, ["items", 0])], [11, "Remove box 1", ""]);
  const r = R.remove(d, ["items", 0]);
  assertEquals([r.draft.items.map((x) => x.label), r.focus], [["One to sense", "One to settle", "One to release"], ["items", 0, "label"]]);
});

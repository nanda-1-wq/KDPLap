// deno test --allow-read tests/figure-numbers.test.js   (from the repo root)
// v4 Create image, Part 4: which numbers of a figure have no source. The browser's file
// (js/shared/figure-numbers.js) and the server's (lib/figure_numbers.ts) run on every case.
import { assert, assertEquals } from "jsr:@std/assert@1";
import "../js/shared/figures.js";
import "../js/sentences.js";
import "../js/shared/figure-numbers.js";
import * as S from "../supabase/functions/generate/lib/figure_numbers.ts";
import { check } from "../supabase/functions/generate/lib/figures.ts";
import { GOOD, LABELS, types } from "./fixtures/figure-cases.js";

const B = globalThis.kdpFigureNumbers;
const numbers = (t) => {
  const a = B.numbers(t);
  assertEquals(S.numbers(t), a, t);
  for (const x of a) assertEquals(t.slice(x.at, x.end), x.raw, t);
  return a;
};
const fig = (type, items, caption = "", alt = "What it shows") => {
  const c = check({ ...GOOD, type, items, caption, alt });
  assert(c.figure, `${type}: ${c.error}`);
  return c.figure;
};
const unsourced = (f, ...sources) => {
  const a = B.unsourced(f, sources);
  assertEquals(S.unsourced(f, sources), a);
  return a;
};
/** Is `label` sourced by `source`? One label in a list with no other number. */
const ok = (label, source) => unsourced(fig("venn", [label, "Rest"]), source).length === 0;

Deno.test("the word list: words, digits, fractions and percents that are the same number, both ways", () => {
  const same = [
    ["10 min", "ten minutes"], ["25 people", "twenty-five people"], ["25 people", "twenty five people"], ["100 days", "a hundred days"], ["100 days", "one hundred days"],
    ["250 pages", "two hundred and fifty pages"], ["250 pages", "two hundred fifty pages"], ["1,200 steps", "1200 steps"], ["1,200 steps", "twelve hundred steps"],
    ["1,200 steps", "one thousand two hundred steps"], ["10,000 hours", "10k hours"], ["10,000 hours", "ten thousand hours"], ["2,500,000", "2.5 million"], ["2,500,000", "two and a half million"],
    ["3 million", "3,000,000"], ["$5M", "$5 million"], ["1.5 L", "1.50 L"], ["2.5 hours", "two and a half hours"], ["2.5 hours", "2½ hours"], ["2.5 hours", "2 and a half hours"],
    ["12 eggs", "a dozen eggs"], ["24 eggs", "two dozen eggs"], ["6 eggs", "half a dozen eggs"], ["0 waste", "zero waste"],
    ["50% of readers", "half of readers"], ["50% of readers", "1/2 of readers"], ["50% of readers", "½ of readers"], ["50% of readers", "fifty percent of readers"], ["50% of readers", "50 per cent of readers"],
    ["25%", "a quarter"], ["75%", "three quarters"], ["75%", "3/4"], ["75% of adults", "three in four adults"], ["75% of adults", "3 out of 4 adults"], ["20% of adults", "one in five adults"],
    ["2/3 of adults", "two thirds of adults"], ["1/3 of adults", "one third of adults"], ["12.5%", "12.5 percent"], ["9:00", "9 in the morning"], ["9:30", "09:30"],
    ["٣ steps", "3 steps"], ["３ steps", "3 steps"], ["10٪ off", "10% off"], ["10 000", "10 000"], ["24/7 care", "24/7 care"], ["Q3 goals", "Q3 goals"], ["B12", "vitamin B12"],
  ];
  for (const [a, b] of same) assertEquals([ok(a, b), ok(b, a)], [true, true], `${a} = ${b}`);
});

Deno.test("numbers that are not the same stay apart", () => {
  const apart = [
    ["10%", "10 people"], ["10 people", "10%"], ["15 min", "ten minutes"], ["1,200", "120"], ["1,200", "1 of 200"], ["1.5 L", "15 L"], ["1.5 L", "1 and 5"], ["9:30", "9 or 30"],
    ["3 weeks", "Q3 goals"], ["Q3 goals", "3 goals"], ["12", "B12"], ["25", "twenty or five"], ["2 people", "20 people"], ["20", "2020"], ["hundreds of people", "100 people"],
    ["50%", "50 readers"], ["75%", "3 or 4 adults"], ["3 in 4 adults", "3 or 4 adults"], ["7 days", ""], ["10", "10%"], ["1/3", "3"], ["2 people", "Wait a second."],
  ];
  for (const [a, b] of apart) assertEquals(ok(a, b), false, `${a} is not ${b}`);
});

Deno.test("only a source, never a claim: one, ordinals, once, twice, an hour, half an hour", () => {
  for (const label of ["No one knows", "One small step", "One day", "First things first", "Your second try", "Once more", "Twice a day", "An hour of rest", "Half an hour", "The first half", "The other half of it", "Half-asleep", "A third way", "A few hundred", "Phone a friend", "Often", "Attention", "Weight"]) {
    assertEquals(ok(label, ""), true, label);
  }
  for (const [label, source] of [["1 rule", "one rule"], ["2nd try", "the second try"], ["3 times", "the third time"], ["2 times", "twice"], ["1 hour", "an hour"], ["30 min", "half an hour"], ["1 week", "a week"], ["1st", "first"]]) {
    assertEquals([ok(label, source), ok(label, "")], [true, false], label);
  }
  for (const label of ["One year", "One percent", "Half of all adults", "A third of them", "Two moves", "Dozens of moves", "A hundred moves"]) assertEquals(ok(label, ""), false, label);
});

Deno.test("a sentence marked [Verify: no source] is no source; the same number without the mark, or in Research, is", () => {
  const V = "[Verify: no source]", f = fig("venn", ["40% feel looser", "10 min"]);
  const found = (...sources) => unsourced(f, ...sources).map((x) => x.text);
  const marked = `About 40% feel looser in a week. ${V} Sit for ten minutes.`;
  assertEquals(found(marked), ["40%"]);
  assertEquals(found(`Sit for ten minutes. About 40% feel looser in a week. ${V}`), ["40%"]);
  assertEquals(found(`About **40% feel looser.** ${V} Sit for ten minutes.`), ["40%"], "bold: the mark stays with its own sentence");
  assertEquals(found(`About 40% ${V} feel looser. Sit for ten minutes.`), ["40%"], "the mark inside the sentence");
  assertEquals(found(`- About 40% feel looser ${V}\n- Sit for ten minutes`), ["40%"], "a list line is its own sentence");
  assertEquals(found(`About 40% feel looser. ${V} Sit for ten minutes. ${V}`), ["40%", "10"]);
  assertEquals(found(`${marked} In my class, 40% said so.`), []);
  assertEquals(found(marked, "A survey: 40% feel looser."), []);
  assertEquals(found(marked.replace(` ${V}`, "")), []);
});

Deno.test("an hour and a half is 1.5 hours and 90 minutes, not 1 hour", () => {
  for (const t of ["an hour and a half", "One hour and a half"]) {
    assertEquals([ok("1.5 hours", t), ok("90 min", t), ok("1 hour", t), ok("30 min", t)], [true, true, false, false], t);
    assertEquals([ok(t, "90 minutes"), ok(t, "one and a half hours"), ok(t, "an hour"), ok(t, "")], [true, true, false, false], t);
  }
  assertEquals([ok("30 min", "half an hour"), ok("1 hour", "half an hour")], [true, false]);
});

Deno.test("a slash with a space is two numbers; without one it is a fraction, as before", () => {
  const claims = (t) => numbers(t).map((x) => x.claims.join("|"));
  for (const t of ["4 / 6", "4\u00A0/\u00A06", "4 /6", "4/ 6", "4  /  6"]) assertEquals([claims(t), numbers(t).map((x) => x.raw)], [["4", "6"], ["4", "6"]], t);
  assertEquals(["1/2", "3/4", "24/7", "4/6", "1/3"].map(claims), [["50%"], ["75%"], ["24/7"], ["4/6"], ["1/3"]]);
  const text = "Breathe in for a count of four. Breathe out for a count of six or more.";
  assertEquals([ok("4 / 6", text), ok("4/6", text), ok("4 / 6", "")], [true, false, false]);
  assertEquals(unsourced(fig("numbers", [{ value: "4 / 7", label: "in and out" }]), text), [{ text: "7", place: ["items", 0, "value"] }]);
  // As a source: two numbers too, and no longer a part of something.
  assertEquals([ok("4 in, 6 out", "4 / 6"), ok("50% of readers", "1/2 of readers"), ok("50% of readers", "1 / 2")], [true, true, false]);
});

Deno.test("ranges and columns: the percent and the scale count for both ends, and for a column of percents", () => {
  for (const t of ["10-15%", "10 to 15 percent", "10–15%", "10 or 15%"]) assertEquals([ok("10%", t), ok("15%", t), ok(t, "10% and 15%")], [true, true, true], t);
  assertEquals([ok("2 million", "2 to 3 million"), ok("3,000,000", "2-3 million")], [true, true]);
  const table = fig("comparison", [["Food", "Fat %", "Grams"], ["Milk", "4", "8"], ["Percent of day", "7", "2"]]);
  assertEquals(unsourced(table, "4% fat, 8 g, 7% and 2%"), []);
  assertEquals(unsourced(table, "4 fat, 8 g, 7 and 2").map((x) => [x.text, x.place.join(".")]), [["4", "items.1.1"], ["7", "items.2.1"], ["2", "items.2.2"]]);
  assertEquals(numbers("5 in 2024 and 3 in 10 minutes").map((x) => x.claims[0]), ["5", "2024", "3", "10"]);
});

Deno.test("the place: every text of every type is read, and each number has its path", () => {
  const cases = [
    [fig("steps", ["Sit 11", "Lift 12"], "In 13 days", "Shows 14 days"), ["items.0", "items.1", "caption", "alt"]],
    [fig("comparison", [["A 11", "B"], ["C", "D 12"]]), ["items.0.0", "items.1.1"]],
    [fig("timeline", [{ when: "Week 11", label: "Sit 12" }, { when: "", label: "" }]), ["items.0.when", "items.0.label"]],
    [fig("tree", [{ label: "Top 11", children: ["Leaf", "Leaf 12"] }]), ["items.0.label", "items.0.children.1"]],
    [fig("bars", { unit: "per 100 g", bars: [{ label: "Bar 11", value: 12 }, { label: "Bar", value: 0 }] }), ["items.bars.0.label", "items.bars.0.value", "items.bars.1.value", "items.unit"]],
    [fig("numbers", [{ value: "11%", label: "of 12 people" }]), ["items.0.value", "items.0.label"]],
    [fig("icons", [{ icon: "", label: "Eat 11" }, { icon: "", label: "Rest" }]), ["items.0.label"]],
  ];
  for (const [f, want] of cases) assertEquals(unsourced(f, "nothing").map((x) => x.place.join(".")), want, f.type);
  // The text as it stands, and once for each field.
  assertEquals(unsourced(fig("steps", ["Sit ten, then 10, then ٣", "Rest"]), "").map((x) => x.text), ["ten", "٣"]);
});

Deno.test("bars: the value is read with its unit; key numbers: with their label", () => {
  const bars = (unit, value) => fig("bars", { unit, bars: [{ label: "A", value }, { label: "B", value }] });
  const one = (f, s) => unsourced(f, s).map((x) => x.text);
  assertEquals([one(bars("min", 10), "ten minutes"), one(bars("%", 50), "half of them"), one(bars("$", 1200), "$1,200"), one(bars("million", 5), "5 million")], [[], [], [], []]);
  assertEquals([one(bars("%", 10), "10 people"), one(bars("min", 10.5), "10 min"), one(bars("$", 1200), "")], [["10%", "10%"], ["10.5 min", "10.5 min"], ["$1,200", "$1,200"]]);
  assertEquals(one(fig("numbers", [{ value: "5", label: "million readers" }]), "5,000,000 readers"), []);
  assertEquals(one(fig("numbers", [{ value: "5", label: "million readers" }]), "5 readers"), ["5 million"]);
  assertEquals(one(fig("numbers", [{ value: "Half", label: "of readers" }]), ""), ["Half"]);
});

Deno.test("what the layout draws or the figure counts is no claim; another count is", () => {
  const steps = (caption, alt = "", items = ["Sit", "Lift", "Rest"]) => unsourced(fig("steps", items, caption, alt || "x"), "").map((x) => x.text);
  for (const t of ["Three steps to rest", "The 3 easy steps", "Step 1 leads to Step 3", "3 boxes in a row", "Three slow, calm steps"]) assertEquals([steps(t), steps("", t)], [[], []], t);
  assertEquals([steps("Four steps"), steps("Three weeks"), steps("Step 4"), steps("3 kg of steps"), steps("3 minute steps")], [["Four"], ["Three"], ["4"], ["3"], ["3"]]);
  assertEquals(steps("", "", ["Step 1: Sit", "2. Lift", "Stage 3"]), []);
  assertEquals(steps("", "", ["Step 2: Sit", "3. Lift", "Rest 3"]), ["2", "3", "3"]);
  const alt = (type, items, t) => unsourced(fig(type, items, "", t), "").map((x) => x.text);
  assertEquals(alt("matrix", ["a", "b", "c", "d"], "A 2x2 matrix with four boxes, 2 by 2, two rows"), []);
  assertEquals(alt("comparison", [["a", "b"], ["c", "d"], ["e", "f"]], "A table with two columns and 2 rows"), []);
  assertEquals(alt("tree", [{ label: "a", children: ["b", "c"] }, { label: "d", children: [] }], "Two levels, four boxes, two branches"), []);
  assertEquals(alt("timeline", [{ when: "", label: "a" }, { when: "", label: "b" }], "Two dates, 5 days apart"), ["5"]);
});

Deno.test("the count words of Part 5a: techniques, practices, methods, exercises, habits, tips, one and many", () => {
  const table = [["Technique", "When"], ["Box breathing", "At work"], ["Slow walk", "At noon"], ["Body scan", "In bed"]];
  const about = (caption, alt = "x") => unsourced(fig("comparison", table, caption, alt), "").map((x) => x.text);
  for (const w of ["techniques", "practices", "methods", "exercises", "habits", "tips"]) {
    assertEquals([about(`Three calming ${w}`), about("", `A table of 3 ${w}`), about(`Five calming ${w}`)], [[], [], ["Five"]], w);
    // One entry: the word without its s is a count too. The number rule reads "2 habit" as "2 habits".
    assertEquals(unsourced(fig("steps", ["Sit", "Lift"], `A 2 ${w.slice(0, -1)} plan`), ""), [], w);
  }
  // A comparison of three rows and two columns counts 2, 3 and, with its header, 4: "four techniques" is a claim on a list of three.
  assertEquals(unsourced(fig("steps", ["Sit", "Lift", "Rest"], "Four techniques"), "").map((x) => x.text), ["Four"]);
  assertEquals(unsourced(fig("steps", ["Sit", "Lift", "Rest"], "Three calming techniques"), ""), []);
  // Only in the caption and the alt text, and never over a unit.
  assertEquals(unsourced(fig("steps", ["3 techniques", "Lift", "Rest"]), "").map((x) => x.text), ["3"]);
  assertEquals(about("Three minutes of exercises"), ["Three"]);
});

Deno.test("sources: Markdown bold, several texts, nothing at all; the figure is not changed", () => {
  const f = fig("venn", ["Sit 10 min", "Rest 40%"]);
  const before = JSON.stringify(f);
  assertEquals(unsourced(f, "Sit for **10** minutes.", "It is **40**% of the day."), []);
  assertEquals(unsourced(f).map((x) => x.text), ["10", "40%"]);
  assertEquals([B.unsourced(f, null), B.unsourced(f, [null, undefined, 5])].map((x) => x.length), [2, 2]);
  assertEquals(JSON.stringify(f), before);
  assertEquals([B.numbers(null), B.numbers(""), B.numbers(undefined)], [[], [], []]);
});

Deno.test("the twins agree on every figure of the fixture, and on long text, quickly", () => {
  const texts = ["ten minutes and 40% of 1,200 people", "", "Q3 2024, half of 3 in 4, two hundred and fifty and three hundred"];
  for (const label of Object.values(LABELS)) for (const f of Object.values(types(label))) for (const t of texts) unsourced(check(f).figure, t);
  const long = "In 2019, twenty-five of 1,200 people (3 in 4) sat for ten minutes, half a dozen times, 10-15% more. ".repeat(6000);
  const t0 = performance.now();
  numbers(long);
  for (const s of [" ".repeat(50_000), "one ".repeat(20_000), "1,".repeat(30_000), "1/".repeat(30_000), "a hundred and ".repeat(8000), "9:".repeat(30_000)]) numbers(s);
  assert(performance.now() - t0 < 6000, String(performance.now() - t0));
});

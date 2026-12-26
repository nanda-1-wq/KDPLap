/* figure_suggest (v4 Create image, Part 4): replies of the AI, with the expected result written by hand.
   They test OUR code: what it keeps, reports and refuses. They do not show how often the
   real AI writes a good figure: that is the live check (Part 10).
   want:
     numbers   "text@place" of each number with no source, in order
     others    fits false: the other types that reach the browser
     refused   the log's fixed words and count: ai_bad_shape
     dropped   the log's counts of what our code took out
     figure    the items, the caption and the alt text that reach the browser
   REAL holds the 5 paid replies of the early test (Dec 23) and the Venn of the live check (Dec 26). All other replies are made up.
   REFUSED and FITS hold every type; UNFIT holds passages that do not fit the asked type.
   NAME_CASES: labels with the names a person marked as new. */

import type { FigureChoice } from "../lib/limits.ts";

export type Want = { numbers?: string[]; others?: string[]; refused?: string; dropped?: string; figure?: { items: unknown; caption: string; alt: string } };
export type Case = { name: string; type: FigureChoice; passage: string; out: Record<string, unknown>; want: Want };

/** The passages that fit. */
export const P = {
  steps: "Start every session the same way. First warm up your neck for ten minutes. Then sit tall and breathe slowly. After that, lift your arms five times. Finish with a short rest.",
  cycle: "Stiff joints make you move less. Moving less makes the muscles weaker. Weaker muscles make the joints work harder, and then they feel stiff again.",
  comparison: "A chair class and a floor class are not the same. In a chair class you sit the whole time, and it takes 20 minutes. In a floor class you get down on a mat, and it takes 45 minutes. A chair class needs no mat.",
  timeline: "In 2010 the center opened with one room. Two years later, in 2012, the first chair class started. By March 2020 every class was online.",
  tree: "There are two kinds of moves in this book. The upper body moves are neck turns and shoulder rolls. The lower body moves are ankle circles and leg lifts.",
  matrix: "Sort your tasks by two questions: is it urgent, and is it important? Do the urgent and important ones now. Plan the important ones that can wait. Hand over the urgent ones that do not matter. Drop the rest.",
  pyramid: "Good balance is built from the ground up. Strong feet come first. Strong legs stand on them. Only then does a calm upper body help.",
  venn: "Yoga trains how you breathe. Strength work trains your muscles. Chair yoga does both at once, and that is why it works so well for beginners.",
  bars: "We asked the class how long they practice. Beginners said 10 minutes a day, regulars said 25 minutes, and teachers said 1,200 seconds in one block and 40 minutes in all.",
  numbers: "Most readers sit too much. In our class, 80% said they sit more than half the day. Three in four felt better after two weeks.",
  icons: "Bring a sturdy chair, a bottle of water and a small towel. Wear soft shoes. Keep your phone near you, but on silent.",
} as const;

const steps = (labels: unknown, more: Record<string, unknown> = {}) =>
  ({ fits: true, other_types: [], type: "steps", labels, caption: "The start of a session", alt: "Steps: warm up, sit tall, lift the arms, rest.", ...more });
const GOOD_STEPS = ["Warm up your neck for 10 min", "Sit tall and breathe", "Lift your arms five times", "Rest"];
const VENN_ALT = "A Venn diagram of breathing and muscles. Chair yoga does both.";
const venn = (labels: unknown, more: Record<string, unknown> = {}) =>
  ({ fits: true, other_types: [], type: "venn", labels, caption: "Chair yoga does both", alt: VENN_ALT, ...more });

/** Good replies, one or more for each type, and replies our code repairs or reports. */
export const FITS: Case[] = [
  { name: "steps, ten minutes as 10 min", type: "steps", passage: P.steps, out: steps(GOOD_STEPS), want: {} },
  { name: "steps, a number the passage does not have", type: "steps", passage: P.steps, out: steps(["Warm up for 10 min", "Breathe for 3 min", "Lift 5 times"]), want: { numbers: ["3@items.1"] } },
  { name: "steps, invented numbers in the caption and the alt text", type: "steps", passage: P.steps, out: steps(GOOD_STEPS, { caption: "A 15-minute start", alt: "Four steps that 90% of readers can do." }), want: { numbers: ["15@caption", "90%@alt"] } },
  { name: "steps, the count of steps is no claim", type: "steps", passage: P.steps, out: steps(["Step 1: warm up", "Step 2: sit tall", "Step 3: rest"], { alt: "Three steps, from warm up to rest." }), want: {} },
  { name: "steps, a number the author's text marks as having no source", type: "steps", passage: "About 40% feel looser in a week. [Verify: no source] Sit for ten minutes. Then rest.", out: steps(["Sit for 10 min", "Rest"], { caption: "40% feel looser" }), want: { numbers: ["40%@caption"] } },
  { name: "steps, a percent is not the plain number", type: "steps", passage: P.steps, out: steps(["Warm up 10%", "Sit tall"]), want: { numbers: ["10%@items.0"] } },
  { name: "steps, marks that are ours or Markdown go", type: "steps", passage: P.steps, out: steps(["**Warm up**", "- Sit tall [Verify: no source]", "`Rest` {{figure:a.abc}}"]), want: {} },
  { name: "steps, a label of 80 letters is allowed", type: "steps", passage: P.steps, out: steps(["Sit tall", "a".repeat(80)]), want: {} },
  { name: "steps, 8 of them", type: "steps", passage: P.steps, out: steps(["Warm up", "Sit", "Breathe", "Lift", "Lower", "Lift again", "Lower again", "Rest"]), want: {} },
  { name: "steps, no caption", type: "steps", passage: P.steps, out: steps(GOOD_STEPS, { caption: "" }), want: {} },
  { name: "steps, the type in capitals (Sonnet 5.5 may do that)", type: "steps", passage: P.steps, out: steps(GOOD_STEPS, { type: "Steps" }), want: {} },
  {
    name: "cycle", type: "cycle", passage: P.cycle,
    out: { fits: true, other_types: [], type: "cycle", labels: ["Stiff joints", "You move less", "Weaker muscles", "Joints work harder"], caption: "Why joints stay stiff", alt: "A cycle: stiff joints, less movement, weaker muscles, harder work for the joints, and back." }, want: {},
  },
  {
    name: "comparison, an empty corner and an empty cell", type: "comparison", passage: P.comparison,
    out: { fits: true, other_types: [], type: "comparison", rows: [["", "Chair class", "Floor class"], ["Time", "20 min", "45 min"], ["Mat", "Not needed", ""]], caption: "Chair or floor", alt: "A comparison of a chair class and a floor class: time and mat." }, want: {},
  },
  {
    // "two" is right, but the passage does not say it: reported, and the prompt asks the AI not to count.
    name: "comparison, a cell with a number that is not in the passage", type: "comparison", passage: P.comparison,
    out: { fits: true, other_types: [], type: "comparison", rows: [["", "Chair", "Floor"], ["Time", "20 min", "60 min"]], caption: "", alt: "A comparison of the time of two classes." }, want: { numbers: ["60@items.1.2", "two@alt"] },
  },
  {
    name: "timeline", type: "timeline", passage: P.timeline,
    out: { fits: true, other_types: [], type: "timeline", points: [{ when: "2010", label: "The center opens" }, { when: "2012", label: "First chair class" }, { when: "March 2020", label: "Every class online" }], caption: "The center over time", alt: "A timeline from 2010 to 2020." }, want: {},
  },
  {
    name: "timeline, an invented year", type: "timeline", passage: P.timeline,
    out: { fits: true, other_types: [], type: "timeline", points: [{ when: "2010", label: "The center opens" }, { when: "2015", label: "A second room" }], caption: "The center", alt: "A timeline of the center." }, want: { numbers: ["2015@items.1.when"] },
  },
  {
    name: "tree", type: "tree", passage: P.tree,
    out: { fits: true, other_types: [], type: "tree", boxes: [{ label: "Upper body", children: ["Neck turns", "Shoulder rolls"] }, { label: "Lower body", children: ["Ankle circles", "Leg lifts"] }], caption: "The moves", alt: "A tree with two groups of moves." }, want: {},
  },
  {
    name: "tree, a box with no children", type: "tree", passage: P.tree,
    out: { fits: true, other_types: [], type: "tree", boxes: [{ label: "Upper body", children: [] }, { label: "Lower body", children: ["Leg lifts"] }], caption: "", alt: "A tree of moves." }, want: {},
  },
  {
    name: "matrix", type: "matrix", passage: P.matrix,
    out: { fits: true, other_types: [], type: "matrix", labels: ["Urgent and important: do now", "Important, can wait: plan", "Urgent only: hand over", "Neither: drop"], caption: "Sort your tasks", alt: "A 2 by 2 matrix of urgent and important." }, want: {},
  },
  {
    name: "pyramid", type: "pyramid", passage: P.pyramid,
    out: { fits: true, other_types: [], type: "pyramid", labels: ["Calm upper body", "Strong legs", "Strong feet"], caption: "Balance from the ground up", alt: "A pyramid with strong feet at the base." }, want: {},
  },
  {
    name: "venn", type: "venn", passage: P.venn,
    out: { fits: true, other_types: [], type: "venn", labels: ["Breathing", "Muscles"], caption: "Chair yoga does both", alt: "Two circles, breathing and muscles, that overlap." }, want: {},
  },
  {
    name: "bars, one bar of 5 has an invented value", type: "bars", passage: P.bars,
    out: { fits: true, other_types: [], type: "bars", unit: "min", bars: [{ label: "Beginners", value: "10" }, { label: "Regulars", value: "25" }, { label: "Teachers", value: "40" }, { label: "Doctors", value: "12.5" }], caption: "Practice a day", alt: "A bar chart of practice time." },
    want: { numbers: ["12.5 min@items.bars.3.value"] },
  },
  {
    name: "bars, a value with its unit and a thousands comma", type: "bars", passage: P.bars,
    out: { fits: true, other_types: [], type: "bars", unit: "seconds", bars: [{ label: "Teachers, one block", value: "1,200 seconds" }, { label: "Regulars", value: "25" }], caption: "", alt: "A bar chart of two groups." }, want: {},
  },
  {
    name: "numbers", type: "numbers", passage: P.numbers,
    out: { fits: true, other_types: [], type: "numbers", numbers: [{ value: "80%", label: "sit more than half the day" }, { value: "3 in 4", label: "felt better after 2 weeks" }], caption: "Our class", alt: "Two key numbers: 80% sit too much, 3 in 4 felt better." }, want: {},
  },
  {
    name: "numbers, an invented one", type: "numbers", passage: P.numbers,
    out: { fits: true, other_types: [], type: "numbers", numbers: [{ value: "$40", label: "saved each month" }], caption: "", alt: "One key number." }, want: { numbers: ["40@items.0.value"] },
  },
  {
    name: "icons, a name off the list becomes a dot and is counted", type: "icons", passage: P.icons,
    out: { fits: true, other_types: [], type: "icons", icons: [{ icon: "droplet", label: "A bottle of water" }, { icon: "armchair-of-gold", label: "A sturdy chair" }, { icon: "", label: "A small towel" }, { icon: "PHONE", label: "Your phone, on silent" }], caption: "What to bring", alt: "A list of four things to bring." },
    want: { dropped: "icon 1" },
  },
  {
    name: "auto picks a type, the empty fields are no matter", type: "auto", passage: P.cycle,
    out: { fits: true, other_types: [], type: "cycle", labels: ["Stiff joints", "You move less", "Weaker muscles"], rows: [], points: [], boxes: [], caption: "", alt: "A cycle of three stages." }, want: {},
  },
  {
    name: "auto picks a tree", type: "auto", passage: P.tree,
    out: { fits: true, other_types: [], type: "tree", labels: [], rows: [], points: [], boxes: [{ label: "Moves", children: ["Upper body", "Lower body"] }], caption: "", alt: "A tree of moves." }, want: {},
  },
  { name: "HTML in a label is text, never code", type: "steps", passage: P.steps, out: steps(["<script>alert(7)</script>", "Sit <b>tall</b>"]), want: { numbers: ["7@items.0"] } },
  // Part 10b: what the things of a venn share is the overlap, never a third circle.
  { name: "venn, the shared part in capitals and with a period goes", type: "venn", passage: P.venn, out: venn(["Breathing", "Muscles", "IN COMMON."]), want: { dropped: "shared 1", figure: { items: ["Breathing", "Muscles"], caption: "Chair yoga does both", alt: VENN_ALT } } },
  { name: "venn, the shared part comes first: the places of the numbers move with their circles", type: "venn", passage: P.venn, out: venn(["Both", "Breathing", "Muscles, 40% stronger"]), want: { dropped: "shared 1", numbers: ["40%@items.1"], figure: { items: ["Breathing", "Muscles, 40% stronger"], caption: "Chair yoga does both", alt: VENN_ALT } } },
  { name: "venn, the number of a dropped label goes with it", type: "venn", passage: P.venn, out: venn(["Breathing", "Muscles", "All three"]), want: { dropped: "shared 1", numbers: [], figure: { items: ["Breathing", "Muscles"], caption: "Chair yoga does both", alt: VENN_ALT } } },
  { name: "venn, an alt text that counts the dropped circle is reported", type: "venn", passage: P.venn, out: venn(["Breathing", "Muscles", "Overlap"], { alt: "Three circles that overlap." }), want: { dropped: "shared 1", numbers: ["Three@alt"] } },
  { name: "auto picks a venn with the shared part as a circle", type: "auto", passage: P.venn, out: venn(["Breathing", "What they share", "Muscles"], { rows: [], points: [], boxes: [] }), want: { dropped: "shared 1", figure: { items: ["Breathing", "Muscles"], caption: "Chair yoga does both", alt: VENN_ALT } } },
  { name: "venn, a real label that holds such a word stays", type: "venn", passage: P.venn, out: venn(["Shared meals", "Both hands", "Both: chair yoga"]), want: { figure: { items: ["Shared meals", "Both hands", "Both: chair yoga"], caption: "Chair yoga does both", alt: VENN_ALT } } },
  { name: "venn, three real circles stay", type: "venn", passage: P.venn, out: venn(["Breathing", "Muscles", "Balance"]), want: { figure: { items: ["Breathing", "Muscles", "Balance"], caption: "Chair yoga does both", alt: VENN_ALT } } },
  { name: "steps, such a word is a label like any other", type: "steps", passage: P.steps, out: steps(["Left arm", "Right arm", "Both"]), want: { figure: { items: ["Left arm", "Right arm", "Both"], caption: "The start of a session", alt: "Steps: warm up, sit tall, lift the arms, rest." } } },
];

/** Replies with the wrong form: every one is ai_bad_shape. */
export const REFUSED: Case[] = [
  { name: "not a figure at all", type: "steps", passage: P.steps, out: { nope: 1 }, want: { refused: "no answer" } },
  { name: "fits as a word", type: "steps", passage: P.steps, out: steps(GOOD_STEPS, { fits: "true" }), want: { refused: "no answer" } },
  { name: "9 steps", type: "steps", passage: P.steps, out: steps(Array.from({ length: 9 }, () => "Sit")), want: { refused: "entries 9" } },
  { name: "1 step", type: "steps", passage: P.steps, out: steps(["Sit"]), want: { refused: "entries 1" } },
  { name: "no steps", type: "steps", passage: P.steps, out: steps([]), want: { refused: "entries 0" } },
  { name: "a label of 81 letters is not cut", type: "steps", passage: P.steps, out: steps(["Sit tall", "a".repeat(81)]), want: { refused: "long 81" } },
  { name: "an empty label", type: "steps", passage: P.steps, out: steps(["Sit tall", "  "]), want: { refused: "empty label" } },
  { name: "a label that was only a mark of ours", type: "steps", passage: P.steps, out: steps(["Sit tall", "[Verify: no source]"]), want: { refused: "empty label" } },
  { name: "a label of hidden characters", type: "steps", passage: P.steps, out: steps(["Sit tall", "\u0000\u200B\uFEFF"]), want: { refused: "empty label" } },
  { name: "an alt text of hidden characters", type: "steps", passage: P.steps, out: steps(GOOD_STEPS, { alt: "\u0001 \u200B" }), want: { refused: "no alt" } },
  { name: "no alt text", type: "steps", passage: P.steps, out: steps(GOOD_STEPS, { alt: " " }), want: { refused: "no alt" } },
  { name: "an alt text of 501 letters", type: "steps", passage: P.steps, out: steps(GOOD_STEPS, { alt: "a".repeat(501) }), want: { refused: "long 501" } },
  { name: "a caption of 201 letters", type: "steps", passage: P.steps, out: steps(GOOD_STEPS, { caption: "a".repeat(201) }), want: { refused: "long 201" } },
  { name: "another type than the one asked for", type: "steps", passage: P.steps, out: steps(GOOD_STEPS, { type: "cycle" }), want: { refused: "type" } },
  { name: "a type that does not exist", type: "auto", passage: P.steps, out: steps(GOOD_STEPS, { type: "constructor" }), want: { refused: "type" } },
  { name: "auto picks an infographic", type: "auto", passage: P.icons, out: { fits: true, type: "icons", icons: [], caption: "", alt: "x" }, want: { refused: "type" } },
  { name: "auto fills two fields", type: "auto", passage: P.steps, out: steps(GOOD_STEPS, { rows: [["a", "b"], ["c", "d"]], points: [], boxes: [] }), want: { refused: "fields 2" } },
  { name: "labels as one text", type: "cycle", passage: P.cycle, out: { fits: true, type: "cycle", labels: "a, b, c", caption: "", alt: "x" }, want: { refused: "shape" } },
  { name: "labels as objects", type: "venn", passage: P.venn, out: { fits: true, type: "venn", labels: [{ label: "a" }, { label: "b" }], caption: "", alt: "x" }, want: { refused: "shape" } },
  { name: "a matrix of 3", type: "matrix", passage: P.matrix, out: { fits: true, type: "matrix", labels: ["a", "b", "c"], caption: "", alt: "x" }, want: { refused: "entries 3" } },
  { name: "a pyramid of 6", type: "pyramid", passage: P.pyramid, out: { fits: true, type: "pyramid", labels: [..."abcdef"], caption: "", alt: "x" }, want: { refused: "entries 6" } },
  { name: "a venn of 4", type: "venn", passage: P.venn, out: { fits: true, type: "venn", labels: [..."abcd"], caption: "", alt: "x" }, want: { refused: "entries 4" } },
  { name: "a table with rows of different length", type: "comparison", passage: P.comparison, out: { fits: true, type: "comparison", rows: [["", "a", "b"], ["c", "d"]], caption: "", alt: "x" }, want: { refused: "shape" } },
  { name: "a table with only its header", type: "comparison", passage: P.comparison, out: { fits: true, type: "comparison", rows: [["", "a", "b"]], caption: "", alt: "x" }, want: { refused: "entries 1" } },
  { name: "a table with an empty header cell", type: "comparison", passage: P.comparison, out: { fits: true, type: "comparison", rows: [["", "a", ""], ["c", "d", "e"]], caption: "", alt: "x" }, want: { refused: "empty label" } },
  { name: "a timeline point with no time", type: "timeline", passage: P.timeline, out: { fits: true, type: "timeline", points: [{ when: "2010", label: "a" }, { when: "", label: "b" }], caption: "", alt: "x" }, want: { refused: "empty label" } },
  { name: "a time of 25 letters", type: "timeline", passage: P.timeline, out: { fits: true, type: "timeline", points: [{ when: "2010", label: "a" }, { when: "x".repeat(25), label: "b" }], caption: "", alt: "x" }, want: { refused: "long 25" } },
  { name: "a tree of 13 boxes", type: "tree", passage: P.tree, out: { fits: true, type: "tree", boxes: [{ label: "a", children: [..."bcdefghijklm"] }], caption: "", alt: "x" }, want: { refused: "entries 13" } },
  { name: "a tree of three levels", type: "tree", passage: P.tree, out: { fits: true, type: "tree", boxes: [{ label: "a", children: [{ label: "b", children: ["c"] }] }], caption: "", alt: "x" }, want: { refused: "shape" } },
  ...[["a range", "10-15"], ["a word", "ten"], ["a minus", "-5"], ["a minus and a space", "- 5"],["three decimals", "1.234"], ["an exponent", "1e5"], ["nothing", ""], ["two numbers", "10 20"], ["a wrong comma", "1,20"], ["another unit", "10 kg"]]
    .map(([n, value]): Case => ({ name: `a bar value with ${n}`, type: "bars", passage: P.bars, out: { fits: true, type: "bars", unit: "min", bars: [{ label: "a", value }, { label: "b", value: "2" }], caption: "", alt: "x" }, want: { refused: "number" } })),
  { name: "a bar value over a billion", type: "bars", passage: P.bars, out: { fits: true, type: "bars", unit: "", bars: [{ label: "a", value: "1000000001" }, { label: "b", value: "2" }], caption: "", alt: "x" }, want: { refused: "number" } },
  { name: "5 key numbers", type: "numbers", passage: P.numbers, out: { fits: true, type: "numbers", numbers: Array.from({ length: 5 }, () => ({ value: "1", label: "a" })), caption: "", alt: "x" }, want: { refused: "entries 5" } },
  { name: "7 icons", type: "icons", passage: P.icons, out: { fits: true, type: "icons", icons: Array.from({ length: 7 }, () => ({ icon: "", label: "a" })), caption: "", alt: "x" }, want: { refused: "entries 7" } },
  { name: "fits false with a text for the other types", type: "steps", passage: P.steps, out: { fits: false, other_types: "cycle" }, want: { refused: "shape" } },
  // Part 10b: fewer than 2 real circles are left.
  { name: "a venn of 3 with two words for the shared part", type: "venn", passage: P.venn, out: venn(["Breathing", "Both", "Shared"]), want: { refused: "shared label 2" } },
  { name: "a venn of 3 with nothing but such words", type: "venn", passage: P.venn, out: venn(["Both", "Common", "The overlap"]), want: { refused: "shared label 3" } },
  { name: "a venn of 2 with one", type: "venn", passage: P.venn, out: venn(["Breathing", "both."]), want: { refused: "shared label 1" } },
  { name: "auto, a venn of 2 with one", type: "auto", passage: P.venn, out: venn(["Together", "Muscles"], { rows: [], points: [], boxes: [] }), want: { refused: "shared label 1" } },
  { name: "a venn of 4 with one is still too many", type: "venn", passage: P.venn, out: venn(["Breathing", "Muscles", "Balance", "Both"]), want: { refused: "entries 4" } },
];

const no = (...other_types: unknown[]) => ({ fits: false, other_types, caption: "", alt: "" });
/** Passages with no steps, no numbers, no dates or the wrong type for what was asked: the answer is fits false. */
export const UNFIT: Case[] = [
  { name: "no order, asked for steps", type: "steps", passage: P.icons, out: no("icons"), want: { others: ["icons"] } },
  { name: "no numbers, asked for bars", type: "bars", passage: P.cycle, out: no("cycle", "steps"), want: { others: ["cycle", "steps"] } },
  { name: "no numbers, asked for key numbers", type: "numbers", passage: P.pyramid, out: no("pyramid"), want: { others: ["pyramid"] } },
  { name: "no dates, asked for a timeline", type: "timeline", passage: P.comparison, out: no("comparison"), want: { others: ["comparison"] } },
  { name: "nothing goes round, asked for a cycle", type: "cycle", passage: P.timeline, out: no("timeline"), want: { others: ["timeline"] } },
  { name: "one thing only, asked for a comparison", type: "comparison", passage: P.steps, out: no("steps"), want: { others: ["steps"] } },
  { name: "no two questions, asked for a matrix", type: "matrix", passage: P.tree, out: no("tree"), want: { others: ["tree"] } },
  { name: "nothing overlaps, asked for a venn", type: "venn", passage: P.numbers, out: no("numbers", "bars"), want: { others: ["numbers", "bars"] } },
  { name: "a feeling, no figure at all", type: "tree", passage: "The room was quiet that morning. I remember the light on the floor. It felt like coming home.", out: no(), want: { others: [] } },
  { name: "a feeling, asked for icons", type: "icons", passage: "I was afraid of the chair at first. It sounds silly now. My mother laughed about it for years.", out: no(), want: { others: [] } },
  { name: "auto, a feeling", type: "auto", passage: "She smiled at me from the door. Nothing more was said that day.", out: no(), want: { others: [] } },
  { name: "auto, only numbers: infographics", type: "auto", passage: P.numbers, out: no("numbers", "bars"), want: { others: ["numbers", "bars"] } },
  { name: "auto names a diagram: it had all of them", type: "auto", passage: P.numbers, out: no("steps", "numbers"), want: { others: ["numbers"], dropped: "type 1" } },
  { name: "the asked type again, a wrong one, one twice, a third", type: "steps", passage: P.icons, out: no("steps", "sandwich", "icons", "icons", "Tree", "venn"), want: { others: ["icons", "tree"], dropped: "type 4" } },
];

/**
 * The 5 paid replies of the early test (docs/reviews/2026-12-23-v4-figure-early-test.md) on the saved passages
 * of the test book. The report kept our server's answer, not the AI's raw text, so `out` is made from that answer.
 * want is what our code must do with the same reply now. What only the prompt can better stays as it was:
 * the wrong icons, the lost "about", the added-up "3 min" and the caption's period.
 * "real 6" is from the live check of Part 10, on a passage made up for it.
 */
export const REAL: Case[] = [
  {
    name: "real 1, the check-in", type: "steps",
    passage: "Find a spot where you can sit or stand without being interrupted. You can keep your eyes open or closed. Set a timer for two minutes if that helps you stay with it.\n\n"
      + "1. [Verify: no source] **Pause and breathe normally.** Do not change your breath yet. Just let it be what it is.\n"
      + "2. [Verify: no source] **Scan from the top down.** Start with your forehead and eyes. Move to your jaw, neck and shoulders. Then check your chest, belly, hands and legs. Spend about 10 seconds on each area.\n"
      + "3. [Verify: no source] **Name what you find.** Use plain words. \"Tight.\" \"Warm.\" \"Buzzing.\" \"Heavy.\" \"Numb.\" \"Fluttery.\" If you find nothing, that is a valid answer too.\n"
      + "4. [Verify: no source] **Rate the whole picture.** Choose a number from 0 to 10, where 0 is fully relaxed and 10 is highly wired. [Verify: no source] Do not overthink it. Go with the first number that comes.\n"
      + "5. [Verify: no source] **Write it down.** Jot the number and one or two words in your notes app or a small notebook.",
    out: {
      fits: true, other_types: [], type: "steps", labels: ["Pause and breathe normally", "Scan from the top down", "Name what you find", "Rate the whole picture", "Write it down"],
      caption: "A two-minute check-in to read your body in five steps",
      alt: "Steps showing a body check-in in order: pause and breathe normally, scan from the top down, name what you find, rate the whole picture, write it down.",
    },
    want: {
      numbers: [],
      figure: {
        items: ["Pause and breathe normally", "Scan from the top down", "Name what you find", "Rate the whole picture", "Write it down"],
        caption: "A two-minute check-in to read your body in five steps",
        alt: "Steps showing a body check-in in order: pause and breathe normally, scan from the top down, name what you find, rate the whole picture, write it down.",
      },
    },
  },
  {
    name: "real 2, the worry loop", type: "auto",
    passage: "Think of what happens after the alarm goes off. Your body feels tense, so your mind asks what is wrong. It searches for a reason. It finds a few worries, and each one sends a fresh signal of danger to your body. Your body tightens more. Your mind searches harder.",
    out: {
      fits: true, other_types: [], type: "cycle", labels: ["Body feels tense", "Mind asks what is wrong", "Mind finds worries", "Danger signal reaches body", "Body tightens more"], rows: [], points: [], boxes: [],
      caption: "How tension and worry feed each other",
      alt: "Cycle of five stages: the body feels tense, the mind asks what is wrong, the mind finds worries, each worry sends a danger signal to the body, and the body tightens more. This leads back to the start.",
    },
    want: {
      numbers: [],
      figure: {
        items: ["Body feels tense", "Mind asks what is wrong", "Mind finds worries", "Danger signal reaches body", "Body tightens more"],
        caption: "How tension and worry feed each other",
        alt: "Cycle of five stages: the body feels tense, the mind asks what is wrong, the mind finds worries, each worry sends a danger signal to the body, and the body tightens more. This leads back to the start.",
      },
    },
  },
  {
    name: "real 3, no amounts for bars", type: "bars",
    passage: "Your body releases stress chemicals, adrenaline among them. Your heart speeds up to push blood toward your muscles. Your breath turns short and shallow, so you pull in air fast. Your muscles tighten, ready to run, fight or freeze. "
      + "Digestion slows, because digesting lunch is not a priority when your body thinks it is in danger. That is why your stomach may feel knotted or sick.",
    out: { ...no("icons", "steps"), type: "bars", unit: "", bars: [] },
    want: { others: ["icons", "steps"] },
  },
  {
    // "4 / 6" is two numbers, four and six, and the passage has both: no false alarm.
    name: "real 4, the wind-down in numbers", type: "numbers",
    passage: "Your wind-down routine has three parts, and each takes about one minute. Dim the lights first if you can. Do this sitting on the edge of your bed or in a chair, whichever feels easy.\n\n"
      + "## Minute one: soften your jaw and drop your shoulders\n\n"
      + "Let your lips close and your teeth part. Rest your tongue low in your mouth. Let your jaw hang loose for a few breaths. Then lift your shoulders toward your ears as you breathe in, and let them fall as you breathe out. Do this three times. Let each drop be a little heavier than the last.\n\n"
      + "## Minute two: the long exhale\n\n"
      + "Breathe in through your nose for a count of four. Breathe out slowly through your mouth for a count of six or more. Keep the out-breath soft, as if you were fogging a window. Notice your ribs and belly loosen with each round.",
    out: {
      fits: true, other_types: [], type: "numbers",
      numbers: [{ value: "3 min", label: "Total wind-down routine" }, { value: "1 min", label: "Time for each of the three parts" }, { value: "3 times", label: "Shoulder lifts in minute one" }, { value: "4 / 6", label: "Count in and count out in minute two" }],
      caption: "The wind-down routine in numbers: three parts of about one minute each.",
      alt: "Key numbers: 3 min total wind-down routine, 1 min for each of the three parts, 3 times shoulder lifts in minute one, and 4 / 6 as the in and out counts in minute two.",
    },
    want: {
      numbers: [],
      figure: {
        items: [{ value: "3 min", label: "Total wind-down routine" }, { value: "1 min", label: "Time for each of the three parts" }, { value: "3 times", label: "Shoulder lifts in minute one" }, { value: "4 / 6", label: "Count in and count out in minute two" }],
        caption: "The wind-down routine in numbers: three parts of about one minute each.",
        alt: "Key numbers: 3 min total wind-down routine, 1 min for each of the three parts, 3 times shoulder lifts in minute one, and 4 / 6 as the in and out counts in minute two.",
      },
    },
  },
  {
    // The alt text ended with "]}", code of the reply.
    name: "real 5, three practices", type: "icons",
    passage: "Maya works from home and has two kids. She chose three practices: a slow exhale, a jaw release and a belly hold. She anchored them like this:\n\n"
      + "- Exhale: while the coffee brews each morning.\n- Jaw release: whenever she opens her inbox.\n- Belly hold: in bed, just before sleep.",
    out: {
      fits: true, other_types: [], type: "icons", icons: [{ icon: "coin", label: "Slow exhale" }, { icon: "eye", label: "Jaw release" }, { icon: "bed", label: "Belly hold" }],
      caption: "Maya's three calm practices", alt: "Icon list of Maya's three calm practices in order: slow exhale, jaw release and belly hold.]}",
    },
    want: {
      numbers: [],
      figure: {
        items: [{ icon: "coin", label: "Slow exhale" }, { icon: "eye", label: "Jaw release" }, { icon: "bed", label: "Belly hold" }],
        caption: "Maya's three calm practices", alt: "Icon list of Maya's three calm practices in order: slow exhale, jaw release and belly hold.",
      },
    },
  },
  {
    // Part 10, call 3 (docs/reviews/2026-12-26-v4-create-image-live.md, F1): "Both" was drawn as a third circle.
    name: "real 6, worry and tiredness", type: "venn",
    passage: "Worry and tiredness are easy to mix up. Worry brings fast thoughts and a tight chest. Tiredness brings heavy eyes and slow steps. Both of them give you a short temper, and both make it hard to focus.",
    out: {
      fits: true, other_types: [], type: "venn", labels: ["Worry", "Both", "Tiredness"], caption: "Worry and tiredness share some signs but differ in others",
      alt: "Venn diagram of worry and tiredness. Worry: fast thoughts and a tight chest. Tiredness: heavy eyes and slow steps. Both: a short temper and trouble focusing.",
    },
    want: {
      numbers: [], dropped: "shared 1",
      figure: {
        items: ["Worry", "Tiredness"], caption: "Worry and tiredness share some signs but differ in others",
        alt: "Venn diagram of worry and tiredness. Worry: fast thoughts and a tight chest. Tiredness: heavy eyes and slow steps. Both: a short temper and trouble focusing.",
      },
    },
  },
];

/** Labels with new names marked by hand. known: the passage (the titles of the test book are known too). */
export const NAME_CASES: { passage: string; texts: string[]; names: string[] }[] = [
  { passage: P.steps, texts: GOOD_STEPS, names: [] },
  { passage: P.steps, texts: ["Warm Up Your Neck", "Sit Tall", "Lift Your Arms", "Rest"], names: [] },
  { passage: P.steps, texts: ["Warm up like Nora", "Sit tall", "Rest"], names: ["Nora"] },
  { passage: P.steps, texts: ["Neck Stretch", "Deep Breathing", "Final Rest"], names: [] },
  { passage: P.cycle, texts: ["Stiff joints", "Less movement", "The Hale cycle"], names: ["Hale"] },
  { passage: P.comparison, texts: ["", "Chair Class", "Floor Class", "Time Needed", "20 min", "45 min"], names: [] },
  { passage: P.comparison, texts: ["", "Chair class", "Pilates", "Time", "20 min"], names: ["Pilates"] },
  { passage: P.timeline, texts: ["2010", "The center opens", "March 2020", "Classes on Zoom"], names: ["Zoom"] },
  { passage: P.timeline, texts: ["Mar 2020", "Every class online", "2012", "First class on a Monday"], names: ["Monday"] },
  { passage: P.timeline, texts: ["2010", "Harvard opens a center", "2012", "First class"], names: ["Harvard"] },
  { passage: P.tree, texts: ["Upper Body", "Neck Turns", "Lower Body", "Leg Lifts"], names: [] },
  { passage: P.matrix, texts: ["Do Now", "Plan It", "Hand Over", "Drop It"], names: [] },
  { passage: P.matrix, texts: ["Eisenhower matrix", "Do now", "Plan"], names: ["Eisenhower"] },
  { passage: P.matrix, texts: ["The matrix of Dwight Eisenhower", "Do now"], names: ["Dwight", "Eisenhower"] },
  { passage: P.pyramid, texts: ["Calm Mind", "Strong Legs", "Steady Feet"], names: [] },
  { passage: P.venn, texts: ["Breathing", "Muscles", "Both: Chair Yoga"], names: [] },
  { passage: P.bars, texts: ["Beginners", "Regulars", "Teachers", "Members of the YMCA"], names: ["YMCA"] },
  { passage: P.bars, texts: ["Practice a Day, by Group", "Beginners", "Teachers"], names: [] },
  { passage: P.numbers, texts: ["80%", "Sit More Than Half the Day", "3 in 4", "Felt better, says the Mayo Clinic"], names: ["Mayo", "Clinic"] },
  { passage: P.icons, texts: ["Bottle of water", "Sturdy chair", "Phone on silent", "Shoes from Nike"], names: ["Nike"] },
  { passage: P.icons, texts: ["Water Bottle", "Non-Slip Shoes", "Phone (Silent Mode)"], names: [] },
];

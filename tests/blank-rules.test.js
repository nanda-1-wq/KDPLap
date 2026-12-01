// deno test --allow-read tests/blank-rules.test.js   (from the repo root)
// E18 Part 4: the [ ] blank rule of the browser (js/blank-rules.js) and its parity with the
// server's (supabase/functions/generate/lib/blanks.ts, plan P-3). Also the 07 rule part_blanks
// (js/qc-rules.js) and the 08 Ready box lines (js/format-rules.js) that read it.
import { assertEquals } from "jsr:@std/assert@1";
import { BLANK_ALLOW, BLANK_RE, findBlanks } from "../supabase/functions/generate/lib/blanks.ts";
import "../js/blank-rules.js";
import "../js/format-rules.js";
import "../js/word-budget.js";
import "../js/sentences.js";
import "../js/text-checks.js";
import "../js/export-rules.js";
import "../js/section-check-key.js";
import "../js/qc-promise-key.js";
import "../js/qc-lists.js";
import "../js/qc-glyphs.js";
import "../js/qc-rules.js";

const B = globalThis.kdpBlanks;
const F = globalThis.kdpFormatRules;
const Q = globalThis.kdpQcRules;
const texts = (md) => B.find(md).map((b) => b.text);

// The cases both rules run on (plan P-3 and the Tests section).
const CASES = [
  "Thank you to [name], who [what they did]. Your support made this book possible.",
  "Thank you to [group] for sharing your stories with me.",
  "[Add one sentence about your own experience with the topic.]",
  "Studies show it works. [Verify: no source] Then [name] helped.",
  "Read [the guide](https://example.com) and [this one](/x) first, then [name].",
  "Nested [[name]] and [a [b] c] and [outer [inner text] end].",
  "\"[T]he mind is [sic] a garden,\" she said [...] [emphasis added] [Sic!] [ … ] [Italics Mine] [her].",
  "Two lines [no\nblank] here.",
  "Short [ab] and [abc] and [  x ].",
  `Long [${"x".repeat(200)}] and too long [${"y".repeat(201)}].`,
  "Escaped \\[name\\] stays a blank in Markdown text.",
  "Empty [] and [ ] and [  ].",
  "Link-like [name] (with a space) is a blank; [name](url) is not.",
  "",
];

Deno.test("blank rule: the same pattern and allow-list as lib/blanks.ts", () => {
  assertEquals(B.RE.source, BLANK_RE.source);
  assertEquals(B.RE.flags, BLANK_RE.flags);
  assertEquals(B.ALLOW, [...BLANK_ALLOW]);
});

Deno.test("blank rule: parity with lib/blanks.ts on every case", () => {
  for (const md of CASES) assertEquals(B.find(md), findBlanks(md), md);
  assertEquals(B.find(null), findBlanks(null));
  assertEquals(B.find(undefined), []);
});

Deno.test("blank rule: what is a blank and what is not", () => {
  // The Verify mark is the source mark, never a blank.
  assertEquals(texts("A claim. [Verify: no source]"), []);
  assertEquals(texts("[Verify: no source] [Verify: add one]"), ["Verify: add one"]);
  // A Markdown link is not a blank; a bracket followed by a space and "(" is.
  assertEquals(texts("[the guide](https://example.com)"), []);
  assertEquals(texts("[name] (see below)"), ["name"]);
  // Nested brackets: only the inner run with no bracket in it.
  assertEquals(texts("[[name]]"), ["name"]);
  assertEquals(texts("[a [b] c]"), []);   // "b" is 1 character
  assertEquals(texts("[outer [inner text] end]"), ["inner text"]);
  // The allow-list: editor's marks, any case, trimmed.
  assertEquals(texts("[sic] [SIC!] [...] [ … ] [emphasis added] [Emphasis mine] [italics added] [italics mine]"), []);
  // Inside a real quote: "[T]he" is 1 character; "[her]" is a blank (R3: warn only).
  assertEquals(texts("\"[T]he cost [sic] fell, [her] words.\""), ["her"]);
  // 3 to 200 characters on one line.
  assertEquals(texts("[ab] [abc]"), ["abc"]);
  assertEquals(texts(`[${"x".repeat(200)}]`).length, 1);
  assertEquals(texts(`[${"x".repeat(201)}]`), []);
  assertEquals(texts("[two\nlines]"), []);
  // Offsets hold the brackets.
  const md = "Thank you to [name].";
  const [b] = B.find(md);
  assertEquals(md.slice(b.start, b.end), "[name]");
  assertEquals(b.text, "name");
});

Deno.test("blank rule: count and list", () => {
  const ack = "Thank you to [name], who [what they did]. Thank you to [group]. Thank you to [name] again.";
  assertEquals(B.count(ack), 4);
  assertEquals(B.count(""), 0);
  assertEquals(B.list(ack), "[name], [what they did], [group]");   // different blanks, in order (design 88)
  assertEquals(B.list(ack, 2), "[name], [what they did], and 1 more");
  assertEquals(B.list("[one] [two] [three] [four] [five]"), "[one], [two], [three], and 2 more");
  const long = `[${"Add one sentence about your own experience with the topic of this book."}]`;
  assertEquals(B.list(long), "[Add one sentence about your own experie…]");
  assertEquals(B.list("no blanks"), "");
});

/* ── 07 part_blanks (design 88, R2) ── */

const PID = { preface: "90000000-0000-4000-8000-000000000001", acknowledgments: "90000000-0000-4000-8000-000000000002", dedication: "90000000-0000-4000-8000-000000000003" };
const VID = "80000000-0000-4000-8000-000000000001";
const ACK = "Thank you to [name], who [what they did]. Thank you to [group] and [name].";
const qcOf = ({ files = [], parts = [] } = {}) => ({
  data: { book: { title: "Book", trim: "6x9" }, chapters: [], known: { brief: {}, research: [] }, book_parts: files },
  book_parts: parts, dismissed: [], promise: [], format: {}, positioning: {},
});
const part = (kind, extra = {}) => ({ id: PID[kind], kind, enabled: true, status: "final", version_id: VID, words: 20, ...extra });

Deno.test("07 part_blanks: in group 4, for parts in the files only, no Mark as OK", () => {
  assertEquals(Q.RULES.includes("part_blanks"), true);
  assertEquals(Q.NO_OK.includes("part_blanks"), true);
  const res = Q.run(qcOf({ files: [{ kind: "acknowledgments", version_id: VID, content: ACK }], parts: [part("acknowledgments")] }));
  const items = res.items.filter((x) => x.rule === "part_blanks");
  assertEquals(items.length, 1);
  assertEquals(items[0].g, 4);
  assertEquals(items[0].key, `${PID.acknowledgments}|${VID}`);
  assertEquals(items[0].section_id, null);
  assertEquals(items[0].message, "Acknowledgments still has 4 blanks: [name], [what they did], [group].");
  // One blank: the singular.
  const one = Q.run(qcOf({ files: [{ kind: "preface", version_id: VID, content: "Hello. [Add your story.]" }], parts: [part("preface")] }));
  assertEquals(one.items.find((x) => x.rule === "part_blanks").message, "Preface still has 1 blank: [Add your story.].");
  // Filled, or not in the files (off, or Draft: the server's list leaves it out): no item.
  assertEquals(Q.run(qcOf({ files: [{ kind: "acknowledgments", version_id: VID, content: "Thank you to Sam." }], parts: [part("acknowledgments")] })).items.filter((x) => x.rule === "part_blanks").length, 0);
  assertEquals(Q.run(qcOf({ files: [], parts: [part("acknowledgments", { status: "draft" })] })).items.filter((x) => x.rule === "part_blanks").length, 0);
  // The review request page and Also by have no text: never an item.
  assertEquals(Q.run(qcOf({ files: [{ kind: "review_request", version_id: null, content: null }], parts: [part("acknowledgments")] })).items.filter((x) => x.rule === "part_blanks").length, 0);
  // A dismissal never hides it (0036 refuses one anyway); the verdict counts it.
  const q = qcOf({ files: [{ kind: "acknowledgments", version_id: VID, content: ACK }], parts: [part("acknowledgments")] });
  const r = Q.run(q);
  assertEquals(Q.verdict(Q.results(r), q).open >= 1, true);
});

/* ── 08 Ready box (design 88) ── */

Deno.test("08 partsWithBlanks: the parts in the files with blanks, book order, and the line", () => {
  const files = [
    { kind: "dedication", version_id: VID, content: "For [name]." },
    { kind: "preface", version_id: VID, content: "No blanks here [sic]." },
    { kind: "acknowledgments", version_id: VID, content: ACK },
    { kind: "review_request", version_id: null, content: null },
  ];
  const list = F.partsWithBlanks(files);
  assertEquals(list, [{ kind: "dedication", name: "Dedication", n: 1 }, { kind: "acknowledgments", name: "Acknowledgments", n: 4 }]);
  assertEquals(F.partBlanksText(list[0]), "Dedication has 1 [ ] blank.");
  assertEquals(F.partBlanksText(list[1]), "Acknowledgments has 4 [ ] blanks.");
  assertEquals(F.partsWithBlanks(null), []);
  assertEquals(F.partsWithBlanks([{ kind: "nope", content: "[name]" }]), []);
});

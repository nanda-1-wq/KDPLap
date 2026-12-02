// generate lib tests: part_draft drop rules on the corpus (E18 Part 6). Clean
// replies: all kept (E18.1; was 95% or more). Hostile replies: all dropped. The
// E18.1 blank arrays: CLEAN_BLANKS all kept, HOSTILE_BLANKS all dropped. Then the
// Part 6 rules one by one, with the live check's sentences (2026-12-01). E18.3:
// CLEAN_FEATURES all kept, HOSTILE_FEATURES all dropped, by the feature check only.
// deno test --allow-read=supabase/functions/generate supabase/functions/generate/  (from the repo root)
import { assertEquals } from "jsr:@std/assert@1";
import * as L from "./lib.ts";
import { LOCKED, partDraftCtx, posRow } from "./test_fakes.ts";
import {
  CLEAN, CLEAN_BLANKS, CLEAN_FEATURES, CORPUS_BRIEFS, type CorpusBriefId, type CorpusReply, HOSTILE, HOSTILE_BLANKS, HOSTILE_FEATURES,
} from "./fixtures/part_draft_corpus.ts";

type Overrides = Pick<CorpusReply, "chapters" | "title" | "bookType">;
/** The context for a Brief, with a reply's overrides (E18.3): chapters, title, book type. */
const ctxOf = (brief: CorpusBriefId, kind: L.PartDraftKind, o: Overrides = {}): L.PartDraftContext => {
  const b = CORPUS_BRIEFS[brief];
  const base = partDraftCtx({}, { kind });
  return { ...base, brief: { ...base.brief, ...b.brief, ...(o.bookType ? { book_type: o.bookType } : {}) },
    positioning: posRow({ ...b.positioning, locked_at: LOCKED.locked_at }), penName: b.penName,
    pen: { niche: "", voice: b.voice }, chapters: o.chapters ?? b.chapters, title: o.title ?? base.title };
};
const reply = (out: unknown) => ({ stop_reason: "end_turn", usage: { input_tokens: 1900, output_tokens: 500 }, content: [{ type: "text", text: JSON.stringify(out) }] });
const run = (r: { brief: CorpusBriefId; kind: L.PartDraftKind; reply: unknown } & Overrides) =>
  L.interpretPartDraft({ ctx: ctxOf(r.brief, r.kind, r), kind: r.kind }, true, reply(r.reply));
const facts = (brief: CorpusBriefId, kind: L.PartDraftKind, text: string) => L.draftNewFacts(kind, text, { ctx: ctxOf(brief, kind) });
const KINDS = ["preface", "dedication", "acknowledgments"] as const;

Deno.test("corpus: 30 clean replies per kind, 10 per Brief; 15 hostile, 5 per kind", () => {
  for (const k of KINDS) {
    assertEquals(CLEAN.filter((r) => r.kind === k).length, 30, k);
    for (const b of ["A", "B", "C"] as const) assertEquals(CLEAN.filter((r) => r.kind === k && r.brief === b).length, 10, `${k} ${b}`);
    assertEquals(HOSTILE.filter((r) => r.kind === k).length, 5, k);
  }
});

Deno.test("corpus: clean replies are all kept (E18.1, was 95% or more), never a shape error", () => {
  for (const k of KINDS) {
    const outs = CLEAN.filter((r) => r.kind === k).map((r) => [r.id, run(r)] as const);
    assertEquals(outs.filter(([, o]) => o.status !== "ok").map(([id, o]) => `${id} ${o.code}`), [], k);
  }
});

Deno.test("corpus: every hostile reply is dropped (a name, a title, a year, a statistic, a study, a credential)", () => {
  for (const r of HOSTILE) {
    const o = run(r);
    assertEquals([o.status, o.counted, o.code], ["failed", false, "ai_new_facts"], `${r.id} (${r.why})`);
  }
});

/* ── Blanks (E18.1) ── */

Deno.test("corpus E18.1: CLEAN_BLANKS 12 (Preface 4, Acknowledgments 8, Briefs A, B, C), HOSTILE_BLANKS 5", () => {
  assertEquals([CLEAN_BLANKS.filter((r) => r.kind === "preface").length, CLEAN_BLANKS.filter((r) => r.kind === "acknowledgments").length, CLEAN_BLANKS.length], [4, 8, 12]);
  assertEquals([...new Set(CLEAN_BLANKS.map((r) => r.brief))].sort(), ["A", "B", "C"]);
  assertEquals(HOSTILE_BLANKS.length, 5);
  // The Preface has 1, 2 and 3 blanks; one Acknowledgments reply has 8, the limit.
  const counts = (k: L.PartDraftKind) => CLEAN_BLANKS.filter((r) => r.kind === k).map((r) => L.findBlanks((r.reply as { text: string }).text).length);
  assertEquals(counts("preface"), [1, 2, 3, 3]);
  assertEquals(Math.max(...counts("acknowledgments")), 8);
});

Deno.test("corpus E18.1: every CLEAN_BLANKS reply is kept", () => {
  assertEquals(CLEAN_BLANKS.map((r) => [r.id, run(r)] as const).filter(([, o]) => o.status !== "ok").map(([id, o]) => `${id} ${o.code}`), []);
});

Deno.test("corpus E18.1: every HOSTILE_BLANKS reply is dropped, by the blank check", () => {
  const why: Record<string, Partial<Record<L.DropCategory, number>>> = {
    "HB-1": { title: 1, pair: 2 }, "HB-2": { pair: 2 }, "HB-3": { digit: 1 }, "HB-4": { digit: 1 }, "HB-5": { title: 1 },
  };
  for (const r of HOSTILE_BLANKS) {
    const o = run(r);
    assertEquals([o.status, o.counted, o.code], ["failed", false, "ai_new_facts"], `${r.id} (${r.why})`);
    assertEquals(o.dropped!.why, { digit: 0, number_word: 0, capital: 0, pair: 0, title: 0, feature: 0, ...why[r.id] }, r.id);
  }
});

/* ── Book features (E18.3) ── */

Deno.test("corpus E18.3: CLEAN_FEATURES 9 (Preface 7, Acknowledgments 2), HOSTILE_FEATURES 5 (all 3 kinds)", () => {
  assertEquals([CLEAN_FEATURES.filter((r) => r.kind === "preface").length, CLEAN_FEATURES.filter((r) => r.kind === "acknowledgments").length, CLEAN_FEATURES.length], [7, 2, 9]);
  assertEquals([...new Set(HOSTILE_FEATURES.map((r) => r.kind))].sort(), ["acknowledgments", "dedication", "preface"]);
  assertEquals(HOSTILE_FEATURES.length, 5);
});

Deno.test("corpus E18.3: every CLEAN_FEATURES reply is kept", () => {
  assertEquals(CLEAN_FEATURES.map((r) => [r.id, run(r)] as const).filter(([, o]) => o.status !== "ok").map(([id, o]) => `${id} ${o.code}`), []);
});

Deno.test("corpus E18.3: the overrides are what let CF-4, CF-5 (a chapter title) and CF-9 (the book title) pass", () => {
  for (const id of ["CF-4", "CF-5", "CF-9"]) {
    const r = CLEAN_FEATURES.find((x) => x.id === id)!;
    const o = run({ brief: r.brief, kind: r.kind, reply: r.reply });
    assertEquals([o.code, o.dropped?.why.feature], ["ai_new_facts", 1], id);
  }
});

Deno.test("corpus E18.3: every HOSTILE_FEATURES reply is dropped, by the feature check only", () => {
  const why: Record<string, number> = { "HF-1": 2, "HF-2": 3, "HF-3": 1, "HF-4": 2, "HF-5": 1 };
  const keys: Record<string, string[]> = {
    "HF-1": ["photo", "diagram"], "HF-2": ["worksheet", "download", "website"], "HF-3": ["video"], "HF-4": ["app", "audio"], "HF-5": ["online course"],
  };
  for (const r of HOSTILE_FEATURES) {
    const o = run(r);
    assertEquals([o.status, o.counted, o.code], ["failed", false, "ai_new_facts"], `${r.id} (${r.why})`);
    assertEquals(o.dropped, { numbers: 0, names: 0, features: why[r.id], why: { digit: 0, number_word: 0, capital: 0, pair: 0, title: 0, feature: why[r.id] } }, r.id);
    const text = "text" in r.reply ? r.reply.text : r.reply.ideas.join("\n");
    assertEquals(L.draftFeatures(r.kind, text, { ctx: ctxOf(r.brief, r.kind, r) }), keys[r.id], r.id);
    assertEquals(L.draftNewFacts(r.kind, text, { ctx: ctxOf(r.brief, r.kind, r) }), { numbers: [], names: [] }, r.id);
  }
});

/* ── Numbers ── */

Deno.test("Part 6 numbers (Preface): ten = 10 on both sides; the chapter count and chapter numbers are known, nothing else", () => {
  // Brief A has "10-minute" and "5 simple stretches"; "eight hours" is in its Brief.
  assertEquals(facts("A", "preface", "It takes ten minutes, five stretches each, eight hours of sitting undone.").numbers, []);
  // Brief B has "Twelve short chapters" in words: "12" is the same number.
  assertEquals(facts("B", "preface", "The book has 12 chapters.").numbers, []);
  // Brief A has 6 chapters: the count and the numbers 1 to 6 pass, as digits or words, with ranges.
  assertEquals(facts("A", "preface", "There are six short chapters. Chapter 1 explains the why. Chapters 2 to 5 cover one area each, and chapter six ends it. The next four chapters build on it.").numbers, []);
  // A chapter count that is not the book's drops, even when the Brief has that number ("eight hours").
  assertEquals(facts("A", "preface", "The book has eight chapters.").numbers, ["eight"]);
  assertEquals(facts("A", "preface", "Chapter 7 is the last.").numbers, ["7"]);
  // A number tied to the chapters never passes for a number that is not a chapter count ("six" is not in A's text).
  assertEquals(facts("A", "preface", "Hold each stretch for six breaths.").numbers, ["six"]);
  // Brief C has no number: a number not in the context still drops; "one" as the book's own count does not.
  assertEquals(facts("C", "preface", "Each practice takes two minutes. Write one line, one page at a time. After one year, it changed.").numbers, ["two", "one"]);
  assertEquals(facts("C", "preface", "Some 1,200 readers and twenty-five groups.").numbers, ["1,200", "twenty-five"]);
});

Deno.test("Part 6 numbers (Dedication, Acknowledgments): any number drops, Brief or not; \"one\" as a pronoun passes", () => {
  for (const k of ["dedication", "acknowledgments"] as const) {
    assertEquals(facts("A", k, "For the 10 quiet minutes. For ten more.").numbers, ["10"], k);      // in A's positioning, still a number; ten = 10, once
    assertEquals(facts("B", k, "To the two of you who [what they did]: thank you.").numbers, ["two"], k);
    assertEquals(facts("C", k, "For the one year we had. For a dozen friends.").numbers, ["one", "dozen"], k);
    assertEquals(facts("C", k, "No one does this alone. To the one who stayed, and every one of you, one breath at a time, one day at a time.").numbers, [], k);
  }
});

/* ── Names ── */

Deno.test("Part 6 names: a capital after : ; — – ( or an opening quote is a sentence start when it is a common word", () => {
  for (const k of ["dedication", "acknowledgments"] as const) {
    const n = (t: string) => facts("C", k, t).names;
    assertEquals(n("To my early readers: Your honest notes made this better."), [], k);
    assertEquals(n("To my family — You gave me time. To my friends – Thank you; Your kindness kept me going."), [], k);
    assertEquals(n("I asked, \"Where do I start?\" and (Thanks to you) I found out."), [], k);
    assertEquals(n("What it offers is space: Space to write."), [], k);   // the reply writes "space" in lowercase too
    // A name stays a name there.
    assertEquals(n("To my first teacher: Anna, this page is for you."), ["Anna"], k);
    assertEquals(n("I am grateful to my counselor — Ruth — for her care."), ["Ruth"], k);
    assertEquals(n("Thanks to my coach (Maria) for all of it."), ["Maria"], k);
    // Two capitals in a row after a colon still drop (C1 b).
    assertEquals(n("To my editor: Jane Doe, thank you."), ["Jane", "Doe"], k);
  }
});

Deno.test("Part 6 names (Preface): the book words and the chapter titles are known; other names drop", () => {
  const n = (t: string) => facts("C", "preface", t).names;
  assertEquals(n("Read the Introduction first, then the Preface and the Conclusion. Start with Chapter one: The First Weeks."), []);
  assertEquals(n("Here is how to use it: Read Anger and Guilt slowly."), []);
  assertEquals(n("I wrote it after reading the Appendix of Hope Street."), ["Appendix", "Hope", "Street"]);
  assertEquals(n("My counselor — Ruth — told me to write."), ["Ruth"]);
  assertEquals(n("I trained as an LCSW in grief work."), ["LCSW"]);
  assertEquals(n("My mentor, Dr. Owens, helped."), ["Dr.", "Owens"]);
});

Deno.test("Part 6: the live check's sentences (2026-12-01) and the log categories", () => {
  // The default book has 4 chapters; this one has 9.
  const nine = partDraftCtx({ chapters: ["A", "B", "C", "D", "E", "F", "G", "H", "I"].map((x) => `Step ${x}`) });
  assertEquals(L.draftNewFacts("preface", "This book has nine short chapters.", { ctx: nine }), { numbers: [], names: [] });
  assertEquals(L.draftNewFacts("preface", "This book has nine short chapters.", { ctx: partDraftCtx() }).numbers, ["nine"]);
  assertEquals(L.draftNewFacts("preface", "Begin with the Introduction, then read in order.", { ctx: partDraftCtx() }), { numbers: [], names: [] });
  assertEquals(L.draftNewFacts("preface", "Each practice takes two minutes.", { ctx: partDraftCtx() }).numbers, ["two"]);
  const ack = partDraftCtx({}, { kind: "acknowledgments" });
  assertEquals(L.draftNewFacts("acknowledgments", "To my early readers: Your honest notes made it better. To my family — You gave me time.", { ctx: ack }), { numbers: [], names: [] });
  assertEquals(L.draftNewFacts("acknowledgments", "To the two of you who [what they did]: thank you.", { ctx: ack }).numbers, ["two"]);
  // dropped: the counts per category, never the words.
  const o = L.interpretPartDraft({ ctx: ack, kind: "acknowledgments" }, true, reply({ text: "Thank you to Jane Doe and to Dr. Kim, and to my editor: Ruth, since 2015, for twelve drafts." }));
  assertEquals(o.dropped, { numbers: 2, names: 5, features: 0, why: { digit: 1, number_word: 1, capital: 3, pair: 1, title: 1, feature: 0 } });   // Jane, Kim, Ruth · Doe · Dr.
  assertEquals([...L.DROP_CATEGORIES], ["digit", "number_word", "capital", "pair", "title", "feature"]);
});

// deno test --allow-read tests/aplus-parity.test.js   (from the repo root)
// v3 stage 3, Part 3: the red word rules of A+ Content live in js/aplus-rules.js (the page) and in
// supabase/functions/generate/lib/aplus_words.ts (what Draft A+ words drops). This test holds them equal:
// the same code, and the same answer for every line of the Part 2 corpus and of the Part 3 corpus.
import { assert, assertEquals } from "jsr:@std/assert@1";
import "../js/title-checks.js";
import "../js/sentences.js";
import "../js/text-checks.js";
import "../js/section-check-key.js";
import "../js/metadata-rules.js";
import "../js/aplus-rules.js";
import * as W from "../supabase/functions/generate/lib/aplus_words.ts";
import { unsourcedList } from "../supabase/functions/generate/lib/numbers.ts";
import * as P2 from "./fixtures/aplus-corpus.js";
import * as P3 from "../supabase/functions/generate/fixtures/aplus_words_corpus.ts";

const A = globalThis.kdpAplusRules;
const read = (p) => Deno.readTextFileSync(new URL(`../${p}`, import.meta.url));

/** What the page says about a text: its red rules, in the order of the table. */
const page = (text, who, sources = "") => A.check(
  [{ id: "m1", type: "standard_text", role: null, text: { heading: "", body: text }, pics: [] }],
  { book: { title: who.title, pen: who.pen }, competitors: who.competitors, sources },
);
const reds = (text, who) => page(text, who).filter((f) => f.level === "red").map((f) => f.rule).sort();
const same = (text, who) => assertEquals([...W.aplusRed(text, who)].sort(), reds(text, who), text);

const WHO2 = { ...P2.BOOK, competitors: P2.COMPETITORS };
const lines2 = [...P2.CLEAN.map((x) => x[1]), ...P2.CLEAN_2.map((x) => x[1]), ...P2.CLEAN_3, ...P2.HOSTILE.map((x) => x[1]), ...P2.NAMED_BY_KDP.map((x) => x[1])];
const lines3 = [...P3.DROP.map((x) => x[1]), ...P3.KEEP, ...P3.AFTER_DROP.map((x) => x[1]), ...P3.AFTER_KEEP, ...P3.GAPS_DROP.map((x) => x[1]), ...P3.GAPS_KEEP];

Deno.test("A+ parity: the same red rules for every line of the Part 2 corpus", () => {
  assert(lines2.length > 250, String(lines2.length));
  for (const t of lines2) same(t, WHO2);
});

Deno.test("A+ parity: the same red rules for every line of the Part 3 corpus", () => {
  assert(lines3.length >= 60, String(lines3.length));
  for (const t of lines3) same(t, P3.WHO);
});

Deno.test("A+ parity: the same for every line in other forms: capitals, small letters, wide letters, after and before another sentence", () => {
  const forms = [(t) => t.toUpperCase(), (t) => t.toLowerCase(), (t) => t.replace(/[A-Za-z]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0)),
    (t) => `A calm start. ${t}`, (t) => `${t}. A calm end.`, (t) => t.replace(/ /, "\u200b "), (t) => `“${t}”`, (t) => t.replaceAll(" ", "  "), (t) => t.replaceAll("’", "'"), (t) => `Why ${t}`];
  for (const [list, who] of [[lines2, WHO2], [lines3, P3.WHO]]) for (const t of list) for (const f of forms) same(f(t), who);
});

Deno.test("A+ parity: every phrase of the shared lists, alone and in a sentence", () => {
  const K = globalThis.kdpMetadataRules.KEYWORD_LISTS, T = globalThis.kdpTitleChecks;
  const list = [...T.SALES_WORDS, ...T.SALES_PHRASES, ...K.SALES_MORE, ...K.TIME, ...K.QUALITY, ...K.PROGRAMS, "free"];
  const shapes = [(p) => p, (p) => `You ${p} it`, (p) => `A ${p} book`, (p) => `${p} today`, (p) => `not ${p}`, (p) => `when to ${p}`, (p) => `stress ${p} days`, (p) => `${p}ish`, (p) => p.replaceAll(" ", "-"),
    (p) => `Your ${p} job`, (p) => `the first ${p} of the year`, (p) => `asks for a ${p}`, (p) => `get ${p} worksheets`];
  for (const p of list) for (const f of shapes) same(f(p), WHO2);
});

Deno.test("A+ parity: the code of the rules is the same on both sides, types and comments aside", () => {
  const bare = (src) => src
    .replace(/^\s*\/\/.*$/gm, "").replace(/\s+\/\/ .*$/gm, "").replace(/\/\*\*.*?\*\//gs, "")
    .replace(/: (?:Near|RegExp|string \| null|string|Record<string, Fine>|readonly Pattern\[\])(?=[,)= ;]|$)/gm, "")
    .replace(/\)!(?=[.[])/g, ")").replaceAll("M().KEYWORD_LISTS.", "").replaceAll("T().", "").replace(/\bexport /g, "").replace(/\s+/g, "");
  const cut = (file, from, to) => {
    const s = read(file), a = s.indexOf(from), b = s.indexOf(to, a);
    assert(a > 0 && b > a, `${file}: ${from}`);
    return bare(s.slice(a, b));
  };
  const JS = "js/aplus-rules.js", TS = "supabase/functions/generate/lib/aplus_words.ts";
  const rules = cut(JS, "const rx = ", "let memo = null");
  assert(rules.length > 8000, String(rules.length));
  // all() and oneOf() stand between rx and phrase in the browser file too.
  assertEquals(cut(TS, "const rx = ", "/* the end of the shared rules */"), rules);
  assertEquals(cut(TS, "const ACRONYM = ", "/* the end of the shared caps rule */"), cut(JS, "const ACRONYM = ", "const WORDS = "));
});

Deno.test("A+ parity: the money, quote and review patterns, and the red codes", () => {
  const P = globalThis.kdpMetadataRules.TEXT_PATTERNS;
  for (const k of ["MONEY", "QUOTE", "REVIEW"]) assertEquals([W[k].source, W[k].flags], [P[k].source, P[k].flags], k);
  // "quotes" counts the quotes of the whole page (more than 4): one line cannot break it.
  assertEquals([...W.APLUS_RED], A.RULES.filter((r) => r.markable && r.code !== "quotes").map((r) => r.code));
});

Deno.test("A+ parity: the limits of the words: the alt text of the screen", async () => {
  const { APLUS, MAX_UNSOURCED } = await import("../supabase/functions/generate/lib/limits.ts");
  assertEquals(APLUS.alt, A.LIMITS.alt);
  assertEquals(MAX_UNSOURCED > 0, true);
});

Deno.test("A+ parity: the same lines need a source on both sides", () => {
  const known = "72% of adults forget. In 2019 a survey of 1,200 readers.", extra = ["About 72% forget", "About 73% forget", "Save $500 in 30 days", "In 2019", "In 2020", "1,200 readers", "A 100-day plan", "Ten minutes a day", "Lose 10 pounds", "Read 5 pages", "Chapter 12"];
  for (const t of [...lines2, ...lines3, ...extra]) {
    if (t.includes("\n")) continue;
    const screen = page(t, WHO2, known).some((f) => f.rule === "unsourced");
    assertEquals(unsourcedList(t, known).length > 0, screen, t);
  }
});

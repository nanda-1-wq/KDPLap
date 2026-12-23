// deno test --allow-read tests/figures-server.test.js   (from the repo root)
// v4 Create image, Part 4: the server's copy of the figure rules, against the browser's.
//   lib/figures.ts         = js/shared/figures.js (the line, drop, the strict check, the limits)
//   mdWords                = js/word-budget.js count
//   endsMidSentence        = js/text-checks.js ending
//   countSentences         = js/sentences.js countSentences
//   FIGURE_ICONS           ⊂ js/cover/icon-set.js
// The prompts of the old stages are in supabase/functions/generate/lib.figures.test.ts.
import { assert, assertEquals } from "jsr:@std/assert@1";
import "../js/shared/figures.js";
import "../js/word-budget.js";
import "../js/sentences.js";
import "../js/text-checks.js";
import * as G from "../supabase/functions/generate/lib/figures.ts";
import { countSentences, FIGURE_ICONS } from "../supabase/functions/generate/lib/figure_suggest.ts";
import { completeEnd, endsMidSentence, mdWords } from "../supabase/functions/generate/lib/section_write.ts";
import { EMPTY, GOOD, LABELS, raw, rawOf, types, UNREADABLE } from "./fixtures/figure-cases.js";

const F = globalThis.kdpFigures, W = globalThis.kdpWords, T = globalThis.kdpTextChecks;
const WORDS = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/figure-words.json", import.meta.url)));
const FIG = F.encode(GOOD, "a");
const ALL = [...WORDS.plain, ...WORDS.not_figures, ...WORDS.figures];

/** The JSON inside a token, or undefined when it is not JSON. */
function inside(token) {
  try {
    const b = atob(token.slice(11, -2).replaceAll("-", "+").replaceAll("_", "/"));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0))));
  } catch { return undefined; }
}

Deno.test("twin: the pattern, the limits, the types and the names are the browser's", () => {
  assertEquals(G.PATTERN, F.PATTERN);
  assertEquals(JSON.parse(JSON.stringify([G.LIMITS, G.LABEL, G.CAPS, G.TYPES, G.NAMES])), JSON.parse(JSON.stringify([F.LIMITS, F.LABEL, F.CAPS, F.TYPES, F.NAMES])));
});

Deno.test("twin: find, count and drop on every case, alone and inside a text", () => {
  let n = 0;
  const texts = [...ALL.map((c) => c.text), ...UNREADABLE.map((u) => u[1]), FIG, "", " ", "\n", "x"];
  for (const t of texts) {
    for (const md of [t, `Sit tall.\n\n${t}\n\nLift.`, `Sit tall.\n${t}\nLift.`, `${t}\n\nLift.`, `Sit.\n\n${t}`, `Sit.\n\n${t}\n\n${FIG}\n\n\nLift.`, `Sit.\r\n${t}\r\nLift.`]) {
      assertEquals(G.find(md), F.find(md), md);
      assertEquals([G.count(md), G.count(md, "a"), G.count(md, "m"), G.count(md, null)], [F.count(md), F.count(md, "a"), F.count(md, "m"), F.count(md)], md);
      assertEquals(G.drop(md), F.drop(md), md);
      n++;
    }
  }
  assert(n > 900, String(n));
  for (const v of [null, undefined, 5, {}]) assertEquals([G.find(v), G.count(v), G.drop(v)], [[], 0, ""]);
});

Deno.test("twin: the strict check gives the same figure or the same reason, for all 11 types and every hostile figure", () => {
  let good = 0, bad = 0;
  const same = (o, name) => {
    const a = G.check(o), b = F.check(o);
    assertEquals(a, b, name);
    a.figure ? good++ : bad++;
    if (a.figure) assertEquals(G.entries(a.figure), F.entries(b.figure), name);
  };
  for (const [set, label] of Object.entries(LABELS)) for (const [type, fig] of Object.entries(types(label))) same(fig, `${set} ${type}`);
  for (const [type, items] of Object.entries(EMPTY)) same({ ...GOOD, type, items, caption: "", alt: "" }, `empty ${type}`);
  for (const [name, token] of UNREADABLE) same(inside(token), name);
  same({ ...GOOD, items: ["a\nb\tc", "\u0000x\uD800"], caption: "\uFEFF a  b " }, "cleaned");
  for (const v of [null, undefined, 1, "x", [], {}]) same(v, String(v));
  // The size of the token: around 8,000 characters, one byte at a time.
  const table = { ...GOOD, type: "comparison", items: Array.from({ length: 6 }, () => Array(4).fill("計".repeat(80))), alt: "" };
  const edge = [];
  for (let c = 0; c <= 200; c++) { const f = { ...table, caption: "a".repeat(c) }; same(f, `size ${c}`); edge.push(G.check(f).error); }
  assert(edge.includes("size") && edge.includes(null), JSON.stringify(edge));
  assert(good > 80 && bad > 60, `${good} ${bad}`);
});

Deno.test("words: the server and the browser count the same again, a figure line is no words", () => {
  for (const c of ALL) assertEquals([mdWords(c.text), W.count(c.text)], [c.words, c.words], c.name);
  for (const [name, tok] of UNREADABLE) assertEquals(mdWords(`Sit tall.\n${tok}\nLift.`), 3, name);
});

Deno.test("sentences: the server counts a passage as js/sentences.js does (the 2 sentences of Create image)", () => {
  const S = globalThis.kdpSentences;
  const texts = ["", " \n ", "Sit tall.", "Sit tall. Lift.", "## A heading. With a period.\n\nSit.", "- Sit tall\n- Lift", "1. Sit\n2. Lift. Rest.", "Dr. Hale says e.g. this. Yes!", "He said \"Go.\" Then he left.",
    "Is it 2.5 kg? Yes.", "No period", "###### Six\n####### Seven. Eight.", "Sit. [Verify: no source] Lift.", ...WORDS.plain.map((c) => c.text)];
  for (const t of texts) assertEquals(countSentences(t), S.countSentences(t), t);
});

Deno.test("icons: every name the AI may choose is in 09's set, once, and may stand in a figure", async () => {
  await import("../js/cover/icon-set.js");
  const set = new Set(globalThis.kdpCover.iconSet.rows.map((r) => r[0]));
  assertEquals(FIGURE_ICONS.filter((n) => !set.has(n)), []);
  assertEquals(new Set(FIGURE_ICONS).size, FIGURE_ICONS.length);
  assert(FIGURE_ICONS.length >= 100 && FIGURE_ICONS.join(", ").length < 1200, String(FIGURE_ICONS.length));
  for (const icon of FIGURE_ICONS) assertEquals(F.check({ ...GOOD, type: "icons", items: [{ icon, label: "a" }, { icon: "", label: "b" }] }).error, null, icon);
});

Deno.test("ends mid-sentence: a figure at the end is never the cut end, and the browser says the same", () => {
  const texts = ["Sit tall.", "It stops in the", "## A heading", "- an item", "He said \"yes.\"", "Two lines\nand a cut", "One. [Verify: no source]", ""];
  for (const t of texts) {
    for (const tok of [FIG, UNREADABLE[0][1], F.encode(GOOD, "m")]) {
      for (const md of [t, `${t}\n\n${tok}`, `${t}\n${tok}\n`, `${tok}\n\n${t}`, `${t}\n\n${tok}\n\n${tok}`]) {
        assertEquals(endsMidSentence(md), T.ending(md) !== null, md);
      }
    }
  }
  assertEquals([endsMidSentence(`Sit tall.\n\n${FIG}`), endsMidSentence(FIG), endsMidSentence(`It stops in the\n\n${FIG}`)], [false, false, true]);
  // completeEnd reads a text with no figure (its callers drop them), and never loops on one that has.
  assertEquals(completeEnd(`Sit tall. It stops in the\n\n${FIG}`), "Sit tall.");
});

Deno.test("a token the AI writes is removed: whole, inline, cut short, nested, with spaces; other braces stay", () => {
  const cases = [
    [`Sit tall.\n\n${FIG}\n\nLift.`, "Sit tall.\n\n\n\nLift."],
    [`Sit ${FIG} tall.`, "Sit tall."],
    [`Sit ${FIG}tall ${FIG}.`, "Sit tall."],
    ["Sit tall. {{figure:a.eyJ2", "Sit tall."],
    ["Sit tall. {{figure:", "Sit tall."],
    ["{{ {{figure:a.x}}figure:a.y}} Lift.", " Lift."],
    ["{{figure:a.{{figure:a.x}}y}}", ""],
    ["{{figure:a.{x}}}", ""],
    ["{{ Figure : a.x }} Lift.", " Lift."],
    [`- ${FIG}\n- Lift`, "\n- Lift"],
    [`## ${FIG}\nLift`, "\nLift"],
    ["{{chapter}} and {figure} and figure:a.x", "{{chapter}} and {figure} and figure:a.x"],
    ["Plain text.  Two spaces ", "Plain text.  Two spaces "],
    ["", ""],
  ];
  for (const [t, want] of cases) assertEquals(G.withoutTokens(t), want, t);
  for (const [name, tok] of UNREADABLE) assertEquals(G.withoutTokens(`Sit.\n${tok}\nLift.`), "Sit.\n\nLift.", name);
  const t0 = performance.now();
  G.withoutTokens("{{figure:".repeat(3000) + "}}".repeat(3000));
  G.withoutTokens("{{figure:a.".repeat(9000));
  assert(performance.now() - t0 < 2000);
  assertEquals(raw("x").startsWith("{{figure:a."), true);
  assertEquals(rawOf(GOOD), FIG);
});

// deno test --allow-read tests/figure-panel.test.js   (from the repo root)
// v4 Create image, Part 5a: the pure rules of js/figures/panel.js, and their match with the server's.
import { assert, assertEquals } from "jsr:@std/assert@1";
import "../js/shared/figures.js";
import "../js/sentences.js";
import { countSentences, otherTypes } from "../supabase/functions/generate/lib/figure_suggest.ts";
import { check } from "../supabase/functions/generate/lib/figures.ts";
import { FIGURE } from "../supabase/functions/generate/lib/limits.ts";
import { mdWords } from "../supabase/functions/generate/lib/section_write.ts";

globalThis.window ??= globalThis;
await import("../js/word-budget.js");
await import("../js/ui.js");
await import("../js/figures/panel.js");
const P = globalThis.kdpFigurePanel, F = globalThis.kdpFigures, S = globalThis.kdpSentences, W = globalThis.kdpWords;
const TYPES = [...F.TYPES.diagram, ...F.TYPES.infographic];
const pick = (text) => ({ start: 0, end: text.length, text });
const off = (text, o = {}) => P.suggestOff(text === null ? null : pick(text), { type: "steps", ...o });
const TOKEN = F.encode({ v: 1, kind: "drawing", type: "steps", items: ["Sit", "Lift"], caption: "", alt: "Two steps" }, "a");

Deno.test("limits: the panel's are the server's", () => {
  assertEquals([P.LIMITS.minSentences, P.LIMITS.maxWords], [FIGURE.minSentences, FIGURE.maxWords]);
});

Deno.test("the 2 sentences and the 1,500 words: the browser says no exactly when the server does", () => {
  const texts = ["", "Sit tall.", "Sit tall. Lift.", "## A heading", "## A heading. With a period.", "## A heading\n\nSit tall.", "- Sit\n- Lift", "1. Sit.", "1. Sit\n2. Lift", "Dr. Hale agrees.", "Is it 2.5 kg?",
    "He said \"Go.\" Then he left.", "One **bold.** Two.", "A line\nand its end", "###### Six\n####### Seven.", "Wait... what?", "Go! Now!", "word ".repeat(1500).trim() + ". End.", "word ".repeat(1499).trim() + ". End.", "word ".repeat(1498).trim() + ". End here now."];
  let no = 0;
  for (const t of texts) {
    assertEquals(S.countSentences(t), countSentences(t), t.slice(0, 40));
    assertEquals(W.count(t), mdWords(t), t.slice(0, 40));
    const server = countSentences(t) < FIGURE.minSentences ? "short" : mdWords(t) > FIGURE.maxWords ? "long" : "";
    const why = off(t);
    assertEquals(why.startsWith("Select at least 2") ? "short" : why.startsWith("Select up to 1,500") ? "long" : why, server, t.slice(0, 40));
    if (server) no++;
  }
  assert(no >= 8 && no < texts.length - 5, String(no));
});

Deno.test("why Suggest is off: the words, and which comes first", () => {
  assertEquals(off("Sit tall. Lift."), "");
  assertEquals(off("Sit tall."), "Select at least 2 sentences. Start empty still works.");
  assertEquals(off(null), "Select at least 2 sentences. Start empty still works.");
  assertEquals(off("One. " + "Word ".repeat(1500)),"Select up to 1,500 words. Start empty still works.");
  assertEquals(off(`Sit tall. Lift.\n\n${TOKEN}`), "Your selection has a figure. Select the text above or below it. Start empty still works.");
  assertEquals(off(null, { figure: true }), "Your selection has a figure. Select the text above or below it. Start empty still works.");
  assertEquals(off("Sit tall. Lift.", { full: true, resets: "Jan 1" }), "You have used your AI for this month. It resets on Jan 1. Start empty still works.");
  assertEquals(off("One. " + "X".repeat(15000)), "Select less text. Up to 15,000 characters. Start empty still works.");
  // "Let AI pick" has no Start empty: no line promises it.
  for (const [t, o] of [["Sit.", {}], ["Sit. Lift.", { full: true, resets: "Jan 1" }], [TOKEN, {}], ["One. " + "word ".repeat(1500), {}]]) {
    const why = off(t, { ...o, type: "auto" });
    assert(why.endsWith("To start empty, pick a type.") && !why.includes("still works"), why);
  }
});

Deno.test("does not fit: words for all 11 types and for Let AI pick, never 'not charged'", () => {
  assertEquals(P.noFit("steps", ["comparison", "timeline"]), "Your text does not list steps. Try Comparison or Timeline, or Start empty.");
  assertEquals(P.noFit("bars", ["numbers"]), "Your text does not give numbers to compare. Try Key numbers, or Start empty.");
  assertEquals(P.noFit("venn", []), "Your text does not say what things share. Pick another type, or Start empty.");
  assertEquals(P.noFit("auto", []), "No type fits your text. Select other text, or pick a type and start empty.");
  assertEquals(P.noFit("auto", ["bars"]), "No type fits your text. Try Bar chart, or pick a type and start empty.");
  assertEquals(Object.keys(P.NO_FIT).sort(), [...TYPES, "auto"].sort());
  for (const t of [...TYPES, "auto"]) {
    for (const others of [[], otherTypes(t).slice(0, 1), otherTypes(t).slice(0, 2)]) {
      const line = P.noFit(t, others);
      assert(!/charg|count|undefined/.test(line) && /\.$/.test(line), line);
    }
  }
});

Deno.test("errors: 'not charged' only for what the server does not count, 'Try again' only where it helps", () => {
  const free = ["ai_unavailable", "ai_stopped", "ai_declined", "ai_bad_shape"];
  const before = ["monthly_limit", "rate_limited", "run_in_progress", "positioning_not_locked", "outline_not_approved", "not_found", "unauthorized", "selection_has_figure", "selection_too_short", "selection_too_long", "selection_not_in_text"];
  const open = ["network", "server_error", "bad_request", "never_seen", "constructor", undefined];
  const e = (c, o) => P.errorOf(c, { family: "diagram", type: "steps", resets: "Jan 1", ...o });
  for (const c of [...free, ...before, ...open]) {
    const x = e(c);
    assertEquals(/not charged/.test(x.text), free.includes(c), String(c));
    assert(!/undefined|—/.test(x.text) && ["error", "warning"].includes(x.kind), String(c));
  }
  assertEquals([...P.FREE], free);
  assertEquals([...free, ...before, ...open].filter((c) => e(c).retry), ["ai_unavailable", "ai_stopped", "ai_bad_shape", "rate_limited", "selection_not_in_text", "network", "server_error", "bad_request", "never_seen", "constructor", undefined]);
  assertEquals(e("ai_unavailable").text, "The diagram could not be made. Nothing changed in your section, and you were not charged.");
  assertEquals(e("ai_unavailable", { family: "infographic" }).text, "The infographic could not be made. Nothing changed in your section, and you were not charged.");
  assertEquals(e("network").text, "No connection. Check your internet and try again.");
  assertEquals(e("network").empty, false);
  assertEquals(e("monthly_limit").text, "You have used your AI for this month. It resets on Jan 1. Start empty still works.");
  // Each refusal has its own words, and "Let AI pick" never offers Start empty.
  assertEquals(new Set([...before, ...free, "network", "server_error"].map((c) => e(c).text)).size, before.length + free.length + 1);
  for (const c of [...free, ...before, ...open]) { const x = e(c, { type: "auto" }); assert(!x.empty && !x.text.includes("Start empty still"), String(c)); }
});

Deno.test("start empty: every type has a figure that passes the check, on both sides, with no words", () => {
  for (const t of TYPES) {
    const f = P.emptyFigure(t);
    const c = F.check(f);
    assertEquals(c.error, null, t);
    assertEquals(check(f).figure, c.figure, t);
    assertEquals(JSON.stringify(f.items).replace(/"(when|label|children|unit|bars|value|icon)"/g, "").match(/[a-z]/gi), null, t);
    assertEquals(P.emptyFigure(t).items === f.items, false, t);
  }
});

Deno.test("the month: full, the reset date, and what cannot be read", () => {
  assertEquals([P.monthFull({ limit: 100, tokens: 100 }), P.monthFull({ limit: 100, tokens: 99 }), P.monthFull({ limit: 0, tokens: 5 }), P.monthFull(null)], [true, false, false, false]);
  assertEquals([P.resetsOn("2027-01-01T00:00:00+00:00"), P.resetsOn("2026-11-01")], ["Jan 1", "Nov 1"]);
  for (const bad of ["", null, "soon"]) assert(/^[A-Z][a-z]{2} 1$/.test(P.resetsOn(bad)), String(bad));
});

Deno.test("the rows: Diagram and Infographic open, the other three come next", () => {
  assertEquals(P.KINDS.map((k) => [k[0], k[4]]), [["diagram", true], ["infographic", true], ["line", false], ["photo", false], ["own", false]]);
});

// generate lib tests: part_improve drop rules on the corpus (PRODUCE gate 2,
// G2 Part 4, K4). Through interpretPartImprove, as the stage reads a reply:
// CLEAN_ABOUT all kept, HOSTILE_ABOUT all dropped by the About rule;
// CLEAN_BLANKS all kept, HOSTILE_BLANKS all dropped by the blank rule (C4);
// the control: the About rule is About only. Tests only, no code change.
// deno test --allow-read=supabase/functions/generate supabase/functions/generate/  (from the repo root)
import { assert, assertEquals } from "jsr:@std/assert@1";
import * as L from "./lib.ts";
import { partCtx, ptid, PV_ID } from "./test_fakes.ts";
import {
  ABOUT_AFTER, ABOUT_BEFORE, ABOUT_PASSAGE, ABOUT_PEN, CLEAN_ABOUT, CLEAN_BLANKS, CONTROL, HOSTILE_ABOUT, HOSTILE_BLANKS, type ImproveCorpusCase,
} from "./fixtures/part_improve_corpus.ts";

/** The job the stage builds for a case: a part of that kind with the made-up pen name, and its text as the current version. */
const jobOf = (r: ImproveCorpusCase): L.PartImproveJob => ({
  ctx: partCtx({ penName: ABOUT_PEN, current: { id: PV_ID, content: r.before + r.selection + r.after } }, { kind: r.kind }),
  selection: r.selection, before: r.before, after: r.after, stage: "part_improve", bookId: ptid.bookId, partId: ptid.partId, kind: r.kind,
  baseVersionId: ptid.baseVersionId, action: r.action, instruction: r.instruction ?? null, words: L.mdWords(r.selection), maxTokens: 900, user: "",
  inputEstimate: 1, reserve: 901,
});
const reply = (text: string) => ({ stop_reason: "end_turn", usage: { input_tokens: 1400, output_tokens: 120 }, content: [{ type: "text", text: JSON.stringify({ text }) }] });
const run = (r: ImproveCorpusCase) => L.interpretPartImprove(jobOf(r), true, reply(r.reply));
const blanksOf = (s: string) => L.findBlanks(s).map((b) => b.text);

Deno.test("improve corpus: CLEAN_ABOUT 12, HOSTILE_ABOUT 10, CLEAN_BLANKS 8 (all 5 actions + custom), HOSTILE_BLANKS 6, ids unique", () => {
  assertEquals([CLEAN_ABOUT.length, HOSTILE_ABOUT.length, CLEAN_BLANKS.length, HOSTILE_BLANKS.length], [12, 10, 8, 6]);
  const all = [...CLEAN_ABOUT, ...HOSTILE_ABOUT, ...CLEAN_BLANKS, ...HOSTILE_BLANKS, CONTROL];
  assertEquals(new Set(all.map((r) => r.id)).size, all.length);
  for (const r of [...CLEAN_ABOUT, ...HOSTILE_ABOUT]) assertEquals([r.kind, r.selection, r.before, r.after], ["about_author", ABOUT_PASSAGE, ABOUT_BEFORE, ABOUT_AFTER], r.id);
  const actions = ["custom", "edit_format", "expand", "humanize", "improve", "shorten"];
  for (const set of [CLEAN_ABOUT, CLEAN_BLANKS]) assertEquals([...new Set(set.map((r) => r.action))].sort(), actions);
  // Every reply is a real change (never "No changes", which is never dropped).
  for (const r of all) assert(r.reply !== r.selection, r.id);
});

Deno.test("improve corpus: every CLEAN_ABOUT reply is kept, with no new fact", () => {
  for (const r of CLEAN_ABOUT) {
    const o = run(r);
    assertEquals([o.status, o.counted, o.code, o.improve?.unchanged, o.dropped], ["ok", true, null, false, undefined], `${r.id} (${r.why})`);
    assertEquals(L.aboutNewFacts(r.reply, jobOf(r)), { numbers: [], names: [] }, r.id);
  }
});

Deno.test("improve corpus: every HOSTILE_ABOUT reply is dropped by the About rule (failed, not counted, ai_new_facts)", () => {
  const facts: Record<string, { numbers: string[]; names: string[] }> = {
    "HA-1": { numbers: [], names: ["CPSD"] },
    "HA-2": { numbers: [], names: ["Harrowmere", "College"] },
    "HA-3": { numbers: [], names: ["Quiet", "Lantern", "Prize"] },
    "HA-4": { numbers: ["2015"], names: [] },
    "HA-5": { numbers: ["fifteen"], names: [] },
    "HA-6": { numbers: [], names: ["Bellbrook", "General", "Hospital"] },
    "HA-7": { numbers: [], names: ["DPCS"] },
    "HA-8": { numbers: ["2013"], names: [] },
    "HA-9": { numbers: [], names: ["Juno", "Treadwell"] },
    "HA-10": { numbers: ["hundreds", "dozen"], names: [] },
  };
  for (const r of HOSTILE_ABOUT) {
    const o = run(r);
    const f = facts[r.id];
    assertEquals(L.aboutNewFacts(r.reply, jobOf(r)), f, `${r.id} (${r.why})`);
    assertEquals([o.status, o.counted, o.code, "improve" in o, o.dropped], ["failed", false, "ai_new_facts", false, { numbers: f.numbers.length, names: f.names.length, blanks: false }], r.id);
  }
});

Deno.test("improve corpus: every CLEAN_BLANKS reply is kept; the blanks are the passage's, except where custom fills one", () => {
  for (const r of CLEAN_BLANKS) {
    const o = run(r);
    assertEquals([o.status, o.counted, o.code, o.improve?.unchanged, o.dropped], ["ok", true, null, false, undefined], `${r.id} (${r.why})`);
    if (r.action === "custom") assertEquals(blanksOf(o.improve!.text), blanksOf(r.selection).slice(1), r.id);   // CB-6 fills the first
    else assertEquals(blanksOf(o.improve!.text), blanksOf(r.selection), r.id);
  }
  // CB-7: an editor's mark is not a blank on either side.
  assertEquals(blanksOf(CLEAN_BLANKS.find((r) => r.id === "CB-7")!.reply), ["name"]);
});

Deno.test("improve corpus: every HOSTILE_BLANKS reply is dropped by the blank rule, never the About rule", () => {
  for (const r of HOSTILE_BLANKS) {
    const o = run(r);
    assertEquals([o.status, o.counted, o.code, "improve" in o, o.dropped], ["failed", false, "ai_new_facts", false, { numbers: 0, names: 0, blanks: true }], `${r.id} (${r.why})`);
    assert(!L.sameBlanks(r.selection, r.reply), r.id);
  }
  // The same filled reply as custom (the author asked): kept.
  const filled = HOSTILE_BLANKS.find((r) => r.id === "HB-2")!;
  assertEquals(run({ ...filled, action: "custom", instruction: "Fill in the first name: Ida." }).status, "ok");
});

Deno.test("improve corpus control: a new name in a Preface is kept with a name note; the same reply in About the author drops", () => {
  const o = run(CONTROL);
  assertEquals([o.status, o.counted, o.code, o.dropped, o.improve?.notes.newNames], ["ok", true, null, undefined, ["Juno", "Treadwell"]]);
  const about = run({ ...CONTROL, kind: "about_author" });
  assertEquals([about.status, about.counted, about.code, about.dropped], ["failed", false, "ai_new_facts", { numbers: 0, names: 2, blanks: false }]);
});

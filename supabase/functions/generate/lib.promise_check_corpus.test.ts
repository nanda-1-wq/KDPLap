// generate lib tests: promise_check reply rules on the corpus (PRODUCE gate 2,
// G2 Part 4, K4). Through interpretPromiseCheck, with the sections, known text
// and refs the stage builds for chapter 4 of promiseCtx: CLEAN all ok and
// counted with the exact result; BAD_SHAPE all failed and not counted. The
// bad-shape code sits in ONE assert below (ai_bad_shape since G3 K6, with the
// reason word: verdict or reason).
// deno test --allow-read=supabase/functions/generate supabase/functions/generate/  (from the repo root)
import { assert, assertEquals } from "jsr:@std/assert@1";
import * as L from "./lib.ts";
import { sectionRefs } from "./lib/section_check.ts";
import { pid, promiseCtx } from "./test_fakes.ts";
import { BAD_SHAPE, CLEAN, type PromiseCorpusCase } from "./fixtures/promise_check_corpus.ts";

const ctx = promiseCtx();
const job = L.stageDef("promise_check").check(L.parseInput(JSON.stringify(pid))!, ctx) as L.PromiseJob;
const known = L.promiseKnown(job.ctx.positioning, job.chapter, job.sections);
const refs = sectionRefs(ctx.outline);
const idOf = (n: string | null) => (n === null ? null : job.sections.find((s) => s.number === n)!.id);
const reply = (out: unknown) => ({ stop_reason: "end_turn", usage: { input_tokens: 2600, output_tokens: 60 }, content: [{ type: "text", text: JSON.stringify(out) }] });
const run = (r: PromiseCorpusCase) => L.interpretPromiseCheck(true, reply(r.reply), job.sections, known, refs);

Deno.test("promise corpus: CLEAN 12 (keeps 3, drifts 9), BAD_SHAPE 8, ids unique; the job has sections 4.1 and 4.2", () => {
  assertEquals([CLEAN.length, BAD_SHAPE.length], [12, 8]);
  assertEquals([CLEAN.filter((r) => r.expect!.verdict === "keeps").length, CLEAN.filter((r) => r.expect!.verdict === "drifts").length], [3, 9]);
  const all = [...CLEAN, ...BAD_SHAPE];
  assertEquals(new Set(all.map((r) => r.id)).size, all.length);
  assertEquals(job.sections.map((s) => s.number), ["4.1", "4.2"]);
  // Every quote a CLEAN case expects is in the text of the section it names, and in no earlier section.
  for (const r of CLEAN.filter((x) => x.expect!.section)) {
    const at = job.sections.findIndex((s) => s.number === r.expect!.section);
    assert(job.sections[at].text.includes(r.expect!.quote), r.id);
    assert(job.sections.slice(0, at).every((s) => !s.text.includes(r.expect!.quote)), r.id);
  }
});

Deno.test("promise corpus: every CLEAN reply is ok and counted, with the exact verdict, reason, quote and section", () => {
  for (const r of CLEAN) {
    const o = run(r);
    const e = r.expect!;
    assertEquals([o.status, o.counted, o.code, o.inputTokens, o.outputTokens], ["ok", true, null, 2600, 60], `${r.id} (${r.why})`);
    assertEquals(o.promise, { verdict: e.verdict, reason: e.reason, quote: e.quote, sectionId: idOf(e.section), unsourced: [] }, r.id);
    assert(o.promise!.reason.length <= 300 && !/[—–]/.test(o.promise!.reason) && !o.promise!.reason.includes("\n"), r.id);
  }
});

Deno.test("promise corpus: every BAD_SHAPE reply is failed and not counted, with no result", () => {
  for (const r of BAD_SHAPE) {
    const o = run(r);
    assertEquals([o.status, o.counted, o.code, ["verdict", "reason"].includes(o.refused?.reason ?? ""), o.promise, o.inputTokens], ["failed", false, "ai_bad_shape", true, undefined, 2600], `${r.id} (${r.why})`);
  }
});

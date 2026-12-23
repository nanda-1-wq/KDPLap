// The stage table (lib/stages.ts). Run with the other generate tests.
import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import * as L from "./lib.ts";
import { anthropic } from "./test_fakes.ts";

Deno.test("stage table: one entry per stage, nothing else", () => {
  assertEquals(Object.keys(L.STAGE_TABLE).sort(), [...L.STAGES].sort());
  for (const s of L.STAGES) {
    const d = L.stageDef(s);
    for (const k of ["read", "check", "prompt", "interpret", "reply"] as const) assertEquals(typeof d[k], "function", `${s}.${k}`);
  }
  // Only the stages that save their own results have a save step.
  assertEquals(L.STAGES.filter((s) => L.stageDef(s).save), ["drift_check", "title_ideas", "outline_ideas", "outline_check", "section_improve", "part_improve", "part_draft", "section_check", "promise_check"]);
  // E10.2: only section_write streams; it never goes through buildRequest or interpret.
  assertEquals(L.STAGES.filter((s) => L.stageDef(s).stream), ["section_write"]);
  assertThrows(() => L.buildRequest({ stage: "section_write" } as unknown as L.Job), Error, "generate: section_write streams, use writeRequest");
  assertThrows(() => L.stageDef("section_write").interpret({} as never, true, {}), Error, "generate: section_write streams, use lib/write_run.ts");
});

Deno.test("stage table: section_improve (E10.3) is a normal JSON stage, not streamed", () => {
  const d = L.stageDef("section_improve");
  assertEquals(d.stream, undefined);
  assertEquals(typeof d.save, "function");
  assertEquals(L.MODEL_FOR_STAGE.section_improve, "claude-sonnet-5-5");
  assertEquals([L.TIMEOUT_MS.section_improve, L.MAX_TOKENS.section_improve, L.BODY_BYTES.section_improve], [120_000, 4800, 65_536]);
  // The largest body cap is still the pasted Amazon pages (256 KB).
  assertEquals(L.MAX_BODY_BYTES, 262_144);
});

Deno.test("stage table: section_check (E10.4) is a normal JSON stage, not streamed", () => {
  const d = L.stageDef("section_check");
  assertEquals(d.stream, undefined);
  assertEquals(typeof d.save, "function");
  assertEquals(L.MODEL_FOR_STAGE.section_check, "claude-sonnet-5-5");
  assertEquals([L.TIMEOUT_MS.section_check, L.MAX_TOKENS.section_check, L.BODY_BYTES.section_check], [90_000, 1500, 2048]);
  assertEquals([L.ERROR_STATUS.check_too_short, L.ERROR_STATUS.check_too_long, L.ERROR_STATUS.nothing_to_check], [422, 422, 422]);
  assertEquals(L.MAX_BODY_BYTES, 262_144);
});

Deno.test("stage table: promise_check (E14.5) is a normal JSON stage, not streamed", () => {
  const d = L.stageDef("promise_check");
  assertEquals(d.stream, undefined);
  assertEquals(typeof d.save, "function");
  assertEquals(d.interpretAlone, undefined);
  assertEquals(L.MODEL_FOR_STAGE.promise_check, "claude-sonnet-5-5");
  assertEquals([L.TIMEOUT_MS.promise_check, L.MAX_TOKENS.promise_check, L.BODY_BYTES.promise_check], [60_000, 500, 2048]);
  assertEquals(L.PROMISE, { minWords: 50, maxWords: 6000, reasonChars: 300, quoteChars: 300 });
  assertEquals([L.ERROR_STATUS.check_too_short, L.ERROR_STATUS.check_too_long, L.ERROR_STATUS.nothing_to_check, L.ERROR_STATUS.positioning_not_locked, L.ERROR_STATUS.run_in_progress], [422, 422, 422, 409, 409]);
  assertEquals(L.MAX_BODY_BYTES, 262_144);
});

Deno.test("stage table: cover_blurb (E15 Part 5; v2 in E16 Part 8) is a normal JSON stage, not streamed, and saves nothing", () => {
  const d = L.stageDef("cover_blurb");
  assertEquals([d.stream, d.save, d.interpretAlone], [undefined, undefined, undefined]);
  assertEquals(L.MODEL_FOR_STAGE.cover_blurb, "claude-sonnet-5-5");
  assertEquals([L.TIMEOUT_MS.cover_blurb, L.MAX_TOKENS.cover_blurb, L.BODY_BYTES.cover_blurb], [60_000, 800, 2048]);
  assertEquals([L.ERROR_STATUS.positioning_not_locked, L.ERROR_STATUS.not_enough_facts], [409, 422]);
  assertEquals(L.MAX_BODY_BYTES, 262_144);
});

Deno.test("stage table: cover_suggest (E20 Part 1) is a normal JSON stage, not streamed, and saves nothing", () => {
  const d = L.stageDef("cover_suggest");
  assertEquals([d.stream, d.save, d.interpretAlone], [undefined, undefined, undefined]);
  assertEquals(L.MODEL_FOR_STAGE.cover_suggest, "claude-sonnet-5-5");
  assertEquals([L.TIMEOUT_MS.cover_suggest, L.MAX_TOKENS.cover_suggest, L.BODY_BYTES.cover_suggest], [60_000, 600, 2048]);
  assertEquals(L.ERROR_STATUS.ai_bad_shape, 502);
  assertEquals(L.MAX_BODY_BYTES, 262_144);
});

Deno.test("stage table: the 4 metadata stages (v3 stage 1, Part 3) are normal JSON stages, not streamed, and save nothing", () => {
  const want = { meta_description: [90_000, 1500], meta_shorten: [90_000, 1800], meta_keywords: [60_000, 800], meta_categories: [60_000, 400] } as const;
  for (const [stage, [ms, tokens]] of Object.entries(want) as [keyof typeof want, readonly [number, number]][]) {
    const d = L.stageDef(stage);
    assertEquals([d.stream, d.save, d.interpretAlone], [undefined, undefined, undefined], stage);
    assertEquals(L.MODEL_FOR_STAGE[stage], "claude-sonnet-5-5", stage);
    assertEquals([L.TIMEOUT_MS[stage], L.MAX_TOKENS[stage], L.BODY_BYTES[stage]], [ms, tokens, 2048], stage);
  }
  assertEquals([L.ERROR_STATUS.nothing_to_shorten, L.ERROR_STATUS.ai_bad_shape, L.ERROR_STATUS.positioning_not_locked, L.ERROR_STATUS.not_enough_facts], [422, 502, 409, 422]);
  assertEquals(L.MAX_BODY_BYTES, 262_144);
});

Deno.test("stage table: aplus_words (v3 stage 3, Part 3) is a normal JSON stage, not streamed, and saves nothing", () => {
  const d = L.stageDef("aplus_words");
  assertEquals([d.stream, d.save, d.interpretAlone], [undefined, undefined, undefined]);
  assertEquals([L.TIMEOUT_MS.aplus_words, L.MAX_TOKENS.aplus_words, L.BODY_BYTES.aplus_words], [90_000, 5000, 2048]);
  assertEquals(L.MAX_BODY_BYTES, 262_144);
});

Deno.test("stage table: figure_suggest (v4 Part 4) is a normal JSON stage, not streamed, and saves nothing", () => {
  const d = L.stageDef("figure_suggest");
  assertEquals([d.stream, d.save, d.interpretAlone], [undefined, undefined, undefined]);
  assertEquals([L.TIMEOUT_MS.figure_suggest, L.MAX_TOKENS.figure_suggest, L.BODY_BYTES.figure_suggest], [60_000, 1200, 65_536]);
  assertEquals([L.ERROR_STATUS.selection_has_figure, L.FIGURE.minSentences, L.FIGURE.maxWords], [422, 2, 1500]);
  assertEquals(L.MAX_BODY_BYTES, 262_144);
});

Deno.test("stage table: an unknown stage fails clearly", () => {
  for (const s of ["nope", "", "toString", "__proto__", "constructor"]) {
    assertThrows(() => L.stageDef(s), Error, `generate: unknown stage ${s}`);
  }
  assertThrows(() => L.buildRequest({ stage: "nope" } as unknown as L.Job), Error, "generate: unknown stage nope");
  assertThrows(() => L.interpretJob({ stage: "nope" } as unknown as L.Job, true, {}), Error, "generate: unknown stage nope");
  assertThrows(() => L.interpretResponse("nope" as L.Stage, true, {}), Error, "generate: unknown stage nope");
});

Deno.test("interpretResponse: the stages that need their job throw instead of using the Brief parser", async () => {
  // This reply is a valid Brief answer. Before B1 these three stages fell into the Brief parser.
  const brief = await anthropic("end_turn", { result: "ok", target_reader: "A", reader_problem: "B", promise_draft: "C", stance: "D", standout: "E", missing: "" }).json();
  for (const s of ["positioning_help", "drift_check", "title_ideas", "competitor_import", "outline_ideas", "outline_check", "section_improve", "part_improve", "section_check", "promise_check", "cover_blurb", "cover_suggest", "meta_description", "meta_shorten", "meta_keywords", "meta_categories", "aplus_words", "figure_suggest"] as const) {
    assertThrows(() => L.interpretResponse(s, true, brief), Error, `generate: ${s} needs its job, use interpretJob`);
  }
  assertEquals(L.interpretResponse("brief_help", true, brief).code, null);
});

Deno.test("interpretResponse: brief_help without the job treats every claim number as unsourced", async () => {
  const body = await anthropic("end_turn", { result: "ok", target_reader: "Adults over 60, 40% of whom sit all day", reader_problem: "B", promise_draft: "C", stance: "D", standout: "E", missing: "" }).json();
  assertEquals(L.interpretResponse("brief_help", true, body).unsourced, { target_reader: ["40"] });
});

Deno.test("isFail tells a check error from a job", () => {
  assertEquals(L.isFail({ fail: "options_full" }), true);
  assertEquals(L.isFail({ stage: "amazon_import", text: "x" }), false);
});

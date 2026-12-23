// Create image, figure_suggest through the handler (v4 Part 4): the reply, the refusals, the usage row and the log.
// Run: deno test --allow-read supabase/functions/generate/
import { assert, assertEquals } from "jsr:@std/assert@1";
import { anthropic, BOOK_ID, FAKE_KEY, fgid, FIGURE_OUT, improveCtx, json, LOCKED, metaReply, post, quiet, type Setup, setup, USER, V_ID } from "./test_fakes.ts";

/** One request, with its warnings and the timeouts it asked for. */
async function run(s: Setup, body: unknown = fgid) {
  const warns: string[] = [], timeouts: number[] = [];
  const warn = console.warn, timeout = AbortSignal.timeout;
  console.warn = (...a: unknown[]) => { warns.push(a.join(" ")); };
  AbortSignal.timeout = (ms: number) => { timeouts.push(ms); return timeout.call(AbortSignal, ms); };
  try {
    const f = setup({ write: improveCtx(), ...s });
    const res = await f.handle(post(body));
    return { f, status: res.status, body: await json(res), warns, timeouts };
  } finally { console.warn = warn; AbortSignal.timeout = timeout; }
}
const savesOf = (f: ReturnType<typeof setup>) =>
  [f.saves, f.titleSaves, f.outlineSaves, f.checkSaves, f.begins, f.beats, f.finishes, f.suggestionSaves, f.sectionCheckSaves, f.promiseSaves, f.partSuggestionSaves].flat().length;
const ROW = { user_id: USER, book_id: BOOK_ID, stage: "figure_suggest" as const, model: "claude-sonnet-5-5", input_tokens: 520, output_tokens: 190, status: "ok" as const, counted: true };

Deno.test("figure_suggest: one call with the server's own limits, one counted usage row, nothing saved", quiet(async () => {
  const r = await run({ provider: metaReply(FIGURE_OUT) });
  assertEquals([r.status, r.body], [200, {
    stage: "figure_suggest", fits: true,
    figure: { v: 1, kind: "drawing", type: "steps", items: FIGURE_OUT.labels, caption: FIGURE_OUT.caption, alt: FIGURE_OUT.alt },
    numbers: [],
  }]);
  assertEquals([r.f.calls.length, r.timeouts, r.warns], [1, [60_000], []]);
  const sent = JSON.parse(String(r.f.calls[0].init.body));
  assertEquals([sent.model, sent.max_tokens, sent.output_config.effort, sent.output_config.format.type, sent.stream], ["claude-sonnet-5-5", 1200, "low", "json_schema", undefined]);
  assertEquals(r.f.logged, [ROW]);
  assertEquals(savesOf(r.f), 0);
}));

Deno.test("figure_suggest: a number with no source comes back with its place", quiet(async () => {
  const r = await run({ provider: metaReply({ ...FIGURE_OUT, labels: ["Lift for 47 seconds", "Roll", "Repeat 5 times"] }) });
  assertEquals([r.status, r.body.figure.items[0], r.body.numbers], [200, "Lift for 47 seconds", [{ text: "47", place: ["items", 0] }]]);
}));

Deno.test("figure_suggest: a passage that does not fit is an answer: 200, up to 2 other types, counted", quiet(async () => {
  for (const [other_types, others] of [[["comparison", "timeline"], ["comparison", "timeline"]], [[], []]]) {
    const r = await run({ provider: metaReply({ ...FIGURE_OUT, fits: false, other_types, labels: [], caption: "", alt: "" }) });
    assertEquals([r.status, r.body], [200, { stage: "figure_suggest", fits: false, others }]);
    assertEquals([r.f.logged, savesOf(r.f)], [[ROW], 0]);
  }
}));

Deno.test("figure_suggest: every refusal comes before the call: no AI call, no usage row", quiet(async () => {
  const now = new Date().toISOString(), ctx = improveCtx();
  const cases: [string, Setup, unknown, number, Record<string, unknown>][] = [
    ["no sign-in", { userId: null }, fgid, 401, { error: "unauthorized" }],
    ["another user's section", { write: null }, fgid, 404, { error: "not_found" }],
    ["a section of another book", { write: { ...ctx, sectionId: "50000099-0000-4000-8000-000000000000" } }, fgid, 404, { error: "not_found" }],
    ["not locked", { write: { ...ctx, positioning: { ...LOCKED, locked_at: null } } }, fgid, 409, { error: "positioning_not_locked" }],
    ["Generate runs", { write: { ...ctx, run: { state: "running", heartbeat_at: now, started_at: now } } }, fgid, 409, { error: "run_in_progress" }],
    ["a figure in the passage", {}, { ...fgid, selection: "Sit tall. Lift.\n\n{{figure:a.eyJ2IjoxfQ}}" }, 422, { error: "selection_has_figure" }],
    ["one sentence", {}, { ...fgid, selection: "Sit tall." }, 422, { error: "selection_too_short", sentences: 1 }],
    ["1,503 words", {}, { ...fgid, selection: "Sit tall now. ".repeat(501).trim() }, 422, { error: "selection_too_long", words: 1503 }],
    ["not in the text", {}, { ...fgid, selection: "Sit tall. Lift both arms." }, 409, { error: "selection_not_in_text" }],
    ["10 a minute", { recent: 10 }, fgid, 429, { error: "rate_limited" }],
    ["month used", { limit: 5000, monthTokens: 5000 }, fgid, 429, { error: "monthly_limit" }],
    ["month with the reserve", { limit: 50_000, monthTokens: 48_500 }, fgid, 429, { error: "monthly_limit" }],
    ["auto for an infographic", {}, { ...fgid, family: "infographic", type: "auto" }, 400, { error: "bad_request" }],
    ["a type of the other family", {}, { ...fgid, type: "bars" }, 400, { error: "bad_request" }],
    ["over 64 KB", {}, { ...fgid, selection: "é".repeat(39_000) }, 400, { error: "bad_request" }],
    ...[{ max_tokens: 9000 }, { limit: 99 }, { baseVersionId: V_ID }, { research: "x" }, { labels: ["x"] }]
      .map((x) => [`extra ${Object.keys(x)}`, {}, { ...fgid, ...x }, 400, { error: "bad_request" }] as [string, Setup, unknown, number, Record<string, unknown>]),
  ];
  for (const [name, s, body, status, want] of cases) {
    const r = await run(s, body);
    assertEquals([r.status, r.body], [status, want], name);
    assertEquals([r.f.calls.length, r.f.logged.length, savesOf(r.f)], [0, 0, 0], name);
  }
}));

Deno.test("figure_suggest: an AI error or a wrong form gives one row that is not counted", quiet(async () => {
  const cases: [string, () => Promise<Response>, string, string, number][] = [
    ["wrong form", metaReply({ nope: 1 }), "ai_bad_shape", "failed", 520],
    ["9 steps", metaReply({ ...FIGURE_OUT, labels: Array(9).fill("Sit") }), "ai_bad_shape", "failed", 520],
    ["a label over 80", metaReply({ ...FIGURE_OUT, labels: ["a".repeat(81), "b"] }), "ai_bad_shape", "failed", 520],
    ["no alt text", metaReply({ ...FIGURE_OUT, alt: "" }), "ai_bad_shape", "failed", 520],
    ["another type", metaReply({ ...FIGURE_OUT, type: "cycle" }), "ai_bad_shape", "failed", 520],
    ["not JSON", () => Promise.resolve(anthropic("end_turn", "Here is your figure")), "ai_unavailable", "failed", 520],
    ["refusal", () => Promise.resolve(anthropic("refusal", "")), "ai_declined", "failed", 520],
    ["max_tokens", () => Promise.resolve(anthropic("max_tokens", '{"fits":tr')), "ai_stopped", "stopped", 520],
    ["timeout", () => Promise.reject(new DOMException("timed out", "TimeoutError")), "ai_unavailable", "failed", 0],
  ];
  for (const [name, provider, error, row, input] of cases) {
    const r = await run({ provider });
    assertEquals([r.status, r.body], [502, { error }], name);
    assertEquals(r.f.logged.map((x) => [x.stage, x.status, x.counted, x.input_tokens]), [["figure_suggest", row, false, input]], name);
  }
}));

Deno.test("figure_suggest: the log has fixed words and counts, never a text of the author or the AI, nor the key", quiet(async () => {
  // Marker words in every text of the request, the book and the reply.
  const text = "ZQAUTHOR sits tall. ZQAUTHOR lifts both arms.";
  const write = improveCtx({ current: { id: V_ID, content: text } });
  write.outline[4].title = "ZQAUTHOR chapter";
  const body = { ...fgid, selection: text, before: "", after: "" };
  const ai = (o: Record<string, unknown>) => JSON.parse(JSON.stringify({ ...FIGURE_OUT, labels: ["ZQAI a", "ZQAI b"], caption: "ZQAI c", alt: "ZQAI d", ...o }));
  const icons = { type: "icons", icons: [{ icon: "zqai-icon", label: "ZQAI" }, { icon: "ZQAI", label: "b" }] };
  const cases: [Record<string, unknown>, Record<string, unknown>, string[]][] = [
    [{}, ai({}), []],
    [{}, ai({ labels: ["ZQAI ".repeat(30), "b"] }), ["generate: figure_suggest refused a reply shape: long 149"]],
    [{}, ai({ type: "ZQAI" }), ["generate: figure_suggest refused a reply shape: type"]],
    [{}, ai({ labels: Array(12).fill("ZQAI") }), ["generate: figure_suggest refused a reply shape: entries 12"]],
    [{}, ai({ fits: "ZQAI" }), ["generate: figure_suggest refused a reply shape: no answer"]],
    [{}, ai({ fits: false, other_types: ["ZQAI", "tree"] }), ["generate: figure_suggest dropped: type 1"]],
    [{ family: "infographic", type: "icons" }, ai(icons), ["generate: figure_suggest dropped: icon 2"]],
    [{ family: "infographic", type: "bars" }, ai({ type: "bars", unit: "ZQAI", bars: [{ label: "a", value: "ZQAI" }] }), ["generate: figure_suggest refused a reply shape: number"]],
  ];
  const lines: string[] = [], log = console.log, error = console.error;
  console.log = (...a: unknown[]) => { lines.push(a.join(" ")); };
  console.error = (...a: unknown[]) => { lines.push(a.join(" ")); };
  try {
    for (const [more, out, want] of cases) {
      const r = await run({ write, provider: metaReply(out) }, { ...body, ...more });
      assertEquals(r.warns, want);
      lines.push(...r.warns);
    }
  } finally { console.log = log; console.error = error; }
  assert(!/ZQA/i.test(lines.join("\n")) && !lines.join("\n").includes(FAKE_KEY), lines.join("\n"));
}));

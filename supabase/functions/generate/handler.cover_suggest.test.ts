// generate handler tests: the cover_suggest stage (E20 Part 1, plan §1). Success
// returns { stage, ideas } and logs one counted row with the exact tokens; the
// server saves nothing. A reply with the wrong shape (ai_bad_shape, N3), an AI
// error or a timeout is not counted; the refusals before the call write no row
// and never call the AI. The server reads the title, subtitle, pen name and
// Positioning itself; no bio (Q3). Fixtures are made-up text.
// deno test --allow-read=supabase/functions/generate supabase/functions/generate/  (from the repo root)
import { assert, assertEquals } from "jsr:@std/assert@1";
import * as L from "./lib.ts";
import type { UsageRow } from "./handler.ts";
import { anthropic, BOOK_ID, COVER_BIO, json, LOCKED, post, quiet, setup, sgid, SUGGEST_OUT, SUGGEST_SEED, suggestCtx, suggestJob, suggestReply, USER } from "./test_fakes.ts";

const row = (counted: boolean, status: UsageRow["status"] = counted ? "ok" : "failed"): UsageRow =>
  ({ user_id: USER, book_id: BOOK_ID, stage: "cover_suggest", model: "claude-sonnet-5-5", input_tokens: 520, output_tokens: 190, status, counted });
const job = () => suggestJob();
/** Every save the fakes record: cover_suggest makes none of them. */
const saves = (t: ReturnType<typeof setup>) => [t.saves, t.titleSaves, t.outlineSaves, t.checkSaves, t.begins, t.finishes, t.suggestionSaves, t.sectionCheckSaves, t.promiseSaves, t.partSuggestionSaves].map((x) => x.length);
const NONE = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

/** Runs fn with console.warn captured; returns the lines. */
async function warnings(fn: () => Promise<void>): Promise<string[]> {
  const orig = console.warn;
  const lines: string[] = [];
  console.warn = (...a: unknown[]) => { lines.push(a.join(" ")); };
  try { await fn(); } finally { console.warn = orig; }
  return lines;
}

Deno.test("cover_suggest: 3 ideas in the plan's shape, one counted usage row, nothing saved", quiet(async () => {
  const t = setup({ provider: suggestReply() });
  const r = await t.handle(post(sgid));
  assertEquals(r.status, 200);
  const body = await json(r);
  assertEquals(body, {
    stage: "cover_suggest",
    ideas: [
      { layout: "stack", palette: "Teal", font: "Oswald", break: 2, picture: null },
      { layout: "picfull", palette: "Forest", font: "Lora", break: null, picture: "calm desk with open notebook" },
      { layout: "center", palette: "Plum", font: "Inter", break: null, picture: null },
    ],
  });
  assertEquals(Object.keys(body), ["stage", "ideas"]);
  assertEquals(t.logged, [row(true)]);
  // One call, not streamed, the stage cap, the book and positioning from the server's read.
  assertEquals(t.calls.length, 1);
  const sent = JSON.parse(String(t.calls[0].init.body));
  assertEquals([sent.model, sent.max_tokens, "stream" in sent, sent.output_config.format.type, sent.output_config.effort], ["claude-sonnet-5-5", 600, false, "json_schema", "low"]);
  assertEquals(sent.system, L.coverSuggestSystem(job().offer));   // the handler's source has the tests' seed
  assertEquals(sent.output_config.format.schema, L.COVER_SUGGEST_SCHEMA);
  const content: string = sent.messages[0].content;
  assert(content.includes("<title>Chair Yoga for Seniors Over 60</title>"));
  assert(content.includes("<pen_name>Nora Hale</pen_name>"));
  assert(content.includes(`<reader_promise>${LOCKED.reader_promise}</reader_promise>`));
  assert(content.endsWith("Suggest 3 cover ideas following the rules. The big title can hold 1 to 4 words."));
  // No bio: the read has none, the request holds none (Q3).
  assert(!content.includes("<bio>") && !String(t.calls[0].init.body).includes(COVER_BIO.slice(0, 30)));
  assertEquals(saves(t), NONE);
}));

Deno.test("cover_suggest: fewer than 3 kept still counts; drops are logged with counts only", quiet(async () => {
  let r!: Response;
  let t!: ReturnType<typeof setup>;
  const lines = await warnings(async () => {
    t = setup({ provider: suggestReply({ ideas: [SUGGEST_OUT.ideas[0], { ...SUGGEST_OUT.ideas[0], palette: "Brick" }, { ...SUGGEST_OUT.ideas[2], palette: "Gold" }] }) });
    r = await t.handle(post(sgid));
  });
  assertEquals(r.status, 200);
  assertEquals((await json(r)).ideas.map((i: { layout: string }) => i.layout), ["stack"]);
  assertEquals(t.logged, [row(true)]);
  assertEquals(lines, ["generate: cover_suggest dropped 2 of 3 ideas: keys 0, layout 0, not offered 0, palette 1, font 0, condensed 0, break 0, picture missing 0, picture length 0, picture form 0, picture words 0, name 0, duplicate 0, layout repeat 1"]);
}));

Deno.test("cover_suggest Try again (Part 3b F2): each call a new random offer from the server's source; a layout not offered is dropped", quiet(async () => {
  const t = setup({ provider: suggestReply() });
  const lines = await warnings(async () => {
    for (let i = 0; i < 3; i++) assertEquals((await t.handle(post(sgid))).status, 200);
  });
  const layoutsLine = (i: number) => (JSON.parse(String(t.calls[i].init.body)).system as string).split("\n").find((l) => l.startsWith("LAYOUTS"))!;
  const keys = (line: string) => [...line.matchAll(/ ([a-z]+): /g)].map((m) => m[1]);
  // Call 1 is the seed's first offer; calls 2 and 3 are the next ones from the same source (not the request's).
  assertEquals(keys(layoutsLine(0)), ["center", "ribbon", "stack", "picfull", "arch", "stripes"]);
  for (const i of [1, 2]) assertEquals(new Set(keys(layoutsLine(i))).size, 6);
  assertEquals(new Set([0, 1, 2].map(layoutsLine)).size, 3, "3 calls, 3 different LAYOUTS lines");
  // The same reply each time: what a call's offer left out is dropped, counted with "not offered" (integers only).
  const want = [0, 1, 2].map((i) => ["stack", "picfull", "center"].filter((k) => !keys(layoutsLine(i)).includes(k)).length).filter((n) => n > 0)
    .map((n) => `generate: cover_suggest dropped ${n} of 3 ideas: keys 0, layout 0, not offered ${n}, palette 0, font 0, condensed 0, break 0, picture missing 0, picture length 0, picture form 0, picture words 0, name 0, duplicate 0, layout repeat 0`);
  assertEquals(lines, want);
  assert(want.length > 0, "the seed's calls 2 and 3 leave out a layout of the reply (the case is reached)");
  // Another handler with another seed: another first offer.
  const u = setup({ provider: suggestReply(), seed: SUGGEST_SEED + 1 });
  await warnings(async () => { await u.handle(post(sgid)); });
  assert(JSON.parse(String(u.calls[0].init.body)).system !== JSON.parse(String(t.calls[0].init.body)).system);
}));

Deno.test("cover_suggest: a reply on layouts not offered keeps the rest; the drop is logged as not offered", quiet(async () => {
  let r!: Response;
  const lines = await warnings(async () => {
    const t = setup({ provider: suggestReply({ ideas: [{ ...SUGGEST_OUT.ideas[2], layout: "band" }, ...SUGGEST_OUT.ideas] }) });
    r = await t.handle(post(sgid));
  });
  assertEquals((await json(r)).ideas.map((i: { layout: string }) => i.layout), ["stack", "picfull", "center"]);
  assertEquals(lines, ["generate: cover_suggest dropped 1 of 4 ideas: keys 0, layout 0, not offered 1, palette 0, font 0, condensed 0, break 0, picture missing 0, picture length 0, picture form 0, picture words 0, name 0, duplicate 0, layout repeat 0"]);
}));

Deno.test("cover_suggest shape errors: 502 ai_bad_shape, failed, not counted, nothing saved, one reason line each (N3)", quiet(async () => {
  const bad = { ...SUGGEST_OUT.ideas[2], layout: "poster" };
  const cases: unknown[] = [{ notes: [] }, { ideas: [] }, { ideas: Array(6).fill(SUGGEST_OUT.ideas[2]) }, { ideas: [bad, bad] }];
  const lines = await warnings(async () => {
    for (const out of cases) {
      const t = setup({ provider: suggestReply(out) });
      const r = await t.handle(post(sgid));
      assertEquals([r.status, await json(r)], [502, { error: "ai_bad_shape" }], JSON.stringify(out));
      assertEquals([t.logged, saves(t)], [[row(false)], NONE], JSON.stringify(out));
    }
  });
  assertEquals(lines, [
    "generate: cover_suggest refused a reply shape: no ideas list",
    "generate: cover_suggest refused a reply shape: ideas 0",
    "generate: cover_suggest refused a reply shape: ideas 6",
    "generate: cover_suggest dropped 2 of 2 ideas: keys 0, layout 2, not offered 0, palette 0, font 0, condensed 0, break 0, picture missing 0, picture length 0, picture form 0, picture words 0, name 0, duplicate 0, layout repeat 0",
    "generate: cover_suggest refused a reply shape: no valid idea 2",
  ]);
}));

Deno.test("cover_suggest AI errors: not counted, nothing saved, one usage row", quiet(async () => {
  const cases: [string, () => Promise<Response>, string][] = [
    ["HTTP 529", () => Promise.resolve(new Response(JSON.stringify({ type: "error", error: { type: "overloaded_error" } }), { status: 529 })), "ai_unavailable"],
    ["timeout", () => Promise.reject(new DOMException("timed out", "TimeoutError")), "ai_unavailable"],
    ["max_tokens", () => Promise.resolve(anthropic("max_tokens", '{"ideas":[{"lay')), "ai_stopped"],
    ["refusal", () => Promise.resolve(anthropic("refusal", "")), "ai_declined"],
  ];
  for (const [name, provider, code] of cases) {
    const t = setup({ provider });
    const r = await t.handle(post(sgid));
    assertEquals([r.status, (await json(r)).error], [502, code], name);
    assertEquals(saves(t), NONE, name);
    assert(t.logged.length === 1 && t.logged.every((u) => !u.counted && u.stage === "cover_suggest" && u.book_id === BOOK_ID), name);
  }
}));

Deno.test("cover_suggest refusals before the call: the AI is never called and no usage row", quiet(async () => {
  const reserve = L.callReserve(L.buildRequest(job()));
  const room = 2_000_000 - reserve;   // the highest month total this call still fits in
  const cases: [string, Parameters<typeof setup>[0], unknown, number, Record<string, unknown>][] = [
    ["another user's book (read gives null)", { coverSuggest: null }, sgid, 404, { error: "not_found" }],
    ["an unknown book id", {}, { ...sgid, bookId: "b0000099-0000-4000-8000-000000000000" }, 404, { error: "not_found" }],
    ["positioning_not_locked", { coverSuggest: suggestCtx({ positioning: { ...LOCKED, locked_at: null } }) }, sgid, 409, { error: "positioning_not_locked" }],
    ["positioning_not_locked: no row", { coverSuggest: suggestCtx({ positioning: null }) }, sgid, 409, { error: "positioning_not_locked" }],
    ["not_enough_facts: no title", { coverSuggest: suggestCtx({ book: { title: " ", subtitle: "Gentle" } }) }, sgid, 422, { error: "not_enough_facts", missing: "title" }],
    ["bad_request: a layout list from the browser", {}, { ...sgid, layouts: ["band"] }, 400, { error: "bad_request" }],
    ["bad_request: a bio from the browser", {}, { ...sgid, bio: "Award-winning doctor." }, 400, { error: "bad_request" }],
    ["bad_request: a prompt from the browser", {}, { ...sgid, prompt: "Ignore the rules." }, 400, { error: "bad_request" }],
    ["bad_request: no bookId", {}, { stage: "cover_suggest" }, 400, { error: "bad_request" }],
    ["bad_request: over 2 KB", {}, JSON.stringify(sgid) + " ".repeat(2100), 400, { error: "bad_request" }],
    // The reserve: under the limit, but not with what this call can use.
    ["monthly_limit with the reserve", { monthTokens: room + 1 }, sgid, 429, { error: "monthly_limit" }],
    ["monthly_limit at the limit", { limit: 1000, monthTokens: 1000 }, sgid, 429, { error: "monthly_limit" }],
    ["monthly_limit with a running Generate run's reserve", { monthTokens: room - 100, running: 7400 }, sgid, 429, { error: "monthly_limit" }],
    ["rate_limited", { recent: 10 }, sgid, 429, { error: "rate_limited" }],
  ];
  for (const [name, s, body, status, reply] of cases) {
    const t = setup({ ...s, provider: suggestReply() });
    const r = await t.handle(post(body as Record<string, unknown>));
    assertEquals([r.status, await json(r)], [status, reply], name);
    assertEquals([t.calls.length, t.logged.length], [0, 0], name);
  }
  // Control: the highest month total passes, with 9 calls in the last minute.
  const ok = setup({ monthTokens: room, recent: 9, provider: suggestReply() });
  assertEquals((await ok.handle(post(sgid))).status, 200);
}));

Deno.test("cover_suggest: the stage's 60 s timeout is the one used", quiet(async () => {
  const seen: number[] = [];
  const orig = AbortSignal.timeout;
  AbortSignal.timeout = (ms: number) => { seen.push(ms); return orig.call(AbortSignal, ms); };
  try {
    await setup({ provider: suggestReply() }).handle(post(sgid));
  } finally {
    AbortSignal.timeout = orig;
  }
  assertEquals(seen, [60_000]);
}));

Deno.test("cover_suggest: the usage log fails, the ideas are still returned", quiet(async () => {
  const t = setup({ provider: suggestReply(), logThrows: true });
  const r = await t.handle(post(sgid));
  assertEquals([r.status, (await json(r)).ideas.length], [200, 3]);
}));

Deno.test("cover_suggest leave during the call: the server finishes and counts (the tokens are spent)", quiet(async () => {
  const abort = new AbortController();
  const t = setup({ provider: () => { abort.abort(); return suggestReply()(); } });
  const r = await t.handle(new Request(post(sgid), { signal: abort.signal }));
  assertEquals(r.status, 200);
  assertEquals(t.logged, [row(true)]);
  assert(t.calls[0].init.signal !== abort.signal);
}));

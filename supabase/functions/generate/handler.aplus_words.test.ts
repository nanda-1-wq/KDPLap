// A+ Content, aplus_words through the handler (v3 stage 3, Part 3): the reply, the refusals, the usage row and the log.
// Run: deno test --allow-read supabase/functions/generate/
import { assert, assertEquals } from "jsr:@std/assert@1";
import { anthropic, APLUS_OUT, aplusCtx, awid, BOOK_ID, FAKE_KEY, json, LOCKED, metaReply, outlineRows, post, quiet, type Setup, setup, USER } from "./test_fakes.ts";

/** One request, with its warnings and the timeouts it asked for. */
async function run(s: Setup, body: unknown = awid) {
  const warns: string[] = [], timeouts: number[] = [];
  const warn = console.warn, timeout = AbortSignal.timeout;
  console.warn = (...a: unknown[]) => { warns.push(a.join(" ")); };
  AbortSignal.timeout = (ms: number) => { timeouts.push(ms); return timeout.call(AbortSignal, ms); };
  try {
    const f = setup(s);
    const res = await f.handle(post(body));
    return { f, status: res.status, body: await json(res), warns, timeouts };
  } finally { console.warn = warn; AbortSignal.timeout = timeout; }
}
const savesOf = (f: ReturnType<typeof setup>) =>
  [f.saves, f.titleSaves, f.outlineSaves, f.checkSaves, f.begins, f.beats, f.finishes, f.suggestionSaves, f.sectionCheckSaves, f.promiseSaves, f.partSuggestionSaves].flat().length;

Deno.test("aplus_words: one call with the server's own limits, one counted usage row, nothing saved", quiet(async () => {
  const r = await run({ provider: metaReply(APLUS_OUT) });
  assertEquals([r.status, Object.keys(r.body)], [200, ["stage", "roles", "angles"]]);
  assertEquals(Object.keys(r.body.roles), ["promise", "method", "benefits", "inside", "change"]);
  for (const role of Object.values(r.body.roles)) assertEquals(Object.keys(role as object), ["headline", "line", "items", "alt", "prompt", "unsourced"]);
  assertEquals([r.f.calls.length, r.timeouts], [1, [90_000]]);
  const sent = JSON.parse(String(r.f.calls[0].init.body));
  assertEquals([sent.model, sent.max_tokens, sent.output_config.effort, sent.output_config.format.type], ["claude-sonnet-5-5", 5000, "low", "json_schema"]);
  assertEquals(r.f.logged, [{ user_id: USER, book_id: BOOK_ID, stage: "aplus_words", model: "claude-sonnet-5-5", input_tokens: 520, output_tokens: 190, status: "ok", counted: true }]);
  assertEquals(savesOf(r.f), 0);
}));

Deno.test("aplus_words: every refusal comes before the call: no AI call, no usage row", quiet(async () => {
  const brief = { ...aplusCtx().brief, target_reader: "" };
  const cases: [string, Setup, unknown, number, Record<string, unknown>][] = [
    ["no sign-in", { userId: null }, awid, 401, { error: "unauthorized" }],
    ["not the caller's book", { aplus: null }, awid, 404, { error: "not_found" }],
    ["not locked", { aplus: aplusCtx({ positioning: { ...LOCKED, locked_at: null } }) }, awid, 409, { error: "positioning_not_locked" }],
    ["no positioning", { aplus: aplusCtx({ positioning: null }) }, awid, 409, { error: "positioning_not_locked" }],
    ["Brief not done", { aplus: aplusCtx({ brief }) }, awid, 422, { error: "not_enough_facts", missing: "brief" }],
    ["2 chapters", { aplus: aplusCtx({ outline: outlineRows().slice(0, 3) }) }, awid, 422, { error: "not_enough_facts", missing: "outline" }],
    ["10 a minute", { recent: 10 }, awid, 429, { error: "rate_limited" }],
    ["month used", { limit: 5000, monthTokens: 5000 }, awid, 429, { error: "monthly_limit" }],
    // The reserve of the call counts: the prompt and 5,000 tokens out.
    ["month with the reserve", { limit: 50_000, monthTokens: 45_500 }, awid, 429, { error: "monthly_limit" }],
    ...[{ max_tokens: 9000 }, { monthly_token_limit: 9 }, { limit: 99 }, { title: "Mine" }, { chapters: 30 }]
      .map((x) => [`extra ${Object.keys(x)}`, {}, { ...awid, ...x }, 400, { error: "bad_request" }] as [string, Setup, unknown, number, Record<string, unknown>]),
  ];
  for (const [name, s, body, status, want] of cases) {
    const r = await run(s, body);
    assertEquals([r.status, r.body], [status, want], name);
    assertEquals([r.f.calls.length, r.f.logged.length, savesOf(r.f)], [0, 0, 0], name);
  }
}));

Deno.test("aplus_words: an AI error or a wrong form gives one row that is not counted", quiet(async () => {
  const cases: [string, () => Promise<Response>, number, string, string, number][] = [
    ["wrong form", metaReply({ nope: 1 }), 502, "ai_bad_shape", "failed", 520],
    ["2 usable roles", metaReply({ promise: APLUS_OUT.promise, change: APLUS_OUT.change }), 502, "ai_bad_shape", "failed", 520],
    ["every line red", metaReply(JSON.parse(JSON.stringify(APLUS_OUT).replace(/"headline":"[^"]*"/g, '"headline":"Buy now"'))), 502, "ai_bad_shape", "failed", 520],
    ["refusal", () => Promise.resolve(anthropic("refusal", "")), 502, "ai_declined", "failed", 520],
    ["max_tokens", () => Promise.resolve(anthropic("max_tokens", '{"p')), 502, "ai_stopped", "stopped", 520],
    ["timeout", () => Promise.reject(new DOMException("timed out", "TimeoutError")), 502, "ai_unavailable", "failed", 0],
  ];
  for (const [name, provider, status, error, row, input] of cases) {
    const r = await run({ provider });
    assertEquals([r.status, r.body], [status, { error }], name);
    assertEquals(r.f.logged.map((x) => [x.stage, x.status, x.counted, x.input_tokens]), [["aplus_words", row, false, input]], name);
  }
}));

Deno.test("aplus_words: a book with no cover (Part 12b): the call says so, and what still names a cover is dropped and counted", quiet(async () => {
  const none = await run({ aplus: aplusCtx({ cover: false }), provider: metaReply(APLUS_OUT) });
  assertEquals([none.status, none.f.logged.length, none.f.logged[0].counted], [200, 1, true]);
  assert(JSON.parse(String(none.f.calls[0].init.body)).system.includes("The book has no cover yet"));
  assertEquals([none.body.roles.promise.alt, none.body.roles.change.alt], [null, null]);
  assertEquals([none.body.roles.promise.headline, none.body.roles.method.alt], [APLUS_OUT.promise.headline, APLUS_OUT.method.alt]);
  assertEquals(none.warns, ["generate: aplus_words dropped: cover 2"]);
  const has = await run({ provider: metaReply(APLUS_OUT) });
  assert(!JSON.parse(String(has.f.calls[0].init.body)).system.includes("no cover yet"));
  assertEquals([has.body.roles.promise.alt, has.body.roles.change.alt, has.warns], [APLUS_OUT.promise.alt, APLUS_OUT.change.alt, []]);
}));

Deno.test("aplus_words: the log has fixed words and counts, never the text, the prompt or the key", quiet(async () => {
  const out = {
    ...APLUS_OUT,
    promise: { headline: "Secret: buy now", line: "Secret at evil.com", alt: "Secret", prompt: "Secret 😀" },
    inside: { ...APLUS_OUT.inside, items: [{ chapter: 77, line: "Secret" }, ...APLUS_OUT.inside.items.slice(0, 3)] },
  };
  const r = await run({ provider: metaReply(out) });
  assertEquals(r.status, 200);
  assertEquals(r.warns, ["generate: aplus_words dropped: buy 1, contact 1, emoji 1, chapter 1, no_headline 1"]);
  const few = await run({ provider: metaReply({ promise: out.promise, secret: "Secret" }) });
  assertEquals(few.warns, ["generate: aplus_words dropped: buy 1, contact 1, emoji 1, no_headline 1", "generate: aplus_words refused a reply shape: too few roles 0"]);
  for (const x of [r, few]) {
    assert(!/secret/i.test(x.warns.join()) && !x.warns.join().includes(FAKE_KEY));
    assert(!("dropped" in x.body) && !("refused" in x.body));
  }
}));

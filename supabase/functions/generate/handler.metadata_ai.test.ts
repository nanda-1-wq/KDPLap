// 10 Metadata, the 4 AI stages through the handler (v3 stage 1, Part 3): replies, refusals, usage rows, logs.
// Run: deno test --allow-read supabase/functions/generate/
import { assert, assertEquals } from "jsr:@std/assert@1";
import * as L from "./lib.ts";
import {
  anthropic, BOOK_ID, FAKE_KEY, json, LOCKED, mcid, mdid, META_CAT_OUT, META_DESC_OUT, META_KEY_OUT, META_SHORT_OUT, metaCatCtx, metaCtx, metaReply,
  metaShortCtx, mkid, msid, post, quiet, type Setup, setup, USER,
} from "./test_fakes.ts";

type Body = { stage: L.Stage; bookId: string };
const STAGES: [Body, unknown, string[], number, number][] = [
  [mdid, META_DESC_OUT, ["stage", "html", "characters", "unsourced", "angles"], 1500, 90_000],
  [msid, META_SHORT_OUT, ["stage", "html", "characters", "unsourced"], 1800, 90_000],
  [mkid, META_KEY_OUT, ["stage", "keywords"], 800, 60_000],
  [mcid, META_CAT_OUT, ["stage", "words"], 400, 60_000],
];

/** One request, with its warnings and the timeouts it asked for. */
async function run(s: Setup, body: unknown, headers: Record<string, string> = {}) {
  const warns: string[] = [], timeouts: number[] = [];
  const warn = console.warn, timeout = AbortSignal.timeout;
  console.warn = (...a: unknown[]) => { warns.push(a.join(" ")); };
  AbortSignal.timeout = (ms: number) => { timeouts.push(ms); return timeout.call(AbortSignal, ms); };
  try {
    const f = setup(s);
    const res = await f.handle(post(body, headers));
    return { f, status: res.status, body: await json(res), warns, timeouts };
  } finally { console.warn = warn; AbortSignal.timeout = timeout; }
}
const savesOf = (f: ReturnType<typeof setup>) =>
  [f.saves, f.titleSaves, f.outlineSaves, f.checkSaves, f.begins, f.beats, f.finishes, f.suggestionSaves, f.sectionCheckSaves, f.promiseSaves, f.partSuggestionSaves].flat().length;

Deno.test("metadata stages: one call with the server's own limits, one counted usage row, nothing saved", quiet(async () => {
  for (const [body, out, keys, tokens, ms] of STAGES) {
    const r = await run({ provider: metaReply(out) }, body);
    assertEquals([r.status, r.body.stage], [200, body.stage]);
    assertEquals(Object.keys(r.body), keys);
    assertEquals([r.f.calls.length, r.timeouts], [1, [ms]]);
    const sent = JSON.parse(String(r.f.calls[0].init.body));
    assertEquals([sent.model, sent.max_tokens, sent.output_config.effort, sent.output_config.format.type], ["claude-sonnet-5-5", tokens, "low", "json_schema"]);
    assertEquals(r.f.logged, [{ user_id: USER, book_id: BOOK_ID, stage: body.stage, model: "claude-sonnet-5-5", input_tokens: 520, output_tokens: 190, status: "ok", counted: true }]);
    assertEquals(savesOf(r.f), 0);
  }
}));

Deno.test("metadata stages: the length in the reply counts the tags", quiet(async () => {
  for (const [body, out] of STAGES.slice(0, 2)) {
    const r = await run({ provider: metaReply(out) }, body);
    assertEquals(r.body.characters, [...r.body.html].length);
  }
}));

Deno.test("metadata stages: every refusal comes before the call: no AI call, no usage row", quiet(async () => {
  const no = { ...LOCKED, locked_at: null };
  const noTopic = { ...metaCtx().brief, topic_text: "" };
  const cases: [string, Setup, unknown, number, Record<string, unknown>, Record<string, string>?][] = [
    ["description not visible", { meta: null }, mdid, 404, { error: "not_found" }],
    ["shorten not visible", { metaShort: null }, msid, 404, { error: "not_found" }],
    ["categories not visible", { metaCat: null }, mcid, 404, { error: "not_found" }],
    ["description not locked", { meta: metaCtx({ positioning: no }) }, mdid, 409, { error: "positioning_not_locked" }],
    ["keywords not locked", { meta: metaCtx({ positioning: no }) }, mkid, 409, { error: "positioning_not_locked" }],
    ["categories not locked", { metaCat: metaCatCtx({ positioning: no }) }, mcid, 409, { error: "positioning_not_locked" }],
    ["description no Brief", { meta: metaCtx({ brief: noTopic }) }, mdid, 422, { error: "not_enough_facts", missing: "brief" }],
    ["keywords no Research", { meta: metaCtx({ insights: null }) }, mkid, 422, { error: "not_enough_facts", missing: "research" }],
    ["shorten a short text", { metaShort: metaShortCtx({ description: "<p>Short.</p>" }) }, msid, 422, { error: "nothing_to_shorten" }],
    ["no sign-in", { userId: null }, mdid, 401, { error: "unauthorized" }],
  ];
  for (const [body] of STAGES) {
    for (const extra of [{ max_tokens: 9000 }, { monthly_token_limit: 9 }, { description: "<p>x</p>" }, { limit: 99 }]) cases.push([`${body.stage} ${Object.keys(extra)}`, {}, { ...body, ...extra }, 400, { error: "bad_request" }]);
    cases.push([`${body.stage} 10 a minute`, { recent: 10 }, body, 429, { error: "rate_limited" }]);
    cases.push([`${body.stage} month used`, { limit: 5000, monthTokens: 5000 }, body, 429, { error: "monthly_limit" }]);
    // The reserve of the call counts: the month may not pass the limit with it.
    cases.push([`${body.stage} month with the reserve`, { limit: 5000, monthTokens: 4990 }, body, 429, { error: "monthly_limit" }]);
  }
  for (const [name, s, body, status, want, headers] of cases) {
    const r = await run(s, body, headers);
    assertEquals([r.status, r.body], [status, want], name);
    assertEquals([r.f.calls.length, r.f.logged.length, savesOf(r.f)], [0, 0, 0], name);
  }
}));

Deno.test("metadata stages: an AI error gives one row that is not counted", quiet(async () => {
  for (const [body] of STAGES) {
    const cases: [string, () => Promise<Response>, number, string, string, number][] = [
      ["wrong form", metaReply({ nope: 1 }), 502, "ai_bad_shape", "failed", 520],
      ["refusal", () => Promise.resolve(anthropic("refusal", "")), 502, "ai_declined", "failed", 520],
      ["max_tokens", () => Promise.resolve(anthropic("max_tokens", '{"b')), 502, "ai_stopped", "stopped", 520],
      ["timeout", () => Promise.reject(new DOMException("timed out", "TimeoutError")), 502, "ai_unavailable", "failed", 0],
    ];
    for (const [name, provider, status, error, row, input] of cases) {
      const r = await run({ provider }, body);
      assertEquals([r.status, r.body], [status, { error }], `${body.stage} ${name}`);
      assertEquals(r.f.logged.map((x) => [x.stage, x.status, x.counted, x.input_tokens]), [[body.stage, row, false, input]], `${body.stage} ${name}`);
    }
  }
}));

Deno.test("metadata stages: the log has fixed words and counts, never the text, the prompt or the key", quiet(async () => {
  const p = (text: string) => ({ type: "p", text, items: [] });
  const cases: [Body, unknown, string[]][] = [
    [mdid, META_DESC_OUT, []],
    [mdid, { blocks: [p("Fine here. A secret bestseller. See evil.com now.")], new_angles: [] }, ["generate: meta_description dropped: claim 1, contact 1"]],
    [mkid, META_KEY_OUT, ["generate: meta_keywords dropped: sales 1, name 1, repeat 1"]],
    [mcid, META_CAT_OUT, ["generate: meta_categories dropped: path 1"]],
    [mdid, { secret: 1 }, ["generate: meta_description refused a reply shape: no blocks"]],
    [msid, { blocks: [p("a".repeat(5000))] }, ["generate: meta_shorten refused a reply shape: too long 5007"]],
    [mkid, { phrases: ["secret bestseller"] }, ["generate: meta_keywords dropped: sales 1", "generate: meta_keywords refused a reply shape: no valid phrase 1"]],
    [mcid, { words: ["secret", "plan"] }, ["generate: meta_categories refused a reply shape: too few words 2"]],
  ];
  for (const [body, out, want] of cases) {
    const r = await run({ provider: metaReply(out) }, body);
    assertEquals(r.warns, want);
    assert(!r.warns.join().includes("secret") && !r.warns.join().includes(FAKE_KEY));
    assert(!("refused" in r.body) && !("dropped" in r.body));
  }
}));

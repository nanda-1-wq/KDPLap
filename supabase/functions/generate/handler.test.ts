// generate handler tests: Shared request flow: CORS, method, auth, input, body cap, limits, secrets, database and log errors..
// deno test --allow-read=supabase/functions/generate supabase/functions/generate/  (from the repo root)
import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1";
import { makeHandler } from "./handler.ts";
import { anthropic, briefCtx, FAKE_KEY, good, ID, json, ORIGIN, pen, posCtx, post, quiet, reviewCtx, setup, topic, USER } from "./test_fakes.ts";

Deno.test("OPTIONS preflight: 204 with CORS for an allowed origin only", quiet(async () => {
  const { handle } = setup();
  const ok = await handle(new Request("http://x", { method: "OPTIONS", headers: { origin: ORIGIN } }));
  assertEquals(ok.status, 204);
  assertEquals(ok.headers.get("access-control-allow-origin"), ORIGIN);
  const other = await handle(new Request("http://x", { method: "OPTIONS", headers: { origin: "https://evil.example" } }));
  assertEquals(other.headers.get("access-control-allow-origin"), null);
}));

Deno.test("nicheink.com (and www) get CORS on the preflight and the call; github.io no longer does (E18)", quiet(async () => {
  for (const origin of ["https://nicheink.com", "https://www.nicheink.com"]) {
    const { handle } = setup();
    const pre = await handle(new Request("http://x", { method: "OPTIONS", headers: { origin } }));
    assertEquals([pre.status, pre.headers.get("access-control-allow-origin")], [204, origin]);
    const r = await handle(post(good, { origin }));
    assertEquals([r.status, r.headers.get("access-control-allow-origin")], [200, origin]);
  }
  {
    // E18 (plan R6): the github.io origin is gone. The browser blocks the reply: no Allow-Origin on either.
    const origin = "https://nanda-1-wq.github.io";
    const { handle } = setup();
    const pre = await handle(new Request("http://x", { method: "OPTIONS", headers: { origin } }));
    assertEquals([pre.status, pre.headers.get("access-control-allow-origin")], [204, null]);
    const r = await handle(post(good, { origin }));
    assertEquals(r.headers.get("access-control-allow-origin"), null);
  }
  const { handle } = setup();
  const http = await handle(new Request("http://x", { method: "OPTIONS", headers: { origin: "http://nicheink.com" } }));
  assertEquals(http.headers.get("access-control-allow-origin"), null);
}));

Deno.test("GET is 405", quiet(async () => {
  const { handle } = setup();
  const r = await handle(new Request("http://x", { method: "GET" }));
  assertEquals([r.status, (await json(r)).error], [405, "method_not_allowed"]);
}));

Deno.test("no or bad auth is 401, and nothing is called", quiet(async () => {
  for (const [headers, userId] of [[{ authorization: "" }, USER], [{ authorization: "Basic x" }, USER], [{}, null]] as const) {
    const { handle, calls, logged } = setup({ userId });
    const r = await handle(post(good, headers as Record<string, string>));
    assertEquals([r.status, (await json(r)).error], [401, "unauthorized"]);
    assertEquals([calls.length, logged.length], [0, 0]);
  }
}));

Deno.test("bad input is 400, and nothing is called", quiet(async () => {
  const bodies = ["{", "[]", { stage: "title", penNameId: ID }, { stage: "bio", penNameId: "x" }, { ...good, extra: 1 }];
  for (const b of bodies) {
    const { handle, calls } = setup();
    const r = await handle(post(b));
    assertEquals([r.status, (await json(r)).error], [400, "bad_request"], JSON.stringify(b));
    assertEquals(calls.length, 0);
  }
}));

Deno.test("a body over 2 KB is 400 (declared or streamed)", quiet(async () => {
  const { handle, calls } = setup();
  const big = JSON.stringify(good) + " ".repeat(3000);
  assertEquals((await handle(post(big))).status, 400);
  const stream = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(big)); c.close(); } });
  const r = await handle(new Request("http://x", { method: "POST", headers: { authorization: "Bearer a.b.c" }, body: stream }));
  assertEquals(r.status, 400);
  assertEquals(calls.length, 0);
}));
Deno.test("monthly limit reached is 429 monthly_limit", quiet(async () => {
  const { handle, calls } = setup({ limit: 1000, monthTokens: 1000 });
  const r = await handle(post(good));
  assertEquals([r.status, (await json(r)).error], [429, "monthly_limit"]);
  assertEquals(calls.length, 0);
}));

Deno.test("no settings row uses the 2,000,000 default", quiet(async () => {
  // G3 P7: bio reserves its size (600 + its input estimate), so the month needs that much room.
  const under = setup({ limit: null, monthTokens: 1_990_000 });
  assertEquals((await under.handle(post(good))).status, 200);
  const over = setup({ limit: null, monthTokens: 2_000_000 });
  assertEquals((await json(await over.handle(post(good)))).error, "monthly_limit");
}));

Deno.test("10 calls in the last minute is 429 rate_limited", quiet(async () => {
  const { handle, calls } = setup({ recent: 10 });
  const r = await handle(post(good));
  assertEquals([r.status, (await json(r)).error], [429, "rate_limited"]);
  assertEquals(calls.length, 0);
  assertEquals((await setup({ recent: 9 }).handle(post(good))).status, 200);
}));
Deno.test("missing API key secret: 500 server_error, no call", quiet(async () => {
  const { handle, calls } = setup({ env: {} });
  const r = await handle(post(good));
  assertEquals([r.status, (await json(r)).error], [500, "server_error"]);
  assertEquals(calls.length, 0);
}));

Deno.test("database error: 500 server_error", quiet(async () => {
  const { handle } = setup({ storeThrows: true });
  const r = await handle(post(good));
  assertEquals([r.status, (await json(r)).error], [500, "server_error"]);
}));

Deno.test("a failed usage log still returns the bio", quiet(async () => {
  const h = makeHandler({
    env: () => FAKE_KEY,
    openStore: () => ({ getUserId: async () => USER, getPenName: async () => pen, getTopic: async () => topic, getBriefContext: async () => briefCtx, getBook: async () => null, getReviewContext: async () => reviewCtx,
      getPositioningContext: async () => posCtx(), saveDriftFlags: async () => null,
      getTitleContext: async () => null, saveTitleOptions: async () => [], getOutlineContext: async () => null, replaceOutline: async () => [],
      getOutlineCheckContext: async () => null, saveOutlineCheck: async () => ({ checked_at: "", inputs_key: "" }), getMonthlyLimit: async () => null,
      sumCountedTokensSince: async () => 0, countCallsSince: async () => 0, logUsage: () => Promise.reject({ code: "42501" }),
      // E10.2 (section_write): not used by this test.
      getWriteContext: () => Promise.resolve(null), sumRunningReserves: () => Promise.resolve(0), beginSectionRun: () => Promise.resolve({ usageId: null, recovered: null }),
      beatSectionRun: () => Promise.resolve({ running: true, stop: false }),
      finishSectionRun: () => Promise.resolve({ version_id: null, version_no: null, word_count: null, current: false, partial: false, conflict: false, capped: false }),
      // E10.3 (section_improve): not used by this test.
      saveSuggestion: () => Promise.resolve({ id: "", created_at: "" }),
      getPartContext: () => Promise.resolve(null), savePartSuggestion: () => Promise.resolve({ id: "", created_at: "" }),
      // E18 (part_draft): not used by this test.
      getPartDraftContext: () => Promise.resolve(null),
      // E10.4 (section_check): not used by this test.
      saveSectionCheck: () => Promise.resolve({ checked_at: "", inputs_key: "" }),
      // E14.5 (promise_check): not used by this test.
      getPromiseContext: () => Promise.resolve(null), savePromiseCheck: () => Promise.resolve({ checked_at: "", inputs_key: "" }), getCoverBlurbContext: () => Promise.resolve(null),
      getCoverSuggestContext: () => Promise.resolve(null),
      getMetaContext: () => Promise.resolve(null), getMetaCategoryContext: () => Promise.resolve(null), getMetaShortenContext: () => Promise.resolve(null),
      getAplusContext: () => Promise.resolve(null) }),
    fetchFn: (() => Promise.resolve(anthropic("end_turn", { result: "ok", bio: "Hi there.", missing: "" }))) as typeof fetch,
    now: () => new Date(),
  });
  const r = await h(post(good));
  assertEquals([r.status, (await json(r)).bio], [200, "Hi there."]);
}));

/* ── K3 (PACKAGE G3 Part 9): the deployed import is the version the tests ran ── */
Deno.test("imports pin an exact supabase-js version", () => {
  const src = Deno.readTextFileSync(new URL("./index.ts", import.meta.url));
  const specs = [...src.matchAll(/["']([^"'\n]*supabase-js[^"'\n]*)["']/g)].map((m) => m[1]);
  assert(specs.length > 0, "index.ts imports supabase-js");
  for (const s of specs) assertMatch(s, /^jsr:@supabase\/supabase-js@\d+\.\d+\.\d+$/, `not an exact version: ${s}`);
});

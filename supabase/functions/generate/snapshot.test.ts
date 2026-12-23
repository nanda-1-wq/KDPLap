// Snapshot of what the generate function sends and returns (Batch B1, recorded before the lib split).
// Check:  deno test --allow-read supabase/functions/generate/snapshot.test.ts
// Record: deno test --allow-read --allow-write supabase/functions/generate/snapshot.test.ts -- --update
// A refactor must leave __snapshots__/snapshot.test.ts.snap unchanged.
import { assertEquals } from "jsr:@std/assert@1";
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";
import * as L from "./lib.ts";
import {
  BOOK_ID, briefCtx, cimp, cimpReply, comp, dc, dcReply, draft, good, help, helpReply, IDEA, imp, importReply, ins, insReply,
  LOCKED, ORIGIN, pen, ph, phReply, posCtx, posRow, post, PRODUCT, PRODUCT_OUT, reviewCtx, type Setup, setup, three, titleCtx, titleReply, anthropic,
  OUTLINE_OUT, oid, outlineCtx, outlineReply, checkReply, ocid, outlineCheckCtx, outlineRows, V_ID, wid, writeCtx,
  iid, IMPROVE_SEL, improveCtx, improveReply,
  checkCtx, chkid, sectionCheckReply, pid, promiseCtx,
  cbid, coverCtx, sgid, suggestCtx, suggestJob, SUGGEST_OUT,
  ptid, partCtx, pdid, partDraftCtx, PREFACE, THANKS, IDEAS, draftReply,
  block, mcid, mdid, META_CAT_OUT, META_DESC_OUT, META_KEY_OUT, META_SHORT_OUT, metaCatCtx, metaCtx, metaShortCtx, mkid, msid,
  APLUS_OUT, aplusCtx, awid,
  fgid, FIGURE_OUT,
} from "./test_fakes.ts";

/* ── buildRequest: the full provider request for every stage ── */

const jobs: [string, L.Job][] = [
  ["bio", { stage: "bio", pen }],
  ["amazon_import", { stage: "amazon_import", text: imp.text }],
  ["brief_help", { stage: "brief_help", ctx: briefCtx }],
  ["review_insights", { stage: "review_insights", ctx: reviewCtx, books: L.reviewedBooks(reviewCtx) }],
  ["positioning_help (all fields)", { stage: "positioning_help", ctx: posCtx(), field: null }],
  ["positioning_help (field approach)", { stage: "positioning_help", ctx: posCtx(), field: "approach" }],
  ["drift_check", { stage: "drift_check", ctx: posCtx() }],
  ["title_ideas", { stage: "title_ideas", ctx: titleCtx(), want: 10 }],
  ["competitor_import", { stage: "competitor_import", text: PRODUCT }],
  ["outline_ideas", { stage: "outline_ideas", ctx: outlineCtx(), per: 3, target: L.outlineTarget(outlineCtx().plan), chapters: 8 }],
  ["outline_check", { stage: "outline_check", ctx: outlineCheckCtx(), chapters: outlineRows().filter((c) => c.kind === "chapter"), key: L.outlineKey(outlineRows(), LOCKED.locked_at) }],
  ["outline_ideas (AI picks, 1 section)", { stage: "outline_ideas", ctx: outlineCtx({ plan: { length_range: null, target_words: null, chapter_count: null } }), per: 1, target: L.outlineTarget({ length_range: null, target_words: null, chapter_count: null }), chapters: null }],
  // E12 fix batch 2, item 2: "Let the AI choose for each chapter".
  ["outline_ideas (auto sections)", { stage: "outline_ideas", ctx: outlineCtx(), per: "auto", target: L.outlineTarget(outlineCtx().plan), chapters: 8 }],
];

Deno.test("snapshot: buildRequest for every stage", async (t) => {
  for (const [name, job] of jobs) await assertSnapshot(t, L.buildRequest(job), { name: `buildRequest ${name}` });
});

/* ── Replies and errors through the handler ── */

async function sha(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}

/** Run one request and record everything the outside world can see. */
async function run(s: Setup, req: Request) {
  const timeouts: number[] = [];
  const origTimeout = AbortSignal.timeout;
  AbortSignal.timeout = (ms: number) => { timeouts.push(ms); return origTimeout.call(AbortSignal, ms); };
  const logs: string[] = [];
  const origErr = console.error;
  console.error = (...a: unknown[]) => { logs.push(a.join(" ")); };
  try {
    const f = setup(s);
    const r = await f.handle(req);
    const text = await r.text();
    const headers: Record<string, string> = {};
    r.headers.forEach((v, k) => { headers[k] = v; });
    return {
      status: r.status,
      headers,
      body: text ? JSON.parse(text) : null,
      usage: f.logged,
      driftSaves: f.saves,
      titleSaves: f.titleSaves,
      // E9.1: only when there is one, so the older snapshots stay as they were.
      ...(f.outlineSaves.length ? { outlineSaves: f.outlineSaves } : {}),
      // E9.2: the same, for the outline check saves.
      ...(f.checkSaves.length ? { checkSaves: f.checkSaves } : {}),
      // E10.3: the same, for the suggestion saves.
      ...(f.suggestionSaves.length ? { suggestionSaves: f.suggestionSaves } : {}),
      // E10.4: the same, for the section check saves.
      ...(f.sectionCheckSaves.length ? { sectionCheckSaves: f.sectionCheckSaves } : {}),
      // E18: the same, for the part suggestion saves (part_draft).
      ...(f.partSuggestionSaves.length ? { partSuggestionSaves: f.partSuggestionSaves } : {}),
      provider: await Promise.all(f.calls.map(async (c) => ({
        url: c.url,
        headers: c.init.headers,
        bodySha: await sha(String(c.init.body)),
      }))),
      timeouts,
      logs,
    };
  } finally {
    console.error = origErr;
    AbortSignal.timeout = origTimeout;
  }
}

const reject = (e: unknown) => () => Promise.reject(e);
const reply = (stop: string, out: unknown, status = 200) => () => Promise.resolve(anthropic(stop, out, status));
const overloaded = () => Promise.resolve(new Response(JSON.stringify({ type: "error", error: { type: "overloaded_error", message: "Overloaded" } }), { status: 529, headers: { "request-id": "req_1" } }));
const timeout = reject(new DOMException("timed out", "TimeoutError"));
const many = (n: number) => Array.from({ length: n }, (_, i) => ({ title: `Saved Title ${i}`, subtitle: null }));
const noTopicPos = () => { const c = posCtx(); c.brief = { ...c.brief, topic_text: "  " }; return c; };
const blank = posRow({ one_sentence: " ", reader_promise: null, approach: null, lacks: [], selling_points: [], focus_tags: [] });
const tid = { stage: "title_ideas", bookId: BOOK_ID };

const cases: [string, Setup, () => Request][] = [
  // Shared flow
  ["OPTIONS allowed origin", {}, () => new Request("http://x", { method: "OPTIONS", headers: { origin: ORIGIN } })],
  ["OPTIONS other origin", {}, () => new Request("http://x", { method: "OPTIONS", headers: { origin: "https://evil.example" } })],
  ["GET", {}, () => new Request("http://x", { method: "GET", headers: { origin: ORIGIN } })],
  ["no auth", {}, () => post(good, { authorization: "" })],
  ["no user", { userId: null }, () => post(good)],
  ["bad json", {}, () => post("{")],
  ["unknown stage", {}, () => post({ stage: "title", penNameId: pen.id })],
  ["body over 2 KB", {}, () => post(JSON.stringify(good) + " ".repeat(3000))],
  ["missing API key", { env: {} }, () => post(good)],
  ["database error", { storeThrows: true }, () => post(good)],
  ["monthly limit", { limit: 1000, monthTokens: 1000 }, () => post(good)],
  ["no settings row, over default", { limit: null, monthTokens: 2_000_000 }, () => post(good)],
  ["rate limited", { recent: 10 }, () => post(good)],
  ["usage log fails", { logThrows: true }, () => post(good)],

  // bio
  ["bio success", {}, () => post(good)],
  ["bio not visible", { pen: null }, () => post(good)],
  ["bio no facts", { pen: { ...pen, bio_facts: { background: " ", credentials: "", personal: "" } } }, () => post(good)],
  ["bio model thin facts", { provider: reply("end_turn", { result: "not_enough_facts", bio: "", missing: "Say what you do." }) }, () => post(good)],
  ["bio provider 529", { provider: overloaded }, () => post(good)],
  ["bio timeout", { provider: timeout }, () => post(good)],
  ["bio network", { provider: reject(new TypeError("network")) }, () => post(good)],
  ["bio max_tokens", { provider: reply("max_tokens", '{"result":"ok","bio":"Nora') }, () => post(good)],
  ["bio refusal", { provider: reply("refusal", "") }, () => post(good)],
  ["bio not json", { provider: reply("end_turn", "not json") }, () => post(good)],

  // amazon_import
  ["import success", { provider: importReply() }, () => post(imp)],
  ["import not visible", { topic: null }, () => post(imp)],
  ["import not an Amazon page", { provider: importReply({ is_amazon_page: false, books: [] }) }, () => post({ ...imp, text: "My grandmother's apple pie recipe. ".repeat(10) })],
  ["import max_tokens", { provider: reply("max_tokens", '{"is_amazon_page":true,"books":[') }, () => post(imp)],
  ["import text too short", {}, () => post({ ...imp, text: "too short" })],

  // brief_help
  ["brief_help success", { provider: helpReply() }, () => post(help)],
  ["brief_help unsourced", { provider: helpReply({ ...three, reader_problem: "Most books have 184 reviews but skip 30% of the warm-up.", promise_draft: "Studies back a plan for 5 days." }) }, () => post(help)],
  ["brief_help 5501 origin", { provider: helpReply() }, () => post(help, { origin: "http://localhost:5501" })],
  ["brief_help not visible", { brief: null }, () => post(help)],
  ["brief_help no topic", { brief: { ...briefCtx, brief: { ...briefCtx.brief, topic_text: "  " } } }, () => post(help)],
  ["brief_help model vague", { provider: helpReply({ result: "not_enough_facts", target_reader: "", reader_problem: "", promise_draft: "", missing: "Say who the book is for." }) }, () => post(help)],
  ["brief_help empty field", { provider: helpReply({ ...three, promise_draft: "" }) }, () => post(help)],
  ["brief_help refusal", { provider: reply("refusal", "") }, () => post(help)],

  // review_insights
  ["review_insights success", { provider: insReply() }, () => post(ins)],
  ["review_insights not enough books", { review: { ...reviewCtx, competitors: [comp(1), comp(2), comp(3, { low_reviews: " ", high_reviews: null })] } }, () => post(ins)],
  ["review_insights not visible", { review: null }, () => post(ins)],
  ["review_insights bad reply", { provider: insReply({ loves: [], hates: [] }) }, () => post(ins)],
  ["review_insights max_tokens", { provider: reply("max_tokens", '{"loves":[{"text":"Cl') }, () => post(ins)],

  // positioning_help
  ["positioning_help success", { provider: phReply() }, () => post(ph)],
  ["positioning_help field", { provider: phReply() }, () => post({ ...ph, field: "approach" })],
  ["positioning_help no row yet", { pos: posCtx(null), provider: phReply() }, () => post(ph)],
  ["positioning_help locked", { pos: posCtx(posRow({ locked_at: "2026-09-30T11:00:00Z" })) }, () => post(ph)],
  ["positioning_help no topic", { pos: noTopicPos() }, () => post(ph)],
  ["positioning_help not visible", { pos: null }, () => post(ph)],
  ["positioning_help empty reply", { provider: phReply({ ...draft, one_sentence: "", reader_promise: "", lacks: [], approach: "", selling_points: [], focus_tags: [] }) }, () => post({ ...ph, field: "approach" })],
  ["positioning_help bad field", {}, () => post({ ...ph, field: "title" })],

  // drift_check
  ["drift_check success", { provider: dcReply() }, () => post(dc)],
  ["drift_check kept flag", { pos: posCtx(posRow({ drift_flags: [{ id: "d4", field: "one_sentence", quote: "chair yoga  for weight loss", why: "Old.", status: "kept", reason: "Gentle weight care is part of the promise." }] })), provider: dcReply() }, () => post(dc)],
  ["drift_check no drift", { provider: dcReply({ flags: [] }) }, () => post(dc)],
  ["drift_check changed", { provider: dcReply(), saveResult: null }, () => post(dc)],
  ["drift_check save fails", { provider: dcReply(), saveThrows: true }, () => post(dc)],
  ["drift_check no row", { pos: posCtx(null) }, () => post(dc)],
  ["drift_check blank", { pos: posCtx(blank) }, () => post(dc)],
  ["drift_check locked", { pos: posCtx(LOCKED) }, () => post(dc)],
  ["drift_check not visible", { pos: null }, () => post(dc)],
  ["drift_check bad reply", { provider: dcReply({ nope: [] }) }, () => post(dc)],
  ["drift_check timeout", { provider: timeout }, () => post(dc)],
  ["drift_check flags from browser", {}, () => post({ ...dc, flags: [] })],

  // title_ideas
  ["title_ideas success", { provider: titleReply([IDEA, { ...IDEA, title: "Seated Yoga Made Simple", subtitle: "A 6-Week Plan for Seniors With Stiff Joints" }]) }, () => post(tid)],
  ["title_ideas not locked", { title: titleCtx({ ...posCtx(posRow()) }) }, () => post(tid)],
  ["title_ideas full", { title: titleCtx({ options: many(40) }) }, () => post(tid)],
  ["title_ideas 35 saved", { title: titleCtx({ options: many(35) }), provider: titleReply([IDEA]) }, () => post(tid)],
  ["title_ideas save full", { provider: titleReply([IDEA]), titleSaveError: { code: "options_full" } }, () => post(tid)],
  ["title_ideas save fails", { provider: titleReply([IDEA]), titleSaveError: { code: "23514" } }, () => post(tid)],
  ["title_ideas not visible", { title: null }, () => post(tid)],
  ["title_ideas empty reply", { provider: titleReply([]) }, () => post(tid)],
  ["title_ideas refusal", { provider: reply("refusal", "") }, () => post(tid)],

  // competitor_import (Batch C2)
  ["competitor_import success", { provider: cimpReply() }, () => post(cimp)],
  ["competitor_import numbers not in page", { provider: cimpReply({ ...PRODUCT_OUT, bsr: 999, reviews: 4321, rating: 4.9 }) }, () => post(cimp)],
  ["competitor_import not a product page", { provider: cimpReply({ ...PRODUCT_OUT, is_product_page: false }) }, () => post(cimp)],
  ["competitor_import not visible", { book: null }, () => post(cimp)],
  ["competitor_import text too short", {}, () => post({ ...cimp, text: "too short" })],
  ["competitor_import max_tokens", { provider: reply("max_tokens", '{"is_product_page":true,"ti') }, () => post(cimp)],

  // outline_ideas (E9.1)
  ["outline_ideas success", { provider: outlineReply() }, () => post(oid)],
  ["outline_ideas auto success", { provider: outlineReply() }, () => post({ ...oid, sectionsPerChapter: "auto" })],
  ["outline_ideas rescaled", { outline: outlineCtx({ plan: { length_range: null, target_words: 15000, chapter_count: 8 } }), provider: outlineReply() }, () => post(oid)],
  ["outline_ideas not locked", { outline: outlineCtx({ positioning: posRow() }) }, () => post(oid)],
  ["outline_ideas has writing", { outline: outlineCtx({ hasWriting: true }) }, () => post(oid)],
  ["outline_ideas not visible", { outline: null }, () => post(oid)],
  ["outline_ideas bad sections per chapter", {}, () => post({ ...oid, sectionsPerChapter: 7 })],
  ["outline_ideas wrong chapter count", { provider: outlineReply({ ...OUTLINE_OUT, chapters: OUTLINE_OUT.chapters.slice(0, 7) }) }, () => post(oid)],
  ["outline_ideas save has writing", { provider: outlineReply(), outlineSaveError: { code: "has_writing" } }, () => post(oid)],
  ["outline_ideas save fails", { provider: outlineReply(), outlineSaveError: { code: "22023" } }, () => post(oid)],
  ["outline_ideas max_tokens", { provider: reply("max_tokens", '{"intro_words":1000,"chapters":[{"ti') }, () => post(oid)],

  // outline_check (E9.2)
  ["outline_check success", { provider: checkReply() }, () => post(ocid)],
  ["outline_check no problems", { provider: checkReply({ findings: [] }) }, () => post(ocid)],
  ["outline_check not locked", { check: outlineCheckCtx({ positioning: posRow() }) }, () => post(ocid)],
  ["outline_check nothing to check", { check: outlineCheckCtx({ outline: [] }) }, () => post(ocid)],
  ["outline_check not visible", { check: null }, () => post(ocid)],
  ["outline_check extra key", {}, () => post({ ...ocid, sectionsPerChapter: 3 })],
  ["outline_check save fails", { provider: checkReply(), checkSaveThrows: true }, () => post(ocid)],
  ["outline_check max_tokens", { provider: reply("max_tokens", '{"findings":[{"kind":"ove') }, () => post(ocid)],
  ["outline_check refusal", { provider: reply("refusal", "") }, () => post(ocid)],
];

Deno.test("snapshot: replies and errors for every stage", async (t) => {
  for (const [name, s, req] of cases) await assertSnapshot(t, await run(s, req()), { name: `handler ${name}` });
});

/* ── interpretResponse for the stages that work without the job ── */

Deno.test("snapshot: interpretResponse", async (t) => {
  const bio = anthropic("end_turn", { result: "ok", bio: "Hi.", missing: "" });
  const b = await bio.json();
  await assertSnapshot(t, {
    bio: L.interpretResponse("bio", true, b),
    amazon_import: L.interpretResponse("amazon_import", true, b),
    brief_help: L.interpretResponse("brief_help", true, b),
    review_insights: L.interpretResponse("review_insights", true, b, L.reviewedBooks(reviewCtx)),
  });
});

/* ── section_write (E10.2): the streamed request and the refusals before the stream ── */

Deno.test("snapshot: section_write request and refusals", async (t) => {
  const job = L.stageDef("section_write").check(L.parseInput(JSON.stringify(wid))!, writeCtx()) as L.WriteJob;
  await assertSnapshot(t, L.writeRequest(L.MODEL_FOR_STAGE.section_write, L.WRITE_SYSTEM, job.user, job.maxTokens), { name: "writeRequest section_write" });
  const own = "Sit tall and roll slowly. ".repeat(90);
  const refusals: [string, Setup, () => Request][] = [
    ["target reached", { write: writeCtx({ current: { id: V_ID, content: own } }) }, () => post({ ...wid, baseVersionId: V_ID })],
    ["version conflict", {}, () => post({ ...wid, baseVersionId: V_ID })],
    ["unsaved draft", { write: writeCtx({ draft: "Typed." }) }, () => post(wid)],
    ["more: false is refused", {}, () => post({ ...wid, more: false })],
  ];
  for (const [name, s, req] of refusals) await assertSnapshot(t, await run(s, req()), { name: `handler section_write ${name}` });
});

/* ── section_improve (E10.3): the request for each action and every reply shape ── */

Deno.test("snapshot: section_improve requests and replies", async (t) => {
  for (const action of L.IMPROVE_ACTIONS) {
    const body = { ...iid, action, ...(action === "custom" ? { instruction: "Use shorter sentences and speak to the reader as \"you\"." } : {}) };
    const job = L.stageDef("section_improve").check(L.parseInput(JSON.stringify(body))!, improveCtx()) as L.ImproveJob;
    await assertSnapshot(t, L.buildRequest(job), { name: `buildRequest section_improve ${action}` });
  }
  const ctx = improveCtx();
  const cases: [string, Setup, () => Request][] = [
    ["success", { write: ctx, provider: improveReply() }, () => post(iid)],
    ["custom", { write: ctx, provider: improveReply() }, () => post({ ...iid, action: "custom", instruction: "Use shorter sentences." })],
    ["no changes", { write: ctx, provider: improveReply(IMPROVE_SEL) }, () => post({ ...iid, action: "edit_format" })],
    ["notes", { write: ctx, provider: improveReply("Now lift your shoulders up, as Ruth does. Studies show 52% feel better.\n\n- Sit tall") }, () => post({ ...iid, action: "shorten" })],
    ["save fails", { write: ctx, provider: improveReply(), suggestionSaveThrows: true }, () => post(iid)],
    ["max_tokens", { write: ctx, provider: reply("max_tokens", '{"text":"Now lift') }, () => post(iid)],
    ["refusal", { write: ctx, provider: reply("refusal", "") }, () => post(iid)],
    ["timeout", { write: ctx, provider: timeout }, () => post(iid)],
    ["selection too short", { write: ctx }, () => post({ ...iid, selection: "Sit up." })],
    ["selection too long", { write: ctx }, () => post({ ...iid, action: "expand", selection: "Sit tall. ".repeat(501) })],
    ["version conflict", { write: ctx }, () => post({ ...iid, baseVersionId: null })],
    ["instruction without custom", { write: ctx }, () => post({ ...iid, instruction: "Shorter." })],
  ];
  for (const [name, s, req] of cases) await assertSnapshot(t, await run(s, req()), { name: `handler section_improve ${name}` });
});

/* ── section_check (E10.4): the request and every reply shape ── */

Deno.test("snapshot: section_check request and replies", async (t) => {
  const job = L.stageDef("section_check").check(L.parseInput(JSON.stringify(chkid))!, checkCtx()) as L.CheckJob;
  await assertSnapshot(t, L.buildRequest(job), { name: "buildRequest section_check" });
  const ctx = checkCtx();
  const cases: [string, Setup, () => Request][] = [
    ["success", { write: ctx, provider: sectionCheckReply() }, () => post(chkid)],
    ["no problems", { write: ctx, provider: sectionCheckReply({ findings: [] }) }, () => post(chkid)],
    ["no voice", { write: checkCtx({ pen: { niche: null, voice: {} } }), provider: sectionCheckReply() }, () => post(chkid)],
    ["save fails", { write: ctx, provider: sectionCheckReply(), sectionCheckSaveThrows: true }, () => post(chkid)],
    ["max_tokens", { write: ctx, provider: reply("max_tokens", '{"findings":[{"type":"voi') }, () => post(chkid)],
    ["refusal", { write: ctx, provider: reply("refusal", "") }, () => post(chkid)],
    ["timeout", { write: ctx, provider: timeout }, () => post(chkid)],
    ["not locked", { write: checkCtx({ positioning: { ...ctx.positioning!, locked_at: null } }) }, () => post(chkid)],
    ["nothing to check", { write: checkCtx({ current: null }) }, () => post(chkid)],
    ["version conflict", { write: ctx }, () => post({ ...chkid, baseVersionId: "70000009-0000-4000-8000-000000000000" })],
    ["unsaved draft", { write: checkCtx({ draft: "Typed." }) }, () => post(chkid)],
    ["too short", { write: checkCtx({ current: { id: V_ID, content: "Sit tall and roll your shoulders back. ".repeat(6) } }) }, () => post(chkid)],
    ["too long", { write: checkCtx({ current: { id: V_ID, content: "Sit tall and roll. ".repeat(1501) } }) }, () => post(chkid)],
    ["null base", { write: ctx }, () => post({ ...chkid, baseVersionId: null })],
  ];
  for (const [name, s, req] of cases) await assertSnapshot(t, await run(s, req()), { name: `handler section_check ${name}` });
});

/* ── promise_check (E14.5): the request. Its replies are in handler.promise_check.test.ts. ── */

Deno.test("snapshot: promise_check request", async (t) => {
  const job = L.stageDef("promise_check").check(L.parseInput(JSON.stringify(pid))!, promiseCtx()) as L.PromiseJob;
  await assertSnapshot(t, L.buildRequest(job), { name: "buildRequest promise_check" });
});

/* ── cover_blurb v2 (generate v28, E16 Part 8): the requests and every reply and error shape ── */

Deno.test("snapshot: cover_blurb request and replies", async (t) => {
  const job = L.stageDef("cover_blurb").check(L.parseInput(JSON.stringify(cbid))!, coverCtx()) as L.CoverBlurbJob;
  await assertSnapshot(t, L.buildRequest(job), { name: "buildRequest cover_blurb" });
  const withAuthor = { ...cbid, length: "long", tone: "expert", authorLine: true };
  const jobA = L.stageDef("cover_blurb").check(L.parseInput(JSON.stringify(withAuthor))!, coverCtx()) as L.CoverBlurbJob;
  await assertSnapshot(t, L.buildRequest(jobA), { name: "buildRequest cover_blurb author line" });
  const out = { blurb: "You want to move without pain.\n\nAbout 72% of readers feel better. Pull up a chair and start today." };
  const line = "Nora Hale taught gentle movement classes to more than 400 students.";
  const cases: [string, Setup, () => Request][] = [
    ["success", { provider: reply("end_turn", out) }, () => post(cbid)],
    ["author line", { provider: reply("end_turn", { ...out, author_line: line }) }, () => post(withAuthor)],
    ["blank author line", { provider: reply("end_turn", { ...out, author_line: " " }) }, () => post(withAuthor)],
    ["empty blurb", { provider: reply("end_turn", { ...out, blurb: "" }) }, () => post(cbid)],
    ["over 1,500 with the author line", { provider: reply("end_turn", { blurb: "b".repeat(1480), author_line: line }) }, () => post(withAuthor)],
    ["max_tokens", { provider: reply("max_tokens", '{"blurb":"Mo') }, () => post(cbid)],
    ["refusal", { provider: reply("refusal", "") }, () => post(cbid)],
    ["timeout", { provider: timeout }, () => post(cbid)],
    ["not locked", { coverBlurb: coverCtx({ positioning: { ...LOCKED, locked_at: null } }) }, () => post(cbid)],
    ["no title", { coverBlurb: coverCtx({ book: { title: null, subtitle: null } }) }, () => post(cbid)],
    ["no bio", { coverBlurb: coverCtx({ bio: null }) }, () => post(withAuthor)],
    ["not visible", { coverBlurb: null }, () => post(cbid)],
    ["extra key", {}, () => post({ ...cbid, blurb: "Mine." })],
    ["v27 body", {}, () => post({ stage: "cover_blurb", bookId: cbid.bookId })],
  ];
  for (const [name, s, req] of cases) await assertSnapshot(t, await run(s, req()), { name: `handler cover_blurb ${name}` });
});

/* ── part_improve (E17 Part 6; E18 C4): the requests. Its replies are in handler.part_improve.test.ts. ── */

Deno.test("snapshot: part_improve requests", async (t) => {
  for (const kind of ["about_author", "preface"]) {
    const job = L.stageDef("part_improve").check(L.parseInput(JSON.stringify(ptid))!, partCtx({}, { kind })) as L.PartImproveJob;
    await assertSnapshot(t, L.buildRequest(job), { name: `buildRequest part_improve improve ${kind}` });
  }
});

/* ── part_draft (E18): the request for each kind and every reply and error shape ── */

Deno.test("snapshot: part_draft requests and replies", async (t) => {
  for (const kind of ["preface", "dedication", "acknowledgments"]) {
    const job = L.stageDef("part_draft").check(L.parseInput(JSON.stringify(pdid))!, partDraftCtx({}, { kind })) as L.PartDraftJob;
    await assertSnapshot(t, L.buildRequest(job), { name: `buildRequest part_draft ${kind}` });
  }
  const ded = partDraftCtx({}, { kind: "dedication" });
  const ack = partDraftCtx({}, { kind: "acknowledgments" });
  const cases: [string, Setup, () => Request][] = [
    ["preface", { provider: draftReply({ text: PREFACE }) }, () => post(pdid)],
    ["dedication", { partDraft: ded, provider: draftReply({ ideas: IDEAS }) }, () => post(pdid)],
    ["acknowledgments", { partDraft: ack, provider: draftReply({ text: THANKS }) }, () => post(pdid)],
    ["two ideas", { partDraft: ded, provider: draftReply({ ideas: IDEAS.slice(0, 2) }) }, () => post(pdid)],
    ["preface with no blank", { provider: draftReply({ text: "Most yoga books assume a mat." }) }, () => post(pdid)],
    ["a name", { partDraft: ack, provider: draftReply({ text: "Thank you to John Smith." }) }, () => post(pdid)],
    ["save fails", { provider: draftReply({ text: PREFACE }), partSuggestionSaveThrows: true }, () => post(pdid)],
    ["max_tokens", { provider: reply("max_tokens", '{"text":"Most') }, () => post(pdid)],
    ["refusal", { provider: reply("refusal", "") }, () => post(pdid)],
    ["timeout", { provider: timeout }, () => post(pdid)],
    ["not visible", { partDraft: null }, () => post(pdid)],
    ["foreword", { partDraft: partDraftCtx({}, { kind: "foreword" }) }, () => post(pdid)],
    ["off", { partDraft: partDraftCtx({}, { enabled: false }) }, () => post(pdid)],
    ["not empty", { partDraft: partDraftCtx({ draft: "Typed." }) }, () => post(pdid)],
    ["not locked", { partDraft: partDraftCtx({ positioning: posRow() }) }, () => post(pdid)],
    ["extra key", {}, () => post({ ...pdid, text: "Mine." })],
  ];
  const warn = console.warn;
  console.warn = () => {};
  try {
    for (const [name, s, req] of cases) await assertSnapshot(t, await run(s, req()), { name: `handler part_draft ${name}` });
  } finally { console.warn = warn; }
});

/* ── cover_suggest (E20 Part 1): the request and every reply and error shape ── */

Deno.test("snapshot: cover_suggest request and replies", async (t) => {
  const job = suggestJob();   // the tests' seed (Part 3b F2): the offer in the request is fixed
  await assertSnapshot(t, L.buildRequest(job), { name: "buildRequest cover_suggest" });
  const two = { ideas: [SUGGEST_OUT.ideas[0], { ...SUGGEST_OUT.ideas[0], palette: "Brick" }, { ...SUGGEST_OUT.ideas[2], palette: "Gold" }] };
  const cases: [string, Setup, () => Request][] = [
    ["success", { provider: reply("end_turn", SUGGEST_OUT) }, () => post(sgid)],
    ["one kept", { provider: reply("end_turn", two) }, () => post(sgid)],
    ["no ideas list", { provider: reply("end_turn", { notes: [] }) }, () => post(sgid)],
    ["no valid idea", { provider: reply("end_turn", { ideas: [{ ...SUGGEST_OUT.ideas[2], layout: "poster" }] }) }, () => post(sgid)],
    ["max_tokens", { provider: reply("max_tokens", '{"ideas":[{"lay') }, () => post(sgid)],
    ["refusal", { provider: reply("refusal", "") }, () => post(sgid)],
    ["timeout", { provider: timeout }, () => post(sgid)],
    ["not locked", { coverSuggest: suggestCtx({ positioning: { ...LOCKED, locked_at: null } }) }, () => post(sgid)],
    ["no title", { coverSuggest: suggestCtx({ book: { title: null, subtitle: null } }) }, () => post(sgid)],
    ["not visible", { coverSuggest: null }, () => post(sgid)],
    ["extra key", {}, () => post({ ...sgid, layouts: ["band"] })],
  ];
  const warn = console.warn;
  console.warn = () => {};
  try {
    for (const [name, s, req] of cases) await assertSnapshot(t, await run(s, req()), { name: `handler cover_suggest ${name}` });
  } finally { console.warn = warn; }
});

/* ── 10 Metadata (v3 stage 1, Part 3): the 4 requests and every reply and error shape ── */

Deno.test("snapshot: metadata stages, requests and replies", async (t) => {
  const unlocked = { ...LOCKED, locked_at: null };
  const requests: [{ stage: L.Stage; bookId: string }, unknown][] = [[mdid, metaCtx()], [msid, metaShortCtx()], [mkid, metaCtx()], [mcid, metaCatCtx()]];
  for (const [body, ctx] of requests) {
    const job = L.stageDef(body.stage).check(L.parseInput(JSON.stringify(body))!, ctx) as L.Job;
    await assertSnapshot(t, L.buildRequest(job), { name: `buildRequest ${body.stage}` });
  }
  const noTopic = { ...metaCtx().brief, topic_text: "  " };
  const cases: [string, Setup, () => Request][] = [
    ["meta_description success", { provider: reply("end_turn", META_DESC_OUT) }, () => post(mdid)],
    ["meta_description no blocks", { provider: reply("end_turn", { text: "A book." }) }, () => post(mdid)],
    ["meta_description max_tokens", { provider: reply("max_tokens", '{"blocks":[{"ty') }, () => post(mdid)],
    ["meta_description refusal", { provider: reply("refusal", "") }, () => post(mdid)],
    ["meta_description timeout", { provider: timeout }, () => post(mdid)],
    ["meta_description not locked", { meta: metaCtx({ positioning: unlocked }) }, () => post(mdid)],
    ["meta_description no topic", { meta: metaCtx({ brief: noTopic }) }, () => post(mdid)],
    ["meta_description not visible", { meta: null }, () => post(mdid)],
    ["meta_description extra key", {}, () => post({ ...mdid, description: "Mine." })],
    ["meta_shorten success", { provider: reply("end_turn", META_SHORT_OUT) }, () => post(msid)],
    ["meta_shorten still over", { provider: reply("end_turn", { blocks: [block("p", "a".repeat(4000))] }) }, () => post(msid)],
    ["meta_shorten nothing to shorten", { metaShort: metaShortCtx({ description: "<p>Short.</p>" }) }, () => post(msid)],
    ["meta_shorten not visible", { metaShort: null }, () => post(msid)],
    ["meta_keywords success", { provider: reply("end_turn", META_KEY_OUT) }, () => post(mkid)],
    ["meta_keywords no valid phrase", { provider: reply("end_turn", { phrases: ["bestseller yoga book"] }) }, () => post(mkid)],
    ["meta_keywords no research", { meta: metaCtx({ insights: null }) }, () => post(mkid)],
    ["meta_categories success", { provider: reply("end_turn", META_CAT_OUT) }, () => post(mcid)],
    ["meta_categories too few", { provider: reply("end_turn", { words: ["chair yoga", "Books > Health"] }) }, () => post(mcid)],
    ["meta_categories not locked", { metaCat: metaCatCtx({ positioning: unlocked }) }, () => post(mcid)],
  ];
  const warn = console.warn;
  console.warn = () => {};
  try {
    for (const [name, s, req] of cases) await assertSnapshot(t, await run(s, req()), { name: `handler ${name}` });
  } finally { console.warn = warn; }
});

/* ── A+ Content (v3 stage 3, Part 3): the request, and every reply and error shape ── */

Deno.test("snapshot: aplus_words, the request and the replies", async (t) => {
  const job = L.stageDef("aplus_words").check(L.parseInput(JSON.stringify(awid))!, aplusCtx()) as L.Job;
  await assertSnapshot(t, L.buildRequest(job), { name: "buildRequest aplus_words" });
  // Part 12b: a book with no cover. Only the system text differs.
  const bare = L.buildRequest(L.stageDef("aplus_words").check(L.parseInput(JSON.stringify(awid))!, aplusCtx({ cover: false })) as L.Job);
  assertEquals({ ...bare, system: "" }, { ...L.buildRequest(job), system: "" });
  await assertSnapshot(t, bare.system, { name: "buildRequest aplus_words no cover, the system text" });
  const cases: [string, Setup, () => Request][] = [
    ["aplus_words success", { provider: reply("end_turn", APLUS_OUT) }, () => post(awid)],
    ["aplus_words dropped lines", { provider: reply("end_turn", { ...APLUS_OUT, promise: { headline: "Buy now", line: "The best book on yoga", alt: "The cover", prompt: "" } }) }, () => post(awid)],
    ["aplus_words too few roles", { provider: reply("end_turn", { promise: APLUS_OUT.promise, change: APLUS_OUT.change }) }, () => post(awid)],
    ["aplus_words max_tokens", { provider: reply("max_tokens", '{"promise":{"he') }, () => post(awid)],
    ["aplus_words refusal", { provider: reply("refusal", "") }, () => post(awid)],
    ["aplus_words timeout", { provider: timeout }, () => post(awid)],
    ["aplus_words not locked", { aplus: aplusCtx({ positioning: { ...LOCKED, locked_at: null } }) }, () => post(awid)],
    ["aplus_words no Brief", { aplus: aplusCtx({ brief: { ...aplusCtx().brief, reader_problem: " " } }) }, () => post(awid)],
    ["aplus_words two chapters", { aplus: aplusCtx({ outline: outlineRows().slice(0, 3) }) }, () => post(awid)],
    ["aplus_words not visible", { aplus: null }, () => post(awid)],
    ["aplus_words extra key", {}, () => post({ ...awid, max_tokens: 9000 })],
  ];
  const warn = console.warn;
  console.warn = () => {};
  try {
    for (const [name, s, req] of cases) await assertSnapshot(t, await run(s, req()), { name: `handler ${name}` });
  } finally { console.warn = warn; }
});

/* ── Create image (v4 Part 4): the request, the system text and the schema of every type, and every reply shape ── */

Deno.test("snapshot: figure_suggest, the request and the replies", async (t) => {
  const write = improveCtx();
  const job = L.stageDef("figure_suggest").check(L.parseInput(JSON.stringify(fgid))!, write) as L.Job;
  await assertSnapshot(t, L.buildRequest(job), { name: "buildRequest figure_suggest" });
  for (const type of ["auto", "cycle", "comparison", "timeline", "tree", "matrix", "pyramid", "venn", "bars", "numbers", "icons"] as const) {
    await assertSnapshot(t, [L.figureSystem(type), L.figureSchema(type)], { name: `figure_suggest ${type}, the system text and the schema` });
  }
  const cases: [string, Setup, () => Request][] = [
    ["figure_suggest success", { write, provider: reply("end_turn", FIGURE_OUT) }, () => post(fgid)],
    ["figure_suggest a number with no source", { write, provider: reply("end_turn", { ...FIGURE_OUT, labels: ["Lift for 47 seconds", "Rest"] }) }, () => post(fgid)],
    ["figure_suggest does not fit", { write, provider: reply("end_turn", { ...FIGURE_OUT, fits: false, other_types: ["comparison", "timeline"], labels: [], caption: "", alt: "" }) }, () => post(fgid)],
    ["figure_suggest wrong form", { write, provider: reply("end_turn", { ...FIGURE_OUT, labels: ["One"] }) }, () => post(fgid)],
    ["figure_suggest max_tokens", { write, provider: reply("max_tokens", '{"fits":tr') }, () => post(fgid)],
    ["figure_suggest refusal", { write, provider: reply("refusal", "") }, () => post(fgid)],
    ["figure_suggest timeout", { write, provider: timeout }, () => post(fgid)],
    ["figure_suggest a figure in the passage", { write }, () => post({ ...fgid, selection: "Sit tall. Lift.\n\n{{figure:a.eyJ2IjoxfQ}}" })],
    ["figure_suggest not visible", { write: null }, () => post(fgid)],
    ["figure_suggest extra key", { write }, () => post({ ...fgid, max_tokens: 9000 })],
  ];
  const warn = console.warn;
  console.warn = () => {};
  try {
    for (const [name, s, req] of cases) await assertSnapshot(t, await run(s, req()), { name: `handler ${name}` });
  } finally { console.warn = warn; }
});

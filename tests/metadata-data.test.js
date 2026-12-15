// deno test --allow-read tests/metadata-data.test.js   (from the repo root)
// v3 stage 1 Part 4: the 10 Metadata data calls in js/supabase.js, against a
// recording stand-in for supabase-js (as tests/cover-data.test.js). Each call
// may name only tables, columns and functions that 0042 defines, and keeps its
// rules: the first-open insert sends only book_id (the database fills the KDP
// names from the pen name), an update never writes the lock or the review
// mark, and the lock errors come back named for Parts 5 to 7.
// Nothing here reaches the network.
import { assert, assertEquals } from "jsr:@std/assert@1";

const read = (p) => Deno.readTextFileSync(new URL(`../${p}`, import.meta.url));
const SQL42 = read("supabase/migrations/0042_book_metadata.sql");

/** Columns of each "create table public.x (...)" in a migration. */
function tables(sql) {
  const out = {};
  for (const m of sql.matchAll(/create table public\.(\w+) \(([\s\S]*?)\n\);/g)) {
    out[m[1]] = m[2].split("\n").map((l) => l.match(/^\s{2}(\w+)\s+(uuid|text|jsonb|smallint|int|boolean|timestamptz|numeric)/)).filter(Boolean).map((x) => x[1]);
  }
  return out;
}
const COLS = tables(SQL42);
const RPCS = [...SQL42.matchAll(/create or replace function public\.(\w+)\(p_book_id uuid\)/g)].map((m) => m[1]);
// Only these three and the guard's trigger write them (0042 book_metadata_guard b).
const GUARDED = ["locked_at", "needs_review", "review_reasons"];

// ── The stand-in: records every call, answers with the next queued reply ──
const log = [];
let replies = [];
const reply = () => (replies.length ? replies.shift() : { data: [], error: null });
function builder(table) {
  const q = { table, ops: [] };
  log.push(q);
  const b = { then: (ok, bad) => Promise.resolve(reply()).then(ok, bad) };
  for (const op of ["select", "insert", "update", "upsert", "delete", "eq", "order", "in", "maybeSingle"]) {
    b[op] = (...args) => { q.ops.push([op, ...args]); return b; };
  }
  return b;
}
globalThis.window = globalThis;
globalThis.supabase = {
  createClient: () => ({
    from: (t) => builder(t),
    rpc: (name, args) => { log.push({ rpc: name, args }); return Promise.resolve(reply()); },
    auth: {}
  })
};
await import("../js/supabase.js");
const kdp = globalThis.kdp;

function reset(...r) { log.length = 0; replies = r; }
const op = (q, name) => q.ops.find((o) => o[0] === name);
/** Every name a recorded call uses exists in 0042. */
function checkNames() {
  for (const q of log) {
    if (q.rpc) { assert(RPCS.includes(q.rpc), `rpc ${q.rpc} is not a 0042 function`); assertEquals(Object.keys(q.args), ["p_book_id"]); continue; }
    const cols = COLS[q.table];
    assert(cols, `table ${q.table} is not in 0042`);
    for (const [o, a] of q.ops) {
      let names = [];
      if (o === "select" && typeof a === "string") names = a.split(",").map((x) => x.trim()).filter(Boolean);
      if (["insert", "update", "upsert"].includes(o)) names = Object.keys(a);
      if (o === "eq") names = [a];
      for (const n of names) assert(cols.includes(n), `${q.table}.${n} (${o}) is not a column`);
    }
  }
}

Deno.test("0042 parsed: book_metadata columns and the five functions", () => {
  assert(COLS.book_metadata.includes("author_first") && COLS.book_metadata.includes("keywords") && COLS.book_metadata.includes("review_reasons"));
  assertEquals(COLS.book_metadata.length, 26);
  assertEquals(RPCS.sort(), ["finish_metadata", "mark_metadata_reviewed", "metadata_json", "metadata_missing", "unlock_metadata"]);
});

Deno.test("getMetadata: metadata_json; a null reply is not found", async () => {
  const shape = { book: { id: "b1" }, metadata: null, print: {}, ai: {}, missing: [], now: "t" };
  reset({ data: shape, error: null }, { data: null, error: null }, { data: null, error: { code: "PGRST301", message: "down" } });
  assertEquals((await kdp.getMetadata("b1")).data, shape);
  assertEquals(log[0], { rpc: "metadata_json", args: { p_book_id: "b1" } });
  const nf = await kdp.getMetadata("b1");
  assert(nf.error.notFound && nf.data === null);
  assertEquals((await kdp.getMetadata("b1")).error.message, "down");
  checkNames();
});

Deno.test("ensureMetadata: inserts book_id only on the first open (never the KDP names), accepts 23505, skips when the row exists", async () => {
  reset({ data: { metadata: null }, error: null }, { data: null, error: null }, { data: { metadata: { book_id: "b1" } }, error: null });
  const r = await kdp.ensureMetadata("b1");
  assertEquals(r.data.metadata.book_id, "b1");
  assertEquals(log.length, 3);
  assertEquals(log[1].table, "book_metadata");
  assertEquals(op(log[1], "insert")[1], { book_id: "b1" });
  assert(!("author_first" in op(log[1], "insert")[1]) && !("author_last" in op(log[1], "insert")[1]));
  assertEquals(log[2].rpc, "metadata_json");
  checkNames();
  // Another tab made it first.
  reset({ data: { metadata: null }, error: null }, { data: null, error: { code: "23505" } }, { data: { metadata: { book_id: "b1" } }, error: null });
  assertEquals((await kdp.ensureMetadata("b1")).error, null);
  // Any other refusal is the answer.
  reset({ data: { metadata: null }, error: null }, { data: null, error: { code: "42501", message: "rls" } });
  assertEquals((await kdp.ensureMetadata("b1")).error.code, "42501");
  // The row exists: one read, no insert.
  reset({ data: { metadata: { book_id: "b1" } }, error: null });
  assertEquals((await kdp.ensureMetadata("b1")).data.metadata.book_id, "b1");
  assertEquals(log.length, 1);
  // The read fails: no insert.
  reset({ data: null, error: { message: "down" } });
  assertEquals((await kdp.ensureMetadata("b1")).error.message, "down");
  assertEquals(log.length, 1);
});

Deno.test("updateMetadata: the writer's columns only, never the lock, the review mark or the keys; where book_id; 0 rows is not found", async () => {
  reset({ data: [{ updated_at: "t2", locked_at: null, needs_review: false }], error: null });
  const r = await kdp.updateMetadata("b1", {
    description: "<p>Hi</p>", keywords: ["a"], ai_used: "yes", age_min: null,
    locked_at: "2026-12-15", needs_review: false, review_reasons: [], book_id: "x", user_id: "u", created_at: "c", updated_at: "u", language: "fr", nope: 1
  });
  assertEquals(r.data.updated_at, "t2");
  assertEquals(op(log[0], "update")[1], { description: "<p>Hi</p>", keywords: ["a"], ai_used: "yes", age_min: null });
  for (const k of GUARDED) assert(!(k in op(log[0], "update")[1]), k);
  assertEquals(log[0].ops.filter((o) => o[0] === "eq"), [["eq", "book_id", "b1"]]);
  checkNames();
  reset({ data: [], error: null });
  assert((await kdp.updateMetadata("b1", { edition: "2" })).error.notFound);
  reset();
  assertEquals((await kdp.updateMetadata("b1", { locked_at: "now", needs_review: true })).error.message, "Nothing to save.");
  assertEquals(log.length, 0);
  // Every writer column 0042 has is accepted.
  const all = Object.fromEntries(kdp.METADATA_FIELDS.map((k) => [k, null]));
  reset({ data: [{ updated_at: "t" }], error: null });
  await kdp.updateMetadata("b1", all);
  assertEquals(Object.keys(op(log[0], "update")[1]).sort(), [...kdp.METADATA_FIELDS].sort());
  for (const k of [...GUARDED, "book_id", "user_id", "created_at", "updated_at", "language"]) assert(!kdp.METADATA_FIELDS.includes(k), k);
  checkNames();
});

Deno.test("updateMetadata: P0001 metadata_locked and metadata_rpc come back named", async () => {
  reset({ data: null, error: { code: "P0001", message: "metadata_locked", details: "The first and last name of \"T\" are locked in 10 Metadata.", hint: "b1" } });
  const l = await kdp.updateMetadata("b1", { author_first: "A" });
  assertEquals([l.error.kind, l.error.lockedBook, l.error.code], ["metadata_locked", "b1", "P0001"]);
  reset({ data: null, error: { code: "P0001", message: "metadata_rpc", details: "Use finish_metadata()…", hint: null } });
  assertEquals((await kdp.updateMetadata("b1", { edition: "2" })).error.kind, "metadata_rpc");
  // Other errors keep their own shape.
  reset({ data: null, error: { code: "23514", message: "check" } });
  assertEquals((await kdp.updateMetadata("b1", { edition: "2" })).error.kind, undefined);
});

Deno.test("finishMetadata, unlockMetadata, markMetadataReviewed: the 0042 RPCs; P0002 is not found and named", async () => {
  reset(
    { data: { locked_at: "t", updated_at: "u", missing: [] }, error: null },
    { data: { locked_at: null, updated_at: "u", missing: ["categories"] }, error: null },
    { data: { locked_at: null, needs_review: false, updated_at: "u" }, error: null },
    { data: { locked_at: "t", needs_review: false, updated_at: "u" }, error: null }
  );
  assertEquals((await kdp.finishMetadata("b1")).data.locked_at, "t");
  assertEquals((await kdp.finishMetadata("b1")).data.missing, ["categories"]);
  assertEquals((await kdp.unlockMetadata("b1")).data.locked_at, null);
  assertEquals((await kdp.markMetadataReviewed("b1")).data.needs_review, false);
  assertEquals(log.map((q) => q.rpc), ["finish_metadata", "finish_metadata", "unlock_metadata", "mark_metadata_reviewed"]);
  checkNames();
  for (const [fn, msg] of [["finishMetadata", "book_not_found"], ["unlockMetadata", "metadata_not_found"], ["markMetadataReviewed", "book_not_found"]]) {
    reset({ data: null, error: { code: "P0002", message: msg, details: "", hint: null } });
    const r = await kdp[fn]("b1");
    assertEquals([r.data, r.error.notFound, r.error.kind], [null, true, msg], fn);
  }
  reset({ data: null, error: { code: "P0001", message: "metadata_rpc" } });
  assertEquals((await kdp.unlockMetadata("b1")).error.kind, "metadata_rpc");
});

// ── Part 7: the lock seen from 04, 01 and Pen Names ──
Deno.test("updateBook, useTitle, updatePenName: a lock refusal (P0001 metadata_locked) comes back named, with the book", async () => {
  const refuse = () => ({ data: null, error: { code: "P0001", message: "metadata_locked", details: 'This pen name is locked in 10 Metadata of "T" and 2 more.', hint: "b9" } });
  for (const [fn, args] of [["updateBook", ["b1", { pen_name_id: "p" }]], ["useTitle", ["b1", "T", null, false]], ["updatePenName", ["p1", { name: "N" }]]]) {
    reset(refuse());
    const r = await kdp[fn](...args);
    assertEquals([r.data, r.error.kind, r.error.lockedBook, /and 2 more/.test(r.error.details)], [null, "metadata_locked", "b9", true], fn);
    // Another P0001 of these tables keeps its own words (04 reads 'positioning_not_locked').
    reset({ data: null, error: { code: "P0001", message: "positioning_not_locked" } });
    const o = await kdp[fn](...args);
    assertEquals([o.error.kind, o.error.message], [undefined, "positioning_not_locked"], fn);
  }
});

Deno.test("getPenName: each of its books says if 10 is locked", async () => {
  reset({ data: null, error: null });
  await kdp.getPenName("p1");
  assert(/books \([^)]*book_metadata \( locked_at \)/.test(op(log[0], "select")[1].replace(/\s+/g, " ").replace(/book_briefs \( topic_text \), chapters \( needs_review \), /, "")));
});

Deno.test("getBook: reads the 10 mark (locked_at, needs_review, review_reasons) and its save time with the book, one row per book", async () => {
  reset({ data: null, error: null });
  await kdp.getBook("b1");
  const sel = op(log[0], "select")[1].replace(/\s+/g, " ");
  assert(/book_metadata \( locked_at, needs_review, review_reasons, updated_at \)/.test(sel), sel);
  for (const c of ["locked_at", "needs_review", "review_reasons"]) assert(COLS.book_metadata.includes(c));
  // book_id is the primary key: PostgREST embeds one object (or null), not a list.
  assert(/book_id\s+uuid primary key references public\.books/.test(SQL42));
});

// ── Part 6: the kept texts of the description, and the names for the keyword checks ──
Deno.test("listDescriptionVersions: the book's versions, newest first, only columns of 0042", async () => {
  const rows = [{ id: "v2", body: "<p>b</p>", source: "ai_draft", created_at: "t2" }, { id: "v1", body: "<p>a</p>", source: "manual", created_at: "t1" }];
  reset({ data: rows, error: null });
  assertEquals(await kdp.listDescriptionVersions("b1"), { data: rows, error: null });
  checkNames();
  assertEquals(log[0].table, "book_description_versions");
  assertEquals(op(log[0], "eq"), ["eq", "book_id", "b1"]);
  assertEquals(log[0].ops.filter((o) => o[0] === "order"), [["order", "created_at", { ascending: false }], ["order", "id", { ascending: false }]]);
  reset({ data: null, error: { code: "x" } });
  assertEquals(await kdp.listDescriptionVersions("b1"), { data: null, error: { code: "x" } });
});

Deno.test("addDescriptionVersion: one plain insert of book_id, body and source (never user_id or a time)", async () => {
  const row = { id: "v1", body: "<p>a</p>", source: "manual", created_at: "t" };
  reset({ data: [row], error: null });
  assertEquals(await kdp.addDescriptionVersion("b1", "<p>a</p>", "manual"), { data: row, error: null });
  checkNames();
  assertEquals(log.length, 1);
  assertEquals(op(log[0], "insert"), ["insert", { book_id: "b1", body: "<p>a</p>", source: "manual" }]);
  reset({ data: null, error: { code: "23514" } });
  assertEquals(await kdp.addDescriptionVersion("b1", "", "manual"), { data: null, error: { code: "23514" } });
});

Deno.test("getCompetitorNames: title and author of 02 Research, nothing else", async () => {
  reset({ data: [{ title: "Atomic Habits", author: "James Clear" }], error: null });
  assertEquals(await kdp.getCompetitorNames("b1"), { data: [{ title: "Atomic Habits", author: "James Clear" }], error: null });
  assertEquals([log[0].table, log[0].ops], ["competitors", [["select", "title, author"], ["eq", "book_id", "b1"]]]);
});

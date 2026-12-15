// deno test --allow-read tests/metadata-keep.test.js   (from the repo root)
// v3 stage 1, Part 7: the copy of unsaved 10 fields kept on this computer.
import { assert, assertEquals } from "jsr:@std/assert@1";

// Deno's own localStorage needs a file; this one is a Map, and can be blocked or full.
let blocked = false;
const box = new Map();
const store = {
  getItem: (k) => { if (blocked) throw new Error("blocked"); return box.has(k) ? box.get(k) : null; },
  setItem: (k, v) => { if (blocked) throw new Error("QuotaExceededError"); box.set(k, String(v)); },
  removeItem: (k) => { if (blocked) throw new Error("blocked"); box.delete(k); },
};
Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true, writable: true });
await import("../js/metadata-keep.js");
const K = globalThis.kdpMetadataKeep;

const U = "00000000-0000-4000-8000-000000000001", V = "00000000-0000-4000-8000-000000000002";
const B = "d1d1d1d1-0000-4000-8000-000000000001", C = "d1d1d1d1-0000-4000-8000-000000000002";
const copy = (more) => ({ fields: { description: "<p>Mine</p>" }, from: {}, at: "2026-12-15T10:00:00.000Z", base: "2026-12-15T09:00:00.000Z", ...more });

Deno.test("one copy per user and book, and it comes back as it was", () => {
  box.clear();
  assert(K.write(U, B, copy()));
  assertEquals(K.read(U, B).fields, { description: "<p>Mine</p>" });
  assertEquals(K.read(U, B).at, "2026-12-15T10:00:00.000Z");
  assertEquals(K.read(U, C), null, "another book has none");
  assertEquals(K.read(V, B), null, "another user on this computer does not see it");
  K.clear(U, B);
  assertEquals(K.read(U, B), null);
});

Deno.test("without a user nothing is kept", () => {
  box.clear();
  assertEquals(K.write(null, B, copy()), false);
  assertEquals(box.size, 0);
  assertEquals(K.read(null, B), null);
});

Deno.test("storage that is blocked or full: false, never an error", () => {
  blocked = true;
  assertEquals(K.write(U, B, copy()), false);
  assertEquals(K.read(U, B), null);
  K.clear(U, B);
  blocked = false;
});

Deno.test("a copy that is damaged, or of another book, is not read", () => {
  for (const raw of ["{", "null", "[]", '"x"', JSON.stringify({ v: 1, bookId: C, ...copy() }), JSON.stringify({ v: 1, bookId: B, ...copy({ at: "soon" }) }), JSON.stringify({ v: 1, bookId: B, ...copy({ fields: null }) })]) {
    box.set(K.key(U, B), raw);
    assertEquals(K.read(U, B), null, raw);
  }
});

Deno.test("only the writer's 10 fields in their own shape come back", () => {
  const fields = {
    author_first: null, author_last: "Haroun", edition: "Second", ai_tools: null, description: "<p>x</p>", unsourced: ["70"],
    keywords: ["a", "", "", "", "", "", ""], categories: ["Books › Reference"], contributors: [{ role: "editor", first: "", last: "Lee" }],
    explicit: false, age_min: 0, age_max: 18, rights: "own", ai_used: "yes", ai_text: "some", ai_images: "none", ai_translations: null, isbn_choice: "kdp",
    series_name: "Habits", series_number: 2,
  };
  assertEquals(K.clean(fields), fields, "every good value passes");
  const bad = {
    locked_at: "now", needs_review: false, user_id: V, book_id: C, __proto__x: 1,
    author_first: "x".repeat(101), author_last: 5, edition: {}, ai_tools: "x".repeat(301), description: "x".repeat(12001), unsourced: [5],
    keywords: Array(8).fill("a"), categories: ["a", "b", "c", "d"], contributors: [{ role: "editor" }], explicit: "no", age_min: 19, age_max: 1.5,
    rights: "<b>", ai_used: 1, isbn_choice: "x y", series_name: "x".repeat(201), series_number: 1000,
  };
  assertEquals(K.clean(bad), {}, "nothing else does");
  assertEquals(K.clean(null), {});
});

Deno.test("a copy whose fields are all refused is no copy", () => {
  box.set(K.key(U, B), JSON.stringify({ v: 1, bookId: B, ...copy({ fields: { locked_at: "x" } }) }));
  assertEquals(K.read(U, B), null);
});

Deno.test("newer: the row was saved after the values were made, by someone else", () => {
  const c = copy();
  assertEquals(K.newer(c, "2026-12-15T10:00:01.000Z"), true, "saved later");
  assertEquals(K.newer(c, "2026-12-15T09:30:00.000Z"), false, "saved earlier: mine is the newest");
  assertEquals(K.newer(c, "2026-12-15T10:00:00+00:00"), false, "the same moment");
  assertEquals(K.newer(copy({ base: "2026-12-15T10:00:01.000Z" }), "2026-12-15T10:00:01+00:00"), false, "the row this page already knew (its own save) never asks");
  assertEquals(K.newer(c, null), false);
  assertEquals(K.newer(c, "soon"), false);
});

Deno.test("open: the kept fields that are not saved yet", () => {
  const c = copy({ fields: { description: "<p>Mine</p>", edition: "Second", keywords: ["a"], series_name: "Habits" }, from: { series_name: null } });
  const row = { description: "<p>Mine</p>", edition: null, keywords: ["a"] };
  assertEquals(Object.keys(K.open(c, row, { series_name: null })), ["edition", "series_name"]);
  assertEquals(K.open(c, { ...row, edition: "Second" }, { series_name: "Habits" }), {});
});

Deno.test("seriesMoved: the series was changed in another place since the edit", () => {
  const c = copy({ fields: { series_name: "Habits" }, from: { series_name: null } });
  assertEquals(K.seriesMoved(c, { series_name: null }), false);
  assertEquals(K.seriesMoved(c, { series_name: "Other" }), true);
  assertEquals(K.seriesMoved(c, { series_name: "Habits" }), false, "the same words as mine");
  assertEquals(K.seriesMoved(copy(), { series_name: "Other" }), false, "no series kept");
});

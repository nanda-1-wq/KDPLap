// deno test --allow-read tests/format-build.test.js   (from the repo root)
// v3 stage 2 Part 3: the shared 08 builder (js/format/build.js, kdpFormatBuild). It was moved out of the
// 08 Export files panel (js/format-export.js), so 08 and 11 Publish make the same files. Proved here:
// - EPUB: on every golden book (tests/fixtures/epub-books.js) the bytes equal the panel's path before
//   the move (oldEpub below, written as it was in exportEpub()).
// - Print PDF: the engine gets the same input as before the move (oldPdfInput), so Typst gets the same
//   source. The engine itself is a stand-in: the real one runs in the browser suites.
// - The copyright year is an input: the clock is never read, and a missing year is refused.
// - The errors and the order of the steps the panel counts on.
// - app/book.html loads the builder before the panel.
import { assert, assertEquals, assertRejects, assertStrictEquals } from "jsr:@std/assert@1";
import "../js/markdown-lite.js";
import "../js/word-budget.js";
import "../js/sentences.js";
import "../js/text-checks.js";
import "../js/export-rules.js";
import "../js/shared/md-grammar.js";
import "../js/export-build.js";
import "../js/format-rules.js";
import "../js/format/md2typst.js";
import "../js/shared/zip.js";
import "../js/format/epub.js";
import "../js/format/epub-check.js";
import "../js/format/pdf-check.js";
import "../js/format/build.js";
import "./fixtures/epub-books.js";
import { wellFormed } from "./lib/xml-strict.js";

const { kdpFormatBuild: FB, kdpFormatRules: F, kdpEpub: E, kdpFormatTypst: T, kdpEpubBooks: B } = globalThis;

/** A format_json reply, as far as the builder reads it. */
const fmtOf = (data, settings = {}) => ({ book: data.book, settings: { ...F.defaults(), ...settings }, now: data.now });
const golden = B.golden.map((g) => { const exp = B.data(g.data || {}); return { name: g.name, exp, fmt: fmtOf(exp, g.settings) }; });
const epub = (o) => FB.epub({ bookId: B.BOOK_ID, year: 2026, wellFormed, ...o });

/** The EPUB as exportEpub() made it before the move (the year came from extrasOf()). */
function oldEpub({ fmt, exp }, year) {
  const settings = F.fromRow(fmt.settings);
  const extras = { ...{ year, trim: fmt.book.trim }, bookId: B.BOOK_ID, now: fmt.now };
  return E.make(F.modelOf(exp, settings), settings, extras);
}
/** What exportPdf() gave the engine before the move. */
function oldPdfInput({ fmt, exp }, year) {
  const settings = F.fromRow(fmt.settings);
  return { bookId: B.BOOK_ID, style: settings.style, model: F.modelOf(exp, settings), settings, extras: { year, trim: fmt.book.trim } };
}

/** A small PDF with the trim's page size and an embedded font (embedded: false: without its file). */
function pdfBytes(trim, pages, { embedded = true } = {}) {
  const { w, h } = F.trimSize(trim);
  const objs = { 1: "<< /Type /Catalog /Pages 2 0 R >>", 2: `<< /Type /Pages /Kids [${Array.from({ length: pages }, (_, i) => `${3 + i} 0 R`).join(" ")}] /Count ${pages} >>` };
  for (let i = 0; i < pages; i++) objs[3 + i] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w * 72} ${h * 72}] /Resources << /Font << /F1 90 0 R >> >> >>`;
  objs[90] = "<< /Type /Font /Subtype /TrueType /BaseFont /ABCDEF+Serif-Regular /FontDescriptor 91 0 R >>";
  objs[91] = `<< /Type /FontDescriptor /FontName /ABCDEF+Serif-Regular /Flags 32${embedded ? " /FontFile2 92 0 R" : ""} >>`;
  let s = "%PDF-1.7\n";
  for (const [n, o] of Object.entries(objs)) s += `${n} 0 obj\n${o}\nendobj\n`;
  s += "92 0 obj\n<< /Length 9 >>\nstream\nfontbytes\nendstream\nendobj\ntrailer\n<< /Size 93 /Root 1 0 R >>\n%%EOF\n";
  return new TextEncoder().encode(s);
}
/** The stand-in engine: keeps its input, answers with the PDF given. */
function fakeEngine(reply) {
  const calls = [];
  return { calls, build: (o) => { calls.push(o); return Promise.resolve(reply(o)); } };
}

Deno.test("EPUB: every golden book has the bytes of the 08 panel before the move", async () => {
  assertEquals(golden.length, 24);
  for (const g of golden) {
    const r = await epub(g);
    assertEquals(r.bytes, oldEpub(g, 2026), g.name);
    assertEquals(r.settings, F.fromRow(g.fmt.settings), g.name);
    assertEquals(r.model, F.modelOf(g.exp, r.settings), g.name);
  }
});

Deno.test("Print PDF: the engine gets the input of the 08 panel before the move, for every golden book", async () => {
  for (const g of golden) {
    const pdf = pdfBytes(g.fmt.book.trim, 4);
    const engine = fakeEngine(() => ({ pdf, pages: 4 }));
    const onMainThread = () => {};
    const r = await FB.pdf({ ...g, bookId: B.BOOK_ID, year: 2026, engine: () => engine, onMainThread });
    const want = oldPdfInput(g, 2026), { onMainThread: gotMain, ...got } = engine.calls[0];
    assertEquals(engine.calls.length, 1);
    assertEquals(got, want, g.name);
    assertStrictEquals(gotMain, onMainThread);
    assertEquals(T.mainTyp(got.model, got.settings, got.extras), T.mainTyp(want.model, want.settings, want.extras), g.name);
    assertStrictEquals(r.bytes, pdf);
    assertEquals([r.pages, r.settings.style], [4, want.style]);
  }
});

Deno.test("the copyright year is an input, never the clock", async () => {
  const g = golden[0];
  for (const year of [1999, 2025]) {
    assertEquals((await epub({ ...g, year })).bytes, oldEpub(g, year));
    const engine = fakeEngine(() => ({ pdf: pdfBytes(g.fmt.book.trim, 2), pages: 2 }));
    await FB.pdf({ ...g, bookId: B.BOOK_ID, year, engine: () => engine });
    assertEquals(engine.calls[0].extras, { year, trim: g.fmt.book.trim });
  }
  const text = (year) => E.build(F.modelOf(g.exp, F.fromRow(g.fmt.settings)), F.fromRow(g.fmt.settings), { year, bookId: B.BOOK_ID, now: B.NOW }).files.map((f) => f.text).join("");
  assert(text(1999).includes("1999") && !text(1999).includes("© 2026"));
  for (const year of [undefined, null, "2026", NaN]) {
    await assertRejects(() => epub({ ...g, year }), TypeError, "year");
    await assertRejects(() => FB.pdf({ ...g, bookId: B.BOOK_ID, year, engine: () => { throw new Error("the engine must not start"); } }), TypeError, "year");
  }
});

Deno.test("steps: build, then check; the PDF waits for a step, and a step can stop the run", async () => {
  const g = golden[0], seen = [];
  const engine = { build: () => { seen.push("engine"); return Promise.resolve({ pdf: pdfBytes(g.fmt.book.trim, 2), pages: 2 }); } };
  const slow = (s) => new Promise((r) => setTimeout(() => { seen.push(s); r(); }, 5));
  await FB.pdf({ ...g, bookId: B.BOOK_ID, year: 2026, engine: () => { seen.push("ask"); return engine; }, onStep: slow });
  assertEquals(seen, ["build", "ask", "engine", "check"]);
  seen.length = 0;
  await epub({ ...g, onStep: slow });
  assertEquals(seen, ["build", "check"]);
  const stop = { stopped: true };
  for (const at of ["build", "check"]) {
    const onStep = (s) => { if (s === at) throw stop; };
    for (const run of [() => FB.pdf({ ...g, bookId: B.BOOK_ID, year: 2026, engine: () => engine, onStep }), () => epub({ ...g, onStep })]) {
      let got = null;
      try { await run(); } catch (e) { got = e; }
      assertStrictEquals(got, stop, at);
    }
  }
});

Deno.test("Print PDF errors: the engine's own error as it is; a failed check by its name; bytes that are no PDF", async () => {
  const g = golden[0], trim = g.fmt.book.trim;
  const run = (reply) => FB.pdf({ ...g, bookId: B.BOOK_ID, year: 2026, engine: () => fakeEngine(reply) });
  const own = Object.assign(new Error("no files"), { kind: "download" });
  let got = null;
  try { await run(() => { throw own; }); } catch (e) { got = e; }
  assertStrictEquals(got, own);
  const errOf = async (reply) => { try { await run(reply); } catch (e) { return [e.kind, e.check]; } return null; };
  const names = globalThis.kdpPdfCheck.checks(await globalThis.kdpPdfCheck.read(pdfBytes(trim, 2)), { trim, pages: 2 });
  const name = (key) => names.find((c) => c.key === key).name;
  assertEquals(await errOf(() => ({ pdf: pdfBytes(trim, 2), pages: 2 })), null);
  assertEquals(await errOf(() => ({ pdf: pdfBytes(trim === "5x8" ? "6x9" : "5x8", 2), pages: 2 })), ["check", name("size")]);
  assertEquals(await errOf(() => ({ pdf: pdfBytes(trim, 2, { embedded: false }), pages: 2 })), ["check", name("fonts")]);
  assertEquals(await errOf(() => ({ pdf: pdfBytes(trim, 2), pages: 4 })), ["check", name("pages")]);
  assertEquals(await errOf(() => ({ pdf: null, pages: 2 })), ["check", "Reading the PDF"]);
});

Deno.test("EPUB errors: nothing Final; a build that fails; a failed check by its name", async () => {
  const g = golden[0];
  const kindOf = async (o) => { try { await epub({ ...g, ...o }); } catch (e) { return [e.kind, e.check]; } return null; };
  assertEquals(await kindOf({ exp: B.data({ chapters: [] }) }), ["empty", undefined]);
  assertEquals(await kindOf({ wellFormed: () => "broken" }), ["check", globalThis.kdpEpubCheck.NAMES.structure]);
  assertEquals(await kindOf({ fmt: { ...g.fmt, book: { ...g.fmt.book, title: "Another title" } } }), ["check", globalThis.kdpEpubCheck.NAMES.details]);
  const make = E.make;
  try {
    E.make = () => { throw new Error("boom"); };
    assertEquals(await kindOf({}), ["build", undefined]);
  } finally { E.make = make; }
});

// Part 6: the words moved out of the panel, so 11 says the same. Written here as the panel had them.
Deno.test("errorText: the words of the 08 panel before the move, for every error", () => {
  const kept = "Nothing was saved. Your last EPUB is still the current one.";
  const of = (file, e) => { const { title, text } = FB.errorText(file, e); return [title, text]; };
  assertEquals(of("pdf", { kind: "check", check: "Fonts" }), ["The PDF failed a check: Fonts", "Nothing was downloaded. Try again. If it fails again, change the text style and export."]);
  assertEquals(of("pdf", { kind: "download" }), ["Print PDF could not be built", "The page engine did not load. We tried twice, from two servers. Check your connection. Nothing was downloaded."]);
  for (const e of [{ kind: "crash" }, { kind: "typst" }, new TypeError("x"), null, undefined]) assertEquals(of("pdf", e), ["Print PDF could not be built", "The page engine stopped. Your settings are saved. Nothing was downloaded."]);
  assertEquals(of("epub", { kind: "empty" }), ["EPUB could not be built", "Nothing to format yet. Mark sections Final in 06 Write."]);
  assertEquals(of("epub", { kind: "check", check: "Contents" }), ["The EPUB failed a check: Contents", kept]);
  for (const e of [{ kind: "build" }, new Error("x"), null]) assertEquals(of("epub", e), ["EPUB could not be built", kept]);
});

Deno.test("app/book.html loads the builder after its parts and before the 08 panel", () => {
  const html = Deno.readTextFileSync(new URL("../app/book.html", import.meta.url));
  const at = (f) => { const i = html.indexOf(`src="../js/${f}"`); assert(i > 0, f); return i; };
  for (const f of ["format-rules.js", "format/engine.js", "format/pdf-check.js", "format/epub.js", "format/epub-check.js"]) assert(at(f) < at("format/build.js"), f);
  assert(at("format/build.js") < at("format-export.js"));
});

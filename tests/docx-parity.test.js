// deno test --allow-read tests/docx-parity.test.js   (from the repo root)
// PACKAGE G3 K19: the Word file shows the text the EPUB shows (and so the Print PDF, tests/epub-parity.test.js)
// for the link, list and quote fixtures: links, lists-quotes (tests/fixtures/epub-books.js) and quotes-links
// (tests/fixtures/export-g3-cases.js). Each section's text (and each part's) is built as a one-section book
// and compared without white space, curly quotes as straight.
// One planned difference, asserted as a difference so a change shows up here: bold that holds an *italic*
// span. The DOCX bold rule (export-build.js inlineRuns) does not take it, so the stars show (not K19).
import { assert, assertEquals } from "jsr:@std/assert@1";
import { unzip } from "./lib/unzip.js";
import "../js/markdown-lite.js";
import "../js/word-budget.js";
import "../js/sentences.js";
import "../js/text-checks.js";
import "../js/export-rules.js";
import "../js/shared/md-grammar.js";
import "../js/export-build.js";
import "../js/format-rules.js";
import "../js/shared/zip.js";
import "../js/format/epub.js";
import "./fixtures/epub-books.js";
import "./fixtures/export-g3-cases.js";

const R = globalThis.kdpExportRules, X = globalThis.kdpExportBuild, E = globalThis.kdpEpub;
const EB = globalThis.kdpEpubBooks, G3 = globalThis.kdpExportG3Cases;
const CACHED = new URL("browser/.cache/docx-9.5.1.js", import.meta.url);
let src;
try { src = await Deno.readTextFile(CACHED); } catch (e) { throw new Error("tests/browser/.cache/docx-9.5.1.js is missing: run any tests/browser/run.sh suite once."); }
(0, eval)(src + "\nglobalThis.docx = docx;");
const docx = globalThis.docx;

/** Curly quotes and primes read as straight; no white space (the epub-parity rule). */
const flat = (s) => String(s).replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u201C\u201D\u2033]/g, '"').replace(/\s+/g, "");
const ent = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, "&");

/** The Word text of one section: the body of a one-chapter book, its "Chapter 1" heading taken off. */
async function docxText(md) {
  const m = R.model(EB.data({ chapters: [{ id: "p1", kind: "chapter", position: 1, title: "", sections: [EB.sec("p11", "", "final", md)] }] }),
    { include: "final", format: "docx", parts: { title: false, copyright: false, contents: false } });
  const doc = (await unzip(await docx.Packer.toArrayBuffer(X.toDocx(m, docx, { year: 2026 })))).get("word/document.xml");
  const ps = [...doc.matchAll(/<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g)]
    .map(([, p]) => ent((p.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map((t) => t.replace(/<[^>]+>/g, "")).join("")));
  assertEquals(ps[0], "Chapter 1");
  return ps.slice(1).join("\n");
}

/** The EPUB text of the same section: its blocks (js/format/epub.js blockList), tags out, entities read. */
const epubText = (md) => E.blockList(X.mdBody(md)).map((b) => ent(b.html.replace(/<br\/>/g, "\n").replace(/<[^>]+>/g, ""))).join("\n");

const texts = (chapters, parts = []) => [...chapters.flatMap((c) => c.sections.map((s) => s.version.content)), ...parts.filter((p) => p.content).map((p) => p.content)];
const BOOKS = {
  "links": texts(EB.LINKS.chapters),
  "lists-quotes": texts(EB.LISTS.chapters),
  "quotes-links": ((d) => texts(d.chapters, d.book_parts))(G3.get("quotes-links"))
};
// The planned difference: [what the DOCX shows, what the EPUB shows].
const BOLD_ITALIC = ["**bold and italic text**", "bold and italic text"];

for (const [name, mds] of Object.entries(BOOKS)) {
  Deno.test(`DOCX visible text = EPUB text: ${name}`, async () => {
    assert(mds.length > 0);
    for (const md of mds) {
      const word = (await docxText(md)).replace(BOLD_ITALIC[0], BOLD_ITALIC[1]);
      assertEquals(flat(word), flat(epubText(md)), md);
    }
  });
}

Deno.test("difference: bold that holds an *italic* span. The EPUB bolds it; the DOCX shows the stars (not K19)", async () => {
  const md = "A line\nbreak, then **bold *and italic* text** and \\*stars\\*.";
  assert(BOOKS["lists-quotes"].some((t) => t.includes(md)), "the fixture still holds the case");
  assert((await docxText(md)).includes(BOLD_ITALIC[0]));
  assert(!epubText(md).includes("**") && flat(epubText(md)).includes(flat(BOLD_ITALIC[1])));
  assert(/<strong>bold <em>and italic<\/em> text<\/strong>/.test(E.blockList(X.mdBody(md)).map((b) => b.html).join("")));
});

/* -- E19 References: the Word entry shows what the EPUB shows ------ */

const PC = await import("./fixtures/part-cases.js").then(() => globalThis.kdpPartCases);
const RC = await import("./fixtures/typst-cases.js").then(() => globalThis.kdpTypstRefCases);

Deno.test("E19 parity: each References paragraph in Word = the EPUB p.ref text (design 90 list, cases, hostile)", async () => {
  const entries = [...PC.references, ...RC.cases.map((c) => c.entry), RC.HOSTILE_REF];
  const d = { ...EB.data(), book_parts: [PC.refsPart(entries)] };
  const m = R.model(d, { include: "final", format: "docx", parts: { title: false, copyright: false, contents: false } });
  const files = await unzip(await docx.Packer.toArrayBuffer(X.toDocx(m, docx, { year: 2026 })));
  const doc = files.get("word/document.xml");
  const word = [...doc.matchAll(/<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g)].map(([, p]) => p)
    .filter((p) => /<w:ind w:left="360" w:hanging="360"\/>/.test(p))
    .map((p) => ent((p.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map((t) => t.replace(/<[^>]+>/g, "")).join("")));
  assertEquals(word.length, entries.length);
  word.forEach((w, i) => assertEquals(flat(w), flat(ent(E.refHtml(entries[i]).replace(/<[^>]+>/g, ""))), JSON.stringify(entries[i].slice(0, 60))));
});

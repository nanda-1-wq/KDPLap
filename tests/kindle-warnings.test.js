// deno test --allow-read tests/kindle-warnings.test.js   (from the repo root)
// 08 Format, the Kindle Ready box lines (js/format/kindle-warnings.js, design 41e E). E19: a store
// link inside References is warned too, read the way the EPUB carries it (kdpEpub.refHtml); its link
// opens 02 Research, where the sources are. The section lines keep their words.
import { assert, assertEquals } from "jsr:@std/assert@1";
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
import "../js/format/kindle-warnings.js";
import "./fixtures/epub-books.js";
import "./fixtures/part-cases.js";

const F = globalThis.kdpFormatRules, B = globalThis.kdpEpubBooks, PC = globalThis.kdpPartCases, W = globalThis.kdpKindleWarnings;
// As js/book-format.js.
const STORE_HOSTS = ["kobo.com", "barnesandnoble.com", "books.apple.com", "smashwords.com", "scribd.com"];

/** The store-link line of a book (or null): data over the fixture book. */
function storeLine(d) {
  const st = { ...F.defaults(), parts: B.ALL_PARTS };
  const model = F.modelOf(d, st);
  const lines = W.create({ STORE_HOSTS, get model() { return model; }, sectionHref: (id) => `book.html?id=b&step=6&section=${id}` }).kindleWarnings();
  return lines.find((l) => /ebook store/.test(l.text)) || null;
}
const withRefs = (entries) => ({ ...B.data(), book_parts: PC.withRefs(entries) });
/** The fixture book with a store link in its first Final section. */
function sectionLink(d, url) {
  const c = d.chapters.find((x) => x.sections.some((s) => s.status === "final" && s.version));
  const s = c.sections.find((x) => x.status === "final" && x.version);
  s.version = { ...s.version, content: `${s.version.content}\n\nAlso on [the store](${url}).` };
  return { d, id: s.id };
}

Deno.test("E19: the design 90 list holds no store link → no line", () => {
  assertEquals(storeLine(withRefs()), null);
  assertEquals(storeLine(withRefs(["Kobo is a store. kobo.com/books (no link: no scheme)."])), null);
});

Deno.test("E19: a store link inside References → one line, its link opens 02 Research", () => {
  const l = storeLine(withRefs([...PC.references, "Shop. https://www.kobo.com/us/en/ebook/x", "Also https://www.scribd.com/book/1"]));
  assertEquals(l.text, "References links to another ebook store (kobo.com). KDP may remove links like this.");
  assertEquals(l.link, { go: 2, text: "Open in 02" });
});

Deno.test("E19: a section link and a References link → both counted; the first place leads", () => {
  const { d, id } = sectionLink(withRefs(["Apple. https://books.apple.com/us/book/id1"]), "https://www.kobo.com/a");
  const l = storeLine(d);
  assert(/^2 places link to other ebook stores \(kobo\.com, books\.apple\.com\), first in (Chapter \d+|The Introduction)\. KDP may remove links like this\.$/.test(l.text), l.text);
  assertEquals(l.link, { href: `book.html?id=b&step=6&section=${id}`, text: "Go to the section" });
});

Deno.test("E19: sections only → the words of today (References with no store link changes nothing)", () => {
  const a = sectionLink(withRefs(), "https://www.kobo.com/a");
  const b = sectionLink({ ...B.data(), book_parts: PC.all() }, "https://www.kobo.com/a");
  assertEquals(storeLine(a.d), storeLine(b.d));
  assert(/ links to another ebook store \(kobo\.com\)\. KDP may remove links like this\.$/.test(storeLine(a.d).text));
});

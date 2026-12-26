// deno test --allow-read tests/export-build.test.js   (from the repo root)
// The Export builder (js/export-build.js, E11, design 24b): the exact Markdown
// for a small book, and a real .docx built with docx 9.5.1 (the cached file
// tests/browser/run.sh downloads and checks; its SRI is checked here too),
// opened with tests/lib/unzip.js: page sizes, page numbers only in the body
// section and from 1, chapter page breaks, bookmarks and links, no marks,
// the copyright text, lists and styles.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { unzip } from "./lib/unzip.js";
import { wellFormed } from "./lib/xml-strict.js";
import "./fixtures/part-cases.js";
import "./fixtures/export-g3-cases.js";
import "./fixtures/epub-books.js";
import "../js/markdown-lite.js";
import "../js/word-budget.js";
import "../js/sentences.js";
import "../js/text-checks.js";
import "../js/export-rules.js";
import "../js/shared/md-grammar.js";
import "../js/export-build.js";

const R = globalThis.kdpExportRules, X = globalThis.kdpExportBuild;
const read = (p) => Deno.readTextFileSync(new URL(`../${p}`, import.meta.url));

// The Word tool: the cached copy, checked against the SRI in js/export-dialog.js.
const CACHED = "tests/browser/.cache/docx-9.5.1.js";
let src;
try { src = read(CACHED); } catch (e) { throw new Error(`${CACHED} is missing: run any tests/browser/run.sh suite once (it downloads and checks it).`); }
const want = read("js/export-dialog.js").match(/DOCX_SRI = '(sha384-[^']+)'/)[1];
const got = "sha384-" + btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-384", new TextEncoder().encode(src)))));
(0, eval)(src + "\nglobalThis.docx = docx;");
const docx = globalThis.docx;

const v = (id, content) => ({ id, version_no: 1, content, partial: false, word_count: 1 });
const DATA = {
  book: { id: "b", title: "Chair Yoga for Seniors", subtitle: "Gentle moves", pen_name: "Nora Hale", bio: "Nora teaches chair yoga.\n\nShe lives by the sea.", trim: "6x9" },
  known: { brief: {}, research: { sources: [], competitors: [], insights: null } },
  now: "2026-10-25T12:00:00Z",
  chapters: [
    { id: "ci", kind: "intro", position: 1, title: "Introduction", sections: [
      { id: "si", position: 1, title: "Why chair yoga", status: "final", version: v("vi", "Chair yoga is **gentle** and *safe*.\nIt needs only a chair.\n\nStart today.") }] },
    { id: "c1", kind: "chapter", position: 2, title: "Getting started", sections: [
      { id: "s11", position: 1, title: "Your chair", status: "final", version: v("v11", "## Pick a chair\n\nUse a chair with no wheels. [Verify: no source]\n\n- Firm seat\n- Flat feet\n\n1. Sit\n2. Breathe") },
      { id: "s12", position: 2, title: "", status: "final", version: v("v12", "A price of 5 \\* 3 stars.") }] },
    { id: "c2", kind: "chapter", position: 3, title: "Seated twists", sections: [
      { id: "s21", position: 1, title: "Twist one", status: "final", version: v("v21", "Turn slowly.\n\n1. Left\n2. Right") }] },
    { id: "cc", kind: "conclusion", position: 4, title: "", sections: [
      { id: "sc", position: 1, title: "Keep going", status: "final", version: v("vc", "The end.") }] }
  ]
};
const model = (opts = {}) => R.model(DATA, { include: "all", format: "docx", ...opts });
async function build(opts, data = DATA) {
  const m = R.model(data, { include: "all", format: "docx", ...opts });
  const files = await unzip(await docx.Packer.toArrayBuffer(X.toDocx(m, docx, { year: 2026 })));
  return { files, doc: files.get("word/document.xml"), m };
}
const count = (s, re) => (s.match(re) || []).length;

Deno.test("the cached docx 9.5.1 matches the SRI in js/export-dialog.js", () => {
  assertEquals(got, want);
  assertEquals(read("js/export-dialog.js").match(/DOCX_SRC = '([^']+)'/)[1], "https://cdn.jsdelivr.net/npm/docx@9.5.1/dist/index.iife.js");
});

Deno.test("Markdown: the whole book, exactly (E18.2: parts.about on and no book_parts → no pen name bio)", () => {
  const md = X.toMarkdown(model({ parts: { about: true } }), { year: 2026 });
  assertEquals(md, [
    "# Chair Yoga for Seniors", "*Gentle moves*", "by Nora Hale",
    R.copyright("Nora Hale", 2026),
    "# Contents", "- Introduction\n- Chapter 1: Getting started\n- Chapter 2: Seated twists\n- Conclusion",
    "# Introduction", "## Why chair yoga", "Chair yoga is **gentle** and *safe*.\nIt needs only a chair.\n\nStart today.",
    "# Chapter 1: Getting started", "## Your chair", "### Pick a chair\n\nUse a chair with no wheels.\n\n- Firm seat\n- Flat feet\n\n1. Sit\n2. Breathe",
    "A price of 5 \\* 3 stars.",
    "# Chapter 2: Seated twists", "## Twist one", "Turn slowly.\n\n1. Left\n2. Right",
    "# Conclusion", "## Keep going", "The end."
  ].join("\n\n") + "\n");
});

Deno.test("Markdown: parts off, About off by default", () => {
  const md = X.toMarkdown(model({ parts: { title: false, copyright: false, contents: false, intro: false, conclusion: false } }), { year: 2026 });
  assert(md.startsWith("# Chapter 1: Getting started\n\n## Your chair"));
  assert(!md.includes("Copyright") && !md.includes("# Contents") && !md.includes("About the author") && !md.includes("# Introduction"));
  assert(!md.includes("[Verify"));
});

Deno.test("DOCX: page size for every trim, equal 0.75 in margins (E13.2b: not on the large trims)", async () => {
  const sizes = { "5x8": [7200, 11520], "5.25x8": [7560, 11520], "5.5x8.5": [7920, 12240], "6x9": [8640, 12960], "7x10": [10080, 14400] };
  for (const [trim, [w, h]] of Object.entries(sizes)) {
    const { doc } = await build({}, { ...DATA, book: { ...DATA.book, trim } });
    assertEquals(count(doc, new RegExp(`<w:pgSz w:w="${w}" w:h="${h}"`, "g")), 2, trim);
    assertEquals(count(doc, /<w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/g), 2, trim);
  }
});

Deno.test("E13.2b DOCX: large trims keep a 5.5 in line (owner Q5): equal side margins, 1 in top and bottom", async () => {
  // 8 x 10: (8 - 5.5) / 2 = 1.25 in = 1800 twips. 8.5 x 11: 1.5 in = 2160 twips.
  const want = { "8x10": [11520, 14400, 1800], "8.5x11": [12240, 15840, 2160] };
  for (const [trim, [w, h, side]] of Object.entries(want)) {
    const { doc } = await build({}, { ...DATA, book: { ...DATA.book, trim } });
    assertEquals(count(doc, new RegExp(`<w:pgSz w:w="${w}" w:h="${h}"`, "g")), 2, trim);
    assertEquals(count(doc, new RegExp(`<w:pgMar w:top="1440" w:right="${side}" w:bottom="1440" w:left="${side}"`, "g")), 2, trim);
    assertEquals((w - 2 * side) / 1440, 5.5, trim);
  }
});

Deno.test("E13.2b DOCX: its large trims are kdpFormatRules.LARGE", async () => {
  await import("../js/format-rules.js");
  assertEquals(X.LARGE, globalThis.kdpFormatRules.LARGE);
});

Deno.test("DOCX: page numbers only in the body, from 1, centered; none on the front matter", async () => {
  const { files, doc } = await build();
  const sects = doc.match(/<w:sectPr>[\s\S]*?<\/w:sectPr>/g);
  assertEquals(sects.length, 2, "front matter + body");
  assert(!/w:start=/.test(sects[0]), "front: no page number start");
  assert(/<w:pgNumType w:start="1"\/>/.test(sects[1]), "body starts at 1");
  assert(/<w:type w:val="nextPage"\/>/.test(sects[1]), "body starts on a new page");
  const footerOf = (sect) => {
    const id = sect.match(/footerReference w:type="default" r:id="(\w+)"/)[1];
    const rels = files.get("word/_rels/document.xml.rels");
    const target = rels.match(new RegExp(`Id="${id}"[^>]*Target="([^"]+)"`))[1];
    return files.get(`word/${target}`);
  };
  assert(!/PAGE/.test(footerOf(sects[0])), "front footer is empty");
  const body = footerOf(sects[1]);
  assert(/<w:instrText[^>]*>PAGE<\/w:instrText>/.test(body), "body footer has the PAGE field");
  assert(/<w:jc w:val="center"\/>/.test(body), "centered");
  // The front matter ends at the first sectPr; the body begins with the first chapter (the Introduction).
  const split = doc.indexOf(sects[0]);
  assert(doc.lastIndexOf("All rights reserved.", split) > 0 && doc.lastIndexOf(">Contents<", split) > 0, "front matter before the break");
  assert(doc.indexOf('w:pStyle w:val="Heading1"') > split, "no chapter in the front matter");
  assert(doc.indexOf(">Introduction<", split) > split && doc.indexOf(">Introduction<", split) < doc.indexOf(">Chapter 1: Getting started<", split));
});

Deno.test("DOCX: chapters are Heading 1 with a page break (not the first), sections Heading 2, inner headings Heading 3", async () => {
  const { doc } = await build();
  const h1 = doc.match(/<w:p>(?:(?!<\/w:p>)[\s\S])*?w:pStyle w:val="Heading1"(?:(?!<\/w:p>)[\s\S])*<\/w:p>/g);
  assertEquals(h1.length, 4);
  assertEquals(h1.map((p) => p.includes("<w:pageBreakBefore/>")), [false, true, true, true]);
  for (const [i, t] of ["Introduction", "Chapter 1: Getting started", "Chapter 2: Seated twists", "Conclusion"].entries()) assert(h1[i].includes(`>${t}<`), t);
  assertEquals(count(doc, /w:pStyle w:val="Heading2"/g), 4, "4 section titles (one section has none)");
  assertEquals(count(doc, /w:pStyle w:val="Heading3"/g), 1);
});

Deno.test("DOCX: contents links go to the chapter bookmarks; no page numbers there", async () => {
  const { doc } = await build({ parts: { about: true } });
  const marks = [...doc.matchAll(/<w:bookmarkStart w:name="([^"]+)"/g)].map((m) => m[1]);
  const links = [...doc.matchAll(/<w:hyperlink[^>]*w:anchor="([^"]+)"/g)].map((m) => m[1]);
  assertEquals(marks, ["chapter-1", "chapter-2", "chapter-3", "chapter-4"]);
  assertEquals(links, marks);
  assert(!/PAGEREF|TOC \\/.test(doc), "a linked list, not a Word TOC field");
});

Deno.test("DOCX: no marks, the copyright text, never the pen name bio (E18.2: not even with parts.about on)", async () => {
  const off = await build();
  assert(!off.doc.includes("Verify"));
  assert(off.doc.includes(R.copyright("Nora Hale", 2026).replace(/&/g, "&amp;")));
  assert(!off.doc.includes("About the author") && !off.doc.includes("She lives by the sea"));
  const on = await build({ parts: { about: true } });
  assert(!on.doc.includes("About the author") && !on.doc.includes("She lives by the sea") && !on.doc.includes("about-the-author"));
});

Deno.test("DOCX: no front matter → one section, numbered from 1", async () => {
  const { doc } = await build({ parts: { title: false, copyright: false, contents: false } });
  const sects = doc.match(/<w:sectPr>[\s\S]*?<\/w:sectPr>/g);
  assertEquals(sects.length, 1);
  assert(/<w:pgNumType w:start="1"\/>/.test(sects[0]));
});

Deno.test("DOCX file properties: Author is the pen name, else NicheInk (rename)", async () => {
  const creator = (files) => files.get("docProps/core.xml").match(/<dc:creator>([^<]*)<\/dc:creator>/)[1];
  assertEquals(creator((await build()).files), "Nora Hale");
  assertEquals(creator((await build({}, { ...DATA, book: { ...DATA.book, pen_name: "" } })).files), "NicheInk");
  assertEquals(creator((await build({}, { ...DATA, book: { ...DATA.book, pen_name: null } })).files), "NicheInk");
});

Deno.test("DOCX: lists, bold, italic, a line break, a literal star; styles", async () => {
  const { files, doc } = await build();
  assertEquals(count(doc, /<w:numPr>/g), 6, "2 bullets + 2 numbered + 2 numbered");
  assertEquals(count(doc, /<w:numId w:val="\d+"\/>/g), 6);
  const nums = files.get("word/numbering.xml");
  assert(nums.includes('w:val="bullet"') && nums.includes('w:val="decimal"'));
  assert(/<w:b\/>(?:(?!<\/w:r>)[\s\S])*>gentle</.test(doc), "bold");
  assert(/<w:i\/>(?:(?!<\/w:r>)[\s\S])*>safe</.test(doc), "italic");
  assert(/<w:br\/>/.test(doc), "a line break inside a paragraph");
  assert(doc.includes("5 * 3 stars"), "\\* is a literal star");
  const styles = files.get("word/styles.xml");
  assert(styles.includes('w:ascii="Georgia"') && /<w:sz w:val="22"\/>/.test(styles));
  assert(/w:styleId="Body"[\s\S]*?<w:ind w:firstLine="360"\/>/.test(styles), "0.25 in first-line indent");
  assert(/<w:spacing w:line="276"/.test(styles), "1.15 lines");
});

Deno.test("chapter headings and inline runs", () => {
  assertEquals(X.chapterHeading({ kind: "chapter", fileNumber: 3, title: "Seated twists" }), "Chapter 3: Seated twists");
  assertEquals(X.chapterHeading({ kind: "chapter", fileNumber: 2, title: "" }), "Chapter 2");
  assertEquals(X.chapterHeading({ kind: "intro", title: "" }), "Introduction");
  assertEquals(X.inlineRuns("a **b** *c* \\*e"), [
    { text: "a ", bold: false, italics: false }, { text: "b", bold: true, italics: false }, { text: " ", bold: false, italics: false },
    { text: "c", bold: false, italics: true }, { text: " *e", bold: false, italics: false }]);
  // The same bold and italic as the editor (js/markdown-lite.js toHtml), on tricky input.
  const html = (runs) => runs.map((r) => (r.bold && r.italics ? `<strong><em>${r.text}</em></strong>` : r.bold ? `<strong>${r.text}</strong>` : r.italics ? `<em>${r.text}</em>` : r.text)).join("");
  const strip = (h) => h.replace(/^<p>|<\/p>$/g, "");
  for (const t of ["**a** and *b*", "**bold *x* y**", "*one* **two**", "2 * 3 * 4", "**open", "x ** y **", "\\*lit\\* **b**"]) {
    assertEquals(html(X.inlineRuns(t)).replace(/<\/strong><strong>/g, "").replace(/<\/em><em>/g, ""), strip(globalThis.kdpMarkdown.toHtml(t)).replace(/&amp;/g, "&"), t);
  }
  assertEquals(X.inlineRuns("\\- not a list"), [{ text: "- not a list", bold: false, italics: false }]);
});

Deno.test("DOCX styles: every style id once; Title and headings bold, Georgia, black (auto), single spacing", async () => {
  const { files } = await build();
  const styles = files.get("word/styles.xml");
  const ids = [...styles.matchAll(/w:styleId="([^"]+)"/g)].map((m) => m[1]);
  const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
  assertEquals(twice, [], "a style id defined twice");
  for (const id of ["Title", "Heading1", "Heading2", "Heading3", "Body", "BodyFirst", "Subtitle", "Copyright"]) assert(ids.includes(id), id);
  const block = (id) => styles.match(new RegExp(`<w:style [^>]*w:styleId="${id}"[^>]*>[\\s\\S]*?</w:style>`))[0];
  for (const id of ["Title", "Heading1", "Heading2", "Heading3"]) {
    const b = block(id);
    assert(/<w:b\/>/.test(b), `${id} is bold`);
    assert(!/<w:color w:val="(?!auto")[^"]*"/.test(b), `${id} has no color (only auto): ${b.match(/<w:color [^>]*>/)}`);
    assert(/w:ascii="Georgia"/.test(b), `${id} is Georgia`);
    assert(/<w:spacing [^>]*w:line="240"[^>]*w:lineRule="auto"/.test(b) || /<w:spacing [^>]*w:lineRule="auto"[^>]*w:line="240"/.test(b), `${id} single line spacing`);
  }
  assert(/<w:jc w:val="center"\/>/.test(block("Title")), "Title centered");
  assert(!/2E74B5|1F4D78/i.test(styles), "none of the library's blues anywhere in styles.xml");
  for (const id of ["Heading4", "Heading5", "Heading6"]) assert(!/<w:color w:val="(?!auto")[^"]*"/.test(block(id)), `${id}: only auto`);
  assert(/w:ascii="Georgia"/.test(block("Subtitle")), "Subtitle is Georgia");
  assert(/<w:sz w:val="32"\/>/.test(block("Heading1")) && /<w:sz w:val="48"\/>/.test(block("Title")));
});

/* ── E17 book parts ──────────────────────────── */

const PC = globalThis.kdpPartCases;
const ON = { parts: { title: true, copyright: true, contents: true, intro: true, conclusion: true, about: true } };
const dataP = (parts = PC.all(), book = {}) => ({ ...DATA, book: { ...DATA.book, ...book }, book_parts: parts });
const mdOf = (d) => X.toMarkdown(R.model(d, { include: "all", format: "md", ...ON }), { year: 2026 });
const at = (s, sub) => { const i = s.indexOf(sub); assert(i >= 0, `missing ${sub}`); return i; };

Deno.test("E17 Markdown: parts in book order, contents lists foreword, preface, acknowledgments, about only", () => {
  const md = mdOf(dataP());
  const marks = ["\n\nFor my mother.", "*Small steps add up.*", "# Contents", "# Foreword", "# Preface", "# Introduction", "# Acknowledgments", "# About the author", "# A short request", "# Also by Nora Hale"];
  const pos = marks.map((x) => at(md, x));
  assert(pos.every((p, i) => i === 0 || p > pos[i - 1]), `order ${pos}`);
  const contents = md.slice(at(md, "# Contents"), at(md, "# Foreword"));
  assert(contents.startsWith("# Contents\n\n- Foreword\n- Preface\n- Introduction"), contents);
  assert(contents.trim().endsWith("- Acknowledgments\n- About the author"), contents);
  for (const no of ["Dedication", "Epigraph", "A short request", "Also by"]) assert(!contents.includes(no), no);
  assert(!md.includes("Nora teaches chair yoga."), "Q-4: About reads the part, not the bio");
  assert(!md.includes("[Verify"), "marks removed");
  assert(!md.includes("Subtitle"), "Q-10: titles only");
  assertEquals(md.split("\n").filter((l) => l === "# Foreword").length, 1);
});

Deno.test("E18.2 Markdown and DOCX: no book_parts → no About (the old bio path is gone); [] → none", async () => {
  for (const d of [{ ...DATA }, dataP([])]) {
    const md = mdOf(d);
    assert(!md.includes("About the author") && !md.includes("Nora teaches chair yoga."), md.slice(0, 200));
    const { doc } = await build(ON, d);
    assert(!doc.includes("About the author") && !doc.includes("Nora teaches chair yoga.") && !doc.includes("about-the-author"));
  }
  // With the part, About is the part's text (Q-4), never the bio.
  const withPart = mdOf(dataP());
  assert(withPart.includes("# About the author") && !withPart.includes("Nora teaches chair yoga."));
});

Deno.test("E17 Markdown hostile text (C4): part text is the writer's Markdown, typed text is escaped", () => {
  const md = mdOf(dataP(PC.all(), { title: `T ${PC.HOSTILE}`, pen_name: `P ${PC.HOSTILE}` }));
  for (const p of PC.parts.filter((x) => x.content)) assert(md.includes(X.mdBody(p.content)), p.kind);
  assert(md.includes(String.raw`- *Typed \# \$ \@ \* \_ \& \< \> \" \'*`), "typed Also by title");
  assert(md.includes(String.raw`- *1\. Looks like a list*`), "not a list");
  assert(md.includes(String.raw`Thank you for reading *T \# \$ \@ \* \_ \& \< \> \" \'*.`), "review title");
  assert(md.includes(String.raw`# Also by P \# \$ \@ \* \_ \& \< \> \" \'`), "pen name");
});

Deno.test("E17 DOCX: parts in order, front parts unnumbered, About from the part, hostile text is text", async () => {
  const { doc, files } = await build(ON, dataP(PC.all(), { title: `T ${PC.HOSTILE}`, pen_name: `P ${PC.HOSTILE}` }));
  // xml-strict is the EPUB checker: it refuses the standalone="yes" declaration docx writes, so the body is checked.
  const xmlBody = (t) => (typeof t === "string" ? t : new TextDecoder().decode(t)).replace(/^<\?xml[^?]*\?>\s*/, "");
  for (const [name, text] of files) if (name.endsWith(".xml")) assertEquals(wellFormed(name, xmlBody(text)), true, name);
  const frontEnd = at(doc, "<w:sectPr>");
  const marks = ["For my mother.", "Small steps add up.", ">Contents<", ">Foreword<", ">Preface<"];
  const pos = marks.map((x) => at(doc, x));
  assert(pos.every((p, i) => (i === 0 || p > pos[i - 1]) && p < frontEnd), `front ${pos} < ${frontEnd}`);
  const back = ["Acknowledgments text.", "About text.", ">A short request<", "Also by P", "Chair Yoga for Seniors"].map((x) => at(doc, x));
  assert(back.every((p, i) => p > frontEnd && (i === 0 || p > back[i - 1])), `back ${back}`);
  assert(!doc.includes("Nora teaches chair yoga."));
  assert(!doc.includes("Subtitle # $"), "Q-10: titles only");
  for (const a of ["part-foreword", "part-preface", "part-acknowledgments", "part-about-author"]) assertEquals(count(doc, new RegExp(`w:anchor="${a}"`)), 1, a);
  assert(doc.includes("# $ @ * _ &amp; &lt; &gt;"), "escaped XML text");
  assert(doc.includes("&lt;b&gt;not bold&lt;/b&gt;"));
  assert(doc.includes("Typed # $ @ * _ &amp; &lt; &gt;"), "typed title");
  assert(doc.includes("1. Looks like a list"));
  // The review request: three paragraphs, the 2nd and 3rd with 12 pt (240 twips) above.
  const review = doc.slice(at(doc, ">A short request<"), at(doc, "Also by P"));
  assertEquals(count(review, /<w:p>|<w:p /g), 4, "heading + 3 paragraphs");
  assertEquals(count(review, /<w:spacing w:before="240"\/>/g), 2, review);
});

// PACKAGE G3 K18: XML 1.0 refuses C0 controls (not tab, LF, CR), U+FFFE, U+FFFF and lone surrogates; Word
// calls such a file corrupt. The scan is the epub.js set (CONTROL + XML_BAD); a U+FFFD means a lone
// surrogate reached the zip (the UTF-8 writer turns it into U+FFFD; no fixture holds a real U+FFFD).
const G3 = globalThis.kdpExportG3Cases, EB = globalThis.kdpEpubBooks;
const K18_BAD = /[\u0000-\u0008\u000B-\u001F\u007F\u0080-\u009F\uFFFD\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u;
const visible = (xml) => (xml.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map((t) => t.replace(/<[^>]+>/g, "")).join("");
const g3Model = (name, format) => R.model(G3.get(name), { include: "final", format, parts: G3.PARTS });

Deno.test("K18: toDocx writes no XML-illegal character", async () => {
  const books = [["control-chars", g3Model("control-chars", "docx")],
    ["unicode-emoji", R.model(EB.data(EB.golden.find((g) => g.name === "unicode-emoji").data), { include: "all", format: "docx", parts: EB.ALL_PARTS })]];
  for (const [name, m] of books) {
    const files = await unzip(await docx.Packer.toArrayBuffer(X.toDocx(m, docx, { year: 2026 })));
    for (const [entry, text] of files) {
      const bad = text.match(K18_BAD);
      assert(!bad, `${name} ${entry}: U+${bad?.[0].codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`);
      if (/\.(xml|rels)$/.test(entry)) assertEquals(wellFormed(entry, text.replace(/^<\?xml[^?]*\?>\s*/, "")), true, `${name} ${entry}`);
    }
    if (name !== "control-chars") continue;
    // The text around the removed characters is kept: file properties, titles, text, runs, lists, parts.
    const core = files.get("docProps/core.xml"), doc = visible(files.get("word/document.xml"));
    assertEquals(core.match(/<dc:title>([^<]*)<\/dc:title>/)[1], "Ctrl Title  and");
    assertEquals(core.match(/<dc:creator>([^<]*)<\/dc:creator>/)[1], "Pen Name");
    for (const t of ["Ctrl Title  and", "Subtitle  and", "Pen Name", "Chapter 1: Chapter one", "Section title", "Chapter 2: Plain chapter",
      "Text with bad characters.", "A tab\tstays. A lone  and  surrogate goes.", "Bold", "italic", " and a star * after U+0000  here.",
      "item one", "item two", "Line one", "Line two", "For you.", "Foreword text  and .", "Thanks all.", "Other book", "Lone  and ",
      "Also by Pen Name", R.copyright("Pen Name", 2026)]) assert(doc.includes(t), JSON.stringify(t));
  }
});

Deno.test("K18: Markdown keeps saved text", async () => {
  const d = G3.get("control-chars");
  const before = JSON.stringify(d);
  const md = X.toMarkdown(g3Model("control-chars", "md"), { year: 2026 });
  for (const t of [d.book.title, d.book.subtitle, ...d.chapters.flatMap((c) => c.sections.flatMap((s) => s.version.content.split("\n"))),
    ...d.book_parts.filter((p) => p.content).map((p) => p.content)]) assert(md.includes(t.trim()), JSON.stringify(t));
  // Building the Word file does not touch the saved text either.
  const m = g3Model("control-chars", "docx"), was = JSON.stringify(m);
  await docx.Packer.toArrayBuffer(X.toDocx(m, docx, { year: 2026 }));
  assertEquals(JSON.stringify(m), was);
  assertEquals(JSON.stringify(d), before);
});

// PACKAGE G3 K19: the DOCX reads "> " quotes and [text](url) links as the 08 Print PDF and EPUB do
// (js/shared/md-grammar.js QUOTE, LINK, SAFE_URL; a link also needs REAL_WEB or REAL_MAIL, the EPUB rule).
const ent = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
/** document.xml → its paragraphs: { style, left, right, num, text } (text with the XML entities read). */
const paras = (xml) => [...xml.matchAll(/<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g)].map(([, p]) => ({
  style: (p.match(/<w:pStyle w:val="([^"]+)"\/>/) || [])[1] || null,
  left: Number((p.match(/<w:ind [^>]*w:left="(\d+)"/) || [])[1] || 0),
  right: Number((p.match(/<w:ind [^>]*w:right="(\d+)"/) || [])[1] || 0),
  num: /<w:numPr>/.test(p),
  text: ent(visible(p))
}));
/** The attributes of one XML tag, entities read. */
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:]+)="([^"]*)"/g)].map(([, k, v]) => [k, ent(v)]));
/** Every w:hyperlink with an r:id: { label, target, mode, type, styled } (from word/_rels/document.xml.rels). */
function hyperlinks(files) {
  const rels = [...files.get("word/_rels/document.xml.rels").matchAll(/<Relationship\s[^>]*>/g)].map(([t]) => attrs(t));
  return [...files.get("word/document.xml").matchAll(/<w:hyperlink\s([^>]*)>([\s\S]*?)<\/w:hyperlink>/g)]
    .map(([, a, inner]) => ({ a: attrs(a), inner })).filter(({ a }) => a["r:id"])
    .map(({ a, inner }) => {
      const rel = rels.filter((r) => r.Id === a["r:id"]);
      assertEquals(rel.length, 1, `one relationship for ${a["r:id"]}`);
      return { label: ent(visible(inner)), target: rel[0].Target, mode: rel[0].TargetMode, type: rel[0].Type,
        styled: (inner.match(/<w:r>/g) || []).length === (inner.match(/<w:rStyle w:val="Hyperlink"\/>/g) || []).length };
    });
}
const packed = async (m) => unzip(await docx.Packer.toArrayBuffer(X.toDocx(m, docx, { year: 2026 })));
const oneSection = (md) => R.model(EB.data({ chapters: [{ id: "u1", kind: "chapter", position: 1, title: "", sections: [EB.sec("u11", "", "final", md)] }] }),
  { include: "final", format: "docx", parts: { title: false, copyright: false, contents: false } });

Deno.test("K19: `> ` lines → Quote paragraphs, inner list and nested quote as 08", async () => {
  const files = await packed(g3Model("quotes-links", "docx"));
  const ps = paras(files.get("word/document.xml"));
  const at = ps.findIndex((p) => p.text === "A plain quote.");
  assert(at > 0, "the first quote is a paragraph of its own, without the > mark");
  // As 08 (md2typst blockList): a quote's lines are read again as blocks, so a list and a nested quote work
  // inside it; a blank line ends a quote; the paragraph after a quote has no first-line indent.
  assertEquals(ps.slice(at, at + 7).map((p) => [p.style, p.left, p.right, p.num, p.text]), [
    ["BlockQuote", 0, 0, false, "A plain quote."],
    ["BlockQuote", 0, 0, false, "A quote"],
    ["ListItem", 1080, 360, true, "with a list"],
    ["ListItem", 1080, 360, true, "inside"],
    ["BlockQuote", 720, 720, false, "and a nested quote"],
    ["BlockQuote", 0, 0, false, "Bold in a quote and a link."],
    ["BodyFirst", 0, 0, false, "Text after the quote."]]);
  assert(ps.some((p) => p.style === "BlockQuote" && p.text === "A quote in the preface with a link."), "a quote in a part");
  assert(!ps.some((p) => /^\s*>/.test(p.text)), "no > mark is shown");
  // The style: indented 0.25 in on both sides, as the book.typ quote; only in a file that holds a quote.
  assert(/w:styleId="BlockQuote"[\s\S]*?<w:ind w:left="360" w:right="360"\/>/.test(files.get("word/styles.xml")), "BlockQuote style");
  const { files: plain } = await build();
  assert(!plain.get("word/styles.xml").includes("BlockQuote"), "no quote → no new style (every other Word file stays the same)");
});

Deno.test("K19: SAFE_URL link → `w:hyperlink` with an External rel to the escaped URL; unsafe link stays text", async () => {
  const files = await packed(g3Model("quotes-links", "docx"));
  const links = hyperlinks(files);
  assertEquals(links.map((l) => [l.label, l.target]).sort(), [
    ["Bold link", "https://example.com/b"], ["italic link", "https://example.com/i"], ["link", "https://example.com/p"],
    ["link", "https://example.com/q"], ["mail", "mailto:hello@example.com"], ["query", "https://example.com/s?a=1&b=2#top"],
    ["web", "https://example.com/a"]]);
  for (const l of links) {
    assertEquals(l.mode, "External", l.target);
    assertEquals(l.type, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink", l.target);
    assert(l.styled, `every run of ${l.label} has the Hyperlink style`);
  }
  const text = paras(files.get("word/document.xml")).map((p) => p.text).join("\n");
  for (const t of ["[js](javascript:alert(1))", "[file](file:///etc/passwd)", "[data](data:text/html,x)", '[quote](https://example.com/"x")',
    // As 08: stars around a link print as typed; the link text inside them is the link.
    "**Bold link** and *italic link*.", "Safe: web and mail.", "Bold in a quote and a link."]) assert(text.includes(t), t);
  // The EPUB rule (owner, STOP 0): a link needs a real host or address. The 5 that SAFE_URL alone takes stay text.
  const golden = await packed(R.model(EB.data(EB.LINKS), { include: "all", format: "docx", parts: EB.ALL_PARTS }));
  const gl = hyperlinks(golden), gt = paras(golden.get("word/document.xml")).map((p) => p.text).join("\n");
  assertEquals(gl.map((l) => l.label), ["example", "write to us", "search", "caf\u00E9", "port", "user", "shop", "mail", "Bold link", "italic link"]);
  for (const t of ["[no host](https:///nohost)", "[bad host](https://exa<mple.com)", "[dot](https://.com)", "[no address](mailto:nobody)",
    "[no domain](mailto:a@b)", "[empty](https://)", "[file](file:///etc/passwd)", "[js](javascript:alert(1))"]) assert(gt.includes(t), t);
});

Deno.test("K19: `&` and `\"` in the URL give valid rels XML", async () => {
  const files = await packed(oneSection('[amp](https://example.com/s?a=1&b=2) [lt](https://example.com/a<b>\'c\') [dq](https://example.com/"x")'));
  const rels = files.get("word/_rels/document.xml.rels"), doc = files.get("word/document.xml");
  for (const [entry, text] of [["word/_rels/document.xml.rels", rels], ["word/document.xml", doc]]) {
    assertEquals(wellFormed(entry, text.replace(/^<\?xml[^?]*\?>\s*/, "")), true, entry);
  }
  assert(rels.includes('Target="https://example.com/s?a=1&amp;b=2"'), "& is written as &amp;");
  assertEquals(hyperlinks(files).map((l) => [l.label, l.target]), [["amp", "https://example.com/s?a=1&b=2"], ["lt", "https://example.com/a<b>'c'"]]);
  // SAFE_URL refuses a " in the URL: that link stays text.
  assert(paras(doc).some((p) => p.text.endsWith('[dq](https://example.com/"x")')), "the \" link stays text");
});

// PACKAGE G3 K21: the Markdown prints typed titles (book title, subtitle, pen name, also in the copyright
// line, chapter and part titles, contents items) as typed. Section titles stay Markdown (both files read them
// as Markdown). shows() is a small CommonMark-style reader for one line: a backslash before ASCII punctuation
// shows that character; an unescaped inline mark (* _ ` [ ] < &) or a block start (# - + * > 1.) is markup.
const PUNCT = /^[!-\/:-@\[-`{-~]$/;
function shows(line) {
  if (/^(#{1,6}(\s|$)|[-+*>](\s|$)|\d{1,9}[.)](\s|$))/.test(line)) return null;
  let out = "";
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === "\\" && PUNCT.test(line[i + 1] || "")) { out += line[++i]; continue; }
    if ("*_`[]<&".includes(c)) return null;
    out += c;
  }
  return out;
}

Deno.test("K21: Markdown titles show as typed", () => {
  // The plan's case, on the test book.
  const fast = X.toMarkdown(R.model({ ...DATA, book: { ...DATA.book, title: "*Fast* Meals #2" } }, { include: "all", format: "md" }), { year: 2026 });
  assertEquals(fast.split("\n")[0], String.raw`# \*Fast\* Meals \#2`);
  assertEquals(shows(fast.split("\n")[0].slice(2)), "*Fast* Meals #2");

  // The md-titles fixture: every typed title, line by line.
  const d = G3.get("md-titles"), b = d.book;
  const lines = X.toMarkdown(g3Model("md-titles", "md"), { year: 2026 }).split("\n");
  const after = (prefix) => lines.filter((l) => l.startsWith(prefix)).map((l) => l.slice(prefix.length));
  const heads = after("# ").map(shows);
  assertEquals(heads[0], b.title.trim(), "book title");
  const sub = lines[2]; // "# title", "", "*subtitle*"
  assert(sub.startsWith("*") && sub.endsWith("*"), "the subtitle stays in italics");
  assertEquals(shows(sub.slice(1, -1)), b.subtitle.trim(), "subtitle");
  assertEquals(after("by ").map(shows), [b.pen_name.trim()], "pen name");
  const copy = lines.find((l) => l.startsWith("Copyright © 2026 "));
  assertEquals(shows(copy), R.copyright(b.pen_name, 2026), "pen name in the copyright line");
  const ch = d.chapters;
  const want = [`Intro #1 *start*`, `Chapter 1: ${ch[1].title}`, `Chapter 2: ${ch[2].title}`, `End_note *done*`];
  for (const t of want) assert(heads.includes(t), `chapter heading ${t}`);
  assertEquals(after("- ").map(shows).slice(0, 4), want, "contents items");
  // Section titles stay Markdown, as the DOCX reads them.
  assert(lines.includes(`## ${ch[1].sections[0].title}`), "section title as Markdown");
  // The Word file is not touched here: the hashes (g3/md-titles.docx) stay equal.
});

/* ── E19 References (F4: "# References", as the other back parts) ── */

const RC = await import("./fixtures/typst-cases.js").then(() => globalThis.kdpTypstRefCases);
const refsData = (entries, book = {}) => dataP(PC.withRefs(entries), book);
const mdRefs = (md) => md.slice(at(md, "# References\n"), at(md, "# About the author"));

Deno.test("E19 Markdown: # References between Acknowledgments and About, one paragraph per entry, in the contents", () => {
  const md = mdOf(refsData());
  const pos = ["# Acknowledgments", "# References", "# About the author"].map((x) => at(md, `\n${x}\n`));
  assert(pos[0] < pos[1] && pos[1] < pos[2], `order ${pos}`);
  assertEquals(mdRefs(md), `# References\n\n${PC.references.map((e) => X.mdText(e)).join("\n\n")}\n\n`);
  assert(mdRefs(md).includes(String.raw`Clear, J\. \(2018\)\. Atomic Habits\. New York: Avery\.`));
  assert(md.includes("- Acknowledgments\n- References\n- About the author"), "contents");
  // Off, or no entries: byte-equal to today.
  assertEquals(mdOf(refsData([])), mdOf(dataP()));
});

Deno.test("E19 Markdown hostile: every entry stays one literal line (no heading, list, quote, link or break)", () => {
  const md = mdOf(refsData([RC.HOSTILE_REF, "# Not a heading", "- not a list", "1. not a list", "> not a quote", "[x](https://example.org) *no*"]));
  const lines = mdRefs(md).trim().split("\n\n").slice(1);
  assertEquals(lines.length, 6, "one block per entry");
  for (const l of lines) {
    assert(!l.includes("\n"), `one line: ${JSON.stringify(l.slice(0, 40))}`);
    assert(!/^([#>+*\-]|[0-9]+[.)]|\s)/.test(l), `a literal start: ${l.slice(0, 20)}`);
    assert(!/(?<!\\)[\[\]*_`<>]/.test(l), `markup escaped: ${l}`);
  }
  assert(!/[\r\u0085\u2028\u2029]/.test(mdRefs(md)), "no other line break");
});

Deno.test("E19 DOCX: References heading with its bookmark, a hanging indent 360/360, in the contents; off = unchanged", async () => {
  const { doc } = await build(ON, refsData());
  // The heading, not the contents line of the same word: the first ">References<" after the Acknowledgments text.
  const ack = at(doc, "Acknowledgments text."), refs = doc.indexOf(">References<", ack), about = at(doc, "About text.");
  assert(ack < refs && refs < about, `order ${ack} ${refs} ${about}`);
  assertEquals(count(doc, /w:anchor="part-references"/g), 1, "one contents link");
  assert(/<w:bookmarkStart w:name="part-references" w:id="[^"]*"\/>/.test(doc), "the bookmark");
  const c = doc.slice(at(doc, ">Contents<"));
  assert(c.indexOf('w:anchor="part-acknowledgments"') < c.indexOf('w:anchor="part-references"') && c.indexOf('w:anchor="part-references"') < c.indexOf('w:anchor="part-about-author"'));
  const block = doc.slice(refs, about);
  const ps = [...block.matchAll(/<w:p>([\s\S]*?)<\/w:p>|<w:p [^>]*>([\s\S]*?)<\/w:p>/g)].map((m) => m[0]);
  const entries = ps.filter((p) => /<w:ind w:left="360" w:hanging="360"\/>/.test(p));
  assertEquals(entries.length, PC.references.length, "one hanging paragraph per entry");
  assertEquals(entries.map((p) => ent(visible(p))), PC.references, "the words as sent, in order");
  // Off, or no entries: the same Word file as today.
  const { files: on } = await build(ON, refsData([])), { files: off } = await build(ON, dataP());
  assertEquals(on.get("word/document.xml"), off.get("word/document.xml"));
});

Deno.test("E19 DOCX hostile: XML-safe, one paragraph, no link", async () => {
  const { doc, files } = await build(ON, refsData([RC.HOSTILE_REF]));
  const p = [...doc.matchAll(/<w:p>(?:(?!<\/w:p>)[\s\S])*?<w:ind w:left="360" w:hanging="360"\/>[\s\S]*?<\/w:p>/g)].map((m) => m[0]);
  assertEquals(p.length, 1);
  const t = ent(visible(p[0]));
  assert(!K18_BAD.test(t) && !/[\r\n\u2028\u2029]/.test(t), "no illegal character, no line break");
  assert(t.startsWith("#set text(red) ] [x] // line /* block */ \\ back $x$ $$ @ref <l> = h - item 1. one"), t.slice(0, 90));
  assert(!p[0].includes("<w:hyperlink"), "Word: the list is text (as the plan)");
  const xmlBody = (x) => x.replace(/^<\?xml[^?]*\?>\s*/, "");
  assertEquals(wellFormed("word/document.xml", xmlBody(files.get("word/document.xml"))), true);
});

/* ── E19 Part 5b (security L2, L3): more hostile citations ── */
const mdLines = (entries) => mdRefs(mdOf(refsData(entries))).trim().split("\n\n").slice(1);

Deno.test("E19 5b Markdown: <script>, 10,000 chars and javascript: stay literal text, one line each, no link", () => {
  const lines = mdLines([RC.SCRIPT_REF, RC.LONG_REF, RC.JS_URL_REF]);
  assertEquals(lines.length, 3, "one block per entry");
  assertEquals(lines[0], String.raw`Evil, A\. \(2020\)\. \<script\>alert\(1\)\</script\> Title\.`);
  assertEquals(lines[1], X.mdText(RC.LONG_REF), "the 10,000 characters, none cut");
  assertEquals(lines[1].replace(/\\(.)/g, "$1"), RC.LONG_REF);
  assertEquals(lines[2], String.raw`Bad, B\. \(2021\)\. Link javascript:alert\(1\) here\.`);
  for (const l of lines) {
    assert(!l.includes("\n"), "one line");
    assert(!/(?<!\\)[\[\]<>()]/.test(l), `no link or tag can form: ${l.slice(0, 60)}`);
  }
});

Deno.test("E19 5b Markdown (L3): C0 (U+0001, U+000B) and C1 (U+0085, U+009B) are gone from the entry", () => {
  const [l] = mdLines([RC.CTRL_REF]);
  assert(!/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/.test(l), JSON.stringify(l));
  assertEquals(l, X.mdText(RC.CTRL_OUT));
});

Deno.test("E19 5b DOCX: <script>, 10,000 chars and javascript: are plain text runs, no link, XML-safe", async () => {
  const { doc, files } = await build(ON, refsData([RC.SCRIPT_REF, RC.LONG_REF, RC.JS_URL_REF]));
  const p = [...doc.matchAll(/<w:p>(?:(?!<\/w:p>)[\s\S])*?<w:ind w:left="360" w:hanging="360"\/>[\s\S]*?<\/w:p>/g)].map((m) => m[0]);
  assertEquals(p.map((x) => ent(visible(x))), [RC.SCRIPT_REF, RC.LONG_REF, RC.JS_URL_REF], "the words as sent, none cut");
  assert(!/<script/i.test(doc), "no <script");
  for (const x of p) assert(!x.includes("<w:hyperlink"), "no link");
  assert(!/javascript:/i.test(files.get("word/_rels/document.xml.rels") || ""), "no javascript: relationship");
  const xmlBody = (x) => x.replace(/^<\?xml[^?]*\?>\s*/, "");
  assertEquals(wellFormed("word/document.xml", xmlBody(files.get("word/document.xml"))), true);
});

/* ── The ids of the bookmarks: docx 9.5.1 gave each one the id 1 ── */
/** Every part with a heading, References, an Introduction, 3 chapters and a Conclusion. */
const marksData = () => {
  const d = refsData(), third = { id: "c3", kind: "chapter", position: 4, title: "Standing up", sections: [
    { id: "s31", position: 1, title: "", status: "final", version: v("v31", "Stand up slowly.") }] };
  return { ...d, chapters: [...d.chapters.slice(0, 3), third, { ...d.chapters[3], position: 5 }] };
};
const MARKS = ["part-foreword", "part-preface", "chapter-1", "chapter-2", "chapter-3", "chapter-4", "chapter-5", "part-acknowledgments", "part-references", "part-about-author"];
/** The starts and the ends of the bookmarks, in the order of the file: ["start 1", "end 1", …]. */
const marksOf = (doc) => [...doc.matchAll(/<w:bookmark(Start|End)\b[^>]*?\bw:id="([^"]*)"[^>]*\/>/g)].map((m) => `${m[1].toLowerCase()} ${m[2]}`);
/** n bookmarks: 1, 2, 3 and on, each one closed before the next one opens. */
const inOrder = (n) => Array.from({ length: n }, (_, i) => [`start ${i + 1}`, `end ${i + 1}`]).flat();

Deno.test("DOCX: every bookmark has its own id, 1, 2, 3 and on in the order of the file, and its end follows it", async () => {
  const { doc, files } = await build(ON, marksData());
  assertEquals(marksOf(doc), inOrder(MARKS.length));
  assertEquals(count(doc, /<w:bookmark/g), 2 * MARKS.length, "none is missed by the pattern above");
  assertEquals(wellFormed("word/document.xml", files.get("word/document.xml").replace(/^<\?xml[^?]*\?>\s*/, "")), true);
});

Deno.test("DOCX: the names of the bookmarks, their headings and the contents links stay as they were", async () => {
  const { doc } = await build(ON, marksData());
  const marks = [...doc.matchAll(/<w:bookmarkStart w:name="([^"]+)" w:id="[^"]*"\/>([\s\S]*?)<w:bookmarkEnd w:id="[^"]*"\/>/g)];
  assertEquals(marks.map((m) => m[1]), MARKS);
  assertEquals(marks.map((m) => ent(visible(m[2]))), ["Foreword", "Preface", "Introduction", "Chapter 1: Getting started", "Chapter 2: Seated twists", "Chapter 3: Standing up", "Conclusion", "Acknowledgments", "References", "About the author"]);
  assertEquals([...doc.matchAll(/<w:hyperlink[^>]*w:anchor="([^"]+)"/g)].map((m) => m[1]), MARKS);
});

Deno.test("DOCX: a second file made right after the first one starts its bookmarks at 1 again", async () => {
  const m = R.model(marksData(), { include: "all", format: "docx", ...ON });
  const [one, two] = [X.toDocx(m, docx, { year: 2026 }), X.toDocx(m, docx, { year: 2026 })];
  for (const d of [one, two]) assertEquals(marksOf((await unzip(await docx.Packer.toArrayBuffer(d))).get("word/document.xml")), inOrder(MARKS.length));
});

Deno.test("DOCX: a book with one chapter and no parts has one bookmark, id 1", async () => {
  const { doc } = await build({}, { ...DATA, chapters: [DATA.chapters[1]] });
  assertEquals(marksOf(doc), ["start 1", "end 1"]);
});

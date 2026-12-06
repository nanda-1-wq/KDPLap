// deno test --allow-read tests/format-typst.test.js   (from the repo root)
// 08 Format, E13.1: the book → Typst converter (js/format/md2typst.js).
// The E13.0 proof tests (every converter case in tests/fixtures/typst-cases.js,
// exact output; a seeded fuzz run that must never leave markup unescaped; the
// checker; string literals), then main.typ from the export model and the 08
// settings: Final sections only (the shared include fixture), chapter labels,
// drop cap, parts, ISBN, Also by, header title, contents, recto start, marks
// removed, headings one level down, titles as markup and as strings.
// tests/browser/format/t-engine-real.mjs compiles the same cases in Chrome.
import { assert, assertEquals, assertMatch, assertNotMatch, assertStringIncludes } from "jsr:@std/assert@1";
import "../js/markdown-lite.js";
import "../js/word-budget.js";
import "../js/sentences.js";
import "../js/text-checks.js";
import "../js/export-rules.js";
import "../js/shared/md-grammar.js";
import "../js/export-build.js";
import "../js/format-rules.js";
import "../js/format/md2typst.js";
import "./fixtures/typst-cases.js";
import "./fixtures/part-cases.js";

const T = globalThis.kdpFormatTypst;
const F = globalThis.kdpFormatRules;
const R = globalThis.kdpExportRules;
const CASES = globalThis.kdpTypstCases;

/* ── The E13.0 proof tests ──────────────────── */

for (const c of CASES) {
  Deno.test(`case: ${c.name}`, () => {
    assertEquals(T.blocks(c.md), c.typst);
  });
}

Deno.test("at least 30 cases, hostile cases included", () => {
  assert(CASES.length >= 30, `${CASES.length} cases`);
  assertEquals(CASES.filter((c) => c.name.startsWith("hostile:")).length, 6);
});

/**
 * Every markup character in the output is escaped, except in our own calls:
 * #strong[ #emph[ #link("…")[ #quote(block: true)[ #linebreak(); #drop[
 * #after-drop[ "];" and the markers we write at a line start (headings, list items).
 * Returns the first bad index, or -1.
 */
function firstUnescaped(out) {
  const SPECIAL = "#$*_`<>@[]~=-+/";
  const TOKENS = [/^#strong\[/, /^#emph\[/, /^#link\("(?:[^"\\]|\\.)*"\)\[/, /^#quote\(block: true\)\[/, /^#linebreak\(\);/, /^#drop\[/, /^#after-drop\[/, /^\];/];
  const LINE_START = /^(=+ |- |[0-9]+\. )/;
  let i = 0;
  while (i < out.length) {
    if (i === 0 || out[i - 1] === "\n") {
      const m = LINE_START.exec(out.slice(i));
      if (m) { i += m[0].length; continue; }
    }
    if (out[i] === "\\") { i += 2; continue; }
    const rest = out.slice(i);
    const tok = TOKENS.map((re) => re.exec(rest)).find(Boolean);
    if (tok) { i += tok[0].length; continue; }
    if (SPECIAL.includes(out[i])) return i;
    if (out[i] === "." && (out[i + 1] === "." || /[0-9.]/.test(out[i - 1] || ""))) return i;
    i++;
  }
  return -1;
}

Deno.test("fuzz: 300 seeded strings never leave markup unescaped", () => {
  const strings = globalThis.kdpTypstFuzz(13, 300);
  assertEquals(strings.length, 300);
  for (const s of strings) {
    const out = T.blocks(s);
    const bad = firstUnescaped(out);
    assertEquals(bad, -1, `input ${JSON.stringify(s)} → ${JSON.stringify(out)} (index ${bad})`);
  }
});

Deno.test("the checker itself catches unescaped markup", () => {
  assertEquals(firstUnescaped("save $20"), 5);
  assertEquals(firstUnescaped("#read()"), 0);
  assertEquals(firstUnescaped("a...b"), 1);
  assertEquals(firstUnescaped(String.raw`save \$20 #strong[x];`), -1);
  assertEquals(firstUnescaped("#drop[Hello];"), -1);
});

Deno.test("str: a Typst string literal", () => {
  assertEquals(T.str('a"b\\c\nd'), String.raw`"a\"b\\c\nd"`);
  assertEquals(T.str("#{x}"), '"#{x}"');
});

Deno.test("blockList: types of the blocks", () => {
  assertEquals(T.blockList("## H\n\npara\n\n- a\n- b\n\n> q").map((b) => b.type), ["h", "p", "list", "quote"]);
});

/* ── main.typ from the export model ─────────── */

const v = (id, content) => ({ id, version_no: 1, content, partial: false, word_count: 1 });
const sec = (id, title, status, content) => ({ id, position: 1, title, status, version: content == null ? null : v(`v-${id}`, content) });
function data(over = {}) {
  return {
    book: { id: "b", title: "Chair Yoga: \"Gentle\" #1", subtitle: "Moves for 60+ $5", pen_name: "Nora Hale", bio: "Nora teaches chair yoga.\nShe lives by the sea.\n\nShe has two cats.", trim: "5.5x8.5" },
    known: { brief: {}, research: { sources: [], competitors: [], insights: null } },
    now: "2026-11-04T12:00:00Z",
    chapters: [
      { id: "ci", kind: "intro", position: 1, title: "", sections: [sec("si", "Why chairs", "final", "Chairs are *safe*.\n\nStart today.")] },
      { id: "c1", kind: "chapter", position: 2, title: "Getting started", sections: [
        { ...sec("s11", "Your chair", "final", "## Pick a chair\n\nNo wheels. [Verify: no source]\n\nSecond paragraph."), position: 1 },
        { ...sec("s12", "Draft only", "draft", "Not in the PDF."), position: 2 }] },
      { id: "c2", kind: "chapter", position: 3, title: "Seated twists", sections: [sec("s21", "", "final", "- Left\n- Right\n\nAfter the list.")] },
      { id: "c3", kind: "chapter", position: 4, title: "Not ready", sections: [sec("s31", "Reviewed", "reviewed", "Reviewed is not Final.")] },
      { id: "cc", kind: "conclusion", position: 5, title: "", sections: [sec("sc", "Keep going", "final", "The end.")] }
    ],
    ...over
  };
}
const build = (settings = {}, extras = {}, d = data()) => {
  const st = { ...F.defaults(), ...settings };
  return T.mainTyp(F.modelOf(d, st), st, { year: 2026, trim: d.book.trim, ...extras });
};

Deno.test("mainTyp: the head, the defaults (Classic) and the trim", () => {
  const src = build();
  assert(src.startsWith('#import "/book.typ": book, chapter, drop, after-drop\n#show: book.with(\n'));
  assertStringIncludes(src, '  style: "classic",');
  assertStringIncludes(src, "  trim: (w: 5.5, h: 8.5),");
  assertStringIncludes(src, "  margin: (inside: 0.75in, outside: 0.5in, top: 0.75in, bottom: 0.75in), type-scale: 1,");
  assertStringIncludes(src, '  plain-title: "Chair Yoga: \\"Gentle\\" #1",');
  assertStringIncludes(src, "  title: [Chair Yoga: \"Gentle\" \\#1],");
  assertStringIncludes(src, "  subtitle: [Moves for 60\\+ \\$5],");
  assertStringIncludes(src, '  author: [Nora Hale], plain-author: "Nora Hale",');
  assertStringIncludes(src, "  isbn: none,");
  assertStringIncludes(src, "  title-page: true, copyright-page: true, contents-page: true,");
  assertStringIncludes(src, "  running-header: true, header-title: none,");
  assertStringIncludes(src, "  about: none, about-recto: true,");
  assertStringIncludes(src, "  also-by: (),");
  assertStringIncludes(src, "[Copyright © 2026 Nora Hale. All rights reserved.");
});

Deno.test("E13.2b mainTyp: the large trims pass their page and margins; other trims read as 6 x 9", () => {
  const src = (trim) => build({}, { trim });
  assertStringIncludes(src("8x10"), "  trim: (w: 8, h: 10),\n  margin: (inside: 1.125in, outside: 1.375in, top: 0.875in, bottom: 0.875in), type-scale: 1.1,");
  assertStringIncludes(src("8.5x11"), "  trim: (w: 8.5, h: 11),\n  margin: (inside: 1.25in, outside: 1.75in, top: 1in, bottom: 1in), type-scale: 1.1,");
  assertStringIncludes(src("7x10"), "  trim: (w: 6, h: 9),\n  margin: (inside: 0.75in, outside: 0.5in, top: 0.75in, bottom: 0.75in), type-scale: 1,");
});

Deno.test("mainTyp: Final sections only, in order; Draft and Reviewed are left out", () => {
  const src = build();
  assertEquals((src.match(/#chapter\(/g) || []).length, 4);
  assert(!src.includes("Not in the PDF"));
  assert(!src.includes("Reviewed is not Final"));
  assert(!src.includes("Not ready"));
  const order = ["Introduction", "Getting started", "Seated twists", "Conclusion"].map((t) => src.indexOf(`plain: "${t}"`));
  assert(order.every((x, i) => x > 0 && (i === 0 || x > order[i - 1])), String(order));
});

Deno.test("mainTyp: the same Final list as the shared include fixture (format_key's list)", () => {
  const FX = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/export-include.json", import.meta.url)));
  const byPos = (a, b) => a.position - b.position;
  for (const c of FX.cases.filter((x) => x.include === "final")) {
    const d = { book: { id: "b", title: "T", pen_name: "P", bio: "", trim: "6x9" }, known: {}, now: "2026-11-04T12:00:00Z",
      chapters: [...FX.books[c.book]].sort(byPos).map((ch) => ({ id: ch.key, kind: ch.kind, position: ch.position, title: ch.key,
        sections: [...ch.sections].sort(byPos).map((s) => ({ id: s.key, position: s.position, title: s.key, status: s.status,
          version: s.content === null ? null : { id: s.key, version_no: 1, content: s.content, partial: !!s.partial } })) })) };
    const st = { ...F.defaults(), parts: { ...F.defaults().parts, intro: c.parts.intro, conclusion: c.parts.conclusion } };
    assertEquals(R.versionIds(F.modelOf(d, st)), c.expected, c.name);
    const src = T.mainTyp(F.modelOf(d, st), st, { year: 2026 });
    for (const key of c.expected) assertStringIncludes(src, `== ${key}`);
  }
});

Deno.test("mainTyp: chapter label Chapter / number / none; intro and conclusion have none", () => {
  const a = build();
  assertStringIncludes(a, '#chapter(label: "Chapter 1", title: [Getting started], plain: "Getting started", toc: [Chapter 1: Getting started], recto: true)[');
  assertStringIncludes(a, '#chapter(label: none, title: [Introduction], plain: "Introduction", toc: [Introduction], recto: true)[');
  assertStringIncludes(a, '#chapter(label: none, title: [Conclusion], plain: "Conclusion", toc: [Conclusion], recto: true)[');
  assertStringIncludes(build({ chapter_label: "number" }), '#chapter(label: "1", title: [Getting started], plain: "Getting started", toc: [1\\. Getting started], recto: true)[');
  assertStringIncludes(build({ chapter_label: "none" }), '#chapter(label: none, title: [Getting started], plain: "Getting started", toc: [Getting started], recto: true)[');
});

Deno.test("mainTyp: chapter numbers run over the chapters in the PDF", () => {
  // "Not ready" (chapter 3 in the outline) has no Final section: Seated twists is chapter 2, nothing is 3.
  const src = build();
  assertStringIncludes(src, 'label: "Chapter 2", title: [Seated twists]');
  assert(!src.includes('label: "Chapter 3"'));
});

Deno.test("mainTyp: sections are level 2, '## ' in the text level 3, marks removed", () => {
  const src = build();
  assertStringIncludes(src, "== Your chair\n\n=== Pick a chair\n\nNo wheels.\n\nSecond paragraph.");
  assert(!src.includes("Verify"));
});

Deno.test("mainTyp: drop cap on the chapter's first paragraph, the next paragraph keeps its indent", () => {
  const off = build();
  assert(!off.includes("#drop[") && !off.includes("#after-drop["));
  const on = build({ drop_cap: true });
  assertStringIncludes(on, "== Why chairs\n\n#drop[Chairs are #emph[safe];.];\n\n#after-drop[Start today.];");
  assertStringIncludes(on, "== Your chair\n\n=== Pick a chair\n\nNo wheels");   // first block a heading: no drop cap
  assertStringIncludes(on, "#chapter(label: \"Chapter 2\", title: [Seated twists], plain: \"Seated twists\", toc: [Chapter 2: Seated twists], recto: true)[\n- Left");   // a list: none
  assertEquals((on.match(/#drop\[/g) || []).length, 2);   // Introduction and Conclusion
});

Deno.test("mainTyp: parts, contents sections, header, recto start", () => {
  const st = build({ parts: { ...F.defaults().parts, title: false, copyright: false, contents: false, intro: false, conclusion: false },
    contents_sections: true, running_header: false, header_title: "  Short  ", recto_start: false });
  assertStringIncludes(st, "  title-page: false, copyright-page: false, contents-page: false,");
  assertStringIncludes(st, "  contents-sections: true,");
  assertStringIncludes(st, '  running-header: false, header-title: "Short",');
  assertStringIncludes(st, "about-recto: false");
  assertStringIncludes(st, "recto: false)[");
  assert(!st.includes("Introduction") && !st.includes("Conclusion"));
});

Deno.test("mainTyp: ISBN, About the author and Also by from book_parts (Also by: titles only)", () => {
  const about = { kind: "about_author", content: "Nora teaches chair yoga.\nShe lives by the sea.\n\nShe has two cats." };
  const src = build({ isbn: "9780306406157" }, {}, data({ book_parts: [about,
    { kind: "also_by", entries: [{ title: "Walk #2" }, { title: "Sleep", subtitle: "Rest $well" }, { title: "  " }] }] }));
  assertStringIncludes(src, '  isbn: "9780306406157",');
  assertStringIncludes(src, `  about: [\n${T.blocks(X.mdBody(about.content))}\n], about-recto: true,`);
  assertStringIncludes(src, "  also-by: ((title: [Walk \\#2], subtitle: none), (title: [Sleep], subtitle: none)),");
  assertStringIncludes(src, '  also-by-title: [Also by Nora Hale], also-by-plain: "Also by Nora Hale",');
  const one = build({}, {}, data({ book_parts: [{ kind: "also_by", entries: [{ title: "Walk" }] }] }));
  assertStringIncludes(one, "  also-by: ((title: [Walk], subtitle: none),),");
  assertStringIncludes(one, "  about: none,");   // no About part
  // An invalid ISBN never reaches the template.
  assertStringIncludes(build({ isbn: "9780306406158" }), "  isbn: none,");
});

Deno.test("mainTyp: hostile titles stay text", () => {
  const d = data();
  d.book.title = '#import "x": y';
  d.chapters[1].title = "#set page(width: 1pt)";
  const src = build({}, {}, d);
  assertStringIncludes(src, '  title: [\\#import "x": y],');
  assertStringIncludes(src, "title: [\\#set page(width: 1pt)]");
  assertMatch(src, /plain: "#set page\(width: 1pt\)"/);
  for (const line of src.split("\n").filter((l) => l.startsWith("#") && !/^#(import|show|chapter|drop|after-drop)\b/.test(l))) {
    throw new Error(`unexpected code line: ${line}`);
  }
});

Deno.test("mainTyp: a book with no pen name", () => {
  const d = data({ book_parts: [{ kind: "also_by", entries: [{ title: "Walk" }] }] });
  d.book.pen_name = null;
  const src = build({}, {}, d);
  assertStringIncludes(src, "  author: none, plain-author: none,");
  assertStringIncludes(src, '  also-by-title: [Also by], also-by-plain: "Also by",');
  assertStringIncludes(src, "[Copyright © 2026\\. All rights reserved.");
});

Deno.test("chapterTitle: empty titles", () => {
  assertEquals(T.chapterTitle({ kind: "intro", title: "" }), "Introduction");
  assertEquals(T.chapterTitle({ kind: "conclusion", title: "" }), "Conclusion");
  assertEquals(T.chapterTitle({ kind: "chapter", title: "", fileNumber: 4 }), "Chapter 4");
  assertEquals(T.chapterLabel({ kind: "chapter", title: "", fileNumber: 4 }, F.defaults()), { label: null, toc: "Chapter 4" });
});

/* ── E17 book parts ──────────────────────────── */

const PC = globalThis.kdpPartCases;
const X = globalThis.kdpExportBuild;
const withParts = (parts = PC.all()) => data({ book_parts: parts });
const lineOf = (typ, name) => typ.split("\n").findIndex((l) => l.startsWith(`  ${name}: `));

Deno.test("E18.4: no book_parts → no About, no Also by, no part params (old row keys about/also_by on: ignored)", () => {
  const typ = build({ parts: { ...F.defaults().parts, about: true, also_by: true } });
  for (const k of ["dedication", "epigraph", "foreword", "preface", "acknowledgments", "review"]) assertEquals(lineOf(typ, k), -1, k);
  assertStringIncludes(typ, "  about: none, about-recto: true,");
  assertStringIncludes(typ, "  also-by: (),");
  assert(!typ.includes("Nora teaches"), "the pen name bio never prints");
});

Deno.test("E17: book_parts [] → no part, About and Also by off even when the old switches are on", () => {
  const typ = build({ parts: { ...F.defaults().parts, about: true, also_by: true } }, {}, withParts([]));
  for (const k of ["dedication", "epigraph", "foreword", "preface", "acknowledgments", "review"]) assertEquals(lineOf(typ, k), -1, k);
  assertStringIncludes(typ, "  about: none, about-recto: true,");
  assertStringIncludes(typ, "  also-by: (),");
});

Deno.test("E17: every part on → params in book order, About from the part, Also by titles only", () => {
  const typ = build({}, {}, withParts());
  const at = ["dedication", "epigraph", "foreword", "preface", "acknowledgments", "review"].map((k) => lineOf(typ, k));
  assert(at.every((i, n) => i > 0 && (n === 0 || i > at[n - 1])), `order ${at}`);
  assert(lineOf(typ, "dedication") > lineOf(typ, "also-by-title"), "after the old params: their lines keep their bytes");
  assertStringIncludes(typ, `  about: [\n${T.blocks(X.mdBody(PC.parts[5].content))}\n], about-recto: true,`);
  assertStringIncludes(typ, "(title: [Chair Yoga for Seniors], subtitle: none)");
  assertStringIncludes(typ, "(title: [1\\. Looks like a list], subtitle: none)");
  assert(!typ.includes("Subtitle "), "Q-10: no subtitles");
  assertStringIncludes(typ, "  review: (title: [A short request], plain: \"A short request\", body: [\nThank you for reading #emph[Chair Yoga: \"Gentle\" \\#1];.\n\nIf this book helped you, please think about leaving an honest review on Amazon.");
  assertStringIncludes(typ, "right for them.\n\nNora Hale\n]),");
  assert(!typ.includes("[Verify"), "marks removed from part text");
});

Deno.test("E17: a part leaves the file when it is missing or blank; the review needs no text", () => {
  const typ = build({}, {}, withParts([{ kind: "foreword", content: " \n\t" }, { kind: "review_request", content: null }, { kind: "also_by", entries: [{ title: "  " }] }]));
  assertEquals(lineOf(typ, "foreword"), -1);
  assert(lineOf(typ, "review") > 0);
  assertStringIncludes(typ, "  also-by: (),");
  const noPen = build({}, {}, data({ book: { ...data().book, pen_name: "" }, book_parts: [{ kind: "review_request" }] }));
  assertStringIncludes(noPen, "right for them.\n]),");
});

Deno.test("E17 hostile text (C4): every part kind and every typed Also by title stays text", () => {
  const typ = build({}, {}, withParts());
  for (const p of PC.parts.filter((x) => x.content)) {
    const out = T.blocks(X.mdBody(p.content));
    assertEquals(firstUnescaped(out), -1, `${p.kind}: ${out}`);
    assertStringIncludes(typ, out, p.kind);
    assertStringIncludes(out, String.raw`\# \$ \@ \* \_ & \< \> " '`, p.kind);
    assertStringIncludes(out, String.raw`\<b\>not bold\<\/b\> & "quotes" 'single' 5\" tall`, p.kind);
  }
  for (const e of PC.parts[7].entries) {
    assertEquals(firstUnescaped(T.escapeText(e.title)), -1, e.title);
    assertStringIncludes(typ, `(title: [${T.escapeText(e.title)}], subtitle: none)`);
  }
  const hostileTitle = build({}, {}, data({ book: { ...data().book, title: `T ${PC.HOSTILE}`, pen_name: `P ${PC.HOSTILE}` }, book_parts: [{ kind: "review_request" }] }));
  const review = hostileTitle.slice(hostileTitle.indexOf("  review: "));
  assertEquals(firstUnescaped(review.slice(review.indexOf("body: [") + 7, review.lastIndexOf("]),"))), -1);
});

/* ── E19 References ───────────────────────── */

const RC = globalThis.kdpTypstRefCases;
const withRefs = (entries) => data({ book_parts: PC.withRefs(entries) });
/** Typst markup → the text it prints: every "\x" is x. */
const unescape = (s) => s.replace(/\\(.)/gsu, "$1");
/** What one entry prints: a line break is a space (one paragraph), C0 controls and DEL go, a tab is a space (escapeText). */
const printed = (s) => s.replace(/[\r\n\u0085\u2028\u2029]/g, " ").replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").replace(/\t/g, " ");

for (const c of RC.cases) {
  Deno.test(`E19 refEntry case: ${c.name}`, () => {
    assertEquals(T.refEntry(c.entry), c.typst);
    assertEquals(firstUnescaped(T.refEntry(c.entry)), -1);
  });
}

Deno.test("E19 refEntry: the hostile 500-character citation stays text, on one paragraph", () => {
  const H = RC.HOSTILE_REF;
  assertEquals(H.length, 500);
  for (const part of ["#set", "]", "//", "/*", "\\", "$x$", "@ref", "<l>", "= h", "- ", "1.", '"', "'", "\t", "\n", "\u0001", "\u007F", "\u0085", "\u2028", "\u200F"]) {
    assert(H.includes(part), `the fixture holds ${JSON.stringify(part)}`);
  }
  const out = T.refEntry(H);
  assertEquals(firstUnescaped(out), -1, out);
  assertNotMatch(out, /[\r\n\u0000-\u0008\u000B-\u001F\u007F\u0085\u2028\u2029]/, "no line break, no control character");
  assertEquals(unescape(out), printed(H), "prints as typed");
  assert(out.includes("\u200F"), "the right-to-left mark is the writer's text (kept)");
});

Deno.test("E19 mainTyp: references (…) only when the part is in the file; every old line keeps its bytes", () => {
  const off = build({}, {}, withParts());
  assertEquals(lineOf(off, "references"), -1);
  assertEquals(build({}, {}, withRefs([])), off, "no entries → byte-equal to no part");
  assertEquals(build({}, {}, data({ book_parts: [{ kind: "references", entries: [] }] })), build({}, {}, withParts([])));
  const on = build({}, {}, withRefs());
  const i = lineOf(on, "references");
  assert(i > lineOf(on, "review"), "after the E17 lines: the old lines keep their bytes");
  assertEquals(on.split("\n").filter((_, n) => n !== i).join("\n"), off, "the one new line is the only change");
  assertEquals(on.split("\n")[i], `  references: (${PC.references.map((e) => `[${T.refEntry(e)}]`).join(", ")}),`);
  assertStringIncludes(on, String.raw`[The Learning Scientists. Six strategies for effective learning. https:\/\/www.learningscientists.org\/downloadable\-materials]),`);
});

Deno.test("E19 mainTyp: one entry is still an array (trailing comma); the hostile entry stays text", () => {
  const one = build({}, {}, withRefs(["Clear, J. (2018). Atomic Habits."]));
  assertStringIncludes(one, "  references: ([Clear, J. (2018). Atomic Habits.],),\n");
  const hostile = build({}, {}, withRefs([RC.HOSTILE_REF, "Second."]));
  const line = hostile.split("\n")[lineOf(hostile, "references")];
  assertEquals(line, `  references: ([${T.refEntry(RC.HOSTILE_REF)}], [Second.]),`);
});

/* ── E19 Part 5b (security L2, L3): more hostile citations ── */
const refLine = (entries) => { const t = build({}, {}, withRefs(entries)); return t.split("\n")[lineOf(t, "references")]; };

Deno.test("E19 5b Typst: a <script> citation is text (< and > escaped), printed as typed", () => {
  const out = T.refEntry(RC.SCRIPT_REF);
  assertEquals(out, String.raw`Evil, A. (2020). \<script\>alert(1)\<\/script\> Title.`);
  assertEquals(firstUnescaped(out), -1, out);
  assertEquals(unescape(out), RC.SCRIPT_REF);
  assertEquals(refLine([RC.SCRIPT_REF]), `  references: ([${out}],),`);
});

Deno.test("E19 5b Typst: a 10,000-character citation is whole, escaped and on one line (no 500 cap in the builder)", () => {
  assertEquals(RC.LONG_REF.length, 10000);
  const out = T.refEntry(RC.LONG_REF);
  assertEquals(firstUnescaped(out), -1);
  assertEquals(unescape(out), RC.LONG_REF, "every character, none cut");
  assertEquals(refLine([RC.LONG_REF, "Second."]), `  references: ([${out}], [Second.]),`);
});

Deno.test("E19 5b Typst: a javascript: URL prints as plain text, no link", () => {
  const out = T.refEntry(RC.JS_URL_REF);
  assertEquals(out, "Bad, B. (2021). Link javascript:alert(1) here.");
  assertEquals(unescape(out), RC.JS_URL_REF);
  assertNotMatch(refLine([RC.JS_URL_REF]), /#link|link\(/, "no Typst link call in the entry");
  // book.typ prints each entry with par(r): no link() in its References block.
  const typ = Deno.readTextFileSync(new URL("../js/format/book.typ", import.meta.url));
  const from = typ.indexOf("if references.len() > 0");
  assertNotMatch(typ.slice(from, typ.indexOf("if about != none", from)), /link\(/);
});

Deno.test("E19 5b Typst (L3): C0 (U+0001, U+000B) and C1 (U+0085, U+009B) are gone from the entry", () => {
  const out = T.refEntry(RC.CTRL_REF);
  assertNotMatch(out, /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/, JSON.stringify(out));
  assertEquals(unescape(out), RC.CTRL_OUT);
  assertNotMatch(refLine([RC.CTRL_REF]), /[\u0001\u000B\u0085\u009B]/);
});

Deno.test("E19 book.typ: references param, its chapter between Acknowledgments and About, hanging indent, smaller text", () => {
  const typ = Deno.readTextFileSync(new URL("../js/format/book.typ", import.meta.url));
  assertStringIncludes(typ, "references: (),");
  const ack = typ.indexOf("chapter(title: [Acknowledgments]"), refs = typ.indexOf("chapter(title: [References]"), about = typ.indexOf("chapter(title: [About the author]");
  assert(ack > 0 && refs > ack && about > refs, `order ${ack} ${refs} ${about}`);
  const block = typ.slice(typ.indexOf("if references.len() > 0"), about);
  assertStringIncludes(block, 'chapter(title: [References], plain: "References", toc: [References], recto: about-recto,');
  assertStringIncludes(block, "hanging-indent: 0.25in");
  assertStringIncludes(block, "first-line-indent: 0pt");
  assertStringIncludes(block, "justify: false");
  // STOP 2b (Claude chat Q3): no hyphenation inside References only; the body elsewhere keeps it.
  assertStringIncludes(block, "set text(size: 0.92em, hyphenate: false)");
  assertStringIncludes(typ, 'set text(font: st.body, size: st.size * sc, lang: "en", hyphenate: true)', "the body keeps hyphenation");
  assertEquals((block.match(/hyphenate/g) || []).length, 1, "one hyphenate rule in the References block");
});

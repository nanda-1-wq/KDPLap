// deno test --allow-read tests/publish-rules.test.js   (from the repo root)
// v3 stage 2, Part 2: the rules of 11 Publish (js/publish-rules.js). No DOM, no network.
// The words come from designs 98, 98b and 98c; 98c wins where it differs. "in the design" below
// reads the design files themselves, so a word that moves away from them fails here.
import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import "../js/title-checks.js";
import "../js/metadata-rules.js";
import "../js/word-diff.js";
import { K } from "./lib/cover-load.js";
import "../js/shared/zip.js";
import "../js/shared/md-grammar.js";
import "../js/format/epub.js";
import "../js/publish-rules.js";

const P = globalThis.kdpPublishRules, R = globalThis.kdpMetadataRules;
const read = (p) => Deno.readTextFileSync(new URL(`../${p}`, import.meta.url));
// The designs as plain words: tags out, the entities they use read.
const DESIGN = ["98-11-publish", "98b-11-publish-states", "98c-11-publish-states-2"]
  .map((f) => read(`design/screens/${f}.html`).replace(/<style>[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, "").replace(/<\/?(?:b|br)>/g, "").replace(/<[^>]*>/g, "\n").replace(/&amp;/g, "&")).join("\n");
const inDesign = (...words) => words.forEach((w) => assert(DESIGN.includes(w), `not in 98, 98b or 98c: ${w}`));

const TITLE = "Micro Study Habits for Busy Adult Learners", SUB = "Ten-minute routines that fit a full workday", PEN = "Adnan Haroun";
const SEC = "a0000000-0000-4000-8000-000000000034";
const HTML = "<p><b>Study in ten minutes a day.</b><br>You want to learn &amp; rest.</p><ul><li>Build a routine</li><li>Remember <i>more</i></li></ul>";

/** The book of design 98: ready, with every file current and the cover right. */
function ready(change) {
  const words = { title: TITLE, subtitle: SUB, pen_name: PEN };
  const snapshot = { ...words, trim: "6x9", paper: "white", page_count: 48, layout: "stack", rev: 7 };
  const record = (id, more) => ({ id, created_at: "2025-06-15T12:00:00+00:00", settings_key: "k", snapshot: { ...snapshot }, ...more });
  const layer = (id, src, text) => ({ id, type: "text", src, text, x: 900, y: 100 + id * 60, w: 300, size: 20, color: "#000000" });
  const d = {
    book: { id: "b1", status: "in_progress", completed_at: null, outline_approved_at: "2025-01-01T00:00:00Z", book_metadata: { locked_at: "2025-06-20T00:00:00Z" } },
    metadata: {
      book: { id: "b1", ...words, series_name: null, series_number: null, pen_name_id: "p1" },
      metadata: {
        author_first: "Adnan", author_last: "Haroun", language: "en", edition: null, contributors: [], description: HTML, unsourced: [],
        keywords: ["study habits for adults", "learning while working full time", "time management for students", "adult education study skills", "how to focus when studying", "k six", "k seven"],
        categories: ["Books › Education & Teaching › Studying & Workbooks › Study Skills", "Books › Self-Help › Time Management"],
        explicit: false, age_min: null, age_max: null, rights: "own",
        ai_used: "yes", ai_text: "some_extensive", ai_images: "none", ai_translations: "none", ai_tools: "Claude (Anthropic), inside NicheInk",
        isbn_choice: "kdp", locked_at: "2025-06-20T00:00:00Z", needs_review: false, review_reasons: [],
      },
      print: { trim: "6x9", paper: "white", isbn: null, pdf: { pages: 48, created_at: "2025-06-15T12:00:00+00:00", current: true } },
      ai: {}, missing: [], now: "2026-01-03T10:00:00+00:00",
    },
    format: {
      book: { title: TITLE, trim: "6x9" }, changed: false, epub_changed: false, now: "2026-01-03T10:00:00+00:00",
      last_pdf: { id: "e1", created_at: "2025-06-15T12:00:00+00:00", page_count: 48 }, last_epub: { id: "e2", created_at: "2024-06-15T12:00:00+00:00", page_count: null },
    },
    cover: {
      fmt: { trim: "6x9", pages: 48, paper: "white" },
      design: { fmt: { trim: "6x9", pages: 48, paper: "white" }, bg: "#FFFFFF", rev: 7, layers: [layer(1, "title", TITLE), layer(2, "subtitle", SUB), layer(3, "pen", PEN)] },
      last: { print: record("c1", { page_count: 48, width_in: 12.358, height_in: 9.25, spine_in: 0.108 }), image: null, kindle: record("c2") },
    },
    marks: { pdf_current: true, print_at: "2025-06-15T12:00:00Z", print_changed: false, kindle_at: "2025-06-15T12:00:00Z", kindle_changed: false },
    qc: {
      data: { chapters: [1, 2, 3].map((n) => ({
        id: `ch${n}`, kind: "chapter", title: `Chapter title ${n}`, needs_review: false,
        sections: [1, 2, 3, 4].map((i) => ({ id: n === 3 && i === 4 ? SEC : `s${n}${i}`, title: n === 3 && i === 4 ? "Use the tools you have" : `S ${n}.${i}`, status: "final", needs_review: false, version: { id: `v${n}${i}`, content: "Words." } })),
      })) },
      dismissed: [],
    },
    qcItems: [],
  };
  if (change) change(d, d.metadata.metadata);
  return d;
}
const link = { g: 7, rule: "web_link", key: `${SEC}|ab12`, section_id: SEC, version_id: "v34", message: "A web link in print text. Paperback readers cannot click it.", quote: "https://example.com" };
const rows = (d) => P.kitRows(d).flatMap((c) => c.rows);
const row = (d, id) => rows(d).find((r) => r.id === id);
const find = (d, id) => P.notes(d).find((n) => n.id === id);
const stalePdf = (d) => { d.format.changed = true; d.metadata.print.pdf.current = false; d.cover.fmt.pages = null; d.marks.pdf_current = false; d.marks.print_changed = true; d.marks.kindle_changed = true; };
const staleCover = (d) => { d.marks.print_changed = true; d.marks.kindle_changed = true; d.cover.last.print.snapshot.subtitle = "Old"; d.cover.last.kindle.snapshot.subtitle = "Old"; };
const noEbook = (d) => { d.format.last_epub = null; d.format.epub_changed = null; d.cover.last.kindle = null; d.marks.kindle_at = null; d.marks.kindle_changed = null; };

// ── exports ──
Deno.test("the exports are frozen and there are 8 functions", () => {
  assert(Object.isFrozen(P));
  assertEquals(Object.keys(P), ["kitRows", "notes", "banner", "finishRefusal", "zipPlan", "metadataSheet", "check11", "zipMoved"]);
  assertThrows(() => { "use strict"; P.notes = null; }, TypeError);
});

// ── 1. kitRows ──
Deno.test("kitRows: 3 cards, the rows in KDP order, labels word for word (98, 98c)", () => {
  const cards = P.kitRows(ready());
  assertEquals(cards.map((c) => c.title), ["Paperback details · KDP page 1", "Paperback content · KDP page 2", "Pricing · KDP page 3"]);
  assertEquals(cards.map((c) => c.from), ["From 10 Metadata", "From 08, 09 and 10", null]);
  assertEquals(cards[0].rows.map((r) => r.label), ["Language", "Book title", "Subtitle", "Series", "Edition number", "Author · first name", "Author · last name", "Contributors", "Description",
    "Publishing rights", "Sexually explicit", "Reading age", "Category 1", "Category 2", "Category 3", "Keyword 1", "Keyword 2", "Keyword 3", "Keyword 4", "Keyword 5", "Keyword 6", "Keyword 7", "Publication date", "Release date"]);
  assertEquals(cards[1].rows.map((r) => r.label), ["ISBN", "Ink and paper", "Trim size", "Bleed", "Cover finish", "Manuscript", "Book cover", "AI-generated content", "AI content · text", "AI content · images", "AI content · translations", "AI tools used"]);
  assertEquals(cards[2].rows.map((r) => r.label), ["Price"]);
  inDesign(...cards.flatMap((c) => [c.title, c.from, c.hint, c.foot, ...c.rows.map((r) => r.label)]).filter(Boolean));
  const ids = rows(ready()).map((r) => r.id);
  assertEquals(new Set(ids).size, ids.length);
});

Deno.test("kitRows: the values and the kinds of design 98", () => {
  const d = ready();
  const is = (id, value, kind) => assertEquals([row(d, id).value, row(d, id).kind], [value, kind], id);
  is("language", "English", "copy");
  is("title", TITLE, "copy"); is("subtitle", SUB, "copy");
  is("author_first", "Adnan", "copy"); is("author_last", "Haroun", "copy");
  is("rights", "I own the copyright and I hold the publishing rights", "pick"); is("explicit", "No", "pick");
  is("category1", "Study Skills", "copy"); is("category2", "Time Management", "copy"); is("keyword1", "study habits for adults", "copy");
  is("publication_date", "Leave it blank for a first publication", "pick"); is("release_date", "Release now, or choose a later date on KDP", "pick");
  is("isbn", "Get a free KDP ISBN", "pick"); is("ink", "Black and white on white paper", "pick"); is("trim", "6 × 9 in", "pick"); is("bleed", "No bleed", "pick"); is("finish", "You choose matte or glossy", "pick");
  is("manuscript", "Print PDF, 48 pages", "upload"); is("cover", "Print cover PDF, 12.358 × 9.25 in", "upload");
  is("ai_used", "Yes", "pick"); is("ai_images", "None", "pick"); is("ai_translations", "None", "pick"); is("ai_tools", "Claude (Anthropic), inside NicheInk", "copy");
  is("price", "You set your list price on KDP", "pick");
  // Not the words of 98 ("Some sections, edited a lot"): KDP's own answer, as in 10.
  is("ai_text", R.wordsFor(R.AI_TEXT, "some_extensive"), "pick");
  inDesign(...["language", "rights", "publication_date", "release_date", "isbn", "ink", "trim", "bleed", "finish", "manuscript", "cover", "ai_tools", "price"].map((id) => row(d, id).value));
  for (const r of rows(d)) assert(["copy", "pick", "upload"].includes(r.kind), r.id);
});

Deno.test("kitRows: the line under a value, the link to 08 and the copy text", () => {
  const d = ready();
  assertEquals(row(d, "title").sub, "Locked in 10 Metadata");
  assertEquals(row(d, "subtitle").sub, "Locked in 10 Metadata");
  assertEquals(row(d, "category1").sub, "Books › Education & Teaching › Studying & Workbooks › Study Skills. Paste it in KDP’s category search.");
  assertEquals(row(d, "category2").sub, "Books › Self-Help › Time Management");
  inDesign(row(d, "title").sub, row(d, "category1").sub, row(d, "category2").sub);
  assertEquals(row(d, "isbn").link, { label: "Open 08", step: 8 });
  for (const r of rows(d)) assertEquals(r.copy, r.kind === "copy" && !r.empty ? (r.id === "description" ? r.copy : r.value) : "", r.id);
  assertEquals(row(ready((x, m) => { m.locked_at = null; }), "title").sub, undefined);
  assertEquals(row(ready((x, m) => { m.categories = ["Yoga"]; }), "category1").sub, "Paste it in KDP’s category search.");
});

Deno.test("kitRows: an Upload row shows the name of the file in the zip, only while the file is current (Part 6)", () => {
  const d = ready(), name = (x, id) => P.zipPlan(x).files.find((f) => f.id === id).name;
  assertEquals([row(d, "manuscript").sub, row(d, "cover").sub], [name(d, "pdf"), name(d, "cover")]);
  assertEquals(row(d, "manuscript").sub, "micro-study-habits-for-busy-adult-learners-print-6x9.pdf");
  assertEquals(row(ready(staleCover), "cover").sub, undefined);
  assertEquals(row(ready(stalePdf), "manuscript").sub, undefined);
  assertEquals(row(ready((x) => { x.format.last_pdf = null; }), "manuscript").sub, undefined);
  assertEquals(P.metadataSheet(d).includes(row(d, "manuscript").sub), false);   // the sheet keeps its words
});

Deno.test("kitRows: the description is clean HTML plus plain text", () => {
  const r = row(ready(), "description");
  assertEquals(r.html, HTML);
  assertEquals(r.copy, "Study in ten minutes a day.\nYou want to learn & rest.\n\n• Build a routine\n• Remember more");
  assertEquals(r.value, r.copy);
  assertEquals(r.sub, `${HTML.length} characters. Copy keeps bold, italic and lists for KDP’s editor.`);
  inDesign(" characters. Copy keeps bold, italic and lists for KDP’s editor.");
  const of = (html) => row(ready((x, m) => { m.description = html; }), "description");
  assertEquals(of(`<p>${"a".repeat(1233)}</p>`).sub, "1,240 characters. Copy keeps bold, italic and lists for KDP’s editor.");
  assertEquals(of("<p>One</p><p>Two</p><h4>Head</h4><ol><li>a<ul><li>b</li></ul></li><li>c</li></ol><p>End</p>").copy, "One\n\nTwo\n\nHead\n\n1. a\n  • b\n2. c\n\nEnd");
  assertEquals(of("plain &lt;b&gt; &amp;lt;").copy, "plain <b> &lt;");
  const bad = of('<p onclick="x()">Hi<script>alert(1)</script><img src=x onerror=alert(1)> there</p>');
  assertEquals([bad.html, bad.copy], ["<p>Hi there</p>", "Hi there"]);
  for (const html of ["", "<p></p>", "  ", "<script>x</script>"]) assertEquals([of(html).value, of(html).empty, of(html).copy, of(html).html], ["Empty", true, "", ""], html);
});

Deno.test("kitRows: an optional row with no value reads as in 98; with 10 not finished every one reads Empty (98c)", () => {
  const none = (d, m) => { m.keywords = []; m.categories = ["Books › A"]; };
  const words = { series: "None", edition: "None", contributors: "None", age: "Not set (optional)", category2: "Not chosen (optional)", category3: "Not chosen (optional)", keyword6: "Empty", keyword7: "Empty" };
  const done = ready(none);
  for (const [id, w] of Object.entries(words)) assertEquals([row(done, id).value, row(done, id).empty, row(done, id).copy], [w, true, ""], id);
  inDesign(...Object.values(words));
  const open = ready((d, m) => { none(d, m); m.locked_at = null; });
  for (const id of Object.keys(words)) assertEquals(row(open, id).value, "Empty", id);
});

Deno.test("kitRows: a book where 10 was never opened reads Empty everywhere it has no value", () => {
  const d = ready((x) => { x.metadata.metadata = null; x.metadata.book = { id: "b1" }; x.metadata.print = {}; x.format = {}; x.cover = { last: {} }; x.marks = null; x.metadata.missing = ["title"]; });
  for (const r of rows(d)) {
    if (["publication_date", "release_date", "price", "bleed", "finish", "ink"].includes(r.id)) continue;
    assertEquals([r.value, r.empty], ["Empty", true], r.id);
  }
  // no data at all: no crash
  assertEquals(P.kitRows({}).length, 3);
  assertEquals(P.kitRows(null).length, 3);
});

Deno.test("kitRows: series, contributors, reading age, ISBN and the AI answers when they have a value", () => {
  const d = ready((x, m) => {
    x.metadata.book.series_name = "Ten Minutes"; x.metadata.book.series_number = 2; m.edition = "2nd";
    m.contributors = [{ role: "editor", first: "Jane", last: "Doe" }, { role: "translator", first: "", last: "Li" }];
    m.age_min = 0; m.age_max = 12; m.isbn_choice = "own"; x.metadata.print.isbn = "9781234567897"; x.metadata.print.paper = "cream"; x.metadata.print.trim = "5.5x8.5";
  });
  assertEquals([row(d, "series").value, row(d, "series").copy], ["Ten Minutes, book 2", "Ten Minutes"]);
  assertEquals(row(d, "edition").copy, "2nd");
  assertEquals([row(d, "contributors").value, row(d, "contributors").copy], ["Jane Doe (Editor), Li (Translator)", "Jane Doe, Li"]);
  assertEquals([row(d, "age").value, row(d, "age").kind], ["0 to 12", "pick"]);
  assertEquals([row(d, "isbn").value, row(d, "isbn").kind, row(d, "isbn").copy], ["Use my own ISBN: 9781234567897", "copy", "9781234567897"]);
  assertEquals(row(d, "ink").value, "Black and white on cream paper");
  assertEquals(row(d, "trim").value, "5.5 × 8.5 in");
  const age = (min, max) => row(ready((x, m) => { m.age_min = min; m.age_max = max; }), "age").value;
  assertEquals([age(8, null), age(null, 12), age(18, 18)], ["From 8", "Up to 12", "18 to 18"]);
  assertEquals(row(ready((x, m) => { m.explicit = true; }), "explicit").value, "Yes");
  assertEquals(row(ready((x, m) => { m.isbn_choice = "own"; }), "isbn").value, "Use my own ISBN");
});

Deno.test("kitRows: AI used No means None for all, though older answers are still in the row", () => {
  const d = ready((x, m) => { m.ai_used = "no"; });   // ai_text is still some_extensive, ai_tools still Claude
  for (const id of ["ai_text", "ai_images", "ai_translations", "ai_tools"]) assertEquals(row(d, id).value, "None", id);
  assertEquals([row(d, "ai_tools").empty, row(d, "ai_tools").copy], [true, ""]);
  assertEquals(row(ready((x, m) => { m.ai_used = null; }), "ai_text").value, "Empty");
});

Deno.test("kitRows and the sheet: KDP's yes or no question comes before the AI rows (STOP 2, answer 4)", () => {
  const of = (used) => { const d = ready((x, m) => { m.ai_used = used; }), r = row(d, "ai_used"); return [r.label, r.value, r.kind, r.copy, r.empty, P.metadataSheet(d).split("\n").filter((l) => l.startsWith("AI-generated content: "))]; };
  assertEquals(of("yes"), ["AI-generated content", "Yes", "pick", "", false, ["AI-generated content: Yes (Pick on KDP)"]]);
  assertEquals(of("no"), ["AI-generated content", "No", "pick", "", false, ["AI-generated content: No (Pick on KDP)"]]);
  for (const x of [null, undefined, "<b>maybe</b>"]) assertEquals(of(x), ["AI-generated content", "Empty", "pick", "", true, ["AI-generated content: Empty"]]);
});

// ── 2. notes ──
Deno.test("notes: a ready book has none", () => assertEquals(P.notes(ready()), []));

Deno.test("notes: 10 not finished (98c), from missing and never from a lock alone", () => {
  const d = ready((x, m) => { m.locked_at = null; m.categories = []; m.ai_used = null; x.metadata.missing = ["categories", "ai_used"]; });
  const n = find(d, "metadata");
  assertEquals(n, { id: "metadata", row: null, level: "error", title: "10 Metadata is not finished", text: "Finish it in 10 first. Still needed there: Categories, AI-generated content.", short: "10 Metadata is not finished", links: [{ label: "Open 10 Metadata", step: 10 }] });
  inDesign(n.title, n.text, n.links[0].label);
  // everything answered, Finish not pressed
  assertEquals(find(ready((x, m) => { m.locked_at = null; }), "metadata").text, "Finish it in 10 first.");
  // locked, then a keyword became too long: finish_metadata would still answer []
  const late = find(ready((x, m) => { m.keywords[0] = "k".repeat(60); x.metadata.missing = ["keyword_long"]; }), "metadata");
  assertEquals(late.text, "Finish it in 10 first. Still needed there: Keywords.");
  // two codes of one row: its name once
  assertEquals(find(ready((x, m) => { m.locked_at = null; m.explicit = null; m.rights = null; x.metadata.missing = ["explicit", "rights"]; }), "metadata").text, "Finish it in 10 first. Still needed there: Audience and rights.");
  // a code this file does not know (a newer database): still an error
  assertEquals(find(ready((x) => { x.metadata.missing = ["new_code"]; }), "metadata").text, "Finish it in 10 first.");
  assertEquals(find(ready((x) => { x.metadata.metadata = null; x.metadata.missing = ["description_empty"]; }), "metadata").text, "Finish it in 10 first. Still needed there: Description.");
});

Deno.test("notes: a red problem in 10 after the lock counts as 10 not finished (STOP 2, answer 2)", () => {
  // Locked, and the server's missing list is empty: SQL cannot see any of these (0042).
  const red = {
    "Description": [(m) => { m.description = "<p>Study 🎉 today</p>"; }, (m) => { m.description = "<p>Call 555-123-4567</p>"; }],
    "Keywords": [(m) => { m.keywords[0] = "best seller study book"; }, (m) => { m.keywords[2] = "kindle unlimited study"; }],
    "Categories": [(m) => { m.categories[1] = "c".repeat(251); }],
  };
  for (const [label, changes] of Object.entries(red)) {
    for (const f of changes) {
      const d = ready((x, m) => f(m)), list = P.notes(d);
      assertEquals(list.map((n) => [n.id, n.level, n.text]), [["metadata", "error", `Finish it in 10 first. Still needed there: ${label}.`]]);
      assertEquals(P.finishRefusal(d), [{ code: "metadata", text: "10 Metadata is not finished", link: { label: "Open in 10", step: 10 } }]);
      const b = P.banner(list);
      assertEquals([b.level, b.title, b.button], ["error", "10 Metadata is not finished", { label: "Open 10 Metadata", step: 10 }]);
      assertEquals(row(d, "series").value, "Empty");   // as every 10 that is not finished (98c)
    }
  }
  // Every red row is named, in the order of 10's list, next to what the server misses, each once.
  const all = ready((x, m) => { red.Keywords[0](m); red.Description[0](m); m.isbn_choice = null; x.metadata.missing = ["isbn_choice"]; });
  assertEquals(find(all, "metadata").text, "Finish it in 10 first. Still needed there: Description, Keywords, Print details and ISBN.");
  // Before the lock too: 10 does not let the author finish with a red row.
  assertEquals(find(ready((x, m) => { m.locked_at = null; red.Description[0](m); }), "metadata").text, "Finish it in 10 first. Still needed there: Description.");
  // Amber never blocks: 10 finishes with it.
  const amber = ready((x, m) => { m.ai_text = "none"; m.ai_images = "few_minimal"; x.metadata.ai = { sections: 4, sections_ai: 4 }; });
  assertEquals(R.readyRows(amber.metadata).find((r) => r.code === "ai").level, "amber");
  assertEquals(P.notes(amber), []);
});

Deno.test("notes: the web link under Manuscript, with Open in 06 and Mark as OK", () => {
  const n = find(ready((x) => { x.qcItems = [link, { rule: "emoji", key: "k" }]; }), `web_link:${link.key}`);
  assertEquals(n, {
    id: `web_link:${link.key}`, row: "manuscript", level: "note",
    text: "3.4 Use the tools you have: a web link in print text. Paperback readers can’t click it.",
    links: [{ label: "Open in 06", step: 6, section: SEC }],
    ok: { label: "Mark as OK", sectionId: SEC, rule: "web_link", issueKey: link.key, text: "3.4 Use the tools you have · A web link in print text. Paperback readers cannot click it." },
  });
  inDesign(": a web link in print text. Paperback readers can’t click it.", "Open in 06", "Mark as OK");
  // marked as OK, here or in 07
  assertEquals(P.notes(ready((x) => { x.qcItems = [link]; x.qc.dismissed = [{ rule: "web_link", issue_key: link.key }]; })), []);
  // the same key under another rule is another issue
  assertEquals(P.notes(ready((x) => { x.qcItems = [link]; x.qc.dismissed = [{ rule: "emoji", issue_key: link.key }]; })).length, 1);
  const intro = ready((x) => { x.qc.data.chapters.unshift({ id: "in", kind: "intro", sections: [{ id: "i1", title: "Start", status: "final", version: { content: "x" } }] }); x.qcItems = [link, { ...link, key: "i1|c", section_id: "i1" }]; });
  assertEquals(P.notes(intro).map((x) => x.text.split(":")[0]), ["3.4 Use the tools you have", "Introduction"]);
  const long = find(ready((x) => { x.qc.data.chapters[2].sections[3].title = "t".repeat(400); x.qcItems = [link]; }), `web_link:${link.key}`);
  assertEquals([...long.ok.text].length, 300);   // qc_dismissed.label
});

Deno.test("notes: a match problem shows both texts with the words that differ, and only Open 09 Cover (98b, 98c)", () => {
  const cover = (src, text) => ready((d) => { d.cover.design.layers.find((l) => l.src === src).text = text; });
  const n = find(cover("subtitle", "Ten-minute routines that fit a full work day"), "match:subtitle");
  assertEquals(n, {
    id: "match:subtitle", row: "cover", level: "error",
    text: "KDP asks for the subtitle to match the cover word for word, spaces included.", short: "The subtitle on the cover does not match 10 Metadata",
    links: [{ label: "Open 09 Cover", step: 9 }],
    sides: [
      { label: "10 Metadata", parts: [{ text: "Ten-minute routines that fit a full", differs: false }, { text: "workday", differs: true }] },
      { label: "Cover", parts: [{ text: "Ten-minute routines that fit a full", differs: false }, { text: "work day", differs: true }] },
    ],
  });
  inDesign(n.text, n.links[0].label, "10 Metadata", "Cover");
  assertEquals(P.notes(cover("title", "Other")).map((x) => x.id), ["match:title"]);
  assertEquals(P.notes(cover("pen", "A. Haroun")).map((x) => [x.id, x.text]), [["match:pen", "KDP asks for the pen name to match the cover word for word, spaces included."]]);
  // as C1b in 09: case, line breaks and runs of spaces are the same words
  assertEquals(P.notes(cover("subtitle", "TEN-MINUTE  routines\nthat fit a full workday")), []);
  // case alone is never marked as a difference
  const caps = find(cover("subtitle", "TEN-MINUTE ROUTINES THAT FIT A FULL WORK DAY"), "match:subtitle");
  assertEquals(caps.sides[1].parts, [{ text: "TEN-MINUTE ROUTINES THAT FIT A FULL", differs: false }, { text: "WORK DAY", differs: true }]);
  // a title over two layers
  assertEquals(P.notes(ready((d) => { const L = d.cover.design.layers; L[0].text = "Micro Study Habits"; L.push({ ...L[0], id: 9, src: "titlerest", text: "for Busy Adult Learners" }); })), []);
  // the book has no subtitle and the cover still shows one
  const gone = find(ready((d) => { d.metadata.book.subtitle = null; }), "match:subtitle");
  assertEquals(gone.sides.map((s) => s.parts), [[], [{ text: SUB, differs: true }]]);
  // a hidden layer is not on the cover; no design, nothing to compare
  assertEquals(P.notes(ready((d) => { Object.assign(d.cover.design.layers[1], { hidden: true, text: "x" }); })), []);
  assertEquals(P.notes(ready((d) => { d.cover.design = null; })), []);
});

Deno.test("notes: the spine words are a match problem too, by 09's own check (STOP 2, answer 3)", () => {
  const spine = (text, change) => ready((d) => {
    const L = d.cover.design.layers;
    L.push({ ...L[0], id: 8, src: "spine", text });
    if (change) change(d, L);
  });
  const n = find(spine(`${TITLE}    A. Haroun`), "match:spine");
  assertEquals(n, {
    id: "match:spine", row: "cover", level: "error",
    text: "KDP asks for the words on the spine to match the title and the pen name word for word, spaces included.",
    short: "The spine words on the cover do not match 10 Metadata",
    links: [{ label: "Open 09 Cover", step: 9 }],
    sides: [
      { label: "10 Metadata", parts: [{ text: TITLE, differs: false }, { text: "Adnan", differs: true }, { text: "Haroun", differs: false }] },
      { label: "Cover", parts: [{ text: TITLE, differs: false }, { text: "A.", differs: true }, { text: "Haroun", differs: false }] },
    ],
  });
  assertEquals(P.finishRefusal(spine("Other")), [{ code: "match:spine", text: "The spine words on the cover do not match 10 Metadata", link: { label: "Open in 09", step: 9 } }]);
  // right as 09 writes it (4 spaces, any case), or not on the cover at all
  assertEquals(P.notes(spine(K.layouts.spineText({ title: TITLE, pen: PEN }).toUpperCase())), []);
  assertEquals(P.notes(spine("Other", (d, L) => { L.at(-1).hidden = true; })), []);
  // after the other three; the pen name renamed touches both places
  assertEquals(P.notes(spine("Other", (d, L) => { L[0].text = L[1].text = L[2].text = "x"; })).map((x) => x.id), ["match:title", "match:subtitle", "match:pen", "match:spine"]);
  assertEquals(P.notes(spine(`${TITLE}    ${PEN}`, (d) => { d.metadata.book.pen_name = "New Name"; })).map((x) => x.id), ["match:pen", "match:spine"]);
  // no pen name in the book: no "null" in the words
  assertEquals(find(spine(`${TITLE} X`, (d, L) => { d.metadata.book.pen_name = null; L.splice(2, 1); }), "match:spine").sides[0].parts, [{ text: TITLE, differs: false }]);
});

Deno.test("notes: numbers with no source (98c), only while they are in the text", () => {
  const of = (unsourced, text) => find(ready((d, m) => { m.unsourced = unsourced; m.description = `<p>${text}</p>`; }), "unsourced");
  const two = of(["40", "3", "77"], "40% more in 3 weeks");
  assertEquals(two, { id: "unsourced", row: "description", level: "note", text: "2 numbers in the description have no source: “40”, “3”. Check them in 10 before you paste.", links: [{ label: "Open 10 Metadata", step: 10 }] });
  inDesign("2 numbers in the description have no source: ", ". Check them in 10 before you paste. ", "Open 10 Metadata");
  assertEquals(of(["40"], "40% more").text, "1 number in the description has no source: “40”. Check it in 10 before you paste.");
  assertEquals(of(["40"], "nothing here"), undefined);
});

Deno.test("notes: empty keyword boxes (98)", () => {
  const n = find(ready((d, m) => { m.keywords = [...m.keywords.slice(0, 5), " "]; }), "keywords");
  assertEquals(n, { id: "keywords", row: "keyword7", level: "note", text: "5 of 7 boxes filled. Empty boxes are allowed, but more phrases help readers find the book.", links: [{ label: "Open 10", step: 10 }] });
  inDesign(n.text, n.links[0].label);
});

Deno.test("notes: a missing or out-of-date Print PDF or cover is an error, the EPUB and the Kindle JPG a note", () => {
  assertEquals(P.notes(ready((d) => { staleCover(d); })).map((n) => [n.id, n.row, n.level]), [["cover", "cover", "error"], ["kindle", "kindle", "note"]]);
  const cover = find(ready(staleCover), "cover");
  assertEquals(cover.text, "The subtitle changed after the cover was exported. The cover on KDP would not match the listing.");
  assertEquals(cover.links, [{ label: "Export the cover again", step: 9 }]);
  inDesign(cover.text, cover.links[0].label);
  assertEquals(P.notes(ready(stalePdf)).map((n) => [n.id, n.row, n.level]), [["pdf", "manuscript", "error"], ["cover", "cover", "error"], ["kindle", "kindle", "note"]]);
  // the cover did not change: its spine waits for the page count
  assertEquals(find(ready(stalePdf), "cover").text, "The Print PDF is not current. Export it in 08 first, because the spine needs the page count.");
  const none = ready((d) => { noEbook(d); d.format.last_pdf = null; d.format.changed = null; d.metadata.print.pdf = null; d.cover.last.print = null; d.marks = null; });
  assertEquals(P.notes(none).map((n) => [n.id, n.level]), [["pdf", "error"], ["cover", "error"], ["epub", "note"], ["kindle", "note"]]);
  assertEquals(P.notes(none).map((n) => n.links[0].step), [8, 9, 8, 9]);
  assertEquals(find(none, "epub").text, "Not exported · optional");
  // a mark that is missing is never read as "current"
  assertEquals(find(ready((d) => { d.marks = null; }), "cover").level, "error");
  assertEquals(find(ready((d) => { d.format.changed = null; }), "pdf").level, "error");
});

Deno.test("notes: what changed since the cover was exported", () => {
  const why = (f) => find(ready((d) => { d.marks.print_changed = true; f(d.cover.last.print.snapshot, d); }), "cover").text;
  assertEquals(why((s) => { s.title = "x"; s.subtitle = null; }), "The title and the subtitle changed after the cover was exported. The cover on KDP would not match the listing.");
  assertEquals(why((s) => { s.title = s.subtitle = s.pen_name = "x"; }), "The title, the subtitle and the pen name changed after the cover was exported. The cover on KDP would not match the listing.");
  assertEquals(why((s) => { s.trim = "5x8"; }), "The trim size changed after the cover was exported. The cover on KDP would not match your book.");
  assertEquals(why((s) => { s.paper = "cream"; }), "The paper changed after the cover was exported. The cover on KDP would not match your book.");
  assertEquals(why((s) => { s.page_count = 50; }), "The page count changed after the cover was exported. The cover on KDP would not match your book.");
  assertEquals(why((s) => { s.rev = 3; }), "The design changed after the cover was exported. The cover on KDP would not match your book.");
  assertEquals(why((s, d) => { d.cover.last.print.snapshot = null; }), "The book changed after the cover was exported. The cover on KDP would not match your book.");
});

// ── 3. banner ──
Deno.test("banner: Ready, Ready with N notes, Not ready (98, 98b, 98c)", () => {
  assertEquals(P.banner([], "10:42"), { level: "ok", title: "Ready to upload", text: "Your 4 book files match 10 Metadata and KDP’s rules · 10:42", button: null, count: "" });
  const note = { level: "note", text: "x", links: [] };
  assertEquals(P.banner([note, note], "10:42"), { level: "note", title: "Ready to upload, with 2 notes", text: "Checked your files and 10 Metadata · 10:42 · Notes show under their rows and never block.", button: { label: "Run again", step: null }, count: "" });
  assertEquals(P.banner([note], "10:42").title, "Ready to upload, with 1 note");
  const blocked = P.banner(P.notes(ready(staleCover)), "10:42");
  assertEquals(blocked, { level: "error", title: "Not ready to upload", text: "The subtitle changed after the cover was exported. The cover on KDP would not match the listing.", button: { label: "Export the cover again", step: 9 }, count: "Not done yet: 1 error" });
  const t = (s) => s.replace("10:42", "[time]");
  inDesign("Ready to upload", "Ready to upload, with 2 notes", blocked.title, blocked.text, blocked.button.label, blocked.count, "Run again", t(P.banner([], "10:42").text), t(P.banner([note], "10:42").text));
  assertEquals(P.banner(P.notes(ready(stalePdf))).count, "Not done yet: 2 errors");
  assertEquals(P.banner([]).text, "Your 4 book files match 10 Metadata and KDP’s rules");   // no time yet
});

Deno.test("banner: 10 not finished has its own title and button (98c)", () => {
  const b = P.banner(P.notes(ready((d, m) => { m.locked_at = null; m.categories = []; m.ai_used = null; d.metadata.missing = ["categories", "ai_used"]; staleCover(d); })));
  assertEquals([b.title, b.text, b.button, b.count], ["10 Metadata is not finished", "Finish it in 10 first. Still needed there: Categories, AI-generated content.", { label: "Open 10 Metadata", step: 10 }, "Not done yet: 2 errors"]);
});

// ── 4. finishRefusal ──
Deno.test("finishRefusal: nothing for a ready book; notes never refuse", () => {
  assertEquals(P.finishRefusal(ready()), []);
  assertEquals(P.finishRefusal(ready((d, m) => { noEbook(d); m.keywords = []; d.qcItems = [link]; m.unsourced = ["2"]; m.description = "<p>2 ways</p>"; })), []);
});

Deno.test("finishRefusal: the fixed order, each with its Open target", () => {
  const d = ready((x, m) => {
    m.locked_at = null; stalePdf(x); x.cover.last.print = null; x.cover.design.layers[1].text = "Other"; x.book.outline_approved_at = null;
    const ch = x.qc.data.chapters;
    ch[2].sections[1].status = "draft"; ch[0].sections[0].version = null; ch[1].sections[0].version.content = " \n"; ch[1].sections[1].needs_review = true;
    ch.push({ id: "ch4", kind: "chapter", needs_review: true, sections: [] });
  });
  assertEquals(P.finishRefusal(d).map((r) => [r.text, r.link.label, r.link.step]), [
    ["10 Metadata is not finished", "Open in 10", 10],
    ["The Print PDF is out of date", "Open in 08", 8],
    ["The print cover PDF is not exported", "Open in 09", 9],
    ["The subtitle on the cover does not match 10 Metadata", "Open in 09", 9],
    ["The outline is not approved", "Open in 05", 5],
    ["Section 3.2 is not Final", "Open in 06", 6],
    ["Section 1.1 has no text", "Open in 06", 6],
    ["Section 2.1 has no text", "Open in 06", 6],
    ["Section 2.2 needs review", "Open in 06", 6],
    ["Chapter 4 needs review", "Open in 05", 5],
  ]);
  inDesign("Section 3.2 is not Final", "Open in 06", "Chapter 4 needs review", "Open in 05");
  assertEquals(P.finishRefusal(d)[5].link.section, "s32");
  assertEquals(P.finishRefusal(d)[9].link.chapter, "ch4");
});

Deno.test("finishRefusal: each reason alone", () => {
  const only = (f) => P.finishRefusal(ready(f)).map((r) => r.text);
  assertEquals(only((d, m) => { m.locked_at = null; }), ["10 Metadata is not finished"]);
  assertEquals(only((d) => { d.format.last_pdf = null; }), ["The Print PDF is not exported"]);
  assertEquals(only(staleCover), ["The print cover PDF is out of date"]);
  assertEquals(only((d) => { d.book.outline_approved_at = null; }), ["The outline is not approved"]);
  assertEquals(only((d) => { d.qc.data.chapters = []; }), ["The book has no sections yet"]);
  assertEquals(only((d) => { d.qc = null; }), ["The book has no sections yet"]);   // not read: never "ready"
  assertEquals(only((d) => { d.qc.data.chapters.unshift({ id: "i", kind: "intro", needs_review: true, sections: [{ id: "i1", status: "draft", version: { content: "x" } }] }); }), ["Introduction is not Final", "Introduction needs review"]);
});

Deno.test("finishRefusal: the reason order is the order of complete_book() (0026)", () => {
  const sql = read("supabase/migrations/0026_book_complete_words.sql");
  const raised = [...sql.slice(sql.indexOf("function public.complete_book"), sql.indexOf("comment on function public.complete_book")).matchAll(/raise exception '(\w+)'/g)].map((m) => m[1]);
  assertEquals(raised, ["outline_not_approved", "book_empty", "section_not_final", "section_no_text", "needs_review"]);
  const d = ready((x) => { x.book.outline_approved_at = null; const s = x.qc.data.chapters[0].sections; s[0].needs_review = true; s[1].version = null; s[2].status = "draft"; });
  assertEquals(P.finishRefusal(d).map((r) => r.code), raised.filter((c) => c !== "book_empty"));
});

Deno.test("finishRefusal: the server refused (Part 7), its own reason only when the read shows none of complete_book()'s", () => {
  const says = (message, details) => ({ code: "P0001", message, details });
  const left = (d, refused) => P.finishRefusal(d, refused).map((r) => [r.code, r.text, r.link.label]);
  // The read after it shows the reason: every section by name, and the server's count is not repeated.
  const draft = ready((d) => { const s = d.qc.data.chapters[2].sections; s[1].status = "draft"; s[2].status = "reviewed"; });
  assertEquals(left(draft, says("section_not_final", "2 sections are not Final.")), [["section_not_final", "Section 3.2 is not Final", "Open in 06"], ["section_not_final", "Section 3.3 is not Final", "Open in 06"]]);
  // A newer read wins over an older reason.
  assertEquals(left(draft, says("outline_not_approved", "Approve the outline in 05 first.")).map((r) => r[0]), ["section_not_final", "section_not_final"]);
  // The read failed, or shows nothing: the server's words, in its step. Every reason of 0026.
  for (const [code, details, step] of [
    ["outline_not_approved", "Approve the outline in 05 first.", "05"], ["book_empty", "The book has no sections yet.", "05"],
    ["section_not_final", "1 section is not Final.", "06"], ["section_no_text", "2 sections have no text.", "06"],
    ["needs_review", "1 section needs review.", "06"], ["needs_review", "Approve the outline in 05 to clear the chapter marks.", "05"],
  ]) assertEquals(left(ready(), says(code, details)), [[code, details.slice(0, -1), `Open in ${step}`]]);
  // 11's own errors come first, and do not hide it. A reason without words is never an empty line.
  assertEquals(left(ready(staleCover), says("section_not_final", "1 section is not Final.")).map((r) => r[1]), ["The print cover PDF is out of date", "1 section is not Final"]);
  assertEquals(left(ready(), says("new_rule", null)), [["new_rule", "The book is not ready yet", "Open in 06"]]);
  assertEquals(P.finishRefusal(ready(), null), []);
});

Deno.test("finishRefusal: a book completed in 06 keeps its own rule, the 11 reasons still count", () => {
  const d = ready((x, m) => { x.book.status = "completed"; x.qc = null; m.locked_at = null; });
  assertEquals(P.finishRefusal(d).map((r) => r.text), ["10 Metadata is not finished"]);
});

// ── 5. zipPlan ──
Deno.test("zipPlan: all 5 files, their names and the button", () => {
  const z = P.zipPlan(ready());
  assertEquals([z.ready, z.button, z.wait], [true, "Download 5 files (.zip)", ""]);
  assertEquals(z.files.map((f) => f.id), ["pdf", "cover", "epub", "kindle", "sheet"]);
  assertEquals(z.files.map((f) => f.label), ["Print PDF", "Print cover PDF", "EPUB", "Kindle cover JPG", "Metadata sheet"]);
  const slug = "micro-study-habits-for-busy-adult-learners";
  assertEquals(z.files.map((f) => f.name), [`${slug}-print-6x9.pdf`, `${slug}_6x9_48p_white_cover.pdf`, `${slug}-ebook.epub`, `${slug}_6x9_48p_white_kindle.jpg`, `${slug}-metadata.txt`]);
  assertEquals(z.name, `${slug}-kdp-files.zip`);
  assertEquals(new Set(z.files.map((f) => f.name)).size, 5);   // kdpZip.make refuses a name used twice
  assertEquals(z.files.map((f) => f.text), ["Current · 48 pages", "Current · 12.358 × 9.25 in", "Current", "Current · 1600 × 2560 px", "Made from 10 when you download"]);
  assertEquals(z.files.map((f) => f.optional), [false, false, true, true, false]);
  assert(z.files.every((f) => f.inZip && f.state === "current" && f.link === null));
  inDesign(...z.files.map((f) => f.label), "Current · 48 pages", "Made from 10 when you download");
});

Deno.test("zipPlan: no EPUB and no Kindle JPG gives 3 files", () => {
  const z = P.zipPlan(ready(noEbook));
  assertEquals([z.ready, z.button, z.files.filter((f) => f.inZip).map((f) => f.id)], [true, "Download 3 files (.zip)", ["pdf", "cover", "sheet"]]);
  assertEquals(z.files.filter((f) => !f.inZip).map((f) => [f.text, f.link, f.name]), [["Not exported · optional", { label: "Open 08", step: 8 }, null], ["Not exported · optional", { label: "Open 09", step: 9 }, null]]);
  inDesign(z.button, "Not exported · optional", "Open 08", "Open 09");
  // exported, then out of date: they stay out too
  const old = P.zipPlan(ready((d) => { d.format.epub_changed = true; d.marks.kindle_changed = true; d.cover.last.kindle.snapshot.subtitle = "Old"; }));
  assertEquals([old.ready, old.button], [true, "Download 3 files (.zip)"]);
  assertEquals(old.files.slice(2, 4).map((f) => f.text), ["Out of date: the book or a setting in 08 changed · optional", "Out of date: the subtitle changed · optional"]);
});

Deno.test("zipPlan: the board of 98c, a cover out of date and no eBook", () => {
  const z = P.zipPlan(ready((d) => { staleCover(d); noEbook(d); }));
  assertEquals([z.ready, z.button, z.wait], [false, "Download 3 files (.zip)", "Export the cover again in 09, then download."]);
  assertEquals([z.files[1].text, z.files[1].link], ["Out of date: the subtitle changed", { label: "Open 09 Cover", step: 9 }]);
  inDesign(z.button, z.wait, z.files[1].text, z.files[1].link.label);
  // the fix order: the Print PDF first
  assertEquals(P.zipPlan(ready(stalePdf)).wait, "Export the Print PDF again in 08, then download.");
  assertEquals(P.zipPlan(ready((d) => { d.format.last_pdf = null; stalePdf(d); })).wait, "Export the Print PDF in 08, then download.");
  assertEquals(P.zipPlan(ready((d) => { d.cover.last.print = null; })).wait, "Export the cover in 09, then download.");
  assertEquals(P.zipPlan(ready(stalePdf)).files.slice(0, 2).map((f) => f.name), [null, null]);
});

Deno.test("zipPlan: the year trap. The copyright year is the year of each export record, never today's", () => {
  // Exported in 2025 (the EPUB in 2024), downloaded on Jan 3, 2026.
  assertEquals(P.zipPlan(ready()).files.map((f) => f.year), [2025, null, 2024, null, null]);
  const RealDate = globalThis.Date;
  try {
    globalThis.Date = class extends RealDate { constructor(...a) { if (!a.length) throw new Error("today was read"); super(...a); } static now() { throw new Error("today was read"); } };
    assertEquals(P.zipPlan(ready()).files[0].year, 2025);
    P.metadataSheet(ready()); P.notes(ready()); P.kitRows(ready());
  } finally { globalThis.Date = RealDate; }
  // the year of the computer's clock zone, as 08 prints it (yearOf, js/format-export.js)
  const edge = "2025-12-31T23:30:00+00:00";
  assertEquals(P.zipPlan(ready((d) => { d.format.last_pdf.created_at = edge; })).files[0].year, new Date(edge).getFullYear());
  assertEquals(P.zipPlan(ready((d) => { d.format.last_pdf = null; })).files[0].year, null);
});

// ── zipMoved (Part 6): two reads of the same book ──
Deno.test("zipMoved: nothing moved, also when only what the zip does not use did", () => {
  const keys = (d) => { d.format.key = "k"; d.format.epub_key = "e"; d.cover.key = "c"; };
  const a = ready(keys);
  assertEquals(P.zipMoved(a, ready(keys)), null);
  assertEquals(P.zipMoved(a, ready((d) => { keys(d); d.format.now = "later"; d.metadata.now = "later"; d.qc.dismissed = [{ rule: "web_link", issue_key: "x" }]; d.cover.design.rev = 8; d.metadata.metadata.updated_at = "later"; })), null);
  // a file that is not in the zip may move: an EPUB made meanwhile is simply not in this zip
  assertEquals(P.zipMoved(ready((d) => { keys(d); noEbook(d); }), ready((d) => { keys(d); d.cover.last.kindle = null; d.marks.kindle_changed = null; })), null);
});

Deno.test("zipMoved: names the file that moved and where to open it (98c)", () => {
  const keys = (d) => { d.format.key = "k"; d.format.epub_key = "e"; d.cover.key = "c"; };
  const a = ready(keys), moved = (change) => P.zipMoved(a, ready((d, m) => { keys(d); change(d, m); }));
  // exported again meanwhile, current again: the same words as 98c. One design makes both covers, so it is said once.
  const cover = moved((d) => { d.cover.key = "c9"; d.cover.last.print.id = "c8"; d.cover.last.kindle.id = "c9"; });
  assertEquals(cover, { text: "The cover changed during the download, so we stopped. Try again for files that match.", links: [{ label: "Open 09 Cover", step: 9 }] });
  inDesign(cover.text);
  // changed and not exported again: Try again would not help, so it says what does
  assertEquals(moved(staleCover).text, "The cover changed during the download, so we stopped. Export the cover again in 09, then download.");
  assertEquals(moved((d) => { d.format.key = "k2"; d.format.changed = true; }), { text: "The Print PDF changed during the download, so we stopped. Export the Print PDF again in 08, then download.", links: [{ label: "Open 08 Format", step: 8 }] });
  assertEquals(moved((d) => { d.format.epub_key = "e2"; d.format.epub_changed = true; }), { text: "The EPUB changed during the download, so we stopped. Try again for files that match.", links: [{ label: "Open 08 Format", step: 8 }] });
  assertEquals(moved((d) => { d.cover.last.kindle.id = "x"; }).text, "The Kindle cover changed during the download, so we stopped. Try again for files that match.");
  assertEquals(moved((d, m) => { m.keywords[0] = "new words"; }), { text: "10 Metadata changed during the download, so we stopped. Try again for files that match.", links: [{ label: "Open 10 Metadata", step: 10 }] });
  // a key alone is enough: the same record and state, other text
  assert(moved((d) => { d.format.key = "k2"; }) && moved((d) => { d.cover.key = "c2"; }) && moved((d) => { d.format.last_pdf.id = "e9"; }));
  // more than one, in the order to fix them
  const all = moved((d, m) => { stalePdf(d); d.format.epub_changed = true; m.rights = "public_domain"; });
  assertEquals(all.text, "The Print PDF, the cover, the EPUB and 10 Metadata changed during the download, so we stopped. Export the Print PDF again in 08, then download.");
  assertEquals(all.links.map((l) => l.step), [8, 9, 10]);
});

// ── 6. metadataSheet ──
Deno.test("metadataSheet: every row in KDP order, one field per line", () => {
  const d = ready((x, m) => { m.unsourced = ["2"]; m.description = "<p>2 ways</p><ul><li>One</li></ul>"; m.keywords = m.keywords.slice(0, 5); x.metadata.print.isbn = null; });
  assertEquals(P.metadataSheet(d), `Paperback details · KDP page 1

Language: English
Book title: ${TITLE}
Subtitle: ${SUB}
Series: None
Edition number: None
Author · first name: Adnan
Author · last name: Haroun
Contributors: None
Description:
2 ways

• One

Publishing rights: I own the copyright and I hold the publishing rights (Pick on KDP)
Sexually explicit: No (Pick on KDP)
Reading age: Not set (optional)
Category 1: Books › Education & Teaching › Studying & Workbooks › Study Skills
Category 2: Books › Self-Help › Time Management
Category 3: Not chosen (optional)
Keyword 1: study habits for adults
Keyword 2: learning while working full time
Keyword 3: time management for students
Keyword 4: adult education study skills
Keyword 5: how to focus when studying
Keyword 6: Empty
Keyword 7: Empty
Publication date: Leave it blank for a first publication (Pick on KDP)
Release date: Release now, or choose a later date on KDP (Pick on KDP)

Paperback content · KDP page 2

ISBN: Get a free KDP ISBN (Pick on KDP)
Ink and paper: Black and white on white paper (Pick on KDP)
Trim size: 6 × 9 in (Pick on KDP)
Bleed: No bleed (Pick on KDP)
Cover finish: You choose matte or glossy (Pick on KDP)
Manuscript: Print PDF, 48 pages (Upload)
Book cover: Print cover PDF, 12.358 × 9.25 in (Upload)
AI-generated content: Yes (Pick on KDP)
AI content · text: Some sections, with extensive editing (Pick on KDP)
AI content · images: None (Pick on KDP)
AI content · translations: None (Pick on KDP)
AI tools used: Claude (Anthropic), inside NicheInk

Pricing · KDP page 3

Price: You set your list price on KDP (Pick on KDP)
`);
});

Deno.test("metadataSheet: the no source list is a note on screen, never in the file", () => {
  const d = ready((x, m) => { m.unsourced = ["40", "987654"]; m.description = "<p>40% more</p>"; });
  assertEquals(P.notes(d).map((n) => n.id), ["unsourced"]);
  assert(!/no source|987654|Verify|“40”/.test(P.metadataSheet(d)));
  // the author's own text stays as it is: the sheet is what they paste
  assert(P.metadataSheet(d).includes("\n40% more\n"));
});

// ── hostile values ──
const CTRL = Array.from({ length: 32 }, (_, i) => String.fromCharCode(i)).join("");
const LINE_ENDS = String.fromCharCode(0x2028, 0x2029);
const BAD = `<script>alert(1)</script>${CTRL}${LINE_ENDS}${String.fromCharCode(0x7f, 0x85)}"'&amp;${"x".repeat(10000)}`;
const CONTROLS = new RegExp(`[${LINE_ENDS}]|\\p{Cc}`, "u");   // Cc: U+0000 to U+001F and U+007F to U+009F
/** Every string of the object becomes hostile, at any depth; keys stay. */
const poison = (v) => (typeof v === "string" ? BAD : Array.isArray(v) ? v.map(poison) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, poison(x)])) : v);

Deno.test("hostile: a bad value in every field of kitRows stays one line of text, and nothing is cut", () => {
  const d = ready((x, m) => { x.metadata.book.series_name = "s"; x.metadata.book.series_number = 1; m.edition = "e"; m.contributors = [{ role: "editor", first: "a", last: "b" }]; x.metadata.print.isbn = "1"; });
  d.metadata.book = poison(d.metadata.book); d.metadata.metadata = poison(d.metadata.metadata); d.metadata.print = poison(d.metadata.print);
  for (const r of rows(d)) {
    for (const k of ["value", "copy", "sub", "path"]) {
      const s = String(r[k] ?? "");
      assert(!CONTROLS.test(r.id === "description" ? s.replaceAll("\n", "") : s), `${r.id}.${k} has a control character`);
    }
  }
  for (const id of ["title", "subtitle", "series", "edition", "author_first", "author_last", "category1", "category2", "keyword1", "keyword7"]) {
    const full = row(d, id).path || row(d, id).copy;   // a category: ">" is between its levels, and Copy gives the last one
    assert(full.includes("x".repeat(10000)) && row(d, id).copy.includes("x".repeat(10000)), `${id} was cut`);
    assert(full.startsWith("<script>alert(1)</script> "), `${id}: text stays text, the screen escapes it`);
  }
  // codes the app does not know are not shown as answers
  for (const id of ["language", "rights", "isbn"]) assert(!row(d, id).value.includes("<script>") || id === "isbn", id);
  const desc = row(d, "description");
  assert(!/<(?!\/?(?:p|br|b|i|h4|ul|ol|li)>)/.test(desc.html), desc.html.slice(0, 80));
  assert(!desc.html.includes("alert(1)") && !desc.copy.includes("alert(1)"));
  assert(desc.copy.includes("x".repeat(10000)));
});

Deno.test("hostile: each field of metadataSheet keeps its own single line", () => {
  // 10 is open in both: a hostile keyword is a red row, and then the optional rows read "Empty", not "None".
  const sheet = (f) => P.metadataSheet(ready((d, m) => { m.locked_at = null; if (f) f(d, m); }));
  const clean = sheet().split("\n");
  const fields = {
    "Book title": (d) => { d.metadata.book.title = BAD; }, "Subtitle": (d) => { d.metadata.book.subtitle = BAD; }, "Series": (d) => { d.metadata.book.series_name = BAD; },
    "Edition number": (d, m) => { m.edition = BAD; }, "Author · first name": (d, m) => { m.author_first = BAD; }, "Author · last name": (d, m) => { m.author_last = BAD; },
    "Contributors": (d, m) => { m.contributors = [{ role: "editor", first: BAD, last: BAD }]; }, "Category 2": (d, m) => { m.categories[1] = BAD; }, "Keyword 3": (d, m) => { m.keywords[2] = BAD; },
    "AI tools used": (d, m) => { m.ai_tools = BAD; }, "ISBN": (d) => { d.metadata.print.isbn = BAD; }, "Trim size": (d) => { d.metadata.print.trim = BAD; },
  };
  for (const [label, f] of Object.entries(fields)) {
    const lines = sheet(f).split("\n");
    assertEquals(lines.length, clean.length, label);
    assertEquals(lines.filter((l, i) => l !== clean[i]).length, 1, label);
    const mine = lines.find((l) => l.startsWith(`${label}: `));
    assert(mine.includes("x".repeat(label === "Trim size" ? 9999 : 10000)) && !CONTROLS.test(mine), label);   // trimText writes the first x as ×
  }
  // a title that tries to write a second field
  assert(sheet((d) => { d.metadata.book.title = "A\r\nPrice: 1"; }).includes("\nBook title: A Price: 1\n"));
  const desc = sheet((d, m) => { m.description = BAD; });
  assert(!CONTROLS.test(desc.replaceAll("\n", "")) && !desc.includes("<script>") && desc.includes("x".repeat(10000)));
});

Deno.test("hostile: the notes and the file names are safe too, and 10,000 characters stay fast", () => {
  const d = ready((x) => { x.metadata.book.title = BAD; x.qc.data.chapters[2].sections[3].title = BAD; x.qcItems = [link]; });
  const t = performance.now(), notes = P.notes(d);
  assert(performance.now() - t < 500);
  for (const n of notes) assert(!CONTROLS.test(JSON.stringify([n.text, n.sides, n.ok && n.ok.text])), n.id);
  for (const f of P.zipPlan(d).files) assert(/^[a-z0-9._-]{1,140}$/.test(f.name), f.name);
  assert(P.zipPlan(ready((x) => { x.metadata.book.title = null; })).files[0].name.startsWith("book-print-"));
});

// ── 7. check11 ──
Deno.test("check11: only a completed book with 10 locked", () => {
  const on = { status: "completed", book_metadata: { locked_at: "2026-01-01T00:00:00Z" } };
  assertEquals(P.check11(on), true);
  assertEquals(P.check11({ ...on, book_metadata: [on.book_metadata] }), true);   // a list, as some reads give it
  for (const b of [null, undefined, {}, { ...on, status: "in_progress" }, { ...on, book_metadata: null }, { ...on, book_metadata: [] }, { ...on, book_metadata: { locked_at: null } }]) assertEquals(P.check11(b), false);
});

// ── the owner's change of Dec 16 ──
Deno.test("nothing mentions the ASIN or Published", () => {
  const every = [ready(), ready(noEbook), ready(stalePdf), ready(staleCover), ready((d, m) => { m.locked_at = null; d.qcItems = [link]; d.metadata.missing = ["categories"]; })];
  const out = JSON.stringify(every.map((d) => [P.kitRows(d), P.notes(d), P.banner(P.notes(d), "1"), P.finishRefusal(d), P.zipPlan(d), P.metadataSheet(d)]));
  for (const s of [out, read("js/publish-rules.js")]) assert(!/\bASIN\b|\bPublished\b/i.test(s));
});

Deno.test("pure: no DOM, no network, no clock, and the data is not changed", () => {
  const code = read("js/publish-rules.js").replace(/\/\*[\s\S]*?\*\//g, "");
  assert(!/\bdocument\b|\bfetch\b|\blocalStorage\b|\bkdp\.|Date\.now|new Date\(\)/.test(code));
  const d = ready((x) => { x.qcItems = [link]; }), before = JSON.stringify(d);
  P.kitRows(d); P.banner(P.notes(d)); P.finishRefusal(d); P.zipPlan(d); P.metadataSheet(d); P.check11(d.book); P.zipMoved(d, d);
  assertEquals(JSON.stringify(d), before);
  assert(K.checks.run);   // 09's own check is the one that is used
});

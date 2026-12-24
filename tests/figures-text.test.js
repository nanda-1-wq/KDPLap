// deno test --allow-read tests/figures-text.test.js   (from the repo root)
// v4 Create image, Part 2: a figure line in the files that read a section's text.
// The editor's Markdown (js/markdown-lite.js), the word count (js/word-budget.js), the
// sentences (js/sentences.js), 06's checks (js/text-checks.js) and 07's (js/qc-rules.js).
// The format itself is tested in tests/figures.test.js.
import { assert, assertEquals } from "jsr:@std/assert@1";
import "../js/shared/figures.js";
import "../js/markdown-lite.js";
import "../js/word-budget.js";
import "../js/sentences.js";
import "../js/text-checks.js";
import "../js/export-rules.js";
import "../js/shared/md-grammar.js";
import "../js/export-build.js";
import "../js/section-check-key.js";
import "../js/qc-promise-key.js";
import "../js/qc-lists.js";
import "../js/qc-glyphs.js";
import "../js/qc-rules.js";
import "../js/format-rules.js";
import { selectionInText } from "../supabase/functions/generate/lib/section_improve.ts";
import { mdWords } from "../supabase/functions/generate/lib/section_write.ts";
import { GOOD, LABELS, rawOf, types, UNREADABLE } from "./fixtures/figure-cases.js";
import { BOOKS, book, chapter, section } from "./fixtures/qc-books.js";

const F = globalThis.kdpFigures, M = globalThis.kdpMarkdown, W = globalThis.kdpWords, S = globalThis.kdpSentences;
const T = globalThis.kdpTextChecks, Q = globalThis.kdpQcRules;
const read = (p) => Deno.readTextFileSync(new URL(`../${p}`, import.meta.url));
const WORDS = JSON.parse(read("tests/fixtures/figure-words.json"));
const FIG = F.encode(GOOD, "a");                 // caption "Two moves"
const HAND = F.encode({ ...GOOD, type: "cycle", caption: "A loop" }, "m");
const BROKEN = rawOf({ ...GOOD, v: 2 });
const CANT = "This figure can't be shown";

/* ── A small DOM: the fields the code reads, and a reader for our own HTML ── */

const t = (text) => ({ nodeType: 3, nodeName: "#text", nodeValue: text, childNodes: [] });
const el = (tag, ...children) => ({ nodeType: 1, nodeName: tag.toUpperCase(), childNodes: children.map((c) => (typeof c === "string" ? t(c) : c)) });
const attr = (n, attrs) => { n.attrs = attrs; n.getAttribute = (k) => (k in attrs ? attrs[k] : null); return n; };
const fig = (token, ...kids) => attr(el("div", ...(kids.length ? kids : ["Two moves"])), { "data-fig": token });
const link = (n, parent = null) => { n.parentNode = parent; for (const k of n.childNodes) link(k, n); return n; };
const root = (...children) => link(el("div", ...children));
const plain = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
function readHtml(html) {
  const top = el("div");
  const stack = [top];
  for (const m of html.matchAll(/<(\/?)(\w+)((?:\s+[\w-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g)) {
    const cur = stack[stack.length - 1];
    if (m[5]) { cur.childNodes.push(t(plain(m[5]))); continue; }
    if (m[1]) { stack.pop(); continue; }
    const n = el(m[2]);
    if (m[3]) attr(n, Object.fromEntries([...m[3].matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1], plain(a[2])])));
    cur.childNodes.push(n);
    if (m[2] !== "br" && !m[4]) stack.push(n);
  }
  assertEquals(stack.length, 1, "every tag is closed");
  return link(top);
}
const textNodes = (n, out = []) => { if (n.nodeType === 3) out.push(n); else n.childNodes.forEach((k) => textNodes(k, out)); return out; };
const figures = (n, out = []) => { if (n.attrs && n.attrs["data-fig"]) out.push(n); n.childNodes.forEach((k) => figures(k, out)); return out; };
const isUnit = (n) => { for (let x = n; x; x = x.parentNode) if (x.attrs && (x.attrs["data-fig"] || x.attrs["data-flag"])) return true; return false; };
/** Markdown → the editor → Markdown, both ways of reading it. */
function trip(md) {
  const tree = readHtml(M.toHtml(md));
  const out = M.fromDom(tree);
  assertEquals(M.fromDomMap(tree).md, out, md);
  return out;
}

/* ── markdown-lite.js ── */

Deno.test("editor: a figure is a block of its own that holds only its token, and no word of the figure", () => {
  assertEquals(M.toHtml(`Sit tall.\n\n${FIG}\n\nThen lift.`),
    `<p>Sit tall.</p><div class="md-figure" contenteditable="false" data-fig="${FIG}"></div><p>Then lift.</p>`);
  assertEquals(M.toHtml(BROKEN), `<div class="md-figure" contenteditable="false" data-fig="${BROKEN}"></div>`);
  // Without blank lines around it too, as SQL counts it.
  assertEquals(M.toHtml(`Sit tall.\n${FIG}\nThen lift.`), M.toHtml(`Sit tall.\n\n${FIG}\n\nThen lift.`));
  assertEquals(M.parse(`- one\n${FIG}\n- two`).map((b) => b.figure || b.type), ["ul", FIG, "ul"]);
  // What SQL does not count is text, as before.
  for (const c of WORDS.not_figures) assertEquals(M.toHtml(c.text).includes("data-fig"), false, c.name);
  for (const c of WORDS.figures) assertEquals(figures(readHtml(M.toHtml(c.text))).length, c.figures, c.name);
});

Deno.test("outside the editor (the Generate box, a kept text): a line with the caption, and no token", () => {
  const words = (md) => M.toHtml(md, { figures: "words" });
  assertEquals(words(`Sit tall.\n\n${FIG}\n\nThen lift.`), '<p>Sit tall.</p><p class="md-figure-words">Figure · Two moves</p><p>Then lift.</p>');
  // No caption yet: the name of its type. One we cannot read says so.
  assertEquals(words(F.encode({ ...GOOD, caption: "" }, "m")), '<p class="md-figure-words">Figure · Steps</p>');
  assertEquals(words(BROKEN), '<p class="md-figure-words">Figure · This figure can&#39;t be shown</p>');
  // A text with no figure is the same both ways.
  for (const c of WORDS.not_figures) assertEquals(words(c.text), M.toHtml(c.text), c.name);
  for (const [name, tok] of UNREADABLE) assertEquals(words(tok), words(BROKEN), name);
});

Deno.test("editor: the token comes back byte for byte: all 11 types in 7 scripts, and every token we cannot read", () => {
  const tokens = [...Object.values(LABELS).flatMap((l) => Object.values(types(l)).map((f, i) => F.encode(f, i % 2 ? "a" : "m"))), ...UNREADABLE.map((u) => u[1])];
  assert(tokens.length === 77 + UNREADABLE.length && tokens.every(Boolean));
  for (const tok of tokens) {
    assertEquals(trip(tok), tok);
    const md = `## Head\n\nSit **tall**.\n\n${tok}\n\n- one\n- two\n\n${tok}\n\n1. go\n\nEnd. [Verify: no source]`;
    assertEquals(trip(md), md);
  }
});

Deno.test("editor: nothing in a token reaches the HTML unescaped", () => {
  const bad = ["<img src=x onerror=alert(1)>", "\"></div><script>alert(1)</script>", "' onclick='x", "</div><b>x</b>", "&lt;b&gt;", "**b** [Verify: no source]", "{{figure:a.x}}"];
  for (const caption of bad) {
    const tok = F.encode({ ...GOOD, caption, items: [caption, caption], alt: caption }, "a");
    const html = M.toHtml(`Sit.\n\n${tok}\n\nLift.`);
    assertEquals([...html.matchAll(/<\/?(\w+)/g)].map((m) => m[1]), ["p", "p", "div", "div", "p", "p"], caption);
    // In the editor no word of the figure at all; outside it the caption, every sign of it as text.
    assertEquals(textNodes(figures(readHtml(html))[0]), []);
    assertEquals(trip(tok), tok);
    const read = M.toHtml(`Sit.\n\n${tok}\n\nLift.`, { figures: "words" });
    assertEquals([...read.matchAll(/<\/?(\w+)/g)].map((m) => m[1]), ["p", "p", "p", "p", "p", "p"], caption);
    assertEquals(textNodes(readHtml(read).childNodes[1]).map((n) => n.nodeValue).join(""), `Figure · ${caption}`);
  }
  for (const [name, tok] of UNREADABLE) assertEquals(M.toHtml(tok).replace(tok, ""), '<div class="md-figure" contenteditable="false" data-fig=""></div>', name);
});

Deno.test("editor: normalize puts a blank line on each side of a figure, once is enough, and changes no other text", () => {
  const rows = [
    [`A\n${FIG}\nB`, `A\n\n${FIG}\n\nB`], [`A\n\n\n  ${FIG}\t \n\n\n\nB`, `A\n\n${FIG}\n\nB`], [`${FIG}`, FIG], [`\n\n ${FIG} \n`, FIG],
    [`${FIG}\n${HAND}`, `${FIG}\n\n${HAND}`], [`- one\n${FIG}\n- two`, `- one\n\n${FIG}\n\n- two`], [`\u2003${FIG}\nB`, `${FIG}\n\nB`],
  ];
  for (const [md, want] of rows) assertEquals([M.normalize(md), M.normalize(want)], [want, want], JSON.stringify(md));
  for (const c of WORDS.not_figures.filter((x) => !/\r/.test(x.text))) assertEquals(M.normalize(c.text), c.text.replace(/\u00a0/g, " ").replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim(), c.name);
  for (const c of WORDS.figures) assertEquals(F.count(M.normalize(c.text)), c.figures, c.name);
});

Deno.test("editor: a figure moved into other markup is never lost, and never glued to words", () => {
  const rows = [
    [root(el("p", "Sit ", fig(FIG), " lift")), `Sit\n\n${FIG}\n\nlift`],
    [root(el("p", el("b", "Sit ", fig(FIG), " lift"))), `**Sit**\n\n${FIG}\n\n**lift**`],
    [root("Sit", fig(FIG), "lift"), `Sit\n\n${FIG}\n\nlift`],
    [root(el("div", el("div", fig(FIG)))), FIG],
    [root(el("h2", "Head", fig(FIG))), `## Head\n\n${FIG}`],
    [root(el("ul", el("li", "one", fig(FIG)), el("li", "two"))), `- one\n- two\n\n${FIG}`],
    [root(el("ul", el("li", fig(FIG)))), FIG],
    [root(el("ol", el("li", "one"), fig(FIG), el("li", "two", el("ul", el("li", "in", fig(HAND)))))), `1. one\n2. two\n3. in\n\n${FIG}\n\n${HAND}`],
    [root(fig(FIG), fig(HAND)), `${FIG}\n\n${HAND}`],
    // Whatever is inside the box (a drawing in Part 6) is not read.
    [root(fig(FIG, el("p", "x"), el("svg", "y"))), FIG],
    // An attribute that is not one whole token: the element is read as any other.
    [root(attr(el("div", "Typed"), { "data-fig": "{{figure:a.x}} <b>" })), "Typed"],
    [root(attr(el("div", "Typed"), { "data-fig": `${FIG}\n` })), "Typed"],
  ];
  for (const [tree, want] of rows) assertEquals([M.fromDom(tree), M.fromDomMap(tree).md], [want, want]);
});

Deno.test("offsets: text before and after a figure maps both ways, with several figures, next to lists and headings", () => {
  const texts = [
    `Sit tall.\n\n${FIG}\n\nThen lift.`, FIG, `${FIG}\n\nLift.`, `Sit.\n\n${BROKEN}`,
    `## Head one\n\n${FIG}\n\n## Head two\n\n- one\n- two\n\n${BROKEN}\n\n1. go\n2. stop\n\n${HAND}\n\n${FIG}\n\nEnd *now*, 2 \\* 3.\nNext line. [Verify: no source]`,
  ];
  for (const md of texts) {
    const tree = readHtml(M.toHtml(md));
    const map = M.fromDomMap(tree);
    assertEquals([map.md, map.map.length], [md, md.length]);
    let seen = 0;
    for (const n of textNodes(tree).filter((x) => !isUnit(x))) {
      for (let i = 0; i < n.nodeValue.length; i++, seen++) {
        const at = map.mdOffset(n, i), star = n.nodeValue[i] === "*";
        assertEquals(map.md[at], star ? "\\" : n.nodeValue[i]);
        assertEquals(map.domPoint(at, "start"), { node: n, offset: i });
        assertEquals(map.domPoint(at + (star ? 2 : 1), "end"), { node: n, offset: i + 1 });
      }
    }
    // Each figure is 1 position: before it, inside it and after it.
    const boxes = figures(tree), found = F.find(md);
    assertEquals(boxes.length, found.length);
    boxes.forEach((b, k) => {
      const f = found[k], i = tree.childNodes.indexOf(b);
      assertEquals(map.map.slice(f.start, f.end), Array(f.token.length).fill(map.map[f.start]));
      assertEquals(map.mdOffset(tree, i), f.start);
      assertEquals(map.domPoint(f.start, "start"), { node: tree, offset: i });
      assertEquals(map.domPoint(f.end, "end"), { node: tree, offset: i + 1 });
      assertEquals(map.domPoint(f.start + 20, "end"), { node: tree, offset: i + 1 });   // never a place inside the code
      const next = map.md.slice(f.end).search(/[^\n#\-0-9. ]/);
      assertEquals(map.mdOffset(tree, i + 1) >= f.end, true);
      assertEquals(map.mdOffset(b, 0), f.start);                                           // the element is empty: its start is before it
      const full = link(t("Two moves"), b);                                                // words that something put into it: after it
      b.childNodes.push(full);
      const again = M.fromDomMap(tree), inBox = again.mdOffset(full, 3);
      assertEquals([again.md, inBox], [md, again.mdOffset(tree, i + 1)]);
      b.childNodes.pop();
      if (next < 0) assertEquals(inBox, md.length);
    });
    if (md.length > FIG.length + 20) assert(seen > 10);
  }
});

Deno.test("editor: 100,000 characters with 5 large figures come back the same, and quickly", () => {
  const big = types((_, max) => "é👍".repeat(max / 2)).comparison;
  big.items = big.items.map((r) => r.map((_, i) => "é👍".repeat(i % 2 ? 22 : 23)));
  const tok = F.encode(big, "a");
  const n = Math.floor((100000 - 5 * tok.length - 20) / 6);
  const para = (k) => `${"Sit tall and breathe out slowly. ".repeat(k).slice(0, k - 1).trimEnd()}.`;
  let md = Array.from({ length: 11 }, (_, i) => (i % 2 ? tok : para(n - 3))).join("\n\n");
  md += "x".repeat(100000 - md.length);
  assertEquals([md.length, F.count(md)], [100000, 5]);
  const from = performance.now();
  assertEquals(trip(md) === md, true);
  assert(performance.now() - from < 2000);
  assertEquals(W.count(md), W.count(F.drop(md)));
});

Deno.test("old versions: a text with no figure gives the same HTML, text, words and findings as before (without figures.js)", () => {
  // Left out: a line that only normalize makes a figure line (\r or a no-break space becomes a line end or a space).
  // The editor never saves such a text, and what normalize gives is read as SQL reads it.
  const texts = [...WORDS.plain, ...WORDS.not_figures].map((c) => c.text).filter((x) => F.count(M.normalize(x)) === 0);
  assertEquals(WORDS.not_figures.filter((c) => F.count(M.normalize(c.text)) > 0).every((c) => /[\r\u00a0]/.test(c.text)), true);
  for (const f of ["qc-books.js", "export-g3-cases.js", "typst-cases.js", "epub-books.js", "part-cases.js"]) texts.push(read(`tests/fixtures/${f}`));
  for (const b of Object.values(BOOKS)) for (const c of b().data.chapters) for (const s of c.sections) if (s.version) texts.push(s.version.content);
  // The old files read the same global: with it gone they are today's code.
  const all = () => JSON.stringify(texts.map((x) => [M.toHtml(x), M.toPlain(x), M.normalize(x), W.count(x), T.ending(x), T.sentenceKeys(x), T.paragraphs(x), T.mark(x, ""), T.check(x, { target: 50 }), S.snap(x, 3, 40), S.context(x, 40, 90)]));
  const now = all();
  delete globalThis.kdpFigures;
  try { assertEquals(all() === now, true); } finally { globalThis.kdpFigures = F; }
  assert(texts.length > 60, String(texts.length));
});

Deno.test("Compare: a figure shows its caption and labels, one per line, never its code", () => {
  assertEquals(M.toPlain(`Sit.\n\n${FIG}\n\nLift.`), "Sit.\n\nTwo moves\nSit tall\nLift\n\nLift.");
  assertEquals(M.toPlain(BROKEN), CANT);
});

// js/export-build.js takes a block that is not h2 or p for a list, so a figure block stays a "p" with one more field.
Deno.test("files until Part 8: a figure block is a paragraph for the Word builder, so nothing breaks (it prints as its code)", () => {
  assertEquals(M.parse(`Sit.\n\n${FIG}\n\n- one`)[1], { type: "p", lines: [FIG], figure: FIG });
  const known = new Set(["h2", "p", "ul", "ol"]);
  for (const c of WORDS.figures) assertEquals(M.parse(c.text).every((b) => known.has(b.type) && (b.lines || b.items)), true, c.name);
});

/* ── word-budget.js ── */

Deno.test("words: every case of figure-words.json in the real browser counter", () => {
  for (const c of [...WORDS.plain, ...WORDS.not_figures, ...WORDS.figures]) assertEquals(W.count(c.text), c.words, c.name);
  for (const [name, tok] of UNREADABLE) assertEquals(W.count(`Sit tall.\n${tok}\nLift.`), 3, name);
});

Deno.test("words: the server's counter (mdWords, Part 4) and the browser's are one: a figure line is no words", () => {
  for (const c of [...WORDS.plain, ...WORDS.not_figures, ...WORDS.figures]) assertEquals([mdWords(c.text), W.count(c.text)], [c.words, c.words], c.name);
  for (const [name, tok] of UNREADABLE) assertEquals(mdWords(`Sit tall.\n${tok}\nLift.`), 3, name);
});

/* ── sentences.js ── */

Deno.test("sentences: a passage never starts, ends or counts on a figure", () => {
  const md = `Sit tall. Breathe out.\n\n${FIG}\n\nThen lift. Rest now.`;
  const at = (s) => md.indexOf(s);
  assertEquals(S.snap(md, at("Breathe"), at(FIG) + 40), { start: at("Breathe"), end: at("Breathe") + 12, text: "Breathe out.", sentences: 1 });
  assertEquals(S.snap(md, at(FIG) + 5, at("lift") + 1), { start: at("Then"), end: at("Then") + 10, text: "Then lift.", sentences: 1 });
  assertEquals(S.snap(md, at(FIG), at(FIG) + FIG.length), null);
  // Over it: the text is the stored text (Part 5 turns Improve off here), and the figure is no sentence.
  const over = S.snap(md, at("Breathe"), at("lift") + 1);
  assertEquals([over.text, over.sentences], [`Breathe out.\n\n${FIG}\n\nThen lift.`, 2]);
  assertEquals(S.countSentences(md), 4);
});

Deno.test("sentences: the text sent around a passage stops at a figure, and the server still finds the place", () => {
  const md = `One is first.\n\n${FIG}\n\nTwo is here. Three is picked. Four is after.\n\n${BROKEN}\n\nFive is last.`;
  const pick = (s) => S.context(md, md.indexOf(s), md.indexOf(s) + s.length);
  assertEquals(pick("Three is picked."), { before: "Two is here.", after: "Four is after." });
  assertEquals(pick("Two is here."), { before: "", after: "Three is picked. Four is after." });
  assertEquals(pick("One is first."), { before: "", after: "" });
  assertEquals(pick("Five is last."), { before: "", after: "" });
  for (const s of ["One is first.", "Two is here.", "Three is picked.", "Four is after.", "Five is last."]) {
    const c = pick(s);
    assertEquals([/figure:| {3}/.test(c.before + c.after), selectionInText([md], s, c.before, c.after)], [false, true], s);
  }
});

/* ── text-checks.js and qc-rules.js: the same findings with and without figures ── */

/** md with a figure put at every blank line (and at the edges), and where each old offset went. */
function withFigures(md) {
  const toks = [FIG, BROKEN, HAND, ...UNREADABLE.slice(0, 6).map((u) => u[1])];
  let out = `${FIG}\n\n`, k = 0;
  const moved = new Array(md.length + 1);
  for (let i = 0; i <= md.length; i++) {
    moved[i] = out.length;
    if (i === md.length) break;
    out += md[i];
    if (md[i] === "\n" && md[i - 1] === "\n" && md[i + 1] !== "\n") out += `${toks[k++ % toks.length]}\n\n`;
  }
  return { md: `${out}\n\n${BROKEN}`, moved, n: k + 2 };
}
const TEXTS = [
  "Sit tall. Studies show rolls cut pain by 40%. The section ends in the mid",
  "Keep your neck long.\n\nKeep your chin level.\n\nKeep your feet flat.\n\nKeep going, as the next chapter shows. [S3] Another source says so.",
  "## Head\n\n- one item\n- two item\n\nWalker says 37% of people wake early. [Verify: no source]\n\n1. See Chapter 9\n\nResearch shows it helps. As mentioned earlier, rest.",
  "Roll your shoulders back now. Roll your shoulders back again.\n\nThen roll your shoulders back.\n\nIt ends here:",
];
for (const b of [BOOKS.messy(), BOOKS.british(), BOOKS.half_written()]) for (const c of b.data.chapters) for (const s of c.sections) if (s.version) TEXTS.push(s.version.content);

Deno.test("06 checks: figures at every blank line and at both ends change no row, only the offsets", () => {
  for (const md of TEXTS) {
    const f = withFigures(md);
    assertEquals(F.count(f.md), f.n);
    const opts = { known: "", chapters: 3, target: 50, title: "Rolls", others: [{ label: "2.1", text: md }] };
    const move = (o) => JSON.parse(JSON.stringify(o), (k, v) => (k === "start" ? f.moved[v] : k === "end" ? f.moved[v - 1] + 1 : v));
    assertEquals(T.check(f.md, opts), move(T.check(md, opts)), md);
    assertEquals(T.sentenceKeys(f.md), move(T.sentenceKeys(md)));
    assertEquals(T.paragraphs(f.md), move(T.paragraphs(md)));
    assertEquals(T.ending(f.md), move(T.ending(md)));
    assertEquals(T.mark(f.md, "").flagged, T.mark(md, "").flagged);
    assertEquals(F.drop(T.mark(f.md, "").text), T.mark(md, "").text);
  }
});

Deno.test("06 checks: a figure at the end never says \"ends mid-sentence\"; one alone still counts as text", () => {
  for (const tok of [FIG, HAND, ...UNREADABLE.map((u) => u[1])]) {
    assertEquals(T.ending(`Sit tall.\n\n${tok}`), null);
    assertEquals(T.check(`Sit tall.\n\n${tok}`).rows, []);
  }
  assertEquals(T.ending(`It stops in the\n\n${FIG}`).text, "It stops in the");
  const only = T.check(FIG, { target: 100 });
  assertEquals([only.empty, only.warnings, only.rows.map((r) => [r.code, r.text])], [false, 0, [["words", "0 of 100 words"]]]);
  assertEquals(T.check(" \n ").empty, true);
});

Deno.test("07: figures in every section change no issue, only the offsets", () => {
  for (const name of ["clean", "messy", "british", "half_written", "tied", "mixed_words"]) {
    const a = BOOKS[name]();
    const b = structuredClone(a);
    const moved = new Map();
    for (const c of b.data.chapters) for (const s of c.sections) if (s.version) { const f = withFigures(s.version.content); s.version.content = f.md; moved.set(s.id, f.moved); }
    const ra = Q.run(a), rb = Q.run(b);
    const slim = (r, m) => r.items.map((x) => [x.g, x.rule, x.key, x.section_id, x.message, x.quote, x.start === null ? null : m ? m.get(x.section_id)[x.start] : x.start, x.end === null ? null : m ? m.get(x.section_id)[x.end - 1] + 1 : x.end]);
    assertEquals(slim(rb), slim(ra, moved), name);
    assert(ra.items.length > 0 || name === "clean", name);
  }
});

Deno.test("07: labels never make a finding: not a leftover, a long word, an emoji, a link or a missing character", () => {
  const toks = [...Object.values(types(LABELS.code)), ...Object.values(types(LABELS.emoji)), ...Object.values(types(LABELS.cjk))].map((f) => F.encode(f, "a"));
  const text = `Sit tall and breathe.\n\n${toks.join("\n\n")}\n\n${UNREADABLE.map((u) => u[1]).join("\n\n")}\n\nThen lift slowly.`;
  const rules = (md) => Q.run(book({ chapters: [chapter("Paths", [section(md)])] })).items.map((x) => x.rule);
  assertEquals(rules(text), rules("Sit tall and breathe.\n\nThen lift slowly."));
  // Inside a sentence it is no figure: 07 still calls it a leftover, as before.
  assertEquals(rules(`See ${FIG} here.`).includes("leftover"), true);
});

Deno.test("speed: large figures cost little: 60 of them in one section, in 06's checks and in 07", () => {
  const big = types((_, max) => "é👍".repeat(max / 2)).comparison;
  big.items = big.items.map((r) => r.map(() => "é👍".repeat(22)));
  const md = Array.from({ length: 60 }, (_, i) => `Sit tall and breathe out ${i}.\n\n${F.encode(big, "a")}`).join("\n\n");
  const time = (fn) => { const a = performance.now(); fn(); return performance.now() - a; };
  // Before the fix in qc-rules.js the label pattern alone took about 1.5 s here. The limits are wide: only a slow pattern goes over them.
  assert(time(() => T.check(md, { target: 50 })) < 300);
  assert(time(() => Q.run(book({ chapters: [chapter("Paths", [section(md)])] }))) < 500);
  // The pattern without its spaces is still the shared one.
  assert(T.SOURCE_LABEL.source.startsWith("[ \\t]*[[(]S"));
  const rows = (x) => Q.run(book({ chapters: [chapter("Paths", [section(x)])] })).items.map((i) => i.rule).sort();
  assertEquals(rows("The S12 word \t[S3] is (S1, S2) gone."), rows("The S12 word \t     is          gone.").concat("source_not_named", "source_not_named").sort());
});

/* ── The pages ── */

Deno.test("pages: figures.js is loaded before the files that use it, everywhere they are loaded", () => {
  const users = ["markdown-lite.js", "word-budget.js", "sentences.js", "text-checks.js", "qc-rules.js"];
  const pages = [];
  const walk = (dir) => { for (const e of Deno.readDirSync(new URL(`../${dir}`, import.meta.url))) e.isDirectory ? !/^(\.|node_modules)/.test(e.name) && walk(`${dir}/${e.name}`) : e.name.endsWith(".html") && pages.push(`${dir}/${e.name}`); };
  walk("app"); walk("tests/browser");
  const hit = [];
  for (const p of pages) {
    const src = [...read(p).matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
    const first = src.findIndex((s) => users.some((u) => s.endsWith(`/js/${u}`)));
    if (first < 0) continue;
    hit.push(p);
    const at = src.findIndex((s) => s.endsWith("/js/shared/figures.js"));
    assert(at >= 0 && at < first, `${p}: figures.js at ${at}, first use at ${first}`);
  }
  assertEquals(hit.sort(), ["app/book.html", "app/dashboard.html", "tests/browser/aplus/engine.html", "tests/browser/figures/figures.html", "tests/browser/format/engine.html"]);
});

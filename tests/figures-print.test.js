// deno test --allow-read tests/figures-print.test.js   (from the repo root)
// v4 Create image, Part 8a: the figures of a book for the Print PDF (js/figures/print.js), their place in main.typ
// (js/format/md2typst.js), the text with no figure code (kdpFigures.scrub), and the words when one is too tall.
// The widths are the real ones of the book fonts; the italic face stands in as the regular one (no italic in the
// fixture). The real engine and the real PDF: tests/browser/figures/t-book.mjs and t-book-2.mjs.
import { assert, assertEquals, assertRejects, assertStrictEquals, assertThrows } from "jsr:@std/assert@1";
import "../js/markdown-lite.js";
import "../js/word-budget.js";
import "../js/sentences.js";
import "../js/text-checks.js";
import "../js/export-rules.js";
import "../js/shared/md-grammar.js";
import "../js/export-build.js";
import "../js/shared/figures.js";
import "../js/section-check-key.js";
import "../js/format-rules.js";
import "../js/format/files.js";
import "../js/format/md2typst.js";
import "../js/format/build.js";
import "../js/cover/shapes.js";
import "../js/cover/icon-set.js";
import "../js/figures/icons.js";
import "../js/figures/layout.js";
import "../js/figures/paint-typst.js";
import "../js/figures/card-rules.js";
import "../js/figures/print.js";
import "./fixtures/figure-sheet.js";
import { EMPTY, types, UNREADABLE } from "./fixtures/figure-cases.js";
import { allTypes, token, WANT } from "./fixtures/figure-book.js";
import { FONTS, STYLES } from "./lib/figure-fonts.js";

const { kdpFigures: K, kdpFigurePrint: P, kdpFigureLayout: L, kdpFormatRules: F, kdpFormatTypst: T, kdpFormatBuild: B, figureSheet: S } = globalThis;
const TRIMS = ["5x8", "5.25x8", "5.5x8.5", "6x9", "8x10", "8.5x11"];
const faces = (style) => ({ ...FONTS[style], italic: FONTS[style].regular });
const GOOD = S.NORMAL[0], ONE = token(GOOD);

const settings = (o = {}) => F.normalize({ ...F.defaults(), ...o });
const data = (chapters, more = {}) => ({
  book: { title: "A Made-Up Book", subtitle: "", pen_name: "Sample Author", trim: "6x9", ...more.book },
  known: { brief: {}, research: { sources: [], competitors: [], insights: null } }, now: "2026-12-25T12:00:00Z",
  chapters: chapters.map((c, i) => ({ id: `c${i}`, position: i + 1, ...c, sections: c.sections.map((s, k) => ({ id: `c${i}s${k}`, position: k + 1, status: s.status || "final", title: s.title || "", version: { id: `v${i}-${k}`, version_no: 1, content: s.content, partial: false, word_count: 0 } })) })),
  ...(more.book_parts ? { book_parts: more.book_parts } : {}),
});
const model = (chapters, more, st = settings()) => F.modelOf(data(chapters, more), st);
const chapter = (content, title = "One", kind = "chapter") => ({ kind, title, sections: [{ content }] });
const make = (m, style = "classic", trim = "6x9") => P.make({ model: m, style, trim, faces: faces(style) });
const read = (src) => src.replaceAll("\\.", ".");   // escapeText writes "1\.1", so that Typst sees no list
const main = (m, st = settings(), trim = "6x9") => read(T.mainTyp(m, st, { year: 2026, trim, figures: make(m, st.style, trim).figures }));

/* ── Numbers ── */

Deno.test("numbers: Introduction and Conclusion count together, each chapter on its own, over its sections", () => {
  const list = P.list(model(allTypes()));
  assertEquals(list.map((f) => f.label), WANT());
  assertEquals(list.map((f) => f.figure.type), S.NORMAL.map((f) => f.type));
});

Deno.test("numbers: the chapter number the book prints, over the sections in the file only", () => {
  const two = { kind: "chapter", title: "T", sections: [{ content: ONE }, { content: ONE, status: "draft" }, { content: `${ONE}\n\nText.\n\n${ONE}` }] };
  // Chapter 1 has nothing Final: it is not in the file, so the next one is chapter 1, as in the contents.
  const m = model([{ kind: "chapter", title: "Out", sections: [{ content: ONE, status: "draft" }] }, two]);
  assertEquals(P.list(m).map((f) => f.label), ["Figure 1.1", "Figure 1.2", "Figure 1.3"]);
  assertEquals(P.list(m).map((f) => f.sectionId), ["c1s0", "c1s2", "c1s2"]);
  for (const chapter_label of ["chapter", "number", "none"]) {
    const st = settings({ chapter_label }), src = main(model([chapter("a"), chapter(ONE)], {}, st), st);
    assert(src.includes("Figure 2.1 · Your evening study routine"), chapter_label);
  }
});

Deno.test("a figure that cannot be read is left out and keeps its number, never as code", () => {
  const bad = UNREADABLE.map(([, t]) => t).filter((t) => K.count(t) === 1);
  assert(bad.length > 40);
  const m = model([chapter([...bad, ONE].join("\n\n"))]), { figures, tall } = make(m), src = main(m);
  assertEquals(figures[0][0].map((x) => x !== null), [...bad.map(() => false), true]);
  assertEquals(tall, []);
  assert(src.includes(`Figure 1.${bad.length + 1} · `) && !src.includes("Figure 1.1 "));
  assert(!/\{\{|figure:[a-z]\./.test(src));
});

/* ── One figure in the source ── */

Deno.test("one block that never breaks: drawing, space, caption; the spaces grow with the type", () => {
  assertEquals({ ...P.SPACE }, { above: 16, gap: 8, below: 16 });
  for (const [trim, x] of [["6x9", 1], ["8x10", 1.1]]) {
    const src = read(make(model([chapter(ONE)]), "classic", trim).figures[0][0][0]), pt = (n) => `${+(n * x).toFixed(3)}pt`;
    assert(src.startsWith(`#block(width: 100%, breakable: false, above: ${pt(16)}, below: ${pt(16)})[`), src.slice(0, 90));
    assert(src.includes(`#block(width: 100%, above: ${pt(8)})[`) && src.includes(`size: ${pt(10)}, style: "italic"`));
    assertEquals(src.split("#figure(").length, 2);
    assert(src.indexOf("#figure(") < src.indexOf("Figure 1.1 · "));
    assert(!/image\(|svg/i.test(src));
  }
});

Deno.test("no caption: only the number; empty texts draw their boxes and stop nothing", () => {
  const src = read(make(model([chapter(token({ ...GOOD, caption: "" }))])).figures[0][0][0]);
  assert(src.includes("\nFigure 1.1\n") && !src.includes("·"));
  const empty = Object.entries(EMPTY).map(([type, items]) => token({ v: 1, kind: "drawing", type, items, caption: "", alt: "" }));
  const { figures, tall } = make(model([chapter(empty.join("\n\n"))]));
  assertEquals(figures[0][0].filter((x) => typeof x === "string").length, 11);
  assertEquals(tall, []);
});

Deno.test("hostile captions and labels are text, never markup", () => {
  const evil = ['" ] } #panic("x") //', "*bold* _i_ `raw` $x$", "[x](y) #1 = 2", "<label> @ref /* c */", "= one", "- 1. + \\u{41}", "https://x.y ~ -- ---"];
  for (const e of evil) {
    const f = token({ ...GOOD, items: [e, e, e], caption: e, alt: e }), src = make(model([chapter(f)])).figures[0][0][0];
    // Taken out of the source, what the app itself writes is the same as for a plain word.
    const cap = src.slice(src.indexOf("#set align(center)\n") + 19, src.lastIndexOf("\n]\n];"));
    assertEquals(cap, T.escapeText(`Figure 1.1 · ${e.trim()}`).trimEnd(), e);
    assert(!/(?<!\\)[*_`$#<>@[\]]/.test(cap), cap);
    // Labels and the alt text stand in strings of Typst: with the strings and the caption out, nothing of them is left.
    assert(!src.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(cap, "").includes("panic"), e);
  }
});

/* ── Too tall ── */

Deno.test("too tall, at its border: every type, style and trim, against the same sum made here", () => {
  const W = "WWWWWWWWW ".repeat(20);
  let tall = 0, all = 0, close = Infinity;
  for (const trim of TRIMS) for (const style of STYLES) {
    const page = L.page(trim), { scale } = F.layout(trim), size = P.CAPTION_PT[style] * scale;
    const figs = [40, 80].flatMap((k) => [0, 60, 200].flatMap((n) => Object.values(types((_, max) => W.slice(0, Math.min(k, max)).trim())).map((f) => ({ ...f, caption: W.slice(0, n).trim(), alt: "a" }))));
    const m = model([{ kind: "chapter", title: "T", sections: [{ content: figs.map((f) => token(f)).join("\n\n") }] }]);
    const r = make(m, style, trim), out = new Set(r.tall.map((f) => f.k));
    figs.forEach((f, i) => {
      const lines = L.wrap(`Figure 1.${i + 1}${f.caption ? ` · ${f.caption}` : ""}`, page.width * 0.92 * (1 - L.ROOM) / size, FONTS[style].regular).lines.length;
      const under = 8 * scale + size * (0.7 * lines + 0.6 * (lines - 1));
      const hs = [page.height, page.height - under + L.CAPTION].map((height) => L.layout(K.check(f).figure, { mode: "print", width: page.width, height, fonts: FONTS[style] })?.h ?? Infinity);
      const room = page.height - under - (hs[0] + under > page.height ? Math.min(...hs) : hs[0]);
      assertEquals(out.has(i), room < 0, `${f.type} ${style} ${trim}: ${room.toFixed(2)}`);
      assertEquals(r.figures[0][0][i] === null, room < 0);
      close = Math.min(close, Math.abs(room)); all++; if (room < 0) tall++;
    });
  }
  assert(tall > 50 && all - tall > 500, `${tall} of ${all}`);
  assert(close < 2,`the closest is ${close} pt from the border`);
});

Deno.test("too tall: another trim makes it fit; the words, at most 5 lines, and what 06 opens", () => {
  const big = { ...types(() => "WWWWWWWWW ".repeat(8).trim()).comparison, caption: "Big", alt: "a" }, t = token(big), m = model([chapter(`Text.\n\n${t}`)]);
  const { tall } = make(m, "classic", "5x8");
  assertEquals(make(m, "classic", "8.5x11").tall, []);
  assertEquals(tall.length, 1);
  assertEquals(P.tallLine(tall[0]), "Figure 1.1 is taller than a page. Make its words shorter, or remove one entry.");
  const few = { ...tall[0], figure: { ...big, items: big.items.slice(0, 2) } };
  assertEquals(P.tallLine(few), "Figure 1.1 is taller than a page. Make its words shorter.");   // it has the fewest rows
  assertEquals(P.tallLines(Array(5).fill(tall[0])).length, 5);
  const seven = P.tallLines(Array(7).fill(tall[0]));
  assertEquals([seven.length, seven[5]], [6, { text: "And 2 more.", f: null }]);
  assertEquals(P.spot(tall[0]), { sectionId: "c0s0", quote: "", figure: { hash: globalThis.kdpSectionCheckKey.hash(t) }, spot: { start: 7, end: 7 + t.length, versionId: "v0-0" } });
  const w = B.errorText("pdf", { kind: "tall", figures: tall });
  assertEquals(w, { title: "Print PDF could not be built", text: `${P.tallLine(tall[0])} Nothing was downloaded.`, why: P.tallLine(tall[0]) });
  assert(B.errorText("pdf", { kind: "icons" }).text.startsWith("The icons of a figure did not load."));
});

/* ── The letters ── */

Deno.test("the missing letters check reads labels, values and captions, not the alt text or an icon's name", () => {
  const f = token({ v: 1, kind: "drawing", type: "icons", items: [{ icon: "alarm", label: "Lab\u00ADel \u4F60" }, { icon: "book", label: "Two" }], caption: "Cap \u597D", alt: "Alt \u5B66" });
  const n = token({ v: 1, kind: "drawing", type: "numbers", items: [{ value: "5 \u5206", label: "x" }], caption: "", alt: "y" });
  const [a, b] = P.words(model([chapter(`${f}\n\n${UNREADABLE[0][1]}\n\n${n}`)]));
  assertEquals([a.label, b.label], ["Figure 1.1", "Figure 1.3"]);
  for (const x of ["Label", "\u4F60", "Two", "\u597D"]) assert(a.text.includes(x), x);
  assert(!a.text.includes("\u5B66") && !a.text.includes("alarm") && b.text.includes("5 \u5206"));
});

Deno.test("the Ready box: a missing letter in a figure gives its number, for the link", () => {
  const m = model([chapter(ONE)]), missing = [{ char: "\u4F60", code: "U+4F60", faces: ["x"], where: ["Figure 1.1"] }];
  const w = F.ready({ model: m, missing, pages: 30 }).warnings.find((x) => x.key === "chars");
  assertEquals([w.where, w.sectionId], ["Figure 1.1", null]);
  assert(w.text.includes("in Figure 1.1"));
  const s = F.ready({ model: m, missing: [{ ...missing[0], where: [m.sections[0].label] }], pages: 30 }).warnings.find((x) => x.key === "chars");
  assertEquals([s.where, s.sectionId], [undefined, "c0s0"]);
});

/* ── The place in the book ── */

Deno.test("main.typ: the figure stands where its line is; the drop cap goes to the first paragraph", () => {
  const m = model([chapter(`First words.\n\n${ONE}\n\n- item\n\n${ONE}\n${ONE}\n\nLast words.`)]), src = main(m);
  const at = ["First words", "Figure 1.1 · ", "item", "Figure 1.2 · ", "Figure 1.3 · ", "Last words"].map((x) => src.indexOf(x));
  assert(at.every((v, i) => v > 0 && (!i || v > at[i - 1])), at.join());
  const st = settings({ drop_cap: true }), cap = main(model([chapter(`${ONE}\n\nAfter the figure.\n\nMore.`)], {}, st), st);
  const plain = main(model([chapter("After the figure.\n\nMore.")], {}, st), st);
  const drop = (s) => s.split("\n").filter((l) => /drop/i.test(l) && /After|\[A\]|"A"/.test(l));
  assertEquals(drop(cap), drop(plain));
  assert(drop(plain).length > 0, "the plain book has a drop cap");
});

Deno.test("main.typ: a code in a title, a quote, a list, a sentence, a part or the header never prints", () => {
  const st = settings({ running_header: true, header_title: "Head {{figure:m.eyJ2}}", parts: { title: true, copyright: true, contents: true, intro: true, conclusion: true } });
  const m = model([{ kind: "chapter", title: `Title ${ONE}`, sections: [{ title: `Section ${ONE}`, content: `> Quote ${ONE} on\n\n- ${ONE}\n- item ${ONE}\n\nIn ${ONE} text, and cut {{figure:m.eyJ2\n\n## ${ONE}` }] }],
    { book: { title: `Book ${ONE}`, subtitle: `Sub ${ONE}`, pen_name: `Pen ${ONE}` }, book_parts: [{ kind: "dedication", title: "Dedication", content: `For ${ONE}\n\n${ONE}` }, { kind: "also_by", title: "Also by", entries: [{ title: `Other ${ONE}` }] }] }, st);
  const src = main(m, st);
  assert(!/\{\{|figure:|eyJ/.test(src));
  for (const x of ["Head", "Title", "Section", "Quote on", "item", "In text, and cut", "Sub", "Pen", "For", "Other"]) assert(src.includes(x), x);
});

Deno.test("main.typ: figures that are not ready stop the build; a book with no figure is the same with or without them", () => {
  const m = model([chapter(`A.\n\n${ONE}`)]);
  assertThrows(() => T.mainTyp(m, settings(), { year: 2026, trim: "6x9" }), Error, "not ready");
  assertThrows(() => T.mainTyp(m, settings(), { year: 2026, trim: "6x9", figures: [[[]]] }), Error, "not ready");
  const p = model([chapter("Plain {text} with 2 {{braces}}.\n\n> q\n\n- a")]), was = T.mainTyp(p, settings(), { year: 2026, trim: "6x9" });
  assertStrictEquals(T.mainTyp(p, settings(), { year: 2026, trim: "6x9", figures: make(p).figures }), was);
});

Deno.test("scrub: no code is left, and nothing else changes", () => {
  const X = ONE;
  for (const [a, b] of [
    [`a ${X} b`, "a b"], [`${X}`, ""], [`a\n\n${X}\n\nb`, "a\n\n\n\nb"], [`- a\n- ${X}\n- b`, "- a\n- b"], [`## ${X}\n\nt`, "\nt"],
    [`> ${X}`, ""], [`> a\n> ${X}\n> b`, "> a\n>\n> b"], ["cut {{figure:m.eyJ2", "cut"], [`1. x ${X}`, "1. x"], [`${X}${X}`, ""],
  ]) assertEquals(K.scrub(a), b, JSON.stringify(a.replaceAll(X, "X")));
  for (const s of ["", "plain", "{{braces}}", "> \n>\n- ", "a  b \n"]) assertStrictEquals(K.scrub(s), s);
});

/* ── What is loaded, and when ── */

Deno.test("prepare: nothing is loaded without a figure; the icon set only for an icon; a failure is said and tried again", async () => {
  const was = { r: globalThis.kdpTypstRun, c: globalThis.kdpFontCmap, v: globalThis.kdpCover };
  let fonts = 0, icons = 0, bad = "";
  globalThis.kdpTypstRun = { fetchChecked: () => { fonts++; return bad === "font" ? Promise.reject(Object.assign(new Error("x"), { kind: "download" })) : Promise.resolve({ bytes: new Uint8Array(1) }); } };
  globalThis.kdpFontCmap = { widths: () => FONTS.warm.regular };
  // The set is not there until it is loaded, as in the app.
  globalThis.kdpCover = { ...was.v, iconSet: undefined, shapesUi: { loadIcons: () => {
    icons++;
    if (bad === "icon") return Promise.reject(new Error("offline"));
    globalThis.kdpCover.iconSet = was.v.iconSet;
    return Promise.resolve();
  } } };
  try {
    const go = (m) => P.prepare({ model: m, style: "warm", trim: "6x9" });
    assertStrictEquals(await go(model([chapter("No figure here. {{braces}}")])), null);
    assertEquals([fonts, icons], [0, 0]);
    const m = model([chapter(ONE)]);
    bad = "font";
    const e = await assertRejects(() => go(m));
    assertEquals([e.kind, fonts], ["download", 3]);
    bad = "";
    const r = await go(m);
    assertEquals([r.tall.length, r.figures[0][0].length, fonts, icons], [0, 1, 6, 0]);
    assertStrictEquals(await go(m), r);                       // kept: the preview, the check and the export ask in turn
    assertEquals(fonts, 6);
    const withIcon = model([chapter(token(S.NORMAL.find((f) => f.type === "icons")))]);
    bad = "icon";
    assertEquals((await assertRejects(() => go(withIcon))).kind, "icons");
    bad = "";
    await go(withIcon);
    assertEquals([fonts, icons], [6, 2]);
    await go(model([chapter(token({ v: 1, kind: "drawing", type: "icons", items: EMPTY.icons, caption: "", alt: "" }))]));
    assertEquals(icons, 2);                                   // an icon list without an icon needs no set
  } finally { Object.assign(globalThis, { kdpTypstRun: was.r, kdpFontCmap: was.c, kdpCover: was.v }); }
});

/* ── Thousands of figures (Part 9a, security review M1) ── */

// A text saved through the API can hold hundreds of figures in one section, each up to 40 ms of layout.
// Counted, not timed: how often something else had a turn. With one long hang that is never.
const slowBook = (n, tag) => model([chapter(Array.from({ length: n }, (_, i) =>
  token({ v: 1, kind: "drawing", type: "venn", items: [`${tag}${i}`.padEnd(80, "i"), `o${i}`.padEnd(80, "i")], caption: "", alt: "x" })).join("\n\n"))]);
async function withFonts(go) {
  const was = { r: globalThis.kdpTypstRun, c: globalThis.kdpFontCmap };
  globalThis.kdpTypstRun = { fetchChecked: () => Promise.resolve({ bytes: new Uint8Array(1) }) };
  globalThis.kdpFontCmap = { widths: () => FONTS.classic.regular };
  let turns = 0;
  const timer = setInterval(() => { turns++; }, 0);
  try { await go(() => turns); } finally { clearInterval(timer); Object.assign(globalThis, { kdpTypstRun: was.r, kdpFontCmap: was.c }); }
}
const ask = (m, live) => P.prepare({ model: m, style: "classic", trim: "6x9", ...(live ? { live } : {}) });

Deno.test("prepare: a book with very many figures lets the page answer between them, and gives what make() gives", () => withFonts(async (turns) => {
  const m = slowBook(60, "p"), before = turns(), r = await ask(m);
  assert(turns() - before >= 5, `the page had ${turns() - before} turns`);
  assertEquals(r, P.make({ model: m, style: "classic", trim: "6x9", faces: { regular: FONTS.classic.regular, bold: FONTS.classic.regular, italic: FONTS.classic.regular } }));
}));

Deno.test("prepare: it stops when nobody who asked still wants it, and only then; the next one who asks gets the whole book", () => withFonts(async () => {
  const m = slowBook(60, "s");
  let on = true;
  const stop = setTimeout(() => { on = false; }, 0);
  assertEquals((await assertRejects(() => ask(m, () => on))).kind, "stopped");
  clearTimeout(stop);
  assertEquals((await ask(m)).figures[0][0].length, 60);      // asked again: made from the start
  const two = slowBook(60, "t");
  let first = true;
  const a = ask(two, () => first), b = ask(two);              // 08's check and its build share one run
  setTimeout(() => { first = false; }, 0);
  assertEquals((await b).figures[0][0].length, 60);
  assertStrictEquals(await a, await b);
}));

Deno.test("app/book.html loads the figures of the print before the engine", () => {
  const html = Deno.readTextFileSync(new URL("../app/book.html", import.meta.url)), at = (f) => html.indexOf(`src="../js/${f}"`);
  assert(at("format/md2typst.js") > 0 && at("figures/paint-typst.js") > at("figures/layout.js"));
  assert(at("figures/print.js") > at("figures/paint-typst.js") && at("figures/print.js") < at("format/engine.js"));
});

// deno test --allow-read tests/figures-files.test.js   (from the repo root)
// v4 Create image, Part 8b: the figures of a book in the EPUB (js/format/epub.js), its check before the download
// (js/format/epub-check.js), the Word file and the Markdown (js/export-build.js): numbers, order, the table, alt
// text, hostile words, codes that cannot be read, and an EPUB with a bad, a missing, an extra or a nameless picture.
// The pictures here are small real PNGs with the size the layout gives (no canvas in Deno). The real pictures:
// tests/browser/figures/t-pictures.mjs; the real downloads: tests/browser/figures/t-files.mjs.
import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import "../js/markdown-lite.js";
import "../js/word-budget.js";
import "../js/sentences.js";
import "../js/text-checks.js";
import "../js/export-rules.js";
import "../js/shared/md-grammar.js";
import "../js/export-build.js";
import "../js/shared/figures.js";
import "../js/shared/zip.js";
import "../js/shared/png.js";
import "../js/section-check-key.js";
import "../js/format-rules.js";
import "../js/format/files.js";
import "../js/format/md2typst.js";
import "../js/format/epub.js";
import "../js/format/epub-check.js";
import "../js/format/kindle-warnings.js";
import "../js/cover/shapes.js";
import "../js/cover/icon-set.js";
import "../js/figures/icons.js";
import "../js/figures/layout.js";
import "../js/figures/paint-typst.js";
import "../js/figures/card-rules.js";
import "../js/figures/print.js";
import "./fixtures/figure-sheet.js";
import "./fixtures/part-cases.js";
import { LABELS, rawOf, types, UNREADABLE } from "./fixtures/figure-cases.js";
import { allTypes, prose, token, WANT } from "./fixtures/figure-book.js";
import { FONTS } from "./lib/figure-fonts.js";
import { wellFormed } from "./lib/xml-strict.js";
import { unzip } from "./lib/unzip.js";

const { kdpFigures: K, kdpFigurePrint: P, kdpFigureLayout: L, kdpFormatRules: F, kdpFormatTypst: T, kdpEpub: E, kdpEpubCheck: C, kdpExportBuild: X, kdpExportRules: R, kdpZip: Z, figureSheet: S } = globalThis;
const CACHED = new URL("browser/.cache/docx-9.5.1.js", import.meta.url);
let src;
try { src = Deno.readTextFileSync(CACHED); } catch (_e) { throw new Error("tests/browser/.cache/docx-9.5.1.js is missing: run any tests/browser/run.sh suite once."); }
(0, eval)(src + "\nglobalThis.docx = docx;");
const docx = globalThis.docx;

const AT = new Date(2026, 11, 25, 10, 0, 0), PNG = await globalThis.kdpPng.png(4, 3, async (a, b) => new Uint8ClampedArray((b - a) * 16).fill(200), 3);
const GOOD = S.NORMAL[0];
const PARTS = { title: true, copyright: true, contents: true, intro: true, conclusion: true };
const data = (chapters, more = {}) => ({
  book: { title: "A Made-Up Book", subtitle: "", pen_name: "Sample Author", trim: "6x9", ...more.book },
  known: { brief: {}, research: { sources: [], competitors: [], insights: null } }, now: "2026-12-25T12:00:00Z",
  chapters: chapters.map((c, i) => ({ id: `c${i}`, position: i + 1, ...c, sections: c.sections.map((s, k) => ({ id: `c${i}s${k}`, position: k + 1, status: "final", title: s.title || "", version: { id: `v${i}-${k}`, version_no: 1, content: s.content, partial: false, word_count: 0 } })) })),
  ...(more.book_parts ? { book_parts: more.book_parts } : {}),
});
const chapter = (content, title = "One") => ({ kind: "chapter", title, sections: [{ content }] });

/** What js/figures/pictures.js gives, with a small PNG for each picture. page: the Word page, else the EPUB. */
function pictures(m, page, style = "classic") {
  const out = m.chapters.map((c) => c.sections.map(() => []));
  for (const f of P.list(m)) {
    if (!f.figure) { out[f.c][f.s].push(null); continue; }
    if (!page && f.figure.type === "comparison") { out[f.c][f.s].push({ label: f.label, figure: f.figure, picture: null }); continue; }
    const d = L.layout(f.figure, { mode: page ? "print" : "narrow", ...(page || {}), fonts: FONTS[style] });
    out[f.c][f.s].push(d && { label: f.label, figure: f.figure, picture: { bytes: PNG, w: Math.round(d.w * (page ? 300 / 72 : 4)), h: Math.ceil(d.h * (page ? 300 / 72 : 4)) } });
  }
  return out;
}

const settings = (o = {}) => F.normalize({ ...F.defaults(), ...o });
function epub(chapters, more, o = {}, extras = {}) {
  const st = settings(o), m = F.modelOf(data(chapters, more), st);
  return E.build(m, st, { year: 2026, bookId: "7d3c2a10-5b4e-4f6a-9c8d-0e1f2a3b4c5d", now: "2026-12-25T12:00:00Z", figures: pictures(m, null, st.style), ...extras });
}
const enc = new TextEncoder();
const zipOf = (files) => Z.make(files.map((f) => ({ name: f.name, bytes: f.bytes || enc.encode(f.text) })), AT);
const body = (b) => b.files.filter((f) => /\.xhtml$/.test(f.name)).map((f) => f.text).join("\n");
const captions = (html) => [...html.matchAll(/<figcaption>(.*?)<\/figcaption>/g)].map((x) => x[1]);
const check = (files, expect = {}) => C.checks(C.read(zipOf(files)), { expect: { title: "A Made-Up Book", subtitle: "", author: "Sample Author", isbn: null, ...expect }, wellFormed });
const passes = (files, expect) => { const all = check(files, expect); assertEquals(all.length, 3); assertEquals(all.filter((c) => !c.pass), []); };
function fails(files, detail) {
  const bad = check(files).filter((c) => !c.pass).slice(0, 1);   // the first one says what is wrong
  assertEquals(bad.map((c) => c.key), ["structure"], JSON.stringify(bad));
  assert(bad[0].detail.includes(detail), bad[0].detail);
}

function wordModel(chapters, more = {}) {
  return R.model(data(chapters, more), { include: "final", format: "docx", parts: PARTS });
}
async function word(chapters, more, figures) {
  const m = wordModel(chapters, more), pg = X.figurePage(m.book.trim);
  const files = await unzip(await docx.Packer.toArrayBuffer(X.toDocx(m, docx, { year: 2026, figures: figures === undefined ? pictures(m, pg) : figures })));
  return { m, pg, files, xml: files.get("word/document.xml"), ps: [...files.get("word/document.xml").matchAll(/<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g)].map((x) => x[0]) };
}
const wText = (p) => [...p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((t) => t[1]).join("");
const styleOf = (p) => (/<w:pStyle w:val="([^"]+)"/.exec(p) || [])[1];
const markdown = (chapters, more = {}) => X.toMarkdown(R.model(data(chapters, more), { include: "final", format: "md", parts: PARTS }), { year: 2026 });

/* ── The numbers and the order are one and the same ── */

Deno.test("numbers and order: EPUB, Word and Markdown show the numbers of the print, for all 11 types", async () => {
  const want = WANT(), caps = S.NORMAL.map((f) => f.caption);
  const lines = want.map((w, i) => (caps[i] ? `${w} · ${caps[i]}` : w));
  assertEquals(captions(body(epub(allTypes()))).map((t) => t.replace(/&amp;/g, "&")), lines.map((t) => globalThis.kdpMdGrammar.curl(t)));
  const w = await word(allTypes());
  assertEquals(w.ps.filter((p) => styleOf(p) === "FigureCaption").map((p) => wText(p).replace(/&amp;/g, "&").replace(/&apos;/g, "'")), lines.map((t) => globalThis.kdpMdGrammar.curl(t)));
  // The figures of the sheet have their caption as their alt text, which Markdown does not write twice: here each has its own.
  const told = S.NORMAL.map((f, i) => ({ ...f, alt: `What picture ${i + 1} shows` })), md = markdown(allTypes(told));
  let at = 0;
  want.forEach((n, i) => {
    const line = caps[i] ? `${n}: ${X.mdText(caps[i])}` : n, k = md.indexOf(`\n\n${line}\n\n`, at);
    assert(k > 0, line);
    assert(md.slice(k).startsWith(`\n\n${line}\n\n${X.mdText(told[i].alt)}\n\n`), `the alt text of ${n}`);
    at = k + line.length;
  });
});

Deno.test("a code that cannot be read is left out of all three and keeps its number", async () => {
  const bad = UNREADABLE.map(([, t]) => t).filter((t) => K.count(t) === 1), text = [...bad, "Words between.", token(GOOD)].join("\n\n"), n = bad.length + 1;
  assert(bad.length > 40);
  const b = epub([chapter(text)]), w = await word([chapter(text)]), md = markdown([chapter(text)]);
  assertEquals(captions(body(b)).length, 1);
  assert(captions(body(b))[0].startsWith(`Figure 1.${n} `));
  assertEquals(b.files.filter((f) => f.bytes).map((f) => f.name), ["OEBPS/images/figure-001.png"]);
  assertEquals(w.ps.filter((p) => styleOf(p) === "FigureCaption").length, 1);
  assert(wText(w.ps.find((p) => styleOf(p) === "FigureCaption")).startsWith(`Figure 1.${n} `));
  assert(md.includes(`Figure 1.${n}: ${X.mdText(GOOD.caption)}`));
  assert(!md.includes(`Figure 1.${n - 1}`));
  for (const t of [body(b), w.xml, md]) { assert(!t.includes("{{figure")); assert(t.includes("Words between")); }
  passes(b.files);
});

/* ── EPUB ── */

Deno.test("EPUB: a picture is a figure with its own name, alt text and caption; the CSS only when it is needed", () => {
  const b = epub([chapter([prose(1), token(GOOD), prose(2)].join("\n\n"))]), html = body(b);
  assert(/<figure>\n<img src="images\/figure-001\.png" alt="[^"]+"\/>\n<figcaption>Figure 1\.1 · [^<]+<\/figcaption>\n<\/figure>/.test(html), html.slice(0, 800));
  const opf = b.files.find((f) => f.name.endsWith(".opf")).text, css = (x) => x.files.find((f) => f.name.endsWith("style.css")).text;
  assert(opf.includes('<item id="figure-001" href="images/figure-001.png" media-type="image/png"/>'));
  assert(css(b).includes("figure img { width: 100%; max-width: 30em; height: auto; }") && !css(b).includes("border-collapse"));
  const none = epub([chapter(prose(1))]), table = epub([chapter(token(S.NORMAL.find((f) => f.type === "comparison")))]);
  assert(!css(none).includes("fig"));
  assert(css(table).includes("table { width: 100%; table-layout: fixed; border-collapse: collapse;") && css(table).includes("overflow-wrap: break-word;"), "never wider than the screen");
  assertEquals(table.files.filter((f) => f.bytes), []);   // no picture
  passes(b.files);
  passes(none.files);
  passes(table.files);
});

Deno.test("EPUB: a Comparison is a real table; an empty header is a plain cell, never an empty th", () => {
  const fig = { v: 1, kind: "drawing", type: "comparison", items: [["", "Short", "Long & slow"], ["Time", "10 min", "2 h"], ["", "x", "<b>y</b>"]], caption: "Two \"ways\"", alt: "Not in the file" };
  const html = body(epub([chapter(token(fig))]));
  assert(html.includes('<tr><td></td><th scope="col">Short</th><th scope="col">Long &amp; slow</th></tr>'), html);
  assert(html.includes('<tr><th scope="row">Time</th><td>10 min</td><td>2 h</td></tr>'));
  assert(html.includes("<tr><td></td><td>x</td><td>&lt;b&gt;y&lt;/b&gt;</td></tr>"));
  assertEquals(captions(html), ["Figure 1.1 · Two “ways”"]);
  assert(!/<th[^>]*><\/th>/.test(html));
});

Deno.test("no alt text: the number and the caption; no caption either: the number", async () => {
  const none = { ...GOOD, alt: "", caption: "" }, cap = { ...GOOD, alt: "", caption: 'Don\'t "rush"' };
  const chapters = [chapter([token(none), token(cap)].join("\n\n"))], html = body(epub(chapters));
  assertEquals([...html.matchAll(/alt="([^"]*)"/g)].map((x) => x[1]), ["Figure 1.1", "Figure 1.2 · Don’t “rush”"]);
  assertEquals([...(await word(chapters)).xml.matchAll(/<wp:docPr [^>]*descr="([^"]*)"/g)].map((x) => x[1]), ["Figure 1.1", "Figure 1.2 · Don’t “rush”"]);
  const md = markdown(chapters);
  assert(md.includes("\n\nFigure 1.1\n\nFigure 1.2: Don\\'t \\\"rush\\\"\n"), md);
});

Deno.test("hostile words in every field: whole files, escaped, in EPUB, Word and Markdown", async () => {
  for (const [name, make] of Object.entries(LABELS)) {
    const figs = Object.values(types(make)).map((f) => ({ ...f })), chapters = [chapter(figs.map((f) => rawOf(f)).join("\n\n"))];
    const readable = P.list(F.modelOf(data(chapters), settings())).filter((f) => f.figure).length;
    assert(readable >= 9, `${name}: ${readable} readable`);
    const b = epub(chapters), w = await word(chapters), md = markdown(chapters);
    passes(b.files);
    assertEquals(captions(body(b)).length, readable, name);
    assert(!/<script|onerror=alert\(1\)>|<\/div>/.test(body(b).replace(/alt="[^"]*"/g, "")), name);
    for (const [file, text] of w.files) if (/\.(xml|rels)$/.test(file)) assertEquals(wellFormed(file, text.replace(/^<\?xml [^>]*\?>/, '<?xml version="1.0" encoding="UTF-8"?>')), true, `${name}: ${file}`);
    assertEquals(w.ps.filter((p) => styleOf(p) === "FigureCaption").length, readable, name);
    for (const t of [body(b), w.xml, md]) assert(!/\{\{figure:/.test(t), name);
  }
});

Deno.test("Markdown: the author's marks show as typed, and no code, label or picture is in the file", () => {
  const fig = { ...GOOD, items: ["SECRETLABEL one", "Two"], caption: "*Stars* and # and [x](y)", alt: "# Not a heading [z](w)" };
  const md = markdown([chapter(["Before.", token(fig), "After."].join("\n\n"))]);
  assert(md.includes("Before.\n\nFigure 1.1: \\*Stars\\* and \\# and \\[x\\]\\(y\\)\n\n\\# Not a heading \\[z\\]\\(w\\)\n\nAfter."), md);
  assert(!/SECRETLABEL|!\[|\{\{/.test(md));
});

Deno.test("a code in any other place is taken out: a title, a list, a quote, a part, References, Also by", async () => {
  const t = token(GOOD), places = [`- one ${t} two`, `> ${t}`, `Words ${t} words`];
  const more = { book: { title: `A Made-Up Book${t}`, subtitle: `Sub ${t}` },
    book_parts: globalThis.kdpPartCases.withRefs([`Smith, A. ${t} (2020).`]).map((p) => ({ ...p, ...(p.content ? { content: `${p.content}\n\n${t}\n\nLast words` } : {}),
      ...(p.kind === "also_by" ? { entries: p.entries.map((e) => ({ title: `${e.title}${t}`, subtitle: `${e.subtitle || ""}${t}` })) } : {}) })) };
  const chapters = [{ kind: "chapter", title: `One ${t}`, sections: [{ title: `Part ${t}`, content: places.join("\n\n") }] }];
  const b = epub(chapters, more), w = await word(chapters, more);
  for (const f of b.files) if (f.text) assert(!f.text.includes("{{figure"), f.name);
  for (const [name, text] of w.files) assert(!text.includes("{{figure"), name);
  assert(!markdown(chapters, more).includes("{{figure"));
  assertEquals(captions(body(b)), []);
  for (const text of [body(b), w.xml]) assertEquals(text.split("Last words").length - 1, 6, "all 6 written parts are in the file");
  for (const text of [body(b), w.xml, markdown(chapters, more)]) assert(text.includes("Smith, A") && text.includes("Chair Yoga for Seniors"));
  assert(!w.files.get("word/styles.xml").includes("FigureCaption"));
});

Deno.test("blocks: the text around the figures is the same in the EPUB as in the print", () => {
  const m = F.modelOf(data(allTypes()), settings()), html = body(epub(allTypes()));
  const plain = F.modelOf(data(allTypes().map((c) => ({ ...c, sections: c.sections.map((s) => ({ ...s, content: K.drop ? K.drop(s.content) : s.content })) }))), settings());
  assertEquals(plain.chapters.length, m.chapters.length);
  const paras = [...html.matchAll(/<p(?: class="[^"]*")?>([^<]+)<\/p>/g)].map((x) => x[1]);
  const want = allTypes().flatMap((c) => c.sections.flatMap((s) => s.content.split("\n\n").filter((p) => !K.isToken(p))));
  for (const p of want) assert(paras.some((x) => x === globalThis.kdpMdGrammar.curl(p)), p.slice(0, 60));
  const typ = T.mainTyp(m, settings(), { year: 2026, trim: "6x9", figures: P.make({ model: m, style: "classic", trim: "6x9", faces: { ...FONTS.classic, italic: FONTS.classic.regular } }).figures });
  for (const p of want) assert(typ.replaceAll("\\", "").includes(p.slice(0, 40)), p.slice(0, 40));
});

Deno.test("EPUB and Word never make a file with a hole: no pictures, or one short, is an error", () => {
  const one = [chapter(token(GOOD))], m = F.modelOf(data(one), settings()), w = wordModel(one);
  const build = (figures) => () => epub(one, {}, {}, { figures }), doc = (figures) => () => X.toDocx(w, docx, { year: 2026, figures });
  const pic = pictures(m)[0][0][0];
  for (const make of [build, doc]) {
    for (const f of [null, [[[]]], [[[pic, pic]]]]) assertThrows(make(f), Error, "not ready");
    assertThrows(make([[[{ ...pic, picture: null }]]]), Error, "The picture of a figure is not ready");
    assertThrows(make([[[{ ...pic, picture: { bytes: new Uint8Array(0), w: 1, h: 1 } }]]]), Error, "not ready");
  }
});

/* ── The check before the download ── */

Deno.test("epub-check: a bad, a cut, a missing, an extra and a nameless picture each fail", () => {
  const files = epub([chapter([prose(1), token(GOOD), token(S.NORMAL[1])].join("\n\n"))]).files, pic = "OEBPS/images/figure-001.png";
  const swap = (name, fn) => files.map((f) => (f.name === name ? fn(f) : f)), edit = (re, fn) => files.map((f) => (f.text && re.test(f.name) ? { ...f, text: fn(f.text) } : f));
  passes(files);
  fails(swap(pic, (f) => ({ ...f, bytes: enc.encode("not a picture at all, only words, and long enough to look at") })), `${pic} is not a whole PNG picture`);
  fails(swap(pic, (f) => ({ ...f, bytes: f.bytes.slice(0, f.bytes.length - 5) })), "is not a whole PNG picture");
  fails(swap(pic, (f) => { const bytes = f.bytes.slice(); bytes.fill(0, 16, 24); return { ...f, bytes }; }), "is not a whole PNG picture");
  fails(files.filter((f) => f.name !== pic), pic);                                             // in the manifest, not in the zip
  fails([...files, { name: "OEBPS/images/figure-009.png", bytes: PNG }], "figure-009.png");   // in the zip, not in the manifest
  // In the manifest and in the zip, but no page shows it.
  fails([...edit(/\.opf$/, (t) => t.replace("</manifest>", '<item id="figure-009" href="images/figure-009.png" media-type="image/png"/>\n</manifest>')), { name: "OEBPS/images/figure-009.png", bytes: PNG }], "no page shows it");
  // Shown, but neither in the manifest nor in the zip.
  fails(edit(/\.xhtml$/, (t) => t.replace("figure-002.png", "figure-007.png")), "is not in the manifest");
  fails(edit(/\.xhtml$/, (t) => t.replace(/src="images\/figure-001\.png"/, 'src="https://example.com/figure-001.png"')), "is not in the manifest");
  for (const alt of ['alt=""', 'alt="  "', ""]) fails(edit(/\.xhtml$/, (t) => t.replace(/alt="[^"]*"/, alt)), "has no alt text");
  fails(edit(/\.opf$/, (t) => t.replace('figure-001.png" media-type="image/png"', 'figure-001.png" media-type="image/jpeg"')), "is not a PNG in the manifest");
  fails(edit(/c01\.xhtml$/, (t) => t.replace("</p>", " {{figure:a.eyJ2IjoxfQ}}</p>")), "the code of a figure is in the text");
});

Deno.test("epub-check: a picture with one gray channel and an RGB picture are both good, also in one book", async () => {
  const gray = await globalThis.kdpPng.png(4, 3, async (a, b) => new Uint8ClampedArray((b - a) * 16).fill(200), 3, { gray: true });
  assertEquals([PNG[25], gray[25]], [2, 0]);   // the color type in the header
  const chapters = [chapter([token(GOOD), token(S.NORMAL[1])].join("\n\n"))], m = F.modelOf(data(chapters), settings());
  for (const pics of [[gray, gray], [PNG, PNG], [gray, PNG]]) {
    let i = 0;
    const figures = pictures(m).map((c) => c.map((s) => s.map((x) => ({ ...x, picture: { ...x.picture, bytes: pics[i++] } })))), b = epub(chapters, {}, {}, { figures });
    assertEquals(b.files.filter((f) => f.bytes).map((f) => f.bytes[25]), pics.map((p) => p[25]));
    passes(b.files);
  }
});

Deno.test("epub-check read(): a picture is no text, and its bytes are there", () => {
  const info = C.read(zipOf(epub([chapter(token(GOOD))]).files)), e = info.entries.find((x) => x.name.endsWith(".png"));
  assertEquals([...e.data], [...PNG]);
  assertEquals(info.files.get(e.name), null);
});

Deno.test("Kindle Ready box: a figure adds no line, and no code reaches its text", () => {
  const lines = (...content) => {
    const model = F.modelOf(data([chapter(content.join("\n\n"))]), settings());
    return JSON.stringify(globalThis.kdpKindleWarnings.create({ STORE_HOSTS: ["kobo.com"], model, sectionHref: (id) => `#${id}` }).kindleWarnings());
  };
  const shop = "[a shop](https://www.kobo.com/x)", none = lines(prose(1), prose(2));
  // The words of a figure are never links in the EPUB, so a shop in its caption is no link to a shop.
  assertEquals(lines(prose(1), token({ ...GOOD, caption: shop, alt: shop }), prose(2)), none);
  assertEquals(lines(prose(1), `{{figure:a.x}} {{figure:a.y}}`, prose(2)), none);
  assert(lines(prose(1), token(GOOD), shop).includes("kobo.com"), "a link in the text beside a figure still counts");
});

/* ── Word ── */

Deno.test("Word: the picture has its shape and fits the text area with its caption, on every page size", async () => {
  const long = Object.values(types(S.longReal)), tall = { ...GOOD, items: Array.from({ length: 8 }, () => "W".repeat(80)) };
  for (const trim of ["5x8", "5.25x8", "5.5x8.5", "6x9", "8x10", "8.5x11"]) {
    const w = await word([chapter([...S.NORMAL, ...long, tall].map((f) => token(f)).join("\n\n"))], { book: { trim } }), pics = pictures(w.m, w.pg)[0][0];
    const boxes = [...w.xml.matchAll(/<wp:extent cx="(\d+)" cy="(\d+)"/g)].map((x) => [x[1] / 12700, x[2] / 12700]);
    assertEquals(boxes.length, 23);
    boxes.forEach(([bw, bh], i) => {
      const p = pics[i], under = w.pg.under(p);
      assert(bw <= w.pg.width + 0.1 && bh + under <= w.pg.height + 0.1, `${trim} ${p.label}: ${bw} x ${bh}`);
      assert(Math.abs(bw / bh - p.picture.w / p.picture.h) < 0.01 * (bw / bh), `${trim} ${p.label}: the shape`);
      assert(bw <= p.picture.w * 72 / 300 + 0.1, "never larger than the drawing");
    });
  }
});

Deno.test("Word: the picture keeps with its caption, both centered, the caption italic; the next paragraph has no indent", async () => {
  const w = await word([chapter([prose(1), token(GOOD), prose(2), prose(3)].join("\n\n"))]), at = w.ps.findIndex((p) => styleOf(p) === "Figure");
  assert(at > 0 && w.ps[at].includes("<w:keepNext/>") && w.ps[at].includes("<w:drawing>"));
  assertEquals(w.ps.slice(at, at + 4).map(styleOf), ["Figure", "FigureCaption", "BodyFirst", "Body"]);
  assert(w.ps[at + 1].includes("<w:keepLines/>"));
  const css = w.files.get("word/styles.xml"), style = (id) => new RegExp(`<w:style [^>]*w:styleId="${id}"[\\s\\S]*?</w:style>`).exec(css)[0];
  for (const id of ["Figure", "FigureCaption"]) assert(style(id).includes('<w:jc w:val="center"/>'), id);
  assert(style("FigureCaption").includes("<w:i/>"));
  assert([...w.files.keys()].filter((n) => n.startsWith("word/media/") && !n.endsWith("/")).every((n) => /^word\/media\/[0-9a-f]+\.png$/.test(n)), "names of the library, never words of the author");
});

/** The ids of the pictures of a Word file, in the order of the file. */
const ids = (xml) => [...xml.matchAll(/<wp:docPr id="([^"]*)"/g)].map((x) => x[1]);
const upTo = (n) => Array.from({ length: n }, (_, i) => String(i + 1));

Deno.test("Word: every picture has its own id: 1, 2, 3 and on, in the order of the book, new for each file", async () => {
  const two = `${token(GOOD)}\n\n${token(GOOD)}`;   // the same picture twice is one file in the zip, and two pictures on the page
  const chapters = [{ kind: "intro", title: "Introduction", sections: [{ content: two }] }, ...allTypes(), chapter([rawOf({ ...GOOD, v: 2 }), two].join("\n\n"), "Last")];
  const w = await word(chapters, { book_parts: globalThis.kdpPartCases.withRefs() });
  assertEquals(ids(w.xml), upTo(15));
  const names = [...w.xml.matchAll(/<wp:docPr id="\d+" name="([^"]*)"/g)].map((x) => x[1]);
  assertEquals([names[0], names[2], names.at(-2), names.at(-1)], ["Figure 1", "Figure 3", "Figure 4.2", "Figure 4.3"]);
  const marks = [...w.xml.matchAll(/<w:bookmarkStart [^>]*w:id="([^"]*)"/g)].map((x) => x[1]);
  assert(marks.length > 1);
  assertEquals(marks, upTo(marks.length), "the bookmarks have a count of their own: 1, 2, 3 and on too");
  assertEquals(ids((await word([chapter(two)])).xml), ["1", "2"]);   // not 16, 17
});

Deno.test("Word: a library that builds a picture in another way is an error, never pictures with one id", () => {
  assertEquals(typeof docx.ImageRun, "function");
  const m = wordModel([chapter(token(GOOD))]), figures = pictures(m, X.figurePage("6x9"));
  /** The library with one thing of its picture changed. */
  const other = (change) => ({ ...docx, ImageRun: class extends docx.ImageRun { constructor(o) { super(o); change(this); } } });
  const props = (run) => { const all = []; (function walk(x) { if (x && x.rootKey === "wp:docPr") all.push(x); else if (x && Array.isArray(x.root)) x.root.forEach(walk); })(run); return all; };
  X.toDocx(m, other((run) => assertEquals(props(run).length, 1)), { year: 2026, figures });   // as it is today
  for (const [name, change] of [
    ["no list of children", (run) => { run.root = null; }],
    ["another name for the part", (run) => { props(run)[0].rootKey = "wp:other"; }],
    ["two of them", (run) => { run.root.push(props(run)[0]); }],
    ["no attributes", (run) => { props(run)[0].root = []; }],
    ["another key", (run) => { props(run)[0].root[0].root.id.key = "number"; }],
    ["a plain number", (run) => { props(run)[0].root[0].root = { id: 1 }; }],
  ]) assertThrows(() => X.toDocx(m, other(change), { year: 2026, figures }), Error, "builds a picture in another way", name);
});

Deno.test("no figure: no figure style, no picture, and the words of the files say nothing of figures", async () => {
  const chapters = [chapter([prose(1), prose(2)].join("\n\n"))], w = await word(chapters, {}, null);
  assert(!/Figure/.test(w.files.get("word/styles.xml")) && ![...w.files.keys()].some((n) => n.includes("media/")));
  assert(!/figure/i.test(markdown(chapters)));
});

Deno.test("Markdown: an alt text that only repeats the caption is not written a second time", () => {
  const md = (caption, alt) => markdown([chapter(["Before.", token({ ...GOOD, caption, alt }), "After."].join("\n\n"))]);
  const once = (caption, alt, line) => assert(md(caption, alt).includes(`Before.\n\n${line}\n\nAfter.`), JSON.stringify([caption, alt, md(caption, alt)]));
  const both = (caption, alt, line, second) => assert(md(caption, alt).includes(`Before.\n\n${line}\n\n${second}\n\nAfter.`), JSON.stringify([caption, alt, md(caption, alt)]));
  once("Sit tall", "Sit tall", "Figure 1.1: Sit tall");
  once("Sit tall", " sit TALL. ", "Figure 1.1: Sit tall");
  once("Sit tall.", "Sit tall", "Figure 1.1: Sit tall\\.");
  once("Élan", "élan.", "Figure 1.1: Élan");
  once("Sit tall", "Sit tall {{figure:a.x}}", "Figure 1.1: Sit tall");   // as the files print them: without a code
  both("Sit tall", "Sit tall..", "Figure 1.1: Sit tall", "Sit tall\\.\\.");   // one period, not two
  both("Sit tall", "Sit tall!", "Figure 1.1: Sit tall", "Sit tall\\!");
  both("Sit tall", "Sit tall on a chair", "Figure 1.1: Sit tall", "Sit tall on a chair");
  both("", "Sit tall", "Figure 1.1", "Sit tall");   // no caption: the number, then the alt text
  both("", ".", "Figure 1.1", "\\.");
  once("Sit tall", "", "Figure 1.1: Sit tall");
  once("", "", "Figure 1.1");
});

/* ── The shared words ── */

Deno.test("scrub: 5,000 codes inside each other, in a line, a list, a quote and over lines, end well and fast", () => {
  const nest = (n) => `${"{{fig".repeat(n)}{{figure:a}}${"ure:a}}".repeat(n)}`;
  // How many calls fit inside each other depends on the engine: 5,000 or a few more were too many. So 20,000 too.
  for (const n of [1, 2, 3, 50, 5000, 20000]) {
    const t = performance.now(), x = nest(n);
    assertEquals(K.scrub(x), "", `${n}`);
    if (n <= 5000) assert(performance.now() - t < 1000, `${n}: ${Math.round(performance.now() - t)} ms`);
    if (n <= 5000) assertEquals(K.scrub(`a ${x} b`), "a b");
  }
  const x = nest(300);
  assertEquals(K.scrub(`- a\n- ${x}\n> ${x}\n\n## ${x}\nend ${x}`), "- a\n\nend");
  assertEquals(K.scrub(`> one\n> ${x}\n> two`), "> one\n>\n> two");
  // What is left at every step decides the next cut: the inner code goes first, then the one its halves make.
  assertEquals(K.scrub("{{figure:a{{figure:z}}b}}"), "b}}");
  assertEquals(K.scrub("{{fig{{figure:x}}ure:a{{figure:z}}b}}"), "");
  assertEquals(K.scrub("{{fig {{figure:x}}ure:a}} c"), " c");   // the space before a code goes with it
});

Deno.test("scrub: a code inside a code leaves nothing; captionLine and altLine", () => {
  assertEquals(K.scrub("a {{{{figure:a.b}}figure:c.d}} b").includes("figure:"), false);
  assertEquals(K.captionLine("Figure 2.3", { caption: "Sit" }), "Figure 2.3 · Sit");
  assertEquals(K.captionLine("Figure 2.3", { caption: "Sit" }, ": "), "Figure 2.3: Sit");
  assertEquals(K.captionLine("Figure 2.3", { caption: "" }), "Figure 2.3");
  assertEquals(K.altLine("Figure 2.3", { caption: "Sit", alt: "" }), "Figure 2.3 · Sit");
  assertEquals(K.altLine("Figure 2.3", { caption: "Sit", alt: "A person" }), "A person");
});

// deno test --allow-read tests/figures-pictures.test.js   (from the repo root)
// v4 Create image, Part 8b: which pictures js/figures/pictures.js makes, keeps and gives back, and how it fails.
// The canvas, the fonts and the icon set are stand-ins here; the real ones: tests/browser/figures/t-pictures.mjs.
import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1";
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
import "../js/format/md2typst.js";
import "../js/cover/shapes.js";
import "../js/cover/icon-set.js";
import "../js/figures/icons.js";
import "../js/figures/layout.js";
import "../js/figures/paint-typst.js";
import "../js/figures/card-rules.js";
import "../js/figures/print.js";
import "../js/figures/pictures.js";
import "./fixtures/figure-sheet.js";
import { UNREADABLE } from "./fixtures/figure-cases.js";
import { allTypes, token } from "./fixtures/figure-book.js";
import { FONTS } from "./lib/figure-fonts.js";

const { kdpFigurePictures: Q, kdpFormatRules: F, figureSheet: S } = globalThis, REAL = globalThis.kdpFigurePrint;
const GOOD = S.NORMAL[0], TABLE = S.NORMAL.find((f) => f.type === "comparison"), PAGE = { width: 324, height: 540 };
const model = (chapters) => F.modelOf({ book: { title: "T", trim: "6x9" }, known: { brief: {}, research: { sources: [], competitors: [], insights: null } }, now: "2026-12-25T12:00:00Z",
  chapters: chapters.map((c, i) => ({ id: `c${i}`, position: i + 1, ...c, sections: c.sections.map((s, k) => ({ id: `c${i}s${k}`, position: k + 1, status: "final", title: "", version: { id: `v${i}-${k}`, version_no: 1, content: s.content, partial: false, word_count: 0 } })) })) }, F.defaults());
const one = (...content) => model([{ kind: "chapter", title: "One", sections: [{ content: content.join("\n\n") }] }]);

/** Stand-ins; what they were asked goes to log. fails: the font, the icon set, or the name of a picture. */
const log = { fonts: 0, icons: 0, faces: [], drawn: [] }, fails = { font: "", icons: false, picture: 0, size: 10 };
globalThis.kdpFigurePrint = { ...REAL,
  async faces(style) { log.fonts++; if (fails.font === "download") throw Object.assign(new Error("x"), { kind: "download" }); return { ...FONTS[style], regular: { ...FONTS[style].regular, bytes: new ArrayBuffer(1) }, bold: { ...FONTS[style].bold, bytes: new ArrayBuffer(1) } }; },
  async icons(list) { if (!list.some((f) => f.figure && f.figure.type === "icons")) return; log.icons++; if (fails.icons) throw Object.assign(new Error("x"), { kind: "icons" }); } };
globalThis.FontFace = class { constructor(name, _b, o) { this.name = name; this.weight = o.weight; } async load() { if (fails.font === "face") throw new Error("bad font"); return this; } };
globalThis.document = { fonts: { add: (f) => log.faces.push(`${f.name} ${f.weight}`) } };
globalThis.kdpFigurePng = { async make(d, { font }) {
  if (fails.font === "canvas") throw Object.assign(new Error("x"), { code: "figure_font" });
  if (fails.picture && log.drawn.length === fails.picture - 1) { fails.picture = 0; throw Object.assign(new Error("x"), { code: "figure_canvas" }); }
  log.drawn.push(font); return { bytes: new Uint8Array(fails.size), w: Math.round(d.w), h: Math.ceil(d.h) };
} };
const fresh = () => { log.drawn = []; };

Deno.test("no figure: null, and nothing is loaded", async () => {
  assertEquals(await Q.prepare({ model: one("Only words."), style: "classic" }), null);
  assertEquals([log.fonts, log.icons], [0, 0]);
});

Deno.test("a book with only a Comparison: no font and no picture for the EPUB, a picture for Word", async () => {
  const m = one(token(TABLE)), r = await Q.prepare({ model: m, style: "classic" });
  assertEquals([r.made, log.fonts, r.figures[0][0][0].picture, r.figures[0][0][0].label], [0, 0, null, "Figure 1.1"]);
  const w = await Q.prepare({ model: m, style: "classic", page: PAGE });
  assertEquals([w.made, log.fonts], [1, 1]);
  assert(w.figures[0][0][0].picture.w <= PAGE.width);
});

Deno.test("all types: one entry for each figure, in place; the icon set only with an icon list", async () => {
  fresh();
  const m = model(allTypes()), icons = log.icons, r = await Q.prepare({ model: m, style: "warm" });
  assertEquals(r.figures.flat(2).map((x) => x.figure.type), S.NORMAL.map((f) => f.type));
  assertEquals(r.figures.flat(2).filter((x) => !x.picture).map((x) => x.figure.type), ["comparison"]);
  assertEquals([r.made, log.icons], [10, icons + 1]);
  assertEquals(new Set(log.drawn), new Set(["NicheInk figure warm"]));
  assert(log.faces.includes("NicheInk figure warm 400") && log.faces.includes("NicheInk figure warm 700"));
});

Deno.test("kept: only what changed is drawn again; the caption, the alt text and the place are no change", async () => {
  fresh();
  const say = (n) => ({ ...GOOD, items: [`Label ${n}`, "Two"] });
  const go = async (style, ...f) => (await Q.prepare({ model: one(...f.map((x) => token(x))), style })).made;
  assertEquals(await go("classic", say(1), say(2)), 2);
  assertEquals(await go("classic", say(1), say(2)), 0);
  assertEquals(await go("classic", say(2), { ...say(1), caption: "Other", alt: "Other" }), 0);
  assertEquals(await go("classic", say(1), say(3)), 1);
  assertEquals(await go("modern", say(1), say(3)), 2);
  assertEquals(await go("classic", say(1), say(3)), 0);          // back to the first style: still kept
  assertEquals(await go("classic", say(4), say(4)), 1);          // the same figure twice is one picture
  const kept = Q.kept().pictures, r = await Q.prepare({ model: one(token({ ...say(1), caption: "New words" })), style: "classic" });
  assertEquals([r.figures[0][0][0].figure.caption, Q.kept().pictures], ["New words", kept]);
});

Deno.test("codes that cannot be read are null, in their place", async () => {
  const bad = UNREADABLE.map(([, t]) => t).filter((t) => globalThis.kdpFigures.count(t) === 1).slice(0, 5);
  const r = await Q.prepare({ model: one(...bad, token(GOOD)), style: "classic" });
  assertEquals(r.figures[0][0].map((x) => x && x.label), [null, null, null, null, null, "Figure 1.6"]);
});

Deno.test("live says no: 'stopped' between two pictures, and what was drawn stays", async () => {
  fresh();
  const figs = [1, 2, 3].map((n) => token({ ...GOOD, items: [`Stop ${n}`, "Two"] })), m = one(...figs);
  const e = await assertRejects(() => Q.prepare({ model: m, style: "classic", live: () => log.drawn.length < 2 }));
  assertEquals([e.kind, log.drawn.length, Q.why(e)], ["stopped", 2, ""]);
  assertEquals((await Q.prepare({ model: m, style: "classic" })).made, 1);
});

Deno.test("a failure has words, no pictures come back, and the next try works", async () => {
  const m = (n) => one(token({ ...GOOD, items: [`Fail ${n}`, "Two"] })), run = (n, style = "clean") => () => Q.prepare({ model: m(n), style });
  const icons = one(token(S.NORMAL.find((f) => f.type === "icons")));
  for (const kind of ["face", "download", "canvas"]) {   // "face" first: a font that loaded once is not loaded again
    fails.font = kind;
    const e = await assertRejects(run(kind));
    assertEquals([e.kind, Q.why(e)], ["download", "The font of the figures did not load. Check your connection."], kind);
    fails.font = "";
    assertEquals((await run(kind)()).made, 1);
  }
  fails.icons = true;
  const i = await assertRejects(() => Q.prepare({ model: icons, style: "clean" }));
  assertEquals([i.kind, Q.why(i)], ["icons", "The icons of a figure did not load. Check your connection."]);
  fails.icons = false;
  fresh(); fails.picture = 1;
  const p = await assertRejects(run("p"));
  assertEquals([p.kind, p.label, Q.why(p)], ["picture", "Figure 1.1", "The picture of Figure 1.1 could not be made."]);
  assertEquals((await run("p")()).made, 1);
  assertEquals([Q.why(null), Q.why(new Error("x"))], ["", ""]);
});

Deno.test("KEEP: the oldest pictures go, never one of the run that is going on", async () => {
  fails.size = Q.KEEP / 4;
  const say = (n) => token({ ...GOOD, items: [`Big ${n}`, "Two"] });
  const six = await Q.prepare({ model: one(...[1, 2, 3, 4, 5, 6].map(say)), style: "classic" });
  assertEquals(six.figures[0][0].filter((x) => x.picture).length, 6);
  assertEquals(Q.kept(), { pictures: 6, bytes: Q.KEEP * 1.5 });          // all of one book, also when they are over KEEP
  await Q.prepare({ model: one(say(6)), style: "classic" });
  assert(Q.kept().bytes <= Q.KEEP);
  assertEquals((await Q.prepare({ model: one(say(6)), style: "classic" })).made, 0);
  assertEquals((await Q.prepare({ model: one(say(1)), style: "classic" })).made, 1);
  fails.size = 10;
});

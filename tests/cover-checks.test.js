// deno test --allow-read tests/cover-checks.test.js   (from the repo root)
// E16 Part 1: the 14 checks. Port proof: one scenario per rule (and F70) gives the design's
// items word for word (design text heights, the design's line-box spine rule). Built: spine text
// made by Add spine text (cap height, owner Q-9) on every trim × page count × paper where it is on;
// the C3 / C4 capitals band (planned D13); the chip; hidden and excluded layers.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { K, GOLDEN, near, chk, goldChk, designTextH, DESIGN_BOOK, TRIMS, fk, G6 } from "./lib/cover-load.js";

// D14 (owner STOP 1, N1): the C5 message names 86 pages on white, where the design says 84.
const d14 = (items) => goldChk(items).map((x) => Object.assign(x, { msg: x.msg.replace("at least 84 pages on white paper", "at least 86 pages on white paper") }));

for (const c of GOLDEN.checks) {
  Deno.test(`port: checks "${c.name}" equal the design`, () => {
    const items = K.checks.run({ fmt: c.fmt, bg: c.bg, layers: c.layers }, { textH: designTextH, spineInk: false });
    near(chk(items), d14(c.checks));
    assertEquals(items.map((x) => (x.fix ? x.fix.label : null)), c.checks.map((x) => x.fix));
    const sm = K.checks.summary(items);
    assertEquals([sm.chip, sm.line], [c.chip, c.summary], "the chip and the summary line");
  });
}

const CODES = {
  "F70 subtitle 6 pt, pen moved down": ["C2"], "text crossing the spine": ["C6"], "text outside the safe area": ["C7"], "text near the edge": ["C8"],
  "shape stops short of the edge": ["C9"], "text in the barcode box": ["C11"], "low contrast title": ["C12"], "no back text": ["C14"],
  "missing pen name, hidden title": ["C1", "C1"], "excluded subtitle": ["C1"], "text on a thin spine (54 white)": ["C5"], "photo full: dark 30": ["C13"],
  "picture 150 DPI": ["C10"], "picture 199 DPI": ["C10"], "picture 250 DPI": ["C10"], "picture 299 DPI": ["C10"], "picture 200 DPI": ["C10"],
  "spine text past the top": ["C4"]
};
Deno.test("each rule has its code (C1 to C14 in the design's source order)", () => {
  for (const c of GOLDEN.checks) {
    if (!CODES[c.name]) continue;
    const items = K.checks.run({ fmt: c.fmt, bg: c.bg, layers: c.layers }, { textH: designTextH, spineInk: false });
    for (const code of CODES[c.name]) assert(items.some((x) => x.code === code), `${c.name}: ${code} in ${items.map((x) => x.code)}`);
  }
  const all = new Set(GOLDEN.checks.flatMap((c) => K.checks.run({ fmt: c.fmt, bg: c.bg, layers: c.layers }, { textH: designTextH, spineInk: false }).map((x) => x.code)));
  assertEquals([...all].sort((a, b) => +a.slice(1) - +b.slice(1)), ["C1", "C2", "C4", "C5", "C6", "C7", "C8", "C9", "C10", "C11", "C12", "C13", "C14"]);
});

Deno.test("DPI: under 200 Must fix, 200 to 299 check this, 300 fine", () => {
  const sev = (name) => K.checks.run((({ fmt, bg, layers }) => ({ fmt, bg, layers }))(GOLDEN.checks.find((c) => c.name === name)), { textH: designTextH }).filter((x) => x.code === "C10").map((x) => x.sev);
  assertEquals(sev("picture 199 DPI"), ["error"]);
  assertEquals(sev("picture 200 DPI"), ["warn"]);
  assertEquals(sev("picture 299 DPI"), ["warn"]);
  assertEquals(sev("picture 300 DPI"), []);
});

// ---- spine text (owner Q-9: size by cap height, 7 pt minimum, thresholds 80 cream / 84 white) ----
const SPINE_PAGES = [80, 84, 85, 86, 100, 120, 240];
for (const trim of TRIMS) for (const paper of ["white", "cream"]) for (const pages of SPINE_PAGES) {
  const fmt = { trim, pages, paper };
  if (!K.geo.geo(fmt).spineTextOk) continue;
  Deno.test(`built: Add spine text at ${fk(fmt)} fits: no spine problem`, () => {
    const b = K.layouts.build("band", DESIGN_BOOK, fmt, 1);
    const s = K.layouts.spineLayer(b.nextId, fmt, DESIGN_BOOK);
    assert(s.size >= 7 && s.size <= 14);
    assertEquals(K.textlayout.lines(s).length, 1, "one line");
    const items = K.checks.run({ fmt, bg: b.bg, layers: b.layers.concat([s]) }).filter((x) => x.sev !== "tip");
    assertEquals(items.map((x) => x.code), []);
    // the capitals' band is centered on the spine
    const g = K.geo.geo(fmt), ink = K.checks.inkBox(s, (l) => K.textlayout.height(l));
    near(ink.x + ink.w / 2, (g.foldL + g.foldR) / 2);
  });
}

Deno.test("every page count from the threshold (86 white, 80 cream) to 828, every trim and paper: Add spine text never gives a spine problem", () => {
  const bad = [];
  for (const trim of TRIMS) for (const paper of ["white", "cream"]) for (let pages = paper === "white" ? 86 : 80; pages <= 828; pages++) {
    const fmt = { trim, pages, paper }, s = K.layouts.spineLayer(1, fmt, DESIGN_BOOK);
    const codes = K.checks.run({ fmt, bg: "#FFFFFF", layers: [s] }).filter((x) => x.id === 1).map((x) => x.code);
    if (codes.length) bad.push(`${trim} ${pages} ${paper} ${codes.join(",")}`);
  }
  assertEquals(bad, []);
});

Deno.test("spine text is off under 80 pages cream and 86 white: no layer", () => {
  assertEquals(K.layouts.spineLayer(1, { trim: "6x9", pages: 85, paper: "white" }, DESIGN_BOOK), null);
  assertEquals(K.layouts.spineLayer(1, { trim: "6x9", pages: 79, paper: "cream" }, DESIGN_BOOK), null);
});

Deno.test("the design's own spine rule (line box, 6 pt floor) fails its own checks at 84 white and 80 cream (why D13 exists)", () => {
  for (const c of GOLDEN.spineDesign.filter((x) => x.on && x.fmt.trim === "6x9")) {
    const codes = c.checks.map((x) => x.msg);
    if ((c.fmt.paper === "white" && c.fmt.pages <= 86) || (c.fmt.paper === "cream" && c.fmt.pages <= 84)) assert(codes.some((m) => m.includes("KDP needs text of at least 7 pt")), fk(c.fmt));
  }
  const at120 = GOLDEN.spineDesign.find((x) => x.fmt.trim === "6x9" && x.fmt.pages === 120 && x.fmt.paper === "white");
  assertEquals([at120.size, at120.checks.length], [8.5, 0]);
});

Deno.test("C3 with the line box (spineInk off) flags the cap-height spine text at 120 white; the capitals band does not", () => {
  const fmt = { trim: "6x9", pages: 120, paper: "white" };
  const s = K.layouts.spineLayer(1, fmt, DESIGN_BOOK);
  assertEquals(s.size, 14);
  const L = [s];
  assertEquals(K.checks.run({ fmt, bg: "#FFFFFF", layers: L }, { spineInk: false }).filter((x) => x.id === 1).map((x) => x.code), ["C3"]);
  assertEquals(K.checks.run({ fmt, bg: "#FFFFFF", layers: L }).filter((x) => x.id === 1).map((x) => x.code), []);
});

Deno.test("owner STOP 1: spine text not all in capitals is measured ascender to descender, so lower-case tails count", () => {
  const fmt = { trim: "6x9", pages: 120, paper: "white" }, g = K.geo.geo(fmt);
  const caps = K.layouts.spineLayer(1, fmt, DESIGN_BOOK);              // 14 pt capitals: fits
  const lower = Object.assign({}, caps, { caps: false, text: "Micro Study Habits for Busy Adult Learners    Adnan Haroun" });
  const H = (l) => K.textlayout.height(l);
  const bc = K.checks.inkBox(caps, H), bl = K.checks.inkBox(lower, H);
  near(bc.w, 14 * 70 / 72 * 0.698);                                   // capitals: the cap height across the spine
  near(bl.w, 14 * 70 / 72 * (1.025 + 0.275));                         // lower case: ascender + descender across the spine
  assert(bl.w > K.model.bbox(lower).w, "taller than the 1.15 line box for this font");
  assertEquals(K.checks.run({ fmt, bg: "#FFFFFF", layers: [caps] }).filter((x) => x.id === 1).map((x) => x.code), []);
  assertEquals(K.checks.run({ fmt, bg: "#FFFFFF", layers: [lower] }).filter((x) => x.id === 1).map((x) => x.code), ["C3"]);
  // on a thick spine the lower-case line fits too
  const thick = { trim: "6x9", pages: 400, paper: "white" }, gk = K.geo.geo(thick);
  const lw = Object.assign({}, lower, { x: (gk.foldL + gk.foldR) / 2 - lower.w / 2 });
  assertEquals(K.checks.run({ fmt: thick, bg: "#FFFFFF", layers: [lw] }).filter((x) => x.id === 1).map((x) => x.code), []);
  assert(g.spineTextOk);
});

Deno.test("owner STOP 1: one-line lower-case and all-capitals bands from the font's metrics", () => {
  const base = K.model.textLayer(1, { text: "Spine", font: "IBM Plex Sans", size: 10, x: 0, y: 0, w: 400 });
  const p = 10 * 70 / 72, lh = p * 1.15, lead = (lh - 1.3 * p) / 2;
  near(K.textlayout.inkBand(base), { top: lead, bottom: lead + 1.3 * p });
  near(K.textlayout.inkBand(Object.assign({}, base, { caps: true })), { top: lead + 1.025 * p - 0.698 * p, bottom: lead + 1.025 * p });
});

Deno.test("hidden and excluded layers are skipped by every rule", () => {
  const b = K.layouts.build("band", DESIGN_BOOK, G6, 1);
  const bad = K.model.textLayer(50, { text: "Tiny", x: 2, y: 2, w: 900, size: 6 });
  const run = (extra) => K.checks.run({ fmt: G6, bg: b.bg, layers: b.layers.concat([Object.assign({}, bad, extra)]) }).filter((x) => x.id === 50);
  assert(run({}).length >= 2);
  assertEquals(run({ hidden: true }), []);
  assertEquals(run({ noExport: true }), []);
});

Deno.test("a rotated layer is checked by its rotated box", () => {
  const fmt = G6, g = K.geo.geo(fmt);
  const s = K.model.shapeLayer(1, { x: g.frontCX - 50, y: 45, w: 100, h: 20 });   // turned 90°: its box starts 5 px from the top
  assertEquals(K.checks.run({ fmt, bg: "#FFFFFF", layers: [s] }).filter((x) => x.id === 1).map((x) => x.code), []);
  const r = Object.assign({}, s, { rot: 90 });
  assertEquals(K.checks.run({ fmt, bg: "#FFFFFF", layers: [r] }).filter((x) => x.id === 1).map((x) => x.code), ["C9"]);
});

Deno.test("the chip and the summary line (design chipLabel, checksSummary)", () => {
  assertEquals(K.checks.summary([{ sev: "error" }, { sev: "error" }, { sev: "warn" }]), { errors: 2, warns: 1, tips: 0, chip: "2 to fix", line: "2 must fix, 1 to check" });
  assertEquals(K.checks.summary([{ sev: "warn" }, { sev: "tip" }]).chip, "1 to check");
  assertEquals(K.checks.summary([{ sev: "tip" }]).chip, "Ready");
  assertEquals(K.checks.summary([]).chip, "Ready");
  assertEquals(K.checks.summary([{ sev: "error" }, { sev: "warn" }, { sev: "warn" }]).line, "1 must fix, 2 to check");
  assertEquals(K.checks.summary([{ sev: "error" }]).line, "1 must fix");
  assertEquals(K.checks.summary([{ sev: "warn" }]).line, "1 to check");
  assertEquals(K.checks.summary([]).line, "Ready to export");
});

Deno.test("the back blurb tip offers Write blurb; missing items offer Add it", () => {
  const items = K.checks.run({ fmt: G6, bg: "#FFFFFF", layers: [] });
  assertEquals(items.find((x) => x.code === "C14").fix, { label: "Write blurb", action: "blurb" });
  assertEquals(items.filter((x) => x.code === "C1").map((x) => x.msg), [
    "The title is not on the cover. KDP checks that the cover matches your book details.",
    "The subtitle is not on the cover. KDP checks that the cover matches your book details.",
    "The pen name is not on the cover. KDP checks that the cover matches your book details."]);
});

// G3 Part 2a (K8): C1b, the cover's book words differ from the book (opt.book; case and white space folded, owner
// Q3). One item per title, subtitle, pen or spine layer; the title is read with its rest line. The fix
// (layouts.bookWordsFix) puts the book's words back by the applyMy rules.
const NEWT = "Micro Study Habits for Busy Adults";
const c1b = (layers, book, fmt) => K.checks.run({ fmt: fmt || G6, bg: "#FFFFFF", layers }, { book }).filter((x) => x.code === "C1b");
const MSG = (w, v) => "The " + w + " on the cover " + (v || "differs") + " from your book. KDP checks that the cover matches your book details.";
const fixed = (layers, id, book) => K.layouts.bookWordsFix(layers, id, book, K.model.nextId(layers)).layers;

Deno.test("C1b: title layer differs from the book → error", () => {
  const b = K.layouts.build("band", DESIGN_BOOK, G6, 1), title = b.layers.find((l) => l.src === "title");
  assertEquals(c1b(b.layers, DESIGN_BOOK), [], "the words of the book: no C1b");
  assertEquals(K.checks.run({ fmt: G6, bg: b.bg, layers: b.layers }).filter((x) => x.code === "C1b"), [], "no opt.book: no C1b");
  const book = Object.assign({}, DESIGN_BOOK, { title: NEWT });
  assertEquals(c1b(b.layers, book), [{ code: "C1b", sev: "error", msg: MSG("title"), id: title.id,
    detail: "On the cover: “" + DESIGN_BOOK.title + "”. In your book: “" + NEWT + "”.",
    fix: { label: "Use the book's words", action: "words" } }]);
  assertEquals(K.checks.summary(K.checks.run({ fmt: G6, bg: b.bg, layers: b.layers }, { book })).chip, "1 to fix", "a Must fix: it blocks export");
  // Long words are cut to 80 characters in the detail.
  const long = "A".repeat(50) + " " + "B".repeat(60);
  const d = c1b(b.layers, Object.assign({}, DESIGN_BOOK, { subtitle: long }))[0].detail;
  assertEquals(d, "On the cover: “" + DESIGN_BOOK.subtitle + "”. In your book: “" + long.slice(0, 79) + "…”.");
  // The fix: the book's words, nothing else changed; then no C1b.
  const L = fixed(b.layers, title.id, book);
  assertEquals(L.find((l) => l.id === title.id), Object.assign({}, title, { text: NEWT }));
  assertEquals(L.filter((l) => l.id !== title.id), b.layers.filter((l) => l.id !== title.id));
  assertEquals(c1b(L, book), []);
});

Deno.test("C1b: title + titlerest joined", () => {
  const s = K.layouts.build("stack", DESIGN_BOOK, G6, 1);
  const t = s.layers.find((l) => l.src === "title"), r = s.layers.find((l) => l.src === "titlerest");
  assertEquals([t.text, r.text], ["MICRO\nSTUDY\nHABITS", "for Busy Adult Learners"], "Stack: 3 big words + the rest line");
  assertEquals(c1b(s.layers, DESIGN_BOOK), [], "joined, they are the title");
  const typo = s.layers.map((l) => (l.id === r.id ? Object.assign({}, l, { text: "for Busy Adult Learner" }) : l));
  assertEquals(c1b(typo, DESIGN_BOOK).map((x) => [x.id, x.detail]), [[t.id, "On the cover: “MICRO STUDY HABITS for Busy Adult Learner”. In your book: “" + DESIGN_BOOK.title + "”."]], "a typo in the rest line: one item, on the title");
  // The fix keeps the form: 3 stacked words, the rest line refit; fewer words: the rest line goes; none before: one is added.
  const book = Object.assign({}, DESIGN_BOOK, { title: "Tiny Habits That Stick Every Day" });
  let L = fixed(s.layers, t.id, book);
  assertEquals([L.find((l) => l.id === t.id).text, L.find((l) => l.id === r.id).text, L.length], ["TINY\nHABITS\nTHAT", "Stick Every Day", s.layers.length]);
  assertEquals(c1b(L, book), []);
  const short = Object.assign({}, DESIGN_BOOK, { title: "Tiny Habits" });
  L = fixed(s.layers, t.id, short);
  assertEquals([L.find((l) => l.id === t.id).text, L.some((l) => l.src === "titlerest"), L.length], ["TINY\nHABITS", false, s.layers.length - 1]);
  assertEquals(c1b(L, short), []);
  const s3 = K.layouts.build("stack", short, G6, 1);
  assert(!s3.layers.some((l) => l.src === "titlerest"), "a short title: no rest line");
  L = fixed(s3.layers, s3.layers.find((l) => l.src === "title").id, DESIGN_BOOK);
  assertEquals([L.find((l) => l.src === "title").text, L.find((l) => l.src === "titlerest").text, L.length], ["MICRO\nSTUDY\nHABITS", "for Busy Adult Learners", s3.layers.length + 1]);
  assertEquals(c1b(L, DESIGN_BOOK), []);
  // Bold: one line of 3 big words + the rest line.
  const bo = K.layouts.build("bold", DESIGN_BOOK, G6, 1);
  assertEquals(c1b(bo.layers, DESIGN_BOOK), []);
  L = fixed(bo.layers, bo.layers.find((l) => l.src === "title").id, book);
  assertEquals([L.find((l) => l.src === "title").text, L.find((l) => l.src === "titlerest").text], ["TINY HABITS THAT", "Stick Every Day"]);
});

Deno.test("C1b: spine = title + pen", () => {
  const fmt = { trim: "6x9", pages: 200, paper: "white" };
  const b = K.layouts.build("band", DESIGN_BOOK, fmt, 1);
  const sp = K.layouts.spineLayer(K.model.nextId(b.layers), fmt, DESIGN_BOOK), layers = b.layers.concat([sp]);
  assertEquals(c1b(layers, DESIGN_BOOK, fmt), [], "the spine words: the title and the pen name");
  const book = Object.assign({}, DESIGN_BOOK, { pen: "A. Haroun" });
  const it = c1b(layers, book, fmt);
  assertEquals(it.map((x) => [x.id, x.msg]), [[b.layers.find((l) => l.src === "pen").id, MSG("pen name")], [sp.id, MSG("spine words", "differ")]]);
  assertEquals(it[1].detail, "On the cover: “" + DESIGN_BOOK.title + " " + DESIGN_BOOK.pen + "”. In your book: “" + DESIGN_BOOK.title + " A. Haroun”.");
  const L = fixed(layers, sp.id, book);
  assertEquals(L.find((l) => l.id === sp.id), Object.assign({}, sp, { text: DESIGN_BOOK.title + "    A. Haroun" }));
  assertEquals(c1b(L, book, fmt).map((x) => x.id), [b.layers.find((l) => l.src === "pen").id], "the spine fixed; the pen name item stays");
});

Deno.test("C1b: case and spaces/line breaks folded", () => {
  const b = K.layouts.build("band", DESIGN_BOOK, G6, 1);
  const set = (src, text) => b.layers.map((l) => (l.src === src ? Object.assign({}, l, { text }) : l));
  assertEquals(c1b(set("title", "  micro STUDY\nhabits  for busy\n\nadult   LEARNERS "), DESIGN_BOOK), [], "case, spaces and line breaks: the same words");
  assertEquals(c1b(set("pen", "ADNAN HAROUN"), DESIGN_BOOK), []);
  assertEquals(c1b(K.layouts.build("stack", DESIGN_BOOK, G6, 1).layers, DESIGN_BOOK), [], "the stacked title passes");
  assertEquals(c1b(set("title", "Micro-Study Habits for Busy Adult Learners"), DESIGN_BOOK).length, 1, "a dash is not folded (owner Q3)");
  assertEquals(c1b(set("subtitle", DESIGN_BOOK.subtitle + "."), DESIGN_BOOK).length, 1, "a full stop is not folded");
});

// G3 Part 14b (K35): an empty book word with words on the cover is an item; both empty, none. The detail says the
// book has no such words (the sentence 09 shows elsewhere). A title with no book title has Show me only: no fix,
// the cover title is never emptied (R1). The spine joins only the words there are (R2). K36: no C1 for a subtitle
// or pen name the book does not have; the title keeps C1.
const F200 = { trim: "6x9", pages: 200, paper: "white" };
const NONE = { title: "This book has no title in 04 Title.", subtitle: "This book has no subtitle in 04 Title.", pen: "This book has no pen name yet.", spine: "This book has no title or pen name yet." };
const WORDS = { label: "Use the book's words", action: "words" };
const full200 = () => { const b = K.layouts.build("band", DESIGN_BOOK, F200, 1); return b.layers.concat([K.layouts.spineLayer(K.model.nextId(b.layers), F200, DESIGN_BOOK)]); };
const of = (layers, src) => layers.find((l) => l.src === src);
const T = DESIGN_BOOK.title, P = DESIGN_BOOK.pen;

Deno.test("C1b (K35): other words → 4 items; an empty subtitle with words on the cover → an item", () => {
  assertEquals(c1b(full200(), { title: "Other", subtitle: "Other", pen: "Other" }, F200).length, 4, "other words: title, subtitle, pen, spine");
  const b = K.layouts.build("band", DESIGN_BOOK, G6, 1), sub = of(b.layers, "subtitle");
  for (const s of [null, undefined, "", "  "]) {
    const book = Object.assign({}, DESIGN_BOOK, { subtitle: s });
    assertEquals(c1b(b.layers, book), [{ code: "C1b", sev: "error", msg: MSG("subtitle"), detail: "On the cover: “" + DESIGN_BOOK.subtitle + "”. " + NONE.subtitle, id: sub.id, fix: WORDS }], "book subtitle " + JSON.stringify(s));
    assertEquals(K.checks.summary(K.checks.run({ fmt: G6, bg: b.bg, layers: b.layers }, { book })).chip, "1 to fix", "it blocks export");
  }
});

Deno.test("C1b (K35): an empty pen name → the pen name and the spine (the spine is then the title alone)", () => {
  const L = full200(), book = Object.assign({}, DESIGN_BOOK, { pen: "" });
  const it = c1b(L, book, F200);
  assertEquals(it.map((x) => [x.id, x.msg, x.detail]), [
    [of(L, "pen").id, MSG("pen name"), "On the cover: “" + P + "”. " + NONE.pen],
    [of(L, "spine").id, MSG("spine words", "differ"), "On the cover: “" + T + " " + P + "”. In your book: “" + T + "”."]]);
  assert(it.every((x) => x.fix && x.fix.action === "words"));
});

Deno.test("C1b (K35, R1): an empty book title with words on the cover → Show me only, no fix", () => {
  const book = Object.assign({}, DESIGN_BOOK, { title: null });
  const b = K.layouts.build("band", DESIGN_BOOK, G6, 1);
  assertEquals(c1b(b.layers, book), [{ code: "C1b", sev: "error", msg: MSG("title"), detail: "On the cover: “" + T + "”. " + NONE.title, id: of(b.layers, "title").id }], "band: no fix");
  const s = K.layouts.build("stack", DESIGN_BOOK, G6, 1);
  assertEquals(c1b(s.layers, Object.assign({}, book, { title: "  " })), [{ code: "C1b", sev: "error", msg: MSG("title"), detail: "On the cover: “MICRO STUDY HABITS for Busy Adult Learners”. " + NONE.title, id: of(s.layers, "title").id }], "stack: the title with its rest line, no fix");
});

Deno.test("C1b (K35): all book words empty, a full cover → 4 items; the spine detail", () => {
  const L = full200(), it = c1b(L, { title: "", subtitle: null, pen: " " }, F200);
  assertEquals(it.map((x) => x.msg), [MSG("title"), MSG("subtitle"), MSG("pen name"), MSG("spine words", "differ")]);
  assertEquals(it[3].detail, "On the cover: “" + T + " " + P + "”. " + NONE.spine);
  assertEquals(it.map((x) => !!x.fix), [false, true, true, true], "only the title has no fix");
});

Deno.test("C1b (K35): both empty → no item, no C1; case and white space", () => {
  for (const t of ["", "   ", "\n", " \n "]) {
    const L = full200().map((l) => (["title", "subtitle", "pen", "spine"].includes(l.src) ? Object.assign({}, l, { text: t }) : l));
    for (const w of [null, "", " "]) {
      const book = { title: w, subtitle: w, pen: w };
      assertEquals(c1b(L, book, F200), [], JSON.stringify([t, w]));
      assert(!K.checks.run({ fmt: F200, bg: "#FFFFFF", layers: L }, { book }).some((x) => x.code === "C1"), "the layers are there: no C1");
    }
  }
  const b = K.layouts.build("band", DESIGN_BOOK, G6, 1);
  const pen = (text) => b.layers.map((l) => (l.src === "pen" ? Object.assign({}, l, { text }) : l));
  assertEquals(c1b(pen("  jane  DOE "), Object.assign({}, DESIGN_BOOK, { pen: "" })).map((x) => x.detail), ["On the cover: “jane DOE”. " + NONE.pen], "words on the cover: an item");
  assertEquals(c1b(pen(" "), Object.assign({}, DESIGN_BOOK, { pen: " " })), [], "spaces on both: none");
});

Deno.test("C1b (K35): the fix empties a subtitle or pen name (kept, shown), then no C1b and no C1", () => {
  const L0 = full200(), book = Object.assign({}, DESIGN_BOOK, { subtitle: null, pen: "" });
  let L = L0;
  for (const src of ["subtitle", "pen"]) {
    const id = of(L, src).id, before = L;
    L = fixed(L, id, book);
    const c = L.find((l) => l.id === id);
    assertEquals([c.text, !!c.hidden, !!c.noExport, L.length], ["", false, false, L0.length], src);
    assertEquals(L.filter((l) => l.id !== id), before.filter((l) => l.id !== id), "every other layer kept");
  }
  assertEquals(c1b(L, book, F200).map((x) => x.msg), [MSG("spine words", "differ")], "the spine is its own item");
  L = fixed(L, of(L, "spine").id, book);
  assertEquals(c1b(L, book, F200), []);
  assert(!K.checks.run({ fmt: F200, bg: "#FFFFFF", layers: L }, { book }).some((x) => x.code === "C1"), "no C1");
});

Deno.test("C1b (K35, R2): the spine fix has no leading or trailing spaces", () => {
  assertEquals(K.layouts.spineText(DESIGN_BOOK), T + "    " + P, "both words: as before");
  assertEquals([K.layouts.spineText({ title: T, pen: "" }), K.layouts.spineText({ title: null, pen: P }), K.layouts.spineText({ title: " ", pen: null }), K.layouts.spineText(null)], [T, P, "", ""]);
  for (const [book, want] of [[Object.assign({}, DESIGN_BOOK, { pen: "" }), T], [Object.assign({}, DESIGN_BOOK, { title: "" }), P], [{ title: "", subtitle: "", pen: "" }, ""]]) {
    const L = fixed(full200(), of(full200(), "spine").id, book), sp = of(L, "spine");
    assertEquals([sp.text, sp.text === sp.text.trim()], [want, true], JSON.stringify(book));
    assert(!c1b(L, book, F200).some((x) => x.id === sp.id), "the fixed spine matches");
  }
  // Add spine text with one word gives the same words.
  assertEquals(K.layouts.spineLayer(1, F200, Object.assign({}, DESIGN_BOOK, { pen: "" })).text, T);
});

Deno.test("C1b (K35): a thin book has no spine layer, so no spine item", () => {
  const b = K.layouts.build("band", DESIGN_BOOK, G6, 1);
  assert(!b.layers.some((l) => l.src === "spine"));
  assertEquals(c1b(b.layers, { title: "", subtitle: "", pen: "" }).map((x) => x.msg), [MSG("title"), MSG("subtitle"), MSG("pen name")]);
});

Deno.test("C1 (K36): no C1 for a subtitle or pen name the book does not have; the title keeps C1", () => {
  const b = K.layouts.build("band", DESIGN_BOOK, G6, 1);
  const c1 = (drop, book) => K.checks.run({ fmt: G6, bg: b.bg, layers: b.layers.filter((l) => l.src !== drop) }, book === undefined ? undefined : { book }).filter((x) => x.code === "C1").map((x) => x.fix.key);
  for (const w of [null, "", "  "]) {
    assertEquals(c1("subtitle", Object.assign({}, DESIGN_BOOK, { subtitle: w })), [], "no book subtitle, no layer: no C1 " + JSON.stringify(w));
    assertEquals(c1("pen", Object.assign({}, DESIGN_BOOK, { pen: w })), [], "no pen name, no layer: no C1 " + JSON.stringify(w));
    assertEquals(c1("title", Object.assign({}, DESIGN_BOOK, { title: w })), ["title"], "no book title, no layer: C1 as today " + JSON.stringify(w));
  }
  assertEquals(c1("subtitle", DESIGN_BOOK), ["subtitle"], "a book subtitle, no layer: C1 as today");
  assertEquals(c1("pen", DESIGN_BOOK), ["pen"], "a pen name, no layer: C1 as today");
  assertEquals(c1("subtitle", undefined), ["subtitle"], "without opt.book: C1 as today (the design's rule)");
  const hid = b.layers.map((l) => (l.src === "subtitle" ? Object.assign({}, l, { hidden: true }) : l));
  assertEquals(K.checks.run({ fmt: G6, bg: b.bg, layers: hid }, { book: Object.assign({}, DESIGN_BOOK, { subtitle: "" }) }).filter((x) => x.code === "C1"), [], "a hidden subtitle, no book subtitle: no C1");
});

Deno.test("C1b: hidden / noExport layer skipped", () => {
  const b = K.layouts.build("band", DESIGN_BOOK, G6, 1);
  const book = { title: "Other", subtitle: "Other", pen: "Other" };
  const set = (src, p) => b.layers.map((l) => (l.src === src ? Object.assign({}, l, p) : l));
  assertEquals(c1b(b.layers, book).length, 3);
  assertEquals(c1b(set("title", { hidden: true }), book).map((x) => x.msg), [MSG("subtitle"), MSG("pen name")], "a hidden title: no C1b (C1 instead)");
  assert(K.checks.run({ fmt: G6, bg: b.bg, layers: set("title", { hidden: true }) }, { book }).some((x) => x.code === "C1"));
  assertEquals(c1b(set("pen", { noExport: true }), book).map((x) => x.msg), [MSG("title"), MSG("subtitle")], "an excluded pen name: no C1b");
  const s = K.layouts.build("stack", DESIGN_BOOK, G6, 1);
  assertEquals(c1b(s.layers.map((l) => (l.src === "titlerest" ? Object.assign({}, l, { hidden: true }) : l)), DESIGN_BOOK).length, 1, "a hidden rest line is not read: the title is short of words");
});

// ---------- E21 Part 1: the free shape (plan §3: checks read boxes, nothing new) ----------
Deno.test("a free shape is checked by its box, as any shape: C9 near the edge, C11 in the barcode box, named \"Free shape\"", () => {
  const fmt = G6, g = K.geo.geo(fmt);
  const free = (id, o) => Object.assign(K.model.shapeLayer(id, Object.assign({ w: 200, h: 100 }, o)), { kind: "path", rule: "nz", paths: ["M0 0 L24 0 L24 24 Z"] });
  const items = K.checks.run({ fmt, bg: "#FFFFFF", layers: [free(1, { x: 6, y: 300 }), free(2, { x: g.barcode.x + 10, y: g.barcode.y + 10 })] }, { textH: designTextH, spineInk: false });
  assertEquals(items.filter((x) => x.id === 1).map((x) => [x.code, x.msg.slice(0, 32)]), [["C9", '"Free shape" stops just short of']]);
  assertEquals(items.filter((x) => x.id === 2).map((x) => [x.code, x.msg.slice(0, 32)]), [["C11", '"Free shape" sits in the barcode']]);
  // the same boxes as a rectangle give the same codes
  const rect = (l) => Object.assign({}, l, { kind: "rect" });
  const r = K.checks.run({ fmt, bg: "#FFFFFF", layers: [rect(free(1, { x: 6, y: 300 })), rect(free(2, { x: g.barcode.x + 10, y: g.barcode.y + 10 }))] }, { textH: designTextH, spineInk: false });
  assertEquals(r.map((x) => x.code), items.map((x) => x.code));
});

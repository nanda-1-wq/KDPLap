// deno test --allow-read tests/cover-suggest.test.js   (from the repo root)
// 09 Cover, E20 Part 2 (plan §3, §4, §6): the recipe builder (js/cover/suggest.js), the optional title split of the
// ready layouts (js/cover/layouts.js, default path unchanged), and the title contrast taken out of C12
// (kdpCover.checks.titleContrast). Widths come from textlayout's stub measure (0.55 em a character, as every
// cover test here): the font changes the weight and the vertical metrics, not the widths. The browser measures
// the real files (Part 3).
import { assert, assertEquals } from "jsr:@std/assert@1";
import { K, G6 } from "./lib/cover-engine-load.js";
import "../js/cover/suggest.js";

const S = K.suggest, TL = K.textlayout;
const LAYOUTS = K.layouts.KEYS.filter((k) => k !== "blank");
const PALS = K.palettes.PALETTES.map((p) => p[0]);
const WORDS = ["Chair", "Yoga", "for", "Seniors", "Who", "Want", "to", "Move", "Again", "Every", "Single", "Day"];
const title = (n) => WORDS.slice(0, n).join(" ");
const BOOK = { title: "Chair Yoga for Seniors", subtitle: "Gentle Moves for Strength and Balance at Any Age", pen: "Mara Lind" };
const fontFor = (layout) => (S.BREAK_LAYOUTS.includes(layout) ? "Bebas Neue" : "Source Serif 4");
const idea = (layout, o) => Object.assign({ layout, palette: "Navy and coral", font: fontFor(layout), break: S.BREAK_LAYOUTS.includes(layout) ? 3 : null, picture: null }, o);
const errors = (cover, book) => K.checks.run(cover, { book }).filter((x) => x.sev === "error");

/** The front's text layers top to bottom. */
function frontText(cover) {
  const g = K.geo.geo(cover.fmt);
  return cover.layers.filter((l) => l.type === "text" && !l.hidden && !l.noExport && l.x + l.w / 2 > g.foldR).sort((a, b) => a.y - b.y);
}
/** Throws unless no front text layer reaches the next one or the front's bottom margin, and no title or rest word breaks inside. */
function assertClean(cover, label) {
  const g = K.geo.geo(cover.fmt), L = frontText(cover);
  for (let i = 0; i < L.length; i++) {
    const end = L[i].y + TL.height(L[i]);
    const limit = i + 1 < L.length ? L[i + 1].y : g.liveFront.y1 - 17.5;
    assert(end <= limit + 1e-6, `${label}: ${L[i].src} ends at ${end.toFixed(2)}, past ${limit.toFixed(2)}`);
  }
  for (const l of cover.layers.filter((x) => x.src === "title" || x.src === "titlerest")) {
    const shown = l.caps ? l.text.toUpperCase() : l.text;
    for (const w of shown.split(/\s+/).filter(Boolean)) assert(TL.runW(l, w) <= l.w + 1e-9, `${label}: "${w}" is wider than the ${l.src} box`);
  }
}

/* ── lists (plan §3) ── */

Deno.test("FONTS: 20 title fonts in 4 groups (Serif 8, Slab 2, Sans 6, Condensed 4); stack and bold take the Condensed 4", () => {
  assertEquals(S.FONT_GROUPS.map(([g, f]) => [g, f.length]), [["Serif", 8], ["Slab", 2], ["Sans", 6], ["Condensed", 4]]);
  assertEquals(S.FONTS, S.FONT_GROUPS.flatMap(([, f]) => f));
  assertEquals(new Set(S.FONTS).size, 20);
  assertEquals(S.CONDENSED, ["Bebas Neue", "Anton", "Oswald", "Barlow Condensed"]);
  assertEquals(S.BREAK_LAYOUTS, ["stack", "bold"]);
  assertEquals(S.PHOTO_LAYOUTS, ["picfull", "picband", "arch"]);
  assertEquals(S.MIN_RATIO, 4.5);
});

/* ── layouts.js: the optional split ── */

Deno.test("layouts: no split, {} and split 3 give the same cover as before, on every layout", () => {
  const B = { title: title(9), subtitle: BOOK.subtitle, pen: BOOK.pen };
  for (const k of K.layouts.KEYS) {
    const a = K.layouts.build(k, B, G6, 1);
    assertEquals(K.layouts.build(k, B, G6, 1, undefined, {}), a, k);
    assertEquals(K.layouts.build(k, B, G6, 1, undefined, { split: 3 }), a, k);
  }
});

Deno.test("layouts: split n puts n words in the big title (stack stacked, bold one line) and the rest on the rest line", () => {
  const B = { title: title(6), subtitle: "", pen: "" };
  for (const n of [1, 2, 3, 4]) {
    for (const [k, sep] of [["stack", "\n"], ["bold", " "]]) {
      const L = K.layouts.build(k, B, G6, 1, undefined, { split: n }).layers;
      assertEquals(L.find((l) => l.src === "title").text, WORDS.slice(0, n).map((w) => w.toUpperCase()).join(sep), `${k} ${n}`);
      assertEquals(L.find((l) => l.src === "titlerest").text, WORDS.slice(n, 6).join(" "), `${k} ${n}`);
    }
  }
  // all the words in the big title: no rest line
  assertEquals(K.layouts.build("stack", { title: title(2) }, G6, 1, undefined, { split: 4 }).layers.some((l) => l.src === "titlerest"), false);
  // a layout with no big title ignores split
  assertEquals(K.layouts.build("band", B, G6, 1, undefined, { split: 1 }), K.layouts.build("band", B, G6, 1));
});

/* ── build ── */

Deno.test("build: the idea's layout, palette and title font; the weight snaps to a file; body text keeps the layout's fonts (Q4)", () => {
  const plain = K.layouts.build("band", BOOK, G6, 1);
  const c = S.build(idea("band", { palette: "Forest", font: "DM Serif Display" }), BOOK, G6, 1);
  assertEquals(c.layout, "band");
  assertEquals(c.fmt, G6);
  const t = c.layers.find((l) => l.src === "title");
  assertEquals([t.font, t.weight], ["DM Serif Display", 400]);          // 700 has no file: 400
  const swapped = K.palettes.swap(plain.layers, plain.bg, K.palettes.PALETTES.find((p) => p[0] === "Forest")[1]);
  assertEquals(c.bg, swapped.bg);
  for (const l of c.layers.filter((x) => x.src !== "title")) {
    const p = plain.layers.find((x) => x.id === l.id);
    if (l.type === "text") assertEquals([l.font, l.weight], [p.font, p.weight], l.src);
  }
  assertEquals(S.build(idea("center", { font: "Inter" }), BOOK, G6, 1).layers.find((l) => l.src === "title").weight, 700);
  assertEquals(S.build(idea("stack", { font: "Oswald" }), BOOK, G6, 1).layers.find((l) => l.src === "title").weight, 400);
  // the rest line keeps IBM Plex Sans 700
  const r = S.build(idea("bold", { font: "Barlow Condensed", break: 2 }), BOOK, G6, 1).layers.find((l) => l.src === "titlerest");
  assertEquals([r.font, r.weight, r.text], ["IBM Plex Sans", 700, "for Seniors"]);
});

Deno.test("build: null for Blank, an unknown layout, palette or font, and a break that is not 1 to 4 on stack or bold", () => {
  assertEquals(S.build(idea("blank"), BOOK, G6, 1), null);
  assertEquals(S.build(idea("nope"), BOOK, G6, 1), null);
  assertEquals(S.build(idea("band", { palette: "Pink" }), BOOK, G6, 1), null);
  assertEquals(S.build(idea("band", { font: "Comic Sans" }), BOOK, G6, 1), null);
  for (const b of [0, 5, 1.5, null, "2"]) assertEquals(S.build(idea("stack", { break: b }), BOOK, G6, 1), null, String(b));
  assert(S.build(idea("stack", { break: 1 }), BOOK, G6, 1));
});

Deno.test("C1b passes: every layout × break 1 to 4 × titles of 1 to 9 words, on 4 trims", () => {
  let built = 0;
  for (const fmt of [G6, { trim: "5x8", pages: 120, paper: "cream" }, { trim: "8.5x11", pages: 54, paper: "white" }, { trim: "8x10", pages: 300, paper: "white" }]) {
    for (const k of LAYOUTS) {
      for (let n = 1; n <= 9; n++) {
        const B = { title: title(n), subtitle: BOOK.subtitle, pen: BOOK.pen };
        for (const br of S.BREAK_LAYOUTS.includes(k) ? [1, 2, 3, 4] : [null]) {
          const c = S.build(idea(k, { break: br }), B, fmt, 1);
          assert(c, `${k} ${n} words break ${br} at ${fmt.trim}: dropped`);
          assertEquals(K.checks.run(c, { book: B }).filter((x) => x.code === "C1b"), [], `${k} ${n} ${br}`);
          built++;
        }
      }
    }
  }
  assertEquals(built, 4 * 9 * (10 + 2 * 4));
});

/* ── fitTitle ── */

/** The size fitTitle must pick: the largest layout size − k × 0.5 (not under 60%) where every word fits and the stack ends above the pen name. */
function expected(c0, B, sub0) {
  const t = Object.assign({}, c0.find((l) => l.src === "title")), r = c0.find((l) => l.src === "titlerest"), sub = c0.find((l) => l.src === "subtitle"), pen = c0.find((l) => l.src === "pen");
  for (let k = 0; t.size - 0 >= 0; k++) {
    const s = c0.find((l) => l.src === "title").size - k * 0.5;
    if (s < c0.find((l) => l.src === "title").size * 0.6 - 1e-9) return null;
    t.size = s;
    let y = t.y + TL.height(t);
    if (r) y = y + K.layouts.REST.gap + TL.height(r);
    y = Math.max(sub0, y + K.layouts.REST.subGap) + TL.height(sub);
    if (t.text.split(/\s+/).every((w) => TL.runW(t, w) <= t.w + 1e-9) && y <= pen.y + 1e-9) return s;
  }
}

Deno.test("fitTitle: steps down by 0.5 pt to the largest size that fits (a wide word, a tall stack); the subtitle follows; nothing overlaps", () => {
  const cases = [
    ["band", "Playfair Display", null, "Counterrevolutionaries", 30.5],                                                          // width: 400 px at 34 pt in a 360 px box
    ["stack", "Bebas Neue", 4, "Unbreakable Mindfulness Strategies Handbook for Exhausted Family Caregivers Everywhere", 56], // height and width
    ["band", "Source Serif 4", null, BOOK.title, 34],                                                                            // fits as it is
  ];
  for (const [k, font, br, t, want] of cases) {
    const B = { title: t, subtitle: BOOK.subtitle, pen: BOOK.pen };
    const c = S.build(idea(k, { font, break: br }), B, G6, 1);
    const plain = K.palettes.swap(K.layouts.build(k, B, G6, 1, undefined, br ? { split: br } : undefined).layers, "#FFFFFF", K.palettes.PALETTES[0][1]).layers;
    plain.find((l) => l.src === "title").font = font;
    const home = K.layouts.build(k, Object.assign({}, B, { title: "" }), G6, 1).layers.find((l) => l.src === "subtitle").y;
    assertEquals(c.layers.find((l) => l.src === "title").size, want, `${k} ${t}`);
    assertEquals(expected(plain, B, home), want, `${k} ${t}: the reference walk`);
    assertClean(c, `${k} ${t}`);
  }
});

Deno.test("fitTitle: on stack and bold the subtitle sits at its own layout place, or under the rest line when that reaches it (addRest)", () => {
  for (const k of S.BREAK_LAYOUTS) {
    for (let n = 1; n <= 12; n++) {
      for (const br of [1, 2, 3, 4]) {
        const B = { title: WORDS.slice(0, n).join(" "), subtitle: BOOK.subtitle, pen: BOOK.pen };
        const c = S.build(idea(k, { break: br }), B, G6, 1);
        if (!c) continue;
        const home = K.layouts.build(k, Object.assign({}, B, { title: "" }), G6, 1).layers.find((l) => l.src === "subtitle").y;
        const t = c.layers.find((l) => l.src === "title"), r = c.layers.find((l) => l.src === "titlerest"), sub = c.layers.find((l) => l.src === "subtitle");
        const above = r ? r.y + TL.height(r) : t.y + TL.height(t);
        if (r) assertEquals(r.y, t.y + TL.height(t) + K.layouts.REST.gap, `${k} ${n} ${br}`);
        assertEquals(sub.y, Math.max(home, above + K.layouts.REST.subGap), `${k} ${n} ${br}`);
      }
    }
  }
});

Deno.test("fitTitle: a title that fits keeps the layout's size and the subtitle's place", () => {
  for (const k of LAYOUTS) {
    const plain = K.layouts.build(k, BOOK, G6, 1), c = S.build(idea(k, { font: plain.layers.find((l) => l.src === "title").font }), BOOK, G6, 1);
    const sz = (L, s) => L.find((l) => l.src === s);
    assertEquals(sz(c.layers, "title").size, sz(plain.layers, "title").size, k);
    assert(sz(c.layers, "subtitle").y >= sz(plain.layers, "subtitle").y - 1e-9, k);
  }
});

Deno.test("F3: every layout × every font × hard titles gives a clean cover or null (dropped), never an overflow", () => {
  const LONG = "Pneumonoultramicroscopicsilicovolcanoconiosis";
  const cases = {
    "no subtitle": { title: BOOK.title, subtitle: "", pen: BOOK.pen },
    "no pen name": { title: BOOK.title, subtitle: BOOK.subtitle, pen: "" },
    "9 words": { title: title(9), subtitle: BOOK.subtitle, pen: BOOK.pen },
    "12 words": { title: title(12), subtitle: BOOK.subtitle, pen: BOOK.pen },
    "one very long word": { title: LONG, subtitle: BOOK.subtitle, pen: BOOK.pen },
  };
  let nulls = 0, clean = 0;
  for (const k of LAYOUTS) {
    for (const font of S.BREAK_LAYOUTS.includes(k) ? S.CONDENSED : S.FONTS) {
      for (const [name, B] of Object.entries(cases)) {
        for (const br of S.BREAK_LAYOUTS.includes(k) ? [1, 4] : [null]) {
          const c = S.build(idea(k, { font, break: br }), B, G6, 1);
          if (!c) { nulls++; continue; }
          assertClean(c, `${k} ${font} ${name} ${br}`);
          assertEquals(errors(c, B), [], `${k} ${font} ${name} ${br}`);
          clean++;
        }
      }
    }
  }
  assert(nulls > 0 && clean > 0, `${nulls} dropped, ${clean} clean`);
  // the very long word never fits at 60% on a 6 × 9 front: dropped everywhere
  for (const k of LAYOUTS) assertEquals(S.build(idea(k), cases["one very long word"], G6, 1), null, k);
});

/* ── contrast ── */

Deno.test("titleContrast: C12 shows exactly when the ratio is under 4.5, with its number; a photo gives no ratio (C13)", () => {
  for (const k of LAYOUTS) {
    for (const p of PALS) {
      const c = S.build(idea(k, { palette: p }), BOOK, G6, 1);
      const tc = K.checks.titleContrast(c);
      const items = K.checks.run(c);
      const c12 = items.find((x) => x.code === "C12"), c13 = items.find((x) => x.code === "C13");
      if (tc.ratio == null) {
        assertEquals(c12, undefined, `${k} ${p}`);
        assertEquals(!!c13, tc.photo, `${k} ${p}`);
      } else {
        assertEquals(!!c12, tc.ratio < 4.5, `${k} ${p} ${tc.ratio}`);
        if (c12) assert(c12.msg.includes(`(contrast ${tc.ratio.toFixed(1)} : 1`), c12.msg);
      }
    }
  }
  assertEquals(K.checks.titleContrast({ fmt: G6, bg: "#FFFFFF", layers: [] }), null);
  assertEquals(K.checks.titleContrast(S.build(idea("picfull"), BOOK, G6, 1)), { id: S.build(idea("picfull"), BOOK, G6, 1).layers.find((l) => l.src === "title").id, ratio: null, photo: true });
});

Deno.test("keep: drops a fit failure and a low contrast idea, keeps photo layouts, and counts both in one line", () => {
  // No ready layout × palette gives a title under 4.5 : 1 (the titleContrast test above walks the 72), so a low
  // ratio is faked for the center layout only.
  const B = { title: "Counterrevolutionaries for Busy People", subtitle: BOOK.subtitle, pen: BOOK.pen };
  const fitDrop = idea("stack", { break: 1 });       // COUNTERREVOLUTIONARIES alone is wider than the stack box at 60%
  const lowIdea = idea("center");                     // fits (smaller), then the faked contrast drops it
  assertEquals(S.build(fitDrop, B, G6, 1), null);
  assert(S.build(lowIdea, B, G6, 1));
  const withReal = S.keep([fitDrop, lowIdea, idea("picfull")], B, G6, 1);
  assertEquals([withReal.kept.map((x) => x.cover.layout), withReal.dropped, withReal.note], [["center", "picfull"], 1, "1 idea was left out because its title was hard to read."]);
  const real = K.checks.titleContrast;
  K.checks.titleContrast = (c) => (c.layout === "center" ? Object.assign(real(c), { ratio: 2.1 }) : real(c));
  try {
    const r = S.keep([fitDrop, lowIdea, idea("picfull"), idea("band", { font: "Inter" })], B, G6, 1);
    assertEquals(r.kept.map((x) => x.cover.layout), ["picfull", "band"]);   // a photo has no ratio: it stays
    assertEquals([r.dropped, r.note], [2, "2 ideas were left out because their titles were hard to read."]);
    assertEquals(r.kept[0].idea, idea("picfull"));
  } finally { K.checks.titleContrast = real; }
  assertEquals(S.keep([idea("band")], BOOK, G6, 1).note, "");
  assertEquals([S.leftOut(0), S.leftOut(3)], ["", "3 ideas were left out because their titles were hard to read."]);
});

/* ── Use this (Q6) ── */

Deno.test("confirmText: own pictures and spine text leaving the cover, or null when nothing leaves", () => {
  const M = K.model;
  const pic = (id) => M.imageLayer(id, { asset: "a" + id }), sample = (id) => M.imageLayer(id, {}), spine = (id) => M.textLayer(id, { src: "spine", text: "X" });
  assertEquals(S.confirmText([sample(1), M.textLayer(2, { src: "title", text: "T" })]), null);
  assertEquals(S.confirmText([pic(1), pic(2), spine(3)]), "Your 2 own pictures and the spine text leave the cover. Undo brings them back.");
  assertEquals(S.confirmText([pic(1), spine(3)]), "Your own picture and the spine text leave the cover. Undo brings them back.");
  assertEquals(S.confirmText([pic(1), pic(2), sample(3)]), "Your 2 own pictures leave the cover. Undo brings them back.");
  assertEquals(S.confirmText([pic(1)]), "Your own picture leaves the cover. Undo brings it back.");
  assertEquals(S.confirmText([spine(3)]), "The spine text leaves the cover. Undo brings it back.");
});

Deno.test("the idea's layout key is a ready key: model.normalize keeps it and every layer", () => {
  for (const k of LAYOUTS) {
    const c = S.build(idea(k), BOOK, G6, 1);
    const n = K.model.normalize({ fmt: c.fmt, bg: c.bg, layers: c.layers, layout: c.layout });
    assertEquals(n.layout, k);
    assertEquals(n.layers.length, c.layers.length, k);
    assertEquals(n.layers.find((l) => l.src === "title").size, c.layers.find((l) => l.src === "title").size, k);
  }
});

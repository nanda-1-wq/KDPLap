// v3 stage 3, Part 4: the 5 story pictures (js/aplus/templates.js) and the standing cover (js/aplus/cover-part.js).
// Plan section 4: built only from book data and the AI words when given; colors from the cover with text at
// 4.5 : 1 or more; text shrinks to 28 px at most, then wraps, then is cut at a whole word with an amber note;
// fewer facts, fewer cards; an empty card is never drawn; nothing is invented.
//   deno test --allow-read tests/aplus-templates.test.js
// Widths here come from 09's stub measure (0.55 em a character); the browser goldens use the real fonts.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { A, BOOKS, K, R } from "./lib/aplus-load.js";
import { ids } from "./lib/aplus-cases.js";

const T = A.templates, M = A.model, P = A.coverPart;
const COVER = BOOKS.cover(K);
const run = (facts, words) => T.page(facts, words, { ids: ids() });
const byRole = (page) => Object.fromEntries(page.modules.map((m) => [m.role, m.pics[0]]));
const texts = (pic) => pic.layers.filter((l) => l.type === "text");
const cards = (pic) => pic.layers.filter((l) => l.type === "shape" && l.name === "card");
const markers = (pic) => pic.layers.filter((l) => M.isMarker(l));

const VARIANTS = () => [
  ["full book with words", BOOKS.full(COVER), BOOKS.words()],
  ["full book, book only", BOOKS.full(COVER), null],
  ["thin book", BOOKS.thin(), null],
  ["long texts with words", BOOKS.long(COVER), BOOKS.words()],
  ["long texts, book only", BOOKS.long(COVER), null],
];

/** Every string the pictures may show: the book's facts, the AI words and the 2 fixed headings of design 99.
    The focus tags are not here: no picture shows them (STOP 4 review, item 4). */
function sources(facts, words) {
  const out = [facts.title, facts.promise, facts.approach, ...facts.points, ...facts.chapters.map((c) => c.title), ...Object.values(T.LABELS || {})];
  for (const w of Object.values(words || {})) {
    out.push(w.headline, w.line);
    for (const it of w.items || []) if (it) out.push(it.title, it.line);
  }
  return out.filter((s) => typeof s === "string" && s.trim());
}
/** A text is a source, or the start of one that ends at a sentence end (the first sentence) or, cut, at a whole word with "…". */
function fromBook(text, list) {
  const cut = text.endsWith("…"), base = cut ? text.slice(0, -1) : text;
  return list.some((s) => {
    if (s === text) return true;
    if (!s.startsWith(base) || s.length === base.length) return false;
    const next = s[base.length];
    if (/[\p{L}\p{N}]/u.test(next)) return false;   // a whole word only
    return cut || /[.!?]$/.test(base);
  });
}
const shownPx = (l) => Math.round(M.textPx(l) * 10) / 10;
const inside = (l, c) => { const cx = l.x + l.w / 2, cy = l.y + 4; return cx > c.x && cx < c.x + c.w && cy > c.y && cy < c.y + c.h; };

Deno.test("aplus templates: the full book with words makes the 5 pictures in order, each from its template", () => {
  const facts = BOOKS.full(COVER), words = BOOKS.words(), page = run(facts, words);
  assertEquals(page.modules.map((m) => [m.type, m.role, m.pics.length]), M.ROLES.map((r) => ["image_header", r, 1]));
  assert(M.pageOk(page.modules));
  for (const m of page.modules) {
    const p = m.pics[0];
    assertEquals(p.made, { template: m.role, key: T.key(m.role, facts) });
    assertEquals([p.alt, p.prompt, p.own], [words[m.role].alt, words[m.role].prompt, null]);
    assertEquals(m.text, { heading: "", body: "" });   // the optional text under the picture starts empty
  }
  const pic = byRole(page);
  assertEquals(markers(pic.promise).map((l) => l.look), ["standing"]);
  assertEquals(markers(pic.change).map((l) => l.look), ["devices"]);
  assertEquals([cards(pic.method).length, cards(pic.benefits).length, cards(pic.inside).length], [3, 4, 4]);
  assertEquals(page.notes, []);
});

Deno.test("aplus templates: the AI words go where the plan puts them", () => {
  const facts = BOOKS.full(COVER), words = BOOKS.words(), pic = byRole(run(facts, words));
  const shown = (p) => texts(p).map((l) => l.text);
  assertEquals(shown(pic.promise), [words.promise.headline, words.promise.line]);
  assertEquals(shown(pic.method), [words.method.headline, words.method.line, ...words.method.items.flatMap((c) => [c.title, c.line])]);
  // a card line that the server dropped (null) leaves the card with its title only
  assertEquals(shown(pic.benefits), [words.benefits.headline, ...words.benefits.items.flatMap((c) => [c.title, c.line]).filter(Boolean)]);
  // inside: the chapter title comes from the outline, by number; the AI gives the line
  assertEquals(shown(pic.inside), [words.inside.headline, words.inside.line,
    ...words.inside.items.flatMap((it) => [facts.chapters[it.chapter - 1].title, it.line])]);
  assertEquals(shown(pic.change), [words.change.headline, words.change.line]);
});

Deno.test("aplus templates: without AI words, only the book's own facts (plan section 4, third column)", () => {
  const facts = BOOKS.full(COVER), pic = byRole(run(facts, null));
  const shown = (p) => texts(p).map((l) => l.text);
  assertEquals(shown(pic.promise), [facts.title, facts.promise]);
  // the first sentence of the approach, then the first 3 selling points
  assertEquals(shown(pic.method), ["Small blocks you can keep, short reviews that make it stick, and a study time matched to your energy.", ...facts.points.slice(0, 3)]);
  // design 99's fixed heading, then the selling points 02 did not use (never the focus tags)
  assertEquals(shown(pic.benefits), ["What This Book Helps You Do", ...facts.points.slice(3)]);
  assertEquals(shown(pic.inside), ["What’s Inside the Book", ...facts.chapters.slice(0, 4).map((c) => c.title)]);
  assertEquals(shown(pic.change), [facts.promise]);
  for (const p of Object.values(pic)) assertEquals([p.alt, p.prompt], ["", ""]);
});

for (const [name, facts, words] of VARIANTS()) {
  Deno.test(`aplus templates: ${name}: nothing invented, no empty text, no empty card`, () => {
    const page = run(facts, words), list = sources(facts, words);
    assert(M.pageOk(page.modules));
    for (const m of page.modules) {
      const p = m.pics[0];
      for (const l of texts(p)) {
        assert(l.text.trim() !== "", `${m.role}: an empty text`);
        assert(fromBook(l.text, list), `${m.role}: "${l.text}" is not from the book or the words`);
      }
      for (const c of cards(p)) assert(texts(p).some((l) => inside(l, c)), `${m.role}: a card with no words`);
    }
  });
  Deno.test(`aplus templates: ${name}: every text is 28 px or more, at 4.5 : 1 or more on what is under it`, () => {
    const page = run(facts, words);
    for (const m of page.modules) {
      const p = m.pics[0], ratio = T.contrasts(p);
      for (const l of texts(p)) {
        assert(shownPx(l) >= R.LIMITS.textPx, `${m.role}: "${l.text}" is ${shownPx(l)} px`);
        assert(typeof ratio[l.id] === "number" && ratio[l.id] >= 4.5, `${m.role}: "${l.text}" at ${ratio[l.id]} : 1`);
      }
    }
  });
}

Deno.test("aplus templates: a thin book draws fewer cards and no cover, and leaves out what it cannot fill", () => {
  const facts = BOOKS.thin(), page = run(facts, null), pic = byRole(page);
  assertEquals(page.modules.map((m) => m.role), ["promise", "method", "inside", "change"]);
  assertEquals(page.missing, [{ role: "benefits", why: "facts" }]);
  assertEquals(texts(pic.promise).map((l) => l.text), ["Calm Mornings", "Start the day without rushing."]);
  assertEquals(markers(pic.promise).length + markers(pic.change).length, 0);   // no cover: no cover drawn
  assertEquals(cards(pic.method).length, 1);    // one selling point: one card, and no heading (no approach)
  assertEquals(texts(pic.method).map((l) => l.text), ["A plan for the first hour"]);
  assertEquals(cards(pic.inside).length, 2);
  assertEquals(texts(pic.change).map((l) => l.text), ["Start the day without rushing."]);
});

Deno.test("aplus templates: an empty book draws nothing at all", () => {
  const page = run(BOOKS.empty(), null);
  assertEquals(page.modules, []);
  assertEquals(page.missing.map((x) => x.role), M.ROLES);
  for (const role of M.ROLES) {
    const r = T.make(role, BOOKS.empty(), null, { ids: ids() });
    assertEquals([r.pic, r.why], [null, "facts"], role);
  }
  // the AI words alone are not enough: every picture stands on the book
  assertEquals(run(BOOKS.empty(), BOOKS.words()).modules, []);
});

Deno.test("aplus templates: a cover alone is not a picture; with a title it is", () => {
  const facts = Object.assign(BOOKS.empty(), { cover: COVER });
  assertEquals(T.make("promise", facts, null, { ids: ids() }).pic, null);
  const p = T.make("promise", Object.assign(facts, { title: "Calm Mornings" }), null, { ids: ids() }).pic;
  assertEquals([texts(p).length, markers(p).length], [1, 1]);
});

Deno.test("aplus templates: AI cards that are null or empty are left out, and so is a chapter the outline does not have", () => {
  const facts = BOOKS.full(COVER), words = BOOKS.words();
  words.method.items = [words.method.items[0], null, { title: " ", line: "x" }];
  words.inside.items = [{ chapter: 99, line: "Not there." }, words.inside.items[1]];
  words.benefits.items = [null, null, null, null];
  const pic = byRole(run(facts, words));
  assertEquals(cards(pic.method).length, 1);
  assertEquals(cards(pic.inside).length, 1);
  assertEquals(texts(pic.inside).map((l) => l.text).includes("Not there."), false);
  // no usable AI card: the book's own cards, as without words
  assertEquals(texts(pic.benefits).slice(1).map((l) => l.text), facts.points.slice(3));
});

Deno.test("aplus templates: the fixed headings of design 99 are labels, the same for every book, and only without AI words", () => {
  assertEquals(T.LABELS, { benefits: "What This Book Helps You Do", inside: "What’s Inside the Book" });
  const thin = byRole(run(BOOKS.thin(), null));
  assertEquals(texts(thin.inside)[0].text, T.LABELS.inside);
  // with words the AI headline stands there; 02 keeps the approach's first sentence (no label)
  const words = byRole(run(BOOKS.full(COVER), BOOKS.words()));
  assertEquals([texts(words.benefits)[0].text, texts(words.inside)[0].text], [BOOKS.words().benefits.headline, BOOKS.words().inside.headline]);
  const w = BOOKS.words(); w.benefits.headline = null; w.inside.headline = " ";
  const blank = byRole(run(BOOKS.full(COVER), w));
  assertEquals([texts(blank.benefits)[0].text, texts(blank.inside)[0].text], [T.LABELS.benefits, T.LABELS.inside]);
  assertEquals(Object.values(T.LABELS).includes(texts(byRole(run(BOOKS.full(COVER), null)).method)[0].text), false);
});

Deno.test("aplus templates: 03 without AI words is the selling points 02 does not use, 2 at least; the focus tags never", () => {
  const base = BOOKS.full(COVER);
  const draw = (edit) => { const f = BOOKS.full(COVER); edit(f); return run(f, null); };
  assertEquals(cards(byRole(run(base, null)).benefits).length, 2);
  let p = draw((f) => { f.points = f.points.slice(0, 4); });           // 1 left after 02's 3
  assertEquals([byRole(p).benefits, p.missing], [undefined, [{ role: "benefits", why: "facts" }]]);
  p = draw((f) => { f.points = []; });                                  // focus tags alone draw no 03
  assertEquals([byRole(p).benefits, p.missing.some((x) => x.role === "benefits")], [undefined, true]);
  p = draw((f) => { f.points = [...f.points, "Plans that bend when a week goes wrong", "Reviews that bring back old lessons", "One more"]; });
  assertEquals(texts(byRole(p).benefits).slice(1).map((l) => l.text), [...base.points.slice(3), "Plans that bend when a week goes wrong", "Reviews that bring back old lessons"]);
  for (const page of [run(base, null), p]) assertEquals(texts(byRole(page).benefits).some((l) => base.tags.includes(l.text)), false);
});

/** The card texts of a picture, row by row: [{ titles: [size], lines: [size] }] (a card's first text is its title). */
function rowSizes(pic) {
  const rows = new Map();
  for (const c of cards(pic)) {
    const [title, line] = texts(pic).filter((l) => inside(l, c));
    const r = rows.get(c.y) || { titles: [], lines: [] };
    r.titles.push(title.size); if (line) r.lines.push(line.size);
    rows.set(c.y, r);
  }
  return [...rows.values()];
}
const allRows = (page) => page.modules.flatMap((m) => rowSizes(m.pics[0]).map((r) => ({ role: m.role, ...r })));
const one = (a) => new Set(a).size <= 1;

Deno.test("aplus templates: one text size for the card titles and one for the card lines, in each row and in the 2 x 2 grid", () => {
  const words = BOOKS.words();
  words.method.items[1].title = "Understanding Reviews";                 // a long word: this card alone would shrink
  words.benefits.items[1].title = "Remembering";
  const page = run(BOOKS.full(COVER), words);
  for (const r of allRows(page)) {
    assert(one(r.titles), `${r.role}: titles at ${r.titles}`);
    assert(one(r.lines), `${r.role}: lines at ${r.lines}`);
  }
  // the grid shares one size over its 2 rows too
  const grid = rowSizes(byRole(page).inside);
  assert(one(grid.flatMap((r) => r.titles)) && one(grid.flatMap((r) => r.lines)), JSON.stringify(grid));
  // the shared size is the largest at which every card fits: the long word sets it, and no card is cut
  const m = byRole(page).method, sizes = rowSizes(m)[0].titles;
  assert(sizes[0] < Math.round(32 * 72 / 70 * 100) / 100 && sizes[0] >= M.MIN_PT, String(sizes[0]));   // under the 32 px start
  assertEquals(page.notes, []);
});

for (const [name, facts, words] of VARIANTS()) {
  Deno.test(`aplus templates: ${name}: one size a row for card titles and card lines`, () => {
    for (const r of allRows(run(facts, words))) assert(one(r.titles) && one(r.lines), `${r.role}: ${JSON.stringify(r)}`);
  });
}

Deno.test("aplus templates: fit keeps the start size when the text fits", () => {
  const r = T.fit({ text: "Short words", font: "IBM Plex Sans", weight: 700, w: 800, maxH: 200, start: 56 });
  assertEquals([r.px, r.cut, r.text], [56, false, "Short words"]);
  assertEquals(r.size, Math.round(56 * 72 / 70 * 100) / 100);
});

Deno.test("aplus templates: fit shrinks first, never under 28 px, and wraps on the way", () => {
  const text = "Study in ten minutes a day, even after a full shift";
  const r = T.fit({ text, font: "IBM Plex Sans", weight: 700, w: 500, maxH: 150, start: 56 });
  assert(r.px < 56 && r.px >= 28, String(r.px));
  assertEquals([r.cut, r.text], [false, text]);
  assert(r.lines >= 2 && r.h <= 150, `${r.lines} lines, ${r.h} px`);
  // one px bigger would not fit: the largest size that fits
  const bigger = T.fit({ text, font: "IBM Plex Sans", weight: 700, w: 500, maxH: 150, start: r.px + 1 });
  assertEquals(bigger.px, r.px);
});

Deno.test("aplus templates: fit cuts at a whole word at 28 px, with an ellipsis, when nothing else fits", () => {
  const text = "Learn to study in short, regular sessions that fit around a full-time job, family time and a long commute";
  const r = T.fit({ text, font: "IBM Plex Sans", weight: 400, w: 300, maxH: 70, start: 34 });
  assertEquals([r.px, r.size, r.cut], [28, M.MIN_PT, true]);
  assert(r.text.endsWith("…") && r.h <= 70, r.text);
  const base = r.text.slice(0, -1);
  assert(text.startsWith(base) && !/[\p{L}\p{N}]/u.test(text[base.length]), r.text);
  assert(!/[,;:\s]$/.test(base), "no comma or space before the ellipsis");
  // the longest whole-word start that fits: one more word does not
  const more = text.slice(0, text.indexOf(" ", base.length + 1) > 0 ? text.indexOf(" ", base.length + 1) : text.length) + "…";
  const l = { font: "IBM Plex Sans", weight: 400, size: M.MIN_PT, w: 300, ls: 0, caps: false };
  assert(K.textlayout.lines({ ...l, text: more }).length * K.textlayout.lineH(l) > 70);
  assertEquals(T.fit({ text: "  ", font: "IBM Plex Sans", weight: 400, w: 300, maxH: 70, start: 34 }), null);
});

Deno.test("aplus templates: a cut text gives an amber note that names the picture, the layer and the whole text", () => {
  const facts = BOOKS.long(COVER), page = run(facts, null);
  assert(page.notes.length >= 3, `${page.notes.length} notes`);
  for (const n of page.notes) {
    assertEquals([n.level, n.code], ["amber", "text_cut"]);
    const m = page.modules.find((x) => x.pics[0].id === n.picture), l = m.pics[0].layers.find((x) => x.id === n.layer);
    assertEquals([m.role, l.size, l.text], [n.role, M.MIN_PT, n.shown]);
    assert(n.text.startsWith(n.shown.slice(0, -1)) && n.text.length > n.shown.length);
    assertEquals(n.words, `Module ${String(page.modules.indexOf(m) + 1).padStart(2, "0")}: the text was too long, so it ends at “${n.shown.slice(-21, -1).trim()}”. Make it shorter here or in your book.`);
  }
});

Deno.test("aplus templates: the key of a picture is the facts it reads, not the AI words and not the cover's layout", () => {
  const f = BOOKS.full(COVER), k = Object.fromEntries(M.ROLES.map((r) => [r, T.key(r, f)]));
  for (const r of M.ROLES) assert(M.ID.test(k[r]) && k[r].length === 16, k[r]);
  assertEquals(new Set(Object.values(k)).size, 5);
  const changed = (edit) => { const g = BOOKS.full(COVER); edit(g); return M.ROLES.filter((r) => T.key(r, g) !== k[r]); };
  assertEquals(changed((g) => { g.promise = "Another promise."; }), ["promise", "change"]);
  assertEquals(changed((g) => { g.title = "Another Title"; }), ["promise"]);
  assertEquals(changed((g) => { g.approach = "Another way."; }), ["method"]);
  assertEquals(changed((g) => { g.points[0] = "Another point"; }), ["method"]);
  assertEquals(changed((g) => { g.points[4] = "Another point"; }), ["benefits"]);
  assertEquals(changed((g) => { g.tags = []; }), []);   // no picture shows the focus tags
  assertEquals(changed((g) => { g.chapters[6].title = "Another chapter"; }), ["inside"]);
  assertEquals(changed((g) => { g.cover = null; }), M.ROLES);                       // colors, fonts and the cover itself
  assertEquals(changed((g) => { g.cover = { ...COVER, bg: "#7A2E2E" }; }), M.ROLES); // a cover color
  assertEquals(changed((g) => { g.cover = { ...COVER, fmt: { ...COVER.fmt, pages: 300 } }; }), []);   // drawn live
  assertEquals(changed((g) => { g.subtitle = "x"; g.pen = "y"; g.lacks = ["z"]; }), []);  // not read
  // a picture made with words has the same key: the words come from these facts
  assertEquals(byRole(run(f, BOOKS.words())).inside.made.key, k.inside);
});

Deno.test("aplus templates: colors come from the cover, and the text colors reach 4.5 : 1", () => {
  const L = T.look(COVER), cols = new Set([COVER.bg, ...COVER.layers.flatMap((l) => [l.color, l.fill]).filter(Boolean)]);
  assert(cols.has(L.dark), `dark ${L.dark}`);
  assert(K.palettes.lum(L.dark) < K.palettes.lum(L.light));
  assert(K.palettes.contrast(L.onDark, L.dark) >= 4.5 && K.palettes.contrast(L.onLight, L.light) >= 4.5);
  assertEquals([L.title.font, L.title.weight], [COVER.layers.find((l) => l.src === "title").font, COVER.layers.find((l) => l.src === "title").weight]);
  // no cover: the gray of 09's Charcoal palette, never a made-up brand color
  const N = T.look(null);
  assertEquals([N.dark, N.light, N.title.font, N.body.font], ["#2B2B28", "#F3F3F1", "Source Serif 4", "IBM Plex Sans"]);
  // a cover with only middle grays still gets readable text (white or black, the better one)
  const gray = { ...COVER, bg: "#777777", layers: COVER.layers.map((l) => ({ ...l, color: "#888888", fill: "#808080" })) };
  const G = T.look(gray);
  for (const [ink, under] of [[G.onDark, G.dark], [G.onLight, G.light], [G.onCard, G.card], [G.onTile, G.tile]]) assert(K.palettes.contrast(ink, under) >= 4.5, `${ink} on ${under}`);
});

Deno.test("aplus templates: the cards' icons are 09 icon shapes, kept by 09's normalizer", () => {
  const pic = byRole(run(BOOKS.full(COVER), null));
  for (const p of [pic.method, pic.benefits, pic.inside]) {
    const icons = p.layers.filter((l) => l.kind === "icon");
    assertEquals(icons.length, cards(p).length);
    for (const l of icons) assertEquals(K.model.normalizeLayer(l), l);
  }
});

Deno.test("aplus templates: the pictures pass the A+ rules, with the facts the page will give them", () => {
  for (const [words, red] of [[BOOKS.words(), []], [null, ["alt_missing"]]]) {
    const facts = BOOKS.full(COVER), page = run(facts, words);
    const pictures = Object.fromEntries(page.modules.map((m) => [m.pics[0].id, {
      key: T.key(m.role, facts), contrast: T.contrasts(m.pics[0]),
      px: Object.fromEntries(texts(m.pics[0]).map((l) => [l.id, M.textPx(l)])),
    }]));
    const found = R.check(page.modules, { book: { title: facts.title, pen: facts.pen }, pictures });
    assertEquals([...new Set(found.filter((f) => f.level === "red").map((f) => f.rule))], red);
    assertEquals(found.filter((f) => ["text_small", "contrast", "book_changed", "picture_missing"].includes(f.rule)), []);
  }
});

Deno.test("aplus templates: with no cover, the note of the rules names the two pictures that would show it (Part 12b)", () => {
  const facts = { ...BOOKS.full(COVER), cover: null }, page = run(facts, null);
  assertEquals(R.coverless(page.modules).nums, ["01", "05"]);
  assertEquals(R.coverless(run(BOOKS.full(COVER), null).modules), null);
});

// ── The standing cover and the devices (geometry only; the drawing is checked by the browser goldens) ──

const inBox = (r, b) => r.x >= b.x - 1e-9 && r.y >= b.y - 1e-9 && r.x + r.w <= b.x + b.w + 1e-9 && r.y + r.h <= b.y + b.h + 1e-9;
const ptsIn = (pts, b) => pts.every(([x, y]) => x >= b.x - 1e-9 && x <= b.x + b.w + 1e-9 && y >= b.y - 1e-9 && y <= b.y + b.h + 1e-9);

Deno.test("aplus cover part: the front of the cover is 09's trim front, read from the live format", () => {
  const g = K.geo.geo(COVER.fmt);
  assertEquals(P.front(COVER.fmt), { x: g.foldR, y: g.b, w: g.trimW, h: g.trimH });
});

Deno.test("aplus cover part: flat and standing keep the cover's shape inside the marker's box", () => {
  const box = { x: 600, y: 60, w: 300, h: 480 }, aspect = 6 / 9;
  const flat = P.layout("flat", box, aspect);
  assert(inBox(flat.front, box));
  assert(Math.abs(flat.front.w / flat.front.h - aspect) < 1e-9);
  const st = P.layout("standing", box, aspect);
  assert(Math.abs(st.front.w / st.front.h - aspect) < 1e-9);
  assert(inBox(st.front, box) && ptsIn(st.spine, box));
  assert(Math.max(...st.spine.map((p) => p[0])) <= st.front.x + 1e-9);   // the spine is on the left of the front
  assert(st.shadow.cy > st.front.y + st.front.h - 1e-9 && st.shadow.cy + st.shadow.ry <= box.y + box.h + 1e-9);
  // a wide trim stays wide, a narrow box gives a smaller book
  const wide = P.layout("standing", { x: 0, y: 0, w: 120, h: 480 }, 8.5 / 11);
  assert(inBox(wide.front, { x: 0, y: 0, w: 120, h: 480 }));
});

Deno.test("aplus cover part: devices are a paperback, a tablet and a phone inside the box, the screens 1 : 1.6", () => {
  const box = { x: 180, y: 250, w: 610, h: 330 }, d = P.layout("devices", box, 6 / 9);
  for (const r of [d.book.front, d.tablet.frame, d.phone.frame]) assert(inBox(r, box), JSON.stringify(r));
  for (const s of [d.tablet.screen, d.phone.screen]) assert(Math.abs(s.h / s.w - 1.6) < 1e-9, JSON.stringify(s));
  assert(inBox(d.tablet.screen, d.tablet.frame) && inBox(d.phone.screen, d.phone.frame));
  assert(d.phone.frame.h < d.tablet.frame.h && d.tablet.frame.h < d.book.front.h + 1e-9);
  // the bottoms stand on one line
  const bottom = (r) => r.y + r.h;
  assert(Math.abs(bottom(d.tablet.frame) - bottom(d.phone.frame)) < 1e-9 && Math.abs(bottom(d.book.front) - bottom(d.phone.frame)) < 1e-9);
  assertEquals(P.layout("nothing", box, 6 / 9), null);
});

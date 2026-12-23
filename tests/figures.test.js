// deno test --allow-read tests/figures.test.js   (from the repo root)
// v4 Create image, Part 2: the figure format (js/shared/figures.js). The line rule against
// 0045_figures.sql, the 11 types, broken and hostile tokens, mask, drop and the numbers.
// The figures are in tests/fixtures/figure-cases.js. The files that read them (the editor's
// Markdown, the word count, the checks) are in tests/figures-text.test.js.
import { assert, assertEquals } from "jsr:@std/assert@1";
import "../js/shared/figures.js";
import { cutText } from "../supabase/functions/generate/lib/section_write.ts";
import { EMPTY, GOOD, LABELS, raw, rawOf, types, UNREADABLE } from "./fixtures/figure-cases.js";

const F = globalThis.kdpFigures;
const read = (p) => Deno.readTextFileSync(new URL(`../${p}`, import.meta.url));
const WORDS = JSON.parse(read("tests/fixtures/figure-words.json"));
const TOK = "{{figure:a.eyJ2IjoxfQ}}";
const len = (s) => [...s].length;

/* ── The line ── */

Deno.test("the line: one pattern, the text of 0045_figures.sql in all its three places", () => {
  const sql = read("supabase/migrations/0045_figures.sql").replace(/^\s*--.*$/gm, "");
  const found = [...sql.matchAll(/'(\^\[ \\t\]\*\\\{\\\{figure:[^']*)'/g)].map((m) => m[1]);
  assertEquals(found.length, 3);                                  // md_word_count, md_figure_count, write_join
  assertEquals(found[1], F.PATTERN);
  assertEquals(found[0], F.PATTERN.replace("([a-z])", "[a-z]"));
  assertEquals(found[2], F.PATTERN.replace("([a-z])", "[a-z]").replace("[ \\t]*$", "$"));
  // And no other copy in the app: the pattern is written once.
  const files = [];
  const walk = (dir) => { for (const e of Deno.readDirSync(new URL(`../${dir}`, import.meta.url))) e.isDirectory ? walk(`${dir}/${e.name}`) : e.name.endsWith(".js") && files.push(`${dir}/${e.name}`); };
  walk("js");
  assertEquals(files.filter((f) => /\{\\?\{figure|figure:\[/.test(read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""))), ["js/shared/figures.js"]);
});

Deno.test("the line: every case of figure-words.json, as md_figure_count", () => {
  for (const c of [...WORDS.plain, ...WORDS.not_figures]) assertEquals([F.count(c.text), F.find(c.text)], [0, []], c.name);
  for (const c of WORDS.figures) {
    assertEquals([F.count(c.text), F.count(c.text, "a"), F.count(c.text, null)], [c.figures, c.ai, c.figures], c.name);
    for (const f of F.find(c.text)) {
      assertEquals(c.text.slice(f.start, f.end), f.token, c.name);
      assertEquals(c.text.slice(f.lineStart, f.lineEnd).trim(), f.token, c.name);
      assertEquals(f.origin, f.token[9], c.name);
      assert(F.isToken(f.token));
    }
  }
  assertEquals([WORDS.plain.length, WORDS.not_figures.length, WORDS.figures.length], [18, 28, 16]);
});

Deno.test("the line: it ends at \\n only, never at \\r, U+2028 or U+2029", () => {
  for (const end of ["\r", "\r\n", "\u2028", "\u2029", "\u0085", "\v", "\f", "\u00a0"]) {
    assertEquals(F.count(`${TOK}${end}Sit.`), 0, `after: ${JSON.stringify(end)}`);
    if (end !== "\r\n") assertEquals(F.count(`Sit.${end}${TOK}`), 0, `before: ${JSON.stringify(end)}`);
    assertEquals(F.mask(`${TOK}${end}Sit.`), `${TOK}${end}Sit.`);
    assertEquals(F.drop(`${TOK}${end}Sit.`), `${TOK}${end}Sit.`);
  }
  assertEquals(F.count(`Sit.\r\n${TOK}\nLift.`), 1);              // the \r is on the line before
  for (const s of [` ${TOK}`, `${TOK} `, `${TOK}\n`, `\n${TOK}`, `x${TOK}`, `${TOK}${TOK}`, "", null, undefined, 5, {}]) assertEquals(F.isToken(s), false, JSON.stringify(s));
  assertEquals(F.count("{{figure:ä.eyJ2}}"), 0);
  for (const v of [null, undefined, 5, {}, ""]) assertEquals([F.find(v), F.count(v), F.mask(v), F.drop(v)], [[], 0, "", ""]);
  // The origin is compared, never used as a pattern (as t0045.sql).
  for (const o of [".", "[a-z]", "a|m", "%", "\\w", "", "A"]) assertEquals(F.count(TOK, o), 0, o);
});

/* ── The 11 types ── */

Deno.test("types: every type at its full size, with real, longest, Arabic, emoji, marks, CJK and code labels: out as it went in", () => {
  let n = 0;
  for (const [set, label] of Object.entries(LABELS)) {
    const all = types(label);
    assertEquals(Object.keys(all), [...F.TYPES.diagram, ...F.TYPES.infographic]);
    for (const [type, fig] of Object.entries(all)) {
      for (const origin of ["a", "m"]) {
        const token = F.encode(fig, origin);
        assert(token, `${set} ${type}: ${F.check(fig).error}`);
        assert(F.isToken(token) && token.length <= 8000, `${set} ${type}: ${token.length}`);
        assertEquals(F.find(`Sit.\n\n${token}\n\nLift.`)[0].origin, origin);
        assertEquals(F.decode(token), fig, `${set} ${type}`);
        assertEquals(F.encode(F.decode(token), origin), token);   // the same figure, the same bytes
        n++;
      }
    }
  }
  assertEquals(n, 154);
});

Deno.test("types: the longest texts are really at the limits (label 80, when 24, value and unit 12, caption 200, alt 500)", () => {
  const t = types(LABELS.longest);
  assertEquals(t.steps.items.map(len), Array(8).fill(80));
  assertEquals([len(t.timeline.items[0].when), len(t.numbers.items[0].value), len(t.bars.items.unit), len(t.steps.caption), len(t.steps.alt)], [24, 12, 12, 200, 500]);
  assertEquals([F.LABEL.warn, F.LABEL.max, F.CAPS.token, F.CAPS.perSection], [40, 80, 8000, 5]);
  // One more character anywhere, or one more entry: refused, with the reason.
  assertEquals(F.check({ ...t.steps, items: [...t.steps.items.slice(1), "a".repeat(81)] }).error, "long");
  assertEquals(F.check({ ...t.steps, items: [...t.steps.items, "a"] }).error, "count");
  assertEquals(F.check({ ...t.steps, caption: "a".repeat(201) }).error, "long");
  // Characters are code points: 80 emoji are 80, though JavaScript's length says 160.
  assertEquals(F.check({ ...GOOD, items: ["👍".repeat(80), "b"] }).error, null);
  assertEquals(F.check({ ...GOOD, items: ["👍".repeat(81), "b"] }).error, "long");
});

Deno.test("types: a full table of the longest CJK labels is over 8,000 characters: refused with \"size\", never cut", () => {
  const fig = types((_, max) => "語".repeat(max)).comparison;
  assertEquals([F.check(fig), F.encode(fig, "a")], [{ figure: null, error: "size" }, null]);
});

Deno.test("types: the fewest entries with every text empty can be read (Start empty)", () => {
  for (const [type, items] of Object.entries(EMPTY)) {
    const fig = { v: 1, kind: "drawing", type, items, caption: "", alt: "" };
    assertEquals(F.decode(F.encode(fig, "m")), fig, type);
    assertEquals(F.words(F.encode(fig, "m")), type === "bars" ? "0\n0" : F.NAMES[type], type);
  }
  assertEquals(Object.keys(EMPTY).length, 11);
});

Deno.test("types: entries and fits, the type row of design 100b (3 labels: only the matrix is off)", () => {
  const n = Object.fromEntries(Object.entries(types(LABELS.real)).map(([t, f]) => [t, F.entries(f)]));
  assertEquals(n, { steps: 8, cycle: 6, comparison: 5, timeline: 10, tree: 12, matrix: 4, pyramid: 5, venn: 3, bars: 8, numbers: 4, icons: 6 });
  assertEquals(F.TYPES.diagram.filter((t) => !F.fits(t, 3)), ["matrix"]);
  for (const [t, max] of Object.entries(n)) assertEquals([F.fits(t, max), F.fits(t, max + 1), F.fits(t, 0)], [true, false, false], t);
  for (const t of ["pie", "constructor", "__proto__", ""]) assertEquals(F.fits(t, 3), false);
});

Deno.test("types: value and unit as text, and the words of a figure", () => {
  assertEquals([[12.5, "min"], [80, "%"], [5, "$"], [1200, ""], [0.1, "£"], [1e9, "kg"]].map(([v, u]) => F.valueText(v, u)), ["12.5 min", "80%", "$5", "1,200", "£0.1", "1,000,000,000 kg"]);
  const w = (type, items) => F.words(F.encode({ v: 1, kind: "drawing", type, items, caption: "Cap", alt: "Alt" }, "a"));
  assertEquals(w("steps", ["Sit", "Lift"]), "Cap\nSit\nLift");
  assertEquals(w("comparison", [["", "Old"], ["Time", "2 h"]]), "Cap\nOld\nTime | 2 h");
  assertEquals(w("timeline", [{ when: "May", label: "Plan" }, { when: "", label: "Go" }]), "Cap\nMay: Plan\nGo");
  assertEquals(w("tree", [{ label: "Top", children: ["A", "B"] }]), "Cap\nTop\nA\nB");
  assertEquals(w("bars", { unit: "%", bars: [{ label: "May", value: 80 }, { label: "June", value: 5 }] }), "Cap\nMay: 80%\nJune: 5%");
  assertEquals(w("numbers", [{ value: "10 min", label: "a day" }]), "Cap\n10 min: a day");
  assertEquals(w("icons", [{ icon: "a", label: "Rest" }, { icon: "", label: "Eat" }]), "Cap\nRest\nEat");
  assertEquals(F.words(TOK), "This figure can't be shown");
});

/* ── Broken and hostile ── */

Deno.test("hostile: tokens we cannot read are figure lines, decode to null, and change nothing", () => {
  for (const [name, token] of UNREADABLE) {
    assertEquals(F.count(token), 1, name);                        // SQL counts it, so we do
    assertEquals(F.decode(token), null, name);
    assertEquals(F.words(token), F.UNREADABLE, name);
    assertEquals(F.find(`a\n${token}\nb`)[0].token, token, name);
  }
  assertEquals(new Set(UNREADABLE.map((u) => u[0])).size, UNREADABLE.length);
  assertEquals(({}).admin, undefined);                            // no prototype was touched
  for (const v of [null, undefined, 5, {}, "", "Sit.", ` ${rawOf(GOOD)}`, `${rawOf(GOOD)}\n`]) assertEquals(F.decode(v), null, JSON.stringify(v));
  // The control: the same figure, unspoiled, and the fixture's two real ones.
  assertEquals(F.decode(rawOf(GOOD)), GOOD);
  assertEquals(WORDS.figures.slice(0, 2).map((c) => F.decode(c.text).type), ["steps", "cycle"]);
});

Deno.test("hostile: what decode gives is ours: plain new objects with the known keys only", () => {
  const f = F.decode(rawOf(types(LABELS.code).tree));
  assertEquals(Object.keys(f), ["v", "kind", "type", "items", "caption", "alt"]);
  assert(Object.getPrototypeOf(f) === Object.prototype && Object.getPrototypeOf(f.items[0]) === Object.prototype);
  assertEquals(f.items[0].children[0], "<img src=x onerror=alert(1)>");   // text stays text: the painters escape it
  assert(Object.isFrozen(F) && Object.isFrozen(F.LIMITS.comparison.cols) && Object.isFrozen(F.TYPES.diagram));
});

Deno.test("hostile: control characters, line breaks, lone surrogates and noncharacters never come out", () => {
  const bad = "A\u0000B\tC\nD\r\nE\u2028F\u2029G\u0085H\u007fI\u001b[31mJ\ufeffK\ufffeL";
  const f = F.decode(raw(`{"v":1,"kind":"drawing","type":"steps","items":[${JSON.stringify(bad)},"x\\ud800y\\udc00z"],"caption":"  two   spaces ","alt":"\\ud83d\\udc4d"}`));
  assertEquals(f.items, ["AB C D E F G HI[31mJKL", "xyz"]);
  assertEquals([f.caption, f.alt], ["two spaces", "👍"]);
  // The same on the way in, and once is enough.
  const dirty = { ...GOOD, items: [bad, "x\ud800y"] };
  assertEquals(F.decode(F.encode(dirty, "a")).items, ["AB C D E F G HI[31mJKL", "xy"]);
  assertEquals(F.encode(F.check(dirty).figure, "a"), F.encode(dirty, "a"));
});

Deno.test("hostile: encode takes only a good figure and the letters a and m", () => {
  for (const o of ["p", "A", "", "ab", null, undefined, "a.x}}\n"]) assertEquals(F.encode(GOOD, o), null, JSON.stringify(o));
  for (const v of [null, undefined, 5, "x", [], {}, { ...GOOD, x: 1 }]) assertEquals([F.encode(v, "a"), F.check(v).figure], [null, null]);
  const loop = { ...GOOD }; loop.items = [loop, loop];
  assertEquals(F.encode(loop, "a"), null);
  assertEquals(["v", "kind", "type", "items"].map((k) => F.check({ ...GOOD, [k]: "x" }).error), ["version", "kind", "type", "shape"]);
  assertEquals(F.check({ ...GOOD, type: "bars", items: { unit: "", bars: [{ label: "", value: NaN }, { label: "", value: 1 }] } }).error, "number");
});

/* ── mask and drop ── */

Deno.test("mask: the same length, the same lines, spaces for each figure line and nothing else", () => {
  for (const c of [...WORDS.plain, ...WORDS.not_figures]) assertEquals(F.mask(c.text), c.text, c.name);
  for (const c of WORDS.figures) {
    const m = F.mask(c.text);
    assertEquals([m.length, F.count(m), F.mask(m)], [c.text.length, 0, m], c.name);
    const a = c.text.split("\n"), b = m.split("\n");
    a.forEach((l, i) => assertEquals(b[i], F.count(l) ? " ".repeat(l.length) : l, c.name));
  }
});

Deno.test("drop: the line and one blank line; text above and below stays two paragraphs; never a run of spaces", () => {
  const rows = [
    [`A\n\n${TOK}\n\nB`, "A\n\nB"], [`A\n${TOK}\nB`, "A\n\nB"], [`A\n\n${TOK}\nB`, "A\n\nB"], [`A\n${TOK}\n\nB`, "A\n\nB"],
    [`${TOK}\n\nB`, "B"], [`${TOK}\nB`, "B"], [`A\n\n${TOK}`, "A"], [`A\n${TOK}`, "A"], [`A\n\n${TOK}\n`, "A\n"], [TOK, ""], [`${TOK}\n\n${TOK}`, ""],
    [`A\n\n${TOK}\n\n${TOK}\n\nB`, "A\n\nB"], [`A\n${TOK}\n${TOK}\nB`, "A\n\nB"], [`A\n\n${TOK}\n${TOK}\n\nB`, "A\n\nB"], [`A\n${TOK}\n${TOK}`, "A"],
    [`- one\n- two\n\n  ${TOK}  \n\n## Next`, "- one\n- two\n\n## Next"], [`See ${TOK} here.`, `See ${TOK} here.`],
  ];
  for (const [md, want] of rows) assertEquals(F.drop(md), want, JSON.stringify(md));
  for (const c of [...WORDS.plain, ...WORDS.not_figures]) assertEquals(F.drop(c.text), c.text, c.name);
  for (const c of WORDS.figures) assertEquals([F.count(F.drop(c.text)), / {3}/.test(F.drop(c.text))], [0, false], c.name);
});

Deno.test("speed: 100,000 hostile characters in each function, each well under a second", () => {
  const N = 100000;
  const texts = [" ".repeat(N), "\t".repeat(N), "{{figure:a.".repeat(N / 11), `{{figure:a.${"A".repeat(N)}`, `{{figure:a.${"A".repeat(N)}}}`, `${TOK}${" ".repeat(N)}x`,
    `${" ".repeat(N)}${TOK} x`, `${TOK}\n`.repeat(N / 24), "{".repeat(N), "\n".repeat(N)];
  for (const [i, t] of texts.entries()) {
    const from = performance.now();
    F.count(t); F.mask(t); F.drop(t); F.numbered(t, 1);
    const ms = performance.now() - from;
    assert(ms < 1000, `text ${i}: ${Math.round(ms)} ms`);
  }
});

Deno.test("100,000 characters with 5 figures of the largest size: every token whole, also after the server's cut", () => {
  // The alt text fills each token up to just under 8,000 characters.
  const big = types((_, max) => "é👍".repeat(max / 2)).comparison;
  big.items = big.items.map((r) => r.map((_, i) => "é👍".repeat(i % 2 ? 22 : 23)));
  const token = F.encode(big, "a");
  assert(token.length > 7000 && token.length <= 8000, String(token && token.length));
  const words = "Sit tall and breathe out slowly. ";
  const para = (n) => words.repeat(Math.ceil(n / words.length)).slice(0, n - 1) + ".";
  const part = Math.floor((100000 - 5 * token.length - 20) / 6);
  const md = Array.from({ length: 11 }, (_, i) => (i % 2 ? token : para(part))).join("\n\n");
  const full = md + "x".repeat(100000 - md.length);
  assertEquals([full.length, F.count(full), F.count(F.drop(full)), F.mask(full).length], [100000, 5, 0, 100000]);
  assertEquals(F.find(full).every((f) => F.decode(f.token) !== null), true);
  // Rule of write_cut (0023) and cutText: a cut inside a token drops the whole token.
  const f3 = F.find(full)[2];
  for (const at of [f3.start, f3.start + 1, f3.start + 4000, f3.end - 1]) {
    const cut = cutText(full, at);
    assertEquals([F.count(cut), cut.includes("{{figure", f3.start - 5)], [2, false], String(at));
  }
  assertEquals(F.count(cutText(full, f3.end)), 3);
});

/* ── The numbers ── */

Deno.test("numbers: a mixed case. Every line SQL counts has a number, also a broken one; the files leave it out and keep the gap", () => {
  const good = (l) => F.encode({ ...GOOD, caption: l }, "a");
  const later = rawOf({ ...GOOD, v: 2 });
  const chapters = [
    { kind: "intro", sections: [{ content: `Hi.\n\n${good("i1")}` }] },
    { kind: "chapter", sections: [{ content: `${good("1a")}\n\nSit.\n\n${later}\n\nLift.\n\n${good("1c")}` }, { content: "No figure." }, { content: `See ${TOK} here.\n\n${TOK}\n\n${good("1e")}` }] },
    { kind: "chapter", sections: [{ content: `${TOK}\r\n\n${good("2a")}` }, { content: null }] },
    { kind: "conclusion", sections: [{ content: `${TOK}\n\n${good("c3")}` }] },
  ];
  const firsts = F.numbering(chapters);
  assertEquals(firsts, [[1], [1, 4, 4], [1, 2], [2]]);
  // 06 has the counts of outline_json (md_figure_count) for the other sections: the same numbers.
  assertEquals(F.numbering(chapters.map((c) => ({ ...c, sections: c.sections.map((s) => ({ figures: F.count(s.content) })) }))), firsts);
  // What 06 shows, and what the files print: the same labels, with gaps for the ones we cannot read.
  const all = [], files = [];
  let ch = 0;
  chapters.forEach((c, i) => {
    const number = c.kind === "chapter" ? ++ch : null;
    c.sections.forEach((s, j) => {
      const list = F.numbered(s.content, number, firsts[i][j]);
      assertEquals(list.length, F.count(s.content));
      for (const f of list) { all.push(f.label); if (f.figure) files.push([f.label, f.figure.caption]); }
    });
  });
  assertEquals(all, ["Figure 1", "Figure 1.1", "Figure 1.2", "Figure 1.3", "Figure 1.4", "Figure 1.5", "Figure 2.1", "Figure 2", "Figure 3"]);
  assertEquals(files, [["Figure 1", "i1"], ["Figure 1.1", "1a"], ["Figure 1.3", "1c"], ["Figure 1.5", "1e"], ["Figure 2.1", "2a"], ["Figure 3", "c3"]]);
  assertEquals([F.label(3, 2), F.label(null, 2), F.label(undefined, 1)], ["Figure 3.2", "Figure 2", "Figure 1"]);
  assertEquals([F.numbering([]), F.numbering(null)], [[], []]);
});

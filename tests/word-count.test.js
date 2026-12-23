// deno test tests/word-count.test.js   (from the repo root)
// kdpWords.count (js/word-budget.js) and md_word_count (migration 0018) use
// one rule. These are the same cases as the "words:" lines in
// supabase/tests/sql/t0018.sql; the server's count is the one saved.
import { assertEquals } from "jsr:@std/assert@1";
import "../js/word-budget.js";
import { mdWords } from "../supabase/functions/generate/lib/section_write.ts";

const W = globalThis.kdpWords;
const CASES = [
  ["", 0],
  [null, 0],
  ["## Shoulder rolls, both ways", 4],
  ["- Sit tall\n- Breathe out slowly", 5],
  ["1. Lift your shoulders\n2) Roll them back", 6],
  ["**Do this five times.** Keep your *neck* long.", 8],
  ["Studies show 40% less pain — sometimes.", 7],
  ["#hashtag stays", 2],
  ["  Indented   words\n\n\nand  gaps\t\there ", 5],
  ["* star bullet item", 3],
  ["###### Six\n####### Seven", 3],
  ["## Title\r\n- one\r\n- two", 3],
];

Deno.test("word count: the same cases as t0018.sql", () => {
  for (const [text, n] of CASES) assertEquals(W.count(text), n, JSON.stringify(text));
});

// The source flag (E10.2): the same cases as the "words:" lines in t0020.sql.
const FLAG_CASES = [
  ["Studies show 40% less pain. [Verify: no source]", 5],
  ["One two. [Verify: no source] Three.", 3],
  ["## Title\n\n- one **two**", 3],
];

Deno.test("word count: the source flag is not words (t0020.sql)", () => {
  for (const [text, n] of FLAG_CASES) assertEquals(W.count(text), n, JSON.stringify(text));
  const sql = Deno.readTextFileSync(new URL("../supabase/tests/sql/t0020.sql", import.meta.url));
  const got = [...sql.matchAll(/^select pg_temp\.chk\('words: [^']*', public\.md_word_count\((E?'(?:[^']|'')*')\) = (\d+)\);$/gm)]
    .map((m) => [unquote(m[1]), Number(m[2])]);
  assertEquals(got, FLAG_CASES);
});

Deno.test("word count: the SQL file has the same cases", () => {
  const sql = Deno.readTextFileSync(new URL("../supabase/tests/sql/t0018.sql", import.meta.url));
  const got = [...sql.matchAll(/^select pg_temp\.chk\('words: [^']*', public\.md_word_count\((null|E?'(?:[^']|'')*')\) = (\d+)\);$/gm)]
    .map((m) => [m[1] === "null" ? null : unquote(m[1]), Number(m[2])]);
  assertEquals(got, CASES);
});

// v4 Part 1 (0045): a figure line is not words. The step 0045 puts in front of md_word_count, in front of the browser's and
// the server's counter of today: on a text with no figure line they give today's count, on the others 0045's.
// The cases are tests/fixtures/figure-words.json, read by t0045.sql and t0045_up.sql too. Part 2 puts the step in the counters.
const FIG = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/figure-words.json", import.meta.url)));
const SQL45 = () => Deno.readTextFileSync(new URL("../supabase/migrations/0045_figures.sql", import.meta.url)).replace(/^\s*--.*$/gm, "");

/** 0045's own pattern as a JS regex. Postgres "n": ^ and $ are at \n only (JS "m" also takes \r). */
function figureLine() {
  const found = [...SQL45().matchAll(/'(\^\[ \\t\]\*\\\{\\\{figure:[^']*)'/g)].map((m) => m[1]);
  assertEquals(found.length, 3);                                                       // md_word_count, md_figure_count, write_join
  // One pattern in all three: the count holds the letter in a group, the join reads a line that is trimmed already.
  assertEquals(found[1].replace("([a-z])", "[a-z]"), found[0]);
  assertEquals(found[2].replace(/\$$/, "[ \\t]*$"), found[0]);
  assertEquals(found[0].endsWith("$") && found[0].startsWith("^"), true);
  return new RegExp("(?<![^\\n])" + found[0].slice(1, -1) + "(?![^\\n])", "g");
}
const COUNTERS = [["browser", W.count], ["server", mdWords]];

Deno.test("word count 0045: the shared cases hold the whole browser, SQL and server corpus", () => {
  const plain = new Map(FIG.plain.map((c) => [c.text, c.words]));
  for (const [text, n] of [...CASES, ...FLAG_CASES]) if (text !== null) assertEquals(plain.get(text), n, JSON.stringify(text));
  assertEquals([FIG.plain.length, FIG.not_figures.length, FIG.figures.length], [18, 28, 16]);
});

Deno.test("word count 0045: with no figure line the step changes nothing, in both counters", () => {
  const re = figureLine();
  const texts = [...FIG.plain, ...FIG.not_figures];
  // Long texts too: the fixture files with the Markdown of whole books, each read as one text.
  for (const f of ["qc-books.js", "export-g3-cases.js", "typst-cases.js", "epub-books.js", "part-cases.js"]) {
    texts.push({ name: f, text: Deno.readTextFileSync(new URL(`./fixtures/${f}`, import.meta.url)) });
  }
  assertEquals(texts.length, 51);
  for (const [name, count] of COUNTERS) {
    for (const c of texts) {
      assertEquals(c.text.replace(re, ""), c.text, c.name);                            // the same input, so the same count
      assertEquals(count(c.text.replace(re, "")), count(c.text), `${name}: ${c.name}`);
      if ("words" in c) assertEquals(count(c.text), c.words, `${name}: ${c.name}`);
    }
  }
});

Deno.test("word count 0045: the figure cases, in both counters with the step in front", () => {
  const re = figureLine();
  for (const [name, count] of COUNTERS) {
    for (const c of FIG.figures) {
      assertEquals(count(c.text.replace(re, "")), c.words, `${name}: ${c.name}`);
      assertEquals((c.text.match(re) || []).length, c.figures, c.name);
      assertEquals(c.old, c.words + c.figures, c.name);                                // the old rule read each line as one word
    }
  }
});

// E18.1 item 7: one label for every "N words" counter (live note 7, "1 words").
Deno.test("word label: singular at 1, en-US grouping", () => {
  const LABELS = [[0, "0 words"], [1, "1 word"], [2, "2 words"], [1200, "1,200 words"], [null, "0 words"], [undefined, "0 words"]];
  for (const [n, want] of LABELS) assertEquals(W.label(n), want, String(n));
});

Deno.test("word label: the Books card uses it", () => {
  const book = (status, words) => ({ status, chapters: [{ sections: [{ current: { word_count: words } }] }] });
  assertEquals(W.bookProgress(book("completed", 1)).text, "1 word");
  assertEquals(W.bookProgress(book("completed", 1200)).text, "1,200 words");
  assertEquals(W.bookProgress(book("writing", 1)).text, "1 word · no target yet");
});

/** A SQL literal ('...' or E'...') as a JS string. */
function unquote(lit) {
  const e = lit.startsWith("E");
  let s = lit.slice(e ? 2 : 1, -1).replace(/''/g, "'");
  if (e) s = s.replace(/\\([ntr\\])/g, (_, c) => ({ n: "\n", t: "\t", r: "\r", "\\": "\\" })[c]);
  return s;
}

// deno test --allow-read tests/limits-parity.test.js   (from the repo root)
// The same limits live in three places: the browser files, the generate
// function (lib/limits.ts) and the SQL migrations. This test reads all three
// and fails if any value disagrees, or if a value can no longer be found.
import { assertEquals } from "jsr:@std/assert@1";
import * as L from "../supabase/functions/generate/lib/limits.ts";
import * as G from "../supabase/functions/generate/lib/common.ts";
import "../js/title-checks.js";
import "../js/format-rules.js";
import "../js/word-budget.js";
import "../js/sentences.js";
import "../js/text-checks.js";
import "../js/export-rules.js";
import "../js/section-check-key.js";
import "../js/qc-promise-key.js";
import "../js/qc-lists.js";
import "../js/qc-glyphs.js";
import "../js/qc-rules.js";
import "../js/usage-rules.js";
import "../js/metadata-rules.js";
import "../js/aplus-rules.js";
import { PROMISE_SYSTEM } from "../supabase/functions/generate/lib/promise_check.ts";
import { coverSuggestSystem, pickOffer } from "../supabase/functions/generate/lib/cover_suggest.ts";
import { K as COVER } from "./lib/cover-load.js";
import "../js/cover/suggest.js";
import "../js/metadata-rules.js";
import * as MW from "../supabase/functions/generate/lib/metadata_words.ts";
import { blocksHtml } from "../supabase/functions/generate/lib/metadata_ai.ts";

const read = (p) => Deno.readTextFileSync(new URL(`../${p}`, import.meta.url));

/** Every match of `re` in `text`, as numbers. Fails when there is no match. */
function nums(file, re) {
  const text = read(file);
  const out = [...text.matchAll(new RegExp(re, "g"))].map((m) => m.slice(1).map(Number));
  if (!out.length) throw new Error(`${file}: no match for ${re}`);
  return out;
}
/** The single match of `re` in `file`, as a number (or numbers). */
function one(file, re) {
  const all = nums(file, re);
  assertEquals(all.length, 1, `${file}: ${all.length} matches for ${re}`);
  return all[0].length === 1 ? all[0][0] : all[0];
}
/** A browser `const NAME = <literal>;` (a number or a plain object of numbers), read as JSON. */
function jsConst(file, name) {
  const m = read(file).match(new RegExp(`const ${name} = ([^;]+);`));
  if (!m) throw new Error(`${file}: no const ${name}`);
  return JSON.parse(m[1].replace(/([{,]\s*)(\w+)\s*:/g, '$1"$2":'));
}

const M = (n) => `supabase/migrations/${n}`;
const BRIEF = "js/book-brief.js", RESEARCH = "js/book-research.js",
  POS = "js/book-positioning.js", TITLE = "js/book-title.js";

Deno.test("book title: 200 everywhere", () => {
  assertEquals(L.TITLE_MAX, 200);
  assertEquals(globalThis.kdpTitleChecks.MAX, L.TITLE_MAX);
  assertEquals(jsConst("js/book-actions.js", "MAX_TITLE"), L.TITLE_MAX);
  assertEquals(one(M("0003_book_title_check.sql"), String.raw`char_length\(btrim\(title\)\) between 1 and (\d+)`), L.TITLE_MAX);
  // books.title and title_options: title + ": " + subtitle
  assertEquals(nums(M("0011_title_rules.sql"), String.raw`title_combined_length\(title, subtitle\) <= (\d+)`), [[L.TITLE_MAX], [L.TITLE_MAX]]);
});

Deno.test("Brief lengths: browser, server and 0007", () => {
  const B = jsConst(BRIEF, "MAX");
  for (const k of Object.keys(L.BRIEF_MAX)) assertEquals(B[k], L.BRIEF_MAX[k], `server ${k}`);
  const sql = {};
  const text = read(M("0007_brief_rules.sql"));
  for (const m of text.matchAll(/check \((\w+) is null or char_length\(btrim\(\1\)\) between 1 and (\d+)\)/g)) sql[m[1]] = Number(m[2]);
  for (const m of text.matchAll(/char_length\(j ->> '(\w+)'\)\s+<= (\d+)/g)) sql[m[1]] = Number(m[2]);
  const { book_type_label: label, ...rest } = B;   // the "Other" label is checked below (0015)
  assertEquals(sql, rest);
  assertEquals(label, L.MAX_TYPE_LABEL);
});

Deno.test("Brief book types and the Other label: browser, server and 0015", () => {
  const src = read(BRIEF);
  const list = src.match(/const BOOK_TYPES = \[([\s\S]*?)\];/);
  if (!list) throw new Error(`${BRIEF}: no BOOK_TYPES`);
  const browser = [...list[1].matchAll(/\['(\w+)', '([^']+)'\]/g)].map((m) => [m[1], m[2]]);
  // The browser list = the server words, plus "other" last (its text is the author's label).
  assertEquals(browser.slice(0, -1), Object.entries(G.BOOK_TYPES));
  assertEquals(browser.at(-1), ["other", "Other"]);
  const f = read(M("0015_book_type_other.sql"));
  const check = f.match(/check \(book_type in \(([^)]*)\)\)/);
  assertEquals([...check[1].matchAll(/'(\w+)'/g)].map((m) => m[1]), browser.map(([k]) => k));
  assertEquals(one(M("0015_book_type_other.sql"), String.raw`char_length\(btrim\(book_type_label\)\) between 1 and (\d+)`), L.MAX_TYPE_LABEL);
});

Deno.test("competitor import: page text and reviews per box, browser and server", () => {
  const src = read(RESEARCH);
  const m = src.match(/const MIN_PAGE = (\d+), MAX_PAGE = (\d+);/);
  if (!m) throw new Error(`${RESEARCH}: no MIN_PAGE / MAX_PAGE`);
  assertEquals([Number(m[1]), Number(m[2])], [L.MIN_PAGE_CHARS, L.MAX_PAGE_CHARS]);
  assertEquals(L.MAX_IMPORT_REVIEWS, 5);   // owner decision, Batch C2
});

Deno.test("positioning sizes: browser, server and 0010", () => {
  const f = M("0010_positioning_rules.sql");
  assertEquals(jsConst(POS, "MAX"), { ...L.POS_TEXT_MAX });
  assertEquals(jsConst(POS, "LIST_MAX"), JSON.parse(JSON.stringify(L.POS_LIST_MAX)));
  for (const k of Object.keys(L.POS_TEXT_MAX)) {
    assertEquals(one(f, String.raw`char_length\(${k}\) <= (\d+) and`), L.POS_TEXT_MAX[k], k);
  }
  for (const k of ["lacks", "selling_points"]) {
    assertEquals(one(f, String.raw`positioning_text_list_ok\(${k}, (\d+), (\d+)\)`), [L.POS_LIST_MAX[k].items, L.POS_LIST_MAX[k].chars], k);
  }
  assertEquals(one(f, String.raw`cardinality\(t\) > (\d+) then false\s+when exists \(select 1 from unnest\(t\) x\s+where x is null or char_length\(x\) > (\d+)`),
    [L.POS_LIST_MAX.focus_tags.items, L.POS_LIST_MAX.focus_tags.chars]);
  assertEquals(jsConst(POS, "MAX_REASON"), L.MAX_KEPT_REASON);
  assertEquals(one(f, String.raw`char_length\(e ->> 'reason'\) <= (\d+)`), L.MAX_KEPT_REASON);
});

Deno.test("competitors and research: browser, server and 0006 / 0008", () => {
  const R = jsConst(RESEARCH, "MAX");
  const f = M("0008_research_rules.sql");
  assertEquals(jsConst(RESEARCH, "MAX_COMPETITORS"), L.MAX_COMPETITORS);
  assertEquals(one(f, String.raw`from public\.competitors c where c\.book_id = new\.book_id\) >= (\d+)`), L.MAX_COMPETITORS);
  assertEquals([R.low_reviews, R.high_reviews], [L.MAX_REVIEW_BOX, L.MAX_REVIEW_BOX]);
  assertEquals(one(f, String.raw`low_reviews is null or char_length\(low_reviews\) <= (\d+)`), L.MAX_REVIEW_BOX);
  assertEquals(one(f, String.raw`high_reviews is null or char_length\(high_reviews\) <= (\d+)`), L.MAX_REVIEW_BOX);
  assertEquals(R.toc, L.MAX_TOC);
  assertEquals(one(f, String.raw`toc is null or char_length\(toc\) <= (\d+)`), L.MAX_TOC);
  assertEquals(R.body, L.MAX_SOURCE_BODY);
  assertEquals(one(f, String.raw`char_length\(btrim\(body\)\) between 1 and (\d+)`), L.MAX_SOURCE_BODY);
  assertEquals([R.title, R.author], [L.MAX_TITLE_CHARS, L.MAX_AUTHOR_CHARS]);
  assertEquals(one(f, String.raw`check \(char_length\(btrim\(title\)\) between 1 and (\d+)\)`), L.MAX_TITLE_CHARS);
  assertEquals(one(f, String.raw`author is null or char_length\(author\) <= (\d+)`), L.MAX_AUTHOR_CHARS);
  assertEquals(one(M("0006_topic_import.sql"), String.raw`title\s+text not null check \(char_length\(btrim\(title\)\) between 1 and (\d+)\)`), L.MAX_TITLE_CHARS);
  assertEquals([jsConst(RESEARCH, "MAX_BSR"), jsConst(RESEARCH, "MAX_REVIEWS")], [L.MAX_BSR, L.MAX_REVIEWS]);
});

Deno.test("review insights: 6 per list, 160 characters", () => {
  const f = M("0008_research_rules.sql");
  assertEquals(jsConst(RESEARCH, "MAX").line, L.MAX_INSIGHT_CHARS);
  assertEquals(one(f, String.raw`char_length\(e ->> 'text'\) > (\d+)`), L.MAX_INSIGHT_CHARS);
  assertEquals(one(f, String.raw`jsonb_array_length\(j\) > (\d+) then false\s+else not exists \(\s+select 1 from jsonb_array_elements\(j\) e\s+where not public\.research_insight_item_ok`), L.MAX_INSIGHTS);
});

Deno.test("title options: browser, server and 0011", () => {
  const f = M("0011_title_rules.sql");
  assertEquals(jsConst(TITLE, "MAX_OPTIONS"), L.MAX_TITLE_OPTIONS);
  assertEquals(one(f, String.raw`from public\.title_options o where o\.book_id = new\.book_id\) >= (\d+)`), L.MAX_TITLE_OPTIONS);
  assertEquals([jsConst(TITLE, "MAX_EXAMPLES"), jsConst(TITLE, "MAX_EXAMPLE")], [L.MAX_TITLE_EXAMPLES, L.MAX_EXAMPLE_CHARS]);
  assertEquals(one(f, String.raw`text_items_ok\(title_examples, (\d+), (\d+)\)`), [L.MAX_TITLE_EXAMPLES, L.MAX_EXAMPLE_CHARS]);
  assertEquals(one(f, String.raw`text_items_ok\(keywords, (\d+), (\d+)\)`), [L.MAX_TITLE_KEYWORDS.items, L.MAX_TITLE_KEYWORDS.chars]);
  assertEquals(one(f, String.raw`text_items_ok\(unsourced, (\d+), \d+\)`), L.MAX_UNSOURCED);
});

Deno.test("Brief chapters 3 to 30 and custom word target 2000 to 150000: browser and SQL", () => {
  const src = read(BRIEF);
  const pick = (k) => {
    const m = src.match(new RegExp(`${k}: \\{ min: (\\d+), max: (\\d+),`));
    if (!m) throw new Error(`${BRIEF}: no OTHER.${k}`);
    return [Number(m[1]), Number(m[2])];
  };
  assertEquals(pick("chapter_count"), one(M("0001_v1_data_model.sql"), String.raw`chapter_count\s+smallint check \(chapter_count between (\d+) and (\d+)\)`));
  assertEquals(pick("target_words"), one(M("0014_brief_target_and_insights_key.sql"), String.raw`target_words between (\d+) and (\d+)`));
});

Deno.test("outline limits: browser, server and 0016", () => {
  const OUT = "js/book-outline.js", f = M("0016_outline_rules.sql");
  assertEquals(jsConst(OUT, "MAX"), { chapterTitle: L.OUTLINE_MAX.chapterTitle, objective: L.OUTLINE_MAX.objective, sectionTitle: L.OUTLINE_MAX.sectionTitle, sectionWords: L.OUTLINE_MAX.sectionWords });
  assertEquals([jsConst(OUT, "MAX_CHAPTERS"), jsConst(OUT, "MAX_SECTIONS")], [L.OUTLINE_MAX.chapters, L.OUTLINE_MAX.sections]);
  assertEquals(jsConst(OUT, "PER_CHAPTER"), { ...L.SECTIONS_PER_CHAPTER });
  assertEquals(jsConst(OUT, "AUTO_SECTIONS"), { ...L.AUTO_SECTIONS });   // E12 fix batch 2, item 2
  assertEquals(one(f, String.raw`chapters_title_length_check\s+check \(title is null or \(char_length\(title\) <= (\d+)`), L.OUTLINE_MAX.chapterTitle);
  assertEquals(one(f, String.raw`chapters_objective_length_check\s+check \(objective is null or \(char_length\(objective\) <= (\d+)`), L.OUTLINE_MAX.objective);
  assertEquals(one(f, String.raw`sections_title_length_check\s+check \(title is null or \(char_length\(title\) <= (\d+)`), L.OUTLINE_MAX.sectionTitle);
  assertEquals(one(f, String.raw`word_target is null or word_target <= (\d+)`), L.OUTLINE_MAX.sectionWords);
  assertEquals(one(f, String.raw`c\.kind = 'chapter' and c\.id <> new\.id\) >= (\d+)`), L.OUTLINE_MAX.chapters);
  assertEquals(one(f, String.raw`v_cap := case when v_kind = 'chapter' then (\d+) else 1 end`), L.OUTLINE_MAX.sections);
  assertEquals(one(f, String.raw`if v_n not between 1 and (\d+)`), L.OUTLINE_MAX.chapters);
  assertEquals(one(f, String.raw`jsonb_array_length\(e -> 'sections'\) not between 1 and (\d+)`), L.OUTLINE_MAX.sections);
  assertEquals(one(f, String.raw`text_items_ok\(unsourced, (\d+), (\d+)\)`), [L.MAX_UNSOURCED, 20]);
  // 30 chapters = the Brief's chapter count range (0001).
  assertEquals(one(M("0001_v1_data_model.sql"), String.raw`chapter_count\s+smallint check \(chapter_count between \d+ and (\d+)\)`), L.OUTLINE_MAX.chapters);
});

Deno.test("Brief length ranges: one list in the browser, the server and 0001", async () => {
  await import("../js/word-budget.js");
  const W = globalThis.kdpWords;
  assertEquals(JSON.parse(JSON.stringify(W.RANGES)), JSON.parse(JSON.stringify(L.LENGTH_RANGES)));
  const brief = read(BRIEF).match(/const LENGTHS = \[([\s\S]*?)\];/);
  if (!brief) throw new Error(`${BRIEF}: no LENGTHS`);
  assertEquals([...brief[1].matchAll(/\['([^']+)', '[^']+'\]/g)].map((m) => m[1]), Object.keys(L.LENGTH_RANGES));
  const sql = read(M("0001_v1_data_model.sql")).match(/check \(length_range in \(([^)]*)\)\)/);
  assertEquals([...sql[1].matchAll(/'([^']+)'/g)].map((m) => m[1]), Object.keys(L.LENGTH_RANGES));
});

Deno.test("pages: one helper, about 250 words a page, used by the Brief and the Outline (owner, E9)", async () => {
  await import("../js/word-budget.js");
  assertEquals(globalThis.kdpWords.WORDS_PER_PAGE, 250);
  assertEquals(one("js/word-budget.js", String.raw`const WORDS_PER_PAGE = (\d+);`), 250);
  for (const f of [BRIEF, "js/book-outline.js"]) {
    const src = read(f);
    assertEquals(/kdpWords\.pages\(|W\.pages\(/.test(src), true, `${f} uses the shared helper`);
    assertEquals(/perPage|words a page|\b133\b/.test(src), false, `${f} has no page math of its own`);
  }
});

Deno.test("section text: 100,000 characters in the browser, the server and 0018 (owner, E10)", () => {
  const f = M("0018_write_versions.sql");
  assertEquals(L.SECTION_MAX_CHARS, 100_000);
  assertEquals(jsConst("js/book-write.js", "MAX_CHARS"), L.SECTION_MAX_CHARS);
  assertEquals(one(f, String.raw`section_versions_content_length_check\s+check \(char_length\(content\) <= (\d+)\)`), L.SECTION_MAX_CHARS);
  assertEquals(one(f, String.raw`section_drafts_content_length_check check \(char_length\(content\) <= (\d+)\)`), L.SECTION_MAX_CHARS);
  assertEquals(one(f, String.raw`if char_length\(p_content\) > (\d+) then`), L.SECTION_MAX_CHARS);
});

Deno.test("Generate section: words per call, max_tokens, the soft deadline, the stale run and 100,000 in 0020 (owner, E10.2)", () => {
  const f = M("0020_generate_section.sql");
  // 2,000 words a call; max_tokens = 2,000 × 2.2 + 200 (answer 10, G3 P6, E12 M5).
  assertEquals(L.WRITE.wordsPerCall, 2000);
  assertEquals(L.MAX_TOKENS.section_write, Math.ceil((L.WRITE.wordsPerCall * 22) / 10) + 200);
  assertEquals(L.MAX_TOKENS.section_write, 4600);
  // The soft deadline is the stage timeout (100 s).
  assertEquals(L.TIMEOUT_MS.section_write, 100_000);
  assertEquals(L.WRITE_TIMING.softDeadlineMs, L.TIMEOUT_MS.section_write);
  // A stale run: the same 20 s and 160 s in the function and in 0020.
  // Two places in 0020: section_run_fresh and section_has_writing (review 1).
  assertEquals(nums(f, String.raw`r\.heartbeat_at > now\(\) - interval '(\d+) seconds'`).map(([n]) => n * 1000), [L.RUN_STALE.heartbeatMs, L.RUN_STALE.heartbeatMs]);
  assertEquals(nums(f, String.raw`r\.started_at > now\(\) - interval '(\d+) seconds'`).map(([n]) => n * 1000), [L.RUN_STALE.startedMs, L.RUN_STALE.startedMs]);
  // The browser turns Generate off for another tab's fresh run with the same numbers,
  // and the function's reserve sum uses RUN_STALE, not numbers of its own (review 5).
  assertEquals(jsConst("js/book-write.js", "RUN_FRESH"), { ...L.RUN_STALE });
  const idx = read("supabase/functions/generate/index.ts");
  assertEquals(/RUN_STALE\.heartbeatMs/.test(idx) && /RUN_STALE\.startedMs/.test(idx), true, "index.ts uses RUN_STALE");
  assertEquals(/\b(20_?000|160_?000)\b/.test(idx), false, "index.ts has no stale-time numbers of its own");
  // The soft deadline ends a run well before the stale cut.
  assertEquals(L.WRITE_TIMING.softDeadlineMs < L.RUN_STALE.startedMs, true);
  // 100,000 characters: the run's crash copy, its recovery and its save.
  assertEquals(one(f, String.raw`content\s+text not null default '' check \(char_length\(content\) <= (\d+)\)`), L.SECTION_MAX_CHARS);
  for (const [n] of nums(f, String.raw`(?:left\([^;]*?, |> )(\d{6})\b`)) assertEquals(n, L.SECTION_MAX_CHARS);
});

Deno.test("Improve on book parts: the server and 0035 (E17 Part 6)", () => {
  const f = M("0035_book_parts.sql");
  const text = read(f);
  const quoted = (x) => [...x.matchAll(/'(\w+)'/g)].map((m) => m[1]);
  // The 8 kinds, and the kinds the part_suggestions guard refuses (part_no_improve).
  assertEquals(quoted(text.match(/constraint book_parts_kind_check check \(kind in \(([^)]*)\)\)/)[1]), [...L.PART_KINDS]);
  const refused = quoted(text.match(/p\.kind in \(([^)]*)\)\) then\s+raise exception 'part_no_improve'/)[1]);
  assertEquals(L.PART_KINDS.filter((k) => !L.partCanImprove(k)), refused);
  // part_suggestions: the same actions and text sizes as section_improve.
  const sg = text.slice(text.indexOf("create table public.part_suggestions"), text.indexOf("create index part_suggestions_user_id_idx"));
  assertEquals(quoted(sg.match(/check \(action in \(([^)]*)\)\)/)[1]), [...L.IMPROVE_ACTIONS]);
  assertEquals(Number(sg.match(/char_length\(selection\) between 1 and (\d+)/)[1]), L.IMPROVE.selectionChars);
  assertEquals(Number(sg.match(/char_length\(output\) between 1 and (\d+)/)[1]), L.IMPROVE.outputChars);
  assertEquals(Number(sg.match(/char_length\(instruction\) <= (\d+)/)[1]), L.IMPROVE.instructionChars);
  // Every action is a part version source (apply_part_suggestion saves source = the action).
  const sources = quoted(text.match(/book_part_versions_source_check check \(source in \(([^)]*)\)\)/)[1]);
  for (const a of L.IMPROVE_ACTIONS) assertEquals(sources.includes(a), true, `0035 source ${a}`);
  // The suggestion lives 1 hour, as a section's.
  assertEquals(Number(text.match(/s\.created_at < now\(\) - interval '(\d+) hour'/)[1]), 1);
  // The server caps: the same as section_improve.
  for (const k of ["MAX_TOKENS", "TIMEOUT_MS", "BODY_BYTES"]) assertEquals(L[k].part_improve, L[k].section_improve, k);
});

Deno.test("Improve menu: the browser, the server and 0021 (owner, E10.3)", () => {
  const f = M("0021_section_suggestions.sql");
  // The six actions: the server, the suggestion table, the version guard, and 0001's version sources.
  const quoted = (s) => [...s.matchAll(/'(\w+)'/g)].map((m) => m[1]);
  const text = read(f);
  assertEquals(quoted(text.match(/check \(action in \(([^)]*)\)\)/)[1]), [...L.IMPROVE_ACTIONS]);
  assertEquals(quoted(text.match(/new\.source in \(('edit_format'[^)]*)\)/)[1]), [...L.IMPROVE_ACTIONS]);
  const sources = quoted(read(M("0001_v1_data_model.sql")).match(/check \(source in \(([^)]*)\)\)/)[1]);
  for (const a of L.IMPROVE_ACTIONS) assertEquals(sources.includes(a), true, `0001 source ${a}`);
  // Text sizes: selection 15,000, output 25,000, instruction 300.
  assertEquals(one(f, String.raw`char_length\(selection\) between 1 and (\d+)`), L.IMPROVE.selectionChars);
  assertEquals(one(f, String.raw`char_length\(output\) between 1 and (\d+)`), L.IMPROVE.outputChars);
  assertEquals(one(f, String.raw`char_length\(instruction\) <= (\d+)`), L.IMPROVE.instructionChars);
  // apply_suggestion refuses a fresh Generate run with the same 20 s and 160 s as the function.
  assertEquals(one(f, String.raw`r\.heartbeat_at > now\(\) - interval '(\d+) seconds'`) * 1000, L.RUN_STALE.heartbeatMs);
  assertEquals(one(f, String.raw`r\.started_at > now\(\) - interval '(\d+) seconds'`) * 1000, L.RUN_STALE.startedMs);
  // A suggestion lives 1 hour (decision 5).
  assertEquals(one(f, String.raw`now\(\) - interval '(\d+) hour'`), 1);
  // Words: 3 to 1,500, Expand 1,000 (decision 10). Expand stops at 1,000 because 1,500
  // words would need more than the 4,800 max_tokens cap; Custom at 1,500 fits (E12 M5: 1.9 tokens a word).
  assertEquals([L.IMPROVE.minWords, L.IMPROVE.maxWords, L.IMPROVE.expandMaxWords], [3, 1500, 1000]);
  assertEquals(L.MAX_TOKENS.section_improve, 4800);
  const need = (a, w) => Math.ceil(w * L.IMPROVE_GROWTH[a] * 1.9) + 200;
  assertEquals(need("expand", L.IMPROVE.expandMaxWords) <= 4800 && need("expand", L.IMPROVE.maxWords) > 4800, true);
  for (const a of L.IMPROVE_ACTIONS.filter((x) => x !== "expand")) assertEquals(need(a, L.IMPROVE.maxWords) <= 4800, true, a);
  // The longest output a call can return fits the 25,000-character column (about 4 characters a token).
  assertEquals(4800 * 4 < L.IMPROVE.outputChars, true);
  // 64 KB holds the largest request even at 3 bytes a character.
  assertEquals((L.IMPROVE.selectionChars + 2 * L.IMPROVE.contextChars + L.IMPROVE.instructionChars) * 3 + 1024 <= L.BODY_BYTES.section_improve, true);
  assertEquals(L.TIMEOUT_MS.section_improve, 120_000);
  // The browser (Part 2): 3 to 1,500 words, Expand 1,000, 15,000 characters, a 300-character
  // instruction (js/write-improve.js), about 300 words and 2,500 characters of context (js/sentences.js).
  assertEquals(jsConst("js/write-improve.js", "LIMITS"), {
    minWords: L.IMPROVE.minWords, maxWords: L.IMPROVE.maxWords, expandMaxWords: L.IMPROVE.expandMaxWords,
    selectionChars: L.IMPROVE.selectionChars, instructionChars: L.IMPROVE.instructionChars,
  });
  assertEquals(jsConst("js/sentences.js", "CONTEXT"), { words: 300, chars: L.IMPROVE.contextChars });
  // The six actions in the browser's menu, in the server's order; their version names match Versions.
  const acts = [...read("js/write-improve.js").matchAll(/^\s*\['(\w+)', '[^']+', '[^']+', '([^']+)', '[^']+'\],?$/gm)];
  assertEquals(acts.map((m) => m[1]), [...L.IMPROVE_ACTIONS]);
  const names = Object.fromEntries([...read("js/book-write.js").match(/const SOURCE_NAME = \{([^}]*)\}/)[1].matchAll(/(\w+): '([^']+)'/g)].map((m) => [m[1], m[2]]));
  for (const m of acts) assertEquals(names[m[1]], m[2], `version name of ${m[1]}`);
});

Deno.test("AI section check: the browser, the server and 0022 (owner, E10.4)", () => {
  const f = M("0022_section_checks.sql");
  const text = read(f);
  const quoted = (s) => [...s.matchAll(/'(\w+)'/g)].map((m) => m[1]);
  // The three types, in the server's order.
  assertEquals(quoted(text.match(/e ->> 'type' not in \(([^)]*)\)/)[1]), [...L.CHECK_TYPES]);
  // At most 8 findings; message and quote 300 characters; at most 2 empty quotes (objective gaps, decision 1).
  assertEquals(one(f, String.raw`jsonb_array_length\(j\) > (\d+)`), L.CHECK.maxFindings);
  assertEquals(one(f, String.raw`char_length\(e ->> 'message'\) > (\d+)`), L.CHECK.messageChars);
  assertEquals(one(f, String.raw`char_length\(e ->> 'quote'\) > (\d+)`), L.CHECK.quoteChars);
  assertEquals(one(f, String.raw`where e ->> 'quote' = ''\) <= (\d+)`), L.CHECK.maxGaps);
  assertEquals(/when e ->> 'quote' = '' then e ->> 'type' = 'objective'/.test(text), true, "0022: an empty quote only for objective");
  // The fingerprint: 16 hex, as keyHash.
  assertEquals(/inputs_key ~ '\^\[0-9a-f\]\{16\}\$'/.test(text), true, "0022: inputs_key 16 hex");
  // Words 50 to 6,000 (owner, E10.4); 0022 stores up to 1,000,000.
  assertEquals([L.CHECK.minWords, L.CHECK.maxWords], [50, 6000]);
  assertEquals(one(f, String.raw`words between 0 and (\d+)`) >= L.CHECK.maxWords, true);
  // The reply fits: 8 findings of about 140 tokens (a 300-character message and quote) + JSON, under max_tokens.
  assertEquals(L.MAX_TOKENS.section_check, 1500);
  assertEquals(L.CHECK.maxFindings * 140 + 100 <= L.MAX_TOKENS.section_check, true);
  assertEquals([L.TIMEOUT_MS.section_check, L.BODY_BYTES.section_check], [90_000, 2048]);
  // The browser (Part 2): the AI check button turns on at 50 words and off over 6,000 (js/write-checks.js).
  assertEquals(jsConst("js/write-checks.js", "LIMITS"), { minWords: L.CHECK.minWords, maxWords: L.CHECK.maxWords });
  // The three finding types and their labels in the Checks tab, in the server's order.
  const types = [...read("js/write-checks.js").match(/const TYPE = \{([^}]*)\}/)[1].matchAll(/(\w+): '/g)].map((m) => m[1]);
  assertEquals(types, [...L.CHECK_TYPES]);
});

Deno.test("Promise check: the browser, the server and 0028 (E14.5, plan 4.6)", () => {
  const f = M("0028_quality_control.sql");
  const text = read(f);
  // The two verdicts, in the server's order.
  assertEquals(text.match(/check \(verdict in \(([^)]*)\)\)/)[1].split(",").map((x) => x.trim().replace(/'/g, "")), [...L.PROMISE_VERDICTS]);
  // Reason and quote 300 characters; 50 to 6,000 words; up to 12 versions (0016 caps a chapter at 12 sections); 16 hex.
  assertEquals(one(f, String.raw`check \(char_length\(reason\) between 1 and (\d+)`), L.PROMISE.reasonChars);
  assertEquals(one(f, String.raw`check \(quote = '' or \(char_length\(quote\) <= (\d+)`), L.PROMISE.quoteChars);
  assertEquals(one(f, String.raw`check \(words between (\d+) and \d+\),\n\s+constraint book_checks_inputs_key`), L.PROMISE.minWords);
  assertEquals(one(f, String.raw`check \(words between \d+ and (\d+)\),\n\s+constraint book_checks_inputs_key`), L.PROMISE.maxWords);
  assertEquals(one(f, String.raw`book_checks_versions_check check \(cardinality\(versions\) between 1 and (\d+)`), L.OUTLINE_MAX.sections);
  assertEquals(one(f, String.raw`text_items_ok\(unsourced, (\d+), 20\)`), L.MAX_UNSOURCED);
  assertEquals(/book_checks_inputs_key_check check \(inputs_key ~ '\^\[0-9a-f\]\{16\}\$'\)/.test(text), true, "0028: inputs_key 16 hex");
  // findQuote holds the section check's cap: it must not be shorter than ours.
  assertEquals(L.CHECK.quoteChars >= L.PROMISE.quoteChars, true);
  // The reply fits: a 300-character reason and quote, about 100 tokens each at 3 characters a token, + JSON, under max_tokens.
  assertEquals(L.MAX_TOKENS.promise_check, 500);
  assertEquals(Math.ceil((L.PROMISE.reasonChars + L.PROMISE.quoteChars) / 3) + 100 <= L.MAX_TOKENS.promise_check, true);
  assertEquals([L.TIMEOUT_MS.promise_check, L.BODY_BYTES.promise_check], [60_000, 2048]);
  // The browser: the same object, read from the file and from the loaded script.
  assertEquals(jsConst("js/qc-promise-key.js", "LIMITS"), { ...L.PROMISE });
  assertEquals(globalThis.kdpQcPromiseKey.LIMITS, { ...L.PROMISE });
});

Deno.test("Keep as is: 0024 kept findings match the AI check (PRODUCE G5, design 22d)", () => {
  const f = M("0024_kept_findings.sql");
  const text = read(f);
  const quoted = (s) => [...s.matchAll(/'(\w+)'/g)].map((m) => m[1]);
  // The same three types, message and quote caps as 0022 and the server.
  assertEquals(quoted(text.match(/check \(type in \(([^)]*)\)\)/)[1]), [...L.CHECK_TYPES]);
  assertEquals(one(f, String.raw`check \(char_length\(message\) <= (\d+)`), L.CHECK.messageChars);
  assertEquals(one(f, String.raw`check \(char_length\(quote\) <= (\d+)\)`), L.CHECK.quoteChars);
  assertEquals(/when quote = '' then type = 'objective'/.test(text), true, "0024: an empty quote only for objective (as 0022)");
  // At most 50 kept rows per section, in 0024 and the browser (js/finding-rules.js).
  assertEquals(one(f, String.raw`where k\.section_id = new\.section_id\) >= (\d+)`), 50);
  assertEquals(jsConst("js/finding-rules.js", "KEPT_MAX"), 50);
  // The three types, in the server's order, in the browser's severity map.
  const sev = read("js/finding-rules.js").match(/const SEVERITY = \{([^}]*)\}/)[1];
  assertEquals([...sev.matchAll(/(\w+): '/g)].map((m) => m[1]), [...L.CHECK_TYPES]);
});

Deno.test("Export and usage: 0025 matches the server and the version sources (E11)", () => {
  const f = M("0025_export_settings.sql");
  const text = read(f);
  const quoted = (s) => [...s.matchAll(/'(\w+)'/g)].map((m) => m[1]);
  // usage_month: the default limit before the settings row exists = the server's = 0001's.
  assertEquals(one(f, String.raw`where s\.user_id = \(select auth\.uid\(\)\)\), (\d+)\)`), L.DEFAULT_MONTHLY_LIMIT);
  assertEquals(one(M("0001_v1_data_model.sql"), String.raw`monthly_token_limit\s+int not null default (\d+)`), L.DEFAULT_MONTHLY_LIMIT);
  // export_json "ai": generate is a first draft; the six Improve menu actions
  // (stage section_improve) are edits. Only manual and restore are not AI, so
  // generate + the six + manual + restore are every source in 0001.
  const edits = quoted(text.match(/h\.source in \(([^)]*)\)/)[1]);
  assertEquals(edits, ["edit_format", "improve", "expand", "shorten", "humanize", "custom"]);
  const menu = [...read("js/write-improve.js").matchAll(/^\s*\['(\w+)', '/gm)].map((m) => m[1]);
  assertEquals(menu, edits, "the Improve menu actions (js/write-improve.js) are the edit sources");
  assertEquals(/h\.source = 'generate'/.test(text), true, "0025: generate marks an AI first draft");
  const all = quoted(read(M("0001_v1_data_model.sql")).match(/check \(source in \(([^)]*)\)\)/)[1]);
  assertEquals([...all].sort(), ["manual", "restore", "generate", ...edits].sort());
  // The newest 20 per book and format: the prune and its subquery both filter on the format.
  assertEquals((text.match(/e2?\.format = new\.format/g) || []).length, 2, "0025: prune per format");
  // Names: 1 to 60 characters (the Settings field, js/settings.js, adds its own case at STOP 3).
  assertEquals(one(f, String.raw`char_length\(display_name\) between 1 and (\d+)`), 60);
  // An export holds 1 to 2,000 versions; the newest 20 per book are kept (19 older + the new one).
  assertEquals(one(f, String.raw`cardinality\(versions\) between 1 and (\d+)`), 2000);
  assertEquals(one(f, String.raw`limit (\d+)\)`) + 1, 20);
});

Deno.test("Settings and Export (E11 STOP 3): the browser files match 0025, the Brief and Write", () => {
  const f = M("0025_export_settings.sql");
  const quoted = (s) => [...s.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  // The Settings Name field: 1 to 60 characters, as user_settings.display_name.
  assertEquals(jsConst("js/settings.js", "NAME_MAX"), one(f, String.raw`char_length\(display_name\) between 1 and (\d+)`));
  // Default trim size: the Brief's sizes, each one the 0001 trim rule accepts.
  const trims = (file) => quoted(read(file).match(/const TRIMS = \[([^\]]*)\]/)[1]);
  assertEquals(trims("js/settings.js"), trims(BRIEF));
  const rule = new RegExp(read(M("0001_v1_data_model.sql")).match(/default_trim\s+text not null default '6x9'\s+check \(default_trim ~ '([^']+)'\)/)[1]);
  for (const t of trims("js/settings.js")) assertEquals(rule.test(t), true, t);
  // E13.1 (owner Q4): the Brief and Settings trims are group A, the Print PDF trims (js/format-rules.js).
  assertEquals([...trims(BRIEF)].sort(), [...quoted(read("js/format-rules.js").match(/const TRIMS = \[([^\]]*)\]/)[1])].sort());
  // Export: a section "being written" uses Write's run freshness (0020); the AI edit sources are 0025's.
  assertEquals(jsConst("js/export-rules.js", "RUN_FRESH"), jsConst("js/book-write.js", "RUN_FRESH"));
  assertEquals(quoted(read("js/export-rules.js").match(/const AI_EDITS = \[([^\]]*)\]/)[1]), quoted(read(f).match(/h\.source in \(([^)]*)\)/)[1]));
});

Deno.test("References (E19 Part 1): 0040's kinds are PART_KINDS + references; the server keeps its 8", () => {
  const quoted = (x) => [...x.matchAll(/'(\w+)'/g)].map((m) => m[1]);
  const s35 = read(M("0035_book_parts.sql"));
  const s40 = read(M("0040_references.sql"));
  const nine = [...L.PART_KINDS];
  nine.splice(nine.indexOf("acknowledgments") + 1, 0, "references");
  // The kind check, part_kind_ord and books_create_parts: the same 9 kinds in book order.
  assertEquals(quoted(s40.match(/constraint book_parts_kind_check check \(kind in \(([^)]*)\)\)/)[1]), nine);
  assertEquals(quoted(s40.match(/array_position\(array\[([^\]]*)\]/)[1]), nine);
  assertEquals(quoted(s40.match(/from unnest\(array\[([^\]]*)\]\) k\(kind\)/)[1]), nine);
  // generate never sees references: not a PART_KIND, no Improve, no first draft (no deploy).
  assertEquals(L.PART_KINDS.includes("references"), false);
  assertEquals(L.partCanImprove("references") || L.partCanDraft("references"), false);
  // The no-improve list of the part_suggestions guard: 0035's + references.
  const refused = (s) => quoted(s.match(/p\.kind in \(([^)]*)\)\) then\s+raise exception 'part_no_improve'/)[1]);
  assertEquals(refused(s40), [...refused(s35), "references"]);
  // No text: the status and version checks and the 4 guards name the same 3 kinds.
  const noText = ["review_request", "also_by", "references"];
  assertEquals(quoted(s40.match(/book_parts_status_kind_check check \(\(status is null\) = \(kind in \(([^)]*)\)\)\)/)[1]), noText);
  assertEquals(quoted(s40.match(/book_parts_version_kind_check check \(current_version_id is null or kind not in \(([^)]*)\)\)/)[1]), noText);
  const lists = [...s40.matchAll(/kind in \(('review_request', 'also_by', 'references')\)\) then|v_kind in \(('review_request', 'also_by', 'references')\) then/g)];
  assertEquals(lists.length, 3); // part_lock, book_part_versions_guard, book_part_drafts_guard
});

Deno.test("07 Quality Control: rule ids, groups and caps equal 0028; the shape copy cannot drift", () => {
  const Q = globalThis.kdpQcRules;
  const sql = read(M("0028_quality_control.sql"));
  // E17: 0035 replaces qc_rule_ok (0028's list + part_empty, part_not_final). E18: 0036 replaces it again
  // (+ part_blanks).
  // E19: 0040 replaces both again (+ part_no_sources, no Mark as OK), so the newest list is 0040's.
  const s35 = read(M("0035_book_parts.sql"));
  const s36 = read(M("0036_part_drafts.sql"));
  const s40 = read(M("0040_references.sql"));
  const list = (s) => s.match(/select coalesce\(p = any \(array\[([\s\S]*?)\]\), false\)/)[1].replace(/--[^\n]*/g, "").split(",").map((x) => x.trim().replace(/^'|'$/g, ""));
  // v4: 0045 replaces both again (+ the 6 figure rules, 3 of them with no Mark as OK), so the newest list is 0045's.
  const s45 = read(M("0045_figures.sql"));
  const six = ["figure_no_source", "figure_empty_label", "figure_alt", "figure_label_long", "figure_many", "figure_unreadable"];
  const newer = { part_blanks: 36, part_no_sources: 40, ...Object.fromEntries(six.map((r) => [r, 45])) };
  const upTo = (n) => (r) => !newer[r] || newer[r] <= n;
  assertEquals(list(s45), Q.RULES);
  assertEquals(list(s40), Q.RULES.filter(upTo(40)));
  assertEquals(list(s36), Q.RULES.filter(upTo(36)));
  assertEquals(list(s35), Q.RULES.filter(upTo(35)));
  assertEquals(list(sql), Q.RULES.filter((r) => !Q.NO_OK.includes(r) && !six.includes(r)));
  // No Mark as OK on part items (Q-P3, E18, E19) and 3 figure rules (v4): the qc_dismissed check of 0045 refuses exactly NO_OK.
  const refused = (s) => s.match(/qc_dismissed_rule_check\s+check \(\(public\.qc_rule_ok\(rule\) and rule not in \(([^)]*)\)\) or rule = 'promise_drift'\)/)[1].split(",").map((x) => x.trim().replace(/'/g, ""));
  assertEquals(refused(s45), Q.NO_OK);
  assertEquals(refused(s40), Q.NO_OK.filter(upTo(40)));
  assertEquals(refused(s36), Q.NO_OK.filter(upTo(36)));
  assertEquals(refused(s35), Q.NO_OK.filter(upTo(35)));
  const groups = sql.match(/when e ->> 'g' not in \(([^)]*)\)/);
  assertEquals(groups[1].split(",").map((x) => Number(x.trim().replace(/'/g, ""))), Q.GROUPS);
  assertEquals(one(M("0028_quality_control.sql"), String.raw`jsonb_array_length\(j -> 'items'\) > (\d+)`), Q.CAPS.total);
  assertEquals(one(M("0028_quality_control.sql"), String.raw`jsonb_array_length\(j -> 'sources'\) > (\d+)`), Q.CAPS.sources);
  assertEquals(one(M("0028_quality_control.sql"), String.raw`jsonb_array_length\(e -> 'sections'\) > (\d+)`), Q.CAPS.sourceSections);
  assertEquals(one(M("0028_quality_control.sql"), String.raw`char_length\(e ->> 'key'\) not between 1 and (\d+)`), Q.CAPS.key);
  assertEquals(one(M("0028_quality_control.sql"), String.raw`char_length\(e ->> 'message'\) not between 1 and (\d+)`), Q.CAPS.message);
  assertEquals(one(M("0028_quality_control.sql"), String.raw`char_length\(e ->> 'quote'\) > (\d+)`), Q.CAPS.quote);
  assertEquals(one(M("0028_quality_control.sql"), String.raw`char_length\(e ->> 'citation'\) not between 1 and (\d+)`), Q.CAPS.citation);
  const size = one(M("0028_quality_control.sql"), String.raw`octet_length\(results::text\) <= (\d+)`);
  assertEquals(Q.CAPS.bytes < size, true);
  // The saved run's words column: the same top as 0028.
  assertEquals(one(M("0028_quality_control.sql"), String.raw`words\s+between 0 and (\d+)`), Q.CAPS.words);
});

Deno.test("07 Quality Control: the 08 defaults equal 0027, qc_inputs_key and js/format-rules.js", () => {
  const Q = globalThis.kdpQcRules;
  const sql = read(M("0028_quality_control.sql"));
  const d = globalThis.kdpFormatRules.defaults();
  assertEquals(sql.match(/'style', coalesce\(f\.style, '(\w+)'\)/)[1], Q.DEFAULTS.style);
  assertEquals(sql.match(/'copyright', coalesce\(\(f\.parts ->> 'copyright'\)::boolean, (\w+)\)/)[1], String(Q.DEFAULTS.copyright));
  assertEquals(d.style, Q.DEFAULTS.style);
  assertEquals(d.parts.copyright, Q.DEFAULTS.copyright);
  assertEquals(globalThis.kdpQcGlyphs.STYLES, globalThis.kdpFormatRules.STYLES);
  assertEquals(sql.match(/qc_runs_style_check check \(style in \(([^)]*)\)\)/)[1].split(",").map((x) => x.trim().replace(/'/g, "")), globalThis.kdpFormatRules.STYLES);
});

Deno.test("the promise cost line: the prompt size the browser assumes follows the server's prompt", () => {
  const { PROMISE_PROMPT_CHARS: chars } = globalThis.kdpUsage;
  // The system prompt, plus the tags of the user message (about 400 characters).
  assertEquals(chars >= PROMISE_SYSTEM.length, true);
  assertEquals(chars <= PROMISE_SYSTEM.length + 600, true);
});

// ── 09 Cover (E16 Part 3): the browser's cover model and 0030 ──
const M30 = M("0030_cover_layers.sql"), T30 = "supabase/tests/sql/t0030.sql";
const sqlList = (txt) => txt.split(",").map((x) => x.trim().replace(/^'|'$/g, ""));

Deno.test("09 Cover caps: kdpCover.model.CAPS equal 0030 (layers, bytes, text, picture px)", () => {
  const C = COVER.model.CAPS;
  assertEquals(one(M30, String.raw`jsonb_array_length\(p\) <= (\d+)`), C.layers);
  assertEquals(one(M30, String.raw`octet_length\(p::text\) <= (\d+)`), C.bytes);
  assertEquals(one(M30, String.raw`char_length\(coalesce\(e ->> 'text', ''\)\) > (\d+)`), C.text);
  assertEquals(one(M30, String.raw`width between 1 and (\d+) and height between 1 and (\d+)`), [C.natPx, C.natPx]);
  // the size note lists at most one moved id per layer
  assertEquals(one(M30, String.raw`jsonb_array_length\(last_remap -> 'moved'\) <= (\d+)`), C.layers);
});

Deno.test("09 Cover sizes: kdpCover.geo trims, papers and pages equal cover_trim_ok and cover_fmt_ok", () => {
  const sql = read(M30);
  assertEquals([...sqlList(sql.match(/coalesce\(p in \(([^)]*)\), false\)/)[1])].sort(), [...COVER.geo.TRIMS].sort());
  assertEquals(sqlList(sql.match(/p ->> 'paper' in \(([^)]*)\)/)[1]), COVER.geo.PAPERS);
  assertEquals(one(M30, String.raw`\(p ->> 'pages'\)::numeric between 1 and (\d+)`), COVER.geo.PAGES_MAX);
  // 08 keeps group A; 09 draws all six (E13.2b brings the two wide trims to 01 and 08)
  for (const t of globalThis.kdpFormatRules.TRIMS) assertEquals(COVER.geo.TRIMS.includes(t), true, t);
});

Deno.test("09 Cover layouts: kdpCover.layouts.KEYS and the my: rule equal 0030 (design and history)", () => {
  const sql = read(M30);
  const lists = [...sql.matchAll(/layout in \(([^)]*)\)/g)].map((m) => sqlList(m[1]));
  assertEquals(lists.length, 2);
  for (const l of lists) assertEquals(l, COVER.layouts.KEYS);
  const res = [...sql.matchAll(/layout ~ '([^']+)'/g)].map((m) => m[1]);
  assertEquals(res.length, 2);
  const js = read("js/cover/model.js").match(/\/(\^my:[^/]*)\/\.test\(k\)/)[1];
  for (const r of res) assertEquals(r, js);
});

Deno.test("09 Cover spine and color: 08's SPINE_PER_PAGE and the hex rule equal the SQL", () => {
  const m = read(M30).match(/v_k := case when v_paper = 'cream' then ([\d.]+) else ([\d.]+) end/);
  assertEquals(Number(m[1]), globalThis.kdpFormatRules.SPINE_PER_PAGE.cream);
  assertEquals(Number(m[2]), globalThis.kdpFormatRules.SPINE_PER_PAGE.white);
  const sqlHex = read(M("0029_cover.sql")).match(/p ~ '(\^#\[0-9A-F\]\{6\}\$)'/)[1];
  assertEquals(sqlHex, read("js/cover/model.js").match(/const HEX = \/([^/]+)\/;/)[1]);
});

Deno.test("09 Cover image px: kdpCover.geo.px300 equals every size pinned in t0030.sql (D16, rounded up)", () => {
  const cases = [...read(T30).matchAll(/pg_temp\.img_case\('([^']+)', '(\w+)', (\d+), (\d+), (\d+)\)/g)];
  assertEquals(cases.length, 14);
  for (const [, trim, paper, pages, w, h] of cases) {
    const px = COVER.geo.px300(COVER.geo.geo({ trim, pages: Number(pages), paper }));
    assertEquals([px.w, px.h], [Number(w), Number(h)], `${trim} ${paper} ${pages}`);
  }
});

Deno.test("09 Cover byte measure: kdpCover.model.pgBytes equals Postgres for the t0030.sql fixture", () => {
  const m = read(T30).match(/octet_length\(\$pgb\$([\s\S]*?)\$pgb\$::jsonb::text\) = (\d+)/);
  const v = JSON.parse(m[1]);
  assertEquals(COVER.model.pgBytes(v), Number(m[2]));
  // the fixture is what the browser sends (JSON.stringify), so the measure is about real payloads
  assertEquals(JSON.stringify(v), m[1]);
  assertEquals(COVER.model.fits({ layers: v }).bytes, Number(m[2]));
});

Deno.test("09 Cover files: the upload store size, the bucket and cover_assets agree; thumbnails match 0029", () => {
  // G2 Part 2 (c4c6c65) dropped UPLOAD.storeBytes; uploads are stored as sent, capped by E16.maxBytes.
  const store = one("js/cover/image-prep.js", String.raw`maxBytes: (\d+)`);
  assertEquals(one(M30, String.raw`bytes between 1 and (\d+)`), store);
  assertEquals(one(M("0029_cover.sql"), String.raw`values \('covers', 'covers', false, (\d+)`), store);
  const t29 = read(M("0029_cover.sql")).match(/char_length\(thumb\) <= (\d+) and thumb like '([^']+)'/);
  const t30 = read(M30).match(/char_length\(thumb\) <= (\d+) and thumb like '([^']+)'/);
  assertEquals([t30[1], t30[2]], [t29[1], t29[2]]);
});

Deno.test("09 Cover uploads (E16 Part 6): the browser's caps equal 0030's (10 MB, 12,000 px) and the layer cap", () => {
  const e16 = read("js/cover/image-prep.js").match(/const E16 = \{([^}]+)\}/)[1];
  const num = (k) => Number(e16.match(new RegExp(`${k}: ([\\d*\\s]+)[,}]`))[1].split("*").reduce((a, b) => a * Number(b), 1));
  assertEquals(num("maxBytes"), Number(one(M30, String.raw`bytes between 1 and (\d+)`)));
  assertEquals(num("maxSide"), Number(one(M30, String.raw`width between 1 and (\d+) and height`)));
  assertEquals(num("maxSide"), Number(read(M30).match(/height between 1 and (\d+)\)/)[1]));
  assertEquals(num("maxSide"), COVER.model.CAPS.natPx);
  assertEquals(num("pdfBytes"), 25 * 1024 * 1024);
  // the bucket takes the same two kinds the browser sends
  assertEquals(read(M30).match(/allowed_mime_types = array\[([^\]]+)\]/)[1], "'image/jpeg', 'image/png'");
});

Deno.test("09 Cover stock (E16 Part 7): the stock function's caps equal 0030, 0031 and the bucket", () => {
  const STOCK = "supabase/functions/stock/lib.ts";
  const M31 = M("0031_stock.sql");
  // the picture a pick stores fits the bucket and cover_assets (settled in Part 7: 10 MB, not 15)
  const ts = (name) => Number(read(STOCK).match(new RegExp(`export const ${name} = ([\\d_]+);`))[1].replace(/_/g, ""));
  assertEquals(ts("MAX_FILE_BYTES"), Number(one(M30, String.raw`bytes between 1 and (\d+)`)));
  assertEquals(ts("MAX_SIDE"), Number(one(M30, String.raw`width between 1 and (\d+) and height`)));
  assertEquals(Number(one(STOCK, String.raw`CREDIT_MAX_BYTES = (\d+);`)), Number(one(M30, String.raw`octet_length\(credit::text\) <= (\d+)`)));
  // the name: 0031, the stock function and the browser's cleaner all stop at 200 characters
  const sqlName = Number(one(M31, String.raw`char_length\(name\) between 1 and (\d+)`));
  assertEquals(Number(one(STOCK, String.raw`NAME_MAX = (\d+);`)), sqlName);
  assertEquals(Number(one("js/supabase.js", String.raw`function coverAssetName[\s\S]*?\.slice\(0, (\d+)\)`)), sqlName);
  // the cache key is the sha256 hex the table checks; the body cap holds 24 results
  assertEquals(read(M31).includes("key ~ '^[0-9a-f]{64}$'"), true);
  assertEquals(Number(one(STOCK, String.raw`PER_PAGE = (\d+);`)), 24);
});

Deno.test("09 Cover blurb (E16 Part 8): the dialog's lengths, tones and cap equal generate v28 and 0029", () => {
  // the dialog sends only these values; parseInput refuses any other
  assertEquals(COVER.blurb.LENGTHS.map((x) => x[0]), [...L.COVER_LENGTHS]);
  assertEquals(COVER.blurb.TONES.map((x) => x[0]), [...L.COVER_TONES]);
  // "about 80 words" in the dialog is the prompt's target
  assertEquals(COVER.blurb.LENGTHS.map((x) => x[2]), L.COVER_LENGTHS.map((k) => `about ${L.COVER.words[k].target} words`));
  // the cap: the dialog, the server and cover_blurbs.body
  assertEquals(COVER.blurb.MAX_CHARS, L.COVER.blurbChars);
  assertEquals(Number(one(M("0029_cover.sql"), String.raw`char_length\(body\) between 1 and (\d+) and body = btrim\(body\)`)), L.COVER.blurbChars);
  // the fit note's last step is the cap (a draft the database could not save is "too long")
  assertEquals(COVER.blurb.FIT.at10, COVER.blurb.MAX_CHARS);
});

Deno.test("09 Cover suggest (E20 Part 1): generate's layouts, palette names and layout looks equal the 09 lists", () => {
  // The ready layouts without Blank, in the panel's order; the palette names in the panel's order.
  assertEquals([...L.SUGGEST.layouts], COVER.layouts.KEYS.filter((k) => k !== "blank"));
  assertEquals([...L.SUGGEST.palettes], COVER.palettes.PALETTES.map((p) => p[0]));
  // The prompt's look of each layout is the Layouts panel's line, first letter in lower case (a prompt that offers
  // all 12; one call offers 6 of them, E20 Part 3b F2).
  const sysAll = coverSuggestSystem({ layouts: [...L.SUGGEST.layouts], palettes: [...L.SUGGEST.palettes] });
  for (const [k, , look] of COVER.layouts.LIST.filter(([k]) => k !== "blank")) {
    assertEquals(sysAll.includes(` ${k}: ${look.charAt(0).toLowerCase()}${look.slice(1)}`), true, k);
  }
});

Deno.test("09 Cover suggest (E20 Part 2): the 20 title fonts, their groups, Condensed, break and photo layouts equal js/cover/suggest.js", () => {
  const S = COVER.suggest;
  assertEquals(S.FONT_GROUPS.map(([g, f]) => [g, [...f]]), L.SUGGEST.fontGroups.map(([g, f]) => [g, [...f]]));
  assertEquals(S.FONTS, [...L.SUGGEST.fonts]);
  assertEquals(S.CONDENSED, [...L.SUGGEST.condensed]);
  assertEquals(S.BREAK_LAYOUTS, [...L.SUGGEST.breakLayouts]);
  assertEquals(S.PHOTO_LAYOUTS, [...L.SUGGEST.photoLayouts]);
  assertEquals(S.MAX_BREAK, L.SUGGEST.maxBreak);
  // the prompt names every font, in the group's line, whatever the offer
  const sys = coverSuggestSystem(pickOffer(() => 0.5));
  for (const [g, f] of S.FONT_GROUPS) for (const font of f) assertEquals(sys.includes(font), true, `${g}: ${font}`);
});

// v3 stage 1, Part 2: the browser and 0042. The rows for generate (Part 3) are at the end of the file.
const M42 = M("0042_book_metadata.sql");
/** The quoted codes inside the group of `re` in 0042, in order. */
function codes42(re) {
  const all = [...read(M42).matchAll(new RegExp(re, "g"))];
  assertEquals(all.length, 1, `${M42}: ${all.length} matches for ${re}`);
  return [...all[0][1].matchAll(/'(\w+)'/g)].map((x) => x[1]);
}
const codesOf = (name) => globalThis.kdpMetadataRules[name].map(([c]) => c);

Deno.test("10 Metadata limits: the database caps on the screen equal 0042 (100, 7, 12,000, 3, 250, 10, 100, 50, 300)", () => {
  const R = globalThis.kdpMetadataRules.LIMITS;
  assertEquals(R, { keyword: 50, keyword_db: 100, keywords: 7, description: 4000, description_db: 12000, categories: 3, category: 250, contributors: 10, name: 100, edition: 50, ai_tools: 300 });
  assertEquals(one(M42, String.raw`x is null or char_length\(x\) > (\d+)`), R.keyword_db);
  assertEquals(one(M42, String.raw`cardinality\(p\) > (\d+) or array_ndims`), R.keywords);
  assertEquals(one(M42, String.raw`char_length\(description\) <= (\d+)`), R.description_db);
  assertEquals(one(M42, String.raw`char_length\(body\) <= (\d+)`), R.description_db);
  assertEquals(one(M42, String.raw`text_items_ok\(categories, (\d+), (\d+)\)`), [R.categories, R.category]);
  assertEquals(one(M42, String.raw`jsonb_array_length\(p\) > (\d+)`), R.contributors);
  assertEquals(nums(M42, String.raw`char_length\(author_(?:first|last)\) between 1 and (\d+)`), [[R.name], [R.name]]);
  assertEquals(nums(M42, String.raw`char_length\(c ->> '(?:first|last)'\) <= (\d+)`), [[R.name], [R.name]]);
  assertEquals(one(M42, String.raw`char_length\(edition\) between 1 and (\d+)`), R.edition);
  assertEquals(one(M42, String.raw`char_length\(ai_tools\) <= (\d+)`), R.ai_tools);
});

Deno.test("10 Metadata limits: Finish refuses over the KDP numbers of the screen (50 and 4,000)", () => {
  const R = globalThis.kdpMetadataRules.LIMITS;
  assertEquals(one(M42, String.raw`char_length\(m\.description\) > (\d+) then 'description_long'`), R.description);
  assertEquals(one(M42, String.raw`char_length\(k\) > (\d+)\) then 'keyword_long'`), R.keyword);
});

Deno.test("10 Metadata codes: the AI answers, rights, ISBN choice, roles and review reasons equal 0042", () => {
  assertEquals(codesOf("AI_TEXT"), codes42(String.raw`check \(ai_text in \(([^)]*)\)`));
  assertEquals(codesOf("AI_IMAGES"), codes42(String.raw`check \(ai_images in \(([^)]*)\)`));
  assertEquals(codesOf("AI_TRANSLATIONS"), codes42(String.raw`check \(ai_translations in \(([^)]*)\)`));
  assertEquals(codesOf("RIGHTS"), codes42(String.raw`check \(rights in \(([^)]*)\)`));
  assertEquals(codesOf("ISBN_CHOICE"), codes42(String.raw`check \(isbn_choice in \(([^)]*)\)`));
  assertEquals(codesOf("CONTRIBUTOR_ROLES"), codes42(String.raw`c ->> 'role' in \(([^)]*)\)`));
  assertEquals(codesOf("REVIEW_REASONS"), codes42(String.raw`review_reasons <@ array\[([^\]]*)\]`));
});

Deno.test("10 Metadata codes: what Finish still needs, the same codes in the same order as metadata_missing()", () => {
  const body = read(M42).match(/function public\.metadata_missing\([\s\S]*?\$\$([\s\S]*?)\$\$/)[1];
  const sql = [...body.matchAll(/then '(\w+)' end/g)].map((m) => m[1]);
  assertEquals(sql.length, 19);
  assertEquals(codesOf("MISSING"), sql);
});

// v3 stage 3: 0043 (Part 1) and js/aplus-rules.js (Part 2). 0044 holds the picture and module checks of today.
const M43 = M("0043_book_aplus.sql"), M44 = M("0044_aplus_fixes.sql");

Deno.test("99 A+ limits in 0043 and 0044: 5 modules, 3 pictures, 60 layers, 512 KB, 100 marks, 10 versions, 600 pictures", () => {
  const sql = read(M43), CAPS = read("js/cover/model.js").match(/const CAPS = \{([^}]*)\}/)[1];
  // 0044 replaces two checks of 0043 and keeps their numbers
  for (const f of [M43, M44]) {
    assertEquals(one(f, String.raw`jsonb_array_length\(p\) > (\d+) then false -- modules`), 5);
    assertEquals(one(f, String.raw`jsonb_array_length\(m -> 'pics'\) > (\d+) then false`), 3);
    assertEquals(one(f, String.raw`jsonb_array_length\(p -> 'layers'\) > (\d+) then false`), 60);
    // one page is at most as large as one cover of 09
    assertEquals(one(f, String.raw`octet_length\(p::text\) > (\d+) then false`), 512 * 1024);
  }
  assertEquals(one(M43, String.raw`jsonb_array_length\(p\) > (\d+) then false -- marks`), 100);
  assertEquals(/bytes: 512 \* 1024/.test(CAPS), true, CAPS);
  // history: the rule of what is spent, and the sentence for it
  assertEquals(nums(M43, String.raw`count\(\*\) = (\d+)\s+from \([\s\S]{0,300}?limit (\d+)\)`), [[10, 10]]);
  // the cap: one constant, and the same number in the words the user reads
  assertEquals(one(M43, String.raw`c_per_user constant int := (\d+);`), 600);
  assertEquals(sql.includes("'You have ' || c_per_user || ' pictures, the most you can keep. Remove some in Uploads, then try again.'"), true);
});

Deno.test("99 A+ limits in 0043 and 0044: the text caps, and they are over the KDP numbers, so a long text is kept and marked", () => {
  for (const f of [M43, M44]) {
    assertEquals(one(f, String.raw`char_length\(m #>> '\{text,heading\}'\) > (\d+)`), 500);
    assertEquals(one(f, String.raw`char_length\(m #>> '\{text,body\}'\) > (\d+)`), 10000);
    assertEquals(one(f, String.raw`char_length\(p ->> 'alt'\) > (\d+)`), 500);
    assertEquals(one(f, String.raw`char_length\(p ->> 'prompt'\) > (\d+)`), 1000);
    assertEquals(one(f, String.raw`char_length\(p #>> '\{own,no_words_at\}'\) <= (\d+)`), 40);
  }
  // 0044: the text of one picture has the caps of the module's text, a layer's tick those of own.no_words_at
  assertEquals(one(M44, String.raw`char_length\(p #>> '\{text,heading\}'\) <= (\d+)`), 500);
  assertEquals(one(M44, String.raw`char_length\(p #>> '\{text,body\}'\) <= (\d+)`), 10000);
  assertEquals(one(M44, String.raw`char_length\(l ->> 'no_words_at'\) <= (\d+)`), 40);
  // the model of the page (js/aplus/model.js) holds the same caps
  const caps = read("js/aplus/model.js").match(/const CAPS = Object\.freeze\(\{([^}]*)\}/)[1];
  for (const [k, n] of Object.entries({ modules: 5, pics: 3, layers: 60, bytes: 524288, heading: 500, body: 10000, alt: 500, prompt: 1000, noWordsAt: 40 })) {
    assertEquals(new RegExp(String.raw`\b${k}: ${n}\b`).test(caps), true, `${k}: ${n}`);
  }
});

// v4 Part 1: 0045. The browser has the 6 rules since Part 7 (js/qc-rules.js; its list is compared in "07 Quality Control" above).
Deno.test("0045: the rule list is 0040's and the 6 figure rules; Mark as OK is refused for 0040's four and 3 of the 6 (owner Q4)", () => {
  const s40 = read(M("0040_references.sql")), s45 = read(M("0045_figures.sql"));
  const list = (s) => [...s.match(/select coalesce\(p = any \(array\[([\s\S]*?)\]\), false\)/)[1].replace(/--[^\n]*/g, "").matchAll(/'(\w+)'/g)].map((m) => m[1]);
  const refused = (s) => [...s.match(/check \(\(public\.qc_rule_ok\(rule\) and rule not in \(([^)]*)\)\) or rule = 'promise_drift'\)/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  const six = ["figure_no_source", "figure_empty_label", "figure_alt", "figure_label_long", "figure_many", "figure_unreadable"];
  assertEquals(list(s45), [...list(s40), ...six]);
  assertEquals(refused(s45), [...refused(s40), "figure_empty_label", "figure_alt", "figure_unreadable"]);
});

Deno.test("0045: five functions are replaced from their newest body, one is new, and nothing else is touched", () => {
  const five = { md_word_count: "0020_generate_section.sql", write_join: "0020_generate_section.sql", outline_json: "0018_write_versions.sql", metadata_json: "0042_book_metadata.sql", qc_rule_ok: "0040_references.sql" };
  const sql = read(M("0045_figures.sql"));
  const body = (s, f) => s.match(new RegExp(String.raw`create (?:or replace )?function public\.${f}\([\s\S]*?\nas \$\$\n[\s\S]*?\n\$\$;`))[0];
  assertEquals([...sql.matchAll(/^create (or replace )?function public\.(\w+)/gm)].map((m) => m[2]), ["md_word_count", "md_figure_count", "write_join", "outline_json", "metadata_json", "qc_rule_ok"]);
  const files = [...Deno.readDirSync(new URL("../supabase/migrations/", import.meta.url))].map((f) => f.name).filter((n) => n.endsWith(".sql")).sort();
  for (const [f, from] of Object.entries(five)) {
    // The newest file before 0045 that names it after "function" (create, replace, drop or alter) is the one it was copied from.
    const by = files.filter((n) => n < "0045" && new RegExp(String.raw`(?:create or replace|create|drop|alter) function (?:if exists )?public\.${f}\b`).test(read(M(n))));
    assertEquals(by.at(-1), from, f);
    // Only the lines marked "v4 0045", and the code lines they changed, differ from that body.
    const old = body(read(M(from)), f).split("\n"), now = body(sql, f).split("\n");
    assertEquals(now.slice(0, now.indexOf("as $$") + 1), old.slice(0, old.indexOf("as $$") + 1), `${f}: the header`);
    const changed = { md_word_count: [1, 2], write_join: [2, 3], outline_json: [1, 3], metadata_json: [1, 7], qc_rule_ok: [1, 2] }[f];
    assertEquals([old.filter((l) => !now.includes(l)).length, now.filter((l) => !old.includes(l)).length], changed, `${f}: the changed lines`);
  }
  const code = sql.replace(/--.*$/gm, "");
  assertEquals(code.match(/\b(?:definer|create table|create policy|create trigger|insert into|update public|delete from|drop function|alter function)\b/gi), null);
  assertEquals([...code.matchAll(/^(revoke|grant|comment|alter)[^;]*;/gm)].map((m) => m[0].replace(/\s+/g, " ").slice(0, 100)), [
    "comment on function public.md_figure_count(text, text) is 'v4 0045: figure lines in a section''s Mar",
    "revoke execute on function public.md_figure_count(text, text) from public, anon;",
    "grant execute on function public.md_figure_count(text, text) to authenticated;",
    "alter table public.qc_dismissed drop constraint qc_dismissed_rule_check;",
    "alter table public.qc_dismissed add constraint qc_dismissed_rule_check check ((public.qc_rule_ok(rul",
  ]);
});

Deno.test("99 A+ checks: 0044 is the last word on aplus_picture_ok, aplus_modules_ok and aplus_stamp, and touches nothing else", () => {
  const names = (f) => [...read(f).matchAll(/create or replace function public\.(\w+)/g)].map((m) => m[1]);
  assertEquals(names(M44), ["aplus_picture_ok", "aplus_modules_ok", "aplus_stamp"]);
  const later = [...Deno.readDirSync(new URL("../supabase/migrations/", import.meta.url))].map((f) => f.name).filter((n) => n > "0044_aplus_fixes.sql");
  for (const n of later) assertEquals(names(M(n)).filter((x) => names(M44).includes(x)), [], `${n} replaces a function these tests read in 0044`);
  const sql = read(M44).replace(/--.*$/gm, "");
  assertEquals(sql.match(/\b(?:grant|revoke|definer|drop|alter|create table|create policy|create trigger|insert|update|delete)\b/gi), null);
});

Deno.test("99 A+ codes in 0043 and 0044: 6 module types, 5 roles, 2 overlay looks, 6 reasons, 10 rules a user can mark as OK", () => {
  const codes = (re, f = M43) => {
    const all = [...read(f).matchAll(new RegExp(re, "g"))];
    assertEquals(all.length, 1, `${f}: ${all.length} matches for ${re}`);
    return [...all[0][1].matchAll(/'(\w+)'/g)].map((x) => x[1]);
  };
  // 0044 keeps the types and the roles, and knows the two overlays KDP has
  for (const re of [String.raw`m ->> 'type' in \(([^)]*)\)`, String.raw`m ->> 'role' in \(([^)]*)\)`]) assertEquals(codes(re, M44), codes(re));
  assertEquals(codes(String.raw`m ->> 'look' in \(([^)]*)\)`, M44), Object.keys(globalThis.kdpAplusRules.MODULES.image_overlay.names));
  assertEquals(codes(String.raw`m ->> 'type' in \(([^)]*)\)`), ["image_header", "single_left", "single_right", "three_images", "image_overlay", "standard_text"]);
  assertEquals(codes(String.raw`m ->> 'role' in \(([^)]*)\)`), ["promise", "method", "benefits", "inside", "change"]);
  assertEquals(codes(String.raw`check \(reason in \(([^)]*)\)`), ["visit", "draft", "remake", "remove", "conflict", "restore"]);
  assertEquals(codes(String.raw`k ->> 'rule' in \(([^)]*)\)`), ["price", "buy", "reviews", "quotes", "contact", "boast", "health", "other_book", "caps", "time"]);
  assertEquals(codes(String.raw`check \(source in \(([^)]*)\)`), ["upload", "pdf", "pixabay", "unsplash", "book"]);
  // Part 2: the rules file knows the same types, and marks the same 10 rules in the same order
  const A = globalThis.kdpAplusRules;
  assertEquals(Object.keys(A.MODULES), codes(String.raw`m ->> 'type' in \(([^)]*)\)`));
  assertEquals(A.RULES.filter((r) => r.markable).map((r) => r.code), codes(String.raw`k ->> 'rule' in \(([^)]*)\)`));
});

Deno.test("99 A+ rules: 100 alt characters, 2 MB and 28 px of the plan, inside what 0043 keeps", () => {
  const { LIMITS: A, MODULES } = globalThis.kdpAplusRules;
  // the numbers of docs/reviews/2026-12-17-v3-stage3-plan.md, sections 4, 5 and 7
  const PLAN = { alt: 100, fileBytes: 2_000_000, textPx: 28, quotes: 4, contrast: 4.5 };
  assertEquals(Object.fromEntries(Object.keys(PLAN).map((k) => [k, A[k]])), PLAN);
  assertEquals(A.marks, one(M43, String.raw`jsonb_array_length\(p\) > (\d+) then false -- marks`));
  assertEquals(Math.max(...Object.values(MODULES).map((m) => m.pics)), one(M43, String.raw`jsonb_array_length\(m -> 'pics'\) > (\d+) then false`));
  assertEquals(A.alt < one(M43, String.raw`char_length\(p ->> 'alt'\) > (\d+)`), true);   // a long alt text is kept, and red
});

// ── v3 stage 1, Part 3: the 4 AI stages use the numbers and the red lists of the screen ──
const META_STAGES = ["meta_description", "meta_shorten", "meta_keywords", "meta_categories"];

Deno.test("10 Metadata AI: the numbers of generate equal the screen and 0042 (50, 7, 4,000, 12,000, 3, 10 of 20)", () => {
  const R = globalThis.kdpMetadataRules.LIMITS;
  assertEquals([L.META.keywordChars, L.META.keywords, L.META.descriptionChars, L.META.descriptionDbChars, L.META.categories],
    [R.keyword, R.keywords, R.description, R.description_db, R.categories]);
  assertEquals([L.META.keywordChars, L.META.keywords, L.META.descriptionChars, L.META.categories], [50, 7, 4000, 3]);
  assertEquals(one(M42, String.raw`char_length\(m\.description\) > (\d+) then 'description_long'`), L.META.descriptionChars);
  assertEquals(one(M42, String.raw`char_length\(description\) <= (\d+)`), L.META.descriptionDbChars);
  assertEquals(one(M42, String.raw`char_length\(k\) > (\d+)\) then 'keyword_long'`), L.META.keywordChars);
  // the list the screen saves in book_metadata.unsourced
  assertEquals(one(M42, String.raw`text_items_ok\(unsourced, (\d+), (\d+)\)`), [L.MAX_UNSOURCED, 20]);
});

Deno.test("10 Metadata AI: the red lists of generate equal js/metadata-rules.js and js/title-checks.js", () => {
  const K = globalThis.kdpMetadataRules.KEYWORD_LISTS, T = globalThis.kdpTitleChecks, W = L.META_WORDS;
  assertEquals([...W.small], [...T.SMALL]);
  assertEquals([...W.salesWords], [...T.SALES_WORDS]);
  assertEquals([...W.salesPhrases], T.SALES_PHRASES);
  assertEquals([...W.salesMore], K.SALES_MORE);
  assertEquals([...W.time], K.TIME);
  assertEquals([...W.quality], K.QUALITY);
  assertEquals([...W.bestOk], [...K.BEST_OK]);
  assertEquals([...W.programs], K.PROGRAMS);
  // Part 6: the words that make "free" a claim. The server copy is in metadata_words.ts.
  assertEquals([...MW.FREE_CLAIM], K.FREE_CLAIM);
  assertEquals(K.FREE_CLAIM, ["get", "download", "totally", "completely", "absolutely", "all"]);
});

Deno.test("10 Metadata AI: every phrase of the lists, alone and in a keyword, gets the same red codes and the same free mark on both sides", () => {
  const K = globalThis.kdpMetadataRules.KEYWORD_LISTS, T = globalThis.kdpTitleChecks;
  const listed = [...T.SALES_WORDS, ...T.SALES_PHRASES, ...K.SALES_MORE, ...K.TIME, ...K.QUALITY, ...K.PROGRAMS, ...[...K.BEST_OK].map((w) => `best ${w}`), "best", "free"];
  const shapes = [(p) => p, (p) => p.toUpperCase(), (p) => `yoga ${p}`, (p) => `${p} for women`, (p) => `the ${p} plan`, (p) => p.replaceAll(" ", "-"), (p) => p.replaceAll(" ", "  "), (p) => `un${p}`, (p) => `${p}ish`];
  const more = [...K.FREE_CLAIM.flatMap((w) => [`${w} free snacks`, `${w.toUpperCase()} Free snacks`, `${w}, free`, `x${w} free`]), "100% free", "100 % free", "get sugar free",
    "gluten free snacks", "gluten-free snacks", "free", "for free", "60 free", "new moms", "amazon rainforest", "kindle", "a".repeat(50), "a".repeat(51), "😀".repeat(50), "😀".repeat(51),
    "yoga <b>", "a & b", "a &amp; b", "&#39;", 'say "hi"', "“hi”", "it's", "", "  ", "self-help", "no. 1 yoga", "no 10 yoga", "best best friend"];
  const phrases = [...listed.flatMap((p) => shapes.map((f) => f(p))), ...more];
  assertEquals(phrases.length > 500, true);
  for (const p of phrases) {
    const found = globalThis.kdpMetadataRules.checkKeyword(p, {});
    assertEquals(MW.keywordRed(p), found.filter((x) => x.level === "red").map((x) => x.code), `red: ${p}`);
    assertEquals(MW.freeWord(p), found.some((x) => x.code === "free_word"), `free: ${p}`);
  }
});

Deno.test("10 Metadata AI: other authors, their books and repeats are found by the same rule on both sides", () => {
  const competitors = [{ title: "The Complete Study Plan: A Guide", author: "Maya Ortiz and Tom Reed" }, { title: "Gentle <Chair> Yoga", author: "R. Palmer" }, { title: "Balance", author: "Cher" }, { title: "Chair Yoga for Seniors", author: null }];
  const title = "Chair Yoga for Seniors Over 60";
  for (const p of ["maya ortiz yoga", "tom reed", "maya", "complete study plan", "The Complete Study Plan", "gentle chair yoga moves", "gentle yoga", "balance", "cher yoga", "chair yoga for seniors", "r palmer", ""]) {
    const codes = globalThis.kdpMetadataRules.checkKeyword(p, { title, competitors }).map((x) => x.code);
    assertEquals(MW.competitorNamed(p, competitors, title), codes.includes("author") || codes.includes("book"), p);
  }
  for (const [a, b] of [["chair routine", "chair routines"], ["chair yoga", "Chair-Yoga"], ["short stories", "short story"], ["movies", "movie"], ["a class", "a clas"], ["chair yoga", "yoga chair"], ["bedtime", "bed time"]]) {
    const screen = globalThis.kdpMetadataRules.checkKeyword(b, { keywords: [a, b], index: 1 }).some((x) => x.code === "repeat");
    assertEquals(MW.repeatKey(a) === MW.repeatKey(b), screen, `${a} / ${b}`);
  }
});

Deno.test("10 Metadata AI: a web address is the same on both sides, with a part in front too (v3 stage 3, Part 3b)", () => {
  const R = globalThis.kdpMetadataRules, P = R.TEXT_PATTERNS;
  assertEquals([MW.DOMAIN.source, MW.DOMAIN.flags], [P.DOMAIN.source, `g${P.DOMAIN.flags}`]);
  const web = ["corven.com", "shop.corven-habits.com", "studyhabits.example.com", "a.b.c.corven.net", "See Shop.Corven.ORG now", "www.corven.example", "https://corven.example/x"];
  const not = ["", "Protect your .com name", "The end.Community starts", "notes.final.docx", "Node.js", "i.e. and e.g.", "3.5 to 4.2", "Wait...com", "me@mail.corven.com", "first.last@corven.com"];
  for (const [list, want] of [[web, true], [not, false]]) for (const t of list) {
    assertEquals(R.checkDescription(`<p>${t}</p>`).some((x) => x.code === "web"), want, `page: ${t}`);
    assertEquals(MW.contactsIn(t).some((x) => !x.includes("@")), want, `server: ${t}`);
  }
});

Deno.test("10 Metadata AI: the HTML our server writes is what the screen's cleanHtml gives back, with no red check", () => {
  const R = globalThis.kdpMetadataRules;
  const texts = ["Plain words.", "**Bold** start", "a **b** c *d* ***e***", "**one** **two** *three*", "*x **y*** z", "5 < 10 & 3 > 2", "&lt;b&gt; &amp;amp; &nbsp; x", "one\ntwo\n\n\nthree", " spaced   out ",
    "**broken", "a*b*c", "café’s “quote”", "#1 spot. Fine here.", "Call 555-123-4567. Fine here.", "See www.evil.example or me@evil.org. Fine here.", "Smile 😀. Fine here.", "x y​z\u0007", "<i>soft</i><br>line"];
  for (const text of texts) {
    const { html } = blocksHtml([{ type: "p", text, items: [] }, { type: "h", text, items: [] }, { type: "list", text: "", items: [text, text] }, { type: "numbered", text: "", items: [text] }]);
    assertEquals(R.cleanHtml(html), html, text);
    assertEquals(R.checkDescription(html).filter((x) => x.level === "red"), [], text);
  }
});

Deno.test("10 Metadata AI: Settings names the 4 stages, and the line says what one call costs at most", () => {
  const U = globalThis.kdpUsage, price = U.PRICES["claude-sonnet-5-5"];
  assertEquals(U.META_LINE, "1 AI call, about $0.01, counted in Settings");
  for (const s of META_STAGES) {
    assertEquals(typeof U.STAGE_NAMES[s], "string", s);
    // the whole output cap is under 2 cents
    assertEquals((L.MAX_TOKENS[s] * price.out) / 1e6 < 0.02, true, s);
  }
});

// v3 stage 3, Part 3: aplus_words.
Deno.test("A+ words: Settings names the stage; the output cap costs 5 cents at most; the browser's 3 Brief fields are the server's", () => {
  const U = globalThis.kdpUsage, price = U.PRICES[L.MODEL_FOR_STAGE.aplus_words];
  assertEquals(U.STAGE_NAMES.aplus_words, "A+ words");
  assertEquals((L.MAX_TOKENS.aplus_words * price.out) / 1e6 <= 0.05, true);
  const required = read("js/book-brief.js").match(/const REQUIRED = \[([\s\S]*?)\n  \];/)[1];
  assertEquals([...required.matchAll(/\['(\w+)'/g)].map((m) => m[1]), [...L.APLUS.briefFields]);
  assertEquals([L.APLUS.alt, L.APLUS.roles.length], [globalThis.kdpAplusRules.LIMITS.alt, 5]);
});

// v4 Part 4: figure_suggest. The figure's own limits are held equal in tests/figures-server.test.js.
Deno.test("Create image: Settings names the stage; the output cap is about 1 cent; the passage limits are Improve's", () => {
  const U = globalThis.kdpUsage, price = U.PRICES[L.MODEL_FOR_STAGE.figure_suggest];
  assertEquals(U.STAGE_NAMES.figure_suggest, "Create image");
  assertEquals((L.MAX_TOKENS.figure_suggest * price.out) / 1e6, 0.012);
  assertEquals([L.FIGURE.minSentences, L.FIGURE.maxWords], [2, L.IMPROVE.maxWords]);
});

Deno.test("stock: the 600 of 0043 is the 600 in the words of assets_full", async () => {
  const S = await import("../supabase/functions/stock/lib.ts");
  assertEquals(S.ERROR_WORDS.assets_full, "You have 600 pictures, the most you can keep. Remove some in Uploads, then try again.");
  const sql = read(M43);
  assertEquals(/raise exception 'assets_full'/.test(sql), true);
  assertEquals(/c_per_user constant int := 600;/.test(sql), true);
});

// generate lib tests: the cover_suggest reply rules (E20 Part 1, plan §1, F1, F2;
// Part 3b F2: a layout this call did not offer is dropped, "not offered"; Part 5b: a picture
// on a layout that takes none is set to null, 2 to 8 words, trim and one trailing period,
// the picture sub-words, pen-name initials are not name words). The jobs
// come from the stage's check with the tests' seed (test_fakes SUGGEST_SEED: center,
// ribbon, stack, picfull, arch, stripes offered). The rule table KEPT runs with every
// layout offered, so each rule is seen on its own; OFFERED runs with the seed's offer.
// Our code decides what is kept: each case gives the model's ideas and the
// layouts kept, or the shape refused (ai_bad_shape, N3), with the drop counts
// per reason. The log has fixed words and integers only, never model text.
// Fixtures are made-up text. The book: "Chair Yoga for Seniors Over 60",
// "Gentle 15-Minute Routines", by Nora Hale (big title: 1 to 4 words).
// deno test --allow-read=supabase/functions/generate supabase/functions/generate/  (from the repo root)
import { assert, assertEquals } from "jsr:@std/assert@1";
import * as L from "./lib.ts";
import { anthropic, SUGGEST_OUT, suggestCtx, suggestJob } from "./test_fakes.ts";

type Idea = { layout: unknown; palette: unknown; title_font: unknown; title_break: unknown; picture_idea: unknown };
const [STACK, PHOTO, CENTER] = SUGGEST_OUT.ideas as Idea[];
const idea = (o: Partial<Idea> & Record<string, unknown> = {}): Idea => ({ ...CENTER, ...o });
const photo = (picture_idea: unknown, layout = "picfull") => idea({ layout, picture_idea, title_font: "Lora" });

const job = (ctx = suggestCtx()) => suggestJob(ctx);
/** A job with all 12 layouts offered: the rules below are about the reply, not about the offer. */
const every = (j = job()): L.CoverSuggestJob => ({ ...j, offer: { layouts: [...L.SUGGEST.layouts], palettes: [...L.SUGGEST.palettes] } });
const body = (out: unknown) => anthropic("end_turn", out).json();
const read = async (out: unknown, j = every()) => L.interpretCoverSuggest(j, true, await body(out));
/** The drop counts with only the reasons that hit. */
const hits = (d?: Record<string, number>) => Object.fromEntries(Object.entries(d ?? {}).filter(([, n]) => n > 0));

/** [name, ideas, layouts kept, drops by reason]. Each list is the model's whole reply. */
const KEPT: [string, unknown[], string[], Record<string, number>][] = [
  ["good 3", [STACK, PHOTO, CENTER], ["stack", "picfull", "center"], {}],
  // Layouts, palettes, fonts: only the fixed lists, exact spelling.
  ["unknown layout", [idea({ layout: "poster" }), STACK, PHOTO], ["stack", "picfull"], { layout: 1 }],
  ["blank layout", [idea({ layout: "blank" }), STACK, PHOTO], ["stack", "picfull"], { layout: 1 }],
  ["my: layout", [idea({ layout: "my:1" }), STACK, PHOTO], ["stack", "picfull"], { layout: 1 }],
  ["unknown palette", [idea({ palette: "Rainbow" }), STACK, PHOTO], ["stack", "picfull"], { palette: 1 }],
  ["palette in lower case", [idea({ palette: "teal" }), STACK, PHOTO], ["stack", "picfull"], { palette: 1 }],
  ["unknown font", [idea({ title_font: "Comic Sans" }), STACK, PHOTO], ["stack", "picfull"], { font: 1 }],
  ["a font not in the 20 (Archivo Black)", [idea({ title_font: "Archivo Black" }), STACK, PHOTO], ["stack", "picfull"], { font: 1 }],
  ["layout not a string", [idea({ layout: 3 }), STACK, PHOTO], ["stack", "picfull"], { layout: 1 }],
  // F2: stack and bold take only Condensed fonts.
  ["stack with a serif font", [{ ...STACK, title_font: "Lora" }, PHOTO, CENTER], ["picfull", "center"], { condensed: 1 }],
  ["bold with a sans font", [{ ...STACK, layout: "bold", title_font: "Inter" }, PHOTO, CENTER], ["picfull", "center"], { condensed: 1 }],
  ["bold with each Condensed font", ["Bebas Neue", "Anton", "Oswald", "Barlow Condensed"].map((f, i) => ({ ...STACK, layout: ["bold", "stack", "bold", "stack"][i], title_font: f })), ["bold", "stack"], { "layout repeat": 2 }],
  ["a Condensed font on band is fine", [idea({ layout: "band", title_font: "Anton" })], ["band"], {}],
  // Words in the recipe: an extra key (the title) or a missing one.
  ["extra title key", [{ ...CENTER, title: "Yoga for Everyone" }, STACK, PHOTO], ["stack", "picfull"], { keys: 1 }],
  ["extra subtitle and reason keys", [{ ...CENTER, subtitle: "x", reason: "y" }, STACK, PHOTO], ["stack", "picfull"], { keys: 1 }],
  ["missing picture_idea", [(({ picture_idea: _p, ...o }) => o)(CENTER), STACK, PHOTO], ["stack", "picfull"], { keys: 1 }],
  ["not an object", ["band", null, [CENTER], 7, STACK], ["stack"], { keys: 4 }],
  // title_break: an integer from 1 to min(4, title words) on stack and bold; null elsewhere.
  ["break 0", [{ ...STACK, title_break: 0 }, CENTER], ["center"], { break: 1 }],
  ["break 5", [{ ...STACK, title_break: 5 }, CENTER], ["center"], { break: 1 }],
  ["break 1 and 4 are the edges", [{ ...STACK, title_break: 1 }, { ...STACK, layout: "bold", title_break: 4 }], ["stack", "bold"], {}],
  ["break 2.5", [{ ...STACK, title_break: 2.5 }, CENTER], ["center"], { break: 1 }],
  ["break as text", [{ ...STACK, title_break: "2" }, CENTER], ["center"], { break: 1 }],
  ["null break on stack", [{ ...STACK, title_break: null }, CENTER], ["center"], { break: 1 }],
  ["break on band", [idea({ layout: "band", title_break: 2 }), STACK], ["stack"], { break: 1 }],
  ["break on a photo layout", [{ ...PHOTO, title_break: 1 }, STACK], ["stack"], { break: 1 }],
  // picture_idea (Part 5b a): a picture idea on a layout that takes none is set to null; the idea is kept.
  ["picture on band is set to null, kept", [idea({ layout: "band", picture_idea: "calm desk with notebook" }), STACK], ["band", "stack"], {}],
  ["picture on stack is set to null, kept", [{ ...STACK, picture_idea: "calm desk with notebook" }, CENTER], ["stack", "center"], {}],
  ["hostile picture on center is set to null, kept", [idea({ picture_idea: "https://example.com/Nora 9" })], ["center"], {}],
  ["a picture not a string on band is set to null, kept", [idea({ layout: "band", picture_idea: { q: "desk" } })], ["band"], {}],
  ["picture on band, but another rule breaks: dropped for that rule", [idea({ layout: "band", palette: "Gold", picture_idea: "calm desk" }), STACK], ["stack"], { palette: 1 }],
  // On picfull, picband and arch: 2 to 8 plain lower case words, at most 60 characters (Part 5b b, c, d).
  ["no picture on picfull", [photo(null), STACK], ["stack"], { "picture missing": 1 }],
  ["empty picture on arch", [photo("", "arch"), STACK], ["stack"], { "picture missing": 1 }],
  ["only spaces and a period", [photo("  . "), STACK], ["stack"], { "picture missing": 1 }],
  ["picture not a string", [photo(7), STACK], ["stack"], { "picture missing": 1 }],
  ["each photo layout", [photo("calm desk with notebook"), photo("morning light on a chair", "picband"), photo("soft green leaves", "arch")], ["picfull", "picband", "arch"], {}],
  ["commas, apostrophes and hyphens", [photo("woman's sun-lit window, soft light")], ["picfull"], {}],
  ["a URL", [photo("https://example.com/desk"), STACK], ["stack"], { "picture form": 1 }],
  ["a link without a scheme", [photo("www.example.com desk"), STACK], ["stack"], { "picture form": 1 }],
  ["capitals", [photo("Calm desk with notebook"), STACK], ["stack"], { "picture form": 1 }],
  ["digits", [photo("desk with 2 cups"), STACK], ["stack"], { "picture form": 1 }],
  ["a new line", [photo("calm desk\nnotebook"), STACK], ["stack"], { "picture form": 1 }],
  ["a quote mark", [photo('calm "desk" here'), STACK], ["stack"], { "picture form": 1 }],
  ["accented letters", [photo("café table with cup"), STACK], ["stack"], { "picture form": 1 }],
  ["two trailing periods (only one is taken off)", [photo("calm desk with notebook.."), STACK], ["stack"], { "picture form": 1 }],
  ["a space before the period", [photo("calm desk with notebook ."), STACK], ["stack"], { "picture form": 1 }],
  ["a period inside", [photo("calm desk. open notebook"), STACK], ["stack"], { "picture form": 1 }],
  ["spaces at the ends are trimmed", [photo("  calm desk with notebook "), STACK], ["picfull", "stack"], {}],
  ["1 word", [photo("desk"), STACK], ["stack"], { "picture words": 1 }],
  ["2 and 8 words are the edges", [photo("calm desk"), photo("older woman doing gentle chair yoga at home", "arch")], ["picfull", "arch"], {}],
  ["9 words", [photo("senior woman doing gentle chair yoga in sunny room"), STACK], ["stack"], { "picture words": 1 }],
  ["60 characters is the edge", [photo("peaceful contemplative meditation sanctuary with warm lights"), STACK], ["picfull", "stack"], {}],
  ["61 characters", [photo("peaceful contemplative meditation sanctuary with gentle light"), STACK], ["stack"], { "picture length": 1 }],
  ["61 with a trailing period is 60 once cleaned (the cap reads the cleaned text)", [photo("peaceful contemplative meditation sanctuary with warm lights."), STACK], ["picfull", "stack"], {}],
  ["over 60 characters", [photo("extraordinarily peaceful contemplative meditation sanctuary atmosphere"), STACK], ["stack"], { "picture length": 1 }],
  // The Dec 7 shapes (the owner's real-book call): 7 and 8 words, a trailing period.
  ["Dec 7: 7 words", [photo("older adult stretching on a wooden chair"), STACK], ["picfull", "stack"], {}],
  ["Dec 7: 8 words", [photo("older woman doing gentle chair yoga at home", "picband"), STACK], ["picband", "stack"], {}],
  ["Dec 7: a trailing period", [photo("older adult stretching on a wooden chair.", "arch"), STACK], ["arch", "stack"], {}],
  ["Dec 7: picture on band", [idea({ layout: "band", picture_idea: "older adult stretching on a wooden chair." }), STACK], ["band", "stack"], {}],
  // The name check (owner Q1, option B): only the pen name's words are names. Title and subtitle words are the topic.
  ["the pen name", [photo("nora reading by a window"), STACK], ["stack"], { name: 1 }],
  ["the pen name's last word", [photo("hale garden at dawn"), STACK], ["stack"], { name: 1 }],
  ["a pen name word inside a hyphen word", [photo("sun-lit nora-style room"), STACK], ["stack"], { name: 1 }],
  ["a capital word of the title is kept", [photo("older woman doing chair yoga"), STACK], ["picfull", "stack"], {}],
  ["a capital word of the subtitle is kept", [photo("gentle morning stretch"), STACK], ["picfull", "stack"], {}],
  ["a lower case word of the title is not a name", [photo("woman stretching for calm"), STACK], ["picfull", "stack"], {}],
  // Duplicates and F1 (3 different layouts).
  ["duplicates", [CENTER, CENTER, STACK], ["center", "stack"], { duplicate: 1 }],
  ["F1: a repeated layout with other values", [idea({ layout: "band" }), idea({ layout: "band", palette: "Brick", title_font: "Lora" }), CENTER], ["band", "center"], { "layout repeat": 1 }],
  ["a repeat after a dropped one is kept", [idea({ palette: "Rainbow" }), CENTER], ["center"], { palette: 1 }],
  // The list length: 1 to 5 items; the first 3 valid are kept.
  ["1 item", [CENTER], ["center"], {}],
  ["2 items", [STACK, CENTER], ["stack", "center"], {}],
  ["4 items", [STACK, PHOTO, CENTER, idea({ layout: "band" })], ["stack", "picfull", "center"], {}],
  ["5 items", [STACK, PHOTO, CENTER, idea({ layout: "band" }), idea({ layout: "framed" })], ["stack", "picfull", "center"], {}],
  ["5 items, 2 dropped", [idea({ layout: "poster" }), STACK, idea({ palette: "Gold" }), PHOTO, CENTER], ["stack", "picfull", "center"], { layout: 1, palette: 1 }],
];

/** Part 3b F2, with the seed's offer (center, ribbon, stack, picfull, arch, stripes): [name, ideas, layouts kept, drops]. */
const OFFERED: [string, unknown[], string[], Record<string, number>][] = [
  ["good 3, all offered", [STACK, PHOTO, CENTER], ["stack", "picfull", "center"], {}],
  ["band not offered", [idea({ layout: "band" }), STACK, PHOTO], ["stack", "picfull"], { "not offered": 1 }],
  ["bold not offered, even with a Condensed font", [{ ...STACK, layout: "bold" }, CENTER], ["center"], { "not offered": 1 }],
  ["picband not offered, even with a good picture", [photo("calm desk with notebook", "picband"), STACK], ["stack"], { "not offered": 1 }],
  ["not offered comes before the palette rule", [idea({ layout: "framed", palette: "Gold" }), CENTER], ["center"], { "not offered": 1 }],
  ["an unknown key is still layout, not not offered", [idea({ layout: "poster" }), CENTER], ["center"], { layout: 1 }],
  ["each offered layout once", [idea({ layout: "ribbon" }), photo("soft green leaves", "arch"), idea({ layout: "stripes" })], ["ribbon", "arch", "stripes"], {}],
  ["F1 still: a repeated offered layout", [CENTER, idea({ palette: "Brick" }), STACK], ["center", "stack"], { "layout repeat": 1 }],
  ["F2 still: stack with a serif font", [{ ...STACK, title_font: "Lora" }, CENTER], ["center"], { condensed: 1 }],
  ["picture rules still: capitals on picfull", [photo("Calm desk with notebook"), STACK], ["stack"], { "picture form": 1 }],
  ["a picture on an offered layout that takes none is set to null", [idea({ layout: "ribbon", picture_idea: "calm desk" }), CENTER], ["ribbon", "center"], {}],
  ["5 items, 3 not offered", [idea({ layout: "band" }), idea({ layout: "corner" }), STACK, idea({ layout: "circle" }), CENTER], ["stack", "center"], { "not offered": 3 }],
];

Deno.test("cover_suggest corpus: a layout not offered is dropped (Part 3b F2); the other rules hold with the offer", async () => {
  for (const [name, ideas, layouts, drops] of OFFERED) {
    const o = await read({ ideas }, job());
    assertEquals([o.status, o.counted, o.code], ["ok", true, null], name);
    assertEquals(o.coverSuggest!.map((i) => i.layout), layouts, name);
    assertEquals(hits(o.dropped), drops, name);
  }
  // Only layouts not offered: the wrong shape (S3), failed, not counted.
  const o = await read({ ideas: [idea({ layout: "band" }), idea({ layout: "bold" })] }, job());
  assertEquals([o.code, o.refused, hits(o.dropped)], ["ai_bad_shape", { reason: "no valid idea", count: 2 }, { "not offered": 2 }]);
});

Deno.test("cover_suggest corpus: the ideas kept and the drops per reason", async () => {
  for (const [name, ideas, layouts, drops] of KEPT) {
    const o = await read({ ideas });
    assertEquals([o.status, o.counted, o.code], ["ok", true, null], name);
    assertEquals(o.coverSuggest!.map((i) => i.layout), layouts, name);
    assertEquals(hits(o.dropped), drops, name);
  }
});

Deno.test("cover_suggest corpus (Part 5b): the kept picture is the trimmed text without its period; a picture on a layout that takes none goes as null", async () => {
  const o = await read({ ideas: [photo("  older adult stretching on a wooden chair. "), idea({ layout: "band", picture_idea: "calm desk with notebook" })] });
  assertEquals(o.coverSuggest!.map((i) => i.picture), ["older adult stretching on a wooden chair", null]);
  assertEquals(o.dropped, undefined);
  // The trimmed text is what the duplicate check sees.
  const d = await read({ ideas: [photo("calm desk"), photo("calm desk. ")] });
  assertEquals([d.coverSuggest!.length, hits(d.dropped)], [1, { duplicate: 1 }]);
});

/** Part 5b e, Dec 7: a pen name with initials ("J. A. Smith"). A 1-letter word is not a name word. */
Deno.test("cover_suggest corpus (Part 5b): pen-name initials do not make \"a\" a name word; the other words still do", async () => {
  const j = every(job(suggestCtx({ penName: "J. A. Smith" })));
  const kept = await read({ ideas: [photo("a woman stretching on a chair"), photo("j shaped path in a garden", "arch")] }, j);
  assertEquals([kept.coverSuggest!.map((i) => i.layout), hits(kept.dropped)], [["picfull", "arch"], {}]);
  const drop = await read({ ideas: [photo("smith garden at dawn"), STACK] }, j);
  assertEquals([drop.coverSuggest!.map((i) => i.layout), hits(drop.dropped)], [["stack"], { name: 1 }]);
});

Deno.test("cover_suggest corpus: a kept idea goes to the browser as { layout, palette, font, break, picture }", async () => {
  const o = await read(SUGGEST_OUT);
  assertEquals(o.coverSuggest, [
    { layout: "stack", palette: "Teal", font: "Oswald", break: 2, picture: null },
    { layout: "picfull", palette: "Forest", font: "Lora", break: null, picture: "calm desk with open notebook" },
    { layout: "center", palette: "Plum", font: "Inter", break: null, picture: null },
  ]);
  assertEquals(o.dropped, undefined);
});

Deno.test("cover_suggest corpus: the big title's words cap the break (a 2-word title takes 1 or 2)", async () => {
  const j = every(job(suggestCtx({ book: { title: "Chair Yoga", subtitle: null } })));
  assertEquals(j.maxBreak, 2);
  const o = await read({ ideas: [{ ...STACK, title_break: 3 }, { ...STACK, layout: "bold", title_break: 2 }] }, j);
  assertEquals([o.coverSuggest!.map((i) => i.layout), hits(o.dropped)], [["bold"], { break: 1 }]);
});

/** [name, reply, reason, count]: the wrong shape is ai_bad_shape, failed and not counted. */
const REFUSED: [string, unknown, string, number | null][] = [
  ["S1 no ideas key", { notes: [] }, "no ideas list", null],
  ["S1 ideas not a list", { ideas: { a: CENTER } }, "no ideas list", null],
  ["S1 ideas as text", { ideas: "band, center, stack" }, "no ideas list", null],
  ["S2 0 items", { ideas: [] }, "ideas", 0],
  ["S2 6 items", { ideas: [STACK, PHOTO, CENTER, idea({ layout: "band" }), idea({ layout: "framed" }), idea({ layout: "ribbon" })] }, "ideas", 6],
  ["S3 none valid", { ideas: [idea({ layout: "poster" }), idea({ palette: "Gold" }), photo("Nora Hale")] }, "no valid idea", 3],
  ["S3 one, invalid", { ideas: [{ ...CENTER, title: "Mine" }] }, "no valid idea", 1],
];

Deno.test("cover_suggest corpus: the wrong shape is ai_bad_shape (S1 to S3), failed, not counted", async () => {
  for (const [name, out, reason, count] of REFUSED) {
    const o = await read(out);
    assertEquals([o.status, o.counted, o.code, o.coverSuggest], ["failed", false, "ai_bad_shape", undefined], name);
    assertEquals(o.refused, { reason, count }, name);
  }
  // Tokens are kept on the row (the call happened), but not counted.
  const o = await read({ ideas: [] });
  assertEquals([o.inputTokens, o.outputTokens], [520, 190]);
});

Deno.test("cover_suggest corpus: what readReply refuses stays ai_unavailable, ai_stopped or ai_declined", async () => {
  const notJson = { ...(await body({})), content: [{ type: "text", text: "Here are 3 ideas: band, center, stack." }] };
  assertEquals(L.interpretCoverSuggest(job(), true, notJson).code, "ai_unavailable");
  assertEquals(L.interpretCoverSuggest(job(), false, await body(SUGGEST_OUT)).code, "ai_unavailable");
  assertEquals(L.interpretCoverSuggest(job(), true, await anthropic("max_tokens", '{"ideas":[{"lay').json()).code, "ai_stopped");
  assertEquals(L.interpretCoverSuggest(job(), true, await anthropic("refusal", "").json()).code, "ai_declined");
});

Deno.test("cover_suggest corpus: the counts cover every reason; the cases reach each one", () => {
  assertEquals([...L.SUGGEST_DROPS], [
    "keys", "layout", "not offered", "palette", "font", "condensed", "break",
    "picture missing", "picture length", "picture form", "picture words", "name", "duplicate", "layout repeat",
  ]);
  const seen = new Set([...KEPT, ...OFFERED].flatMap(([, , , d]) => Object.keys(d)));
  for (const r of L.SUGGEST_DROPS) assert(seen.has(r), `no case drops for ${r}`);
});

Deno.test("cover_suggest log: fixed words and integers only, never the model's text", async () => {
  const SECRET = "zqx";   // in every text field the model sends
  const out = { ideas: [
    idea({ layout: `${SECRET}layout`, palette: `${SECRET}palette` }), { ...CENTER, [`${SECRET}key`]: `${SECRET}value` },
    photo(`nora ${SECRET} lamp`), photo(`Nora ${SECRET} notebook`, "arch"), STACK,
  ] };
  // Part 5b d: each picture sub-word, and a picture on a layout that takes none (set to null, never sent).
  const pics = { ideas: [
    photo({ q: SECRET }), photo(`${SECRET} `.repeat(16)), photo(`${SECRET} desk `.repeat(5), "arch"),
    idea({ layout: "ribbon", picture_idea: `${SECRET} desk` }), CENTER,
  ] };
  const lines: string[] = [];
  const warn = console.warn;
  console.warn = (...a: unknown[]) => { lines.push(a.join(" ")); };
  try {
    const def = L.stageDef("cover_suggest");
    const kept = def.interpret(job(), true, await body(out));
    const picKept = def.interpret(job(), true, await body(pics));
    const none = def.interpret(job(), true, await body({ ideas: out.ideas.slice(0, 2) }));
    def.interpret(job(), true, await body({ ideas: [] }));
    assertEquals([kept.code, picKept.code, none.code], [null, null, "ai_bad_shape"]);
    assertEquals(picKept.coverSuggest!.map((i) => [i.layout, i.picture]), [["ribbon", null], ["center", null]]);
    assert(!JSON.stringify(picKept).includes(SECRET), "the reply holds no picture text from a layout that takes none");
    // The stage strips the log fields from the outcome.
    assertEquals(["dropped" in kept, "dropped" in picKept, "refused" in none], [false, false, false]);
  } finally { console.warn = warn; }
  const z = "not offered 0, palette 0, font 0, condensed 0, break 0";
  assertEquals(lines, [
    `generate: cover_suggest dropped 4 of 5 ideas: keys 1, layout 1, ${z}, picture missing 0, picture length 0, picture form 1, picture words 0, name 1, duplicate 0, layout repeat 0`,
    `generate: cover_suggest dropped 3 of 5 ideas: keys 0, layout 0, ${z}, picture missing 1, picture length 1, picture form 0, picture words 1, name 0, duplicate 0, layout repeat 0`,
    `generate: cover_suggest dropped 2 of 2 ideas: keys 1, layout 1, ${z}, picture missing 0, picture length 0, picture form 0, picture words 0, name 0, duplicate 0, layout repeat 0`,
    "generate: cover_suggest refused a reply shape: no valid idea 2",
    "generate: cover_suggest refused a reply shape: ideas 0",
  ]);
  for (const l of lines) assert(!l.includes(SECRET) && /^[a-z_: ,0-9]+$/.test(l), l);
});

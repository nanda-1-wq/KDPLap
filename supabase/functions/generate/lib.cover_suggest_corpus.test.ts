// generate lib tests: the cover_suggest reply rules (E20 Part 1, plan §1, F1, F2;
// Part 3b F2: a layout this call did not offer is dropped, "not offered"). The jobs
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
  // picture_idea: null except on picfull, picband and arch.
  ["picture on band", [idea({ layout: "band", picture_idea: "calm desk with notebook" }), STACK], ["stack"], { picture: 1 }],
  ["picture on stack", [{ ...STACK, picture_idea: "calm desk with notebook" }, CENTER], ["center"], { picture: 1 }],
  ["no picture on picfull", [photo(null), STACK], ["stack"], { picture: 1 }],
  ["empty picture on arch", [photo("", "arch"), STACK], ["stack"], { picture: 1 }],
  ["each photo layout", [photo("calm desk with notebook"), photo("morning light on a chair", "picband"), photo("soft green leaves", "arch")], ["picfull", "picband", "arch"], {}],
  ["commas, apostrophes and hyphens", [photo("woman's sun-lit window, soft light")], ["picfull"], {}],
  ["a URL", [photo("https://example.com/desk"), STACK], ["stack"], { picture: 1 }],
  ["a link without a scheme", [photo("www.example.com desk"), STACK], ["stack"], { picture: 1 }],
  ["capitals", [photo("Calm desk with notebook"), STACK], ["stack"], { picture: 1 }],
  ["digits", [photo("desk with 2 cups"), STACK], ["stack"], { picture: 1 }],
  ["a new line", [photo("calm desk\nnotebook"), STACK], ["stack"], { picture: 1 }],
  ["a quote mark", [photo('calm "desk" here'), STACK], ["stack"], { picture: 1 }],
  ["accented letters", [photo("café table with cup"), STACK], ["stack"], { picture: 1 }],
  ["ends with a space", [photo("calm desk with notebook "), STACK], ["stack"], { picture: 1 }],
  ["1 word", [photo("desk"), STACK], ["stack"], { picture: 1 }],
  ["7 words", [photo("a calm desk with an open notebook"), STACK], ["stack"], { picture: 1 }],
  ["2 and 6 words are the edges", [photo("calm desk"), photo("a calm desk with open notebook", "arch")], ["picfull", "arch"], {}],
  ["over 60 characters", [photo("extraordinarily peaceful contemplative meditation sanctuary atmosphere"), STACK], ["stack"], { picture: 1 }],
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
  ["picture rules still: capitals on picfull", [photo("Calm desk with notebook"), STACK], ["stack"], { picture: 1 }],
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
  assertEquals([...L.SUGGEST_DROPS], ["keys", "layout", "not offered", "palette", "font", "condensed", "break", "picture", "name", "duplicate", "layout repeat"]);
  const seen = new Set([...KEPT, ...OFFERED].flatMap(([, , , d]) => Object.keys(d)));
  for (const r of L.SUGGEST_DROPS) assert(seen.has(r), `no case drops for ${r}`);
});

Deno.test("cover_suggest log: fixed words and integers only, never the model's text", async () => {
  const SECRET = "zqx";   // in every text field the model sends
  const out = { ideas: [
    idea({ layout: `${SECRET}layout`, palette: `${SECRET}palette` }), { ...CENTER, [`${SECRET}key`]: `${SECRET}value` },
    photo(`nora ${SECRET} lamp`), photo(`Nora ${SECRET} notebook`, "arch"), STACK,
  ] };
  const lines: string[] = [];
  const warn = console.warn;
  console.warn = (...a: unknown[]) => { lines.push(a.join(" ")); };
  try {
    const def = L.stageDef("cover_suggest");
    const kept = def.interpret(job(), true, await body(out));
    const none = def.interpret(job(), true, await body({ ideas: out.ideas.slice(0, 2) }));
    def.interpret(job(), true, await body({ ideas: [] }));
    assertEquals([kept.code, none.code], [null, "ai_bad_shape"]);
    // The stage strips the log fields from the outcome.
    assertEquals(["dropped" in kept, "refused" in none], [false, false]);
  } finally { console.warn = warn; }
  assertEquals(lines, [
    "generate: cover_suggest dropped 4 of 5 ideas: keys 1, layout 1, not offered 0, palette 0, font 0, condensed 0, break 0, picture 1, name 1, duplicate 0, layout repeat 0",
    "generate: cover_suggest dropped 2 of 2 ideas: keys 1, layout 1, not offered 0, palette 0, font 0, condensed 0, break 0, picture 0, name 0, duplicate 0, layout repeat 0",
    "generate: cover_suggest refused a reply shape: no valid idea 2",
    "generate: cover_suggest refused a reply shape: ideas 0",
  ]);
  for (const l of lines) assert(!l.includes(SECRET) && /^[a-z_: ,0-9]+$/.test(l), l);
});

// deno test --allow-read tests/aplus-rules.test.js   (from the repo root)
// v3 stage 3, Part 2: KDP's A+ rules, Mark as OK, 11's card and a-plus-text.txt. No DOM, no network.
// The corpus of real-looking texts is tests/fixtures/aplus-corpus.js.
import { assert, assertEquals } from "jsr:@std/assert@1";
import "../js/title-checks.js";
import "../js/sentences.js";
import "../js/text-checks.js";
import "../js/section-check-key.js";
import "../js/metadata-rules.js";
import "../js/aplus-rules.js";
import { BOOK, CLEAN, CLEAN_2, CLEAN_3, COMPETITORS, HOSTILE, NAMED_BY_KDP } from "./fixtures/aplus-corpus.js";
import { AFTER_KEEP, GAPS_DROP, GAPS_KEEP, KEEP } from "../supabase/functions/generate/fixtures/aplus_words_corpus.ts";

const A = globalThis.kdpAplusRules;
const MARKABLE = ["price", "buy", "reviews", "quotes", "contact", "boast", "health", "other_book", "caps", "time"];
const MUST_FIX = ["alt_missing", "alt_long", "picture_missing", "no_words", "file_size", "text_on_picture"];
const AMBER = ["text_small", "time_word", "digits", "quote_source", "contrast", "unsourced", "book_changed", "alt_weak", "emoji", "page_picture", "no_cover"];

// ── builders: the shapes 0043 stores ──
const layer = (id, text, more) => ({ id, type: "text", text, caps: false, hidden: false, noExport: false, ...more });
const pic = (id, more) => ({ id, bg: "#1F3A5F", layers: [layer(`${id}t`, "Small habits that last")], made: null, own: null, alt: "A desk with a lamp and an open notebook", prompt: "", ...more });
const mod = (id, more) => ({ id, type: "image_header", role: null, text: { heading: "", body: "" }, pics: [pic(`${id}p`)], ...more });
const own = (more) => ({ own: { asset: "a1", no_words_at: "2026-12-17T10:00:00.000Z", ...more } });
const FACTS = { book: BOOK, competitors: COMPETITORS, sources: "", missing: new Set(), cover: true, pictures: {} };
const run = (modules, facts) => A.check(modules, { ...FACTS, ...facts });
/** The findings of one text: on the picture ("heading"), under it ("body") or as alt text. */
function one(text, where = "heading", facts) {
  const m = where === "body" ? mod("m1", { text: { heading: "", body: text } })
    : mod("m1", { pics: [pic("p1", where === "alt" ? { alt: text } : { layers: [layer("t1", text)] })] });
  return run([m], facts);
}
const reds = (list) => list.filter((f) => f.level === "red").map((f) => f.rule);
const ambers = (list) => list.filter((f) => f.level === "amber").map((f) => f.rule);
const rule = (list, code) => list.filter((f) => f.rule === code);

// ── the table ──
Deno.test("rules: every code has one level; only the 10 red ones can be marked as OK", () => {
  assertEquals(A.RULES.filter((r) => r.markable).map((r) => r.code), MARKABLE);
  assertEquals(A.RULES.filter((r) => r.level === "red" && !r.markable).map((r) => r.code), MUST_FIX);
  assertEquals(A.RULES.filter((r) => r.level === "amber").map((r) => r.code), AMBER);
  assertEquals(A.RULES.some((r) => r.level === "amber" && r.markable), false);
  assertEquals(new Set(A.RULES.map((r) => r.code)).size, A.RULES.length);
  for (const r of A.RULES) assert(r.title && !/[—]/.test(r.title), r.code);
});

Deno.test("a clean page: no finding at all, and nothing is changed", () => {
  const page = ["m1", "m2", "m3", "m4", "m5"].map((id) => mod(id)), before = JSON.stringify(page);
  assertEquals(run(page), []);
  assertEquals(JSON.stringify(page), before);
  assertEquals(A.check([], {}), []);
  assertEquals(A.check(null, null), []);
  assertEquals(A.check([mod("m1")], undefined), []);   // no facts yet
});

Deno.test("a finding: the keys, the place and the words of design 99c", () => {
  const list = run([mod("m1"), mod("m2", { pics: [pic("p2", { layers: [layer("t2", "Start small. Get your copy today")] })] })]);
  assertEquals(list, [{
    rule: "buy", level: "red", module: "m2", picture: "p2", layer: "t2", text: "Start small. Get your copy today",
    words: "Module 02 picture: “Get your copy”. KDP rejects calls to buy.", markable: true, hash: list[0].hash,
  }]);
  assert(/^[A-Za-z0-9_-]{1,64}$/.test(list[0].hash));
  const under = run([mod("m1", { text: { heading: "Buy now", body: "Only $5." } })]);
  assertEquals(ambers(under), ["unsourced"]);   // the $5 has no source in 02 either
  assertEquals(under.slice(0, 2).map((f) => [f.picture, f.layer, f.words.split(":")[0]]), [[null, null, "Module 01 headline"], [null, null, "Module 01 body text"]]);
  assertEquals(one("A cheap clock on a desk", "alt").map((f) => [f.picture, f.layer, f.words.split(":")[0]]), [["p1", null, "Module 01 alt text"]]);
  const three = run([mod("m1", { type: "three_images", pics: [pic("a", { layers: [], ...own() }), pic("b", { layers: [], ...own(), alt: "" }), pic("c", { layers: [], ...own() })] })]);
  assertEquals(three.map((f) => [f.rule, f.picture, f.words.split(" has")[0]]), [["alt_missing", "b", "Module 01 picture 2"]]);
});

Deno.test("red comes before amber, then the order of the page", () => {
  const list = run([mod("m1", { text: { heading: "Three new habits", body: "" } }), mod("m2", { text: { heading: "Buy now", body: "" } })]);
  assertEquals(list.map((f) => f.rule), ["buy", "time_word"]);
});

Deno.test("only what KDP gets is read: no hidden or left-out layer, no prompt, no picture past the module's number", () => {
  assertEquals(run([mod("m1", { pics: [pic("p1", { layers: [layer("a", "Buy now", { hidden: true }), layer("b", "BEST BOOK", { noExport: true }), layer("c", "Fine")], prompt: "Buy now, $5, BEST BOOK" })] })]), []);
  assertEquals(run([mod("m1", { pics: [pic("p1"), pic("p2", { alt: "" })] })]), []);
  assertEquals(run([mod("m1", { type: "standard_text", pics: [pic("p1", { alt: "" })], text: { heading: "Quiet Habits", body: "" } })]), []);
});

// ── the corpus ──
const falseReds = (set) => set.flatMap(([where, text]) => {
  const bad = one(text, where).filter((f) => f.level === "red").map((f) => f.rule);
  return bad.length ? [`${bad.join(",")}: ${text}`] : [];
});

Deno.test("corpus: the sizes (60 clean and 30 hostile at least), every place and every rule", () => {
  assert(CLEAN.length + CLEAN_2.length >= 60 && CLEAN.length >= 60, `${CLEAN.length} + ${CLEAN_2.length}`);
  assert(HOSTILE.length >= 30, String(HOSTILE.length));
  for (const w of ["heading", "body", "alt"]) assert(CLEAN.filter(([x]) => x === w).length >= 15, w);
  for (const r of MARKABLE.filter((x) => x !== "quotes")) assert(HOSTILE.filter(([x]) => x === r).length >= 4, r);
  for (const [w, t] of [...CLEAN, ...CLEAN_2]) if (w === "alt") assert([...t].length <= 100, t);
});
Deno.test("corpus: no clean text is red", () => assertEquals(falseReds(CLEAN), []));
Deno.test("corpus: no text of the second clean list is red", () => assertEquals(falseReds(CLEAN_2), []));
Deno.test("corpus: no text of the third clean list is red, on a picture or under it", () => {
  for (const where of ["heading", "body"]) assertEquals(falseReds(CLEAN_3.map((t) => [where, t])), []);
});
for (const rule of ["price", "health", "boast", "reviews", "contact"]) {
  Deno.test(`corpus, Part 3b: the ${rule} lines that got through at STOP 3 are red, in every place and in any case`, () => {
    const got = (text, where) => reds(one(text, where)).includes(rule);
    for (const where of ["heading", "body", "alt"]) assertEquals(GAPS_DROP.filter(([r, t]) => r === rule && !got(t, where)).map(([, t]) => t), [], where);
    assertEquals(GAPS_DROP.filter(([r, t]) => r === rule && !(got(t.toLowerCase()) && got(t.toUpperCase()))).map(([, t]) => t), []);
  });
}
Deno.test("corpus, Part 3b: no near miss is red, and no clean line of the Part 3 lists", () => {
  for (const where of ["heading", "body"]) assertEquals(falseReds([...GAPS_KEEP, ...KEEP, ...AFTER_KEEP].map((t) => [where, t])), []);
});
Deno.test("corpus: words KDP names stay red in a plain sentence too, and each can be marked as OK", () => {
  for (const [want, text] of NAMED_BY_KDP) assertEquals(one(text).filter((f) => f.level === "red").map((f) => [f.rule, f.markable]), [[want, true]], text);
});
Deno.test("corpus: every hostile text gets its red rule", () => {
  assertEquals(HOSTILE.filter(([want, text]) => !reds(one(text)).includes(want)).map(([want, text]) => `${want}: ${text}`), []);
});
Deno.test("corpus: hostile text is caught under the picture, in alt text, in any case, and over two lines", () => {
  for (const [want, text] of HOSTILE) {
    assert(reds(one(text, "body")).includes(want), `body ${text}`);
    if (want !== "caps") for (const t of [text.toLowerCase(), text.toUpperCase(), text.replaceAll(" ", "\n")]) if (want !== "other_book" || /\bother\b/.test(text)) assert(reds(one(t)).includes(want), `${want}: ${t}`);
    assert(reds(one(text, "alt")).includes(want), `alt ${text}`);
  }
});
Deno.test("corpus: full-width letters and invisible characters do not hide a word", () => {
  assertEquals(reds(one("ｂｕｙ ｎｏｗ")), ["buy"]);
  assertEquals(reds(one("b\u200buy n\u00adow")), ["buy"]);
});

// ── words with two meanings, both sides ──
const pairs = (name, want, bad, good) => Deno.test(name, () => {
  for (const t of bad) assert(reds(one(t)).includes(want), `not ${want}: ${t}`);
  for (const t of good) assertEquals(reds(one(t)), [], t);
});
pairs("price: “free”", "price",
  ["Free", "Free!", "Free worksheets", "Get it free", "Free with the book", "100% free", "Includes free extras", "The audio is free", "Your free gift"],
  ["Pain-Free Mornings", "A free afternoon", "Free up an hour", "Break free from clutter", "When you are free to choose", "Gluten free bread", "Be free to rest", "Freedom at work", "Free-range kids"]);
pairs("price: money is a price with a price word, the book, or .99", "price",
  ["$12", "Only $5", "€4.99", "The paperback is $15", "Was $20, now $10", "20% off", "Price: 7 dollars"],
  ["Pay off $500 a month", "Just $5 a day", "How $1,000 became a habit", "Save 20% of your pay", "A $40 repair you can do yourself"]);
pairs("price: “under ten dollars” as a price, not as a budget", "price",
  ["Under ten dollars", "under $10", "less than 5 dollars", "Yours for under twenty dollars", "Less than $10!", "For less than fifteen dollars", "Priced below $15", "All eight chapters for under $10."],
  ["Cook dinner for under ten dollars", "It rarely costs less than $20", "Feed four for under ten dollars a night", "Dinners under $10 a plate", "Live on less than $20 a day", "Ten dinners under ten dollars", "Weeknight dinners under $10", "Keep each gift under twenty dollars", "Spend less than ten dollars on lunch", "Fix a tap for less than $20 in parts"]);
pairs("reviews: what readers call the book, not what people call a thing", "reviews",
  ["Readers call it life-changing", "Readers are calling it a must", "Our customers call this book a lifesaver", "Students called it the clearest guide", "Reviewers call it brilliant", "Readers describe it as warm and wise"],
  ["Some parents call it the witching hour", "Bakers call it the windowpane test", "What teachers call it and why", "Teachers call it wait time", "Call it a day", "When customers call, pick up", "When customers call it a defect, listen", "Readers call the library for help", "Students call it cramming, and it fades fast"]);
pairs("price: “sale” and “discount”", "price",
  ["Sale", "Big spring sale", "On sale", "The sale ends soon", "Get a discount", "Discounted today"],
  ["Close the sale", "Your next sale", "After the sale, call back", "Garage sale finds", "When they ask for a discount"]);
pairs("time: “out now”, “order now”, “today only”, “latest”", "time",
  ["Out now!", "The workbook is out now", "Today only", "Today only: two chapters", "The latest edition", "Latest tips", "New release", "On sale now", "A gift for Mother’s Day"],
  ["Work it out now, rest later", "Find out now what you keep", "Do today only what you can finish", "By June at the latest", "Put your day in order. Now begin."]);
pairs("buy: “order”, “copy”", "buy",
  ["Order now", "Order today", "Buy today", "Grab a copy today", "Order your copy"],
  ["Put your desk in order today", "Keep a copy of every letter", "Get a copy of your lease", "Buy less, cook more", "What to buy now and what to buy later"]);
pairs("boast: “best”, “must have”, “number one”, “guarantee”", "boast",
  ["Best book", "The best guide for parents", "The best yet", "A must-have", "Must read", "#1", "The number one guide", "Results guaranteed"],
  ["Do your best work", "What works best", "Best friends and quiet rooms", "The best is yet to come", "You must have a plan", "Read what you must read first", "Rule number one: rest", "No plan can guarantee a good night", "The best way to learn a song"]);
pairs("reviews: a review of the book, not a review of your notes", "reviews",
  ["Leave a review", "Write a review of this book", "4.9 stars", "★★★★★", "⭐⭐⭐⭐⭐", "“It changed my mornings.” A happy reader", "1,200 reviews"],
  ["A weekly review", "Write a short review of your week", "Review your notes each night", "How to read customer feedback"]);
pairs("health: a claim needs a strong verb and a condition", "health",
  ["Cures insomnia", "End back pain", "Beat depression", "Stop migraines", "Mitigates arthritis", "Lose ten pounds", "Boost your immune system"],
  ["Living well with arthritis", "Cooking for type 2 diabetes", "Treat your notes as a map", "Heal after a breakup", "It does not cure insomnia", "Beat the afternoon slump"]);
pairs("contact: a way to reach you, not a topic", "contact",
  ["Follow us", "Visit my website", "Email me your questions", "QR code inside", "Link in bio", "https://a.example"],
  ["Grow a small shop on Instagram", "Write a better email", "Call your mother", "Pages 12-15, 2024-2026", "Phone a friend"]);
pairs("caps: two or more all-caps words in a row", "caps",
  ["BEST BOOK", "Start NOW OR NEVER", "PLAN A BREAK", "DON’T WAIT", "STEP 1 START"],
  ["ADHD", "HABITS", "ADHD and You", "Plans for ADHD, OCD and more", "I Am Ready", "PDF files and HTML", "PLAN A", "Vitamin D", "NASA’s moon map"]);

Deno.test("caps: the All caps switch of a layer counts as caps, and the words show as on the picture", () => {
  const [f] = one("Small habits").length ? [] : run([mod("m1", { pics: [pic("p1", { layers: [layer("t1", "Small habits", { caps: true })] })] })]);
  assertEquals([f.rule, f.text, f.words], ["caps", "SMALL HABITS", "Module 01 picture: “SMALL HABITS” is in all caps. KDP can reject it."]);
  assertEquals(run([mod("m1", { pics: [pic("p1", { layers: [layer("t1", "Habits", { caps: true })] })] })]), []);
});

Deno.test("“new”, “now” and “yet” alone are amber; in a sales phrase they are red and not amber too", () => {
  for (const t of ["New habits", "Start now", "Not there yet"]) assertEquals([reds(one(t)), ambers(one(t))], [[], ["time_word"]], t);
  for (const t of ["New release", "On sale now", "Available now"]) assertEquals([reds(one(t)), ambers(one(t))], [["time"], []], t);
  assertEquals([reds(one("Buy now")), ambers(one("Buy now"))], [["buy"], []]);
  assertEquals(rule(one("New release for new readers"), "time_word").length, 1);   // the second one is alone
  for (const t of ["Newton", "Renew your plan", "Known paths", "Knowledge"]) assertEquals(one(t), [], t);
  assertEquals(one("Three new habits")[0].words, "Module 01 picture: “new”. KDP can read it as a word about time.");
});

Deno.test("one phrase, one rule: “on sale now” is not also a price, “limited time” is one finding", () => {
  assertEquals(reds(one("On sale now")), ["time"]);
  assertEquals(reds(one("Limited time")), ["time"]);
  assertEquals(reds(one("Best seller")), ["boast"]);
  assertEquals(one("Buy now. Order now. Buy now.").map((f) => f.words), ["Module 01 picture: “Buy now”, “Order now”. KDP rejects calls to buy."]);
});

Deno.test("every phrase of the shared lists has a rule here (a new word in 10 is red here too)", () => {
  const T = globalThis.kdpTitleChecks, K = globalThis.kdpMetadataRules.KEYWORD_LISTS;
  for (const p of [...T.SALES_WORDS, ...T.SALES_PHRASES, ...K.SALES_MORE, ...K.TIME, ...K.QUALITY]) {
    if (["number one", "no. 1", "no 1", "number 1"].includes(p)) assertEquals(reds(one(`The ${p} book`)), ["boast"], p);
    else assertEquals(reds(one(p)).length, 1, p);
  }
});

// ── digits ──
Deno.test("digits: 9 and under are amber with the word to use, 10 and over are not", () => {
  assertEquals(one("3 habits").map((f) => [f.rule, f.words]), [["digits", "Module 01 picture: “3 habits”. KDP asks for “three”."]]);
  for (const t of ["9 habits", "A 5-step plan", "Keep 2 notes"]) assertEquals(ambers(one(t)), ["digits"], t);
  for (const t of ["10 habits", "19 habits", "A 10-minute plan", "1,000 words", "2026"]) assertEquals(rule(one(t), "digits"), [], t);
});
Deno.test("digits: not a label, a time, a part of a number or a name", () => {
  for (const t of ["Step 1", "Chapter 4", "Day 7", "1", "2.", "At 5 p.m.", "7:30", "2.5 cups", "Type 2", "24/7", "B12", "1/2 cup", "3D", "5%", "½ cup"]) assertEquals(rule(one(t), "digits"), [], t);
});

// ── quotes ──
const Q = (n) => `“A calm and useful book number ${"abcdefgh"[n]}.” — The Tidewater Review`;
const quotes = (n) => [mod("m1", { text: { heading: "", body: [0, 1, 2].slice(0, n).map(Q).join("\n") } }), mod("m2", { text: { heading: "", body: Array.from({ length: Math.max(0, n - 3) }, (_, i) => Q(i + 3)).join("\n") } })];
Deno.test("quotes: 1 to 4 ask about the publication (amber), 5 are red and can be marked", () => {
  assertEquals(run(quotes(0)), []);
  for (const n of [1, 3]) assertEquals(run(quotes(n)).map((f) => [f.rule, f.level, f.markable, f.hash]), [["quote_source", "amber", false, null]], String(n));
  assertEquals(run(quotes(1))[0].words, "Module 01 body text: a quote. Is it from a known publication?");
  assertEquals(run(quotes(4)).map((f) => [f.rule, f.module]), [["quote_source", "m1"], ["quote_source", "m2"]]);
  const five = run(quotes(5));
  assertEquals(five.map((f) => [f.rule, f.level, f.markable, f.module]), [["quotes", "red", true, "m2"]]);
  assertEquals(five[0].words, "The page has 5 quotes. KDP allows up to four, from known publications.");
  // the mark holds all the quotes: one changed quote in module 01 brings it back
  const other = quotes(5);
  other[0].text.body = other[0].text.body.replace("calm", "kind");
  assert(run(other)[0].hash !== five[0].hash);
});
Deno.test("quotes: a quoted term or title is not a quote; alt text that repeats one is not counted", () => {
  for (const t of ["The “two-minute rule” explained", "Say “no” with care", "“Later”"]) assertEquals(one(t, "body"), [], t);
  assertEquals(ambers(one(Q(0), "alt")), []);
});

// ── other people's books ──
Deno.test("other books: a title from 02 as a name is red, the same words as a topic are not; your own names pass", () => {
  assertEquals(one("As good as The Evening Scholar Method")[0].words, "Module 01 picture: “Evening Scholar Method”. KDP rejects other authors and their books.");
  assertEquals(reds(one("Ideas from Ivo Brandt")), ["other_book"]);
  assertEquals(one("Try gentle seated stretching for beginners after lunch", "body"), []);
  assertEquals(one("Crumb by crumb"), []);   // a one-word title is a plain word
  const mine = { competitors: [{ title: "Quiet Study Nights", author: "Nadia Corven" }, { title: "Micro Study Habits", author: "Someone Else" }] };
  assertEquals(one("By Nadia Corven", "heading", mine), []);
  assertEquals(one("Micro Study Habits for Busy Adult Learners", "heading", mine), []);
  assertEquals(one("The Evening Scholar Method", "heading", { competitors: null }), []);
});

// ── what must be fixed ──
Deno.test("alt text: none is red, 100 characters pass, 101 are red; neither can be marked", () => {
  const alt = (n) => `A desk ${"x".repeat(n - 7)}`;
  assertEquals([alt(100).length, alt(101).length], [100, 101]);
  assertEquals(one(alt(100), "alt"), []);
  assertEquals(one(alt(101), "alt").map((f) => [f.rule, f.level, f.markable, f.hash, f.words]), [["alt_long", "red", false, null, "Module 01 alt text has 101 characters. Keep it to 100."]]);
  assertEquals(one(` ${alt(100)}\n`, "alt"), []);   // counted as the text file gives it
  assertEquals(one("📷".repeat(100), "alt").filter((f) => f.rule === "alt_long"), []);   // characters, as 0043 counts them
  for (const t of ["", "  \n"]) assertEquals(one(t, "alt").map((f) => [f.rule, f.markable, f.words]), [["alt_missing", false, "Module 01 picture has no alt text."]]);
});
Deno.test("picture missing: no picture in the module, an empty one, a removed file, no cover for the cover's place", () => {
  const miss = (m, f) => run([m], f).map((x) => [x.rule, x.picture, x.words]);
  assertEquals(miss(mod("m1", { pics: [] })), [["picture_missing", null, "Module 01 has no picture."]]);
  assertEquals(miss(mod("m1", { pics: [pic("p1", { layers: [] })] })), [["picture_missing", "p1", "Module 01 picture is missing."]]);
  assertEquals(miss(mod("m1", { pics: [pic("p1", { layers: [], ...own() })] })), []);
  assertEquals(miss(mod("m1", { pics: [pic("p1", own())] }), { missing: new Set(["a1"]) }), [["picture_missing", "p1", "Module 01 picture is missing."]]);
  const image = { id: "i", type: "image", asset: "a2" }, cover = { id: "c", type: "image", asset: null, part: "cover", look: "flat" };
  assertEquals(miss(mod("m1", { pics: [pic("p1", { layers: [image] })] })), []);
  assertEquals(miss(mod("m1", { pics: [pic("p1", { layers: [image] })] }), { missing: ["a2"] }).length, 1);
  assertEquals(miss(mod("m1", { pics: [pic("p1", { layers: [{ ...image, hidden: true }, layer("t", "Fine")] })] }), { missing: ["a2"] }), []);
  assertEquals(miss(mod("m1", { pics: [pic("p1", { layers: [cover] })] })), []);
  assertEquals(miss(mod("m1", { pics: [pic("p1", { layers: [cover] })] }), { cover: false }).length, 1);
  assertEquals(miss(mod("m1", { type: "three_images", pics: [pic("p1", { layers: [image] })] })).map((x) => x[2]), ["Module 01 has 1 of 3 pictures."]);
});
Deno.test("no cover (Part 12b): one amber note names the pictures that show words in its place; it stops nothing, and 11's card is the same", () => {
  const story = (n, role, more) => mod(`m${n}`, { role, pics: [pic(`p${n}`, { made: { template: role, key: "k" }, ...more })] });
  const five = ["promise", "method", "benefits", "inside", "change"].map((r, i) => story(i + 1, r)), bare = { cover: false };
  const words = (modules, f = bare) => rule(run(modules, f), "no_cover").map((x) => x.words);
  const list = run(five, bare);
  assertEquals(list.map((f) => [f.rule, f.level, f.module, f.picture, f.markable, f.hash]), [["no_cover", "amber", "m1", "p1", false, null]]);
  assertEquals(A.RULES.find((r) => r.code === "no_cover").title, "Your cover on the pictures");
  assertEquals(list[0].words, "Your book has no cover yet. Pictures 01 and 05 show words in place of the cover. Make one in 09 Cover, then Remake from the book.");
  assertEquals(A.coverless(five), { nums: ["01", "05"], words: "Pictures 01 and 05 show words in place of the cover. Make one in 09 Cover, then Remake from the book." });
  const with_ = A.verdict(five, run(five), []), without = A.verdict(five, list, []);
  assertEquals([without.canDownload, without.amber, without.card], [true, 1, with_.card]);
  // The numbers follow the page, and one picture is one picture.
  assertEquals(words([five[1], five[0], five[4]]), ["Your book has no cover yet. Pictures 02 and 03 show words in place of the cover. Make one in 09 Cover, then Remake from the book."]);
  assertEquals(words([five[1], five[4]]), ["Your book has no cover yet. Picture 02 shows words in place of the cover. Make one in 09 Cover, then Remake from the book."]);
  // Not when the book has a cover, when that is not known, or when no picture needs one.
  assertEquals([words(five, {}), words(five, { cover: undefined }), words(five.slice(1, 4)), A.coverless(five.slice(1, 4))], [[], [], [], null]);
  assertEquals(words([story(1, "promise", own()), mod("m2")]), []);
  // A picture with the cover's place on it is the red rule's: "missing".
  const place = story(1, "promise", { layers: [{ id: "c", type: "image", asset: null, part: "cover", look: "standing" }] });
  assertEquals(run([place], bare).map((f) => f.rule), ["picture_missing"]);
});
Deno.test("the “no words” tick: missing on an own picture is red and not markable", () => {
  assertEquals(run([mod("m1", { pics: [pic("p1", own({ no_words_at: null }))] })]).map((f) => [f.rule, f.level, f.markable]), [["no_words", "red", false]]);
  assertEquals(run([mod("m1", { pics: [pic("p1", own())] })]), []);
});
Deno.test("file size: under 2 MB passes, 2,000,000 bytes and more are red", () => {
  const bytes = (n) => run([mod("m1")], { pictures: { m1p: { bytes: n } } });
  assertEquals(bytes(1_999_999), []);
  assertEquals(bytes(2_000_000).map((f) => [f.rule, f.markable, f.words]), [["file_size", false, "Module 01 picture is 2 MB. KDP takes files under 2 MB."]]);
  assertEquals(bytes(2_560_000)[0].words, "Module 01 picture is 2.6 MB. KDP takes files under 2 MB.");
});
Deno.test("text on a three-image or overlay picture is red, each layer once; on the other types it is fine", () => {
  const on = (type, n) => run([mod("m1", { type, pics: Array.from({ length: n }, (_, i) => pic(`p${i}`, i ? { layers: [], ...own() } : {})) })]).map((f) => [f.rule, f.layer, f.markable]);
  assertEquals(on("three_images", 3), [["text_on_picture", "p0t", false]]);
  assertEquals(on("image_overlay", 1), [["text_on_picture", "p0t", false]]);
  for (const type of ["image_header", "single_left", "single_right"]) assertEquals(on(type, 1), [], type);
  assertEquals(run([mod("m1", { type: "image_overlay", pics: [pic("p1", { layers: [layer("t", " ")], ...own() })] })]), []);
});

// ── notes ──
Deno.test("text size: 28 px passes, 27 px is amber; 28.8 pt at 70 px per inch is 28 px", () => {
  const px = (n) => run([mod("m1")], { pictures: { m1p: { px: { m1pt: n } } } });
  for (const n of [28, 40, 28.8 * 70 / 72, 27.96]) assertEquals(px(n), [], String(n));
  assertEquals(px(27).map((f) => [f.rule, f.level, f.words]), [["text_small", "amber", "Module 01 picture: “Small habits that last” is 27 px, small on phones. Make it 28 px."]]);
  assertEquals(px(27.9)[0].words.includes("is 27.9 px"), true);
});
Deno.test("contrast: under 4.5 : 1 is amber, not known is nothing", () => {
  const c = (n) => run([mod("m1")], { pictures: { m1p: { contrast: { m1pt: n } } } });
  for (const n of [4.5, 12, null, undefined]) assertEquals(c(n), [], String(n));
  assertEquals(c(4.49).map((f) => [f.rule, f.level, f.words]), [["contrast", "amber", "Module 01 picture: “Small habits that last” is hard to read (4.4 : 1). Aim for 4.5 : 1."]]);
});
Deno.test("Verify: no source: the number rule of 06, against the text of 02", () => {
  const t = "Most adults forget 40 percent in a week. Start small.";
  assertEquals(one(t, "body").map((f) => [f.rule, f.level, f.words]), [["unsourced", "amber", "Module 01 body text: “Most adults forget 40 percent in a week.” Verify: no source."]]);
  assertEquals(one(t, "body", { sources: "In one study, 40 percent of it was gone after a week." }), []);
  assertEquals(one("Ten minutes a day for 30 days"), []);
  assertEquals(one("A chart of the 40 percent you forget", "alt"), []);   // alt text repeats the picture, where it is checked
});
Deno.test("book changed: the picture's key is not today's", () => {
  const page = [mod("m1", { pics: [pic("p1", { made: { template: "inside", key: "k1" } })] })];
  assertEquals(run(page), []);
  assertEquals(run(page, { pictures: { p1: { key: "k1" } } }), []);
  assertEquals(run(page, { pictures: { p1: { key: "k2" } } }).map((f) => [f.rule, f.level, f.words]), [["book_changed", "amber", "Module 01 picture: your book changed after it was made."]]);
  assertEquals(run([mod("m1", { pics: [pic("p1")] })], { pictures: { p1: { key: "k2" } } }), []);   // not made from the book
});
Deno.test("weak alt text: “Picture” or a file name is amber", () => {
  for (const t of ["Picture", "picture 2", "Image of the book cover", "IMG_2041", "my-desk-photo.jpg", "Alt text", "photo.png"]) assertEquals(one(t, "alt").map((f) => [f.rule, f.level]), [["alt_weak", "amber"]], t);
  for (const t of ["A picture of a red gate", "The cover on a wooden table"]) assertEquals(one(t, "alt"), [], t);
});
Deno.test("emoji: amber, and row of stars is a review", () => {
  assertEquals(one("Start small 😀").map((f) => [f.rule, f.level]), [["emoji", "amber"]]);
  assertEquals(one("Micro Study™ ✓"), []);
});

// ── Mark as OK ──
const PAGE = [mod("m1", { text: { heading: "Buy now", body: "A cheap clock" } }), mod("m2", { pics: [pic("p2", { alt: "" })] })];
Deno.test("mark: {rule, module, hash} of a red rule; it takes the finding out of the open list", () => {
  const list = run(PAGE), buy = list.find((f) => f.rule === "buy"), marks = A.addMark([], buy);
  assertEquals(marks, [{ rule: "buy", module: "m1", hash: buy.hash }]);
  const r = A.applyMarks(list, marks);
  assertEquals([r.open.map((f) => f.rule), r.marked.map((f) => f.rule), r.marks], [["price", "alt_missing"], ["buy"], marks]);
  assertEquals(A.addMark(marks, buy), marks);   // the same one twice is one mark
});
Deno.test("mark: a changed text brings the rule back and the mark is dropped; white space is not a change", () => {
  const marks = A.addMark([], run(PAGE)[0]);
  const at = (heading, id = "m1") => A.applyMarks(run([mod(id, { text: { heading, body: "" } })]), marks);
  assertEquals([at("Buy now").open, at("Buy now").marks.length], [[], 1]);
  assertEquals(at("Buy\nnow ").open, []);
  for (const r of [at("Buy now!"), at("Please buy now"), at("Buy now", "m9")]) assertEquals([r.open.map((f) => f.rule), r.marks], [["buy"], []]);
  assertEquals(at("Fine words").marks, []);
});
Deno.test("mark: what must be fixed, a note, and an unknown rule are refused", () => {
  const list = [...run(PAGE), ...one("New habits")];
  assertEquals(A.addMark([], list.find((f) => f.rule === "alt_missing")), null);
  assertEquals(A.addMark([], list.find((f) => f.rule === "time_word")), null);
  assertEquals(A.addMark([], { rule: "weather", module: "m1", hash: "abc", markable: true }), null);
  assertEquals(A.addMark([], null), null);
  const forged = [{ rule: "alt_missing", module: "m2", hash: null }, { rule: "weather", module: "m1", hash: "abc" }, null, { rule: "buy", module: "m1" }];
  const r = A.applyMarks(list, forged);
  assertEquals([r.marks, r.marked, r.open.length], [[], [], list.length]);
  assertEquals(A.applyMarks(list, null).open.length, list.length);
});
Deno.test("mark: at most 100, as 0043 keeps", () => {
  const full = Array.from({ length: 100 }, (_, i) => ({ rule: "buy", module: "m1", hash: `h${i}` }));
  assertEquals(A.addMark(full, run(PAGE)[0]), null);
  assertEquals(A.addMark(full.slice(1), run(PAGE)[0]).length, 100);
});

// ── the verdict and 11's card ──
const verdict = (page, marks = [], facts) => A.verdict(page, run(page, facts), marks);
Deno.test("verdict: an open red stops Download, a marked one and a note do not; a must-fix red always does", () => {
  const ok = mod("m1"), buy = mod("m1", { text: { heading: "Buy now", body: "" } }), note = mod("m1", { text: { heading: "New habits", body: "" } });
  const of = (v) => [v.canDownload, v.red, v.marked, v.amber, v.rules];
  assertEquals(of(verdict([ok])), [true, 0, 0, 0, 0]);
  assertEquals(of(verdict([note])), [true, 0, 0, 1, 0]);
  assertEquals(of(verdict([buy])), [false, 1, 0, 0, 1]);
  assertEquals(of(verdict([buy], A.addMark([], run([buy])[0]))), [true, 0, 1, 0, 0]);
  assertEquals(of(verdict(PAGE)), [false, 3, 0, 0, 3]);
  assertEquals(of(verdict([mod("m1", { text: { heading: "Buy now", body: "Order now" } })])), [false, 2, 0, 0, 1]);   // two places, one rule
  assertEquals(of(verdict([])), [false, 0, 0, 0, 0]);   // nothing to download
});
Deno.test("11's card: the four states and words of design 99d, card 19", () => {
  assertEquals(verdict([]).card, { state: "none", text: "", button: "Make A+ Content", hint: "Pictures and text for the From the Publisher part of the book page. Optional." });
  assertEquals(A.verdict(null, [], []).card.state, "none");
  const gone = mod("m4", { pics: [] }), open = (state, text) => ({ state, text, button: "Open A+ Content", hint: "" });
  assertEquals(verdict([mod("m1"), mod("m2"), mod("m3"), gone, { ...gone, id: "m5" }]).card, open("started", "3 of 5 pictures"));
  assertEquals(verdict([mod("m1")]).card, open("ready", "Ready to download"));
  assertEquals(verdict([mod("m1", { text: { heading: "Buy now", body: "A cheap clock" } })]).card, open("fix", "2 rules to fix"));
  assertEquals(verdict([mod("m1", { text: { heading: "Buy now", body: "" } })]).card, open("fix", "1 rule to fix"));
});

// ── Part 10: the rules card ──
Deno.test("Part 10: Undo takes one mark away and leaves the others; the rule is open again", () => {
  const page = [mod("m1", { text: { heading: "Buy now", body: "Only $5." } })], list = run(page), [buy, price] = [rule(list, "buy")[0], rule(list, "price")[0]];
  const both = A.addMark(A.addMark([], buy), price);
  assertEquals(both.length, 2);
  assertEquals(A.dropMark(both, buy), [both.find((m) => m.rule === "price")]);
  assertEquals(both.length, 2);   // the list it got is not changed
  assertEquals(A.verdict(page, list, A.dropMark(both, buy)).red, 1);
  assertEquals(A.dropMark(both, { rule: "buy", module: "m2", hash: buy.hash }).length, 2);   // the same words in another module
  assertEquals(A.dropMark(null, buy), []);
});
Deno.test("Part 10: a finding says which field it is about, and only then", () => {
  const list = run([mod("m1", { text: { heading: "Buy now", body: "Only $5." }, pics: [pic("p1", { layers: [layer("t1", "Order today")], alt: "Buy now" })] })]).filter((f) => f.level === "red");
  assertEquals(list.map((f) => [f.words.split(":")[0], f.field, "field" in f]).sort(), [
    ["Module 01 alt text", "alt", true], ["Module 01 body text", "body", true], ["Module 01 headline", "heading", true], ["Module 01 picture", undefined, false],
  ]);
  assertEquals(rule(run([mod("m1", { pics: [pic("p1", { alt: "" })] })]), "alt_missing")[0].field, "alt");
  const three = run([threeOf([{ heading: "Buy now", body: "" }, { heading: "", body: "Buy now" }, null])]);
  assertEquals(three.map((f) => [f.picture, f.field]), [["p1", "heading"], ["p2", "body"]]);
});
Deno.test("Part 10: a picture of the book's own pages has a note, in any module, and no Mark as OK", () => {
  const made = (template, more) => ({ made: { template, key: "0" }, layers: [{ id: "i", type: "image", asset: "a1" }], ...more });
  for (const template of ["page_spread", "page_contents", "page_chapter"]) {
    const list = run([mod("m1", { pics: [pic("p1", made(template))] })]);
    assertEquals(list.map((f) => [f.rule, f.level, f.markable, f.picture, f.words]), [["page_picture", "amber", false, "p1",
      "Module 01 picture shows a page of your book. Its small text can be hard to read on phones, and KDP may reject it."]], template);
  }
  for (const template of ["promise", "author", "cover_flat", "page_other"]) assertEquals(run([mod("m1", { pics: [pic("p1", made(template))] })]), [], template);
  assertEquals(run([mod("m1", { pics: [pic("p1", { ...made("page_spread"), ...own() })] })]), []);   // the writer's own picture took its place
  assert(run([threeOf([null, null, null], { pics: ["a", "b", "c"].map((id) => pic(id, id === "b" ? made("page_chapter") : { layers: [], ...own() })) })])[0].words.startsWith("Module 01 picture 2 shows a page"));
});
Deno.test("Part 10: with the sources not read (null), no number is called unsourced; with none, it is", () => {
  const page = [mod("m1", { text: { heading: "", body: "80% of readers finish the plan." } })];
  assertEquals(ambers(run(page, { sources: null })), []);
  assertEquals(ambers(run(page, { sources: "" })), ["unsourced"]);
  assertEquals(ambers(run(page, { sources: "80% of readers finish the plan." })), []);
});

// ── Part 9: the words of Dec 22 ──
Deno.test("Part 9: Kindle Unlimited and Kindle+ are time words and can be marked; Prime Reading has no rule", () => {
  for (const [text, hit] of [["Read it on Kindle Unlimited", "Kindle Unlimited"], ["Also on Kindle+", "Kindle+"], ["Also on Kindle＋.", "Kindle+"]]) {
    for (const where of ["heading", "body", "alt"]) {
      const got = one(text, where).filter((f) => f.level === "red");
      assertEquals(got.map((f) => [f.rule, f.markable, f.words.split(": ")[1]]), [["time", true, `“${hit}”. KDP rejects words about time.`]], `${where} ${text}`);
    }
  }
  for (const text of ["Part of Prime Reading", "Kindle + paper", "Kindle+Paper", "Read on a Kindle"]) assertEquals(reds(one(text)), [], text);
});
Deno.test("Part 9: words of a certification are red, can be marked, and say what to add", () => {
  const ADD = "Add who certified it and the year, then Mark as OK.";
  const says = (text) => one(text).filter((f) => f.level === "red").map((f) => [f.rule, f.markable, f.words.replace(/^Module 01 picture: /, "")]);
  for (const [text, hit] of [["Recommended by librarians", "Recommended by"], ["A certified plan", "certified"], ["Kitchen-tested recipes", "tested"], ["Approved by teachers", "Approved"], ["Proven steps", "Proven"], ["Validated in class", "Validated"]]) {
    assertEquals(says(text), [["boast", true, `“${hit}”. ${ADD}`]], text);
  }
  assertEquals(says("Tested and approved"), [["boast", true, `“Tested”, “approved”. ${ADD}`]]);
  // with another boast in the same text, both sentences; the health and science words keep their own
  assertEquals(says("Guaranteed and proven"), [["boast", true, `“Guaranteed”, “proven”. KDP rejects boasts and guarantees. ${ADD}`]]);
  assertEquals(says("Proven by science"), [["boast", true, "“Proven by science”. KDP rejects boasts and guarantees."]]);
  for (const text of ["Clinically proven steps", "Recommended by doctors"]) assertEquals(says(text).map((x) => [x[0], x[2].endsWith("KDP rejects health claims.")]), [["health", true]], text);
  // a denial is no claim, but "nothing but proven steps" is one
  for (const text of ["This is not proven", "It was never tested", "What proven by science means"]) assertEquals(says(text), [], text);
  for (const text of ["Nothing but proven steps", "Not only tested in class"]) assertEquals(says(text).length, 1, text);
});
Deno.test("Part 9: a certification marked as OK stays marked until the words change", () => {
  const page = (body) => [mod("m1", { text: { heading: "", body } })], v = (body, marks) => A.verdict(page(body), run(page(body)), marks);
  const marks = A.addMark([], run(page("Certified by the Study Board, 2025"))[0]);
  assertEquals([v("Certified by the Study Board, 2025", marks).red, v("Certified by the Study Board, 2026", marks).red], [0, 1]);
});

// ── Part 9: the texts of Three Images (0044) and the overlay box ──
const threeOf = (texts, more) => mod("m1", { type: "three_images", pics: texts.map((text, i) => pic(`p${i + 1}`, { layers: [], ...own(), ...(text ? { text } : {}) })), ...more });
Deno.test("Part 9: the headline and the text under each of the three pictures are checked, at their picture", () => {
  const list = run([threeOf([{ heading: "Buy now", body: "" }, null, { heading: "New ways", body: "A certified plan." }])]);
  assertEquals(list.map((f) => [f.rule, f.picture, f.layer, f.words.split(":")[0]]), [
    ["buy", "p1", null, "Module 01 headline 1"], ["boast", "p3", null, "Module 01 body text 3"], ["time_word", "p3", null, "Module 01 headline 3"],
  ]);
  // the rule reads them when the picture has no alt text too, and a stored text without a side is no error
  const noAlt = threeOf([{ heading: "Buy now" }, {}, null]);
  noAlt.pics[0].alt = "";
  assertEquals(run([noAlt]).map((f) => f.rule).sort(), ["alt_missing", "buy"]);
  // only Three Images has them (0044)
  assertEquals(run([mod("m1", { pics: [pic("p1", { text: { heading: "Buy now", body: "" } })] })]), []);
});
Deno.test("Part 9: no words on the new pictures; the words of the overlay box are the module's", () => {
  const over = mod("m1", { type: "image_overlay", look: "light", text: { heading: "Quiet Habits", body: "Buy now" } });
  assertEquals(run([over]).map((f) => [f.rule, f.words.split(":")[0]]), [["text_on_picture", "Module 01 picture"], ["buy", "Module 01 body text"]]);
  over.pics[0].layers = [{ id: "i", type: "image", asset: "a1", no_words_at: "2026-12-22T10:00:00.000Z" }];
  assertEquals(run([over]).map((f) => f.rule), ["buy"]);
});
Deno.test("Part 9: a new module has empty pictures: every one is missing, a Standard Text has none", () => {
  const empty = (id) => ({ id, bg: "#FFFFFF", layers: [], made: null, own: null, alt: "", prompt: "" });
  const page = [mod("m1", { type: "single_left", pics: [empty("a")] }), mod("m2", { type: "three_images", pics: ["b", "c", "d"].map(empty) }), mod("m3", { type: "standard_text", pics: [] })];
  assertEquals(run(page).filter((f) => f.rule === "picture_missing").map((f) => f.picture), ["a", "b", "c", "d"]);
  assertEquals(A.verdict(page, run(page), []).card.text, "0 of 4 pictures");
});

// ── a-plus-text.txt ──
Deno.test("Part 9: the text file has the headline and the text of each of the three pictures, and the overlay's name and box", () => {
  const page = [
    threeOf([{ heading: " One  habit ", body: "Line one\r\nLine two" }, null, { heading: "", body: "Three" }]),
    mod("m2", { type: "image_overlay", look: "light", text: { heading: "Quiet", body: "Box words" } }),
  ];
  assertEquals(A.textFile(page), [
    "Module 01: Standard Three Images & Text",
    "Picture 1: 01-three-images-1.png", "Alt text 1: A desk with a lamp and an open notebook", "Headline 1: One habit", "Body text 1:", "Line one", "Line two",
    "Picture 2: 01-three-images-2.png", "Alt text 2: A desk with a lamp and an open notebook", "Headline 2: (leave empty)", "Body text 2: (leave empty)",
    "Picture 3: 01-three-images-3.png", "Alt text 3: A desk with a lamp and an open notebook", "Headline 3: (leave empty)", "Body text 3: Three",
    "Headline: (leave empty)", "Body text: (leave empty)", "",
    "Module 02: Standard Image & Light Text Overlay", "Picture: 02-image-overlay.png", "Alt text: A desk with a lamp and an open notebook", "Headline: Quiet", "Body text: Box words", "",
  ].join("\n"));
});
Deno.test("text file: module name, file name, alt text, heading and body in page order; no prompt", () => {
  const page = [
    mod("m1", { role: "promise", pics: [pic("p1", { alt: "Cover beside a headline", prompt: "SECRET PROMPT" })] }),
    mod("m2", { role: "method", text: { heading: " The Method ", body: "Line one\r\nLine two\u2028Line three\u0007" } }),
    mod("m3", { type: "standard_text", pics: [], text: { heading: "About", body: "One paragraph." } }),
    mod("m4", { type: "three_images", pics: [pic("a", { alt: "One" }), pic("b", { alt: "Two\nlines" }), pic("c", { alt: "" })] }),
  ];
  assertEquals(A.textFile(page, { pictures: { m2p: { ext: "jpg" } } }), [
    "Module 01: Standard Image Header With Text", "Picture: 01-core-promise.png", "Alt text: Cover beside a headline", "Headline: (leave empty)", "Body text: (leave empty)", "",
    "Module 02: Standard Image Header With Text", "Picture: 02-method.jpg", "Alt text: A desk with a lamp and an open notebook", "Headline: The Method", "Body text:", "Line one", "Line two", "Line three", "",
    "Module 03: Standard Text", "Headline: About", "Body text: One paragraph.", "",
    "Module 04: Standard Three Images & Text",
    ...[["One", 1], ["Two lines", 2], ["(missing)", 3]].flatMap(([alt, n]) => [`Picture ${n}: 04-three-images-${n}.png`, `Alt text ${n}: ${alt}`, `Headline ${n}: (leave empty)`, `Body text ${n}: (leave empty)`]),
    "Headline: (leave empty)", "Body text: (leave empty)", "",
  ].join("\n"));
  assertEquals(A.textFile([]), "");
});
Deno.test("module names: as KDP writes them (Dec 22); an overlay has two names, one for each look", () => {
  const names = (type, more) => A.moduleName(mod("m1", { type, ...more }));
  assertEquals(["image_header", "single_left", "single_right", "three_images", "standard_text"].map((t) => names(t)),
    ["Standard Image Header With Text", "Standard Single Left Image", "Standard Single Right Image", "Standard Three Images & Text", "Standard Text"]);
  assertEquals(["dark", "light"].map((look) => names("image_overlay", { look })), ["Standard Image & Dark Text Overlay", "Standard Image & Light Text Overlay"]);
  assertEquals(names("image_overlay"), "Standard Image & Dark Text Overlay");   // no look: what the model makes
  assertEquals(names("standard_text", { look: "light" }), "Standard Text");      // a look says nothing on another type
  // KDP has no plain overlay, so no name in the table is one
  assertEquals(JSON.stringify(A.MODULES).includes("Standard Image & Text Overlay"), false);
  assertEquals(A.MODULES.image_overlay.names, { dark: "Standard Image & Dark Text Overlay", light: "Standard Image & Light Text Overlay" });
  const file = A.textFile(["dark", "light"].map((look, i) => mod(`m${i}`, { type: "image_overlay", look }))).split("\n").filter((x) => x.startsWith("Module"));
  assertEquals(file, ["Module 01: Standard Image & Dark Text Overlay", "Module 02: Standard Image & Light Text Overlay"]);
});
Deno.test("file names: the five story names of design 99d, a name by type without a role, never twice", () => {
  const roles = ["promise", "method", "benefits", "inside", "change"];
  assertEquals(roles.map((role, i) => A.fileName(mod("m", { role }), i, 0, "png")), ["01-core-promise.png", "02-method.png", "03-benefits.png", "04-inside.png", "05-transformation.png"]);
  const types = ["image_header", "single_left", "single_right", "image_overlay"];
  assertEquals(types.map((type, i) => A.fileName(mod("m", { type }), i, 0)), ["01-image-header.png", "02-left-image.png", "03-right-image.png", "04-image-overlay.png"]);
  assertEquals(A.fileName(mod("m", { type: "three_images", role: "method" }), 1, 2, "jpg"), "02-method-3.jpg");
});

// ── the file itself ──
Deno.test("pure: no DOM, no network, no clock and no storage in the file; no em dash in its words", () => {
  const src = Deno.readTextFileSync(new URL("../js/aplus-rules.js", import.meta.url)).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assertEquals(src.match(/\b(?:document|window\.(?!kdp)|fetch|XMLHttpRequest|localStorage|indexedDB|Date|Math\.random|setTimeout|innerHTML)\b/g), null);
  assertEquals(/(["'`])[^"'`\n]*—[^"'`\n]*\1/.test(src.replace(/\[-–—\]/g, "")), false);
});
Deno.test("fast on long and hostile text: a full page of the largest texts 0043 keeps takes under 2 seconds", () => {
  const long = ["a".repeat(10000), "free ".repeat(2000), "“".repeat(10000), "@".repeat(10000), "9".repeat(10000), "cure the the the ".repeat(588), "A B ".repeat(2500), "other ".repeat(1666), "$1 ".repeat(3333), "www.".repeat(2500), "a-".repeat(5000), " ".repeat(10000),
    // Part 3b: the shapes its patterns could be slow on
    "a.".repeat(5000), "a-a.".repeat(2500), "only the ".repeat(1111), "no more back ".repeat(769), "save up to 9 ".repeat(769), "take half off ".repeat(714), "students really ".repeat(625), "is proven by science ".repeat(476)];
  for (const body of long) {
    const t0 = performance.now();
    run(["m1", "m2", "m3", "m4", "m5"].map((id) => mod(id, { text: { heading: body.slice(0, 500), body } })));
    assert(performance.now() - t0 < 2000, `${Math.round(performance.now() - t0)} ms: ${body.slice(0, 20)}`);
  }
});

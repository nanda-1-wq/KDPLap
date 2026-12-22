/* generate lib: aplus_words, the short texts of the A+ Content pictures (v3 stage 3, Part 3).

   One call, not streamed. The server reads everything itself; the request is only { stage, bookId }. For each
   of the 5 pictures the model writes a headline, a line, the cards, the alt text and a prompt for an outside
   image AI. Nothing is saved: the screen shows the words and the author decides.

   In the prompt: the title and subtitle, the Brief, the locked Positioning and the outline. Never sent:
   source texts, citations, competitors, review insights, chapter text, the voice, the pen name and the bio.
   Some of these are read for the checks only: a source's number needs no mark, and another author's name
   is dropped.

   Our code decides what is kept (readRoles). A text that breaks a rule of lib/aplus_words.ts is null, and
   the picture keeps the book's own text. A number with no source is kept and listed in `unsourced`.

   This file holds the pure parts. The stage entry is in lib/stages.ts. lib.ts re-exports the public names. */

import { asData, obj, type Outcome, readReply, str, STRING_LIST } from "./common.ts";
import { briefBlock, positioningBlock, positioningValues } from "./context.ts";
import { APLUS, META } from "./limits.ts";
import { anyDrop, DATA_RULE, type MetaLog, objectOf, plainLine, readAngles, refuse } from "./metadata_ai.ts";
import { APLUS_RED, type AplusWho, aplusWhy, namesCover } from "./aplus_words.ts";
import { findings, plain, size } from "./metadata_words.ts";
import { sentencesOf, unsourcedList } from "./numbers.ts";
import { outlineBlock, outlineChapters, type OutlineCheckContext, outlineCheckKnown } from "./outline_check.ts";

/** Read through RLS as the caller. penName, competitors, insights and sources are for the checks: they never go in the prompt.
    cover: the book has one (Part 12b). With none, pictures 1 and 5 hold only words, and the prompt says so. */
export type AplusContext = OutlineCheckContext & { book: { title: string | null; subtitle: string | null }; penName: string | null; cover: boolean };
/** The book has a cover as the A+ page counts it (factsOf in js/book-aplus.js): its cover_designs row has a layer. */
export const aplusHasCover = (design: unknown) => { const { layers } = obj(design); return Array.isArray(layers) && layers.length > 0; };
export type AplusWordsJob = { stage: "aplus_words"; ctx: AplusContext };

export type AplusRole = (typeof APLUS.roles)[number];
/** A card of method or benefits. line null: it was dropped. */
export type AplusCard = { title: string; line: string | null };
export type AplusChapter = { chapter: number; line: string };
/** null: not usable, the picture keeps the book's own text. items: method has 3 places and benefits 4, inside 0 to 4 chapters, the others none. */
export type AplusRoleWords = {
  headline: string | null; line: string | null; items: (AplusCard | AplusChapter | null)[]; alt: string | null; prompt: string | null;
  /** The texts of this picture with a number that the Brief, 02 and the outline do not have. */
  unsourced: string[];
};
export type AplusWords = { roles: Record<AplusRole, AplusRoleWords>; angles: string[] };

/* ── Prompt ── */

/** Every picture prompt ends with this: KDP's pictures carry our words, never the ones an image AI draws. */
export const NO_TEXT = "No text, no letters, no logos.";

/** What differs with a cover and without one: [the promise picture, the change picture, one more rule]. */
const WITH_COVER = ["the book cover next to a headline and one line", "the book as a paperback, on a tablet and on a phone, with a headline and one line", ""];
const NO_COVER = ["a headline and one line on a plain background", "a headline and one line on a plain background",
  "\n- The book has no cover yet, so no picture shows a cover or the book. Never mention a cover, the book as an object, a paperback, a tablet or a phone in alt or prompt."];

const systemText = ([promise, change, rule]: string[]) => `You write the short texts for the A+ Content of a nonfiction book: five pictures on its Amazon page, below the description. The app makes the pictures. You write only the words.

The user message holds data inside XML tags: <book>, <brief>, <locked_positioning> and <outline>. ${DATA_RULE}

The five pictures:
- promise: ${promise}. The change the reader wants, from <reader_promise>.
- method: ${APLUS.methodItems} cards that show how the book works, in order, from <approach> and <outline>.
- benefits: ${APLUS.benefitItems} cards. Each is one thing the reader gets, from <selling_points> and <lacks>.
- inside: up to ${APLUS.insideItems} cards, each for one chapter in <outline>. Pick the chapters that show best what the book covers.
- change: ${change}. How life looks after the book.

For each picture:
- headline: at most ${APLUS.headline} characters, in Title Case. No period at the end.
- line: one sentence of at most ${APLUS.line} characters.
- items, only for method, benefits and inside. In method and benefits: title, 2 to 5 words of at most ${APLUS.itemTitle} characters in Title Case, and line, a short sentence of at most ${APLUS.itemLine} characters. In inside: chapter, the number from <outline>, and line, one sentence of at most ${APLUS.line} characters on what that chapter gives the reader. The app prints the chapter title itself.
- alt: at most ${APLUS.alt} characters. Say what the picture shows, with the headline words, for a person who cannot see it. Do not name colors: the app picks them.
- prompt: at most ${APLUS.prompt} characters. Instructions for an outside image AI that makes a background photo or drawing for this picture: the scene, the light, the mood, and empty space for our words. Never name the book, a person, a brand or a place. Never ask for words or logos in the picture. End with "${NO_TEXT}"

Rules:
- Use only what is in the data. Do not invent features, chapters, results, studies, quotes, awards or facts about the author.
- Each text stands alone. Do not use the same headline or card twice.
- Use a number only when it is in <book>, <brief> or <outline>. Write numbers under 10 as words.
- Do not write a chapter number in a text.${rule}

Amazon rejects a page with any of these, so never write:
- prices, discounts, "free" things or calls to buy or order
- reviews, ratings, quotes or what readers say
- "best", "bestselling", "number one", "guaranteed" or other boasts
- "recommended by", "certified", "tested", "approved", "proven", "validated", "Kindle Unlimited" or "Kindle+"
- promises to cure, treat, prevent or relieve a health condition
- other books or authors, or a comparison with them
- links, email addresses, phone numbers, QR codes or emojis
- words about time, such as "latest", "new release", "now available" or a holiday
- whole words in capital letters, except a short form such as ADHD

Clear, simple words. Short sentences. Active voice. Speak to the reader as "you". No em dashes.

new_angles: if you used an idea that is not in the Brief or the Positioning, name it here in a few words, at most ${META.angles}. If there is none, return an empty list.`;

export const APLUS_WORDS_SYSTEM = systemText(WITH_COVER);
const APLUS_WORDS_SYSTEM_NO_COVER = systemText(NO_COVER);
export const aplusWordsSystem = (ctx: AplusContext) => (ctx.cover ? APLUS_WORDS_SYSTEM : APLUS_WORDS_SYSTEM_NO_COVER);

const TEXT = { type: "string" };
const listOf = (item: unknown) => ({ type: "array", items: item });
const roleSchema = (item?: unknown) => objectOf({ headline: TEXT, line: TEXT, ...(item ? { items: listOf(item) } : {}), alt: TEXT, prompt: TEXT });
const CARD = objectOf({ title: TEXT, line: TEXT });

export const APLUS_WORDS_SCHEMA = objectOf({
  promise: roleSchema(),
  method: roleSchema(CARD),
  benefits: roleSchema(CARD),
  inside: roleSchema(objectOf({ chapter: { type: "integer" }, line: TEXT })),
  change: roleSchema(),
  new_angles: STRING_LIST,
});

export const aplusWordsUserMessage = (ctx: AplusContext) => [
  "<book>",
  `<title>${asData(str(ctx.book.title))}</title>`,
  `<subtitle>${asData(str(ctx.book.subtitle))}</subtitle>`,
  "</book>",
  ...briefBlock(ctx),
  ...positioningBlock("locked_positioning", positioningValues(ctx.positioning)),
  outlineBlock(ctx.outline),
  "",
  "Write the texts for the five pictures following the rules.",
].join("\n");

/* ── Before the call ── */

/** The Brief is done: the 3 fields that 01 asks for are filled. The database keeps no "approved" mark for it. */
export const aplusBriefDone = (ctx: AplusContext) => APLUS.briefFields.every((k) => str(ctx.brief[k]));
/** Chapters with a title. The Introduction and the Conclusion do not count. */
export const aplusChapters = (ctx: AplusContext) => outlineChapters(ctx.outline).filter((c) => str(c.title)).length;

/* ── Reply: our code decides what is kept ── */

/** Why something was dropped, for the log: fixed words, in this order. name: your own book or pen name in an image prompt.
    cover: an alt text or an image prompt that names a cover, for a book that has none. */
export const APLUS_DROPS = ["tag", ...APLUS_RED, "emoji", "chapter", "name", "long", "repeat", "no_headline", "cover"] as const;
export type AplusDrop = (typeof APLUS_DROPS)[number];

/** “The whole text in quotes” without them. */
const unquoted = (s: string) => s.match(/^[“"]([^“”"]+)[”"]$/)?.[1].trim() ?? s;

/** The whole sentences from the start that fit, or "". A text is never cut inside a sentence. */
function sentencesThatFit(t: string, max: number): string {
  let out = "";
  for (const s of sentencesOf(t)) {
    if (size((out + s).trim()) > max) break;
    out += s;
  }
  return out.trim();
}

function readRoles(out: Record<string, unknown>, ctx: AplusContext, dropped: Record<AplusDrop, number>): AplusWords["roles"] {
  const chapters = outlineChapters(ctx.outline), known = outlineCheckKnown(ctx);
  const own = { title: str(ctx.book.title), author: str(ctx.penName) };
  const who: AplusWho = { title: own.title, pen: own.author, competitors: ctx.competitors, chapters: chapters.length };
  const drop = (why: AplusDrop) => { dropped[why]++; return null; };

  /** One text: plain, inside the rules and the limit, or null. */
  const text = (raw: unknown, max: number): string | null => {
    if (typeof raw !== "string") return null;
    if (raw.length > APLUS.rawChars) return drop("long");
    const t = unquoted(plainLine(raw));
    if (!/[\p{L}\p{N}]/u.test(t)) return null;
    const why = aplusWhy(t, who);
    if (why) return drop(why);
    return size(t) <= max ? t : sentencesThatFit(t, max) || drop("long");
  };

  /** The prompt of an outside image AI: no name in it, and it always says that no words go on the picture. */
  const prompt = (raw: unknown): string | null => {
    const says = (s: string) => /\bno text\b.*\bno letters\b.*\bno logos\b/i.test(s);
    const t = text(raw, APLUS.prompt);
    if (!t) return null;
    if (findings(t, [own]).some((f) => f.why === "name")) return drop("name");
    if (!ctx.cover && namesCover(t)) return drop("cover");
    if (says(t)) return t;
    const room = APLUS.prompt - size(NO_TEXT) - 2;   // a period and a space
    const kept = size(t) <= room ? t : sentencesThatFit(t, room);
    return kept ? `${kept}${/[.!?]$/.test(kept) ? "" : "."} ${NO_TEXT}` : drop("long");
  };

  /** The cards of method and benefits, each in its place. */
  const cards = (raw: unknown[], places: number): (AplusCard | null)[] => {
    const seen = new Set<string>();
    return Array.from({ length: places }, (_, i) => {
      const item = obj(raw[i]), title = text(item.title, APLUS.itemTitle);
      if (!title) return null;
      if (seen.has(plain(title))) return drop("repeat");
      seen.add(plain(title));
      return { title, line: text(item.line, APLUS.itemLine) };
    });
  };

  /** The cards of inside: a chapter that the book has, with a title, once. */
  const inside = (raw: unknown[]): AplusChapter[] => {
    const cardsOut: AplusChapter[] = [];
    for (const v of raw.slice(0, APLUS.insideItems * 2)) {
      if (cardsOut.length >= APLUS.insideItems) break;
      const item = obj(v), n = item.chapter;
      if (typeof n !== "number" || !Number.isInteger(n) || !str(chapters[n - 1]?.title)) { drop("chapter"); continue; }
      if (cardsOut.some((c) => c.chapter === n)) { drop("repeat"); continue; }
      const line = text(item.line, APLUS.line);
      if (line) cardsOut.push({ chapter: n, line });
    }
    return cardsOut;
  };

  const role = (name: AplusRole): AplusRoleWords => {
    const r = obj(out[name]), list = Array.isArray(r.items) ? r.items : [];
    const headline = text(r.headline, APLUS.headline), line = text(r.line, APLUS.line);
    const items = name === "method" ? cards(list, APLUS.methodItems) : name === "benefits" ? cards(list, APLUS.benefitItems) : name === "inside" ? inside(list) : [];
    const alt = text(r.alt, APLUS.alt);
    const shown = [headline, line, ...items.flatMap((c) => (!c ? [] : "title" in c ? [c.title, c.line] : [c.line]))];
    // What stands on the picture may be about covers: only the rest of the alt text says what the picture shows.
    const rest = shown.reduce<string>((t, s) => (s ? t.replaceAll(s, " ") : t), alt ?? "");
    return {
      headline, line, items,
      alt: alt && !headline ? drop("no_headline") : alt && !ctx.cover && namesCover(rest) ? drop("cover") : alt,   // the alt text repeats the headline
      prompt: prompt(r.prompt),
      unsourced: shown.filter((t): t is string => !!t && unsourcedList(t, known).length > 0),
    };
  };
  return Object.fromEntries(APLUS.roles.map((name) => [name, role(name)])) as AplusWords["roles"];
}

/** A picture can be made from it: a headline, and a card where the picture has cards. */
const usable = (name: AplusRole, r: AplusRoleWords) => !!r.headline && (name === "promise" || name === "change" || r.items.some(Boolean));

export function interpretAplusWords(job: Pick<AplusWordsJob, "ctx">, httpOk: boolean, body: unknown): Outcome & MetaLog {
  const { ctx } = job;
  const r = readReply(httpOk, body);
  if (r.fail) return r.fail;
  const out = r.out!;
  if (!APLUS.roles.some((name) => Object.keys(obj(out[name])).length)) return refuse(r.base, "no roles");
  const dropped = Object.fromEntries(APLUS_DROPS.map((d) => [d, 0])) as Record<AplusDrop, number>;
  const roles = readRoles(out, ctx, dropped), log = anyDrop(dropped);
  const good = APLUS.roles.filter((name) => usable(name, roles[name])).length;
  if (good < APLUS.minRoles) return { ...refuse(r.base, "too few roles", good), ...log };
  const angles = readAngles(out.new_angles, { competitors: ctx.competitors, ownTitle: str(ctx.book.title) });
  return { ...r.base, status: "ok", counted: true, code: null, aplusWords: { roles, angles }, ...log };
}

/* generate lib: the word rules of 10 Metadata (v3 stage 1, Part 3). Pure, no I/O.

   The server copy of the keyword rules in js/metadata-rules.js and of the word
   helpers in js/title-checks.js. The lists are in lib/limits.ts (META_WORDS).
   tests/limits-parity.test.js holds the lists equal and runs every phrase
   through both sides: the same red codes, the same "free" mark, the same names
   and repeats. Change a rule in both places.

     keywordRed(text)        the red codes of checkKeyword, in its order. Red is dropped.
     freeWord(text)          the amber free_word ("gluten free"): kept and marked.
     competitorNamed(…)      another author or their book is in the text.
     repeatKey(text)         two phrases with the same key say the same.
     findings(text, …)       what a description or an angle may not say: HTML, a sales
                             claim, a link, an address, a phone number, an emoji, a name.
   Text from the model is untrusted: nothing here runs it or returns it as HTML. */

import { META, META_WORDS } from "./limits.ts";

export const SMALL = new Set<string>(META_WORDS.small);
const SALES_WORDS = new Set<string>(META_WORDS.salesWords);
const BEST_OK = new Set<string>(META_WORDS.bestOk);
const OK_IN_TEXT = new Set<string>(META_WORDS.okInText);
const PHRASE_RES = META_WORDS.salesPhrases.map((p) =>
  [p, new RegExp(`(^|[^\\p{L}\\p{N}-])${p.replace(/[.#]/g, "\\$&")}(?=$|[^\\p{L}\\p{N}-])`, "u")] as const);

export type Named = { title: string | null; author: string | null };

/* ── js/title-checks.js, the same way ── */

const rawWords = (s: string) => s.split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}#]+|[^\p{L}\p{N}]+$/gu, "")).filter(Boolean);
const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
export const plain = (s: string) => words(s).join(" ");
const stem = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

function salesClaims(text: string): string[] {
  const found: string[] = [];
  for (const w of rawWords(text)) {
    if (SALES_WORDS.has(w.toLowerCase()) && !found.some((f) => f.toLowerCase() === w.toLowerCase())) found.push(w);
  }
  const flat = ` ${text.toLowerCase().replace(/\s+/g, " ")} `;
  for (const [p, re] of PHRASE_RES) if (re.test(flat) && !found.some((f) => f.toLowerCase() === p)) found.push(p);
  return found;
}

/** Full author names of the competitors that are in the text. */
function authorNames(text: string, competitors: readonly Named[]): string[] {
  const hay = ` ${plain(text)} `;
  const found: string[] = [];
  for (const c of competitors) {
    for (const name of String(c.author || "").split(/\s*(?:,|&|\band\b)\s*/i)) {
      const n = plain(name);
      if (n.length >= 4 && n.includes(" ") && hay.includes(` ${n} `) && !found.includes(n)) found.push(n);
    }
  }
  return found;
}

/* ── js/metadata-rules.js, the same way ── */

/** Characters as Postgres char_length counts them: an emoji is one. */
export const size = (s: string) => [...s].length;

/** The phrases of a list that are in the text, any case, with or without hyphens. */
const phrasesIn = (text: string, list: readonly string[]) => { const hay = ` ${plain(text)} `; return list.filter((p) => hay.includes(` ${p} `)); };

/** "free" after one of these is still a claim ("get free recipes"), not "get-free". "100%" is a number: a claim already. */
export const FREE_CLAIM: readonly string[] = ["get", "download", "totally", "completely", "absolutely", "all"];

/** "free" after a real word ("gluten free") is doubtful. First, or after a small word, a claim word or a number, it is a claim. */
function freeUse(text: string) {
  const w = rawWords(text);
  const out = { claim: false, after: false };
  w.forEach((x, i) => {
    if (x.toLowerCase() !== "free") return;
    const before = w[i - 1] ?? "";
    if (/^\p{L}/u.test(before) && !SMALL.has(before.toLowerCase()) && !FREE_CLAIM.includes(before.toLowerCase())) out.after = true;
    else out.claim = true;
  });
  return out;
}

const isBlank = (s: string) => /^[ \t\n\r\f\v]*$/.test(s);

export const KEYWORD_RED = ["long", "html", "quotes", "sales", "time", "quality", "program"] as const;
export type KeywordRed = (typeof KEYWORD_RED)[number];

/** The red codes of a keyword, in the order of checkKeyword. */
export function keywordRed(s: string): KeywordRed[] {
  if (isBlank(s)) return [];
  const w = words(s);
  const hit: Record<KeywordRed, boolean> = {
    long: size(s) > META.keywordChars,
    html: /[<>]|&(?:#\w+|[a-z]\w*);/i.test(s),
    quotes: /["“”]/.test(s),
    sales: salesClaims(s).some((x) => x.toLowerCase() !== "free" || freeUse(s).claim) || phrasesIn(s, META_WORDS.salesMore).length > 0,
    time: phrasesIn(s, META_WORDS.time).length > 0,
    quality: phrasesIn(s, META_WORDS.quality).length > 0 || w.some((x, i) => x === "best" && !BEST_OK.has(w[i + 1])),
    program: phrasesIn(s, META_WORDS.programs).length > 0,
  };
  return KEYWORD_RED.filter((c) => hit[c]);
}

/** True when "free" is most likely "gluten-free" (amber on the screen): the phrase is kept and marked. */
export const freeWord = (s: string) => !isBlank(s) && freeUse(s).after;

/** "The Complete Study Plan: …" as ["complete", "study", "plan"]. One-word titles and words of our own title are left out. */
function bookNames(competitors: readonly Named[], ownTitle: string): string[][] {
  const own = ` ${plain(ownTitle)} `;
  return competitors
    .map((c) => words(String(c.title ?? "").split(":")[0].trim().replace(/^(?:the|a|an)\s+/i, "")))
    .filter((k) => k.length > 1 && !own.includes(` ${k.join(" ")} `));
}

/** True when a keyword names another author or their book (checkKeyword's author and book). */
export function competitorNamed(text: string, competitors: readonly Named[], ownTitle: string): boolean {
  const hay = ` ${plain(text)} `;
  return authorNames(text, competitors).length > 0 || bookNames(competitors, ownTitle).some((k) => hay.includes(` ${k.join(" ")} `));
}

/** "chair routine", "chair routines" and "Chair-Routine" have the same key. */
export const repeatKey = (s: string) => words(s).map((w) => stem(w).replace(/ie?$|y$/, "y")).join("");

/* ── Running text: the description and the new angles ── */

// As in checkDescription, each with the whole address, so that two texts can be compared.
const EMAIL = /[a-z0-9._%+-]{1,64}@[a-z0-9-]+\.[a-z]{2,}/gi;
const WEB = /(?:https?:\/\/|(?<![\p{L}\p{N}_])www\.)\S*/giu;
// corven.com and shop.corven.com (v3 stage 3, Part 3b): the same as DOMAIN in js/metadata-rules.js.
export const DOMAIN = /(?<![\p{L}\p{N}_@.-])(?:[a-z0-9-]{1,63}\.){1,10}(?:com|net|org)(?![\p{L}\p{N}_-])/giu;
const PHONES = [
  /(?<!\d)(?:\(\d{3}\) ?|\d{3}[ .-])\d{3}[ .-]\d{4}(?!\d)/g,
  /\+\d[\d ().-]{6,20}\d/g,
  /(?<![\d.,-])0\d{9,10}(?!\d)/g,
  /\b(?:call|phone|tel|telephone|mobile|whatsapp|sms|text|fax)\b[^\d\n]{0,15}\d[\d ().-]{5,20}\d/gi,
];
export const ISBN = /\bISBN(?:-1[03])?:?\s*[\dXx][\dXx -]{8,20}/gi;
const EMOJI = /\p{RI}\p{RI}|[0-9#*]\ufe0f?\u20e3|\p{Emoji_Presentation}|\p{Extended_Pictographic}\ufe0f/gu;

/** Links, email addresses and phone numbers in a text, in lower case. */
export function contactsIn(text: string): string[] {
  const noEmail = text.replace(EMAIL, " ");
  const noIsbn = text.replace(ISBN, " ");
  return [
    ...(text.match(EMAIL) ?? []), ...(noEmail.match(WEB) ?? []), ...(noEmail.match(DOMAIN) ?? []),
    ...PHONES.flatMap((re) => noIsbn.match(re) ?? []),
  ].map((x) => x.toLowerCase().replace(/[.,;:!?)\]"'”’]+$/, ""));
}
export const emojisIn = (text: string): string[] => text.match(EMOJI) ?? [];

/** How a reader sees a text: full-width letters as plain ones, invisible characters gone. For the checks only. */
export const seen = (s: string) => s.normalize("NFKC").replace(/\p{Cf}/gu, "");

/** Another author's book, written as a title ("Gentle Chair Yoga"). In plain words ("gentle chair yoga") it is the topic. */
function titlesIn(text: string, competitors: readonly Named[], ownTitle: string): string[] {
  const w = text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const low = w.map((x) => x.toLowerCase());
  return bookNames(competitors, ownTitle)
    .filter((k) => low.some((_, at) => k.every((x, j) => low[at + j] === x && (SMALL.has(x) || /^[\p{Lu}\p{N}]/u.test(w[at + j])))))
    .map((k) => k.join(" "));
}

export const FINDING_WHY = ["tag", "claim", "contact", "emoji", "name"] as const;
export type FindingWhy = (typeof FINDING_WHY)[number];
export type Finding = { why: FindingWhy; what: string };

/** What the text may not say, worst first. An empty list means it is fine. */
export function findings(text: string, competitors: readonly Named[] = [], ownTitle = ""): Finding[] {
  const t = seen(text);
  const as = (why: FindingWhy, list: string[]): Finding[] => list.map((what) => ({ why, what }));
  return [
    ...as("tag", t.match(/<[a-z!?/]/gi) ?? []),
    ...as("claim", [...salesClaims(t).map((x) => x.toLowerCase()).filter((x) => !OK_IN_TEXT.has(x)), ...phrasesIn(t, META_WORDS.salesMore)]),
    ...as("contact", contactsIn(t)),
    ...as("emoji", emojisIn(text)),
    ...as("name", [...authorNames(t, competitors), ...titlesIn(t, competitors, ownTitle)]),
  ];
}

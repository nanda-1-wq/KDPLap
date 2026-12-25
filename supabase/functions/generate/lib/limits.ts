/* generate lib: Stages, models, limits, error codes, CORS and input checks.
   Moved from lib.ts in Batch B1 without changes. lib.ts re-exports the public names. */

import { type FigureType, TYPES } from "./figures.ts";

/* ── Stages and models ───────────────────── */

export const STAGES = ["bio", "amazon_import", "brief_help", "review_insights", "positioning_help", "drift_check", "title_ideas", "competitor_import", "outline_ideas", "outline_check", "section_write", "section_improve", "part_improve", "part_draft", "section_check", "promise_check", "cover_blurb", "cover_suggest", "meta_description", "meta_shorten", "meta_keywords", "meta_categories", "aplus_words", "figure_suggest"] as const;
export type Stage = (typeof STAGES)[number];

// Model IDs from https://platform.claude.com/docs/en/models/overview (checked 2026-09-29).
// Haiku 4.5 was removed from the map: it may retire from October 15, 2026.
export const MODELS = {
  sonnet: "claude-sonnet-5-5",
} as const;

export const MODEL_FOR_STAGE: Record<Stage, string> = {
  bio: MODELS.sonnet,
  amazon_import: MODELS.sonnet,
  brief_help: MODELS.sonnet,
  review_insights: MODELS.sonnet,
  positioning_help: MODELS.sonnet,
  drift_check: MODELS.sonnet,
  title_ideas: MODELS.sonnet,
  competitor_import: MODELS.sonnet,
  outline_ideas: MODELS.sonnet,
  outline_check: MODELS.sonnet,
  section_write: MODELS.sonnet,
  section_improve: MODELS.sonnet,
  part_improve: MODELS.sonnet,
  part_draft: MODELS.sonnet,
  section_check: MODELS.sonnet,
  promise_check: MODELS.sonnet,
  cover_blurb: MODELS.sonnet,
  cover_suggest: MODELS.sonnet,
  meta_description: MODELS.sonnet,
  meta_shorten: MODELS.sonnet,
  meta_keywords: MODELS.sonnet,
  meta_categories: MODELS.sonnet,
  aplus_words: MODELS.sonnet,
  figure_suggest: MODELS.sonnet,
};

/* ── Limits ──────────────────────────────── */

// The request reader stops at the largest stage cap; each stage then checks its own.
export const BODY_BYTES: Record<Stage, number> = { bio: 2048, amazon_import: 262_144, brief_help: 2048, review_insights: 2048, positioning_help: 2048, drift_check: 2048, title_ideas: 2048, competitor_import: 262_144, outline_ideas: 2048, outline_check: 2048, section_write: 2048, section_improve: 65_536, part_improve: 65_536, part_draft: 2048, section_check: 2048, promise_check: 2048, cover_blurb: 2048, cover_suggest: 2048, meta_description: 2048, meta_shorten: 2048, meta_keywords: 2048, meta_categories: 2048, aplus_words: 2048, figure_suggest: 65_536 };
export const MAX_BODY_BYTES = Math.max(...Object.values(BODY_BYTES));
export const CALLS_PER_MINUTE = 10;
export const DEFAULT_MONTHLY_LIMIT = 2_000_000; // user_settings default (0001)
export const TIMEOUT_MS: Record<Stage, number> = { bio: 60_000, amazon_import: 120_000, brief_help: 60_000, review_insights: 120_000, positioning_help: 90_000, drift_check: 60_000, title_ideas: 90_000, competitor_import: 120_000, outline_ideas: 120_000, outline_check: 60_000, section_write: 100_000, section_improve: 120_000, part_improve: 120_000, part_draft: 60_000, section_check: 90_000, promise_check: 60_000, cover_blurb: 60_000, cover_suggest: 60_000, meta_description: 90_000, meta_shorten: 90_000, meta_keywords: 60_000, meta_categories: 60_000, aplus_words: 90_000, figure_suggest: 60_000 };
export const MAX_TOKENS: Record<Stage, number> = { bio: 600, amazon_import: 8000, brief_help: 1200, review_insights: 2000, positioning_help: 2000, drift_check: 1200, title_ideas: 3000, competitor_import: 4000, outline_ideas: 8000, outline_check: 1500, section_write: 4600, section_improve: 4800, part_improve: 4800, part_draft: 1000, section_check: 1500, promise_check: 500, cover_blurb: 800, cover_suggest: 600, meta_description: 1500, meta_shorten: 1800, meta_keywords: 800, meta_categories: 400, aplus_words: 5000, figure_suggest: 1200 };
export const MAX_BIO_CHARS = 3000; // same as the browser (js/pen-name-common.js)

// Amazon import: pasted page text and extracted books (same caps as js/topic-import.js and 0006).
export const MIN_PAGE_CHARS = 200;
export const MAX_PAGE_CHARS = 60_000;
export const MAX_BOOKS = 100;
export const MAX_TITLE_CHARS = 300;
export const MAX_AUTHOR_CHARS = 200;
export const MAX_BSR = 100_000_000;
export const MAX_REVIEWS = 10_000_000;

// Brief help: field limits (same as js/book-brief.js and migration 0007; stance
// and stand-out live in book_briefs.options) and how many of the topic's
// page-1 books go into the prompt.
export const BRIEF_MAX = { target_reader: 300, reader_problem: 1000, promise_draft: 1000, stance: 500, standout: 500 } as const;
// The "Other" book type label (same as js/book-brief.js and migration 0015).
export const MAX_TYPE_LABEL = 40;
export const MAX_PROMPT_BOOKS = 20;

// Review insights: competitor limits (same as js/book-research.js and migration 0008).
export const MAX_COMPETITORS = 10;
export const MIN_REVIEWED_BOOKS = 3;
export const MAX_REVIEW_BOX = 4000;
export const MAX_TOC = 2000;
export const MAX_INSIGHTS = 6;           // per list
export const MAX_INSIGHT_CHARS = 160;
export const COPY_MIN_CHARS = 30;
// Competitor import (one product page): reviews kept per box.
export const MAX_IMPORT_REVIEWS = 5;
export const MIN_IMPORT_REVIEW_CHARS = 10;   // a shorter "review" is a fragment, not a review        // a line this long found word for word in the reviews is dropped

// Positioning: field limits (same as js/book-positioning.js and migration 0010).
export const POSITIONING_FIELDS = ["one_sentence", "reader_promise", "lacks", "approach", "selling_points", "focus_tags"] as const;
export type PositioningField = (typeof POSITIONING_FIELDS)[number];
export const POS_TEXT_MAX = { one_sentence: 400, reader_promise: 600, approach: 1200 } as const;
export const POS_LIST_MAX = {
  lacks: { items: 6, chars: 200 },
  selling_points: { items: 8, chars: 160 },
  focus_tags: { items: 8, chars: 40 },
} as const;
export const MAX_FLAGS = 6;
export const MAX_FLAG_QUOTE = 300;
export const MAX_FLAG_WHY = 300;
export const MAX_KEPT_REASON = 200;
// Research that goes into a positioning prompt.
export const MAX_PROMPT_SOURCES = 20;
export const MAX_PROMPT_SOURCE_CHARS = 12_000;   // all source and note text together
export const MAX_SOURCE_BODY = 2000;             // same as 0008

// Title: limits (same as js/title-checks.js, js/book-title.js and migration 0011).
// KDP counts title + subtitle; we count it as the screen shows it: title + ": " + subtitle.
export const TITLE_MAX = 200;                     // title, subtitle, and the two together
export const MAX_TITLE_EXAMPLES = 3;
export const MAX_EXAMPLE_CHARS = 250;
export const MAX_TITLE_OPTIONS = 40;              // per book (0011 trigger)
export const TITLE_IDEAS_PER_CALL = 10;
export const MAX_TITLE_REASON = 300;
export const MAX_TITLE_KEYWORDS = { items: 5, chars: 60 } as const;
export const MAX_UNSOURCED = 10;

// Outline (step 05): limits (same as js/book-outline.js and migration 0016).
// 30 chapters (as the Brief's chapter count, 0001), 12 sections each; the
// Introduction and the Conclusion hold one section with their words.
export const OUTLINE_MAX = { chapters: 30, sections: 12, chapterTitle: 150, objective: 300, sectionTitle: 150, sectionWords: 10000 } as const;
// "Sections per chapter" in the Generate dialog (owner, E9).
export const SECTIONS_PER_CHAPTER = { min: 1, max: 6, default: 3 } as const;
// "Let the AI choose for each chapter" (sectionsPerChapter "auto", E12 fix batch 2, item 2).
export const AUTO_SECTIONS = { min: 2, max: 5 } as const;
// Competitor tables of contents in an outline prompt, all together (each is at most MAX_TOC).
export const MAX_PROMPT_TOC_CHARS = 12_000;
// Brief length ranges in words (same keys as js/book-brief.js and 0001; js/word-budget.js has the same numbers).
export const LENGTH_RANGES: Record<string, readonly [number, number | null]> = {
  "5-8k": [5000, 8000], "8-12k": [8000, 12000], "12-20k": [12000, 20000], "20-30k": [20000, 30000], "30k+": [30000, null],
};
// With no length in the Brief the outline aims here, and with no chapter count the AI picks 6 to 10.
export const DEFAULT_OUTLINE_WORDS = [8000, 12000] as const;
export const DEFAULT_CHAPTERS = [6, 10] as const;
// AI outline check (E9.2): findings kept per check, and their text (same as migration 0017).
export const MAX_FINDINGS = 8;
export const MAX_FINDING_WHY = 300;
export const MAX_FINDING_QUOTE = 300;
// Write (step 06, E10): one section's text, in characters (same as js/book-write.js and 0018).
export const SECTION_MAX_CHARS = 100_000;
// Generate section (E10.2, stage section_write). Owner: at most 2,000 words a call
// (max_tokens = min(4,600, ceil(aim × 2.2) + 200), MAX_TOKENS.section_write; E12 M5:
// 1.54 to 1.85 tokens a word measured in 20 runs, median 1.69), a 100 s soft
// deadline (TIMEOUT_MS.section_write).
export const WRITE = {
  wordsPerCall: 2000,      // the most one call asks for
  defaultWords: 500,       // a section with no word target
  minWords: 50,            // never ask for fewer
  moreWords: 300,          // "Write more anyway?" past the target (rule B)
  sampleChars: 1500,       // the pen name's writing sample in the prompt (answer 6)
  previousChars: 2000,     // the end of the previous section
  ownTailChars: 6000,      // the section's own text when generating the rest
  soFarChars: 9000,        // <book_so_far>: the other sections' items, nearest first (E12 M8; fix batch 2, item 11 B: was 3,000)
  soFarItemChars: 600,     // one section's item in it (headings, ends, opens, names, list items; was 300)
} as const;
// The run's timers, in milliseconds (lib/write_run.ts). The tests pass smaller ones.
/** A run is stale (taken over by the next claim, rule A) when its heartbeat is older than heartbeatMs, or it started over startedMs ago. Same values as 0020 section_run_fresh. */
export const RUN_STALE = { heartbeatMs: 20_000, startedMs: 160_000 } as const;

// Improve menu (E10.3, stage section_improve, not streamed). The selected
// passage: 3 to 1,500 words (Expand 1,000, owner decision 10), at most 15,000
// characters; about 300 words of context on each side, at most 2,500
// characters; a Custom instruction of 1 to 300 characters; the output at most
// 25,000 characters. Same numbers as 0021 (and js/ in Part 2).
export const IMPROVE_ACTIONS = ["edit_format", "improve", "expand", "shorten", "humanize", "custom"] as const;
export type ImproveAction = (typeof IMPROVE_ACTIONS)[number];
export const IMPROVE = {
  minWords: 3,
  maxWords: 1500,
  expandMaxWords: 1000,
  selectionChars: 15_000,
  contextChars: 2500,
  instructionChars: 300,
  outputChars: 25_000,
  maxNames: 5,             // new names shown in the notes
} as const;
// max_tokens = min(MAX_TOKENS.section_improve, ceil(words × factor × 1.9) + 200):
// the factor is the most the action may grow the passage, with a margin; 1.9
// tokens a word (E12 M5: Improve output measured 1.76 with its JSON). The cap
// 4,800 fits Custom at 1,500 words (4,760) and Expand at 1,000 (4,380), not
// Expand at 1,500 (owner decision 10 keeps its 1,000-word limit).
export const IMPROVE_GROWTH: Record<ImproveAction, number> = {
  edit_format: 1.15, improve: 1.15, humanize: 1.15, shorten: 0.85, custom: 1.6, expand: 2.2,
};

// Improve on book parts (E17 Part 6, stage part_improve, not streamed): the same
// actions, words, characters and max_tokens as section_improve. Only the text
// parts that are the author's own words: never the epigraph (a quote), the
// review request page (fixed text) or Also by (a list). Same kinds as 0035
// book_parts and its part_no_improve guard (tests/limits-parity.test.js).
export const PART_KINDS = ["dedication", "epigraph", "foreword", "preface", "acknowledgments", "about_author", "review_request", "also_by"] as const;
export type PartKind = (typeof PART_KINDS)[number];
export const PART_IMPROVE_KINDS = ["dedication", "foreword", "preface", "acknowledgments", "about_author"] as const satisfies readonly PartKind[];
export const partCanImprove = (kind: string) => (PART_IMPROVE_KINDS as readonly string[]).includes(kind);

// A first draft for an empty book part (E18, stage part_draft, not streamed).
// Only these three kinds: the same list as the 0036 part_suggestions_guard
// (part_no_draft) and apply_part_draft (tests/limits-parity.test.js).
export const PART_DRAFT_KINDS = ["preface", "dedication", "acknowledgments"] as const satisfies readonly PartKind[];
export const partCanDraft = (kind: string) => (PART_DRAFT_KINDS as readonly string[]).includes(kind);

// AI check of one section (E10.4, stage section_check, not streamed). The
// saved current version: 50 to 6,000 words (md_word_count rule). At most 8
// findings, a message and a quote of at most 300 characters each, at most 2
// objective gaps with an empty quote (owner decision 1). Same numbers as 0022
// (and js/ in Part 2).
export const CHECK_TYPES = ["objective", "voice", "drift"] as const;
export type CheckType = (typeof CHECK_TYPES)[number];
export const CHECK = {
  minWords: 50,
  maxWords: 6000,
  maxFindings: 8,
  maxGaps: 2,              // objective findings with an empty quote
  messageChars: 300,
  quoteChars: 300,
} as const;

// Promise check of one chapter (E14.5, stage promise_check, not streamed). The
// chapter's saved text, its sections joined: 50 to 6,000 words (md_word_count
// rule). A reason and a quote of at most 300 characters each. Same numbers as
// 0028 and js/qc-promise-key.js LIMITS (tests/limits-parity.test.js).
export const PROMISE_VERDICTS = ["keeps", "drifts"] as const;
export type PromiseVerdict = (typeof PROMISE_VERDICTS)[number];
export const PROMISE = {
  minWords: 50,
  maxWords: 6000,
  reasonChars: 300,
  quoteChars: 300,
} as const;

// The back cover blurb (stage cover_blurb v2, generate v28, E16 Part 8, plan §3; not
// streamed). The writer picks a length and a tone, and whether the blurb ends with one
// line about the author from the pen name's bio. The prompt asks for the length's words
// (about 80, 130 or 180, with the range below). Our code keeps a blurb of 1 to 1,500
// characters (0029 cover_blurbs.body), the author line included, so every reply can be
// saved; the bio goes in the prompt cut at a word to bioChars. No headline (v27 had one).
// The browser's own copies: js/cover/blurb.js LENGTHS, TONES and MAX_CHARS
// (tests/limits-parity.test.js holds them equal).
export const COVER_LENGTHS = ["short", "medium", "long"] as const;
export type CoverLength = (typeof COVER_LENGTHS)[number];
export const COVER_TONES = ["warm", "direct", "expert"] as const;
export type CoverTone = (typeof COVER_TONES)[number];
export const COVER = {
  words: {
    short: { target: 80, min: 70, max: 90 },
    medium: { target: 130, min: 115, max: 145 },
    long: { target: 180, min: 160, max: 200 },
  },
  authorLineWords: 30,
  bioChars: 1500,
  blurbChars: 1500,
} as const;

// The AI cover suggestion (stage cover_suggest, E20 Part 1, plan §1 and §3; not streamed).
// One call returns up to listMax ideas; our code keeps the first `ideas` valid ones, each
// with a different layout (F1). Each call offers offerLayouts of the layouts and every palette, in a
// random order (Part 3b F2). An idea is a recipe from these fixed lists only: a ready
// layout (blank is not one), a palette name, a title font. Stack and bold take a break
// (words in the big title, 1 to min(maxBreak, title words)) and only a Condensed font (F2);
// picfull, picband and arch take a picture idea (2 to 6 plain lower case words, at most
// pictureChars). The fonts are the 20 proven in js/cover/font-catalog.js (plan §3); the
// browser's own copies (js/cover/layouts.js KEYS, js/cover/palettes.js PALETTES, and in
// Part 2 js/cover/suggest.js FONTS) are held equal by tests/limits-parity.test.js.
const SUGGEST_FONT_GROUPS = [
  ["Serif", ["Source Serif 4", "EB Garamond", "Lora", "Playfair Display", "Merriweather", "Libre Baskerville", "Crimson Pro", "DM Serif Display"]],
  ["Slab", ["Roboto Slab", "Zilla Slab"]],
  ["Sans", ["IBM Plex Sans", "Inter", "Montserrat", "Poppins", "Work Sans", "Libre Franklin"]],
  ["Condensed", ["Bebas Neue", "Anton", "Oswald", "Barlow Condensed"]],
] as const;
export const SUGGEST = {
  layouts: ["band", "center", "stack", "corner", "picfull", "picband", "framed", "arch", "circle", "stripes", "ribbon", "bold"],
  palettes: ["Navy and coral", "Forest", "Plum", "Teal", "Brick", "Charcoal"],
  /** The title fonts by group, in the prompt's order (one line per group). */
  fontGroups: SUGGEST_FONT_GROUPS,
  fonts: SUGGEST_FONT_GROUPS.flatMap(([, f]) => f),
  breakLayouts: ["stack", "bold"],
  photoLayouts: ["picfull", "picband", "arch"],
  /** The only fonts stack and bold take (F2, owner Dec 6). */
  condensed: SUGGEST_FONT_GROUPS[3][1],
  maxBreak: 4,
  pictureChars: 60,
  pictureWords: [2, 8],   // Part 5b b (Dec 7): Sonnet's photo phrases run 7 to 8 words; pictureChars still bounds the text
  ideas: 3,
  listMax: 5,
  /** Each call offers this many of the layouts, picked at random on the server (E20 Part 3b F2: Try again varies). */
  offerLayouts: 6,
} as const;

// 10 Metadata (v3 stage 1, Part 3): the 4 stages meta_description, meta_shorten, meta_keywords and
// meta_categories. keywordChars, keywords, descriptionChars, descriptionDbChars and categories are the numbers
// of js/metadata-rules.js LIMITS and migration 0042 (tests/limits-parity.test.js reads all three).
export const META = {
  keywordChars: 50,
  keywords: 7,
  descriptionChars: 4000,      // KDP's limit, the HTML tags counted: meta_shorten never returns more
  descriptionDbChars: 12_000,  // what 0042 takes: a draft never passes it
  categories: 3,
  shortenAim: 3500,            // what the prompt asks for, so that the tags still fit
  blocks: 40,                  // the most blocks of one reply
  angles: 3,
  angleChars: 160,
  suggestions: 10,             // keyword phrases kept
  suggestionsMax: 20,          // the longest list read
  categoryWords: [3, 6],       // search words kept, the fewest and the most
  categoryWordsMax: 12,        // the longest list read
  categoryWordChars: 40,
  categoryWordWords: 5,
} as const;

// The word lists of the keyword rules: the same as js/title-checks.js (small, salesWords, salesPhrases) and
// js/metadata-rules.js KEYWORD_LISTS (the others), held equal by tests/limits-parity.test.js.
export const META_WORDS = {
  small: ("a an and are as at be by for from how in into is it its of on or our the to up "
    + "with you your yours my me we what why when who over after before without").split(" "),
  salesWords: ["free", "bonus", "bestseller", "bestsellers", "bestselling", "best-seller", "best-sellers", "best-selling",
    "sale", "discount", "discounted", "cheap", "cheapest", "#1", "top-rated", "award-winning"],
  salesPhrases: ["best seller", "best selling", "number one", "no. 1", "no 1", "top rated", "limited time", "award winning", "on sale", "special offer"],
  salesMore: ["best sellers", "sales rank", "amazon rank", "number 1", "hot new release"],
  time: ["available now", "new release", "new releases", "just released", "out now", "coming soon", "today only",
    "order now", "buy now", "order today", "buy today", "pre order", "latest edition"],
  quality: ["must read", "must have", "highest quality", "top quality", "highly rated", "highly recommended", "greatest ever"],
  bestOk: ["practice", "practices", "friend", "friends", "man", "self", "interest", "interests", "seller", "sellers", "selling"],
  programs: ["kindle unlimited", "kindle select", "kdp select", "kindle direct publishing", "kdp", "kindle vella", "kindle countdown",
    "kindle owners lending library", "great on kindle", "prime reading", "amazon prime", "amazon charts"],
  /** Server only: sales words that are honest in a sentence ("feel free to rest", "no cheap tricks"), so a description keeps them. */
  okInText: ["free", "bonus", "cheap", "cheapest", "sale"],
} as const;

// A+ Content (v3 stage 3, Part 3): the stage aplus_words writes the short texts of the 5 pictures.
// alt is KDP's limit, as js/aplus-rules.js LIMITS.alt. briefFields: "the Brief is done", as REQUIRED of
// js/book-brief.js (tests/limits-parity.test.js). The new angles use META.angles and META.angleChars.
export const APLUS = {
  roles: ["promise", "method", "benefits", "inside", "change"],
  briefFields: ["topic_text", "target_reader", "reader_problem"],
  headline: 60,
  line: 90,
  itemTitle: 40,
  itemLine: 60,
  alt: 100,
  prompt: 600,
  methodItems: 3,
  benefitItems: 4,
  insideItems: 4,
  minRoles: 3,      // fewer usable roles: ai_bad_shape, not counted
  minChapters: 3,
  rawChars: 4000,   // a longer field is not read
} as const;

// Create image (v4 Part 4, stage figure_suggest, not streamed): the passage is at least 2 sentences and at most
// 1,500 words. The characters of the passage, before and after are IMPROVE's. The author picks a type; "auto"
// (the AI picks) is for diagrams only (design 100). The limits of the figure itself are in lib/figures.ts.
export const FIGURE = { minSentences: 2, maxWords: 1500 } as const;
export type FigureFamily = keyof typeof TYPES;
export type FigureChoice = FigureType | "auto";

export const WRITE_TIMING = {
  beatMs: 1000,            // heartbeat, crash copy, stop check
  flushMs: 150,            // text to the browser in batches
  pingMs: 10_000,          // an SSE comment when nothing else was sent
  firstTextMs: 30_000,     // no first text: an AI failure
  idleMs: 30_000,          // no event from the AI: an AI failure
  softDeadlineMs: 100_000, // from the request start: stop and save (owner)
  saveRetryMs: [250, 1000] as readonly number[],
} as const;

/* ── Error codes (the UI maps these to messages) ── */

export const ERROR_STATUS = {
  bad_request: 400,
  unauthorized: 401,
  not_found: 404,
  method_not_allowed: 405,
  not_enough_facts: 422,
  not_amazon_page: 422,
  not_product_page: 422,
  not_enough_books: 422,
  nothing_to_check: 422,
  nothing_to_shorten: 422, // meta_shorten: the saved description is empty or not over META.descriptionChars
  positioning_locked: 409,
  positioning_changed: 409,
  positioning_not_locked: 409,
  options_full: 409,
  has_writing: 409,
  outline_not_approved: 409,
  version_conflict: 409,
  unsaved_draft: 409,
  run_in_progress: 409,
  target_reached: 422,
  section_too_long: 422,
  selection_too_short: 422,
  selection_too_long: 422,
  selection_not_in_text: 409,
  selection_has_figure: 422, // figure_suggest (v4): a figure is not made from a figure; section_improve and part_improve: Accept would lose it
  part_no_improve: 422,
  part_no_draft: 422,      // part_draft (E18): not the preface, dedication or acknowledgments
  part_off: 422,           // part_draft (E18), part_improve (G3 K7): the part is turned off
  part_not_empty: 409,     // part_draft (E18): the part has text (current version or draft)
  check_too_short: 422,
  check_too_long: 422,
  monthly_limit: 429,
  rate_limited: 429,
  server_error: 500,
  ai_unavailable: 502,
  ai_stopped: 502,
  ai_declined: 502,
  ai_new_facts: 502,       // part_improve: About the author added a fact (E17 Part 6), or a blank changed (E18 C4); part_draft: a name or number (E18)
  ai_bad_shape: 502,       // part_draft, cover_suggest, promise_check (G3 K6), the 4 meta_ stages, aplus_words, figure_suggest: the reply has the wrong form (N3)
} as const;
export type ErrorCode = keyof typeof ERROR_STATUS;

/* ── CORS ────────────────────────────────── */

// E18: the github.io origin is gone (the site is nicheink.com). A rollback to
// github.io also needs a generate redeploy with that origin back (plan R6).
export const ALLOWED_ORIGINS = [
  "https://nicheink.com",
  "https://www.nicheink.com",
  "http://127.0.0.1:5500",
  "http://localhost:5500",
  "http://127.0.0.1:5501",
  "http://localhost:5501",
];

/** CORS headers. Allow-Origin is set only for an allowed origin. */
export function corsHeaders(origin: string | null): Record<string, string> {
  const h: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
  if (origin && ALLOWED_ORIGINS.includes(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

/* ── Input ───────────────────────────────── */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type GenerateInput =
  | { stage: "bio"; penNameId: string }
  | { stage: "amazon_import"; topicId: string; text: string }
  | { stage: "brief_help"; bookId: string }
  | { stage: "review_insights"; bookId: string }
  | { stage: "positioning_help"; bookId: string; field: PositioningField | null }
  | { stage: "drift_check"; bookId: string }
  | { stage: "title_ideas"; bookId: string }
  | { stage: "competitor_import"; bookId: string; text: string }
  | { stage: "outline_ideas"; bookId: string; sectionsPerChapter: number | "auto" }
  | { stage: "outline_check"; bookId: string }
  | { stage: "section_write"; bookId: string; sectionId: string; baseVersionId: string | null; more: boolean }
  | { stage: "section_check"; bookId: string; sectionId: string; baseVersionId: string }
  | { stage: "promise_check"; bookId: string; chapterId: string }
  | { stage: "cover_blurb"; bookId: string; length: CoverLength; tone: CoverTone; authorLine: boolean }
  | { stage: "part_draft"; bookId: string; partId: string }
  | { stage: "cover_suggest"; bookId: string }
  | { stage: "meta_description"; bookId: string }
  | { stage: "meta_shorten"; bookId: string }
  | { stage: "meta_keywords"; bookId: string }
  | { stage: "meta_categories"; bookId: string }
  | { stage: "aplus_words"; bookId: string }
  | {
    stage: "figure_suggest"; bookId: string; sectionId: string; selection: string; before: string; after: string;
    family: FigureFamily; type: FigureChoice;
  }
  | {
    stage: "section_improve"; bookId: string; sectionId: string; baseVersionId: string | null; action: ImproveAction;
    selection: string; before: string; after: string; instruction: string | null;
  }
  | {
    stage: "part_improve"; bookId: string; partId: string; baseVersionId: string | null; action: ImproveAction;
    selection: string; before: string; after: string; instruction: string | null;
  };

const sameKeys = (o: Record<string, unknown>, want: string[]) =>
  JSON.stringify(Object.keys(o).sort()) === JSON.stringify([...want].sort());

/**
 * Parse and check the raw body. Each stage takes exactly its own keys:
 *   bio:           { stage, penNameId }            at most 2 KB
 *   amazon_import: { stage, topicId, text }        at most 256 KB, text 200 to 60,000 characters
 *   brief_help:    { stage, bookId }               at most 2 KB
 *   review_insights: { stage, bookId }             at most 2 KB
 *   positioning_help: { stage, bookId } or { stage, bookId, field }   at most 2 KB
 *                    (field = one of POSITIONING_FIELDS: redraft one card)
 *   drift_check:     { stage, bookId }             at most 2 KB
 *   title_ideas:     { stage, bookId }             at most 2 KB
 *   competitor_import: { stage, bookId, text }     at most 256 KB, text 200 to 60,000 characters
 *   outline_ideas:   { stage, bookId, sectionsPerChapter }   at most 2 KB, a whole number from 1 to 6,
 *                    or "auto" (the AI gives each chapter AUTO_SECTIONS)
 *   outline_check:   { stage, bookId }             at most 2 KB
 *   section_write:   { stage, bookId, sectionId, baseVersionId (uuid or null) [, more: true] }   at most 2 KB
 *   section_improve: { stage, bookId, sectionId, baseVersionId (uuid or null), action, selection, before, after
 *                      [, instruction (only and always for action "custom")] }   at most 64 KB;
 *                    selection 1 to 15,000 characters, before and after 0 to 2,500,
 *                    instruction 1 to 300 after trim (sent trimmed)
 *   part_improve:    the same, with partId in place of sectionId (E17 Part 6)
 *   section_check:   { stage, bookId, sectionId, baseVersionId (uuid, never null) }   at most 2 KB
 *   promise_check:   { stage, bookId, chapterId }   at most 2 KB
 *   cover_blurb:     { stage, bookId, length, tone, authorLine }   at most 2 KB; length one of
 *                    COVER_LENGTHS, tone one of COVER_TONES, authorLine true or false (v28)
 *   part_draft:      { stage, bookId, partId }      at most 2 KB (E18; nothing else: the server reads the rest)
 *   cover_suggest:   { stage, bookId }              at most 2 KB (E20; the server reads the book and its Positioning)
 *   meta_description, meta_shorten, meta_keywords, meta_categories, aplus_words:
 *                    { stage, bookId }              at most 2 KB (v3 stage 1; no text and no limit is taken from the request)
 *   figure_suggest:  { stage, bookId, sectionId, selection, before, after, family, type }   at most 64 KB (v4);
 *                    the three texts as section_improve; family "diagram" or "infographic", type one of that
 *                    family (TYPES, lib/figures.ts) or, for a diagram, "auto". No version: nothing is saved
 * Anything else is null.
 */
export function parseInput(raw: string): GenerateInput | null {
  const bytes = new TextEncoder().encode(raw).length;
  if (bytes > MAX_BODY_BYTES) return null;
  let j: unknown;
  try { j = JSON.parse(raw); } catch { return null; }
  if (!j || typeof j !== "object" || Array.isArray(j)) return null;
  const o = j as Record<string, unknown>;
  if (typeof o.stage !== "string" || !(STAGES as readonly string[]).includes(o.stage)) return null;
  const stage = o.stage as Stage;
  if (bytes > BODY_BYTES[stage]) return null;

  if (stage === "bio") {
    if (!sameKeys(o, ["stage", "penNameId"])) return null;
    if (typeof o.penNameId !== "string" || !UUID_RE.test(o.penNameId)) return null;
    return { stage, penNameId: o.penNameId.toLowerCase() };
  }

  if (stage === "positioning_help") {
    const hasField = "field" in o;
    if (!sameKeys(o, hasField ? ["stage", "bookId", "field"] : ["stage", "bookId"])) return null;
    if (typeof o.bookId !== "string" || !UUID_RE.test(o.bookId)) return null;
    if (hasField && (typeof o.field !== "string" || !(POSITIONING_FIELDS as readonly string[]).includes(o.field))) return null;
    return { stage, bookId: o.bookId.toLowerCase(), field: hasField ? o.field as PositioningField : null };
  }

  if (stage === "outline_ideas") {
    if (!sameKeys(o, ["stage", "bookId", "sectionsPerChapter"])) return null;
    if (typeof o.bookId !== "string" || !UUID_RE.test(o.bookId)) return null;
    const n = o.sectionsPerChapter;
    if (n === "auto") return { stage, bookId: o.bookId.toLowerCase(), sectionsPerChapter: n };
    if (typeof n !== "number" || !Number.isInteger(n) || n < SECTIONS_PER_CHAPTER.min || n > SECTIONS_PER_CHAPTER.max) return null;
    return { stage, bookId: o.bookId.toLowerCase(), sectionsPerChapter: n };
  }

  if (stage === "section_write") {
    // { stage, bookId, sectionId, baseVersionId: uuid | null [, more: true] }
    const hasMore = "more" in o;
    if (!sameKeys(o, hasMore ? ["stage", "bookId", "sectionId", "baseVersionId", "more"] : ["stage", "bookId", "sectionId", "baseVersionId"])) return null;
    if (typeof o.bookId !== "string" || !UUID_RE.test(o.bookId)) return null;
    if (typeof o.sectionId !== "string" || !UUID_RE.test(o.sectionId)) return null;
    if (o.baseVersionId !== null && (typeof o.baseVersionId !== "string" || !UUID_RE.test(o.baseVersionId))) return null;
    if (hasMore && o.more !== true) return null;
    return { stage, bookId: o.bookId.toLowerCase(), sectionId: o.sectionId.toLowerCase(), baseVersionId: o.baseVersionId === null ? null : o.baseVersionId.toLowerCase(), more: hasMore };
  }

  if (stage === "section_check") {
    if (!sameKeys(o, ["stage", "bookId", "sectionId", "baseVersionId"])) return null;
    for (const k of ["bookId", "sectionId", "baseVersionId"] as const) {
      if (typeof o[k] !== "string" || !UUID_RE.test(o[k] as string)) return null;
    }
    return { stage, bookId: (o.bookId as string).toLowerCase(), sectionId: (o.sectionId as string).toLowerCase(), baseVersionId: (o.baseVersionId as string).toLowerCase() };
  }

  if (stage === "promise_check") {
    if (!sameKeys(o, ["stage", "bookId", "chapterId"])) return null;
    for (const k of ["bookId", "chapterId"] as const) {
      if (typeof o[k] !== "string" || !UUID_RE.test(o[k] as string)) return null;
    }
    return { stage, bookId: (o.bookId as string).toLowerCase(), chapterId: (o.chapterId as string).toLowerCase() };
  }

  if (stage === "section_improve" || stage === "part_improve") {
    // One reader for both: a section or a book part (E17 Part 6), the same keys and limits.
    const idKey = stage === "part_improve" ? "partId" : "sectionId";
    const custom = o.action === "custom";
    const keys = ["stage", "bookId", idKey, "baseVersionId", "action", "selection", "before", "after"];
    if (!sameKeys(o, custom ? [...keys, "instruction"] : keys)) return null;
    if (typeof o.bookId !== "string" || !UUID_RE.test(o.bookId)) return null;
    const id = o[idKey];
    if (typeof id !== "string" || !UUID_RE.test(id)) return null;
    if (o.baseVersionId !== null && (typeof o.baseVersionId !== "string" || !UUID_RE.test(o.baseVersionId))) return null;
    if (typeof o.action !== "string" || !(IMPROVE_ACTIONS as readonly string[]).includes(o.action)) return null;
    if (typeof o.selection !== "string" || o.selection.length < 1 || o.selection.length > IMPROVE.selectionChars) return null;
    for (const k of ["before", "after"] as const) {
      if (typeof o[k] !== "string" || (o[k] as string).length > IMPROVE.contextChars) return null;
    }
    let instruction: string | null = null;
    if (custom) {
      if (typeof o.instruction !== "string") return null;
      instruction = o.instruction.trim();
      if (instruction.length < 1 || instruction.length > IMPROVE.instructionChars) return null;
    }
    const common = {
      bookId: o.bookId.toLowerCase(), baseVersionId: o.baseVersionId === null ? null : o.baseVersionId.toLowerCase(),
      action: o.action as ImproveAction, selection: o.selection, before: o.before as string, after: o.after as string, instruction,
    };
    return stage === "part_improve" ? { stage, partId: id.toLowerCase(), ...common } : { stage, sectionId: id.toLowerCase(), ...common };
  }

  if (stage === "figure_suggest") {
    if (!sameKeys(o, ["stage", "bookId", "sectionId", "selection", "before", "after", "family", "type"])) return null;
    for (const k of ["bookId", "sectionId"] as const) {
      if (typeof o[k] !== "string" || !UUID_RE.test(o[k] as string)) return null;
    }
    if (typeof o.selection !== "string" || o.selection.length < 1 || o.selection.length > IMPROVE.selectionChars) return null;
    for (const k of ["before", "after"] as const) {
      if (typeof o[k] !== "string" || (o[k] as string).length > IMPROVE.contextChars) return null;
    }
    if (o.family !== "diagram" && o.family !== "infographic") return null;
    if (typeof o.type !== "string") return null;
    if (!(TYPES[o.family] as readonly string[]).includes(o.type) && !(o.family === "diagram" && o.type === "auto")) return null;
    return {
      stage, bookId: (o.bookId as string).toLowerCase(), sectionId: (o.sectionId as string).toLowerCase(),
      selection: o.selection, before: o.before as string, after: o.after as string, family: o.family, type: o.type as FigureChoice,
    };
  }

  if (stage === "part_draft") {
    if (!sameKeys(o, ["stage", "bookId", "partId"])) return null;
    for (const k of ["bookId", "partId"] as const) {
      if (typeof o[k] !== "string" || !UUID_RE.test(o[k] as string)) return null;
    }
    return { stage, bookId: (o.bookId as string).toLowerCase(), partId: (o.partId as string).toLowerCase() };
  }

  if (stage === "cover_blurb") {
    if (!sameKeys(o, ["stage", "bookId", "length", "tone", "authorLine"])) return null;
    if (typeof o.bookId !== "string" || !UUID_RE.test(o.bookId)) return null;
    if (typeof o.length !== "string" || !(COVER_LENGTHS as readonly string[]).includes(o.length)) return null;
    if (typeof o.tone !== "string" || !(COVER_TONES as readonly string[]).includes(o.tone)) return null;
    if (typeof o.authorLine !== "boolean") return null;
    return { stage, bookId: o.bookId.toLowerCase(), length: o.length as CoverLength, tone: o.tone as CoverTone, authorLine: o.authorLine };
  }

  if (
    stage === "brief_help" || stage === "review_insights" || stage === "drift_check" || stage === "title_ideas" || stage === "outline_check" || stage === "cover_suggest"
    || stage === "meta_description" || stage === "meta_shorten" || stage === "meta_keywords" || stage === "meta_categories"
    || stage === "aplus_words"
  ) {
    if (!sameKeys(o, ["stage", "bookId"])) return null;
    if (typeof o.bookId !== "string" || !UUID_RE.test(o.bookId)) return null;
    return { stage, bookId: o.bookId.toLowerCase() };
  }

  // amazon_import (a topic's search page) and competitor_import (one book's page): pasted text.
  const idKey = stage === "competitor_import" ? "bookId" : "topicId";
  if (!sameKeys(o, ["stage", idKey, "text"])) return null;
  const id = o[idKey];
  if (typeof id !== "string" || !UUID_RE.test(id)) return null;
  if (typeof o.text !== "string") return null;
  const len = o.text.trim().length;
  if (len < MIN_PAGE_CHARS || o.text.length > MAX_PAGE_CHARS) return null;
  return stage === "competitor_import"
    ? { stage, bookId: id.toLowerCase(), text: o.text }
    : { stage, topicId: id.toLowerCase(), text: o.text };
}

/* ── Limits ──────────────────────────────── */

/** The 1st of the month, 00:00 UTC, as ISO. */
export function monthStartUtc(now: Date): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

/**
 * A limit code when the call must not run, or null. Monthly is checked first.
 * reserve: the most this call can use (every stage since G3 P7: section_write,
 * section_improve and section_check their own, the others callReserve) plus the
 * reserves of the user's running Generate runs; the month may not pass the
 * limit with it.
 */
export function limitError(u: { monthTokens: number; monthlyLimit: number; callsLastMinute: number; reserve?: number }): ErrorCode | null {
  if (u.monthTokens >= u.monthlyLimit) return "monthly_limit";
  if ((u.reserve ?? 0) > 0 && u.monthTokens + (u.reserve ?? 0) > u.monthlyLimit) return "monthly_limit";
  if (u.callsLastMinute >= CALLS_PER_MINUTE) return "rate_limited";
  return null;
}

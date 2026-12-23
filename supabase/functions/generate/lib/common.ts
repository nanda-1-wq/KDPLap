/* generate lib: Small helpers shared by the stages: text, prompt data, reply reading.
   Moved from lib.ts in Batch B1 without changes. lib.ts re-exports the public names. */

import { type PageBook } from "./amazon_import.ts";
import { type BriefSuggestions } from "./brief_help.ts";
import { type ImportedCompetitor } from "./competitor_import.ts";
import { type OutlineDraft } from "./outline_ideas.ts";
import { type OutlineFinding } from "./outline_check.ts";
import { type DriftFlag } from "./drift_check.ts";
import { type ErrorCode, MAX_TYPE_LABEL, type PositioningField } from "./limits.ts";
import { type PositioningSuggestions } from "./positioning_help.ts";
import { type Insights } from "./review_insights.ts";
import { type TitleIdea } from "./title_ideas.ts";
import { type ImproveResult } from "./section_improve.ts";
import { type SectionCheckResult } from "./section_check.ts";
import { type PromiseResult } from "./promise_check.ts";
import { type CoverBlurbResult } from "./cover_blurb.ts";
import { type CoverIdea } from "./cover_suggest.ts";
import { type PartDraftResult } from "./part_draft.ts";
import { type MetaDescription, type MetaKeyword } from "./metadata_ai.ts";
import { type AplusWords } from "./aplus_ai.ts";
import { type FigureSuggestion } from "./figure_suggest.ts";

const TONES: Record<string, string> = {
  warm: "Warm", encouraging: "Encouraging", practical: "Practical",
  direct: "Direct", humorous: "Humorous", formal: "Formal",
};
const READING: Record<string, string> = { beginner: "Beginner", general: "General", advanced: "Advanced" };
const SENTENCES: Record<string, string> = { short: "Short and simple", mixed: "Mixed", long: "Long and detailed" };

export const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
export const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {});


/** Voice as labels. Unknown values are left out. The writing sample is not sent (cost). */
export function readVoice(raw: unknown) {
  const j = obj(raw);
  const tones = Array.isArray(j.tones) ? j.tones.filter((t) => typeof t === "string" && TONES[t]).map((t) => TONES[t as string]) : [];
  const pick = (map: Record<string, string>, v: unknown) => (typeof v === "string" && map[v]) || "";
  return { tones: [...new Set(tones)], reading_level: pick(READING, j.reading_level), sentences: pick(SENTENCES, j.sentences) };
}

/** User text goes inside XML tags. Angle brackets are escaped so it can't close a tag. */
export function asData(s: string): string {
  const t = s.trim();
  return t ? t.replace(/</g, "&lt;").replace(/>/g, "&gt;") : "(not given)";
}

// Same keys and words as js/book-brief.js and migration 0015 ("other" is the
// author's own label, see bookTypeText). Unknown values are left out.
export const BOOK_TYPES: Record<string, string> = {
  beginner_guide: "Beginner guide", how_to: "How-to guide", workbook: "Workbook",
  self_help: "Self-help", cookbook: "Cookbook", health_wellness: "Health and wellness guide",
  business_money: "Business and money guide", parenting_family: "Parenting and family guide",
  hobby_craft: "Hobby and craft guide", reference: "Reference guide", memoir: "Memoir or personal story",
};

/**
 * The book type as prompt text: the list words, or for "other" the author's
 * label as one line (at most 40 characters). '' when unknown or empty.
 * Callers put it through asData like every other field.
 */
export function bookTypeText(type: string | null | undefined, label: string | null | undefined): string {
  if (type === "other") return oneLine(label, MAX_TYPE_LABEL);
  return type && Object.hasOwn(BOOK_TYPES, type) ? BOOK_TYPES[type] : "";
}

export const STRING_LIST = { type: "array", items: { type: "string" } };

export type Outcome = {
  status: "ok" | "failed" | "stopped";
  counted: boolean;
  inputTokens: number;
  outputTokens: number;
  code: ErrorCode | null;   // null = success
  bio?: string;
  missing?: string;
  books?: PageBook[];
  suggestions?: BriefSuggestions;
  insights?: Insights;
  positioning?: PositioningSuggestions;
  unsourced?: Partial<Record<PositioningField | keyof BriefSuggestions, string[]>>;
  flags?: DriftFlag[];
  titles?: TitleIdea[];
  competitor?: ImportedCompetitor;
  outline?: OutlineDraft;
  rescaled?: boolean;   // outline_ideas: the words were scaled to the target
  findings?: OutlineFinding[];   // outline_check
  improve?: ImproveResult;       // section_improve (E10.3)
  check?: SectionCheckResult;    // section_check (E10.4)
  promise?: PromiseResult;       // promise_check (E14.5)
  coverBlurb?: CoverBlurbResult; // cover_blurb (E15 Part 5)
  coverSuggest?: CoverIdea[];    // cover_suggest (E20 Part 1)
  draft?: PartDraftResult;       // part_draft (E18)
  metaDescription?: MetaDescription;   // meta_description, meta_shorten (v3 stage 1)
  metaKeywords?: MetaKeyword[];        // meta_keywords
  metaCategories?: string[];           // meta_categories
  aplusWords?: AplusWords;             // aplus_words (v3 stage 3)
  figureSuggest?: FigureSuggestion;    // figure_suggest (v4)
};


const tokens = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : 0);

/**
 * The provider's reply as parsed JSON, or a failed/stopped Outcome.
 * Failed and stopped calls are not counted (CLAUDE.md §5).
 */
export function readReply(httpOk: boolean, body: unknown): { base: Pick<Outcome, "inputTokens" | "outputTokens">; out?: Record<string, unknown>; fail?: Outcome } {
  const b = obj(body);
  const usage = obj(b.usage);
  const base = { inputTokens: tokens(usage.input_tokens), outputTokens: tokens(usage.output_tokens) };
  const failed = (code: ErrorCode): Outcome => ({ ...base, status: "failed", counted: false, code });

  if (!httpOk) return { base, fail: failed("ai_unavailable") };
  if (b.stop_reason === "refusal") return { base, fail: failed("ai_declined") };
  if (b.stop_reason === "max_tokens") return { base, fail: { ...base, status: "stopped", counted: false, code: "ai_stopped" } };
  if (b.stop_reason !== "end_turn") return { base, fail: failed("ai_unavailable") };

  const content = Array.isArray(b.content) ? b.content : [];
  const text = content.map(obj).filter((c) => c.type === "text").map((c) => str(c.text)).join("");
  try { return { base, out: obj(JSON.parse(text)) }; } catch { return { base, fail: failed("ai_unavailable") }; }
}

export const oneLine = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max).trim() : "");

/** Cut to max characters at a word boundary. */
export function cutWords(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1);
  const at = cut.lastIndexOf(" ");
  return (at > max / 2 ? cut.slice(0, at) : s.slice(0, max)).replace(/[\s,;:.-]+$/, "");
}

/** One line, no em or en dashes used as punctuation (UI style rule). */
export const cleanLine = (v: unknown) => oneLine(v, Infinity).replace(/\s+[—–]\s+|—/g, ", ");

// The number rule (numbersIn, withoutFigures, unsourcedNumbers) moved to lib/numbers.ts in E12 step 2.

/**
 * A list from the model: one line each, no repeats (any case), capped.
 * Lines over the limit are cut at a word; a tag over the limit is dropped.
 */
export function cleanList(raw: unknown, max: { items: number; chars: number }, dropLong = false): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of Array.isArray(raw) ? raw : []) {
    if (out.length >= max.items) break;
    const line = cleanLine(item);
    if (dropLong && line.length > max.chars) continue;
    const t = cutWords(line, max.chars);
    const key = t.toLowerCase();
    if (!t || seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

export function wordCount(s: string): number {
  const t = s.trim();
  return t ? t.split(/\s+/).length : 0;
}

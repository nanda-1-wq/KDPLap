/* generate lib: figure_suggest (v4 Create image, Part 4): the words of one figure
   from one selected passage in 06 Write. One call, not streamed. The AI writes
   labels, a caption and an alt text; our program draws. Nothing is saved but the
   ai_usage row: the browser shows the figure, and the author inserts it (Part 5).

   What the AI reads (owner, answer 1; CLAUDE.md §5): the passage, the chapter
   title and the section title. No Brief, no Positioning, no Research. Research is
   read on the server only, to find the numbers that have no source.

   Our code decides, never the AI:
   - a reply with the wrong form is ai_bad_shape (502, not counted). No label is
     cut and no entry is dropped in silence;
   - a third circle of a venn that is only a word for the shared part ("Both") goes,
     and the log counts it. With fewer than 2 real circles left it is a wrong form;
   - "the passage does not fit this type" is an answer: up to 2 other types, counted;
   - an icon name off FIGURE_ICONS becomes "" (a dot; the author picks one);
   - a number with no source is reported with its place, never taken out;
   - the origin letter is the browser's, at Insert.

   This file holds the pure parts. The stage entry is in lib/stages.ts. lib.ts
   re-exports the public names. */

import { asData, type Outcome, readReply, str, STRING_LIST } from "./common.ts";
import { researchText } from "./context.ts";
import { CAPS, check, clean, dropCut, type Figure, type FigureType, LABEL, LIMITS, NAMES, TYPES, withoutTokens } from "./figures.ts";
import { unsourced, type UnsourcedNumber } from "./figure_numbers.ts";
import type { FigureChoice } from "./limits.ts";
import { anyDrop, DATA_RULE, type MetaLog, refuse } from "./metadata_ai.ts";
import { MARKER, sentencesOf } from "./numbers.ts";
import { locateSection, stripSourceLabels, type WriteContext } from "./section_write.ts";

export type FigureJob = { stage: "figure_suggest"; ctx: WriteContext; type: FigureChoice; selection: string };
/** fits false: up to 2 other types that would fit, best first, or none. */
export type FigureSuggestion =
  | { fits: true; figure: Figure; numbers: UnsourcedNumber[] }
  | { fits: false; others: FigureType[] };

/* ── Before the call ── */

const HEADING = /^#{1,6}[ \t]+/;
/** Sentences in a passage: a heading line is one, other lines by the rule (js/sentences.js countSentences). */
export function countSentences(md: string): number {
  return md.split("\n").filter((l) => l.trim())
    .reduce((n, l) => n + (HEADING.test(l) ? 1 : sentencesOf(l).filter((s) => s.trim()).length), 0);
}

/** A figure, or a piece of its code, is in the passage. A figure is not made from a figure. */
export const holdsFigure = (md: string): boolean => md.includes("{{figure:") || dropCut(md) !== md;

/* ── The icons ── */

/**
 * The icons the AI may choose, and the only names our code keeps. All of them are in
 * 09's set (js/cover/icon-set.js, 1,019 icons and 540 KB, which is not in this
 * function): tests/figures-server.test.js checks each name. The author can pick any
 * of the 1,019 in the editor.
 */
export const FIGURE_ICONS = ("alarm alert-triangle apple award barbell basket bath bed bell bike bolt bone book bookmark briefcase bulb bus butterfly calculator calendar camera candle car "
  + "cash-banknote chart-pie check chef-hat clipboard-check clipboard-list clock cloud coin compass cookie droplet egg eye eyeglass feather flag flame flask flower gauge gift glass-full globe "
  + "headphones heart help-circle home hourglass key laurel-wreath leaf lifebuoy list-check lock lungs mail man map-pin medical-cross message microphone milk moon mountain mug mushroom nurse "
  + "paint palette paw pencil phone photo pill pizza plane puzzle receipt salad scale school search seedling send settings shield-check shirt shopping-cart sitemap soup sparkles star sun "
  + "sunglasses sunrise tag temperature-plus thumb-up ticket tools-kitchen-2 train trash trophy truck umbrella user video woman world writing").split(" ");
const ICONS = new Set(FIGURE_ICONS);

/* ── The prompt ── */

/** What each type needs from the passage. */
const NEEDS: Record<FigureType, string> = {
  steps: "actions or stages in a clear order",
  cycle: "stages that go round: the last one leads back to the first",
  comparison: "two or more things compared on the same points",
  timeline: "events or stages that each have a date or a time",
  tree: "groups with their parts, on two levels",
  matrix: "four boxes made by two pairs of opposites, such as urgent or not and important or not",
  pyramid: "levels that build on each other, the base at the bottom",
  venn: "two or three things or ideas that overlap",
  bars: "two or more amounts in the same unit",
  numbers: "one to four numbers that matter on their own",
  icons: "a short list of things with no order",
};

const L = LIMITS;
/** The content field of each type, and how to fill it. */
const FIELD: Record<FigureType, { key: string; how: string }> = {
  steps: { key: "labels", how: `${L.steps.min} to ${L.steps.max} steps, in order` },
  cycle: { key: "labels", how: `${L.cycle.min} to ${L.cycle.max} stages, in order` },
  matrix: { key: "labels", how: "exactly 4: top left, top right, bottom left, bottom right" },
  pyramid: { key: "labels", how: `${L.pyramid.min} to ${L.pyramid.max} levels, from the top to the base` },
  venn: { key: "labels", how: `${L.venn.min} or ${L.venn.max} circles. Each circle is one of the things that overlap. What they share is the overlap itself, never a circle: give it no label such as "Both" or "Shared", and say it in the caption or the alt text` },
  comparison: {
    key: "rows",
    how: `the first row is the header, then ${L.comparison.min} to ${L.comparison.max} rows. ${L.comparison.cols.min} to ${L.comparison.cols.max} cells in a row, the same number in every row. The first cell of a row names what the row compares; the first cell of the header may be ""`,
  },
  timeline: { key: "points", how: `${L.timeline.min} to ${L.timeline.max} points in time order. when: the date or time from the passage, at most ${CAPS.when} characters. label: what happens` },
  tree: { key: "boxes", how: `each box has a label and its children, [] when it has none. At most ${L.tree.max} boxes in all, both levels together. A tree has no root: the idea that joins its groups goes in the caption` },
  bars: { key: "bars", how: `${L.bars.min} to ${L.bars.max} bars. value: digits only, such as 12 or 7.5, with no unit. unit: the one unit of all bars, at most ${CAPS.unit} characters, such as min, % or $, or "" for a plain count` },
  numbers: { key: "numbers", how: `${L.numbers.min} to ${L.numbers.max}. value: one number with its unit, at most ${CAPS.value} characters, such as 80% ("3 in 4" is one number). label: what it counts. Keep words such as "about", "at least" or "or more" with the number, in the value or in the label. Give no total that the passage does not give` },
  icons: { key: "icons", how: `${L.icons.min} to ${L.icons.max}. label: the thing; when the passage gives each thing a time, a place or a reason, keep it in the label, within the label length. icon: chosen after the label, one name from the icon list that shows what the label means. "" is better than a poor match` },
};

/** The types the AI picks from: the one the author asked for, or every diagram for "auto". */
export const askedTypes = (type: FigureChoice): readonly FigureType[] => (type === "auto" ? TYPES.diagram : [type]);
/** The types it may name when the passage does not fit: all the others. */
export const otherTypes = (type: FigureChoice): FigureType[] =>
  (Object.keys(LIMITS) as FigureType[]).filter((t) => !askedTypes(type).includes(t));

export function figureSystem(type: FigureChoice): string {
  const asked = askedTypes(type), auto = type === "auto";
  const uses = (t: FigureType) => `- ${t} (${NAMES[t]}): ${NEEDS[t]}`;
  return [
    "You write the words of one figure for a nonfiction book: short labels, a caption and an alt text. The words come from one passage of the book. Our program draws the figure.",
    "",
    "Input: <chapter_title> and <section_title> say where the passage is. <passage> is the text the figure is about.",
    DATA_RULE,
    "",
    auto ? "The figure is one of these types. Pick the one that shows the passage best:" : "The figure has this type:",
    ...asked.map(uses),
    "",
    "What to fill in:",
    ...(auto ? ["Fill only the field of the type you pick. Leave the other fields as []."] : []),
    ...asked.map((t) => `- ${auto ? `${t}: ` : ""}${FIELD[t].key}: ${FIELD[t].how}.`),
    "- caption: one short line that says what the figure is about, at most 100 characters, with no period at the end. No figure number: our program adds it.",
    "- alt: what the figure shows, for a reader who cannot see it. Name the type and every entry in order, in one or two sentences of at most 300 characters. Do not count the entries. Never empty.",
    ...(asked.includes("icons") ? ["", `The icon list: ${FIGURE_ICONS.join(", ")}.`] : []),
    "",
    "Rules:",
    "- Every label, value, caption and alt text comes from the passage. Add no fact, number, date or name that is not in it. The titles are for context only: take no fact from them.",
    "- Give each number as the passage gives it. \"ten minutes\" may become \"10 min\". Do not calculate, add up, round or estimate.",
    "- A value keeps what it counts, in the value, the unit or the label: \"a count of 4\" is not only \"4\".",
    "- Do not leave out a main number of the passage.",
    `- A label is short: a few words, about ${LABEL.warn} characters. Never more than ${LABEL.max}. Sentence case, not Title Case. No period at the end. Write the labels of one figure in the same form.`,
    "- Keep the limits above. When the passage has more entries than the limit, join the ones that belong together. If that is not possible, the passage does not fit.",
    "- Plain text in the language of the passage. No Markdown, no HTML, no emojis, no em dashes, no numbering in front of a label.",
    "",
    auto ? "When the passage fits none of these types:" : "When the passage does not fit this type:",
    "- It does not fit when it lacks what the type needs, such as an order, a date, amounts or enough entries. Do not make it fit and invent nothing.",
    "- Set fits to false, and leave the caption, the alt text and the fields empty.",
    "- other_types: up to 2 types from this list that the passage does fit, the best first, or [] when there is none:",
    ...otherTypes(type).map(uses),
    "",
    "When it fits, set fits to true and other_types to [].",
  ].join("\n");
}

/** The passage as the AI reads it: without Verify marks and source labels, which are ours. */
const passageText = (selection: string): string => stripSourceLabels(selection).split(` ${MARKER}`).join("").split(MARKER).join("");

export function figureUserMessage(job: Pick<FigureJob, "ctx" | "type" | "selection">): string {
  const loc = locateSection(job.ctx)!;
  const c = loc.chapter;
  const chapter = str(c.title) || (c.kind === "intro" ? "Introduction" : c.kind === "conclusion" ? "Conclusion" : "");
  return [
    `<chapter_title>${asData(chapter)}</chapter_title>`,
    `<section_title>${asData(str(loc.section.title))}</section_title>`,
    `<passage>${asData(passageText(job.selection))}</passage>`,
    "",
    job.type === "auto"
      ? "Write the words of the diagram that shows the text in <passage> best, following the rules."
      : `Write the words of one figure of the type ${job.type} from the text in <passage>, following the rules.`,
  ].join("\n");
}

/* ── The schema ── */

const TEXT = { type: "string" };
const object = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const list = (items: unknown) => ({ type: "array", items });
const CONTENT: Record<string, Record<string, unknown>> = {
  labels: { labels: STRING_LIST },
  rows: { rows: list(STRING_LIST) },
  points: { points: list(object({ when: TEXT, label: TEXT })) },
  boxes: { boxes: list(object({ label: TEXT, children: STRING_LIST })) },
  bars: { unit: TEXT, bars: list(object({ label: TEXT, value: TEXT })) },
  numbers: { numbers: list(object({ value: TEXT, label: TEXT })) },
  icons: { icons: list(object({ label: TEXT, icon: TEXT })) },   // the AI writes the keys in this order: the label, then its icon
};

/**
 * One schema for each choice: only objects, arrays, strings, enum and boolean, as
 * the live stages have them, and every key required. The counts and lengths are not
 * in it: the API does not keep to them, so our code checks them. A bar's value is
 * text (no live schema has a decimal number), read by barValue.
 */
export function figureSchema(type: FigureChoice) {
  const fields = [...new Set(askedTypes(type).map((t) => FIELD[t].key))];
  return object({
    fits: { type: "boolean" },
    other_types: list({ type: "string", enum: otherTypes(type) }),
    type: { type: "string", enum: [...askedTypes(type)] },
    ...Object.assign({}, ...fields.map((k) => CONTENT[k])),
    caption: TEXT,
    alt: TEXT,
  });
}

/* ── The reply: our code decides ── */

class Shape extends Error {
  constructor(readonly reason: string, readonly count: number | null = null) { super(reason); }
}
const bad = (reason: string, count: number | null = null): never => { throw new Shape(reason, count); };

/**
 * A text without the closing ] and } at its end that nothing in it opened: "hold.]}"
 * is the reply's own code (early test, Dec 23). "[a]" and "{x}" stay. One pass, so a
 * long run of them costs nothing.
 */
function withoutStrayEnd(s: string): string {
  let square = 0, curly = 0, end = 0;   // end: after the last character that stays
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "[") square++;
    else if (c === "{") curly++;
    else if (c === "]") { if (!square) continue; square--; }
    else if (c === "}") { if (!curly) continue; curly--; }
    else if (c === " ") continue;
    end = i + 1;
  }
  return s.slice(0, end);
}

/**
 * One text of the reply without what is ours, Markdown or code: figure code, Verify marks,
 * source labels, bold marks, a list mark ("- 5" keeps its minus), stray ] and } at the end.
 * No word is cut. A text of hidden characters only is empty.
 */
function tidy(v: unknown): string {
  if (typeof v !== "string") return bad("shape");
  const s = withoutStrayEnd(clean(stripSourceLabels(withoutTokens(v)).split(MARKER).join("").replace(/\*\*|__|`/g, "")).replace(/^(?:[-*•](?! *\d)|#{1,6}) /, "").trim());
  return /[^\p{C}\p{Z}]/u.test(s) ? s : "";
}
/** A text that must be there. */
const need = (v: unknown): string => tidy(v) || bad("empty label");
const rows = (v: unknown): unknown[] => (Array.isArray(v) ? v : bad("shape"));
const keys = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : bad("shape"));

/** "1,200", "7.5", "10 min" with the unit "min" → the number. Anything else is not read. */
function barValue(v: unknown, unit: string): number {
  let s = tidy(v);
  if (unit && s.startsWith(unit)) s = s.slice(unit.length).trim();
  if (unit && s.endsWith(unit)) s = s.slice(0, -unit.length).trim();
  return /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s) ? Number(s.replace(/,/g, "")) : bad("number");
}

/** The items of a figure from the reply's own field. icon: called for a name that is not on the list. */
function readItems(type: FigureType, out: Record<string, unknown>, icon: () => void): unknown {
  const v = rows(out[FIELD[type].key]);
  switch (type) {
    case "comparison":
      return v.map((row, r) => rows(row).map((cell, c) => ((r === 0) === (c === 0) ? tidy(cell) : need(cell))));   // the corner and the body may be empty
    case "timeline":
      return v.map(keys).map((x) => ({ when: need(x.when), label: need(x.label) }));
    case "tree":
      return v.map(keys).map((x) => ({ label: need(x.label), children: rows(x.children).map(need) }));
    case "bars": {
      const unit = tidy(out.unit);
      return { unit, bars: v.map(keys).map((x) => ({ label: need(x.label), value: barValue(x.value, unit) })) };
    }
    case "numbers":
      return v.map(keys).map((x) => ({ value: need(x.value), label: need(x.label) }));
    case "icons":
      return v.map(keys).map((x) => {
        const name = tidy(x.icon).toLowerCase();
        if (name && !ICONS.has(name)) icon();
        return { icon: ICONS.has(name) ? name : "", label: need(x.label) };
      });
    default:
      return v.map(need);
  }
}

/**
 * What the things of a venn share is the overlap, not one more circle (live check, Dec 26:
 * "Worry", "Both", "Tiredness"). These labels are only a word for it. "Shared meals" is not
 * on the list and stays. English only: in another language the prompt alone says it.
 */
const SHARED = new Set(("both|both of them|both together|in both|all|all of them|all together|all three|all 3|in all three|shared|shared part|the shared part|shared by both|shared by all"
  + "|common|in common|common to both|common to all|common ground|what they have in common|what they share|what both share|what all share|they share"
  + "|overlap|the overlap|overlaps|overlapping|overlapping part|the overlapping part|together|intersection|the intersection|similarities").split("|"));
/** Any case, and without the signs around it: "Both.", "(both)". */
const isShared = (label: string): boolean => SHARED.has(label.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""));

const CHECKED: Record<string, string> = { count: "entries", long: "long", number: "number", size: "size" };
/** For the log, a count and never a text: how many entries (a table's rows with the header, a tree's boxes), and the length of the longest text. */
const entryCount = (items: unknown): number => {
  const list = Array.isArray(items) ? items : (items as { bars: unknown[] }).bars;
  return list.reduce((n: number, x) => n + 1 + (Array.isArray(x?.children) ? x.children.length : 0), 0);
};
const longest = (v: unknown): number => (typeof v === "string" ? [...v].length : v && typeof v === "object" ? Math.max(0, ...Object.values(v).map(longest)) : 0);

export type FigureOutcome = Outcome & MetaLog;

/**
 * The reply as a figure that passes the strict check, or as other types, or refused
 * (ai_bad_shape). enum values are read in lower case: Sonnet 5.5 may give them back
 * with other capitals (Anthropic's docs, "Claude 5.5 and earlier").
 */
export function interpretFigureSuggest(job: Pick<FigureJob, "ctx" | "type" | "selection">, httpOk: boolean, body: unknown): FigureOutcome {
  const r = readReply(httpOk, body);
  if (r.fail) return r.fail;
  const out = r.out!;
  const ok = (figureSuggest: FigureSuggestion, dropped: Record<string, number>): FigureOutcome =>
    ({ ...r.base, status: "ok", counted: true, code: null, figureSuggest, ...anyDrop(dropped) });
  try {
    if (typeof out.fits !== "boolean") bad("no answer");
    if (!out.fits) {
      const allowed = otherTypes(job.type), others: FigureType[] = [];
      let type = 0;
      for (const v of rows(out.other_types)) {
        const t = str(v).toLowerCase() as FigureType;
        if (others.length < 2 && allowed.includes(t) && !others.includes(t)) others.push(t);
        else type++;
      }
      return ok({ fits: false, others }, { type });
    }
    const type = str(out.type).toLowerCase() as FigureType;
    if (!askedTypes(job.type).includes(type)) bad("type");
    // "auto" has a field for each kind of diagram. Two filled ones are two figures: we do not choose.
    const filled = new Set(askedTypes(job.type).map((t) => FIELD[t].key).filter((k) => Array.isArray(out[k]) && (out[k] as unknown[]).length));
    if (filled.size > 1) bad("fields", filled.size);
    let icon = 0;
    const items = readItems(type, out, () => { icon++; });
    const caption = tidy(out.caption), alt = tidy(out.alt);
    if (!alt) bad("no alt");
    const c = check({ v: 1, kind: "drawing", type, items, caption, alt });
    if (!c.figure) return refuse(r.base, CHECKED[c.error] ?? "shape", c.error === "count" ? entryCount(items) : c.error === "long" ? longest([items, caption, alt]) : null);
    let figure = c.figure, shared = 0;
    if (figure.type === "venn") {
      const circles = figure.items.filter((x) => !isShared(x));
      shared = figure.items.length - circles.length;
      if (circles.length < LIMITS.venn.min) bad("shared label", shared);
      figure = { ...figure, items: circles };
    }
    // After the guard: the places of the numbers are those of the circles that stay.
    return ok({ fits: true, figure, numbers: unsourced(figure, [stripSourceLabels(job.selection), researchText(job.ctx)]) }, { icon, shared });
  } catch (e) {
    if (e instanceof Shape) return refuse(r.base, e.reason, e.count);
    throw e;
  }
}

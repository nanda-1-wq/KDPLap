/* generate lib: the stage table.

   One entry per stage. The handler runs every request through it:
     read       the parent row, through RLS (null = 404)
     check      pre-checks before any money is spent; the Job, or an error code
     prompt     [system, schema, user message]
     interpret  the provider reply as an Outcome
     save       optional (the 4 meta_ stages of 10 Metadata, aplus_words and figure_suggest save nothing): drift_check, title_ideas, outline_ideas, outline_check, section_improve, part_improve, part_draft, section_check and promise_check save their own results
                (cover_blurb saves nothing: the browser saves the version when the writer accepts;
                cover_suggest saves nothing: the browser builds the covers from the ideas)
     reply      the 200 body
   A stage with no entry throws "generate: unknown stage". */

import { type Outcome, str, wordCount } from "./common.ts";
import { type ErrorCode, type GenerateInput, MIN_REVIEWED_BOOKS, MODEL_FOR_STAGE, MAX_TOKENS, type PositioningField, type Stage } from "./limits.ts";
import { BIO_SCHEMA, BIO_SYSTEM, bioUserMessage, hasAnyFact, interpretBio, type PenRow } from "./bio.ts";
import { IMPORT_SCHEMA, IMPORT_SYSTEM, importUserMessage, interpretImport, type TopicRow } from "./amazon_import.ts";
import { COMPETITOR_SCHEMA, COMPETITOR_SYSTEM, competitorUserMessage, interpretCompetitorImport } from "./competitor_import.ts";
import { BRIEF_SCHEMA, BRIEF_SYSTEM, type BriefContext, briefKnownText, briefUserMessage, hasTopic, interpretBriefHelp } from "./brief_help.ts";
import { type Competitor, interpretReviewInsights, REVIEW_SCHEMA, REVIEW_SYSTEM, type ReviewContext, reviewedBooks, reviewUserMessage } from "./review_insights.ts";
import { hasInsights, hasPositioningText, knownText, type PositioningContext, positioningHasTopic, positioningValues } from "./context.ts";
import { helpFields, interpretPositioningHelp, POSITIONING_SCHEMA, POSITIONING_SYSTEM, positioningUserMessage } from "./positioning_help.ts";
import { DRIFT_SCHEMA, DRIFT_SYSTEM, driftUserMessage, interpretDriftCheck } from "./drift_check.ts";
import { interpretTitleIdeas, type TitleContext, titleIdeasWanted, TITLE_SCHEMA, TITLE_SYSTEM, titleUserMessage } from "./title_ideas.ts";
import { interpretOutline, OUTLINE_SCHEMA, OUTLINE_SYSTEM, type OutlineContext, type OutlineTarget, outlineHasWriting, outlineTarget, outlineUserMessage } from "./outline_ideas.ts";
import { interpretOutlineCheck, OUTLINE_CHECK_SCHEMA, OUTLINE_CHECK_SYSTEM, type OutlineCheckContext, outlineChapters, outlineCheckKnown, outlineCheckUserMessage, type OutlineRow, outlineKey } from "./outline_check.ts";
import { locateSection, mdWords, runIsFresh, WRITE_SYSTEM, type WriteContext, writeAim, writeUserMessage, estimateTokens } from "./section_write.ts";
import type { WriteJob } from "./write_run.ts";
import { IMPROVE_SCHEMA, IMPROVE_SYSTEM, improveMaxTokens, improveMaxWords, type ImproveJob, improveUserMessage, improveWords, interpretImprove, selectionInText } from "./section_improve.ts";
import { APLUS, CHECK, FIGURE, IMPROVE, META, partCanDraft, partCanImprove, PROMISE, SECTION_MAX_CHARS } from "./limits.ts";
import { interpretPartImprove, type PartContext, type PartImproveJob, partImproveSystem, partImproveUserMessage } from "./part_improve.ts";
import { interpretPartDraft, isBlankText, type PartDraftContext, type PartDraftJob, type PartDraftKind, partDraftSchema, partDraftSystem, partDraftUserMessage } from "./part_draft.ts";
import { checkKeyOf, type CheckJob, checkKnown, checkUserMessage, hasVoice, interpretSectionCheck, SECTION_CHECK_SCHEMA, SECTION_CHECK_SYSTEM, sectionRefs } from "./section_check.ts";
import { chapterOf, interpretPromiseCheck, PROMISE_SCHEMA, PROMISE_SYSTEM, type PromiseContext, type PromiseJob, promiseKey, promiseKnown, promiseSections, promiseUserMessage } from "./promise_check.ts";
import { bioText, COVER_BLURB_SYSTEM, type CoverBlurbContext, type CoverBlurbJob, coverBlurbSchema, coverBlurbUserMessage, interpretCoverBlurb } from "./cover_blurb.ts";
import { bigTitleMax, COVER_SUGGEST_SCHEMA, type CoverSuggestContext, type CoverSuggestJob, coverSuggestSystem, coverSuggestUserMessage, interpretCoverSuggest, pickOffer, SUGGEST_DROPS } from "./cover_suggest.ts";
import {
  interpretMetaCategories, interpretMetaDescription, interpretMetaKeywords, interpretMetaShorten, META_CATEGORIES_SCHEMA, META_CATEGORIES_SYSTEM, META_DESCRIPTION_SCHEMA,
  META_DESCRIPTION_SYSTEM, META_KEYWORDS_SCHEMA, META_KEYWORDS_SYSTEM, META_SHORTEN_SCHEMA, META_SHORTEN_SYSTEM, metaCategoriesUserMessage, type MetaCategoriesJob,
  type MetaCategoryContext, type MetaContext, metaDescriptionUserMessage, type MetaDescriptionJob, metaKeywordsUserMessage, type MetaKeywordsJob, type MetaLog,
  type MetaShortenContext, metaShortenUserMessage, type MetaShortenJob,
} from "./metadata_ai.ts";
import { size } from "./metadata_words.ts";
import { APLUS_WORDS_SCHEMA, aplusBriefDone, aplusChapters, type AplusContext, type AplusWordsJob, aplusWordsSystem, aplusWordsUserMessage, interpretAplusWords } from "./aplus_ai.ts";
import { countSentences, type FigureJob, figureSchema, figureSystem, figureUserMessage, holdsFigure, interpretFigureSuggest } from "./figure_suggest.ts";
import type { SavedTitleOption, Store } from "./types.ts";

export type Job =
  | { stage: "bio"; pen: PenRow }
  | { stage: "amazon_import"; text: string }
  | { stage: "brief_help"; ctx: BriefContext }
  | { stage: "review_insights"; ctx: ReviewContext; books: Competitor[] }
  | { stage: "positioning_help"; ctx: PositioningContext; field: PositioningField | null }
  | { stage: "drift_check"; ctx: PositioningContext }
  | { stage: "title_ideas"; ctx: TitleContext; want: number }
  | { stage: "competitor_import"; text: string }
  | { stage: "outline_ideas"; ctx: OutlineContext; per: number | "auto"; target: OutlineTarget; chapters: number | null }
  | { stage: "outline_check"; ctx: OutlineCheckContext; chapters: OutlineRow[]; key: string }
  | WriteJob
  | ImproveJob
  | PartImproveJob
  | PartDraftJob
  | CheckJob
  | PromiseJob
  | CoverBlurbJob
  | CoverSuggestJob
  | MetaDescriptionJob
  | MetaShortenJob
  | MetaKeywordsJob
  | MetaCategoriesJob
  | AplusWordsJob
  | FigureJob;

/** A pre-check that stops the call: the error code and any extra reply fields. */
export type StageFail = { fail: ErrorCode; extra?: Record<string, unknown> };

/** What the reply step needs besides the job and the outcome. */
export type RunInfo = { userId: string; now: Date };

type JobOf<S extends Stage> = Extract<Job, { stage: S }>;
type InputOf<S extends Stage> = Extract<GenerateInput, { stage: S }>;

export type StageDef<S extends Stage, C> = {
  read(store: Store, input: InputOf<S>): Promise<C | null>;
  /** random: the server's random source (handler deps; cover_suggest's offer, Part 3b F2). Default Math.random. */
  check(input: InputOf<S>, ctx: C, random?: () => number): JobOf<S> | StageFail;
  prompt(job: JobOf<S>): [string, unknown, string];
  interpret(job: JobOf<S>, httpOk: boolean, body: unknown): Outcome;
  /** For the stages that work without their job's data (interpretResponse). */
  interpretAlone?(httpOk: boolean, body: unknown, books: Competitor[]): Outcome;
  /** section_write (E10.2): the reply is a stream; the handler runs lib/write_run.ts after the checks and limits. */
  stream?: true;
  /** Runs only after a successful interpret. Returns the outcome (maybe changed) and what was saved. */
  save?(store: Store, job: JobOf<S>, out: Outcome, run: RunInfo): Promise<{ out: Outcome; saved: unknown }>;
  reply(job: JobOf<S>, out: Outcome, saved: unknown, run: RunInfo): Record<string, unknown>;
};

/** The positioning stages refuse a locked positioning before anything else. */
const lockedFail = (ctx: PositioningContext): StageFail | null =>
  ctx.positioning?.locked_at ? { fail: "positioning_locked" } : null;

const bio: StageDef<"bio", PenRow> = {
  read: (store, input) => store.getPenName(input.penNameId),
  check: (_input, pen) => (hasAnyFact(pen.bio_facts) ? { stage: "bio", pen } : { fail: "not_enough_facts" }),
  prompt: (job) => [BIO_SYSTEM, BIO_SCHEMA, bioUserMessage(job.pen)],
  interpret: (_job, httpOk, body) => interpretBio(httpOk, body),
  interpretAlone: (httpOk, body) => interpretBio(httpOk, body),
  reply: (_job, out) => ({ stage: "bio", bio: out.bio, words: wordCount(out.bio!) }),
};

const amazonImport: StageDef<"amazon_import", TopicRow> = {
  read: (store, input) => store.getTopic(input.topicId),
  check: (input) => ({ stage: "amazon_import", text: input.text }),
  prompt: (job) => [IMPORT_SYSTEM, IMPORT_SCHEMA, importUserMessage(job.text)],
  interpret: (_job, httpOk, body) => interpretImport(httpOk, body),
  interpretAlone: (httpOk, body) => interpretImport(httpOk, body),
  reply: (_job, out) => ({ stage: "amazon_import", books: out.books }),
};

const briefHelp: StageDef<"brief_help", BriefContext> = {
  read: (store, input) => store.getBriefContext(input.bookId),
  check: (_input, ctx) => (hasTopic(ctx) ? { stage: "brief_help", ctx } : { fail: "not_enough_facts", extra: { missing: "" } }),
  prompt: (job) => [BRIEF_SYSTEM, BRIEF_SCHEMA, briefUserMessage(job.ctx)],
  interpret: (job, httpOk, body) => interpretBriefHelp(httpOk, body, briefKnownText(job.ctx)),
  // Without the job's data nothing counts as a source.
  interpretAlone: (httpOk, body) => interpretBriefHelp(httpOk, body, ""),
  reply: (_job, out) => ({ stage: "brief_help", suggestions: out.suggestions, unsourced: out.unsourced }),
};

// The server reads the pasted reviews itself; the browser sends only the id.
const reviewInsights: StageDef<"review_insights", ReviewContext> = {
  read: (store, input) => store.getReviewContext(input.bookId),
  check: (_input, ctx) => {
    const books = reviewedBooks(ctx);
    if (books.length < MIN_REVIEWED_BOOKS) return { fail: "not_enough_books", extra: { have: books.length } };
    return { stage: "review_insights", ctx, books };
  },
  prompt: (job) => [REVIEW_SYSTEM, REVIEW_SCHEMA, reviewUserMessage(job.ctx, job.books)],
  interpret: (job, httpOk, body) => interpretReviewInsights(httpOk, body, job.books),
  interpretAlone: (httpOk, body, books) => interpretReviewInsights(httpOk, body, books),
  // analyzed_at comes from the server clock; the browser saves it with the lines.
  reply: (job, out, _saved, run) => ({ stage: "review_insights", insights: out.insights, books: job.books.length, analyzed_at: run.now.toISOString() }),
};

// The server reads the Brief, Research and the SAVED positioning; the browser sends only ids.
const positioningHelp: StageDef<"positioning_help", PositioningContext> = {
  read: (store, input) => store.getPositioningContext(input.bookId),
  check: (input, ctx) => {
    const locked = lockedFail(ctx);
    if (locked) return locked;
    if (!positioningHasTopic(ctx)) return { fail: "not_enough_facts", extra: { missing: "" } };
    return { stage: "positioning_help", ctx, field: input.field };
  },
  prompt: (job) => [POSITIONING_SYSTEM, POSITIONING_SCHEMA, positioningUserMessage(job.ctx, job.field)],
  interpret: (job, httpOk, body) => interpretPositioningHelp(httpOk, body, helpFields(job.field), knownText(job.ctx)),
  reply: (_job, out) => ({ stage: "positioning_help", suggestions: out.positioning, unsourced: out.unsourced }),
};

const driftCheck: StageDef<"drift_check", PositioningContext> = {
  read: (store, input) => store.getPositioningContext(input.bookId),
  check: (_input, ctx) => {
    const locked = lockedFail(ctx);
    if (locked) return locked;
    if (!hasPositioningText(ctx.positioning)) return { fail: "nothing_to_check" };
    return { stage: "drift_check", ctx };
  },
  prompt: (job) => [DRIFT_SYSTEM, DRIFT_SCHEMA, driftUserMessage(job.ctx)],
  interpret: (job, httpOk, body) =>
    interpretDriftCheck(httpOk, body, positioningValues(job.ctx.positioning), job.ctx.positioning?.drift_flags),
  // The drift check saves its own flags (service role), so the browser
  // cannot write a check result. The user gets nothing when the save does
  // not happen, so that call is not counted.
  save: async (store, job, out, run) => {
    let saved: { drift_checked_at: string; updated_at: string } | null = null;
    try {
      saved = await store.saveDriftFlags({
        bookId: job.ctx.bookId,
        userId: run.userId,
        flags: out.flags!,
        checkedAt: run.now.toISOString(),
        readUpdatedAt: job.ctx.positioning!.updated_at,
      });
      if (!saved) out = { ...out, counted: false, code: "positioning_changed" };
    } catch (err) {
      console.error(`generate: drift save failed: ${(err as { code?: string })?.code ?? "unknown"}`);
      out = { ...out, counted: false, code: "server_error" };
    }
    return { out, saved };
  },
  reply: (_job, out, saved) => ({ stage: "drift_check", flags: out.flags, ...(saved as object | null) }),
};

// The server reads the locked positioning, Brief, Research, examples and saved options.
const titleIdeas: StageDef<"title_ideas", TitleContext> = {
  read: (store, input) => store.getTitleContext(input.bookId),
  check: (_input, ctx) => {
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    const want = titleIdeasWanted(ctx.options.length);
    if (!want) return { fail: "options_full" };
    return { stage: "title_ideas", ctx, want };
  },
  prompt: (job) => [TITLE_SYSTEM, TITLE_SCHEMA, titleUserMessage(job.ctx, job.want)],
  interpret: (job, httpOk, body) => interpretTitleIdeas(httpOk, body, job.ctx, job.want),
  // Title options are saved by the server, so "More ideas" only adds.
  // When the save fails the author gets nothing, so the call is not counted.
  save: async (store, job, out) => {
    let options: SavedTitleOption[] = [];
    try {
      options = await store.saveTitleOptions(job.ctx.bookId, out.titles!);
    } catch (err) {
      const full = (err as { code?: string })?.code === "options_full";
      if (!full) console.error(`generate: title save failed: ${(err as { code?: string })?.code ?? "unknown"}`);
      out = { ...out, counted: false, code: full ? "options_full" : "server_error" };
    }
    return { out, saved: options };
  },
  reply: (_job, _out, saved) => ({ stage: "title_ideas", options: saved ?? [] }),
};

// One book's product page (Batch C2). The book is read through RLS; nothing is
// saved: the browser fills the Add competitor form. The reply check needs the
// page text, so there is no interpretAlone.
const competitorImport: StageDef<"competitor_import", { id: string }> = {
  read: (store, input) => store.getBook(input.bookId),
  check: (input) => ({ stage: "competitor_import", text: input.text }),
  prompt: (job) => [COMPETITOR_SYSTEM, COMPETITOR_SCHEMA, competitorUserMessage(job.text)],
  interpret: (job, httpOk, body) => interpretCompetitorImport(httpOk, body, job.text),
  reply: (_job, out) => ({ stage: "competitor_import", competitor: out.competitor }),
};

// Step 05 (E9.1). The server reads the locked positioning, Brief, Research,
// the book title and the competitors' tables of contents; the browser sends
// only the id and the sections per chapter. The server saves the outline
// itself (replace_outline, as the user), so a stopped call in the browser
// still leaves a whole outline, never half of one.
const outlineIdeas: StageDef<"outline_ideas", OutlineContext> = {
  read: (store, input) => store.getOutlineContext(input.bookId),
  check: (input, ctx) => {
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    if (!positioningHasTopic(ctx)) return { fail: "not_enough_facts", extra: { missing: "" } };
    if (ctx.hasWriting) return { fail: "has_writing" };
    return { stage: "outline_ideas", ctx, per: input.sectionsPerChapter, target: outlineTarget(ctx.plan), chapters: ctx.plan.chapter_count };
  },
  prompt: (job) => [OUTLINE_SYSTEM, OUTLINE_SCHEMA, outlineUserMessage(job.ctx, job.per, job.target, job.chapters)],
  interpret: (job, httpOk, body) => interpretOutline(httpOk, body, job, knownText(job.ctx)),
  // When the save does not happen the author gets nothing, so the call is not counted.
  save: async (store, job, out) => {
    let saved: unknown[] = [];
    try {
      saved = await store.replaceOutline(job.ctx.bookId, out.outline!);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const known = code === "has_writing" || code === "positioning_not_locked";
      if (!known) console.error(`generate: outline save failed: ${code ?? "unknown"}`);
      out = { ...out, counted: false, code: known ? code as "has_writing" | "positioning_not_locked" : "server_error" };
    }
    return { out, saved };
  },
  reply: (job, out, saved) => ({
    stage: "outline_ideas",
    chapters: saved ?? [],
    rescaled: !!out.rescaled,
    target: job.target,
    aiPickedChapters: job.chapters === null,
  }),
};

// Step 05 (E9.2). The server reads the saved outline, the locked positioning,
// the Brief and Research; the browser sends only the id. The result is saved
// by the server (service role, 0017), with the fingerprint of the outline it
// read: an edit made during the call shows the result "Out of date" at once.
const outlineCheck: StageDef<"outline_check", OutlineCheckContext> = {
  read: (store, input) => store.getOutlineCheckContext(input.bookId),
  check: (_input, ctx) => {
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    const chapters = outlineChapters(ctx.outline);
    if (!chapters.some((c) => (c.title ?? "").trim())) return { fail: "nothing_to_check" };
    return { stage: "outline_check", ctx, chapters, key: outlineKey(ctx.outline, ctx.positioning.locked_at) };
  },
  prompt: (job) => [OUTLINE_CHECK_SYSTEM, OUTLINE_CHECK_SCHEMA, outlineCheckUserMessage(job.ctx)],
  interpret: (job, httpOk, body) =>
    interpretOutlineCheck(httpOk, body, job.chapters, positioningValues(job.ctx.positioning).reader_promise, outlineCheckKnown(job.ctx)),
  // When the save does not happen the author gets nothing, so the call is not counted.
  save: async (store, job, out, run) => {
    let saved: { checked_at: string; inputs_key: string } | null = null;
    try {
      saved = await store.saveOutlineCheck({
        bookId: job.ctx.bookId,
        userId: run.userId,
        findings: out.findings!,
        inputsKey: job.key,
        checkedAt: run.now.toISOString(),
      });
    } catch (err) {
      console.error(`generate: outline check save failed: ${(err as { code?: string })?.code ?? "unknown"}`);
      out = { ...out, counted: false, code: "server_error" };
    }
    return { out, saved };
  },
  reply: (_job, out, saved) => ({ stage: "outline_check", findings: out.findings, ...(saved as object | null) }),
};

/**
 * section_write (E10.2): checks before any money is spent, in this order:
 * the section is in the outline; Write is open (outline approved, or any
 * writing); the positioning is locked; the Brief has a topic; the base the
 * browser started from is still current (version_conflict); no unsaved typing
 * with text (unsaved_draft); no fresh run (run_in_progress); room for more
 * text (section_too_long); the target (target_reached unless more, rule B).
 * The claim (0020) checks the base, the draft and the run again under a lock.
 */
const sectionWrite: StageDef<"section_write", WriteContext> = {
  stream: true,
  // soFar: the other sections' subheadings for <book_so_far> (E12 M8).
  read: (store, input) => store.getWriteContext(input.bookId, input.sectionId, { soFar: true }),
  check: (input, ctx) => {
    const loc = locateSection(ctx);
    if (!loc) return { fail: "not_found" };
    const anyWriting = outlineHasWriting(ctx.outline);
    if (!ctx.book.outline_approved_at && !anyWriting) return { fail: "outline_not_approved" };
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    if (!positioningHasTopic(ctx)) return { fail: "not_enough_facts", extra: { missing: "" } };
    if ((ctx.current?.id ?? null) !== input.baseVersionId) return { fail: "version_conflict" };
    const draft = ctx.draft ?? "";
    if (draft.trim() && draft !== (ctx.current?.content ?? "")) return { fail: "unsaved_draft" };
    if (runIsFresh(ctx.run)) return { fail: "run_in_progress" };
    const own = ctx.current?.content ?? "";
    if (own.length >= SECTION_MAX_CHARS - 1000) return { fail: "section_too_long" };
    const target = loc.section.word_target && loc.section.word_target > 0 ? loc.section.word_target : null;
    const have = mdWords(own);
    const a = writeAim(target, have, input.more);
    if (!a) return { fail: "target_reached", extra: { words: have, target } };
    const user = writeUserMessage(ctx, a.aim);
    const inputEstimate = estimateTokens(WRITE_SYSTEM.length + user.length);
    return {
      stage: "section_write", ctx, bookId: input.bookId, sectionId: input.sectionId, baseVersionId: input.baseVersionId,
      aim: a.aim, target, maxTokens: a.maxTokens, user, title: loc.section.title, inputEstimate, reserve: inputEstimate + a.maxTokens,
    };
  },
  prompt: (job) => [WRITE_SYSTEM, null, job.user],
  // The stream is read by lib/write_run.ts; this stage never goes through interpret.
  interpret: () => { throw new Error("generate: section_write streams, use lib/write_run.ts"); },
  reply: () => { throw new Error("generate: section_write streams, use lib/write_run.ts"); },
};

/**
 * section_improve (E10.3): checks before any money is spent, in this order:
 * the section is in the outline; Write is open (outline approved, or any
 * writing); the positioning is locked; the base the browser started from is
 * still current (version_conflict: another tab saved); no fresh Generate run
 * (run_in_progress); the selection holds no figure (selection_has_figure, v4);
 * the selection has 3 to 1,500 words (Expand 1,000); the selection and its
 * before and after are in the draft or the current version
 * (selection_not_in_text, G3 P9).
 * Unsaved typing is not checked: the draft is this tab's own, and Accept
 * saves it first. The server saves the suggestion (service role); when that
 * save fails the writer gets nothing, so the call is not counted.
 */
const sectionImprove: StageDef<"section_improve", WriteContext> = {
  read: (store, input) => store.getWriteContext(input.bookId, input.sectionId),
  check: (input, ctx) => {
    const loc = locateSection(ctx);
    if (!loc) return { fail: "not_found" };
    const anyWriting = outlineHasWriting(ctx.outline);
    if (!ctx.book.outline_approved_at && !anyWriting) return { fail: "outline_not_approved" };
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    if ((ctx.current?.id ?? null) !== input.baseVersionId) return { fail: "version_conflict" };
    if (runIsFresh(ctx.run)) return { fail: "run_in_progress" };
    // v4: Accept replaces the passage, so a figure in it would be lost. Only this code, so no other text is refused.
    if (input.selection.includes("{{figure:")) return { fail: "selection_has_figure" };
    const words = mdWords(input.selection);
    if (words < IMPROVE.minWords) return { fail: "selection_too_short", extra: { words } };
    if (words > improveMaxWords(input.action)) return { fail: "selection_too_long", extra: { words } };
    // G3 P9: the passage and its context come from the section's text (the draft or the current version).
    if (!selectionInText([ctx.draft, ctx.current?.content], input.selection, input.before, input.after)) return { fail: "selection_not_in_text" };
    const base = { ctx, action: input.action, instruction: input.instruction, selection: input.selection, before: input.before, after: input.after, words };
    const user = improveUserMessage(base);
    const maxTokens = improveMaxTokens(input.action, words);
    const inputEstimate = estimateTokens(IMPROVE_SYSTEM.length + user.length);
    return {
      stage: "section_improve", ...base, bookId: input.bookId, sectionId: input.sectionId, baseVersionId: input.baseVersionId,
      maxTokens, user, inputEstimate, reserve: inputEstimate + maxTokens,
    };
  },
  prompt: (job) => [IMPROVE_SYSTEM, IMPROVE_SCHEMA, job.user],
  interpret: (job, httpOk, body) => interpretImprove(job, httpOk, body),
  save: async (store, job, out, run) => {
    // "No changes suggested" saves no row and is counted (decision 9).
    if (out.improve!.unchanged) return { out, saved: null };
    let saved: { id: string; created_at: string } | null = null;
    try {
      saved = await store.saveSuggestion({
        userId: run.userId, bookId: job.bookId, sectionId: job.sectionId, action: job.action, instruction: job.instruction,
        baseVersionId: job.baseVersionId, selection: job.selection, output: out.improve!.text, flagged: out.improve!.flagged, notes: out.improve!.notes,
      });
    } catch (err) {
      console.error(`generate: suggestion save failed: ${(err as { code?: string })?.code ?? "unknown"}`);
      out = { ...out, counted: false, code: "server_error" };
    }
    return { out, saved };
  },
  reply: (job, out, saved) => {
    const r = out.improve!;
    if (r.unchanged) return { stage: "section_improve", action: job.action, unchanged: true };
    return {
      stage: "section_improve", suggestionId: (saved as { id: string }).id, action: job.action, text: r.text,
      words: improveWords(job, r.text), flagged: r.flagged, notes: r.notes,
    };
  },
};

/**
 * part_improve (E17 Part 6): Improve on a book part. Checks before any money
 * is spent, in this order (every refusal writes no usage row):
 *   1. the part is in the caller's book (read through RLS; checked again here),
 *   2. the part is a text kind: not the review request page or Also by,
 *   3. the part is not the epigraph (a quote: Improve is off),
 *   4. the part is on (part_off, as part_draft; G3 K7),
 *   5. the positioning is locked (the prompt sends it as locked),
 *   6. the base the browser started from is the part's current version
 *      (version_conflict, as section_improve),
 *   7. the selection holds no figure and no piece of one (selection_has_figure, v4),
 *   8. the selection has 3 to 1,500 words (Expand 1,000),
 *   9. the selection and its before and after are in the draft or the current version.
 * The request carries no limit or budget: max_tokens, the reserve and the
 * monthly limit are the server's (MAX_TOKENS.part_improve, limitError).
 * Context: the Brief and the locked Positioning only (no chapter text).
 */
const partImprove: StageDef<"part_improve", PartContext> = {
  read: (store, input) => store.getPartContext(input.bookId, input.partId),
  check: (input, ctx) => {
    const part = ctx.part;
    // 1. The caller's book and this part of it.
    if (part.id !== input.partId || part.book_id !== input.bookId || ctx.bookId !== input.bookId) return { fail: "not_found" };
    // 2. A text kind: the review request page and Also by have no text.
    if (part.kind === "review_request" || part.kind === "also_by") return { fail: "part_no_improve" };
    // 3. Not the epigraph. Any kind not in PART_IMPROVE_KINDS is refused too.
    if (part.kind === "epigraph" || !partCanImprove(part.kind)) return { fail: "part_no_improve" };
    // 4. The part is on.
    if (!part.enabled) return { fail: "part_off" };
    // 5. The positioning is locked.
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    // 6. A stale base: the same error section_improve gives.
    if ((part.current_version_id ?? null) !== input.baseVersionId || (ctx.current?.id ?? null) !== input.baseVersionId) return { fail: "version_conflict" };
    // 7. v4: Accept replaces the passage, so a figure in it would be lost.
    if (holdsFigure(input.selection)) return { fail: "selection_has_figure" };
    const words = mdWords(input.selection);
    if (words < IMPROVE.minWords) return { fail: "selection_too_short", extra: { words } };
    if (words > improveMaxWords(input.action)) return { fail: "selection_too_long", extra: { words } };
    if (!selectionInText([ctx.draft, ctx.current?.content], input.selection, input.before, input.after)) return { fail: "selection_not_in_text" };
    const base = { ctx, kind: part.kind, action: input.action, instruction: input.instruction, selection: input.selection, before: input.before, after: input.after, words };
    const user = partImproveUserMessage(base);
    const maxTokens = improveMaxTokens(input.action, words, "part_improve");
    const inputEstimate = estimateTokens(partImproveSystem(part.kind).length + user.length);
    return {
      stage: "part_improve", ...base, bookId: input.bookId, partId: input.partId, baseVersionId: input.baseVersionId,
      maxTokens, user, inputEstimate, reserve: inputEstimate + maxTokens,
    };
  },
  prompt: (job) => [partImproveSystem(job.kind), IMPROVE_SCHEMA, job.user],
  interpret: (job, httpOk, body) => {
    const out = interpretPartImprove(job, httpOk, body);
    // The drop is logged with counts only (never the text): the usage row says failed, not counted.
    if (out.dropped?.blanks) console.warn("generate: part_improve dropped a suggestion: the blanks changed");
    else if (out.dropped) console.warn(`generate: part_improve dropped a suggestion (about_author): ${out.dropped.numbers} new numbers, ${out.dropped.names} new names`);
    const { dropped: _d, ...rest } = out;
    return rest;
  },
  save: async (store, job, out, run) => {
    // As section_improve: "No changes suggested" saves no row and is counted; a failed save is not counted.
    if (out.improve!.unchanged) return { out, saved: null };
    let saved: { id: string; created_at: string } | null = null;
    try {
      saved = await store.savePartSuggestion({
        userId: run.userId, bookId: job.bookId, partId: job.partId, action: job.action, instruction: job.instruction,
        baseVersionId: job.baseVersionId, selection: job.selection, output: out.improve!.text, flagged: out.improve!.flagged, notes: out.improve!.notes,
      });
    } catch (err) {
      console.error(`generate: part suggestion save failed: ${(err as { code?: string })?.code ?? "unknown"}`);
      out = { ...out, counted: false, code: "server_error" };
    }
    return { out, saved };
  },
  reply: (job, out, saved) => {
    const r = out.improve!;
    if (r.unchanged) return { stage: "part_improve", action: job.action, unchanged: true };
    return {
      stage: "part_improve", suggestionId: (saved as { id: string }).id, action: job.action, text: r.text,
      words: improveWords(job, r.text), flagged: r.flagged, notes: r.notes,
    };
  },
};

/**
 * part_draft (E18): a first draft for an empty Preface, Dedication or
 * Acknowledgments. Checks before any money is spent, in this order (every
 * refusal writes no usage row):
 *   1. the part is in the caller's book (read through RLS; checked again here),
 *   2. the part is the preface, the dedication or the acknowledgments (part_no_draft),
 *   3. the part is on (part_off),
 *   4. the part is empty: no current version or a blank one, and no draft or
 *      a blank one (part_not_empty; apply_part_draft checks it again),
 *   5. the positioning is locked (the prompt sends it as locked).
 * Then the handler's monthly and per-minute limits, from server constants only.
 * No run lock: runs exist only for section_write (plan C3). A reply with the
 * wrong shape (ai_bad_shape, N3) or a dropped reply (ai_new_facts) is failed and
 * not counted toward the month; every call still counts toward the per-minute
 * limit (countCallsSince counts every ai_usage row).
 */
const partDraft: StageDef<"part_draft", PartDraftContext> = {
  read: (store, input) => store.getPartDraftContext(input.bookId, input.partId),
  check: (input, ctx) => {
    const part = ctx.part;
    // 1. The caller's book and this part of it.
    if (part.id !== input.partId || part.book_id !== input.bookId || ctx.bookId !== input.bookId) return { fail: "not_found" };
    // 2. Only these three kinds get a first draft.
    if (!partCanDraft(part.kind)) return { fail: "part_no_draft" };
    // 3. The part is on.
    if (!part.enabled) return { fail: "part_off" };
    // 4. Empty: the current version (if any) and the draft (if any) are blank (0019 text_is_blank).
    if (!isBlankText(ctx.current?.content) || !isBlankText(ctx.draft)) return { fail: "part_not_empty" };
    // 5. The positioning is locked.
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    const kind = part.kind as PartDraftKind;
    return {
      stage: "part_draft", ctx, bookId: input.bookId, partId: input.partId, kind,
      baseVersionId: ctx.current?.id ?? null, user: partDraftUserMessage({ ctx, kind }),
    };
  },
  prompt: (job) => [partDraftSystem(job.kind), partDraftSchema(job.kind), job.user],
  interpret: (job, httpOk, body) => {
    const out = interpretPartDraft(job, httpOk, body);
    // The drop is logged with counts only (never the text): the usage row says failed, not counted.
    if (out.dropped) {
      const w = out.dropped.why;   // the counts per category only, never the words (Part 6)
      console.warn(`generate: part_draft dropped a draft (${job.kind}): ${out.dropped.numbers} new numbers, ${out.dropped.names} names, `
        + `${out.dropped.features} book features (digit ${w.digit}, number word ${w.number_word}, mid-sentence capital ${w.capital}, `
        + `capital pair ${w.pair}, title ${w.title}, feature ${w.feature})`);
    }
    // A refused shape (N3) is logged with a fixed reason word and a count only (never the text).
    if (out.refused) {
      const { reason, count } = out.refused;
      console.warn(`generate: part_draft refused a reply shape (${job.kind}): ${reason}${count === null ? "" : " " + count}`);
    }
    const { dropped: _d, refused: _r, ...rest } = out;
    return rest;
  },
  save: async (store, job, out, run) => {
    let saved: { id: string; created_at: string } | null = null;
    try {
      // 0036: one row, action ai_draft, selection ''; a dedication keeps its 3 ideas in notes (P-1).
      saved = await store.savePartSuggestion({
        userId: run.userId, bookId: job.bookId, partId: job.partId, action: "ai_draft", instruction: null,
        baseVersionId: job.baseVersionId, selection: "", output: out.draft!.text, flagged: 0,
        notes: out.draft!.ideas ? { ideas: out.draft!.ideas } : {},
      });
    } catch (err) {
      console.error(`generate: part draft save failed: ${(err as { code?: string })?.code ?? "unknown"}`);
      out = { ...out, counted: false, code: "server_error" };
    }
    return { out, saved };
  },
  reply: (job, out, saved) => {
    const d = out.draft!;
    const suggestionId = (saved as { id: string }).id;
    return d.ideas
      ? { stage: "part_draft", suggestionId, kind: job.kind, ideas: d.ideas }
      : { stage: "part_draft", suggestionId, kind: job.kind, text: d.text, words: mdWords(d.text) };
  },
};

/**
 * section_check (E10.4): the AI check of the saved current version. Checks
 * before any money is spent, in this order: the section is in the outline;
 * Write is open (outline approved, or any writing); the positioning is locked
 * (owner decision 5); the section has a version (nothing_to_check); the base
 * the browser sent is the current version (version_conflict); no unsaved
 * typing with text (unsaved_draft: the browser saves first, extra fix A); no
 * fresh Generate run (run_in_progress); 50 to 6,000 words. The server reads
 * the text itself and saves the result (service role); when that save fails
 * the writer gets nothing, so the call is not counted. Advice only.
 */
const sectionCheck: StageDef<"section_check", WriteContext> = {
  read: (store, input) => store.getWriteContext(input.bookId, input.sectionId),
  check: (input, ctx) => {
    const loc = locateSection(ctx);
    if (!loc) return { fail: "not_found" };
    const anyWriting = outlineHasWriting(ctx.outline);
    if (!ctx.book.outline_approved_at && !anyWriting) return { fail: "outline_not_approved" };
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    if (!ctx.current) return { fail: "nothing_to_check" };
    if (ctx.current.id !== input.baseVersionId) return { fail: "version_conflict" };
    const draft = ctx.draft ?? "";
    if (draft.trim() && draft !== ctx.current.content) return { fail: "unsaved_draft" };
    if (runIsFresh(ctx.run)) return { fail: "run_in_progress" };
    const words = mdWords(ctx.current.content);
    if (words < CHECK.minWords) return { fail: "check_too_short", extra: { words } };
    if (words > CHECK.maxWords) return { fail: "check_too_long", extra: { words } };
    const user = checkUserMessage(ctx);
    const inputEstimate = estimateTokens(SECTION_CHECK_SYSTEM.length + user.length);
    return {
      stage: "section_check", ctx, bookId: input.bookId, sectionId: input.sectionId, versionId: ctx.current.id,
      text: ctx.current.content, words, hasVoice: hasVoice(ctx.pen?.voice), key: checkKeyOf(ctx), user, inputEstimate,
      reserve: inputEstimate + MAX_TOKENS.section_check,
    };
  },
  prompt: (job) => [SECTION_CHECK_SYSTEM, SECTION_CHECK_SCHEMA, job.user],
  interpret: (job, httpOk, body) => interpretSectionCheck(httpOk, body, job.text, job.hasVoice, checkKnown(job.ctx, job.text), sectionRefs(job.ctx.outline)),
  save: async (store, job, out, run) => {
    let saved: { checked_at: string; inputs_key: string } | null = null;
    try {
      saved = await store.saveSectionCheck({
        sectionId: job.sectionId, bookId: job.bookId, userId: run.userId, versionId: job.versionId,
        findings: out.check!.findings, areas: out.check!.areas, words: job.words, inputsKey: job.key, checkedAt: run.now.toISOString(),
      });
    } catch (err) {
      console.error(`generate: section check save failed: ${(err as { code?: string })?.code ?? "unknown"}`);
      out = { ...out, counted: false, code: "server_error" };
    }
    return { out, saved };
  },
  reply: (job, out, saved) => ({
    stage: "section_check", findings: out.check!.findings, areas: out.check!.areas, words: job.words, version_id: job.versionId,
    ...(saved as object | null),
  }),
};

/**
 * promise_check (E14.5): one chapter against the locked promise and its own
 * objective. Checks before any money is spent, in this order: the chapter is
 * in the outline and of kind "chapter" (not_found); the positioning is locked;
 * a section has text (nothing_to_check); no fresh Generate run in the chapter
 * (run_in_progress); 50 to 6,000 words, sections joined. Then the handler's
 * limits, with the reserve from callReserve. Unsaved drafts do not block: QC
 * checks saved text. The server reads the text itself and saves the result
 * (service role); when that save fails the author gets nothing, so the call
 * is not counted. A reply with the wrong shape (ai_bad_shape, G3 K6) is failed
 * and not counted. A call the browser leaves still finishes, saves and counts.
 */
const promiseCheck: StageDef<"promise_check", PromiseContext> = {
  read: (store, input) => store.getPromiseContext(input.bookId, input.chapterId),
  check: (input, ctx) => {
    const at = chapterOf(ctx.outline, input.chapterId);
    if (!at) return { fail: "not_found" };
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    const sections = promiseSections(at.chapter, at.number, ctx.versions);
    if (!sections.length) return { fail: "nothing_to_check" };
    if (ctx.runs.some((r) => runIsFresh(r))) return { fail: "run_in_progress" };
    const words = mdWords(sections.map((s) => s.text).join("\n\n"));
    if (words < PROMISE.minWords) return { fail: "check_too_short", extra: { words } };
    if (words > PROMISE.maxWords) return { fail: "check_too_long", extra: { words } };
    const key = promiseKey({
      versionIds: sections.map((s) => s.versionId), chapterTitle: at.chapter.title, objective: at.chapter.objective, lockedAt: ctx.positioning.locked_at,
      sectionTitles: sections.map((s) => s.title),
    });
    return { stage: "promise_check", ctx, bookId: input.bookId, chapterId: input.chapterId, ...at, sections, words, key };
  },
  prompt: (job) => [PROMISE_SYSTEM, PROMISE_SCHEMA, promiseUserMessage(job)],
  interpret: (job, httpOk, body) => {
    const out = interpretPromiseCheck(httpOk, body, job.sections, promiseKnown(job.ctx.positioning, job.chapter, job.sections), sectionRefs(job.ctx.outline));
    // A refused shape is logged with a fixed word only (never the text), as part_draft (N3).
    if (out.refused) console.warn(`generate: promise_check refused a reply shape: ${out.refused.reason}`);
    const { refused: _r, ...rest } = out;
    return rest;
  },
  save: async (store, job, out, run) => {
    let saved: { checked_at: string; inputs_key: string } | null = null;
    try {
      saved = await store.savePromiseCheck({
        ...out.promise!, chapterId: job.chapterId, bookId: job.bookId, userId: run.userId,
        versions: job.sections.map((s) => s.versionId), words: job.words, inputsKey: job.key, checkedAt: run.now.toISOString(),
      });
    } catch (err) {
      console.error(`generate: promise check save failed: ${(err as { code?: string })?.code ?? "unknown"}`);
      out = { ...out, counted: false, code: "server_error" };
    }
    return { out, saved };
  },
  reply: (job, out, saved) => {
    const p = out.promise!;
    return {
      stage: "promise_check", chapter_id: job.chapterId, verdict: p.verdict, reason: p.reason, quote: p.quote, section_id: p.sectionId,
      unsourced: p.unsourced, words: job.words, versions: job.sections.map((s) => s.versionId), ...(saved as object | null),
    };
  },
};

/**
 * cover_blurb v2 (generate v28, E16 Part 8; v1 was E15 Part 5): the back cover
 * blurb in the writer's length and tone, with an optional last line about the
 * author from the pen name's bio. No headline.
 * Checks before any money is spent, in this order: the book is the caller's
 * (not_found, from the read); the positioning is locked; the book has a title
 * (not_enough_facts, missing "title"); with the author line asked for, the pen
 * name has a bio (not_enough_facts, missing "bio": the browser turns the tick
 * off without one, the server refuses it too). Then the handler's monthly and
 * per-minute limits. The server saves nothing: the browser saves the blurb as
 * a version when the writer puts it on the cover. A call the browser leaves
 * still finishes and counts (the tokens are spent).
 */
const coverBlurb: StageDef<"cover_blurb", CoverBlurbContext> = {
  read: (store, input) => store.getCoverBlurbContext(input.bookId),
  check: (input, ctx) => {
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    if (!str(ctx.book.title)) return { fail: "not_enough_facts", extra: { missing: "title" } };
    if (input.authorLine && !bioText(ctx)) return { fail: "not_enough_facts", extra: { missing: "bio" } };
    return { stage: "cover_blurb", ctx, bookId: input.bookId, length: input.length, tone: input.tone, authorLine: input.authorLine };
  },
  prompt: (job) => [COVER_BLURB_SYSTEM, coverBlurbSchema(job), coverBlurbUserMessage(job.ctx, job)],
  interpret: (job, httpOk, body) => interpretCoverBlurb(httpOk, body, job.ctx, job.authorLine),
  reply: (_job, out) => {
    const c = out.coverBlurb!;
    return { stage: "cover_blurb", blurb: c.blurb, words: c.words, unsourced: c.unsourced };
  },
};

/**
 * cover_suggest (E20 Part 1, plan §1): up to 3 cover recipes (layout, palette,
 * title font, title break, picture idea) from fixed lists; the model writes no
 * words for the cover. Checks before any money is spent, in this order: the
 * book is the caller's (not_found, from the read); the positioning is locked;
 * the book has a title (not_enough_facts, missing "title"). Then the handler's
 * monthly and per-minute limits, from server constants only (rule Nov 20). The
 * server saves nothing. A reply with the wrong shape (ai_bad_shape, N3) is
 * failed and not counted; fewer than 3 kept ideas still count. Drops and
 * refusals are logged with fixed words and integers only, never model text.
 */
const coverSuggest: StageDef<"cover_suggest", CoverSuggestContext> = {
  read: (store, input) => store.getCoverSuggestContext(input.bookId),
  check: (input, ctx, random = Math.random) => {
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    if (!str(ctx.book.title)) return { fail: "not_enough_facts", extra: { missing: "title" } };
    return { stage: "cover_suggest", ctx, bookId: input.bookId, maxBreak: bigTitleMax(ctx.book.title), offer: pickOffer(random) };
  },
  prompt: (job) => [coverSuggestSystem(job.offer), COVER_SUGGEST_SCHEMA, coverSuggestUserMessage(job.ctx, job.maxBreak)],
  interpret: (job, httpOk, body) => {
    const out = interpretCoverSuggest(job, httpOk, body);
    if (out.dropped) {
      const w = out.dropped;
      const n = SUGGEST_DROPS.reduce((a, d) => a + w[d], 0);
      console.warn(`generate: cover_suggest dropped ${n} of ${out.listed} ideas: ${SUGGEST_DROPS.map((d) => `${d} ${w[d]}`).join(", ")}`);
    }
    if (out.refused) {
      const { reason, count } = out.refused;
      console.warn(`generate: cover_suggest refused a reply shape: ${reason}${count === null ? "" : " " + count}`);
    }
    const { dropped: _d, refused: _r, listed: _l, ...rest } = out;
    return rest;
  },
  reply: (_job, out) => ({ stage: "cover_suggest", ideas: out.coverSuggest }),
};

/* ── 10 Metadata (v3 stage 1, Part 3) ──
   Four stages, one call each, not streamed. The request is only { stage, bookId }:
   the server reads everything itself through RLS as the caller, and takes no
   text, limit or token count from the browser. They save nothing; the only row
   written is ai_usage. Checks before any money is spent: the book is the
   caller's (not_found, from the read); then, except for meta_shorten, the
   positioning is locked; then the facts (not_enough_facts with missing "brief"
   or "research"). Then the handler's monthly and per-minute limits, with the
   reserve from callReserve. A reply with the wrong form is ai_bad_shape, failed
   and not counted. Drops and refusals are logged with fixed words and counts,
   never model text. */

/** Logs what our code dropped or refused, then takes those fields off the outcome. */
function metaLogged(stage: Stage, out: Outcome & MetaLog): Outcome {
  const { dropped, refused, ...rest } = out;
  if (dropped) {
    const parts = Object.entries(dropped).filter(([, n]) => n > 0).map(([why, n]) => `${why} ${n}`);
    if (parts.length) console.warn(`generate: ${stage} dropped: ${parts.join(", ")}`);
  }
  if (refused) console.warn(`generate: ${stage} refused a reply shape: ${refused.reason}${refused.count === null ? "" : " " + refused.count}`);
  return rest;
}

/** meta_description and meta_keywords: the positioning is locked, the Brief has a topic. */
const metaFacts = (ctx: MetaContext): StageFail | null => {
  if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
  if (!positioningHasTopic(ctx)) return { fail: "not_enough_facts", extra: { missing: "brief" } };
  return null;
};

const descriptionReply = (stage: "meta_description" | "meta_shorten", out: Outcome) => {
  const d = out.metaDescription!;
  return { stage, html: d.html, characters: size(d.html), unsourced: d.unsourced, ...(stage === "meta_description" ? { angles: d.angles } : {}) };
};

/** A first draft of the description from the Brief, the Research (citations only) and the locked Positioning, with up to 3 new angles. */
const metaDescription: StageDef<"meta_description", MetaContext> = {
  read: (store, input) => store.getMetaContext(input.bookId),
  check: (_input, ctx) => metaFacts(ctx) ?? { stage: "meta_description", ctx },
  prompt: (job) => [META_DESCRIPTION_SYSTEM, META_DESCRIPTION_SCHEMA, metaDescriptionUserMessage(job.ctx)],
  interpret: (job, httpOk, body) => metaLogged("meta_description", interpretMetaDescription(job, httpOk, body)),
  reply: (_job, out) => descriptionReply("meta_description", out),
};

/** The SAVED description, only when it is over 4,000 characters with the tags. Nothing else is read. */
const metaShorten: StageDef<"meta_shorten", MetaShortenContext> = {
  read: (store, input) => store.getMetaShortenContext(input.bookId),
  check: (_input, ctx) => {
    const description = str(ctx.description);
    if (size(description) <= META.descriptionChars) return { fail: "nothing_to_shorten" };
    return { stage: "meta_shorten", ctx, description };
  },
  prompt: (job) => [META_SHORTEN_SYSTEM, META_SHORTEN_SCHEMA, metaShortenUserMessage(job.description)],
  interpret: (job, httpOk, body) => metaLogged("meta_shorten", interpretMetaShorten(job, httpOk, body)),
  reply: (_job, out) => descriptionReply("meta_shorten", out),
};

/** Up to 10 keyword phrases. Needs the review insights of 02 Research: they show how readers talk. */
const metaKeywords: StageDef<"meta_keywords", MetaContext> = {
  read: (store, input) => store.getMetaContext(input.bookId),
  check: (_input, ctx) => {
    const fail = metaFacts(ctx);
    if (fail) return fail;
    if (!hasInsights(ctx)) return { fail: "not_enough_facts", extra: { missing: "research" } };
    return { stage: "meta_keywords", ctx };
  },
  prompt: (job) => [META_KEYWORDS_SYSTEM, META_KEYWORDS_SCHEMA, metaKeywordsUserMessage(job.ctx)],
  interpret: (job, httpOk, body) => metaLogged("meta_keywords", interpretMetaKeywords(job, httpOk, body)),
  reply: (_job, out) => ({ stage: "meta_keywords", keywords: out.metaKeywords }),
};

/** 3 to 6 words to search KDP's category list with, from the Brief topic and the locked Positioning. Never a path. */
const metaCategories: StageDef<"meta_categories", MetaCategoryContext> = {
  read: (store, input) => store.getMetaCategoryContext(input.bookId),
  check: (_input, ctx) => {
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    if (!str(ctx.topic)) return { fail: "not_enough_facts", extra: { missing: "brief" } };
    return { stage: "meta_categories", ctx };
  },
  prompt: (job) => [META_CATEGORIES_SYSTEM, META_CATEGORIES_SCHEMA, metaCategoriesUserMessage(job.ctx)],
  interpret: (_job, httpOk, body) => metaLogged("meta_categories", interpretMetaCategories(httpOk, body)),
  reply: (_job, out) => ({ stage: "meta_categories", words: out.metaCategories }),
};

/* ── A+ Content (v3 stage 3, Part 3) ──
   aplus_words: the words of the 5 pictures, one call, not streamed, nothing saved but ai_usage. As the metadata
   stages, the request is only { stage, bookId }. Checks before any money is spent: the positioning is locked, the
   Brief is done and the outline has 3 chapters with a title (not_enough_facts, missing "brief" or "outline").
   A text that KDP would reject is dropped by our code; fewer than 3 usable pictures is ai_bad_shape.
   A book with no cover (Part 12b) has its own system text, and an alt text or prompt that names a cover is dropped. */
const aplusWords: StageDef<"aplus_words", AplusContext> = {
  read: (store, input) => store.getAplusContext(input.bookId),
  check: (_input, ctx) => {
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    if (!aplusBriefDone(ctx)) return { fail: "not_enough_facts", extra: { missing: "brief" } };
    if (aplusChapters(ctx) < APLUS.minChapters) return { fail: "not_enough_facts", extra: { missing: "outline" } };
    return { stage: "aplus_words", ctx };
  },
  prompt: (job) => [aplusWordsSystem(job.ctx), APLUS_WORDS_SCHEMA, aplusWordsUserMessage(job.ctx)],
  interpret: (job, httpOk, body) => metaLogged("aplus_words", interpretAplusWords(job, httpOk, body)),
  reply: (_job, out) => ({ stage: "aplus_words", ...out.aplusWords! }),
};

/* ── Create image (v4, Part 4) ──
   figure_suggest: the words of one figure from one passage, one call, not streamed, nothing saved but ai_usage.
   Checks before any money is spent, in the order of section_improve: the section is in the book (not_found), Write is
   open (outline_not_approved), the positioning is locked, no Generate run is alive, the passage holds no figure
   (selection_has_figure), has at least 2 sentences and at most 1,500 words, and is in the section's text with its
   before and after (selection_not_in_text). These two are for that check only: they do not go to the AI.
   No base version (section_improve has one): that one keeps an Accept from replacing a text that moved. Here nothing
   is saved or replaced. The passage is in the draft or the current version now, and Insert (Part 5) finds its place
   again in the text of that moment.
   A passage that does not fit the type is an answer (fits false, up to 2 other types), so it is counted. */
const figureSuggest: StageDef<"figure_suggest", WriteContext> = {
  read: (store, input) => store.getWriteContext(input.bookId, input.sectionId),
  check: (input, ctx) => {
    if (!locateSection(ctx)) return { fail: "not_found" };
    if (!ctx.book.outline_approved_at && !outlineHasWriting(ctx.outline)) return { fail: "outline_not_approved" };
    if (!ctx.positioning?.locked_at) return { fail: "positioning_not_locked" };
    if (runIsFresh(ctx.run)) return { fail: "run_in_progress" };
    if (holdsFigure(input.selection)) return { fail: "selection_has_figure" };
    const sentences = countSentences(input.selection), words = mdWords(input.selection);
    if (sentences < FIGURE.minSentences) return { fail: "selection_too_short", extra: { sentences } };
    if (words > FIGURE.maxWords) return { fail: "selection_too_long", extra: { words } };
    if (!selectionInText([ctx.draft, ctx.current?.content], input.selection, input.before, input.after)) return { fail: "selection_not_in_text" };
    return { stage: "figure_suggest", ctx, type: input.type, selection: input.selection };
  },
  prompt: (job) => [figureSystem(job.type), figureSchema(job.type), figureUserMessage(job)],
  interpret: (job, httpOk, body) => metaLogged("figure_suggest", interpretFigureSuggest(job, httpOk, body)),
  reply: (_job, out) => ({ stage: "figure_suggest", ...out.figureSuggest! }),
};

// deno-lint-ignore no-explicit-any
export const STAGE_TABLE: { [S in Stage]: StageDef<S, any> } = {
  bio,
  amazon_import: amazonImport,
  brief_help: briefHelp,
  review_insights: reviewInsights,
  positioning_help: positioningHelp,
  drift_check: driftCheck,
  title_ideas: titleIdeas,
  competitor_import: competitorImport,
  outline_ideas: outlineIdeas,
  outline_check: outlineCheck,
  section_write: sectionWrite,
  section_improve: sectionImprove,
  part_improve: partImprove,
  part_draft: partDraft,
  section_check: sectionCheck,
  promise_check: promiseCheck,
  cover_blurb: coverBlurb,
  cover_suggest: coverSuggest,
  meta_description: metaDescription,
  meta_shorten: metaShorten,
  meta_keywords: metaKeywords,
  meta_categories: metaCategories,
  aplus_words: aplusWords,
  figure_suggest: figureSuggest,
};

// deno-lint-ignore no-explicit-any
type AnyDef = StageDef<any, any>;

/** The table entry for a stage. A stage with no entry throws. */
export function stageDef(stage: string): AnyDef {
  if (!Object.hasOwn(STAGE_TABLE, stage)) throw new Error(`generate: unknown stage ${stage}`);
  return STAGE_TABLE[stage as Stage] as AnyDef;
}

/** True when a check returned an error instead of a job. */
export const isFail = (r: Job | StageFail): r is StageFail => "fail" in r;

/** The Messages API request body for a job. */
export function buildRequest(job: Job) {
  const stage = job.stage;
  // section_write streams Markdown with no JSON schema: the handler uses writeRequest.
  if (stage === "section_write") throw new Error("generate: section_write streams, use writeRequest");
  const [system, schema, content] = stageDef(stage).prompt(job);
  return {
    model: MODEL_FOR_STAGE[stage],
    // section_improve (E10.3) and part_improve (E17) set their own, from the passage; every other stage uses its fixed cap.
    max_tokens: "maxTokens" in job ? job.maxTokens : MAX_TOKENS[stage],
    // Sonnet 5.5's lowest thinking setting: no extended thinking for a bio or a copy task.
    thinking: { type: "between_tools" },
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content }],
  };
}

/**
 * What a call can use, for the monthly limit (G3 P7): the input estimate
 * (system and user message, 3 characters a token) plus max_tokens. The same
 * formula section_improve and section_check use for their own reserve.
 */
export function callReserve(request: ReturnType<typeof buildRequest>): number {
  const user = request.messages.map((m) => m.content).join("");
  return estimateTokens(request.system.length + user.length) + request.max_tokens;
}

/** Map a reply for a job. The positioning stages need the job's data to check the reply. */
export function interpretJob(job: Job, httpOk: boolean, body: unknown): Outcome {
  return stageDef(job.stage).interpret(job, httpOk, body);
}

/**
 * Map a reply without the job. Only for bio, amazon_import, brief_help (no
 * sources) and review_insights. positioning_help, drift_check, title_ideas,
 * competitor_import, outline_ideas, outline_check, section_improve, part_improve, part_draft, section_check, promise_check, cover_blurb, cover_suggest, the 4 meta_ stages, aplus_words and figure_suggest need their job's data: they throw (use interpretJob).
 */
export function interpretResponse(stage: Stage, httpOk: boolean, body: unknown, books: Competitor[] = []): Outcome {
  const def = stageDef(stage);
  if (!def.interpretAlone) throw new Error(`generate: ${stage} needs its job, use interpretJob`);
  return def.interpretAlone(httpOk, body, books);
}

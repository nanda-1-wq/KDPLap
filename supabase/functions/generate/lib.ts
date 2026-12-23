/* ═══════════════════════════════════════════════════
   KDP Lab — generate: pure logic (no I/O)
   supabase/functions/generate/lib.ts

   Re-exports the lib/ files, so handler.ts, index.ts and the tests have
   one import. Batch B1 split the old single file:
     lib/limits.ts     stages, models, limits, error codes, CORS, parseInput
     lib/common.ts     small shared helpers (text, prompt data, reply reading)
     lib/numbers.ts    the number rule for every stage, and the sentence split (E12 step 2)
     lib/context.ts    the positioning context shared by three stages
     lib/<stage>.ts    one file per stage: prompt and reply (competitor_import: Batch C2, outline_ideas: E9.1, outline_check: E9.2, section_improve: E10.3, section_check: E10.4, promise_check: E14.5, cover_blurb: E15 Part 5, v2 in E16 Part 8, cover_suggest: E20 Part 1, metadata_ai and metadata_words: v3 stage 1, aplus_ai and aplus_words: v3 stage 3, figures, figure_numbers and figure_suggest: v4)
     lib/stages.ts     the stage table, buildRequest, interpretJob
     lib/types.ts      the Store types (re-exported by handler.ts)
   Tests: lib.test.ts, handler*.test.ts, snapshot.test.ts.
═══════════════════════════════════════════════════ */

export {
  ALLOWED_ORIGINS, APLUS, AUTO_SECTIONS, BODY_BYTES, BRIEF_MAX, CALLS_PER_MINUTE, CHECK, CHECK_TYPES, type CheckType, COPY_MIN_CHARS, corsHeaders, COVER, COVER_LENGTHS, COVER_TONES, type CoverLength, type CoverTone, DEFAULT_MONTHLY_LIMIT, ERROR_STATUS, type ErrorCode, FIGURE, type FigureChoice, type FigureFamily, type GenerateInput, IMPROVE, IMPROVE_ACTIONS, IMPROVE_GROWTH, type ImproveAction, limitError, PART_DRAFT_KINDS, PART_IMPROVE_KINDS, PART_KINDS, type PartKind, partCanDraft, partCanImprove, MAX_AUTHOR_CHARS, MAX_BIO_CHARS, MAX_BODY_BYTES, MAX_BOOKS, MAX_BSR, MAX_COMPETITORS, MAX_EXAMPLE_CHARS, MAX_FINDING_QUOTE, MAX_FINDING_WHY, MAX_FINDINGS, MAX_FLAG_QUOTE, MAX_FLAG_WHY, MAX_FLAGS, MAX_INSIGHT_CHARS, MAX_INSIGHTS, MAX_KEPT_REASON, MAX_PAGE_CHARS, MAX_PROMPT_BOOKS, MAX_PROMPT_SOURCE_CHARS, MAX_PROMPT_SOURCES, MAX_REVIEW_BOX, MAX_REVIEWS, MAX_SOURCE_BODY, MAX_TITLE_CHARS, MAX_TITLE_EXAMPLES, MAX_TITLE_KEYWORDS, MAX_TITLE_OPTIONS, MAX_TITLE_REASON, MAX_TOC, MAX_TOKENS, MAX_TYPE_LABEL, MAX_UNSOURCED, META, META_WORDS, DEFAULT_CHAPTERS, DEFAULT_OUTLINE_WORDS, LENGTH_RANGES, MAX_PROMPT_TOC_CHARS, OUTLINE_MAX, SECTIONS_PER_CHAPTER, MAX_IMPORT_REVIEWS, MIN_PAGE_CHARS, MIN_REVIEWED_BOOKS, MODEL_FOR_STAGE, MODELS, monthStartUtc, parseInput, POS_LIST_MAX, POS_TEXT_MAX, POSITIONING_FIELDS, type PositioningField, PROMISE, PROMISE_VERDICTS, type PromiseVerdict, type Stage, RUN_STALE, SECTION_MAX_CHARS, STAGES, SUGGEST, TIMEOUT_MS, TITLE_IDEAS_PER_CALL, TITLE_MAX, WRITE, WRITE_TIMING,
} from "./lib/limits.ts";
export {
  asData, BOOK_TYPES, bookTypeText, type Outcome, readVoice, wordCount,
} from "./lib/common.ts";
export {
  claimNumbers, MARKER, markUnsourced, numbersIn, sentencesOf, unsourcedList, unsourcedNumbers, withoutFigures,
} from "./lib/numbers.ts";
export {
  COMPETITOR_SCHEMA, COMPETITOR_SYSTEM, competitorUserMessage, type ImportedCompetitor, interpretCompetitorImport, pageRanks,
} from "./lib/competitor_import.ts";
export {
  BIO_SCHEMA, BIO_SYSTEM, bioUserMessage, hasAnyFact, interpretBio, type PenRow, readFacts,
} from "./lib/bio.ts";
export {
  cleanBooks, IMPORT_SCHEMA, IMPORT_SYSTEM, importUserMessage, interpretImport, type PageBook, type TopicRow,
} from "./lib/amazon_import.ts";
export {
  BRIEF_SCHEMA, BRIEF_SYSTEM, type BriefContext, briefKnownText, type BriefSuggestions, briefUserMessage, hasTopic, interpretBriefHelp, promptBooks,
} from "./lib/brief_help.ts";
export {
  bookLabel, cleanInsightList, type Competitor, type InsightLine, type Insights, interpretReviewInsights, REVIEW_SCHEMA, REVIEW_SYSTEM, type ReviewContext, reviewedBooks, reviewUserMessage,
} from "./lib/review_insights.ts";
export {
  hasInsights, hasPositioningText, knownText, type PositioningContext, positioningHasTopic, type PositioningRow, type PositioningValues, positioningValues, promptSources,
} from "./lib/context.ts";
export {
  helpFields, interpretPositioningHelp, POSITIONING_SCHEMA, POSITIONING_SYSTEM, type PositioningSuggestions, positioningUserMessage,
} from "./lib/positioning_help.ts";
export {
  DRIFT_SCHEMA, DRIFT_SYSTEM, type DriftFlag, driftUserMessage, interpretDriftCheck,
} from "./lib/drift_check.ts";
export {
  interpretTitleIdeas, TITLE_SCHEMA, TITLE_SYSTEM, type TitleContext, type TitleIdea, titleIdeasWanted, titleLength, titleUserMessage,
} from "./lib/title_ideas.ts";
export {
  interpretOutline, OUTLINE_SCHEMA, OUTLINE_SYSTEM, type OutlineContext, type OutlineDraft, type OutlineTarget, outlineHasWriting, outlineTarget, outlineUserMessage, promptTocs,
} from "./lib/outline_ideas.ts";
export {
  FINDING_KINDS, type FindingKind, interpretOutlineCheck, keyHash, OUTLINE_CHECK_SCHEMA, OUTLINE_CHECK_SYSTEM, type OutlineCheckContext, outlineCheckKnown, outlineCheckUserMessage, type OutlineFinding, outlineKey, type OutlineRow,
} from "./lib/outline_check.ts";
export {
  bookSoFar, capText, cleanSubset, completeEnd, namedSources, soFarItem, SOURCE_LABEL, stripSourceLabels, cutText, endsMidSentence, estimateTokens, exampleIndex, FORMAT, headingsIn, locateSection, mdWords, NO_NUMBERS, POINT_OF_VIEW,
  runIsFresh, STYLE, tailText, WRITE_SYSTEM, type WriteChapterRow, type WriteContext, writeAim, writeKnown, writeRequest, type WriteSectionRow, writeUserMessage, writeVoice,
} from "./lib/section_write.ts";
export {
  IMPROVE_SCHEMA, IMPROVE_SYSTEM, improveMaxTokens, improveMaxWords, type ImproveJob, type ImproveNotes, type ImproveResult, improveTask, improveUserMessage,
  improveWords, interpretImprove, newNames, normalizeMarkers, selectionInText, type StructureChange, structureChange,
  improveSystem, interpretImproveWith, namesNotIn,
} from "./lib/section_improve.ts";
export {
  ABOUT_IMPROVE_SYSTEM, aboutNewFacts, factsNotIn, interpretPartImprove, NUMBER_WORDS, PART_IMPROVE_SYSTEM, PART_NAME, type PartContext, type PartImproveJob, partImproveSystem, partImproveUserMessage, partKnown, type PartRow,
} from "./lib/part_improve.ts";
export {
  DRAFT_IDEA_WORDS, DRAFT_IDEAS, draftFeatures, draftNewFacts, DROP_CATEGORIES, FEATURE_WORDS, type DraftDropped, type DraftRefused, type DropCategory, interpretPartDraft, isBlankText, type PartDraftContext, type PartDraftJob, type PartDraftKind, type PartDraftResult,
  partDraftSchema, partDraftSystem, partDraftUserMessage,
} from "./lib/part_draft.ts";
export { type Blank, BLANK_ALLOW, BLANK_RE, findBlanks, sameBlanks, withoutBlanks } from "./lib/blanks.ts";
export {
  type CheckArea, type CheckAreas, type CheckJob, checkKeyOf, checkKnown, checkUserMessage, findQuote, hasVoice, interpretSectionCheck, SECTION_CHECK_SCHEMA, SECTION_CHECK_SYSTEM, siblingParts,
  sectionCheckKey, type SectionCheckResult, type SectionFinding, sectionRefs, type SectionRefs, voiceParts, withoutSectionRefs,
} from "./lib/section_check.ts";
export {
  chapterOf, interpretPromiseCheck, PROMISE_SCHEMA, PROMISE_SYSTEM, type PromiseContext, type PromiseJob, promiseKey, promiseKnown, type PromiseResult, type PromiseSection, promiseSections, promiseUserMessage,
} from "./lib/promise_check.ts";
export {
  bioText, cleanAuthorLine, cleanBlurb, COVER_BLURB_AUTHOR_SCHEMA, COVER_BLURB_SCHEMA, COVER_BLURB_SYSTEM, type CoverBlurbChoice, type CoverBlurbContext, type CoverBlurbJob, coverBlurbKnown, type CoverBlurbResult, coverBlurbSchema, coverBlurbUserMessage, interpretCoverBlurb, lengthWords,
} from "./lib/cover_blurb.ts";
export {
  bigTitleMax, bookNameWords, COVER_SUGGEST_SCHEMA, type CoverIdea, type CoverSuggestContext, type CoverSuggestJob, coverSuggestSystem, coverSuggestUserMessage, interpretCoverSuggest, pickOffer, SUGGEST_DROPS, type SuggestDrop, type SuggestOffer, type SuggestRefused, type SuggestShape,
} from "./lib/cover_suggest.ts";
export {
  blocksHtml, type BlockRules, interpretMetaCategories, interpretMetaDescription, interpretMetaKeywords, interpretMetaShorten, markedText, type MetaBlock, type MetaCategoriesJob, type MetaCategoryContext,
  type MetaContext, type MetaDescription, type MetaDescriptionJob, type MetaKeyword, type MetaKeywordsJob, type MetaLog, type MetaShortenContext, type MetaShortenJob, META_CATEGORIES_SCHEMA,
  META_CATEGORIES_SYSTEM, META_DESCRIPTION_SCHEMA, META_DESCRIPTION_SYSTEM, META_KEYWORDS_SCHEMA, META_KEYWORDS_SYSTEM, META_SHORTEN_SCHEMA, META_SHORTEN_SYSTEM, metaCategoriesUserMessage,
  metaDescriptionUserMessage, metaKeywordsUserMessage, metaShortenUserMessage,
} from "./lib/metadata_ai.ts";
export { competitorNamed, contactsIn, emojisIn, findings, freeWord, KEYWORD_RED, keywordRed, repeatKey } from "./lib/metadata_words.ts";
export {
  APLUS_DROPS, APLUS_WORDS_SCHEMA, APLUS_WORDS_SYSTEM, aplusBriefDone, type AplusCard, type AplusChapter, aplusChapters, type AplusContext, type AplusRole, type AplusRoleWords, type AplusWords,
  aplusHasCover, type AplusWordsJob, aplusWordsUserMessage, interpretAplusWords, NO_TEXT,
} from "./lib/aplus_ai.ts";
export { APLUS_RED, aplusRed, type AplusWho, type AplusWhy, aplusWhy, capsRun, chapterWrong } from "./lib/aplus_words.ts";
export { check as checkFigure, drop as dropFigures, dropCut, type Figure, type FigureType, withoutTokens } from "./lib/figures.ts";
export { type UnsourcedNumber, unsourced as unsourcedInFigure } from "./lib/figure_numbers.ts";
export {
  countSentences, FIGURE_ICONS, type FigureJob, figureSchema, type FigureSuggestion, figureSystem, figureUserMessage, holdsFigure, interpretFigureSuggest, otherTypes,
} from "./lib/figure_suggest.ts";
export { sseEvent, ssePing, sseReader, type SseEvent } from "./lib/sse.ts";
export { endPolicy, type EndReason, openRunCount, startWriteRun, stopAllRuns, type WriteJob, type WriteTiming } from "./lib/write_run.ts";
export {
  buildRequest, callReserve, interpretJob, interpretResponse, isFail, type Job, type RunInfo, STAGE_TABLE, type StageDef, stageDef, type StageFail,
} from "./lib/stages.ts";

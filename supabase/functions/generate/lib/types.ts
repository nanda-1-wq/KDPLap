/* generate lib: the Store the handler reads and writes through (types only).
   Moved from handler.ts in Batch B1 without changes. handler.ts re-exports these names. */

import type { Stage } from "./limits.ts";
import type { PenRow } from "./bio.ts";
import type { TopicRow } from "./amazon_import.ts";
import type { BriefContext } from "./brief_help.ts";
import type { ReviewContext } from "./review_insights.ts";
import type { PositioningContext } from "./context.ts";
import type { DriftFlag } from "./drift_check.ts";
import type { TitleContext, TitleIdea } from "./title_ideas.ts";
import type { OutlineContext, OutlineDraft } from "./outline_ideas.ts";
import type { OutlineCheckContext, OutlineFinding } from "./outline_check.ts";
import type { AplusContext } from "./aplus_ai.ts";
import type { WriteContext } from "./section_write.ts";
import type { ImproveAction } from "./limits.ts";
import type { ImproveNotes } from "./section_improve.ts";
import type { CheckAreas, SectionFinding } from "./section_check.ts";
import type { PromiseContext, PromiseResult } from "./promise_check.ts";
import type { CoverBlurbContext } from "./cover_blurb.ts";
import type { CoverSuggestContext } from "./cover_suggest.ts";
import type { PartContext } from "./part_improve.ts";
import type { PartDraftContext } from "./part_draft.ts";
import type { MetaCategoryContext, MetaContext, MetaShortenContext } from "./metadata_ai.ts";

export type UsageRow = {
  user_id: string;
  book_id?: string;                                  // only for stages that work on a book
  stage: Stage;
  model: string;
  input_tokens: number;
  output_tokens: number;
  status: "ok" | "failed" | "stopped";
  counted: boolean;
};

/** Reads run as the caller (RLS). logUsage runs with the service role. Errors throw. */
export interface Store {
  getUserId(): Promise<string | null>;
  getPenName(id: string): Promise<PenRow | null>;
  getTopic(id: string): Promise<TopicRow | null>;
  getBriefContext(bookId: string): Promise<BriefContext | null>;
  /** The book row (id only), through RLS. competitor_import reads nothing else. */
  getBook(bookId: string): Promise<{ id: string } | null>;
  getReviewContext(bookId: string): Promise<ReviewContext | null>;
  getPositioningContext(bookId: string): Promise<PositioningContext | null>;
  /**
   * Save a drift check (service role). Writes only when the row is still
   * unlocked and unchanged since it was read (same updated_at). null = changed.
   */
  saveDriftFlags(s: DriftSave): Promise<{ drift_checked_at: string; updated_at: string } | null>;
  getTitleContext(bookId: string): Promise<TitleContext | null>;
  /** Insert title options as the user (RLS). 0011 caps them at 40 per book: that error has code "options_full". */
  saveTitleOptions(bookId: string, ideas: TitleIdea[]): Promise<SavedTitleOption[]>;
  getOutlineContext(bookId: string): Promise<OutlineContext | null>;
  /**
   * Replace the book's outline as the user (RLS), one transaction (0016
   * replace_outline). Returns the saved chapters with their sections, in
   * order. Refusals throw { code: "has_writing" | "positioning_not_locked" }.
   */
  replaceOutline(bookId: string, outline: OutlineDraft): Promise<unknown[]>;
  /** The positioning context and the saved outline (0016 outline_json), through RLS. */
  getOutlineCheckContext(bookId: string): Promise<OutlineCheckContext | null>;
  /**
   * Save an outline check (service role, 0017: only that role writes
   * outline_checks). One row per book: a new check replaces the last one.
   */
  saveOutlineCheck(s: OutlineCheckSave): Promise<{ checked_at: string; inputs_key: string }>;
  /**
   * section_write (E10.2): the positioning context, the outline (0016
   * outline_json), the section's current version and draft, the previous
   * section's current version and the section's last run, through RLS.
   * null = not the caller's book or no such section in it. soFar
   * (section_write, E12 M8): also the other sections' subheadings.
   */
  getWriteContext(bookId: string, sectionId: string, opts?: { soFar?: boolean }): Promise<WriteContext | null>;
  /** The reserves of the user's running, fresh Generate runs (0020 section_runs, through RLS). */
  sumRunningReserves(userId: string): Promise<number>;
  /**
   * Claim the section (0020 section_run_begin, service role). Creates the
   * usage row (failed, not counted). Refusals throw { code: "version_conflict"
   * | "unsaved_draft" | "run_in_progress" | "section_not_found" }.
   */
  beginSectionRun(a: RunBegin): Promise<{ usageId: number | null; recovered: number | null }>;
  /** Heartbeat and crash copy (0020 section_run_beat). Not an AI call. */
  beatSectionRun(runId: string, content: string, input: number, output: number): Promise<{ running: boolean; stop: boolean }>;
  /** End the run in one transaction (0020 section_run_finish). Throws { code: "run_not_running" } when taken over. */
  finishSectionRun(a: RunFinish): Promise<RunSaved>;
  /**
   * section_improve (E10.3): save a suggestion (service role, 0021: only that
   * role writes section_suggestions; its guard checks the section's owner and
   * book). Returns the new row's id.
   */
  saveSuggestion(s: SuggestionSave): Promise<{ id: string; created_at: string }>;
  /**
   * part_improve (E17 Part 6): the book, its Brief, pen name, positioning and
   * Research, and the part with its current version and draft, through RLS.
   * null = not the caller's book, or a part that is not in it.
   */
  getPartContext(bookId: string, partId: string): Promise<PartContext | null>;
  /**
   * part_improve: save a suggestion (service role, 0035: only that role writes
   * part_suggestions; its guard checks the part's owner and book, and refuses
   * the epigraph and the parts with no text). Returns the new row's id.
   */
  savePartSuggestion(s: PartSuggestionSave): Promise<{ id: string; created_at: string }>;
  /**
   * part_draft (E18): getPartContext and the book's chapter titles in order
   * (chapters of kind "chapter", title only, never their text), through RLS.
   * null = not the caller's book, or a part that is not in it.
   */
  getPartDraftContext(bookId: string, partId: string): Promise<PartDraftContext | null>;
  /**
   * section_check (E10.4): save the last AI check of a section (service role,
   * 0022: only that role writes section_checks; its guard checks the
   * section's owner, book and version). One row per section: an upsert.
   */
  saveSectionCheck(s: SectionCheckSave): Promise<{ checked_at: string; inputs_key: string }>;
  /**
   * promise_check (E14.5): the book's positioning, the outline (0016
   * outline_json), the current versions of the chapter's sections and their
   * runs, through RLS. null = not the caller's book or no such chapter in it.
   */
  getPromiseContext(bookId: string, chapterId: string): Promise<PromiseContext | null>;
  /**
   * promise_check: save the last promise check of a chapter (service role,
   * 0028: only that role writes book_checks; its guard checks the chapter's
   * owner, book, kind, section and versions). One row per chapter: an upsert.
   */
  savePromiseCheck(s: PromiseCheckSave): Promise<{ checked_at: string; inputs_key: string }>;
  /**
   * cover_blurb (E15 Part 5; v2 in E16 Part 8): the book's title and subtitle,
   * its pen name and the pen name's bio, and the positioning, through RLS. Nothing from the Brief or Research (C3 (step A, Oct 31)).
   * null = not the caller's book. The stage saves nothing.
   */
  getCoverBlurbContext(bookId: string): Promise<CoverBlurbContext | null>;
  /**
   * cover_suggest (E20 Part 1): the book's title and subtitle, its pen name and
   * the positioning, through RLS. No bio (Q3), nothing from the Brief or Research.
   * null = not the caller's book. The stage saves nothing.
   */
  getCoverSuggestContext(bookId: string): Promise<CoverSuggestContext | null>;
  /**
   * meta_description and meta_keywords (v3 stage 1, Part 3): the Brief, Research
   * and positioning (as getPositioningContext), the title and subtitle, and the
   * saved keywords of book_metadata, in one book query through RLS. Source bodies
   * are read for the number check only and never sent. null = not the caller's book.
   */
  getMetaContext(bookId: string): Promise<MetaContext | null>;
  /** meta_categories: the Brief topic and the positioning, through RLS. null = not the caller's book. */
  getMetaCategoryContext(bookId: string): Promise<MetaCategoryContext | null>;
  /** meta_shorten: the SAVED description of book_metadata, through RLS (null when no row yet). null = not the caller's book. */
  getMetaShortenContext(bookId: string): Promise<MetaShortenContext | null>;
  /**
   * aplus_words (v3 stage 3, Part 3): the Brief, Research and positioning (as getPositioningContext), the title
   * and subtitle, the pen name, the saved outline (outline_json, 0016) and whether the book has a cover (its
   * cover_designs row has a layer, Part 12b), through RLS. The Research and the pen name are for the checks only
   * and never sent. null = not the caller's book.
   */
  getAplusContext(bookId: string): Promise<AplusContext | null>;
  getMonthlyLimit(): Promise<number | null>;          // null = no settings row yet
  sumCountedTokensSince(userId: string, iso: string): Promise<number>;
  countCallsSince(userId: string, iso: string): Promise<number>;
  logUsage(row: UsageRow): Promise<void>;
}

export type SavedTitleOption = TitleIdea & { id: string; shortlisted: boolean; created_at: string };

export type OutlineCheckSave = { bookId: string; userId: string; findings: OutlineFinding[]; inputsKey: string; checkedAt: string };

export type SuggestionSave = {
  userId: string; bookId: string; sectionId: string; action: ImproveAction; instruction: string | null;
  baseVersionId: string | null; selection: string; output: string; flagged: number; notes: ImproveNotes;
};

/**
 * part_improve (E17 Part 6): the same row as a section's, for a part (0035
 * part_suggestions). part_draft (E18, 0036): action "ai_draft", selection "",
 * notes {} or, for a dedication, { ideas } (the 3 lines).
 */
export type PartSuggestionSave = Omit<SuggestionSave, "sectionId" | "action" | "notes"> & {
  partId: string;
  action: ImproveAction | "ai_draft";
  notes: ImproveNotes | { ideas?: string[] };
};

export type SectionCheckSave = {
  sectionId: string; bookId: string; userId: string; versionId: string; findings: SectionFinding[]; areas: CheckAreas;
  words: number; inputsKey: string; checkedAt: string;
};

export type PromiseCheckSave = PromiseResult & {
  chapterId: string; bookId: string; userId: string; versions: string[]; words: number; inputsKey: string; checkedAt: string;
};

export type DriftSave = { bookId: string; userId: string; flags: DriftFlag[]; checkedAt: string; readUpdatedAt: string };

export type RunBegin = { userId: string; bookId: string; sectionId: string; runId: string; baseVersionId: string | null; reserved: number; model: string };
export type RunFinish = {
  runId: string; text: string; partial: boolean; endReason: string; status: "ok" | "stopped" | "failed";
  counted: boolean; input: number; output: number; estimated: boolean;
};
export type RunSaved = { version_id: string | null; version_no: number | null; word_count: number | null; current: boolean; partial: boolean; conflict: boolean;
  /** 0020: the text was cut at 100,000 characters (saved as a partial). */
  capped: boolean };

/* ═══════════════════════════════════════════════════
   KDP Lab — Supabase Client & Auth Helpers
   /js/supabase.js

   Load AFTER the supabase-js UMD bundle:
     <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
     <script src="<depth>/js/supabase.js"></script>
═══════════════════════════════════════════════════ */

const SUPABASE_URL      = 'https://hmtxnbgfzwqawfulwwrg.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhtdHhuYmdmendxYXdmdWx3d3JnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxNDM2NjYsImV4cCI6MjA5NTcxOTY2Nn0.VsVQF4YymMAr5d_P709Zw8C2-5gr3FSggbIbcc3zh4I';

// Show the "Continue with Google" button (provider enabled in Supabase).
const GOOGLE_ENABLED = true;

// Shared client — accessible as window.sb if needed
window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Where each topic count came from, and when (migration 0006).
const TOPIC_SOURCES = 'winning_source, winning_set_at, dead_source, dead_set_at, authority_source, authority_set_at';

// The step 03 positioning row, as the book page reads it (migration 0010).
const POSITIONING_COLS = 'one_sentence, reader_promise, approach, lacks, selling_points, focus_tags, drift_flags, drift_checked_at, locked_at, updated_at';
const TITLE_OPTION_COLS = 'id, title, subtitle, reason, keywords, unsourced, shortlisted, created_at';

// 09 Cover (migration 0030). The design fields an autosave may write, and the columns each read returns.
const COVER_DESIGN_FIELDS = ['layers', 'bg', 'fmt', 'layout', 'last_remap'];
const COVER_ASSET_COLS = 'id, source, mime, path, remote, width, height, bytes, transparent, rights_at, credit, origin_book_id, name, created_at';
// 0031 cover_assets.name: control characters out, spaces folded, 200 characters at most (null: the database names it by source).
function coverAssetName(v) {
  const s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim();
  return s ? [...s].slice(0, 200).join('').trim() : null;
}
// The Edge Function "stock": { data } or { error: { code } } (a non-2xx reply carries { error: code }).
// E16.2: stock v2 adds retry_after_s (a whole number, 1 to 120) to a Pixabay pick that stays busy; it is passed on
// as error.retry_after_s only when it is in that range. stock v1 never sends it (the error is then { code } only).
async function invokeStock(body) {
  let res;
  try { res = await window.sb.functions.invoke('stock', { body }); } catch (err) { return { data: null, error: { code: 'network' } }; }
  if (!res.error) return { data: res.data, error: null };
  const ctx = res.error.context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const b = await ctx.json();
      if (b && typeof b.error === 'string') {
        const r = b.retry_after_s;
        return { data: null, error: Number.isInteger(r) && r >= 1 && r <= 120 ? { code: b.error, retry_after_s: r } : { code: b.error } };
      }
    } catch (err) { /* not JSON */ }
    return { data: null, error: { code: ctx.status === 401 ? 'unauthorized' : 'server_error' } };
  }
  return { data: null, error: { code: 'network' } };
}
// 10 Metadata (v3 0042). The columns the writer's screen may write. Never locked_at, needs_review or review_reasons
// (only the 0042 RPCs and triggers write them), never the keys or the times, never language (fixed 'en', plan D7).
const METADATA_FIELDS = Object.freeze(['author_first', 'author_last', 'edition', 'contributors', 'description', 'unsourced',
  'keywords', 'categories', 'explicit', 'age_min', 'age_max', 'rights', 'ai_used', 'ai_text', 'ai_images', 'ai_translations',
  'ai_tools', 'isbn_choice']);
const DESCRIPTION_VERSION_COLS = 'id, body, source, created_at';
// The 0042 refusals, named for the screen (Parts 5 to 7): error.kind is the exception's name. P0001 metadata_locked
// (a KDP name while 10 is locked; error.lockedBook is the book id from the hint), metadata_rpc (a lock or review
// value written directly). P0002 book_not_found and metadata_not_found are also notFound.
const METADATA_P0001 = ['metadata_locked', 'metadata_rpc', 'metadata_fixed', 'metadata_owner'];
function metadataError(error) {
  if (!error) return error;
  if (error.code === 'P0001' && METADATA_P0001.includes(error.message)) {
    error.kind = error.message;
    if (error.message === 'metadata_locked') error.lockedBook = error.hint || null;
  } else if (error.code === 'P0002') {
    error.kind = error.message;
    error.notFound = true;
  }
  return error;
}
const COVER_HISTORY_COLS = 'id, reason, fmt, bg, layout, created_at';
const MY_LAYOUT_COLS = 'id, name, from_book_id, from_title, fmt, bg, layers, thumb, exported_at';

// "0 rows = not found": an update or select that must hit one row, and a
// delete with count: 'exact'. Both put notFound: true on the error.
const notFound = (msg) => Object.assign(new Error(msg), { notFound: true });
function oneRow(data, error, msg) {
  if (error) return { data: null, error };
  if (!data.length) return { data: null, error: notFound(msg) };
  return { data: data[0], error: null };
}
// The settings row, read once per page (ensureUserSettings); updateSettings replaces it.
let settingsRead = null, settingsFor = null;

function counted(error, count, msg) {
  if (error) return { error };
  if (!count) return { error: notFound(msg) };
  return { error: null };
}

/**
 * A POST to the generate function with a plain fetch (generateStream, improve,
 * sectionCheck, promiseCheck): the user's JWT and the anon key, like functions.invoke sends.
 * onSent runs right after the request is handed to the network.
 * → { res }, or { fail: 'unauthorized' | 'aborted' | 'network' } ('aborted' only when signal aborted it).
 */
async function postGenerate(input, { signal, onSent } = {}) {
  const session = await window.kdp.getSession();
  if (!session) return { fail: 'unauthorized' };
  try {
    const sent = fetch(`${SUPABASE_URL}/functions/v1/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.access_token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal
    });
    if (onSent) onSent();
    return { res: await sent };
  } catch (err) {
    return { fail: signal && signal.aborted ? 'aborted' : 'network' };
  }
}

/** A JSON reply of a stage that is not streamed (improve, sectionCheck, promiseCheck): the data, or the error code with words. */
function generateReply(res, body, stage) {
  if (res.ok && body && typeof body === 'object' && body.stage === stage) return { data: body, error: null };
  if (body && typeof body.error === 'string') {
    return { data: null, error: { code: body.error, words: Number.isInteger(body.words) ? body.words : null } };
  }
  return { data: null, error: { code: res.status === 401 ? 'unauthorized' : 'server_error' } };
}

window.kdp = {

  googleEnabled: GOOGLE_ENABLED,

  /* ── Auth ─────────────────────────────────────── */

  async signUp(name, email, password) {
    return window.sb.auth.signUp({
      email,
      password,
      // The link in the confirmation email comes back to the log in page. If that address is not in
      // Supabase's Redirect URLs, Supabase uses the Site URL, as before.
      options: { data: { full_name: name }, emailRedirectTo: new URL('login.html', location.href).href }
    });
  },

  async signIn(email, password) {
    return window.sb.auth.signInWithPassword({ email, password });
  },

  async signInWithGoogle(redirectTo) {
    return window.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
  },

  async signOut() {
    await window.sb.auth.signOut();
  },

  async resendConfirmation(email) {
    return window.sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: new URL('login.html', location.href).href } });
  },

  async resetPassword(email, page = 'reset-password.html') {
    // Resolved against the current page, so it also works under a sub-path (GitHub Pages).
    // From app/settings.html the page is '../reset-password.html'.
    const redirectTo = new URL(page, location.href).href;
    return window.sb.auth.resetPasswordForEmail(email, { redirectTo });
  },

  /** The 6-digit code from the reset email. A right code signs the user in, so updatePassword works. */
  async verifyResetCode(email, token) {
    return window.sb.auth.verifyOtp({ email, token, type: 'recovery' });
  },

  /** The tokens of an email link. js/auth.js takes them out of the address before this file loads. */
  async startSession(access_token, refresh_token) {
    return window.sb.auth.setSession({ access_token, refresh_token });
  },

  async updatePassword(password) {
    return window.sb.auth.updateUser({ password });
  },

  /** Subscribe to auth events (e.g. PASSWORD_RECOVERY). Returns the subscription. */
  onAuthChange(callback) {
    const { data } = window.sb.auth.onAuthStateChange(callback);
    return data.subscription;
  },

  async getSession() {
    const { data } = await window.sb.auth.getSession();
    return data.session;
  },

  async getUser() {
    const { data } = await window.sb.auth.getUser();
    return data.user;
  },

  /**
   * Guard a page: if no active session, redirect to loginPath.
   * Returns the user object if authenticated.
   * Usage: const user = await kdp.requireAuth('../login.html');
   */
  async requireAuth(loginPath) {
    const session = await this.getSession();
    if (!session) {
      // A new person who comes back from Google while sign-ups are closed: the log in page says so.
      const closed = /[#?&]error_code=signup_disabled\b/.test(location.hash + location.search);
      location.replace(loginPath + (closed ? '#error_code=signup_disabled' : ''));
      return null;
    }
    return session.user;
  },

  /* ── Books ────────────────────────────────────── */

  // Puzzle books (parked generators) have no table since the E2 data model.
  // `notice` marks this as expected, so pages show it calmly, not as a failure.
  async saveBook() {
    const error = new Error('Saving puzzle books returns in a later version.');
    error.notice = true;
    return { error };
  },

  /**
   * Books for the Books page, with pen name, brief length, and each section's
   * word target, status, "Needs review" and the words of its current version
   * (E12 fix batch 3, item 1: the card word bar). One query.
   */
  async listBooks() {
    return window.sb
      .from('books')
      .select(`id, title, subtitle, status, completed_at, current_step, updated_at, topic_id,
               pen_names ( name ),
               book_briefs ( length_range, target_words, topic_text ),
               chapters ( needs_review,
                 sections ( word_target, status, needs_review,
                   current:section_versions!sections_current_version_id_fkey ( word_count ) ) ),
               book_metadata ( locked_at )`)
      .order('updated_at', { ascending: false });
  },

  /** Words added this month (0026 words_month, rule 1): data { month_start, words }. */
  async getWordsMonth() {
    const { data, error } = await window.sb.rpc('words_month');
    return { data: error ? null : data, error };
  },

  /**
   * Marks the book completed (0026 complete_book: the server checks the rule).
   * data is completed_at. error.message: outline_not_approved, book_empty,
   * section_not_final, section_no_text, needs_review (error.details says how many).
   */
  async completeBook(id) {
    const { data, error } = await window.sb.rpc('complete_book', { p_book_id: id });
    return { data: error ? null : data, error };
  },

  /** The book's status only (the book page reads it again when a completed book opens a step). */
  async getBookStatus(id) {
    const { data, error } = await window.sb
      .from('books')
      .select('status, completed_at, updated_at')
      .eq('id', id)
      .maybeSingle();
    return { data: error ? null : data, error };
  },

  /** Reopen: back to In progress (RLS allows it; 0026 clears completed_at). 0 rows is an error. */
  async reopenBook(id) {
    const { data, error } = await window.sb
      .from('books')
      .update({ status: 'in_progress' })
      .eq('id', id)
      .select('id, status, completed_at, updated_at');
    return oneRow(data, error, 'Book not found.');
  },

  /**
   * One book for the book page, with its Brief, pen name, and source topic.
   * Also the counts step 02 needs for its done mark: all competitors and the
   * research rows of kind 'source' (personal notes do not count), and the
   * step 03 positioning row (null before the first save), and the step 04
   * title fields. Step 05: the outline approval, how many chapters there are
   * and how many are marked "Needs review" (unlock of 03). v3 0042: the 10
   * mark (book_metadata locked_at, needs_review, review_reasons; null before
   * the first open of 10), for the rail on every step, and its updated_at for
   * the Saved line of 10.
   * data is null when the id is not the user's (RLS).
   */
  async getBook(id) {
    return window.sb
      .from('books')
      .select(`id, title, subtitle, status, completed_at, current_step, updated_at, topic_id, pen_name_id, series_name, series_number,
               title_needs_review, title_examples, outline_approved_at,
               pen_names ( id, name, voice ),
               topics ( id, name, checks_passed ),
               book_briefs ( topic_text, target_reader, reader_problem, promise_draft, book_type, book_type_label,
                             trim_size, length_range, target_words, chapter_count, options, updated_at ),
               competitors ( count ),
               real_sources:research_sources ( count ),
               chapters ( count ),
               review_chapters:chapters ( count ),
               positioning ( ${POSITIONING_COLS} ),
               book_metadata ( locked_at, needs_review, review_reasons, updated_at )`)
      .eq('id', id)
      .eq('real_sources.kind', 'source')
      .eq('review_chapters.needs_review', true)
      .maybeSingle();
  },

  /**
   * Writes the given Brief fields (step 01). The caller trims and sends null
   * for an empty field; the database checks lengths and options (migration 0007).
   * RLS hides other users' rows, so an update that matches no row is an error.
   */
  async updateBrief(bookId, fields) {
    const { data, error } = await window.sb
      .from('book_briefs')
      .update(fields)
      .eq('book_id', bookId)
      .select('book_id, updated_at');
    return oneRow(data, error, 'Book not found.');
  },

  /**
   * Writes the given books fields from the Brief (pen_name_id, series_name, series_number).
   * RLS checks the pen name is the user's own. 0 rows is an error. While 10 is
   * locked a changed pen name refuses the whole update (0042): error.kind
   * 'metadata_locked', error.lockedBook the book id.
   */
  async updateBook(id, fields) {
    const { data, error } = await window.sb
      .from('books')
      .update(fields)
      .eq('id', id)
      .select('id, updated_at');
    return oneRow(data, metadataError(error), 'Book not found.');
  },

  /**
   * Records the furthest step reached. Only moves forward: a book already at
   * this step or later is left alone (0 rows is not an error here).
   */
  async setCurrentStep(id, step) {
    const { error } = await window.sb
      .from('books')
      .update({ current_step: step })
      .eq('id', id)
      .lt('current_step', step);
    return { error };
  },

  /** Pen names for the Brief's picker. */
  async listPenNameOptions() {
    return window.sb
      .from('pen_names')
      .select('id, name, voice')
      .order('name', { ascending: true });
  },

  /** Creates a book and its Brief in one transaction (supabase/migrations/0002). Returns the new id. */
  async createBook(topicId, topicText) {
    return window.sb.rpc('create_book', {
      p_topic_id: topicId || null,
      p_topic_text: topicText || null
    });
  },

  /**
   * Sets books.title (the working title; step 04 writes the same field).
   * The caller trims it; the database allows 1 to 200 characters (migration 0003).
   * RLS hides other users' rows, so an update that matches no row is an error.
   * A changed title is refused while 10 is locked (0042): error.kind 'metadata_locked'.
   */
  async renameBook(id, title) {
    const { data, error } = await window.sb
      .from('books')
      .update({ title })
      .eq('id', id)
      .select('id, title, updated_at');
    return oneRow(data, metadataError(error), 'Book not found.');
  },

  /** What a delete removes: chapters, section versions, research notes. Two queries. */
  /**
   * What a delete removes, for the Delete dialog. Counts for lists, true/false
   * for one-row parts. The Brief always exists, so it is not counted.
   */
  async getBookCounts(id) {
    const count = (table) => window.sb.from(table).select('book_id', { count: 'exact', head: true }).eq('book_id', id);
    const [chapters, research, competitors, titles, insights, positioning] = await Promise.all([
      // sections and section_versions have two links (section_id, current_version_id); name the one to follow.
      window.sb
        .from('chapters')
        .select('id, sections ( section_versions!section_versions_section_id_fkey ( count ) )')
        .eq('book_id', id),
      count('research_sources'),
      count('competitors'),
      count('title_options'),
      count('research_insights'),
      count('positioning')
    ]);
    const error = [chapters, research, competitors, titles, insights, positioning].map((r) => r.error).find(Boolean);
    if (error) return { data: null, error };
    const versions = chapters.data.reduce((sum, c) =>
      sum + (c.sections || []).reduce((s, sec) => s + ((sec.section_versions && sec.section_versions[0] && sec.section_versions[0].count) || 0), 0), 0);
    return {
      data: {
        chapters: chapters.data.length,
        versions,
        research: research.count || 0,
        competitors: competitors.count || 0,
        titles: titles.count || 0,
        insights: (insights.count || 0) > 0,
        positioning: (positioning.count || 0) > 0
      },
      error: null
    };
  },

  /**
   * Deletes the book row. Every child table cascades (supabase/migrations/0001).
   * RLS hides other users' rows, so a delete that removes nothing is an error.
   */
  async deleteBook(id) {
    const { error, count } = await window.sb
      .from('books')
      .delete({ count: 'exact' })
      .eq('id', id);
    return counted(error, count, 'Book not found.');
  },

  /* ── Research (step 02) ───────────────────────── */

  /**
   * The citations of the book's sources (kind 'source', oldest first), for
   * the Brief "Copy from 02 Research" button. Notes are left out.
   */
  async listSourceCitations(bookId) {
    const { data, error } = await window.sb
      .from('research_sources')
      .select('citation')
      .eq('book_id', bookId)
      .eq('kind', 'source')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true });
    return { data: error ? null : (data || []).map((r) => r.citation).filter((c) => typeof c === 'string' && c.trim()), error };
  },

  /**
   * Everything step 02 shows: competitors and sources (oldest first) and the
   * review insights row (null before the first analysis). Three queries.
   */
  async listResearch(bookId) {
    const [comps, sources, insights] = await Promise.all([
      window.sb
        .from('competitors')
        .select('id, title, author, bsr, reviews, rating, toc, low_reviews, high_reviews, is_authority, created_at')
        .eq('book_id', bookId)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true }),
      window.sb
        .from('research_sources')
        .select('id, kind, body, citation, created_at')
        .eq('book_id', bookId)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true }),
      window.sb
        .from('research_insights')
        .select('loves, hates, gaps, analyzed_at, inputs_key, updated_at')
        .eq('book_id', bookId)
        .maybeSingle()
    ]);
    const error = comps.error || sources.error || insights.error;
    if (error) return { data: null, error };
    return { data: { competitors: comps.data, sources: sources.data, insights: insights.data }, error: null };
  },

  /**
   * Adds one competitor. The caller trims and checks the limits; the database
   * checks them too and allows at most 10 per book (migration 0008:
   * error.code 'P0001', message 'competitor_limit').
   */
  async addCompetitor(bookId, fields) {
    const { data, error } = await window.sb
      .from('competitors')
      .insert({ ...fields, book_id: bookId })
      .select('id, title, author, bsr, reviews, rating, toc, low_reviews, high_reviews, is_authority, created_at')
      .single();
    return { data, error };
  },

  /**
   * Copies page-1 books from Topic Lab into the book's competitors in ONE
   * insert (all rows or none). rows: [{ title, author, bsr, reviews, rating }].
   */
  async copyCompetitors(bookId, rows) {
    const { data, error } = await window.sb
      .from('competitors')
      .insert(rows.map((r) => ({ ...r, book_id: bookId })))
      .select('id, title, author, bsr, reviews, rating, toc, low_reviews, high_reviews, is_authority, created_at');
    return { data, error };
  },

  /** Saves a competitor. 0 rows (gone, or not the user's) is an error. */
  async updateCompetitor(id, fields) {
    const { data, error } = await window.sb
      .from('competitors')
      .update(fields)
      .eq('id', id)
      .select('id, title, author, bsr, reviews, rating, toc, low_reviews, high_reviews, is_authority, created_at');
    return oneRow(data, error, 'Competitor not found.');
  },

  async deleteCompetitor(id) {
    const { error, count } = await window.sb
      .from('competitors')
      .delete({ count: 'exact' })
      .eq('id', id);
    return counted(error, count, 'Competitor not found.');
  },

  /** Adds a source or a personal note. A source needs a citation (migration 0008). */
  async addSource(bookId, fields) {
    const { data, error } = await window.sb
      .from('research_sources')
      .insert({ ...fields, book_id: bookId })
      .select('id, kind, body, citation, created_at')
      .single();
    return { data, error };
  },

  async updateSource(id, fields) {
    const { data, error } = await window.sb
      .from('research_sources')
      .update(fields)
      .eq('id', id)
      .select('id, kind, body, citation, created_at');
    return oneRow(data, error, 'Source not found.');
  },

  async deleteSource(id) {
    const { error, count } = await window.sb
      .from('research_sources')
      .delete({ count: 'exact' })
      .eq('id', id);
    return counted(error, count, 'Source not found.');
  },

  /** The included page-1 books of a topic, in page order, for "Copy from Topic Lab". */
  async listTopicPicks(topicId) {
    return window.sb
      .from('topic_page_books')
      .select('id, position, title, author, bsr, reviews, rating, sponsored')
      .eq('topic_id', topicId)
      .eq('included', true)
      .order('position', { ascending: true });
  },

  /**
   * Saves the review insights (one row per book). lists = { loves, hates, gaps },
   * each [{ text, from: [title], edited }] (shape checked by migration 0008).
   * With analyzedAt (a new analysis) the row is created or replaced, with
   * inputsKey: the fingerprint of the reviewed competitors it read (0014,
   * for "Out of date"). Without analyzedAt only the lines change (an edit or
   * a removal) and the fingerprint stays.
   * v3: move the save of a new analysis to the server (generate), so the AI
   * label is set server-side when other users join.
   */
  async saveInsights(bookId, lists, analyzedAt, inputsKey) {
    const row = { loves: lists.loves, hates: lists.hates, gaps: lists.gaps };
    const q = analyzedAt
      ? window.sb.from('research_insights').upsert({ ...row, book_id: bookId, analyzed_at: analyzedAt, inputs_key: inputsKey || null }, { onConflict: 'book_id' })
      : window.sb.from('research_insights').update(row).eq('book_id', bookId);
    const { data, error } = await q.select('loves, hates, gaps, analyzed_at, inputs_key, updated_at');
    return oneRow(data, error, 'Insights not found.');
  },

  /* ── Positioning (step 03) ────────────────────── */

  /** The positioning row, or null before the first save. */
  async getPositioning(bookId) {
    return window.sb
      .from('positioning')
      .select(POSITIONING_COLS)
      .eq('book_id', bookId)
      .maybeSingle();
  },

  /**
   * Saves the given text fields. The first save creates the row (upsert).
   * The caller trims and checks limits; migration 0010 checks them too.
   * A locked row refuses edits: error.code 'P0001', message 'positioning_locked'.
   * Any text change clears drift_checked_at (the returned row shows it).
   */
  async savePositioning(bookId, fields) {
    const { data, error } = await window.sb
      .from('positioning')
      .upsert({ ...fields, book_id: bookId }, { onConflict: 'book_id' })
      .select(POSITIONING_COLS);
    return oneRow(data, error, 'Book not found.');
  },

  /**
   * Keeps a drift flag with a reason (or undoes that). Only status and reason
   * may change; the flags themselves come from the server (migration 0010:
   * 'drift_flags_server_only').
   */
  async saveDriftFlags(bookId, flags) {
    const { data, error } = await window.sb
      .from('positioning')
      .update({ drift_flags: flags })
      .eq('book_id', bookId)
      .select(POSITIONING_COLS);
    return oneRow(data, error, 'Positioning not found.');
  },

  /**
   * Approve and lock. The database checks the required fields, a current
   * drift check and no open flag ('positioning_not_ready', with the reason in
   * error.details), and sets locked_at from its own clock.
   * 0 rows = already locked or gone; the caller reloads.
   */
  async lockPositioning(bookId) {
    const { data, error } = await window.sb
      .from('positioning')
      .update({ locked_at: new Date().toISOString() })
      .eq('book_id', bookId)
      .is('locked_at', null)
      .select(POSITIONING_COLS);
    if (error) return { data: null, error };
    return { data: data[0] || null, error: null };
  },

  /**
   * Unlock (migration 0010, one transaction). Marks the title, every chapter
   * and every written section "Needs review". Nothing is deleted.
   * Returns { title, chapters, written_chapters }. error.code 'P0002' = not locked.
   */
  async unlockPositioning(bookId) {
    return window.sb.rpc('unlock_positioning', { p_book_id: bookId });
  },

  /** What an unlock marks, for the confirm dialog: chapters and chapters with writing (a version or a draft, 0018). */
  async getUnlockImpact(bookId) {
    const { data, error } = await window.sb
      .from('chapters')
      .select('id, sections ( current_version_id, section_drafts ( section_id ) )')
      .eq('book_id', bookId);
    if (error) return { data: null, error };
    const drafted = (s) => (Array.isArray(s.section_drafts) ? s.section_drafts.length > 0 : !!s.section_drafts);
    const written = data.filter((c) => (c.sections || []).some((s) => s.current_version_id || drafted(s))).length;
    return { data: { chapters: data.length, written }, error: null };
  },

  /* ── Title (step 04) ──────────────────────────── */

  /**
   * What step 04 needs besides the book row: the saved title options (oldest
   * first) and the step 02 competitors for the title checks.
   */
  async getTitleData(bookId) {
    const [options, competitors] = await Promise.all([
      window.sb.from('title_options').select(TITLE_OPTION_COLS).eq('book_id', bookId).order('created_at').order('id'),
      window.sb.from('competitors').select('title, author').eq('book_id', bookId)
    ]);
    const error = options.error || competitors.error;
    if (error) return { data: null, error };
    return { data: { options: options.data, competitors: competitors.data }, error: null };
  },

  /** Star or unstar a title option. Only this field may change (migration 0011). */
  async setShortlisted(id, on) {
    const { data, error } = await window.sb
      .from('title_options')
      .update({ shortlisted: !!on })
      .eq('id', id)
      .select(TITLE_OPTION_COLS);
    return oneRow(data, error, 'Option not found.');
  },

  /** Remove one option. A starred option is never removed: unstar it first. */
  async removeTitleOption(id) {
    const { error, count } = await window.sb
      .from('title_options')
      .delete({ count: 'exact' })
      .eq('id', id)
      .eq('shortlisted', false);
    return counted(error, count, 'Option not found or starred.');
  },

  /**
   * "Use this title": writes books.title and books.subtitle. clearReview also
   * clears "Needs review"; the database allows that only while the
   * positioning is locked (0011: 'positioning_not_locked'). Combined limit
   * 200 characters (title + ": " + subtitle). A changed title or subtitle is
   * refused while 10 is locked (0042): error.kind 'metadata_locked'.
   */
  async useTitle(bookId, title, subtitle, clearReview) {
    const fields = { title, subtitle };
    if (clearReview) fields.title_needs_review = false;
    const { data, error } = await window.sb
      .from('books')
      .update(fields)
      .eq('id', bookId)
      .select('id, title, subtitle, title_needs_review, updated_at');
    return oneRow(data, metadataError(error), 'Book not found.');
  },

  /* ── Outline (step 05) ────────────────────────── */

  /**
   * The book's outline: chapters in order (Introduction first, Conclusion
   * last), each with its sections in order. One call (migration 0016
   * outline_json, under RLS). [] before the first chapter.
   */
  async getOutline(bookId) {
    const { data, error } = await window.sb.rpc('outline_json', { p_book_id: bookId });
    return { data: error ? null : (data || []), error };
  },

  /** Writes chapter fields (title, objective, include_examples, include_exercise). 0 rows is an error. */
  async updateChapter(id, fields) {
    const { data, error } = await window.sb
      .from('chapters')
      .update(fields)
      .eq('id', id)
      .select('id, updated_at');
    return oneRow(data, error, 'Chapter not found.');
  },

  /**
   * "Mark all as reviewed" (E12 fix batch 3, item 4): clears "Needs review" on
   * every marked section of these chapters, in one update (all or none).
   * data: the rows it changed ([{ id, updated_at }]); another tab may have
   * cleared some already, so it can be fewer than the page counted.
   */
  async markSectionsReviewed(chapterIds) {
    const { data, error } = await window.sb
      .from('sections')
      .update({ needs_review: false })
      .in('chapter_id', chapterIds)
      .eq('needs_review', true)
      .select('id, updated_at');
    return { data: error ? null : data || [], error };
  },

  /** Writes section fields (title, word_target; status in step 06). 0 rows is an error. */
  async updateSection(id, fields) {
    const { data, error } = await window.sb
      .from('sections')
      .update(fields)
      .eq('id', id)
      .select('id, updated_at');
    return oneRow(data, error, 'Section not found.');
  },

  /**
   * Adds an untitled chapter with one section before the Conclusion (0016;
   * on an empty book also the Introduction and the Conclusion). Returns the
   * new chapter id. error.message 'outline_full' = 30 chapters.
   */
  async addChapter(bookId) {
    return window.sb.rpc('add_chapter', { p_book_id: bookId });
  },

  /** Adds an empty section at the end of a chapter. error.message 'sections_full' = 12 already. */
  async addSection(chapterId, position) {
    const { data, error } = await window.sb
      .from('sections')
      .insert({ chapter_id: chapterId, position })
      .select('id, position, title, word_target, status, needs_review, current_version_id');
    return oneRow(data, error, 'Chapter not found.');
  },

  /** Deletes a chapter and its sections. error.message 'has_writing' when a section has writing. */
  async deleteChapter(id) {
    const { error, count } = await window.sb.from('chapters').delete({ count: 'exact' }).eq('id', id);
    return counted(error, count, 'Chapter not found.');
  },

  /** Deletes one section. error.message 'has_writing' when it has writing. */
  async deleteSection(id) {
    const { error, count } = await window.sb.from('sections').delete({ count: 'exact' }).eq('id', id);
    return counted(error, count, 'Section not found.');
  },

  /**
   * Saves the order of the chapters (ids of kind 'chapter', in the new
   * order). The Introduction stays first, the Conclusion last (0016).
   * error.message 'outline_changed' when the chapters changed meanwhile.
   */
  async reorderChapters(bookId, ids) {
    return window.sb.rpc('reorder_chapters', { p_book_id: bookId, p_ids: ids });
  },

  /**
   * The last AI outline check (0017 outline_checks, written by the generate
   * function only): { findings, inputs_key, checked_at }, or null before the first.
   */
  async getOutlineCheck(bookId) {
    const { data, error } = await window.sb
      .from('outline_checks')
      .select('findings, inputs_key, checked_at')
      .eq('book_id', bookId)
      .maybeSingle();
    return { data: error ? null : data, error };
  },

  /** The outline approval time (null = not approved). Read again after an edit that may have changed nothing. */
  async getOutlineApproval(bookId) {
    const { data, error } = await window.sb
      .from('books')
      .select('outline_approved_at')
      .eq('id', bookId)
      .maybeSingle();
    if (error) return { data: null, error };
    if (!data) return { data: null, error: { notFound: true, message: 'Book not found.' } };
    return { data: data.outline_approved_at, error: null };
  },

  /**
   * Approve the outline (0017 approve_outline): step 05 done. Returns the time.
   * error.message: 'positioning_not_locked', 'outline_empty', 'chapter_untitled'
   * (error.details names the chapter) or 'book_not_found'.
   */
  async approveOutline(bookId) {
    return window.sb.rpc('approve_outline', { p_book_id: bookId });
  },

  /* ── Step 06 Write (E10.1, migration 0018) ── */

  /**
   * A section's current version and its draft:
   * { version: { id, version_no, content, word_count, source, label, partial, created_at } | null,
   *   draft: { content, base_version_id, saved_at } | null }.
   * error.notFound when the section is gone (deleted in 05) or not the user's.
   */
  async getSectionText(sectionId) {
    const { data: s, error } = await window.sb
      .from('sections')
      .select('id, current_version_id')
      .eq('id', sectionId)
      .maybeSingle();
    if (error) return { data: null, error };
    if (!s) return { data: null, error: notFound('Section not found.') };
    const [v, d] = await Promise.all([
      s.current_version_id
        ? window.sb.from('section_versions')
          .select('id, version_no, content, word_count, source, label, partial, created_at')
          .eq('id', s.current_version_id)
          .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      window.sb.from('section_drafts')
        .select('content, base_version_id, saved_at')
        .eq('section_id', sectionId)
        .maybeSingle()
    ]);
    if (v.error || d.error) return { data: null, error: v.error || d.error };
    return { data: { version: v.data || null, draft: d.data || null }, error: null };
  },

  /** A section's current version id only (Write checks it when the tab gets focus). */
  async getSectionHead(sectionId) {
    const { data, error } = await window.sb
      .from('sections')
      .select('id, current_version_id')
      .eq('id', sectionId)
      .maybeSingle();
    if (error) return { data: null, error };
    if (!data) return { data: null, error: notFound('Section not found.') };
    return { data, error: null };
  },

    /** Every version of a section, newest first, without the text. */
  async getVersions(sectionId) {
    const { data, error } = await window.sb
      .from('section_versions')
      .select('id, version_no, source, label, word_count, partial, created_at')
      .eq('section_id', sectionId)
      .order('version_no', { ascending: false });
    return { data: error ? null : (data || []), error };
  },

  /** Several versions' texts by id, at most 100 a request (06 Write, "Also in another section", E12 fix batch 2). */
  async getSectionTexts(versionIds) {
    const out = [];
    for (let i = 0; i < versionIds.length; i += 100) {
      const { data, error } = await window.sb.from('section_versions').select('id, content').in('id', versionIds.slice(i, i + 100));
      if (error) return { data: null, error };
      out.push(...(data || []));
    }
    return { data: out, error: null };
  },

  /**
   * A section's used Improve suggestions (0021, RLS: own rows): the passage each
   * changed and the version it made. 06 Write reads them to tell an AI check's
   * own Fixes from other edits (E12 fix batch 2, design 22e).
   */
  async listUsedSuggestions(sectionId) {
    const { data, error } = await window.sb
      .from('section_suggestions')
      .select('id, action, selection, output, version_id, used_at')
      .eq('section_id', sectionId)
      .not('version_id', 'is', null);
    return { data: error ? null : (data || []), error };
  },

  /** One version's text (Compare). */
  async getVersion(id) {
    const { data, error } = await window.sb
      .from('section_versions')
      .select('id, version_no, content, source, label')
      .eq('id', id)
      .maybeSingle();
    return { data: error ? null : data, error };
  },

  /**
   * Autosave: the draft of a section (one row per section). Never a version.
   * base = the version the text started from. Returns { section_id, saved_at }.
   */
  async saveDraft(sectionId, content, baseVersionId) {
    const { data, error } = await window.sb
      .from('section_drafts')
      .upsert({ section_id: sectionId, content, base_version_id: baseVersionId }, { onConflict: 'section_id' })
      .select('section_id, saved_at');
    return oneRow(data, error, 'Section not found.');
  },

  /**
   * Saves the text as a new manual version (0018 save_version) and deletes
   * the draft. makeCurrent false keeps it as a version that is not current
   * ("Keep saved version"). Returns { id, version_no, word_count, created_at,
   * created } (created false: the same text as the current version).
   * error.message: 'version_conflict' (another tab saved), 'section_too_long',
   * 'section_not_found'.
   */
  async saveVersion(sectionId, content, baseVersionId, makeCurrent = true) {
    return window.sb.rpc('save_version', {
      p_section_id: sectionId, p_content: content, p_base_version_id: baseVersionId, p_make_current: makeCurrent
    });
  },

  /**
   * Restores a version as a new current 'restore' version (0018). Nothing is
   * overwritten. error.message: 'version_conflict', 'unsaved_draft',
   * 'version_not_found', 'section_not_found'.
   */
  async restoreVersion(sectionId, versionId, baseVersionId) {
    return window.sb.rpc('restore_version', { p_section_id: sectionId, p_version_id: versionId, p_base_version_id: baseVersionId });
  },

  /**
   * E17 book parts (0035): the same reads and saves as a section, for a part.
   * 06 Write gives each one a target type, so one editor serves both.
   */
  parts: {
    /**
     * One read for 06: { parts: [{ id, kind, enabled, status, version_id, version_no, words, has_draft }],
     * also_by, candidates, now } (book_parts_json). error.notFound when the book is not the caller's.
     */
    async json(bookId) {
      const { data, error } = await window.sb.rpc('book_parts_json', { p_book_id: bookId });
      if (error) return { data: null, error };
      if (!data || typeof data !== 'object' || !Array.isArray(data.parts)) return { data: null, error: notFound('Book not found.') };
      return { data, error: null };
    },

    /** A part's current version and its draft, as getSectionText. */
    async text(partId) {
      const { data: p, error } = await window.sb.from('book_parts').select('id, current_version_id').eq('id', partId).maybeSingle();
      if (error) return { data: null, error };
      if (!p) return { data: null, error: notFound('Part not found.') };
      const [v, d] = await Promise.all([
        p.current_version_id
          ? window.sb.from('book_part_versions')
            .select('id, version_no, content, word_count, source, label, partial, created_at')
            .eq('id', p.current_version_id)
            .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        window.sb.from('book_part_drafts').select('content, base_version_id, saved_at').eq('part_id', partId).maybeSingle()
      ]);
      if (v.error || d.error) return { data: null, error: v.error || d.error };
      return { data: { version: v.data || null, draft: d.data || null }, error: null };
    },

    /** A part's current version id only (checked when the tab gets focus). */
    async head(partId) {
      const { data, error } = await window.sb.from('book_parts').select('id, current_version_id').eq('id', partId).maybeSingle();
      if (error) return { data: null, error };
      if (!data) return { data: null, error: notFound('Part not found.') };
      return { data, error: null };
    },

    /** Every version of a part, newest first, without the text. */
    async versions(partId) {
      const { data, error } = await window.sb
        .from('book_part_versions')
        .select('id, version_no, source, label, word_count, partial, created_at')
        .eq('part_id', partId)
        .order('version_no', { ascending: false });
      return { data: error ? null : (data || []), error };
    },

    /** One part version's text (Compare). */
    async version(id) {
      const { data, error } = await window.sb.from('book_part_versions').select('id, version_no, content, source, label').eq('id', id).maybeSingle();
      return { data: error ? null : data, error };
    },

    /** Autosave: the part's draft (one row per part). The epigraph draft is refused over 1,000 characters (part_too_long). */
    async saveDraft(partId, content, baseVersionId) {
      const { data, error } = await window.sb
        .from('book_part_drafts')
        .upsert({ part_id: partId, content, base_version_id: baseVersionId }, { onConflict: 'part_id' })
        .select('part_id, saved_at');
      return oneRow(data, error, 'Part not found.');
    },

    /** save_part_version: as saveVersion. error.message: version_conflict, empty_first_version, part_too_long, part_no_text. */
    async saveVersion(partId, content, baseVersionId, makeCurrent = true) {
      return window.sb.rpc('save_part_version', {
        p_part_id: partId, p_content: content, p_base_version_id: baseVersionId, p_make_current: makeCurrent
      });
    },

    /** restore_part_version: as restoreVersion (a new current version; nothing is overwritten). */
    async restore(partId, versionId, baseVersionId) {
      return window.sb.rpc('restore_part_version', { p_part_id: partId, p_version_id: versionId, p_base_version_id: baseVersionId });
    },

    /** Turns a part on or off ({ enabled }), or sets a text part's status ({ status: 'draft' | 'final' }). Text is never touched. */
    async set(partId, fields) {
      const { data, error } = await window.sb
        .from('book_parts')
        .update(fields)
        .eq('id', partId)
        .select('id, enabled, status, updated_at');
      return oneRow(data, error, 'Part not found.');
    },

    /**
     * copy_bio_to_about: the pen name bio becomes the current About version. Unsaved typed text is saved
     * as a version first (inside the RPC). data: { id, version_no, word_count, created_at, created }.
     * error.message: bio_empty, version_conflict, part_too_long, part_not_found.
     */
    async copyBioToAbout(bookId, baseVersionId) {
      return window.sb.rpc('copy_bio_to_about', { p_book_id: bookId, p_base_version_id: baseVersionId });
    },

    /**
     * set_also_by: replaces the whole Also by list in one call, in this order.
     * entries: [{ book_id }] for a ticked book, [{ title, subtitle }] for a typed one. data: the new list.
     * error.message: also_by_bad (error.details says why), also_by_not_allowed, book_not_found.
     */
    async setAlsoBy(bookId, entries) {
      return window.sb.rpc('set_also_by', { p_book_id: bookId, p_entries: entries });
    },

    /** Improve on a part (E17 Part 6 adds the stage): apply_part_suggestion, as applySuggestion. */
    async applySuggestion(suggestionId, baseVersionId, fullText) {
      return window.sb.rpc('apply_part_suggestion', { p_suggestion_id: suggestionId, p_base_version_id: baseVersionId, p_full_text: fullText });
    },

    /**
     * E18: a first draft for an empty Preface, Dedication or Acknowledgments (stage part_draft, not streamed).
     * Only the ids go up. data: { stage, suggestionId, kind, text, words }, or for a dedication
     * { stage, suggestionId, kind, ideas: [3] }. error.code: part_no_draft, part_off, part_not_empty,
     * positioning_not_locked, monthly_limit, rate_limited, ai_new_facts, ai_bad_shape (N3: the reply
     * had the wrong form), ai_unavailable, ..., or 'network'.
     */
    async draft(bookId, partId) {
      const sent = await postGenerate({ stage: 'part_draft', bookId, partId });
      if (sent.fail) return { data: null, error: { code: sent.fail } };
      let body = null;
      try { body = await sent.res.json(); } catch (err) { /* not JSON */ }
      return generateReply(sent.res, body, 'part_draft');
    },

    /**
     * E18 (0036 apply_part_draft): the draft becomes the current version (source ai_draft). The text
     * comes from the server row; pick (1 to 3) chooses a dedication idea, null otherwise.
     * data: { id, version_no, word_count, source }. error.message: part_not_empty, part_off,
     * suggestion_expired, suggestion_used, suggestion_not_found, suggestion_mismatch, bad_pick.
     */
    async applyDraft(suggestionId, pick) {
      return window.sb.rpc('apply_part_draft', { p_suggestion_id: suggestionId, p_pick: pick == null ? null : pick });
    }
  },

  /** The Research gaps (step 02 insights) for "Copy gaps from Research". [] before an analysis. */
  async getResearchGaps(bookId) {
    const { data, error } = await window.sb
      .from('research_insights')
      .select('gaps')
      .eq('book_id', bookId)
      .maybeSingle();
    if (error) return { data: null, error };
    const gaps = data && Array.isArray(data.gaps) ? data.gaps : [];
    return { data: gaps.map((g) => (g && typeof g.text === 'string' ? g.text.trim() : '')).filter(Boolean), error: null };
  },

  /* ── Topics ───────────────────────────────────── */

  /** Validated topics for the New Book dialog, most market checks first. */
  async listValidatedTopics() {
    return window.sb
      .from('topics')
      .select('id, name, checks_passed')
      .eq('status', 'validated')
      .order('checks_passed', { ascending: false })
      .order('updated_at', { ascending: false });
  },

  /** All topics for Topic Lab, with their book ids (for "Open book"). One query. */
  async listTopics() {
    return window.sb
      .from('topics')
      .select(`id, name, status, checks_passed, excitement, updated_at,
               winning_count, dead_count, authority_count, results_match, is_specific,
               books ( id, updated_at )`)
      .order('updated_at', { ascending: false });
  },

  /**
   * One topic for the detail page, with its saved page-1 books in page order.
   * data is null when the id is not the user's (RLS).
   */
  async getTopic(id) {
    return window.sb
      .from('topics')
      .select(`id, name, status, winning_count, dead_count, authority_count, monthly_searches,
               results_match, is_specific, excitement, author_fit, notes, checks_passed, updated_at,
               ${TOPIC_SOURCES},
               books ( id, updated_at ),
               topic_page_books ( position, title, author, bsr, reviews, rating, sponsored, included, created_at )`)
      .eq('id', id)
      .order('position', { referencedTable: 'topic_page_books' })
      .maybeSingle();
  },

  /** New topic with status 'idea'. The caller trims; the database allows 1 to 200 characters (migration 0004). */
  async createTopic(name, notes) {
    const { data, error } = await window.sb
      .from('topics')
      .insert({ name, notes: notes || null })
      .select('id');
    if (error) return { data: null, error };
    if (!data.length) return { data: null, error: new Error('Topic not created.') };
    return { data: data[0], error: null };
  },

  /**
   * Writes the given topic fields. Returns the saved row with the new checks_passed.
   * RLS hides other users' rows, so an update that matches no row is an error.
   */
  async updateTopic(id, fields) {
    const { data, error } = await window.sb
      .from('topics')
      .update(fields)
      .eq('id', id)
      .select(`id, name, status, checks_passed, updated_at, ${TOPIC_SOURCES}`);
    return oneRow(data, error, 'Topic not found.');
  },

  /**
   * Deletes the topic row. Its books stay: books.topic_id is set to null
   * (supabase/migrations/0001), and the Books page shows "Unvalidated topic".
   */
  async deleteTopic(id) {
    const { error, count } = await window.sb
      .from('topics')
      .delete({ count: 'exact' })
      .eq('id', id);
    return counted(error, count, 'Topic not found.');
  },

  /* ── Pen names ────────────────────────────────── */

  /** All pen names for the Pen Names page, with how many books use each. One query. */
  async listPenNames() {
    return window.sb
      .from('pen_names')
      .select('id, name, niche, bio_text, voice, updated_at, books ( count )')
      .order('name', { ascending: true });
  },

  /** One pen name for the detail page, with its books and whether 10 is locked in each. data is null when the id is not the user's (RLS). */
  async getPenName(id) {
    return window.sb
      .from('pen_names')
      .select(`id, name, niche, bio_facts, bio_text, voice, updated_at,
               books ( id, title, current_step, created_at, updated_at, book_briefs ( topic_text ), chapters ( needs_review ), book_metadata ( locked_at ) )`)
      .eq('id', id)
      .maybeSingle();
  },

  /** Books that use a pen name (for the delete dialog). */
  async listPenNameBooks(id) {
    return window.sb
      .from('books')
      .select('id, title, book_briefs ( topic_text )')
      .eq('pen_name_id', id)
      .order('updated_at', { ascending: false });
  },

  /** New pen name. The caller trims; the database allows 1 to 100 characters (migrations 0001, 0005). */
  async createPenName(name, niche) {
    const { data, error } = await window.sb
      .from('pen_names')
      .insert({ name, niche: niche || null })
      .select('id');
    if (error) return { data: null, error };
    if (!data.length) return { data: null, error: new Error('Pen name not created.') };
    return { data: data[0], error: null };
  },

  /**
   * Writes the given pen name fields (name, niche, bio_facts, bio_text, voice).
   * RLS hides other users' rows, so an update that matches no row is an error.
   * A changed name is refused while a book that uses it has 10 locked (0042):
   * error.kind 'metadata_locked', error.lockedBook the first such book,
   * error.details its sentence ('… of "Title" and 2 more. …').
   */
  async updatePenName(id, fields) {
    const { data, error } = await window.sb
      .from('pen_names')
      .update(fields)
      .eq('id', id)
      .select('id, name, updated_at');
    return oneRow(data, metadataError(error), 'Pen name not found.');
  },

  /**
   * Deletes the pen name row. The database refuses (foreign key, code 23503)
   * while a book uses it (books.pen_name_id is "on delete restrict"), and it
   * clears user_settings.default_pen_name_id itself ("on delete set null").
   */
  async deletePenName(id) {
    const { error, count } = await window.sb
      .from('pen_names')
      .delete({ count: 'exact' })
      .eq('id', id);
    return counted(error, count, 'Pen name not found.');
  },

  /** The default pen name id for new books, or null. Reads only; no row means no default. */
  async getDefaultPenNameId() {
    const { data, error } = await window.sb
      .from('user_settings')
      .select('default_pen_name_id')
      .maybeSingle();
    return { data: data ? data.default_pen_name_id : null, error };
  },

  /** Sets (or with null, clears) the default pen name for new books. 0 rows is an error. */
  async setDefaultPenName(userId, penNameId) {
    const settings = await this.ensureUserSettings(userId);
    if (settings.error) return { data: null, error: settings.error };
    const { data, error } = await window.sb
      .from('user_settings')
      .update({ default_pen_name_id: penNameId })
      .eq('user_id', userId)
      .select('default_pen_name_id');
    if (error) return { data: null, error };
    if (!data.length) return { data: null, error: notFound('Settings not found.') };
    return { data: data[0].default_pen_name_id, error: null };
  },

  /* ── AI (Edge Function "generate") ────────────── */

  /**
   * Run one AI stage on the server. Only ids go up; prompts live server-side.
   * Returns { data, error }. error.code is a short code from the function
   * (not_enough_facts, monthly_limit, rate_limited, ai_unavailable, ai_stopped,
   * ai_declined, not_amazon_page, not_enough_books, nothing_to_check,
   * positioning_locked, positioning_changed, positioning_not_locked,
   * options_full, has_writing, unauthorized, not_found,
   * bad_request, server_error) or 'network' when the function could not be reached.
   * Input: { stage: 'bio', penNameId }, { stage: 'amazon_import', topicId, text },
   * { stage: 'brief_help', bookId }, { stage: 'review_insights', bookId },
   * { stage: 'positioning_help', bookId[, field] }, { stage: 'drift_check', bookId }
   * or { stage: 'title_ideas', bookId } (the server saves the options and returns them),
   * or { stage: 'outline_ideas', bookId, sectionsPerChapter } (the server saves the outline and returns it),
   * or { stage: 'outline_check', bookId } (the server saves the check and returns { findings, inputs_key, checked_at }).
   * 10 Metadata, { stage, bookId }, nothing is saved: 'meta_description' → { html, characters, unsourced, angles },
   * 'meta_shorten' (the SAVED description; nothing_to_shorten at 4,000 or less) → the same without angles,
   * 'meta_keywords' → { keywords: [{ text, flags }] }, 'meta_categories' → { words }. ai_bad_shape: the wrong form.
   * A+ Content, { stage: 'aplus_words', bookId }, nothing is saved → { roles, angles } (js/aplus/draft.js reads it).
   */
  async generate(input) {
    let res;
    try {
      res = await window.sb.functions.invoke('generate', { body: input });
    } catch (err) {
      return { data: null, error: { code: 'network' } };
    }
    if (!res.error) return { data: res.data, error: null };
    // A non-2xx reply carries { error: code } in the Response on error.context.
    const ctx = res.error.context;
    if (ctx && typeof ctx.json === 'function') {
      try {
        const body = await ctx.json();
        if (body && typeof body.error === 'string') {
          return { data: null, error: { code: body.error, missing: typeof body.missing === 'string' ? body.missing : '', have: Number.isInteger(body.have) ? body.have : null } };
        }
      } catch (err) { /* not JSON */ }
      if (ctx.status === 401) return { data: null, error: { code: 'unauthorized' } };
      return { data: null, error: { code: 'server_error' } };
    }
    return { data: null, error: { code: 'network' } };
  },

  /**
   * Generate section (E10.2): streamed, so not functions.invoke (it waits for
   * the whole body). Sends the user's JWT and the anon key, like invoke does.
   * input: { stage: 'section_write', bookId, sectionId, baseVersionId, more? }.
   * Each server-sent event goes to onEvent({ event, data }) as it comes:
   * start, text, done, saved, error. Resolves when the stream ends:
   *   { data: { streamed: true }, error: null }, or
   *   { error: { code, words, target } } for a refusal before the stream
   *     (the same codes as generate, plus target_reached with words/target),
   *   { error: { code: 'network' } } when the function could not be reached,
   *   { error: { code: 'stream_lost', streamed: true } } when the stream broke,
   *   { error: { code: 'aborted', streamed } } when signal aborted it.
   */
  async generateStream(input, { onEvent, signal } = {}) {
    const sent = await postGenerate(input, { signal });
    if (sent.fail === 'unauthorized') return { data: null, error: { code: 'unauthorized' } };
    if (sent.fail) return { data: null, error: { code: sent.fail, streamed: false } };
    const res = sent.res;
    if (!res.ok || !/^text\/event-stream/.test(res.headers.get('content-type') || '')) {
      let body = null;
      try { body = await res.json(); } catch (err) { /* not JSON */ }
      if (body && typeof body.error === 'string') {
        return { data: null, error: { code: body.error, words: Number.isInteger(body.words) ? body.words : null, target: Number.isInteger(body.target) ? body.target : null } };
      }
      return { data: null, error: { code: res.status === 401 ? 'unauthorized' : 'server_error' } };
    }
    try {
      await window.kdpSse.read(res.body, (e) => { if (onEvent) onEvent(e); });
    } catch (err) {
      return { data: null, error: { code: signal && signal.aborted ? 'aborted' : 'stream_lost', streamed: true } };
    }
    return { data: { streamed: true }, error: null };
  },

  /**
   * Improve menu (E10.3): one suggestion for a passage. Not streamed; a plain
   * fetch (not functions.invoke) so Cancel can abort it with `signal`. The
   * server finishes anyway and counts the tokens (owner, decision 4).
   * input: { stage: 'section_improve', bookId, sectionId, baseVersionId, action,
   *   selection, before, after [, instruction] (Custom only) }.
   * data: { suggestionId, action, text, words: { before, after }, flagged,
   *   notes: { markersLost, newNames, structureChanged } } or { action, unchanged: true }.
   * error.code: the generate codes (selection_too_short / selection_too_long
   * with error.words, version_conflict, run_in_progress, positioning_not_locked,
   * ai_stopped, ai_declined, ai_unavailable, ...), 'network', or 'aborted'.
   */
  async improve(input, { signal } = {}) {
    const sent = await postGenerate(input, { signal });
    if (sent.fail) return { data: null, error: { code: sent.fail } };
    const res = sent.res;
    let body = null;
    try { body = await res.json(); } catch (err) {
      if (signal && signal.aborted) return { data: null, error: { code: 'aborted' } };
    }
    // E17: a part sends part_improve, and its reply names that stage.
    return generateReply(res, body, input && input.stage === 'part_improve' ? 'part_improve' : 'section_improve');
  },

  /**
   * Create image (v4, stage figure_suggest): one figure from a passage. Not
   * streamed, nothing is saved; a plain fetch so Cancel can abort it.
   * input: { stage: 'figure_suggest', bookId, sectionId, selection, before,
   *   after, family: 'diagram' | 'infographic', type } (type 'auto' only for a diagram).
   * data: { fits: true, figure, numbers: [{ text, place }] } or { fits: false, others: [types] }.
   * error.code: the generate codes, 'network', or 'aborted'.
   */
  async figureSuggest(input, { signal } = {}) {
    const sent = await postGenerate(input, { signal });
    if (sent.fail) return { data: null, error: { code: sent.fail } };
    let body = null;
    try { body = await sent.res.json(); } catch (err) {
      if (signal && signal.aborted) return { data: null, error: { code: 'aborted' } };
    }
    return generateReply(sent.res, body, 'figure_suggest');
  },

  /**
   * The AI section check (E10.4, stage section_check, not streamed):
   * input { stage: 'section_check', bookId, sectionId, baseVersionId }. The
   * server reads the saved version itself and saves the result (0022).
   * data: { stage, findings, areas, words, version_id, checked_at, inputs_key };
   * error: { code, words } (words for check_too_short / check_too_long).
   * onSent: called right after the request is handed to the network (Write
   * pauses autosave until then, extra fix A).
   */
  async sectionCheck(input, { onSent } = {}) {
    const sent = await postGenerate(input, { onSent });
    if (sent.fail) return { data: null, error: { code: sent.fail } };
    let body = null;
    try { body = await sent.res.json(); } catch (err) { /* not JSON */ }
    return generateReply(sent.res, body, 'section_check');
  },

  /**
   * The AI promise check of one chapter (E14.6, stage promise_check, not
   * streamed). The server reads the saved text itself and saves the result
   * (0028 book_checks). data: { stage, chapter_id, verdict, reason, quote,
   * section_id, unsourced, words, versions, inputs_key, checked_at };
   * error: { code, words } (words for check_too_short / check_too_long).
   */
  async promiseCheck({ bookId, chapterId }) {
    const sent = await postGenerate({ stage: 'promise_check', bookId, chapterId });
    if (sent.fail) return { data: null, error: { code: sent.fail } };
    let body = null;
    try { body = await sent.res.json(); } catch (err) { /* not JSON */ }
    return generateReply(sent.res, body, 'promise_check');
  },

  /**
   * The last AI check of a section (0022 section_checks, written by the
   * generate function only): { version_id, findings, areas, words, inputs_key,
   * checked_at }, or null before the first.
   */
  async getSectionCheck(sectionId) {
    const { data, error } = await window.sb
      .from('section_checks')
      .select('version_id, findings, areas, words, inputs_key, checked_at')
      .eq('section_id', sectionId)
      .maybeSingle();
    return { data: error ? null : (data || null), error };
  },

  /**
   * "Keep as is" (PRODUCE G5, 0024 kept_findings): the section's kept
   * findings, newest first: [{ id, type, message, quote, check_at, created_at }].
   */
  async listKeptFindings(sectionId) {
    const { data, error } = await window.sb
      .from('kept_findings')
      .select('id, type, message, quote, check_at, created_at')
      .eq('section_id', sectionId)
      .order('created_at', { ascending: false });
    return { data: error ? null : (data || []), error };
  },

  /**
   * Keep one finding as it is. checkAt: only for an objective gap (empty
   * quote), the check's checked_at exactly as the database sent it (never
   * rebuilt with Date: Postgres keeps microseconds). data: the new row, or
   * null with `kept: true` when it was already kept (23505, another tab or a
   * double click). error.message: 'kept_limit' (50 per section),
   * 'kept_gap_not_in_check' (a newer check replaced this one).
   */
  async keepFinding({ sectionId, type, message, quote, checkAt }) {
    const { data, error } = await window.sb
      .from('kept_findings')
      .insert({ section_id: sectionId, type, message, quote, check_at: quote ? null : checkAt })
      .select('id, type, message, quote, check_at, created_at')
      .single();
    if (error && error.code === '23505') return { data: null, kept: true, error: null };
    return { data: error ? null : data, error };
  },

  /** Undo a keep. A row that is already gone counts as undone. */
  async unkeepFinding(id) {
    const { error } = await window.sb.from('kept_findings').delete().eq('id', id);
    return { error };
  },

  /**
   * Accept a suggestion (0021 apply_suggestion): a new current version with
   * source = the action. base = the current version (Accept saves typed text
   * as a version first, so it is never null); fullText = the section's text
   * with the passage replaced. Returns { id, version_no, word_count,
   * created_at, source }. error.message: 'suggestion_used',
   * 'suggestion_expired', 'version_conflict', 'unsaved_draft',
   * 'run_in_progress', 'suggestion_mismatch', 'section_too_long',
   * 'suggestion_not_found', 'section_not_found'.
   */
  async applySuggestion(suggestionId, baseVersionId, fullText) {
    return window.sb.rpc('apply_suggestion', { p_suggestion_id: suggestionId, p_base_version_id: baseVersionId, p_full_text: fullText });
  },

  /** Stop a running Generate (0020 request_section_stop). Not an AI call. data: true when it was running. */
  async requestSectionStop(runId) {
    return window.sb.rpc('request_section_stop', { p_run_id: runId });
  },

  /**
   * A section's last Generate run (0020 section_runs), or null. Write reads it
   * to turn Generate off while another tab writes, and after a lost stream.
   */
  async getSectionRun(sectionId) {
    const { data, error } = await window.sb
      .from('section_runs')
      .select('run_id, state, end_reason, version_id, started_at, heartbeat_at, stop_requested_at, ended_at')
      .eq('section_id', sectionId)
      .maybeSingle();
    return { data: error ? null : (data || null), error };
  },

  /**
   * Save an import: the page-1 books and the counts our rules make from them,
   * in one transaction (migration 0006). Manual counts stay unless replaceManual.
   * books: [{ title, author, bsr, reviews, rating, sponsored, included }] in page order.
   * Returns { data: the saved topic row, error }. error.code 'P0002' = topic gone.
   */
  async saveTopicImport(topicId, books, replaceManual) {
    const { data, error } = await window.sb.rpc('save_topic_import', {
      p_topic_id: topicId,
      p_books: books,
      p_replace_manual: !!replaceManual
    });
    return { data: data || null, error };
  },

  /**
   * This month's AI usage (0025 usage_month): counted tokens from the 1st,
   * UTC, summed on the server, the limit, and the split by stage and model.
   * data: { month_start, resets, limit, tokens, by_stage: [{ stage, model, calls, input, output }] }
   */
  async getUsageMonth() {
    const { data, error } = await window.sb.rpc('usage_month');
    return { data: error ? null : data, error };
  },

  /** The newest AI calls (counted or not), with the book's title. Own rows only (RLS). */
  /**
   * The input tokens of a book's last counted Write calls, newest first (own rows, RLS):
   * the Generate chapter cost line (E12 fix batch 2, after Live check B).
   */
  async listBookWriteInputs(bookId, limit = 5) {
    const { data, error } = await window.sb
      .from('ai_usage')
      .select('input_tokens')
      .eq('book_id', bookId)
      .eq('stage', 'section_write')
      .eq('counted', true)
      .order('id', { ascending: false })
      .limit(limit);
    return { data: error ? null : (data || []).map((r) => r.input_tokens), error };
  },

  async listLastCalls(limit = 10) {
    const { data, error } = await window.sb
      .from('ai_usage')
      .select('id, stage, model, input_tokens, output_tokens, status, counted, created_at, book_id, books ( title )')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit);
    return { data: error ? null : (data || []), error };
  },

  /** Settings fields: display_name, default_trim, default_pen_name_id. Returns the saved row. */
  async updateSettings(userId, fields) {
    const { data, error } = await window.sb
      .from('user_settings')
      .update(fields)
      .eq('user_id', userId)
      .select('*');
    if (error) return { data: null, error };
    if (!data || !data.length) return { data: null, error: notFound('Settings not found.') };
    settingsRead = Promise.resolve({ data: data[0], error: null });
    settingsFor = userId;
    return { data: data[0], error: null };
  },

  /**
   * Everything the Export dialog reads for one book, in one read (0025
   * export_json). data is null when the book is not the user's.
   */
  async getExportData(bookId) {
    const { data, error } = await window.sb.rpc('export_json', { p_book_id: bookId });
    if (error) return { data: null, error };
    if (!data) return { data: null, error: notFound('Book not found.') };
    return { data, error: null };
  },

  /**
   * Records an export (0025 book_exports). The guard checks every version and
   * sets the snapshot from the database. versionIds: the exported versions in
   * book order (the same list export_badges compares with).
   */
  async recordExport({ bookId, format, include, parts, versionIds }) {
    const { data, error } = await window.sb
      .from('book_exports')
      .insert({ book_id: bookId, format, include, parts, versions: versionIds })
      .select('id, created_at');
    return { data: error ? null : (data && data[0]) || null, error };
  },

  /** Everything 07 Quality Control reads, in one read (0028 qc_json). data is null for another user's book. */
  async getQcData(bookId) {
    const { data, error } = await window.sb.rpc('qc_json', { p_book_id: bookId });
    if (error) return { data: null, error };
    if (!data) return { data: null, error: notFound('Book not found.') };
    return { data, error: null };
  },

  /**
   * Saves one Quality Control run (0028 qc_runs). The guard refuses it with
   * "qc_stale" when versions or inputs_key are not today's.
   */
  async saveQcRun({ bookId, versions, inputsKey, results, sections, words, style }) {
    const { data, error } = await window.sb
      .from('qc_runs')
      .insert({ book_id: bookId, versions, inputs_key: inputsKey, results, sections, words, style })
      .select('id, created_at');
    return { data: error ? null : (data && data[0]) || null, error };
  },

  /** The 07 mark: { checked_at, current }, or null before the first run (0028 qc_mark). */
  async getQcMark(bookId) {
    const { data, error } = await window.sb.rpc('qc_mark', { p_book_id: bookId });
    return { data: error ? null : (data && data[0]) || null, error };
  },

  /**
   * Mark as OK (0028 qc_dismissed). A second Mark as OK (double click, other
   * tab) is 23505: already done, so the row that exists comes back.
   */
  async dismissQcIssue({ bookId, sectionId, rule, issueKey, label }) {
    const cols = 'id, section_id, rule, issue_key, label, created_at';
    const { data, error } = await window.sb
      .from('qc_dismissed')
      .insert({ book_id: bookId, section_id: sectionId, rule, issue_key: issueKey, label })
      .select(cols);
    if (!error) return { data: (data && data[0]) || null, error: null };
    if (error.code !== '23505') return { data: null, error };
    const again = await window.sb.from('qc_dismissed').select(cols)
      .eq('book_id', bookId).eq('rule', rule).eq('issue_key', issueKey).maybeSingle();
    return { data: again.error ? null : again.data, error: again.error };
  },

  /** Undo a Mark as OK. A row that is already gone counts as done. */
  async undismissQcIssue(id) {
    const { error } = await window.sb.from('qc_dismissed').delete().eq('id', id);
    return { error };
  },

  /* ── 08 Format (E13.2, migration 0027) ─────────── */

  /**
   * Everything 08 reads besides export_json (0027 format_json): book, settings
   * (null before the first open), key, last_pdf, changed, now (also_by_valid
   * and candidates until 0038: never read since E18.2); after 0034 also epub_key, last_epub and epub_changed (absent
   * before 0034: the EPUB row reads that as "never exported"). data is null
   * when the book is not the user's.
   */
  async getFormat(bookId) {
    const { data, error } = await window.sb.rpc('format_json', { p_book_id: bookId });
    if (error) return { data: null, error };
    if (!data) return { data: null, error: notFound('Book not found.') };
    return { data, error: null };
  },

  /**
   * The book's format row, made with the 0027 defaults on the first open of 08.
   * Another tab may make it first (duplicate key 23505): that is fine. Returns
   * format_json after the row exists.
   */
  async ensureFormat(bookId) {
    const first = await this.getFormat(bookId);
    if (first.error || first.data.settings) return first;
    const ins = await window.sb.from('book_formats').insert({ book_id: bookId });
    if (ins.error && ins.error.code !== '23505') return { data: null, error: ins.error };
    return this.getFormat(bookId);
  },

  /**
   * Writes 08 settings (style, parts, isbn …). The database checks every value (0027). 0 rows is an error.
   * E18.2: never the old also_by column; parts carries the row's own keys (kdpFormatRules.partsForSave).
   */
  async saveFormat(bookId, fields) {
    const { data, error } = await window.sb
      .from('book_formats')
      .update(fields)
      .eq('book_id', bookId)
      .select('book_id, updated_at');
    return oneRow(data, error, 'Book not found.');
  },

  /**
   * Records a Print PDF (0027). The guard checks settingsKey against
   * format_key today (P0001 export_stale), the versions against the Final
   * list (export_pdf_versions), and takes the parts from the format row.
   */
  async recordPdfExport({ bookId, versionIds, pageCount, settingsKey, engine, parts }) {
    const { data, error } = await window.sb
      .from('book_exports')
      .insert({ book_id: bookId, format: 'pdf', include: 'final', parts, versions: versionIds,
        page_count: pageCount, settings_key: settingsKey, engine })
      .select('id, created_at, page_count');
    return { data: error ? null : (data && data[0]) || null, error };
  },

  /** The 08 mark and the Books card: [{ book_id, exported_at, page_count, changed }] (0027 pdf_marks). One book, or all. */
  async listPdfMarks(bookId) {
    const { data, error } = await window.sb.rpc('pdf_marks', bookId ? { p_book_id: bookId } : {});
    return { data: error ? null : (data || []), error };
  },

  /**
   * Records an EPUB (E13.3, 0034). The guard checks settingsKey against
   * epub_key today (P0001 export_stale), the versions against the Final list
   * (export_epub_versions), and sets the parts from the format row (contents
   * on). No page_count: an ebook has no pages.
   */
  async recordEpubExport({ bookId, versionIds, settingsKey, engine }) {
    const { data, error } = await window.sb
      .from('book_exports')
      .insert({ book_id: bookId, format: 'epub', include: 'final', versions: versionIds,
        settings_key: settingsKey, engine })
      .select('id, created_at');
    return { data: error ? null : (data && data[0]) || null, error };
  },

  /** The Books card: [{ book_id, exported_at, changed }] (0034 epub_marks). One book, or all. */
  async listEpubMarks(bookId) {
    const { data, error } = await window.sb.rpc('epub_marks', bookId ? { p_book_id: bookId } : {});
    return { data: error ? null : (data || []), error };
  },

  /** The Also by dialog's status line: [{ id, status }] of the user's books ('in_progress' or 'completed'). */
  async listBookStatus(ids) {
    if (!ids || !ids.length) return { data: [], error: null };
    const { data, error } = await window.sb.from('books').select('id, status').in('id', ids);
    return { data: error ? null : (data || []), error };
  },

  /** The Books badge: [{ book_id, exported_at, changed }] (0025 export_badges). */
  async listExportBadges() {
    const { data, error } = await window.sb.rpc('export_badges');
    return { data: error ? null : (data || []), error };
  },

  /* ── 09 Cover (E16, migration 0030) ────────────── */

  /**
   * Everything 09 reads (0030 cover_json): book, fmt (today's size), pdf,
   * design (null before the first open), the assets the design uses, blurb,
   * my_layouts (without layers), key, last (print, image, kindle), now.
   * data is null when the book is not the user's.
   */
  async getCover(bookId) {
    const { data, error } = await window.sb.rpc('cover_json', { p_book_id: bookId });
    if (error) return { data: null, error };
    if (!data) return { data: null, error: notFound('Book not found.') };
    return { data, error: null };
  },

  /**
   * The book's design row, made on the first open of 09 with the layers the
   * editor starts from (fmt: today's size). Another tab may make it first
   * (duplicate key 23505): that is fine. Returns cover_json after the row exists.
   */
  async ensureCoverDesign(bookId, { fmt, layers = [], bg = '#FFFFFF', layout = null } = {}) {
    const first = await this.getCover(bookId);
    if (first.error || first.data.design) return first;
    const ins = await window.sb.from('cover_designs').insert({ book_id: bookId, fmt, layers, bg, layout });
    if (ins.error && ins.error.code !== '23505') return { data: null, error: ins.error };
    return this.getCover(bookId);
  },

  /**
   * Autosave (plan R11): writes the design only while it is still at `rev`
   * (the database then sets rev + 1). → { data: { rev, updated_at } }.
   * 0 rows: another tab saved first (or the book is gone), so error.conflict
   * is true and the caller reads cover_json again. fields: any of layers, bg,
   * fmt, layout, last_remap; anything else is left out.
   */
  async saveCoverDesign(bookId, rev, fields) {
    const row = {};
    for (const k of COVER_DESIGN_FIELDS) if (fields && Object.prototype.hasOwnProperty.call(fields, k)) row[k] = fields[k];
    if (!Object.keys(row).length) return { data: null, error: new Error('Nothing to save.') };
    const { data, error } = await window.sb
      .from('cover_designs')
      .update(row)
      .eq('book_id', bookId)
      .eq('rev', rev)
      .select('rev, updated_at');
    if (error) return { data: null, error };
    if (!data.length) return { data: null, error: Object.assign(new Error('The cover changed in another tab.'), { conflict: true }) };
    return { data: data[0], error: null };
  },

  /** A full snapshot of the design (0030 cover_design_history; 20 kept per book). reason: visit, layout, remap or export. */
  async addCoverSnapshot(bookId, reason, { layers, bg, fmt, layout = null }) {
    const { data, error } = await window.sb
      .from('cover_design_history')
      .insert({ book_id: bookId, reason, layers, bg, fmt, layout })
      .select('id, created_at');
    return { data: error ? null : (data && data[0]) || null, error };
  },

  /** The book's snapshots, newest first, without their layers. */
  async listCoverHistory(bookId) {
    const { data, error } = await window.sb
      .from('cover_design_history')
      .select(COVER_HISTORY_COLS)
      .eq('book_id', bookId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });
    return { data: error ? null : (data || []), error };
  },

  /** One snapshot with its layers. 0 rows is an error. */
  async getCoverSnapshot(id) {
    const { data, error } = await window.sb
      .from('cover_design_history')
      .select(`${COVER_HISTORY_COLS}, layers`)
      .eq('id', id);
    return oneRow(data, error, 'Snapshot not found.');
  },

  /** Uploads: every picture of the user (0030 cover_assets, per user), newest first. */
  async listCoverAssets() {
    const { data, error } = await window.sb
      .from('cover_assets')
      .select(COVER_ASSET_COLS)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });
    return { data: error ? null : (data || []), error };
  },

  /**
   * Adds a picture row after its file is in the bucket (upload, pdf, pixabay),
   * or a linked Unsplash picture (no file). rightsTicked: the writer ticked
   * "I have the rights" (the database takes the time from its own clock).
   * name: the name it was added under (0031, 1 to 200 characters; the file name, "<file> p.<n>").
   */
  async addCoverAsset({ id, source, mime, path = null, remote = null, width, height, bytes = null,
    transparent = false, rightsTicked = false, credit = null, originBookId = null, name = null }) {
    const row = { source, mime, path, remote, width, height, bytes, transparent, credit, origin_book_id: originBookId,
      rights_at: rightsTicked ? new Date().toISOString() : null, name: coverAssetName(name) };
    if (id) row.id = id;
    const { data, error } = await window.sb.from('cover_assets').insert(row).select(COVER_ASSET_COLS);
    return { data: error ? null : (data && data[0]) || null, error };
  },

  /** The signed-in user's id, from the local session (no request). From E15 (e15-archive, coverUserId). */
  async coverUserId() {
    const { data } = await window.sb.auth.getSession();
    return data && data.session && data.session.user ? data.session.user.id : null;
  },

  /**
   * Stores one picture (E16 Part 6; the E15 uploadCoverImage pattern, e15-archive): the file at
   * <user id>/assets/<id>.jpg|png (one new id for the file and the row, upsert off: a picture is never
   * overwritten), then its cover_assets row with the same id. A row that fails removes its file again.
   * bytes: the file as sent (Uint8Array). mime: from the file's bytes (kdpCover.imagePrep.sniff), never
   * from its name: supabase-js 2.49.4 sends a Blob with the Blob's own type.
   * source: 'upload' | 'pdf'. rightsTicked: "I have the rights" was ticked (0030 needs it for both).
   */
  async uploadCoverAsset({ bytes, mime, width, height, transparent = false, source = 'upload', rightsTicked = false, originBookId = null, name = null }) {
    const uid = await this.coverUserId();
    if (!uid) return { data: null, error: new Error('Not signed in.') };
    const id = crypto.randomUUID();
    const path = `${uid}/assets/${id}.${mime === 'image/png' ? 'png' : 'jpg'}`;
    const blob = new Blob([bytes], { type: mime });
    const up = await window.sb.storage.from('covers').upload(path, blob, { contentType: mime, upsert: false, cacheControl: '3600' });
    if (up.error) return { data: null, error: up.error };
    const row = await this.addCoverAsset({ id, source, mime, path, width, height, bytes: blob.size, transparent: mime === 'image/png' && !!transparent, rightsTicked, originBookId, name });
    if (row.error) {
      try { await window.sb.storage.from('covers').remove([path]); } catch (e) { /* a file without a row is never listed */ }
      return { data: null, error: row.error };
    }
    return row;
  },

  /**
   * Stock pictures (E16 Part 7): the Edge Function "stock" holds the Pixabay and Unsplash keys.
   * stockSearch({ source, q, page, filters }) → { data: { source, q, page, perPage, total, results, cached }, error }
   * stockPick({ source, id, bookId }) → { data: { asset }, error }   (asset: the new cover_assets row)
   * error.code: bad_request, unauthorized, not_found, too_large, bad_image, rate_limited, server_error,
   * stock_unavailable, not_configured, stock_busy, or 'network' when the function could not be reached.
   * E16.2: a busy Pixabay pick may add error.retry_after_s (1 to 120, stock v2 only).
   */
  async stockSearch({ source, q, page = 1, filters }) {
    return invokeStock({ action: 'search', source, q, page, filters });
  },
  async stockPick({ source, id, bookId = null }) {
    return invokeStock({ action: 'pick', source, id, bookId });
  },

  /** A stored picture's bytes (signed in, never a public URL). From E15 (downloadCoverImage). → { data: Blob, error } */
  async downloadCoverAsset(path) {
    const { data, error } = await window.sb.storage.from('covers').download(path);
    return { data: error ? null : data, error };
  },

  /**
   * Removes a picture: the row first, then its file through the Storage API.
   * A file that could not be removed is left (unseen, the row is gone) and
   * named in fileLeft. 0 rows is an error.
   */
  async deleteCoverAsset(id) {
    const { data, error } = await window.sb.from('cover_assets').delete().eq('id', id).select('path');
    if (error) return { error, fileLeft: null };
    if (!data.length) return { error: notFound('Picture not found.'), fileLeft: null };
    const path = data[0].path;
    if (!path) return { error: null, fileLeft: null };
    const rm = await window.sb.storage.from('covers').remove([path]);
    return { error: null, fileLeft: rm.error ? path : null };
  },

  /** One My layout with its layers, to apply it (cover_json lists them without layers). 0 rows is an error. */
  async getMyLayout(id) {
    const { data, error } = await window.sb.from('cover_my_layouts').select(MY_LAYOUT_COLS).eq('id', id);
    return oneRow(data, error, 'Layout not found.');
  },

  /**
   * Saves this export as a new My layout (E16.2, 0032: a plain insert, up to 5 per book).
   * The database keeps the book's newest 4 and adds this one (its trim deletes rows only, never a file).
   * It refuses a 101st with "my_layouts_full" only when the book has fewer than 5.
   */
  async saveMyLayout({ bookId, name, fromTitle = null, fmt, bg, layers, thumb = null }) {
    const { data, error } = await window.sb
      .from('cover_my_layouts')
      .insert({ from_book_id: bookId, name, from_title: fromTitle, fmt, bg, layers, thumb })
      .select('id, exported_at');
    return { data: error ? null : (data && data[0]) || null, error };
  },

  /**
   * A back cover blurb version (0029 cover_blurbs; the newest is current, 20
   * kept per book). source: 'ai' (the AI's draft put on unchanged) or
   * 'manual'. body: 1 to 1,500 characters, trimmed. → { data: { id, body,
   * source, created_at } }.
   */
  async addCoverBlurb(bookId, body, source) {
    const { data, error } = await window.sb
      .from('cover_blurbs')
      .insert({ book_id: bookId, body: String(body || '').trim(), source })
      .select('id, body, source, created_at');
    return { data: error ? null : (data && data[0]) || null, error };
  },

  /** The × on a My layout. 0 rows is an error. */
  async removeMyLayout(id) {
    const { error, count } = await window.sb.from('cover_my_layouts').delete({ count: 'exact' }).eq('id', id);
    return counted(error, count, 'Layout not found.');
  },

  /**
   * Records one exported cover file (0030 cover_exports). kind: print (inches),
   * image (300 DPI px) or kindle (1600 × 2560). The guard checks the key
   * (cover_stale), the size (cover_size, cover_resized), the rights
   * (cover_rights) and the Print PDF (cover_pdf_missing), and sets the rest.
   */
  async recordCoverExport({ bookId, kind, settingsKey, engine, widthIn, heightIn, spineIn, widthPx, heightPx, thumb }) {
    const row = { book_id: bookId, kind, settings_key: settingsKey, engine };
    if (kind === 'print') Object.assign(row, { width_in: widthIn, height_in: heightIn, spine_in: spineIn, thumb: thumb || null });
    else Object.assign(row, { width_px: widthPx, height_px: heightPx });
    const { data, error } = await window.sb.from('cover_exports').insert(row).select('id, created_at, page_count');
    return { data: error ? null : (data && data[0]) || null, error };
  },

  /**
   * E16 Part 10: the files of one export in ONE insert (print, and image and kindle when made). PostgREST
   * sends one statement, so the rows go in together or not at all: a refused row (the guard: cover_stale,
   * cover_rights, cover_resized, …) leaves none. rows: [{ kind, settingsKey, engine, widthIn, heightIn,
   * spineIn, thumb } | { kind, settingsKey, engine, widthPx, heightPx }]. → { data: [{ id, kind, created_at }] }
   */
  async recordCoverExports(bookId, rows) {
    const list = (rows || []).map((r) => {
      const row = { book_id: bookId, kind: r.kind, settings_key: r.settingsKey, engine: r.engine };
      if (r.kind === 'print') Object.assign(row, { width_in: r.widthIn, height_in: r.heightIn, spine_in: r.spineIn, thumb: r.thumb || null });
      else Object.assign(row, { width_px: r.widthPx, height_px: r.heightPx });
      return row;
    });
    if (!list.length) return { data: null, error: new Error('Nothing to record.') };
    const { data, error } = await window.sb.from('cover_exports').insert(list).select('id, kind, created_at');
    return { data: error ? null : (data || []), error };
  },

  /**
   * E16 Part 10 (STOP 6 N6): where a picture is used, before its × removes it: the user's saved cover
   * designs (book ids) and My layouts (a count) whose layers name the asset. Under RLS (own rows only).
   * v3 stage 3 Part 7: and the A+ Content pages (0043) that use it as an own picture or as a picture layer:
   * aplus: [{ book, modules: [1-based module numbers] }].
   */
  async coverAssetUse(assetId) {
    const id = String(assetId), pat = JSON.stringify([{ asset: id }]);
    const inAplus = (pic) => window.sb.from('book_aplus').select('book_id, modules').contains('modules', JSON.stringify([{ pics: [pic] }]));
    const [d, m, own, layer] = await Promise.all([
      window.sb.from('cover_designs').select('book_id').contains('layers', pat),
      window.sb.from('cover_my_layouts').select('id').contains('layers', pat),
      inAplus({ own: { asset: id } }),
      inAplus({ layers: [{ asset: id }] })
    ]);
    const bad = d.error || m.error || own.error || layer.error;
    if (bad) return { data: null, error: bad };
    const uses = (p) => !!p && ((p.own && p.own.asset === id) || (p.layers || []).some((l) => l.asset === id));
    const aplus = [...new Map([...(own.data || []), ...(layer.data || [])].map((r) => [r.book_id, r])).values()]
      .map((r) => ({ book: r.book_id, modules: (r.modules || []).map((x, i) => ((x.pics || []).some(uses) ? i + 1 : 0)).filter(Boolean) }))
      .filter((r) => r.modules.length);
    return { data: { books: (d.data || []).map((r) => r.book_id), layouts: (m.data || []).length, aplus }, error: null };
  },

  /**
   * E16 Part 10 (STOP 6 N8): the orphan-file sweep when 09 opens, best effort. Files under <user>/assets/
   * with no cover_assets row and older than one hour (a tab closed between the upload and the row) are
   * removed through the Storage API. Safe by construction:
   * - the complete cover_assets list is read first; when it fails (or may be cut at 1,000 rows), nothing is removed;
   * - the folder is read page by page; a failed page stops the sweep (nothing removed);
   * - only names <uuid>.jpg|png are touched, never another folder (E15's <book>/<id>.jpg stay);
   * - the age comes from the server's times (the file's created_at against `now`, cover_json's clock).
   * → { data: { checked, removed: [paths] }, error }
   */
  async sweepCoverAssets(now) {
    const uid = await this.coverUserId();
    if (!uid) return { data: null, error: new Error('Not signed in.') };
    const nowMs = Date.parse(now);
    if (!Number.isFinite(nowMs)) return { data: null, error: new Error('No server time.') };
    const rows = await this.listCoverAssets();
    if (rows.error || !Array.isArray(rows.data)) return { data: null, error: rows.error || new Error('No list.') };
    // The API returns at most 1,000 rows a read: a longer list may be cut, so nothing is removed then.
    if (rows.data.length >= 1000) return { data: { checked: 0, removed: [], skipped: 'many' }, error: null };
    const known = new Set(rows.data.map((r) => r.path).filter(Boolean));
    const NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png)$/;
    const PAGE = 100, MAX_PAGES = 50, HOUR = 3600e3;
    const gone = [];
    let checked = 0;
    for (let page = 0; page < MAX_PAGES; page++) {
      const { data, error } = await window.sb.storage.from('covers').list(`${uid}/assets`, { limit: PAGE, offset: page * PAGE, sortBy: { column: 'name', order: 'asc' } });
      if (error || !Array.isArray(data)) return { data: null, error: error || new Error('No folder list.') };
      for (const f of data) {
        if (!f || typeof f.name !== 'string' || !NAME.test(f.name) || !f.id) continue;   // folders have no id
        checked++;
        const path = `${uid}/assets/${f.name}`;
        const at = Date.parse(f.created_at);
        if (!known.has(path) && Number.isFinite(at) && nowMs - at > HOUR) gone.push(path);
      }
      if (data.length < PAGE) break;
    }
    // Removed 100 a call; a failed call stops there (the rest waits for the next sweep).
    const removed = [];
    for (let i = 0; i < gone.length; i += PAGE) {
      const rm = await window.sb.storage.from('covers').remove(gone.slice(i, i + PAGE));
      if (rm.error) return { data: { checked, removed }, error: rm.error };
      removed.push(...(rm.data || []).map((x) => x.name));
    }
    return { data: { checked, removed }, error: null };
  },

  /** The 09 mark and the Books card: [{ book_id, pdf_current, print_at, print_changed, image_at, image_changed, kindle_at, kindle_changed, thumb }]. One book, or all. */
  async listCoverMarks(bookId) {
    const { data, error } = await window.sb.rpc('cover_marks', bookId ? { p_book_id: bookId } : {});
    return { data: error ? null : (data || []), error };
  },

  /** Today's cover key (0030 cover_key), read again right before an export records its files. Null without a design. */
  async getCoverKey(bookId) {
    const { data, error } = await window.sb.rpc('cover_key', { p_book_id: bookId });
    return { data: error ? null : data, error };
  },

  /* ── 10 Metadata (v3 stage 1, migration 0042) ─── */

  /** The columns updateMetadata may write (the writer's own; see METADATA_FIELDS). */
  METADATA_FIELDS,

  /**
   * Everything 10 reads (0042 metadata_json): book (title, subtitle, series, pen name), metadata (null before the
   * first open; the row without user_id), print (trim, paper, isbn, pdf), ai (sections, sections_ai, parts_ai,
   * back_cover_ai), missing (the Finish codes), now. data is null when the book is not the user's.
   */
  async getMetadata(bookId) {
    const { data, error } = await window.sb.rpc('metadata_json', { p_book_id: bookId });
    if (error) return { data: null, error };
    if (!data) return { data: null, error: notFound('Book not found.') };
    return { data, error: null };
  },

  /**
   * The book's 10 row, made on the first open of 10 (as ensureFormat). Only book_id is sent: the database fills
   * author_first and author_last from the pen name once (0042 book_metadata_guard). Another tab may make it first
   * (duplicate key 23505): that is fine. Returns metadata_json after the row exists.
   */
  async ensureMetadata(bookId) {
    const first = await this.getMetadata(bookId);
    if (first.error || first.data.metadata) return first;
    const ins = await window.sb.from('book_metadata').insert({ book_id: bookId });
    if (ins.error && ins.error.code !== '23505') return { data: null, error: metadataError(ins.error) };
    return this.getMetadata(bookId);
  },

  /**
   * Writes the writer's 10 fields (METADATA_FIELDS; anything else is left out). The database checks every value.
   * → { data: { updated_at, locked_at, needs_review } }. 0 rows is notFound. A KDP name while 10 is locked comes
   * back as error.kind 'metadata_locked' (error.lockedBook: the book id).
   */
  async updateMetadata(bookId, patch) {
    const row = {};
    for (const k of METADATA_FIELDS) if (patch && Object.prototype.hasOwnProperty.call(patch, k)) row[k] = patch[k];
    if (!Object.keys(row).length) return { data: null, error: new Error('Nothing to save.') };
    const { data, error } = await window.sb
      .from('book_metadata')
      .update(row)
      .eq('book_id', bookId)
      .select('updated_at, locked_at, needs_review');
    return oneRow(data, metadataError(error), 'Book not found.');
  },

  /** The kept texts of the description (0042 book_description_versions, the newest 20), newest first. */
  async listDescriptionVersions(bookId) {
    const { data, error } = await window.sb
      .from('book_description_versions')
      .select(DESCRIPTION_VERSION_COLS)
      .eq('book_id', bookId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });
    return { data: error ? null : data, error: error || null };
  },

  /**
   * Keeps one text of the description. source: 'manual', 'ai_draft' or 'ai_shorten'. The database sets the time,
   * refuses a text with no words and keeps the newest 20. → { data: { id, body, source, created_at } }.
   */
  async addDescriptionVersion(bookId, body, source) {
    const { data, error } = await window.sb
      .from('book_description_versions')
      .insert({ book_id: bookId, body, source })
      .select(DESCRIPTION_VERSION_COLS);
    return { data: error ? null : (data && data[0]) || null, error: error || null };
  },

  /** Titles and authors of the books in 02 Research, for the keyword checks of 10. */
  async getCompetitorNames(bookId) {
    const { data, error } = await window.sb.from('competitors').select('title, author').eq('book_id', bookId);
    return { data: error ? null : data, error: error || null };
  },

  /**
   * Finish 10 (0042 finish_metadata): locks title, subtitle, pen name and the KDP names when nothing is missing.
   * → { locked_at, updated_at, missing }: with codes in missing nothing changed and locked_at is null.
   */
  async finishMetadata(bookId) {
    const { data, error } = await window.sb.rpc('finish_metadata', { p_book_id: bookId });
    return { data: error ? null : data, error: metadataError(error) };
  },

  /** Open 10 again (0042 unlock_metadata). → { locked_at, needs_review, updated_at }. */
  async unlockMetadata(bookId) {
    const { data, error } = await window.sb.rpc('unlock_metadata', { p_book_id: bookId });
    return { data: error ? null : data, error: metadataError(error) };
  },

  /** Clear "Needs review" on 10 (0042 mark_metadata_reviewed). → { locked_at, needs_review, updated_at }. */
  async markMetadataReviewed(bookId) {
    const { data, error } = await window.sb.rpc('mark_metadata_reviewed', { p_book_id: bookId });
    return { data: error ? null : data, error: metadataError(error) };
  },

  /* ── 11 Publish (v3 stage 2: no table and no RPC of its own) ─── */

  /**
   * Everything 11 reads, in the shape js/publish-rules.js takes:
   *   book      getBook                 metadata  getMetadata (metadata_json, 0042)
   *   format    getFormat (format_json) cover     getCover (cover_json)
   *   marks     this book's row of listCoverMarks, or null
   *   qc        getQcData (qc_json)     qcItems   07's checks run now; the stored run can be out of date
   * It only reads: no metadata, format or cover row is made. Needs js/qc-rules.js. One failed read fails them all.
   */
  async getPublish(bookId) {
    const reads = await Promise.all([
      this.getBook(bookId), this.getMetadata(bookId), this.getFormat(bookId), this.getCover(bookId), this.listCoverMarks(bookId), this.getQcData(bookId)
    ]);
    const errors = reads.map((r) => r.error).filter(Boolean);
    if (errors.length) return { data: null, error: errors.find((e) => e.notFound) || errors[0] };
    const [book, metadata, format, cover, marks, qc] = reads.map((r) => r.data);
    if (!book) return { data: null, error: notFound('Book not found.') };
    return { data: { book, metadata, format, cover, marks: marks[0] || null, qc, qcItems: window.kdpQcRules.run(qc).items }, error: null };
  },

  /**
   * A+ Content (0043): everything the A+ page reads, in one call (aplus_json): the book, its page row (aplus, or
   * null before the first visit), the snapshots without their pages (history, newest first), 03, 05's chapters,
   * 02's books, the live cover and the user's pictures. null: not the user's book.
   */
  async getAplus(bookId) {
    const { data, error } = await window.sb.rpc('aplus_json', { p_book_id: bookId });
    if (error) return { data: null, error };
    if (!data) return { data: null, error: notFound('Book not found.') };
    return { data, error: null };
  },

  /** The first visit: the empty page row (0043 sets rev 1). Another tab made it first: error.exists. → { rev, updated_at }. */
  async createAplus(bookId) {
    const { data, error } = await window.sb.from('book_aplus').insert({ book_id: bookId, modules: [], marks: [] }).select('rev, updated_at');
    if (error) return { data: null, error: error.code === '23505' ? Object.assign(error, { exists: true }) : error };
    return { data: data[0], error: null };
  },

  /**
   * Saves the page only while it is still at `rev` (0043 then sets rev + 1). → { data: { rev, updated_at } }.
   * 0 rows: another tab saved first (or the book is gone): error.conflict. fields: modules and marks only.
   */
  async saveAplus(bookId, rev, { modules, marks }) {
    const { data, error } = await window.sb
      .from('book_aplus')
      .update({ modules, marks })
      .eq('book_id', bookId)
      .eq('rev', rev)
      .select('rev, updated_at');
    if (error) return { data: null, error };
    if (!data.length) return { data: null, error: Object.assign(new Error('A+ Content changed in another tab.'), { conflict: true }) };
    return { data: data[0], error: null };
  },

  /** A snapshot of the page (book_aplus_history; 0043 keeps the newest 10). reason: visit, draft, remake, remove, conflict or restore. */
  async addAplusSnapshot(bookId, reason, modules) {
    const { data, error } = await window.sb
      .from('book_aplus_history')
      .insert({ book_id: bookId, reason, modules })
      .select('id, reason, created_at');
    return { data: error ? null : (data && data[0]) || null, error };
  },

  /** One snapshot with its page. 0 rows is an error. */
  async getAplusSnapshot(id) {
    const { data, error } = await window.sb
      .from('book_aplus_history')
      .select('id, reason, modules, created_at')
      .eq('id', id);
    return oneRow(data, error, 'Snapshot not found.');
  },

  /**
   * The user's settings row. Created with defaults on first visit. One read
   * per page: the sidebar, Books and Settings share it (a failed read is
   * not kept, so the next call tries again).
   */
  ensureUserSettings(userId) {
    if (settingsRead && settingsFor === userId) return settingsRead;
    settingsFor = userId;
    settingsRead = (async () => {
      const read = () => window.sb.from('user_settings').select('*').maybeSingle();
      const { data, error } = await read();
      if (error || data) return { data, error };
      // Missing: insert a row with the table defaults. If another tab created it
      // first (duplicate key 23505), just read it again.
      const ins = await window.sb.from('user_settings').insert({ user_id: userId });
      if (ins.error && ins.error.code !== '23505') return { data: null, error: ins.error };
      return read();
    })();
    settingsRead.then((r) => { if (r.error) settingsRead = null; }, () => { settingsRead = null; });
    return settingsRead;
  }
};

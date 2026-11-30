-- 0036_part_drafts.sql
-- E18: AI first drafts for three empty book parts (preface, dedication,
-- acknowledgments), and the 07 rule id part_blanks.
-- Plan: docs/reviews/2026-11-30-e18-plan.md (Part 1, P-1, P-2, R4).
-- Must be live before the generate deploy: the part_draft stage saves
-- part_suggestions rows with action 'ai_draft', which 0035 refuses.
--
-- 1. Checks: book_part_versions.source and part_suggestions.action take
--    'ai_draft'; an ai_draft suggestion has an empty selection.
-- 2. Replaced guards: part_suggestions_guard (ai_draft only for the 3 kinds,
--    a dedication keeps 3 ideas) and book_part_versions_guard (ai_draft only
--    under the flag kdp.part_draft_apply).
-- 3. Replaced: apply_part_suggestion refuses an ai_draft suggestion.
--    New: apply_part_draft (SECURITY INVOKER), the only way to accept a draft,
--    and only on an empty part. No limit or budget inputs.
-- 4. Replaced: qc_rule_ok (+ part_blanks) and the qc_dismissed constraint
--    (part_blanks has no Mark as OK).
-- Every replaced function keeps its 0035 body; the E18 lines say "E18".
--
-- Not checked against the live database. Built and tested on a local
-- Postgres 18 with 0001 to 0035.

-- ---------------------------------------------------------------------------
-- 1. Checks
-- ---------------------------------------------------------------------------
alter table public.book_part_versions drop constraint book_part_versions_source_check;
alter table public.book_part_versions add constraint book_part_versions_source_check
  check (source in ('manual', 'restore', 'bio_copy', 'edit_format',
                    'improve', 'expand', 'shorten', 'humanize', 'custom', 'ai_draft'));

alter table public.part_suggestions drop constraint part_suggestions_action_check;
alter table public.part_suggestions add constraint part_suggestions_action_check
  check (action in ('edit_format', 'improve', 'expand', 'shorten', 'humanize', 'custom', 'ai_draft'));

-- A first draft has no passage: its selection is ''. Every other action keeps 1 to 15,000.
alter table public.part_suggestions drop constraint part_suggestions_selection_check;
alter table public.part_suggestions add constraint part_suggestions_selection_check
  check (case when action = 'ai_draft' then selection = '' else char_length(selection) between 1 and 15000 end);

comment on table public.part_suggestions is
  'E17: AI suggestions for a book part. Written by the service role; the user applies one once, within 1 hour, through apply_part_suggestion(). Never for the epigraph. E18: action ai_draft is a first draft for an empty preface, dedication or acknowledgments, applied only through apply_part_draft().';

-- ---------------------------------------------------------------------------
-- 2. Guards (0035 bodies; E18 lines marked)
-- ---------------------------------------------------------------------------
create or replace function public.part_suggestions_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    -- Only apply_part_suggestion, only used_at and version_id, only once.
    if tg_op <> 'UPDATE'
       or coalesce(current_setting('kdp.part_suggestion_use', true), '') <> 'on'
       or old.used_at is not null
       or old.version_id is not null
       or new.used_at is null
       or (to_jsonb(new) - 'used_at' - 'version_id') <> (to_jsonb(old) - 'used_at' - 'version_id') then
      raise exception 'suggestions_server_only'
        using errcode = '42501',
              detail = 'Suggestions are written by the server. Use apply_part_suggestion() to accept one.';
    end if;
  end if;
  if tg_op = 'INSERT' then
    new.created_at := now();
  end if;
  if tg_op = 'INSERT' or (new.part_id, new.user_id, new.book_id) is distinct from (old.part_id, old.user_id, old.book_id) then
    if not exists (select 1 from public.book_parts p
                    where p.id = new.part_id and p.user_id = new.user_id and p.book_id = new.book_id) then
      raise exception 'suggestion_owner'
        using errcode = 'P0001',
              detail = 'A suggestion belongs to the owner and the book of its part.';
    end if;
    if exists (select 1 from public.book_parts p
                where p.id = new.part_id and p.kind in ('epigraph', 'review_request', 'also_by')) then
      raise exception 'part_no_improve'
        using errcode = 'P0001',
              detail = 'This part has no AI suggestions.';
    end if;
  end if;
  -- E18: a first draft only for the preface, the dedication and the acknowledgments.
  if new.action = 'ai_draft'
     and (tg_op = 'INSERT' or (new.part_id, new.action, new.notes) is distinct from (old.part_id, old.action, old.notes)) then
    if not exists (select 1 from public.book_parts p
                    where p.id = new.part_id and p.kind in ('preface', 'dedication', 'acknowledgments')) then
      raise exception 'part_no_draft'
        using errcode = 'P0001',
              detail = 'Only the preface, the dedication and the acknowledgments get a first draft.';
    end if;
    -- E18: a dedication draft keeps its 3 ideas (P-1): notes.ideas, 3 strings, none blank.
    if exists (select 1 from public.book_parts p where p.id = new.part_id and p.kind = 'dedication')
       and not (case when jsonb_typeof(new.notes -> 'ideas') = 'array'
                     then jsonb_array_length(new.notes -> 'ideas') = 3
                          and not exists (select 1 from jsonb_array_elements(new.notes -> 'ideas') i
                                           where jsonb_typeof(i) <> 'string' or public.text_is_blank(i #>> '{}'))
                     else false end) then
      raise exception 'draft_ideas'
        using errcode = 'P0001',
              detail = 'A dedication draft holds exactly 3 ideas, none blank.';
    end if;
  end if;
  if new.base_version_id is not null
     and (tg_op = 'INSERT' or new.base_version_id is distinct from old.base_version_id)
     and not exists (select 1 from public.book_part_versions v
                      where v.id = new.base_version_id and v.part_id = new.part_id) then
    raise exception 'version_other_part'
      using errcode = 'P0001',
            detail = 'A suggestion starts from a version of its own part.';
  end if;
  if new.version_id is not null
     and (tg_op = 'INSERT' or new.version_id is distinct from old.version_id)
     and not exists (select 1 from public.book_part_versions v
                      where v.id = new.version_id and v.part_id = new.part_id) then
    raise exception 'version_other_part'
      using errcode = 'P0001',
            detail = 'An applied suggestion links a version of its own part.';
  end if;
  return new;
end;
$$;

comment on function public.part_suggestions_guard() is
  'Trigger (E17): users only mark a suggestion used through apply_part_suggestion() (42501 "suggestions_server_only"); user_id and book_id match the part ("suggestion_owner"); never epigraph or a part with no text ("part_no_improve"); versions belong to the same part ("version_other_part"); created_at is the server clock. E18: ai_draft only for preface, dedication, acknowledgments ("part_no_draft"); a dedication draft has notes.ideas = 3 non-blank strings ("draft_ideas").';

create or replace function public.book_part_versions_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_kind text;
begin
  if current_user in ('anon', 'authenticated') then
    if not ((coalesce(current_setting('kdp.part_write', true), '') = 'on'
             and new.source in ('manual', 'restore', 'bio_copy'))
            or (coalesce(current_setting('kdp.part_suggestion_apply', true), '') = 'on'
                and new.source in ('edit_format', 'improve', 'expand', 'shorten', 'humanize', 'custom'))
            -- E18: an AI first draft only through apply_part_draft().
            or (coalesce(current_setting('kdp.part_draft_apply', true), '') = 'on'
                and new.source = 'ai_draft')) then
      raise exception 'part_versions_rpc_only'
        using errcode = '42501',
              -- E18: apply_part_draft() added to the list.
              detail = 'Save a part with save_part_version(), restore_part_version(), apply_part_suggestion() or apply_part_draft().';
    end if;
  end if;
  select p.kind into v_kind from public.book_parts p where p.id = new.part_id and p.user_id = new.user_id;
  if not found then
    raise exception 'version_owner'
      using errcode = 'P0001',
            detail = 'A version belongs to the owner of its part.';
  end if;
  if v_kind in ('review_request', 'also_by') then
    raise exception 'part_no_text'
      using errcode = 'P0001',
            detail = 'This part has no text.';
  end if;
  if v_kind = 'epigraph' and char_length(new.content) > 1000 then
    raise exception 'part_too_long'
      using errcode = 'P0001',
            detail = 'An epigraph holds at most 1,000 characters.';
  end if;
  new.word_count := public.md_word_count(new.content);
  return new;
end;
$$;

comment on function public.book_part_versions_guard() is
  'Trigger (E17): browsers insert part versions only through the part RPCs (42501 "part_versions_rpc_only"); user_id is the part''s owner (P0001 "version_owner"); text parts only ("part_no_text"); epigraph at most 1,000 characters ("part_too_long"); word_count from md_word_count. E18: source ai_draft only under kdp.part_draft_apply (apply_part_draft).';

-- ---------------------------------------------------------------------------
-- 3. Applying suggestions
-- ---------------------------------------------------------------------------
-- 0035 body; E18 lines marked.
create or replace function public.apply_part_suggestion(p_suggestion_id uuid, p_base_version_id uuid, p_full_text text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  s          public.part_suggestions;
  v_current  uuid;
  v_base     public.book_part_versions;
  v_draft    text;
  v_from     int := 1;
  v_at       int;
  v_ok       boolean := false;
  v_row      public.book_part_versions;
  v_new      int;
begin
  if p_full_text is null then
    raise exception 'bad_content'
      using errcode = '22023',
            detail = 'Send the part text.';
  end if;

  -- 1. Read through RLS: another user's suggestion reads as missing.
  select * into s from public.part_suggestions x where x.id = p_suggestion_id;
  if not found then
    raise exception 'suggestion_not_found'
      using errcode = 'P0002',
            detail = 'This suggestion does not exist, or it belongs to another account.';
  end if;

  -- 2. Lock the part, then read the suggestion again under the lock.
  v_current := public.part_lock(s.part_id);
  select * into s from public.part_suggestions x where x.id = p_suggestion_id for update;
  if not found then
    raise exception 'suggestion_not_found'
      using errcode = 'P0002',
            detail = 'This suggestion does not exist, or it belongs to another account.';
  end if;

  -- E18: a first draft is applied only by apply_part_draft(), which checks that
  -- the part is empty. (On a part whose text is '', step 6 would pass for full_text = output.)
  if s.action = 'ai_draft' then
    raise exception 'suggestion_mismatch'
      using errcode = 'P0001',
            detail = 'This is a first draft. Accept it with apply_part_draft().';
  end if;

  -- 3. Once, within 1 hour (as 0021).
  if s.used_at is not null then
    raise exception 'suggestion_used'
      using errcode = 'P0001',
            detail = 'This suggestion was already applied.';
  end if;
  if s.created_at < now() - interval '1 hour' then
    raise exception 'suggestion_expired'
      using errcode = 'P0001',
            detail = 'This suggestion is too old. Ask again.';
  end if;

  -- 4. The base: a version of this part, not older than the suggestion's base,
  -- and the current version.
  select * into v_base from public.book_part_versions v where v.id = p_base_version_id and v.part_id = s.part_id;
  if not found
     or v_base.version_no < coalesce((select v.version_no from public.book_part_versions v where v.id = s.base_version_id), 0)
     or v_current is distinct from p_base_version_id then
    raise exception 'version_conflict'
      using errcode = 'P0001',
            detail = 'This part was saved in another tab.';
  end if;

  -- 5. Typed text is never lost.
  select d.content into v_draft from public.book_part_drafts d where d.part_id = s.part_id;
  if not public.text_is_blank(v_draft) and v_draft is distinct from v_base.content then
    raise exception 'unsaved_draft'
      using errcode = 'P0001',
            detail = 'Save the text you typed first.';
  end if;

  -- 6. Only the passage changed (as 0021).
  if char_length(p_full_text) - char_length(s.output) = char_length(v_base.content) - char_length(s.selection) then
    loop
      v_at := strpos(substr(p_full_text, v_from), s.output);
      exit when v_at = 0;
      v_at := v_from + v_at - 1;
      if substr(v_base.content, v_at, char_length(s.selection)) = s.selection
         and left(p_full_text, v_at - 1) || s.selection || substr(p_full_text, v_at + char_length(s.output)) = v_base.content then
        v_ok := true;
        exit;
      end if;
      v_from := v_at + 1;
    end loop;
  end if;
  if not v_ok then
    raise exception 'suggestion_mismatch'
      using errcode = 'P0001',
            detail = 'The text does not match this suggestion.';
  end if;

  -- 7. The version (source = the action), made current. The status stays.
  v_new := public.part_next_version(s.part_id, p_full_text);
  perform set_config('kdp.part_suggestion_apply', 'on', true);
  insert into public.book_part_versions (user_id, part_id, version_no, content, source)
  select p.user_id, p.id, v_new, p_full_text, s.action
    from public.book_parts p where p.id = s.part_id
  returning * into v_row;
  perform set_config('kdp.part_suggestion_apply', '', true);

  perform set_config('kdp.part_write', 'on', true);
  update public.book_parts set current_version_id = v_row.id where id = s.part_id;
  perform set_config('kdp.part_write', '', true);

  delete from public.book_part_drafts d where d.part_id = s.part_id;

  perform set_config('kdp.part_suggestion_use', 'on', true);
  update public.part_suggestions set used_at = now(), version_id = v_row.id where id = s.id;
  perform set_config('kdp.part_suggestion_use', '', true);

  return jsonb_build_object('id', v_row.id, 'version_no', v_row.version_no, 'word_count', v_row.word_count,
                            'created_at', v_row.created_at, 'source', v_row.source);
end;
$$;

comment on function public.apply_part_suggestion(uuid, uuid, text) is
  'E17: accept an Improve suggestion on a part: a new current version with source = the action, the draft deleted, the suggestion used. Raises P0002 suggestion_not_found, part_not_found; P0001 suggestion_used, suggestion_expired, version_conflict, unsaved_draft, suggestion_mismatch, part_too_long. E18: an ai_draft suggestion raises suggestion_mismatch (use apply_part_draft).';

-- E18 (new): accept a first draft on an empty part (P-2). SECURITY INVOKER: the
-- suggestion is read through RLS, and the version insert passes the guard only
-- under the flag kdp.part_draft_apply. The text always comes from the server
-- row; the browser sends only the suggestion id and, for a dedication, the
-- idea number. No base id: the part must be empty under the lock.
create or replace function public.apply_part_draft(p_suggestion_id uuid, p_pick int default null)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  s          public.part_suggestions;
  v_part     public.book_parts;
  v_current  uuid;
  v_content  text;
  v_draft    text;
  v_text     text;
  v_row      public.book_part_versions;
  v_new      int;
begin
  -- 1. Read through RLS: another user's suggestion reads as missing.
  select * into s from public.part_suggestions x where x.id = p_suggestion_id;
  if not found then
    raise exception 'suggestion_not_found'
      using errcode = 'P0002',
            detail = 'This suggestion does not exist, or it belongs to another account.';
  end if;

  -- 2. Lock the part, then read the suggestion again under the lock.
  v_current := public.part_lock(s.part_id);
  select * into s from public.part_suggestions x where x.id = p_suggestion_id for update;
  if not found then
    raise exception 'suggestion_not_found'
      using errcode = 'P0002',
            detail = 'This suggestion does not exist, or it belongs to another account.';
  end if;

  -- 3. Only a first draft.
  if s.action <> 'ai_draft' then
    raise exception 'suggestion_mismatch'
      using errcode = 'P0001',
            detail = 'This is not a first draft. Accept it with apply_part_suggestion().';
  end if;

  -- 4. Once, within 1 hour.
  if s.used_at is not null then
    raise exception 'suggestion_used'
      using errcode = 'P0001',
            detail = 'This suggestion was already applied.';
  end if;
  if s.created_at < now() - interval '1 hour' then
    raise exception 'suggestion_expired'
      using errcode = 'P0001',
            detail = 'This suggestion is too old. Ask again.';
  end if;

  -- 5. The part is on.
  select * into v_part from public.book_parts p where p.id = s.part_id;
  if not v_part.enabled then
    raise exception 'part_off'
      using errcode = 'P0001',
            detail = 'This part is off.';
  end if;

  -- 6. The part is empty (P-2): no current version or a blank one, and no typed text.
  select v.content into v_content from public.book_part_versions v where v.id = v_current;
  select d.content into v_draft from public.book_part_drafts d where d.part_id = s.part_id;
  if not (public.text_is_blank(v_content) and public.text_is_blank(v_draft)) then
    raise exception 'part_not_empty'
      using errcode = 'P0001',
            detail = 'This part has text now, so the draft was not added.';
  end if;

  -- 7. The text, from the server row only: the output, or for a dedication the
  -- picked idea (1 to 3). Other kinds take no pick.
  if v_part.kind = 'dedication' then
    if p_pick is null or p_pick not between 1 and 3 then
      raise exception 'bad_pick'
        using errcode = '22023',
              detail = 'Pick idea 1, 2 or 3.';
    end if;
    v_text := s.notes -> 'ideas' ->> (p_pick - 1);
  else
    if p_pick is not null then
      raise exception 'bad_pick'
        using errcode = '22023',
              detail = 'This draft has no ideas to pick from.';
    end if;
    v_text := s.output;
  end if;

  -- 8. The version, source ai_draft.
  v_new := public.part_next_version(s.part_id, v_text);
  perform set_config('kdp.part_draft_apply', 'on', true);
  insert into public.book_part_versions (user_id, part_id, version_no, content, source)
  values (v_part.user_id, v_part.id, v_new, v_text, 'ai_draft')
  returning * into v_row;
  perform set_config('kdp.part_draft_apply', '', true);

  -- 9. Made current. The status stays Draft; an empty Final part goes back to Draft (R4).
  perform set_config('kdp.part_write', 'on', true);
  update public.book_parts
     set current_version_id = v_row.id,
         status = case when status = 'final' then 'draft' else status end
   where id = s.part_id;
  perform set_config('kdp.part_write', '', true);

  -- 10. The blank draft row goes; the suggestion is used.
  delete from public.book_part_drafts d where d.part_id = s.part_id;

  perform set_config('kdp.part_suggestion_use', 'on', true);
  update public.part_suggestions set used_at = now(), version_id = v_row.id where id = s.id;
  perform set_config('kdp.part_suggestion_use', '', true);

  return jsonb_build_object('id', v_row.id, 'version_no', v_row.version_no, 'word_count', v_row.word_count,
                            'source', v_row.source);
end;
$$;

comment on function public.apply_part_draft(uuid, int) is
  'E18: accept an AI first draft on an empty part (no current version or a blank one, and no typed text): a new current version with source ai_draft, the draft row deleted, the suggestion used; an empty Final part goes back to Draft. p_pick 1 to 3 for a dedication only. Raises P0002 suggestion_not_found, part_not_found; P0001 suggestion_mismatch, suggestion_used, suggestion_expired, part_off, part_not_empty, part_too_long; 22023 bad_pick.';

-- ---------------------------------------------------------------------------
-- 4. 07 rule ids (0035 body; E18 line marked)
-- ---------------------------------------------------------------------------
create or replace function public.qc_rule_ok(p text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p = any (array[
    'not_final', 'no_text', 'needs_review', 'chapter_review', 'under_target', 'stopped_run', 'cut_off',
    'verify_mark', 'number_no_source', 'source_not_named',
    'same_sentence', 'same_sentence_here', 'same_paragraph', 'overused_word',
    'chapter_missing', 'section_number', 'preview', 'leftover',
    'two_spellings', 'us_uk',
    'web_link', 'emoji', 'missing_char', 'length', 'disclaimer',
    'part_empty', 'part_not_final',
    'part_blanks']), false) -- E18
$$;

comment on function public.qc_rule_ok(text) is
  'E14: a rule id of the free 07 checks (plan section 5), groups 1 to 5 and 7. E17: part_empty, part_not_final. E18: part_blanks.';

-- qc_dismissed uses qc_rule_ok, and a part item has no Mark as OK (0035). E18: part_blanks too.
alter table public.qc_dismissed drop constraint qc_dismissed_rule_check;
alter table public.qc_dismissed add constraint qc_dismissed_rule_check
  check ((public.qc_rule_ok(rule) and rule not in ('part_empty', 'part_not_final', 'part_blanks')) or rule = 'promise_drift');

-- ---------------------------------------------------------------------------
-- 5. Grants. Supabase gives anon EXECUTE on new functions by default.
-- The replaced functions keep their grants.
-- ---------------------------------------------------------------------------
revoke execute on function public.apply_part_draft(uuid, int) from public, anon;
grant execute on function public.apply_part_draft(uuid, int) to authenticated;

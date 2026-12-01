-- 0037 part draft delete (E18.1, L3 of the E18 security review).
-- apply_part_suggestion and apply_part_draft check the typed text (step 5 and
-- step 6), then write the version, then delete the draft row. In 0036 the
-- delete removed any row, so text typed in another tab after the check (a
-- draft upsert that does not take the part lock) was lost. Now each delete
-- removes only a row its own check would have let through, read again at
-- delete time (d.content in place of v_draft, the same expression, no trim).
-- Each body is the 0036 body word for word except the one line marked E18.1.
-- create or replace keeps the grants, the owner and the comments: no grant or
-- comment lines here (t0037 checks them).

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

  delete from public.book_part_drafts d where d.part_id = s.part_id and (public.text_is_blank(d.content) or d.content is not distinct from v_base.content); -- E18.1

  perform set_config('kdp.part_suggestion_use', 'on', true);
  update public.part_suggestions set used_at = now(), version_id = v_row.id where id = s.id;
  perform set_config('kdp.part_suggestion_use', '', true);

  return jsonb_build_object('id', v_row.id, 'version_no', v_row.version_no, 'word_count', v_row.word_count,
                            'created_at', v_row.created_at, 'source', v_row.source);
end;
$$;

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
  delete from public.book_part_drafts d where d.part_id = s.part_id and public.text_is_blank(d.content); -- E18.1

  perform set_config('kdp.part_suggestion_use', 'on', true);
  update public.part_suggestions set used_at = now(), version_id = v_row.id where id = s.id;
  perform set_config('kdp.part_suggestion_use', '', true);

  return jsonb_build_object('id', v_row.id, 'version_no', v_row.version_no, 'word_count', v_row.word_count,
                            'source', v_row.source);
end;
$$;

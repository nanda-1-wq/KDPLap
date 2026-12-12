-- 0041_g3_draft_keep_qc_pen.sql (PRODUCE gate 2, G3 Part 2: K2 and K1).
-- Plan: docs/reviews/2026-12-11-produce-gate-2-g3-plan.md, Part 2.
--
-- K2. save_version (0019) and save_part_version (0035) deleted the draft row on
-- every save, whatever it held. So text typed in another tab was lost when this
-- tab saved. Now each delete removes the row only when it is blank or equal to
-- the text being saved (the 0037 pattern: read at delete time, no trim). A draft
-- that stays shows in 06 as the conflict card. restore_version and
-- restore_part_version are unchanged: they wait for such a draft.
--
-- K1. qc_inputs_key (0028, 0035) did not read the pen name, but the 07 rules do
-- (js/qc-rules.js, bookTitles). So a pen name rename left 07 "current". Now the
-- key holds the name (null without a pen name). Every key changes once, so 07
-- reads out of date once for every book with a run (owner, Q3). Saved runs are
-- not rewritten.
--
-- Each body is the latest body word for word except the lines marked G3. All
-- three stay SECURITY INVOKER (the default) with an empty search_path, the same
-- arguments, and no limit as an input. No table, row or policy changes. No
-- begin or commit here: the apply wraps the file.

-- ---------------------------------------------------------------------------
-- 1. save_version (0019): the draft goes only when blank or equal (K2)
-- ---------------------------------------------------------------------------
create or replace function public.save_version(p_section_id uuid, p_content text, p_base_version_id uuid,
                                               p_make_current boolean default true)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_current uuid := public.write_lock_section(p_section_id);
  v_cur     public.section_versions;
  v_row     public.section_versions;
  v_new     int;
begin
  if p_content is null then
    raise exception 'bad_content'
      using errcode = '22023',
            detail = 'Send the section text.';
  end if;

  -- 0019: a section's first version is never blank (a typed-and-deleted
  -- character once saved an empty v1 when the writer left the section).
  if v_current is null and public.text_is_blank(p_content) then
    raise exception 'empty_first_version'
      using errcode = 'P0001',
            detail = 'There is no text to save yet.';
  end if;

  if p_make_current then
    if v_current is distinct from p_base_version_id then
      raise exception 'version_conflict'
        using errcode = 'P0001',
              detail = 'This section was saved in another tab.';
    end if;
    select * into v_cur from public.section_versions v where v.id = v_current;
    if found and v_cur.content = p_content then
      -- Nothing new to keep: no new row, and the draft (same text) goes.
      delete from public.section_drafts d where d.section_id = p_section_id and (public.text_is_blank(d.content) or d.content is not distinct from p_content); -- G3 K2
      return jsonb_build_object('id', v_cur.id, 'version_no', v_cur.version_no, 'word_count', v_cur.word_count,
                                'created_at', v_cur.created_at, 'created', false);
    end if;
  end if;

  v_new := public.write_next_version(p_section_id, p_content);
  -- Transaction-local: lets the guards accept this one version (section 1, 4).
  perform set_config('kdp.version_write', 'on', true);
  insert into public.section_versions (user_id, section_id, version_no, content, source)
  select s.user_id, s.id, v_new, p_content, 'manual'
    from public.sections s where s.id = p_section_id
  returning * into v_row;
  if p_make_current then
    update public.sections
       set current_version_id = v_row.id,
           status = case when status = 'not_started' then 'draft' else status end
     where id = p_section_id;
  end if;
  perform set_config('kdp.version_write', '', true);
  delete from public.section_drafts d where d.section_id = p_section_id and (public.text_is_blank(d.content) or d.content is not distinct from p_content); -- G3 K2
  return jsonb_build_object('id', v_row.id, 'version_no', v_row.version_no, 'word_count', v_row.word_count,
                            'created_at', v_row.created_at, 'created', true);
end;
$$;

comment on function public.save_version(uuid, text, uuid, boolean) is
  'E10.1, 0019, 0041: save a section''s text as a new manual version (made current unless p_make_current is false) and delete its draft when the draft is blank or equal to that text. Raises P0001 version_conflict, section_too_long, empty_first_version (blank text and no version yet); P0002 section_not_found.';

-- ---------------------------------------------------------------------------
-- 2. save_part_version (0035): the same (K2)
-- ---------------------------------------------------------------------------
create or replace function public.save_part_version(p_part_id uuid, p_content text, p_base_version_id uuid,
                                                    p_make_current boolean default true)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_current uuid := public.part_lock(p_part_id);
  v_cur     public.book_part_versions;
  v_row     public.book_part_versions;
  v_new     int;
begin
  if p_content is null then
    raise exception 'bad_content'
      using errcode = '22023',
            detail = 'Send the part text.';
  end if;
  if v_current is null and public.text_is_blank(p_content) then
    raise exception 'empty_first_version'
      using errcode = 'P0001',
            detail = 'There is no text to save yet.';
  end if;

  if p_make_current then
    if v_current is distinct from p_base_version_id then
      raise exception 'version_conflict'
        using errcode = 'P0001',
              detail = 'This part was saved in another tab.';
    end if;
    select * into v_cur from public.book_part_versions v where v.id = v_current;
    if found and v_cur.content = p_content then
      delete from public.book_part_drafts d where d.part_id = p_part_id and (public.text_is_blank(d.content) or d.content is not distinct from p_content); -- G3 K2
      return jsonb_build_object('id', v_cur.id, 'version_no', v_cur.version_no, 'word_count', v_cur.word_count,
                                'created_at', v_cur.created_at, 'created', false);
    end if;
  end if;

  v_new := public.part_next_version(p_part_id, p_content);
  perform set_config('kdp.part_write', 'on', true);
  insert into public.book_part_versions (user_id, part_id, version_no, content, source)
  select p.user_id, p.id, v_new, p_content, 'manual'
    from public.book_parts p where p.id = p_part_id
  returning * into v_row;
  if p_make_current then
    update public.book_parts set current_version_id = v_row.id where id = p_part_id;
  end if;
  perform set_config('kdp.part_write', '', true);
  delete from public.book_part_drafts d where d.part_id = p_part_id and (public.text_is_blank(d.content) or d.content is not distinct from p_content); -- G3 K2
  return jsonb_build_object('id', v_row.id, 'version_no', v_row.version_no, 'word_count', v_row.word_count,
                            'created_at', v_row.created_at, 'created', true);
end;
$$;

comment on function public.save_part_version(uuid, text, uuid, boolean) is
  'E17, 0041: save a part''s text as a new manual version (made current unless p_make_current is false) and delete its draft when the draft is blank or equal to that text. The status does not change. Raises P0001 version_conflict, empty_first_version, part_too_long, part_no_text; P0002 part_not_found.';

-- ---------------------------------------------------------------------------
-- 3. qc_inputs_key (0035): plus the pen name (K1)
-- ---------------------------------------------------------------------------
create or replace function public.qc_inputs_key(p_book_id uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select md5((jsonb_build_object(
           'title', b.title,
           'subtitle', b.subtitle,
           'pen_name', pn.name, -- G3 K1
           'trim', br.trim_size,
           'topic_text', br.topic_text,
           'target_reader', br.target_reader,
           'reader_problem', br.reader_problem,
           'promise_draft', br.promise_draft,
           'stance', br.options -> 'stance',
           'standout', br.options -> 'standout',
           'references', br.options -> 'references',
           'loves', coalesce(i.loves, '[]'::jsonb),
           'hates', coalesce(i.hates, '[]'::jsonb),
           'gaps', coalesce(i.gaps, '[]'::jsonb),
           'competitors', coalesce((
             select jsonb_agg(co.title order by co.created_at, co.id)
               from public.competitors co where co.book_id = b.id), '[]'::jsonb),
           'sources', coalesce((
             select jsonb_agg(jsonb_build_array(rs.kind, rs.body, rs.citation) order by rs.created_at, rs.id)
               from public.research_sources rs where rs.book_id = b.id), '[]'::jsonb),
           'locked_at', extract(epoch from po.locked_at),
           'one_sentence', po.one_sentence,
           'reader_promise', po.reader_promise,
           'style', coalesce(f.style, 'classic'),
           'copyright', coalesce((f.parts ->> 'copyright')::boolean, true),
           'chapters', coalesce((
             select jsonb_agg(jsonb_build_array(
                      c.id, c.kind, c.title, c.objective, c.needs_review,
                      coalesce((
                        select jsonb_agg(jsonb_build_array(s.id, s.title, s.word_target, s.status, s.needs_review) order by s.position)
                          from public.sections s where s.chapter_id = c.id), '[]'::jsonb))
                    order by c.position)
               from public.chapters c where c.book_id = b.id), '[]'::jsonb))
         -- E17. [kind, status, current version] of every part that is on; no
         -- key when none is.
         || coalesce((
              select jsonb_build_object('book_parts',
                       jsonb_agg(jsonb_build_array(bp.kind, bp.status, bp.current_version_id)
                                 order by public.part_kind_ord(bp.kind)))
                from public.book_parts bp
               where bp.book_id = b.id and bp.enabled
              having count(*) > 0), '{}'::jsonb))::text)
    from public.books b
    left join public.book_briefs br on br.book_id = b.id
    left join public.research_insights i on i.book_id = b.id
    left join public.positioning po on po.book_id = b.id
    left join public.book_formats f on f.book_id = b.id
    left join public.pen_names pn on pn.id = b.pen_name_id -- G3 K1
   where b.id = p_book_id
$$;

comment on function public.qc_inputs_key(uuid) is
  'E14: md5 of every input the free 07 rules read besides the text (plan 3.2, owner Q3). E17: plus kind, status and current version of every book part that is on. 0041: plus the pen name. Null for a book the caller cannot see. Under the caller''s RLS.';

-- ---------------------------------------------------------------------------
-- 4. Grants, stated again (create or replace keeps them)
-- ---------------------------------------------------------------------------
revoke execute on function public.save_version(uuid, text, uuid, boolean) from public, anon;
revoke execute on function public.save_part_version(uuid, text, uuid, boolean) from public, anon;
revoke execute on function public.qc_inputs_key(uuid) from public, anon;
grant execute on function public.save_version(uuid, text, uuid, boolean) to authenticated;
grant execute on function public.save_part_version(uuid, text, uuid, boolean) to authenticated;
grant execute on function public.qc_inputs_key(uuid) to authenticated;

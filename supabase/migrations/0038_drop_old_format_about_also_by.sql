-- 0038 drop the old 0027 About / Also by fields (E18.2, plan
-- docs/reviews/2026-12-01-e18-2-plan.md, Part 2).
-- Since 0035 (E17) the truth for About and Also by is book_parts.enabled and
-- book_also_by. The 0027 fields book_formats.parts.about, parts.also_by and the
-- column book_formats.also_by are no longer read by format_key, epub_key, the
-- export guard or the app (E18.2 Part 1). This file removes them:
--   1. drop the parts check and the also_by check;
--   2. strip about and also_by from every parts value, with the user triggers
--      off (so book_formats.updated_at and the Books order do not move);
--   3. parts default and format_parts_ok to the 5 keys; the parts check again;
--   4. book_formats_guard without block c (Also by books);
--   5. format_json without also_by_valid and candidates;
--   6. drop also_by_valid, also_by_shape_ok and the column also_by.
-- No format_key, epub_key, pdf_marks or export_badges value changes
-- (t0038_up). create or replace keeps the grants, the owner and the
-- proconfig of the rebuilt functions: no grant lines here (t0038 checks them).
-- One transaction: a failure leaves the table as it was.


-- ---------------------------------------------------------------------------
-- 1. The checks that name the old fields
-- ---------------------------------------------------------------------------
alter table public.book_formats drop constraint book_formats_parts_check;
alter table public.book_formats drop constraint book_formats_also_by_check;

-- ---------------------------------------------------------------------------
-- 2. Strip about and also_by from parts
-- ---------------------------------------------------------------------------
-- The user triggers (set_updated_at, book_formats_guard, book_formats_touch_book)
-- are off for this one update only: it is not an edit by the writer.
alter table public.book_formats disable trigger user;
update public.book_formats
   set parts = parts - 'about' - 'also_by'
 where parts ?| array['about', 'also_by'];
alter table public.book_formats enable trigger user;

-- ---------------------------------------------------------------------------
-- 3. parts: exactly the five keys
-- ---------------------------------------------------------------------------
alter table public.book_formats
  alter column parts set default '{"title": true, "copyright": true, "contents": true, "intro": true, "conclusion": true}';

create or replace function public.format_parts_ok(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  -- case, not "and" (as 0025): jsonb_object_keys raises an error on a non-object.
  select case
    when jsonb_typeof(p) is distinct from 'object' then false
    when (select array_agg(k order by k) from jsonb_object_keys(p) k)
         is distinct from array['conclusion', 'contents', 'copyright', 'intro', 'title'] then false
    else not exists (select 1 from jsonb_each(p) e(k, v) where jsonb_typeof(v) <> 'boolean')
  end
$$;

comment on function public.format_parts_ok(jsonb) is
  'E13.1, E18.2: book_formats.parts has exactly title, copyright, contents, intro and conclusion, each a boolean. About and Also by live in book_parts (0035).';

alter table public.book_formats
  add constraint book_formats_parts_check check (public.format_parts_ok(parts));

-- ---------------------------------------------------------------------------
-- 4. book_formats_guard (0027) without block c
-- ---------------------------------------------------------------------------
-- SECURITY INVOKER: the owner check reads books under the caller's RLS, so
-- another user's book is never found. The service role bypasses RLS, so the
-- owner is checked here too.
create or replace function public.book_formats_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  -- a. The row stays with its book and owner.
  if tg_op = 'UPDATE' and (new.book_id is distinct from old.book_id or new.user_id is distinct from old.user_id) then
    raise exception 'format_fixed'
      using errcode = 'P0001',
            detail = 'A format row stays with its book and its owner.';
  end if;
  select b.user_id into v_owner from public.books b where b.id = new.book_id;
  -- A book that does not exist: the foreign key (23503). Another user's
  -- book, for a signed-in caller: the policy (42501), as if it did not exist.
  if v_owner is null or (v_owner <> (select auth.uid()) and (select auth.uid()) is not null) then
    return new;
  end if;
  -- b. The book's owner.
  if v_owner <> new.user_id then
    raise exception 'format_owner'
      using errcode = 'P0001',
            detail = 'A format row belongs to the owner of its book.';
  end if;
  return new;
end;
$$;

comment on function public.book_formats_guard() is
  'Trigger (E13.1, E18.2): book_id and user_id never change (P0001 "format_fixed"); user_id is the book''s owner (P0001 "format_owner"). The Also by check went with the column (0038); book_also_by has its own guard (0035).';

-- ---------------------------------------------------------------------------
-- 5. format_json (0035) without also_by_valid and candidates
-- ---------------------------------------------------------------------------
create or replace function public.format_json(p_book_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with last as (
    select e.id, e.created_at, e.page_count, e.settings_key, e.engine
      from public.book_exports e
     where e.book_id = p_book_id and e.format = 'pdf'
     order by e.created_at desc, e.id desc
     limit 1
  ), k as (
    select public.format_key(p_book_id) as key
  ), last_epub as (
    select e.id, e.created_at, e.settings_key, e.engine
      from public.book_exports e
     where e.book_id = p_book_id and e.format = 'epub'
     order by e.created_at desc, e.id desc
     limit 1
  ), ek as (
    select public.epub_key(p_book_id) as key
  )
  select jsonb_build_object(
    'book', jsonb_build_object(
      'id', b.id,
      'title', b.title,
      'subtitle', b.subtitle,
      'pen_name_id', b.pen_name_id,
      'pen_name', p.name,
      'trim', br.trim_size),
    'settings', (select to_jsonb(f) - 'user_id' from public.book_formats f where f.book_id = b.id),
    'key', (select k.key from k),
    'last_pdf', (select to_jsonb(l) from last l),
    'changed', (select (select k.key from k) is distinct from l.settings_key from last l),
    'epub_key', (select ek.key from ek),
    'last_epub', (select to_jsonb(l) from last_epub l),
    'epub_changed', (select (select ek.key from ek) is distinct from l.settings_key from last_epub l),
    'book_parts', public.book_parts_files(b.id),
    'now', now())
  from public.books b
  left join public.pen_names p on p.id = b.pen_name_id
  left join public.book_briefs br on br.book_id = b.id
  where b.id = p_book_id
$$;

comment on function public.format_json(uuid) is
  'E13.1, E13.3, E17, E18.2: everything 08 Format reads besides export_json, under the caller''s RLS (null when the book is not the caller''s). See 0027 for the shape; 0034 adds the EPUB keys; 0035 adds book_parts; 0038 drops also_by_valid and candidates.';

-- ---------------------------------------------------------------------------
-- 6. The old Also by functions and column
-- ---------------------------------------------------------------------------
drop function public.also_by_valid(uuid);
drop function public.also_by_shape_ok(uuid[]);
alter table public.book_formats drop column also_by;

comment on table public.book_formats is
  'E13.1: the 08 Format settings, one row per book (plan docs/reviews/2026-11-03-e13-1-plan.md). Trim lives in book_briefs. The PDF key is format_key(). E18.2: About and Also by live in book_parts and book_also_by (0035); parts has 5 keys and the also_by column is gone (0038).';


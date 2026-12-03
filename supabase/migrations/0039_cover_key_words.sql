-- 0039 cover_key reads the book's words (PACKAGE gate G3 Part 2b, K8; plan
-- docs/reviews/2026-12-03-package-gate-g3-plan.md).
-- Until now cover_key(book) was md5 of the design's layers, bg and fmt only.
-- The cover prints the book's title, subtitle and pen name, so a cover made
-- before a title change still read as current, and the export guard took it.
-- From here the key also holds words {title, subtitle, pen}: the book row and
-- its pen name. A change to any of them makes every cover export of that book
-- read "Out of date" (cover_marks) and the guard refuses the old key
-- ("cover_stale"), like a layer change does.
-- Applying this file changes every existing key once: every book with a cover
-- export reads "Out of date" once (accepted, plan Part 2b). No row changes.
-- The browser never computes the key (plan D1): it reads cover_json.key and
-- cover_key and sends the string back, so the front-end of main 5969dba works
-- on this file unchanged (t0039 "5969dba path").
-- Signature, owner, grants, search_path and invoker rights stay: create or
-- replace keeps them. The 0030 grant lines are written again below, so this
-- file states every grant it relies on (t0039, t0039_up check them).
-- No begin / commit: the live apply runs the file and its schema_migrations
-- row in one transaction (as 0038).

-- ---------------------------------------------------------------------------
-- 1. cover_key(book)
-- ---------------------------------------------------------------------------
-- md5 of what the cover files are built from: the design's layers, bg and the
-- fmt they are laid out for, and the words they print. Not the Print PDF row
-- id, so downloading an unchanged Print PDF again does not stale the cover.
-- Under the caller's RLS (security invoker): null without a design row or for
-- a book that is not the caller's. The export guard (security definer) calls
-- it as the table owner.
create or replace function public.cover_key(p_book_id uuid)
returns text language sql stable security invoker set search_path = '' as $$
  select md5(jsonb_build_object(
           'layers', d.layers, 'bg', d.bg, 'fmt', d.fmt,
           'words', jsonb_build_object('title', b.title, 'subtitle', b.subtitle, 'pen', p.name))::text)
    from public.cover_designs d
    join public.books b on b.id = d.book_id
    left join public.pen_names p on p.id = b.pen_name_id
   where d.book_id = p_book_id
$$;

comment on function public.cover_key(uuid) is
  'E16, K8 (0039): md5 of the design''s layers, bg and fmt and the book''s words {title, subtitle, pen name} (the inputs of every cover file). Null without a design row or for a book that is not the caller''s.';

-- ---------------------------------------------------------------------------
-- Grants (as 0030): the signed-in role only; never anon or PUBLIC.
-- ---------------------------------------------------------------------------
revoke execute on function public.cover_key(uuid) from public, anon;
grant execute on function public.cover_key(uuid) to authenticated;

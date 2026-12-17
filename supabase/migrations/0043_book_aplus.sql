-- 0043_book_aplus.sql (v3 stage 3, Part 1: A+ Content, data only).
-- Plan: docs/reviews/2026-12-17-v3-stage3-plan.md, section 2. Designs 99d, 99e, 99f.
--
-- 1. Shape checks: aplus_picture_ok, aplus_modules_ok, aplus_marks_ok. They run
--    inside table checks as the caller, so authenticated gets EXECUTE. Their
--    limits are constants, never inputs. Layers are 09's layers (0030,
--    cover_layers_ok): text, image, shape. An icon is a shape. No groups.
-- 2. book_aplus: one row per book, the page: 0 to 5 modules in order, and the
--    red notes the writer marked as OK. rev counts saves.
-- 3. book_aplus_history: full snapshots of the page. Never changed, newest 10 per book.
-- 4. Guards: the row stays with its book and owner, rev goes up by 1, and the
--    time of a "no words in this picture" tick is the server's. An edit moves
--    the book to the top of Books and never waits for the book row. No trigger
--    here reopens a book or reads the lock of 10: A+ is not in the book's files.
-- 5. cover_assets (0030): the source 'book', a picture made from a page of the
--    book, and a cap of 600 pictures per user for 09 and A+ together. The cap
--    stops new rows only: who has more keeps them all.
-- 6. aplus_json(book): one read of everything the A+ page needs.
--
-- Every function is SECURITY INVOKER (RLS as the caller) with an empty
-- search_path. No existing row, policy or function changes. One existing table
-- changes, cover_assets: one check gets wider and one trigger is added. No
-- begin or commit here: the apply wraps the file.
--
-- Not checked against the live database. Built and tested on a local
-- Postgres 18 with 0001 to 0042 (41 public tables, 10 security definers).

-- ---------------------------------------------------------------------------
-- 1. Shape checks
-- ---------------------------------------------------------------------------

-- A case chain, not "and": the calls that throw on another JSON type run only
-- after the type is known. Every branch says false itself, a null never passes.
create or replace function public.aplus_picture_ok(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p is null or jsonb_typeof(p) <> 'object' then false
    -- exactly these keys (so no group field, and nothing unknown is stored)
    when not p ?& array['id', 'bg', 'layers', 'made', 'own', 'alt', 'prompt']
      or p - array['id', 'bg', 'layers', 'made', 'own', 'alt', 'prompt'] <> '{}'::jsonb then false
    when jsonb_typeof(p -> 'id') <> 'string' or p ->> 'id' !~ '^[A-Za-z0-9_-]{1,64}$' then false
    when jsonb_typeof(p -> 'bg') <> 'string' or not public.cover_hex_ok(p ->> 'bg') then false
    -- KDP takes 100 characters of alt text. A longer one is kept and marked red on the page.
    when jsonb_typeof(p -> 'alt') <> 'string' or char_length(p ->> 'alt') > 500 then false
    when jsonb_typeof(p -> 'prompt') <> 'string' or char_length(p ->> 'prompt') > 1000 then false
    -- made: the ready picture it came from, and the key of the book facts in it
    when not case jsonb_typeof(p -> 'made')
      when 'null' then true
      when 'object' then (p -> 'made') ?& array['template', 'key'] and (p -> 'made') - array['template', 'key'] = '{}'::jsonb
        and jsonb_typeof(p #> '{made,template}') = 'string' and p #>> '{made,template}' ~ '^[A-Za-z0-9_-]{1,64}$'
        and jsonb_typeof(p #> '{made,key}') = 'string' and p #>> '{made,key}' ~ '^[A-Za-z0-9_-]{1,64}$'
      else false end then false
    -- own: the writer's own picture, and when they ticked "no words in it"
    when not case jsonb_typeof(p -> 'own')
      when 'null' then true
      when 'object' then (p -> 'own') ?& array['asset', 'no_words_at'] and (p -> 'own') - array['asset', 'no_words_at'] = '{}'::jsonb
        and jsonb_typeof(p #> '{own,asset}') = 'string'
        and p #>> '{own,asset}' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and case jsonb_typeof(p #> '{own,no_words_at}') when 'null' then true when 'string' then char_length(p #>> '{own,no_words_at}') <= 40 else false end
      else false end then false
    -- layers: what 09 takes, and fewer
    when jsonb_typeof(p -> 'layers') <> 'array' then false
    when jsonb_array_length(p -> 'layers') > 60 then false
    when not public.cover_layers_ok(p -> 'layers') then false
    when exists (
      select 1 from jsonb_array_elements(p -> 'layers') l
       -- no groups: not as a field, not as layers inside a layer
       where exists (select 1 from jsonb_object_keys(l) k where k ~* '^group' or lower(k) = 'layers')
          -- the marker for the book's cover: a picture layer that is drawn from the cover of today
          or (l ? 'part' and not coalesce(l ->> 'type' = 'image' and l -> 'part' = '"cover"'::jsonb
                and jsonb_typeof(l -> 'look') = 'string' and l ->> 'look' ~ '^[a-z0-9_]{1,20}$', false))) then false
    else true end
$$;

comment on function public.aplus_picture_ok(jsonb) is
  'v3 0043: one A+ picture {id, bg, layers, made, own, alt, prompt} and no other key: at most 60 layers of 09''s types (cover_layers_ok), no group field; a cover marker is an image layer with part "cover". Null is false.';

create or replace function public.aplus_modules_ok(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p is null or jsonb_typeof(p) <> 'array' then false
    when jsonb_array_length(p) > 5 then false -- modules
    when octet_length(p::text) > 524288 then false
    when exists (
      select 1 from jsonb_array_elements(p) m
       where not case
         when jsonb_typeof(m) <> 'object' then false
         when not m ?& array['id', 'type', 'role', 'text', 'pics']
           or m - array['id', 'type', 'role', 'text', 'pics'] <> '{}'::jsonb then false
         when jsonb_typeof(m -> 'id') <> 'string' or m ->> 'id' !~ '^[A-Za-z0-9_-]{1,64}$' then false
         when not coalesce(m ->> 'type' in ('image_header', 'single_left', 'single_right', 'three_images', 'image_overlay', 'standard_text'), false) then false
         -- the job the AI draft gave it; null when the writer added it
         when jsonb_typeof(m -> 'role') <> 'null' and not coalesce(m ->> 'role' in ('promise', 'method', 'benefits', 'inside', 'change'), false) then false
         when jsonb_typeof(m -> 'text') <> 'object' then false
         when not (m -> 'text') ?& array['heading', 'body'] or (m -> 'text') - array['heading', 'body'] <> '{}'::jsonb then false
         when jsonb_typeof(m #> '{text,heading}') <> 'string' or char_length(m #>> '{text,heading}') > 500 then false
         when jsonb_typeof(m #> '{text,body}') <> 'string' or char_length(m #>> '{text,body}') > 10000 then false
         when jsonb_typeof(m -> 'pics') <> 'array' then false
         when jsonb_array_length(m -> 'pics') > 3 then false
         else not exists (select 1 from jsonb_array_elements(m -> 'pics') x where not public.aplus_picture_ok(x)) end) then false
    -- one id, one module; one id, one picture on the whole page (marks and ticks point at ids)
    when (select count(*) <> count(distinct m ->> 'id') from jsonb_array_elements(p) m) then false
    when (select count(*) <> count(distinct x ->> 'id') from jsonb_array_elements(p) m, jsonb_array_elements(m -> 'pics') x) then false
    else true end
$$;

comment on function public.aplus_modules_ok(jsonb) is
  'v3 0043: the A+ page: an array of at most 5 modules {id, type, role, text: {heading, body}, pics} and no other key, at most 3 pictures each (aplus_picture_ok), ids unique, at most 524,288 bytes. Null is false.';

-- Mark as OK is for the red rules that need a person to look. A rule that must
-- be fixed (no alt text, a picture that is missing) is not in the list, and an amber note never was.
create or replace function public.aplus_marks_ok(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p is null or jsonb_typeof(p) <> 'array' then false
    when jsonb_array_length(p) > 100 then false -- marks
    when exists (
      select 1 from jsonb_array_elements(p) k
       where not case
         when jsonb_typeof(k) <> 'object' then false
         when not k ?& array['rule', 'module', 'hash'] or k - array['rule', 'module', 'hash'] <> '{}'::jsonb then false
         when not coalesce(k ->> 'rule' in ('price', 'buy', 'reviews', 'quotes', 'contact', 'boast', 'health', 'other_book', 'caps', 'time'), false) then false
         when jsonb_typeof(k -> 'module') <> 'string' or k ->> 'module' !~ '^[A-Za-z0-9_-]{1,64}$' then false
         when jsonb_typeof(k -> 'hash') <> 'string' or k ->> 'hash' !~ '^[A-Za-z0-9_-]{1,64}$' then false
         else true end) then false
    else (select count(*) = count(distinct k) from jsonb_array_elements(p) k) end
$$;

comment on function public.aplus_marks_ok(jsonb) is
  'v3 0043: Mark as OK: at most 100 different {rule, module, hash}, red rules only; hash is the key of the marked text, so changed text needs a new mark. Null is false.';

-- The time of a "no words" tick. The browser only says ticked or not: a tick
-- that is already there (the same picture in the same place id) keeps its time, a new one gets now.
create or replace function public.aplus_stamp(p_new jsonb, p_old jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    -- nothing to set, or a wrong page that the table check refuses
    when not public.aplus_modules_ok(p_new) then p_new
    when not exists (select 1 from jsonb_array_elements(p_new) m, jsonb_array_elements(m -> 'pics') x where x #>> '{own,no_words_at}' is not null) then p_new
    else (
      select jsonb_agg(jsonb_set(m, '{pics}', coalesce((
               select jsonb_agg(case when x #>> '{own,no_words_at}' is null then x
                        else jsonb_set(x, '{own,no_words_at}', to_jsonb(coalesce(
                          (select o #>> '{own,no_words_at}'
                             from jsonb_array_elements(case when public.aplus_modules_ok(p_old) then p_old else '[]'::jsonb end) n,
                                  jsonb_array_elements(n -> 'pics') o
                            where o ->> 'id' = x ->> 'id' and o #>> '{own,asset}' = x #>> '{own,asset}'
                              and o #>> '{own,no_words_at}' is not null
                            limit 1),
                          to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')))) end order by j)
                 from jsonb_array_elements(m -> 'pics') with ordinality y(x, j)), '[]'::jsonb)) order by i)
        from jsonb_array_elements(p_new) with ordinality z(m, i))
    end
$$;

comment on function public.aplus_stamp(jsonb, jsonb) is
  'v3 0043: the page p_new with the server''s time on each "no words" tick: the time p_old has for the same picture, else now.';

-- ---------------------------------------------------------------------------
-- 2. book_aplus
-- ---------------------------------------------------------------------------
create table public.book_aplus (
  book_id     uuid primary key references public.books (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  modules     jsonb not null default '[]',
  marks       jsonb not null default '[]',
  rev         int not null default 1,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint book_aplus_modules_check check (public.aplus_modules_ok(modules)),
  constraint book_aplus_marks_check check (public.aplus_marks_ok(marks)),
  constraint book_aplus_rev_check check (rev >= 1)
);

create index book_aplus_user_id_idx on public.book_aplus (user_id);

comment on table public.book_aplus is
  'v3 0043: the A+ Content of a book, one row: the modules in order and the notes marked as OK. The finished pictures are not stored, they are made for the download.';
comment on column public.book_aplus.rev is
  'Set by the trigger: 1 on insert, old + 1 on every update. Autosave updates "where rev = <the rev it read>"; 0 rows means another tab saved first.';

-- ---------------------------------------------------------------------------
-- 3. book_aplus_history
-- ---------------------------------------------------------------------------
create table public.book_aplus_history (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book_id     uuid not null references public.books (id) on delete cascade,
  reason      text not null,
  modules     jsonb not null,
  created_at  timestamptz not null default now(),
  constraint book_aplus_history_reason_check check (reason in ('visit', 'draft', 'remake', 'remove', 'conflict', 'restore')),
  constraint book_aplus_history_modules_check check (public.aplus_modules_ok(modules))
);

create index book_aplus_history_book_created_idx on public.book_aplus_history (book_id, created_at desc, id desc);
create index book_aplus_history_user_id_idx on public.book_aplus_history (user_id);

comment on table public.book_aplus_history is
  'v3 0043: full snapshots of an A+ page (CLAUDE.md §6: never overwrite writing): at the start of a visit, before a draft, a remake, a remove and a restore, and the page that lost a save conflict. Never changed; the newest 10 per book are kept.';

-- Past the newest 10 of its book. The delete policy uses it, so nobody who goes
-- through RLS can remove a kept snapshot, and the trim needs no definer (0042).
create or replace function public.book_aplus_history_spent(p_book_id uuid, p_created_at timestamptz, p_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select count(*) = 10
    from (select 1
            from public.book_aplus_history h
           where h.book_id = p_book_id
             and (h.created_at, h.id) > (p_created_at, p_id)
           limit 10) newer
$$;

comment on function public.book_aplus_history_spent(uuid, timestamptz, uuid) is
  'v3 0043: true when the book has 10 newer A+ snapshots. Under the caller''s RLS.';

-- ---------------------------------------------------------------------------
-- RLS and table privileges
-- ---------------------------------------------------------------------------
alter table public.book_aplus         enable row level security;
alter table public.book_aplus_history enable row level security;

create policy "book_aplus_select_own" on public.book_aplus
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "book_aplus_insert_own" on public.book_aplus
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.books b
                where b.id = book_id and b.user_id = (select auth.uid()))
  );

create policy "book_aplus_update_own" on public.book_aplus
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.books b
                where b.id = book_id and b.user_id = (select auth.uid()))
  );

create policy "book_aplus_history_select_own" on public.book_aplus_history
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "book_aplus_history_insert_own" on public.book_aplus_history
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.books b
                where b.id = book_id and b.user_id = (select auth.uid()))
  );

-- Only a snapshot past the newest 10, for the trim below. A kept one is not seen.
create policy "book_aplus_history_delete_spent" on public.book_aplus_history
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and public.book_aplus_history_spent(book_id, created_at, id)
  );

-- Only what the page needs. book_aplus goes with its book (cascade), never by hand; a snapshot is never changed.
revoke all on public.book_aplus, public.book_aplus_history from public, anon, authenticated;
grant select, insert, update on public.book_aplus to authenticated;
grant select, insert, delete on public.book_aplus_history to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Guards. The service role bypasses RLS, so the owner is checked here too.
-- ---------------------------------------------------------------------------
create or replace function public.book_aplus_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  if tg_op = 'UPDATE' then
    if new.book_id is distinct from old.book_id or new.user_id is distinct from old.user_id then
      raise exception 'aplus_fixed'
        using errcode = 'P0001',
              detail = 'The A+ Content of a book stays with its book and its owner.';
    end if;
    -- One save, one step, whatever the browser sent.
    new.rev := old.rev + 1;
    new.created_at := old.created_at;
    if new.modules is distinct from old.modules then
      new.modules := public.aplus_stamp(new.modules, old.modules);
    end if;
    return new;
  end if;

  select b.user_id into v_owner from public.books b where b.id = new.book_id;
  -- No such book, or (for a signed-in user) not their book: the foreign key or
  -- the policy refuses the row, with one answer for both.
  if v_owner is null or (v_owner <> (select auth.uid()) and (select auth.uid()) is not null) then
    return new;
  end if;
  if v_owner is distinct from new.user_id then
    raise exception 'aplus_owner'
      using errcode = 'P0001',
            detail = 'A+ Content belongs to the owner of its book.';
  end if;
  new.rev := 1;
  new.created_at := now();
  new.updated_at := now();
  new.modules := public.aplus_stamp(new.modules, null);
  return new;
end;
$$;

comment on function public.book_aplus_guard() is
  'Trigger (v3 0043): the row stays with its book and owner (P0001 "aplus_fixed", "aplus_owner"); rev is 1, then old + 1; created_at and the time of a "no words" tick are the server''s.';

create trigger book_aplus_guard
  before insert or update on public.book_aplus
  for each row execute function public.book_aplus_guard();

create trigger book_aplus_set_updated_at
  before update on public.book_aplus
  for each row execute function public.set_updated_at();

-- An edit in A+ moves the book to the top of Books (0009). As 0042: it never
-- waits for the book row, which a title save or an export may hold. It writes
-- only updated_at, so a completed book stays completed.
create or replace function public.book_aplus_touch_book()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform 1 from public.books b where b.id = new.book_id and b.updated_at < now() for no key update skip locked;
  if found then
    update public.books b set updated_at = now() where b.id = new.book_id;
  end if;
  return null;
end;
$$;

comment on function public.book_aplus_touch_book() is
  'Trigger (v3 0043): an edit in A+ sets books.updated_at, unless another session holds the book row (it never waits for it).';

create trigger book_aplus_touch_book
  after update of modules, marks on public.book_aplus
  for each row execute function public.book_aplus_touch_book();

create or replace function public.book_aplus_history_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  select b.user_id into v_owner from public.books b where b.id = new.book_id;
  if v_owner is null or (v_owner <> (select auth.uid()) and (select auth.uid()) is not null) then
    return new;
  end if;
  if v_owner is distinct from new.user_id then
    raise exception 'aplus_owner'
      using errcode = 'P0001',
            detail = 'A+ Content belongs to the owner of its book.';
  end if;
  -- One snapshot of a book at a time, so two at once still end with 10. Its own
  -- lock, not the book row: a snapshot never waits for a title save or an export.
  perform pg_advisory_xact_lock(hashtextextended('nicheink.aplus_history:' || new.book_id::text, 0));
  new.created_at := clock_timestamp();
  new.modules := public.aplus_stamp(new.modules, (select a.modules from public.book_aplus a where a.book_id = new.book_id));
  return new;
end;
$$;

comment on function public.book_aplus_history_guard() is
  'Trigger (v3 0043): a snapshot belongs to the book''s owner (P0001 "aplus_owner"); created_at and the ticks have the server''s time; one snapshot of a book at a time.';

create trigger book_aplus_history_guard
  before insert on public.book_aplus_history
  for each row execute function public.book_aplus_history_guard();

create or replace function public.book_aplus_history_trim()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.book_aplus_history h
   where h.book_id = new.book_id
     and public.book_aplus_history_spent(h.book_id, h.created_at, h.id);
  return null;
end;
$$;

comment on function public.book_aplus_history_trim() is
  'Trigger (v3 0043): keeps the newest 10 A+ snapshots of the book. As the caller: the delete policy shows only the rows past them.';

create trigger book_aplus_history_trim
  after insert on public.book_aplus_history
  for each row execute function public.book_aplus_history_trim();

-- ---------------------------------------------------------------------------
-- 5. cover_assets: the source 'book' and the cap
-- ---------------------------------------------------------------------------
-- 'book': a page of the writer's own book, drawn in the browser. A copy in the
-- bucket with its size, as an upload (the other checks of 0030 fit as they
-- are); no credit, and no rights tick is asked: it is the writer's own page.
alter table public.cover_assets drop constraint cover_assets_source_check;
alter table public.cover_assets add constraint cover_assets_source_check
  check (source in ('upload', 'pdf', 'pixabay', 'unsplash', 'book'));

create or replace function public.cover_assets_cap()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c_per_user constant int := 600;
begin
  -- Another user's id: the policy refuses the row. Not counted, and their lock is not taken.
  if new.user_id is null or (new.user_id <> (select auth.uid()) and (select auth.uid()) is not null) then
    return new;
  end if;
  -- One new picture of a user at a time. The count is a new statement, so it
  -- sees the row of the upload this one waited for.
  perform pg_advisory_xact_lock(hashtextextended('nicheink.cover_assets:' || new.user_id::text, 0));
  if (select count(*) from public.cover_assets a where a.user_id = new.user_id) >= c_per_user then
    raise exception 'assets_full'
      using errcode = 'P0001',
            detail = 'You have ' || c_per_user || ' pictures, the most you can keep. Remove some in Uploads, then try again.';
  end if;
  return new;
end;
$$;

comment on function public.cover_assets_cap() is
  'Trigger (v3 0043): a user keeps at most 600 pictures, 09 and A+ together (P0001 "assets_full"). New rows only: who has more keeps them, and a delete or a change works.';

create trigger cover_assets_cap
  before insert on public.cover_assets
  for each row execute function public.cover_assets_cap();

-- ---------------------------------------------------------------------------
-- 6. aplus_json
-- ---------------------------------------------------------------------------
create or replace function public.aplus_json(p_book_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'book', jsonb_build_object('id', b.id, 'title', b.title, 'subtitle', b.subtitle,
      'pen_name_id', b.pen_name_id, 'pen_name', p.name, 'bio_text', p.bio_text),
    -- null before the first visit
    'aplus', (select to_jsonb(a) - 'user_id' from public.book_aplus a where a.book_id = b.id),
    -- "Earlier versions": a snapshot's page is read when it is opened
    'history', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'reason', h.reason, 'created_at', h.created_at)
                                          order by h.created_at desc, h.id desc)
                           from public.book_aplus_history h where h.book_id = b.id), '[]'::jsonb),
    'positioning', (select jsonb_build_object('one_sentence', s.one_sentence, 'reader_promise', s.reader_promise, 'approach', s.approach,
                             'lacks', s.lacks, 'selling_points', s.selling_points, 'focus_tags', s.focus_tags, 'locked_at', s.locked_at)
                      from public.positioning s where s.book_id = b.id),
    -- no objective: it is a note to the writer
    'chapters', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'position', c.position, 'kind', c.kind, 'title', c.title)
                                           order by c.position, c.id)
                            from public.chapters c where c.book_id = b.id), '[]'::jsonb),
    -- the names the "other books" check looks for
    'competitors', coalesce((select jsonb_agg(jsonb_build_object('title', k.title, 'author', k.author) order by k.created_at, k.id)
                               from public.competitors k where k.book_id = b.id), '[]'::jsonb),
    -- the cover of today, for the cover marker and "Your cover changed"
    'cover', (select jsonb_build_object('layers', d.layers, 'bg', d.bg, 'fmt', d.fmt, 'rev', d.rev, 'key', public.cover_key(b.id))
                from public.cover_designs d where d.book_id = b.id),
    -- the caller's pictures in the cover and on the page (Uploads lists them all with its own read)
    'assets', coalesce((select jsonb_agg(to_jsonb(t) - 'user_id' order by t.created_at, t.id)
                          from public.cover_assets t
                         where t.id::text in (
                           select l ->> 'asset' from public.cover_designs d, jsonb_array_elements(d.layers) l
                            where d.book_id = b.id and l ->> 'type' = 'image'
                           union
                           select u.asset from public.book_aplus a, jsonb_array_elements(a.modules) m, jsonb_array_elements(m -> 'pics') x,
                                  lateral (select x #>> '{own,asset}' as asset
                                           union all
                                           select l ->> 'asset' from jsonb_array_elements(x -> 'layers') l where l ->> 'type' = 'image') u
                            where a.book_id = b.id)), '[]'::jsonb),
    -- of 600 (cover_assets_cap)
    'pictures', (select count(*) from public.cover_assets t where t.user_id = b.user_id),
    'now', now())
  from public.books b
  left join public.pen_names p on p.id = b.pen_name_id
  where b.id = p_book_id
$$;

comment on function public.aplus_json(uuid) is
  'v3 0043: everything A+ Content reads, under the caller''s RLS (null when the book is not the caller''s): book, aplus (the page with rev and marks, null before the first visit), history (without the pages), positioning, chapters, competitors (title, author), cover, assets, pictures (how many the user has), now. It writes nothing.';

-- ---------------------------------------------------------------------------
-- 7. Grants. Supabase gives EXECUTE on new functions to the API roles by
--    default. Trigger functions are never called directly.
-- ---------------------------------------------------------------------------
revoke execute on function
  public.aplus_picture_ok(jsonb), public.aplus_modules_ok(jsonb), public.aplus_marks_ok(jsonb), public.aplus_stamp(jsonb, jsonb),
  public.book_aplus_history_spent(uuid, timestamptz, uuid), public.aplus_json(uuid)
  from public, anon;
grant execute on function
  public.aplus_picture_ok(jsonb), public.aplus_modules_ok(jsonb), public.aplus_marks_ok(jsonb), public.aplus_stamp(jsonb, jsonb),
  public.book_aplus_history_spent(uuid, timestamptz, uuid), public.aplus_json(uuid)
  to authenticated;
revoke execute on function
  public.book_aplus_guard(), public.book_aplus_touch_book(), public.book_aplus_history_guard(), public.book_aplus_history_trim(), public.cover_assets_cap()
  from public, anon, authenticated;

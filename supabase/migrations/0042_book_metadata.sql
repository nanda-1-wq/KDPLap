-- 0042_book_metadata.sql (v3 stage 1, Part 1: 10 Metadata, data only).
-- Plan: docs/reviews/2026-12-15-v3-stage1-plan.md, Part 1 and D1 to D7. Designs 97, 97b.
--
-- 1. Shape checks: metadata_html_ok, metadata_plain, metadata_has_text,
--    metadata_keywords_ok, metadata_contributors_ok. They run inside table
--    checks and triggers as the caller, so authenticated gets EXECUTE. Their limits are constants, never inputs.
-- 2. book_metadata: one row per book, what the writer types in 10. The title,
--    subtitle, pen name, series, trim, paper, ISBN and page count stay where
--    they live (CLAUDE.md §6, one source of truth): metadata_json reads them.
--    The declarations (explicit, rights, the AI answers, the ISBN choice) start
--    null: nothing is preselected.
-- 3. book_description_versions: the kept texts of the description. Never
--    updated, newest 20 per book.
-- 4. Guards. locked_at, needs_review and review_reasons change only under the
--    transaction-local flag kdp.metadata_write (as 0017 and 0026), which only
--    the RPCs and the triggers of section 6 set. While 10 is locked, the KDP
--    first and last name cannot change either (they match the cover).
-- 5. RPCs: metadata_missing, metadata_json, finish_metadata, unlock_metadata,
--    mark_metadata_reviewed. One argument each: the book id.
-- 6. The lock on books (title, subtitle, pen_name_id) and pen_names (name).
--    While 10 is locked a real change is refused (P0001 "metadata_locked", the
--    detail names the book, the hint is its id). While it is not, the change is
--    saved and 10 gets "Needs review" with the reason, if it has text.
--
-- Every function is SECURITY INVOKER (RLS as the caller) with an empty
-- search_path. No existing table, row, policy or function changes. Two existing
-- tables get triggers: books and pen_names. No begin or commit here: the apply
-- wraps the file.
--
-- Not checked against the live database. Built and tested on a local
-- Postgres 18 with 0001 to 0041 (39 public tables, 10 security definers).

-- ---------------------------------------------------------------------------
-- 1. Shape checks
-- ---------------------------------------------------------------------------

-- The description is HTML that goes to KDP and back into the editor. Only these
-- exact tags, no attribute, no other < or >. The tags are removed once: a tag
-- that appears by removing another one still holds a < and is refused.
create or replace function public.metadata_html_ok(p text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(regexp_replace(p, '</?(p|b|i|h4|ul|ol|li)>|<br>', '', 'g') !~ '[<>]', false)
$$;

comment on function public.metadata_html_ok(text) is
  'v3 0042: the text holds no tag besides p, br, b, i, h4, ul, ol, li (lowercase, no attributes) and no other < or >.';

-- The words without the tags. Hard spaces count as spaces.
create or replace function public.metadata_plain(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(coalesce(p, ''), '<[^>]*>|&nbsp;|' || chr(160), ' ', 'g')
$$;

comment on function public.metadata_plain(text) is
  'v3 0042: a description without its tags, for "is there text" and the checks on its words. Not for display.';

-- "10 has text": words in the description or in a keyword box.
create or replace function public.metadata_has_text(p_description text, p_keywords text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select not public.text_is_blank(public.metadata_plain(p_description))
      or exists (select 1 from unnest(p_keywords) k where not public.text_is_blank(k))
$$;

comment on function public.metadata_has_text(text, text[]) is
  'v3 0042: the description or a keyword has words, so a new title or pen name asks for a review.';

-- The 7 boxes in order. An empty box is ''. 100, not 50: text over the KDP
-- limit is kept and marked, never cut (plan D6).
create or replace function public.metadata_keywords_ok(p text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p is null then false
    when cardinality(p) = 0 then true
    when cardinality(p) > 7 or array_ndims(p) <> 1 then false
    else not exists (select 1 from unnest(p) x where x is null or char_length(x) > 100)
  end
$$;

comment on function public.metadata_keywords_ok(text[]) is
  'v3 0042: book_metadata.keywords: at most 7 in one dimension, no nulls, at most 100 characters each; an empty box is an empty string.';

create or replace function public.metadata_contributors_ok(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  -- case, not "and" (as 0025): jsonb_array_length raises an error on a non-array.
  select case
    when jsonb_typeof(p) is distinct from 'array' then false
    when jsonb_array_length(p) > 10 then false
    else not exists (
      select 1 from jsonb_array_elements(p) e(c)
       where not (case
         when jsonb_typeof(c) <> 'object' then false
         when (select array_agg(k order by k) from jsonb_object_keys(c) k) is distinct from array['first', 'last', 'role'] then false
         when jsonb_typeof(c -> 'first') <> 'string' or jsonb_typeof(c -> 'last') <> 'string' or jsonb_typeof(c -> 'role') <> 'string' then false
         else c ->> 'role' in ('editor', 'illustrator', 'translator')
              and char_length(c ->> 'first') <= 100
              and char_length(c ->> 'last') <= 100
              and not public.text_is_blank(c ->> 'last')
       end))
  end
$$;

comment on function public.metadata_contributors_ok(jsonb) is
  'v3 0042: book_metadata.contributors: at most 10 of { role: editor | illustrator | translator, first, last }, names at most 100 characters, the last name not blank, no other key.';

-- ---------------------------------------------------------------------------
-- 2. book_metadata
-- ---------------------------------------------------------------------------
create table public.book_metadata (
  book_id          uuid primary key references public.books (id) on delete cascade,
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_first     text,
  author_last      text,
  language         text not null default 'en',
  edition          text,
  contributors     jsonb not null default '[]',
  description      text not null default '',
  unsourced        text[] not null default '{}',
  keywords         text[] not null default '{}',
  categories       text[] not null default '{}',
  explicit         boolean,
  age_min          smallint,
  age_max          smallint,
  rights           text,
  ai_used          text,
  ai_text          text,
  ai_images        text,
  ai_translations  text,
  ai_tools         text,
  isbn_choice      text,
  locked_at        timestamptz,
  needs_review     boolean not null default false,
  review_reasons   text[] not null default '{}',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint book_metadata_author_first_check check (author_first is null or (char_length(author_first) between 1 and 100 and author_first = btrim(author_first))),
  constraint book_metadata_author_last_check check (author_last is null or (char_length(author_last) between 1 and 100 and author_last = btrim(author_last))),
  constraint book_metadata_language_check check (language = 'en'),
  constraint book_metadata_edition_check check (edition is null or (char_length(edition) between 1 and 50 and edition = btrim(edition))),
  constraint book_metadata_contributors_check check (public.metadata_contributors_ok(contributors)),
  -- 12,000, not 4,000: text over the KDP limit is kept and marked (plan D6).
  constraint book_metadata_description_length_check check (char_length(description) <= 12000),
  constraint book_metadata_description_html_check check (public.metadata_html_ok(description)),
  constraint book_metadata_unsourced_check check (public.text_items_ok(unsourced, 10, 20)),
  constraint book_metadata_keywords_check check (public.metadata_keywords_ok(keywords)),
  constraint book_metadata_categories_check check (public.text_items_ok(categories, 3, 250) and coalesce(array_ndims(categories), 1) = 1),
  -- KDP turns the reading age off when the explicit answer is Yes (G200652170).
  constraint book_metadata_age_check check (coalesce(age_min, 0) between 0 and 18 and coalesce(age_max, 18) between 0 and 18
                                            and coalesce(age_min, 0) <= coalesce(age_max, 18)
                                            and (explicit is not true or (age_min is null and age_max is null))),
  constraint book_metadata_rights_check check (rights in ('own', 'public_domain')),
  constraint book_metadata_ai_used_check check (ai_used in ('yes', 'no')),
  constraint book_metadata_ai_text_check check (ai_text in ('none', 'some_minimal', 'some_extensive', 'entire_minimal', 'entire_extensive')),
  constraint book_metadata_ai_images_check check (ai_images in ('none', 'few_minimal', 'few_extensive', 'many_minimal', 'many_extensive')),
  constraint book_metadata_ai_translations_check check (ai_translations in ('none', 'some_minimal', 'some_extensive', 'entire_minimal', 'entire_extensive')),
  constraint book_metadata_ai_tools_check check (ai_tools is null or (char_length(ai_tools) <= 300 and not public.text_is_blank(ai_tools))),
  constraint book_metadata_isbn_choice_check check (isbn_choice in ('kdp', 'own')),
  constraint book_metadata_review_check check (needs_review = (cardinality(review_reasons) > 0)
                                               and review_reasons <@ array['title', 'subtitle', 'pen_name', 'pen_name_renamed']),
  constraint book_metadata_lock_check check (locked_at is null or not needs_review)
);

create index book_metadata_user_id_idx on public.book_metadata (user_id);

comment on table public.book_metadata is
  'v3 0042: step 10 Metadata, one row per book. Title, subtitle, pen name, series, trim, paper, ISBN and pages are not here: metadata_json() reads them where they live.';
comment on column public.book_metadata.author_first is
  'First and last name as KDP asks for them. Filled once from the pen name when the row is made (the last word is the last name), then the writer''s.';
comment on column public.book_metadata.description is
  'HTML with p, br, b, i, h4, ul, ol, li only. May be over the KDP limit of 4,000 (kept and marked).';
comment on column public.book_metadata.unsourced is
  'Numbers an AI draft wrote that are in no source (Verify: no source). Display only.';
comment on column public.book_metadata.ai_used is
  'The writer''s own answer to the KDP AI question, never set by NicheInk. The four ai_ columns below it count only when this is yes.';
comment on column public.book_metadata.locked_at is
  'When the step was finished. While set, title, subtitle, pen name, author_first and author_last cannot change; the rest of 10 can. Only finish_metadata() and unlock_metadata() write it.';

-- ---------------------------------------------------------------------------
-- 3. book_description_versions
-- ---------------------------------------------------------------------------
create table public.book_description_versions (
  id          uuid primary key default gen_random_uuid(),
  book_id     uuid not null references public.books (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body        text not null,
  source      text not null,
  created_at  timestamptz not null default clock_timestamp(),
  constraint book_description_versions_body_length_check check (char_length(body) <= 12000),
  constraint book_description_versions_body_html_check check (public.metadata_html_ok(body)),
  constraint book_description_versions_body_blank_check check (not public.text_is_blank(public.metadata_plain(body))),
  constraint book_description_versions_source_check check (source in ('manual', 'ai_draft', 'ai_shorten'))
);

create index book_description_versions_book_created_idx on public.book_description_versions (book_id, created_at desc, id desc);
create index book_description_versions_user_id_idx on public.book_description_versions (user_id);

comment on table public.book_description_versions is
  'v3 0042: kept texts of the 10 description (CLAUDE.md §6: never overwrite writing). Never updated; the newest 20 per book are kept.';

-- Past the newest 20 of its book. The delete policy uses it, so nobody who goes
-- through RLS can remove a kept version, and the trim needs no definer.
create or replace function public.description_version_spent(p_book_id uuid, p_created_at timestamptz, p_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select count(*) = 20
    from (select 1
            from public.book_description_versions v
           where v.book_id = p_book_id
             and (v.created_at, v.id) > (p_created_at, p_id)
           limit 20) newer
$$;

comment on function public.description_version_spent(uuid, timestamptz, uuid) is
  'v3 0042: true when the book has 20 newer description versions. Under the caller''s RLS.';

-- ---------------------------------------------------------------------------
-- RLS and table privileges
-- ---------------------------------------------------------------------------
alter table public.book_metadata             enable row level security;
alter table public.book_description_versions enable row level security;

create policy "book_metadata_select_own" on public.book_metadata
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "book_metadata_insert_own" on public.book_metadata
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.books b
                where b.id = book_id and b.user_id = (select auth.uid()))
  );

create policy "book_metadata_update_own" on public.book_metadata
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.books b
                where b.id = book_id and b.user_id = (select auth.uid()))
  );

create policy "book_description_versions_select_own" on public.book_description_versions
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "book_description_versions_insert_own" on public.book_description_versions
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.books b
                where b.id = book_id and b.user_id = (select auth.uid()))
  );

-- Only a version past the newest 20, for the trim below. A kept one is not seen.
create policy "book_description_versions_delete_spent" on public.book_description_versions
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and public.description_version_spent(book_id, created_at, id)
  );

-- Only what is needed. book_metadata goes with its book (cascade), never by
-- hand; a version is never changed.
revoke all on public.book_metadata, public.book_description_versions from public, anon, authenticated;
grant select, insert, update on public.book_metadata to authenticated;
grant select, insert, delete on public.book_description_versions to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Guards. The service role bypasses RLS, so the owner is checked here too.
-- ---------------------------------------------------------------------------
create or replace function public.book_metadata_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid;
  v_name  text;
begin
  -- a. The row stays with its book and its owner.
  if tg_op = 'UPDATE' then
    if new.book_id is distinct from old.book_id or new.user_id is distinct from old.user_id then
      raise exception 'metadata_fixed'
        using errcode = 'P0001',
              detail = 'The Metadata of a book stays with its book and its owner.';
    end if;
    new.created_at := old.created_at;
  end if;

  -- b. The lock and the review mark: only through the RPCs and the triggers of section 6.
  if coalesce(current_setting('kdp.metadata_write', true), '') <> 'on'
     and (case when tg_op = 'INSERT'
            then new.locked_at is not null or new.needs_review or new.review_reasons <> '{}'
            else (new.locked_at, new.needs_review, new.review_reasons) is distinct from (old.locked_at, old.needs_review, old.review_reasons)
          end) then
    raise exception 'metadata_rpc'
      using errcode = 'P0001',
            detail = 'Use finish_metadata(), unlock_metadata() or mark_metadata_reviewed().';
  end if;
  if tg_op = 'UPDATE' then
    -- c. Locked: the KDP names match the cover, as the title does. The same names again are fine, the rest of 10 stays open.
    if old.locked_at is not null and (new.author_first, new.author_last) is distinct from (old.author_first, old.author_last) then
      raise exception 'metadata_locked'
        using errcode = 'P0001',
              detail = format('The first and last name of "%s" are locked in 10 Metadata. Unlock them there first.',
                              coalesce((select b.title from public.books b where b.id = old.book_id), 'Untitled book')),
              hint = old.book_id::text;
    end if;
    return new;
  end if;

  -- d. A new row: the book's owner, then the names from the pen name.
  select b.user_id, btrim(regexp_replace(p.name, '\s+', ' ', 'g')) into v_owner, v_name
    from public.books b
    left join public.pen_names p on p.id = b.pen_name_id
   where b.id = new.book_id;
  -- A book that does not exist: the foreign key (23503). Another user's book,
  -- for a signed-in caller: the policy (42501), as if it did not exist.
  if v_owner is null or (v_owner <> (select auth.uid()) and (select auth.uid()) is not null) then
    return new;
  end if;
  if v_owner <> new.user_id then
    raise exception 'metadata_owner'
      using errcode = 'P0001',
            detail = 'The Metadata of a book belongs to the owner of the book.';
  end if;
  if new.author_first is null and new.author_last is null and v_name <> '' then
    new.author_last := substring(v_name from '[^ ]+$');
    new.author_first := nullif(btrim(left(v_name, -char_length(new.author_last))), '');
  end if;
  return new;
end;
$$;

comment on function public.book_metadata_guard() is
  'Trigger (v3 0042): the row stays with its book and owner (P0001 "metadata_fixed", "metadata_owner"); locked_at, needs_review and review_reasons change only through the RPCs and the lock triggers (P0001 "metadata_rpc"); while locked, author_first and author_last cannot change (P0001 "metadata_locked", the hint is the book id); a new row gets first and last name from the pen name, once.';

create trigger book_metadata_guard
  before insert or update on public.book_metadata
  for each row execute function public.book_metadata_guard();

create trigger book_metadata_set_updated_at
  before update on public.book_metadata
  for each row execute function public.set_updated_at();

-- An edit in 10 moves the book to the top of Books (0009). Not
-- touch_book_from_child: that one waits for the book row while this row is
-- held, and finish_metadata and a title save take the two the other way round
-- (a deadlock). A book row held by another session is being changed anyway.
create or replace function public.book_metadata_touch_book()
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

comment on function public.book_metadata_touch_book() is
  'Trigger (v3 0042): an edit in 10 sets books.updated_at, unless another session holds the book row (it never waits for it).';

-- Only the writer's columns: a lock or a review mark is not an edit.
create trigger book_metadata_touch_book
  after update of author_first, author_last, language, edition, contributors, description, unsourced, keywords, categories,
                  explicit, age_min, age_max, rights, ai_used, ai_text, ai_images, ai_translations, ai_tools, isbn_choice
  on public.book_metadata
  for each row execute function public.book_metadata_touch_book();

create or replace function public.book_description_versions_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  -- The book row is locked, so two saves at once still end with 20.
  select b.user_id into v_owner from public.books b where b.id = new.book_id for no key update;
  if v_owner is null or (v_owner <> (select auth.uid()) and (select auth.uid()) is not null) then
    return new;  -- the foreign key or the policy refuses it
  end if;
  if v_owner <> new.user_id then
    raise exception 'metadata_owner'
      using errcode = 'P0001',
            detail = 'A description version belongs to the owner of its book.';
  end if;
  new.created_at := clock_timestamp();
  return new;
end;
$$;

comment on function public.book_description_versions_guard() is
  'Trigger (v3 0042): user_id is the book''s owner (P0001 "metadata_owner"); created_at is the server clock; saves of one book go one after the other.';

create trigger book_description_versions_guard
  before insert on public.book_description_versions
  for each row execute function public.book_description_versions_guard();

create or replace function public.book_description_versions_trim()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.book_description_versions v
   where v.book_id = new.book_id
     and public.description_version_spent(v.book_id, v.created_at, v.id);
  return null;
end;
$$;

comment on function public.book_description_versions_trim() is
  'Trigger (v3 0042): keeps the newest 20 description versions of the book.';

create trigger book_description_versions_trim
  after insert on public.book_description_versions
  for each row execute function public.book_description_versions_trim();

-- ---------------------------------------------------------------------------
-- 5. RPCs
-- ---------------------------------------------------------------------------

-- What Finish still needs (plan D2), as codes in the order of the page. The
-- checks SQL can make: the screen has more (names, sales words, emojis, phones).
-- The subtitle is not one of them: KDP does not ask for it.
create or replace function public.metadata_missing(p_book_id uuid)
returns text[]
language sql
stable
set search_path = ''
as $$
  select array_remove(array[
      case when public.text_is_blank(b.title) then 'title' end,
      case when b.pen_name_id is null then 'pen_name' end,
      case when m.author_last is null then 'author_last' end,
      case when public.text_is_blank(t.words) then 'description_empty' end,
      -- KDP counts the tags too (G201189630).
      case when char_length(m.description) > 4000 then 'description_long' end,
      case when t.words ~* '(https?://|\mwww\.|[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z]{2,})' then 'description_contact' end,
      case when exists (select 1 from unnest(m.keywords) k where char_length(k) > 50) then 'keyword_long' end,
      case when exists (select 1 from unnest(m.keywords) k where k ~ '[<>"“”]') then 'keyword_chars' end,
      case when coalesce(cardinality(m.categories), 0) = 0 then 'categories' end,
      case when m.explicit is null then 'explicit' end,
      case when m.rights is null then 'rights' end,
      case when m.ai_used is null then 'ai_used' end,
      case when m.ai_used = 'yes' and m.ai_text is null then 'ai_text' end,
      case when m.ai_used = 'yes' and m.ai_images is null then 'ai_images' end,
      case when m.ai_used = 'yes' and m.ai_translations is null then 'ai_translations' end,
      -- Yes, and then "none" three times: one of the four is wrong, and only the writer knows which.
      case when m.ai_used = 'yes' and m.ai_text = 'none' and m.ai_images = 'none' and m.ai_translations = 'none' then 'ai_answers_conflict' end,
      case when m.ai_used = 'yes' and m.ai_tools is null then 'ai_tools' end,
      case when m.isbn_choice is null then 'isbn_choice' end,
      case when m.needs_review then 'needs_review' end], null)
    from public.books b
    left join public.book_metadata m on m.book_id = b.id
    cross join lateral (select public.metadata_plain(m.description) as words) t
   where b.id = p_book_id
$$;

comment on function public.metadata_missing(uuid) is
  'v3 0042: what Finish Metadata still needs, as codes in page order; empty when it can finish; null for a book the caller cannot see. Under the caller''s RLS.';

create or replace function public.metadata_json(p_book_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'book', jsonb_build_object(
      'id', b.id,
      'title', b.title,
      'subtitle', b.subtitle,
      'series_name', b.series_name,
      'series_number', b.series_number,
      'pen_name_id', b.pen_name_id,
      'pen_name', p.name),
    'metadata', (select to_jsonb(m) - 'user_id' from public.book_metadata m where m.book_id = b.id),
    'print', jsonb_build_object(
      'trim', br.trim_size,
      'paper', public.cover_paper(f.paper),
      'isbn', f.isbn,
      'pdf', (select jsonb_build_object('pages', c.page_count, 'created_at', c.created_at, 'current', c.current)
                from public.cover_pdf(b.id) c)),
    -- What AI drafted in the book. A fact from the history, not the answer to KDP.
    'ai', jsonb_build_object(
      'sections', (select count(*) from public.sections s join public.chapters c on c.id = s.chapter_id where c.book_id = b.id),
      -- The "draft" rule of export_json (0035): an AI draft in the section's history. Improve and the others do not count.
      'sections_ai', (select count(*) from public.sections s join public.chapters c on c.id = s.chapter_id
                       where c.book_id = b.id
                         and exists (select 1 from public.section_versions h where h.section_id = s.id and h.source = 'generate')),
      -- The same for the parts that are on (a part that is off is not in the book).
      'parts_ai', (select count(*) from public.book_parts bp
                    where bp.book_id = b.id and bp.enabled
                      and exists (select 1 from public.book_part_versions h where h.part_id = bp.id and h.source = 'ai_draft')),
      -- The history rule again: one AI blurb in 09 counts, though a newer one is the writer's. 0029 keeps the newest 20.
      'back_cover_ai', exists (select 1 from public.cover_blurbs x where x.book_id = b.id and x.source = 'ai')),
    'missing', to_jsonb(public.metadata_missing(b.id)),
    'now', now())
  from public.books b
  left join public.pen_names p on p.id = b.pen_name_id
  left join public.book_briefs br on br.book_id = b.id
  left join public.book_formats f on f.book_id = b.id
  where b.id = p_book_id
$$;

comment on function public.metadata_json(uuid) is
  'v3 0042: everything 10 Metadata reads, under the caller''s RLS (null when the book is not the caller''s): book, metadata (null before the first open), print (trim, paper, ISBN, the last Print PDF), ai (sections, sections_ai, parts_ai, back_cover_ai), missing (metadata_missing), now.';

-- Locks in this order: the book row, then the pen name row, then 10. A title
-- save and a rename take their own row first, so none of them can slip past.
create or replace function public.finish_metadata(p_book_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_locked  timestamptz;
  v_updated timestamptz;
  v_missing text[];
begin
  perform public.outline_lock_book(p_book_id);
  perform 1 from public.pen_names p
    where p.id = (select b.pen_name_id from public.books b where b.id = p_book_id)
      for share;
  select m.locked_at, m.updated_at into v_locked, v_updated
    from public.book_metadata m where m.book_id = p_book_id for update;

  -- Finished already (a double click, another tab): the same answer.
  if v_locked is not null then
    return jsonb_build_object('locked_at', v_locked, 'updated_at', v_updated, 'missing', '[]'::jsonb);
  end if;

  v_missing := public.metadata_missing(p_book_id);
  if cardinality(v_missing) > 0 then
    return jsonb_build_object('locked_at', null, 'updated_at', v_updated, 'missing', to_jsonb(v_missing));
  end if;

  -- Transaction-local: lets the guard accept this one change.
  perform set_config('kdp.metadata_write', 'on', true);
  update public.book_metadata set locked_at = now() where book_id = p_book_id
    returning locked_at, updated_at into v_locked, v_updated;
  perform set_config('kdp.metadata_write', '', true);
  return jsonb_build_object('locked_at', v_locked, 'updated_at', v_updated, 'missing', '[]'::jsonb);
end;
$$;

comment on function public.finish_metadata(uuid) is
  'v3 0042: finish 10 and lock title, subtitle, pen name and the KDP first and last name. Returns { locked_at, updated_at, missing }. With something missing (the codes of metadata_missing) nothing changes and locked_at is null. Raises P0002 book_not_found.';

create or replace function public.unlock_metadata(p_book_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.book_metadata%rowtype;
begin
  perform public.outline_lock_book(p_book_id);
  perform set_config('kdp.metadata_write', 'on', true);
  update public.book_metadata set locked_at = null where book_id = p_book_id returning * into v_row;
  perform set_config('kdp.metadata_write', '', true);
  if v_row.book_id is null then
    raise exception 'metadata_not_found'
      using errcode = 'P0002',
            detail = 'This book has no Metadata yet.';
  end if;
  return jsonb_build_object('locked_at', v_row.locked_at, 'needs_review', v_row.needs_review, 'updated_at', v_row.updated_at);
end;
$$;

comment on function public.unlock_metadata(uuid) is
  'v3 0042: open 10 again, so title, subtitle, pen name and the KDP names can change. Nothing else changes. Returns { locked_at, needs_review, updated_at }. Raises P0002 book_not_found, metadata_not_found.';

create or replace function public.mark_metadata_reviewed(p_book_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.book_metadata%rowtype;
begin
  perform public.outline_lock_book(p_book_id);
  perform set_config('kdp.metadata_write', 'on', true);
  update public.book_metadata set needs_review = false, review_reasons = '{}' where book_id = p_book_id returning * into v_row;
  perform set_config('kdp.metadata_write', '', true);
  if v_row.book_id is null then
    raise exception 'metadata_not_found'
      using errcode = 'P0002',
            detail = 'This book has no Metadata yet.';
  end if;
  return jsonb_build_object('locked_at', v_row.locked_at, 'needs_review', v_row.needs_review, 'updated_at', v_row.updated_at);
end;
$$;

comment on function public.mark_metadata_reviewed(uuid) is
  'v3 0042: clear "Needs review" on 10 and its reasons. Returns { locked_at, needs_review, updated_at }. Raises P0002 book_not_found, metadata_not_found.';

-- ---------------------------------------------------------------------------
-- 6. The lock on books and pen_names. "when (… is distinct from …)": a save of
--    the same value never fires them. For every role.
-- ---------------------------------------------------------------------------
create or replace function public.books_metadata_lock()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (select 1 from public.book_metadata m where m.book_id = old.id and m.locked_at is not null) then
    raise exception 'metadata_locked'
      using errcode = 'P0001',
            detail = format('The title, subtitle and pen name of "%s" are locked in 10 Metadata. Unlock them there first.', coalesce(old.title, 'Untitled book')),
            hint = old.id::text;
  end if;
  return new;
end;
$$;

comment on function public.books_metadata_lock() is
  'Trigger (v3 0042): while 10 is locked, title, subtitle and pen_name_id cannot change (P0001 "metadata_locked"; the detail names the book, the hint is its id).';

create trigger books_metadata_lock
  before update on public.books
  for each row when (old.title is distinct from new.title or old.subtitle is distinct from new.subtitle or old.pen_name_id is distinct from new.pen_name_id)
  execute function public.books_metadata_lock();

-- Not locked: saved, and 10 asks for a review, if it has text to check. Text:
-- the description or a keyword; for the pen name also the KDP names.
create or replace function public.books_metadata_review()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.book_metadata%rowtype;
  v_new text[] := '{}';
begin
  select * into v_row from public.book_metadata m where m.book_id = new.id for update;
  if not found then
    return null;
  end if;
  if public.metadata_has_text(v_row.description, v_row.keywords) then
    if old.title is distinct from new.title then v_new := v_new || 'title'::text; end if;
    if old.subtitle is distinct from new.subtitle then v_new := v_new || 'subtitle'::text; end if;
    if old.pen_name_id is distinct from new.pen_name_id then v_new := v_new || 'pen_name'::text; end if;
  elsif old.pen_name_id is distinct from new.pen_name_id and num_nonnulls(v_row.author_first, v_row.author_last) > 0 then
    v_new := array['pen_name'];
  end if;
  v_new := array(select r from unnest(v_new) with ordinality u(r, i) where r <> all (v_row.review_reasons) order by i);
  if cardinality(v_new) = 0 then
    return null;
  end if;
  perform set_config('kdp.metadata_write', 'on', true);
  update public.book_metadata m
     set needs_review = true,
         review_reasons = m.review_reasons || v_new
   where m.book_id = new.id;
  perform set_config('kdp.metadata_write', '', true);
  return null;
end;
$$;

comment on function public.books_metadata_review() is
  'Trigger (v3 0042): a new title, subtitle or pen name on a book whose 10 is not locked sets needs_review there with the reason, when 10 has text.';

create trigger books_metadata_review
  after update on public.books
  for each row when (old.title is distinct from new.title or old.subtitle is distinct from new.subtitle or old.pen_name_id is distinct from new.pen_name_id)
  execute function public.books_metadata_review();

create or replace function public.pen_names_metadata_lock()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id    uuid;
  v_title text;
  v_count int;
begin
  select b.id, b.title, count(*) over () into v_id, v_title, v_count
    from public.books b
    join public.book_metadata m on m.book_id = b.id
   where b.pen_name_id = old.id and m.locked_at is not null
   order by b.created_at, b.id
   limit 1;
  if found then
    raise exception 'metadata_locked'
      using errcode = 'P0001',
            detail = format('This pen name is locked in 10 Metadata of "%s"%s. Unlock it there first.', coalesce(v_title, 'Untitled book'),
                            case when v_count > 1 then format(' and %s more', v_count - 1) else '' end),
            hint = v_id::text;
  end if;
  return new;
end;
$$;

comment on function public.pen_names_metadata_lock() is
  'Trigger (v3 0042): while 10 of a book with this pen name is locked, the name cannot change (P0001 "metadata_locked"; the detail names the first such book, the hint is its id).';

create trigger pen_names_metadata_lock
  before update on public.pen_names
  for each row when (old.name is distinct from new.name)
  execute function public.pen_names_metadata_lock();

create or replace function public.pen_names_metadata_review()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform set_config('kdp.metadata_write', 'on', true);
  update public.book_metadata m
     set needs_review = true,
         review_reasons = m.review_reasons || 'pen_name_renamed'::text
    from public.books b
   where b.pen_name_id = new.id
     and m.book_id = b.id
     and 'pen_name_renamed' <> all (m.review_reasons)
     and (public.metadata_has_text(m.description, m.keywords) or num_nonnulls(m.author_first, m.author_last) > 0);
  perform set_config('kdp.metadata_write', '', true);
  return null;
end;
$$;

comment on function public.pen_names_metadata_review() is
  'Trigger (v3 0042): a renamed pen name sets needs_review with "pen_name_renamed" on the 10 of every book that uses it and has text or names there.';

create trigger pen_names_metadata_review
  after update on public.pen_names
  for each row when (old.name is distinct from new.name)
  execute function public.pen_names_metadata_review();

-- ---------------------------------------------------------------------------
-- 7. Grants. Supabase gives EXECUTE on new functions to the API roles by
--    default. Trigger functions are never called directly.
-- ---------------------------------------------------------------------------
revoke execute on function
  public.metadata_html_ok(text), public.metadata_plain(text), public.metadata_has_text(text, text[]), public.metadata_keywords_ok(text[]), public.metadata_contributors_ok(jsonb),
  public.description_version_spent(uuid, timestamptz, uuid),
  public.metadata_missing(uuid), public.metadata_json(uuid), public.finish_metadata(uuid), public.unlock_metadata(uuid), public.mark_metadata_reviewed(uuid)
  from public, anon;
grant execute on function
  public.metadata_html_ok(text), public.metadata_plain(text), public.metadata_has_text(text, text[]), public.metadata_keywords_ok(text[]), public.metadata_contributors_ok(jsonb),
  public.description_version_spent(uuid, timestamptz, uuid),
  public.metadata_missing(uuid), public.metadata_json(uuid), public.finish_metadata(uuid), public.unlock_metadata(uuid), public.mark_metadata_reviewed(uuid)
  to authenticated;
revoke execute on function
  public.book_metadata_guard(), public.book_metadata_touch_book(), public.book_description_versions_guard(), public.book_description_versions_trim(),
  public.books_metadata_lock(), public.books_metadata_review(), public.pen_names_metadata_lock(), public.pen_names_metadata_review()
  from public, anon, authenticated;

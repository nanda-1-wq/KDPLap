-- 0044_aplus_fixes.sql (v3 stage 3, before Part 9: A+ Content, three shape rules).
-- Plan: docs/reviews/2026-12-17-v3-stage3-plan.md, "Decided at STOP 2" (1) and "at STOP 7" (1).
--
-- 1. Three Images: each picture may have its own headline and text, as KDP's
--    module has: an optional "text": {heading, body} on the picture, with the
--    caps of the module's text. A picture of another module type may not.
-- 2. A picture layer (an image added in the editor) may say when the writer
--    ticked "no words in this picture": an optional "no_words_at". The time is
--    the server's and the first one stays, as for own.no_words_at.
-- 3. KDP has two overlay modules, Dark Text and Light Text, and no plain one: an
--    image_overlay module says "look": "dark" or "light". No other type may.
--
-- Three functions of 0043 get a new body: aplus_picture_ok, aplus_modules_ok
-- and aplus_stamp. Every other rule in them is 0043's. They stay SECURITY
-- INVOKER with an empty search_path, and "create or replace" keeps the EXECUTE
-- rights 0043 gave them. No table, row, policy, trigger, check or right changes.
-- The two table checks call the new functions from the next save on. An overlay
-- page saved before this would need a look: there is none (0 rows live, Dec 22).
-- No begin or commit here: the apply wraps the file.
--
-- Not checked against the live database. Built and tested on a local
-- Postgres 18 with 0001 to 0043 (43 public tables, 10 security definers).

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
    -- exactly these keys, and text when it is there (so no group field, and nothing unknown is stored)
    when not p ?& array['id', 'bg', 'layers', 'made', 'own', 'alt', 'prompt']
      or p - array['id', 'bg', 'layers', 'made', 'own', 'alt', 'prompt', 'text'] <> '{}'::jsonb then false
    when jsonb_typeof(p -> 'id') <> 'string' or p ->> 'id' !~ '^[A-Za-z0-9_-]{1,64}$' then false
    when jsonb_typeof(p -> 'bg') <> 'string' or not public.cover_hex_ok(p ->> 'bg') then false
    -- KDP takes 100 characters of alt text. A longer one is kept and marked red on the page.
    when jsonb_typeof(p -> 'alt') <> 'string' or char_length(p ->> 'alt') > 500 then false
    when jsonb_typeof(p -> 'prompt') <> 'string' or char_length(p ->> 'prompt') > 1000 then false
    -- text: the headline and the text of this one picture. Only the page knows the module type: aplus_modules_ok
    when p ? 'text' and not case jsonb_typeof(p -> 'text')
      when 'object' then (p -> 'text') ?& array['heading', 'body'] and (p -> 'text') - array['heading', 'body'] = '{}'::jsonb
        and jsonb_typeof(p #> '{text,heading}') = 'string' and char_length(p #>> '{text,heading}') <= 500
        and jsonb_typeof(p #> '{text,body}') = 'string' and char_length(p #>> '{text,body}') <= 10000
      else false end then false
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
                and jsonb_typeof(l -> 'look') = 'string' and l ->> 'look' ~ '^[a-z0-9_]{1,20}$', false))
          -- the "no words" tick: on a picture layer, never on the cover marker
          or (l ? 'no_words_at' and not (l ->> 'type' = 'image' and not l ? 'part'
                and case jsonb_typeof(l -> 'no_words_at') when 'null' then true when 'string' then char_length(l ->> 'no_words_at') <= 40 else false end))) then false
    else true end
$$;

comment on function public.aplus_picture_ok(jsonb) is
  'v3 0043, 0044: one A+ picture {id, bg, layers, made, own, alt, prompt}, an optional text {heading, body} (aplus_modules_ok: Three Images only), and no other key: at most 60 layers of 09''s types (cover_layers_ok), no group field; a cover marker is an image layer with part "cover"; an image layer that is no marker may carry no_words_at. Null is false.';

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
           or m - array['id', 'type', 'role', 'text', 'pics', 'look'] <> '{}'::jsonb then false
         when jsonb_typeof(m -> 'id') <> 'string' or m ->> 'id' !~ '^[A-Za-z0-9_-]{1,64}$' then false
         when not coalesce(m ->> 'type' in ('image_header', 'single_left', 'single_right', 'three_images', 'image_overlay', 'standard_text'), false) then false
         -- KDP's two overlays, "Dark Text" and "Light Text": an overlay says which one, no other type has a look
         when (m ->> 'type' = 'image_overlay') <> (m ? 'look') then false
         when m ? 'look' and not coalesce(m ->> 'look' in ('dark', 'light'), false) then false
         -- the job the AI draft gave it; null when the writer added it
         when jsonb_typeof(m -> 'role') <> 'null' and not coalesce(m ->> 'role' in ('promise', 'method', 'benefits', 'inside', 'change'), false) then false
         when jsonb_typeof(m -> 'text') <> 'object' then false
         when not (m -> 'text') ?& array['heading', 'body'] or (m -> 'text') - array['heading', 'body'] <> '{}'::jsonb then false
         when jsonb_typeof(m #> '{text,heading}') <> 'string' or char_length(m #>> '{text,heading}') > 500 then false
         when jsonb_typeof(m #> '{text,body}') <> 'string' or char_length(m #>> '{text,body}') > 10000 then false
         when jsonb_typeof(m -> 'pics') <> 'array' then false
         when jsonb_array_length(m -> 'pics') > 3 then false
         -- a picture has its own text in Three Images only
         when m ->> 'type' <> 'three_images' and exists (select 1 from jsonb_array_elements(m -> 'pics') x where x ? 'text') then false
         else not exists (select 1 from jsonb_array_elements(m -> 'pics') x where not public.aplus_picture_ok(x)) end) then false
    -- one id, one module; one id, one picture on the whole page (marks and ticks point at ids)
    when (select count(*) <> count(distinct m ->> 'id') from jsonb_array_elements(p) m) then false
    when (select count(*) <> count(distinct x ->> 'id') from jsonb_array_elements(p) m, jsonb_array_elements(m -> 'pics') x) then false
    else true end
$$;

comment on function public.aplus_modules_ok(jsonb) is
  'v3 0043, 0044: the A+ page: an array of at most 5 modules {id, type, role, text: {heading, body}, pics} and no other key, but look (dark or light) on an image_overlay, which needs it; at most 3 pictures each (aplus_picture_ok), a picture''s own text in three_images only; ids unique, at most 524,288 bytes. Null is false.';

-- The time of a "no words" tick, on an own picture and on a picture layer. The
-- browser only says ticked or not: a tick that is already there (the same picture
-- and file; for a layer the same layer too) keeps its time, a new one gets now.
create or replace function public.aplus_stamp(p_new jsonb, p_old jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  -- The times p_old has, read once: [picture, file] for an own picture, [picture, layer, file] for a layer.
  with was as materialized (
    select jsonb_object_agg(t.k, t.first_at) as at
      from (select s.k, min(s.at) as first_at
              from jsonb_array_elements(case when public.aplus_modules_ok(p_old) then p_old else '[]'::jsonb end) n,
                   jsonb_array_elements(n -> 'pics') o,
                   lateral (select jsonb_build_array(o -> 'id', o #> '{own,asset}')::text as k, o #>> '{own,no_words_at}' as at
                            union all
                            select jsonb_build_array(o -> 'id', l -> 'id', l -> 'asset')::text, l ->> 'no_words_at'
                              from jsonb_array_elements(o -> 'layers') l) s
             where s.at is not null
             group by s.k) t),
  clock as (select to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as at)
  select case
    -- nothing to set, or a wrong page that the table check refuses
    when not public.aplus_modules_ok(p_new) then p_new
    when not exists (select 1 from jsonb_array_elements(p_new) m, jsonb_array_elements(m -> 'pics') x
                      where x #>> '{own,no_words_at}' is not null
                         or exists (select 1 from jsonb_array_elements(x -> 'layers') l where l ->> 'no_words_at' is not null)) then p_new
    else (
      select jsonb_agg(jsonb_set(m, '{pics}', coalesce((
               select jsonb_agg(jsonb_set(
                        case when x #>> '{own,no_words_at}' is null then x
                             else jsonb_set(x, '{own,no_words_at}', to_jsonb(coalesce(
                               (select w.at ->> jsonb_build_array(x -> 'id', x #> '{own,asset}')::text from was w), (select c.at from clock c)))) end,
                        '{layers}', coalesce((
                          select jsonb_agg(case when l ->> 'no_words_at' is null then l
                                           else jsonb_set(l, '{no_words_at}', to_jsonb(coalesce(
                                             (select w.at ->> jsonb_build_array(x -> 'id', l -> 'id', l -> 'asset')::text from was w), (select c.at from clock c)))) end order by h)
                            from jsonb_array_elements(x -> 'layers') with ordinality v(l, h)), '[]'::jsonb)) order by j)
                 from jsonb_array_elements(m -> 'pics') with ordinality y(x, j)), '[]'::jsonb)) order by i)
        from jsonb_array_elements(p_new) with ordinality z(m, i))
    end
$$;

comment on function public.aplus_stamp(jsonb, jsonb) is
  'v3 0043, 0044: the page p_new with the server''s time on each "no words" tick, of an own picture and of a picture layer: the first time p_old has for the same picture (and layer) and file, else now.';

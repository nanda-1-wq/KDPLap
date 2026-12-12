-- 0041 readback (PRODUCE gate 2, G3 Part 2; K1 and K2). READ-ONLY: every block is one SELECT.
-- Claude chat runs R1 to R3 on the live project BEFORE and AFTER applying
-- supabase/migrations/0041_g3_draft_keep_qc_pen.sql (Part 11).
-- File sha256: 053ab416d2a269104143a31154c17e0c3ee48074bb238da456ccc175e31ccf82
-- Output: function names, md5 hashes and flags only. No user rows are read.
-- The md5 values are from the local test database (Postgres 18.0, migrations 0001 to 0040, and 0001 to 0041).
--
-- Expect BEFORE:
--   R1 the newest row is 0040.
--   R2 state = '0040' on all 3 rows. If a row says OTHER, STOP: live is not
--      the definition that 0041 was made from. Do not apply.
--   R3 every flag true.
-- Expect AFTER:
--   R1 the newest row is 0041 (g3_draft_keep_qc_pen).
--   R2 state = '0041' on all 3 rows.
--   R3 every flag true, the same as BEFORE.

-- R1 · the newest migrations recorded
select version, name
  from supabase_migrations.schema_migrations
 order by version desc
 limit 2;

-- R2 · the 3 functions against the local database. body_state is the same check on the body alone
-- (use it if only def_md5 differs: then the server writes the header in another way).
with want(sig, def_0040, def_0041, body_0040, body_0041) as (values
  ('public.qc_inputs_key(uuid)',
   '8c88a0dbc76eab0f5906465971821d41', 'bfc4ecf89b394f24ace549384d3485fb',
   '89cb9ed2fbfc18f9d8220d81d214f473', '8c6014a1c95abe8e361ed6f02743db62'),
  ('public.save_part_version(uuid,text,uuid,boolean)',
   '9ed9739f99356ba339101b3fe524a870', 'ec7aacb3139ec512cbff031234a29cdc',
   'fb32a08b852b10b66776f16c5b2c6a26', 'a04516e0e60ea29eb5ee0b8d8db6a521'),
  ('public.save_version(uuid,text,uuid,boolean)',
   '9e46e98f0762c59e5ef5ceb7a84c6c19', '9c976af174d45b7508a80d9c176e3d61',
   '2fbc91f7ad371acdf897bd8782e5747f', 'f566fc4614d5c58f09a140779de5160c'))
select w.sig,
       md5(pg_get_functiondef(p.oid)) as def_md5,
       case md5(pg_get_functiondef(p.oid)) when w.def_0040 then '0040' when w.def_0041 then '0041' else 'OTHER' end as state,
       case md5(p.prosrc) when w.body_0040 then '0040' when w.body_0041 then '0041' else 'OTHER' end as body_state
  from want w
  left join pg_proc p on p.oid = to_regprocedure(w.sig)
 order by w.sig;

-- R3 · the 3 functions: invoker, empty search_path, one per name, grants
select p.proname as fn,
       not p.prosecdef as security_invoker,
       coalesce(p.proconfig = array['search_path=""'], false) as search_path_empty,
       count(*) over (partition by p.proname) = 1 as one_per_name,
       not has_function_privilege('anon', p.oid, 'execute') as anon_no_execute,
       not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0) and p.proacl is not null as public_no_execute,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated_execute
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname in ('save_version', 'save_part_version', 'qc_inputs_key')
 order by p.proname;

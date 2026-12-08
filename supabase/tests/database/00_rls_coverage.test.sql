-- Test CI « table sans politique = échec » (Spec §6) : 100 % des tables publiques avec RLS et au moins une politique.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(3);

select cmp_ok(
  (select count(*)::int from pg_tables where schemaname = 'public'),
  '>=',
  6,
  'Au moins les 6 tables de la Phase 1'
);

select is(
  (select coalesce(array_agg(tablename order by tablename), '{}') from pg_tables
    where schemaname = 'public' and not rowsecurity),
  '{}'::name[],
  'Aucune table publique sans RLS'
);

select is(
  (select coalesce(array_agg(t.tablename order by t.tablename), '{}') from pg_tables t
    where t.schemaname = 'public'
      and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t.tablename)),
  '{}'::name[],
  'Aucune table publique sans politique'
);

select * from finish();
rollback;

-- E10 sync_push : lots de 500 maximum, tables autorisées seulement, last-write-wins, user_id forcé.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(14);

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, created_at, updated_at,
                        confirmation_token, recovery_token, email_change_token_new, email_change)
values
  ('00000000-0000-0000-0000-000000000000', 'cccccccc-0000-4000-8000-00000000000c', 'authenticated', 'authenticated', 'c@sync.test', '', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'dddddddd-0000-4000-8000-00000000000d', 'authenticated', 'authenticated', 'd@sync.test', '', now(), now(), '', '', '', '');

-- Non authentifié
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select throws_ok($$ select sync_push('[]'::jsonb) $$, '28000', null, 'sync_push sans utilisateur → refusé');

select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-00000000000c","role":"authenticated"}', true);

-- 501 lignes → refusé ; 500 → accepté
select throws_ok(
  $$ select sync_push((select jsonb_agg(jsonb_build_object('table', 'app_settings', 'op', 'upsert', 'row',
       jsonb_build_object('theme', 'dark', 'updated_at', '2026-12-08T10:00:00Z'))) from generate_series(1, 501))) $$,
  '54000', null, 'sync_push de 501 lignes → refusé');
select is(
  (select sync_push((select jsonb_agg(jsonb_build_object('table', 'app_settings', 'op', 'upsert', 'row',
       jsonb_build_object('theme', 'dark', 'updated_at', '2026-12-08T10:00:00Z'))) from generate_series(1, 500))) ->> 'applied'),
  '1', 'sync_push de 500 lignes accepté (1 appliquée, 499 identiques ignorées)');

-- Tables C0 / inconnues refusées
select throws_ok($$ select sync_push('[{"table":"struggles","op":"upsert","row":{}}]') $$, '42501', null, 'table C0 « struggles » refusée');
select throws_ok($$ select sync_push('[{"table":"deletion_jobs","op":"upsert","row":{}}]') $$, '42501', null, 'table C3 « deletion_jobs » refusée');
select throws_ok($$ select sync_push('{"table":"profiles"}') $$, '22023', null, 'charge non tableau refusée');

-- user_id forcé à auth.uid() même si la ligne prétend appartenir à D
select lives_ok($$ select sync_push('[{"table":"profiles","op":"upsert","row":{"user_id":"dddddddd-0000-4000-8000-00000000000d","locale":"fr","birth_year":2000,"country_code":"FR","updated_at":"2026-12-08T10:00:00Z"}}]') $$, 'profil poussé');
reset role;
select is((select count(*)::int from profiles where user_id = 'dddddddd-0000-4000-8000-00000000000d'), 0, 'aucune ligne écrite pour D');
select is((select count(*)::int from profiles where user_id = 'cccccccc-0000-4000-8000-00000000000c'), 1, 'ligne écrite pour l''appelant');
set local role authenticated;

-- Last-write-wins : une version plus ancienne n'écrase pas la plus récente
select sync_push('[{"table":"profiles","op":"upsert","row":{"locale":"ar","birth_year":2000,"updated_at":"2026-12-01T10:00:00Z"}}]');
select is((select locale from profiles where user_id = 'cccccccc-0000-4000-8000-00000000000c'), 'fr', 'version plus ancienne ignorée');
select sync_push('[{"table":"profiles","op":"upsert","row":{"locale":"en","birth_year":2000,"updated_at":"2026-12-09T10:00:00Z"}}]');
select is((select locale from profiles where user_id = 'cccccccc-0000-4000-8000-00000000000c'), 'en', 'version plus récente appliquée');

-- C2 sans consentement : ignoré ; avec consentement : appliqué (cas 1.13 / 1.14)
select is(
  (select sync_push('[{"table":"practice_profiles","op":"upsert","row":{"level":"advanced","updated_at":"2026-12-08T10:00:00Z"}}]') ->> 'skipped'),
  '1', 'practice_profiles ignoré sans consentement sync_religious');
select sync_push('[{"table":"consents","op":"upsert","row":{"id":"cccccccc-1111-4000-8000-00000000000c","kind":"sync_religious","policy_version":"2026-12","granted_at":"2026-12-08T10:00:00Z","updated_at":"2026-12-08T10:00:00Z"}}]');
select is(
  (select sync_push('[{"table":"practice_profiles","op":"upsert","row":{"level":"advanced","updated_at":"2026-12-08T10:00:01Z"}}]') ->> 'applied'),
  '1', 'practice_profiles appliqué avec consentement');
select throws_ok($$ select sync_push('[{"table":"consents","op":"delete","row":{}}]') $$, '42501', null, 'consentements : suppression refusée');

select * from finish();
rollback;

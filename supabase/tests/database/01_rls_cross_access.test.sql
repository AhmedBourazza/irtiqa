-- RLS : un utilisateur A ne lit ni n'écrit les lignes de B, sur chaque table (Plan §3.5, critère 3.7).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(40);

-- Deux utilisateurs fictifs
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, created_at, updated_at,
                        confirmation_token, recovery_token, email_change_token_new, email_change)
values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'authenticated', 'authenticated', 'a@rls.test', '', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-00000000000b', 'authenticated', 'authenticated', 'b@rls.test', '', now(), now(), '', '', '', '');

insert into profiles (user_id, locale, birth_year, country_code) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'fr', 2000, 'FR'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'fr', 2000, 'FR');
insert into consents (id, user_id, kind, policy_version, granted_at) values
  ('aaaaaaaa-1111-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-00000000000a', 'sync_religious', 't', now()),
  ('bbbbbbbb-1111-4000-8000-00000000000b', 'bbbbbbbb-0000-4000-8000-00000000000b', 'sync_religious', 't', now());
insert into practice_profiles (user_id, level) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'beginner'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'advanced');
insert into app_settings (user_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a'), ('bbbbbbbb-0000-4000-8000-00000000000b');
insert into prayer_settings (user_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a'), ('bbbbbbbb-0000-4000-8000-00000000000b');
insert into deletion_jobs (user_id_hash) values ('hash-de-test');

-- Connexion en tant que A
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);

select is(auth.uid(), 'aaaaaaaa-0000-4000-8000-00000000000a'::uuid, 'auth.uid() = A');

-- profiles
select is((select count(*)::int from profiles where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 1, 'profiles : A lit sa ligne');
select is((select count(*)::int from profiles where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b'), 0, 'profiles : A ne lit pas B');
select results_eq($$ with u as (update profiles set locale = 'en' where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b' returning 1) select count(*)::int from u $$, $$ values (0) $$, 'profiles : A ne modifie pas B');
select results_eq($$ with d as (delete from profiles where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b' returning 1) select count(*)::int from d $$, $$ values (0) $$, 'profiles : A ne supprime pas B');
select throws_ok($$ insert into profiles (user_id, locale, birth_year) values ('bbbbbbbb-0000-4000-8000-00000000000b', 'fr', 2000) $$, '42501', null, 'profiles : A n''insère pas pour B');

-- practice_profiles
select is((select count(*)::int from practice_profiles where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 1, 'practice_profiles : A lit sa ligne');
select is((select count(*)::int from practice_profiles where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b'), 0, 'practice_profiles : A ne lit pas B');
select results_eq($$ with u as (update practice_profiles set level = 'beginner' where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b' returning 1) select count(*)::int from u $$, $$ values (0) $$, 'practice_profiles : A ne modifie pas B');
select results_eq($$ with d as (delete from practice_profiles where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b' returning 1) select count(*)::int from d $$, $$ values (0) $$, 'practice_profiles : A ne supprime pas B');
select throws_ok($$ insert into practice_profiles (user_id, level) values ('bbbbbbbb-0000-4000-8000-00000000000b', 'beginner') $$, '42501', null, 'practice_profiles : A n''insère pas pour B');

-- consents (ajout seul)
select is((select count(*)::int from consents where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 1, 'consents : A lit ses consentements');
select is((select count(*)::int from consents where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b'), 0, 'consents : A ne lit pas B');
select throws_ok($$ update consents set policy_version = 'x' where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b' $$, '42501', null, 'consents : A ne modifie pas B');
select throws_ok($$ insert into consents (id, user_id, kind, policy_version, granted_at) values (gen_random_uuid(), 'bbbbbbbb-0000-4000-8000-00000000000b', 'analytics', 't', now()) $$, '42501', null, 'consents : A n''insère pas pour B');
select throws_ok($$ update consents set policy_version = 'x' where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a' $$, '42501', null, 'consents : pas de modification, même des siens (ajout seul)');
select throws_ok($$ delete from consents where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a' $$, '42501', null, 'consents : pas de suppression (preuve)');

-- app_settings
select is((select count(*)::int from app_settings where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 1, 'app_settings : A lit sa ligne');
select is((select count(*)::int from app_settings where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b'), 0, 'app_settings : A ne lit pas B');
select results_eq($$ with u as (update app_settings set theme = 'dark' where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b' returning 1) select count(*)::int from u $$, $$ values (0) $$, 'app_settings : A ne modifie pas B');
select results_eq($$ with d as (delete from app_settings where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b' returning 1) select count(*)::int from d $$, $$ values (0) $$, 'app_settings : A ne supprime pas B');
select throws_ok($$ insert into app_settings (user_id) values ('bbbbbbbb-0000-4000-8000-00000000000b') $$, '42501', null, 'app_settings : A n''insère pas pour B');

-- prayer_settings
select is((select count(*)::int from prayer_settings where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 1, 'prayer_settings : A lit sa ligne');
select is((select count(*)::int from prayer_settings where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b'), 0, 'prayer_settings : A ne lit pas B');
select results_eq($$ with u as (update prayer_settings set method = 'Egyptian' where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b' returning 1) select count(*)::int from u $$, $$ values (0) $$, 'prayer_settings : A ne modifie pas B');
select results_eq($$ with d as (delete from prayer_settings where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b' returning 1) select count(*)::int from d $$, $$ values (0) $$, 'prayer_settings : A ne supprime pas B');
select throws_ok($$ insert into prayer_settings (user_id) values ('bbbbbbbb-0000-4000-8000-00000000000b') $$, '42501', null, 'prayer_settings : A n''insère pas pour B');

-- deletion_jobs (rôle de service uniquement)
select throws_ok($$ select count(*) from deletion_jobs $$, '42501', null, 'deletion_jobs : aucune lecture client');
select throws_ok($$ insert into deletion_jobs (user_id_hash) values ('x') $$, '42501', null, 'deletion_jobs : aucune écriture client');

-- C2 sans consentement : A retire son consentement → ses données C2 sont purgées et l'écriture est refusée
insert into consents (id, user_id, kind, policy_version, revoked_at)
  values ('aaaaaaaa-2222-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-00000000000a', 'sync_religious', 't', now() + interval '1 second');
select ok(not public.has_active_consent('aaaaaaaa-0000-4000-8000-00000000000a', 'sync_religious'), 'retrait du consentement pris en compte');
select is((select count(*)::int from practice_profiles where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'retrait sync_religious → données C2 purgées du serveur');
select throws_ok($$ insert into practice_profiles (user_id, level) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'beginner') $$, '42501', null, 'C2 : écriture refusée sans consentement');
select lives_ok($$ insert into app_settings (user_id) values ('aaaaaaaa-0000-4000-8000-00000000000a') on conflict (user_id) do update set theme = 'dark' $$, 'C1 : écriture permise sans consentement sync_religious');

-- Mineur sous le seuil : jamais de profil serveur
select throws_ok($$ update profiles set account_mode = 'LOCAL_ONLY_MINOR' where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a' $$, '42501', null, 'profil LOCAL_ONLY_MINOR refusé côté serveur');

-- Connexion en tant que B : symétrie
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from profiles where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'profiles : B ne lit pas A');
select is((select count(*)::int from practice_profiles), 1, 'practice_profiles : B ne voit que sa ligne');
select is((select count(*)::int from consents), 1, 'consents : B ne voit que les siens');
select is((select count(*)::int from app_settings), 1, 'app_settings : B ne voit que sa ligne');
select is((select count(*)::int from prayer_settings), 1, 'prayer_settings : B ne voit que sa ligne');

-- Anonyme : rien
reset role;
set local role anon;
select throws_ok($$ select count(*) from profiles $$, '42501', null, 'anon : aucun accès aux profils');

select * from finish();
rollback;

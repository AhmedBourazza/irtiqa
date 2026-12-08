-- Phases 2 à 8 : RLS des nouvelles tables C2 / C3, fusion PAR CASE de prayer_days entre 2 appareils simulés,
-- sync_pull par curseur, purge C2 complète au retrait du consentement, quotas de l'assistant, recherche RAG.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(36);

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, created_at, updated_at,
                        confirmation_token, recovery_token, email_change_token_new, email_change)
values
  ('00000000-0000-0000-0000-000000000000', 'eeeeeeee-0000-4000-8000-00000000000e', 'authenticated', 'authenticated', 'e@p2.test', '', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'ffffffff-0000-4000-8000-00000000000f', 'authenticated', 'authenticated', 'f@p2.test', '', now(), now(), '', '', '', '');

-- Tables attendues
select has_table('public', 'prayer_days', 'prayer_days existe');
select has_table('public', 'dhikr_days', 'dhikr_days existe');
select has_table('public', 'goals', 'goals existe');
select has_table('public', 'adaptation_proposals', 'adaptation_proposals existe');
select has_table('public', 'reading_progress', 'reading_progress existe');
select has_table('public', 'fasting_days', 'fasting_days existe');
select has_table('public', 'rag_chunks', 'rag_chunks existe (pgvector)');
select hasnt_table('public', 'struggles', 'M4 « Mes défis » : AUCUNE table côté serveur (C0)');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-4000-8000-00000000000e","role":"authenticated"}', true);

-- C2 sans consentement : écriture directe refusée par la RLS, sync_push ignore
select throws_ok($$ insert into prayer_days (user_id, day) values ('eeeeeeee-0000-4000-8000-00000000000e', '2026-12-08') $$,
  '42501', null, 'prayer_days : insertion sans consentement refusée (RLS)');
select is((sync_push('[{"table":"prayer_days","row":{"day":"2026-12-08","statuses":[3,null,null,null,null],"validated_at":["2026-12-08T06:00:00Z",null,null,null,null],"updated_at":"2026-12-08T06:00:00Z"}}]') ->> 'skipped'),
  '1', 'sync_push prayer_days ignoré sans consentement');

select sync_push('[{"table":"consents","row":{"id":"eeeeeeee-1111-4000-8000-00000000000e","kind":"sync_religious","policy_version":"2026-12","granted_at":"2026-12-08T05:00:00Z","updated_at":"2026-12-08T05:00:00Z"}}]');

-- Appareil A : Fajr validé à 06:00 (début du temps)
select is((sync_push('[{"table":"prayer_days","row":{"day":"2026-12-08","statuses":[3,null,null,null,null],"validated_at":["2026-12-08T06:00:00Z",null,null,null,null],"updated_at":"2026-12-08T06:00:00Z","client_rev":1}}]') ->> 'applied'),
  '1', 'appareil A : Fajr poussé');
-- Appareil B (hors ligne depuis la veille) : Dhuhr validé à 12:30, Fajr corrigé « en retard » à 07:00 (plus récent)
select sync_push('[{"table":"prayer_days","row":{"day":"2026-12-08","statuses":[1,2,null,null,null],"validated_at":["2026-12-08T07:00:00Z","2026-12-08T12:30:00Z",null,null,null],"updated_at":"2026-12-08T12:30:00Z","client_rev":1}}]');
select is((select statuses from prayer_days where day = '2026-12-08'), '{1,2,NULL,NULL,NULL}'::smallint[],
  'fusion par case : correction Fajr la plus récente + Dhuhr de B');
-- Appareil A pousse ensuite Asr avec un ancien Fajr (06:00) : Fajr NE régresse PAS, Asr ajouté
select sync_push('[{"table":"prayer_days","row":{"day":"2026-12-08","statuses":[3,null,3,null,null],"validated_at":["2026-12-08T06:00:00Z",null,"2026-12-08T14:40:00Z",null,null],"updated_at":"2026-12-08T14:40:00Z","client_rev":2}}]');
select is((select statuses from prayer_days where day = '2026-12-08'), '{1,2,3,NULL,NULL}'::smallint[],
  'fusion par case : chaque prière garde la validation la plus récente (ordre d''arrivée indifférent)');
select is((select client_rev from prayer_days where day = '2026-12-08'), 2::bigint, 'client_rev = maximum');
select throws_ok($$ select sync_push('[{"table":"prayer_days","row":{"day":"2026-12-09","statuses":[9,null,null,null,null],"validated_at":[null,null,null,null,null]}}]') $$,
  '23514', null, 'statut hors 0..5 refusé');

-- Autres tables C2
select is((sync_push('[
  {"table":"dhikr_days","row":{"day":"2026-12-08","formula":"astaghfirullah","count":33,"target":33,"updated_at":"2026-12-08T20:00:00Z"}},
  {"table":"goals","row":{"id":"0193a000-0000-7000-8000-000000000001","type":"prayer","rank":1,"target":5,"status":"active","updated_at":"2026-12-08T20:00:00Z"}},
  {"table":"adaptation_proposals","row":{"id":"0193a000-0000-7000-8000-000000000002","kind":"step_up","payload":{"added":"isha"},"proposed_at":"2026-12-08T20:00:00Z","decision":"refused","next_eligible_at":"2026-12-22T20:00:00Z","updated_at":"2026-12-08T20:00:00Z"}},
  {"table":"reading_progress","row":{"pages_per_day":2,"bookmark_page":42,"history":{"2026-12-08":[41,42]},"updated_at":"2026-12-08T20:00:00Z"}},
  {"table":"fasting_days","row":{"day":"2026-12-07","kind":"monday_thursday","done":true,"updated_at":"2026-12-08T20:00:00Z"}}
]') ->> 'applied'), '5', '5 tables C2 synchronisées avec consentement');
select throws_ok($$ select sync_push('[{"table":"dhikr_days","row":{"day":"2026-12-08","formula":"x","count":1,"target":33}}]') $$,
  '23514', null, 'formule de dhikr inconnue refusée');
select throws_ok($$ select sync_push('[{"table":"dhikr_days","row":{"day":"2026-12-08","formula":"subhanallah","count":1,"target":1001}}]') $$,
  '23514', null, 'cible de dhikr > 1 000 refusée');
select is((sync_push('[{"table":"dhikr_days","row":{"day":"2026-12-08","formula":"astaghfirullah","count":10,"target":33,"updated_at":"2026-12-08T19:00:00Z"}}]') ->> 'skipped'),
  '1', 'dhikr_days : version plus ancienne ignorée (LWW)');
select is((sync_push('[{"table":"fasting_days","op":"delete","row":{"day":"2026-12-07","kind":"monday_thursday"}}]') ->> 'applied'),
  '1', 'suppression ciblée par clé (fasting_days)');
select is((select count(*)::int from goals), 1, 'goals conservé après suppression d''un jeûne');

-- sync_pull par curseur (2e appareil simulé)
select is(jsonb_array_length(sync_pull('-infinity') -> 'tables' -> 'prayer_days'), 1, 'sync_pull : prayer_days renvoyé');
select is((sync_pull('-infinity') -> 'tables' -> 'prayer_days' -> 0 -> 'statuses'), '[1, 2, 3, null, null]'::jsonb, 'sync_pull : statuts fusionnés');
select is(jsonb_array_length(sync_pull('2026-12-08T23:00:00Z') -> 'tables' -> 'prayer_days'), 0, 'sync_pull : rien après le curseur');
select ok(not (sync_pull('-infinity') -> 'tables' -> 'prayer_days' -> 0 ? 'user_id'), 'sync_pull : user_id jamais renvoyé');
select throws_ok($$ select sync_pull('-infinity', 501) $$, '22023', null, 'sync_pull : lot > 500 refusé');

-- Isolation : F ne voit rien de E
select set_config('request.jwt.claims', '{"sub":"ffffffff-0000-4000-8000-00000000000f","role":"authenticated"}', true);
select is((select count(*)::int from prayer_days) + (select count(*)::int from dhikr_days) + (select count(*)::int from goals)
          + (select count(*)::int from reading_progress) + (select count(*)::int from adaptation_proposals), 0,
  'utilisateur F : aucune ligne C2 de E visible');
select is(jsonb_array_length(sync_pull('-infinity') -> 'tables' -> 'prayer_days'), 0, 'sync_pull de F : vide');

-- C3 : aucun accès client
select throws_ok($$ select * from ai_usage $$, '42501', null, 'ai_usage : aucun accès client');
select throws_ok($$ select * from rag_chunks $$, '42501', null, 'rag_chunks : aucun accès client');
select throws_ok($$ select * from ai_usage_increment('ffffffff-0000-4000-8000-00000000000f', current_date, 20, 200) $$, '42501', null,
  'ai_usage_increment : interdit au client');

-- Retrait du consentement de E → purge de TOUTES les données C2 côté serveur
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-4000-8000-00000000000e","role":"authenticated"}', true);
select sync_push('[{"table":"consents","row":{"id":"eeeeeeee-2222-4000-8000-00000000000e","kind":"sync_religious","policy_version":"2026-12","revoked_at":"2026-12-09T08:00:00Z","updated_at":"2026-12-09T08:00:00Z"}}]');
reset role;
select is((select count(*)::int from prayer_days where user_id = 'eeeeeeee-0000-4000-8000-00000000000e')
        + (select count(*)::int from dhikr_days where user_id = 'eeeeeeee-0000-4000-8000-00000000000e')
        + (select count(*)::int from goals where user_id = 'eeeeeeee-0000-4000-8000-00000000000e')
        + (select count(*)::int from adaptation_proposals where user_id = 'eeeeeeee-0000-4000-8000-00000000000e')
        + (select count(*)::int from reading_progress where user_id = 'eeeeeeee-0000-4000-8000-00000000000e'), 0,
  'retrait du consentement → purge C2 complète');

-- Quotas (rôle de service) : 20 / jour, 21e refusé
set local role service_role;
create temp table q (ok boolean) on commit drop;
grant all on q to service_role;
do $$ begin for i in 1..20 loop
  insert into q select allowed from ai_usage_increment('ffffffff-0000-4000-8000-00000000000f', '2026-12-08', 20, 200);
end loop; end $$;
select is((select count(*)::int from q where ok), 20, '20 messages autorisés');
select is((select allowed from ai_usage_increment('ffffffff-0000-4000-8000-00000000000f', '2026-12-08', 20, 200)), false, '21e message du jour refusé');
select is((select assistant_count from ai_usage where user_id = 'ffffffff-0000-4000-8000-00000000000f' and day = '2026-12-08'), 20,
  'compteur figé à 20, aucun contenu stocké');

-- RAG : recherche hybride (plein texte seul ici, sans vecteur)
insert into rag_documents (source, ref, lang) values ('quran', '2:286', 'fr');
insert into rag_chunks (document_id, source, ref, lang, text)
  select id, 'quran', '2:286', 'fr', 'Allah n''impose à aucune âme une charge supérieure à sa capacité' from rag_documents where ref = '2:286';
select is((select ref from rag_search('charge capacité', null, 'fr', 3) limit 1), '2:286', 'rag_search : passage pertinent trouvé avec sa référence');

select * from finish();
rollback;

-- Données FICTIVES uniquement (R-4). 3 comptes de test : débutant, intermédiaire, avancé.
-- Connexion par code email OTP (aucun mot de passe). Domaine réservé .test (RFC 2606).

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                        confirmation_token, recovery_token, email_change_token_new, email_change)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated',
   'debutant@irtiqa.test', '', now(), '{"provider":"email","providers":["email"],"role":"user"}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated',
   'intermediaire@irtiqa.test', '', now(), '{"provider":"email","providers":["email"],"role":"user"}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '33333333-3333-4333-8333-333333333333', 'authenticated', 'authenticated',
   'avance@irtiqa.test', '', now(), '{"provider":"email","providers":["email"],"role":"user"}', '{}', now(), now(), '', '', '', '')
on conflict (id) do nothing;

insert into public.profiles (user_id, locale, birth_year, gender, country_code, tone, account_mode) values
  ('11111111-1111-4111-8111-111111111111', 'fr', 2008, 'brother', 'FR', 'neutral', 'ACCOUNT'),
  ('22222222-2222-4222-8222-222222222222', 'ar', 1998, 'sister', 'MA', 'neutral', 'ACCOUNT'),
  ('33333333-3333-4333-8333-333333333333', 'en', 1990, null, 'GB', 'neutral', 'ACCOUNT')
on conflict (user_id) do nothing;

insert into public.consents (id, user_id, kind, policy_version, granted_at) values
  ('a1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'sync_religious', '2026-12', now()),
  ('a2222222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222', 'sync_religious', '2026-12', now()),
  ('a3333333-3333-4333-8333-333333333333', '33333333-3333-4333-8333-333333333333', 'sync_religious', '2026-12', now())
on conflict (id) do nothing;

insert into public.practice_profiles (user_id, level, step, soft_start_prayers, questionnaire, level_history) values
  ('11111111-1111-4111-8111-111111111111', 'beginner', 1, '{3}',
   '{"q1":"0","q2":"rarely","q3":"never","q4":"never","q5":"never"}',
   '[{"level":"beginner","at":"2026-12-01T10:00:00Z","source":"questionnaire"}]'),
  ('22222222-2222-4222-8222-222222222222', 'intermediate', 1, '{}',
   '{"q1":"5","q2":"sometimes","q3":"sometimes","q4":"sometimes","q5":"sometimes"}',
   '[{"level":"intermediate","at":"2026-12-01T10:00:00Z","source":"questionnaire"}]'),
  ('33333333-3333-4333-8333-333333333333', 'advanced', 1, '{}',
   '{"q1":"5","q2":"almost_always","q3":"often","q4":"often","q5":"often"}',
   '[{"level":"advanced","at":"2026-12-01T10:00:00Z","source":"questionnaire"}]')
on conflict (user_id) do nothing;

insert into public.app_settings (user_id, theme) values
  ('11111111-1111-4111-8111-111111111111', 'auto'),
  ('22222222-2222-4222-8222-222222222222', 'dark'),
  ('33333333-3333-4333-8333-333333333333', 'light')
on conflict (user_id) do nothing;

insert into public.prayer_settings (user_id, city_geoname_id, lat_rounded, lon_rounded, method) values
  ('11111111-1111-4111-8111-111111111111', 2996944, 45.75, 4.85, 'MuslimWorldLeague'),
  ('22222222-2222-4222-8222-222222222222', 2553604, 33.59, -7.60, 'MuslimWorldLeague'),
  ('33333333-3333-4333-8333-333333333333', 2643743, 51.51, -0.13, 'MoonsightingCommittee')
on conflict (user_id) do nothing;
